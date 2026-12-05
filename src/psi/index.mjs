import { fork } from "node:child_process";
import { z } from "zod";
import { contextSchema, verifyPrivateMatchReceipt } from "./receipt.mjs";

export { verifyPrivateMatchReceipt } from "./receipt.mjs";

const slug = z.string().regex(/^[a-z0-9-]{1,64}$/);
const sessionSchema = z.strictObject({
  capabilityId: slug,
  scenarioId: slug,
  context: contextSchema,
});
const timeoutMs = 10_000;

function startParty(role, dataset, receiptKey) {
  // Each role gets its own dataset path, and only the receiver gets the
  // receipt key. No unrelated process environment or CLI arguments are inherited.
  const env = {};
  if (dataset) env.PSI_PARTY_DATA_PATH = dataset;
  if (receiptKey) env.PSI_RECEIPT_PRIVATE_KEY_PATH = receiptKey;
  return fork(new URL("./worker.mjs", import.meta.url), [role], {
    execArgv: [],
    env,
    stdio: ["ignore", "ignore", "ignore", "ipc"],
  });
}

function exchange(party, packet) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      finish(new Error("PSI exchange timed out"));
    }, timeoutMs);

    function finish(error, result) {
      clearTimeout(timer);
      party.off("message", onMessage);
      party.off("exit", onExit);
      party.off("error", finish);
      if (error) reject(error);
      else resolve(result);
    }

    function onMessage({ error, result }) {
      finish(
        error ? new Error("PSI party rejected the exchange") : null,
        result,
      );
    }

    function onExit() {
      finish(new Error("PSI party terminated during exchange"));
    }

    party.once("message", onMessage);
    party.once("exit", onExit);
    party.once("error", finish);
    party.send(packet, (error) => {
      if (error) finish(error);
    });
  });
}

export async function runPrivateMatch({
  capabilityId,
  scenarioId,
  context,
  receiverPrivateKeyPath = process.env.PSI_RECEIPT_PRIVATE_KEY_PATH,
  receiverDataPath = process.env.PSI_RECEIVER_DATA_PATH,
  senderDataPath = process.env.PSI_SENDER_DATA_PATH,
  expectedPublicKey,
}) {
  const session = sessionSchema.parse({ capabilityId, scenarioId, context });
  const sender = startParty("sender", senderDataPath);
  // Keep the spawn error handled even before a role receives its first packet.
  sender.on("error", () => {});
  let receiver;
  try {
    const { publicKey } = await exchange(sender, {
      phase: "start",
      session: { capabilityId, context },
    });
    receiver = startParty("receiver", receiverDataPath, receiverPrivateKeyPath);
    const { request } = await exchange(receiver, {
      phase: "start",
      session,
      publicKey,
    });
    const response = await exchange(sender, { phase: "evaluate", request });
    const result = await exchange(receiver, { phase: "finalize", response });
    if (
      !verifyPrivateMatchReceipt(result.receipt, context, expectedPublicKey)
    ) {
      throw new Error("Invalid PSI receipt");
    }
    return result;
  } finally {
    sender.kill();
    receiver?.kill();
  }
}

import assert from "node:assert/strict";
import { createHash, generateKeyPairSync } from "node:crypto";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import {
  runPrivateMatch,
  verifyPrivateMatchReceipt,
} from "../src/psi/index.mjs";
import { createReceiver, createSender } from "../src/psi/protocol.mjs";

const context = "9c".repeat(30);
const session = { capabilityId: "equipment-failure", context };

function transcriptHash(result) {
  return createHash("sha256")
    .update(Buffer.from(context, "hex"))
    .update(Buffer.from(result.salt, "hex"))
    .update(Buffer.from(result.signals))
    .digest("hex");
}

test("PSI: independent datasets join the selected record; the receipt binds the private witness", async (t) => {
  const directory = await mkdtemp(join(tmpdir(), "converge-psi-"));
  t.after(() => rm(directory, { recursive: true, force: true }));
  const senderDataPath = join(directory, "sender.json");
  const receiverDataPath = join(directory, "receiver.json");
  const receiverPrivateKeyPath = join(directory, "receipt.pem");
  const { privateKey, publicKey } = generateKeyPairSync("ed25519");
  const pin = publicKey.export({ type: "spki", format: "pem" });
  const foreignPin = generateKeyPairSync("ed25519").publicKey.export({
    type: "spki",
    format: "pem",
  });
  await Promise.all([
    writeFile(
      receiverPrivateKeyPath,
      privateKey.export({ type: "pkcs8", format: "pem" }),
      { mode: 0o600 },
    ),
    writeFile(
      senderDataPath,
      JSON.stringify([
        { capabilityId: session.capabilityId, id: "sender-extra", signal: 0 },
        { capabilityId: session.capabilityId, id: "shared-lot", signal: 1 },
      ]),
    ),
    writeFile(
      receiverDataPath,
      JSON.stringify([
        {
          capabilityId: session.capabilityId,
          id: "shared-lot",
          scenarioId: "overlap",
          signals: [1, 0],
        },
        {
          capabilityId: session.capabilityId,
          id: "receiver-extra",
          scenarioId: "disjoint",
          signals: [0, 1],
        },
      ]),
    ),
  ]);

  const options = {
    ...session,
    senderDataPath,
    receiverDataPath,
    receiverPrivateKeyPath,
    expectedPublicKey: pin,
  };
  const result = await runPrivateMatch({ ...options, scenarioId: "overlap" });
  assert.equal(result.matched, true);
  assert.deepEqual(result.signals, [1, 0, 1]);
  assert.equal(result.receipt.senderSetSize, 2);
  assert.equal(result.receipt.receiverSetSize, 2);
  assert.equal(result.receipt.inputCommitment, transcriptHash(result));
  assert.equal(verifyPrivateMatchReceipt(result.receipt, context, pin), true);
  assert.equal(
    verifyPrivateMatchReceipt(result.receipt, context, foreignPin),
    false,
  );
  assert.equal(
    verifyPrivateMatchReceipt(result.receipt, "ac".repeat(30), pin),
    false,
  );
  assert.equal(
    verifyPrivateMatchReceipt(
      { ...result.receipt, inputCommitment: "00".repeat(32) },
      context,
      pin,
    ),
    false,
  );
  const publicReceipt = JSON.stringify(result.receipt);
  for (const secret of [
    "shared-lot",
    "sender-extra",
    "receiver-extra",
    result.salt,
    "signals",
  ]) {
    assert.equal(publicReceipt.includes(secret), false);
  }

  const miss = await runPrivateMatch({ ...options, scenarioId: "disjoint" });
  assert.equal(miss.matched, false);
  assert.equal(miss.signals, null);
  assert.equal(miss.salt, null);
  assert.equal(miss.receipt.inputCommitment, null);
  assert.equal(verifyPrivateMatchReceipt(miss.receipt, context, pin), true);

  await writeFile(receiverDataPath, "[]");
  const empty = await runPrivateMatch({ ...options, scenarioId: "overlap" });
  assert.equal(empty.matched, false);
  assert.equal(empty.receipt.receiverSetSize, 0);
  assert.equal(verifyPrivateMatchReceipt(empty.receipt, context, pin), true);
});

test("PSI: RFC 9497 verification rejects a substituted VOPRF batch and damaged encrypted features", async () => {
  const source = [{ id: "shared-lot", signal: 1 }];
  const sender = await createSender(source, session);
  const unrelated = await createSender(source, session);
  const receiver = await createReceiver(
    [{ id: "shared-lot", signals: [0, 1] }],
    session,
    sender.publicKey,
  );
  const validResponse = await sender.evaluate(receiver.request);
  const badSource = await unrelated.evaluate(receiver.request);

  assert.deepEqual(
    (await receiver.finalize(validResponse, 0)).signals,
    [0, 1, 1],
  );
  await assert.rejects(receiver.finalize(badSource, 0));
  await assert.rejects(sender.evaluate("ab"));
  await assert.rejects(
    receiver.finalize(
      {
        ...validResponse,
        records: validResponse.records.map((record) => ({
          ...record,
          sealed: `${record.sealed.startsWith("00") ? "01" : "00"}${record.sealed.slice(2)}`,
        })),
      },
      0,
    ),
  );
});

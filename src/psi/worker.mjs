import { randomBytes } from "node:crypto";
import { closeSync, fstatSync, openSync, readFileSync } from "node:fs";
import { z } from "zod";
import { createReceiver, createSender, maxRecords } from "./protocol.mjs";
import { contextSchema, signPrivateMatch } from "./receipt.mjs";

const role = process.argv[2];
if (role !== "receiver" && role !== "sender") {
  throw new Error("Invalid PSI party role");
}
process.once("disconnect", () => process.exit(0));
const slug = z.string().regex(/^[a-z0-9-]{1,64}$/);
const identifier = z.string().regex(/^[A-Za-z0-9._:@-]{1,128}$/);
const bit = z.union([z.literal(0), z.literal(1)]);
const base = { capabilityId: slug, id: identifier };
const receiverSchema = z.strictObject({
  ...base,
  scenarioId: slug,
  signals: z.tuple([bit, bit]),
});
const senderSchema = z.strictObject({
  ...base,
  signal: bit,
});
const matchSchema = z.strictObject({
  capabilityId: slug,
  scenarioId: slug,
  context: contextSchema,
});
const senderSessionSchema = matchSchema.omit({ scenarioId: true });

function loadRecords(capabilityId) {
  const receiver = role === "receiver";
  const fixture = receiver ? "fixtures-receiver.json" : "fixtures-sender.json";
  const path =
    process.env.PSI_PARTY_DATA_PATH || new URL(fixture, import.meta.url);
  const fd = openSync(path, "r");
  let raw;
  try {
    const stat = fstatSync(fd);
    if (!stat.isFile() || stat.size > 65_536)
      throw new Error("Invalid PSI dataset");
    raw = JSON.parse(readFileSync(fd, "utf8"));
  } finally {
    closeSync(fd);
  }
  const rows = z
    .array(receiver ? receiverSchema : senderSchema)
    .max(4 * maxRecords)
    .parse(raw)
    .filter((row) => row.capabilityId === capabilityId);
  if (
    rows.length > maxRecords ||
    new Set(rows.map(({ id }) => id)).size !== rows.length ||
    (receiver &&
      new Set(rows.map(({ scenarioId }) => scenarioId)).size !== rows.length)
  )
    throw new Error("Invalid PSI dataset");
  return rows;
}

let session;
let rows;
let protocol;
let phase = "start";

async function handleSender(message) {
  if (phase === "start" && message.phase === "start") {
    session = senderSessionSchema.parse(message.session);
    rows = loadRecords(session.capabilityId);
    protocol = await createSender(rows, session);
    phase = "evaluate";
    return { publicKey: protocol.publicKey };
  }
  if (phase === "evaluate" && message.phase === "evaluate") {
    phase = "done";
    return protocol.evaluate(message.request);
  }
  throw new Error("Unexpected PSI sender phase");
}

async function handleReceiver(message) {
  if (phase === "start" && message.phase === "start") {
    session = matchSchema.parse(message.session);
    rows = loadRecords(session.capabilityId);
    // The RFC 9497 batch must contain at least one point. An empty receiver
    // sends a dummy blind, which cannot be selected to produce a match.
    const queries = rows.length
      ? rows
      : [{ id: `padding-${randomBytes(32).toString("hex")}` }];
    protocol = await createReceiver(queries, session, message.publicKey);
    phase = "finalize";
    return { request: protocol.request };
  }
  if (phase === "finalize" && message.phase === "finalize") {
    phase = "done";
    const selectedIndex = rows.findIndex(
      ({ scenarioId }) => scenarioId === session.scenarioId,
    );
    const result = await protocol.finalize(message.response, selectedIndex);
    return signPrivateMatch(
      {
        ...result,
        context: session.context,
        receiverSetSize: rows.length,
      },
      process.env.PSI_RECEIPT_PRIVATE_KEY_PATH,
    );
  }
  throw new Error("Unexpected PSI receiver phase");
}

process.on("message", async (message) => {
  try {
    const handler = role === "sender" ? handleSender : handleReceiver;
    const result = await handler(message);
    process.send({ result });
  } catch {
    process.send({ error: "PSI rejected the protocol or dataset" });
  }
});

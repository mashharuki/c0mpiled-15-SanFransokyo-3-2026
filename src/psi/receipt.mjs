import {
  createHash,
  createPrivateKey,
  createPublicKey,
  generateKeyPairSync,
  randomBytes,
  sign,
  verify,
} from "node:crypto";
import { readFileSync } from "node:fs";
import { z } from "zod";
import { maxRecords, protocolId } from "./protocol.mjs";

export const contextSchema = z.string().regex(/^[0-9a-f]{60}$/);
const digestSchema = z.string().regex(/^[0-9a-f]{64}$/);
const unsignedSchema = z.strictObject({
  protocol: z.literal(protocolId),
  context: contextSchema,
  matched: z.boolean(),
  receiverSetSize: z.number().int().min(0).max(maxRecords),
  senderSetSize: z.number().int().min(0).max(maxRecords),
  transcriptDigest: digestSchema,
  inputCommitment: digestSchema.nullable(),
  publicKey: z.string().min(1).max(150),
});
const signedSchema = unsignedSchema.extend({
  signature: z.string().regex(/^[0-9a-f]{128}$/),
});

function signedBytes(record) {
  // The schema declares the canonical field order and rejects extra fields.
  return Buffer.from(JSON.stringify(unsignedSchema.parse(record)));
}

export function signPrivateMatch(
  { context, receiverSetSize, senderSetSize, transcriptDigest, signals },
  privateKeyPath,
) {
  const matched = signals !== null;
  const salt = matched ? randomBytes(16) : null;
  const inputCommitment = matched
    ? createHash("sha256")
        .update(Buffer.from(context, "hex"))
        .update(salt)
        .update(Buffer.from(signals))
        .digest("hex")
    : null;
  const privateKey = privateKeyPath
    ? createPrivateKey(readFileSync(privateKeyPath))
    : generateKeyPairSync("ed25519").privateKey;
  if (privateKey.asymmetricKeyType !== "ed25519")
    throw new Error("Invalid PSI signing key");
  const publicKey = createPublicKey(privateKey).export({
    type: "spki",
    format: "pem",
  });
  const claims = {
    protocol: protocolId,
    context,
    matched,
    receiverSetSize,
    senderSetSize,
    transcriptDigest,
    inputCommitment,
    publicKey,
  };
  const signature = sign(null, signedBytes(claims), privateKey).toString("hex");
  return {
    matched,
    receipt: { ...claims, signature },
    signals,
    salt: salt?.toString("hex") ?? null,
  };
}

export function verifyPrivateMatchReceipt(receipt, context, expectedPublicKey) {
  try {
    const { signature, ...claims } = signedSchema.parse(receipt);
    if (
      claims.context !== context ||
      claims.matched !== (claims.inputCommitment !== null) ||
      (claims.matched &&
        (claims.senderSetSize === 0 || claims.receiverSetSize === 0))
    )
      return false;
    const bundled = createPublicKey(claims.publicKey);
    const pinPath = process.env.PSI_RECEIPT_PUBLIC_KEY_PATH;
    const pinned = expectedPublicKey ?? (pinPath && readFileSync(pinPath));
    if (pinned) {
      const trusted = createPublicKey(pinned);
      if (!trusted.equals(bundled)) return false;
    }
    return (
      bundled.asymmetricKeyType === "ed25519" &&
      verify(null, signedBytes(claims), bundled, Buffer.from(signature, "hex"))
    );
  } catch {
    return false;
  }
}

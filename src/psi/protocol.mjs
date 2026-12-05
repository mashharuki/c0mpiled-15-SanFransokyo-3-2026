import {
  createCipheriv,
  createDecipheriv,
  createHash,
  randomBytes,
} from "node:crypto";
import {
  Evaluation,
  EvaluationRequest,
  generatePublicKey,
  Oprf,
  randomPrivateKey,
  VOPRFClient,
  VOPRFServer,
} from "@cloudflare/voprf-ts";
import { CryptoNoble } from "@cloudflare/voprf-ts/crypto-noble";
import { z } from "zod";

export const protocolId = "rfc9497-voprf-ristretto255-sha512-psi-v1";
export const maxRecords = 64;
const suite = Oprf.Suite.RISTRETTO255_SHA512;
const wireHex = z
  .string()
  .regex(/^(?:[0-9a-f]{2})+$/)
  .max(8192);
const publicKeySchema = z.string().regex(/^[0-9a-f]{64}$/);
const taggedPayload = z.strictObject({
  tag: z.string().regex(/^[0-9a-f]{64}$/),
  sealed: z.string().regex(/^[0-9a-f]{58}$/),
});
const responseSchema = z.strictObject({
  evaluated: wireHex,
  records: z.array(taggedPayload).max(maxRecords),
});

function encodeInput({ capabilityId, context }, id) {
  return Buffer.from(JSON.stringify([protocolId, context, capabilityId, id]));
}

function deriveTokenMaterial(token, purpose) {
  return createHash("sha256")
    .update(`${protocolId}:${purpose}\0`)
    .update(token)
    .digest();
}

function authenticatedMetadata(context, tag) {
  return Buffer.from(`${protocolId}:${context}:${tag}`);
}

function sealSignal(token, context, signal) {
  const tag = deriveTokenMaterial(token, "tag").toString("hex");
  const nonce = randomBytes(12);
  const cipher = createCipheriv(
    "aes-256-gcm",
    deriveTokenMaterial(token, "payload"),
    nonce,
  );
  cipher.setAAD(authenticatedMetadata(context, tag));
  const ciphertext = cipher.update(Buffer.of(signal));
  cipher.final();
  return {
    tag,
    sealed: Buffer.concat([nonce, ciphertext, cipher.getAuthTag()]).toString(
      "hex",
    ),
  };
}

function openSignal(token, context, tag, sealed) {
  const data = Buffer.from(sealed, "hex");
  const nonce = data.subarray(0, 12);
  const ciphertext = data.subarray(12, 13);
  const authTag = data.subarray(13);
  const decipher = createDecipheriv(
    "aes-256-gcm",
    deriveTokenMaterial(token, "payload"),
    nonce,
  );
  decipher.setAAD(authenticatedMetadata(context, tag));
  decipher.setAuthTag(authTag);
  const value = Buffer.concat([
    decipher.update(ciphertext),
    decipher.final(),
  ])[0];
  if (value !== 0 && value !== 1) throw new Error("Invalid PSI signal");
  return value;
}

export async function createSender(records, session) {
  const secretKey = await randomPrivateKey(suite, CryptoNoble);
  const publicKey = Buffer.from(
    generatePublicKey(suite, secretKey, CryptoNoble),
  ).toString("hex");
  const server = new VOPRFServer(suite, secretKey, CryptoNoble);
  return {
    publicKey,
    async evaluate(serialized) {
      const request = EvaluationRequest.deserialize(
        suite,
        Buffer.from(wireHex.parse(serialized), "hex"),
        CryptoNoble,
      );
      if (request.blinded.length === 0 || request.blinded.length > maxRecords) {
        throw new Error("Invalid PSI batch size");
      }
      if (
        Buffer.from(request.serialize()).toString("hex") !== serialized ||
        request.blinded.some((item) => item.isIdentity())
      ) {
        throw new Error("Invalid blinded PSI batch");
      }
      const evaluation = await server.blindEvaluate(request);
      const tagged = [];
      for (const { id, signal } of records) {
        const token = await server.evaluate(encodeInput(session, id));
        tagged.push(sealSignal(token, session.context, signal));
      }
      tagged.sort((left, right) => left.tag.localeCompare(right.tag));
      return {
        evaluated: Buffer.from(evaluation.serialize()).toString("hex"),
        records: tagged,
      };
    },
  };
}

export async function createReceiver(records, session, senderKey) {
  const publicKey = Buffer.from(publicKeySchema.parse(senderKey), "hex");
  const client = new VOPRFClient(suite, publicKey, CryptoNoble);
  const [state, request] = await client.blind(
    records.map(({ id }) => encodeInput(session, id)),
  );
  const serialized = Buffer.from(request.serialize()).toString("hex");
  return {
    request: serialized,
    async finalize(message, selectedIndex) {
      const response = responseSchema.parse(message);
      const { evaluated, records: tagged } = response;
      const evaluation = Evaluation.deserialize(
        suite,
        Buffer.from(evaluated, "hex"),
        CryptoNoble,
      );
      if (
        evaluation.mode !== Oprf.Mode.VOPRF ||
        evaluation.evaluated.some((item) => item.isIdentity()) ||
        Buffer.from(evaluation.serialize()).toString("hex") !== evaluated
      ) {
        throw new Error("Invalid verifiable PSI evaluation");
      }
      const tokens = await client.finalize(state, evaluation);
      const byTag = new Map(tagged.map(({ tag, sealed }) => [tag, sealed]));
      if (byTag.size !== tagged.length) throw new Error("Duplicate PSI tags");

      // The receiver looks up only its selected record. All other sender
      // features, including encrypted data for unselected matches, stay sealed.
      const token = tokens[selectedIndex];
      const tag = token && deriveTokenMaterial(token, "tag").toString("hex");
      const sealed = tag && byTag.get(tag);
      const signals = sealed
        ? [
            ...records[selectedIndex].signals,
            openSignal(token, session.context, tag, sealed),
          ]
        : null;
      return {
        signals,
        senderSetSize: tagged.length,
        transcriptDigest: createHash("sha256")
          .update(
            JSON.stringify([
              protocolId,
              session.context,
              senderKey,
              serialized,
              evaluated,
              tagged,
            ]),
          )
          .digest("hex"),
      };
    },
  };
}

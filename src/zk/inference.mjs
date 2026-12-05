import { createHash } from "node:crypto";
import { fileURLToPath } from "node:url";
import { gunzipSync } from "node:zlib";
import {
  BackendType,
  Barretenberg,
  UltraHonkBackend,
  UltraHonkVerifierBackend,
} from "@aztec-foundation/bb.js";
import { Noir } from "@noir-lang/noir_js";
import { compile, createFileManager } from "@noir-lang/noir_wasm";

const scheme = "converge-noir-ultrahonk-bn254-v1";
const proofOptions = { verifierTarget: "evm" };
const shiftedThreshold = 3 * 32768;
// This circuit and the pinned Barretenberg 6.0.0 proof target emit 274 fields.
const proofBytes = 274 * 32;
const maxQueueLength = 24;
const contextHex = /^[a-f0-9]{60}$/;
const saltHex = /^[a-f0-9]{32}$/;
const commitmentHex = /^[a-f0-9]{64}$/;
const bn254ScalarOrder =
  21888242871839275222246405745257275088548364400416034343698204186575808495617n;
let enginePromise;
let queue = Promise.resolve();
let queued = 0;

function isHex(value, pattern) {
  return typeof value === "string" && pattern.test(value);
}

function validSignals(signals) {
  return (
    Array.isArray(signals) &&
    signals.length === 3 &&
    Array.from(signals).every((bit) => bit === 0 || bit === 1)
  );
}

function validWeights(weights) {
  return (
    Array.isArray(weights) &&
    weights.length === 6 &&
    Array.from(weights).every(
      (weight) => Number.isInteger(weight) && weight >= 0 && weight <= 65535,
    )
  );
}

export function computeInputCommitment({ signals, context, salt }) {
  if (
    !validSignals(signals) ||
    !isHex(context, contextHex) ||
    !isHex(salt, saltHex)
  ) {
    throw new TypeError("Invalid inference commitment input");
  }

  return createHash("sha256")
    .update(Buffer.from(context, "hex"))
    .update(Buffer.from(salt, "hex"))
    .update(Buffer.from(signals))
    .digest("hex");
}

function fieldHex(value) {
  return `0x${value.toString(16).padStart(64, "0")}`;
}

function statementInputs(weights, context, inputCommitment, risk) {
  return [
    ...weights.map(fieldHex),
    fieldHex(BigInt(`0x${context}`)),
    fieldHex(risk === "high" ? 1 : 0),
    fieldHex(BigInt(`0x${inputCommitment.slice(0, 32)}`)),
    fieldHex(BigInt(`0x${inputCommitment.slice(32)}`)),
  ];
}

function registerJob(action) {
  if (queued >= maxQueueLength) {
    throw new Error("Inference proof queue is full");
  }
  queued += 1;
  const result = queue.then(action).finally(() => {
    queued -= 1;
  });
  queue = result.then(
    () => {},
    () => {},
  );
  return result;
}

async function createEngine() {
  const circuitDirectory = fileURLToPath(
    new URL("./circuit/", import.meta.url),
  );
  const { program } = await compile(
    createFileManager(circuitDirectory),
    undefined,
    () => {},
    () => {},
  );
  const api = await Barretenberg.new({
    backend: BackendType.Wasm,
    threads: 1,
    // Barretenberg 6.0.0 loads a cold compressed CRS in 2^17-point blocks.
    srsSize: 2 ** 17,
  });
  try {
    const prover = new UltraHonkBackend(program.bytecode, api);
    const verificationKey = await prover.getVerificationKey(proofOptions);
    return {
      noir: new Noir(program),
      prover,
      verifier: new UltraHonkVerifierBackend(api),
      verificationKey,
      circuitId: createHash("sha256")
        .update(gunzipSync(Buffer.from(program.bytecode, "base64")))
        .digest("hex"),
    };
  } catch (error) {
    await api.destroy();
    throw error;
  }
}

function getEngine() {
  enginePromise ??= createEngine().catch((error) => {
    enginePromise = undefined;
    throw error;
  });
  return enginePromise;
}

export async function proveInference({ weights, signals, context, salt }) {
  if (!validWeights(weights)) throw new TypeError("Invalid inference weights");
  const inputCommitment = computeInputCommitment({ signals, context, salt });
  const score = signals.reduce(
    (sum, bit, index) => sum + weights[2 * index + bit],
    0,
  );
  const risk = score > shiftedThreshold ? "high" : "low";
  return registerJob(async () => {
    const { noir, prover, circuitId } = await getEngine();
    const { witness } = await noir.execute({
      weights,
      context: `0x${context}`,
      signals: signals.map(Boolean),
      salt: Array.from(Buffer.from(salt, "hex")),
    });
    const { proof, publicInputs } = await prover.generateProof(
      witness,
      proofOptions,
    );
    const expected = statementInputs(weights, context, inputCommitment, risk);
    if (
      proof.length !== proofBytes ||
      publicInputs.length !== expected.length ||
      !publicInputs.every(
        (value, index) => BigInt(value) === BigInt(expected[index]),
      )
    ) {
      throw new Error("The proved public inputs do not match the inference");
    }
    return {
      scheme,
      circuitId,
      inputCommitment,
      risk,
      proof: Buffer.from(proof).toString("base64"),
    };
  });
}

function decodeProof(value) {
  if (
    typeof value !== "string" ||
    value.length !== Math.ceil(proofBytes / 3) * 4
  ) {
    return null;
  }
  const result = Buffer.from(value, "base64");
  if (result.length !== proofBytes || result.toString("base64") !== value) {
    return null;
  }
  // Barretenberg encodes proof elements as canonical BN254 scalar fields.
  for (let offset = 0; offset < result.length; offset += 32) {
    const value = BigInt(
      `0x${result.subarray(offset, offset + 32).toString("hex")}`,
    );
    if (value >= bn254ScalarOrder) {
      return null;
    }
  }
  return result;
}

export async function verifyInference(
  evidence,
  { weights, context, inputCommitment },
) {
  if (
    ![scheme, "meridian-noir-ultrahonk-bn254-v1"].includes(evidence?.scheme) ||
    !isHex(evidence.circuitId, commitmentHex) ||
    (evidence.risk !== "high" && evidence.risk !== "low") ||
    !validWeights(weights) ||
    !isHex(context, contextHex) ||
    !isHex(inputCommitment, commitmentHex) ||
    evidence.inputCommitment !== inputCommitment
  ) {
    return false;
  }
  const proof = decodeProof(evidence.proof);
  if (!proof) return false;
  const publicInputs = statementInputs(
    weights,
    context,
    inputCommitment,
    evidence.risk,
  );

  return registerJob(async () => {
    const { verifier, verificationKey, circuitId } = await getEngine();
    if (evidence.circuitId !== circuitId) return false;
    try {
      return await verifier.verifyProof(
        { proof, publicInputs, verificationKey },
        proofOptions,
      );
    } catch (error) {
      // The pinned backend throws when a proof field tuple is not a curve point.
      if (error.message === "Deserialized point is not on the curve")
        return false;
      throw error;
    }
  });
}

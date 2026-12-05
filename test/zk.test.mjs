import assert from "node:assert/strict";
import { test } from "node:test";
import {
  computeInputCommitment,
  proveInference,
  verifyInference,
} from "../src/zk/inference.mjs";

const weights = [32767, 33000, 32900, 32500, 32768, 33000];
const context = "ab".repeat(30);
const salt = "000102030405060708090a0b0c0d0e0f";
const high = { weights, context, salt, signals: [1, 0, 1] };

test("the input commitment has a fixed interoperable byte framing", () => {
  assert.equal(
    computeInputCommitment(high),
    "98694b7e91d7db77080eb46b66ec819bfbf33c5b24613b0e8accb345b007871b",
  );
  assert.throws(
    () => computeInputCommitment({ ...high, signals: [2, 0, 1] }),
    TypeError,
  );
  assert.throws(
    () => computeInputCommitment({ ...high, salt: "00".repeat(15) }),
    TypeError,
  );
});

test("UltraHonk verifies private inference and rejects altered claims or proof", async () => {
  const inputCommitment = computeInputCommitment(high);
  const expected = { weights, context, inputCommitment };
  const proof = await proveInference(high);
  assert.equal(proof.risk, "high");
  assert.equal(proof.inputCommitment, inputCommitment);
  assert.equal(proof.scheme, "converge-noir-ultrahonk-bn254-v1");
  assert.match(proof.circuitId, /^[a-f0-9]{64}$/);
  assert.equal(Buffer.from(proof.proof, "base64").length, 8768);
  assert.equal(Object.hasOwn(proof, "signals"), false);
  assert.equal(Object.hasOwn(proof, "salt"), false);
  assert.ok(
    await verifyInference(
      { ...proof, scheme: "meridian-noir-ultrahonk-bn254-v1" },
      expected,
    ),
  );
  assert.ok(await verifyInference(proof, expected));
  assert.equal(
    await verifyInference({ ...proof, risk: "low" }, expected),
    false,
  );
  assert.equal(
    await verifyInference(proof, { ...expected, context: "bc".repeat(30) }),
    false,
  );
  assert.equal(
    await verifyInference(proof, {
      ...expected,
      weights: [32767, 33001, 32900, 32500, 32768, 33000],
    }),
    false,
  );
  const anotherCommitment = computeInputCommitment({
    ...high,
    signals: [0, 0, 1],
  });
  assert.equal(
    await verifyInference(proof, {
      ...expected,
      inputCommitment: anotherCommitment,
    }),
    false,
  );
  assert.equal(
    await verifyInference(
      { ...proof, inputCommitment: anotherCommitment },
      { ...expected, inputCommitment: anotherCommitment },
    ),
    false,
  );

  const corrupted = Buffer.from(proof.proof, "base64");
  corrupted[corrupted.length - 1] ^= 1;
  assert.equal(
    await verifyInference(
      { ...proof, proof: corrupted.toString("base64") },
      expected,
    ),
    false,
  );
  assert.ok(await verifyInference(proof, expected));
});

test("the circuit proves low risk on an exact decision threshold", async () => {
  const input = {
    ...high,
    context: "00".repeat(30),
    weights: [32768, 32768, 32768, 32768, 32768, 32768],
  };
  const actual = await proveInference(input);
  assert.equal(actual.risk, "low");
  assert.ok(
    await verifyInference(actual, {
      weights: input.weights,
      context: input.context,
      inputCommitment: computeInputCommitment(input),
    }),
  );
});

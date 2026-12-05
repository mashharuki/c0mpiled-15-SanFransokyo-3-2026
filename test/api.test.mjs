import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { randomUUID, verify } from "node:crypto";
import { readFile, writeFile } from "node:fs/promises";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

import { getEvaluation } from "../src/model/demo-model.mjs";
import { getPayouts } from "../src/server/economics.mjs";
import {
  contextForUsage,
  inspectPrivateResult,
} from "../src/server/private-evidence.mjs";
import { createDemoHarness } from "./support/demo-server.mjs";

async function setup(t) {
  const demo = await createDemoHarness();
  t.after(demo.dispose);
  return demo;
}

function usageInput(state, capabilityId = "equipment-failure") {
  const capability = state.capabilities.find(({ id }) => id === capabilityId);
  const customer = state.customers.find(({ licenses }) =>
    licenses.includes(capabilityId),
  );
  assert.ok(capability, `Unknown fixture capability ${capabilityId}`);
  assert.ok(customer, `No demo customer has a licence for ${capabilityId}`);
  return {
    requestId: randomUUID(),
    capabilityId,
    customerId: customer.id,
    expectedVersionId: state.activeVersionId,
    scenarioId: capability.scenarios[0].id,
    quantity: 1,
  };
}

function evaluationPath({ capabilityId, expectedVersionId }) {
  return `/api/evaluations?${new URLSearchParams({ capabilityId, versionId: expectedVersionId })}`;
}

function assertError(result, expectedStatus) {
  if (expectedStatus === undefined) {
    assert.ok(
      result.status >= 400,
      `Expected a rejected request, got ${result.status}`,
    );
  } else {
    assert.equal(result.status, expectedStatus, JSON.stringify(result.data));
  }
  assert.equal(typeof result.data.error.code, "string");
  assert.equal(typeof result.data.error.message, "string");
}

test("FR-001/FR-002/FR-007/FR-008: signed contributions and evaluations expose proof metadata only", async (t) => {
  const demo = await setup(t);
  const state = await demo.request("/api/state");
  assert.equal(state.status, 200);
  assert.equal(state.data.activeVersionId, "v1");
  assert.ok(state.data.audit.valid);
  assert.deepEqual(state.data.receipts, []);

  for (const contribution of state.data.contributions) {
    assert.equal(contribution.verified, true);
    assert.match(contribution.commitment, /^[\da-f]{64}$/i);
    assert.ok(Buffer.from(contribution.signature, "base64").length > 0);
    assert.match(contribution.publicKey, /BEGIN PUBLIC KEY/);
    assert.ok(
      verify(
        null,
        Buffer.from(contribution.commitment, "hex"),
        contribution.publicKey,
        Buffer.from(contribution.signature, "base64"),
      ),
    );
  }

  const evaluation = await demo.request(evaluationPath(usageInput(state.data)));
  assert.equal(evaluation.status, 200);
  assert.ok(evaluation.data.id);
  assert.equal(evaluation.data.coalitions.length, 8);
  for (const entry of evaluation.data.coalitions) {
    assert.deepEqual(Object.keys(entry).sort(), ["correct", "organizationIds"]);
  }
  const audit = await demo.request("/api/audit");
  assert.equal(audit.status, 200);
  assert.ok(audit.data.valid);
  assert.equal(audit.data.signatures.length, state.data.contributions.length);
  assert.ok(audit.data.signatures.every(({ valid }) => valid));
});

test("FR-005: licensed usage records an exact-cent settlement using the original evaluation weights", async (t) => {
  const { request } = await setup(t);
  const { data: state } = await request("/api/state");
  const input = usageInput(state);
  const { data: evaluation } = await request(evaluationPath(input));
  const { status, data } = await request("/api/usage", input);

  assert.equal(status, 201, JSON.stringify(data));
  assert.equal(data.replayed, false);
  const { receipt } = data;
  assert.ok(receipt.id);
  assert.ok(Number.isFinite(Date.parse(receipt.createdAt)));
  assert.equal(receipt.requestId, input.requestId);
  assert.equal(receipt.customerId, input.customerId);
  assert.equal(receipt.capabilityId, input.capabilityId);
  assert.equal(receipt.scenarioId, input.scenarioId);
  assert.equal(receipt.versionId, input.expectedVersionId);
  assert.equal(receipt.quantity, input.quantity);
  assert.equal(receipt.currency, "USD");
  assert.equal(receipt.unitPriceCents, 10_000);
  assert.equal(receipt.grossCents, receipt.unitPriceCents * receipt.quantity);
  assert.equal(receipt.evaluationId, evaluation.id);
  assert.equal(receipt.benchmarkId, evaluation.benchmarkId);
  assert.equal(receipt.policyId, state.policy.id);
  assert.ok(["low", "high"].includes(receipt.prediction.risk));
  assert.deepEqual(Object.keys(receipt.prediction), ["risk"]);
  const { context, matchReceipt, inferenceProof } = receipt.privateEvidence;
  assert.equal(matchReceipt.context, context);
  assert.equal(matchReceipt.matched, true);
  assert.equal(inferenceProof.inputCommitment, matchReceipt.inputCommitment);
  assert.equal(inferenceProof.risk, receipt.prediction.risk);
  assert.equal(Object.hasOwn(inferenceProof, "proof"), false);
  assert.equal(data.audit.count, state.audit.count + 1);

  const byKind = Map.groupBy(receipt.payouts, ({ kind }) => kind);
  assert.equal(byKind.get("compute").length, 1);
  assert.equal(byKind.get("platform").length, 1);
  const [compute] = byKind.get("compute");
  const [platform] = byKind.get("platform");
  assert.equal(
    compute.cents,
    (receipt.grossCents * state.policy.computeBps) / 10_000,
  );
  assert.equal(
    platform.cents,
    (receipt.grossCents * state.policy.platformBps) / 10_000,
  );
  const pool = receipt.grossCents - compute.cents - platform.cents;
  const payouts = byKind.get("contributor");
  assert.ok(payouts.length > 0);
  assert.equal(
    payouts.reduce((total, { cents }) => total + cents, 0),
    pool,
  );
  const totalWeight = evaluation.allocations.reduce(
    (sum, { shapleyUnits }) => sum + Math.max(0, shapleyUnits),
    0,
  );

  // Compute the expected residual pennies from the raw calibrated weights,
  // preserving the deterministic payout tie order defined by the plan.
  const expected = evaluation.allocations
    .map(({ organizationId, shapleyUnits, shareBps }) => {
      const numerator = pool * Math.max(0, shapleyUnits);
      return {
        organizationId,
        shareBps,
        cents: Math.floor(numerator / totalWeight),
        remainder: numerator % totalWeight,
      };
    })
    .sort(
      (a, b) =>
        b.remainder - a.remainder ||
        a.organizationId.localeCompare(b.organizationId),
    );
  const residual = pool - expected.reduce((sum, { cents }) => sum + cents, 0);
  for (const [
    index,
    { organizationId, cents, shareBps },
  ] of expected.entries()) {
    const expectedCents = cents + Number(index < residual);
    const payout = payouts.find(
      ({ recipientId }) => recipientId === organizationId,
    );
    assert.equal(payout?.cents ?? 0, expectedCents);
    if (payout) assert.equal(payout.shareBps, shareBps);
  }
  const final = receipt.payouts.reduce((sum, payout) => {
    assert.ok(Number.isInteger(payout.cents) && payout.cents >= 0);
    return sum + payout.cents;
  }, 0);
  assert.equal(final, receipt.grossCents);
});

test("FR-004/SC-003: licence denial, stale version, and malformed inputs leave the ledger unchanged", async (t) => {
  const { request } = await setup(t);
  const { data: state } = await request("/api/state");
  const input = usageInput(state);
  const unlicensed = state.customers.find(
    ({ licenses }) => !licenses.includes(input.capabilityId),
  );
  assert.ok(unlicensed, "Expected an unlicensed demo customer");
  assertError(
    await request("/api/usage", { ...input, customerId: unlicensed.id }),
    403,
  );
  assertError(
    await request("/api/usage", { ...input, expectedVersionId: "v2" }),
    409,
  );

  for (const changes of [
    { quantity: 0 },
    { quantity: 51 },
    { quantity: 1.5 },
    { requestId: "not-a-uuid" },
    { scenarioId: "unknown-scenario" },
  ]) {
    assertError(await request("/api/usage", { ...input, ...changes }));
  }

  const unmatched = await request("/api/usage", {
    ...input,
    scenarioId: "unmatched-record",
  });
  assertError(unmatched, 422);
  assert.equal(unmatched.data.error.code, "NO_PRIVATE_MATCH");

  const { data: after } = await request("/api/state");
  assert.equal(after.audit.count, state.audit.count);
  assert.equal(after.audit.head, state.audit.head);
  assert.deepEqual(after.receipts, []);
});

test("FR-005/SC-003: concurrent requests with one UUID settle once and reject conflicting reuse", async (t) => {
  const { request } = await setup(t);
  const { data: state } = await request("/api/state");
  const input = {
    ...usageInput(state),
    requestId: "a17e8cf9-438c-4462-91a0-fc481320c66c",
  };
  const attempts = await Promise.all(
    Array.from({ length: 4 }, () => request("/api/usage", input)),
  );
  assert.deepEqual(
    attempts.map(({ status }) => status).sort(),
    [200, 200, 200, 201],
  );
  const original = attempts.find(({ status }) => status === 201).data.receipt;
  for (const attempt of attempts) {
    assert.deepEqual(attempt.data.receipt, original);
    assert.equal(attempt.data.replayed, attempt.status === 200);
  }
  const mixedCase = {
    ...input,
    requestId: "A17e8cF9-438c-4462-91A0-Fc481320c66C",
  };
  const replay = await request("/api/usage", mixedCase);
  assert.equal(replay.status, 200);
  assert.ok(replay.data.replayed);
  assert.deepEqual(replay.data.receipt, original);
  assertError(await request("/api/usage", { ...mixedCase, quantity: 2 }), 409);

  const { data: after } = await request("/api/state");
  assert.equal(after.audit.count, state.audit.count + 1);
  assert.deepEqual(after.receipts, [original]);
});

test("FR-006/SC-004: activation and restart preserve earlier receipts, pricing, and identity", async (t) => {
  const { request, restart } = await setup(t);
  const { data: initial } = await request("/api/state");
  const oldInput = usageInput(initial);
  const original = await request("/api/usage", oldInput);
  assert.equal(original.status, 201);
  const originalReceipt = original.data.receipt;

  const activation = { versionId: "v2", expectedVersionId: "v1" };
  const activated = await request("/api/versions/activate", activation);
  assert.equal(activated.status, 200);
  assert.equal(activated.data.activeVersionId, "v2");
  const activationCount = activated.data.audit.count;
  const repeated = await request("/api/versions/activate", {
    ...activation,
    expectedVersionId: "v2",
  });
  assert.equal(repeated.status, 200);
  assert.equal(repeated.data.audit.count, activationCount);

  await restart();
  const { data: updated } = await request("/api/state");
  assert.equal(updated.activeVersionId, "v2");
  assert.deepEqual(updated.receipts, [originalReceipt]);
  const replay = await request("/api/usage", oldInput);
  assert.equal(replay.status, 200);
  assert.deepEqual(replay.data.receipt, originalReceipt);

  const followup = await request("/api/usage", usageInput(updated));
  assert.equal(followup.status, 201);
  assert.equal(followup.data.receipt.versionId, "v2");
  assert.notEqual(
    followup.data.receipt.evaluationId,
    originalReceipt.evaluationId,
  );
  assert.equal(followup.data.receipt.benchmarkId, originalReceipt.benchmarkId);
  const { data: finish } = await request("/api/state");
  assert.deepEqual(finish.receipts, [followup.data.receipt, originalReceipt]);
  assert.ok(finish.audit.valid);

  const rollback = await request("/api/versions/activate", {
    versionId: "v1",
    expectedVersionId: "v2",
  });
  assert.equal(rollback.status, 200);
  const { data: rolledBack } = await request("/api/state");
  assert.equal(rolledBack.activeVersionId, "v1");
  assert.deepEqual(rolledBack.receipts, finish.receipts);
  const afterRollback = await request("/api/usage", usageInput(rolledBack));
  assert.equal(afterRollback.status, 201);
  assert.equal(
    afterRollback.data.receipt.evaluationId,
    originalReceipt.evaluationId,
  );
  assert.deepEqual(afterRollback.data.receipt.payouts, originalReceipt.payouts);
});

test("FR-006: a changed fitted release cannot settle usage under a published model ID", async (t) => {
  const { request } = await setup(t);
  const { data: initial } = await request("/api/state");
  const evaluation = getEvaluation("equipment-failure", "v1");
  const originalId = evaluation.id;
  evaluation.id = "evaluation-rebuilt-with-different-fit";
  try {
    const result = await request("/api/usage", usageInput(initial));
    assert.equal(result.status, 503);
    assert.equal(result.data.error.code, "EVALUATION_CHANGED");
    const { data: after } = await request("/api/state");
    assert.deepEqual(after.audit, initial.audit);
    assert.deepEqual(after.receipts, []);
    const snapshot = await request(
      "/api/evaluations?capabilityId=equipment-failure&versionId=v1",
    );
    assert.equal(snapshot.data.id, originalId);
  } finally {
    evaluation.id = originalId;
  }
});

test("FR-007/SC-004: audit export includes the chain and tampering makes the ledger read-only", async (t) => {
  const demo = await setup(t);
  const { data: state } = await demo.request("/api/state");
  const input = usageInput(state);
  assert.equal((await demo.request("/api/usage", input)).status, 201);

  const exportResult = await demo.request("/api/audit/export");
  assert.equal(exportResult.status, 200);
  assert.match(exportResult.headers.get("content-disposition"), /attachment/i);
  assert.ok(JSON.stringify(exportResult.data).includes(input.requestId));
  const { data: original } = await demo.request("/api/audit");
  assert.ok(original.valid);
  assert.equal(original.events.at(-1).type, "usage.settled");
  assert.equal(original.head, original.events.at(-1).hash);

  const exportPath = `${demo.ledgerPath}.export`;
  await writeFile(exportPath, JSON.stringify(exportResult.data));
  const cli = fileURLToPath(
    new URL("../scripts/verify-ledger.mjs", import.meta.url),
  );
  function verifyOffline(path, expectedHead) {
    return spawnSync(process.execPath, [cli, path, expectedHead], {
      encoding: "utf8",
    });
  }
  const clean = verifyOffline(exportPath, original.head);
  assert.equal(clean.status, 0, clean.stderr);
  const verified = JSON.parse(clean.stdout);
  assert.equal(verified.valid, true);
  assert.deepEqual(verified.privateProofs, {
    verified: 1,
    legacy: 0,
    failed: 0,
  });

  await t.test(
    "PRIV-002: a valid match and proof require a receiver key on the release",
    async () => {
      const release = original.events[0].payload;
      const { capabilityId, privateEvidence } = original.events.at(-1).payload;
      const published = release.assessments.find(
        (assessment) => assessment.capabilityId === capabilityId,
      );
      const { context } = privateEvidence;
      const knownKey = await inspectPrivateResult(
        privateEvidence,
        context,
        release,
        published,
      );
      assert.equal(knownKey.valid, true);
      assert.equal(knownKey.matched, true);

      const missingKey = {
        ...release,
        proofPolicy: { id: release.proofPolicy.id },
      };
      assert.deepEqual(
        await inspectPrivateResult(
          privateEvidence,
          context,
          missingKey,
          published,
        ),
        { valid: false },
      );
    },
  );

  await demo.close();
  const ledger = JSON.parse(await readFile(demo.ledgerPath, "utf8"));
  const shortenedPath = `${exportPath}.shortened`;
  await writeFile(
    shortenedPath,
    JSON.stringify({ ...ledger, events: ledger.events.slice(0, -1) }),
  );
  const shortened = verifyOffline(shortenedPath, original.head);
  assert.equal(shortened.status, 1, shortened.stderr);
  assert.ok(
    JSON.parse(shortened.stdout).errors.some((error) =>
      error.includes("checkpoint"),
    ),
  );

  ledger.events.at(-1).previousHash = "f".repeat(64);
  await writeFile(demo.ledgerPath, JSON.stringify(ledger));
  const changed = verifyOffline(demo.ledgerPath, original.head);
  assert.equal(changed.status, 1, changed.stderr);
  assert.equal(JSON.parse(changed.stdout).valid, false);
  await demo.restart();

  const audit = await demo.request("/api/audit");
  assert.equal(audit.status, 200);
  assert.equal(audit.data.valid, false);
  assert.ok(audit.data.errors.length > 0);
  assertError(
    await demo.request("/api/usage", { ...input, requestId: randomUUID() }),
    503,
  );
  assertError(
    await demo.request("/api/versions/activate", {
      versionId: "v2",
      expectedVersionId: "v1",
    }),
    503,
  );
  const { data: after } = await demo.request("/api/audit");
  assert.equal(after.count, original.count);
  assert.equal(after.valid, false);
});

test("TRN-001/TRN-002/TRN-003/TRN-004: training runs reproduce the published evaluation and stay off the ledger", async (t) => {
  const { request } = await setup(t);
  const options = await request("/api/training/options");
  assert.equal(options.status, 200);
  const capability = options.data.capabilities.find(
    ({ id }) => id === "equipment-failure",
  );
  assert.ok(capability);
  const before = await request("/api/state");

  const published = await request("/api/training-runs", {
    capabilityId: capability.id,
    sources: options.data.organizations.map(({ id }) => ({
      organizationId: id,
      dataVersionId: "v1",
    })),
    trainingSize: 1_024,
    prior: 1,
  });
  assert.equal(published.status, 201);
  const reference = getEvaluation(capability.id, "v1");
  assert.deepEqual(published.data.evaluation.coalitions, reference.coalitions);
  assert.deepEqual(
    published.data.evaluation.allocations,
    reference.allocations,
  );
  assert.equal(published.data.curve.at(-1).correct, reference.fullCorrect);

  const partial = await request("/api/training-runs", {
    capabilityId: capability.id,
    sources: [{ organizationId: "forge-industries", dataVersionId: "v2" }],
    trainingSize: 256,
    prior: 0.5,
  });
  assert.equal(partial.status, 201);
  const shares = Object.fromEntries(
    partial.data.evaluation.allocations.map(({ organizationId, shareBps }) => [
      organizationId,
      shareBps,
    ]),
  );
  assert.deepEqual(shares, {
    materialworks: 0,
    "forge-industries": 10_000,
    "meridian-logistics": 0,
  });

  for (const invalid of [
    {
      capabilityId: "nope",
      sources: [{ organizationId: "materialworks", dataVersionId: "v1" }],
      trainingSize: 256,
      prior: 1,
    },
    {
      capabilityId: capability.id,
      sources: [{ organizationId: "materialworks", dataVersionId: "v2" }],
      trainingSize: 256,
      prior: 1,
    },
    {
      capabilityId: capability.id,
      sources: [
        { organizationId: "materialworks", dataVersionId: "v1" },
        { organizationId: "materialworks", dataVersionId: "v1" },
      ],
      trainingSize: 256,
      prior: 1,
    },
    {
      capabilityId: capability.id,
      sources: [{ organizationId: "materialworks", dataVersionId: "v1" }],
      trainingSize: 300,
      prior: 1,
    },
  ]) {
    assert.equal((await request("/api/training-runs", invalid)).status, 400);
  }

  const runs = await request("/api/training-runs");
  assert.deepEqual(
    runs.data.runs.map(({ id }) => id),
    [partial.data.id, published.data.id],
  );
  const after = await request("/api/state");
  assert.equal(after.data.activeVersionId, before.data.activeVersionId);
  assert.equal(after.data.audit.head, before.data.audit.head);
});

test("historical releases preserve their platform recipient and proof context", () => {
  const terms = {
    id: "commercial-terms-1",
    computeBps: 2000,
    platformBps: 1500,
    platformRecipient: "Meridian Platform",
  };
  const payouts = getPayouts(
    50,
    [{ organizationId: "company", shapleyUnits: 1, shareBps: 10000 }],
    [],
    terms,
  );
  assert.equal(payouts[1].recipientId, "meridian-platform");
  const release = {
    versionId: "v1",
    policy: terms,
    proofPolicy: {
      id: "meridian-private-usage-v1",
      receiverPublicKey: "public-key",
    },
  };
  const input = {
    requestId: "request",
    customerId: "company",
    capabilityId: "capability",
    scenarioId: "scenario",
    quantity: 1,
  };
  const assessment = {
    unitPriceCents: 50,
    evaluation: { id: "benchmark" },
    modelFingerprint: "fingerprint",
  };
  assert.equal(
    contextForUsage(input, release, assessment),
    "d63bf7d7c943742d3ccdfd222182dbaa46a5da94f50ea8d6ff04b428cbab",
  );
});

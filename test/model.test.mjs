import assert from "node:assert/strict";
import { test } from "node:test";

import { allocateInteger } from "../src/model/allocate-integer.mjs";
import {
  capabilities,
  consortium,
  contributionManifests,
  getEvaluation,
  organizations,
  predict,
  versions,
} from "../src/model/demo-model.mjs";

function coalitionKey(ids) {
  return [...ids].sort().join(",");
}

test("FR-001: the catalog links contribution digests to organizations, versions, and capabilities", () => {
  assert.ok(consortium.name);
  assert.equal(organizations.length, 3);
  assert.deepEqual(versions.map(({ id }) => id).sort(), ["v1", "v2"]);
  assert.deepEqual(capabilities.map(({ id }) => id).sort(), [
    "delivery-risk",
    "equipment-failure",
  ]);

  const contributorIds = new Set();
  for (const manifest of contributionManifests) {
    contributorIds.add(manifest.organizationId);
    assert.match(manifest.artifactDigest, /^[\da-f]{64}$/i);
    assert.ok(manifest.versionIds.length > 0);
    assert.ok(manifest.capabilityIds.length > 0);
    assert.ok(
      manifest.versionIds.every((id) =>
        versions.some((version) => version.id === id),
      ),
    );
    assert.ok(
      manifest.capabilityIds.every((id) =>
        capabilities.some((capability) => capability.id === id),
      ),
    );
  }
  assert.deepEqual(contributorIds, new Set(organizations.map(({ id }) => id)));
});

test("FR-002/FR-003: all eight coalition scores reproduce the exact economic schedule", () => {
  const organizationIds = organizations.map(({ id }) => id);
  for (const capability of capabilities) {
    for (const version of versions) {
      const result = getEvaluation(capability.id, version.id);
      assert.equal(result.capabilityId, capability.id);
      assert.equal(result.versionId, version.id);
      assert.ok(result.sampleCount > 0);
      assert.ok(Number.isInteger(result.sampleCount));
      assert.deepEqual(getEvaluation(capability.id, version.id), result);
      assert.equal(result.coalitions.length, 8);
      assert.equal(result.allocations.length, 3);

      const scores = new Map(
        result.coalitions.map(({ organizationIds: ids, correct }) => {
          assert.ok(ids.every((id) => organizationIds.includes(id)));
          assert.equal(new Set(ids).size, ids.length);
          assert.ok(Number.isInteger(correct));
          assert.ok(correct >= 0 && correct <= result.sampleCount);
          return [coalitionKey(ids), correct];
        }),
      );
      assert.equal(scores.size, 8);
      assert.equal(scores.get(""), result.baselineCorrect);
      assert.equal(
        scores.get(coalitionKey(organizationIds)),
        result.fullCorrect,
      );
      assert.ok(result.fullCorrect > result.baselineCorrect);

      let totalMarginalUnits = 0;
      let totalShareBps = 0;
      const allocationIds = result.allocations.map(
        ({ organizationId }) => organizationId,
      );
      assert.deepEqual(new Set(allocationIds), new Set(organizationIds));
      for (const allocation of result.allocations) {
        const others = organizationIds.filter(
          (id) => id !== allocation.organizationId,
        );
        const allWithout = scores.get(coalitionKey(others));
        assert.equal(allocation.withoutCorrect, allWithout);

        let numerator = 0;
        for (const { organizationIds: members, correct } of result.coalitions) {
          if (members.includes(allocation.organizationId)) continue;
          const scoreWithContributor = scores.get(
            coalitionKey([...members, allocation.organizationId]),
          );
          // With three players, empty and full predecessor sets each occur in
          // two of the six orders. Each one-member predecessor occurs once.
          const multiplicity = members.length === 1 ? 1 : 2;
          numerator += multiplicity * (scoreWithContributor - correct);
        }

        assert.equal(allocation.shapleyUnits, numerator);
        assert.ok(Number.isInteger(allocation.shareBps));
        assert.ok(allocation.shareBps >= 0);
        if (numerator <= 0) assert.equal(allocation.shareBps, 0);
        totalMarginalUnits += allocation.shapleyUnits;
        totalShareBps += allocation.shareBps;
      }
      assert.equal(
        totalMarginalUnits,
        6 * (result.fullCorrect - result.baselineCorrect),
      );
      assert.equal(totalShareBps, 10_000);

      for (const allocation of result.allocations) {
        const positiveWeight = Math.max(0, allocation.shapleyUnits);
        const totalWeight = result.allocations.reduce(
          (sum, { shapleyUnits }) => sum + Math.max(0, shapleyUnits),
          0,
        );
        const exactBps = (10_000 * positiveWeight) / totalWeight;
        assert.ok(Math.abs(allocation.shareBps - exactBps) < 1);
      }
    }
  }
});

test("SC-002: versions keep the same holdout while schedules change across versions and capabilities", () => {
  const schedulesFor = (result) =>
    Object.fromEntries(
      result.allocations.map(({ organizationId, shareBps }) => [
        organizationId,
        shareBps,
      ]),
    );

  for (const capability of capabilities) {
    const initial = getEvaluation(capability.id, "v1");
    const update = getEvaluation(capability.id, "v2");
    assert.notEqual(initial.id, update.id);
    assert.equal(initial.benchmarkId, update.benchmarkId);
    assert.equal(initial.sampleCount, update.sampleCount);
    assert.equal(initial.baselineCorrect, update.baselineCorrect);
    assert.notDeepEqual(schedulesFor(initial), schedulesFor(update));
  }

  const equipment = getEvaluation("equipment-failure", "v1");
  const delivery = getEvaluation("delivery-risk", "v1");
  assert.notEqual(equipment.benchmarkId, delivery.benchmarkId);
  assert.notDeepEqual(schedulesFor(equipment), schedulesFor(delivery));
});

test("FR-004: each published scenario yields a deterministic bounded prediction", () => {
  for (const capability of capabilities) {
    assert.ok(capability.scenarios.length >= 2);
    for (const { id: versionId } of versions) {
      const outcomes = new Set();
      for (const { id: scenarioId } of capability.scenarios) {
        const result = predict(capability.id, versionId, scenarioId);
        if (scenarioId === "unmatched-record") {
          assert.equal(result, undefined);
          continue;
        }
        assert.ok(result.probability >= 0 && result.probability <= 1);
        assert.deepEqual(predict(capability.id, versionId, scenarioId), result);
        outcomes.add(result.risk);
      }
      assert.deepEqual(outcomes, new Set(["low", "high"]));
    }
  }
  assert.equal(
    predict("equipment-failure", "v1", "unknown-scenario"),
    undefined,
  );
  assert.equal(getEvaluation("unknown-capability", "v1"), undefined);
  assert.equal(
    getEvaluation("equipment-failure", "unknown-version"),
    undefined,
  );
});

test("FR-003/FR-005: integer remainders break ties by ID and cannot allocate to zero weights", () => {
  const weights = [
    { id: "zeta", weight: 1 },
    { id: "alpha", weight: 1 },
    { id: "beta", weight: 0 },
  ];
  assert.deepEqual(allocateInteger(1, weights), [0, 1, 0]);
  assert.deepEqual(allocateInteger(3, weights), [1, 2, 0]);
  assert.throws(
    () => allocateInteger(1, [{ id: "alpha", weight: 0 }]),
    /positive total weight/,
  );
});

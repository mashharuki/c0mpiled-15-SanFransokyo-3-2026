import { allocateInteger } from "../model/allocate-integer.mjs";

export const policy = {
  id: "commercial-terms-1",
  computeBps: 2000,
  platformBps: 1500,
  computeRecipient: "Northstar Compute",
  platformRecipient: "Converge Platform",
};

const basisPoints = 10_000;

export function getPayouts(grossCents, allocations, organizations, terms) {
  const computeCents = Math.floor(
    (grossCents * terms.computeBps) / basisPoints,
  );
  const platformCents = Math.floor(
    (grossCents * terms.platformBps) / basisPoints,
  );
  const pool = grossCents - computeCents - platformCents;
  const weights = allocations.map(({ organizationId, shapleyUnits }) => ({
    id: organizationId,
    weight: Math.max(0, shapleyUnits),
  }));
  const payouts = allocateInteger(pool, weights);

  return [
    {
      kind: "compute",
      recipientId: "northstar-compute",
      name: terms.computeRecipient,
      cents: computeCents,
      shareBps: terms.computeBps,
    },
    {
      kind: "platform",
      recipientId:
        terms.platformRecipient === "Meridian Platform"
          ? "meridian-platform"
          : "converge-platform",
      name: terms.platformRecipient,
      cents: platformCents,
      shareBps: terms.platformBps,
    },
    ...allocations.map(({ organizationId, shareBps }, index) => ({
      kind: "contributor",
      recipientId: organizationId,
      name:
        organizations.find(({ id }) => id === organizationId)?.name ??
        organizationId,
      cents: payouts[index],
      shareBps,
    })),
  ];
}

export function receiptMatchesRelease(receipt, release) {
  const published = release.assessments.find(
    ({ capabilityId }) => capabilityId === receipt.capabilityId,
  );
  if (
    !published ||
    !release.licenses.some(
      ({ id, licenses }) =>
        id === receipt.customerId && licenses.includes(receipt.capabilityId),
    ) ||
    !Number.isInteger(receipt.quantity) ||
    receipt.quantity < 1 ||
    receipt.quantity > 50 ||
    receipt.currency !== "USD" ||
    receipt.unitPriceCents !== published.unitPriceCents ||
    receipt.grossCents !== receipt.quantity * published.unitPriceCents ||
    receipt.versionId !== release.versionId ||
    receipt.policyId !== release.policy.id ||
    receipt.evaluationId !== published.evaluation.id ||
    receipt.benchmarkId !== published.evaluation.benchmarkId ||
    !Array.isArray(receipt.payouts)
  )
    return false;

  const expected = getPayouts(
    receipt.grossCents,
    published.evaluation.allocations,
    [],
    release.policy,
  );
  if (receipt.payouts.length !== expected.length) return false;
  return expected.every(({ kind, recipientId, cents, shareBps }, index) => {
    const item = receipt.payouts[index];
    return (
      kind === item?.kind &&
      recipientId === item.recipientId &&
      cents === item.cents &&
      shareBps === item.shareBps
    );
  });
}

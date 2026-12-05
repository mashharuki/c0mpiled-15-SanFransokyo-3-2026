import { createHash } from "node:crypto";
import { allocateInteger } from "./allocate-integer.mjs";

export const consortium = {
  name: "Industrial Reliability Consortium",
  description:
    "Three industrial partners pool synthetic model signals to evaluate equipment and shipping risks.",
};

export const organizations = [
  {
    id: "materialworks",
    name: "MaterialWorks",
    initials: "MW",
    role: "Materials data",
    color: "#2f6bec",
  },
  {
    id: "forge-industries",
    name: "Forge Industries",
    initials: "FI",
    role: "Expert labels",
    color: "#0e8c79",
  },
  {
    id: "meridian-logistics",
    name: "Meridian Logistics",
    initials: "ML",
    role: "Operational feedback",
    color: "#9a5613",
  },
];

export const capabilities = [
  {
    id: "equipment-failure",
    name: "Equipment Failure",
    description: "Flag a production line at risk of a mechanical failure.",
    unitPriceCents: 10_000,
    scenarios: [
      {
        id: "stable-line",
        name: "Stable production line",
        description:
          "Material checks, vibration readings and maintenance signals are normal.",
      },
      {
        id: "bearing-wear",
        name: "Bearing wear",
        description: "Abnormal material and vibration signals are present.",
      },
      {
        id: "unmatched-record",
        name: "Unmatched record",
        description:
          "A maintenance record with no corresponding supplier record.",
      },
    ],
  },
  {
    id: "delivery-risk",
    name: "Delivery Risk",
    description: "Identify a shipment that may miss its agreed arrival window.",
    unitPriceCents: 8_000,
    scenarios: [
      {
        id: "routine-shipment",
        name: "Routine shipment",
        description: "Production and route signals are normal.",
      },
      {
        id: "port-congestion",
        name: "Port congestion",
        description: "Production backlog and route congestion are present.",
      },
      {
        id: "unmatched-record",
        name: "Unmatched record",
        description: "A shipping record with no corresponding supplier record.",
      },
    ],
  },
];

export const versions = [
  {
    id: "v1",
    name: "Model V1",
    description: "Initial consortium signals for both industrial capabilities.",
  },
  {
    id: "v2",
    name: "Model V2",
    description:
      "Improved fault labels from Forge Industries and route feedback from Meridian Logistics.",
  },
];

const trainingSize = 1_024;
const benchmarkSize = 240;
const scoreScale = 1_000;
const weightOffset = 32_768;
const method = "Exact Shapley · 6 contributor orders · held-out accuracy";
const featureProfiles = {
  "equipment-failure": {
    seed: 73_271,
    reliability: { v1: [0.78, 0.69, 0.71], v2: [0.78, 0.84, 0.71] },
    scenarioSignals: {
      "stable-line": [0, 0, 0],
      "bearing-wear": [1, 1, 0],
    },
    signalNames: [
      "Material properties",
      "Bearing fault labels",
      "Maintenance feedback",
    ],
  },
  "delivery-risk": {
    seed: 128_843,
    reliability: { v1: [0.64, 0.75, 0.76], v2: [0.64, 0.75, 0.83] },
    scenarioSignals: {
      "routine-shipment": [1, 0, 0],
      "port-congestion": [0, 1, 1],
    },
    signalNames: ["Batch readiness", "Production backlog", "Route feedback"],
  },
};
const organizationIds = organizations.map(({ id }) => id);
const allContributors = (1 << organizations.length) - 1;

// Balanced labels and reproducible, independent noise draws. Each held-out
// case keeps its label and noise draws when evaluated by either model version.
function syntheticFixture(seed, size) {
  let state = seed;
  function nextDraw() {
    state ^= state << 13;
    state ^= state >>> 17;
    state ^= state << 5;
    return (state >>> 0) / 2 ** 32;
  }

  return Array.from({ length: size }, (_, index) => ({
    label: index % 2,
    draws: organizations.map(() => nextDraw()),
  }));
}

function signalsFor({ label, draws }, reliability) {
  return draws.map((draw, index) =>
    draw < reliability[index] ? label : 1 - label,
  );
}

function fitModel(fixture, reliability, prior = 1) {
  const model = organizations.map(() => [prior, prior]);
  for (const example of fixture) {
    for (const [index, signal] of signalsFor(example, reliability).entries()) {
      model[index][example.label] += signal;
    }
  }

  const outcomesPerClass = fixture.length / 2 + 2 * prior;
  return model.map((positiveCounts) => {
    const [low, high] = positiveCounts.map((count) => count / outcomesPerClass);
    return {
      positiveCounts,
      observationsPerClass: fixture.length / 2,
      logEvidence: [
        Math.round(scoreScale * Math.log((1 - high) / (1 - low))),
        Math.round(scoreScale * Math.log(high / low)),
      ],
    };
  });
}

function predictScore(model, signals, coalition) {
  return model.reduce(
    (score, feature, index) =>
      coalition & (1 << index)
        ? score + feature.logEvidence[signals[index]]
        : score,
    0,
  );
}

function evaluateCoalitions(model, heldOut, reliability) {
  const counts = Array(allContributors + 1).fill(0);
  for (const example of heldOut) {
    const signals = signalsFor(example, reliability);
    for (let coalition = 0; coalition <= allContributors; coalition += 1) {
      const predictedLabel = Number(
        predictScore(model, signals, coalition) > 0,
      );
      counts[coalition] += Number(predictedLabel === example.label);
    }
  }
  return counts;
}

function joiningOrders(members) {
  if (members.length === 0) {
    return [[]];
  }
  return members.flatMap((member) =>
    joiningOrders(members.filter((other) => other !== member)).map(
      (remaining) => [member, ...remaining],
    ),
  );
}

const orders = joiningOrders(organizations.map((_, index) => index));

function computeAllocations(counts, { allowEmpty = false } = {}) {
  const units = organizations.map(() => 0);
  for (const order of orders) {
    let before = 0;
    for (const index of order) {
      const after = before | (1 << index);
      units[index] += counts[after] - counts[before];
      before = after;
    }
  }
  const weights = units.map((unit, index) => ({
    id: organizationIds[index],
    weight: Math.max(0, unit),
  }));
  const empty = !weights.some(({ weight }) => weight > 0);
  const shares =
    allowEmpty && empty
      ? weights.map(() => 0)
      : allocateInteger(10_000, weights);
  return units.map((unit, index) => ({
    organizationId: organizationIds[index],
    shapleyUnits: unit,
    shareBps: shares[index],
    withoutCorrect: counts[allContributors ^ (1 << index)],
  }));
}

function fingerprint(value) {
  return createHash("sha256").update(JSON.stringify(value)).digest("hex");
}

function makeEvaluation(
  capabilityId,
  versionId,
  counts,
  benchmarkId,
  modelId,
  allocationOptions,
) {
  const assessment = {
    capabilityId,
    versionId,
    benchmarkId,
    sampleCount: benchmarkSize,
    baselineCorrect: counts[0],
    fullCorrect: counts[allContributors],
    method,
    coalitions: counts.map((correct, coalition) => ({
      organizationIds: organizationIds.filter(
        (_, index) => coalition & (1 << index),
      ),
      correct,
    })),
    allocations: computeAllocations(counts, allocationOptions),
  };
  return {
    id: `evaluation-${capabilityId}-${versionId}-${fingerprint({ modelId, assessment }).slice(0, 16)}`,
    ...assessment,
  };
}

const trained = new Map();
const benchmarks = new Map();
for (const { id: capabilityId } of capabilities) {
  const profile = featureProfiles[capabilityId];
  const training = syntheticFixture(profile.seed, trainingSize);
  const heldOut = syntheticFixture(profile.seed ^ 0x5da7, benchmarkSize);
  const benchmarkId = `industrial-${capabilityId}-${fingerprint(heldOut).slice(0, 16)}`;
  benchmarks.set(capabilityId, { heldOut, benchmarkId });
  for (const { id: versionId } of versions) {
    const reliability = profile.reliability[versionId];
    const model = fitModel(training, reliability);
    const counts = evaluateCoalitions(model, heldOut, reliability);
    const modelId = modelFingerprint(model, profile);
    trained.set(`${capabilityId}/${versionId}`, {
      model,
      modelId,
      evaluation: makeEvaluation(
        capabilityId,
        versionId,
        counts,
        benchmarkId,
        modelId,
      ),
    });
  }
}

function modelFingerprint(model, profile) {
  return fingerprint({
    algorithm: "smoothed-binary-likelihood-q1000-v1",
    model: model.map(
      ({ positiveCounts, observationsPerClass, logEvidence }) => ({
        positiveCounts,
        observationsPerClass,
        logEvidence,
      }),
    ),
    scenarios: profile.scenarioSignals,
  });
}

// ---------- candidate training runs (TRN-001..005) ----------

export const trainingOptions = {
  sampleSizes: [128, 256, 512, 1_024, 2_048],
  priors: [0.5, 1, 2],
  defaultSampleSize: trainingSize,
  defaultPrior: 1,
  benchmarkSize,
};

// Data versions each organization can train with, per capability. A later
// version is offered only where that organization's data actually changed.
export function dataVersionsFor(capabilityId) {
  const profile = featureProfiles[capabilityId];
  if (!profile) return undefined;
  return Object.fromEntries(
    organizations.map(({ id }, index) => [
      id,
      versions
        .filter(
          ({ id: versionId }, position) =>
            position === 0 ||
            profile.reliability[versionId][index] !==
              profile.reliability[versions[position - 1].id][index],
        )
        .map(({ id: versionId }) => versionId),
    ]),
  );
}

export function signalNamesFor(capabilityId) {
  return featureProfiles[capabilityId]?.signalNames;
}

// Fit on the chosen sources and score every coalition on the fixed benchmark.
// Excluded sources keep zero evidence, so they add nothing and earn 0%.
export function trainCandidate({
  capabilityId,
  sources,
  trainingSize: size,
  prior,
}) {
  const profile = featureProfiles[capabilityId];
  const { heldOut, benchmarkId } = benchmarks.get(capabilityId);
  const reliability = organizations.map(({ id }, index) => {
    const source = sources.find(({ organizationId }) => organizationId === id);
    return profile.reliability[source?.dataVersionId ?? versions[0].id][index];
  });
  const included = organizations.map(({ id }) =>
    sources.some(({ organizationId }) => organizationId === id),
  );
  const fit = (examples) =>
    fitModel(syntheticFixture(profile.seed, examples), reliability, prior).map(
      (feature, index) =>
        included[index] ? feature : { ...feature, logEvidence: [0, 0] },
    );

  const model = fit(size);
  const counts = evaluateCoalitions(model, heldOut, reliability);
  const modelId = modelFingerprint(model, profile);
  const curve = [];
  for (let examples = 16; examples < size; examples *= 2) {
    curve.push({
      examples,
      correct: evaluateCoalitions(fit(examples), heldOut, reliability)[
        allContributors
      ],
    });
  }
  curve.push({ examples: size, correct: counts[allContributors] });
  return {
    modelId,
    evaluation: makeEvaluation(
      capabilityId,
      "candidate",
      counts,
      benchmarkId,
      modelId,
      { allowEmpty: true },
    ),
    curve,
  };
}

function makeContribution(capabilityId, organization, index, versionIds) {
  const profile = featureProfiles[capabilityId];
  const versionId = versionIds[0];
  const title = profile.signalNames[index];
  const updated = versionId === "v2";
  const { positiveCounts, observationsPerClass } = trained.get(
    `${capabilityId}/${versionId}`,
  ).model[index];
  const artifact = {
    format: "synthetic-signal-model-1",
    capabilityId,
    organizationId: organization.id,
    signal: title,
    trainingSeed: profile.seed,
    trainingReliability: profile.reliability[versionId][index],
    observationsPerClass,
    smoothedPositiveCounts: positiveCounts,
  };
  return {
    id: `contribution-${capabilityId}-${organization.id}-${versionId}`,
    organizationId: organization.id,
    type: updated ? "Model update" : organization.role,
    title: updated ? `${title} update` : title,
    description: `Fitted signal parameters from synthetic ${title.toLowerCase()} examples.`,
    versionIds,
    capabilityIds: [capabilityId],
    artifactDigest: fingerprint(artifact),
  };
}

export const contributionManifests = capabilities.flatMap(
  ({ id: capabilityId }) =>
    organizations.flatMap((organization, index) => {
      const { v1, v2 } = featureProfiles[capabilityId].reliability;
      if (v1[index] === v2[index]) {
        return [
          makeContribution(capabilityId, organization, index, ["v1", "v2"]),
        ];
      }
      return versions.map(({ id }) =>
        makeContribution(capabilityId, organization, index, [id]),
      );
    }),
);

export function getEvaluation(capabilityId, versionId) {
  return trained.get(`${capabilityId}/${versionId}`)?.evaluation;
}

export function getModelFingerprint(capabilityId, versionId) {
  return trained.get(`${capabilityId}/${versionId}`)?.modelId;
}

export function getProofWeights(capabilityId, versionId) {
  return trained
    .get(`${capabilityId}/${versionId}`)
    ?.model.flatMap(({ logEvidence }) =>
      logEvidence.map((weight) => weight + weightOffset),
    );
}

export function predict(capabilityId, versionId, scenarioId) {
  const selection = trained.get(`${capabilityId}/${versionId}`);
  if (!selection) {
    return undefined;
  }
  const scenarios = featureProfiles[capabilityId].scenarioSignals;
  if (!Object.hasOwn(scenarios, scenarioId)) {
    return undefined;
  }
  const score = predictScore(
    selection.model,
    scenarios[scenarioId],
    allContributors,
  );
  return {
    risk: score > 0 ? "high" : "low",
    probability: 1 / (1 + Math.exp(-score / scoreScale)),
  };
}

import { randomUUID } from "node:crypto";
import { readFile } from "node:fs/promises";
import { createServer } from "node:http";
import { extname } from "node:path";
import { z } from "zod";
import {
  capabilities,
  consortium,
  contributionManifests,
  dataVersionsFor,
  getEvaluation,
  getModelFingerprint,
  getProofWeights,
  organizations,
  signalNamesFor,
  trainCandidate,
  trainingOptions,
  versions,
} from "../model/demo-model.mjs";
import { getPayouts, policy } from "./economics.mjs";
import { createLedger } from "./ledger.mjs";
import {
  configurePrivateEvidence,
  contextForUsage,
  inspectPrivateResult,
  runProofWorker,
  verifyAuditProofs,
} from "./private-evidence.mjs";
import { createReviewerAuth } from "./reviewer-auth.mjs";
import { memoryTrainingRuns } from "./training-store.mjs";

const customers = [
  {
    id: "arc-motors",
    name: "Arc Motors",
    licenses: ["equipment-failure", "delivery-risk"],
  },
  {
    id: "harbor-distribution",
    name: "Harbor Distribution",
    licenses: ["delivery-risk"],
  },
  { id: "demo-visitor", name: "Demo Visitor", licenses: [] },
];

const id = z
  .string()
  .min(1)
  .max(64)
  .regex(/^[a-z0-9-]+$/);
const activationSchema = z.strictObject({
  versionId: id,
  expectedVersionId: id,
});
const usageSchema = z.strictObject({
  requestId: z.uuid().transform((value) => value.toLowerCase()),
  customerId: id,
  capabilityId: id,
  expectedVersionId: id,
  scenarioId: id,
  quantity: z.number().int().min(1).max(50),
});
const trainingSchema = z.strictObject({
  capabilityId: id,
  sources: z
    .array(z.strictObject({ organizationId: id, dataVersionId: id }))
    .min(1)
    .max(organizations.length),
  trainingSize: z
    .number()
    .refine((value) => trainingOptions.sampleSizes.includes(value)),
  prior: z.number().refine((value) => trainingOptions.priors.includes(value)),
});
const maxBodyBytes = 16_384;

class RequestError extends Error {
  constructor(status, code, message) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

function fail(status, code, message) {
  throw new RequestError(status, code, message);
}

function json(response, status, body) {
  response.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store",
  });
  response.end(JSON.stringify(body));
}

async function parseBody(request, schema) {
  if (request.headers["content-type"]?.split(";")[0] !== "application/json") {
    fail(415, "JSON_REQUIRED", "Send an application/json request.");
  }
  if (Number(request.headers["content-length"]) > maxBodyBytes) {
    request.resume();
    fail(413, "BODY_TOO_LARGE", "Request body exceeds the demo limit.");
  }

  const raw = await new Promise((resolve, reject) => {
    const chunks = [];
    let size = 0;
    request.on("data", (chunk) => {
      size += chunk.length;
      if (size <= maxBodyBytes) {
        chunks.push(chunk);
      } else {
        reject(
          new RequestError(
            413,
            "BODY_TOO_LARGE",
            "Request body exceeds the demo limit.",
          ),
        );
      }
    });
    request.once("end", () => resolve(Buffer.concat(chunks).toString("utf8")));
    request.once("error", reject);
  });

  let value;
  try {
    value = JSON.parse(raw);
  } catch {
    fail(400, "INVALID_JSON", "The request is not valid JSON.");
  }
  const parsed = schema.safeParse(value);
  if (!parsed.success) {
    const field = parsed.error.issues[0]?.path.join(".");
    fail(
      400,
      "INVALID_INPUT",
      field ? `Invalid value for ${field}.` : "Unexpected request fields.",
    );
  }
  return parsed.data;
}

function checkOrigin(request) {
  const { origin, host } = request.headers;
  if (origin && origin !== `http://${host}` && origin !== `https://${host}`) {
    fail(403, "ORIGIN_DENIED", "Requests must come from the same origin.");
  }
}

function publicAudit({ valid, count, head }) {
  return { valid, count, head };
}

function activeRelease(ledger) {
  return ledger?.events?.findLast(
    (event) => event?.type === "version.activated",
  )?.payload;
}

function previousReceipts(ledger) {
  return ledger.events
    .filter(({ type }) => type === "usage.settled")
    .map(({ payload }) => payload);
}

function describeRelease(versionId, proofPolicy) {
  const assessments = capabilities.map(({ id, unitPriceCents }) => {
    const evaluation = getEvaluation(id, versionId);
    if (!evaluation?.allocations.some(({ shapleyUnits }) => shapleyUnits > 0)) {
      fail(409, "NO_POSITIVE_VALUE", "This version has no payable allocation.");
    }
    return {
      capabilityId: id,
      evaluation,
      modelFingerprint: getModelFingerprint(id, versionId),
      weights: getProofWeights(id, versionId),
      contributionIds: contributionManifests
        .filter(
          ({ versionIds, capabilityIds }) =>
            versionIds.includes(versionId) && capabilityIds.includes(id),
        )
        .map(({ id }) => id),
      unitPriceCents,
    };
  });
  return { versionId, policy, assessments, licenses: customers, proofPolicy };
}

function sameRequest(input, receipt) {
  return (
    receipt.customerId === input.customerId &&
    receipt.capabilityId === input.capabilityId &&
    receipt.versionId === input.expectedVersionId &&
    receipt.scenarioId === input.scenarioId &&
    receipt.quantity === input.quantity
  );
}

function ensureWritable(audit) {
  if (!audit.valid) {
    fail(
      503,
      "LEDGER_INVALID",
      "Ledger integrity checks failed. Writes are paused.",
    );
  }
}

function ensureCurrentVersion(release, expected) {
  if (release.versionId !== expected) {
    fail(
      409,
      "STALE_VERSION",
      "The active model changed. Refresh and try again.",
    );
  }
}

function activate(store, input, proofPolicy) {
  if (!versions.some(({ id }) => id === input.versionId)) {
    fail(404, "VERSION_NOT_FOUND", "Unknown model version.");
  }
  const result = store.transact(({ ledger, audit }) => {
    ensureWritable(audit);
    const release = activeRelease(ledger);
    if (release.versionId === input.versionId) {
      return { activeVersionId: release.versionId };
    }
    ensureCurrentVersion(release, input.expectedVersionId);
    const priorRelease = ledger.events.find(
      ({ type, payload }) =>
        type === "version.activated" && payload.versionId === input.versionId,
    )?.payload;
    const nextRelease =
      priorRelease ?? describeRelease(input.versionId, proofPolicy);
    requirePublishedModel(nextRelease, ledger.contributions);
    return {
      activeVersionId: input.versionId,
      event: {
        type: "version.activated",
        payload: nextRelease,
      },
    };
  });
  return {
    activeVersionId: result.activeVersionId,
    audit: publicAudit(result.audit),
  };
}

function requirePublishedModel(release, registered, onlyCapability) {
  for (const {
    capabilityId,
    evaluation,
    modelFingerprint,
    weights,
    contributionIds,
  } of release.assessments) {
    if (onlyCapability && capabilityId !== onlyCapability) continue;
    const current = contributionManifests.filter(
      ({ versionIds, capabilityIds }) =>
        versionIds.includes(release.versionId) &&
        capabilityIds.includes(capabilityId),
    );
    const contributionsMatch =
      current.length === contributionIds?.length &&
      current.every(
        ({ id, artifactDigest }) =>
          contributionIds.includes(id) &&
          registered.some(
            (record) =>
              record.id === id && record.artifactDigest === artifactDigest,
          ),
      );
    if (
      evaluation?.id !== getEvaluation(capabilityId, release.versionId)?.id ||
      modelFingerprint !==
        getModelFingerprint(capabilityId, release.versionId) ||
      JSON.stringify(weights) !==
        JSON.stringify(getProofWeights(capabilityId, release.versionId)) ||
      !contributionsMatch
    ) {
      fail(
        503,
        "EVALUATION_CHANGED",
        "Published evaluation differs from the current model.",
      );
    }
  }
}

function authorizeUsage({ ledger, audit }, input) {
  ensureWritable(audit);
  const previous = previousReceipts(ledger).find(
    ({ requestId }) => requestId === input.requestId,
  );
  if (previous) {
    if (!sameRequest(input, previous)) {
      fail(
        409,
        "REQUEST_CONFLICT",
        "This request ID already has different terms.",
      );
    }
    return { receipt: previous, replayed: true };
  }

  const release = activeRelease(ledger);
  ensureCurrentVersion(release, input.expectedVersionId);
  const customer = release.licenses.find(({ id }) => id === input.customerId);
  const capability = capabilities.find(({ id }) => id === input.capabilityId);
  if (!customer || !capability) {
    fail(404, "OFFER_NOT_FOUND", "Unknown customer or capability.");
  }
  if (!customer.licenses.includes(capability.id)) {
    fail(
      403,
      "LICENSE_DENIED",
      "This customer has no licence for the capability.",
    );
  }
  if (!capability.scenarios.some(({ id }) => id === input.scenarioId)) {
    fail(400, "INVALID_SCENARIO", "Select a scenario for this capability.");
  }
  if (!release.proofPolicy) {
    fail(
      503,
      "LEGACY_LEDGER",
      "Start a private workspace to authorize new usage.",
    );
  }
  requirePublishedModel(release, ledger.contributions, capability.id);
  const published = release.assessments.find(
    ({ capabilityId }) => capabilityId === capability.id,
  );
  return {
    release,
    published,
    context: contextForUsage(input, release, published),
  };
}

function persistVerifiedUsage(store, input, privateEvidence, risk) {
  return store.transact((current) => {
    const decision = authorizeUsage(current, input);
    if (decision.replayed) return decision;
    const { release, published, context } = decision;
    if (context !== privateEvidence.context) {
      fail(
        409,
        "STALE_RELEASE",
        "Published inference terms changed. Refresh and try again.",
      );
    }
    const { evaluation } = published;
    const grossCents = input.quantity * published.unitPriceCents;
    const receipt = {
      id: randomUUID(),
      requestId: input.requestId,
      createdAt: new Date().toISOString(),
      customerId: input.customerId,
      capabilityId: input.capabilityId,
      versionId: release.versionId,
      scenarioId: input.scenarioId,
      quantity: input.quantity,
      unitPriceCents: published.unitPriceCents,
      grossCents,
      currency: "USD",
      policyId: release.policy.id,
      evaluationId: evaluation.id,
      benchmarkId: evaluation.benchmarkId,
      prediction: { risk },
      privateEvidence,
      payouts: getPayouts(
        grossCents,
        evaluation.allocations,
        organizations,
        release.policy,
      ),
    };
    return {
      receipt,
      replayed: false,
      event: { type: "usage.settled", payload: receipt },
    };
  });
}

function publicReceipt(receipt) {
  if (!receipt.privateEvidence) return receipt;
  const { privateEvidence, ...metadata } = receipt;
  const { context, matchReceipt, inferenceProof } = privateEvidence;
  return {
    ...metadata,
    privateEvidence: {
      context,
      matchReceipt,
      inferenceProof: {
        scheme: inferenceProof.scheme,
        circuitId: inferenceProof.circuitId,
        risk: inferenceProof.risk,
        inputCommitment: inferenceProof.inputCommitment,
      },
    },
  };
}

function usageResult(receipt, replayed, audit) {
  return {
    receipt: publicReceipt(receipt),
    replayed,
    audit: publicAudit(audit),
  };
}

function createUsageHandler(store, receiverPrivateKeyPath) {
  const inFlight = new Map();
  return async (input) => {
    const current = store.read();
    const decision = authorizeUsage(current, input);
    if (decision.replayed)
      return usageResult(decision.receipt, true, current.audit);

    const { context, release, published } = decision;
    const pending = inFlight.get(input.requestId);
    if (pending) {
      if (pending.context !== context) {
        fail(
          409,
          "REQUEST_CONFLICT",
          "This request ID already has different terms.",
        );
      }
      const result = await pending.completion;
      return usageResult(result.receipt, true, result.audit);
    }
    if (inFlight.size >= 2) {
      fail(503, "PROVER_BUSY", "Both proof workers are busy. Retry shortly.");
    }

    const completion = (async () => {
      let privateResult;
      let verification;
      try {
        privateResult = await runProofWorker({
          capabilityId: input.capabilityId,
          scenarioId: input.scenarioId,
          context,
          weights: published.weights,
          receiverPrivateKeyPath,
          expectedPublicKey: release.proofPolicy.receiverPublicKey,
        });
        verification = await inspectPrivateResult(
          privateResult,
          context,
          release,
          published,
        );
      } catch {
        fail(
          503,
          "PROOF_UNAVAILABLE",
          "Private matching or proof verification could not complete.",
        );
      }
      if (!verification.valid) {
        fail(
          503,
          "INVALID_PRIVATE_PROOF",
          "The match or inference proof failed verification.",
        );
      }
      if (!verification.matched) {
        fail(
          422,
          "NO_PRIVATE_MATCH",
          "The private datasets have no matching record for this scenario.",
        );
      }

      const { matchReceipt, inferenceProof } = privateResult;
      return persistVerifiedUsage(
        store,
        input,
        { context, matchReceipt, inferenceProof },
        verification.risk,
      );
    })();
    inFlight.set(input.requestId, { context, completion });
    try {
      const result = await completion;
      return usageResult(result.receipt, result.replayed, result.audit);
    } finally {
      inFlight.delete(input.requestId);
    }
  };
}

function getState(store) {
  const { ledger, audit } = store.read();
  const trusted = audit.valid ? ledger : null;
  const release = activeRelease(trusted);
  const publishedPrices = new Map(
    release?.assessments.map(({ capabilityId, unitPriceCents }) => [
      capabilityId,
      unitPriceCents,
    ]),
  );
  return {
    consortium,
    organizations,
    capabilities: capabilities.map((capability) => ({
      ...capability,
      unitPriceCents:
        publishedPrices.get(capability.id) ?? capability.unitPriceCents,
    })),
    versions,
    customers: release?.licenses ?? customers,
    activeVersionId: release?.versionId ?? null,
    policy: release?.policy ?? policy,
    contributions: (trusted?.contributions ?? []).map((record) => ({
      ...record,
      verified: true,
    })),
    receipts: trusted
      ? previousReceipts(trusted).reverse().map(publicReceipt)
      : [],
    audit: publicAudit(audit),
  };
}

const staticTypes = new Map([
  [".html", "text/html; charset=utf-8"],
  [".css", "text/css; charset=utf-8"],
  [".js", "text/javascript; charset=utf-8"],
  [".mjs", "text/javascript; charset=utf-8"],
  [".png", "image/png"],
  [".webp", "image/webp"],
  [".svg", "image/svg+xml"],
  [".woff2", "font/woff2"],
]);

async function serveAsset(pathname, response) {
  // The dashboard is the main page; the original evaluation app lives at /home.
  const aliases = {
    "/": "dashboard.html",
    "/dashboard": "dashboard.html",
    "/home": "index.html",
    "/train": "train.html",
  };
  const name = aliases[pathname] ?? pathname.slice(1);
  const type = staticTypes.get(extname(name));
  if (!type || !/^[a-z0-9_-]+(?:\/[a-z0-9_-]+)*\.[a-z0-9]+$/i.test(name)) {
    fail(404, "NOT_FOUND", "File not found.");
  }
  try {
    const content = await readFile(
      new URL(`../../public/${name}`, import.meta.url),
    );
    response.writeHead(200, {
      "Content-Type": type,
      "Cache-Control": "no-store",
    });
    response.end(content);
  } catch (error) {
    if (error.code !== "ENOENT") throw error;
    fail(404, "NOT_FOUND", "File not found.");
  }
}

function trainingOptionsResponse() {
  return {
    ...trainingOptions,
    organizations: organizations.map(({ id, name, role }) => ({
      id,
      name,
      role,
    })),
    versions: versions.map(({ id, name, description }) => ({
      id,
      name,
      description,
    })),
    capabilities: capabilities.map(({ id, name, description }) => ({
      id,
      name,
      description,
      signals: signalNamesFor(id),
      dataVersions: dataVersionsFor(id),
    })),
  };
}

// TRN-004: candidate results are independent of the proof ledger.
function startTraining(input) {
  const dataVersions = dataVersionsFor(input.capabilityId);
  if (!dataVersions) fail(400, "INVALID_INPUT", "Unknown capability.");
  const seen = new Set();
  for (const { organizationId, dataVersionId } of input.sources) {
    if (seen.has(organizationId))
      fail(400, "INVALID_INPUT", "Each data source can be included once.");
    seen.add(organizationId);
    if (!dataVersions[organizationId]?.includes(dataVersionId))
      fail(400, "INVALID_INPUT", "Unknown data source or data version.");
  }
  const started = performance.now();
  const result = trainCandidate(input);
  const run = {
    id: randomUUID(),
    createdAt: new Date().toISOString(),
    ...input,
    ...result,
    durationMs: Math.round((performance.now() - started) * 10) / 10,
  };
  return run;
}

async function route(
  request,
  response,
  store,
  privateUsage,
  proofPolicy,
  runs,
) {
  const url = new URL(request.url, "http://localhost");
  const key = `${request.method} ${url.pathname}`;
  switch (key) {
    case "GET /api/state":
      return json(response, 200, getState(store));
    case "GET /api/evaluations": {
      const capabilityId = url.searchParams.get("capabilityId");
      const versionId = url.searchParams.get("versionId");
      const { audit } = store.read();
      const published =
        audit.valid &&
        audit.events.find(
          ({ type, payload }) =>
            type === "version.activated" && payload.versionId === versionId,
        )?.payload;
      const snapshot = (published || null)?.assessments.find(
        (assessment) => assessment.capabilityId === capabilityId,
      )?.evaluation;
      const evaluation = snapshot ?? getEvaluation(capabilityId, versionId);
      if (!evaluation)
        fail(404, "EVALUATION_NOT_FOUND", "Unknown capability or version.");
      return json(response, 200, evaluation);
    }
    case "POST /api/versions/activate": {
      checkOrigin(request);
      const input = await parseBody(request, activationSchema);
      return json(response, 200, activate(store, input, proofPolicy));
    }
    case "POST /api/usage": {
      checkOrigin(request);
      const input = await parseBody(request, usageSchema);
      const result = await privateUsage(input);
      return json(response, result.replayed ? 200 : 201, result);
    }
    case "GET /api/training/options":
      return json(response, 200, trainingOptionsResponse());
    case "GET /api/training-runs":
      return json(response, 200, { runs: await runs.list() });
    case "POST /api/training-runs": {
      checkOrigin(request);
      const input = await parseBody(request, trainingSchema);
      const run = startTraining(input);
      await runs.save(run);
      return json(response, 201, run);
    }
    case "GET /api/audit":
      return json(response, 200, await verifyAuditProofs(store.read().audit));
    case "GET /api/audit/export": {
      const { ledger, audit } = store.read();
      ensureWritable(audit);
      response.setHeader(
        "Content-Disposition",
        'attachment; filename="converge-audit.json"',
      );
      return json(response, 200, { checkpoint: audit.head, ledger });
    }
    default:
      if (request.method === "GET" && !url.pathname.startsWith("/api/")) {
        return serveAsset(url.pathname, response);
      }
      fail(404, "NOT_FOUND", "Endpoint not found.");
  }
}

export function createApp({
  ledgerPath,
  reviewer,
  trainingRuns = memoryTrainingRuns(),
}) {
  const authenticate =
    reviewer && createReviewerAuth(reviewer.username, reviewer.password);
  let proofRequests = 0;
  const { receiverPrivateKeyPath, proofPolicy } =
    configurePrivateEvidence(ledgerPath);
  const store = createLedger(
    ledgerPath,
    describeRelease("v1", proofPolicy),
    contributionManifests,
  );
  const privateUsage = createUsageHandler(store, receiverPrivateKeyPath);
  return createServer(
    { requestTimeout: 15_000, headersTimeout: 10_000 },
    async (request, response) => {
      response.setHeader("X-Content-Type-Options", "nosniff");
      response.setHeader("Referrer-Policy", "no-referrer");
      response.setHeader("X-Frame-Options", "DENY");
      response.setHeader(
        "Content-Security-Policy",
        "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'",
      );
      const pathname = URL.parse(request.url, "http://localhost")?.pathname;
      if (request.method === "GET" && pathname === "/healthz") {
        return json(response, 200, { status: "ok" });
      }
      if (authenticate && !authenticate(request.headers.authorization)) {
        response.setHeader(
          "WWW-Authenticate",
          'Basic realm="Meridian reviewer", charset="UTF-8"',
        );
        return json(response, 401, {
          error: {
            code: "AUTH_REQUIRED",
            message: "Reviewer credentials required.",
          },
        });
      }
      if (authenticate && request.method === "GET" && pathname === "/") {
        response
          .writeHead(302, {
            Location: "/home",
            "Cache-Control": "no-store",
          })
          .end();
        return;
      }
      const usesProof =
        authenticate &&
        ((request.method === "POST" && pathname === "/api/usage") ||
          (request.method === "GET" && pathname === "/api/audit"));
      if (usesProof && proofRequests >= 2) {
        response.setHeader("Retry-After", "5");
        request.resume();
        return json(response, 429, {
          error: {
            code: "PROOF_BUSY",
            message: "Retry after the active proof requests finish.",
          },
        });
      }
      if (usesProof) proofRequests += 1;
      try {
        await route(
          request,
          response,
          store,
          privateUsage,
          proofPolicy,
          trainingRuns,
        );
      } catch (error) {
        if (error instanceof RequestError) {
          json(response, error.status, {
            error: { code: error.code, message: error.message },
          });
        } else if (error.code === "EEXIST") {
          json(response, 503, {
            error: {
              code: "LEDGER_BUSY",
              message: "Another ledger write is in progress.",
            },
          });
        } else {
          json(response, 500, {
            error: {
              code: "INTERNAL_ERROR",
              message: "The demo could not complete the request.",
            },
          });
        }
      } finally {
        if (usesProof) proofRequests -= 1;
      }
    },
  );
}

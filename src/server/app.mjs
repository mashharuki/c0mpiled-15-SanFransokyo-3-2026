import { randomUUID } from "node:crypto";
import { readFile } from "node:fs/promises";
import { createServer } from "node:http";
import { extname } from "node:path";
import { z } from "zod";
import {
  capabilities,
  consortium,
  contributionManifests,
  getEvaluation,
  getModelFingerprint,
  organizations,
  predict,
  versions,
} from "../model/demo-model.mjs";
import { getPayouts, policy } from "./economics.mjs";
import { createLedger } from "./ledger.mjs";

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

function describeRelease(versionId) {
  const assessments = capabilities.map(({ id, unitPriceCents }) => {
    const evaluation = getEvaluation(id, versionId);
    if (!evaluation?.allocations.some(({ shapleyUnits }) => shapleyUnits > 0)) {
      fail(409, "NO_POSITIVE_VALUE", "This version has no payable allocation.");
    }
    return {
      capabilityId: id,
      evaluation,
      modelFingerprint: getModelFingerprint(id, versionId),
      contributionIds: contributionManifests
        .filter(
          ({ versionIds, capabilityIds }) =>
            versionIds.includes(versionId) && capabilityIds.includes(id),
        )
        .map(({ id }) => id),
      unitPriceCents,
    };
  });
  return { versionId, policy, assessments, licenses: customers };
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

function activate(store, input) {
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
    const nextRelease = priorRelease ?? describeRelease(input.versionId);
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

function resolveUsage(input, release, contributions) {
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
  requirePublishedModel(release, contributions, capability.id);
  const prediction = predict(
    capability.id,
    release.versionId,
    input.scenarioId,
  );
  if (!prediction) {
    fail(400, "INVALID_SCENARIO", "Select a scenario for this capability.");
  }
  const published = release.assessments.find(
    ({ capabilityId }) => capabilityId === capability.id,
  );
  return { prediction, published };
}

function settle(store, input) {
  const result = store.transact(({ ledger, audit }) => {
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
    const { prediction, published } = resolveUsage(
      input,
      release,
      ledger.contributions,
    );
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
      prediction,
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
  return {
    receipt: result.receipt,
    replayed: result.replayed,
    audit: publicAudit(result.audit),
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
    receipts: trusted ? previousReceipts(trusted).reverse() : [],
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
  const name = pathname === "/" ? "index.html" : pathname.slice(1);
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
      "Cache-Control": "no-cache",
    });
    response.end(content);
  } catch (error) {
    if (error.code !== "ENOENT") throw error;
    fail(404, "NOT_FOUND", "File not found.");
  }
}

async function route(request, response, store) {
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
      return json(response, 200, activate(store, input));
    }
    case "POST /api/usage": {
      checkOrigin(request);
      const input = await parseBody(request, usageSchema);
      const result = settle(store, input);
      return json(response, result.replayed ? 200 : 201, result);
    }
    case "GET /api/audit":
      return json(response, 200, store.read().audit);
    case "GET /api/audit/export": {
      const { ledger, audit } = store.read();
      ensureWritable(audit);
      response.setHeader(
        "Content-Disposition",
        'attachment; filename="meridian-audit.json"',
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

export function createApp({ ledgerPath }) {
  const store = createLedger(
    ledgerPath,
    describeRelease("v1"),
    contributionManifests,
  );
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
      try {
        await route(request, response, store);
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
      }
    },
  );
}

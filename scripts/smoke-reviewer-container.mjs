import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { randomBytes, randomUUID } from "node:crypto";
import { setTimeout as delay } from "node:timers/promises";

const image = process.argv[2] ?? "meridian-reviewer-local";
const name = `meridian-smoke-${randomBytes(6).toString("hex")}`;
const password = randomBytes(24).toString("hex");
const authorization = `Basic ${Buffer.from(`reviewer:${password}`).toString("base64")}`;
let baseUrl;

function docker(...args) {
  return execFileSync("docker", args, {
    encoding: "utf8",
    env: { ...process.env, MERIDIAN_PASSWORD: password },
  }).trim();
}

async function request(path, body, credentials = authorization) {
  const response = await fetch(new URL(path, baseUrl), {
    redirect: "manual",
    headers: {
      ...(credentials && { authorization: credentials }),
      ...(body && { "content-type": "application/json" }),
    },
    method: body ? "POST" : "GET",
    body: body && JSON.stringify(body),
    signal: AbortSignal.timeout(90_000),
  });
  const text = await response.text();
  return {
    status: response.status,
    location: response.headers.get("location"),
    data: response.headers.get("content-type")?.includes("application/json")
      ? JSON.parse(text)
      : text,
  };
}

async function start() {
  docker(
    "run",
    "-d",
    "--name",
    name,
    "--publish",
    "127.0.0.1::4173",
    "--mount",
    `source=${name},target=/data`,
    "-e",
    "MERIDIAN_REVIEWER=reviewer",
    "-e",
    "MERIDIAN_PASSWORD",
    image,
  );
  baseUrl = `http://${docker("port", name, "4173/tcp")}`;
  for (let attempt = 0; attempt < 30; attempt += 1) {
    const probe = await request("/healthz", undefined, null).catch(() => null);
    if (probe?.status === 200) return;
    await delay(500);
  }
  throw new Error(`Container did not start. ${docker("logs", name)}`);
}

docker("volume", "create", name);
try {
  await start();
  assert.equal((await request("/api/state", undefined, null)).status, 401);
  assert.equal(
    (await request("/api/audit/export", undefined, "Basic eDp5")).status,
    401,
  );
  assert.equal((await request("/")).location, "/home");
  assert.equal((await request("/home")).status, 200);
  const { data: state } = await request("/api/state");
  const input = {
    requestId: randomUUID(),
    customerId: "arc-motors",
    capabilityId: "equipment-failure",
    expectedVersionId: state.activeVersionId,
    scenarioId: "bearing-wear",
    quantity: 1,
  };
  assert.equal((await request("/api/usage", input, null)).status, 401);
  assert.equal(
    (await request("/api/usage", { ...input, scenarioId: "unmatched-record" }))
      .status,
    422,
  );
  assert.equal((await request("/api/state")).data.receipts.length, 0);
  const result = await request("/api/usage", input);
  assert.equal(result.status, 201, JSON.stringify(result.data));
  assert.equal(result.data.receipt.grossCents, 10_000);
  assert.ok(result.data.receipt.privateEvidence.matchReceipt.matched);

  docker("rm", "-f", name);
  await start();
  const { data: audit } = await request("/api/audit");
  assert.equal(audit.valid, true, JSON.stringify(audit.errors));
  assert.equal(audit.privateProofs.verified, 1);
  const exported = await request("/api/audit/export");
  assert.equal(exported.status, 200);
  assert.equal(exported.data.checkpoint, audit.head);
  console.log(
    "Verified reviewer authentication, real PSI/ZKML settlement and audit after container replacement.",
  );
} finally {
  try {
    docker("rm", "-f", name);
  } finally {
    docker("volume", "rm", name);
  }
}

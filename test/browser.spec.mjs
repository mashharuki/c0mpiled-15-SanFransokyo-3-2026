import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { readFile } from "node:fs/promises";
import { test as base, expect } from "@playwright/test";
import { createDemoHarness } from "./support/demo-server.mjs";

const reviewer = {
  username: "reviewer",
  password: randomBytes(24).toString("hex"),
};

const test = base.extend({
  // biome-ignore lint/correctness/noEmptyPattern: Playwright requires a destructured fixture dependency parameter.
  demo: async ({}, use) => {
    const demo = await createDemoHarness(reviewer);
    try {
      await use(demo);
    } finally {
      await demo.dispose();
    }
  },
});

test.use({ httpCredentials: reviewer });

test("DEP-001 / PRIV-001/005/006: privately match, prove and settle a licensed prediction", async ({
  demo,
  page,
}) => {
  test.setTimeout(150_000);
  const cryptoTimeout = { timeout: 50_000 };
  const browserErrors = [];
  page.on("pageerror", (error) => browserErrors.push(error.message));
  expect((await fetch(`${demo.baseUrl}/healthz`)).status).toBe(200);
  for (const path of [
    "/home",
    "/evaluation",
    "/api/state",
    "/api/audit/export",
  ]) {
    expect((await fetch(`${demo.baseUrl}${path}`)).status).toBe(401);
  }
  const unauthenticated = await fetch(`${demo.baseUrl}/api/usage`, {
    method: "POST",
  });
  expect(unauthenticated.status).toBe(401);
  await page.goto(demo.baseUrl);
  await expect(page).toHaveURL(`${demo.baseUrl}/home`);
  await expect(
    page.getByRole("heading", { name: "AI projects" }),
  ).toBeVisible();
  await expect(page.locator("#status")).toContainText("0 recorded receipts");
  await expect(page.locator("#history")).toHaveText("No candidate runs yet.");
  await expect(page.locator("#capabilities li").first()).toBeVisible();
  await page.getByRole("link", { name: "Proofs and audit" }).click();
  await expect(page).toHaveURL(`${demo.baseUrl}/evaluation`);
  await expect(page.getByRole("heading", { level: 1 })).toContainText(
    "Programmable IP",
  );
  await expect(page.locator("#workspace")).toBeVisible();
  await expect(page.locator("#snapshot-receipts")).toHaveText("0");

  const benchmark = page.locator("#benchmark");
  await expect(benchmark).not.toBeEmpty();
  const initialBenchmark = await benchmark.textContent();
  await page.getByText("All coalition scores", { exact: false }).click();
  await expect(page.locator("#coalition-scores tr")).toHaveCount(8);

  await page.locator("#capability").selectOption("delivery-risk");
  await expect(benchmark).not.toHaveText(initialBenchmark);
  await page.locator("#capability").selectOption("equipment-failure");
  await expect(benchmark).toHaveText(initialBenchmark);

  const runPrediction = page
    .locator("#usage-form")
    .getByRole("button", { name: "Run prediction" });
  const waitForUsage = () =>
    page.waitForResponse(
      (response) =>
        response.url().endsWith("/api/usage") &&
        response.request().method() === "POST",
      cryptoTimeout,
    );
  await page.locator("#customer").selectOption("demo-visitor");
  const denied = waitForUsage();
  await runPrediction.click();
  expect((await denied).status()).toBe(403);
  await expect(page.locator("#usage-feedback")).not.toBeEmpty();
  await expect(page.locator("#snapshot-receipts")).toHaveText("0");

  await page.locator("#customer").selectOption("arc-motors");
  await page.locator("#scenario").selectOption("unmatched-record");
  const unmatched = waitForUsage();
  await runPrediction.click();
  const unmatchedResponse = await unmatched;
  expect(unmatchedResponse.status()).toBe(422);
  expect((await unmatchedResponse.json()).error.code).toBe("NO_PRIVATE_MATCH");
  await expect(page.locator("#usage-feedback")).toContainText(
    "No settlement was recorded.",
  );
  await expect(page.locator("#snapshot-receipts")).toHaveText("0");

  await page.locator("#scenario").selectOption("bearing-wear");
  const settled = waitForUsage();
  await runPrediction.click();
  expect((await settled).ok()).toBe(true);
  await expect(page.locator("#snapshot-receipts")).toHaveText(
    "1",
    cryptoTimeout,
  );
  const receipt = page.locator("#receipt");
  await expect(receipt).toContainText("$100.00");
  await expect(receipt).toContainText("PSI match verified");
  await expect(receipt).toContainText("ZK inference verified");
  await receipt.getByText("View verification details").click();
  await expect(receipt).toContainText("Input commitment");

  await page.locator("#replay-usage").click();
  await expect(page.locator("#usage-feedback")).toContainText(
    /replay|original|existing/i,
  );
  await expect(page.locator("#snapshot-receipts")).toHaveText("1");

  await page.locator("#version").selectOption("v2");
  await expect(benchmark).toHaveText(initialBenchmark);
  await page.locator("#activate-version").click();
  await expect(page.locator("#snapshot-version")).toContainText(/v2/i);
  await runPrediction.click();
  await expect(page.locator("#snapshot-receipts")).toHaveText(
    "2",
    cryptoTimeout,
  );
  await expect(page.locator("#receipt")).toContainText(/v2/i);

  await expect(page.locator("#receipt-history li")).toHaveCount(2);
  await page.locator("#receipt-history li").last().getByRole("button").click();
  await expect(page.locator("#receipt")).toContainText(/v1/i);
  await page.locator("#verify-audit").click();
  await expect(page.locator("#audit-feedback")).toContainText(
    "Verified inference proofs: 2.",
    cryptoTimeout,
  );

  const downloaded = page.waitForEvent("download");
  await page.getByRole("link", { name: "Export audit JSON" }).click();
  const exportFile = await downloaded;
  expect(exportFile.suggestedFilename()).toMatch(/\.json$/);
  const auditExport = JSON.parse(
    await readFile(await exportFile.path(), "utf8"),
  );
  const settlements = auditExport.ledger.events.filter(
    ({ type }) => type === "usage.settled",
  );
  expect(settlements).toHaveLength(2);
  for (const { payload: usage } of settlements) {
    const { matchReceipt, inferenceProof } = usage.privateEvidence;
    expect(matchReceipt.matched).toBe(true);
    expect(matchReceipt.inputCommitment).toMatch(/^[\da-f]{64}$/);
    expect(inferenceProof.scheme).toMatch(/ultrahonk/i);
    expect(inferenceProof.inputCommitment).toBe(matchReceipt.inputCommitment);
    expect(inferenceProof.proof.length).toBeGreaterThan(100);
  }

  const fitsViewport = await page.evaluate(
    () => document.documentElement.scrollWidth <= window.innerWidth + 1,
  );
  expect(fitsViewport).toBe(true);
  assert.deepEqual(browserErrors, []);
});

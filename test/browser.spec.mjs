import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { test as base, expect } from "@playwright/test";
import { createDemoHarness } from "./support/demo-server.mjs";

const test = base.extend({
  // biome-ignore lint/correctness/noEmptyPattern: Playwright requires a destructured fixture dependency parameter.
  demo: async ({}, use) => {
    const demo = await createDemoHarness();
    try {
      await use(demo);
    } finally {
      await demo.dispose();
    }
  },
});

test("SC-001: evaluate a model, license usage, activate V2, and export audit evidence", async ({
  demo,
  page,
}) => {
  const browserErrors = [];
  page.on("pageerror", (error) => browserErrors.push(error.message));
  await page.goto(demo.baseUrl);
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

  await page.locator("#customer").selectOption("demo-visitor");
  const denied = page.waitForResponse(
    (response) =>
      response.url().endsWith("/api/usage") &&
      response.request().method() === "POST",
  );
  await page
    .locator("#usage-form")
    .getByRole("button", { name: "Run prediction" })
    .click();
  expect((await denied).status()).toBe(403);
  await expect(page.locator("#usage-feedback")).not.toBeEmpty();
  await expect(page.locator("#snapshot-receipts")).toHaveText("0");

  await page.locator("#customer").selectOption("arc-motors");
  await page.locator("#scenario").selectOption("bearing-wear");
  await page
    .locator("#usage-form")
    .getByRole("button", { name: "Run prediction" })
    .click();
  await expect(page.locator("#snapshot-receipts")).toHaveText("1");
  await expect(page.locator("#receipt")).toContainText("$100.00");

  await page.locator("#replay-usage").click();
  await expect(page.locator("#usage-feedback")).toContainText(
    /replay|original|existing/i,
  );
  await expect(page.locator("#snapshot-receipts")).toHaveText("1");

  await page.locator("#version").selectOption("v2");
  await expect(benchmark).toHaveText(initialBenchmark);
  await page.locator("#activate-version").click();
  await expect(page.locator("#snapshot-version")).toContainText(/v2/i);
  await page
    .locator("#usage-form")
    .getByRole("button", { name: "Run prediction" })
    .click();
  await expect(page.locator("#snapshot-receipts")).toHaveText("2");
  await expect(page.locator("#receipt")).toContainText(/v2/i);

  await expect(page.locator("#receipt-history li")).toHaveCount(2);
  await page.locator("#receipt-history li").last().getByRole("button").click();
  await expect(page.locator("#receipt")).toContainText(/v1/i);
  await page.locator("#verify-audit").click();
  await expect(page.locator("#audit-feedback")).toContainText(
    /valid|verified/i,
  );

  const downloaded = page.waitForEvent("download");
  await page.getByRole("link", { name: "Export audit JSON" }).click();
  const exportFile = await downloaded;
  expect(exportFile.suggestedFilename()).toMatch(/\.json$/);
  const auditExport = JSON.parse(
    await readFile(await exportFile.path(), "utf8"),
  );
  expect(
    auditExport.ledger.events.filter(({ type }) => type === "usage.settled"),
  ).toHaveLength(2);

  const fitsViewport = await page.evaluate(
    () => document.documentElement.scrollWidth <= window.innerWidth + 1,
  );
  expect(fitsViewport).toBe(true);
  assert.deepEqual(browserErrors, []);
});

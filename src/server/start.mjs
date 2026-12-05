import { resolve } from "node:path";
import { createApp } from "./app.mjs";
import { databasePool, postgresTrainingRuns } from "./training-store.mjs";

const host = process.env.HOST ?? "127.0.0.1";
const port = Number(process.env.PORT ?? 4173);
const ledgerPath = resolve(
  process.env.DEMO_LEDGER_PATH ?? ".factory-local/converge-private-ledger.json",
);
const requireAuth = process.env.MERIDIAN_REQUIRE_AUTH === "1";
if (!requireAuth && !["127.0.0.1", "::1", "localhost"].includes(host)) {
  throw new Error("Reviewer authentication is required on non-loopback hosts.");
}
const reviewer = requireAuth
  ? {
      username: process.env.MERIDIAN_REVIEWER,
      password: process.env.MERIDIAN_PASSWORD,
    }
  : undefined;
const pool = process.env.PGHOST ? databasePool() : undefined;
const app = createApp({
  ledgerPath,
  reviewer,
  trainingRuns: pool && postgresTrainingRuns(pool),
});
if (pool) app.once("close", () => pool.end());

app.listen(port, host, () => {
  const address = app.address();
  const urlHost = host.includes(":") ? `[${host}]` : host;
  console.log(`Converge demo: http://${urlHost}:${address.port}`);
});

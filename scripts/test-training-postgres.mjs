// Runs against a disposable PostgreSQL database provisioned by CI.
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { randomBytes } from "node:crypto";
import {
  databasePool,
  postgresTrainingRuns,
} from "../src/server/training-store.mjs";

import { createDemoHarness } from "../test/support/demo-server.mjs";

if (
  !["127.0.0.1", "localhost", "::1"].includes(process.env.PGHOST) ||
  process.env.PGDATABASE !== "converge_test"
) {
  throw new Error(
    "Use a disposable loopback PostgreSQL database named converge_test.",
  );
}
const admin = {
  ...process.env,
  CONVERGE_APP_PASSWORD: randomBytes(32).toString("hex"),
};
function prepare() {
  const result = spawnSync(
    process.execPath,
    ["src/server/prepare-training-db.mjs"],
    { env: admin, stdio: "inherit" },
  );
  assert.equal(result.status, 0);
}
prepare();
process.env.PGUSER = "converge_app";
process.env.PGPASSWORD = admin.CONVERGE_APP_PASSWORD;
const first = databasePool();
try {
  const store = postgresTrainingRuns(first);
  for (let id = 0; id < 22; id++) await store.save({ id });
  assert.deepEqual(
    (await store.list()).map((run) => run.id),
    Array.from({ length: 20 }, (_, i) => 21 - i),
  );
  await Promise.all([store.save({ id: 22 }), store.save({ id: 23 })]);
  await assert.rejects(first.query("DELETE FROM public.training_history"), {
    code: "42501",
  });
} finally {
  await first.end();
}
prepare();
const second = databasePool();
try {
  const history = await postgresTrainingRuns(second).list();
  assert.equal(history.length, 20);
  assert.deepEqual(
    history
      .slice(0, 2)
      .map((run) => run.id)
      .sort(),
    [22, 23],
  );
  assert.deepEqual(history[2], { id: 21 });
  const demo = await createDemoHarness(undefined, postgresTrainingRuns(second));
  try {
    const path = "/api/training-runs";
    const input = {
      capabilityId: "equipment-failure",
      sources: [{ organizationId: "forge-industries", dataVersionId: "v2" }],
      trainingSize: 256,
      prior: 0.5,
    };
    const saved = await demo.request(path, input);
    assert.equal(saved.status, 201);
    await demo.restart();
    const listed = await demo.request(path);
    assert.equal(listed.status, 200);
    assert.deepEqual(listed.data.runs[0], saved.data);
  } finally {
    await demo.dispose();
  }
} finally {
  await second.end();
}
console.log(
  "PostgreSQL history, reconnect, concurrent writes and restricted permissions passed.",
);

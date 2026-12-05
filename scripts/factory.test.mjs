import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { readdirSync } from "node:fs";
import { test } from "node:test";

const root = new URL("../", import.meta.url);
const scripts = readdirSync(new URL("scripts/", root))
  .filter((name) => name.endsWith(".sh"))
  .map((name) => `scripts/${name}`);

for (const path of [...scripts, ".githooks/pre-commit", ".githooks/pre-push"]) {
  test(`${path} has valid Bash syntax`, () => {
    const result = spawnSync("bash", ["-n", path], {
      cwd: root,
      encoding: "utf8",
    });
    assert.ifError(result.error);
    assert.equal(result.status, 0, result.stderr);
  });
}

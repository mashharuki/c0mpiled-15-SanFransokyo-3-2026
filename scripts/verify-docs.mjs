import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";

const dist = new URL("../docs/.vitepress/dist/", import.meta.url);
const diagramPath = "diagrams/software-factory.svg";
const demoTarget = "./setup#run-the-local-demo";
const base = process.env.DOCS_BASE || "/";
const [home, factory, diagram, legacyDemo, setup, dashboard] =
  await Promise.all(
    [
      "index.html",
      "factory.html",
      diagramPath,
      "demo.html",
      "setup.html",
      "app/index.html",
    ].map((path) => readFile(new URL(path, dist), "utf8")),
  );

assert.match(
  home,
  /<html\b[^>]*\blang="en"/,
  "The homepage must declare English",
);

const diagramImage = factory
  .match(/<img\b[^>]*>/g)
  ?.find((tag) => tag.includes(`src="${base}${diagramPath}"`));
assert.ok(
  diagramImage,
  "The Software Factory page must show the diagram under the Pages base path",
);
assert.match(
  diagramImage,
  /\balt="[^"]+"/,
  "The diagram must have alternative text",
);
assert.match(
  diagram,
  /<svg\b[^>]*\bcontent="&lt;mxfile/,
  "The SVG must contain the editable Draw.io source",
);

assert.ok(
  legacyDemo.includes(`content="0; url=${demoTarget}"`),
  "The old demo URL must redirect to Setup",
);
assert.ok(
  legacyDemo.includes(`href="${demoTarget}"`),
  "The old demo URL needs a fallback link",
);
assert.match(
  setup,
  /\bid="run-the-local-demo"/,
  "The demo redirect target must exist",
);
assert.match(
  setup,
  /\bid="prepare-for-offline-audit"/,
  "The offline audit heading must exist",
);

assert.ok(
  home.includes(`href="${base}app/"`),
  "The live dashboard must be linked under the Pages base path",
);
assert.match(
  dashboard,
  /<meta name="converge-api" content="none">/,
  "The Pages dashboard must declare that its API is unavailable",
);
for (const id of ["data", "payments"]) {
  assert.ok(
    home.includes(`src="${base}flows/${id}.png"`),
    `Missing ${id} flow preview`,
  );
  const animation = await readFile(new URL(`flows/${id}.gif`, dist));
  assert.equal(animation.toString("ascii", 0, 6), "GIF89a");
}
assert.ok(
  home.includes("Fictional scenario."),
  "Label the flow examples on the overview",
);
const dashboardScript = await readFile(new URL("app/dashboard.js", dist));
const hash = createHash("sha256")
  .update(dashboardScript)
  .digest("hex")
  .slice(0, 10);
assert.ok(
  dashboard.includes(`src="dashboard.js?v=${hash}"`),
  "The live dashboard must load the script with the published content hash",
);

console.log(
  "Verified the English homepage, editable diagram, Pages URL prefix, demo and audit anchors, and live dashboard.",
);

import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const dist = new URL("../docs/.vitepress/dist/", import.meta.url);
const diagramPath = "diagrams/software-factory.svg";
const demoTarget = "./setup#run-the-local-demo";
const base = process.env.DOCS_BASE || "/";
const [home, diagram, legacyDemo, setup, dashboard] = await Promise.all(
  ["index.html", diagramPath, "demo.html", "setup.html", "app/index.html"].map(
    (path) => readFile(new URL(path, dist), "utf8"),
  ),
);

assert.match(
  home,
  /<html\b[^>]*\blang="en"/,
  "The homepage must declare English",
);

const diagramImage = home
  .match(/<img\b[^>]*>/g)
  ?.find((tag) => tag.includes(`src="${base}${diagramPath}"`));
assert.ok(
  diagramImage,
  "The homepage must show the diagram under the Pages base path",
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
  /<script\b[^>]*src="dashboard\.js(?:\?v=[0-9a-f]{10})?"/,
  "The live dashboard must load its script",
);
await readFile(new URL("app/dashboard.js", dist));

console.log(
  "Verified the English homepage, editable diagram, Pages URL prefix, demo and audit anchors, and live dashboard.",
);

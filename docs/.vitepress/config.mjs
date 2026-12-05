import { createHash } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { defineConfig } from "vitepress";

// The interactive dashboard is a client-side simulation, so the docs build
// ships it at /app/. Asset URLs carry a content hash so a cached script never
// runs against newer HTML, and the page skips backend calls (no API on Pages).
const base = process.env.DOCS_BASE || "/";
const demoAssets = ["dashboard.js", "dashboard.css", "styles.css", "logo.svg"];
const demoLink = {
  text: "Dashboard simulation",
  link: "/app/",
  target: "_self",
};
const liveDashboardLink = {
  text: "Live dashboard",
  link: "https://meridian-review.mashharuki.com/home",
};

export default defineConfig({
  lang: "en",
  title: "Converge",
  description:
    "Programmable IP for Co-Evolving AI — shared supply-chain intelligence with private verification and contribution-based royalties.",
  base,
  head: [
    ["link", { rel: "icon", type: "image/svg+xml", href: `${base}logo.svg` }],
  ],
  cleanUrls: true,
  async buildEnd({ outDir }) {
    const target = join(outDir, "app");
    await mkdir(target, { recursive: true });
    const read = (name) =>
      readFile(new URL(`../../public/${name}`, import.meta.url));
    let html = (await read("dashboard.html")).toString();
    for (const name of demoAssets) {
      const content = await read(name);
      const hash = createHash("sha256")
        .update(content)
        .digest("hex")
        .slice(0, 10);
      await writeFile(join(target, name), content);
      html = html.replaceAll(`"${name}"`, `"${name}?v=${hash}"`);
    }
    html = html.replace(
      "<head>",
      '<head>\n    <meta name="converge-api" content="none">',
    );
    await writeFile(join(target, "index.html"), html);
  },
  themeConfig: {
    logo: { src: "/logo.svg", alt: "Converge" },
    nav: [
      { text: "Overview", link: "/" },
      { text: "Software Factory", link: "/factory" },
      { text: "Evidence", link: "/evidence/" },
      { text: "Setup", link: "/setup" },
      demoLink,
      liveDashboardLink,
    ],
    sidebar: [
      {
        text: "Product",
        items: [
          { text: "Overview & flows", link: "/" },
          liveDashboardLink,
          demoLink,
        ],
      },
      {
        text: "Software Factory",
        items: [
          { text: "How we built Converge", link: "/factory" },
          { text: "Evidence index", link: "/evidence/" },
          { text: "Quality checks", link: "/evidence/quality-checks" },
          {
            text: "Product verification",
            link: "/evidence/programmable-ip",
          },
          { text: "Private inference", link: "/evidence/private-inference" },
          {
            text: "Authenticated deployment",
            link: "/evidence/authenticated-deployment",
          },
          { text: "Publishing", link: "/evidence/pages" },
        ],
      },
      {
        text: "Run locally",
        items: [{ text: "Environment setup", link: "/setup" }],
      },
    ],
    socialLinks: [
      {
        icon: "github",
        link: "https://github.com/mashharuki/c0mpiled-15-SanFransokyo-3-2026",
      },
    ],
  },
});

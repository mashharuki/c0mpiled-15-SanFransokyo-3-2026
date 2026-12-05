import { copyFile, mkdir } from "node:fs/promises";
import { join } from "node:path";
import { defineConfig } from "vitepress";

// The interactive dashboard is a static, client-side simulation, so the
// docs build ships it unchanged at /app/.
const demoFiles = [
  ["dashboard.html", "index.html"],
  ["dashboard.js", "dashboard.js"],
  ["dashboard.css", "dashboard.css"],
  ["styles.css", "styles.css"],
];
const demoLink = { text: "Live dashboard", link: "/app/", target: "_self" };

export default defineConfig({
  lang: "en",
  title: "c0mpiled-15 | Software Factory",
  description:
    "Development and verification evidence for Programmable IP for Co-Evolving AI",
  base: process.env.DOCS_BASE || "/",
  cleanUrls: true,
  async buildEnd({ outDir }) {
    const target = join(outDir, "app");
    await mkdir(target, { recursive: true });
    for (const [from, to] of demoFiles) {
      await copyFile(
        new URL(`../../public/${from}`, import.meta.url),
        join(target, to),
      );
    }
  },
  themeConfig: {
    nav: [
      demoLink,
      { text: "Process", link: "/factory" },
      { text: "Evidence", link: "/evidence/" },
      { text: "Setup", link: "/setup" },
    ],
    sidebar: [
      {
        text: "Development and review",
        items: [
          demoLink,
          { text: "Development process", link: "/factory" },
          { text: "Evidence index", link: "/evidence/" },
          { text: "Quality checks", link: "/evidence/quality-checks" },
          {
            text: "Meridian product verification",
            link: "/evidence/programmable-ip",
          },
          { text: "Private inference", link: "/evidence/private-inference" },
          { text: "Publishing", link: "/evidence/pages" },
        ],
      },
      { text: "Team", items: [{ text: "Environment setup", link: "/setup" }] },
    ],
    socialLinks: [
      {
        icon: "github",
        link: "https://github.com/mashharuki/c0mpiled-15-SanFransokyo-3-2026",
      },
    ],
  },
});

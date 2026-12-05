import { defineConfig } from "vitepress";

export default defineConfig({
  lang: "en",
  title: "c0mpiled-15 | Software Factory",
  description:
    "Development and verification evidence for Programmable IP for Co-Evolving AI",
  base: process.env.DOCS_BASE || "/",
  cleanUrls: true,
  themeConfig: {
    nav: [
      { text: "Demo", link: "/demo" },
      { text: "Process", link: "/factory" },
      { text: "Evidence", link: "/evidence/" },
      { text: "Setup", link: "/setup" },
    ],
    sidebar: [
      {
        text: "Development and review",
        items: [
          { text: "Submission demo", link: "/demo" },
          { text: "Development process", link: "/factory" },
          { text: "Evidence index", link: "/evidence/" },
          { text: "Quality checks", link: "/evidence/quality-checks" },
          {
            text: "Meridian product verification",
            link: "/evidence/programmable-ip",
          },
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

import { defineConfig } from "vitepress";

export default defineConfig({
  lang: "ja",
  title: "c0mpiled-15 | Software Factory",
  description: "Programmable IP for Co-Evolving AI の工程と検証の記録",
  base: process.env.DOCS_BASE || "/",
  cleanUrls: true,
  themeConfig: {
    nav: [
      { text: "デモ", link: "/demo" },
      { text: "工程", link: "/factory" },
      { text: "証跡", link: "/evidence/" },
      { text: "セットアップ", link: "/setup" },
    ],
    sidebar: [
      {
        text: "審査・開発",
        items: [
          { text: "提出用デモ", link: "/demo" },
          { text: "開発工程", link: "/factory" },
          { text: "証跡一覧", link: "/evidence/" },
          { text: "品質チェックの導入", link: "/evidence/quality-checks" },
          { text: "Meridian の機能検証", link: "/evidence/programmable-ip" },
        ],
      },
      { text: "チーム", items: [{ text: "環境セットアップ", link: "/setup" }] },
    ],
    socialLinks: [
      {
        icon: "github",
        link: "https://github.com/mashharuki/c0mpiled-15-SanFransokyo-3-2026",
      },
    ],
  },
});

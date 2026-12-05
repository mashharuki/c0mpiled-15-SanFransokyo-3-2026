# 工程サイトの公開

## 受け入れ条件

- **FACTORY-PAGES-01** — `main` の検証が通過すると、GitHub Pages に工程サイトを公開する。
- **FACTORY-PAGES-02** — リポジトリのサブパスでトップページ、デモ手順、証跡、CSS を取得できる。

## 失敗と修正

GitHub Pages の公開元は GitHub Actions に設定されていたが、CI は VitePress のビルド成果物を保存するところまでで、指定の URL は HTTP 404 を返していた。Pages 設定のサブパスを用いてビルドし、`main` の検証後に成果物を Pages へ公開する処理を追加した。

## 検証

公開先と同じ `DOCS_BASE` で VitePress をビルドし、入口の HTML とサブパス付きのアセット URL を確認する。公開後は [GitHub Actions](https://github.com/mashharuki/c0mpiled-15-SanFransokyo-3-2026/actions/workflows/factory.yml) の `deploy-pages` と、公開 URL の応答を確認する。

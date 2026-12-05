# 環境セットアップ

CI と同じ Node.js 22 系（22.12.0 以上）と、`package.json` で固定した pnpm 10.33.0 を用意する。

```sh
pnpm install --frozen-lockfile
npm run verify
```

Git、CodeGraph、Serena を含む Factory の初期化には `npm run setup` を使う。既存の `core.hooksPath` がある場合は、その設定先の pre-push フックに `npm run verify` を組み込む。既存設定がない場合、セットアップがリポジトリの `.githooks` を設定する。

# Environment setup

Use Node.js 22.12.0 or later, as in CI, and pnpm 10.33.0, as pinned in `package.json`.

```sh
pnpm install --frozen-lockfile
npm run verify
```

Run `npm run setup` to initialize the Factory with Git, CodeGraph, and Serena. If `core.hooksPath` is already configured, add `npm run verify` to the pre-push hook in that directory. Otherwise, setup configures the repository's `.githooks` directory.

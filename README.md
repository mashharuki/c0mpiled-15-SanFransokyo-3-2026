# Meridian · Intelligence Exchange

Programmable IP for Co-Evolving AI. Meridian measures how each organization improves a shared AI capability, then applies the corresponding royalty schedule to licensed usage.

## Start the demo

Use Node.js 22.12 or later and pnpm 10.33.0.

```sh
pnpm install --frozen-lockfile
npm start
```

Open [Meridian](http://127.0.0.1:4173). Follow the [90-second walkthrough](docs/demo.md) or see the [product specification](specs/001-programmable-ip/spec.md).

## Verification

```sh
npm run verify
pnpm exec playwright install chromium
npm run test:e2e
```

The workspace uses synthetic models, contribution identities, usage licences and payments. Audit records persist locally in `.factory-local/meridian-ledger.json`. To open a fresh workspace, set `DEMO_LEDGER_PATH` to a new filename.

[Software Factory evidence](docs/evidence/programmable-ip.md) · [c0mpiled-15 event](https://luma.com/tptokyo2026_c0mpiled15?tk=ZSvvSv)

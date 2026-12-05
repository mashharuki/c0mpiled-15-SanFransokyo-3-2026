# Converge · Intelligence Exchange

Programmable IP for Co-Evolving AI. Converge measures how each organization improves a shared AI capability, then applies the corresponding royalty schedule to licensed usage.

## Start the demo

Use Node.js 22.12 or later and pnpm 10.33.0.

```sh
pnpm install --frozen-lockfile
npm start
```

Open the [Converge dashboard](http://127.0.0.1:4173) the [evaluation app](http://127.0.0.1:4173/home), or [train a candidate model](http://127.0.0.1:4173/train) on the backend ([spec](specs/003-training-runs/spec.md)). Follow the [local demo instructions](docs/setup.md#run-the-local-demo) or see the [product specification](specs/001-programmable-ip/spec.md).

## Verification

```sh
npm run verify
pnpm exec playwright install chromium
npm run test:e2e
```

Converge runs RFC 9497 VOPRF private set intersection and verifies an UltraHonk proof of the published model's inference before recording a simulated settlement. The demo uses synthetic party data and runs both parties as separate processes on one trusted host. Audit records persist in `.factory-local/converge-private-ledger.json`. Set `DEMO_LEDGER_PATH` to a fresh filename for a new workspace. The first proof may fetch public Barretenberg parameters. The app does not upload party records or proof witnesses.

[Software Factory evidence](docs/evidence/private-inference.md) · [c0mpiled-15 event](https://luma.com/tptokyo2026_c0mpiled15?tk=ZSvvSv)

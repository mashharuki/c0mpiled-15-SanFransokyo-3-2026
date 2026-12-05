# ⚡ Converge — Programmable IP for Co-Evolving AI

> Co-develop AI across organizations without sharing raw data — measure each contributor's impact per capability & model version, prove predictions privately, and settle exact-cent royalties automatically.

**Try the backend-backed demo** (reviewer login required)

1. [Train a candidate on AWS](https://meridian-review.mashharuki.com/train). Choose the data sources and compare benchmark results and contribution shares across runs.
2. [Run a private prediction and verify its receipt](https://meridian-review.mashharuki.com/evaluation). Use a published model to test a private match, inspect the simulated payout, and verify the audit ledger. Training a candidate does not publish it.

The [projects dashboard](https://meridian-review.mashharuki.com/home) illustrates the proposed product workflow. Its project uploads, invitations, training progress, chat responses and API keys are simulated in the browser. The [public walkthrough](https://mashharuki.github.io/c0mpiled-15-SanFransokyo-3-2026/app/) and [product overview](https://mashharuki.github.io/c0mpiled-15-SanFransokyo-3-2026/) are available without a reviewer login.

## How data and payments flow

**Fictional example.** The company names illustrate supply-chain roles. The incident, diagnostic findings, contribution shares and dollar amounts are illustrative.

### Data flow

Four companies contribute private operational signals. When an EV overheats, each member uses the shared model to decide what to investigate.

![Animated example showing how car, sensor, battery and chip data inform company-specific responses to an overheating incident](docs/public/flows/data.gif)

### Payment flow

In this example, a member pays $100 for a prediction. Compute receives $20 and the platform receives $15. The remaining $65 goes to contributors according to how much each improved the model.

![Animated example tracing a simulated $100 payment through compute, platform and contributor payouts](docs/public/flows/payments.gif)

## ✨ What's Inside

- 🔒 **Private Matching & ZKML** — RFC 9497 VOPRF PSI across process-isolated parties + Noir UltraHonk proof of inference under pinned model weights
- 📊 **Exact Shapley Attribution** — Evaluates all coalitions on held-out cases per capability and version (`V1 → V2`)
- 💸 **Programmable Settlement** — Exact-cent split (`20%` compute · `15%` platform · `65%` contributor pool) with UUID idempotency & license enforcement
- 🧪 **Candidate Training & Audit** — Train & benchmark candidates on `/train`, inspect Ed25519 signatures, and verify exported SHA-256 audit ledgers offline

## 🚀 Quick Start

Requires **Node.js ≥ 22.12** and **pnpm 10.33.0**.

```sh
pnpm install --frozen-lockfile
npm start
```

Then open:

- 🖥️ **Dashboard:** http://127.0.0.1:4173
- 🔬 **Evaluation, Proofs & Audit:** http://127.0.0.1:4173/evaluation
- 🧠 **Backend Candidate Training:** http://127.0.0.1:4173/train

## ✅ Verification

```sh
npm run verify
pnpm exec playwright install chromium
npm run test:e2e
```

## 🛡️ Prototype Scope

Uses synthetic supply-chain data, process-isolated parties on one host, and simulated USD settlement. Local audit logs persist in `.factory-local/converge-private-ledger.json` (override via `DEMO_LEDGER_PATH`); the first ZK proof may download public Barretenberg CRS parameters.

📖 [Local Demo & Offline Audit](docs/setup.md#run-the-local-demo) · 📐 [Specs](specs/001-programmable-ip/spec.md) · 🧾 [Evidence](docs/evidence/private-inference.md) · 🎟️ [c0mpiled-15](https://luma.com/tptokyo2026_c0mpiled15?tk=ZSvvSv)

# ⚡ Converge — Programmable IP for Co-Evolving AI

> Co-develop AI across organizations without sharing raw data — measure each contributor's impact per capability & model version, prove predictions privately, and settle exact-cent royalties automatically.

🌐 **[Live Docs & Overview](https://mashharuki.github.io/c0mpiled-15-SanFransokyo-3-2026/)** · 🔐 **[Live AWS Demo](https://meridian-review.mashharuki.com/home)** · 🚀 **[Interactive Dashboard](https://mashharuki.github.io/c0mpiled-15-SanFransokyo-3-2026/app/)**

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

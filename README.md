# ⚡ Converge — Programmable IP for Co-Evolving AI

> Co-develop AI across organizations without sharing raw data — measure each contributor's impact per capability & model version, prove predictions privately, and settle exact-cent royalties automatically.

🌐 [Product overview](https://mashharuki.github.io/c0mpiled-15-SanFransokyo-3-2026/) · 🏭 [Software Factory](https://mashharuki.github.io/c0mpiled-15-SanFransokyo-3-2026/factory) · 🚀 [Public product simulation](https://mashharuki.github.io/c0mpiled-15-SanFransokyo-3-2026/app/)

## 🧩 The Problem

- **Operational intelligence is siloed.** Suppliers know materials, component makers know factory conditions, OEMs see field failures, and logistics partners see transit disruptions — no single organization has the full picture.
- **Sharing raw data is a non-starter.** Pooling proprietary datasets leaks trade secrets, exposes partner relationships, and violates contractual or regulatory boundaries.
- **Privacy alone does not solve economics.** Even with private computation, participants still lack a trustworthy way to measure _who improved which capability, on which model version_, and how usage revenue should be split.

## 💡 The Solution

Converge provides the missing economic and verification loop for collaborative AI:

`Contribution → Measured capability gain → Versioned royalty share → Verified usage → Exact-cent settlement`

- 🔒 **Private Matching & ZKML** — Raw records stay isolated; RFC 9497 VOPRF PSI matches records across parties, and Noir UltraHonk proves the risk prediction under pinned model weights.
- 📊 **Exact Shapley Attribution** — Scores every coalition on fixed held-out benchmarks per capability and version (`V1 → V2`) instead of paying by raw row count.
- 💸 **Programmable Settlement** — Splits metered usage fees down to the exact cent (`20%` compute · `15%` platform · `65%` contributor pool) with license enforcement and UUID idempotency.
- 🧪 **Candidate Training & Audit** — Train & compare candidates on `/train`, inspect Ed25519 contribution signatures, and verify exported SHA-256 audit ledgers offline.

## 🔄 How Data and Payments Flow

**Fictional example.** The company names illustrate supply-chain roles. The incident, diagnostic findings, contribution shares and dollar amounts are illustrative.

### Data flow

Four companies contribute private operational signals. When an EV overheats, each member uses the shared model to decide what to investigate.

![Animated example showing how car, sensor, battery and chip data inform company-specific responses to an overheating incident](docs/public/flows/data.gif)

### Payment flow

In this example, a member pays $100 for a prediction. Compute receives $20 and the platform receives $15. The remaining $65 goes to contributors according to how much each improved the model.

![Animated example tracing a simulated $100 payment through compute, platform and contributor payouts](docs/public/flows/payments.gif)

## 🏭 How We Used the Software Factory

We built Converge using a repeatable **Software Factory** pipeline so every feature is spec-driven, verified in CI, and backed by public evidence:

1. **Specify first (Spec Kit):** Defined numbered requirements and acceptance criteria (`FR-*`, `PRIV-*`, `TRN-*`, `DEP-*`) across four feature specs (`specs/001`–`004`) before implementation.
2. **Build, review & harden (Codex + gstack):** Implemented against specs, ran structured engineering & QA reviews, and turned real failures (such as a cold Barretenberg CRS `2^17` block-size failure on Ubuntu CI and hashed Pages asset checks) into permanent regression tests.
3. **Automated CI gates (GitHub Actions):** Every push runs `biome` (zero warnings), `knip` (zero unused exports/files), `jscpd` (`0%` code duplication), unit/PSI/ZK/PostgreSQL tests, desktop & mobile Playwright E2E journeys, and `scripts/verify-docs.mjs`.
4. **Traceable publishing:** Only verified `main` commits publish to GitHub Pages, with every requirement linked directly to reproducible logs in [docs/evidence/](docs/evidence/index.md) and the [Software Factory walkthrough](https://mashharuki.github.io/c0mpiled-15-SanFransokyo-3-2026/factory).

## 🚀 Quick Start

### Try the backend-backed demo (reviewer login required)

1. [Train a candidate on AWS](https://meridian-review.mashharuki.com/train). Choose the data sources and compare benchmark results and contribution shares across runs.
2. [Run a private prediction and verify its receipt](https://meridian-review.mashharuki.com/evaluation). Use a published model to test a private match, inspect the simulated payout, and verify the audit ledger. Training a candidate does not publish it.

The [live workspace](https://meridian-review.mashharuki.com/home) loads published capabilities, receipts and candidate history from the reviewer API. The [public product simulation](https://mashharuki.github.io/c0mpiled-15-SanFransokyo-3-2026/app/) illustrates uploads, invitations, chat and API keys using browser-local examples.

### Run locally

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

📖 [Local Demo & Offline Audit](docs/setup.md#run-the-local-demo) · 📐 [Specs](specs/001-programmable-ip/spec.md) · 🧾 [Evidence](docs/evidence/index.md) · 🎟️ [c0mpiled-15](https://luma.com/tptokyo2026_c0mpiled15?tk=ZSvvSv)

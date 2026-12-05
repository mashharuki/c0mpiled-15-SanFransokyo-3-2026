# Implementation plan: Programmable IP demo

## Summary

Deliver a self-contained operator console for one fictional supply-chain consortium. Train and evaluate small models at runtime using deterministic synthetic data. Persist version activation and usage receipts in a local ledger and exercise the product in desktop and mobile browsers.

## Technical context

- Node.js 22.12+, native HTTP and cryptography, Zod for mutation validation, static HTML/CSS/JS modules served by the same process.
- Run via `npm start`. The server binds loopback by default; the ledger persists beneath the ignored `.factory-local/` directory. Use `DEMO_LEDGER_PATH` to isolate a run.
- Native Node test runner for numerical and HTTP checks. Playwright for browser end-to-end. Integrate product verification into Software Factory CI using the locked dependency graph.

## Constitution check

- Every requirement has a task and test or inspection.
- Evidence uses versioned benchmark, policy, and pricing IDs. Activating an earlier version provides rollback and preserves older receipts.
- All data and identities are synthetic. Signed metadata and local integrity checks have explicit trust limits.
- Local run results and release limitations go in the evidence index.

## Project structure

- `src/model/demo-model.mjs` — model fitting, evaluation, fixture presets, and public catalog metadata.
- `src/server/` — validated API, pricing, signed commitments, and persistent hash chain.
- `public/` — dashboard and interaction with the API.
- `test/` — product checks.
- `specs/001-programmable-ip/` — requirements, research, contracts, quickstart, and traceability.

## Delivery sequence

1. Freeze the API and demo boundaries.
2. Implement model, UI, API and tests in parallel against the contract.
3. Integrate version activation, licensed usage, and audit verification.
4. Validate clean startup, 4 evaluations, denied/retried usage, persistent receipts, independent audit verification, mobile layout, and CI scripts.

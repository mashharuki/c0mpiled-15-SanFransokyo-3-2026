# Environment setup

Use **Node.js 22.12.0+** (matching CI) and **pnpm 10.33.0** as pinned in `package.json`.

```sh
pnpm install --frozen-lockfile
npm run verify
```

Run `npm run setup` to configure Git hooks, CodeGraph, and Serena. If `core.hooksPath` is already set, add `npm run verify` to your existing `pre-push` hook; otherwise setup points Git to `.githooks`.

## Run the local demo

Start the local Converge server with `npm start` (or isolate a fresh ledger with `DEMO_LEDGER_PATH=.factory-local/converge-private-judge.json npm start`). Each ledger file serves one workspace; if a process exits unexpectedly, stop all processes using that ledger before removing its `.lock` file.

Local routes once running:

- **Dashboard:** [http://127.0.0.1:4173](http://127.0.0.1:4173)
- **Evaluation, proofs & audit:** [http://127.0.0.1:4173/evaluation#evaluation](http://127.0.0.1:4173/evaluation#evaluation)
- **Backend candidate training:** [http://127.0.0.1:4173/train](http://127.0.0.1:4173/train)

### 90-second walkthrough

1. **Compare V1 vs. V2:** In **Evaluation**, select **Equipment Failure** and switch between **Model V1** (`80.8%`) and **Model V2** (`85.8%`) on the same 240 held-out cases. Expand **All coalition scores** to inspect the exact Shapley calculation.
2. **Run a proof-backed prediction:** In **Usage**, select **Arc Motors**, **Bearing wear**, and **1 unit**. Confirm the receipt displays verified PSI matching, an UltraHonk inference proof, and the `$20 / $15 / $65` payout split. Try **Unmatched record** (`422`) or **Demo Visitor** (`403`) to verify no settlement is recorded.
3. **Activate V2 & audit:** Activate **Model V2**, run another prediction, then open **Audit** to confirm the earlier V1 receipt preserved its original V1 evaluation and payouts. Click **Verify integrity** and export `converge-audit.json`.

## Prepare for offline audit

On a machine with network access, install dependencies (`pnpm install --frozen-lockfile`), obtain an exported `converge-audit.json` containing at least one proof-backed settlement, and note the trusted `CHECKPOINT` hash from a separate channel. Populate a local Barretenberg CRS cache and verify:

```sh
CRS_PATH="$PWD/.factory-local/audit-crs" npm run audit:verify -- converge-audit.json "$CHECKPOINT"
```

Copy the same code revision + `node_modules`, the CRS cache directory, and `converge-audit.json` to an offline machine and rerun the same command with `CRS_PATH` pointing to the copied cache. Confirm `valid` is `true` and `privateProofs.verified` matches the number of audited proofs.

### Prototype scope & trust boundaries

Sender and receiver run as separate processes on one host using synthetic default datasets. Third-party verification relies on the pinned receiver Ed25519 key and Noir inference circuit. Upstream data provenance, proofs of training, multi-organization deployment, real enterprise identity, and real payment rails are future work.

[Back to Product overview](index.md) · [Verification evidence](evidence/private-inference.md)

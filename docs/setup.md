# Environment setup

Use Node.js 22.12.0 or later, as in CI, and pnpm 10.33.0, as pinned in `package.json`.

```sh
pnpm install --frozen-lockfile
npm run verify
```

Run `npm run setup` to initialize the Factory with Git, CodeGraph, and Serena. If `core.hooksPath` is already configured, add `npm run verify` to the pre-push hook in that directory. Otherwise, setup configures the repository's `.githooks` directory.

## Run the local demo

Run `npm start` and open the evaluation app for the proof and audit walkthrough below. To start a fresh workspace, use `DEMO_LEDGER_PATH=.factory-local/converge-private-judge.json npm start`. Each local ledger serves one workspace. If a process exits unexpectedly and leaves a `.lock` file, stop all processes using that ledger before removing the lock. [Open the local evaluation](http://127.0.0.1:4173/evaluation#evaluation)

1. In **Evaluation**, select **Equipment Failure** and compare V1 and V2 on the same 240 synthetic cases. Open **All coalition scores** to inspect how the contributor shares were calculated.
2. In **Usage**, select **Arc Motors**, **Bearing wear**, and **1 unit**. Check that the receipt shows a private match and a verified inference proof. Try **Unmatched record** or **Demo Visitor** and check that no settlement is added.
3. In **Evaluation**, activate V2 and repeat the licensed prediction. In **Audit**, open the original V1 receipt, verify its integrity, and export the audit JSON.

## Prepare for offline audit

On a machine with network access, install the repository dependencies with `pnpm install --frozen-lockfile`. Use a `converge-audit.json` export containing at least one proof-backed transaction. Set `CHECKPOINT` to the trusted hash saved separately from the export. Run the following command to populate a dedicated cache with Barretenberg's public common reference string (CRS) and verify the proof.

```sh
CRS_PATH="$PWD/.factory-local/audit-crs" npm run audit:verify -- converge-audit.json "$CHECKPOINT"
```

Transfer the same code revision with its dependencies prepared, the complete CRS cache directory, and the audit JSON to the offline machine. Obtain the trusted hash through a separate channel and set `CHECKPOINT`. Run the same command with `CRS_PATH` pointing to the transferred cache. Check that `valid` is `true` and `privateProofs.verified` matches the number of proofs being audited.

The sender and receiver run in separate processes on the same host. The default inputs are synthetic. The PSI receiver and proof worker handle the matched features. Third-party verification relies on the pinned receiver signing key and the inference circuit. Data provenance, proofs of training, deployment across organizations, real organizational authentication, and payments are future work.

[Verification evidence](evidence/private-inference.md)

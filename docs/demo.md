# Meridian submission demo

Meridian is a prototype that allocates usage fees based on how much each organization improves a jointly developed AI capability. The demo uses three companies in a fictional manufacturing supply chain to predict equipment failures and delivery risk.

## 90-second walkthrough

1. **Compare evaluations.** Open Meridian, select **Equipment Failure**, and compare **Model V1** and **Model V2**. Accuracy rises from 80.8% to 85.8% on the same 240 synthetic cases. Forge Industries' share of the contributor pool rises from 27.48% to 50.58%. Open **All coalition scores** to inspect the calculation. [Open the local evaluation](http://127.0.0.1:4173/home#evaluation)
2. **Record usage.** With V1 active, open **Usage** and select **Arc Motors**, **Bearing wear**, and **1 unit**. The simulated $100 charge splits into $20 for compute, $15 for the platform, and $65 for contributors. The receipt shows the VOPRF match and UltraHonk inference proof verification. Select **Unmatched record** to trigger a match failure, or **Demo Visitor** to trigger a license denial. The settlement count stays the same in both cases.
3. **Change the model version.** In **Evaluation**, select **V2** and click **Activate selected version**. Repeat the licensed prediction and inspect the V2 allocation.
4. **Audit the results.** In **Audit**, select the V1 receipt to inspect the original evaluation and allocation. Click **Verify integrity** to check the PSI receiver signature, ZK inference proof, hash chain, and settlement. Click **Export audit JSON** to download the evidence.

## Submission summary

> Meridian is a prototype for programmable intellectual-property economics in collaborative AI. It measures each organization's contribution to a specific capability and model version, then uses the agreed royalty schedule when a licensed customer pays for intelligence. Its synthetic supply-chain demo links benchmark results, usage rights, simulated settlement, and verifiable historical receipts.

## Startup and audit

With Node.js 22.12 or later and pnpm 10.33.0, run `pnpm install --frozen-lockfile` and `npm start`. To start a fresh workspace, run `DEMO_LEDGER_PATH=.factory-local/meridian-private-judge.json npm start`. Each local ledger serves one workspace. If a process exits unexpectedly and leaves a `.lock` file, stop all processes using that ledger before removing the lock.

### Prepare for offline audit

On a machine with network access, install the repository dependencies with `pnpm install --frozen-lockfile`. Use a `meridian-audit.json` export containing at least one proof-backed transaction. Set `CHECKPOINT` to the trusted hash saved separately from the export. Run the following command to populate a dedicated cache with Barretenberg's public common reference string (CRS) and verify the proof.

```sh
CRS_PATH="$PWD/.factory-local/audit-crs" npm run audit:verify -- meridian-audit.json "$CHECKPOINT"
```

Transfer the same code revision with its dependencies prepared, the complete CRS cache directory, and the audit JSON to the offline machine. Obtain the trusted hash through a separate channel and set `CHECKPOINT`. Run the same command with `CRS_PATH` pointing to the transferred cache. Check that `valid` is `true` and `privateProofs.verified` matches the number of proofs being audited.

The sender and receiver run in separate processes on the same host. The default inputs are synthetic. The PSI receiver and proof worker handle the matched features. Third-party verification relies on the pinned receiver signing key and the inference circuit. Data provenance, proofs of training, deployment across organizations, real organizational authentication, and payments are future work.

[Verification evidence](evidence/private-inference.md)

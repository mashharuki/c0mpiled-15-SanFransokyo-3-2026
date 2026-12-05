# Converge product verification

Run on December 5, 2026, with Node.js 22.23.5, pnpm 10.33.0, macOS, and Playwright Chromium.

| Requirement              | Observed results                                                                                                                                                                                                                                                                         |
| ------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| FR-001 / FR-007          | Verified Ed25519 signatures on contribution metadata from three companies. Exported signatures, commitments, and checkpoints.                                                                                                                                                            |
| FR-002 / FR-003 / SC-002 | Calculated eight coalition scores for each combination of two capabilities and two versions. Recomputed the total Shapley contribution and confirmed the allocation was 10,000 basis points. Equipment failure rose from 194/240 to 206/240. Delivery risk rose from 194/240 to 198/240. |
| FR-004 / FR-005 / SC-003 | Reconciled the $20.00, $15.00, and $65.00 splits for a $100.00 transaction. Unlicensed, stale-version, and invalid requests produced no ledger entry. Concurrent retries and mixed-case UUID retries produced one receipt.                                                               |
| FR-006 / SC-004          | Preserved the original receipt after activating V2, restarting, and rolling back to V1. Rejected settlement when the model differed from the published version.                                                                                                                          |
| FR-007 / SC-004          | Independently verified the export with the CLI. Detected event tampering and truncation against a separately held checkpoint. Tampering blocked writes.                                                                                                                                  |
| FR-008                   | Confirmed that the API, audit, and export exclude the raw synthetic training and evaluation records.                                                                                                                                                                                     |
| SC-001                   | Automated the desktop and mobile journey from viewing evaluations through licensing, prediction, retries, version switching, viewing earlier receipts, audit, and JSON download. Both ran in under three minutes.                                                                        |

## Failures and fixes

- The sandbox rejected the first HTTP test's loopback bind. The suite passed when rerun with local networking enabled.
- Review found that an evaluation ID based only on a version name could allow settlement against a changed model after a rebuild. The fix uses content-derived evaluation IDs and model fingerprints, pins the published evaluation, prices, and licenses in the ledger, and tests for discrepancies.
- Normalized mixed-case UUIDs to the same transaction ID and added a retry regression test.

## Results and release decision

- `npm run verify` passed six Bash checks, Biome, Knip, jscpd with zero duplicates, 12 model and API tests, and the documentation build.
- `npm run test:e2e` passed two Chromium journeys, one on desktop and one on mobile.
- The plan at the time of this run was to check the GitHub Actions Ubuntu job after pushing. The team retained the release destination and submission decisions.

[Run the local demo](../setup.md#run-the-local-demo)

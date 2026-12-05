# Feature specification — Training runs

**Feature**: `003-training-runs`
**Input**: Train a candidate model from real backend options and inspect its real evaluation, on a page separate from the scripted demo dashboard.

## User scenarios and acceptance

1. **US1 — Configure a run (P1).** A member opens `/train`, picks a capability, the data sources to include (each with a data version), the number of training examples and the smoothing prior. All options come from `GET /api/training/options`.
2. **US2 — Train and evaluate (P1).** Starting a run calls `POST /api/training-runs`. The backend fits the model on the synthetic training examples, scores every coalition of the included sources on the capability's fixed 240-case benchmark, and returns accuracy, the learning curve, exact Shapley shares and the model fingerprint.
3. **US3 — Compare runs (P2).** Runs are listed newest first (`GET /api/training-runs`) and each can be reopened. The active published version is shown for comparison.
4. **US4 — Credits (P3).** Training cost is estimated and deducted from free demo credits in the browser only. No payment is taken.

## Functional requirements

- **TRN-001** — Options list only capabilities, organizations and data versions the backend knows. Invalid or duplicate inputs return 400 and create no run.
- **TRN-002** — Training reuses the published fitting and scoring code. With all sources at the published data version, 1,024 examples and prior 1, the run reproduces that version's evaluation counts and allocations exactly.
- **TRN-003** — Excluded sources contribute no evidence and receive a 0% share. Shares are exact Shapley over the benchmark, in integer basis points summing to 10,000 whenever any source adds accuracy.
- **TRN-004** — A training run is a candidate. It does not change the active version, receipts, proofs or the audit chain.
- **TRN-005** — The shared reviewer workspace retains its 20 most recently saved candidate results and no raw examples. On AWS, the history survives task replacement in PostgreSQL. Local development without database configuration uses memory.

## Assumptions

- Training data remains synthetic and deterministic per capability seed; larger sample sizes extend the same example stream.
- Publishing a candidate as a new version (proof weights, release signature, audit event) is a later feature.

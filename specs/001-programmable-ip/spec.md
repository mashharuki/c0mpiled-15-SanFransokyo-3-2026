# Feature Specification: Programmable IP demo

- **Feature**: 001-programmable-ip
- **Created**: 2026-12-05
- **Status**: Accepted for demo
- **Input**: Programmable IP for Co-Evolving AI, Initial Product & Business Specification v0.2, sections 1–9.4.

## User Scenarios & Testing

### US1 — Measure each organization's contribution (P1)

A consortium operator selects equipment failure or delivery risk and inspects the accuracy, counterfactuals, and royalty allocation for either version.

**Independent test**: Select the same capability twice and compare V1 and V2.

1. Given three simulated organizations and a fixed held-out benchmark, when the operator opens an evaluation, then baseline accuracy, full model accuracy, all eight coalition scores, three signed marginal scores, and the applicable shares are visible.
2. Given two versions of the same capability, when the operator switches versions, then benchmark identity stays fixed and the performance or allocation changes. Switching capability also changes the allocation.

### US2 — Use licensed intelligence and account for value (P1)

A licensed customer selects a scenario, runs a prediction, and sees a receipt that accounts for the full payment.

**Independent test**: Run a licensed one-unit equipment failure prediction and inspect the receipt.

1. Given a permitted customer, when they run a prediction, then the system records the model version, capability, evaluation, policy, amount and destination of all payment portions.
2. Given a customer without permission, when they request that capability, then the system denies the request and the ledger gains no event.
3. When the same request is retried, then it returns its original receipt and creates no second settlement. Reusing the identifier with different terms is rejected.

### US3 — Publish an update and audit the history (P2)

A consortium operator activates an evaluated version and an auditor checks the records supporting prior and subsequent usage.

**Independent test**: Record a V1 receipt, activate V2, record another, and inspect both after reload.

1. Given V2 is evaluated, when the operator activates it, then subsequent predictions use V2; the V1 receipt retains its original evaluation and payout.
2. Given one registered contribution and one historical settlement, when the auditor checks proofs, then the operator can inspect the contribution commitment, signature, and the settlement chain integrity, and export verifiable audit data.
3. Given an altered local ledger record, when verification runs, then it reports the failing record and blocks new ledger writes.

### Edge cases

- A stale expected version, invalid scenario, non-integer quantity, or out-of-range quantity cannot create a charge.
- An economic schedule cannot allocate revenue when no contribution has positive value. Negative technical scores stay visible and earn zero in the demo policy.
- Cents are conserved even when positive weights do not divide evenly. Ties are deterministic.

## Requirements

- **FR-001** — Show one fictional consortium with three contributor organizations and signed contribution metadata linked to relevant capabilities and versions.
- **FR-002** — Evaluate two capabilities across two versions on fixed synthetic held-out cases. Disclose coalition accuracy and the contribution method.
- **FR-003** — Preserve capability- and version-specific economic schedules. Convert only positive marginal scores into weights, using the disclosed policy.
- **FR-004** — Enforce capability usage permissions by demo customer before running metered usage. Match valid scenario and active version.
- **FR-005** — Record prediction, request and references with idempotent simulated settlement. Separate compute, platform and contributor amounts and allocate every cent.
- **FR-006** — Let the operator activate a prepared version. Keep previous receipts linked to the originally applied version and scoring evidence.
- **FR-007** — Show tamper-evident local records, verify contribution signatures and ledger integrity, and provide an export that can be checked independently.
- **FR-008** — Keep synthetic training/held-out records out of the browser, ledger and audit export. Label simulated identity, privacy boundaries and payments.

### Key Entities

- **Consortium / contributors** — fictional member identities, contribution category and commitment metadata.
- **Capability / model version / evaluation** — prediction task, versioned model, benchmark, coalition scores and economic allocation.
- **Customer / licensing policy** — demo customer, capability permissions and pricing terms.
- **Usage receipt** — append-only record of usage, version, policy, evaluation, destination amounts and prediction.
- **Audit record** — ordered event and integrity metadata linking to the preceding event.

## Success Criteria

- **SC-001** — A first-time reviewer can complete evaluate → licensed prediction → audit in under three minutes.
- **SC-002** — Four capability/version combinations each evaluate eight coalitions reproducibly. A capability's V1/V2 comparison uses the same held-out set.
- **SC-003** — Every successful receipt sums to its charge in cents. Retries, denied requests and stale writes produce no additional settlement.
- **SC-004** — A V1 receipt remains byte-equivalent after V2 activation and restart. Independent verification rejects a tampered event.

## Assumptions

- One local demo workspace with synthetic training, evaluation, customer identities, licences, payment amounts and preset scenarios.
- V1 starts active and V2 can be activated or rolled back. One demo policy uses configurable cents and basis points at publication.
- The product scope for this submission covers evaluation, programmed rights, metering, settlement math and audit. Real confidential collaboration (PSI, MPC or secure aggregation), cross-organization authentication, actual money movement, on-chain settlement and legal IP transfers are future integrations.

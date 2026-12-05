# Tasks: Programmable IP demo

## Setup

- [x] T001 Update product direction and constitution in `AGENTS.md` and `.specify/memory/constitution.md`.
- [x] T002 Configure launch, static checking and verification in `package.json`, `knip.json` and `.github/workflows/factory.yml`.

## US1 — Measure contribution

- [x] T003 [P] [US1] Test four evaluations, exact marginal arithmetic and independent synthetic holdout in `test/model.test.mjs` (FR-001–FR-003, FR-008).
- [x] T004 [P] [US1] Implement synthetic training, cohort evaluation and prediction in `src/model/demo-model.mjs` (FR-001–FR-003, FR-008).
- [x] T005 [P] [US1] Build evaluation controls, version comparison, coalition data and contribution cards in `public/` (FR-001–FR-003).

## US2 — Licensed usage

- [x] T006 [P] [US2] Test access, exact cents, stale requests, replay and request validation via `test/api.test.mjs` (FR-004, FR-005).
- [x] T007 [US2] Implement server-side permissions, metering and payout math in `src/server/` (FR-004, FR-005, FR-008).
- [x] T008 [P] [US2] Build usage and receipt interaction in `public/` (FR-004, FR-005).

## US3 — Version and audit

- [x] T009 [US3] Implement activation, append-only ledger, signatures and offline verifier in `src/server/` and `scripts/verify-ledger.mjs` (FR-001, FR-006–FR-008).
- [x] T010 [US3] Test persistence, tampering and release snapshots in `test/api.test.mjs` (FR-006–FR-008).
- [x] T011 [P] [US3] Build audit verification, receipt history and export in `public/` (FR-006–FR-008).
- [x] T012 [US3] Run desktop/mobile browser journeys and record release evidence in `docs/evidence/programmable-ip.md` (SC-001–SC-004).

The model, UI and test lanes can start in parallel after the HTTP contract is defined. Server integration follows the model and ledger contracts.

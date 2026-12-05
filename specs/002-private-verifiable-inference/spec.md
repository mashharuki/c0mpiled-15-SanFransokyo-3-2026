# Feature specification — Private matching and verifiable inference

**Feature**: `002-private-verifiable-inference`
**Input**: PSI and ZKML are required in the normal Meridian backend flow.

## User scenarios and acceptance

1. **US1 — Privately join records (P1).** When a licensed customer selects a preset, two parties with independently held records complete a genuine verifiable OPRF private matching protocol. The receiving party obtains signals for the match, while the app receives a signed match commitment. When the selected record has no match, usage is denied and the ledger is unchanged.
2. **US2 — Prove the prediction (P1).** When matched features produce a risk class, the app independently verifies a real zero-knowledge proof of that prediction under the published model. The app rejects a changed result, public weight, commitment, context or proof, and records no charge.
3. **US3 — Reproduce the audit (P1).** After a completed usage, an auditor can obtain the full proof, signed PSI receipt and model snapshot and verify them offline against the pinned receiver key and agreed ledger head. Version changes preserve prior receipts and proof parameters. A repeated request cannot create another charge.
4. **US4 — Verify the trust boundaries (P2).** Parties can each supply their own local record file. The model proof and settlement records contain no raw identifiers, signals or witness salt.

## Functional requirements

- **PRIV-001** — Use actual cryptographic private matching with per-request blinding and validated messages. Keep raw party datasets in separate party processes.
- **PRIV-002** — Anchor the receiver's signing key in the published release. Bind its matching receipt to the request and a salted feature commitment.
- **PRIV-003** — Generate and cryptographically verify a zero-knowledge proof of the actual fitted model's discretized inference on the committed private features.
- **PRIV-004** — Use the same integer model for proof, ordinary prediction and performance evaluation. Public parameters are fixed to the activated capability/version.
- **PRIV-005** — Admit settlement only when permission, match and proof checks succeed. Atomically recheck version and request before committing.
- **PRIV-006** — Export proof artifacts and independently replay verification. Keep older ledger chain verification available with its original trust level.
- **PRIV-007** — Keep identifiers, feature bits, and witness salt out of browser responses and the ledger. Provide genuine positive, no-match, modified-artifact and version/history tests.

## Trust boundaries and assumptions

- VOPRF provides private matching with a verifiable sender evaluation. The receiver signs the result and the feature commitment; an auditor relies on the designated receiver for how its dataset was sourced.
- The proof attests to inference over the committed features under the fixed public model. Dataset provenance, training correctness, upstream data truth, and legal settlement remain separate claims.
- The product ships process-isolated local parties and a separately executing prover suitable for the demo. Use separate hosts, identities, and deployments for mutual distrust in production. Demo IDs and pricing remain synthetic, and monetary settlement remains simulated.

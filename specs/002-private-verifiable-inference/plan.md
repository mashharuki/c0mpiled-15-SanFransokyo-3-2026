# Implementation plan — Private matching and verifiable inference

## Technical design

- PSI lane: RFC 9497 VOPRF via Cloudflare's implementation, one receiver and one sender in separate processes. The receiver opens only the configured receiver file, the sender opens only its own. The receiver verifies the sender's VOPRF evaluation, opens the matching payload, and signs the request context and input commitment.
- Proof lane: Noir circuit and UltraHonk through Barretenberg. The circuit constrains three private binary features, verifies their salted SHA-256 commitment, and evaluates the integer likelihood score of the published model.
- Coordinator: validates licensing, calls an isolated proof worker, verifies the receiver seal against the published key and checks the proof's public inputs against trusted terms. Rechecks transaction state before a ledger write.
- Audit: release snapshots keep model weights and receiver key. Full proof bytes and signed PSI receipt remain available in the downloadable evidence. Offline verification checks both and ties each proof to the corresponding request.
- Resources: isolate worker execution, bound protocol input, and time out failures. Retain idempotent replay and approved version rollback.

## Constitution check

Requirement IDs map to test evidence. Each decision is attributable to a capability, version, published key and model, and transaction context. Older receipt records keep their original proof level. Only the demo fixtures are synthetic; the cryptographic path applies the same proof and matching checks to configured party files.

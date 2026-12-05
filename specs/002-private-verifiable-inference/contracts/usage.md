# Usage and audit contract changes

The usage endpoint preserves its request schema. A new receipt has `prediction.risk` and `privateEvidence` containing `context`, `matchReceipt` and `inferenceProof`. The risk class is a proven output. A missing match returns HTTP 422. An unavailable signer/prover, a failed proof, or an unproved release returns HTTP 503 without creating a receipt.

The usage context is a truncated SHA-256 of the canonical request fields, published evaluation ID and model fingerprint, preceded by a protocol version. The proof's public inputs are the context, the same commitment signed by the receiver, the published weights, and the risk result. The receiver alone chooses the salt. The browser cannot submit or choose the proof.

The public audit reports proof verification count. The export embeds full signed receipts and proofs. A workspace ledger made by feature 001 may be verified as legacy evidence, and cannot authorize new private usage without a new private ledger.

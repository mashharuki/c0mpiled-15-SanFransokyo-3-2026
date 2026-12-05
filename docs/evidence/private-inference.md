# PSI and ZKML backend verification

Private set intersection (PSI) matches records across parties. Zero-knowledge machine learning (ZKML) verifies the resulting inference. [Glossary](../factory.md#key-terms)

| Requirement         | Verification                                                                                                                                                                                                                                         |
| ------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| PRIV-001 / PRIV-002 | Used independent input files to test matches and misses under RFC 9497. Rejected a substituted response, altered ciphertext, and an altered signed commitment.                                                                                       |
| PRIV-003 / PRIV-004 | Noir computed risk using integer weights from the trained model. Barretenberg generated and verified the UltraHonk proof. Changes to proof bytes, risk, weights, context, or input commitment caused rejection.                                      |
| PRIV-005            | The API performed licensing, PSI, signature and proof verification, and settlement in that order. A miss returned 422, a license denial returned 403, and ID reuse for a different request returned 409. Concurrent retries produced one settlement. |
| PRIV-006            | Retained the proofs and weights for V1 and V2. Checked the public receipt metadata against the full proof in the export and reverified the export with the CLI.                                                                                      |
| PRIV-007            | Kept raw matching IDs, private features, and salts out of HTTP responses and exports. Checked the normal flow on desktop and mobile.                                                                                                                 |

## Results

- On Node.js 22.23.5, `npm run verify` passed all 18 product and cryptography tests, six Bash checks, static checks, and the documentation build.
- A valid match receipt and inference proof passed verification with the receiver key on the release. Removing that key caused verification to fail.
- In a network-restricted environment, the CLI verified the audit JSON using a copied public CRS cache specified by `CRS_PATH`. It returned `valid: true` and `privateProofs.verified: 1`.
- Both Chromium E2E tests passed, one on desktop and one on mobile. Each browser exercised match rejection, then generated, verified, and downloaded proofs for V1 and V2.
- Three tests passed on Node.js 22 with an initially empty CRS cache, including UltraHonk proof generation and verification after downloading the public parameters.

## Failures and fixes

- The old API tests expected a probability from plaintext inference. The updated tests check the risk class exposed by the proof and verify that PSI and ZKML use the same input commitment.
- Noir compilation progress appeared on the audit CLI's standard output. The CLI now sends progress to standard error and reserves standard output for the JSON verification result.
- In its initial GitHub Actions run, Barretenberg 6.0.0 rejected the compressed CRS size. The fix requests 131,072 points, the compressed loading block size, and was verified with an empty cache. [Failed CI run](https://github.com/mashharuki/c0mpiled-15-SanFransokyo-3-2026/actions/runs/47501145639)

## Trust boundary

The parties match records using the RFC 9497 VOPRF, and the receiver signs the result. The ledger pins the trained integer model and receiver public key for each version. Verification checks that the inference proof binds to the same context and feature commitment. Auditors use a checkpoint kept separately from the export. The first proof or reverification may download Barretenberg's public CRS. [RFC 9497](https://www.rfc-editor.org/rfc/rfc9497.html) · [Noir proving and verification](https://www.noir-lang.org/docs/getting_started_manually)

For offline audit, prepare the public CRS in advance and point `CRS_PATH` to its cache directory. [Prepare for offline audit](../setup.md#prepare-for-offline-audit)

The sender and receiver are separate processes on the same host. The receiver reads the matched features and passes them to the proof worker. Its signature authenticates its assertion about the match. Authenticating source data, proving training, operating across independent organizations, and transferring real payments are outside the current demo scope.

To use separately prepared synthetic JSON files, set `PSI_SENDER_DATA_PATH` and `PSI_RECEIVER_DATA_PATH`. Sender rows contain `{capabilityId, id, signal}`. Receiver rows contain `{capabilityId, id, scenarioId, signals}`. IDs are ASCII strings unique within each capability. Each file accepts up to 64 rows per capability. To use a provisioned Ed25519 key, set both `PSI_RECEIPT_PRIVATE_KEY_PATH` and `PSI_RECEIPT_PUBLIC_KEY_PATH`.

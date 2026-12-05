# Software Factory · How we built Converge

Converge was engineered using a **Software Factory** workflow: every requirement has a stable spec ID, an automated verification test, and a public evidence trail before anything deploys to GitHub Pages or AWS.

![Four stages of the Converge Software Factory. Specify acceptance criteria with Spec Kit, build and review with Codex and gstack, verify in GitHub Actions, and publish the documentation to GitHub Pages. After a failed check, reproduce the failure, record the fix, and run the checks again.](/diagrams/software-factory.svg)

[Open the full-size diagram (editable Draw.io SVG)](/diagrams/software-factory.svg)

## From requirement to release

1. **Specify (Spec Kit):** Define product requirements, edge cases, and acceptance criteria with stable IDs (`FR-*`, `PRIV-*`, `TRN-*`, `DEP-*`) before writing implementation code.
2. **Build & review (Codex + gstack):** Implement features against the spec, review architecture and security boundaries, and feed any discovered constraints back into the spec.
3. **Verify (GitHub Actions):** Every push and PR runs static checks (`biome`, `knip`, `jscpd`), unit & cryptography tests (Shapley math, RFC 9497 VOPRF PSI, Noir UltraHonk ZK proofs, API idempotency), desktop + mobile Playwright E2E journeys, and automated documentation verification.
4. **Publish & record evidence:** Only after all checks pass on `main` does GitHub Actions publish the site. Failures are turned into permanent regression checks and logged in the [Engineering evidence](evidence/index.md) index.

::: tip Why we test rejected requests
A missing private match (`422`), tampered ZK proof (`503`), stale model version (`409`), or license denial (`403`) must leave the settlement ledger completely unchanged. Both API tests and Chromium E2E tests verify the ledger state, not just the HTTP status code. [Private inference verification](evidence/private-inference.md)
:::

## Failures caught and turned into checks

- **Requirements linked to tests:** Every requirement ID maps directly to an executable test and recorded output. [Product verification](evidence/programmable-ip.md)
- **Cold Barretenberg CRS failure fixed:** The initial Ubuntu CI run exposed a compressed CRS block-size mismatch (`2^17`). We corrected initialization and added cold-cache proof verification. [Private inference evidence](evidence/private-inference.md#failures-and-fixes)
- **Docs & deployment verified before going live:** CI validates internal links, the Pages URL prefix (`DOCS_BASE`), the editable Draw.io SVG, content-hashed dashboard scripts, and authenticated container persistence. [Publishing evidence](evidence/pages.md) · [Authenticated deployment](evidence/authenticated-deployment.md)

## Automated quality gates

Run `npm run verify` locally (or enable Git hooks via `npm run setup`) to run the same static checks, product tests, and documentation verification enforced in CI.

| Command                    | What it verifies                                                                                                     |
| -------------------------- | -------------------------------------------------------------------------------------------------------------------- |
| `npm run check:factory`    | Bash syntax for Factory scripts and Git hooks                                                                        |
| `npm run check:biome`      | Formatting, lint, and import organization (warnings fail CI)                                                         |
| `npm run check:knip`       | Zero unused files, exports, or dependencies                                                                          |
| `npm run check:duplicates` | `0%` code duplication across JS, TS, Vue, and Bash (≥ 5 lines / 50 tokens)                                           |
| `npm run docs:verify`      | VitePress build, internal links, editable SVG diagram, `DOCS_BASE` prefix, content-hashed dashboard assets, redirect |
| `npm test`                 | Exact Shapley math, VOPRF PSI, Noir UltraHonk ZK proofs, licensing, idempotency, training runs, and ledger audit     |
| `npm run test:e2e`         | Desktop and mobile Chromium journeys from evaluation through proof-backed settlement and audit JSON export           |

## Key terms

| Term          | Meaning in Converge                                                                                                                               |
| ------------- | ------------------------------------------------------------------------------------------------------------------------------------------------- |
| Spec Kit      | Specification workflow recording numbered requirements, acceptance criteria, plans, and implementation tasks.                                     |
| gstack        | Agent workflows used for architecture planning, code review, and browser QA.                                                                      |
| PSI           | Private set intersection. Matches identifiers across two parties without exposing either party's full dataset.                                    |
| VOPRF         | Verifiable oblivious pseudorandom function (RFC 9497). Lets a receiver verify the sender's blinded evaluation before decrypting matched features. |
| ZKML          | Zero-knowledge machine learning. Proves an inference risk class under pinned model weights and a salted input commitment without leaking inputs.  |
| CRS           | Common reference string — Barretenberg's public proving/verification parameters, cacheable for offline audit.                                     |
| Shapley value | Exact average marginal accuracy contribution across all contributor joining orders, used to calculate capability- and version-specific shares.    |

---

[Back to Product overview](index.md) · [Engineering evidence](evidence/index.md) · [Environment setup](setup.md)

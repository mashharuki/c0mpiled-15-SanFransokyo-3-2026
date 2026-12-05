# Software Factory · How we built Converge

The Software Factory links every Converge release to its requirements, implementation, automated checks, and verification evidence.

![Four stages of the Converge Software Factory. Specify acceptance criteria with Spec Kit, build and review with Codex and gstack, verify in GitHub Actions, and publish the documentation to GitHub Pages. After a failed check, reproduce the failure, record the fix, and run the checks again.](/diagrams/software-factory.svg)

[Open the full-size diagram (editable Draw.io SVG)](/diagrams/software-factory.svg)

## What we improved

- **Requirements tied to tests.** Follow each requirement ID to the scenario that exercises it and the observed result. [Product verification](evidence/programmable-ip.md)
- **A proof failure turned into a regression check.** The first Ubuntu run exposed a proof setup failure. We corrected the parameter size and verified proof generation from an empty cache. [Private inference evidence](evidence/private-inference.md#failures-and-fixes)
- **Documentation checked before it goes live.** The build checks internal links, applies the Pages URL prefix, and verifies the diagram and demo redirect. [Publishing evidence](evidence/pages.md)

## From requirement to release

1. **Specify.** Record acceptance criteria in Spec Kit before implementation. Give each requirement a stable ID so its tests and evidence can be found after the code changes.
2. **Build and review.** Use Codex for implementation and gstack for planning and review. Return changed assumptions to the specification and reproduce failures with synthetic data.
3. **Verify.** GitHub Actions runs static checks, product tests, and the same browser journeys on desktop and mobile. The journeys cover a matched request, rejection, settlement, and audit export.
4. **Publish.** A person makes the release decision. After verification passes on `main`, GitHub Actions publishes the documentation to GitHub Pages.

::: tip Why we test rejected requests
A missing match, invalid inference proof, or license denial must leave the settlement ledger unchanged. The tests check the ledger as well as the API response. [Private inference verification](evidence/private-inference.md)
:::

## Automated checks

After a push to `main` passes verification, GitHub Actions publishes the VitePress site to GitHub Pages. The build takes its public base path from the Pages configuration. [Published site](https://mashharuki.github.io/c0mpiled-15-SanFransokyo-3-2026/)

Run `npm run verify` for static checks, product tests, and documentation verification. GitHub Actions runs the same checks on pushes and pull requests, adds end-to-end tests in desktop and mobile Chromium, and saves the site build upon success. Enable the Git hooks to run `npm run verify` before every push. [Environment setup](setup.md)

| Command                    | What it verifies                                                                                                                              |
| -------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------- |
| `npm run check:factory`    | Bash syntax for Factory scripts and Git hooks                                                                                                 |
| `npm run check:biome`      | Formatting, lint, and import organization. Warnings fail the check.                                                                           |
| `npm run check:knip`       | Unused files, exports, and dependencies. Configuration warnings fail the check.                                                               |
| `npm run check:duplicates` | Duplication in JavaScript, TypeScript, JSX, TSX, Vue, and Bash. Detects blocks of at least 5 lines and 50 tokens and requires 0% duplication. |
| `npm run docs:verify`      | Build, internal links, editable diagram, URL prefix, and legacy demo redirect                                                                 |
| `npm test`                 | Model evaluation, licensing, settlement, version changes, and audit                                                                           |
| `npm run test:e2e`         | Desktop and mobile Chromium journeys from model evaluation through audit JSON export                                                          |

`npm run check` runs the four `check:*` commands. Use `npm run format` to apply formatting. When adding product code, check that Knip recognizes the framework entry points and update jscpd's language coverage as needed.

## Key terms

| Term          | Meaning in this repository                                                                                                                                                       |
| ------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Spec Kit      | The specification workflow that records requirements, acceptance criteria, and implementation tasks.                                                                             |
| gstack        | The agent workflows we use for planning, review, and browser quality assurance.                                                                                                  |
| CI            | Continuous integration. GitHub Actions runs reproducible checks on pushes and pull requests.                                                                                     |
| PSI           | Private set intersection. Converge uses it to match identifiers held by two parties without exposing the full set of identifiers to the other party.                             |
| VOPRF         | Verifiable oblivious pseudorandom function. It lets one party obtain a keyed result for a blinded input and verify how the result was produced.                                  |
| ZKML          | Zero-knowledge machine learning. Here, an inference proof lets an auditor check the risk result against the pinned model and input commitment while the features remain private. |
| CRS           | Common reference string. The prover and verifier use these public parameters, which can be cached for an offline audit.                                                          |
| Shapley value | The average change in score when a contributor joins every possible ordering of contributors. Converge uses it to calculate contribution shares.                                 |

[Engineering evidence](evidence/index.md) · [Back to Product overview](index.md)

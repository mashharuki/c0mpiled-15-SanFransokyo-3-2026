# Converge · Programmable IP for Co-Evolving AI

> A shared intelligence layer for interconnected organizations: contribute operational knowledge privately, improve AI capabilities together, use the resulting intelligence independently, and distribute commercial value according to measured contribution.

[Open the authenticated live demo](https://meridian-review.mashharuki.com/home) to run PSI, generate an inference proof, and inspect the receipt on AWS. You can also <a href="./app/" target="_self"><strong>explore the simulated dashboard</strong></a> or [run Converge locally](setup.md#run-the-local-demo) for full PSI matching, ZK inference verification, candidate training, and audit export.

## Product overview

Supply chains already coordinate materials, components, products, and payments — yet the intelligence needed to prevent defects and disruptions remains siloed across organizations. Sharing raw data exposes trade secrets and partner relationships, while privacy-preserving training alone does not answer how to attribute value or distribute commercial revenue.

**The missing link:** `Contribution → Evaluated capability improvement → Agreed economic entitlement → Metered usage → Settlement`

| Pillar                                         | How Converge works                                                                                                                                                          |
| ---------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Operational value first**                    | Delivers a shared supply-chain intelligence layer through permissioned, member-specific AI applications — not one monolithic LLM or raw-data warehouse.                     |
| **Private & verifiable**                       | Raw records remain under each organization's control. Cross-party matching uses RFC 9497 VOPRF PSI, and predictions are checked with Noir UltraHonk zero-knowledge proofs.  |
| **Capability- & version-specific attribution** | Measures marginal accuracy gains per capability and model version (exact Shapley across coalitions) rather than rewarding raw data volume.                                  |
| **Programmable rights & settlement**           | Links each metered prediction to pinned model weights, usage rights, and an exact-cent revenue split across compute, platform, and contributors in a tamper-evident ledger. |

### Who participates

| Supply-chain role          | Private operational input                              | Shared intelligence gained                                    |
| -------------------------- | ------------------------------------------------------ | ------------------------------------------------------------- |
| **Material supplier**      | Batch properties, material tests, quality variation    | Material-risk insights, batch alerts, tolerance guidance      |
| **Component manufacturer** | Machine settings, process conditions, defect records   | Process-setting recommendations, defect-risk predictions      |
| **OEM / manufacturer**     | Assembly outcomes, warranty and field-failure labels   | Component quality forecasts, downstream failure-risk insights |
| **Logistics provider**     | Transit conditions, handling events, route disruptions | Transit-risk insights and supply-continuity alerts            |

### What Converge is — and is not

| Converge is                                                         | Converge is not                                       |
| ------------------------------------------------------------------- | ----------------------------------------------------- |
| A coordination layer for private multi-party AI development         | A central warehouse where members upload all raw data |
| A registry of contributions, capabilities, versions, and rights     | A raw-data marketplace pricing records by volume      |
| Capability-level evaluation linked to metered commercial settlement | A claim that cryptography alone proves economic value |
| A shared intelligence layer with permissioned member applications   | One monolithic model or unrestricted universal LLM    |

<FlowArchitecture />

## How we built Converge

The Software Factory links every release to its requirements, code, and test evidence.

![Four stages of the Converge Software Factory. Specify acceptance criteria with Spec Kit, build and review with Codex and gstack, verify in GitHub Actions, and publish the documentation to GitHub Pages. After a failed check, reproduce the failure, record the fix, and run the checks again.](/diagrams/software-factory.svg)

[Open the full-size diagram (editable Draw.io SVG)](/diagrams/software-factory.svg)

## What we improved

- **Requirements tied to tests.** Follow each requirement ID to the scenario that exercises it and the observed result. [Product verification](evidence/programmable-ip.md)
- **A proof failure turned into a regression check.** The first Ubuntu run exposed a proof setup failure. We corrected the parameter size and verified proof generation from an empty cache. [Private inference evidence](evidence/private-inference.md#failures-and-fixes)
- **Documentation checked before it goes live.** The build checks internal links, applies the Pages URL prefix, and verifies the diagram and demo redirect. [Publishing evidence](evidence/pages.md)

[Development process and glossary](factory.md) · [Run Converge locally](setup.md#run-the-local-demo)

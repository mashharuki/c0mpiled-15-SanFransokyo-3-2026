# Converge · Programmable IP for Co-Evolving AI

> A shared intelligence layer for interconnected organizations: contribute operational knowledge privately, improve AI capabilities together, use the resulting intelligence independently, and distribute commercial value according to measured contribution.

<div class="converge-cta-row">
  <a class="converge-btn converge-btn--live" href="https://meridian-review.mashharuki.com/home" target="_blank" rel="noreferrer">Open Live dashboard ↗</a>
  <a class="converge-btn converge-btn--secondary" href="./app/" target="_self">Dashboard simulation</a>
  <a class="converge-btn converge-btn--ghost" href="./factory">How we built it (Software Factory) →</a>
</div>

## Product overview

Supply chains already coordinate materials, components, products, and payments — yet the intelligence needed to prevent defects and disruptions remains siloed across organizations. Sharing raw data exposes trade secrets and partner relationships, while privacy-preserving training alone does not answer how to attribute value or distribute commercial revenue.

**The missing link:** `Contribution → Evaluated capability improvement → Agreed economic entitlement → Metered usage → Settlement`

| Pillar                                         | How Converge works                                                                                                                                                          |
| ---------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Operational value first**                    | Delivers a shared supply-chain intelligence layer through permissioned, member-specific AI applications — not one monolithic LLM or raw-data warehouse.                     |
| **Private & verifiable**                       | Raw records remain under each organization's control. Cross-party matching uses RFC 9497 VOPRF PSI, and predictions are checked with Noir UltraHonk zero-knowledge proofs.  |
| **Capability- & version-specific attribution** | Measures marginal accuracy gains per capability and model version (exact Shapley across coalitions) rather than rewarding raw data volume.                                  |
| **Programmable rights & settlement**           | Links each metered prediction to pinned model weights, usage rights, and an exact-cent revenue split across compute, platform, and contributors in a tamper-evident ledger. |

## How data and payments flow

**Fictional scenario.** Toyota, Bosch, CATL, and Infineon are used as examples. The overheating incident, diagnostic findings, contribution shares, and payments are invented for this walkthrough.

<FlowArchitecture />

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

[How we implemented the Software Factory](factory.md) · [Verification evidence](evidence/index.md) · [Run Converge locally](setup.md#run-the-local-demo)

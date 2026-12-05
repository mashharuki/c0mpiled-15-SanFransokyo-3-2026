# Converge · Programmable IP for Co-Evolving AI

> Interconnected organizations co-develop better AI without sharing raw data — then split commercial usage revenue automatically by each contributor's measured impact.

<div class="converge-cta-row">
  <a class="converge-btn converge-btn--live" href="https://meridian-review.mashharuki.com/home" target="_blank" rel="noreferrer">Open Live dashboard ↗</a>
  <a class="converge-btn converge-btn--secondary" href="./app/" target="_self">Dashboard simulation</a>
  <a class="converge-btn converge-btn--ghost" href="./factory">How we built it (Software Factory) →</a>
</div>

## The problem

Valuable operational AI requires signals distributed across multiple companies — yet organizations rarely collaborate because the technical and commercial plumbing is missing.

- **No single company sees the whole system.** A raw-material supplier knows batch composition, a component maker knows machine settings, an OEM sees field failures, and a logistics partner sees transit disruptions.
- **Sharing raw data is a non-starter.** Pooling proprietary datasets leaks trade secrets, reveals commercial relationships, and breaks regulatory or contractual boundaries.
- **Privacy alone does not solve economics.** Even with private computation, companies still face the hard business question: _who made the model better, on which task, and how should usage revenue be split?_ Flat splits or paying by data volume fail when a small, high-signal dataset drives most of the accuracy gain.

## The solution

Converge is a **shared intelligence and programmable rights layer**. Organizations retain control of their raw data, collaborate on targeted AI capabilities, consume permissioned insights in their own operations, and earn transparent, version-specific royalties whenever those capabilities are used.

**The missing economic loop:** `Contribution → Measured capability gain → Versioned royalty share → Verified usage → Exact-cent settlement`

| Pillar                                         | How Converge solves it                                                                                                                                             |
| ---------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| **Operational value first**                    | Delivers shared intelligence through permissioned, member-specific AI apps — members improve their own operations immediately, not only for speculative royalties. |
| **Private & verifiable**                       | Raw records stay with each organization. Cross-party matching runs via RFC 9497 VOPRF PSI, and inference is proven with Noir UltraHonk zero-knowledge proofs.      |
| **Capability- & version-specific attribution** | Scores exact marginal accuracy gains across all contributor coalitions (Shapley attribution) per task and model version — never by raw row count.                  |
| **Programmable rights & audit**                | Pins model weights, benchmark IDs, licenses, and payout terms into a tamper-evident SHA-256 ledger that third parties can verify offline.                          |

### What Converge is — and is not

| Converge is                                                         | Converge is not                                       |
| ------------------------------------------------------------------- | ----------------------------------------------------- |
| A coordination layer for private multi-party AI development         | A central warehouse where members upload all raw data |
| A registry of contributions, capabilities, versions, and rights     | A raw-data marketplace pricing records by volume      |
| Capability-level evaluation linked to metered commercial settlement | A claim that cryptography alone proves economic value |
| A shared intelligence layer with permissioned member applications   | One monolithic model or unrestricted universal LLM    |

## How it works

Converge separates **private data & proof execution** from **programmable money flow**, connecting them only at the moment a verified prediction is delivered:

1. **Register & benchmark:** Each organization registers signed contribution metadata and keeps raw records isolated. Models are evaluated across all contributor coalitions on a fixed held-out benchmark to compute exact Shapley shares per capability and version.
2. **Match & prove privately:** When a licensed customer requests a prediction, two isolated parties run RFC 9497 VOPRF private set intersection (PSI) to produce a salted input commitment, and a Noir UltraHonk zero-knowledge proof confirms the risk output under the active model's pinned weights.
3. **Settle & audit:** Only after license, PSI match, and ZK proof checks all pass does Converge record a metered charge, allocate every cent (`20%` compute · `15%` platform · `65%` contributor pool), and append the receipt to the SHA-256 hash-chained audit ledger.

**Fictional scenario.** Toyota, Bosch, CATL, and Infineon are used as examples. The overheating incident, diagnostic findings, contribution shares, and payments are invented for this walkthrough.

<FlowArchitecture />

## Use case example: Manufacturing & EV supply chain

### Cross-company intelligence without sharing raw records

In an automotive or industrial supply chain, early failure prediction depends on linking upstream material variation, factory conditions, transit handling, and downstream warranty outcomes:

| Supply-chain participant   | Private data kept in-house                            | Operational intelligence received                             |
| -------------------------- | ----------------------------------------------------- | ------------------------------------------------------------- |
| **Material supplier**      | Batch composition, material tests, quality variation  | Material-risk alerts and recommended tolerance windows        |
| **Component manufacturer** | Machine settings, process deviations, fault labels    | Process-setting recommendations and defect-risk predictions   |
| **OEM / manufacturer**     | Assembly outcomes, warranty claims, field failures    | Component quality forecasts and downstream failure-risk calls |
| **Logistics provider**     | Transit conditions, handling events, route congestion | Transit-risk insights and delivery-continuity alerts          |

### Concrete walkthrough: Equipment Failure (`V1 → V2`)

Our working prototype models a 3-organization consortium (**MaterialWorks**, **Forge Industries**, **Meridian Logistics**) scored on the same 240 held-out cases for **Equipment Failure**, alongside a 4-company EV battery degradation workflow in the <a href="./app/" target="_self">Dashboard simulation</a>:

1. **Model V1 (`80.8%` accuracy, `194 / 240`):** A licensed customer (_Arc Motors_) requests a `1`-unit `$100.00` prediction. PSI matches the private record, UltraHonk verifies the inference proof, and Converge settles `$20.00` to compute, `$15.00` to the platform, and `$65.00` across contributors by Shapley share: **MaterialWorks `$27.52` (`42.34%`)**, **Forge Industries `$17.86` (`27.48%`)**, and **Meridian Logistics `$19.62` (`30.18%`)**.
2. **Model V2 (`85.8%` accuracy, `206 / 240`):** _Forge Industries_ contributes improved bearing-fault labels, lifting held-out accuracy **`+5.0 pp`**. Activating V2 automatically shifts its share of the `$65.00` contributor pool from **`27.48%` (`$17.86`) to `50.58%` (`$32.88`)** for all new V2 usage — while earlier V1 receipts stay permanently pinned to V1's weights and payouts.
3. **Strict guardrails:** An unlicensed customer (`403`) or an unmatched private record (`422`) fails before settlement and adds zero events to the audit ledger.

---

[How we implemented the Software Factory](factory.md) · [Verification evidence](evidence/index.md) · [Run Converge locally](setup.md#run-the-local-demo)

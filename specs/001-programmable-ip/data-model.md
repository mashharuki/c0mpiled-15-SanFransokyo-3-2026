# Data model

- **Organization** is the contributor identity; **Contribution** links it to relevant capability and version IDs. Public metadata carries the artifact digest, commitment, signature and public key.
- **Capability** has two scenario presets and a unit price. **Version** defines fixed contributor models. Capability and version identify one **Evaluation**. All versions of a capability use the same held-out dataset ID.
- **Evaluation** carries baseline/full correct counts, all coalition counts, leave-one-out counts, signed Shapley units, and economic display shares. Shares are 10,000 basis points in aggregate.
- **Customer** is a synthetic licence identity with a list of permitted capability IDs. **Policy** sets compute/platform basis points and recipient labels.
- **Receipt** stores the immutable result of one idempotent request, including the original version, benchmark, evaluation, pricing policy and payout snapshot.
- **Event** links a version activation or receipt to the immediately preceding hash. Persist document schema version, public signed contributions, and events in the local ledger. No training or held-out rows are serialized.

# Demo HTTP contract

All responses are JSON except static assets. Errors have shape `{error: {code, message}}`. Read endpoints never return training or held-out rows.

- **GET /api/state** — `{consortium, organizations, capabilities, versions, customers, activeVersionId, policy, contributions, receipts, audit}`. Receipts are newest first. `audit: {valid, count, head}`.
  - `consortium: {name, description}`
  - `organizations: [{id, name, initials, role, color}]`
  - `capabilities: [{id, name, description, unitPriceCents, scenarios: [{id, name, description}]}]`
  - `versions: [{id, name, description}]`
  - `customers: [{id, name, licenses: [capabilityId]}]`
  - `policy: {id, computeBps, platformBps, computeRecipient, platformRecipient}`
  - `contributions: [{id, organizationId, type, title, description, versionIds, capabilityIds, artifactDigest, commitment, signature, publicKey, verified}]` (signature base64, public key PEM)
- **GET /api/evaluations?capabilityId=equipment-failure&versionId=v1** — `{id, capabilityId, versionId, benchmarkId, sampleCount, baselineCorrect, fullCorrect, method, coalitions: [{organizationIds, correct}], allocations: [{organizationId, shapleyUnits, shareBps, withoutCorrect}]}`. Shapley percentage points = `100 * shapleyUnits / (6 * sampleCount)`; technical scores can be negative. Both capability IDs (`equipment-failure`, `delivery-risk`) and version IDs (`v1`, `v2`) are fixed demo data.
- **POST /api/versions/activate** — body `{versionId, expectedVersionId}`. Returns `{activeVersionId, audit}`. Repeating activation of the current version adds no event.
- **POST /api/usage** — body `{requestId: UUID, customerId, capabilityId, expectedVersionId, scenarioId, quantity: 1..50}`. Returns `{receipt, replayed, audit}` (201 on new receipt, 200 on replay, 403 on licence denial, 409 on stale or conflicting request).
- **Receipt** — `{id, requestId, createdAt, customerId, capabilityId, versionId, scenarioId, quantity, unitPriceCents, grossCents, currency: "USD", policyId, evaluationId, benchmarkId, prediction: {risk: "high" | "low", probability: 0..1}, payouts: [{kind: "compute" | "platform" | "contributor", recipientId, name, cents, shareBps}]}`. Contributor share basis is the contributor pool; compute/platform shares are from gross. Currency is simulated.
- **GET /api/audit** — `{valid, count, head, errors: [string], signatures: [{contributionId, valid}], events: [{index, type, timestamp, previousHash, hash, payload}]}`. Types `version.activated` and `usage.settled`.
- **GET /api/audit/export** — downloadable JSON with ledger and declared checkpoint. Independently verify against the head retained separately.

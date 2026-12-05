# Authenticated Meridian deployment

- DEP-001. A reviewer must authenticate before loading product pages, using the APIs, or exporting a ledger. A public health probe returns no application data.
- DEP-002. An authenticated reviewer can run the existing PSI and zero-knowledge inference flow on synthetic records. A private match produces a proof-backed receipt. A miss produces no settlement. The audit can reverify receipts after restart.
- DEP-003. Deployment uses a single Node writer behind HTTPS with persistent storage for the ledger and receiver signing key. The authenticated entry point shows API-backed published capabilities, settlement data and saved candidate history, with links to real candidate training and the proof and audit workspace.
- DEP-004. The dashboard labels its simulated training and identifies sample data if it cannot read the API.

- DEP-005. The ECS application connects to a private PostgreSQL database as a restricted application role. The stack provisions private versioned storage for future synthetic CSV uploads. Stack deletion removes application data, object versions and stack-managed logs. Logs expire after one day.

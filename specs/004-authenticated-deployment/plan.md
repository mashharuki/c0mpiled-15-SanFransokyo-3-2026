# Deployment plan

Use AWS CDK with ECS Fargate and an HTTPS Application Load Balancer. Node already uses isolated child processes, Noir and Barretenberg, and a filesystem ledger. Use an encrypted EFS access point for the ledger, signing key, and public proof parameters. Use AWS Secrets Manager for the reviewer credential. The deployable container and local authenticated smoke test use the same server entry point.

A reviewer credential grants access to a shared synthetic workspace. The synthetic license selector still tests application policy. Enforce bounded proof concurrency and keep all application routes same-origin. Use the existing product browser test for matched and unmatched requests, rollback-safe receipts, and audit.

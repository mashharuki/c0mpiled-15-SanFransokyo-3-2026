# Authenticated Converge reviewer deployment

The reviewer entry point at `/home` opens the Converge projects dashboard. Its live tools open candidate training at `/train` and the proof-backed evaluation and audit workspace at `/evaluation`. The Pages dashboard illustrates the product workflow with synthetic data.

| Requirement | Check                                                                                                                                                                                                                            |
| ----------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| DEP-001     | Chromium and container tests check that unauthenticated access to product data and usage is rejected. The health endpoint returns only status.                                                                                   |
| DEP-002     | Chromium exercises a private miss, a signed match, a verified inference proof, simulated settlement, version changes, and audit export. The container test replaces the running container and verifies persisted proof evidence. |
| DEP-003     | CDK synthesizes an HTTPS load balancer, an ARM64 Fargate task, a Secrets Manager credential, and encrypted EFS storage. One task owns the file-backed ledger.                                                                    |
| DEP-004     | The dashboard identifies its disconnected metrics as a sample snapshot. It labels the audit as unchecked when the API is unavailable.                                                                                            |

## Verify locally

Install dependencies with `pnpm install --frozen-lockfile`. Run `npm run verify`, `npm run test:e2e`, and `npm run infra:synth`. To validate the Linux runtime and durability with Docker, run the following commands.

```sh
docker build -t meridian-reviewer-local .
npm run test:container
```

The smoke test creates a disposable reviewer credential and named volume, replaces the container, and removes both test resources. The first run downloads public proof parameters.

For a hands-on browser run, generate a password in your shell and start the Node server with a separate reviewer ledger.

```sh
export MERIDIAN_REVIEWER=reviewer
export MERIDIAN_PASSWORD="$(openssl rand -hex 24)"
MERIDIAN_REQUIRE_AUTH=1 DEMO_LEDGER_PATH=.factory-local/reviewer-ledger.json npm start
```

Open the local reviewer URL and enter the local password from the shell that launched the server. [Local reviewer URL](http://127.0.0.1:4173/home)

## Publish to AWS

Use an authenticated AWS profile with CDK bootstrap and deployment permissions. Provide an issued ACM certificate in the target region covering the chosen reviewer hostname. The stack creates billable Fargate, load balancer, and storage resources. This project uses one shared reviewer credential for a synthetic demo workspace.

```sh
cdk bootstrap
cdk deploy --app 'node infra/app.mjs' \
  --parameters "ReviewerHostname=$REVIEWER_HOST" \
  --parameters "CertificateArn=$REVIEWER_CERTIFICATE_ARN"
```

Point the reviewer DNS name at the `DnsTarget` output. Retrieve the password from the `ReviewerPasswordSecretArn` output using an authorized Secrets Manager session. Open `ReviewerUrl` as `reviewer` and repeat the matched and unmatched scenarios from Setup. Share the generated credential privately. Keep the EFS volume and its signing key together when retaining audit continuity. A task replacement may briefly interrupt the demo because the stack permits one writer.

[Local walkthrough](../setup.md#run-the-local-demo) · [Engineering evidence](index.md)

## Local results

- Node 22 passed the Factory static checks and all 18 backend tests. Authenticated Chromium tests passed on desktop and mobile.
- Linux ARM64 passed the case with an empty volume, including a match, a private miss, and a proof that could be audited after container replacement. The first smoke run used the wrong audit export field name. The corrected check compares the export's `checkpoint` with the audit's `head`.
- Chromium loaded the generated Pages dashboard without making backend requests and confirmed the audit was marked unchecked. The previous documentation verifier expected an unversioned script URL. It now checks the actual content hash and the static API marker.
- The synthesized template contains one ARM64 task, encrypted EFS, an HTTPS listener, and Secrets Manager credential injection. The initial AWS session had expired. The cloud deployment proceeded after the operator reauthenticated.

## AWS verification

The `MeridianReviewer` stack reached a steady state in Tokyo (`ap-northeast-1`). Route 53 points the reviewer hostname at the HTTPS load balancer. An unauthenticated request to the evaluation and audit export received HTTP 401. An authenticated private miss returned HTTP 422 without increasing the receipt count. A matched request returned a real proof-backed simulated $100 settlement. The audit reverified the new proof and the export checkpoint matched the audited head. [Reviewer site](https://meridian-review.mashharuki.com/home)

## Training storage update

The current frontend posts synthetic training configurations from `/train` to `/api/training-runs`. In the updated stack, PostgreSQL 16 stores the 20 most recent candidate results, shared by the reviewer workspace. Replacing a task preserves the history. The PSI signing material, proof receipts and audit ledger continue to use the existing EFS access point. Earlier in-memory training runs cannot be recovered after task replacement.

| Component                  | CDK configuration and integration                                                                                                                                                                                                                                                                                             |
| -------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| PostgreSQL                 | Single-AZ `db.t4g.micro`, 20 GiB of encrypted gp3 storage, one day of automated backups. A private endpoint in the existing VPC accepts connections only from the ECS service security group. TLS verifies the RDS server certificate.                                                                                        |
| Database access            | A short-lived initialization container creates the history table and grants `converge_app` read access and permission to update the result column. ECS injects the administrative credential only into that container. The application receives its own generated password.                                                   |
| Synthetic CSV storage      | The `DatasetBucket` output identifies a private, encrypted, versioned bucket. The service role can read, write and delete objects under `datasets/`. Browser CORS permits GET and PUT from the reviewer origin and local development origin. Connecting a CSV upload endpoint and issuing signed upload URLs are future work. |
| Invitations and publishing | The dashboard currently simulates invitations. SES delivery, per-company authentication, model publication and API-key issuance require backend implementations.                                                                                                                                                              |
| Verification               | CI runs the training API with a disposable PostgreSQL 16 database. It checks bounded history, simultaneous writes, restricted privileges, initialization replay, and that a restarted server returns the saved candidate.                                                                                                     |

CDK exposes the endpoint in `TrainingDatabaseEndpoint`. Applications use `PGHOST`, `PGPORT`, `PGDATABASE`, `PGUSER` and the injected `PGPASSWORD`. Local mode without `PGHOST` continues to work in memory. The load balancer uses the unauthenticated `/healthz` probe. The authenticated `GET /api/training-runs` exercises a database read after deployment.

## Remove the hackathon resources

After deploying this revision and exporting any evidence you need, run `cdk destroy MeridianReviewer --app 'node infra/app.mjs' --region ap-northeast-1` with the deployment profile. This deletes the database, its automated backups, EFS including the signing key, generated secrets, dataset object versions and the application log group. Application, database-initialization and bucket-cleanup logs use the same one-day retention. Check CloudFormation for `DELETE_COMPLETE`.

The reviewer DNS record and supplied ACM certificate are managed outside this stack. Remove the reviewer record and any dedicated, unused certificate separately. Check for pre-existing recovery points or manual snapshots and application-specific assets in the shared CDK bootstrap repository and bucket. Keep shared infrastructure and assets used by other stacks.

## Reviewer check on the deployed UI

On December 5, 2026, an authenticated Chromium session exercised the Tokyo reviewer service. Before the live workspace update, the projects page opened with zero API requests. That client-side workflow remains available in the Pages simulation. The new live entry reads published capabilities and settlements from `/api/state` and candidate history from `/api/training-runs`. Use the two live tools to evaluate backend behavior.

| Browser action                                | Observed result                                                                                                                                                                                                                              |
| --------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Submit the training form at `/train`          | `POST /api/training-runs` returned 201 for run `a7497ce5-3778-4857-9c24-88c1c1b1ea80`. The displayed model fingerprint and benchmark matched the response. A separate GET returned both the new run and a run saved before task replacement. |
| Submit an unmatched scenario at `/evaluation` | `POST /api/usage` returned 422 with `NO_PRIVATE_MATCH`. The receipt count stayed the same.                                                                                                                                                   |
| Submit a matching scenario and replay it      | The API returned 201 for receipt `137c3f2d-13ba-457b-a5bc-63694336bc4a`. The payouts summed to 10,000 simulated cents. Replay returned the same receipt ID.                                                                                  |
| Verify the ledger and inspect its export      | The audit verified three private inference proofs. The exported checkpoint matched the audited head. The new receipt bound the PSI match and inference proof to the same input commitment.                                                   |

Candidate training uses synthetic records. The proof workflow uses a published model version. Uploading a file in the projects simulation does not supply training records, and completing a candidate run does not activate it for inference.

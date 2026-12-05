# Authenticated Converge reviewer deployment

The reviewer entry point opens the proof-backed evaluation application. The separate dashboard illustrates a possible product workflow, and labels its training simulation and disconnected snapshot.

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

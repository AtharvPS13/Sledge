# B1 local database

Run from `infra/local` with Node 24, npm and Docker. This package is independent of the root workspace. It creates a disposable DynamoDB Local instance. No AWS account, real identities or deployed handlers are involved.

```sh
npm ci --workspaces=false --ignore-scripts
npm run db:local
```

Keep that terminal running. In a second terminal in the same directory run

```sh
npm run db:init
npm run seed:test
npm run check
npm test
```

The store accepts only `http://127.0.0.1:8000`, uses dummy credentials, and refuses cloud stage, endpoint and table overrides. Use a clean shell with these settings unset. The default table is `sledge-local-demo`. Set `FIXTURE_NAMESPACE` to 1–32 lowercase letters, digits or hyphens for a fresh table.

The synthetic room expires after one hour. Reseeding never overwrites it. Stop the container to discard all fixtures. Tests use a separate random table. They race conditional writes, inspect the strong-read flag and replay an old index result to simulate lag. This does not measure AWS propagation time or TTL deletion latency.

From the repository root, use SAM CLI and PyYAML to check the template separately.

```sh
SAM_CLI_TELEMETRY=0 AWS_EC2_METADATA_DISABLED=true sam validate --lint -t infra/template.yaml --region ap-south-1
python -B -m unittest discover -s tests/backend -v
```

## HTTP probe

After seeding, start `npm run api:local` from `infra/local`. The probe binds to `127.0.0.1:3001` only. Use a command-line client without an Origin header. The only resource is the synthetic fixture. There is no login or production API.

```sh
curl -i http://127.0.0.1:3001/fixture
curl -i -X POST -H 'If-Match: "0"' http://127.0.0.1:3001/fixture
```

Use the quoted ETag returned by GET. A fresh fixture starts at revision 0. One POST advances it to 1. Reusing the old tag returns 412. Missing or expired fixtures return 404 on GET. Writes require a current revision and an unexpired row. The integration tests use a separate ephemeral port.

## Staging SAM assembly (B9 / #33)

The existing `template.yaml` provisions the table; `auth.yaml` provisions managed Cognito. `infra/api.yaml` connects their outputs to Node 24 API Gateway JWT authorization and two Lambda entrypoints. The HTTP transport independently verifies access JWTs and conditionally creates a minimal profile after verification; disabled profiles are never overwritten. Configure an exact HTTPS static origin, a pinned Cognito domain and an existing SSM SecureString containing a canonical base64url-encoded 32-byte MAC key under `/sledge/<stage>/invite-mac`. Do not put secret values in templates, Vite config, shell history or PRs. The scheduler is disabled by default; its private handler requires the fixed maintenance event and does not read the MAC secret. Liveness at /v1/health checks only the runtime, not database or parameter readiness.

From the repository root:

```sh
SAM_CLI_TELEMETRY=0 AWS_EC2_METADATA_DISABLED=true sam validate --lint -t infra/api.yaml --region ap-south-1
sam build -t infra/api.yaml
python -B -m unittest discover -s tests/backend -v
```

### Local release evidence

Use the local server-only path when cloud access is unapproved. The AWS service budget for this path is zero. Keep the table on loopback, use generated identities and leave the cloud schedule off. The budget and role checks below remain mandatory before any future deployment.

The B9 SAM assembly workflow invokes the built API Lambda locally with the checked-in synthetic health event. It uses fake parameters only, no SSM read, no cloud write. It checks the exact static origin and private cache policy. The Room transactions workflow sends real loopback HTTP through the Lambda v2 adapter with synthetic signed JWTs, exercises DynamoDB Local transactions, and invokes private maintenance through the scheduler entrypoint. Only the test process supplies fixture keys. Inspect the role separation and throttle tests in the SAM job alongside the HTTP results. These tests cannot establish effective live IAM permissions. SAM local invocation needs Docker. Run it with the synthetic overrides in the workflow if Docker is available. Do not claim a cloud deployment from these checks.

### Review-only IAM candidates

**Policy was NOT validated — manual review required before attachment.** IAM Policy Autopilot 0.5.0 generated baseline actions for the SDK call sites. Generate again from updated source, then narrow the baseline using the review script. Example commands (all arguments are placeholders for an explicitly approved staging environment; no role is created or attached):

```sh
DISABLE_IAM_POLICY_AUTOPILOT_TELEMETRY=true uvx iam-policy-autopilot@0.5.0 generate-policies services/api/rooms/{rooms,commands,seats,draw,progress,repair,privacy,postcards,transport,lambda}.ts --pretty > /tmp/sledge-api-baseline.json
DISABLE_IAM_POLICY_AUTOPILOT_TELEMETRY=true uvx iam-policy-autopilot@0.5.0 generate-policies services/publisher/settlement.ts --pretty > /tmp/sledge-publisher-baseline.json
python infra/iam-review.py --api-baseline /tmp/sledge-api-baseline.json --publisher-baseline /tmp/sledge-publisher-baseline.json --account "$APPROVED_ACCOUNT" --region us-east-1 --table "$TABLE_NAME" --stack "$STACK_NAME" --parameter "$INVITE_MAC_PARAMETER" --kms-key "$INVITE_KMS_KEY_ID" --output /tmp/sledge-review
for policy in /tmp/sledge-review/*.json; do
  aws accessanalyzer validate-policy --policy-document "file://$policy" --policy-type IDENTITY_POLICY --region us-east-1
done
```

Inspect all findings, confirm trust policies limited to Lambda, simulate both allow and deny actions with the real account/resource ARNs, and approve the execution roles separately. The API role may get its own MAC SecureString with a dedicated KMS key; it has no Scan or publisher signer access. The maintenance role may Scan for bounded cleanup, but has no parameter access. The publisher candidate only covers the existing settlement worker's J# writes and the DUE index query; a future authorized signing adapter needs a separate secret-review step. The API stack receives distinct already-reviewed API and maintenance role ARNs and creates no IAM roles. Live policy validation, role creation, signing and deployment are not part of local CI.

### Budget and deployment gate

The [staging tracker](https://github.com/LightCreator1007/Sledge/issues/115) records the deployed environment and open decisions. Verify the approved account and specify `us-east-1` explicitly before any AWS operation. Stop on a mismatch. The local lint examples above do not select a deployment region.

Netlify serves the [guarded browser build](../../apps/web/README.md). Preserve the site origin, callback, sign-out URL, redirects, headers and public settings as a unit. Reuse the existing Cognito pool, client and branding, DynamoDB table, scoped roles and encrypted invite parameter. The API stack does not own all these resources. Inspect the change set for replacement before applying an approved update.

The template defaults scheduling to disabled. Staging runs maintenance once per minute, up to 1,440 scheduled runs per day. Check the live rule and target before updating the stack. Retain the reviewed concurrency, throttling and seven-day log retention settings. Estimate requests, Lambda duration, DynamoDB transactions and backups, active users, SSM/KMS requests, logs, hosting and egress before expanding traffic. Verify actual and forecast notifications against [the budget decision](https://github.com/LightCreator1007/Sledge/issues/116). Alerts do not cap spend.

For rollback, follow the [operator handoff](../../docs/agents/first-light-handoff.md#next-operator). Keep private evidence, account identifiers and recovery archives outside Git. Authorize resource removal and any signing service separately.

### B11 local release recording (#49)

From a clean checkout containing commit `eb89dc8` and the current candidate, use Node 24, Python 3.11+, Docker and SAM CLI 1.175.0. Leave port 8000 free. Run from the root on a machine with a local Docker daemon.

```sh
npm ci --workspaces=false --prefix infra/local --ignore-scripts
npm ci --workspaces=false --prefix packages/contracts --ignore-scripts
npm ci --workspaces=false --prefix services/api/rooms --ignore-scripts
bash tests/backend/replay.sh
```

The script creates a disposable Docker network and in-memory DynamoDB Local table. SAM CLI runs a separate local Lambda with synthetic principals and a seeded ready roster. The fixture uses the application services for the draw, opening, acknowledgement, competing withdrawal, reservation and repair. It checks the room write's DynamoDB cancellation reason before accepting the service's stale result. The previous release's room reader and contracts read the fenced room before recovery and a separate pending publication without activating it. This exercises reader compatibility with the current dependencies. Never roll back by restoring older room data.

The **B9 SAM assembly** job publishes the verified transcript and a 21-second terminal replay for seven days as **sledge-local-replay**. Read `.aws-sam/replay/sledge.txt` or play `.aws-sam/replay/sledge.cast` with an asciinema v2 player. Frames are paced for narration. The SHA identifies the checked-out commit, which can be the PR test merge. Use the main run for the merged candidate. Only the checked fields and build metadata are exported. Failed runs produce no new recording.

Show the label **SAM local + DynamoDB Local, synthetic identities** throughout. The server-only transition is `active v1 → repairing → active v2`. The separate `pending` example tests compatibility only. This is not a hosted endpoint, a production identity check or a chain transaction.

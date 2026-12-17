# B1 local database

Run from `infra/local` with Node 24, npm and Docker. This package is independent of the root workspace. It creates a disposable DynamoDB Local instance. No AWS account, real identities or deployed handlers are involved.

```sh
npm ci --ignore-scripts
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

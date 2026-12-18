#!/usr/bin/env bash
# Run from the repository root. Never build this local fixture into infra/api.yaml.
set -euo pipefail
export SAM_CLI_TELEMETRY=0 AWS_EC2_METADATA_DISABLED=true AWS_REGION=ap-south-1
export AWS_ACCESS_KEY_ID=local AWS_SECRET_ACCESS_KEY=local
unset AWS_SESSION_TOKEN AWS_PROFILE
previous=eb89dc8273ce0016576a0ac52dfd9446fccc3a6e
mkdir -p .aws-sam
work=$(mktemp -d "$PWD/.aws-sam/replay.XXXXXXXX")
network=
container=
cleanup() {
  if [[ -n "$container" ]]; then docker rm -f "$container" >/dev/null || true; fi
  if [[ -n "$network" ]]; then docker network rm "$network" >/dev/null || true; fi
  rm -rf "$work"
}
trap cleanup EXIT
mkdir "$work/code" "$work/old"
git archive "$previous" services/api/rooms/rooms.ts packages/contracts/index.ts | tar -xC "$work/old"
build() {
  services/api/rooms/node_modules/.bin/esbuild "$@" --bundle --platform=node --target=node24 --format=cjs
}
NODE_PATH="$PWD/services/api/rooms/node_modules" build "$work/old/services/api/rooms/rooms.ts" --outfile="$work/code/rollback.cjs"
build services/api/rooms/replay.local.ts --external:./rollback.cjs --outfile="$work/code/handler.js"

# A fresh in-memory database with a private Docker alias and a loopback-only bootstrap port.
network=$(docker network create "sledge-$(basename "$work")")
container=$(docker run -d --network "$network" --network-alias sledge-ddb -p 127.0.0.1:8000:8000 \
  amazon/dynamodb-local:3.3.2 -jar DynamoDBLocal.jar -inMemory -sharedDb -disableTelemetry)
curl --noproxy '*' --retry 30 --retry-delay 2 --retry-all-errors --max-time 3 \
  --silent --show-error --output /dev/null http://127.0.0.1:8000/
FIXTURE_NAMESPACE=replay npm --prefix infra/local run db:init

cat > "$work/template.yaml" <<'YAML'
Transform: AWS::Serverless-2016-10-31
Resources:
  LocalReplay:
    Type: AWS::Serverless::Function
    Properties:
      CodeUri: code/
      Runtime: nodejs24.x
      Handler: handler.handler
      Timeout: 60
      MemorySize: 512
YAML
echo '{}' > "$work/event.json"
sam local invoke LocalReplay --template-file "$work/template.yaml" --event "$work/event.json" \
  --region ap-south-1 --docker-network "$network" > "$work/result.json"
python3 tests/backend/replay.py "$work/result.json" "$(git rev-parse HEAD)" "$previous"

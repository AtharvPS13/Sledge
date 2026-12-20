.PHONY: build-ApiFunction build-MaintenanceFunction
build-ApiFunction build-MaintenanceFunction:
	npm ci --workspaces=false --prefix packages/contracts --ignore-scripts --no-audit
	npm ci --workspaces=false --prefix services/api/auth --ignore-scripts --no-audit
	npm ci --workspaces=false --prefix services/api/rooms --ignore-scripts --no-audit
	node scripts/release-build.mjs --lambda "$(ARTIFACTS_DIR)"

.PHONY: build-PublisherFunction
build-PublisherFunction:
	npm ci --workspaces=false --prefix packages/contracts --ignore-scripts --no-audit
	npm ci --workspaces=false --prefix packages/verification --ignore-scripts --no-audit
	npm ci --workspaces=false --prefix services/publisher --ignore-scripts --no-audit
	packages/verification/node_modules/.bin/esbuild services/publisher/lambda.ts --bundle --platform=node --target=node24 --outfile="$(ARTIFACTS_DIR)/publisher.js"

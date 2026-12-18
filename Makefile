.PHONY: build-ApiFunction build-MaintenanceFunction
build-ApiFunction build-MaintenanceFunction:
	npm ci --workspaces=false --prefix packages/contracts --ignore-scripts --no-audit
	npm ci --workspaces=false --prefix services/api/auth --ignore-scripts --no-audit
	npm ci --workspaces=false --prefix services/api/rooms --ignore-scripts --no-audit
	node scripts/release-build.mjs --lambda "$(ARTIFACTS_DIR)"

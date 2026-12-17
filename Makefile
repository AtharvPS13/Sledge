.PHONY: build-ApiFunction build-MaintenanceFunction
build-ApiFunction build-MaintenanceFunction:
	npm ci --prefix packages/contracts --ignore-scripts --no-audit
	npm ci --prefix services/api/auth --ignore-scripts --no-audit
	npm ci --prefix services/api/rooms --ignore-scripts --no-audit
	services/api/rooms/node_modules/.bin/esbuild services/api/rooms/lambda.ts --bundle --platform=node --target=node24 --format=cjs --outfile="$(ARTIFACTS_DIR)/handler.js"

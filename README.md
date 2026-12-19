# Sledge

Sledge is a private gift exchange project. The [solver](packages/matching) draws assignments and repairs them after withdrawals. The [local backend](infra/local/README.md) has separate setup and integration checks.

See the [release writeup, evidence, limitations and credits](docs/release/README.md) for the ten-person replay and the separate local AWS and Devnet checks.

## Clean local start

Use Node 24, npm and Git. From the root of a clean checkout:

```sh
npm ci --ignore-scripts
npm run db:local
```

Leave Docker and DynamoDB Local running. In a second terminal at the root, run `npm run dev` and open [Sledge](http://127.0.0.1:5173/). Each server start uses a new disposable table and test signing key. Keep the tab on loopback. **Use only synthetic information.** Anyone with local access can switch players. No cloud account, email, wallet or purchase is involved.

1. Create a room as Host. Choose a guest and select **Create invitation**, then **Review as** that guest. Accept the terms and join. Alternatively copy the invitation into a new tab on the same computer.
2. Use **Playing as** to switch back to Host after each join. Invite three guests for a draw or four for a repair. Lock the guest list.
3. Each player including Host saves a wish and confirms. Return to Host, draw names and open a private letter. Switching players clears the open letter.
4. For a repair, have one of five players leave before reserving. Switch to a remaining player and check draw 2. Dropping below four pauses shopping.
5. Each giver confirms, reserves and marks their gift bought and sent. Switch to each recipient and confirm delivery. Host uses **Check delivery** first. The last confirmation closes the room.

Use **Refresh** when working in several tabs. The local app uses signed test sessions, the room transport, solver and DynamoDB Local. It builds once on startup. Restart to pick up source edits. For the separate synthetic component gallery run `npm run ui:gallery`. Neither local entry point ships in the release bundle.

For all type checks, unit tests and guarded builds, install Chromium once:

```sh
npx --no-install playwright install --with-deps --only-shell chromium
npm run check
npm run build:gallery
npm run test:e2e
```

On macOS or Windows omit `--with-deps`. The E2E command runs contract view fixtures, browser controller tests and the UI gallery's responsive, keyboard and accessibility tests. The repo has no separate lint configuration. Type checks, tests and the guarded bundle checks are the current gates.

For the backend tests and the separate fixture probe, keep the same local database running on port 8000. In another terminal at the root run the following commands.

```sh
npm run db:init
npm run seed:test
npm run test:integration
npm run test:local
npm run api:local
```

See the [local probe and backend runbook](infra/local/README.md) for the loopback fixture and SAM rehearsal. The probe is a synthetic revision resource, with no login or full room API. Use isolated fixture identities only. No credentials or cloud writes are needed.

### Release boundary

`npm run build` bundles the entry, room and public preview controllers, browser auth, UI component exports and Lambda handler into `dist/release/`. It checks esbuild's input graph against reviewed project source paths and rejects local configuration variables. New production modules must be reviewed and added to the list in `scripts/release-build.mjs`. The staging SAM Makefile uses that same guard for Lambda, which also rejects local identity/clock configuration at runtime. Do not deploy the local app in `apps/web/local/dist/`, the gallery output in `packages/ui/dist/` or local replay fixtures. The C8 integration is a signed HTTP test. The [hosted private entry](apps/web/README.md#hosted-private-entry) needs approved settings and live verification. No deployment command is included here.

The root lockfile pins all nine packages for local development. Existing independent CI and SAM builds retain their package lockfiles and use `npm ci --workspaces=false --ignore-scripts` from their package directories. Update the corresponding package lock and root lock together when changing dependencies. The [Local workspace workflow](.github/workflows/local-start.yml) tests the full root install on PRs and pushes.

## Check matching and recovery

Run the same strict TypeScript checks and tests as [matching CI](.github/workflows/matching.yml) with Node 24 and npm.

```sh
cd packages/matching
npm ci --workspaces=false --ignore-scripts
npm run check
npm test
```

## [Contributor setup](https://github.com/LightCreator1007/Sledge/issues/1)

The 15 project skills are checked in and pinned in [skills-lock.json](skills-lock.json), including the Solana Foundation’s [solana-dev](.agents/skills/solana-dev/SKILL.md). No separate skill install is needed.

Review the [four MCP server definitions](.codex/config.toml), then follow [Setup and checks](AGENTS.md#setup-and-checks) from the repository root. Codex only loads the project servers after you trust the checkout. `python3 scripts/check_agents.py` verifies the skill inventory and server routes, not live credentials or connectivity.

## Contributing

Claim an issue using the [tracker conventions](docs/agents/issue-tracker.md). Use a separate `feature/<issue>-<slug>` or `fix/<issue>-<slug>` branch and open a pull request. [Never commit or push directly to `main`.](AGENTS.md#branches-and-pull-requests) Follow the [CI ownership rules](AGENTS.md#ci-ownership) and link the checks for your changes.

## Postcard club

With the local app running, open [Discover](http://127.0.0.1:5173/play/0?discover). Use only test data. The hosted app uses **Discover → Open postcard club** for [configured demo members](apps/web/README.md#postcard-safety-rehearsal).

1. As Host choose a theme, list a room and select its title. The host also plays.
2. Switch to a guest, accept the ₹0 rules and request a seat. Switch back to Host and approve the room alias. Repeat with at least three guests. In separate tabs, refresh to see updates.
3. Lock the roster. Each participant picks a preset style, optionally excludes aliases and confirms. As Host draw names. To see repair, start with five and have one leave before sending.
4. Each player opens their own assignment and sends one illustrated greeting. Switch accounts to read and acknowledge incoming cards. Acknowledgement by everyone closes the exchange.
5. The [moderation rehearsal](apps/web/README.md#postcard-safety-rehearsal) covers blocks, reports and appeals. The server enforces personal blocks across rooms within this club. New pairings must respect them. A block affecting an existing assignment pauses delivery.

Run `npm run build:local` and `npm run test:public` with Chromium and DynamoDB Local for the public browser and API checks. No account registration, external delivery or blockchain transaction is involved.

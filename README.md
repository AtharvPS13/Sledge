# Sledge

Sledge is a private gift exchange project. The [solver](packages/matching) draws assignments and repairs them after withdrawals. The [local backend](infra/local/README.md) has separate setup and integration checks.

See the [release writeup, evidence, limitations and credits](docs/release/README.md) for the ten-person replay and the separate local AWS and Devnet checks.

## Clean local start

Use Node 24, npm and Git. From the root of a clean checkout:

```sh
npm ci --ignore-scripts
npm run ui:gallery
```

Open the loopback URL printed by Vite. `npm run dev` starts the same gallery. The gallery uses synthetic view data and needs no AWS or Solana account. It is development-only.

For all type checks, unit tests and guarded builds, install Chromium once:

```sh
npx --no-install playwright install --with-deps --only-shell chromium
npm run check
npm run build:gallery
npm run test:e2e
```

On macOS or Windows omit `--with-deps`. The E2E command runs contract view fixtures, browser controller tests and the UI gallery's responsive, keyboard and accessibility tests. The repo has no separate lint configuration. Type checks, tests and the guarded bundle checks are the current gates.

For the local database, use Docker. Optionally copy `.env.example` to `.env` (PowerShell: `Copy-Item .env.example .env`; Bash: `cp .env.example .env`). Leave port 8000 free.

```sh
npm run db:local
```

In another terminal at the root:

```sh
npm run db:init
npm run seed:test
npm run test:integration
npm run api:local
```

See the [local probe and backend runbook](infra/local/README.md) for the loopback fixture and SAM rehearsal. The probe is a synthetic revision resource, with no login or full room API. Use isolated fixture identities only. No credentials or cloud writes are needed.

### Release boundary

`npm run build` bundles the entry, room and public preview controllers, browser auth, UI component exports and Lambda handler into `dist/release/`. It checks esbuild's input graph against reviewed project source paths and rejects local configuration variables. New production modules must be reviewed and added to the list in `scripts/release-build.mjs`. The staging SAM Makefile uses that same guard for Lambda, which also rejects local identity/clock configuration at runtime. Do not deploy the gallery output in `packages/ui/dist/` or local replay fixtures. The C8 integration is a signed HTTP test. A hosted shell and approved configuration are still needed. No deployment command is included here.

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

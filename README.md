# Sledge

**[Repository setup (#1)](https://github.com/LightCreator1007/Sledge/issues/1) is complete.** Sledge currently contains contributor tooling and documentation. There is no application build, lint or test suite yet.

## Local setup

The 15 project skills are checked in and pinned in [skills-lock.json](skills-lock.json), including the Solana Foundation’s [solana-dev](.agents/skills/solana-dev/SKILL.md). No separate skill install is needed.

Review the [four MCP server definitions](.codex/config.toml), then follow [Setup and checks](AGENTS.md#setup-and-checks) from the repository root. Codex only loads the project servers after you trust the checkout. `python3 scripts/check_agents.py` verifies the skill inventory and server routes, not live credentials or connectivity.

## Contributing

Claim an issue using the [tracker conventions](docs/agents/issue-tracker.md). Use a separate `feature/<issue>-<slug>` or `fix/<issue>-<slug>` branch and open a pull request. [Never commit or push directly to `main`.](AGENTS.md#branches-and-pull-requests)

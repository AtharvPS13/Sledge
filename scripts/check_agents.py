"""Check the agent inventory and routing table from the repository root (Python 3.11+)."""

import json
import shutil
import subprocess
import tomllib
from pathlib import Path


def inventory(*command):
    executable = shutil.which(command[0])
    if not executable:
        raise SystemExit(f"Missing {command[0]} on PATH")
    return json.loads(subprocess.check_output([executable, *command[1:], "--json"]))


def check_agent_routes():
    locked = json.loads(Path("skills-lock.json").read_text())["skills"]
    servers = tomllib.loads(Path(".codex/config.toml").read_text())["mcp_servers"]
    guide = Path("AGENTS.md").read_text(encoding="utf-8")
    table = "\n".join(line for line in guide.splitlines() if line.startswith("|"))
    skills = inventory("npx", "--yes", "skills@1.11.0", "list")
    enabled = {s["name"]: s["transport"] for s in inventory("codex", "mcp", "list") if s["enabled"]}

    errors = []
    installed = {s["name"]: s["source"] for s in skills if s["scope"] == "project"}
    if installed != {name: entry["source"] for name, entry in locked.items()}:
        errors.append("Project skills or sources differ from skills-lock.json")
    for name, config in servers.items():
        transport = enabled.get(name, {})
        for key in ("command", "args", "url"):
            if key in config and config[key] != transport.get(key):
                errors.append(f"Check Codex project trust and the transport for {name}")
                break
    for name in sorted(locked.keys() | servers.keys()):
        if f"`{name}`" not in table:
            errors.append(f"Missing route for {name}")
    if errors:
        raise SystemExit("\n".join(errors))
    print(f"Verified routes for {len(locked)} project skills and {len(servers)} MCP servers.")


if __name__ == "__main__":
    check_agent_routes()

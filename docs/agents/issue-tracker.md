# Sledge issue tracker

Publish specs and tickets in [AtharvPS13/Sledge Issues](https://github.com/AtharvPS13/Sledge/issues). This repository is a fork. Always pass `-R AtharvPS13/Sledge` to `gh issue` commands or set that repository explicitly in GitHub MCP. Read the full ticket and comments before claiming it. Keep #1 and #2 open for coordination and incidents.

## Wayfinding operations

1. Create a `wayfinder:map` issue. Link decision tickets as GitHub sub-issues and label each `wayfinder:grilling`, `wayfinder:prototype`, `wayfinder:research` or `wayfinder:task`. Create any missing labels on first use.
2. Publish implementation slices under the spec, blockers first. Use native **blocked by** links. If the client lacks relationship support, list children in the parent and add `Part of #N` and `Blocked by: #N` to each applicable child.
3. Pick the first open, unassigned child in parent order whose blockers are closed. Check #1 for overlap, assign yourself, post the claim and recheck before editing. Leave human decisions to the person responsible.
4. Post the result and evidence on the ticket, close the completed child and link its outcome from the parent. Hand off in #1. A parent stays open until its children have been reconciled.

## Triage labels

Use `needs-triage` for new requests, `needs-info` for missing input, `ready-for-human` for human decisions, `ready-for-agent` for independently actionable slices and `wontfix` for declined work. A label alone never authorizes implementing a parent spec. External PRs are outside the request queue.

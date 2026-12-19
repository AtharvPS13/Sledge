# Stretch goals for Winter Hacks

**Decision requested from the lead · 19 Dec 2026 IST** — Keep the current release unchanged. Consider V11 first as a repeatable test after release. Keep live admission off and defer the registry. Approving this plan alone does not authorise implementation, admission, signing or deployment.

[Delivery map #6](https://github.com/LightCreator1007/Sledge/issues/6) and the [issue index](specs/issues.md#review-queues) leave eight P2 items in the [proposal](specs/proposal.md#24-implementation-backlog). This review compares them with [main at 8fb3cd4](https://github.com/LightCreator1007/Sledge/tree/8fb3cd4ffa7164a2589d36d30dfc35bd5d26c96e). The proposal remains authoritative.

## Decision table

Hours are the original planning estimates, including work that now overlaps with the local pilot. Re-estimate remaining work before scheduling. Lanes indicate responsibility, not assignments.

| ID | Scope | Lane | Hours | Requires | Recommendation |
| --- | --- | --- | ---: | --- | --- |
| V11 | Resilience study | D4 | 1 | [V4](https://github.com/LightCreator1007/Sledge/issues/27) | Results reproduced. Automate only the missing regression. |
| U9 | Pilot cards | D1 | 2 | [U7](https://github.com/LightCreator1007/Sledge/issues/38) | Reuse the local UI. Scope missing prompt and safety states. |
| B12 | Pilot enforcement | D3 | 3.5 | [B7](https://github.com/LightCreator1007/Sledge/issues/37), [B6](https://github.com/LightCreator1007/Sledge/issues/32) | Reuse enforcement. Resolve safety and retention first. |
| C11 | Pilot integration | D2 | 2.5 | U9, B12 | Integrate approved synthetic sessions only. |
| V12 | Registry gates | D4 | 3 | [V3](https://github.com/LightCreator1007/Sledge/issues/28), new approval | Defer local prototype. |
| V13 | Registry transitions | D4 | 3 | V12 | Defer write rules and conflict tests. |
| V14 | Registry reader | D4 | 3 | V13, [V5](https://github.com/LightCreator1007/Sledge/issues/34) | Defer independent reads. |
| V15 | Registry rehearsal | D4 | 3 | V14, [B8](https://github.com/LightCreator1007/Sledge/issues/41), separate authorisation | Defer cluster exercise. |

**Why defer?** The original 21 hours put 13 on D4 against 5.5 hours of reserve. D3 has no slack through M5. The [schedule](specs/proposal.md#23-schedule-and-critical-path) rules out new P2 starts from 13:30 on 19 Dec. Feature freeze is 17:00, code freeze is 12:00 on 20 Dec and the [submission target](specs/execution.md#checkpoints) is 19:30. Protect the [captain's release checks](https://github.com/LightCreator1007/Sledge/issues/53#issuecomment-7843669723). If time slips, [cut registry and research first, then live admission](specs/proposal.md#28-risks-and-cuts).

## V11 · Make the single-exit result reproducible

[The laboratory](specs/proposal.md#14-ten-person-laboratory) reports the study. [Current tests](packages/matching/draw.test.ts) enumerate the worked exit and cover protected departures. The remaining deliverable is one regression covering every departure under both lock settings.

- Start each case from the same synthetic v1 fixture. Remove one seat at a time. Classify an exit touching a protected edge as a hold before sampling. For other exits, independently enumerate legal survivor assignments, preserve locks and compare the minimum changed rows with [repair](packages/matching/draw.ts). Check the result even when several optima tie.
- The independent planning check reproduced the following aggregates. The mean and worst case count changed surviving givers among successful repairs only.

| Fixture | Repairable | Protected holds | Infeasible | Mean | Worst |
| --- | ---: | ---: | ---: | ---: | ---: |
| No locks | 10/10 | 0 | 0 | 1.4 | 2 |
| Two locks | 6/10 | 4 | 0 | 1.5 | 2 |

- **Done when** all 20 cases pass in `npm test -w @sledge/matching` on Node 24 and an incorrect hold or cost fails the test. Keep the fixture offline. No API, real participant data, per-seat ranking, selection bias or population claims.

## U9, B12 and C11 · Close only the postcard gaps

[The local pilot](https://github.com/LightCreator1007/Sledge/issues/109#issuecomment-7847431931) already supports host-reviewed requests, random room aliases, preset cards, repair, blocks and independent appeals. [The local account switcher](apps/web/README.md#postcard-safety-rehearsal) is for synthetic identities. Keep the [AWS entry point disabled](README.md#public-postcard-pilot). Coordinate with [delivery #139](https://github.com/LightCreator1007/Sledge/issues/139) and [safety #140](https://github.com/LightCreator1007/Sledge/issues/140) before opening any overlapping UI work.

1. **U9 · Show safe states.** Extend screens 14–15 with a pre-draw, preset-choice prompt, cooldown, hidden, blocked and unavailable-reviewer states. Reuse the inbox and case views. Test mobile and keyboard navigation, empty states, forbidden access, required reasons and conflicts after refresh. A blocked view offers no contact path. The server decides permissions.
2. **B12 · Enforce the boundaries.** Extend [postcard commands](services/api/rooms/postcards.ts) with approved prompt IDs and choices, cooldown, hide and report-by-content-ID. Require an allowlisted adult cohort, separate versioned consent and verified duty coverage before any live join. Test forged IDs, raw text, stale consent, repeated submissions, missing reviewers and unauthorised reads. Verify room aliases stay stable and unique, hidden content remains reportable, a block prevents new pairings and an affected current assignment pauses delivery. A host cannot read cases by virtue of hosting.
3. **C11 · Exercise the whole flow.** After both dependencies, use separate synthetic sessions for approval, prompt, hide/report, draw, one preset card, acknowledgement and appeal by another reviewer. Test neutral denials, duplicate sends, account switching, loss of coverage and reporter privacy. Run `npm run build:local` then `npm run test:public` with Chromium and DynamoDB Local. Extend the [existing journey](apps/web/local/public.mjs) and CI for missing negative cases.

**Live admission needs a separate decision.** Document the named steward, trained backup, escalation path, audit permissions, retention and deletion policy. Prove the off switch denies admission and writes. Any missing control or information leak keeps admission disabled. Follow [public safety](specs/proposal.md#19-public-safety). Exclude open enrolment, chat, contact details, uploads, payments and public identity mappings.

## V12–V15 · Defer the custom Solana registry

The [L2 gate](specs/proposal.md#16-solana-and-trust) was due 18 Dec at 12:00 IST. This review found no evidence it cleared. Reopen only with an authorised toolchain, a separate owner covering L1 Memo, capacity for conflict tests and a fresh lead decision. Do not run this alongside the live pilot. After every Anchor or Pinocchio Rust edit, run Solana MCP `program_autofixer`, fix findings and repeat until clean. Stop if unavailable.

1. **V12 · Initialise locally.** Pin the authority and canonical account addresses. Atomically create the open head and immutable v1 record with zero predecessor. Local validator tests reject a wrong signer, substituted address, zero root and duplicate initialisation. No deployment.
2. **V13 · Advance and finalise locally.** Require the expected version, root, authority and open head. Write a fresh record and advance atomically. Race two writers and prove only one succeeds. Reject replay, stale predecessor, skipped versions, overflow, unchanged roots and writes after finalisation. No reset or authority changes.
3. **V14 · Read independently.** Use Solana Kit to rederive addresses and verify owner, discriminator, length, authority and linked records against a finalised head. Test malformed accounts and stale history. A valid old receipt must fail a currentness check. No application activation or claim of draw fairness.
4. **V15 · Rehearse conditionally.** Require explicit cluster and transaction approval. Simulate before any signing, then independently verify v1 and v2 and reject stale v1 as current. Attach redacted evidence. On failure, stop new registry rooms, keep pending rooms fenced and use a separate authorised Memo room or a new server-only room. No mainnet or silent downgrade. See the [settlement decision](docs/adr/0002-settlement-boundary.md).

## Handoff

- Reuse existing queues for [404 game #145](https://github.com/LightCreator1007/Sledge/issues/145), [motion #146](https://github.com/LightCreator1007/Sledge/issues/146), [palettes #147](https://github.com/LightCreator1007/Sledge/issues/147) after [Profile #137](https://github.com/LightCreator1007/Sledge/issues/137), and the [keepsake decision #149](https://github.com/LightCreator1007/Sledge/issues/149). [Devnet Memo guide #120](https://github.com/LightCreator1007/Sledge/issues/120) is separate from L2.
- The lead can approve a subset by ID, confirm owners and revise estimates. Check [team claims](https://github.com/LightCreator1007/Sledge/issues/2) and existing coverage first. Create only missing approved child issues, link blockers, add failing tests first and attach CI evidence. An unattended agent implements one claimed, unblocked child only. Never implement or close #6 from this plan.

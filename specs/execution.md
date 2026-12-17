# Delivery and review gates

Use the [proposal backlog](proposal.md#24-implementation-backlog) for scope and the [delivery map](https://github.com/LightCreator1007/Sledge/issues/6) for progress. The repo and Linear team already use issue sync. Open each slice once. Match on its stable key and title before creating anything. Keep GitHub claims in the [chatroom](https://github.com/LightCreator1007/Sledge/issues/2) and redacted incidents in the [emergency room](https://github.com/LightCreator1007/Sledge/issues/3).

## Who starts where

| Owner | First three tickets in proposal order | Handoff |
| --- | --- | --- |
| D1 · UI and UX only | U1 Letter kit, U2 Welcome and return, U3 Host and accept | Work from §11 examples and C2 view fixtures. Deliver accessible screens and visual QA. No auth, network, state rules, deployment or film operations. |
| D2 · client and identity | C1 Freeze boundaries, C2 Mock pack, C3 Local start and CI | Make the gallery runnable early. Supply typed views, controller, verified principal and separate browser sessions. |
| D3 · lifecycle and AWS | B1 Local table and SAM skeleton, B2 Room transaction boundary, B3 Private seat lifecycle | Prove the losing conditional write locally. Provide authorised projections, lock handling and AWS evidence. |
| D4 · solver, receipts and film | V1 Count and draw, V2 Locked optimum, V3 Tree codec | Deliver the oracle and V4 properties first if the P0 path is at risk. Capture the server-mode story before relying on a network. |

Only U1, C1, C3, B1 and V1 have no hard predecessor. Wait for implementation authority and a claim before starting one. Keep D1–D4 as placeholders until the lead supplies account mappings. Each person works on one slice at a time. Use a fresh feature or fix branch from current main, link the issue, show checks in a PR and never force-push.

## Checkpoints

Dates are December 2026 in IST. Verify the signed-in form before filming. The [overview](https://www.wemakedevs.org/aws/winter) gives Sunday midnight as the end of the event. Target 19:30 for submission and keep the final 4½ hours for emergencies. Follow the [official rules](https://www.wemakedevs.org/aws/winter/rules) for individual check-in, student eligibility, provenance, credits, AI disclosure and the single team entry.

| Gate | Target | Evidence to show |
| --- | --- | --- |
| M1 | Thu 17, 19:00 | Confirm the typed contract, a per-view fixture, a conditional write and a small solver count. First interface check at 17:15 if implementation starts at 16:30. |
| M2 | Fri 18, 12:30 | Join with the right identity and confirm a frozen roster. Exercise the solver independently. Integrated draw belongs to B4 in M3. |
| M3 | Fri 18, 20:00 | C8 runs the four-person reveal and cross-read denial. B5 separately proves stale reservation rejection. Stop extras until both pass. |
| M4 | Sat 19, 12:30 | C7 and B6 demonstrate withdrawal, a four-to-three hold, a successful repair from five and the ten-person replay. Capture the server-only path on the real store. |
| M5 | Sat 19, 17:00 | At 15:00 require B8, V5, V7 and C9 ready for V8. If any are missing, film the separate P0 room. Freeze features at 17:00. |
| M6 | Sun 20, 12:00 | Complete negative tests, reproduce the build, verify rollback compatibility, record AWS evidence, finish the rough cut and freeze code. |
| M7 | Sun 20, 15:00 | Export 155 seconds with captions, readable on a phone. Keep a backup take and check the final runtime is under 180 seconds. |
| M8 | Sun 20, 19:30 | Allow processing time. Check the public repo and public or unlisted YouTube link signed out. Only the authorised captain submits once and retains confirmation privately. |

The original blocks allow 5 + 8 + 8 + 6 productive hours per person, including Sunday review. Preserve meals, eight hours of sleep and the Sunday 15:00–18:30 upload buffer. Check together at 19:00 and 22:15 Thursday, 12:15 and 16:45 Friday and Saturday, then 11:45 and 14:45 Sunday. Escalate a blocker after 30 minutes.

### Capacity under the original start assumption

| Owner | P0 hours | P1 hours | P0 + P1 due by M5 | Available by M5 |
| --- | ---: | ---: | ---: | ---: |
| D1 | 19.5 | 1 | 17.5 | 20 |
| D2 | 19.5 | 2 | 17 | 20 |
| D3 | 21 | 2.5 | 20 | 20 |
| D4 | 10.5 | 11 | 17.5 | 20 |

The 21 hours of team reserve cannot cover a D3 delay before feature freeze. D2 also has 13 hours due in the first 13 hours through M3. Once the start slips or a critical check fails, recalculate each lane and prioritise the 70.5-hour P0 scope. Keep B7 mandatory. Before safety checks pass, use isolated synthetic identities only. Skip the live pilot, Anchor and extra discovery work. Choose the tested local AWS path if cloud access is unavailable.

## Corrections to resolve before implementation

These are review recommendations against the approved baseline. Record any accepted changes in the proposal before changing contracts. The tickets retain the original hard predecessors. The following checks apply when accepting the integrated result.

1. **C1, C2, C5–C7 and B2.** The sample view omits the roster needed to choose exclusions, the incoming reference needed to confirm receipt and intents for several actions. Define role-specific aliases, the sender-free incoming reference, nullable non-player seat, and create/revoke invite, preview, delete and recovery intents. Test the allowed fields and absence of private data on every non-open state.
2. **C8 and C12.** C8 cannot prove the full exit journey with only B4. Gate the first integrated reveal on usable U2/U3 views and the local harness. Gate the repair journey on B5, B6, C7 and U6. Require V4 evidence at release even though C14 does not depend on it in the original graph.
3. **B2, B5 and B6.** A create retry has no room ID yet. Key it by subject and request key before allocating a second room. Recheck membership, revision, current assignment, acknowledgement, expiry, phase and settlement atomically before locking. Retry a stale withdrawal against fresh locks. A lost reserve response requires an authoritative status read before another order.
4. **B6, B7 and B8.** Preserve the last visible obligations separately from the latest settled public predecessor. Queue exits during publication, revoke access immediately and keep skipped versions hidden. If no draw was ever visible, rerun the initial privacy check. Resolve the conflicting pre-draw host-exit descriptions before coding. The recommended P0 outcome without a consenting successor is an explicit incomplete end.
5. **V3, V5–V8 and C9.** Specify a trusted roster-to-seat binding and public pins outside the receipt. Bind the expected proof index to that roster. Exercise an unavailable record, a mismatched signer and a historical version. A server-controlled room must never inherit a public verification badge. A real signature requires separate authority and simulation.
6. **B9, C3 and C13.** Protect local environment files, key material, build outputs and traces before any app setup. Reject deployment of test identities and clocks. Verify the chosen dependency tree with a clean install. The repository currently has only an agent inventory check.

For every enabled path, run the [verification plan](proposal.md#25-verification-plan). One privacy leak, a silently moved purchase, an accepted stale reservation or a missing AWS demonstration blocks that release. The [film plan](proposal.md#27-film-and-submission) provides an honest fallback for every optional scene.

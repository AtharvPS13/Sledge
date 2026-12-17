# Sledge · Christmas with friends, old and new

**Start with the [proposal](proposal.md).** The team approved the planning baseline on 17 December 2026 for specification and issue tracking. Its Phase A status and clock describe the original review. The [delivery map](https://github.com/LightCreator1007/Sledge/issues/6) tracks work. Neither a ticket nor an estimate authorises implementation, a deployment, a signature or a submission.

This copy preserves the supplied proposal apart from trailing whitespace. Change the master proposal first and update the repository copy and affected issues together. The field guide informed the design. The proposal governs where they differ, including fulfilment outside Sledge, a static web client and optional public receipts.

| Start here | What to decide or check |
| --- | --- |
| [Language](../CONTEXT.md) · [People and scope](proposal.md#3-vision-and-personas) · [Release boundaries](proposal.md#5-priorities-and-release-boundaries) | Understand who can play and which promises survive a dropout. |
| [User journeys](proposal.md#6-journeys-and-fulfilment) · [Screens](proposal.md#7-screen-and-design-specification) · [Interfaces](proposal.md#11-contracts) | Build the same states from isolated synthetic views. D1 can work without a backend. |
| [Architecture](proposal.md#9-architecture-and-pipeline) · [Storage](proposal.md#10-data-and-transitions) · [Visibility](proposal.md#18-threat-model-and-visibility) | Review who can read each field and which concurrent write can win. |
| [Draw](proposal.md#12-draw-mathematics) · [Repair](proposal.md#13-recovery) · [Purchase decision](../docs/adr/0001-purchase-protection.md) | Count legal draws, preserve protected obligations and pause when necessary. |
| [Receipts](proposal.md#15-commitments-and-browser-checks) · [Settlement decision](../docs/adr/0002-settlement-boundary.md) · [Failures](proposal.md#17-failure-handling) | Understand what a verifier can conclude and how an interrupted publication resumes. |
| [Safety](proposal.md#19-public-safety) · [AWS](proposal.md#20-aws-and-costs) · [Runbook and variables](proposal.md#21-repository-and-local-runbook) | Keep discovery preview-only and test identities isolated. Setup commands are planned until C3 lands. |
| [Owners](proposal.md#22-ownership) · [All 53 tickets](proposal.md#24-implementation-backlog) · [Live issues](issues.md) · [Execution](execution.md) | Track the 36 minimum and nine gated tickets once. Leave the eight stretch items in the proposal. |
| [Release tests](proposal.md#25-verification-plan) · [Deployment](proposal.md#26-deployment-and-release) · [Film](proposal.md#27-film-and-submission) | Capture real AWS behaviour and distinguish working features from future work. |

## The acceptance story

Ten friends set a ₹700 ceiling including shipping. Two people protect purchases. One friend leaves. Reconnecting the two loose ends would violate an exclusion. Shopping pauses while Sledge finds a legal repair. The host sees nine active participants. Each giver sees only their current assignment. An old card cannot authorise spending.

| Observation | Required result |
| --- | --- |
| Count legal initial assignments under the four mutual exclusions | 542,480 |
| Withdraw seat 4 and keep the two locks | 5,040 candidates, 1,016 valid repairs |
| Compare surviving givers with the last visible version | Four optimal repairs, two changes, seven unchanged, zero disrupted purchases |
| Replay the selected optimum in isolated sessions | Giver 8 changes from 5 to 7. Giver 2 keeps a protected assignment. Host and player views remain separate. |
| Withdraw a protected endpoint or leave only three players | No shopping, no silent unlock, no replacement names |
| Check the optional receipt vectors | 19 valid paths pass, 19 modified recipients fail and all ten old paths fail against the new root |

Use [the synthetic oracle](proposal.md#14-ten-person-laboratory) only in tests. Never ship the combined draw in client fixtures, logs, screenshots or the film. Use an independent exhaustive reference and test an unseeded draw too. A receipt establishes inclusion under the stated trust assumptions. It offers no evidence of fairness, confidentiality or delivery.

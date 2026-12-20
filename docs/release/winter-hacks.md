# Sledge at Winter Hacks

**Draft for [#53](https://github.com/LightCreator1007/Sledge/issues/53) · 20 December 2026.** YouTube playback and the captain's checks are pending.

## Project writeup

Ten friends draw names for a gift exchange. One has to leave after two friends have already committed to gifts. A fresh draw could waste both purchases. Even a simple swap could violate a private exclusion.

Sledge pauses shopping and finds a valid draw that changes as few assignments as possible. Each giver sees their own letter. In our ten-person rehearsal, seven of the nine remaining givers kept their recipients, including both protected assignments. The API rejected an old reservation with HTTP 409. The two affected givers had to confirm their new letters before shopping. If no safe repair exists, shopping stays paused.

AWS Lambda runs the repair. DynamoDB conditional writes stop an old tab from reserving against a superseded draw. The film shows a separate five-person replay with AWS SAM CLI and DynamoDB Local. On hosted staging, a participant can also check a private receipt against a public Solana Devnet commitment. That check establishes inclusion in a draw version. The server still knows the assignments and the receipt cannot establish fairness.

The team recorded OpenAI Codex, Antigravity and Pi Agent for development, and ChatGPT for planning and review. See [credits and tools](README.md#credits-and-tools), [third-party notices](../../.agents/THIRD_PARTY_NOTICES.md) and [hosted font licences](../../apps/web/site/fonts.txt).

## Evidence for review

| Evidence | What it establishes |
| --- | --- |
| [Public repository](https://github.com/LightCreator1007/Sledge) · [reviewed source 617633c](https://github.com/LightCreator1007/Sledge/tree/617633c91fc341ac4c9134ac13b371038ea1c748) | [Reproduction steps](README.md#what-a-reviewer-can-run) cover the signed HTTP rehearsal with synthetic identities. Purchases and deliveries are simulated. |
| [Film guide](../demo/README.md) | Both local cuts are silent, captioned 145-second edits of synthetic screens. The primary cut uses the separate Devnet demonstration. The backup shows a server-controlled draw. |
| [AWS recording at dcb48f9](https://github.com/LightCreator1007/Sledge/actions/runs/50298343637) · [masked transcript](../demo/sam-local.txt) | At 01:45–02:06 the local replay shows the stale write refusal and recovery from five participants to four. |
| [Staging deployment at 21eeece](https://github.com/LightCreator1007/Sledge/issues/119#issuecomment-7886664465) · [hosted verification](https://github.com/LightCreator1007/Sledge/issues/120#issuecomment-7886734595) | The release owner recorded a separate five-account draw and linked repair. New exchanges require Devnet receipts. Existing rooms retain their original settlement mode and publisher pins. |

## Captain checklist

The [public schedule](https://www.wemakedevs.org/aws/winter) lists Sunday, 20 December at midnight IST. The team's 19:30 IST target was an internal buffer. Follow the cutoff shown on the signed-in Winter Hacks form.

- [ ] Check each member's eligibility, event check-in, verification status, consent and single-team participation against the [rules](https://www.wemakedevs.org/aws/winter/rules).
- [ ] Confirm authorship, asset licences, contributor and AI credits, and approval of the final edit. Match the submitted writeup to the selected cut.
- [ ] Play the processed public or unlisted YouTube video signed out from start to finish. Verify captions, any narration, AWS evidence and a runtime under 180 seconds including credits.
- [ ] Confirm the deadline, team, repository, writeup and video link in the form. Check for an existing entry first. Only the authorised captain may submit once and save confirmation privately.

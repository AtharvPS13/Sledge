# Snow line · 20 December 2026

## Sitewide update · [#220](https://github.com/LightCreator1007/Sledge/issues/220)

The user selected the single locomotive from `4de6f56` for secondary actions across the site. This supersedes the earlier design notes below. The engine follows the pointer across the whole button. The rail extends or retracts beneath its wheels while the label stays fixed. The earlier Valley line and inset border experiments are retired.

Use `data-action="secondary"` for neutral actions, including cancellation, refresh, filters, pagination and race menus. Keep navigation, inline field helpers, concealment, reporting shortcuts, story playback and steering plain. The sunrise remains on primary actions, including the postcard submit and assignment reveal. Disabled controls have no artwork or text shadow. The cranberry treatment still awaits design approval.

See [PR #221](https://github.com/LightCreator1007/Sledge/pull/221) for checks and [#119](https://github.com/LightCreator1007/Sledge/issues/119) for release status. Rehearsals use synthetic data. Physical phone checks and the hosted release are separate.

## Original handoff at `1ad1460` (historical)

**Continue [#220](https://github.com/LightCreator1007/Sledge/issues/220) on draft [PR #221](https://github.com/LightCreator1007/Sledge/pull/221).** The user requested a handoff during design review. Code snapshot `f07fd1b` on `feature/220-snow-line` is pushed. **Valley line was rejected. Keep the PR in draft and replace that secondary treatment before shipping.** No part of #221 has been deployed.

## Where to resume

1. Check [the board](https://github.com/LightCreator1007/Sledge/issues/2), claim #220 with paths and recheck for overlaps. Reuse the existing feature worktree from `git worktree list` on the original machine or check out the remote feature branch in a clean checkout. The old `feature/146-station-clock` checkout has unrelated local changes. Leave it intact.
2. Fetch main and check `gh pr view 221 -R LightCreator1007/Sledge`. At handoff main and the [hosted site](https://lovely-sorbet-c401ed.netlify.app/) were at `f9a0eee`. This includes #209, #211 and the #217–219 loading, replay and field fixes. The [release log](https://github.com/LightCreator1007/Sledge/issues/119#issuecomment-7881041479) supersedes the older First Light deployment snapshot.
3. Start with the secondary state in [actions.css](../../apps/web/site/actions.css). Compare the real controls in Create → Review terms and in the discard dialog. Use synthetic data. No live destructive actions are needed.

## Design decisions and outstanding work

- **Primary** — the user selected 08B Snow line sitewide. The sun follows horizontal pointer position across the mountains. Preserve the fixed label, stationary clock, First Light palette, keyboard focus, reduced motion and high-contrast fallback. Keep effects inside each button. Navigation, concealment, story controls and steering stay simple.
- **Secondary** — the user rejected both the envelope and the moving train, including the revised Valley line. Remove the train and duplicate mountains. A restrained ticket with an engraved inner rule and a small pointer-driven glint is an untested suggestion. The replacement is undecided. Compare short labels such as Stay with longer labels such as Keep editing.
- **Negative** — cranberry fill with fine inset brackets is implemented for delete, discard, revoke, decline, block and withdrawal. It has not received explicit design approval. Keep cancellation and Stay neutral. Preserve confirmations, consent checks and disabled states.
- **Two remaining polish items** — remove the primary text shadow in the disabled rule. The disabled Draw postcard names label looks blurred. The shared Post preset answer submit in [PromptBoard.tsx](../../packages/ui/src/components/PromptBoard.tsx) still lacks the primary marker. Keep Hide and Report plain. Extend the busy-state coverage in [public.mjs](../../apps/web/local/public.mjs) without weakening its contrast assertion. These follow-ups were identified just before handoff and are not implemented.

## Implementation and checks

The three roles use `data-action` on existing native controls. [actions.mjs](../../apps/web/site/actions.mjs) delegates pointer input and sets the local `--day` value. [actions.css](../../apps/web/site/actions.css) draws the art. The action module and stylesheet are shared by the station, 404 and receipt reader. The guarded release build and local server bundle the standalone 404 assets to preserve the two-request limit.

Update the train-specific assertion in [scenery.test.mjs](../../apps/web/site/scenery.test.mjs) to exercise the replacement interaction. Keep the sky, press, reduced-motion and [offline.mjs](../../apps/web/site/offline.mjs) action-role checks. Verify 320 × 620 Join visibility, 390 px and desktop, touch, keyboard, forced colors and disabled controls. Review screenshots under `test-results/alpine/`, especially `terms-390.png`, `discard-draft-390.png`, `station-clock-390.png` and `postcard-ready-390.png`.

The [root checks](first-light-handoff.md#release-checks) passed locally on the code snapshot, including 56 gallery cases, 74 web tests, five-player exchange, public directory and four hosted test sessions. The earlier 404 request and obsolete underline failures were [resolved](https://github.com/LightCreator1007/Sledge/issues/3#issuecomment-7881229617). Physical phones remain unverified. Check current CI with `gh pr checks 221 -R LightCreator1007/Sledge` after each push. Link passing runs for the final head.

After design review, publish only the reviewed web release following #119. Rebuild from the final merged tree and preserve the verified public settings, redirects and headers. Discard any pre-handoff candidate archive containing Valley line. No AWS changes or new Devnet publications are needed. The prior Memo authorizations are exhausted. Keep test accounts, keys, local settings and archives out of Git.

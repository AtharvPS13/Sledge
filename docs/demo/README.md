# Sledge rehearsal

Use Node 24 from the repo root. The two silent, captioned cuts use synthetic UI states rendered with the actual Sledge components. They are edited stills for rehearsal. They do not show a continuous hosted session.

```sh
npm ci --ignore-scripts
npx --no-install playwright install --only-shell chromium
npm run build:gallery
node scripts/demo/render.mjs
```

CI renders both cuts in isolated Chromium pages and checks the masked transcript digest, timing, caption bounds, selected screen states, unexpected requests and console errors. To encode locally with FFmpeg (libx264) and ffprobe available, run `node scripts/demo/render.mjs --encode`. Each MP4 must match the timeline exactly. Find the 1080p cuts and time-coded narration text under `dist/demo/`. Keep generated media outside Git.

| Time | Take | Evidence |
| --- | --- | --- |
| 0–31 s | Departure hook, earlier letter, two protected gifts | Member 8 originally draws 5. Member 2 reserves and 5 has bought. |
| 31–87 s | Exit, private rule, stale reservation, changed letter, unchanged gift | [Signed HTTP rehearsal](https://github.com/LightCreator1007/Sledge/pull/99#issuecomment-7840528820). The old write fails with 409. Member 8 now draws 7 and must acknowledge. Member 2 keeps the same recipient. |
| 87–105 s | Alternate proof slot | Use witness.mp4 for the [separate Devnet capture](https://github.com/LightCreator1007/Sledge/pull/100#issuecomment-7840524984) and [browser checks](https://github.com/LightCreator1007/Sledge/pull/100#issuecomment-7840550296). Use server.mp4 for a separate hold and the [exhaustive oracle](../../packages/matching/draw.test.ts). |
| 105–126 s | AWS local replay | Masked excerpts from [run 50298343637](https://github.com/LightCreator1007/Sledge/actions/runs/50298343637), build dcb48f9. [Source transcript](sam-local.txt). Five to four is a separate draw. The pending compatibility check is outside this sequence. |
| 126–145 s | Sent, received, closing credit | Simulated progress back in the nine-person story. |

For the final edit, record the chosen narration at the cues, check phone playback and captions, and retain the time-skip and environment labels. Do not show a joint assignment table, raw receipts, credentials or access links. Use only the reviewed public proof summaries. No new transaction, hosted AWS operation or upload is part of this rehearsal.

# Sledge film

Use Node 24, FFmpeg with libx264 and ffprobe from the repo root. The two silent, captioned cuts use synthetic UI states rendered with the actual Sledge components. They are edited stills with timed captions. The Solana cut is the primary picture edit. Voiceover is pending. They do not show a continuous hosted session.

```sh
npm ci --ignore-scripts
npx --no-install playwright install --only-shell chromium
npm run build:gallery
node scripts/demo/render.mjs --encode
node --test scripts/demo/export.test.mjs
```

CI renders both cuts in isolated Chromium pages and checks the masked transcript digest, timing, caption bounds, selected screen states, unexpected requests and console errors. CI encodes both cuts and decodes them at 640 × 360, sampling every caption against its source frame. Each 1080p MP4 must match the 145-second timeline including credits. Under `dist/demo/`, use `witness.mp4`, `witness.srt` and `witness-narration.txt` for the final edit. The matching `server` files are the fallback. Captions are already visible in the picture. The SRT is for editing or accessibility. Avoid overlaying a second set of captions. Keep generated media outside Git.

| Time | Take | Evidence |
| --- | --- | --- |
| 0–31 s | Departure hook, earlier letter, two protected gifts | Member 8 originally draws 5. Member 2 reserves and 5 has bought. |
| 31–87 s | Exit, private rule, stale reservation, changed letter, unchanged gift | [Signed HTTP rehearsal](https://github.com/LightCreator1007/Sledge/pull/99#issuecomment-7840528820). The old write fails with 409. Member 8 now draws 7 and must acknowledge. Member 2 keeps the same recipient. |
| 87–105 s | Alternate proof slot | Use witness.mp4 for the [separate Devnet capture](https://github.com/LightCreator1007/Sledge/pull/100#issuecomment-7840524984) and [browser checks](https://github.com/LightCreator1007/Sledge/pull/100#issuecomment-7840550296). Use server.mp4 for a separate hold and the [exhaustive oracle](../../packages/matching/draw.test.ts). |
| 105–126 s | AWS local replay | Masked excerpts from [run 50298343637](https://github.com/LightCreator1007/Sledge/actions/runs/50298343637), build dcb48f9. [Source transcript](sam-local.txt). Five to four is a separate draw. The pending compatibility check is outside this sequence. |
| 126–145 s | Sent, received, closing credit | Simulated progress back in the nine-person story. |

The public Solana inserts use the first eight hex digits of each root and the finalized slots from [v1](https://explorer.solana.com/tx/4bL4ndSvcjTKQuXkFEPC2icuAxFztjsG9Bcg2hcDdgemtKDWw4tDAoTGWgCi7ZRA3v2fpGmP4VRk4JiSwqQ7SHqz?cluster=devnet) and [v2](https://explorer.solana.com/tx/66XG3KrykyDmBAReKMRkVZDp5b9sCc49SnfJ41Nd7gs3eV4u9xQxTiQqaJmxqcqi3PkzJhqda44X1QGu4mEEo2hz?cluster=devnet). The rehearsal checked ten original letters and nine replacements. The ten old proofs remain historical. This proves inclusion, not draw fairness. CI uses only the reviewed summaries and does not access RPC or a signer.

Record narration against the cue times from zero. Leave the time-skip and environment labels in place. Check audio sync and phone playback again after adding the voice track. Do not show a joint assignment table, raw receipts, credentials or access links. Use only the reviewed public proof summaries. No new transaction, hosted AWS operation or upload is part of this rehearsal.

# Race the Alpine Express

Review files for [59c8f97](https://github.com/AtharvPS13/Sledge/commit/59c8f971f68f34bb3c033bce7ce6bb780e1f3a7c), based on [e24b5db](https://github.com/LightCreator1007/Sledge/commit/e24b5db4ce12b4b956c9c50f43d71569539fc7b6). This branch has no application files or shared history with the release branch.

[Uncut jump with game audio](jump.mp4) · [Full race and Seat 24 replay](descent.mp4) · [Screenshots](frames) · [Authoring views](art/views.png) · [Eight angles by day and night](art/angles.jpg)

![Roof approach, landing, tunnel exit and ticket](frames/sequence.jpg)

The clips show the release page on loopback at 390 × 844. Playwright recorded Chromium in real time. A test-only tap on the master gain captured the synthesized score and effects from the same run. The MP4s use that audio with a 6 dB lift, aligned to the start whistle. The shorter clip is a continuous 17.6 seconds from the longer capture. No speed changes, camera substitutions or rendered inserts. The 404 navigation deliberately returns HTTP 404.

The video drive finished in 49.04 s with 17 stars. Both independent timing drives reached all 18 in 49.31 s. See the [18-star ticket](frames/all-stars.png), [low road](frames/arches.png), [Profile launcher](frames/profile.png), [320 px controls](frames/narrow.png), [200% zoom](frames/zoom.png) and [turn-based play](frames/turns.png).

## Try the race

Follow the repository's clean local start instructions. With DynamoDB Local listening on port 8000, run `npm run dev` and open [Platform 404](http://127.0.0.1:5173/old-timetable.html). Choose **Race the Alpine Express**. Signed-in players can choose **Profile → Play Alpine Express** below Station colours.

Steer with A/D or the horizontal arrows. Jump with ↑ or Space. Bank a boost every three stars and spend one with B. At 159 m, steer right toward the red chevrons. Boost around 169 m, jump near 178 m and steer left as you jump off at 245 m. For the low road, take the stars to the left through the arches. Press Escape to pause. Retry keeps the same course and ghost. New run changes hazards and wildlife.

## Website cost in bytes

Node 24.22.3, identical root installs with `npm ci --ignore-scripts` and `npm run build`. Each emitted text response uses its own Node zlib gzip stream at level 9. WOFF2 files count at their full compressed file sizes. [Per-file measurements](metrics/bytes.csv) include the unchanged initial app stylesheets and fonts. The three fonts still ship with the main app. None is requested on the new 404.

| Resource | Base raw | Base budget | Candidate raw | Candidate budget |
| --- | ---: | ---: | ---: | ---: |
| 404.html | 9,992 | 3,654 | 8,099 | 2,966 |
| lost.css | 5,295 | 1,897 | 9,931 | 2,978 |
| lost.js | 3,671 | 1,403 | 36,999 | 18,099 |
| Fonts requested on 404 | 60,984 | 60,984 | 0 | 0 |
| **All cold 404 requests** | **79,942** | **67,938** | **55,029** | **24,043** |
| site.js | 2,240,156 | 387,163 | 2,242,685 | 387,802 |

The 64 KiB page budget, 32 KiB game target and 2 KiB launcher budget all pass. The launcher adds 2,529 raw bytes or 639 gzip bytes. The release build rejects the game module in the initial app dependency graph. The size test also looks for the shader and game strings in the emitted app, and rebuilds without the launcher to isolate the delta.

| Browser measurement on loopback | Base | Candidate |
| --- | ---: | ---: |
| Cold 404 requests at both viewport sizes | 6 | 3 |
| Encoded body bytes with no server compression | 79,942 | 55,029 |
| Chromium transferSize including header estimates | 81,742 | 55,929 |
| Additional requests from launch to finish | — | 0 |

The browser numbers come from Navigation and Resource Timing. The test host sends uncompressed bodies with caching disabled. Chromium adds 300 bytes per response to transferSize. These figures do not predict production compression. The hosted session tests independently exercise zero game loads before Play, HTTP 503 for each asset, Retry, Back, keyboard focus, no requests on subsequent plays and ten mount and exit cycles. Axe's own temporary document can request the existing four CSS imports during the audit and is measured separately.

A separate touch test launched the game in the local five-player app. It navigated to Profile, centred the launcher, opened and paused a live run, exited, and compared document scroll positions, keyboard focus and the URL. The same document fetched only /lost.css and /lost.js once in five launches. The test found no page or console errors.

| Profile width | Zoom | Scroll before Play | Scroll on Exit |
| ---: | ---: | ---: | ---: |
| 320 | 100% | 678 | 678 |
| 390 | 100% | 472 | 472 |
| 1440 | 100% | 234 | 234 |
| 390 | 200% | 1,530 | 1,530 |
| 1440 | 200% | 1,429 | 1,429 |

## Rendering

Linux x86-64, AMD EPYC 9V45, four CPU quota, Chromium headless 160.0.8195.19, ANGLE Vulkan SwiftShader, DPR 1, 60 Hz frame clock. Mobile is an emulation with touch enabled and CDP CPU slowdown 4× during play. These measurements cover frame scheduling and include the script that reads the HUD and dispatches keys. They are separate runs from video capture. They are neither physical handset measurements nor a hardware GPU benchmark. The previous six-turn parcel game has no continuous 3D race loop to compare.

| View | Window | Frames | Mean fps | p50 ms | p95 ms |
| --- | --- | ---: | ---: | ---: | ---: |
| 1440 × 900 | Full descent | 2,935 | 59.46 | 16.7 | 16.8 |
| 1440 × 900 | Train and viaduct, 155–266 m | 753 | 59.61 | 16.7 | 16.7 |
| 1440 × 900 | Village, 275–368 m | 682 | 59.83 | 16.7 | 16.7 |
| 390 × 844, 4× | Full descent | 2,935 | 59.50 | 16.7 | 16.8 |
| 390 × 844, 4× | Train and viaduct, 155–266 m | 756 | 59.69 | 16.7 | 16.8 |
| 390 × 844, 4× | Village, 275–368 m | 667 | 58.51 | 16.7 | 16.8 |

[Raw timing records](metrics) store each frame as a pair of distance in metres and elapsed milliseconds. The result keys 0, 155 and 275 select the three windows. Resource arrays contain the request path, transferSize and encodedBodySize. Both measured descents collected all 18 stars and finished in 49.31 s, 1.69 s ahead of the Express. Inputs are ordinary keyboard events driven by the displayed distance on seed 24. Timing jitter can change which stars the driver reaches. The deterministic fixed-step suite verifies all 18 on both paths with each rider across 24 seeds.

## What changed during playtesting

- The first jump replay lacked a convincing view from a passenger seat. The revised replay tracks the recorded rider from the moving third carriage.
- Stepping through the footage exposed the right piers crossing the camera at 210 m and 234 m. Separate arch meshes now leave the roof view as the rider passes. The final recording shows both crossings with an unobstructed rider.
- At 200% zoom a loading paragraph displaced the centred Profile by 46 px. The launcher now records scroll before the request and keeps the loading text inside the button.
- The final app-only scroll correction leaves the measured 404 HTML, CSS and game JS byte-identical. See the [release digests](metrics/release.sha256).

## Reproduce

1. In separate clean checkouts of the linked revisions, use Node 24 and the root lockfile. Run `npm ci --ignore-scripts`, install Chromium via `npx --no-install playwright install --only-shell chromium`, then run `npm run build`.
2. Copy [playtest.cjs](playtest.cjs) to each checkout root. On the base run `node playtest.cjs 390 base` and `node playtest.cjs 1440 base`. On the candidate run `node playtest.cjs 390 perf` and `node playtest.cjs 1440 perf` sequentially without another active browser workload. Results appear beneath `test-results/measure-*`. The review copy uses portable paths and restricts file names on the loopback server.
3. Run `node playtest.cjs 390 final roof 0` for the recorded run and separate Web Audio track. Use `node playtest.cjs 1440 film low 0` for the arches. Capture mode takes screenshots and incurs encoding overhead. Do not use those runs for throughput.
4. For CI and accessibility use `npm run check`, `npm run build:gallery`, `npm run test:e2e` and `npm run test:site` with DynamoDB Local and Chromium. The game-only check after a build is `npm run test:race`.
5. The two art skills were obtained from the linked repositories. The custom [offline carver](art/carve.py) uses NumPy and Pillow. Run `python3 carve.py pack` in a disposable folder to regenerate aligned orthographic views and the palette-indexed runs. No art tool, screenshot, video, score file or benchmark is needed by the game.

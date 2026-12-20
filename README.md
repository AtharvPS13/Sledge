# Alpine Express · Four bells before dawn

[Review the change](https://github.com/AtharvPS13/Sledge/pull/4) · [Code at c385aa6](https://github.com/AtharvPS13/Sledge/commit/c385aa6df74334b11162c4eb7306c9d4f48ebf75) · [Revised brief](Sledge_3D_Racing_Prompt_v2.md) · [Game research and workflow](research.md)

[Full run with game audio](descent.mp4) · [Uncut train jump](jump.mp4) · [Arches](arches.mp4) · [Chute](chute.mp4) · [All frames and UI screenshots](frames) · [Download the three built files](alpine-express.zip)

![Blue ramp, aurora, letter catch and the ticket](frames/sequence.jpg)

![The recarved rider and the desktop boarding pass](frames/desktop.png)

## Play

In the app, open Settings → Profile → Play Alpine Express. A missing page also offers Race the Alpine Express. For a standalone local copy, extract the ZIP and run `python3 -m http.server 4174 --bind 127.0.0.1` in that directory. Open [the local race](http://127.0.0.1:4174/404.html) in a browser on that machine. The ZIP contains the exact three files from the release build. It does not reproduce the site's HTTP status routing.

Drag the rider at the station or press the circular arrow to turn the model. At 960 × 610 CSS pixels or larger, with an aspect ratio of at least 4:3, the station switches to the illustrated boarding pass. HD scenery raises the rendering ceiling from 905,000 to 2,073,600 pixels and remains opt in. C switches between [chase](frames/original.png) and [wide](frames/wide.png). The locomotive badge shows distance to the train. Pausing keeps the two display choices within that session.

On a touch device, select **Buttons** or **Tilt** on the platform or in Pause. Tilt needs a supporting browser on HTTPS or localhost. Grant motion access if asked, hold the device still when starting, then lean left or right. The dot above Recenter shows the steering signal. Tap Recenter to reset the reference angle. The arrow controls come back if access is denied or data is unavailable. Use A/D or the left and right arrows, Up or Space to jump, B for boost and Escape to pause.

Drive over blue arrows to launch. Press Spin once on the paint or on the way up. Three stars fill a boost. At the fork boost right, then jump from the red chevrons, or follow the left lane under the arches. Catch the envelope with another jump near 219 m. On a fast roof run, steer away from the engine as you catch it. Get off before the tunnel. Retry holds the seed. New run redraws the hazards and the wildlife.

## What changed after playing

1. In the previous version, favourable seeds rewarded sitting in the middle of the lane. Three breaks now make the intact lane or a jump matter. The first layout caught a rider coming out of a missed roof landing. Moving the second break down to 212 m restored a clean recovery.
2. A first mobile film showed bunting between the lens and the rider and overlapping controls at high zoom. Flag geometry now leaves the shot as the rider passes. Under 290 CSS pixels of available width, the touch controls occupy opposite corners.
3. The earlier roof could be quiet for several seconds. Mira’s envelope is now reachable at either height. The score pays on a successful catch, with a paper-plane flight as feedback. The bonus does not determine the race outcome.
4. On the first tilt film the arrow typography made the Recenter label break across lines. Restricting that rule to the arrows fixed it. A browser assertion now checks the button's bounds. Compare [normal size](frames/320.png), [landscape](frames/landscape.png), [200%](frames/zoom.png), [denial](frames/motion-denied.png) and [pause](frames/pause.png).

5. A 320 px miss recording showed the train hiding the rider. The snow chute now follows the bend of the tracks. The earlier late-jump test caught an incorrect route label when that correction moved the rider sooner. Both cases now have regression coverage. See the [recovery sequence](frames/recovery.jpg).
6. The forced-colour desktop test found the station sign sitting on top of Start. The side-by-side layout now applies only when the WebGL canvas is visible. The phone view scales the model to the available height.
7. In the old rear view, it was hard to distinguish a coat from the sack. Santa now carries two individually wrapped parcels. The elf has a striped scarf and a parcel board. The reindeer's saddle has a four-point star. See the [flat source views](art/orthographic.png) and [stacking workflow](art). The [station views](frames/turntable.jpg) show the actual touch-drag gesture on each of the three models.

![Three couriers in daylight and moonlight, eight angles each](art/angles.jpg)

![Desktop view of the frozen millpond](frames/pond.png)

## Transfer and cost

Each emitted file was measured separately with Node zlib gzip level 9. The loopback server served uncompressed bodies. Resource Timing transfer sizes include Chromium's header accounting. Both builds only requested the HTML, CSS and JS. Every performance drive made zero further requests after Play.

| File | Main raw | Main gzip-9 | Candidate raw | Candidate gzip-9 | Main transfer | Candidate transfer |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| 404.html | 9,012 | 3,230 | 9,012 | 3,230 | 9,312 | 9,312 |
| lost.css | 10,499 | 3,096 | 20,360 | 5,292 | 10,799 | 20,660 |
| lost.js | 38,255 | 18,638 | 55,047 | 26,536 | 38,555 | 55,347 |
| Total bytes | 57,766 | 24,964 | 84,419 | 35,058 | 58,666 | 85,319 |

The 65,536-byte budget applies to the gzip-9 column. The raw total exceeds 64 KiB. Compression on a live host was not measured. The initial application JS on both builds is 2,400,006 bytes raw and 421,063 bytes gzip-9. The existing Profile launcher costs 669 bytes gzip-9 against an in-build control that omits the launcher. The patch adds zero launcher bytes. Profile requests zero game files before Play.

## Frame times

One unrecorded live race per viewport and build at the default graphics settings on Linux Debian 13, AMD EPYC 9V45 host, four CPU quota, Node v24.22.3, Chromium 160.0.8195.19, ANGLE Vulkan SwiftShader software WebGL. Device pixel ratio 1. Mobile used Chromium DevTools 4× CPU throttling. Baseline and candidate received the same seed 24 and keyboard input policy. Progress determines when to press each key, so the runs take different amounts of wall time. This measures requestAnimationFrame cadence, including browser work. It is not a measurement of physical display presentation or native GPU throughput.

| Build | Viewport | Full run | Slowest sector | Sector fps | Median | p95 | Intervals |
|---|---|---:|---|---:|---:|---:|---:|
| f9a0eee | 390 × 844 at 4× CPU | 59.67 fps | 266–336 m | 59.41 | 16.7 ms | 16.8 ms | 505 |
| c385aa6 | 390 × 844 at 4× CPU | 59.52 fps | 0–100 m | 59.12 | 16.7 ms | 16.8 ms | 734 |
| f9a0eee | 1440 × 900 | 59.52 fps | 266–336 m | 58.48 | 16.7 ms | 16.8 ms | 498 |
| c385aa6 | 1440 × 900 | 58.84 fps | 100–155 m | 58.33 | 16.7 ms | 16.8 ms | 383 |

With HD and Wide view enabled together at 1440 × 900 the unrecorded run averaged 57.88 fps. The slowest section was 266–336 m at 56.25 fps with 16.7 ms median and 33.3 ms p95. These switches do not force a fixed resolution. The renderer adapts to the measured cadence. Recording video on this software renderer reduces performance, so all comparisons use the unrecorded samples.

Full-run fps is the count divided by the sum of the recorded intervals in seconds. For each run the table reports the slowest of the 0–100, 100–155, 155–266, 266–336 and 336–404 m sectors by mean interval. All samples are included in the five JSON files on this branch. The 404 response on /cold is intentional. Recording and screenshot jobs were separate from these timing runs.

## Reproduction

From either commit's checkout, use Node 24 and the repository's Chromium setup. Point RIDE at a separate checkout of this evidence branch. Run these commands from the application checkout.

```sh
npm ci --ignore-scripts
npx --no-install playwright install --only-shell chromium
npm run check
node "$RIDE/ride.cjs" 390 perf
node "$RIDE/ride.cjs" 1440 perf
TILT=1 node "$RIDE/ride.cjs" 390 final roof
HD=1 WIDE=1 node "$RIDE/ride.cjs" 1440 film low
HD=1 WIDE=1 OUT=test-results/hd- node "$RIDE/ride.cjs" 1440 perf
node "$RIDE/ride.cjs" 320 film miss
node "$RIDE/controls.cjs"
node "$RIDE/desktop.cjs"
node "$RIDE/spin.cjs"
python3 "$RIDE/verify.py"
```

Use the commands after the two default timing runs on the candidate. The video drive injects a permission grant and synthetic orientation events, then sends keyboard actions for jumps and boosts. It uses a different exit timing from the keyboard benchmark. No game scores, positions, frame deltas or collision results are injected. The recording uses the live WebGL canvas, DOM and original synthesized master audio. The separate streams are aligned at the whistle. A desktop or physical phone will give different timings.

In the [phone recording](descent.mp4), synthetic tilt steers the whole route, including a 360-degree landing on the mail train. Santa caught the letter, took 18 stars, struck all four bells and landed five spins. The ticket shows 4,950 points and 47.27 seconds, 3.73 seconds ahead. [The jump](jump.mp4) is an uninterrupted excerpt with the original game audio. [The desktop run](arches.mp4) went under both arches without spending a boost. It also collected the letter and all 18 stars for a [4,500-point finish](frames/desktop-ticket.png) in 49.40 seconds. The [deliberate miss](chute.mp4) shows the recovery route. The rider then hits an ice break and blinks during the brief immunity period. The desktop and miss excerpts are silent. All three were driven through browser inputs.

## Checks

[Workspace CI for c385aa6](https://github.com/AtharvPS13/Sledge/actions/runs/50599126174) runs the repository checks, end-to-end tests and offline rehearsal. The local rehearsal mapped the loopback DynamoDB Local URL to port 8111 because 8000 was occupied. The app, network policy and assertions are unchanged. The review branch only changes the game module and CSS, the two game test files and the revised brief. All of this evidence lives outside the release tree.


- The existing release guard and eleven race tests cover 144 seeded route and rider combinations, all six perfect reward paths on seed 24, 50 no-input losses, one-hit shields, stale frame handling, boost spending, damage and missed trains.
- Browser tests include both launchers, local and bundled assets, denial, synthetic permission grant, invalid events, tilt movement, recentering, the switch back to buttons, pause, restart, exit, repeated mounts, keyboard, touch, recovery and the turn-based alternative. A separate release run checks simulated changes between portrait and both landscape rotations, forced colours and 200% zoom.
- The live site and a real device motion chip have not been tested. Please check iPhone Safari and Android Chrome over HTTPS for prompt wording, held angle, grip and latency before release. No user data, sign-ins, production calls or hosting changes are required for the recorded runs.

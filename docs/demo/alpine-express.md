# Alpine Express · A Little More Sky

## Working brief

Give a first-time player a race against a train. Give a returning player a harder question. Can they bring Mira’s letter home, ring every bell and still get to the station first?

Keep Sledge’s original 404-metre descent, three riders and 51-second train. A run begins when the player picks a rider and starts the race. A new player should see a jump they want to try within seconds. An expert should be able to plan a continuous run with all 18 stars, four chimes, a roof landing, a letter catch and a clean escape. Keep that entire line under player control.

## Run sheet

| Metres | What the player sees | What they can do |
| --- | --- | --- |
| 0–40 | A stand of firs, a blue kicker and a brass bell above the snow | Steer left onto the blue arrows. The kicker launches automatically. Tap Spin once on the blue paint or during the climb to turn in the air. |
| 40–100 | A fallen log, another bell, a wax seal and the gremlin’s barrier | Cross to the right. Take the seal as insurance or steer for an easier line. |
| 100–158 | The millpond, poles flanking broken ice and a bell between crystal spires | Commit to the turn early. Ice carries sideways speed. Jump a crack or take the snow beside it. |
| 158–199 | The mail car pulls alongside the red takeoff ramp | Boost right and jump from the lip. Take the low road to keep a charge for later. A miss feeds into the chute. |
| 199–262 | Lit arches, a red seal on a flying envelope and the tunnel | Follow the speed-adjusted jump cue to catch Mira’s letter at 222 m. Jumping above the carriage still collects the 219 m star. Look for the letter on your rider after the catch. Jump left before the tunnel. |
| 262–351 | The train goes underground, lanterns cross a suspension bridge and a shadow grows on the snow | Clear the log and trace your opening turn along the ink under the three stars. Avoid the falling mailbag. |
| 351–404 | One last bell, a clock tower and the station | Keep the chain alive for the final chime. Use the remaining boost before the finish. |

Each bell is worth 250 points times the current chain. A missed bell or an unprotected crossing breaks the chain. A completed spin adds 150 times the current multiplier and a short landing surge. Each of the four blue kickers and the red ramp can award one spin per run, even if you land back on the ramp and launch again. Catching the envelope adds 500 points. A perfect roof run earns 4,950 points. The train still decides the race. Keep the highest score for this visit and a fastest ghost per seed. Turn over the ticket for the constellation and the time margin. Retry the same course or draw a fresh seed.

## Interaction and art direction

- Use the locomotive and a navy enamel departure sign as the rider picker. Drag the scene or use Rotate rider to inspect the model. Give Santa a leather postbag full of wrapped parcels, the elf a forked red scarf and the reindeer a teal saddle with brass bells. Use the same faceted meshes and rigid pivots for the picker and the ride. Frame the nearest hazard, the takeoff surface and the train together.
- Offer **Buttons** and **Tilt** before starting and when paused. Default to buttons. Ask for motion permission only on a deliberate selection. On a supported secure page, hold the phone still at the driving angle when starting. Lean the phone left and right. Recenter after changing grip. Stop listening on pause or exit and recalibrate on resume or rotation. Restore arrows after 1.8 seconds without a valid reading, even after centring. Never record sensor readings.
- Keep Jump and Boost reachable with one thumb. The Jump control becomes Spin on special launches. On a keyboard use A/D or arrows, Up or Space, B and Escape. After a pointer click on Wide view, Space jumps. When you Tab to the camera button, Space toggles it. Keep the six-stop choice game for reduced motion, forced colours, missing WebGL or a manual switch.
- On a wide screen, hang the boarding pass beside the rider, put the signed train gap on the ticket and use **C** to switch to an elevated wide view. Offer **HD scenery** at the station. It raises the drawing buffer ceiling from 905,000 to 2,073,600 pixels. Let slow frames lower resolution and restore detail after sustained smooth frames. Return to the close chase view on smaller screens. Keep the controls for tilt and touch on touchscreen devices.
- Build one WebGL scene with reusable geometry, a cut-paper skyline and changing light. Compose a rising four-note bell phrase from the pickups. Each collected bell adds two shooting stars to the night sky. Leave the road readable at 320 px. A timely warning takes priority over a reward message.

## Definition of done

### The return line

The simulation samples steering at 10, 24 and 38 m. Those three offsets shape the return line under the 285, 298 and 311 m stars. Touch all three within 0.65 m to extend surge by a second and draw the aurora. The normal pickup radius still applies. In six-stop play, choose the opening line at stop one, try for the letter at stop four and retrace the line at stop five. The ticket records this run only.

### Rebuild and verify

From the root, run `npm ci --ignore-scripts`, `npm run build` and `npm run test:race`. With Chromium and DynamoDB Local available, run `npm run test:site`. Both launchers use the same in-memory race. The standalone HTTP 404 retains its no-script Home link and no-referrer policy. Before activation only HTML, lost.css and lost.js load. Play imports alpine.js and, for real-time play, models.js. Once ready, all riders, replay and retry work offline. The cold page stays under 65,536 bytes and the Profile launcher delta at or below 2,048 bytes with gzip level 9. The union of game files must fit 5,000,000 bytes even without compression.

Only art edits need Blender. Run `python scripts/alpine-art.py` from the root in a Python 3.11 environment with `bpy==4.3.0` and `numpy==1.26.4`. It exports GLB masters to `test-results/alpine/masters` and packs the same meshes into `apps/web/site/models.mjs`. Each rigid part stores its pivot, vertex count, then base64 little-endian signed millimetre triples followed by unsigned 16-bit triangle indices and four paint bytes per face. The renderer moves the parts from live race inputs.

Check a real recording of the roof, an intentional miss and the arches. Inspect the frames just before and after every overhead object. Test signs and controls at 320, 390 and 1440 px, 200% zoom, keyboard, touch and with simulated sensors. Track median and p95 frame intervals in the busiest sector. Target 60 fps on desktop and 30 fps at 390 × 844 with 4× CPU slowdown. Report real phone testing separately.

## Sources that shaped the revision

- [Team Alto’s Odyssey press kit](https://www.altosodyssey.com/press/) shows how changing light separates landscapes and describes a one-touch trick system. Use the existing jump control for a trick, accept a tap as soon as the rider reaches the blue paint and let a clean run change the view on the train approach.
- [Parkbound](https://developers.openai.com/showcase/parkbound) and its [author’s notes](https://github.com/rustyameadows/national-park-racer) describe chase framing, elevation and weather. [Métro Paris](https://developers.openai.com/showcase/metro-paris) connects motor sound to motion. Both showcases credit GPT-6.3 Astra. The [Afterlight build diary](https://developers.openai.com/blog/building-afterlight-with-astra) describes returning to the same camera position to check defects. Apply that to the overhead flags and to both sides of the viaduct.
- [Paper Glider](https://developers.openai.com/showcase/paper-glider) describes a dependency-free WebGL course and distance limits. [Velocity Loop](https://developers.openai.com/showcase/velocity-loop) describes deterministic replays, skill rewards and a separate mobile controls pass. [Tiny Rails Rollercoaster](https://developers.openai.com/showcase/tiny-rails-rollercoaster) iterates on banking and recovery before simplifying the interface.
- [Microsoft Edge Surf](https://blogs.windows.com/msedgedev/2020/05/26/surf-game-edge-stable/) keeps the player in the game after missing a gate. [WCAG motion actuation](https://www.w3.org/WAI/WCAG22/Understanding/motion-actuation.html), [MDN permission guidance](https://developer.mozilla.org/en-US/docs/Web/API/DeviceOrientationEvent/requestPermission_static) and the [orientation specification](https://www.w3.org/TR/orientation-event/) inform the adjustable control scheme.
- [OpenAI’s racing-game experiment](https://openai.com/index/introducing-gpt-5-3-codex/) names the [archived develop-web-game skill](https://github.com/openai/skills/blob/0ed635aad23fb73b98f75e0f99f407ffcaeba4ea/skills/.curated/develop-web-game/SKILL.md). [Anthropic’s game-maker evaluation](https://www.anthropic.com/research/harness-design-long-running-apps) describes checking playable workflows with Playwright. Use short input bursts for control response and full races for pacing. Keep all diagnostic hooks out of production.

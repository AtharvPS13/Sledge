# Motion studies for Sledge [#222](https://github.com/LightCreator1007/Sledge/issues/222)

**Start with the postcard.** A postmark tells the sender what happened. Show it only when [the room reports `sent`](../../apps/web/site/Directory.tsx). Keep the draft visible if confirmation fails. For a single impression, start with the browser’s built-in animation API.

Three disposable local demos use synthetic data. The release has no new dependencies.

| Demo | Try it | Recommendation |
| --- | --- | --- |
| A · Night post | Choose a scene, simulate a failure, then send successfully. GSAP coordinates the illustration, postmark, slot and receipt. | Keep the stamp. Reserve the full sequence for an occasional send. Show the text confirmation immediately. |
| B · All aboard | Toggle a guest twice, then mark everyone ready. Motion moves portraits into the carriage; React Bits rolls the count. | Best for small rooms. Show the latest confirmed count immediately and preserve the list for larger groups. Only guests can confirm their own readiness in the real exchange. |
| C · Over the pass | Scroll the guide, switch off smoothing, then choose a stop. The gondola follows the guide in both modes. | Keep native scrolling and direct access to each step. Lenis adds little here. Scrolling must never advance the exchange. |

**Size check.** In isolated minified esbuild 0.28.2 bundles with React and React DOM external, gzipped JavaScript measured 27.3 KiB for GSAP 3.15.1 (`gsap.timeline`), 56.3 KiB for Motion 15.0.3 (`motion.span`, `LayoutGroup`, `MotionConfig`), 6.8 KiB for Lenis 1.3.32 and 4.0 KiB for [Counter at 14b5503](https://github.com/DavidHDev/react-bits/blob/14b5503e0fe85fa507300b71ca108facbaeb1932/src/content/Components/Counter/Counter.jsx) plus 0.5 KiB CSS. These figures exclude the app and artwork. Measure the release build separately before adopting a library.

## When a library helps

| Option | Fit for Sledge | Cost and terms |
| --- | --- | --- |
| [Web Animations API](https://www.w3.org/TR/web-animations-1/) | Use `Element.animate()` for one stamp impression or a brief emphasis on a changed count. [Cancel](https://developer.mozilla.org/en-US/docs/Web/API/Animation/cancel) stale effects on updates or unmount. | No runtime dependency or additional library license. The component owns cleanup and reduced-motion handling. |
| React Bits [Stack](https://github.com/DavidHDev/react-bits/blob/main/src/content/Components/Stack/Stack.jsx) and [Counter](https://github.com/DavidHDev/react-bits/blob/main/src/content/Components/Counter/Counter.jsx) | Study Stack for browsing public postcard art and Counter for rolling digits. Supply local art: Stack uses Motion and defaults to Unsplash images. Counter’s frame loop and optional blur add work for a small count. | [MIT + Commons Clause](https://github.com/DavidHDev/react-bits/blob/main/LICENSE.md): preserve notices for app use; no standalone, bundled or ported redistribution of the components themselves. |
| [GSAP Timeline](https://gsap.com/docs/v3/GSAP/Timeline/) | Worth considering if a card, stamp and postmark need coordinated overlaps or replay. Labels let one cue move without retiming every step. Keep send logic outside playback callbacks. | Extra runtime and React cleanup. [No-charge license](https://gsap.com/community/standard-license/) covers commercial apps; retain notices and check restrictions on competing visual animation builders. |
| [Anime.js timeline](https://animejs.com/documentation/timeline/) | Alternative to GSAP for coordinating a sequence using `createTimeline()`. Evaluated from documentation only. | [MIT](https://github.com/juliangarnier/anime/blob/master/LICENSE.md). Choose one timeline engine if the sequence warrants it. |
| [Motion for React](https://motion.dev/docs/react) (formerly Framer Motion) | Consider [`layout`](https://motion.dev/docs/react-layout-animations) if guest rows actually move, or [gesture feedback](https://motion.dev/docs/react-gestures) for tap and drag. A number change alone needs neither. | [MIT](https://github.com/motiondivision/motion/blob/main/LICENSE.md). Limit layout work to changing rows. [`MotionConfig reducedMotion="user"`](https://motion.dev/docs/react-accessibility) disables layout and transform motion while allowing opacity changes. |
| [Lenis](https://github.com/darkroomengineering/lenis#readme) | Reserve smoothing for a guide that needs continuous scroll synchronization. The current defaults respect reduced motion; anchor handling is opt-in. | [MIT](https://github.com/darkroomengineering/lenis/blob/main/LICENSE). Adds frame scheduling and input handling. Test nested scrolling and destroy the instance on exit. |

## Review checks

- **Privacy:** Preserve [immediate concealment](../../apps/web/site/Directory.tsx) on Escape, blur and page hide. Never keep an assignment mounted for an exit effect or copy its contents into a moving layer. Use synthetic examples for reviews.
- **Access:** Keep final text in a [status region](https://www.w3.org/WAI/WCAG22/Techniques/aria/ARIA22); hide decorative digits from assistive technology. Skip movement for [reduced motion](https://www.w3.org/WAI/WCAG22/Techniques/css/C39). Keep focus visible and provide keyboard-operable [alternatives to dragging](https://www.w3.org/WAI/WCAG22/Understanding/dragging-movements.html).
- **Performance:** Prefer [transform and opacity](https://web.dev/articles/animations-guide). Check dropped frames on mobile, rapid updates and added release bytes against [Sledge’s existing budgets](../../AGENTS.md#ci-ownership).

## Agent skills

Use Emil Kowalski’s [review-animations](https://github.com/emilkowalski/skills/blob/main/skills/review-animations/SKILL.md) across all three studies. Its [standards](https://github.com/emilkowalski/skills/blob/main/skills/review-animations/STANDARDS.md) help flag repeated effects, sluggish easing and interruptions. Treat timing thresholds as design guidance. For GSAP work, GreenSock’s [gsap-timeline](https://github.com/greensock/gsap-skills/blob/main/skills/gsap-timeline/SKILL.md) covers labels, relative positions and playback; [gsap-react](https://github.com/greensock/gsap-skills/blob/main/skills/gsap-react/SKILL.md) covers scoped refs, `useGSAP` cleanup and `contextSafe` for event handlers.

For shared layout work, the official [Motion AI Kit](https://motion.dev/docs/ai-kit) includes a skill and an MCP server. Review any server setup separately; some features require Motion+. No skills or servers were installed for these studies.

Optional [CLI previews](https://github.com/vercel-labs/skills#quick-start) print one prompt at a time without installing skills:

```sh
npx skills use emilkowalski/skills@review-animations
npx skills use greensock/gsap-skills@gsap-timeline
npx skills use greensock/gsap-skills@gsap-react
```

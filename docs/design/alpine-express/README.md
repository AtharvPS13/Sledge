# Sledge · The Alpine Express

**Whole-site plan · Design direction approved · Planning only**

Every morning Mira draws the mountains on the back of her ticket. Someone notices how much room she needs. That small act of attention is the point of Secret Santa, and the opening of Sledge.

![A red and brass train crosses a stone viaduct under a winter moon. Opening title: A little more sky.](opening.jpg)

[Storyboard](#a-little-more-sky) · [Site map](#site-map) · [Private exchange](#private-exchange) · [Discover](#discover) · [Safety](#safety-and-recovery) · [Visual direction](#visual-direction) · [Delivery plan](#delivery-plan)

This is the design handoff for the [UI revamp](https://github.com/LightCreator1007/Sledge/issues/114#issuecomment-7850272018), based on the [functional handoff](../../../apps/web/README.md#functional-screen-handoff) in [PR 128](https://github.com/LightCreator1007/Sledge/pull/128). The six stills come from the approved, disposable browser prototype with invented people. They illustrate composition and tone. Follow the actions and permissions below when the simplified demo differs.

## A little more sky

| Time | Picture and movement | On-screen story |
| --- | --- | --- |
| 0–6 s | Hold a wide view of the viaduct. The train enters from the left. Keep steam clear of the text. | **A little more sky.** Every morning, Mira drew the mountains on the back of her train ticket. |
| 6–10 s | Move closer to the lit carriage window. A pencil traces the last peak right up to the ticket edge. | **One small problem.** She always ran out of room for the sky. |
| 10–15 s | Return to the same seat on Christmas Eve. A red parcel with a gold ribbon rests where Mira sat. | **On Christmas Eve…** A parcel sat in her usual seat. Her Secret Santa had noticed. |
| 15–20 s | The ribbon loosens. An open sketchbook fills the window. Leave a generous expanse of blank paper above the peaks. | **A sketchbook.** On the first page, in red ink: “For the sky.” |
| Handoff | The page edge becomes the edge of a fresh ticket. Hold until the visitor acts. | **Your turn.** Play Secret Santa with friends. **Sign up** · **Sign in** · **Explore themes** |

![Mira in a red knitted cap sketches the mountain from her carriage window.](mira.jpg)

Offer **Skip story**, pause/play, labelled scene controls and Next from the first frame. Arrow keys work within the player. Pause offscreen. Reduced motion starts with a static illustrated sequence and manual progression. Make the script readable without sound, animation or artwork. Do not move keyboard focus as scenes advance. Replay belongs in Help; it must never reopen a private view.

A direct invitation, an authentication callback and an active signed-in session take priority over the story. Signed-out returners can go straight to sign-in. Do not promise automatic recognition across reloads or add tracking to remember playback.

## Site map

Use plain task names for navigation. A station is the setting for Home, a carriage represents a room, and a ticket illustrates a private letter. Keep [room, seat, assignment, reservation, receipt and closure](../../../CONTEXT.md) in their existing meanings. The clock, seat number, avatar and animation never grant access.

```mermaid
flowchart TD
  Start[Clean visit] --> Story[Story or skip]
  Story --> Login[Managed sign-up or sign-in]
  Story --> Themes[Example themes]
  Invite[Private link] --> Capture[Capture and scrub immediately]
  Capture -->|Signed in| Offer[Review invitation]
  Capture -->|Need login| Login
  Login --> Callback[Validate callback]
  Callback -->|Original invitation required| Reopen[Reopen private link] --> Capture
  Callback -->|New passenger| Pass[Choose portrait and name or skip]
  Callback -->|Returning| Home[Home: station]
  Pass --> Home
  Home --> Create[Create: terms and invitations]
  Themes -->|Private draft| Create
  Home --> Offer
  Home -->|Resume| Room[Room: roster and wishes]
  Create --> Room
  Offer -->|Consent| Room
  Room --> Draw[Host draws after all confirmations]
  Draw --> Letters[Letters: current draws]
  Home --> Letters
  Letters --> Open[One private ticket]
  Open --> Out[Check if required, acknowledge, reserve, buy, send]
  Room --> In[Incoming: confirm arrival]
  In --> Status[Room status and closure]
  Out --> Status
  Room --> Exit[Report, withdraw, repair or hold]
  Home --> Profile[Profile, account and help]
  Home --> Discover[Discover]
  Discover --> Themes
  Discover -->|Local pilot only| Listed[Listed rooms and applications]
  Listed -->|Approved| Cards[Preset postcards and inbox]
  Listed --> Cases[Safety and appeals]
  Cards --> Cases
```

Arrows show possible tasks. Incoming and outgoing work proceed independently. The server decides closure. The map describes views, **not new public URLs**. Retain the hosted entry `/`, `/callback` and `/rooms/{id}`. Authentication stays with the configured provider. The local identity switcher, gallery and pilot remain separate from the hosted release.

### Navigation and layout

| Surface | Wide layout | Narrow layout |
| --- | --- | --- |
| Welcome | Title and short caption left, full landscape or illustrated window right. Controls along the lower edge. | Caption above a cropped scene. Keep Skip and playback controls visible without covering the artwork. |
| Signed-in shell | Sledge returns Home. Keep Home, Discover when available, Create, Letters and Profile in a stable order. Show current account and room role. | Compact header with account control and labelled navigation. Preserve order. Use a disclosure if labels no longer fit; restore focus on close. |
| Station and forms | Departures board or paper form beside the landscape. Let long lists and forms scroll normally. | Station roof above the board; reduce scenery on longer tasks. One column, 16 px gutters, actions after their fields. |
| Room | Name, budget, dates and permission status above the active task. Keep help and leave accessible. | Collapse secondary context into labelled details. Keep deadlines, hold and purchase permission visible. Avoid a fixed-height ticket. |
| Letters | Sealed list followed by a deliberate private view. Keep Hide near the name. | Keep Hide in reach with zoom and a keyboard open. Preserve reading order. No swipe requirement. |
| Moderation | Restricted queue and selected case. No festive effects over sensitive content. | Queue then case, with Back restoring position. Keep safety exits visible. |

### Ticket office and passenger pass

<img src="pass.jpg" alt="Phone reference: five portrait choices and an editable suggested name, Juniper Finch." width="280">

1. **Sign up / sign in.** Use the managed provider. On cancel, quota limits, expired session or a mismatched callback, show a safe restart or recovery action. Show which account is active before a sensitive action. No credential entry inside the illustrated ticket.
2. **Passenger pass.** Offer a conductor, reader, snowy owl, fox or elf. Suggest names such as *Juniper Finch*, *Cedar Bell* or *Winter Wren*. Support typing, another suggestion, save, cancel and skip. Give every portrait a spoken label and a visible selected state. Preview the chosen portrait in the header.
3. **Profile.** Edit the pass later. Keep a distinct account section for recovery, sign-out, privacy, help and deletion. Show only authorized rooms. A chosen name cannot recover an account or silently rename an existing room seat. Never propagate a global identity into the postcard pilot.
4. **Decision before persistence:** the owner will settle [visibility, storage, expiry and edit effects](https://github.com/LightCreator1007/Sledge/issues/131). The prototype kept choices in memory. Account-backed storage and cross-device history require explicit contract review.

### Home: the station

![Sledge Station with a clock, garlands, fir trees and a dark departures board.](station.jpg)

Show the member’s own exchanges with role, next permitted action and relevant date. Examples: **Review the new roster**, **Open privately**, **Shopping paused**. Keep recipient names, exclusions and private purchase history off the board. Revalidate membership on selection. Support pagination, an empty board with Create and Open invitation, loading, retry and access lost.

The prototype’s **Join by code** is replaced by **Open invitation**. The working product uses a private email-bound link. Never expose a token in the board, a preview, analytics, provider state or browser storage.

## Private exchange

| View | What the person sees and does | Boundary or recovery |
| --- | --- | --- |
| Create | Set title, INR ceiling including shipping (₹0 allowed), join-by, send-by, open date, fulfilment, host participation and permitted settlement. Review dates and audience before submitting. | Validate calendar and amounts inline. Protect unsaved edits. Use supported modes only. Terms freeze at first acceptance. |
| Host invitations | Issue a link for a specific inbox, copy privately, revoke or explicitly reissue an unused link. Show accepted and ready aliases. | Offer manual copy on failure. Clear the copy control on exit. Reissue invalidates the old unused link. Never silently replay a create or invite. |
| Review invitation | Capture and remove the fragment before configuration, authentication, images or other requests. Show the bound terms, active account, room alias and explicit consent. Accept or decline. | A full-page login discards the transient invitation. Reopen the original link. Neutral unavailable state for wrong, expired or used links. Refresh changed terms and ask again. |
| Carriage | Show the authorized roster. Host explicitly closes admissions. A playing host can switch to their separate player view. | A non-playing host has no seat. Never expose exclusions, private reasons, individual gift progress or the assignment graph to the host. Clear old role data first. |
| Writing desk | Explain who can read a wish. Let players save a wish and optional mutual exclusions. Then confirm the saved card against the current roster. | Saving, consent and drawing are three actions. A changed roster invalidates prior confirmations. Explain what to review again. |
| Waiting and draw | Show readiness, time remaining and who may act. Host draws after all required confirmations. | Explain waiting, missed deadlines, infeasibility, retry and pending activation without naming a private constraint. Never silently remove an unready seat. |
| Letters | List rooms with available draws. Revalidate the selected room. **Open privately** requests one current assignment. | No hidden recipient in list markup. Offline, inactive, superseded or unconfirmed responses remain sealed. |
| Ticket and verification | Show the recipient, wish, budget and deadline. **Hide**, **Report**, check where supported, then acknowledge the current version. | Hosted rehearsal uses server-only status. No chain badge. In authorized anchored contexts, missing evidence or timeouts offer retry. Mismatch or history clears the view. Recheck new responses where required. |
| Parcel office: giving | **Reserve before buying** protects the assignment. Only confirmed permission enables ordering. Record bought, then sent. | Acknowledging is insufficient. On a lost reservation response or conflict, clear, refresh and ask the giver to reopen. No automatic repeat. No payment, address collection or carrier-tracking promise. |
| Parcel office: receiving | Independently confirm arrival for the incoming reference. A playing host checks incoming delivery in player mode first. | Can happen before the player sends. Individual delivery cannot close everyone’s room locally. |
| Christmas morning | Render server-confirmed complete or incomplete closure. Return to Home and keep help available. | No celebration while unresolved. No reveal of the group graph. [Thank-yous and keepsakes](https://github.com/LightCreator1007/Sledge/issues/130) require separate review before extending storage or contact. |

### The ticket reveal

<img src="sealed.jpg" alt="Sealed prototype ticket with a green cover." width="260"> <img src="revealed.jpg" alt="Opened prototype ticket showing a fictional wish beside the stationary red stub." width="260">

**Correction to the stills:** the pictured “Mark as sent” shortcut and five-stop line compress the demo. In the product, show only currently permitted actions. Separate **Your gift to send** from **Your incoming gift**. A recipient can confirm arrival while their own outgoing gift is still unbought.

| Moment | Motion target | Behavior |
| --- | --- | --- |
| Request | Keep the ticket in place. Use a neutral progress message if delayed. | Confirm current seat, revision and active draw version. Do not preload a name under the cover. |
| Valid response | A punch settles into the fixed red stub over roughly 250 ms. Start lifting the paper at about 160 ms; ease to rest by 1 s. | Keep the reading surface and controls stable. Use transforms and opacity. Do not wait for animation completion to handle input. |
| Read | Give the name quiet emphasis. No confetti, sound or looping effects. | Focus the heading once. Keep ambient status announcements generic. Keep Hide available throughout. |
| Interrupt | Immediate removal, including mid-animation. Reduced motion swaps instantly. | Hide on request, Escape, blur, hidden tab, navigation, history restoration, session/role change or superseding revision. Cancel late results. Revalidate before another explicit open. |

## Discover

Keep three contexts visually and functionally distinct. **Private exchanges never appear in a directory.**

| Context | Journey | Safeguards |
| --- | --- | --- |
| Example themes | Browse poster artwork by category and keyword, inspect example terms, clear filters or carry a theme into an editable private draft. | Label examples. No live capacity or admission. Selecting a template creates nothing. Show only where supported. |
| Local postcard directory | Hosts list a theme. Eligible synthetic adults see deliberately listed metadata, capacity, deadlines, ₹0 rules and steward availability. Review, consent, choose a room alias and request a seat. | Handle unavailable, pending, rejected, full, duplicate, blocked, closed and expired requests. Host approval cannot override safety or eligibility. No pilot routes in the hosted bundle. |
| Host queue | Read pending aliases and approve or decline. Refresh after concurrent decisions. Close admissions and manage readiness. | Admission decisions confer no access to reports. Stop admissions without required coverage. |
| Postcard carriage | Confirm preset style and exclusions, draw, open one assignment, send one allowed illustrated greeting. | In-app fixed catalog only. No free text, external links, chat, uploads, payments or contact details. Block or hold can stop delivery. |
| Postcard inbox | From local Discover, select an arrived card, open its room, read and acknowledge. Show empty, unread, acknowledged and closed states. | Clear on identity changes. Provide hide, block and report. The private Letters list stays separate. |
| Restricted safety desk | Assigned reviewers inspect the permitted queue, record a decision and reason, and handle appeals through another reviewer. | Deny unauthorized roles. A report alone establishes no guilt. Quarantine or suspension pauses the room. Restoration preserves personal blocks. |

## Safety and recovery

| When | Response |
| --- | --- |
| Loading, unavailable or offline | Keep layout stable, announce status, offer refresh or sign-in, and remove old private content. Preserve only safe in-memory drafts. A changed revision requires a new deliberate action. |
| Uncertain write | Disable competing commands. Follow the specific controller’s retry policy and delay. Resume rooms after a reload before resubmitting. Never replay a private reveal or reservation automatically. |
| Report | Offer room, open letter or incoming delivery as appropriate. Confirm the returned case reference even if refreshing fails. Keep identity and evidence out of notifications and public issues. |
| Leave room | Explain consequences, ask about outside purchases and confirm once. End access for left, pending or hold. Do not request a personal explanation. |
| Repair | Pause spending, clear old letters and refresh. Changed givers see “Your draw changed. Check before buying.” Unchanged givers retain protections and review the applicable evidence. |
| Hold | State “Shopping paused” and give the next safe action. Cover protected endpoints, too few people and no legal reassignment. Never signal a successful redraw or disclose the private cause. |
| Delete account | Require fresh login, clear private views, ask about purchases and confirm separately. Invalidate confirmation on focus or session loss. Explain disabled access and pending cleanup accurately. Never promise immediate erasure. |

Follow [purchase protection](../../adr/0001-purchase-protection.md), [settlement boundaries](../../adr/0002-settlement-boundary.md) and the [existing visibility and safety requirements](../../../specs/proposal.md#18-threat-model-and-visibility). The railway treatment updates the presentation proposed in section 7; all functional gates remain in force.

## Visual direction

- **One railway.** Draw a consistent engine, carriage, station clock, mountain silhouette and ticket stock. Reuse their proportions across scenes. The star on the locomotive can return as a punch and a small mark in the sketchbook. Reserve Santa, elves and tiny surprises for illustrations outside critical controls.
- **Colour.** Midnight `#0A2A38`, ivory `#FFF1CF`, oxblood `#962E20`, evergreen `#16464B`, brass `#F6C17A`. Start with dark ink on paper or ivory on dark surfaces. Use brass for trim. Verify text, hover, focus, disabled and error states separately. Show status in words as well as colour.
- **Type.** Libre Caslon Display for large titles, DM Sans for reading and controls, Barlow Condensed for short railway markings, Pinyon Script for the handwritten dedication only. Use local licensed files, system fallbacks, tabular dates and amounts, and at least 16 px body text. Test long names and Indian scripts. Never bake instructions into artwork.
- **Motion.** A moving train marks a real transition. Keep forms, verification and safety screens still. Use interruptible motion, no essential hover or drag, no automatic audio. Defer optional sound. Profile frame pacing and layout shift on a modest phone before accepting the reveal.
- **Art review.** First approve a shared sheet for locomotive, Mira, station, portraits, paper and lighting. Check wide and narrow crops together. Track authorship, license and release budget for each asset. Use the [Swiss National Library](https://www.nb.admin.ch/en/the-beginnings-tourism-posters), [railway posters](https://www.railwaymuseum.org.uk/whats-on/railway-posters) and [ticket specimens](https://collection.sciencemuseumgroup.org.uk/objects/co8359285/gnr-and-lner-specimen-ticket-collection) for study only. No dependency on a paid generation service.

## Delivery plan

The project lead owns creative review. Each ticket owns a working path from the real entry. Review art and copy separately from controller or service changes. The tracker records dependencies; start only after implementation kickoff, on a claimed child with no open blockers. Keep the [parent](https://github.com/LightCreator1007/Sledge/issues/114) open.

| Work | Depends on | Review checkpoint |
| --- | --- | --- |
| [Station and navigation](https://github.com/LightCreator1007/Sledge/issues/132) | First | Sign in, select an owned room and return. Establish the common visual language. |
| [Discover and admissions](https://github.com/LightCreator1007/Sledge/issues/133) | Station | Check the preview boundary and local host decision early. |
| [Opening and sign-in](https://github.com/LightCreator1007/Sledge/issues/134) | Station | Watch or skip; exercise an invitation and provider callback. |
| [Passenger pass](https://github.com/LightCreator1007/Sledge/issues/135) | Station and [identity decision](https://github.com/LightCreator1007/Sledge/issues/131) | Choose, edit and change account. |
| [Create and invite](https://github.com/LightCreator1007/Sledge/issues/136) | Station | Rehearse host and friend in independent sessions. |
| [Profile and safety](https://github.com/LightCreator1007/Sledge/issues/137) | Station | Recover, report, switch and request deletion with synthetic data. |
| [Carriage and draw](https://github.com/LightCreator1007/Sledge/issues/138) | Create and invite | Change roster, reconfirm, draw with separate host and player views. |
| [Postcards](https://github.com/LightCreator1007/Sledge/issues/139) and [moderation](https://github.com/LightCreator1007/Sledge/issues/140) | Discover and admissions | Independently check local send/read and block/report/appeal. |
| [Private ticket](https://github.com/LightCreator1007/Sledge/issues/141) | Carriage and draw | Interrupt a delayed reveal and prove the old name stays absent. |
| [Delivery and closure](https://github.com/LightCreator1007/Sledge/issues/142) and [withdrawal and repair](https://github.com/LightCreator1007/Sledge/issues/143) | Private ticket | Exercise both successful completion and a forced stop. |

### Acceptance for each future change

1. Write a failing observable browser case first. Use the [clean local start](../../../README.md#clean-local-start) and [web controller checks](../../../apps/web/README.md#checks). Exercise the actual local API with disposable data and the hosted rehearsal with a simulated provider. The gallery is for presentation review only.
2. Include relevant success, empty, loading, retry, stale, denied, held, closed and interrupted states. Inspect console, screenshots, browser history and announcements for leaks. Never attach actual credentials, invitations or personal data.
3. Check 320, 390, 768 and 1440 px, 200% zoom, keyboard-only navigation, focus restoration, screen-reader labels, contrast, reduced motion and 48 px touch actions. Include desktop and phone evidence. Apply WCAG 2.2 AA.
4. Run applicable workspace checks, browser/accessibility tests and hosted/private/local pilot journeys in CI. Review release inputs and prove local identities, the gallery, demo screenshots and pilot cannot ship. Link the passing current commit before merge.
5. Rehearse a four-person exchange through closure, a five-person departure with repair, a protected hold and a separate postcard safety case. A privacy or purchase-protection regression blocks the affected journey.

The [decision map](https://github.com/LightCreator1007/Sledge/issues/129) separates future product choices from this baseline. No live admissions, infrastructure changes, deployment, spending or settlement activation are included.

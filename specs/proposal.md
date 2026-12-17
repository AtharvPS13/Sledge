# Sledge · Christmas with friends, old and new

**Phase A · Decision draft 1 · 17 December 2026 · Asia/Kolkata (IST, UTC+05:30)**
For four builders at WeMakeDevs Winter Hacks. This is the proposed product, engineering and delivery specification, not a report of a working application. No permission to implement, provision, publish, submit or contact anyone is implied. On approval this file is normative; the supplied five-page *Sledge Field Guide (1)* is input, not a second specification. Change decisions here first. Linear would track execution, not redefine behaviour.

## Contents

1. [Executive summary](#1-executive-summary) · [Rules and clock](#2-rules-and-clock) · [Vision and personas](#3-vision-and-personas)
2. [Competitive evidence](#4-competitive-evidence) · [Priorities and release boundaries](#5-priorities-and-release-boundaries)
3. [Journeys and fulfilment](#6-journeys-and-fulfilment) · [Screen and design specification](#7-screen-and-design-specification)
4. [Technical decisions](#8-technical-decisions) · [Architecture and pipeline](#9-architecture-and-pipeline) · [Data and transitions](#10-data-and-transitions) · [Contracts](#11-contracts)
5. [Draw mathematics](#12-draw-mathematics) · [Recovery](#13-recovery) · [Ten-person laboratory](#14-ten-person-laboratory)
6. [Commitments and browser checks](#15-commitments-and-browser-checks) · [Solana and trust](#16-solana-and-trust) · [Failure handling](#17-failure-handling)
7. [Threat model and visibility](#18-threat-model-and-visibility) · [Public safety](#19-public-safety)
8. [AWS and costs](#20-aws-and-costs) · [Repository and local runbook](#21-repository-and-local-runbook) · [Ownership](#22-ownership)
9. [Schedule and critical path](#23-schedule-and-critical-path) · [Implementation backlog](#24-implementation-backlog) · [Verification plan](#25-verification-plan)
10. [Deployment and release](#26-deployment-and-release) · [Film and submission](#27-film-and-submission) · [Risks and cuts](#28-risks-and-cuts)
11. [Decisions and Phase B](#29-decisions-and-phase-b) · [Roadmap](#30-roadmap) · [Research register](#31-research-register)

## 1. Executive summary

**Build the exchange that survives someone leaving after two friends have bought gifts.** Ten people, ₹700 each including shipping. One departure defeats a simple swap. Sledge keeps seven of nine surviving assignments, protects both purchases and privately updates two people. The host sees nine active friends, not the draw. That is the film, the regression test and the reason to use the product.

- Ship private rooms for 4–12 people. Make the reveal feel like opening a Christmas letter. Lock before buying. Pause rather than quietly sacrifice a purchase or exclusion.
- Use a small TypeScript system on AWS. DynamoDB makes a purchase and a withdrawal compete for the same revision; this is the AWS moment to show. No separate Go service.
- Target **Solana Devnet Memo receipts** on the competitive track. A browser checks that one match was included in a published version. It cannot prove the server drew fairly. A custom Anchor registry is a gated upgrade, not a weekend dependency.
- Keep the social promise through a separate **₹0 curated postcard pilot**, only if the core is stable. No unrestricted stranger signups, chat, physical delivery between strangers or address book.
- Protect Sunday for release and a **2:35** video. Plan 27 available work hours per person, not 82. D1 only designs and builds UI. Approval and access are still prerequisites.

## 2. Rules and clock

**Verified facts:** directly retrieved the [event overview](https://www.wemakedevs.org/aws/winter), [Winter rules](https://www.wemakedevs.org/aws/winter/rules) (page says updated 16 Dec 2026), [tour rules][X13] and [judges page][X12] on 17 Dec. Public pages, not a signed-in form. Recheck form clock and announcements before recording and submitting. No published numeric weights found.

|Official requirement or nuance|Action and evidence|
|---|---|
|Online in India, free, **university students in India aged 18+**. Teams 1–4, different universities/cities OK. One team/person/event, one submission/team.|Each person registers themselves, checks in for Winter, has their own WeMakeDevs account and AWS Builder Center profile. Captain cannot register peers. Confirm all four privately now. Staff/judges/tour organisers cannot win. Follow event conduct rules.|
|Student verification mandatory. Entry permits verification before or after submission. Fast-track §06 separately says verified **before** entering; 2028 pre-final/2027 final year, further criteria, at most ten, not guaranteed.|Verify now; do not promise interview eligibility. If late or conflicting, team asks organiser; no ID documents in repo. Use SheerID support, then official contact if needed.|
|Thu 17 Dec **08:00** to Sunday 20 Dec **midnight**, all IST; overview describes Sunday as submission day. No late entries.|Interpret as end of Sunday, before 21 Dec 00:00; no claim of an exact form second. Treat 20 Dec 23:59 as outer safety limit, **submit by 19:30** or earlier if form differs. Stop building by deadline.|
|Learning, planning and practice allowed beforehand; new work only during event. An earlier project rewritten is still ineligible. Frameworks, public APIs, OSS, starters allowed with licences and credit. History must match.|Local history observed starts 17 Dec 09:33 IST, then tooling/docs; not proof of all contributors’ provenance. Confirm when guide experiments and any other work began. Disclose sources; no backdating, erasing history or restarting to disguise work. If earlier product work, seek ruling before proceeding.|
|Winter/festive theme; **use AWS and show it working**. AWS open source locally or cloud or both; same judging consideration. Start on Free Tier. “Secret Santa, Sorted” explicitly lists Amplify, Cognito, Lambda and DynamoDB as a stack to start with, not a required combination.|Demonstrate a real conditional state change and its user-visible outcome. A local SAM + DynamoDB Local demonstration is a legitimate fallback if cloud access fails; clearly identify the execution environment. A logo, console tour or mock is not evidence.|
|Public repository, short writeup (problem, build, AWS), video on **YouTube**, public or unlisted, test signed out. Rules use both “up to” and **“under three minutes”**.|Use stricter **<180 s**. Submit on this event’s form only. No live pitch; writeup-only features do not count. Hosted app URL not specified as mandatory. AI coding tools allowed: list tools actually used in writeup; credit non-original work with permissible licences. Team retains rights; organisers may showcase team/project.|

**Clock measurement:** local system 17 Dec 13:39:16 IST → 82 h 20 m 44 s to the interpreted cutoff, 77 h 50 m 44 s to the internal target. Rechecked during final review at 14:01 IST: **81 h 59 m** to cutoff; at the proposed 16:30 start there would be 79 h 30 m, only 75 h to our submission target. Original window **88**, not 96 hours. This is a dated planning baseline, not a running countdown. §23 starts later, budgets approval time and specifies how to rebase.

|Judging lens|What a judge should actually see|
|---|---|
|Idea and impact|A gift already bought, a dropout and a prohibited shortcut; a real consequence avoided.|
|AWS|Two commands race; only the valid revision wins. Show Lambda, DynamoDB and safe state projection.|
|Design and usability|One-handed reveal, clear audience labels and a plain-language warning before spending.|
|Execution|Reproducible constrained repair, stale write refused, working proof if available.|
|Recorded demo|One continuous human story with legible evidence; no narrated feature backlog.|

## 3. Vision and personas

**Problem.** Friends in different cities agree to celebrate. A random shuffle may break a household restriction. A redraw after shopping wastes money and reveals more names. A person without a group has a different problem: finding a safe, affordable invitation. Do not force both into one transaction.

|Person|Job and reason to return|Success criterion for a moderated usability run, not a measured result|
|---|---|---|
|1, college organiser and player|Coordinate without becoming the keeper of secrets|Set terms and invite without instructions; cannot find or request a master list.|
|8, remote friend|Find a thoughtful gift and know when it is safe to pay|Identify recipient, audience and safe-to-buy state in under 30 s after sign-in.|
|2, already shopping|Trust a reservation across a change|After repair see the same person and lock, not “start again”.|
|4, withdrawing|Leave without explaining a private reason|Exit in two decisions; no public reason or blame.|
|Newcomer and steward|Exchange a little seasonal cheer without money or contact disclosure|Find a themed circle and its safety rules; leave/report without a direct message.|

**Principles:** one giver, one recipient, one current card; a host is not a superuser; consent comes before surprise; collect less rather than promise to encrypt everything; never turn a service failure into permission to spend. **Room** = one exchange, not a permanent group. **Seat** = a room-local participant ID. **Revision** = any successful room write; **version** = immutable published assignment set. **Reservation** = a binding instruction not to move an edge, not proof of payment. **Settlement** = anchoring a commitment, not transferring money. **Receipt** = a private inclusion witness, not a delivery note. **Close** = end shopping; **erase** = separately expire and purge private data.

## 4. Competitive evidence

Reviewed public help, project documentation and literature, not authenticated product tests. “Not established” means the source did not substantiate it, not that the feature is absent.

|Product or research|Joining, rules, wishlists and roles|After a problem; stranger safety and delivery|Lesson for Sledge|
|---|---|---|---|
|Elfster [organiser rights][E1], [removal][E2]|Group exchanges; organisers and assistants can inspect everyone’s draw. Wishlists are part of the exchange experience; [address settings][E18] matter for shipping.|Documented removal gives the departed person’s recipient to their former giver. No global minimum with purchase locks established by that article.|Do not claim competitors cannot repair. Demonstrate a case where splicing alone is illegal. Never add an organiser export.|
|DrawNames [FAQ][E3], [features][E14], [setup][E11]|Invitation link, wishlists and hobbies, exclusions before drawing; set both directions for mutual avoidance. Individual draw first; organiser can see all after the celebration date.|FAQ describes reassignment on removal, not general redraw; address visible by default to the drawer. No documented proof of optimal locked repair in these sources.|Make mutual semantics explicit and do not change host access after Christmas.|
|[Secret Santa Organizer][E7]|Email and personal links, party management, exclusion combinations, wishlist and messaging. Possession of a personal link is sensitive.|Documents automatic handover and a recheck email. Not a stranger-vetting model.|Forwarding a link must not transfer a private seat.|
|[Throne][G23]|Creator wishlist rather than a reciprocal draw. Fans do not see recipient delivery name/address/details according to help.|Intermediated shopping is a logistics product, not pseudonymity alone. Pair exclusions and draw repair not applicable.|Do not promise hidden physical shipping when ordering directly.|
|[Postcrossing][G14] and [community rules][G24]|Community of strangers; request a random address, mail a postcard with ID, recipient registers arrival. Not a simultaneous constrained exchange.|Physical addresses are disclosed to assigned senders. Reporting and registration norms matter. A registration is a participant statement.|Borrow the postcard ritual and clear finish action, not the address exchange.|
|[Maël Nison’s MIT planner][O4], [Wrapped][O6], [ZKretSanta][O5]|Open-source planner; Ethereum wishlist concept; Avalanche-based protocol with public keys, proofs and encrypted identity exchange respectively.|Project authors’ descriptions, not security audits. No inference about operational moderation, delivery or lock handling.|Blockchain gifting and proof-based draws already exist. Do not claim first, trustless or audited. No code imported.|

[Liberti and Raimondi][L1] go beyond a valid permutation: conditioning on one selected arc should not force another arc. They study existence of acceptable circuit covers, not the fairness of our sampler. [Security Protocols for Secret Santa][L7] motivates specifying the adversary and security requirements independently. §12 makes that difference testable. Givin Gifts returned a client shell in this review; no unverified claims about its current rematching or safety policies enter the comparison.

**Defensible differentiation:** combine a minimal-change solver, explicit purchase locks, no organiser override, stale-card protection and a personal version receipt. The measurable claim is “two changes, no fewer possible for these inputs”, not “the only fair Secret Santa”.

## 5. Priorities and release boundaries

P0 = our minimum credible submission including compliance, not a claim that each feature is an event rule. P1 = recommended competitive increment. P2 = optional gated work. P3 = later. U/J/F = user value / judge relevance / film value, H/M/L. Effort is rough **incremental** person-hours including integration; related rows overlap, use §24 for actual allocation. Risk combines implementation, integration and abuse exposure.

|Capability|P|U/J/F|Effort, risk; dependency and decision|
|---|---|---|---|
|Private terms, verified access, invitations, consent, dashboard|0|H/H/M|9–14, M; auth and store first, no open bearer seats.|
|Private wish cards, mutual exclusions, ready/freeze|0|H/H/H|5–8, M; roster change invalidates readiness.|
|Exact constrained sampling and infeasibility|0|H/H/H|3–5, M; 12 cap, no biased greedy draw.|
|Reserve, repair, pause, stale action guard|0|H/H/H|8–13, H; CAS, locks and tests inseparable.|
|Festive private reveal, status, accessible recovery|0|H/H/H|6–9, M; typed projections, no hidden full response.|
|Sent/received and close, ₹0 private handoff|0|H/M/M|2–4, L; self-report, no uploads.|
|AWS evidence, tests, release, disclosure and film|0|H/H/H|18–26, H; daily integration.|
|Devnet Memo + personal verification, revision history|1|M/H/H|12–18, H; independent publisher and Devnet gate.|
|Curated interest discovery **preview**, ₹0 card design|1|M/M/M|1–3, L; clearly label preview, never simulate real joins.|
|One moderated digital-only cohort, aliases, prompts, fixed card delivery|2|H/M/H|7–11, H; named steward, safety tests, closed participants only.|
|Internal resilience and conditional inference analysis|2|M/H/M|2–4, M; never display per-person statistics.|
|Custom Anchor registry|2|M/M/H|12–20 additional, H; Rust tooling, signer and deployment gate. Not concurrent with pilot.|
|History import, household groups, no reciprocal option, single cycle, interests as weights|3|M/L/L|5–15+, H; modify distribution, privacy and feasibility. Manual mutual restrictions suffice now.|
|Free chat, Santa DMs, thank-yous, mutual reveal, contacts, reputation|3|M/M/M|15–30+, H; independent abuse and disclosure surface. Fixed prompts first.|
|Mail reminders, paid digital goods, uploads, address relay, collection points, open stranger matching|3|M/L/M|Days to months, H; deliverability, scams, consent, operations and partnerships.|
|ZK, MPC, enclaves, public fairness protocol|3|L/M/L|Research project, H; different guarantees, not an extra checkbox.|

**Three scopes**

1. **Minimum:** all P0. Signed-in friends, or explicitly isolated local test identities if authentication cannot ship, working AWS service or AWS open-source path, valid draw → private reveal → reserve → safe exit/repair → sent/received. No unverified badge; a server-only room is labelled at creation. Real users require real auth.
2. **Recommended:** P0 + P1. One real Devnet transaction per version in the example, browser verification, clear trust copy. The small public preview is optional and not the opening story. No real public join button if there is no safe cohort.
3. **Ideal early finish:** recommended + one invite-allowlisted, moderated ₹0 circle and preset postcard exchange, or internal resilience checks if no steward. Anchor only if the separate gate in §16 clears and capacity exists; not promised.

**Shortest slice:** four synthetic friends in a closed AWS-backed room, one wish each, confirm → draw → two authorised views plus denied cross-read → reserve → one unlocked exit → three remaining, explicit privacy hold. Use five friends for a successful small repair. Start with server-only mode and a deterministic test random source in tests only. Replace with secure randomness before any user run. Then replay §14 and add settlement through the same interface. Successful deployment is not the first time the UI touches the API.

## 6. Journeys and fulfilment

```mermaid
flowchart LR
  H[Landing] --> C[Create]
  H --> J[Open invite]
  H --> D[Browse themes]
  D --> P[Preview or approved pilot]
  C --> A[Sign in]
  J --> A
  P --> A
  A --> T[Review terms and audience]
  T --> W[Join and write card]
  W --> F[Confirm final roster]
  F --> R[Wait for sealed draw]
  R --> V[Open one envelope]
  V --> K[Check and acknowledge]
  K --> L[Reserve before spending]
  L --> S[Send]
  S --> E[Confirm incoming gift and close]
```

```mermaid
flowchart TD
  X[Leave or report] --> Q{Draw exists?}
  Q -->|No| U[Reopen readiness]
  Q -->|Yes| B[Revoke seat and pause shopping]
  B --> I{Protected edge affected?}
  I -->|Yes| H[Private resolution hold]
  I -->|No| M{Legal repair?}
  M -->|No| H
  M -->|Yes| N[Commit next version]
  N --> G[Same name: lock stays]
  N --> Y[Changed: reopen and acknowledge]
  H --> Z[Resolve safely or end without redraw]
```

1. **First visit:** no account wall for the story, sample themes or explanation of privacy. Create, join via personal link, or browse. No wallet, seed, real name, GPS, date of birth, address or phone. Explain that the operator processes matches, a past giver may remember them and public receipts cannot be deleted.
2. **Host:** signs in, sets title, INR ceiling including shipping (₹0 allowed), join-by, send-by, open date, fulfilment and settlement mode. Host plays by default; optional non-player host excluded from the graph. Create seat-specific email-bound links, copy privately, revoke/reissue unused ones. Terms freeze at first acceptance; start another room if terms must materially change. See accepted/ready names before freeze, never private reasons. Close admissions early by explicit confirmation or at deadline. No draw until every remaining member confirms the final roster. Decliners leave; no silent deletion of unready people.
3. **Invited friend:** link → authenticate → review offer → choose unique display name → accept. Ask for two short likes and one avoid (allow “surprise me”), choose agreed fulfilment, select private pair vetoes against current roster. Show “Neither of you will draw the other; we won’t show who asked.” New roster? Review again. After close, permit a disclosed private confirmation grace period; expired invite ≠ expired membership.
4. **Returning or recovering:** authenticated home shows own open exchanges and next actions. A new phone signs in through the same verified account, not a forwarded receipt. Lost code: wait, resend within quota, retry with the correct inbox. Lost inbox: recover with provider; no host reassignment by name or fallback email. On callback mismatch clear attempt, restart. A new account with the same display name does not inherit a seat.
5. **Participant and playing host:** generic in-app ready notice. Open privately; fetch a single name and wish card on demand. Verify (§15), acknowledge that version, then reserve. “Protected. You can order now” only on successful conditional write. Mark bought, then sent; receiver independently marks received. Host mode shows summary only. No group graph at close. An ordinary gift requires no chain terminology.
6. **Exit:** show whether the user has reserved/sent and ask about off-system orders; confirm once, never ask why. Stop access immediately upon accepted exit. A conflict becomes a private case, not a public appeal. Affected givers see “Your draw changed. Check before buying”; unchanged see “Same recipient, updated receipt.” Retry polls cannot reopen the old card. See §13 for all boundaries.
7. **Public visitor → approved participant:** choose Books, Indie or Handmade; sample *The Midnight Readers*, *A Very Indie Christmas*, *Christmas Without Money*. Show real capacity, deadline, gift type, ₹0 and steward status if live. No city search. If approved, accept 18+ rules; receive a room alias, choose a prompt and favourite motif. After a social interval, choose a preset seasonal card for the assigned alias. Recipient opens it in-app; no outside link, download or reply channel. If preview-only, stop at clearly marked example and explain how to start a private circle.
8. **Reporter and steward:** report from card/room, choose reason, hide content/block, receive a case reference and exit path. Steward sees the restricted case queue, can hide content or suspend participation and trigger normal repair; never sees a whole draw. Notify outcome in-app without naming reporter. §19 is a mandatory release gate, not a disclaimer.

**Delivery choices:** private friends may buy, make or hand over gifts outside Sledge, or exchange digital work using an existing trusted channel. Agree how before joining. No stored addresses even after a lock, unlike the guide; postal labels and contacting someone may expose identity. A digital card can stay entirely in-app in the pilot. Poems, letters and short stories need moderation; playlists may leak account names, artwork may carry EXIF, vouchers invite fraud. No attachment, embed, free link, payment, demand for proof or guaranteed receipt. Pickup lockers illustrate [controlled collection][G10], not permission to use a provider in India. Future venue flow: vetted venue → single-use random deposit claim → staff records custody → different expiring collection token → pickup attestation. Require lost-code, unclaimed parcel, prohibited-item, accessibility, liability, identity and breach procedures before a trial. A venue can still correlate people and times.

## 7. Screen and design specification

**The winter post office.** People remember opening a letter addressed to them. Take inspiration from [the V&A’s history of the Christmas card][R5] without copying its art. Use an original fold, perforated edge, round date stamp and one hand-drawn sled trail. Not an advent grid: there is only one secret, not 24. Keep snowfall to a static landing texture. Never use animated snow over a form or proof.

- Pine `#14352F`, paper `#FFF9E9`, wax `#A72338`, brass `#F7CB66`, mist `#DCECE9`. Calculated contrast pine/paper 12.64:1, wax/paper 6.79:1, brass/pine 8.66:1. Brass not for text on paper. Use icon + verb + text for every status.
- Rounded humanist system sans (`ui-rounded`, system fallback) at 16/24 body, 14/20 secondary, 22/28 headings, 36–56 display; large Georgia italic only on the inside greeting. Hand lettering restricted to an original decorative stamp. System fonts avoid third-party requests. Tabular amounts and dates. 4/8/12/16/24/32/48 spacing, 12 px folds, 48 px touch actions.
- Desktop: 1040 px max, left-aligned copy, 2:1 letter and schedule, 64ch reading width. Mobile: stacked at 320 px+, 16 px gutter, safe-area-aware sticky action that never obscures focus. Keep one primary verb in reach. No reveal by hover or swipe alone.

```text
Wide:   [Sledge                         My letters · Sign out]
        [Unopened envelope       ]   [₹700 incl. shipping     ]
        [     Open privately     ]   [Send by 22 Dec · Leave  ]
Narrow: [Room · ₹700 · send by 22 Dec]
        [To you · sealed / tap to open]
        [Check my draw] [Hide]   →   [Protect before buying]
```

**Emotional moment:** “Somewhere, a friend wrote this for you.” Activate “Open privately”; 220 ms flap lift and 160 ms paper slide, then read the name once with focus on a heading. Never mount secret content in the hidden envelope. Reduced motion = instant swap. Hide on tab loss, back/forward restore and sign-out; revalidate on return. One large “Hide” control for shared screens. No deceptive victory animation during an unresolved repair.

|Screen / UI ticket|Surface, inputs → result|Empty, disabled, failure or recovery|
|---|---|---|
|01 U2|Landing and own letters → create, use link, browse, resume|No rooms: explain invitation. Skeleton then retry; no stale name.|
|02 U2|Sign-in handoff, callback, expired/recovery → inbox or room|Wrong account, resend countdown, quota and session expiry. Provider owns actual credentials.|
|03 U3|Terms editor and cost preview → create|Inline invalid dates, ₹0 accepted, unsaved change warning.|
|04 U3|Host invitation tray and final roster → copy, revoke, close admissions, draw|Empty roster; copy failure manual fallback; explain readiness, no duplicate draw.|
|05 U3|Invite summary → display name, consent, accept/decline|Generic unavailable invite, switch inbox, room full or expired.|
|06 U4|Private wish and mutual-veto editor → save then confirm|Audience at each field, no forced veto, changed roster requires review.|
|07 U4|Waiting and host progress → ready, publish, retry status|Deadline, infeasible, forced-match warning, no names in diagnostics.|
|08 U5|Sealed envelope and wish reveal → hide, check, acknowledge|Inactive or offline stays closed. New version clears old contents.|
|09 U5|Receipt details → network, version, check result and optional public record|Pending, historical, mismatch, unanchored and inaccessible are distinct.|
|10 U6|Protect, bought, sent, incoming receipt, close → confirmed state|No optimistic success; stale or paused refuses spend.|
|11 U6|Exit, revised letter, conflict hold → acknowledge, report or end|Acknowledge consequences; no false “fixed” for a pending operation.|
|12 U7|Theme directory and preview → filter and read eligibility|No result/reset; disabled admission visibly labelled.|
|13 U8|Account, privacy, deletion, help and problem report|Confirmation, case ID, signed-out success, retry without duplicate.|
|14 U9 (P2)|Alias lobby, prompt board, preset postcard composer/inbox|No raw chat; empty, blocked, rate-limited and unavailable steward.|
|15 U9 (P2)|Restricted case view → hide, suspend, close|No reports, forbidden role, reason required and conflict refresh.|

Components: LetterShell, Stamp, TermsStrip, Amount, DateLine, AudienceHint, WishCard, PairPicker, ReadyList, Envelope, ReceiptPanel, ProgressStep, Notice, CaseSheet, ConfirmDialog, PromptChip and ThemeFilter. D1 owns visual components, accessible labels, fixtures in a presentation gallery, focus order and microcopy. D2 supplies behaviour. Follow [WCAG 2.2 AA][B16]: keyboard, escape and focus restoration, skip link, visible focus, 200% zoom, screen-reader labels, live status without secrets, meaningful errors, paste-friendly codes, captions. Test 320/390/768/1440 and long multilingual names. Loading keeps layout stable; errors preserve non-sensitive drafts in memory and offer retry; no secret toast, URL, page title or telemetry.

## 8. Technical decisions

All decisions below are recommendations unless explicitly labelled observations. Optimise for the number of boundaries that still work after a process dies, not for the number of services.

|Decision|Choose|Reason, rejected alternative and fallback|
|---|---|---|
|Web|React 19 + Vite 8 static SPA, TypeScript, Tailwind 4 via Vite, semantic HTML, CSS folds|Private screens do not need SEO or SSR. One Next.js app as in the guide is viable ([Amplify SSR support][A10]), but adds adapter/caching/server rendering choices while still needing a durable publication retry path. Static hosting isolates D1, avoids embedding secrets in rendered HTML. If build integration drags, plain CSS, local Vite.|
|Application|npm workspaces, one shared schema package, fetch + small discriminated state reducer; D2 owns container layer|No global store or generated REST client required. Compile-time types plus runtime validation at both boundaries. No business rules in display components.|
|HTTP and compute|SAM template, API Gateway HTTP API, Node.js 24 Lambda modular monolith, AWS SDK v3 bundled|One language across API, exact solver, browser and publisher; no Go RPC/schema duplication. Rust only if a program is justified. [Runtime][A1], [HTTP limits][A2]. Local SAM fallback.|
|Auth|Cognito Essentials managed login, email OTP where enabled, OAuth code + PKCE S256, `openid email`, no app secret in SPA|No custom password/OTP store. [OTP tier][A17], [flow][A6], [PKCE][A8], [quotas][A7]. Confirm sign-up and recovery in actual region. Fallback verified email + password and managed recovery, or closed test users locally, never production bypass.|
|State|Single-region DynamoDB on demand, conditional aggregate writes and small transactions|Room fits one bounded item; two competing operations cannot both win. SQL useful at larger scale but no connection pool, schema migration or cross-table analytics needed. DynamoDB Local for tests.|
|Notifications and live UI|Private in-app inbox in aggregate; focused-room GET every 15 s with jitter, 3–5 s while sealing for first minute, backoff to 30 s, refetch on focus and before action|Stop when hidden; never poll the name endpoint. No SES except Cognito-managed mail, no public broadcast, no lock-screen secret. [AppSync Events][A13] supports WebSockets; subscription permissions, reconnects and moderation not worth it for 12 people. Manual refresh works.|
|Files and secrets|No user uploads or address service. Amplify Hosting static assets only. SSM SecureString for invite MAC and isolated Devnet signer with separate permissions|No application S3, signed download URLs, fee marketplace or Kora. Dedicated Secrets Manager later if rotation workflows justify it. Never put secrets in build env.|
|Solana|Server-paid Memo + Web Crypto verifier; scheduled retry, no wallet|Useful portable evidence of inclusion, not a second user database. P0 server mode decided before join; no silent downgrade. §16 compares registry costs.|
|Operations|SAM/CloudFormation for API, auth, table, schedule and optional publisher; Amplify manual static deployment; CloudWatch counts and alarms|No VPC/NAT, Terraform, multiregion, app analytics or autonomous agent. Offline recording of working path if permitted hosted path fails.|

**Dependency check, not an installation test.** 17 Dec public npm metadata returned Vite 8.4.4, plugin-react 6.3.1, React 19.3.1, Tailwind 4.3.5, TS 7.0.2, Vitest 5.1.2, Playwright 1.66.0, `oidc-client-ts` 3.5.0, `@aws-sdk/client-dynamodb` 3.1192.0, `@solana/kit` 8.6.0 and `@solana-program/memo` 0.16.0 (Kit peer ^8.5.0). Node 24 satisfies observed Node floors including [Vite][T9] and Vitest. [Tailwind plugin][T10]. Treat these as candidate pins, not a certified combination. D2 verifies peer tree, matching React DOM, TS/schema/test support, browser build and clean `npm ci`; pin the last mutually compatible patches and lockfile, no forced peers. [Anchor client warning][S12]: do not mix its legacy web3 dependency into Kit. Optional program via IDL-generated or explicit tested Kit codecs only. `anchor`, `solana`, `sam` not found on this shell’s PATH at inspection; not evidence about teammates’ machines.

## 9. Architecture and pipeline

```mermaid
flowchart LR
  Viewer[Private browser] --> UI[Presentation components]
  UI --> App[Controller and projection cache]
  App --> IdP[Cognito managed login]
  App --> API[HTTP commands and queries]
  API --> Auth[Subject and room policy]
  Auth --> Room[Room transitions]
  Room --> Solver[Count and minimise]
  Room --> Tree[Private receipts]
  Room --> DB[(Room state and public-only job)]
  DB --> Worker[Isolated publisher]
  Worker --> Chain[Solana Devnet]
  Worker --> DB
  DB --> Room
  Viewer --> Verify[Local proof verifier]
  Verify -->|Signature only| RPC[Independent RPC]
  RPC --> Chain
```

1. Create typed terms, room IDs, optional player seat, settlement pins and owner link atomically. Generate individual 256-bit random invite tokens; host shares them directly. No automatic invitations. Verify email on redemption, consume once and create seat/link in one transaction.
2. Freeze admissions, review final roster, ready against roster epoch, lock choices. For the initial draw, fail neutrally if an active seat is unconfirmed, the graph is impossible or an edge is forced (§12). No roster removal by host after admission. Deadline closes admission, not participation by surprise. Owner explicitly draws once.
3. Compute from one strong snapshot without a long DB lock. At most one compare-and-swap (CAS: write only if revision still equals what was read) persists that exact result, private witnesses and a public-only pending job. Losers discard candidates. Never submit before this commit. P0 server-only activates in the same write without a job.
4. For anchored mode invoke publisher with job key, not user input. Persist signed transaction identity before broadcast, confirm exact successful finalised record. Scheduled sweeper also resumes jobs. Backend reconciles job and room, atomically switches pointer, migrates unchanged locks, clears stale access and sets per-seat notices. A browser must never be the only retry worker.
5. Open the active card behind fresh authorisation. Verify locally, acknowledge, reserve conditionally, then order outside Sledge. Bought → sent → recipient self-confirms. No proof of delivery. Incoming and outgoing states are distinct even if the members are reciprocal.
6. An exit first fences spending and revokes access, then triggers §13. Renew **all** receipts. Handle paused obligations before closing. Auto-close completed exchanges or host ends as incomplete with unresolved cases explicitly recorded; never translate timeout to delivered. Deny private view at expiry and run cleanup (§18).

```mermaid
sequenceDiagram
  actor H as Host or withdrawing friend
  participant A as API
  participant D as DynamoDB
  participant P as Publisher
  participant S as Devnet
  actor G as Giver
  H->>A: Draw or leave with request key and revision
  A->>D: Authorise and strongly read
  opt Withdrawal
    A->>D: Fence shopping and revoke seat by CAS
  end
  A->>A: Solve and create private proofs
  A->>D: Conditional transaction pending + unique job
  A-->>H: 202 Sealing, no names
  A->>P: Wake by job key (best effort)
  P->>D: Lease and save signed attempt
  P->>S: Submit fixed message
  P->>S: Read exact transaction at finality
  P->>D: Mark job verified or retryable
  A->>D: Reconcile matching job and pending snapshot by CAS
  G->>A: Open current card
  A-->>G: My recipient and inclusion witness only
  G->>S: Read public record through independent RPC
  G->>G: Check pinned identity, version and proof
  G->>A: Acknowledge then reserve current version
  A->>D: Write lock only if active and current
  A-->>G: Protected or refresh; never speculative success
```

## 10. Data and transitions

**Bound the problem.** Single region, maximum 12 players plus one non-playing host, 12 outstanding invites, no historical copies of private graphs after activation. Random 128-bit IDs; public exchange handle unrelated to internal room key. Time stored UTC ISO 8601; display IST with year and zone. Whole rupees 0–100,000, inclusive, no conversions. `joinBy < sendBy ≤ openAt`, all future on create, max 30-day room horizon. Example dates §14. Reject invalid dates and oversized input before storing.

|Item key in table (PK / SK)|Contents and readers|Access and lifecycle|
|---|---|---|
|`R#rid / STATE`|Terms, owner subject, roster epoch, revision, state, activeVersion, pins; map of seats to subject, display name, preferences, veto set, ready epoch, active/left flag, inbox flags; current edges with status/ack, secrets, pending snapshot, exit queue and private hold flags. API only.|Strong GetItem for each decision. Recompute proofs from ordered leaves. Conditional put `revision = expected` and not expired. Hard cap **128 KiB** encoded aggregate, enforce UTF-8 byte and count bounds, reserve room for emergency exit. Keep only current and one pending snapshot.|
|`U#sub / R#rid` and `U#sub / PROFILE`|Navigation pointer/role hint and disabled/session cutoff. Not an entitlement.|Query own rooms; verify state for each. Write/delete pointer transactionally with seat. Disabled subject denied even with valid token.|
|`R#rid / INV#digest`|HMAC of normalised verified email, digest of token, expiry, unused/consumed, invitation ID. No plaintext link in DB.|Lookup by room + SHA-256(token); condition on unused and unexpired. Expires at earlier of 24 h and join close. Reissue invalidates previous.|
|`R#rid / CMD#subject#key`|Action, request digest, status reference/revision, expiry. No full response, raw invitation or secret.|Create only if absent with command. 24 h dedupe, rebuild currently permitted response. A lost invite response requires revoke/reissue, not stored raw token.|
|`J#publicHandle / V#00000001`|Immutable public tuple, mode, expected signer, lease/fencing token, attempt signature(s), last valid height, signed public bytes, retry time and status; no membership. Restricted publisher and API.|Conditional insert per version. Sparse due index `DUE / nextAttempt#handle#v` for unfinished jobs, strongly recheck base row. Remove signed bytes after finality. Retain public history references to expiry only.|
|`R#rid / CASE#id`, `R#rid / AUD#id`|Minimal incident reason, restricted reporter/target refs, resolution or redacted transition type/time. No full assignment map.|Case-specific access only. Partition query for purge. Scheduled expiry index or bounded paginated scan at demo scale. No unrestricted client scan.|

[DynamoDB limits][A5]: 400 KB per item, including attribute names. [Transactions][A3] allow 100 distinct actions/4 MB, not multiple operations on the same item. Put conditions on the write itself. Typical command: check enabled profile, replace state conditionally, write command key, and optionally update a pointer, invite or job. Do not rely on the 10-minute transaction client token alone. [Strong base reads vs eventual indexes][X4]. Reject additional nonessential writes before reaching cap; do not use a size error to keep an exiting person active. An admin hold path can always set a revocation bit and fence state without enlarging private content.

```mermaid
stateDiagram-v2
  [*] --> Open
  Open --> Confirming: admission closes
  Confirming --> Confirming: roster or private edit resets readiness as needed
  Confirming --> Pending: feasible first draw saved
  Confirming --> Active: server mode only
  Pending --> Active: exact settlement and no queued exit
  Active --> Repairing: exit accepted
  Repairing --> Pending: feasible next version
  Repairing --> Active: server mode repaired
  Pending --> Repairing: sealed but withheld, exit queued
  Repairing --> Hold: lock conflict or impossible
  Pending --> Hold: conflict or integrity failure
  Hold --> Repairing: approved resolution only
  Active --> Closed: complete or explicit incomplete end
  Hold --> Closed: unresolved early end
  Closed --> Expired
  Expired --> [*]
```

**Roster rules:** closing admissions increments the epoch and invalidates preliminary ready stamps. Allow 2 hours after close for a first confirmation pass (validate against send-by at creation). After that the organiser can wait, ask the group to recheck or end incomplete, never silently drop a person. A roster change invalidates all stamps. A private wish or veto edit in Confirming clears only that author’s ready stamp. No edits after successful prepare. Host can close early only with the same consent review. If infeasible, remain Confirming with a generic prompt to all; never identify a veto that would solve it. If no consenting successor, pre-draw host exit ends the room incomplete. After draw, host departure invokes ordinary seat exit if playing; an otherwise valid exchange can finish automatically. No deputy-management UI in P0.

Independent edge lifecycle: `unseen → opened → acknowledged → reserved → bought → sent → received`; allow reserved → sent for handmade. Incoming receipt updates only that edge’s received flag. Reserved and later are hard locks, including received. Changed edges reset. Unchanged paid edges retain status; acknowledgement of a **new version** is distinct from gift status. Never roll back paid progress. Expiry overrides every room state.

## 11. Contracts

### 11.1 Auth and protocol

`/v1` HTTPS JSON. Public allowlist only health and sanitised theme catalogue. Cognito public client redirects to exact callback with PKCE S256, random state and nonce; validate via maintained OIDC client, strip callback query, no tokens in URLs after exchange. Short-lived access token (~10 min) in memory, no offline access; session-only PKCE state cleared promptly. Sign out locally and at provider, revoke refresh if issued, enforce server-side subject cutoff for compromised sessions. Managed login cookie lifetime can outlast the SPA; require fresh authentication for deletion or security recovery. Never roll your own OTP.

[Gateway JWT checks][A9] for issuer, client audience/`client_id`, expiry and `openid` scope; Lambda additionally requires `token_use=access`, intended client, valid subject, profile enabled and current role. At acceptance read [Cognito userInfo][A19] server-side using the access token, require matching `sub` and explicitly verified email (`true` or literal `"true"`, not general truthiness). No ID-token-only API, no caller-supplied roles. Match case policy to a case-insensitive pool, trim and lowercase consistently; no stripping dots or plus tags. Email is not the primary key. A verified sign-in is not proof of a unique human.

- Mutations carry `Idempotency-Key` random UUID plus `If-Match` room revision when known; scoped to subject+room+operation, compare normalised validated request digest. Version-sensitive actions require `{version, assignmentId}` from the current private view. Creation uses subject-scoped key; invite redemption uses token condition and server-side CAS. Exit retries reread current locks and intent; never overwrite a more recent purchase.
- Return `200/201` only on durable success, `202 {operationId, phase, pollAfterMs}` pending. Envelope `{data,revision,activeVersion,serverTime}` or `{error:{code,action,retryAfterMs?},requestId}`. `400` schema, `401` sign in, `403` invalid role, `404` unavailable object/nonmember, `409` stale, already locked, reused key or paused, `410` expired for authorised viewer, `422` generic infeasible, `429` slow down, `503` retry same key. Never reveal a forbidden partner, candidate count or failed condition values. CAS conflicts refetch and require user confirmation for spending. All dynamic responses `private, no-store`.

### 11.2 API surface and release scope

`r` means `/v1/rooms/{rid}`. All endpoints enforce §18 even if UI hides the button. Strict schemas reject unknown fields and client-specified giver IDs. IDs are opaque, not sequential fixture numbers.

|Method and path|Caller and input|Result / invariant|
|---|---|---|
|GET `/v1/me/rooms`; GET `r`|Self; current member or non-playing owner|Own summaries; role-specific `RoomVM`, only permitted roster, own wish draft and notices. No recipient until explicit reveal.|
|POST `/v1/rooms`|Verified creator: title ≤60 chars, budget, deadlines, plays, giftMode, settlement|201 owner link, terms, pins, revision; no implicit invitation for others.|
|POST `r/invites`; DELETE `r/invites/{id}`|Owner, email for create|One-time copy URL with **fragment** token, or revoke unused. Strip fragment immediately, keep token transient, revisit original link after auth if needed. Never send it to provider.|
|POST `r/preview`; POST `r/join`|Verified invitee: token in body, then token + alias ≤32 chars, terms digest, consent|Bound preview only; join consumes invitation. Reject duplicate subject, duplicate alias, stale offer, capacity and deadline races.|
|PUT `r/me/card`; POST `r/me/ready`|Seat: up to 3 × 100-char plain fields, `avoidSeatIds[]`, rosterEpoch; then epoch + consent|Own save, ready stamp. No arbitrary HTML, file, email, phone or URL fields. No reflecting private vetoes to peers.|
|POST `r/freeze`; POST `r/draw`|Owner: expected epoch; confirmed roster for draw|Close admissions; unique initial result or neutral readiness/constraint message. No redraw route.|
|GET `r/status`; POST `r/me/open`|Member: expected active version for open|Non-secret phase/notice; own `AssignmentVM` on deliberate open only. No full-map endpoint, including debug.|
|GET `r/me/receipt`; POST `r/me/ack`|Current giver: version and current assignment reference as applicable|Witness for own current edge; acknowledge active version. Old versions not retrievable through private API.|
|POST `r/me/reserve`, `/bought`, `/sent` (same `r/me` prefix)|Giver: version, assignmentId, ordered status|Only current acknowledged active edge; server also checks settlement state. Duplicate transition safe; lock never silently expires.|
|POST `r/me/received`|Receiver: version and opaque incoming reference, no giver ID|Self-report only after marked sent. Never return the upstream seat.|
|POST `r/me/leave`; POST `r/close`|Self: confirmation, any untracked purchase; host: end reason and explicit incomplete confirmation|Revoke first; 202 repair or hold. No force-delete of obligations. Auto-close when all received.|
|POST `r/reports`; DELETE `/v1/me`|Member: reason enum and content ref; fresh login for delete|Case ID or disabled account + purge request. Accept incident report during hold; no report details in normal projection.|
|GET `/v1/themes` (P1); POST `r/pilot-join`, `r/prompt`, `r/postcard`, `r/block` (P2)|Public safe metadata; approved user: policy version, enum IDs, block target alias ref|Server issues alias and one card/edge. Poll room for allowed prompts and incoming card. No public member list.|
|GET `/v1/mod/cases`; POST `/v1/mod/cases/{id}/action` (P2)|Assigned steward only: hide, suspend, resolve + reason|Restricted evidence and auditable result. Suspending a participant invokes the same exit gate.|

### 11.3 UI and service handoff

D2 publishes the following **shape**, fixtures and one schema version before wiring. D1 can use these examples immediately. Use tagged unions so forbidden data is absent, not hidden by CSS. No secret props on `waiting`, `pending`, `hold`, `stale` or `withdrawn`.

```text
RoomVM = {id,title,phase,revision,epoch,activeVersion,budgetINR,joinBy,sendBy,openAt,
          mode,can[],self:{seat,ready,notice},summary:{active,ready},pins?}
HostVM = RoomVM + {readiness?:[{seat,display,ready}],unusedInvites?:[{id,expiresAt}]}
AssignmentVM = {kind:'open',version,assignmentId,recipient:{seat,display,wish[]},
                progress,needsAck,verification,can[]} OR {kind:'sealed|paused|stale|gone',action}
Verification = serverOnly | checking | included | unavailable | historical | mismatch
View = {screen,room?,letter?,busyAction?,fieldErrors?,notice?,onIntent(intent)}
Intent = create | accept | saveCard | ready | freeze | draw | open | hide | check | ack |
         reserve | bought | sent | received | leave | close | report | retry | signOut
Solver(input, randomBelow) → impossible | privacyHold | {edges,cost,optimalCount}
Commit(edges,pins,version) → {root,witnessBySeat}; Publish(publicJob) → pending | final | conflict
Verify(pins,mySeat,expectedVersion,receipt,publicRecord) → Verification
```

Fixtures: `empty`, `wrongInbox`, `ready9of10`, `forced`, `sealing1`, `8open5`, `2locked8`, `left4`, `settling2`, `8stale1`, `8open7`, `unchangedLocked2`, `badProof`, `rpcDown`, `hold`, `closed`, `preview`, `blocked`. Separate **per-view** JSON fixtures with fictional room aliases only. Never ship server fixtures or the joint assignment table in the browser. D2 translates UI intents, aborts in-flight responses on revision/session changes and discards older responses. D1 has no token or fetch responsibility.

**Event contract:** in the same CAS as a transition write latest per-seat notice `{id:random,type,version,createdAt,requiresAck}`; derive authenticated copy from current state. `READY`, `CHECK_AGAIN`, `UNCHANGED`, `HOLD`, `SENT`, `CLOSED`, `REPORT_RECEIVED`. No names in event payloads or network push. Critical changed notice persists until acknowledgement, not overwritten by a lesser event. Delivery at least once by polling with ID deduplication. Job `{schema:1,handle,v,root,prev,network,publisher,mode,attempt,leaseUntil,nextAt}` is distinct from a private notice. No public participant event. A failed reminder never invalidates a draw.

## 12. Draw mathematics

**Definitions and input.** Stable ascending byte order of random seat IDs `g[0..n−1]`; duplicate IDs rejected. A permutation is a directed cycle cover. A [derangement][B5] forbids length-one cycles, not all cycles. Rows = givers, columns = recipients, integer bitset `allowed[i]`. Remove self and both directions of any personal pair veto; do not store why. Prior year and household can be expressed manually as vetoes, not automatic imports. Reciprocal pairs allowed. No compatibility weighting. Confirm all ready, validate indices, row/column nonempty, distinct legal locks and size. Necessary degrees alone miss Hall violations. DP zero is a complete infeasibility test.

|Approach|What it gives|Decision|
|---|---|---|
|Shuffle/reject; greedy pick or random augmenting paths|Uniform independent permutations conditioned on acceptance are uniform, but acceptance can be tiny or zero. Greedy choices can dead-end or bias results.|Neither on critical path. A single shuffled ring samples only single cycles.|
|[Hopcroft–Karp][L10]|Maximum bipartite matching in O((V+E)√V); size n proves feasibility.|Good large-room feasibility, no uniformity or minimum-change objective.|
|[Linear assignment][B1], [Hungarian][B4]|Dense O(n³) minimum weight bijection, with proven forbidden-edge handling.|Excellent large-room repair. Off-the-shelf solution need not sample equally among ties.|
|[Min-cost flow][B2] or [constraint solver][B12]|Unit capacities encode the same assignment; flow adds capacities, CP can encode `xij+xji≤1` or a circuit.|More general, unnecessary deployment and solver overhead now. Single-cycle existence under arbitrary exclusions includes Hamiltonian cycle.|
|Subset DP with exact completion counts|Both existence and exact conditional sampling, and minimum-change multiplicity with one recurrence.|Choose for small bounded rooms. Do not promise the same distribution for a future scalable mode.|

**Initial algorithm.** `S` = bitmask of recipients remaining; next giver index `i=n−popcount(S)`. `C(0)=1`. `C(S)=Σ C(S without j)` over allowed bits j in S. Cache by mask. If zero, disclose only “These rules don’t allow a full exchange.” Otherwise draw an integer uniformly in `[0,C(S))` using [Node crypto.randomInt][B8], iterate in canonical order, subtract each child’s count until the selected interval, recurse. Never use `%` of raw random bytes or `Math.random`. Each full leaf has probability `∏ C(child)/C(parent)=1/C(full)`. This is uniform over **complete valid assignments**, not equal marginal chances per pair, not publicly proven execution. Fixed tests inject a rank only outside production.

**Bounds:** O(n·2ⁿ) transitions, O(2ⁿ) memory after masks, at n=12 at most 4,096 states, 24,576 candidate bit removals, 32 KiB Float64 counts + ~4 KiB byte costs excluding runtime. 12! = 479,001,600 is exact and below `randomInt`’s 2⁴⁸ limit. n=20 needs 1,048,576 states and 20! exceeds exact JS integer range; changing the cap requires BigInt, unbiased larger-range sampling, profiling and a different privacy budget. Reject >12, not a hidden heuristic. No-reciprocal rules depend on history not in this mask; reject unsupported flags, do not pretend deleting both directions is the same rule.

**Privacy check.** For an initial draw, detect unavoidable edges by removing each edge of one feasible witness in turn and testing existence. Any globally forced edge must be in that witness. If one exists, pause before publication and offer another friend or voluntary review; never say whose constraint. This graph-level check does not select among draws. Example of subtler leakage: with four seats and only opposite-pair vetoes 1–3 and 2–4, no single edge is forced globally. Yet learning 1→2 forces 3→4 because 3 can take only 2 or 4. This product does not claim to prevent that inference. At most n extra solves. Four-person minimum is a product guard, not anonymity. Three remaining after exit may be mathematically feasible but learning one edge in a three-person derangement identifies the other two: **hold below four**, including the shortest slice. Even without global forced edges, conditioning can leak. For the stronger [paper criterion][L1], fix each known edge and try omitting each other chosen edge; if no completion, inference follows. Keep this diagnostic offline for now. A selective rejection policy changes the sample space. Locks, memory, aliases and collusion make a strong anonymity promise especially untenable after revision.

## 13. Recovery

**Optimise the right quantity.** Remove departing seats on both sides. For each surviving giver i, cost of new j is 0 when `old[i]=j`, otherwise 1, even if the old recipient left. Never charge the departed giver. A protected edge incident on an exit is a mandatory hold, not a free deletion. For other locks restrict the giver to that column and prohibit all competing uses. Reject missing, duplicate, contradictory or vetoed locks. No soft penalties for forbidden edges.

For the same mask as §12 store `(best, ways)`. Empty = `(0,1)`; impossible = `(∞,0)`. For each allowed j compute `edgeCost + child.best`; take the minimum and sum `child.ways` only at that minimum. Sample only optimal branches in proportion to these counts. Induction on remaining rows proves optimality: every completion uses one first edge and a suffix of exactly that subproblem. Check the output again independently for bijection, no self, vetoes, locks and measured Hamming distance. This is uniform among minimum-cost completions under the trusted implementation, **not** a fresh uniform draw. Keep private locks out of public diagnostics; do not treat deliberate preservation as a privacy defect to be repaired by shuffling.

|When someone exits|Transition and private experience|
|---|---|
|Before draw|Remove seat, invalidate links and readiness, refresh epoch; reopen admission only under disclosed deadline, review remaining constraints. No blockchain record.|
|During initial computation|Exit advances revision, stale computation cannot commit. If already pending, follow §17.|
|After draw, before or after opening|Revoke immediately, hide all cards temporarily, recalculate; viewed names cannot be forgotten. A view is not a lock.|
|Reserved, bought, sent, received or untracked purchase reported|Incident edge → hold. Other surviving locks must be copied exactly. Privately advise cancellation/handoff where possible. No automatic unlock on time, no reassignment of sent gifts.|
|Multiple exits|CAS-add to revoked set even during repair. Solve survivors together before a pending version is saved. Later exits queue behind the immutable pending version. Minimise relative to last activated version, not a never-revealed intermediate. No guarantee of a global optimum over unknown future departures.|
|Host leaves|If playing, withdraw that seat as usual. Do not retain host access by default. Transfer scheduling only to a previously consenting deputy, otherwise administrative hold; after active draw allow automatic completion without needing a master view. No self-appointed new host.|
|Impossible or privacy hold|No shopping. Pre-draw: neutral group prompt, reopen admission if eligible, or restriction author voluntarily edits and reconfirms. Post-draw: do not add strangers or relax silently. P0 permits private resolution off-platform and ending incomplete, not an override. Future explicit release requires all impacted parties and proof no order is compromised.|
|Returning member|New invitation before freeze, new seat and readiness. No return to an active version.|
|Simultaneous reserve and leave|Both condition on current state. If reserve wins, exit retries with lock and may hold. If exit wins, reject stale reserve. Never accept version-only checks without a room revision check. If an off-platform order races, freeze on report.|

**Resilience without bias:** on an offline fixture, drop each player, count legal repair/incident lock/impossible, compute mean and maximum changes over repairable cases separately. No retry until “nice” result; selecting the most resilient draw deliberately biases the original distribution. Feasibility before locks ignores which original draw was chosen, while disruption and future locked repair depend on it. Do not publish per-seat risk or use it to pressure someone not to leave.

## 14. Ten-person laboratory

**Internal synthetic oracle only.** Not a response, admin tool, analytics event, demo graphic or production seed. Host/player 1. ₹700 including shipping. Join 18 Dec 18:00, send by 22 Dec 18:00, open 25 Dec 09:00 IST. Veto both ways for 1–7, 2–5, 3–9 and 6–10. Reciprocal gifts legal. Seeded rehearsal uses an isolated synthetic room and clearly marks its clock/fixtures.

|Giver|v1|v2|Action|
|---:|---:|---:|---|
|1|4|5|change; also host|
|2|8|8|locked|
|3|6|6|retain|
|4|7|—|exit|
|5|10|10|locked|
|6|9|9|retain|
|7|2|2|retain|
|8|5|7|change; receiving a protected gift does not lock giving|
|9|1|1|retain|
|10|3|3|retain|

**Independent Phase A result.** Ran Python standard-library exhaustive enumeration and a separate cached subset recurrence locally. Checked initial bijection and exclusions. Fix 2→8 and 5→10. Enumerate permutations of `[1,2,3,5,6,7,9]` against free rows `[1,3,6,7,8,9,10]`. Filter `i≠j` and unordered vetoes, count differing survivor rows. **7! = 5,040 candidates, 1,016 valid**. Histogram `changes:count` = `0:0, 1:0, 2:4, 3:16, 4:74, 5:210, 6:378, 7:334`. DP independently returned `(1016,2,4)` and **542,480** unconstrained-by-lock legal initial draws for this veto graph.

Why optimal: 1 must change because 4 left. If only 1 changed, the sole uncovered recipient is 7, prohibited for 1. Two suffice. All optima, expressed as changed rows only: `{1→3,10→7}`, `{1→5,8→7}`, `{1→6,3→7}`, `{1→9,6→7}`. The required example is **one** tie. Never hard-code it into a real draw. For deterministic playback choose its rank via a test-only harness, never an API flag.

**Single-exit study actually run:** before locks all ten repairable; withdrawing 3,4,6,8 needs two changes, the rest one, mean 1.4, worst 2. With locks, exits 2,5,8,10 touch a protected edge and must pause. Exits 1,7,9 cost one; 3,4,6 cost two. Six safely repairable, conditional mean 1.5, worst 2. These are fixture results, not population rates.

**Layer walkthrough:** 4 confirms no order and exits. API atomically revokes 4, removes the navigation pointer, increments revision, freezes spend. Solver reads surviving seats and locks, produces the selected optimum. Monolith stores pending v2, fresh secrets, root and prev=v1 root plus job atomically. Publisher signs and settles only that tuple. During wait, 8’s v1 purchase fails. Finality and exact record verified → CAS exposes v2, changes flags for 1 and 8 only, retains both protected edges and replaces all nine witnesses. Host sees “9 active · draw updated”, no switch list. 1 separately opens 5 as a player. 8 sees 7, not 5, and must check/acknowledge; 2 can verify the same recipient. Seven unchanged letters update quietly. Old receipt still authentic to v1 but not current. Failure leaves a recoverable pending/hold state, never a second random result. The group never sees these rows together.

## 15. Commitments and browser checks

**What is independently checkable?** Given a separately trusted publisher, room handle and member binding, a participant can recompute whether a private tuple was in a specific publicly recorded root. An app telling the user “verified” is not itself independent evidence. Ship a small separately runnable verifier using the same published byte specification and vectors. Let a user inspect a receipt locally in that verifier; never upload a receipt to an explorer or public paste. Warn before exporting anything. An independently obtained client and RPC reduce reliance on the app origin, not on the initial identity binding.

**Codec `SLEDGE1`, normative.** H = SHA-256 over concatenated raw bytes. Integers unsigned big-endian. `tag` = 7 ASCII bytes `SLEDGE1`. Handle, giver and receiver = three 16-byte opaque random identifiers. Map seat IDs to agreed display identities in the frozen roster independently of the receipt. Bind authenticated self to own seat; cache only non-secret public pins or an optional private local copy under user control. Do not hash names or low-entropy emails. Display names, wishes, locks and exclusion compliance are **not** attested.

```text
leaf      = H(0x00 || tag || handle || u32(version) || giver || receiver || salt32)
parent    = H(0x01 || left32 || right32)
pad(k)    = H(0x02 || tag || handle || u32(version) || u8(k))
record    = SLEDGE1:<handleHex32>:<versionHex8>:<previousRootHex64>:<rootHex64>
```

- Sample a new **32 random bytes** per edge per version using OS-backed CSPRNG. Never reuse for unchanged recipients. The secret prevents enumeration from a small known roster; leaked proofs can be shared. Hiding depends on unpredictable salts, binding on hash security and unambiguous encoding ([commitments][B13]).
- Sort real leaves by unsigned giver bytes, positions 0…n−1. Pad to 16 with `pad(k)` using the absolute zero-based position. Four levels, no sorting sibling pairs or odd-node duplication. Fixed proof length avoids an explicit public count. This is a custom padded tree inspired by [RFC 9162 domain separation][B6], **not** RFC wire compatibility. Each proof carries four hashes (128 bytes), index and opening. Reject noncanonical base64url without padding for private byte fields, non-lowercase hex in the public record, incorrect lengths, overflow, extra fields and indices outside the real roster. Version 1 has zero predecessor, no version 0. Never hash stringified JS objects.
- Private witness `{format,handle,version,giver,receiver,salt,index,siblings[4],root,previousRoot,mode,signature}`. Load independently expected network genesis hash, mode, program, publisher, room handle, self seat and current version; compare before hashing. For each level d, bit d of index selects whether sibling is left. Verify recipient ID matches the displayed frozen seat and the expected index maps to the giver. Compute with [Web Crypto][B7] under HTTPS or localhost. Do not trust a signature, RPC endpoint, public key, name or program ID solely because it came in the receipt.
- Browser retrieves finalised evidence from a pinned network via a separately configured read-only RPC, never forwarding private bytes. Compare exact root, version, predecessor if known and authority (§16). Reject conflicting local observations. A version learned solely from Sledge cannot prove global freshness for Memo. A first visit on another device needs a trusted invitation/pin or an explicit “server-provided identity” caveat. The app can lie about who owns a seat. A compromised bundle can also fake a result.
- Display **“Included in draw 2”**, not “fair” or “gift guaranteed”. Historical match → label the old version, show no buy control. Unknown/network down → “Still checking”, retry and keep spending disabled in anchored UI. Mismatch → hide name, flag incident and disable purchase. Backend checks its own verified publication, not an untrusted `verified:true`. Browser check is user protection, not proof a malicious client verified. Server-only rooms say “No public receipt for this exchange”.

**Independent reproducible experiment (ran in Phase A).** With §14 rows sorted numerically, encode each number and handle 99 as u128 big-endian. Test-only salt = `H(u8(version) || u8(giver))`. Same codec above. Local Python `hashlib` produced:

```text
v1 d212c6c209cffbb72de0c0fab6a922935a77a367bfdf013ff39553a5f184e11d
v2 e3cae0b8f97b67be3f6cef79e2cfb1fe3615993195a55009708e391f17f1c1b0
```

19/19 paths recomputed their roots; changing each recipient to its number + 1 failed in 19/19 checks. All ten old proofs failed comparison with v2. Deterministic test salts **must never be used for live rooms**. These are new vectors, not the guide’s shortened hashes. No signatures, browser execution, identity binding or chain finality tested by this experiment.

## 16. Solana and trust

**Decision:** L1 is the first competition target. We reverse the preference for L2 as a hard requirement. The guide’s Memo-first order is justified: a custom program adds deployment funding, toolchain, upgrade authority, account decoding, concurrency tests and audit effort but still trusts the same operator to draw correctly. A P0 release remains usable when Devnet fails. Each room chooses one mode before joining. No automatic migration to a weaker mode mid-exchange.

### L1 publication protocol

Devnet only, low-balance dedicated server publisher as fee payer and required transaction signer. No participant wallet, token, seed or payment. A general relayer such as [Kora](https://solana.com/docs/tools/kora/getting-started) helps sponsor user-signed transactions; here nobody needs to submit one. Do not accept arbitrary bytes to sign. A job supplies a typed public tuple; build one top-level [Memo instruction][S3] with the publisher as required signer account. Pin `MemoSq4gqABAXKb96qnH8TysNcWxMyWCqXgDLGmfcHr`. ASCII record exactly as §15; restrict other instructions to reviewed compute-budget settings if needed. No hashes of participant activity, instruction extras, personal seeds, wallet identifiers of friends or user text. The **publisher**, root, opaque handle, predecessor, version, fees, timing and retries are public and linkable.

Use Kit with an explicitly supported message format (prefer v1 when RPC, tooling and verifier support it; for a single small Memo fall back to v0 consistently, set `maxSupportedTransactionVersion` accordingly). Fetch recent blockhash plus last valid block height, simulate and check fees; protect and journal signed attempt before broadcast. A returned signature is not confirmation. Poll [signature statuses][S26] with history search when needed; require successful finality and fetch [the transaction][S18] at `finalized`. Verify configured cluster genesis, requested signature equals returned transaction ID, valid signature on exact message, expected publisher a **required signer**, expected program/instruction/account, exact canonical memo, `meta.err == null` with non-null metadata and matching root. Do not accept log substrings or explorer screenshots. Null or unsupported transaction ≠ failed. A malicious RPC can lie about inclusion/finality; trust a selected provider or compare independent providers. This is not a light client. [Devnet can reset][S16] and public RPCs have limits. No mainnet or archival promise.

### L2 design if authorised later

Rust + Anchor. A [PDA][X6] is a deterministic address; the deriving program can authorise actions for it through runtime signing, not with a secret it owns. [Account data][S27] is readable. Use **one head and one immutable record per version** if historical checks are promised. Head-only is cheaper but loses convenient history; events are indexer-dependent and can be pruned. All accounts owned by the pinned program. No close/reinitialise instruction. Fixed seeds below; `handle` random, never a stable user ID.

|Account|Seeds and payload (Borsh, fixed sizes, default 8-byte discriminator)|
|---|---|
|Head|`[b"sledge", authority_pubkey, handle16]`; schema u8, bump u8, handle16, authority32, version u32, root32, status u8 = **95 bytes** including discriminator. Pin authority at join; another signer creates a different, invalid-for-this-room address.|
|Record|`[b"revision", head_pubkey, version_u32_le]`; bump u8, head32, version u32, prev32, root32 = **109 bytes** including discriminator. PDA seed/Borsh integer little-endian is separate from the hash codec.|

`initialize(handle,root)` uses `init`, payer and authority signer, canonical bumps, authorised deployment publisher, nonzero root, v1 record with zero prev and open head in one instruction. `advance(expectedVersion,prev,newRoot)` requires writable canonical open head, `has_one`/signer checks, current version/root equality, checked +1, fresh record, different nonzero root; atomically move head. `finalize(expectedVersion,root)` closes updates only, not the account. No arbitrary update, reset or signer rotation in weekend design. On duplicate reconcile identical immutable record; otherwise fail closed. Client rederives addresses, checks owner, discriminator, length, fields, seeds, [constraints][S8], finalised account reads and matching head for currentness. Check [allocation][Q7] against generated schema; no unchecked client offsets. Use [verifiable builds][X7]. A retained upgrade authority could replace the rules. Disclose it; separate from publisher and review custody. No irreversible authority changes under this plan. Compromised publisher can still append a dishonest next root. Halt and notify; do not transparently switch authority.

**Promotion gate:** by Fri 18 Dec 12:00 IST D4 must have a separate authorised toolchain, clean local initialise/advance/conflict tests, credible time remaining and a different owner covering L1. Otherwise skip L2. [Anchor installation][S15] and client compatibility matter. Follow repository policy: after **every** Anchor/Pinocchio Rust edit run Solana MCP `program_autofixer`, address findings and rerun until clean; unavailable means blocked. No on-chain deployment, transfers or signing without an explicit separate transaction authorisation and simulation.

### Guarantees under distinct assumptions

|Property|L0 backend|L1 Memo|L2 registry|L3 validity proof / L4 distributed computation|
|---|---|---|---|---|
|Integrity, inclusion|Trust database|Salted witness binds tuple to **one** signed root|Same plus program-enforced head/order per pinned address|ZK can prove a specified circuit relation; MPC alone need not publish a proof.|
|Authenticity, non-repudiation|Account/session logs|Key signed a message, not proof of a person or participant consent|Signer and account constraints, subject to upgrade trust|Depends on input attestations and corrupt-party model. No legal non-repudiation asserted.|
|Confidentiality|Server sees everything|Same; public hides openings under assumptions, metadata leaks|Same; accounts are not secret|ZK can hide witnesses from verifiers, not necessarily prover; MPC may hide inputs below a corruption threshold.|
|Freshness, forks|Server controls view|Signed conflicting versions possible; prior-root link aids comparison, not prevention|Unique sequential accepted head under pinned program/authority; alternate rooms still possible|Independent of validity or distributed computation alone.|
|Validity, fairness, randomness|Trust solver and input|Same|Same|Prove constraints only if circuit binds actual inputs. Uniformity needs extra entropy, execution and anti-abort design.|
|Availability, decentralisation|Operator|Public anchor, central matching and private delivery|Distributed registry, still central access, signer and matching|MPC changes trust/availability; missing parties can still abort.|
|Delivery|Self-report|No extra proof|No extra proof|No cryptographic scheme here proves a physical parcel arrived.|

These levels are not a ladder of automatic security. Commit-reveal can bind entropy before combination but the last revealer can withhold, and public entropy plus reconstructible constraints can reproduce names. A [VRF][B14] authenticates a function result; a [beacon][B9] supplies public randomness. Neither prevents an operator choosing inputs, room IDs or retries. Keep private randomness now. [ZK and MPC][L9] require a defined relation, authenticated roster/exclusions, setup, leakage and abort analysis. [Nitro Enclaves][B11] isolate computation on EC2 with attestation, not proof of correct inputs; this is not a Lambda configuration switch.

**What gets settled:** private consent to disclosed minimal repairs at join, signed-in withdrawal, server audit and consent for exceptions. Publish only the initial root and revised roots; L2 may freeze the head at close. Acknowledgement, shopping, sending, delivery and complaints remain off-chain. No public graph or per-participant signatures. Requiring unanimous wallet signatures for routine repair gives the departing player a veto and links users. No operator or host may silently relax a restriction or purchase lock. Technical enforcement against a malicious server is outside L1/L2.

## 17. Failure handling

**Invariant:** one active pointer per room; no reads of a pending assignment; no money instruction during repair; at most one intended tuple per `(handle,v)`. No cross-system atomic transaction exists. Implement a durable job and reconciliation rather than holding an HTTP request through finality. Never regenerate a stored commitment on retry.

|Failure or race|Authoritative recovery|User state|
|---|---|---|
|Two draws or retries|State CAS + unique job key + command ledger; loser reads winner or 409. No seed supplied by host. No “try again for different names”.|Sealing / refresh.|
|DB fails before prepare|No job, no signing. On ambiguous timeout read command then state before retry.|Retry same key.|
|DB committed, wake lost or RPC down|Due index plus minute sweep. Claim conditional lease, fencing counter and expiry; exponential backoff with jitter (5/15/45/120 s, then slower).|“Sealing; don’t shop yet.” After 10 min alert steward/operator.|
|Network accepts, worker times out or restarts|Read journal, check every saved signature and exact finalised record. Same signed bytes while valid. After block-height expiry and history check, sign only same tuple. Identical duplicate Memos possible, not exactly-once publication.|Keep pending until evidence exists.|
|Conflict, signer mismatch, unexpected chain head|Freeze, restrict publisher, independently inspect; do not choose most convenient outcome. A stale lease holder cannot write new status.|Integrity hold.|
|Chain final, activation fails|Job terminal success is durable. API reconciliation on scheduled invocation or status read verifies tuple and CAS against current pending reference; no second draw.|Refresh after recovery.|
|Withdrawal during publication|Record revoked seat and queue exit immediately. Complete the already journalled version but **do not expose it**; advance public predecessor, then solve next version against last visible obligations. If no version ever visible use a fresh uniform solve on survivors. Hold if needed.|No private access for leaver; remaining members wait through possible skipped version.|
|Reserve vs withdrawal / stale tab|§13 CAS winner; hide stale content on focus, require fresh ack and revision. Historical proof has no write privilege.|Reopen, never automatic purchase retry.|
|Finalised tx unavailable, provider throttles, Devnet resets|Retry with alternate trusted same-network RPC, respect 429. Do not assert a reset from one null response. If history lost, mark evidence unavailable, halt new anchored spending; archival screenshots do not restore finality. Existing locks stay. Use separate server-mode demonstration, not silent downgrade.|Still checking / public evidence unavailable.|
|Notice not delivered|Read current flags and version on every resume; repeat idempotent notice until ack. No reliance on email.|Dashboard is authoritative.|
|Abandoned hold or expiry|No further auto-repairs on integrity hold. Stop jobs after expiry; reconcile outstanding public attempts without private reactivation. Delete per policy.|Ended incomplete / expired.|

Lease owner writes only with current fencing token. Bound attempt history; stop for manual review after repeated expiry, no unbounded rebroadcast. Pending age, not a timer alone, drives intervention. Scheduled API recovery must also resume `Repairing` after a crash between revoke and solve; track `nextActionAt` on affected state items and recheck strongly. Exact ordering: terminal job plus immutable pending tuple → conditional activation against revision and empty exit queue, or withheld transition → next solve. Never roll back a settled version number.

## 18. Threat model and visibility

**Assets:** identities, pairings, wishes, vetoes, order state, bearer tokens, salts, signer and reputation. Trust operator and deployed code to compute and authorise correctly, AWS account/IdP to enforce configured boundaries, browser not compromised and selected RPC for chain status. Adversaries include outsiders, insiders, curious hosts, colluding friends, fake accounts and an observer comparing public timestamps. No end-to-end encryption, no guaranteed anonymity against the platform and no delivery insurance.

### Visibility by maximum normal role

`Own` = only the viewer’s records; `case` = minimum necessary report; `priv` = technically accessible to authorised operators through audited break-glass, not a product screen. An overlapping role gets only its independent permissions. Public blockchain data is observable by any role who finds it.

|Data|Visitor|Participant|Assigned giver|Recipient|Host|Moderator|Backend/operator|Chain observer|
|---|---|---|---|---|---|---|---|---|
|Safe public theme metadata|yes|yes|yes|yes|yes|yes|yes|not published|
|Private room terms and roster|no|room aliases|same|same|aliases, readiness|pilot aliases only|priv|no|
|Email / login subject|no|own|own|own|addresses they invited already known; no directory|no|IdP/API as needed|no|
|Wish and preferences|no|own|current recipient|own|own if playing|reported excerpt only|priv|no|
|Veto authors/targets|no|own|own|own|own only|no|priv|no|
|Outgoing edge and witness|no|own when current|own|never incoming giver|own if playing|no|priv|root only|
|Purchase, dispatch, receipt|no|own|own edge|incoming sent status|summary only|case|priv|no|
|Complaints, account mapping|no|own status|own status|own status|no|case only|priv|no|
|Public tuple, publisher, time|public|public|public|public|public|public|public|yes|
|Address, phone, payment, GPS|not collected|—|—|—|—|—|—|—|

### Controls and residual risk

|Attack or loss|Mandatory controls|What remains|
|---|---|---|
|Forwarding, guessing, replay, duplicate joins|Random invite token in fragment, digest storage, email binding, short expiry, single-use conditional join, subject uniqueness. Verify at point of use, never on GET link preview.|Leaked inbox, aliases and multiple real accounts remain possible.|
|Impersonation or stale session|PKCE, HTTPS, issuer/client/expiry/scope/subject checks, exact redirect/origin allowlists, no persistent bearer storage, cutoff and disabled profile, short access lifetime. [OAuth guidance][R2].|Stolen device or XSS can act until revoked. Provider sign-out alone is not local JWT invalidation.|
|Malicious host, curious participant, ID guessing|[Deny by default][B17]. Verify membership, role, current edge and lifecycle on every read/write. No public admin endpoint, roster download, previous-name lookup, private data in CSS or generic serializers. No host kick/redraw after acceptance.|Host can invite sockpuppets, deny scheduling or create another room. Collusion and small-group deduction persist.|
|Order race, replay, repeated drawing|Immutable pending tuple, request digest, monotone versions, conditional writes, neutral infeasible responses, rate-limit repeated attempts. No logs of randomness or veto graph.|Server itself can choose a different draw before publication.|
|Database theft, privileged staff or compromised API|TLS; [DynamoDB encryption at rest][A16]; no browser AWS credentials, least-privilege roles, separate publisher and parameter paths, no routine raw table viewing, audit control-plane access. Delete quickly.|At-rest keys do not protect legitimate reads by a compromised role. Operator can see plaintext and malicious API can request dishonest commitments.|
|Compromised publisher or upgrade key|Only publisher role reads isolated test signer; validate typed job and fixed destination; cap fees/attempts. No plaintext repo, CLI history, build variables or shared wallets. Separate upgrade custody. Pause on anomalies.|Valid attacker signatures possible; rotation cannot retract history.|
|Chain correlation|Opaque random handle, fresh salts, pooled service signer, no public participant actions or reason codes. No addresses, name hashes or invites in seeds, accounts, logs, memo or events.|Timing, version linkage, observer knowledge and RPC IP queries can link rooms. Delay/batch only after measuring UX.|
|Wishlist leakage, cache or logs|Plain text escaped on output; restrict lengths and personal contact strings. CSP self-only scripts, restricted connect origins, no third-party analytics, `frame-ancestors 'none'`, `Referrer-Policy: no-referrer`, HTTPS/HSTS. [No-store][R1], no SW/API cache. Clear secret DOM/state on hide, logout and history restoration.|Screenshots, copied data, past views, physical labels and inference cannot be revoked.|
|Spam, harassment, malicious content and reports|§19 preset pilot, per-subject quotas and cooldowns, no external renders, report/block, no automatic conviction by count. Sensitive actions require fresh state.|Distributed abuse still possible; pilot must have named operator.|
|Non-fulfilment and address disclosure|Explicit terms, charge nothing, self-report and flag, no repayment or address collection. No stranger delivery or gift codes.|A platform cannot force a friend to perform or stop external doxxing.|

**Operational defaults:** Gateway throttle targets plus conditional counters per subject/route and pseudonymous short-lived IP bucket where available. Start 5 invite redemption attempts/10 min, 12 active invitations/room, 3 rooms/account/day, 5 reports/hour with safety escalation fallback, 10 board actions/hour. Gateway limits are [best effort][D5]. Managed OTP quotas belong to Cognito, not these counters. Avoid account enumeration; block repeated abuse, return `Retry-After`. Structured logs allow only request ID, action class, latency, coarse error and outcome; disable body tracing, SDK debug, full tokens, source query, base64 payload dumps, stack details and case text. [OWASP logging][B18]. Review redaction and alarm on denied spikes, oldest job, failures and throttles. No viewer identifier in public evidence.

**Retention proposal (review before real users):** verify purpose, terms and audience at acceptance; optional pilot separate consent. Instant denial on exit, suspension, expiry or deletion. Purge unused invites at expiry, idempotency entries after 24 h, app logs 7 days, private content and witnesses within 7 days of closure or by open date + 14 days, whichever first. Delete replaced witnesses at activation. On account deletion disable now, start exit/hold for each membership, remove identifying content and links within 24 h, delete IdP account through authorised process; keep minimal opaque unresolved lock tombstones to prevent unsafe repair. Reports only if necessary, separate restricted store, proposed maximum 30 days subject to lawful requirements. Scheduled explicit deletion plus [TTL backstop][A4] (may lag days); expiry checks on reads regardless. Document backup restoration re-deletion, provider retention and immutable public metadata. No claim of legal compliance: review applicable Indian data, child safety, incident and retention duties before any non-test rollout.

**Incident:** disable affected flow/issuer, revoke sessions and leases, preserve minimum safe evidence, investigate account and region with authorised staff, rotate affected credentials, compare public signatures, notify affected users through approved channels and meet applicable reporting duties. Do not reactivate until reconciled and reviewed. Confidential incidents never go in a public issue with personal details.

## 19. Public safety

Discovery is a meaningful answer to isolation, but a public catalogue is not permission to pair unknown addresses. Start with real, safe metadata or conspicuously labelled examples. Pilot only for an allowlisted adult group with a named, available steward, affirmative rules and separate consent. Self-declaration alone is weak; no public enrolment based on a checkbox. Do not copy student documents. No cities, exact location, employer, school, real profile, search by person, free-text handle, image or contact information. Room-random aliases sampled without replacement, e.g. Cinnamon Ghost and Frosted Penguin. Same alias across sessions in that room, no global handle or public account mapping.

- Before draw: approved prompt (“Books or cocoa?”) with bounded choices, cooldown and hide. No chat input disguised as moderation. Tagged interests are for discovery, never a hidden match weight. Private veto/blocks do not explain themselves. During pilot wishlists use enums only. After draw, send one original fixed illustration + approved greeting; recipient sees “From your Santa”. No paid vouchers, money, external links, file uploads, direct replies or automatic follow.
- Block hides content immediately, prevents future contact/pairing and privately invokes safety hold if a current relationship is implicated. Report by content ID/category, no name in public stream. Steward reviews minimum evidence, can quarantine, suspend or restore, records reason and offers independent appeal. Do not reveal the reporter or use raw report volume as guilt. Threat of imminent harm → safety escalation and relevant local emergency guidance, not public confrontation. [Reporting and blocking rationale][R3], [community precedent][G24].
- No steward, no trained backup, no report access after hiding, or any free-text/private contact leak → **disable live admission**. Later mutual connections require two independent opt-ins after closure, revocable before release; never infer consent from thanks. Chat, even anonymous, leaks language, timing and identity. It requires a separate safety budget.

## 20. AWS and costs

```mermaid
flowchart TB
  Client[Browser] --> Static[Amplify Hosting static dist]
  Client --> Pool[Cognito managed login]
  Client --> Gate[API Gateway HTTP JWT]
  Gate --> API[Node 24 API Lambda]
  Clock[EventBridge minute sweep] --> API
  API -->|conditional commands| Table[(DynamoDB single region)]
  API -->|job key invocation| Pub[Optional signer Lambda]
  Pub -->|only public jobs| Table
  Pub -->|simulate and publish| Net[Solana Devnet RPC]
  API -->|invite MAC only| Params[SSM SecureString]
  Pub -->|publisher only| Params
  API --> Metrics[Redacted CloudWatch metrics]
  Pub --> Metrics
```

**Small deployment:** proposed `ap-south-1` only after account, service availability, permissions, region and cost approval. No AWS resource assumed present. [Manual Amplify deployment][D4] avoids broad GitHub permissions. One SAM stack per approved environment. 256–512 MB Lambda, API internal deadline 8 s; [HTTP API ceiling 30 s][A2]. Publisher bounded invocation, no HTTP wait for chain. Minute [Scheduler][A22] invokes a fixed maintenance path not publicly routable; scan bounded due records in tiny demo, use due index after growth. Trigger best-effort wake immediately; scheduler is safety net. Separate publisher role uses only exact job keys (`J#` leading keys, no broad Scan), its own [SecureString][A29] decrypt, network and logs. API role has required table/parameter/invoke access only, never publisher key. Limit deploy role and pass-role to stack. No attaching policies without review and Access Analyzer validation. No IAM policy generated here.

**Cost envelope**, illustrative public examples, not a quote or account check. 10 rooms × 10 people × 120 focused polls ≈12,000 reads; allow 20,000 calls overall. 20k invocations × 0.25 GB × 0.2 s ≈1,000 GB-s before retries. At [Lambda example rates][A23] ≈$0.017 compute plus $0.004 requests before allowances. If 20k strong reads at 16 KiB ≈80k read units and 2k transactional 16 KiB writes ≈64k write units before extra items, [DynamoDB example rates][A24] give ~$0.01 + ~$0.04. Full-item writes grow with size; profile actual encoded size. Excludes API calls, indexes, logs, bandwidth, hosting, scheduled jobs, auth, email, taxes and optional services. Check [API Gateway][A25], [Amplify][A26], [Cognito][A27] and current regional calculator. New eligible customers may receive **up to** $200, not a guaranteed balance ([AWS Free Tier][A12]). Check plan restrictions and avoid upgrading. No charge approval implied.

Gate: if approved, set spend alert target e.g. $5, service throttles, limited concurrency, short logs, no NAT or always-on instances. A budget alert does not cap spend. [Default Cognito mail quota][A7] lists 50/day per account with default delivery: ten people across repeated rehearsals can exhaust it. Use existing authenticated test sessions and controlled fixtures, avoid making judges request codes; test the real sign-in separately. No SES production request assumed. Test accounts are not credentials to publish. Disable scheduled retries after the event, plan export-free purge and only remove approved resources after retention review and explicit authorisation.

## 21. Repository and local runbook

**Proposed only.** Reuse the correct existing repository after ownership and provenance checks. Do not initialise a second copy. Keep the existing licence and skill notices pending review.

```text
apps/web/                 D2 routing, auth, API, reducer; D1 screens via ui
packages/ui/              D1 components, gallery, visual tests
packages/contracts/       D2 schemas, view fixtures, error codes
packages/matching/        D4 pure solver and exhaustive reference tests
packages/verification/    D4 codecs, vectors, browser and standalone verifier
services/api/             D3 commands, projection, repository; D2 auth module
services/publisher/       D4 optional isolated Devnet worker
infra/                    D3 SAM root; D2 auth fragment; D4 publisher fragment
programs/sledge/          absent unless L2 approved
tests/                    role-separated E2E, isolated synthetic seeds, race harness
docs/                     approved proposal, runbook, evidence and attribution
.github/                  minimal CI and PR guidance after permission
```

**Planned commands, not available now.** Node 24 + npm, Git, Docker-compatible runtime and SAM CLI. D2 defines root scripts. Fresh clone → `npm ci` → copy `.env.example` locally with non-secret defaults → `npm run db:local` ([DynamoDB Local][A21], bind loopback) → `npm run db:init` → `npm run seed:test` for fake identities and §14 test room → `npm run api:local` ([sam local start-api][A11]) and `npm run dev` in another terminal. D1 only needs `npm ci` and `npm run ui:gallery`. Default mode local, no cloud writes, no transaction submission. Use separate local template and loopback identity adapter with server-owned test session mapping, never a client-controlled subject header on a deployed build. `npm run check` = lint, typecheck, unit and build; `npm run test:integration` and `npm run test:e2e` separately. CLI scripts refuse cloud endpoints when seeding or resetting. No Rust prerequisite on L1. Existing agent inventory check still requires a reviewed, trusted checkout.

|Configuration inventory|Owner and placement|
|---|---|
|`VITE_API_ORIGIN`, `VITE_AUTH_DOMAIN`, `VITE_CLIENT_ID`, `VITE_CALLBACK`, `VITE_LOGOUT_URI`, `VITE_REGION`|D2 public fixed deployment parameters; no secrets in `VITE_*`.|
|`VITE_CLUSTER_GENESIS`, `VITE_RPC_READ_URL`, `VITE_PUBLISHER_PUBKEY`, `VITE_MEMO_ID`, optional `VITE_REGISTRY_ID`|D4 pinned public constants; never a private provider API key or receipt-selected endpoint.|
|`STAGE`, `TABLE_NAME`, `ALLOWED_ORIGIN`, `USER_POOL_ID`, `CLIENT_ID`, `ISSUER`, `ROOM_CAP`, `EXPIRY_DAYS`, `PILOT_ENABLED=false`, `SETTLEMENT_MODE`, `PUBLISHER_FUNCTION`|D3 API environment; validated at startup. `AWS_REGION` provided by runtime. D2 supplies auth values.|
|`INVITE_MAC_PARAM`, `SIGNER_PARAM`, `RPC_WRITE_PARAM`, `EXPECTED_GENESIS`, `PUBLISHER_PUBKEY`, `MEMO_ID`, `MAX_ATTEMPTS`, `TX_FORMAT`|Parameter **names** only for secrets; API reads MAC only, D4 publisher reads scoped signing material and private RPC configuration. Human-approved test signer, not personal wallet. No secrets in logs, CI, user messages or repo.|
|`DDB_ENDPOINT`, `FIXTURE_NAMESPACE`, `LOCAL_AUTH_MODE`, `LOCAL_CLOCK`|Local test process only. Fail deployment if present. Local credentials dummy only against loopback. Use short-lived SSO roles for approved deployment.|

## 22. Ownership

Each row has exactly one accountable person. Contributor/reviewer can test but does not edit the owner’s files without handoff. D1 is never overflow for implementation or operations.

|Owner|Primary and secondary scope|Excluded / handoff|Dependencies, blocked alternative and done signal|
|---|---|---|---|
|D1 · product UI|All screens §7, design language, content, responsive and motion, accessibility and visual regression. Secondary: judge readability and film framing **only**.|No production integration, API, token handling, state rules, matching, chain, AWS, release, recording operations or submission.|Use §11 static props now, D2 fixture pack later. If blocked, gallery edge states. Done when fixtures and integrated views are legible on phone and desktop.|
|D2 · client and identity lead|Contracts, local tooling, CI, provider configuration and API authentication adapter, browser controller, API wiring, E2E and captain submission coordination.|No CSS ownership, solver, room persistence or signing. Owns `services/api/auth` only.|D1 props, D3 endpoints, D4 verifier. If blocked, stub exact schemas and test session expiry. Done when separate sessions can run the complete exchange and no fixture auth reaches release.|
|D3 · exchange and AWS lead|API/authorisation after authentication, CAS storage, invitation and lifecycle, job creation/activation and sweeper, SAM assembly, production deployment, operations evidence.|No solver internals, credential UI, signer or film edit.|D2 principal and schema, D4 pure modules. In-memory test repository if cloud blocked. Done when race, redaction, recovery and deployed/local AWS path verified.|
|D4 · algorithm and evidence lead|Matching and repair, independent oracle, commitment library, publisher and retry journal, browser verifier and Devnet evidence. Secondary: film assembly and technical limitations.|No core infrastructure, app state, private invite handling, UI production wiring or unrestricted mainnet access.|Pure inputs §11–16, D3 job contract. If RPC blocked use offline vectors and validate P0. Done when solver oracle and negative proofs pass and any advertised chain claim has recorded evidence.|

|Component|Accountable|Interface reviewer|
|---|---|---|
|Design system, gallery, accessible screens, visual QA|D1|D2|
|Schemas, fixtures, state, navigation, error handling, CI|D2|D1 for view shape, D3 for HTTP|
|Cognito fragment, subject verification, callback and recovery|D2|D3|
|Store, commands, visibility policy, moderation enforcement, expiry|D3|D2|
|Draw, repair, witnesses, cryptographic codecs, RPC verification|D4|D3|
|Outbox creation, revocation, activation and sweep|D3|D4|
|Signing, lease journal and chain confirmation|D4|D3|
|Hosting, deploy, cost guard, AWS recording|D3|D2|
|Release E2E, final writeup and submission packet|D2|D3|
|Film edit, captions, proof footage|D4|D1 visual QA only|

## 23. Schedule and critical path

**Assumption:** approval, permissions and team availability by Thu 16:30 IST. Shift no deadlines to accommodate a late approval. Four independent developers, productive blocks Thu 16:30–19:00 & 20:00–22:30 (5 h); Fri and Sat 09:00–12:30, 13:30–17:00, 19:00–20:00 (8 h each); Sun 09:00–12:00, 13:00–15:00, 18:30–19:30 (6 h including final check). Protect 8 h sleep, food, classes, handoffs and upload time. **27 h each = 108 person-hours gross**; unassigned capacity is for debugging, review and variance, not automatic features. Sunday 15:00–18:30 is processing and contingency, not assumed coding time. If team availability is worse, cut P1 early. Recalculate actual productive blocks at approval. Time targets are IST in December 2026.

|Milestone and interval|Owner + contributors|Goal and exit test|Depends on / risk → fallback|
|---|---|---|---|
|M0 Thu 17, now–16:30|Human lead + all|Validate proposal, eligibility, tools, targets, budget and roles; permissions recorded. No execution before approval.|Unconfirmed ownership → stay local, rebase.|
|M1 Thu 16:30–19:00|D2 + all|Approved config, typed view and solver interfaces, fixture gallery, local table, small oracle. Agree public tuple and `409` now.|M0; automation slow → manual local board and no cloud.|
|M2 Thu 20:00–Fri 18 12:30|D3 + D2,D4,D1 UI|Real authenticated room or isolated local equivalent, invitations, confirmation, server-mode draw on fixtures. At noon align two role views and solve §14.|M1; mail unavailable → test principals locally. L2 decision deadline.|
|M3 Fri 13:30–20:00|D2 + D3,D4,D1 UI|First integrated private slice, second account denied first card, reserve/leave fence, oracle wired, v1 receipt vector. Cut new work until this runs.|M2; projection drift → fix contract first, no public work.|
|M4 Sat 19 09:00–12:30|D3 + D2,D4,D1 UI|Ten-person repair, unchanged reservation and locked hold on real store, ack and stale denial. Capture server-only footage now. First anchored job smoke if approved.|M3; unsafe reserve → freeze changes, all non-UI owners fix P0.|
|M5 Sat 13:30–17:00|D4 + D2,D3,D1 UI|Devnet v1/v2 and stale check, or declare server track. Rehearse with AWS evidence. **Feature freeze 17:00**.|M4; Devnet misses 15:00 checkpoint → P0 recording. No starting P2 at this point.|
|M6 Sat 19:00–20:00 and Sun 20 09:00–12:00|D3 + all within lanes|Release candidate in chosen environment, negative suite, deployment rollback and clean reproduction, draft video and writeup. **Code freeze Sun 12:00**.|M4 and chosen M5 path; hosting delay → local AWS path. Only privacy/release blockers after feature freeze.|
|M7 Sun 13:00–15:00|D4 + D2,D3,D1 visual review|Final 2:35 edit, captions, audio, disclosure, evidence and upload-ready export. Use recorded successful takes.|M6; export failure → simple single take.|
|M8 Sun 15:00–19:30|D2 + authorised captain, D3 link review|Upload/processing buffer, signed-out playback, public repo QA, submit once and save confirmation by 19:30. 4½ h emergency margin.|M7 and human authorisation; upload early, alternate connection. No new feature.|

```mermaid
flowchart LR
  OK[Approval and identity] --> C[Contract and fixtures]
  C --> U[UI gallery]
  C --> A[Auth and controller]
  C --> B[Room CAS]
  C --> M[Solver oracle]
  B --> R[Private draw and repair]
  M --> R
  A --> E[Integrated journey]
  U --> E
  R --> E
  C --> P[Proof vectors and publisher]
  P -. optional .-> V[Anchored replay]
  E --> V
  E --> T[Security and AWS evidence]
  V -. if green .-> T
  T --> F[Freeze and film]
  F --> S[Submit]
```

**Daily handoffs:** Thu D1 shell and terms / D2 contracts and starter / D3 store and room / D4 solver. Fri D1 cards and reveal / D2 sign-in and main wiring / D3 draw, purchase and exit / D4 repair and proofs. Sat D1 variants and QA / D2 version flow and replay / D3 hold, settlement and AWS evidence / D4 Devnet, negatives and rough cut. Sun D1 visual QA only / D2 signed-out release and authorised form / D3 redeploy check and metrics / D4 final film. First interface sync Thu 17:15; wire at 19:00, 22:15, then 12:15 and 16:45 daily within active blocks (Sun 11:45 and 14:45). Each check: show a running state, one blocker and exact next consumer. Escalate after 30 minutes blocked. No merge train waiting for unbuilt P2.

## 24. Implementation backlog

**Proposed local tickets only.** Hierarchy Sledge → milestone M1…M8 → epic in row → implementation ID. Columns are the ticket template: ID/title, owner (U=D1, C=D2, B=D3, V=D4), milestone, priority, active hours, epic/labels, hard predecessors, engineering objective/scope, acceptance test and explicit non-goal, normative sections. `—` = ready after M0. **Blocks** is the inverse of the predecessor column; e.g. V1 blocks V2 and B4. The numbered IDs are local keys only. No implied blockers from row order. P1 edges do not gate P0. Parallel work uses fixtures until integration gates. No P3 tickets imported.

**Shared definition of done for every row:** stated behaviour demonstrated with listed test, minimal reviewed diff or evidence artifact, no secrets or excess fields, relevant automated checks green or explicit blocked status, handoff to consumers. All UI rows are fixture-driven visual work only; every client/data/algorithm row excludes UI styling. Milestone is target completion, not permission to start late. Epics provide scope and labels; use priority field, not duplicate labels. First three for each lane are the first three rows; D1 and D4 may start from this document immediately after approval.

### D1 · presentation only

|ID and title|M / P / h|Epic · labels|Needs|Objective → acceptance test; out|§|
|---|---|---|---|---|---|
|U1 Letter kit|1 / 0 / 2|Foundation · UI,UX|—|Tokens, layout, typography, fields, dialog, notice → keyboard and contrast gallery; no app router.|7|
|U2 Welcome and return|2 / 0 / 1.5|Entry · UI|U1|01–02 with wrong inbox and retry → compare empty/return mobile views; no provider wiring.|6–7|
|U3 Host and accept|2 / 0 / 2.5|Rooms · UI|U1|03–05 terms, invite tray, audience → ₹0, invalid date, full and ready fixtures; no copying logic.|7,11|
|U4 Wish and wait|3 / 0 / 2|Rooms · UI|U1|06–07 wish, veto, ready and pause → long aliases and forced case readable; no feasibility code.|7,12|
|U5 Open the letter|3 / 0 / 3|Moment · UI,UX|U1|08–09 envelope, hide, statuses → motion off, focus, stale and server-only variants; no verifier.|7,15|
|U6 Purchase and exit|4 / 0 / 2|Repair · UI|U1|10–11 show locking, changed and hold → distinguish pending vs protected without colour; no writes.|7,13|
|U7 Festival themes|5 / 1 / 1|Discovery · UI|U1|12 three themed examples → preview cannot imply admission, empty state works; no live join.|7,19|
|U8 Safety surfaces|4 / 0 / 1.5|Safety · UX|U1|13 help, deletion, report sheet → keyboard confirmation, recovery and status; no case backend.|7,18|
|U9 Pilot cards|5 / 2 / 2|Community · UI|U7|14–15 alias, prompt, card and steward variants → blocked state has no contact field; no moderation logic.|7,19|
|U10 Responsive pass|5 / 0 / 2|Quality · UI,Testing|U2,U3,U4,U5,U6,U8|Snapshot critical states at 320/390/1440 → no overflow or clipped actions; no integration ownership.|7,25|
|U11 Accessible release|6 / 0 / 2|Quality · UX,Testing|U10|Focus, reduced motion, zoom and error language → keyboard walkthrough and screenshot evidence; no deploy.|7,25|
|U12 Film readability|7 / 0 / 1|Film · UX|U11|Check screen scale, caption placement and scene contrast → approve phone-readable frames; no editing/upload.|27|

### D2 · contracts, authentication and integration

|ID and title|M / P / h|Epic · labels|Needs|Objective → acceptance test; out|§|
|---|---|---|---|---|---|
|C1 Freeze boundaries|1 / 0 / 1|Foundation · Integration|—|Agree schemas, intents, pins and errors with owners → parse projected success and denied examples; no persistence.|11|
|C2 Mock pack|1 / 0 / 1|Foundation · Frontend|C1|Supply isolated view fixtures and fake event driver → every §11 tag renderable without AWS; no full graph.|7,11|
|C3 Local start and CI|2 / 0 / 2|Foundation · Infrastructure|—|Workspace scripts, lock, CI and example env → clean install, gallery and checks, deploy excludes test identity; no cloud writes.|21,29|
|C4 Sign-in boundary|2 / 0 / 3|Entry · Authentication|C1|Cognito config fragment, PKCE callback and API principal adapter → sign-in, wrong issuer, expiry and recovery tested; no custom OTP.|11,18|
|C5 Create and join controller|3 / 0 / 2.5|Rooms · Frontend|C2,C4|Wire invite fragment, terms, join, errors and resume → wrong email cannot join, no token in route; no design work.|6,11|
|C6 Ready and reveal controller|3 / 0 / 2|Moment · Integration|C2|Wire save, freeze, draw, polling, deliberate open → stale response discarded on hide and role switch; no matching.|9,11|
|C7 Purchase and withdrawal controller|4 / 0 / 2|Repair · Integration|C6|Wire ack, reserve, sent, received, exit, report and delete → 409 clears controls; no optimistic lock or server rules.|11,13|
|C8 First real slice|3 / 0 / 1.5|Quality · Integration|C5,C6,B4,U4,U5|Run four with separate sessions → host sees one, cross-read denied; no chain dependency.|5,25|
|C9 Attach proof results|5 / 1 / 1.5|Evidence · Frontend|C7,V5|Bind pins, check and degraded states → mismatch/old blocks action, no badge on timeout; no RPC code.|15–17|
|C10 Public preview controller|5 / 1 / 0.5|Discovery · Frontend|C2,U7|Filter public example metadata locally → no live endpoint required and no user data; no admission.|19|
|C11 Pilot integration|5 / 2 / 2.5|Community · Integration|U9,B12|Join, block, report and preset delivery → only approved test seats and steward can act; no chat.|19|
|C12 Regression journey|6 / 0 / 2|Quality · Testing|C7,C8,B6,B7,U6|Automate role contexts and replay §14 on real adapter → changed, unchanged and held flows evidenced; no live purchases.|14,25|
|C13 Reproduction and writeup|6 / 0 / 1.5|Release · Documentation|C3,C8|README, attribution, AI list, limitations, runbook → clean-reader check and no sensitive example; no unbuilt claims.|21,27|
|C14 Release desk|8 / 0 / 1|Release · Demo|C12,C13,B11,V10,U12|Check public links signed out, consent and submit exactly once by authorised captain → save confirmation; no unauthorised communication.|27,29|

### D3 · exchange and infrastructure

|ID and title|M / P / h|Epic · labels|Needs|Objective → acceptance test; out|§|
|---|---|---|---|---|---|
|B1 Local table and SAM skeleton|1 / 0 / 2|Foundation · AWS|—|Table/index/TTL, loopback seed and HTTP harness → strong read and losing CAS tested; no paid deployment.|10,20–21|
|B2 Room transaction boundary|2 / 0 / 2|Rooms · Backend|B1,C1|Principal input, create, projections, request ledger → duplicate create safe, no raw state in output; no IdP plumbing.|10–11|
|B3 Private seat lifecycle|2 / 0 / 3|Rooms · Backend,Security|B2|Email MAC, expiry, invite consume, wishes and readiness → wrong inbox, double claim and roster changes tested; no mail transport.|6,11|
|B4 Initial draw and reveal|3 / 0 / 2|Moment · Backend|B3,V1|Freeze, solver, server mode, personal view → simultaneous draws produce one active version; no master export.|9,12|
|B5 Lock and progress|3 / 0 / 2|Repair · Backend|B4|Ack, reserve, transition and close → stale and out-of-order writes denied; no payment processing.|10,13|
|B6 Exit and revision|4 / 0 / 2.5|Repair · Backend|B5,V2|Fence, revoke, queue, hold and atomic v2 → §14 and incident-lock tests pass; no unilateral unlock.|13–14,17|
|B7 Privacy and cleanup|5 / 0 / 2|Safety · Security|B3|Report, disable, revoke, purge and expiry denial → expired TTL row still denied, report access restricted; no public moderation tools.|18|
|B8 Pending bridge|5 / 1 / 2.5|Evidence · AWS|B6,V3|Save witnesses/job, sweep, verify durable result, CAS activate → crash before wake and queued exit safe; no private job payload.|9–10,17|
|B9 Assemble AWS path|4 / 0 / 2|Release · Infrastructure|B1,C4|Wire auth, scheduler, logs and static origin; authorised staging or local SAM → HTTP test, role checks, budget review; no paid upgrade.|20,26|
|B10 Adversarial review|6 / 0 / 2|Quality · Security,Testing|B6,B7,B9|Race requests, revoke, inspect projections/logs, simulate restart → no stale lock or personal logs; no unrelated systems.|17–18,25|
|B11 Release and AWS capture|6 / 0 / 1.5|Release · AWS,Demo|B10|Deploy approved candidate or local AWS fallback, record conditional transition and rollback → replay clear, identifiers masked; no raw table.|26–27|
|B12 Pilot enforcement|5 / 2 / 3.5|Community · Backend|B7,B6|Closed cohort, random alias, enum-only board, case role and block → reject unknown content and unauthorised case reads; no open signups.|19|

### D4 · solver, receipts and film

|ID and title|M / P / h|Epic · labels|Needs|Objective → acceptance test; out|§|
|---|---|---|---|---|---|
|V1 Count and draw|2 / 0 / 2.5|Engine · Matching|—|Pure masks, counts, rank sampling, initial forced check → small enumeration equality and zero-case tests; no weighting.|12|
|V2 Locked optimum|2 / 0 / 2|Engine · Matching|V1|Repair recurrence and incident detection → confirm §14 histogram and four optima by independent reference; no API.|13–14|
|V3 Tree codec|3 / 1 / 2|Evidence · Cryptography|C1|Generate witness and public tuple → both test roots match, no secret in job; no signing.|15|
|V4 Property suite|3 / 0 / 2|Quality · Matching,Testing|V2|Generated exclusions, multiple exits, corrupted locks and rank bijection → oracle agreement through small n; no resilience UI.|12–14,25|
|V5 Browser verifier|4 / 1 / 2.5|Evidence · Cryptography|V3|Web Crypto paths, identity/network checks and standalone local mode → 19 positive and all altered paths rejected; no UI wiring.|15|
|V6 Publish one Memo|4 / 1 / 2.5|Evidence · Solana|V3|Typed worker adapter, simulation, authorised Devnet attempt and exact record reader → wrong issuer/program and failed tx rejected; no user wallet.|16|
|V7 Durable settlement|5 / 1 / 2.5|Evidence · Solana|V6|Lease, signature journal, expiry and retries → timeout after submit reconciles without a new root; no activation authority.|17|
|V8 Witness rehearsal|5 / 1 / 1.5|Quality · Solana,Testing|V5,V7,B8,C9|Run both records and old proof failure → independently verified capture or explicitly cut; no simulated chain claim.|14–17|
|V9 Build rough cut|6 / 0 / 2|Film · Demo|B6,C7|Capture fixture journey and line up edit with proof slots → timed rehearsal below 160 s; no full table.|27|
|V10 Final edit|7 / 0 / 2|Film · Demo|V9,B11|Export captioned film with actual evidence → legible, no secrets, <180 s; upload only by authorised owner.|27|
|V11 Resilience study|5 / 2 / 1|Engine · Testing|V4|Offline per-exit check → match 10/10 and 6/10 cases, no production ranking.|13–14|
|V12 Registry gates|5 / 2 / 3|Registry · Solana|V3|Separate authorised prototype: local Anchor accounts and init only → seeds, duplicate and signer tests, autofixer clean; no deployment.|16|
|V13 Registry transitions|5 / 2 / 3|Registry · Solana|V12|Advance/finalise and test concurrency → wrong predecessor, replay, overflow and final updates rejected; no upgrade changes.|16|
|V14 Registry reader|5 / 2 / 3|Registry · Cryptography|V13,V5|Kit decode head/history and verify canonical accounts → wrong owner, PDA and stale head fail; no app activation.|16|
|V15 Registry rehearsal|5 / 2 / 3|Registry · Testing|V14,B8|If separately authorised, simulate then rehearse v1/v2 on approved cluster → independent evidence plus rollback to separate Memo room; no mainnet.|16–17|

### Capacity check and queue policy

|Lane|P0 tickets / h|P1 tickets / h|P2 tickets / h|Committed P0+P1 h|Reserve of 27 h|
|---|---:|---:|---:|---:|---:|
|D1|10 / 19.5|1 / 1|1 / 2|20.5|6.5 visual QA only|
|D2|11 / 19.5|2 / 2|1 / 2.5|21.5|5.5|
|D3|10 / 21|1 / 2.5|1 / 3.5|23.5|3.5|
|D4|5 / 10.5|5 / 11|5 / 13|21.5|5.5|
|Total|36 / 70.5|9 / 16.5|8 / 21|**87**|**21**|

53 proposed, 45 planned, 8 optional. P2 is a menu, not spare capacity: all tickets would exhaust the entire buffer and overload D4. Estimates assume familiar tools, substantial reuse and immediate decisions. B7 by M5 is acceptable for isolated test data only; no real participant intake before safety checks. An early pilot would require bringing B7 forward and finding **eight distributed hours before freeze**, not consuming Sunday. D3 is the tightest lane. Start B9 assembly with the principal contract, finish binding after C4. Target B6, B9 by Sat noon and B8 by Sat 15:00; V8 then has a 90-minute slot. Target C7 by Saturday morning. Integration consumers should exercise staged fixtures before real producers. V12–V15 are a lower-bound estimate and do not fit D4’s competing commitments. If blocked, use reserve for defects, not extra work. Only mark an issue ready when every hard predecessor is satisfied and the release mode is chosen.

## 25. Verification plan

**Evidence boundary:** only the Phase A mathematics, receipt vectors, colour calculations and document checks reported here were local experiments. No product, AWS integration, sign-in, moderation, browser application, race harness, Devnet write or Anchor test has been run. Existing tooling checks are not application tests. The following is a release test plan.

|Suite and owner|Data, stimulus and oracle|Method / gate|
|---|---|---|
|Solver D4|n=0,1,2,3 engine boundaries versus product 4–12; 4 unrestricted has 9 derangements; 12 cap and 13 reject. Directed synthetic Hall failure: three rows share only two recipients, other rows have choices. Empty row, duplicate seats and invalid IDs.|Vitest and exhaustive permutations through n≤8 on selected matrices; all small veto subsets at n≤4. Compare counts, every output edge and infeasibility. P0.|
|Distribution D4|Walk every rank for selected tiny matrices; each valid permutation exactly once. Compare pair frequencies to exact conditional counts, not 1/n. Inject boundary random ranks. Optional repeated-sampling diagnostic, not flaky statistical CI.|Fixed-seed `fast-check` generators and exact reference. Verify reciprocal fixtures accepted, unsupported flags rejected. If added later test `a→b` excludes `b→a` without blocking other arcs. P0.|
|Privacy D4/D3|Unique and globally forced edge, many-solution forced example, small-room inference, all-ready roster modified after consent.|Verify neutral hold, no revealing pair or count. Test that an existing lock is not relaxed by a privacy heuristic. P0.|
|Repair D4|§14 all counts and four optima; no locks, incident locks, conflicting locks, several exits, after sent, withdrawal of nonplaying host, impossible residual graph.|Exhaustive minimum vs DP cost/ways, all survivor locks retained and permutation revalidated. P0.|
|Auth and abuse D2/D3|Different subjects, same alias, wrong issuer/client/token type, expired subject, revoked seat, forwarded/expired/replayed invitation, stale callback, invalid origin, forged role, donation of receipt link.|HTTP tests through real auth when deployed; no cross-room leakage, takeover or verbose error. Test throttling, recovery, disable and expired row before TTL. P0.|
|Concurrency D3|Synchronise two draw requests, two joins for last seat, same/different request keys, same key/different body, leave vs reserve in both orders, exit during job, delayed response, lost process and duplicate scheduler.|DynamoDB Local + approved staging parity smoke; assert one winner, no lost lock, monotonically increasing revision and never two active versions. P0 plus P1 job cases.|
|Privacy projection D3|Canary name, token, salt, wish and veto markers. Inspect API JSON by role, browser network/cache, errors, logs and public payload.|Schema allowlists plus manual inspection. A hidden DOM table still fails. No PII in evidence. P0.|
|Commitments D4|Both roots §15; alter every field one at a time, sibling order, index, version, direction, extra hash, recipient alias binding, self, network, signature and program.|Node and real browser against identical vectors. Fail mutations, distrust caller-provided pins, distinguish historic/offline. P1.|
|Settlement D4/D3|Null tx, failed `meta`, wrong signer, expired blockhash, missing history, duplicate/exact memo, conflicting memo, RPC 429, signer outage, network reset, success before timeout.|Mock RPC faults then separately authorised live Devnet check. No duplicate tuple, never activate on submission alone. Demonstrate Memo cannot prevent malicious conflicting publication. P1.|
|Anchor D4|Unapproved signer, fake PDA/owner, wrong predecessor, nonsequential, same version twice, closed head, overflow, bad discriminator.|Local validator/LiteSVM plus required autofixer after every Rust edit. Fail closed. P2 only.|
|UI D1|Mobile and desktop, keyboard only, focus return, screen reader, long wish, Zoom 200%, reduced motion, missing data, loading, empty, failure/retry, pause, old receipt and account switch.|Playwright screenshots, axe checks and manual VoiceOver/keyboard. No console secrets or hidden stale DOM. D2 performs integration fixes. P0.|
|End to end D2|Owner and two separate browser contexts plus synthetic peers. Full create → join → ready → draw → reveal → reserve → exit → changed ack → mark sent → incoming received → close → purge.|Playwright plus API test fixtures, no direct DB edits between actions. Run §14 required and one fresh non-seeded draw. Verify no access after sign-out. P0.|
|Pilot D3/D2|Underage declaration, unauthorised user, cross-room alias reuse/correlation, malicious text/link, spam, block, report access, suspension and appeal.|Manual and integration; allow enum values only, revoke hidden content, hold implicated match, distinguish steward from host. Any failure disables pilot. P2.|

**Deterministic reference recipe:** for the worked case, form `G = survivors − lockedGivers`, `R = survivors − lockedRecipients`; for each permutation of R zip with sorted G, union locks, reject any forbidden edge and increment histogram by differing surviving givers. Generate seeds from independent code, not solver output. Maintain synthetic fixture records only in test namespace; no production login switch, roster print or real payment. Browser fixtures never contain all relationships.

## 26. Deployment and release

1. **At approval:** confirm approved owner and service boundary. Deployment, public upload and any signing remain separate permissions. Validate region, budget, MFA/SSO, roles and service availability; no access keys in CI. Review `sam validate`, change set, named resources/tags and estimated cost. If no AWS permissions, take the tested local track immediately.
2. **Before Friday integration:** D3 provisions only approved resources; configure pool email, callback/logout and exact CORS origins. Inject signer reference only when authorised. Build static dist with public config; deploy via reviewed manual upload with SPA fallback for callback routes. If needed stage an empty site first to establish the allowed origin. Never deploy local subject transport or test clocks. D2 verifies anonymous and authenticated access from distinct sessions.
3. **Saturday:** use test subjects and invented gift data. Run smoke, concurrency, projection, error, recovery and rate tests. Ensure no production credentials/accounts in screen captures. Alert on oldest pending job >10 min, repeated failure, Lambda errors, throttling, abnormal invite volume and spend; check logs for leakage. Record a known-good working path now.
4. **Sunday release:** record commit SHA, environment, release mode, UTC/IST time and evidence. Keep last static artifact and stack version. Roll back code only to a reader compatible with pending versions, never overwrite live room state. If uncertain, pause new commands and reconcile before resume. No destructive rollback. Gate account deletion, retention and backup copies. Disable debug tooling and source maps containing fixture data.
5. **Local AWS fallback:** show actual SAM CLI invoking Lambda against DynamoDB Local, conditional rejection and state projection; disclose local identity simulation and lack of hosted endpoint. Keep the account selector outside the app, use isolated local sessions and label test identities. No mock-only substitution. If AWS path cannot run, do not claim eligibility.

**Go/no-go:** [ ] clean install reproduced by second developer; [ ] all P0 tests with evidence; [ ] no leaked secrets or personal records in repo history, dist, logs or film; [ ] one signed-in host sees one row only; [ ] site loss does not invalidate reservations; [ ] all enabled P1/P2 negative tests pass; [ ] retention and incident owner known; [ ] last working artifact and backup footage preserved. A failing privacy, lock or access test blocks that path, not merely a known-issues footnote.

## 27. Film and submission

**Lead with the dropout, not discovery.** Judges already understand drawing names. Show why a normal fix fails, then let person 8 experience the change. A public-room cold open would promise a different product and waste the proof window. Target 155 seconds with 25 seconds of margin. Use 1080p, large browser zoom, clean profiles, captions, no unlicensed music, no jump implying delayed work happened instantly. Label time skips and synthetic fixtures.

|Time|Screen, action and evidence|Suggested narration|
|---|---|---|
|00–10|Two wrapped gifts, empty fourth chair, title|“Ten friends. Two gifts already bought. One friend can’t make it. Do nine people have to start over?”|
|10–25|1’s room, budget, dates, copy invitation without token visible|“Sledge brings friends in different cities together. ₹700 includes shipping. You need an invitation and the right inbox, not a crypto wallet.”|
|25–39|8’s wish card and private exclusion controls; return to readiness summary|“Tell one giver what you’d love. A private restriction rules out a pair in both directions. Even the host doesn’t get the answers.”|
|39–55|Seal; 8 opens their envelope to 5; optional v1 inclusion result|“I drew 5. They like sketchbooks and black pens. I can check that this name belongs to the published draw.”|
|55–68|2’s own protected state, separate synthetic lock indicator in controlled test evidence, no other name list|“Before paying, protect the assignment. Two friends have done that already.”|
|68–82|4 exits, waiting state, isolated graphic of crossed-out shortcut only|“Four leaves. Joining the two loose ends would break a private rule. Shopping pauses instead.”|
|82–103|8’s stale v1 rejected, refresh v2 to 7. 2’s lock intact. Host sees nine active.|“Only two of nine names have to change. Seven stay put, including both protected purchases. I need to check my new name before buying.”|
|103–123|Browser verification and cropped Devnet transaction, compare root prefix and version; old proof historical|“The browser checks my private receipt against a public fingerprint. The record contains no names. It proves inclusion, not that the server was fair.”|
|123–145|Real AWS evidence: Lambda operation, safe state transition `v1 → pending → v2`, conditional stale reservation result and UI|“AWS Lambda computes the repair. DynamoDB accepts a write only for the current room revision. That’s why the old tab can’t approve the wrong purchase.”|
|145–155|Sent → received postcard, closing title|“You can give without spending, too. Christmas with friends, old and new. Keep the surprise, not the spreadsheet.”|

**Preparation:** D2 drives captures, D3 supplies redacted AWS proof and reproduction, D4 assembles and captions, D1 reviews visual clarity only. Captain or willing speaker narrates. Prepare synthetic ten-person room, separate browser profiles 1,2,4,8 and a prepared locked 5, two wishes for 5 and 7, trusted v1/v2 evidence, stale-tab recording and fresh-draw footage. Seed only via test harness; explicitly label deterministic replay and simulated progress. Never reveal all rows, raw receipts, email, account numbers, signing keys, access URLs or full exclusion authors. Capture independent Devnet evidence only if authorised. No real purchasing or sending needed.

**Fallback cut:** if no live settlement, replace both proof sections with actual neutral infeasibility/locked-exit hold and exhaustive test histogram. Use “server-controlled” copy; do not show blockchain mockups. If network fails, use dated pre-recorded working takes identified as such. If auth is test-only, replace “right inbox” with “these are isolated demo members.” Do not imply hosted Cognito or real email. Film the real local AWS alternative if cloud is unavailable. If title mentions new friends, describe a future goal, not an unbuilt network.

**Rehearsal:** [ ] restart from clean fixture twice; [ ] confirm two protected before 4 leaves; [ ] old tab actually denied; [ ] 8 sees 7 and 2 remains locked; [ ] AWS clip shows behaviour and matches environment; [ ] final recording <180 s including credits; [ ] audio/captions readable on a phone; [ ] backup takes local.

**Captain’s submission checklist**

- [ ] All four independently eligible, checked in, verification status and consent reviewed; no second team or duplicate submission. Recheck actual deadline in the event form.
- [ ] Public repository accessible signed out, clean licensed history during window, exact revision noted, setup and limitations clear, no secret fixtures or personal data. Credit all third-party code, assets and templates.
- [ ] Short writeup: who and what broke; how locks, exclusions and privacy work; exact AWS usage and cloud/local status; result, limitations and reproducible test; list all AI tools actually used including this planning assistance if used. No invented usage or fair-draw claim.
- [ ] Explicit upload/submission authority; YouTube public or unlisted, captions, correct runtime, processing complete and signed-out playback. Public repo and film links pasted into **Winter Hacks** form. Confirm team details, submit once, store confirmation privately and stop changes. No live pitch assumed.

## 28. Risks and cuts

|Risk / severity|Trigger; accountable owner|Response|
|---|---|---|
|Eligibility or provenance / critical|Any uncertain pre-event build, check-in or verification; human lead|Clarify before work, retain accurate history, never conceal.|
|Access or cost / high|No approved AWS path by Thu 19:00; D3|Use SAM + DynamoDB Local and isolated synthetic identities. Do not wait for credentials.|
|Cognito quota / high|Cannot verify two real inboxes by Fri noon; D2|Pre-authenticated sessions for recording; if no auth, lock to local demo, no public signups.|
|Backend bottleneck / high|No Friday integrated reveal; D3|Stop discovery and Devnet integration. D4 focuses on oracle, race harness and evidence. Keep UI lane separate.|
|Unsafe purchase / critical|Any stale lock accepted or incident edge moved; D3|Disable spending and publishing; fix before release, do not replace safety with a modal.|
|Inference or screenshot / high|Small roster, forced edge, leaked content; D2|Hold, redact, limit exposure, require roster review; disclose irreversibility.|
|Settlement risk / high|Publisher, scheme, permission, RPC or finality unreliable Sat 15:00; D4|Record a **different** explicitly server-mode exchange; leave pending rooms fenced.|
|Moderation / critical|No steward, age assurance or safe case workflow; D3|Static example themes only, no public participants.|
|Schedule drift / high|Start later than Thu 16:30, Friday attrition or test failure; D2|Recompute lane hours to each freeze, ignore calendar slack outside work blocks. Cut if remaining lane hours < unfinished estimates + review.|
|Submission / critical|No rough cut Sat 20:00 or processing delay Sun; captain|Use P0 footage, simple export and authorised early upload. Submit once by 19:30.|

**Cut order:** L2 and research tools → live cohort → theme preview → extra animation/polish → L1 as a whole for new demo rooms → cloud hosting in favour of functional local AWS → secondary progress affordances. Late approval after Thursday: re-estimate M1–M4 immediately and assume P0; after Friday noon a full four-person production build is unlikely, target a closed synthetic vertical slice with an honest limitation statement. Never sacrifice valid constraints, purchase locks, access controls, no master list, stale rejection, real AWS demonstration, truthful disclosures, repository or video. No claim of a competitive submission if the critical story cannot be shown.

## 29. Decisions and Phase B

### Approval requested, not assumed

|Decision|Recommendation to approve|Still requires explicit human confirmation before action|
|---|---|---|
|Scope and trust|4–12 friends, mutual vetoes, reciprocal allowed, pause below four, no physical address storage, no claim of anonymity from operator. P0 + gated P1.|Eligibility, provenance, actual people and productive hours.|
|Solana|L1 Devnet before L2, no wallet or transfer of gift funds. No anchor badge in fallback.|Specific authority for test signer, simulation, cluster, fee payer and transaction/deployment scope. Never ask for a key in chat.|
|Community|Preview by default. Live pilot only after §19 gate; no open chat.|Named responsible adult steward, backup, approval for live onboarding and retention policy.|
|AWS|Prefer small approved cloud deployment, otherwise local AWS route.|Account, region, roles, spend ceiling, permitted resources, cleanup owner; no paid provisioning on general approval.|
|Work system|Reuse intended Sledge repo, Linear owns tasks, GitHub hosts code and links.|Owner/org, correct checkout/remote, visibility, Linear workspace/team/project, member mappings, integration privileges and permission to revise existing coordination rules.|
|Delivery|Authorise **configuration only** in Phase B, not a full app.|Separate authorisation for invites, communications, destructive changes, public uploads, submission or production development.|

### Conditional execution runbook

1. **Only after explicit approval**, inspect authenticated GitHub and Linear identities and permissions read-only. Existing local context indicates `LightCreator1007/Sledge`, a setup issue, coordination rooms and a branch-rule PR; recheck current state, forks and merge status, do not assume closure. Confirm intended upstream, visibility, org, correct Linear workspace/team, actual four people, time zone, native statuses and estimates. Resolve ambiguity before any write. Compare source history with the rules. Never create a duplicate project to change dates.
2. Inventory existing repository, workflows, templates, branch protections, labels, project names, issues and integrations. Produce a create/reuse/skip diff keyed by stable local ID and project. Confirm permission for each write class. Prefer minimal reversible operations. Do not invite users, send messages, configure unrelated teams or perform destructive changes. Public visibility changes and new integrations require explicit authority. Respect existing agent policies; if required external coordination is not authorised, stop and request clearance rather than post.
3. **Resolve dual tracker policy first.** Current agent guide mandates GitHub for shared work. Recommend a reviewed amendment making Linear the primary execution queue, keeping GitHub coordination/incident references only as approved, and the proposal canonical for requirements. Without permission, do not silently bypass that rule or mirror 53 issues. [Linear GitHub integration][T1] supports PR links, automation and optional issue sync. Prefer PR links and one-way status automation; leave issue sync off unless deliberately selected. Do not auto-install anything.
4. After confirmation, use a dedicated `feature/<issue>-<slug>` or `fix/<issue>-<slug>` from updated `main`. No direct commits or force pushes. Permit a Linear identifier as `<issue>` only after the convention is agreed. Conventional short commits (`feat`, `fix`, `test`, `docs`, `chore`), PR with ticket, acceptance evidence, screenshots/access impact, scoped review by one available teammate. One writer per contract or shared file. Require passing fast CI and one review if available and approved, avoid heavy merge queues. [Protected branches][T8] depend on plan/visibility. [CODEOWNERS][T13] suggests reviewers; protection is separate. Do not assign unknown usernames or grant permissions.
5. Prepare only approved starter files: README, approved proposal under `docs/`, local setup, concise architecture pointer, contributor and agent guidance, notices, `.env.example`, ignore `.env*` except examples, keys, wallet/config exports, caches, local DB, builds, SAM artifacts and browser traces. Preserve existing notices. Minimal workspaces, formatter/linter, typecheck, test harness, CI with read-only default permissions and no cloud secrets on PRs, PR template and optional external bug template. Keep UI separate. No application business logic, program deployment or automatic sign-ins. License inventory: review repository MIT and upstream notices; observed React/Vite/Kit MIT and AWS SDK/Memo package Apache-2.0 metadata are starting points, not a transitive audit. Verify locked licence texts, dependencies and every asset before publication.
6. **Linear project:** reuse or create only the confirmed Sledge project with summary, proposal link, dates 17–20 Dec IST, [milestones][T2] M1–M8 (M0 completed only when true). Group by epics in §24; use [parent/sub-issues][T4] only where they improve navigation. Create/reuse issues by local ID marker; native estimate scale if supported, retain hour budget in body; P0 → high, active release blocker → urgent, P1 → medium, P2 → low/backlog. Use native status and priority, not duplicate tags. Suggested labels UI, UX, Frontend, Integration, Backend, AWS, Infrastructure, Authentication, Matching, Cryptography, Solana, Security, Testing, Documentation, Demo. Reuse existing synonyms. Import just the approved subset; do not assume all optional issues are wanted.
7. Pass two: apply [blocked-by relations][T3], check no cycles and no mandatory dependency on a cut item. Use [views][T5] for each developer, UI-only, critical chain, blocked, minimum, unblocked/ready, review, testing and film. Reuse current workflow mappings (backlog → ready → in progress → review → done); do not change global definitions for one event. Official [GraphQL API][T7] supports queries/mutations; discover current schema and access before relying on a specific mutation or view. If an operation is unavailable, provide a manual step rather than claiming success. GitHub also has [native issue dependencies][T12]; unnecessary for duplicate tracking.
8. Read back all IDs, links, milestone counts, permissions, assignments, edges, workflow mappings and CI results. Retry only missing items. **Readiness report:** repo, project and doc URLs, changes, milestones, actual counts by priority/developer, unassigned work, external auth and outstanding blockers, approved env and setup commands, first three tasks each, next checkpoint and milestone, and a short kickoff message **for the captain to send**, never automatically sent. Stop before implementation absent separate authorisation.

## 30. Roadmap

- **After the weekend:** review privacy and abuse requirements, real user research with consent, completed-exchange deletion drills, transactional emails and a carefully monitored postcard trial. Track only aggregate opt-in measures: completion, unresolved holds, successful checks and retention failures. No growth at the expense of safety.
- **After repeated demand:** opt-in historical pair avoidance with bounded retention, appointment of a deputy, private consent to release an unspent reservation, multi-person repair, large-room min-cost mode with explicit sampling change, external review of an Anchor registry. Research concealment of forced relationships and repair inference.
- **Longer term:** mutual thank-yous and verified community stewards before open discovery. Evaluate address intermediaries and venue custody separately. ZK constraint proofs, attested computation and multiparty matching each need an independent adversary model, availability budget and audit. No timetable or guarantee of delivery.

## 31. Research register

Reviewed on **17 December 2026**. Inline citations link claims directly; the following groups identify evidence and limits. Product help describes documented behaviour, not proprietary internals. Library versions were read from registry metadata; no dependency tree was installed for Sledge. Pricing is illustrative, not a regional quote. The proposal’s protocol, time estimates, policy thresholds, copy and priorities are engineering recommendations.

- **Authority:** [Winter overview](https://www.wemakedevs.org/aws/winter), [rules](https://www.wemakedevs.org/aws/winter/rules), [tour][X13], [judging panel][X12]. Five-page local field guide supplied by team, pp. 1–5. Clock and local Git dates independently inspected; no authenticated submission form inspection.
- **Product and design:** [Elfster access][E1] and [exit][E2], [DrawNames FAQ][E3] including embedded answers, [Secret Santa Organizer][E7], [Throne][G23], [Postcrossing][G14], [Amazon Locker example][G10], [V&A][R5], [W3C][B16]. [Open-source planner][O4], [Wrapped][O6] and [ZKretSanta][O5] are public prior art, not endorsed dependencies.
- **Mathematics:** Liberti & Raimondi, *The Secret Santa Problem* (2008), [author manuscript](https://repository.mdx.ac.uk/id/eprint/8095/1/sesan-aaim.pdf), [record][L1], DOI 10.1007/978-3-540-68880-8_26; [Security Protocols for Secret Santa][L7], DOI 10.1007/978-3-662-45921-8_26 (abstract). [Princeton Hopcroft–Karp][L10], [OR-Tools assignment][B1], [flow][B2], [CP-SAT][B12], [Hungarian][B4], [OEIS][B5]. DP derivation and exhaustive counts here are independent calculations.
- **Cryptography:** [RFC 9162 §2][B6], [Web Crypto][B7], [Node crypto][B8], [commitments][B13], [VRF RFC][B14], [drand][B9], [NIST PEC][L9], [Nitro Enclaves][B11]. No cryptographic audit or claim of a novel protocol.
- **Solana:** [Memo specification][S3], [Agave clusters][S16], [PDA derivation][X6], [Anchor constraints][S8], [client caveat][S12], [verification][X7], [RPC history][S26], [transactions][S18], [account reads][S27]. Solana Developer MCP returned documentation references for [program deployment](https://solana.com/docs/core/programs/program-deployment), [Kora](https://solana.com/docs/tools/kora/getting-started) and [blockhash lifetime](https://github.com/anza-xyz/kit/blob/HEAD/docs/content/docs/concepts/transactions.mdx). Some direct solana.com pages challenged automated access; used the MCP, Agave, Anchor, Memo and RPC documentation rather than treating blocked pages as reviewed. No live publishing.
- **Runtime and security:** [Vite][T9], [Tailwind][T10], [Kit metadata](https://registry.npmjs.org/@solana/kit/8.6.0), [Memo peer metadata](https://registry.npmjs.org/@solana-program/memo/0.16.0), [Cognito plans][A17], [recovery][A15], [quota][A7], [OAuth][R2], [OWASP access][B17], [logs][B18], [sessions][R1]. AWS documentation for each service, limit and price appears in §§8–11 and 20. Public documentation used rather than authenticated AWS MCP/account calls. No account or region validation, permission simulation or live provisioning.
- **Execution:** [Linear integration][T1], [milestones][T2], [relationships][T3], [issue properties][T11], [API][T7], [GitHub protection][T8] and [dependencies][T12]. Public capabilities only; workspace entitlement, current access, team membership and integration state are not known.

**Decision boundary:** this is the end of Phase A. Nothing here constitutes approval for Phase B.

[A1]: https://docs.aws.amazon.com/lambda/latest/dg/lambda-runtimes.html
[A10]: https://docs.aws.amazon.com/amplify/latest/userguide/ssr-amplify-support.html
[A11]: https://docs.aws.amazon.com/serverless-application-model/latest/developerguide/using-sam-cli-local-start-api.html
[A12]: https://aws.amazon.com/free/
[A13]: https://docs.aws.amazon.com/appsync/latest/eventapi/event-api-welcome.html
[A15]: https://docs.aws.amazon.com/cognito/latest/developerguide/managing-users-passwords.html
[A16]: https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/EncryptionAtRest.html
[A17]: https://docs.aws.amazon.com/cognito/latest/developerguide/cognito-sign-in-feature-plans.html
[A19]: https://docs.aws.amazon.com/cognito/latest/developerguide/userinfo-endpoint.html
[A2]: https://docs.aws.amazon.com/apigateway/latest/developerguide/http-api-quotas.html
[A21]: https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/DynamoDBLocal.DownloadingAndRunning.html
[A22]: https://docs.aws.amazon.com/scheduler/latest/UserGuide/what-is-scheduler.html
[A23]: https://aws.amazon.com/lambda/pricing/
[A24]: https://aws.amazon.com/dynamodb/pricing/on-demand/
[A25]: https://aws.amazon.com/api-gateway/pricing/
[A26]: https://aws.amazon.com/amplify/pricing/
[A27]: https://aws.amazon.com/cognito/pricing/
[A29]: https://docs.aws.amazon.com/systems-manager/latest/userguide/secure-string-parameter-kms-encryption.html
[A3]: https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/transaction-apis.html
[A4]: https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/TTL.html
[A5]: https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/Constraints.html
[A6]: https://docs.aws.amazon.com/cognito/latest/developerguide/amazon-cognito-user-pools-authentication-flow-methods.html
[A7]: https://docs.aws.amazon.com/cognito/latest/developerguide/quotas.html
[A8]: https://docs.aws.amazon.com/cognito/latest/developerguide/using-pkce-in-authorization-code.html
[A9]: https://docs.aws.amazon.com/apigateway/latest/developerguide/http-api-jwt-authorizer.html
[B1]: https://developers.google.com/optimization/assignment/linear_assignment
[B11]: https://docs.aws.amazon.com/enclaves/latest/user/nitro-enclave.html
[B12]: https://developers.google.com/optimization/cp/cp_solver
[B13]: https://www.zkdocs.com/docs/zkdocs/commitments/
[B14]: https://www.rfc-editor.org/rfc/rfc9381.html
[B16]: https://www.w3.org/TR/WCAG22/
[B17]: https://cheatsheetseries.owasp.org/cheatsheets/Authorization_Cheat_Sheet.html
[B18]: https://cheatsheetseries.owasp.org/cheatsheets/Logging_Cheat_Sheet.html
[B2]: https://developers.google.com/optimization/flow/assignment_min_cost_flow
[B4]: https://cp-algorithms.com/graph/hungarian-algorithm.html
[B5]: https://oeis.org/A000166
[B6]: https://www.rfc-editor.org/rfc/rfc9162.html
[B7]: https://developer.mozilla.org/en-US/docs/Web/API/SubtleCrypto/digest
[B8]: https://nodejs.org/api/crypto.html
[B9]: https://docs.drand.love/docs/cryptography/
[D4]: https://docs.aws.amazon.com/amplify/latest/userguide/manual-deploys.html
[D5]: https://docs.aws.amazon.com/apigateway/latest/developerguide/http-api-throttling.html
[E1]: https://help.elfster.com/en/articles/11500522-how-do-i-see-who-someone-or-everyone-drew
[E11]: https://www.drawnames.com/how-to-draw-names
[E14]: https://www.drawnames.com/features
[E18]: https://help.elfster.com/en/articles/11525500-how-do-i-add-or-edit-my-mailing-address
[E2]: https://help.elfster.com/en/articles/11500484-how-do-i-remove-someone-from-the-elfster-gift-exchange
[E3]: https://www.drawnames.com/help
[E7]: https://www.secretsantaorganizer.com/faq
[G10]: https://www.aboutamazon.com/news/operations/how-to-use-amazon-locker
[G14]: https://www.postcrossing.com/about
[G23]: https://help.throne.com/en/articles/15808788-how-does-throne-protect-my-privacy
[G24]: https://www.postcrossing.com/about/guidelines
[L1]: https://repository.mdx.ac.uk/item/829vq
[L10]: https://algs4.cs.princeton.edu/code/javadoc/edu/princeton/cs/algs4/HopcroftKarp.html
[L7]: https://link.springer.com/chapter/10.1007/978-3-662-45921-8_26
[L9]: https://csrc.nist.gov/projects/pec
[O4]: https://raw.githubusercontent.com/arcanis/secretsanta/master/README.md
[O5]: https://raw.githubusercontent.com/techiepriyansh/ZKretSanta/main/README.md
[O6]: https://raw.githubusercontent.com/kirank23/Secret-Santa-Blockchain/main/README.md
[Q7]: https://www.anchor-lang.com/docs/references/space
[R1]: https://cheatsheetseries.owasp.org/cheatsheets/Session_Management_Cheat_Sheet.html
[R2]: https://www.rfc-editor.org/rfc/rfc9700.html
[R3]: https://www.unicef.org/end-violence/how-to-stop-cyberbullying
[R5]: https://www.vam.ac.uk/articles/the-first-christmas-card
[S12]: https://www.anchor-lang.com/docs/clients/typescript
[S15]: https://www.anchor-lang.com/docs/installation
[S16]: https://docs.anza.xyz/clusters/available
[S18]: https://www.helius.dev/docs/rpc/guides/gettransaction
[S26]: https://www.helius.dev/docs/rpc/guides/getsignaturestatuses
[S27]: https://www.helius.dev/docs/rpc/guides/getaccountinfo
[S3]: https://www.solana-program.com/docs/memo
[S8]: https://www.anchor-lang.com/docs/references/account-constraints
[T1]: https://linear.app/docs/github
[T10]: https://tailwindcss.com/docs/installation/using-vite
[T11]: https://linear.app/docs/estimates
[T12]: https://docs.github.com/en/issues/tracking-your-work-with-issues/using-issues/creating-issue-dependencies
[T13]: https://docs.github.com/en/repositories/managing-your-repositorys-settings-and-features/customizing-your-repository/about-code-owners
[T2]: https://linear.app/docs/project-milestones
[T3]: https://linear.app/docs/issue-relations
[T4]: https://linear.app/docs/parent-and-sub-issues
[T5]: https://linear.app/docs/custom-views
[T7]: https://linear.app/developers/graphql
[T8]: https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/managing-protected-branches/about-protected-branches
[T9]: https://vite.dev/guide/
[X12]: https://www.wemakedevs.org/aws/winter/judges
[X13]: https://www.wemakedevs.org/aws/rules
[X4]: https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/HowItWorks.ReadConsistency.html
[X6]: https://www.anchor-lang.com/docs/basics/pda
[X7]: https://www.anchor-lang.com/docs/references/verifiable-builds

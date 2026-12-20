# Sledge

**A private Secret Santa for 4–12 people.** If someone drops out, Sledge changes as few names as possible.

[Open Sledge](https://lovely-sorbet-c401ed.netlify.app/) · [Film guide](docs/demo/README.md) · [Writeup](docs/release/winter-hacks.md#project-writeup) · [Run locally](#clean-local-start)

![A red Alpine Express carriage carrying gifts through the snowy mountains at moonrise](apps/web/site/coach.svg)

Ten friends draw names. One has already bought a gift. Another has reserved one. Then a third friend has to leave. Does everyone have to start over?

In our [ten-person rehearsal](#check-matching-and-recovery), **seven of the nine remaining givers kept their recipients**. Both gifts were protected. Only two people needed new letters.

## How the exchange works

1. **Agree on the exchange.** The host sets the budget and dates. Each player saves a wish and confirms the guest list. A private exclusion from either person rules out the pairing in both directions.
2. **Open your letter.** Everyone gives once and receives once. Each giver sees only their own assignment. Reserve it before spending so Sledge knows to protect it. People buy and send gifts themselves.
3. **Repair the draw.** When someone leaves, shopping pauses. The [matching algorithm](packages/matching/draw.ts) preserves reserved and purchased gifts, then counts the valid draws that change the fewest assignments. It picks one of those draws at random.
4. **Check what changed.** Affected givers must confirm their new letters before reserving. If fewer than four players remain or no safe repair exists, shopping stays on hold.

## Try Sledge

- **Explore without signing in.** At [Sledge Station](https://lovely-sorbet-c401ed.netlify.app/), choose **Skip story → Explore themes**. Private exchanges require sign-in.
- **Check a draw and its repair.** Choose **Check on Devnet** in the [public receipt demo](https://lovely-sorbet-c401ed.netlify.app/receipts) to read two existing sample transactions without a wallet.
- **Send a postcard.** Exchange illustrated greetings for ₹0 in the [postcard club](#postcard-club). Hosted access is limited to configured members.
- **[Race the Alpine Express](apps/web/README.md#race-the-alpine-express).** Choose **Profile → Play Alpine Express** and catch Mira’s letter before the train reaches the station. Steer with keys, touch buttons or tilt on supported phones. **Play by turns** offers six untimed choices.

## Where AWS fits

Netlify serves the [web app](apps/web/site). [Amazon Cognito](infra/auth.yaml) handles sign-in. [API Gateway](infra/api.yaml) routes room requests to AWS Lambda, where the solver runs. DynamoDB checks the room revision before accepting a write, so an old tab cannot overwrite a newer draw.

The [publisher](services/publisher/README.md) uses AWS KMS to sign a commitment to each draw version on Solana Devnet. A private receipt lets a giver verify that their assignment was included in that version. The server knows the assignments. A receipt cannot establish fairness or prove that a gift arrived.

### Demo and deployment evidence

- **Local film.** The [film guide](docs/demo/README.md) walks through a 145-second edit of synthetic screens. At 1:45, [AWS SAM CLI and DynamoDB Local](docs/demo/sam-local.txt) replay a separate five-person draw that recovers with four players.
- **Hosted staging.** The team [verified a five-account draw and linked repair](https://github.com/LightCreator1007/Sledge/issues/120#issuecomment-7886734595) on [release `21eeece`](https://github.com/LightCreator1007/Sledge/issues/119#issuecomment-7886664465). New exchanges require Devnet receipts. Existing rooms keep their original settlement mode and publisher settings.

## Clean local start

Use **Node.js 24**, npm, Git and a running Docker engine. Keep ports `8000` and `5173` free. This walkthrough uses disposable test accounts and needs no cloud credentials.

**Terminal 1** — Clone the repository with `git clone https://github.com/LightCreator1007/Sledge.git`. Install the workspace and leave DynamoDB Local running.

```sh
cd Sledge
npm ci --ignore-scripts
npm run db:local
```

**Terminal 2** — From the same checkout’s root, start the app.

```sh
npm run dev
```

Open [the local exchange](http://127.0.0.1:5173/). **Use only synthetic data.** Anyone with local access can switch players. Each restart builds the app once and creates a new table and test signing key. Keep the server on loopback.

### Rehearse a repair in one browser

1. As Host, create a room. Choose a guest, select **Create invitation** and then **Review as** that guest. Accept the terms and join.
2. Use **Playing as** to return to Host. Repeat until four guests have joined, then **Lock guest list**. You now have five players including Host.
3. Switch through all five players to save wishes and confirm. Return to Host, draw names and open a letter. Switching players clears the open letter.
4. Before anyone reserves, have one guest leave. Switch to a remaining player and check draw 2. To see a hold instead, repeat with four starting players and one departure.
5. For the repaired draw, have each giver confirm, reserve, mark bought and mark sent. Each recipient confirms delivery. Host opens **Check delivery** first. The final confirmation closes the room.

Use **Refresh** if you work in several tabs. For individual screens without a running exchange, use `npm run ui:gallery` separately.

## Check matching and recovery

Keep DynamoDB Local running. From the repository root, run this command to reproduce the opening example.

`node --test --test-name-pattern C12 services/api/rooms/transport.test.ts`

Expect [three passing tests](services/api/rooms/transport.test.ts). The first uses a prepared ten-person draw and signed test sessions. It checks that both protected gifts survive and that a reservation from an old tab returns `HTTP 409`. The other two start fresh and check the five-to-four repair and four-to-three hold. See the [reproduction guide](docs/release/README.md#what-a-reviewer-can-run) for the recorded revision and its limits.

<details>
<summary>Run the full workspace checks</summary>

Install Chromium once with `npx --no-install playwright install --with-deps --only-shell chromium`. On macOS or Windows omit `--with-deps`.

```sh
npm run check
npm run build:gallery
npm run test:e2e
npm run test:integration
npm run test:local
npm run test:public
npm run test:site
```

- `check` runs type checks, unit tests, the guarded release build and race tests. There is no separate lint script.
- `test:e2e` covers contract views, browser controllers, responsive layouts, keyboard navigation and accessibility.
- `test:integration`, `test:local` and `test:public` exercise the backend, gift exchanges and postcards. Run `npm run build:local` before running `test:public` on its own.
- `test:site` uses the release build from `npm run check` with a simulated sign-in provider and the local room API. It never signs in to the hosted service.

For the separate [local fixture probe](infra/local/README.md#http-probe), run `npm run db:init`, `npm run seed:test` and `npm run api:local` in order. The probe exposes one synthetic revision resource.

</details>

<details>
<summary>Run the matching package independently</summary>

From `packages/matching`, install the package with `npm ci --workspaces=false --ignore-scripts`. Then run the same checks as [matching CI](.github/workflows/matching.yml).

```sh
npm run check
npm test
```

</details>

<a name="public-postcard-pilot"></a>

## Postcard club

Open [Discover locally](http://127.0.0.1:5173/play/0?discover) with the local app running. Hosted members use **Discover → Open postcard club**.

1. As Host, choose a theme, list a room and open its title. Host also plays.
2. Switch to a guest, accept the ₹0 rules and request a seat. Return to Host and approve the room alias. Repeat for at least three guests.
3. Lock the roster. Each player picks a style, optionally excludes aliases and confirms. Draw names as Host. To try repair, start with five and have one leave before sending.
4. Send one illustrated greeting per player. Switch accounts to read and acknowledge incoming cards. The final acknowledgement closes the exchange.

The [moderation walkthrough](apps/web/README.md#postcard-safety-rehearsal) covers reports and appeals. Blocks apply across rooms in the club. New draws respect them, and a block affecting an existing assignment pauses delivery.

## Contributing

[Find an issue or ask for help](https://github.com/LightCreator1007/Sledge/issues). Follow the [tracker conventions](docs/agents/issue-tracker.md) to claim work. Open a pull request from `feature/<issue>-<slug>` or `fix/<issue>-<slug>` and link the [checks for your changes](AGENTS.md#ci-ownership). [Never push directly to main.](AGENTS.md#branches-and-pull-requests)

### Contributor setup

The [15 pinned skills](skills-lock.json) include [solana-dev](.agents/skills/solana-dev/SKILL.md). For the [contributor environment](https://github.com/LightCreator1007/Sledge/issues/1), review the [four MCP definitions](.codex/config.toml) before trusting the checkout. Follow [setup and checks](AGENTS.md#setup-and-checks). Run `python3 scripts/check_agents.py` to check the inventory and routes without connecting to live services.

### Release boundary

`npm run build` creates `dist/release/`. The [build guard](scripts/release-build.mjs) checks the web and Lambda input graphs against reviewed source paths and rejects local configuration. The SAM build uses the same guard. Review new production modules before changing the allowlist. Keep the local app, gallery and replay fixtures out of releases. [Hosted setup and verification](apps/web/README.md#hosted-private-entry) require separate settings.

The [workspace workflow](.github/workflows/local-start.yml) installs all nine packages from the root lockfile. Independent CI and SAM builds use `npm ci --workspaces=false --ignore-scripts` in each package. Update both lockfiles when changing a dependency.

## Credits and licence

Built for Winter Hacks by the [Sledge contributors](https://github.com/LightCreator1007/Sledge/graphs/contributors). The team used OpenAI Codex, Antigravity and Pi Agent for development, and ChatGPT for planning and review.

[MIT licence](LICENSE) · [Tools and dependencies](docs/release/README.md#credits-and-tools) · [Third-party notices](.agents/THIRD_PARTY_NOTICES.md) · [Font licences](apps/web/site/fonts.txt)

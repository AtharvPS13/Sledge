import assert from 'node:assert/strict'
import { mkdir } from 'node:fs/promises'
import { once } from 'node:events'
import AxeBuilder from '@axe-core/playwright'
import { chromium } from 'playwright'
import { start } from './server.ts'
import { names, pilotNames } from './shared.ts'
import { choose, evidence } from '../site/evidence.mjs'

const server = await start(0)
let promptServer
const base = 'http://127.0.0.1:' + server.address().port
const browser = await chromium.launch()
const errors = []
let expectedPostcardStatus = 0
const click = (p, name) => p.getByRole('button', { name, exact: true }).click()
const refresh = (p) => p.getByRole('button', { name: 'Refresh', exact: true }).first().click()
const see = (p, text) => p.getByText(text, { exact: true }).first().waitFor()
async function playerOn(originUrl, i, width = i ? 375 : 1200) {
  const context = await browser.newContext({ viewport: { width, height: 850 } })
  const page = await context.newPage()
  page.setDefaultTimeout(5000)
  page.on('pageerror', (e) => errors.push(e.name))
  page.on('console', (m) => {
    if (m.type() === 'error') {
      if (
        expectedPostcardStatus &&
        m.location().url.endsWith('/v1/postcards') &&
        m.text().startsWith(`Failed to load resource: the server responded with a status of ${expectedPostcardStatus}`)
      )
        return
      errors.push(m.type() + ': ' + m.text())
    }
  })
  await page.goto(originUrl + '/play/' + i)
  await page.getByRole('link', { name: 'Discover' }).click()
  return page
}
const player = (i) => playerOn(base, i)
const local = { 'x-sledge-local': '1' }
async function apiOn(originUrl, i, body) {
  const headers = { ...local, 'content-type': 'application/json' }
  if (i !== null)
    headers.authorization =
      'Bearer ' + (await (await fetch(originUrl + '/session/' + i, { method: 'POST', headers: local })).text())
  return fetch(originUrl + '/v1/postcards', { method: body ? 'POST' : 'GET', headers, body: JSON.stringify(body) })
}
const api = (i, body) => apiOn(base, i, body)
async function checkA11yAndLayout(page, label, widths = [1200, 1440, 390, 375]) {
  const original = page.viewportSize()
  for (const width of widths) {
    await page.setViewportSize({ width, height: 860 })
    await page.evaluate(() => document.fonts.ready)
    assert.ok(
      await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
      `${label} horizontal overflow at ${width}`,
    )
    if (width === 1440 || width === 390) {
      const report = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa']).analyze()
      assert.deepEqual(
        report.violations.map((v) => [v.id, v.nodes.map((n) => n.target)]),
        [],
        `${label} axe violations at ${width}`,
      )
    }
  }
  await page.setViewportSize(original)
}
try {
  const response = await api(null)
  assert.equal(response.status, 200)
  assert.deepEqual(await response.json(), [])
  const host = await player(0)
  await see(host, 'No rooms found')
  await click(host, 'List a postcard room')
  await see(host, 'Unlist room')
  const [card] = await (await api(null)).json()
  assert.deepEqual(Object.keys(card).sort(), ['count', 'deadline', 'id', 'revision', 'status', 'theme'])
  assert.equal((await api(1, { type: 'unlist', id: card.id, revision: card.revision })).status, 403)
  assert.equal((await api(0, { type: 'list', theme: 'Books', title: 'private', budget: 100 })).status, 400)
  const guest = await player(1)
  await choose(guest, 'Interest', 'Indie')
  await see(guest, 'No rooms found')
  await choose(guest, 'Interest', 'Books')
  await click(guest, 'The Midnight Readers')
  await guest.reload()
  await see(guest, '₹0 · In-app postcards only')
  await see(guest, 'Your room alias is assigned when you request a seat.')
  await evidence(guest, 'postcard-request')
  assert.ok(await guest.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
  await click(host, 'Unlist room')
  await see(host, 'No rooms found')
  assert.deepEqual(await (await api(null)).json(), [])
  await guest.reload()
  await see(guest, 'Room unavailable')
  await click(host, 'List a postcard room')
  await see(host, 'Unlist room')
  await click(host, 'The Midnight Readers')
  await guest.goto(host.url().replace('/play/0', '/play/1'))
  await guest.getByRole('checkbox').check()
  await click(guest, 'Request seat')
  await see(guest, 'Pending')
  assert.equal(await guest.getByRole('button', { name: 'Request seat' }).count(), 0)
  await click(guest, 'Cancel request')
  await see(guest, 'Withdrawn')
  await guest.getByRole('checkbox').check()
  await click(guest, 'Request seat')
  await see(guest, 'Pending')
  const current = async (i) => (await (await api(i)).json())[0]
  const send = async (i, type, fields = {}) => {
    const { id, revision } = await current(i)
    return api(i, { type, id, revision, ...fields })
  }
  assert.equal((await current(1)).count, 1)
  assert.equal((await current(2)).requests, undefined)
  assert.equal((await send(2, 'request', { consent: false })).status, 400)
  const pending = (await current(0)).requests[0]
  assert.ok(!JSON.stringify(pending).includes('Asha'))
  assert.equal((await send(2, 'approve', { alias: pending })).status, 403)
  await host.reload()
  await see(host, 'Seat requests')
  await click(host, 'Approve ' + pending)
  await see(host, 'Books · Open · 2/12')
  await guest.reload()
  await see(guest, 'Approved')
  assert.equal((await send(0, 'approve', { alias: pending })).status, 409)
  assert.equal((await current(0)).count, 2)
  for (let i = 2; i <= 12; i++) {
    assert.equal((await send(i, 'request', { consent: true })).status, 200)
    if (i <= 10) assert.equal((await send(0, 'approve', { alias: (await current(i)).alias })).status, 200)
  }
  const { id, revision, requests } = await current(0)
  const race = await Promise.all(requests.map((alias) => api(0, { type: 'approve', id, revision, alias })))
  assert.deepEqual(race.map((r) => r.status).sort(), [200, 409])
  assert.equal((await current(1)).status, 'Full')
  assert.equal((await send(0, 'decline', { alias: (await current(0)).requests[0] })).status, 200)
  await guest.reload()
  await guest.getByText('Safety and help', { exact: true }).click()
  const alias = (await current(2)).alias
  await choose(guest, 'Room alias to report', alias)
  await choose(guest, 'Category', 'Privacy')
  await click(guest, 'Hide and block')
  await see(guest, 'Hidden')
  await click(guest, 'Report privately')
  await see(guest, 'Report recorded')
  const [incident] = (await current(13)).cases
  assert.equal(incident.alias, alias)
  assert.equal(incident.category, 'Privacy')
  const steward = await player(13)
  await click(steward, 'The Midnight Readers')
  await click(steward, 'Record decision')
  assert.ok(await steward.getByRole('combobox', { name: 'Reason' }).evaluate(el =>
    el.matches(':focus') && el.getAttribute('aria-invalid') === 'true'))
  await choose(steward, 'Decision', 'Suspend')
  await choose(steward, 'Reason', 'Safety')
  assert.deepEqual(await steward.getByRole('button', { name: 'Record decision' })
    .evaluate(el => Object.fromEntries(new FormData(el.form))), { action: 'Suspend', reason: 'Safety' })
  assert.equal((await current(0)).cases, undefined)
  assert.ok(!JSON.stringify(incident).includes(pending))
  const decision = { caseId: incident.id, action: 'Suspend', reason: 'Safety' }
  assert.equal((await send(0, 'review', decision)).status, 403)
  assert.equal((await send(13, 'review', decision)).status, 200)
  assert.equal((await current(0)).status, 'Paused')
  assert.equal((await send(2, 'appeal', { caseId: incident.id })).status, 200)
  assert.equal((await send(13, 'review', { ...decision, action: 'Restore' })).status, 403)
  assert.equal((await send(14, 'review', { ...decision, action: 'Restore' })).status, 200)
  assert.equal((await current(0)).status, 'Full')
  await host.reload()
  await click(host, 'Lock postcard roster')
  await see(host, 'Choose a postcard style')
  const active = []
  for (let i = 0; i <= 12; i++) if ((await current(i)).state === 'Approved') active.push(i)
  assert.equal(active.length, 12)
  for (const i of active) {
    if (!i) {
      await click(host, 'Confirm preference')
      await see(host, 'Ready')
    } else assert.equal((await send(i, 'ready', { preference: 'Stars', avoid: [] })).status, 200)
  }
  await host.reload()
  await click(host, 'Draw postcard names')
  await see(host, 'Open assignment')
  const departing = active.pop()
  assert.equal((await send(departing, 'leave')).status, 200)
  assert.equal((await current(departing)).state, 'Withdrawn')
  assert.equal((await send(departing, 'reveal')).status, 403)
  assert.equal((await current(0)).version, 2)
  const gift = { art: 'Stars', greeting: 'Warm wishes' }
  assert.equal((await send(0, 'send', { ...gift, version: 1 })).status, 409)
  assert.equal((await send(0, 'send', { ...gift, greeting: 'https://example.test', version: 2 })).status, 400)
  assert.equal((await send(1, 'reserve')).status, 400)
  await host.reload()
  await click(host, 'Open assignment')
  await click(host, 'Send postcard')
  await see(host, 'Postcard sent')
  assert.equal((await send(0, 'send', { ...gift, version: 2 })).status, 409)
  for (const i of active.slice(1)) {
    const view = await current(i)
    assert.equal(view.recipient, undefined)
    const [opened] = await (await send(i, 'reveal')).json()
    assert.notEqual(opened.recipient, view.alias)
    if (i === 1) assert.notEqual(opened.recipient, alias)
    if (i === 2) assert.notEqual(opened.recipient, pending)
    assert.equal((await send(i, 'send', { ...gift, version: 2 })).status, 200)
  }
  for (const i of active) {
    const [inbox] = await (await send(i, 'inbox')).json()
    assert.deepEqual(Object.keys(inbox.postcard).sort(), ['art', 'greeting'])
    if (i === 1) {
      await guest.getByRole('link', { name: 'Postcard inbox' }).click()
      await guest.getByRole('heading', { name: 'Postcard inbox' }).waitFor()
      await click(guest, 'The Midnight Readers')
      await click(guest, 'Read postcard')
      await see(guest, 'From your Santa')
      await click(guest, 'Acknowledge postcard')
      await see(guest, 'Postcard received')
    } else assert.equal((await send(i, 'receive', { version: 2 })).status, 200)
  }
  assert.equal((await current(0)).status, 'Complete')
  const second = (await (await api(0, { type: 'list', theme: 'Indie' })).json()).find(
    (r) => r.theme === 'Indie',
  )
  const getRoom = async (i) => (await (await api(i)).json()).find((r) => r.id === second.id)
  async function act(i, type, extra = {}) {
    const { id, revision } = await getRoom(i)
    return api(i, { type, id, revision, ...extra })
  }
  assert.equal((await act(1, 'request', { consent: true })).status, 200)
  assert.equal((await act(0, 'approve', { alias: (await getRoom(1)).alias })).status, 200)
  assert.equal((await act(2, 'request', { consent: true })).status, 403)
  for (const i of [3, 4]) {
    assert.equal((await act(i, 'request', { consent: true })).status, 200)
    assert.equal((await act(0, 'approve', { alias: (await getRoom(i)).alias })).status, 200)
  }
  assert.equal((await act(0, 'lock')).status, 200)
  for (const i of [0, 1, 3, 4])
    assert.equal((await act(i, 'ready', { preference: 'Moon', avoid: [] })).status, 200)
  assert.equal((await act(0, 'draw')).status, 200)
  const opened = (await (await act(1, 'reveal')).json()).find((r) => r.id === second.id)
  assert.equal((await act(1, 'block', { alias: opened.recipient })).status, 200)
  assert.equal((await getRoom(0)).status, 'Paused')
  assert.equal((await act(1, 'send', { ...gift, version: 1 })).status, 409)
  assert.deepEqual(errors, [])

  // --- C11 (#165): Local preset prompt consent, posting, hiding, reporting & reviewer flow ---
  const promptReviewers = pilotNames.slice(names.length)
  promptServer = await start(0, { reviewers: promptReviewers })
  const promptBase = 'http://127.0.0.1:' + promptServer.address().port
  const pApi = (i, body) => apiOn(promptBase, i, body)
  const pCurrent = async (i) => (await (await pApi(i)).json())[0]
  const pSend = async (i, type, fields = {}) => {
    const { id: rid, revision: rev } = await pCurrent(i)
    return pApi(i, { type, id: rid, revision: rev, ...fields })
  }

  await mkdir('/tmp/sledge-c11-screenshots', { recursive: true })

  const hostP = await playerOn(promptBase, 0, 1440)
  await choose(hostP, 'Room theme', 'Christmas Without Money')
  await click(hostP, 'List a postcard room')
  await see(hostP, 'Christmas Without Money')
  await click(hostP, 'Christmas Without Money')

  // Request seats for 1 (Author), 2 (Reader), 3 (Unapproved), 4 (Peer4), 5 (Peer5). Approve 1, 2, 4, 5 only.
  for (const i of [1, 2, 3, 4, 5]) {
    assert.equal((await pSend(i, 'request', { consent: true })).status, 200)
    if (i !== 3) assert.equal((await pSend(0, 'approve', { alias: (await pCurrent(i)).alias })).status, 200)
  }

  // 1. Seat approval alone does NOT opt Author or Reader into prompts.
  assert.equal((await pCurrent(1)).prompts, undefined)
  assert.equal((await pCurrent(2)).prompts, undefined)

  const authorP = await playerOn(promptBase, 1, 1440)
  await click(authorP, 'Christmas Without Money')
  await see(authorP, 'Prompt board unavailable')
  const authorConsent = authorP.getByRole('checkbox', { name: /Opt in to preset room prompts/i })
  assert.equal(await authorConsent.isChecked(), false)
  assert.equal(await authorP.getByRole('button', { name: 'Post preset answer' }).isDisabled(), true)
  // Zero free-text, upload, email, tel, or URL controls anywhere in prompt UI
  assert.equal(
    await authorP.locator('textarea, input[type="text"], input[type="file"], input[type="email"], input[type="tel"], input[type="url"]').count(),
    0,
  )
  await checkA11yAndLayout(authorP, 'c11-missing-board')

  const readerP = await playerOn(promptBase, 2, 390)
  await click(readerP, 'Christmas Without Money')
  await see(readerP, 'Prompt board unavailable')

  // 2. Neutral denial (403) for unapproved seat attempting promptConsent / prompt.
  assert.equal((await pSend(3, 'promptConsent', { policyVersion: 1, accepted: true })).status, 403)
  assert.equal((await pSend(3, 'prompt', { promptId: 'BooksOrCocoa', choice: 'Books' })).status, 403)
  const unapprovedP = await playerOn(promptBase, 3, 390)
  await click(unapprovedP, 'Christmas Without Money')
  await see(unapprovedP, 'Pending')
  assert.equal(await unapprovedP.getByRole('checkbox', { name: /Opt in to preset room prompts/i }).count(), 0)

  // 3. Author opts in via UI and posts Books (including keyboard interaction).
  await authorConsent.focus()
  await authorP.keyboard.press('Space')
  await see(authorP, 'No preset answers yet')
  assert.deepEqual((await pCurrent(1)).prompts, [])

  const booksRadio = authorP.getByRole('radio', { name: 'Books' })
  await booksRadio.focus()
  await authorP.keyboard.press('Space')
  assert.equal(await booksRadio.isChecked(), true)
  await authorP.getByRole('button', { name: 'Post preset answer' }).focus()
  await authorP.keyboard.press('Enter')
  const authorAlias = (await pCurrent(1)).alias
  await authorP.locator('[data-testid^="prompt-entry-"]').first().waitFor()
  const [firstPost] = (await pCurrent(1)).prompts
  assert.equal(firstPost.promptId, 'BooksOrCocoa')
  assert.equal(firstPost.choice, 'Books')
  assert.equal(firstPost.alias, authorAlias)
  assert.equal(await authorP.locator('.paper').evaluate((el) => /\bAsha\b/i.test(el.textContent ?? '')), false)
  assert.equal(await authorP.getByRole('button', { name: `Hide answer from ${authorAlias}` }).count(), 0)
  await checkA11yAndLayout(authorP, 'c11-active-board')
  await authorP.setViewportSize({ width: 1440, height: 860 })
  await authorP.screenshot({ path: '/tmp/sledge-c11-screenshots/prompt-board-1440.png', fullPage: true, animations: 'disabled' })
  await authorP.setViewportSize({ width: 390, height: 860 })
  await authorP.screenshot({ path: '/tmp/sledge-c11-screenshots/prompt-board-390.png', fullPage: true, animations: 'disabled' })
  await authorP.setViewportSize({ width: 1440, height: 860 })

  // 4. Immediate second post from Author returns 429 cooldown without wiping cards.
  expectedPostcardStatus = 429
  await authorP.getByRole('radio', { name: 'Cocoa' }).check()
  await click(authorP, 'Post preset answer')
  await authorP.getByText(/Cooldown \(429\)/i).waitFor()
  expectedPostcardStatus = 0
  await see(authorP, 'Christmas Without Money')
  assert.equal(await authorP.locator(`[data-testid="prompt-entry-${firstPost.contentId}"]`).count(), 1)
  assert.equal(await authorP.getByRole('button', { name: 'Post preset answer' }).isDisabled(), true)

  // 5. Stale revision on prompt mutation returns 409 and prompts refresh cleanly in UI.
  // readerP was loaded before Author opted in and posted, so its revision is stale.
  expectedPostcardStatus = 409
  await readerP.getByRole('checkbox', { name: /Opt in to preset room prompts/i }).click()
  await readerP.getByText(/Stale revision/i).first().waitFor()
  assert.equal(await readerP.getByRole('checkbox', { name: /Opt in to preset room prompts/i }).isChecked(), false)
  expectedPostcardStatus = 0
  await see(readerP, 'Christmas Without Money')
  await click(readerP, 'Refresh room')

  // 6. Reader opts in, sees Author's Books entry (alias only), hides it, and reports hidden item by contentId.
  await readerP.getByRole('checkbox', { name: /Opt in to preset room prompts/i }).click()
  const entryCard = readerP.locator(`[data-testid="prompt-entry-${firstPost.contentId}"]`)
  await entryCard.waitFor()
  assert.ok((await entryCard.textContent())?.includes(authorAlias))
  assert.ok((await entryCard.textContent())?.includes('Books'))
  assert.equal(await readerP.locator('.paper').evaluate((el) => /\bAsha\b/i.test(el.textContent ?? '')), false)

  await click(readerP, `Hide answer from ${authorAlias}`)
  await readerP.getByText('Hidden response').waitFor()
  const hiddenText = await entryCard.textContent()
  assert.ok(hiddenText?.includes(firstPost.contentId))
  assert.ok(!hiddenText?.includes('Books'))
  assert.ok(!hiddenText?.includes(authorAlias))
  assert.equal(await entryCard.locator('button').count(), 1)

  const reportBtn = readerP.getByRole('button', { name: `Report hidden answer ${firstPost.contentId}` })
  await reportBtn.focus()
  await readerP.keyboard.press('Enter')
  const reportDialog = readerP.getByRole('dialog')
  await reportDialog.waitFor()
  assert.equal(await reportDialog.locator('textarea, input[type="text"], input[type="file"], input[type="url"]').count(), 0)
  assert.ok(!(await reportDialog.textContent())?.includes(authorAlias))
  await checkA11yAndLayout(readerP, 'c11-report-dialog')
  await readerP.setViewportSize({ width: 1440, height: 860 })
  await readerP.screenshot({ path: '/tmp/sledge-c11-screenshots/prompt-report-dialog-1440.png', animations: 'disabled' })
  await readerP.setViewportSize({ width: 390, height: 860 })

  // Empty submit focuses first category radio and shows inline alert.
  await click(readerP, 'Send private report')
  await reportDialog.getByRole('alert').waitFor()
  assert.equal(await reportDialog.getByRole('radio', { name: 'Harassment' }).evaluate((el) => el.matches(':focus')), true)
  await reportDialog.getByRole('radio', { name: 'Privacy' }).check()
  await click(readerP, 'Send private report')
  await see(readerP, 'Private report received')
  await click(readerP, 'Done')
  assert.equal(await reportDialog.count(), 0)
  // Duplicate report returns 409 STALE.
  assert.equal((await pSend(2, 'reportPrompt', { contentId: firstPost.contentId, category: 'Privacy' })).status, 409)

  // 7. Steward sees prompt case with preset evidence and ZERO reporter identity; Host cannot read/review (403).
  const stewardCases = (await pCurrent(13)).cases
  assert.equal(stewardCases.length, 1)
  assert.deepEqual(stewardCases[0].prompt, {
    contentId: firstPost.contentId,
    promptId: 'BooksOrCocoa',
    choice: 'Books',
  })
  const readerAlias = (await pCurrent(2)).alias
  assert.equal(JSON.stringify(stewardCases).includes('Dev'), false)
  assert.equal(JSON.stringify(stewardCases).includes(readerAlias), false)
  assert.equal((await pCurrent(0)).cases, undefined)
  assert.equal(
    (await pSend(0, 'review', { caseId: stewardCases[0].id, action: 'Suspend', reason: 'Safety' })).status,
    403,
  )

  const stewardP = await playerOn(promptBase, 13, 1200)
  await click(stewardP, 'Christmas Without Money')
  const evidenceBox = stewardP.getByTestId(`case-prompt-evidence-${stewardCases[0].id}`)
  await evidenceBox.waitFor()
  const evidenceText = await evidenceBox.textContent()
  assert.ok(evidenceText?.includes('BooksOrCocoa'))
  assert.ok(evidenceText?.includes('Books'))
  assert.ok(evidenceText?.includes(firstPost.contentId))
  assert.equal(await stewardP.locator('.paper').evaluate((el) => /\bDev\b/i.test(el.textContent ?? '')), false)
  assert.equal(await stewardP.locator('.paper').evaluate((el, a) => (el.textContent ?? '').includes(a), readerAlias), false)
  await stewardP.screenshot({ path: '/tmp/sledge-c11-screenshots/steward-case-1200.png', fullPage: true, animations: 'disabled' })

  // 8. Steward suspends, Author appeals, Steward forbidden (403) on appeal, Backup restores.
  await choose(stewardP, 'Decision', 'Suspend')
  await choose(stewardP, 'Reason', 'Safety')
  await click(stewardP, 'Record decision')
  await refresh(authorP)
  await see(authorP, 'Board paused')
  await click(authorP, 'Appeal decision')
  assert.equal(
    (await pSend(13, 'review', { caseId: stewardCases[0].id, action: 'Restore', reason: 'Appeal upheld' })).status,
    403,
  )
  await refresh(stewardP)
  await see(stewardP, 'Independent appeal')
  assert.equal(await stewardP.getByRole('button', { name: 'Record decision' }).count(), 0)

  const backupP = await playerOn(promptBase, 14, 1200)
  await click(backupP, 'Christmas Without Money')
  await choose(backupP, 'Decision', 'Restore')
  await choose(backupP, 'Reason', 'Appeal upheld')
  await click(backupP, 'Record decision')
  await refresh(authorP)
  await authorP.locator(`[data-testid="prompt-entry-${firstPost.contentId}"]`).waitFor()

  // 9. Loss of reviewer coverage pauses the board and blocks prompt writes (PAUSED); restoring coverage restores board.
  assert.equal((await pSend(4, 'promptConsent', { policyVersion: 1, accepted: true })).status, 200)
  const peer4P = await playerOn(promptBase, 4, 390)
  await click(peer4P, 'Christmas Without Money')
  await peer4P.locator(`[data-testid="prompt-entry-${firstPost.contentId}"]`).waitFor()

  promptReviewers.pop()
  assert.equal((await pCurrent(4)).status, 'Paused')
  assert.equal((await pCurrent(4)).prompts, undefined)
  assert.equal((await pSend(4, 'prompt', { promptId: 'BooksOrCocoa', choice: 'Cocoa' })).status, 409)
  await refresh(peer4P)
  await see(peer4P, 'Board paused')

  promptReviewers.push('Backup')
  await refresh(peer4P)
  await peer4P.locator(`[data-testid="prompt-entry-${firstPost.contentId}"]`).waitFor()

  // 10. Author opts out -> prior answers disappear even if Author later opts back in.
  await refresh(authorP)
  await authorP.getByRole('checkbox', { name: /Opt in to preset room prompts/i }).click()
  await see(authorP, 'Prompt board unavailable')
  await refresh(peer4P)
  await see(peer4P, 'No preset answers yet')
  assert.equal(await peer4P.locator(`[data-testid="prompt-entry-${firstPost.contentId}"]`).count(), 0)

  await authorP.getByRole('checkbox', { name: /Opt in to preset room prompts/i }).click()
  await see(authorP, 'No preset answers yet')
  assert.deepEqual((await pCurrent(4)).prompts, [])

  // 11. Blur and account switch clear private prompt UI state.
  assert.equal((await pSend(4, 'prompt', { promptId: 'BooksOrCocoa', choice: 'Cocoa' })).status, 200)
  const [peerPost] = (await pCurrent(4)).prompts
  await refresh(readerP)
  await readerP.locator(`[data-testid="prompt-entry-${peerPost.contentId}"]`).waitFor()
  await readerP.getByRole('radio', { name: 'Books' }).check()
  await click(readerP, `Report answer from ${peerPost.alias}`)
  await readerP.getByRole('dialog').waitFor()
  await readerP.evaluate(() => window.dispatchEvent(new Event('blur')))
  assert.equal(await readerP.getByRole('dialog').count(), 0)
  assert.equal(await readerP.getByRole('radio', { name: 'Books' }).isChecked(), false)
  assert.equal(await readerP.locator(`[data-testid="prompt-entry-${peerPost.contentId}"]`).count(), 0)

  await refresh(readerP)
  await readerP.getByRole('radio', { name: 'Books' }).check()
  await choose(readerP, 'Playing as', names[4])
  await readerP.waitForURL('**/play/4?discover#' + (await pCurrent(4)).id)
  await readerP.locator(`[data-testid="prompt-entry-${peerPost.contentId}"]`).waitFor()
  assert.equal(await readerP.getByRole('radio', { name: 'Books' }).isChecked(), false)
  assert.equal(await readerP.locator('.paper').evaluate((el, a) => (el.textContent ?? '').includes(a), readerAlias), false)
  // Switch readerP context back to Reader (2) for block & post-draw checks.
  await choose(readerP, 'Playing as', names[2])
  await readerP.waitForURL('**/play/2?discover#' + (await pCurrent(2)).id)

  // 12. Personal block suppresses prompt visibility in both directions.
  assert.equal((await pSend(2, 'prompt', { promptId: 'BooksOrCocoa', choice: 'Cocoa' })).status, 200)
  const readerPost = (await pCurrent(2)).prompts.find((item) => item.alias === readerAlias)
  assert.ok(readerPost)
  assert.equal((await pSend(4, 'block', { alias: readerAlias })).status, 200)
  assert.equal((await pCurrent(4)).prompts.some((item) => item.contentId === readerPost.contentId), false)
  assert.equal((await pCurrent(2)).prompts.some((item) => item.contentId === peerPost.contentId), false)
  await refresh(peer4P)
  await see(peer4P, 'Personal block active')
  assert.equal(await peer4P.locator(`[data-testid="prompt-entry-${readerPost.contentId}"]`).count(), 0)

  // 13. After draw, prompt board is removed; postcard flow completes.
  assert.equal((await pSend(0, 'lock')).status, 200)
  for (const i of [0, 1, 2, 4, 5])
    assert.equal((await pSend(i, 'ready', { preference: 'Stars', avoid: [] })).status, 200)
  assert.equal((await pSend(0, 'draw')).status, 200)
  assert.equal((await pCurrent(1)).prompts, undefined)
  await refresh(authorP)
  await authorP.getByText(/Draw started/i).first().waitFor()
  assert.equal(await authorP.locator('[data-testid^="prompt-entry-"]').count(), 0)
  assert.equal(await authorP.getByRole('button', { name: 'Post preset answer' }).count(), 0)
  await authorP.setViewportSize({ width: 375, height: 850 })
  await authorP.screenshot({ path: '/tmp/sledge-c11-screenshots/post-draw-375.png', fullPage: true, animations: 'disabled' })
  await checkA11yAndLayout(authorP, 'c11-post-draw', [1200, 1440, 390, 375])

  // One approved postcard reaches the correct inbox, repeat send fails (409), and acknowledgement succeeds.
  await click(authorP, 'Open assignment')
  const recipientAlias = (await (await pSend(1, 'reveal')).json())[0].recipient
  assert.notEqual(recipientAlias, authorAlias)
  await click(authorP, 'Send postcard')
  await see(authorP, 'Postcard sent')
  assert.equal((await pSend(1, 'send', { ...gift, version: 1 })).status, 409)
  let targetIdx
  for (const i of [0, 2, 4, 5]) if ((await pCurrent(i)).alias === recipientAlias) targetIdx = i
  assert.ok(targetIdx !== undefined)
  const targetP = await playerOn(promptBase, targetIdx, 390)
  await targetP.getByRole('link', { name: 'Postcard inbox' }).click()
  await click(targetP, 'Christmas Without Money')
  await click(targetP, 'Read postcard')
  await see(targetP, 'From your Santa')
  await click(targetP, 'Acknowledge postcard')
  await see(targetP, 'Postcard received')

  assert.deepEqual(errors, [])
  console.log('Public directory passed')
} finally {
  await browser.close()
  promptServer?.close()
  if (promptServer) await once(promptServer, 'close')
  server.close()
  await once(server, 'close')
}

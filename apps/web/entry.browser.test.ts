import assert from 'node:assert/strict'
import { test } from 'node:test'
import { build } from 'esbuild'
import { chromium } from 'playwright'
import fixture from '../../packages/contracts/fixtures/wish.json' with { type: 'json' }

test('browser scrubs invitation before auth, keyboard accepts only the offered terms, no URL/storage leakage', async t => {
  const bundle = await build({ entryPoints: ['entry.ts'], platform: 'browser', bundle: true,
    write: false, globalName: 'entry', metafile: true })
  assert.ok(!Object.keys(bundle.metafile.inputs).some(p => /fixtures|services|matching/.test(p)))
  const browser = await chromium.launch()
  t.after(() => browser.close())
  const token = 'A'.repeat(43), { pins: _pins, ...player } = fixture.room
  const room = { ...player, mode: 'server-only', revision: 5 }
  const offer = { id: room.id, title: room.title, budgetINR: room.budgetINR, joinBy: room.joinBy,
    sendBy: room.sendBy, openAt: room.openAt, giftMode: room.giftMode, mode: room.mode,
    revision: 4, termsDigest: 'B'.repeat(42) + 'A' }
  for (const width of [320, 1440]) {
    const page = await browser.newPage({ viewport: { width, height: 800 } })
    const base = 'https://web.example/rooms/' + room.id
    const requests: { url: string, body?: unknown }[] = [], errors: string[] = []
    page.on('pageerror', e => errors.push(e.message))
    page.on('console', m => { if (m.type() === 'error') errors.push(m.text()) })
    await page.route('**/*', async route => {
      const req = route.request(), path = new URL(req.url()).pathname
      requests.push({ url: req.url(), body: req.postDataJSON() ?? undefined })
      if (path === '/rooms/' + room.id) return route.fulfill({ contentType: 'text/html',
        body: '<main><button>Sign in</button><button disabled>Accept terms</button><p role="status"></p></main>' })
      if (path.endsWith('/preview')) return route.fulfill({ json: offer })
      if (path.endsWith('/join')) return route.fulfill({ json: { data: room, revision: 5, activeVersion: null, serverTime: room.joinBy } })
      return route.abort()
    })
    await page.goto(base + '#token=' + token)
    await page.addScriptTag({ content: bundle.outputFiles[0].text })
    await page.addScriptTag({ content: `
      const [signIn, accept] = document.querySelectorAll('button')
      let auth
      const c = entry.createEntryController({ appOrigin: location.origin, apiOrigin: location.origin,
        auth: { accessToken: () => auth, start: async () => {
          if (location.hash || location.search) throw Error('unclean auth start')
          return new URL('https://auth.example/oauth2/authorize?state=opaque')
        } },
        render(v) {
          accept.disabled = !v.offer || !!v.busy
          document.querySelector('p').textContent = v.room ? 'Joined' : v.offer?.title ?? v.error?.code ?? ''
        }
      })
      c.captureInvite(new URL(location.href), path => history.replaceState(null, '', path))
      // Simulate a provider round trip; the real PKCE implementation is covered by C4.
      signIn.onclick = async () => { await c.signIn(); auth = 'fixture'; signIn.disabled = true }
      accept.onclick = () => c.accept('Friend', true)
      window.reopenLink = url => { c.captureInvite(new URL(url), path => history.replaceState(null, '', path)); return c.preview() }
    ` })
    assert.equal(page.url(), base)
    await page.getByRole('button', { name: 'Sign in' }).press('Enter')
    await page.waitForSelector('button:disabled:first-child')
    // Reopen the original link after the simulated clean callback.
    await page.evaluate(url => (window as unknown as { reopenLink: (u: string) => Promise<void> }).reopenLink(url), base + '#token=' + token)
    await page.getByText(offer.title).waitFor()
    await page.getByRole('button', { name: 'Accept terms' }).press('Enter')
    await page.getByText('Joined', { exact: true }).waitFor()
    assert.equal(page.url(), base)
    assert.ok(requests.every(r => !r.url.includes(token)))
    assert.deepEqual(requests.filter(r => r.url.endsWith('/join')).map(r => r.body),
      [{ token, alias: 'Friend', termsDigest: offer.termsDigest, consent: true }])
    assert.deepEqual(await page.evaluate(() => [sessionStorage.length, localStorage.length]), [0, 0])
    assert.ok(!(await page.locator('body').innerText()).includes(token))
    assert.deepEqual(errors, [])
    await page.close()
  }
})

import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { execFileSync } from 'node:child_process'
import { mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { build } from 'esbuild'
import { chromium } from 'playwright'
import { cuts } from './shots.mjs'

const out = 'dist/demo'
mkdirSync(out, { recursive: true })
const sam = readFileSync('docs/demo/sam-local.txt', 'utf8')
assert.equal(createHash('sha256').update(sam).digest('hex'), '002571b523955d0a801135dca5ba2bede0a689da1d70f95d862a1376cbde0f99')
const lines = sam.split('\n\n')
const assets = 'packages/ui/dist/assets/'
const css = readFileSync(assets + readdirSync(assets).find(name => name.endsWith('.css')), 'utf8')
const screen = (await build({ entryPoints: ['scripts/demo/screen.jsx'], bundle: true, write: false,
  jsx: 'automatic', define: { 'process.env.NODE_ENV': '"production"' } })).outputFiles[0].text
const browser = await chromium.launch()
const layout = readFileSync('scripts/demo/frame.html', 'utf8')
const errors = []
const timestamp = seconds => new Date(seconds * 1000).toISOString().slice(11, 19)
try {
  for (const [cut, shots] of Object.entries(cuts)) {
    let seconds = 0
    const playlist = [], narration = []
    for (const [duration, id, title, caption, card] of shots) {
      const page = await browser.newPage({ viewport: { width: 1920, height: 1080 }, reducedMotion: 'reduce' })
      page.on('pageerror', error => errors.push(error.name))
      page.on('console', msg => errors.push(msg.type()))
      await page.route('**/*', route => { errors.push('network'); return route.abort() })
      await page.setContent(layout)
      const aws = id.startsWith('sam')
      const proof = id === 'roots' || id === 'proof'
      const label = aws ? 'SAM local + DynamoDB Local, synthetic identities' :
        proof ? 'Devnet rehearsal   /   18 Dec 2026' : 'Server-only   /   Synthetic fixtures'
      const detail = aws ? lines.slice(Number(id.at(-1)), Number(id.at(-1)) + 2).join('\n\n') : card
      await page.evaluate(({ label, title, caption, detail, seconds, aws }) => {
        for (const [key, text] of Object.entries({ label, title, caption })) document.getElementById(key).textContent = text
        document.querySelector('time').textContent = new Date(seconds * 1000).toISOString().slice(14, 19)
        if (detail) {
          document.querySelector('iframe').remove()
          document.querySelector('article').textContent = detail
          if (aws) document.querySelector('article').className = 'terminal'
        }
      }, { label, title, caption, detail, seconds, aws })
      if (!detail) {
        const frame = page.frames()[1]
        await frame.setContent('<div id="root"></div>')
        await frame.addStyleTag({ content: css })
        await frame.evaluate(scene => { window.scene = scene }, id)
        await frame.addScriptTag({ content: screen })
        await frame.locator('main').waitFor({ timeout: 3000 })
        const body = await frame.locator('body').innerText()
        assert.doesNotMatch(body, /devnet|included|@|https?:|asgn-|[a-z0-9_-]{40}/i)
        if (id === 'staleV1') assert.doesNotMatch(body, /Member [57]\b/)
        if (id === 'sent' || id === 'purchaseReceivedComplete') {
          const step = id === 'sent' ? frame.locator('[aria-current="step"]') :
            frame.getByText('Delivery is confirmed for Member 7', { exact: false })
          assert.match(await step.innerText({ timeout: 3000 }), id === 'sent' ? /Sent/ : /Delivery is confirmed/)
          await step.evaluate(el => el.scrollIntoView({ block: 'center' }))
        }
        if (id.startsWith('openV')) {
          const name = id === 'openV1Included' ? 'Member 5' : 'Member 7'
          await frame.getByText('You are giving to ' + name).evaluate(el => el.scrollIntoView({ block: 'center' }))
        }
      }
      assert.ok(await page.evaluate(() => ['section','article','header'].every(selector => {
        const el = document.querySelector(selector)
        return el.scrollHeight <= el.clientHeight && el.scrollWidth <= el.clientWidth
      })), 'Overflow in ' + id)
      assert.deepEqual(errors, [])
      await page.screenshot({ path: out + '/' + id + '.png', animations: 'disabled' })
      await page.close()
      playlist.push("file '" + id + ".png'", 'duration ' + duration)
      narration.push(timestamp(seconds) + '   ' + caption)
      seconds += duration
    }
    assert.ok(seconds > 0 && seconds < 160)
    console.log(cut, seconds, 'seconds')
    writeFileSync(out + '/' + cut + '-narration.txt', narration.join('\n\n') + '\n')
    writeFileSync(out + '/' + cut + '.txt', [...playlist, playlist.at(-2)].join('\n') + '\n')
    if (process.argv.includes('--encode')) {
      const file = out + '/' + cut + '.mp4'
      execFileSync('ffmpeg', ['-loglevel', 'error', '-y', '-f', 'concat', '-i', out + '/' + cut + '.txt',
        '-t', String(seconds), '-vf', 'fps=24', '-c:v', 'libx264', '-preset', 'veryfast', '-tune', 'stillimage',
        '-pix_fmt', 'yuv420p', '-movflags', '+faststart', file])
      const actual = execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', file])
      assert.equal(Number(actual), seconds)
    }
  }
} finally { await browser.close() }

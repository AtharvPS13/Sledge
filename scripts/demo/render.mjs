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
function wrap(text) {
  if (text.length <= 42) return text
  const words = text.split(' ')
  const options = words.slice(1).map((_, i) => [words.slice(0, i+1).join(' '), words.slice(i+1).join(' ')])
  const width = lines => Math.max(...lines.map(line => line.length))
  return options.sort((a, b) => width(a) - width(b))[0].join('\n')
}

try {
  for (const [cut, shots] of Object.entries(cuts)) {
    let seconds = 0
    const playlist = [], narration = [], subtitles = []
    const total = shots.reduce((sum, [duration]) => sum + duration, 0)
    for (const [duration, id, title, caption, card] of shots) {
      const page = await browser.newPage({ viewport: { width: 1920, height: 1080 }, reducedMotion: 'reduce' })
      page.on('pageerror', error => errors.push(error.name))
      page.on('console', msg => errors.push(msg.type()))
      await page.route('**/*', route => { errors.push('network'); return route.abort() })
      await page.setContent(layout)
      const aws = id.startsWith('sam')
      const proof = id === 'roots' || id === 'proof'
      const label = aws ? 'SAM local + DynamoDB Local, synthetic identities' :
        proof ? 'Solana Devnet   /   18 Dec 2026' : id === 'end' ? 'Winter Hacks' : 'Server-only   /   Synthetic screens'
      const detail = aws ? lines.slice(Number(id.at(-1)), Number(id.at(-1)) + 2).join('\n\n') : card
      const chapter = proof ? 'Finalized Memos' : aws ? 'AWS local replay' :
        id === 'end' ? 'Winter Hacks' : id === 'staleV1' ? 'HTTP 409 · Stale' : 'Gift exchange'
      await page.evaluate(({ label, title, detail, chapter, aws, id }) => {
        document.querySelector('#label').textContent = label
        document.querySelector('#title').textContent = title
        document.querySelector('small').textContent = chapter
        if (detail) {
          document.querySelector('iframe').remove()
          const panel = document.querySelector('article')
          panel.textContent = detail
          if (aws) panel.className = 'terminal'
          if (id === 'roots') panel.className = 'records'
        }
      }, { label, title, detail, chapter, aws, id })
      if (!detail) {
        const frame = page.frames()[1]
        await frame.setContent('<div id="root"></div>')
        await frame.addStyleTag({ content: css })
        await frame.evaluate(scene => { window.scene = scene }, id)
        await frame.addScriptTag({ content: screen })
        await frame.locator('main').waitFor({ timeout: 3000 })
        // Let React move focus to the opened letter before choosing a crop.
        await frame.evaluate(() => new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done))))
        const body = await frame.locator('body').innerText()
        assert.doesNotMatch(body, /devnet|included|@|https?:|asgn-|[a-z0-9_-]{40}/i)
        if (id === 'staleV1') assert.doesNotMatch(body, /Member [57]\b/)
        const focus = {
          sent: '3. Sent', purchaseReceivedComplete: 'Delivery is confirmed for Member 7',
          openV1Included: 'You are giving to Member 5', openV2NeedsAck: 'You are giving to Member 7',
          staleV1: 'Your earlier letter version is out of date', sealed: 'Somewhere, a friend',
          exitPrompt: 'Withdraw from this gift exchange?', exitWithdrawn: 'You have left this exchange round',
          purchaseReservedProtected: 'Protected — locked against repair',
          revisionProtectedUnchanged: 'Your locked purchase was preserved',
          revisionReassignedSealed: 'Your letter was updated', protectionHold: 'Round paused to protect',
        }
        const target = frame.getByText(focus[id], { exact: false }).first()
        await target.evaluate((el, id) => {
          const box = el.getBoundingClientRect()
          const heading = document.querySelector('#exit-revision-heading, #purchase-room-heading')
          const showHeading = heading && !['sent', 'purchaseReceivedComplete'].includes(id)
          const top = showHeading ? heading.getBoundingClientRect().top - 16 : box.top + box.height / 2 - 120
          window.scrollBy(0, top)
        }, id, { timeout: 3000 })
        assert.ok(await target.evaluate(el => {
          const { top, bottom, left, width } = el.getClientRects()[0]
          return top >= 0 && bottom < innerHeight && el.contains(document.elementFromPoint(left + width / 2, (top + bottom) / 2))
        }), 'Hidden focus in ' + id)
      }
      for (const [part, text] of caption.split('|').entries()) {
        const length = part ? Math.ceil(duration / 2) : Math.floor(duration / 2)
        const cue = wrap(text)
        await page.evaluate(({ cue, progress }) => {
          document.querySelector('#caption').textContent = cue
          document.querySelector('progress').value = progress
        }, { cue, progress: (seconds + length) / total })
        assert.ok(await page.evaluate(() => ['section','article','header','footer'].every(selector => {
          const el = document.querySelector(selector)
          return el.scrollHeight <= el.clientHeight && el.scrollWidth <= el.clientWidth
        })), 'Overflow in ' + id)
        assert.deepEqual(errors, [])
        const image = cut + '-' + id + '-' + part + '.png'
        await page.screenshot({ path: out + '/' + image, animations: 'disabled' })
        playlist.push("file '" + image + "'", 'duration ' + length)
        narration.push(timestamp(seconds) + '   ' + text)
        subtitles.push([subtitles.length + 1, timestamp(seconds) + ',000 --> ' + timestamp(seconds + length) + ',000', cue].join('\n'))
        seconds += length
      }
      await page.close()
    }
    writeFileSync(out + '/' + cut + '.srt', subtitles.join('\n\n') + '\n')
    assert.ok(seconds > 0 && seconds < 160)
    console.log(cut, seconds, 'seconds')
    writeFileSync(out + '/' + cut + '-narration.txt', narration.join('\n\n') + '\n')
    writeFileSync(out + '/' + cut + '.txt', [...playlist, playlist.at(-2)].join('\n') + '\n')
    if (process.argv.includes('--encode')) {
      const file = out + '/' + cut + '.mp4'
      execFileSync('ffmpeg', ['-loglevel', 'error', '-y', '-f', 'concat', '-i', out + '/' + cut + '.txt',
        '-t', String(seconds), '-vf', 'fps=24', '-c:v', 'libx264', '-preset', 'veryfast', '-tune', 'stillimage',
        '-pix_fmt', 'yuv420p', '-movflags', '+faststart', file])
    }
  }
} finally { await browser.close() }

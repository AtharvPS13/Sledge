const fs = require('fs'),
  http = require('http'),
  { chromium } = require('playwright')
const [, , w, job = 'film', lane = 'roof', rider = '0'] = process.argv,
  width = +w,
  height = width < 600 ? 844 : 900
if (
  ![390, 1440].includes(width) ||
  !['base', 'perf', 'film', 'final'].includes(job) ||
  !['roof', 'low', 'miss'].includes(lane) ||
  !['0', '1', '2'].includes(rider)
)
  throw Error('Expected width, mode, route and rider')
const dir = 'test-results/measure-' + job + width + lane + rider
fs.mkdirSync(dir, { recursive: true })
const root = 'dist/release/site/'
const server = http
  .createServer((req, res) => {
    const file = req.url === '/cold' ? '404.html' : req.url.slice(1)
    if (!/^[a-z0-9-]+\.(html|css|js|woff2)$/.test(file) || !fs.existsSync(root + file)) {
      res.writeHead(404)
      res.end()
      return
    }
    res.writeHead(file === '404.html' ? 404 : 200, {
      'content-type': file.endsWith('.html')
        ? 'text/html'
        : file.endsWith('.css')
          ? 'text/css'
          : file.endsWith('.js')
            ? 'text/javascript'
            : 'font/woff2',
      'cache-control': 'no-store',
      'referrer-policy': 'no-referrer',
    })
    res.end(fs.readFileSync(root + file))
  })
  .listen(0, '127.0.0.1')
;(async () => {
  const b = await chromium.launch({ args: ['--enable-unsafe-swiftshader'] })
  const ctx = await b.newContext({
    viewport: { width, height },
    hasTouch: width < 600,
    ...(job === 'film' || job === 'final' ? { recordVideo: { dir, size: { width, height } } } : {}),
  })
  if (job === 'final')
    await ctx.addInitScript(() => {
      window.captureAudio = true
    })
  const p = await ctx.newPage()
  const client = await ctx.newCDPSession(p)
  p.on('pageerror', (e) => console.log('ERROR', e))
  p.on('console', (m) => {
    if (m.type() !== 'warning') console.log(m.text().slice(0, 150))
  })
  const calls = []
  p.on('request', (r) => calls.push(r.url()))
  await p.addInitScript(
    ({ lane }) => {
      const rand = Math.random
      Math.random = () => {
        Math.random = rand
        return 24 / 4294967296
      }
      if (window.captureAudio) {
        const orig = AudioNode.prototype.connect
        AudioNode.prototype.connect = function (dest, ...args) {
          if (dest === this.context.destination && !window.track) {
            const sink = this.context.createMediaStreamDestination()
            orig.call(this, sink)
            const recorder = (window.track = new MediaRecorder(sink.stream))
            const frames = []
            recorder.ondataavailable = (e) => frames.push(e.data)
            window.soundtrack = new Promise(
              (resolve) =>
                (recorder.onstop = async () => {
                  const data = new Uint8Array(await new Blob(frames).arrayBuffer())
                  let result = ''
                  for (let i = 0; i < data.length; i += 4096)
                    result += String.fromCharCode(...data.subarray(i, i + 4096))
                  resolve(btoa(result))
                }),
            )
            recorder.start()
          }
          return orig.call(this, dest, ...args)
        }
      }
      const raf = window.requestAnimationFrame.bind(window)
      let prior,
        lastButton = '',
        previous = 0
      window.times = []
      const key = (k, type = 'keydown') =>
        document.activeElement.dispatchEvent(new KeyboardEvent(type, { key: k, bubbles: true, cancelable: true }))
      window.requestAnimationFrame = (callback) =>
        raf((t) => {
          const text = document.querySelector('.metres')?.textContent
          if (text) {
            const d = parseInt(text)
            if (t > prior) times.push([d, t - prior])
            prior = t
            const which = (a, b) => d >= a && d < b
            let steer = which(271, lane === 'low' ? 275 : 274)
              ? 'd'
              : which(299, 300) || which(318, 321)
                ? 'a'
                : which(39, 42)
                  ? 'd'
                  : which(103, 108)
                    ? 'a'
                    : which(159, lane === 'roof' ? 165 : lane === 'miss' ? 164 : 159)
                      ? 'd'
                      : which(245, 250) && lane === 'roof'
                        ? 'a'
                        : ''
            if (lastButton !== steer) {
              if (lastButton) key(lastButton, 'keyup')
              if (steer) key(steer)
              lastButton = steer
            }
            for (const n of [49, 93, 153, 226, 273, 326, 346, 392]) {
              if (previous < n && d >= n && !(n === 226 && lane === 'roof')) key('ArrowUp')
            }
            if (lane !== 'low') {
              if (previous < 169 && d >= 169) key('b')
              if (previous < 178 && d >= 178 && lane === 'roof') key('ArrowUp')
              if (previous < 245 && d >= 245) key('ArrowUp')
            }
            if (previous !== d && d % 10 === 0) console.log(d + ' ' + document.querySelector('.cue').innerText)
            previous = d
          }
          callback(t)
        })
    },
    { lane },
  )
  await p.goto('http://127.0.0.1:' + server.address().port + '/cold')
  await p.waitForTimeout(250)
  const snap = (name) => p.screenshot({ path: dir + '/' + name + '.png' })
  const resources = await p.evaluate(() =>
    [...performance.getEntriesByType('navigation'), ...performance.getEntriesByType('resource')].map((r) => [
      new URL(r.name).pathname,
      r.transferSize,
      r.encodedBodySize,
    ]),
  )
  console.log(b.version(), resources)
  await snap('idle')
  if (job === 'base') fs.writeFileSync(dir + '/data.json', JSON.stringify({ resources }))
  if (job !== 'base') {
    const count = calls.length
    await p.locator('[data-alpine-launch]').click()
    for (let i = 0; i < +rider; i++) await p.locator('[data-do=next]').click()
    await p.waitForTimeout(950)
    await snap('board')
    const gpu = await p.evaluate(() => {
      let gl = document.querySelector('canvas').getContext('webgl')
      return gl?.getParameter(gl.getExtension('WEBGL_debug_renderer_info').UNMASKED_RENDERER_WEBGL)
    })
    console.log({ gpu })
    await p.locator('[data-do=start]').click()
    if (width < 600 && job === 'perf') await client.send('Emulation.setCPUThrottlingRate', { rate: 4 })
    if (job === 'film' || job === 'final')
      for (const d of [17, 46, 78, 92, 112, 160, 172, 182, 189, 202, 234, 249, 265, 306, 360, 398]) {
        await p.waitForFunction(
          (d) => parseInt(document.querySelector('.metres')?.innerText) >= d || document.querySelector('.ticket'),
          d,
          { timeout: 25000 },
        )
        await snap('at' + d)
      }
    await p.locator('.ticket').waitFor({ timeout: 95000 })
    if (job === 'final') {
      const audio = await p.evaluate(() => {
        window.track.stop()
        return window.soundtrack
      })
      fs.writeFileSync(dir + '/audio.webm', Buffer.from(audio, 'base64'))
    }
    await p.waitForTimeout(650)
    await snap('ticket')
    console.log(await p.locator('.ticket').innerText(), calls.slice(count))
    const times = await p.evaluate(() => window.times)
    let result = { gpu, resources, times, extra: calls.slice(count) }
    for (const [a, b] of [
      [0, 404],
      [155, 266],
      [275, 368],
    ]) {
      let ms = times
        .filter((t) => t[0] >= a && t[0] < b)
        .map((t) => t[1])
        .sort((x, y) => x - y)
      const stats = {
        n: ms.length,
        p50: ms[Math.floor(ms.length * 0.5)],
        p95: ms[Math.floor(ms.length * 0.95)],
        fps: (ms.length * 1000) / ms.reduce((a, b) => a + b, 0),
      }
      result[a] = stats
      console.log(a, stats)
    }
    fs.writeFileSync(dir + '/data.json', JSON.stringify(result))
    if ((job === 'film' || job === 'final') && (await p.locator('[data-do=watch]').count())) {
      await p.locator('[data-do=watch]').click()
      await p.waitForTimeout(2800)
      await snap('replay')
      await p.locator('[data-do=skip]').click()
      await p.locator('[data-do=start]').click()
      await p.waitForTimeout(2400)
      await snap('retry')
    }
  }
  await ctx.close()
  await b.close()
  server.close()
})().catch((e) => {
  console.error(e)
  process.exit(1)
})

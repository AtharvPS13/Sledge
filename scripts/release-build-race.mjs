// Run after the guarded release build. Measure each response independently.
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { createRequire } from 'node:module'
import { gzipSync } from 'node:zlib'

const gzip = (bytes) => gzipSync(bytes, { level: 9 }).length
const files = {}
for (const name of ['404.html', 'lost.css', 'lost.js', 'site.js', 'alpine.js', 'models.js']) {
  files[name] = await readFile('dist/release/site/' + name)
  console.log(name, files[name].length, 'raw,', gzip(files[name]), 'gzip-9')
}
const resources = [...files['404.html'].toString().matchAll(/<(?:link|script|img|source)\b[^>]*(?:src|href)="([^"]+)"/g)]
assert.deepEqual(resources.map(([, path]) => path).sort(), ['/lost.css', '/lost.js'])
assert.doesNotMatch(files['lost.css'].toString(), /@import|url\(/)
assert.doesNotMatch(
  files['site.js'].toString(),
  /Aboard the Express|North Star ready|gl_Position|data-alpine-launch/,
)
assert.doesNotMatch(files['lost.js'].toString(), /North Star ready|gl_Position|new AudioContext/)
assert.match(files['alpine.js'].toString(), /North Star ready/)
const cold = ['404.html', 'lost.css', 'lost.js'].reduce((total, name) => total + gzip(files[name]), 0)
console.log('Cold 404', cold)
const game = ['lost.css', 'lost.js', 'alpine.js', 'models.js']
const withinBudget = (shell, total) => shell < 65536 && total <= 5000000
assert.ok(withinBudget(65535, 5000000))
assert.ok(!withinBudget(65536, 5000000))
assert.ok(!withinBudget(65535, 5000001))
const total = game.reduce((sum, name) => sum + gzip(files[name]), 0)
const raw = game.reduce((sum, name) => sum + files[name].length, 0)
console.log('Complete game', raw, 'raw,', total, 'gzip-9')
assert.ok(withinBudget(cold, total) && raw <= 5000000)

// Rebuild the same revision without the two launcher lines. Unrelated changes
// in the rest of the app must neither consume nor subsidise the launcher budget.
const { build } = createRequire(new URL('../services/api/rooms/package.json', import.meta.url))('esbuild')
const control = await build({
  entryPoints: ['apps/web/site/main.tsx'],
  bundle: true,
  write: false,
  platform: 'browser',
  format: 'esm',
  target: 'es2022',
  jsx: 'automatic',
  plugins: [
    {
      name: 'without-launcher',
      setup(builder) {
        builder.onLoad({ filter: /[/\\]site[/\\]Account\.tsx$/ }, async ({ path }) => {
          const source = await readFile(path, 'utf8')
          assert.match(source, /<Play\/>/)
          return {
            loader: 'tsx',
            contents: source.replace("import { Play } from './Play.tsx'", '').replace('<Play/>', ''),
          }
        })
      },
    },
  ],
})
const extra = gzip(files['site.js']) - gzip(control.outputFiles[0].contents)
console.log('Launcher gzip-9 delta', extra)
assert.ok(extra <= 2048)

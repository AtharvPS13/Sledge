// Build production entry points from an explicit allowlist. The gallery and local
// probe have their own commands and must never feed a release artifact.
import { createRequire, isBuiltin } from 'node:module';
import { mkdir, writeFile, readFile, readdir } from 'node:fs/promises';
import { resolve, dirname, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const entries = [
  ['site/site.js','apps/web/site/main.tsx','browser'],
  ['site/reader.js','apps/web/site/reader.ts','browser'],
  ['site/room-proof.js','apps/web/site/room-proof.ts','browser'],
  ['site/alpine.js','apps/web/site/alpine.mjs','browser'],
  ['site/models.js','apps/web/site/models.mjs','browser'],
  ['site/lost.js','apps/web/site/lost.mjs','browser'],
  ['web/entry.js', 'apps/web/entry.ts', 'browser'],
  ['web/public-preview.js', 'apps/web/public-preview.ts', 'browser'],
  ['web/controller.js', 'apps/web/controller.ts', 'browser'],
  ['web/auth.js', 'services/api/auth/browser.ts', 'browser'],
  ['web/ui.js', 'packages/ui/src/index.ts', 'browser'],
  ['api/handler.js', 'services/api/rooms/lambda.ts', 'node'],
];
const productionSources = new Set([
  ...entries.map(entry => entry[1]),
  'apps/web/site/actions.mjs',
  'apps/web/site/private.tsx',
  'apps/web/site/Station.tsx',
  'apps/web/site/Scenery.tsx',
  'apps/web/site/Discover.tsx',
  'apps/web/site/Story.tsx',
  'apps/web/site/Passenger.tsx',
  'apps/web/site/Directory.tsx',
  'apps/web/site/Postcard.tsx',
  'apps/web/site/PostcardSafety.tsx',
  'packages/ui/src/components/PromptBoard.tsx',
  'packages/ui/src/contracts/localPrompt.ts',
  'apps/web/site/Booking.tsx',
  'apps/web/site/Dropdown.tsx',
  'apps/web/site/Account.tsx',
  'apps/web/site/Play.tsx',
  'apps/web/site/Carriage.tsx',
  'apps/web/site/Letters.tsx',
  'apps/web/site/Parcel.tsx',
  'apps/web/site/Recovery.tsx',
  'packages/contracts/index.ts',
  'packages/matching/draw.ts',
  'packages/verification/index.ts',
  'packages/verification/record.ts',
  'packages/verification/verify.ts',
  'packages/ui/src/tokens.ts',
  ...['Typography', 'Button', 'Stamp', 'Notice', 'Fields', 'ConfirmDialog', 'LetterShell',
    'TermsStrip', 'ReadyList', 'WishCard', 'PairPicker', 'Envelope', 'ReceiptPanel',
    'FulfilmentStepper', 'ReportSheet', 'ThemePreviewCard']
    .map(name => 'packages/ui/src/components/' + name + '.tsx'),
  ...['entry', 'rooms', 'wishWait', 'reveal', 'purchaseExit', 'safety', 'themes', 'themeExamples']
    .map(name => 'packages/ui/src/contracts/' + name + '.ts'),
  ...['Welcome', 'SignInRecovery', 'TermsEditor', 'HostRoom', 'InviteAccept', 'WishAndVeto',
    'WaitingProgress', 'RevealLetter', 'ReceiptDetails', 'PurchaseProgress', 'ExitAndRevision',
    'SafetySurfaces', 'FestivalThemes']
    .map(name => 'packages/ui/src/screens/' + name + 'Screen.tsx'),
  'services/api/auth/config.ts',
  'services/api/auth/principal.ts',
  ...['postcards', 'anchor', 'commands', 'draw', 'lambda-adapter', 'privacy', 'progress', 'repair', 'rooms', 'seats', 'transport']
    .map(name => 'services/api/rooms/' + name + '.ts'),
  'services/publisher/job.ts',
  'services/publisher/reader.ts',
  'services/publisher/message.ts',
]);

export function checkReleaseEnvironment(env) {
  if (env.STAGE === 'local' || Object.keys(env).some(name =>
    /^(?:VITE_)?(?:DDB_ENDPOINT|FIXTURE_NAMESPACE|LOCAL_AUTH_MODE|LOCAL_CLOCK|TEST_IDENTITY|SEED_ENDPOINT)$/.test(name) ||
    /^AWS_ENDPOINT_URL(?:_|$)/.test(name))) {
    throw new Error('Local configuration is forbidden in release builds');
  }
  if (Object.keys(env).some(name => name.startsWith('VITE_'))) {
    throw new Error('Browser environment overrides are forbidden in release builds');
  }
}

// Reject literal assignments before writing any output. Never include matching content in diagnostics.
export function checkReleaseText(text) {
  const credential = /^(?:client_?secret|(?:aws_?)?secret_?access_?key|(?:email_?mac|private|signing|api|rpc)_?key|password|(?:access|refresh|id|api)_?token)$/i;
  // A quoted field in a conditional expression is not an object property.
  const literals = text.matchAll(/(?:\b(\w+)\s*=|[{,]\s*["']?(\w+)["']?\s*:)\s*["'`][^"'`\r\n]/g);
  if (/-----BEGIN (?:[A-Z0-9]+ )*PRIVATE KEY-----/.test(text) ||
      literals.some(([, variable, property]) => credential.test(variable ?? property))) {
    throw new Error('Embedded credentials are forbidden in release files');
  }
}

export function checkReleaseGraph(meta) {
  for (const path of Object.keys(meta.inputs)) {
    const normalized = relative(root, resolve(root, path)).replaceAll('\\', '/');
    if (!productionSources.has(normalized) && (normalized.startsWith('../') || !/^(?:[^/]+\/)*node_modules\//.test(normalized))) {
      throw new Error('Unreviewed release input: ' + normalized);
    }
    // A dynamic external import can bypass the input list. Only Node built-ins
    // reported by esbuild as externals may be left unresolved.
    for (const item of meta.inputs[path].imports) {
      if (item.external && !isBuiltin(item.path)) {
        throw new Error('External release import: ' + item.path);
      }
    }
  }
}

export async function releaseBuild(dest, lambdaOnly = false, env = process.env) {
  checkReleaseEnvironment(env);
  const { build } = createRequire(new URL('../services/api/rooms/package.json', import.meta.url))('esbuild');
  const results = [];
  const sources = new Set();
  for (const [name, input, platform] of lambdaOnly ? entries.slice(-1) : entries) {
    const result = await build({
      absWorkingDir: root, entryPoints: [input], bundle: true, write: false, metafile: true,
      minify: name === 'site/alpine.js' || name === 'site/lost.js' || name === 'site/reader.js' || name === 'site/room-proof.js',
      platform, format: platform === 'node' ? 'cjs' : 'esm',
      target: platform === 'node' ? 'node24' : 'es2022', jsx: 'automatic',
      outfile: resolve(dest, lambdaOnly ? 'handler.js' : name), sourcemap: false,
    });
    if (['site/site.js', 'site/lost.js'].includes(name) &&
        ['lost', 'alpine', 'models'].some(id => input !== 'apps/web/site/' + id + '.mjs' &&
          result.metafile.inputs['apps/web/site/' + id + '.mjs'])) {
      throw new Error("Race code in the initial app");
    }
    checkReleaseGraph(result.metafile);
    for (const path of Object.keys(result.metafile.inputs)) {
      if (productionSources.has(path)) sources.add(path);
    }
    results.push(...result.outputFiles);
  }
  // Check reviewed source as well as the emitted code: bundling removes unused assignments.
  for (const path of sources) checkReleaseText(await readFile(resolve(root, path), 'utf8'));
  if (!lambdaOnly) for (const name of ['index.html','404.html','lost.css','receipts.html','receipts.css','actions.css','postcard.css','site.css','station.css','booking.css','coach.css','station.svg','carriage.svg','coach.svg',
    'letters.css','scenery.css','sorting.svg','morning.svg','signal.svg',
    'libre-caslon.woff2','barlow.woff2','dm-sans.woff2','fonts.txt']) {
    results.push({path:resolve(dest,'site',name),contents:await readFile(resolve(root,'apps/web/site',name))})
  }
  if (!lambdaOnly) {
    const site = resolve(dest, 'site');
    const allowed = new Set(results.map(file => file.path));
    // Resolve imports at build time so accessibility tools can use the real sheets under strict CSP.
    for (const name of ['site.css', 'lost.css', 'receipts.css']) {
      const styles = await build({
        absWorkingDir: resolve(root, 'apps/web/site'), entryPoints: [name], bundle: true,
        write: false, metafile: true, external: ['*.svg', '*.woff2'], outfile: resolve(site, name),
      });
      const approved = path => allowed.has(resolve(site, path)) && dirname(resolve(site, path)) === site;
      for (const [path, sheet] of Object.entries(styles.metafile.inputs)) {
        if (!approved(path) || sheet.imports.some(ref => !approved(ref.path))) {
          throw new Error('Unreviewed website stylesheet input');
        }
      }
      results.find(file => file.path === resolve(site, name)).contents = styles.outputFiles[0].contents;
    }
    await mkdir(site, { recursive: true });
    const previous = await readdir(site, { withFileTypes: true });
    if (previous.some(file => !file.isFile() || !allowed.has(resolve(site, file.name)))) {
      throw new Error('Use a clean website output directory. Keep runtime settings separate.');
    }
  }
  const decoder = new TextDecoder();
  for (const file of results) {
    if (!file.path.endsWith('.woff2')) checkReleaseText(decoder.decode(file.contents));
  }
  for (const file of results) {
    await mkdir(dirname(file.path), { recursive: true });
    await writeFile(file.path, file.contents);
  }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const lambdaOnly = process.argv[2] === '--lambda';
  if (lambdaOnly && !process.argv[3]) throw new Error('Missing Lambda artifact directory');
  await releaseBuild(lambdaOnly ? process.argv[3] : resolve(root, 'dist/release'), lambdaOnly);
  console.log('Verified release bundle inputs');
}

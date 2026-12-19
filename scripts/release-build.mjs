// Build production entry points from an explicit allowlist. The gallery and local
// probe have their own commands and must never feed a release artifact.
import { createRequire, isBuiltin } from 'node:module';
import { mkdir, writeFile, readFile } from 'node:fs/promises';
import { resolve, dirname, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const entries = [
  ['site/site.js','apps/web/site/main.tsx','browser'],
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
  'apps/web/site/private.tsx',
  'apps/web/site/Station.tsx',
  'apps/web/site/Discover.tsx',
  'apps/web/site/Story.tsx',
  'apps/web/site/Passenger.tsx',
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
]);

export function checkReleaseEnvironment(env) {
  if (env.STAGE === 'local' || Object.keys(env).some(name =>
    /^(?:VITE_)?(?:DDB_ENDPOINT|FIXTURE_NAMESPACE|LOCAL_AUTH_MODE|LOCAL_CLOCK|TEST_IDENTITY|SEED_ENDPOINT)$/.test(name) ||
    /^AWS_ENDPOINT_URL(?:_|$)/.test(name))) {
    throw new Error('Local configuration is forbidden in release builds');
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
  for (const [name, input, platform] of lambdaOnly ? entries.slice(-1) : entries) {
    const result = await build({
      absWorkingDir: root, entryPoints: [input], bundle: true, write: false, metafile: true,
      minify: name === 'site/lost.js',
      platform, format: platform === 'node' ? 'cjs' : 'esm',
      target: platform === 'node' ? 'node24' : 'es2022', jsx: 'automatic',
      outfile: resolve(dest, lambdaOnly ? 'handler.js' : name), sourcemap: false,
    });
    if (name === "site/site.js" && result.metafile.inputs["apps/web/site/lost.mjs"]) {
      throw new Error("Race code in the initial app");
    }
    checkReleaseGraph(result.metafile);
    results.push(...result.outputFiles);
  }
  if (!lambdaOnly) for (const name of ['index.html','404.html','lost.css','site.css','station.css','booking.css','coach.css','station.svg','carriage.svg','coach.svg',
    'letters.css','sorting.svg','morning.svg','signal.svg',
    'libre-caslon.woff2','barlow.woff2','dm-sans.woff2','fonts.txt']) {
    results.push({path:resolve(dest,'site',name),contents:await readFile(resolve(root,'apps/web/site',name))})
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

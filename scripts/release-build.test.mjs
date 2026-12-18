import assert from 'node:assert/strict';
import { test } from 'node:test';
import { execFileSync } from 'node:child_process';
import { checkReleaseEnvironment, checkReleaseGraph, releaseBuild } from './release-build.mjs';
import { mkdtemp, readdir, rm } from 'node:fs/promises';
import { join } from 'node:path';
import { tmpdir } from 'node:os';

test('release builds reject local and test configuration even when empty', async () => {
  checkReleaseEnvironment({ STAGE: 'staging' });
  for (const name of ['LOCAL_AUTH_MODE', 'LOCAL_CLOCK', 'FIXTURE_NAMESPACE', 'DDB_ENDPOINT',
    'TEST_IDENTITY', 'SEED_ENDPOINT', 'VITE_LOCAL_AUTH_MODE', 'VITE_LOCAL_CLOCK', 'AWS_ENDPOINT_URL_DYNAMODB']) {
    assert.throws(() => checkReleaseEnvironment({ [name]: '' }), /Local configuration/);
  }
  assert.throws(() => checkReleaseEnvironment({ STAGE: 'local' }), /Local configuration/);
  const path = await mkdtemp(join(tmpdir(), 'sledge-guard-'));
  try {
    await assert.rejects(releaseBuild(path, true, { LOCAL_CLOCK: '0' }), /Local configuration/);
    assert.deepEqual(await readdir(path), []);
  } finally { await rm(path, { recursive: true, force: true }); }
});

test('release input graph denies gallery, local identity, clock, seeds and unknown code', () => {
  const meta = name => ({ inputs: { [name]: { imports: [] } } });
  checkReleaseGraph(meta('apps/web/controller.ts'));
  checkReleaseGraph(meta('apps/web/public-preview.ts'));
  checkReleaseGraph(meta('packages/ui/src/contracts/themeExamples.ts'));
  checkReleaseGraph(meta('packages/ui/src/screens/RevealLetterScreen.tsx'));
  for (const source of ['apps/web/local/app.tsx', 'apps/web/local/server.ts', 'apps/web/site/offline.mjs', 'infra/local/http.ts', 'apps/web/local-auth.ts', 'apps/web/fixture-clock.ts',
    'packages/ui/src/fixtures/u5Reveal.ts', 'packages/ui/src/fixtures/u7Themes.ts', 'packages/ui/src/screens/UnreviewedScreen.tsx',
    'packages/ui/src/screens/RevealLetterScreen.test.tsx',
    'services/api/rooms/seed.ts', 'services/api/rooms/replay.local.ts',
    'packages/ui/src/gallery/main.tsx', 'packages/contracts/fixtures.ts', 'packages/verification/vectors.ts']) {
    assert.throws(() => checkReleaseGraph(meta(source)), /Unreviewed release input/);
  }
  assert.throws(() => checkReleaseGraph({ inputs: { 'apps/web/controller.ts': { imports: [
    { external: true, path: './fixture-clock.ts' },
  ] } } }), /External release import/);
});

test('local secret and trace paths stay ignored, example configuration stays visible', () => {
  for (const path of ['.env', 'apps/web/.env.local', 'services/api/rooms/.env.production',
    'id.json', 'wallets/export.json', 'services/publisher/wallet-devnet.json', 'my.keypair.json',
    'test-results/test/trace.zip', 'packages/ui/playwright-report/index.html', 'dist/release/api/handler.js']) {
    assert.ok(execFileSync('git', ['check-ignore', '--no-index', path], { encoding: 'utf8' }).trim());
  }
  assert.throws(() => execFileSync('git', ['check-ignore', '--no-index', '.env.example'], { stdio: 'ignore' }),
    { status: 1 });
});

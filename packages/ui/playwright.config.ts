import { existsSync } from 'node:fs';
import { chromium, defineConfig, devices } from '@playwright/test';

const hasBundledChromium = existsSync(chromium.executablePath());
const hasSystemChrome =
  existsSync('/opt/google/chrome/chrome') || existsSync('/usr/bin/google-chrome');

const browserOverride = process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH
  ? { launchOptions: { executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH } }
  : process.env.PLAYWRIGHT_CHANNEL
    ? { channel: process.env.PLAYWRIGHT_CHANNEL }
    : !process.env.CI && !hasBundledChromium && hasSystemChrome
      ? { channel: 'chrome' }
      : {};

export default defineConfig({
  testDir: './e2e',
  outputDir: './test-results',
  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 1 : 0,
  reporter: 'list',
  use: {
    baseURL: 'http://127.0.0.1:4173',
    trace: 'on-first-retry',
  },
  projects: [
    {
      name: 'chromium',
      use: {
        ...devices['Desktop Chrome'],
        ...browserOverride,
      },
    },
  ],
  webServer: {
    command: 'npm run ui:gallery -- --host 127.0.0.1 --port 4173 --strictPort',
    url: 'http://127.0.0.1:4173',
    reuseExistingServer: !process.env.CI,
    timeout: 30_000,
  },
});

const { defineConfig } = require('@playwright/test');

const port = 4174;
const baseURL = `http://127.0.0.1:${port}`;

module.exports = defineConfig({
  testDir: './tests-ui',
  // Keep node:test files in this directory out of the Playwright collection.
  testMatch: /layout-invariants\.spec\.js$/,
  timeout: 60_000,
  expect: { timeout: 5_000 },
  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  retries: 1,
  workers: 2,
  reporter: [
    ['list'],
    ['html', { open: 'never', outputFolder: 'output/ui-layout/html' }],
    ['json', { outputFile: 'output/ui-layout/pw-results.json' }],
  ],
  use: {
    baseURL,
    reducedMotion: 'reduce',
    serviceWorkers: 'block',
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  webServer: {
    command: `node scripts/dev-server.mjs --port=${port}`,
    url: baseURL,
    reuseExistingServer: !process.env.CI,
    timeout: 30_000,
  },
  projects: [
    {
      name: 'v360',
      use: { browserName: 'chromium', viewport: { width: 360, height: 780 }, deviceScaleFactor: 1 },
    },
    {
      name: 'v768',
      use: { browserName: 'chromium', viewport: { width: 768, height: 1024 }, deviceScaleFactor: 1 },
    },
    {
      name: 'v1280',
      use: { browserName: 'chromium', viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1 },
    },
    // Native history restoration varies by engine. Exercise the whole draft
    // handoff in the layout job's pinned image, with service requests mocked.
    ...['webkit', 'firefox'].map(browserName => ({
      name: `letters-${browserName}`,
      testDir: './tests',
      testMatch: /letters-form\.spec\.js$/,
      use: { browserName, viewport: { width: 320, height: 780 }, isMobile: browserName === 'webkit', hasTouch: true },
    })),
  ],
});

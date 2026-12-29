const path = require('node:path');
const { defineConfig } = require('@playwright/test');
const shared = require('./playwright.ui.config.cjs');

const port = Number(process.env.UI_VISUAL_PORT || 4175);
const baseURL = `http://127.0.0.1:${port}`;

module.exports = defineConfig({
  ...shared,
  // Only the Chromium viewports have matching base and head snapshots.
  projects: shared.projects.filter(project => project.use.browserName === 'chromium'),
  testMatch: /visual\.spec\.js$/,
  timeout: 90_000,
  retries: 0,
  workers: 2,
  expect: {
    timeout: 30_000,
    toHaveScreenshot: {
      maxDiffPixelRatio: 0.002,
      animations: 'disabled',
      caret: 'hide',
      stylePath: path.join(__dirname, 'tests-ui', 'visual.css'),
    },
  },
  reporter: [
    ['list'],
    ['json', { outputFile: 'output/ui-visual/pw-results.json' }],
  ],
  use: {
    ...shared.use,
    baseURL,
    locale: 'en-US',
    timezoneId: 'America/New_York',
    trace: 'off',
    screenshot: 'off',
    video: 'off',
  },
  webServer: {
    command: `node scripts/dev-server.mjs --port=${port}`,
    url: baseURL,
    reuseExistingServer: !process.env.CI,
    timeout: 30_000,
  },
});

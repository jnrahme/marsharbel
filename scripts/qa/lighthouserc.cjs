// Local collect only. scripts/qa/check_lighthouse_budget.mjs applies the
// ceilings. Do not point upload at an LHCI server.
const fs = require('fs');

const pagesFile = process.env.LHCI_PAGES;
if (!pagesFile) throw new Error('LHCI_PAGES must point at the selected pages JSON');
const selected = JSON.parse(fs.readFileSync(pagesFile, 'utf8'));
const pages = Array.isArray(selected) ? selected : selected.pages;
if (!Array.isArray(pages) || pages.length === 0) throw new Error('LHCI_PAGES has no pages');

const port = process.env.LHCI_PORT || '4178';
const origin = `http://127.0.0.1:${port}`;
const urls = pages.map((page) => {
  const route = String(page);
  return origin + (route.startsWith('/') ? route : `/${route}`);
});

module.exports = {
  ci: {
    collect: {
      url: urls,
      numberOfRuns: 1,
      startServerCommand: `node scripts/dev-server.mjs --port=${port} --compress`,
      startServerReadyPattern: 'Dev server listening',
      startServerReadyTimeout: 30000,
      settings: {
        onlyCategories: ['performance'],
        disableFullPageScreenshot: true,
        chromeFlags: '--no-sandbox --disable-dev-shm-usage',
      },
    },
    upload: {
      target: 'filesystem',
      outputDir: '.lighthouseci',
    },
  },
};

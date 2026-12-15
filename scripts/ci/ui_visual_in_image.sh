#!/usr/bin/env bash
# Visual steps that used to run as the job container. Snapshot capture stays
# non-fatal. The head comparison's status is this script's status.
set -uo pipefail

root="${UI_ROOT:?}"
cd "$root" || exit 1

if [ ! -d head ] || [ ! -d base ]; then
  echo "ui-visual: head and base checkouts are required" >&2
  exit 1
fi

if ! command -v git >/dev/null 2>&1; then
  export DEBIAN_FRONTEND=noninteractive
  apt-get update -y
  apt-get install -y --no-install-recommends git ca-certificates
fi

git -c safe.directory='*' -C "${root}/head" rev-parse --is-inside-work-tree \
  || echo "ui-visual: head is not a git checkout; continuing (advisory)"
git -c safe.directory='*' -C "${root}/base" rev-parse --is-inside-work-tree \
  || echo "ui-visual: base is not a git checkout; continuing (advisory)"

cd "${root}/head" || exit 1
npm ci || echo "ui-visual: npm ci failed; continuing (advisory)"

probe=0
node - <<'JS' || probe=$?
const fs = require('node:fs');
const { chromium } = require('@playwright/test');
if (require('@playwright/test/package.json').version !== '1.63.0') throw new Error('Playwright image/package version mismatch');
if (!fs.existsSync(chromium.executablePath())) throw new Error('Preinstalled Chromium missing');
(async () => {
  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage();
  await page.setContent('<html><body>Browser dependency probe</body></html>');
  if (await page.textContent('body') !== 'Browser dependency probe') throw new Error('Browser launch/render failed');
  await browser.close();
})().catch(error => { console.error(error); process.exit(1); });
JS
if [ "$probe" -ne 0 ]; then
  echo "ui-visual: chromium probe failed; continuing (advisory)"
fi

cd "$root" || exit 1
ln -sfn "${root}/head/node_modules" "${root}/base/node_modules" \
  || echo "ui-visual: node_modules link failed; continuing (advisory)"

cp -f head/playwright.visual.config.cjs base/playwright.visual.config.cjs \
  || echo "ui-visual: could not copy visual config; continuing (advisory)"
cp -f head/playwright.ui.config.cjs base/playwright.ui.config.cjs \
  || echo "ui-visual: could not copy ui config; continuing (advisory)"
cp -f head/tests-ui/visual.spec.js base/tests-ui/visual.spec.js \
  || echo "ui-visual: could not copy visual spec; continuing (advisory)"
cp -f head/tests-ui/visual.css base/tests-ui/visual.css \
  || echo "ui-visual: could not copy visual css; continuing (advisory)"

cd "${root}/base" || exit 1
CI=1 UI_VISUAL_PORT=4175 npx playwright test -c playwright.visual.config.cjs --update-snapshots \
  || echo "ui-visual: base snapshots failed; continuing (advisory)"

cd "$root" || exit 1
rm -rf head/tests-ui/visual.spec.js-snapshots
if [ -d base/tests-ui/visual.spec.js-snapshots ]; then
  cp -a base/tests-ui/visual.spec.js-snapshots head/tests-ui/visual.spec.js-snapshots
fi

cd "${root}/head" || exit 1
compare=0
CI=1 UI_VISUAL_PORT=4176 npx playwright test -c playwright.visual.config.cjs || compare=$?
node tests-ui/visual-report.mjs output/ui-visual/pw-results.json \
  || echo "ui-visual: report failed; continuing (advisory)"

cd "$root" || exit 1
chmod -R a+rX \
  head/tests-ui/visual.spec.js-snapshots \
  head/test-results \
  head/output/ui-visual \
  2>/dev/null || true
exit "$compare"

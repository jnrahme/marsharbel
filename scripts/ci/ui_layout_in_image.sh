#!/usr/bin/env bash
# Layout steps that used to run as the job container. Probe failures stay
# non-fatal. The Playwright command's status is this script's status so the
# workflow can upload artifacts; the job itself still exits 0.
set -uo pipefail

root="${UI_ROOT:?}"
cd "$root" || exit 1

if ! command -v git >/dev/null 2>&1; then
  export DEBIAN_FRONTEND=noninteractive
  apt-get update -y
  apt-get install -y --no-install-recommends git ca-certificates
fi

npm ci || echo "ui-layout: npm ci failed; continuing (advisory)"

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
  echo "ui-layout: chromium probe failed; continuing (advisory)"
fi

select_status=0
node tests-ui/select-pages.mjs --out output/ui-layout/pages.json || select_status=$?
if [ "$select_status" -ne 0 ]; then
  echo "ui-layout: select-pages failed; continuing (advisory)"
fi

count=0
parsed=0
if [ -f output/ui-layout/pages.json ]; then
  if count=$(node -e 'const fs=require("fs"); const data=JSON.parse(fs.readFileSync("output/ui-layout/pages.json","utf8")); const pages=Array.isArray(data)?data:(data.pages||[]); process.stdout.write(String(pages.length));'); then
    parsed=1
  else
    count=0
  fi
fi

layout=0
# The old step condition was `count != '0'`. A missing count is not '0',
# so a failed selection still ran the suite. Skip only a real zero.
if [ "$select_status" -ne 0 ] || [ "$parsed" -ne 1 ] || [ "$count" != "0" ]; then
  UI_LAYOUT_PAGES=output/ui-layout/pages.json npx playwright test -c playwright.ui.config.cjs || layout=$?
fi

node tests-ui/annotate-report.mjs || echo "ui-layout: annotate failed; continuing (advisory)"

chmod -R a+rX output test-results 2>/dev/null || true
exit "$layout"

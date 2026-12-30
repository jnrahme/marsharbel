import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {
  MAX_PAGES,
  ceilingFromMeasurement,
  compareBudgets,
  metricsFromLhr,
  nextBaseline,
  pagesForRun,
  pathFromUrl,
  readMeasurements,
  roundUp,
  worstMetrics,
} from './check_lighthouse_budget.mjs';

const LOCALES = {
  codes: new Set(['en', 'ar', 'de']),
  homes: new Map([['en', '/'], ['ar', '/ar/'], ['de', '/de/']]),
};

test('rounds ceilings up by the slack step', () => {
  assert.equal(roundUp(1500, 50), 1500);
  assert.equal(roundUp(1501, 50), 1550);
  assert.equal(roundUp(0.05, 0.01), 0.05);
  assert.equal(roundUp(0.051, 0.01), 0.06);
  const ceiling = ceilingFromMeasurement({ lcpMs: 1000, cls: 0, tbtMs: 0, totalBytes: 1000 });
  assert.equal(ceiling.lcpMs, 1500);
  assert.equal(ceiling.cls, 0.05);
  assert.equal(ceiling.tbtMs, 200);
  assert.equal(ceiling.totalBytes, 41984);
});

test('shared assets use the catalog and html diffs stay capped', () => {
  const catalog = Array.from({ length: 16 }, (_, index) => `/page-${index}`);
  const shared = pagesForRun({ files: ['styles.css'], catalog, localeIndex: LOCALES });
  assert.equal(shared.mode, 'all');
  assert.equal(shared.pages.length, MAX_PAGES);
  assert.equal(shared.fallback, false);

  const none = pagesForRun({ files: ['scripts/qa/check_lighthouse_budget.mjs'], catalog, localeIndex: LOCALES });
  assert.equal(none.mode, 'catalog');
  assert.equal(none.fallback, true);
  assert.equal(none.pages.length, MAX_PAGES);

  const many = [];
  for (let index = 0; index < 20; index += 1) many.push(`p${String(index).padStart(2, '0')}.html`);
  const html = pagesForRun({ files: many, catalog, localeIndex: LOCALES });
  assert.equal(html.mode, 'html');
  assert.equal(html.pages.length, MAX_PAGES);
  assert.equal(html.truncated, true);
});

test('one affected page stays one page', () => {
  const result = pagesForRun({
    files: ['saint-charbel.html'],
    catalog: ['/', '/saint-charbel'],
    localeIndex: LOCALES,
  });
  assert.deepEqual(result.pages, ['/saint-charbel']);
  assert.equal(result.fallback, false);
});

test('compares only measured pages and refuses a higher ceiling', () => {
  const baseline = {
    '/': { lcpMs: 2000, cls: 0.1, tbtMs: 400, totalBytes: 500000 },
  };
  const pass = compareBudgets({
    '/': { lcpMs: 1800, cls: 0.08, tbtMs: 300, totalBytes: 480000 },
    '/other': { lcpMs: 1000, cls: 0, tbtMs: 0, totalBytes: 1000 },
  }, baseline);
  assert.deepEqual(pass.map((finding) => finding.type), ['unbudgeted']);

  const regression = compareBudgets({
    '/': { lcpMs: 2600, cls: 0.02, tbtMs: 100, totalBytes: 400000 },
  }, baseline);
  assert.ok(regression.some((finding) => finding.type === 'regression' && finding.metric === 'lcpMs'));
  assert.ok(regression.some((finding) => finding.type === 'shrink' && finding.metric === 'cls'));

  const measured = { '/': { lcpMs: 2600, cls: 0.02, tbtMs: 100, totalBytes: 400000 } };
  const { refused } = nextBaseline(measured, baseline);
  assert.equal(refused.length, 1);

  const lower = nextBaseline({
    '/': { lcpMs: 1000, cls: 0.02, tbtMs: 100, totalBytes: 400000 },
  }, baseline);
  assert.equal(lower.refused.length, 0);
  assert.ok(lower.pages['/'].lcpMs < baseline['/'].lcpMs);
  assert.ok(lower.pages['/'].lcpMs >= 1000);
});

test('reads the worst LHR for a page', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'lh-'));
  const lhr = (lcp) => ({
    requestedUrl: 'http://127.0.0.1:4178/saint-charbel',
    audits: {
      'largest-contentful-paint': { numericValue: lcp },
      'cumulative-layout-shift': { numericValue: 0.01 },
      'total-blocking-time': { numericValue: 20 },
      'total-byte-weight': { numericValue: 1000 },
    },
  });
  fs.writeFileSync(path.join(dir, 'lhr-a.json'), JSON.stringify(lhr(1000)));
  fs.writeFileSync(path.join(dir, 'lhr-b.json'), JSON.stringify(lhr(1400)));
  const measured = readMeasurements(dir);
  assert.equal(pathFromUrl('http://127.0.0.1:4178/de/'), '/de/');
  assert.equal(measured['/saint-charbel'].lcpMs, 1400);
  assert.equal(worstMetrics(metricsFromLhr(lhr(1)), metricsFromLhr(lhr(2))).lcpMs, 2);
});

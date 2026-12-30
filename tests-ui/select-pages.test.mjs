import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  htmlFileToPath,
  isSharedAsset,
  baseRefFor,
  loadCatalog,
  loadLocaleIndex,
  selectPages,
} from './select-pages.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const LOCALES = {
  codes: new Set(['en', 'ar', 'de', 'fr', 'zh-Hans']),
  homes: new Map([
    ['en', '/'],
    ['ar', '/ar/'],
    ['de', '/de/'],
    ['fr', '/fr/'],
    ['zh-Hans', '/zh-Hans/'],
  ]),
};
const CATALOG = ['/', '/saint-charbel', '/de/', '/ar/'];

test('shared assets select every catalog page', () => {
  const shared = [
    'styles.css',
    'home.css',
    'media/x.css',
    'partials/primary-navigation.html',
    'templates/mirrors/travel.html',
    'nav.js',
    'home-hero.js',
    'home-letter.js',
    'same-page-copy.js',
    'tests-ui/layout-invariants.spec.js',
    'playwright.ui.config.cjs',
  ];
  for (const file of shared) {
    const result = selectPages({
      files: [file, 'src/pages/travel.html'],
      catalog: CATALOG,
      localeIndex: LOCALES,
    });
    assert.equal(result.mode, 'all', file);
    assert.deepEqual(result.pages, CATALOG);
    assert.equal(isSharedAsset(file), true, file);
  }
});

test('a letter script or its browser test selects the form even without an HTML diff', () => {
  for (const file of ['letter-draft.js', 'submit-testimony.js', './testimony-client.js', 'tests/letters-form.spec.js']) {
    const result = selectPages({ files: [file], catalog: CATALOG, localeIndex: LOCALES });
    assert.deepEqual(result, { mode: 'html', pages: ['/submit-testimony'] });
  }
});

test('maps source pages and locale html onto site paths', () => {
  const cases = [
    ['src/pages/index.html', '/'],
    ['src/pages/saint-charbel.html', '/saint-charbel'],
    ['src/pages/miracles/eucharistic/lanciano.html', '/miracles/eucharistic/lanciano'],
    ['index.html', '/'],
    ['qadisha-valley.html', '/qadisha-valley'],
    ['peter-story.html', '/peter-story'],
    ['de/index.html', '/de/'],
    ['ar/index.html', '/ar/'],
    ['en/index.html', '/'],
    ['de/travel.html', '/de/travel'],
    ['zh-Hans/index.html', '/zh-Hans/'],
    ['ar/miracles/eucharistic/lanciano.html', '/ar/miracles/eucharistic/lanciano'],
    ['miracles/eucharistic/lanciano.html', '/miracles/eucharistic/lanciano'],
    ['de/miracles/eucharistic/index.html', '/de/miracles/eucharistic'],
  ];
  for (const [file, url] of cases) {
    assert.equal(htmlFileToPath(file, LOCALES), url, file);
  }
});

test('dedupes built and source html, sorts, and caps at 20', () => {
  const one = selectPages({
    files: ['src/pages/saint-charbel.html', 'saint-charbel.html'],
    catalog: CATALOG,
    localeIndex: LOCALES,
  });
  assert.equal(one.mode, 'html');
  assert.deepEqual(one.pages, ['/saint-charbel']);

  const unsorted = selectPages({
    files: ['z.html', 'a.html', 'm.html'],
    catalog: CATALOG,
    localeIndex: LOCALES,
  });
  assert.deepEqual(unsorted.pages, ['/a', '/m', '/z']);

  const many = [];
  for (let i = 0; i < 25; i += 1) many.push(`page-${String(i).padStart(2, '0')}.html`);
  const capped = selectPages({ files: many, catalog: CATALOG, localeIndex: LOCALES, cap: 20 });
  assert.equal(capped.mode, 'html');
  assert.equal(capped.truncated, true);
  assert.equal(capped.pages.length, 20);
  assert.deepEqual(capped.pages, [...capped.pages].sort());
  assert.equal(capped.pages[0], '/page-00');
  assert.equal(capped.pages[19], '/page-19');
});

test('unrelated diffs and non-pages skip', () => {
  assert.deepEqual(
    selectPages({
      files: ['scripts/qa/check_seo.py', 'README.md', '.github/workflows/ui-layout.yml'],
      catalog: CATALOG,
      localeIndex: LOCALES,
    }),
    { mode: 'skip', pages: [] },
  );
  assert.deepEqual(
    selectPages({ files: [], catalog: CATALOG, localeIndex: LOCALES }),
    { mode: 'skip', pages: [] },
  );
  assert.equal(htmlFileToPath('docs/guide.html', LOCALES), null);
  assert.equal(htmlFileToPath('templates/mirrors/travel.html', LOCALES), null);
  assert.equal(htmlFileToPath('tests/home-text-zoom-overflow.spec.js', LOCALES), null);
  assert.equal(isSharedAsset('tests/home-text-zoom-overflow.spec.js'), false);
  assert.equal(isSharedAsset('scripts/qa/check_seo.py'), false);
});

test('base ref prefers origin/stage and falls back to the pull request merge parent', () => {
  assert.equal(baseRefFor({ originStage: true, parentCount: 2 }), 'origin/stage');
  assert.equal(baseRefFor({ originStage: false, parentCount: 2 }), 'HEAD^1');
  assert.equal(baseRefFor({ originStage: false, parentCount: 1 }), null);
});

test('catalog and registry expose the representative pages and real locales', () => {
  const catalog = loadCatalog(path.join(ROOT, 'tests-ui/pages.json'));
  for (const page of ['/', '/peter-story', '/qadisha-valley', '/de/', '/ar/', '/gallery']) {
    assert.ok(catalog.includes(page), page);
  }
  assert.equal(new Set(catalog).size, catalog.length);
  const locales = loadLocaleIndex(path.join(ROOT, 'locales/registry.json'));
  assert.equal(locales.homes.get('de'), '/de/');
  assert.equal(locales.homes.get('ar'), '/ar/');
  assert.equal(locales.homes.get('zh-Hans'), '/zh-Hans/');
  assert.equal(locales.codes.has('qadisha'), false);
});

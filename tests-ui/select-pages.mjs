import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const NON_PAGE_PREFIXES = [
  'docs/',
  'scripts/',
  'tests/',
  'tests-ui/',
  'templates/',
  'partials/',
  'node_modules/',
  '.github/',
  'output/',
  'tmp/',
];

const SHARED_JS = /(?:^|\/)(?:nav\.js|home-[A-Za-z0-9_-]+\.js|same-page-[A-Za-z0-9_-]+\.js)$/;

export function isSharedAsset(file) {
  const norm = String(file || '').replace(/\\/g, '/').replace(/^\.\//, '');
  if (norm.endsWith('.css')) return true;
  if (norm === 'partials' || norm.startsWith('partials/')) return true;
  if (norm === 'templates' || norm.startsWith('templates/')) return true;
  if (norm === 'tests-ui' || norm.startsWith('tests-ui/')) return true;
  if (norm === 'playwright.ui.config.cjs' || norm.endsWith('/playwright.ui.config.cjs')) return true;
  return SHARED_JS.test(norm);
}

export function loadCatalog(pagesJsonPath) {
  const data = JSON.parse(fs.readFileSync(pagesJsonPath, 'utf8'));
  const list = Array.isArray(data) ? data : data.pages;
  if (!Array.isArray(list)) throw new Error(`${pagesJsonPath} has no pages array`);
  return list.map((item) => (typeof item === 'string' ? item : item.path));
}

export function loadLocaleIndex(registryPath) {
  const data = JSON.parse(fs.readFileSync(registryPath, 'utf8'));
  const codes = new Set();
  const homes = new Map();
  for (const [code, locale] of Object.entries(data.locales || {})) {
    codes.add(code);
    homes.set(code, locale.home || `/${code}/`);
  }
  return { codes, homes };
}

export function htmlFileToPath(file, localeIndex) {
  let rel = String(file || '').replace(/\\/g, '/').replace(/^\.\//, '');
  if (!rel.endsWith('.html')) return null;
  if (rel.startsWith('src/pages/')) rel = rel.slice('src/pages/'.length);
  else if (NON_PAGE_PREFIXES.some((prefix) => rel.startsWith(prefix))) return null;
  let route = rel.slice(0, -'.html'.length);
  if (route === 'index') return '/';
  if (route.endsWith('/index')) route = route.slice(0, -'/index'.length);
  if (!route) return '/';
  const top = route.split('/')[0];
  if (localeIndex.codes.has(top) && route === top) {
    return localeIndex.homes.get(top) || `/${top}/`;
  }
  return `/${route}`;
}

export function selectPages({ files, catalog, localeIndex, cap = 20 }) {
  const list = (files || []).map((file) => String(file).replace(/\\/g, '/'));
  if (list.some(isSharedAsset)) {
    return { mode: 'all', pages: [...catalog] };
  }
  const seen = new Set();
  const urls = [];
  for (const file of list) {
    const url = htmlFileToPath(file, localeIndex);
    if (!url || seen.has(url)) continue;
    seen.add(url);
    urls.push(url);
  }
  // Alphabetical order keeps the 20-page cap stable across machines.
  urls.sort();
  if (urls.length === 0) return { mode: 'skip', pages: [] };
  const result = { mode: 'html', pages: urls.slice(0, cap) };
  if (urls.length > cap) result.truncated = true;
  return result;
}

function hasRef(root, ref) {
  try {
    execFileSync('git', ['rev-parse', '--verify', '--quiet', ref], { cwd: root, stdio: 'ignore' });
    return true;
  } catch {
    return false;
  }
}

export function changedFiles(root) {
  if (!hasRef(root, 'origin/stage')) {
    execFileSync('git', ['fetch', 'origin', 'stage'], { cwd: root, stdio: 'inherit' });
  }
  const base = execFileSync('git', ['merge-base', 'origin/stage', 'HEAD'], {
    cwd: root,
    encoding: 'utf8',
  }).trim();
  const out = execFileSync('git', ['diff', '--name-only', '--diff-filter=ACMRT', base, 'HEAD'], {
    cwd: root,
    encoding: 'utf8',
  });
  return out.split('\n').map((line) => line.trim()).filter(Boolean);
}

function main() {
  const outFlag = process.argv.indexOf('--out');
  const outPath = outFlag === -1 ? 'output/ui-layout/pages.json' : process.argv[outFlag + 1];
  if (!outPath) throw new Error('--out needs a file path');
  const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
  const catalog = loadCatalog(path.join(root, 'tests-ui/pages.json'));
  const localeIndex = loadLocaleIndex(path.join(root, 'locales/registry.json'));
  const files = changedFiles(root);
  const result = selectPages({ files, catalog, localeIndex });
  fs.mkdirSync(path.dirname(path.resolve(outPath)), { recursive: true });
  fs.writeFileSync(path.resolve(outPath), `${JSON.stringify(result, null, 2)}\n`);
  const summary = `ui-layout select: mode=${result.mode} pages=${result.pages.length}`;
  console.log(summary);
  if (result.pages.length) console.log(result.pages.join('\n'));
  if (process.env.GITHUB_OUTPUT) {
    fs.appendFileSync(
      process.env.GITHUB_OUTPUT,
      `count=${result.pages.length}\nmode=${result.mode}\n`,
    );
  }
}

const invoked = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (invoked) main();

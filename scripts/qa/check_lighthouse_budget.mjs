// Advisory Lighthouse ceilings for the pages this pull request affects.
// A measured value above the ceiling is a regression. A value below
// ceiling - slack means the ceiling can be lowered. --update-baseline
// writes a lower ceiling or a new page, and refuses any higher ceiling.
// Slack is the band that keeps one noisy run from moving the file.

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadCatalog, loadLocaleIndex, selectPages, changedFiles } from '../../tests-ui/select-pages.mjs';

export const MAX_PAGES = 15;

export const METRIC_KEYS = ['lcpMs', 'cls', 'tbtMs', 'totalBytes'];

export const AUDIT_IDS = {
  lcpMs: 'largest-contentful-paint',
  cls: 'cumulative-layout-shift',
  tbtMs: 'total-blocking-time',
  totalBytes: 'total-byte-weight',
};

export const SLACK = {
  lcpMs: 500,
  cls: 0.05,
  tbtMs: 200,
  totalBytes: 40960,
};

const STEP = {
  lcpMs: 50,
  cls: 0.01,
  tbtMs: 50,
  totalBytes: 1024,
};

export const SEED_COMMENT = [
  'Seeded from the Playwright 1.63 Chromium collect on the pull request that added this file, one mobile run through scripts/dev-server.mjs --compress.',
  'A local Chrome 157 pass was tighter on a few metrics. Later pulls measure with this runner, so the seed matches it.',
  'Ceilings are the measured value plus slack, rounded up.',
  'Slack is 500 ms LCP, 0.05 CLS, 200 ms TBT, and 40960 bytes.',
  'A result above the ceiling is a regression.',
  'The ceiling can be lowered when a fresh run would write a lower one.',
  '--update-baseline refuses a higher ceiling. The ratchet only shrinks.',
].join(' ');

const TOOL_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');

export function roundUp(value, step) {
  const raised = Math.ceil((value - 1e-9) / step) * step;
  if (step < 1) return Math.round(raised * 100) / 100;
  return Math.round(raised);
}

export function ceilingFromMeasurement(metrics) {
  const ceiling = {};
  for (const key of METRIC_KEYS) {
    const measured = metrics[key];
    if (typeof measured !== 'number' || Number.isNaN(measured)) return null;
    ceiling[key] = roundUp(measured + SLACK[key], STEP[key]);
  }
  return ceiling;
}

export function pagesForRun({ files, catalog, localeIndex, cap = MAX_PAGES }) {
  const selected = selectPages({ files, catalog, localeIndex, cap });
  if (!selected.pages.length) {
    return { mode: 'catalog', pages: catalog.slice(0, cap), fallback: true };
  }
  return {
    mode: selected.mode,
    pages: selected.pages.slice(0, cap),
    fallback: false,
    truncated: Boolean(selected.truncated) || selected.pages.length > cap,
  };
}

export function pathFromUrl(url) {
  const pathname = decodeURIComponent(new URL(url).pathname);
  return pathname || '/';
}

export function metricsFromLhr(lhr) {
  const metrics = {};
  for (const key of METRIC_KEYS) {
    const audit = lhr.audits && lhr.audits[AUDIT_IDS[key]];
    metrics[key] = audit && typeof audit.numericValue === 'number' && !Number.isNaN(audit.numericValue)
      ? audit.numericValue
      : null;
  }
  return metrics;
}

export function worstMetrics(left, right) {
  const metrics = {};
  for (const key of METRIC_KEYS) {
    if (left[key] == null) metrics[key] = right[key];
    else if (right[key] == null) metrics[key] = left[key];
    else metrics[key] = Math.max(left[key], right[key]);
  }
  return metrics;
}

export function readMeasurements(dir) {
  const names = fs.readdirSync(dir).filter((name) => name.startsWith('lhr-') && name.endsWith('.json'));
  const byPath = new Map();
  for (const name of names) {
    const lhr = JSON.parse(fs.readFileSync(path.join(dir, name), 'utf8'));
    const page = pathFromUrl(lhr.requestedUrl || lhr.finalUrl);
    const metrics = metricsFromLhr(lhr);
    const previous = byPath.get(page);
    byPath.set(page, previous ? worstMetrics(previous, metrics) : metrics);
  }
  return Object.fromEntries([...byPath.entries()].sort(([a], [b]) => a.localeCompare(b)));
}

function isOver(key, actual, ceiling) {
  if (key === 'cls') return actual > ceiling + 1e-4;
  return actual > ceiling;
}

export function compareBudgets(measured, baselinePages) {
  const findings = [];
  for (const page of Object.keys(measured).sort()) {
    const actual = measured[page];
    const ceiling = baselinePages[page];
    if (!ceiling) {
      findings.push({ page, type: 'unbudgeted', message: `${page}: no ceiling yet; add one with --update-baseline (it cannot raise an existing ceiling)` });
      continue;
    }
    for (const key of METRIC_KEYS) {
      const value = actual[key];
      if (typeof value !== 'number') {
        findings.push({ page, metric: key, type: 'missing', message: `${page}: ${key} was not in the Lighthouse result` });
        continue;
      }
      const rewritten = roundUp(value + SLACK[key], STEP[key]);
      if (isOver(key, value, ceiling[key])) {
        findings.push({
          page,
          metric: key,
          type: 'regression',
          actual: value,
          ceiling: ceiling[key],
          message: `${page}: ${key} is ${formatMetric(key, value)}, ceiling is ${formatMetric(key, ceiling[key])}`,
        });
      } else if (rewritten < ceiling[key] - (key === 'cls' ? 1e-4 : 0)) {
        findings.push({
          page,
          metric: key,
          type: 'shrink',
          actual: value,
          ceiling: ceiling[key],
          message: `${page}: ${key} is ${formatMetric(key, value)}, ceiling is ${formatMetric(key, ceiling[key])}; lower the ceiling (the ratchet only shrinks)`,
        });
      }
    }
  }
  return findings;
}

export function formatMetric(key, value) {
  if (key === 'cls') return Number(value).toFixed(3);
  if (key === 'totalBytes') return String(Math.round(value));
  return String(Math.round(value));
}

export function loadBaseline(text) {
  const data = JSON.parse(text);
  if (!data || typeof data !== 'object' || Array.isArray(data) || !data.pages || typeof data.pages !== 'object') {
    throw new Error('lighthouse baseline: expected an object with pages');
  }
  const pages = {};
  for (const [page, ceiling] of Object.entries(data.pages)) {
    if (!ceiling || typeof ceiling !== 'object') throw new Error(`lighthouse baseline: ${page} must be an object`);
    const next = {};
    for (const key of METRIC_KEYS) {
      if (typeof ceiling[key] !== 'number' || ceiling[key] < 0) {
        throw new Error(`lighthouse baseline: ${page} ${key} must be a non-negative number`);
      }
      next[key] = ceiling[key];
    }
    pages[page] = next;
  }
  return {
    comment: typeof data.comment === 'string' ? data.comment : SEED_COMMENT,
    pages,
  };
}

export function serializeBaseline(pages, comment) {
  const ordered = {};
  for (const page of Object.keys(pages).sort()) ordered[page] = pages[page];
  return `${JSON.stringify({ comment, pages: ordered }, null, 2)}\n`;
}

export function nextBaseline(measured, previous) {
  const pages = { ...previous };
  const refused = [];
  for (const [page, metrics] of Object.entries(measured)) {
    const ceiling = ceilingFromMeasurement(metrics);
    if (!ceiling) {
      refused.push({ page, message: `${page}: refusing to write a ceiling without all four metrics` });
      continue;
    }
    const old = previous[page];
    if (old) {
      const raised = METRIC_KEYS.filter((key) => ceiling[key] > old[key] + (key === 'cls' ? 1e-4 : 0));
      if (raised.length) {
        refused.push({ page, message: `${page}: refusing to raise ${raised.join(', ')} (the ratchet only shrinks)` });
        continue;
      }
    }
    pages[page] = ceiling;
  }
  return { pages, refused };
}

export function formatSummary(report) {
  const lines = ['## Lighthouse budgets (advisory)', ''];
  if (report.error) lines.push(report.error);
  const measured = report.measured || {};
  const pages = Object.keys(measured);
  lines.push(`Measured ${pages.length} page${pages.length === 1 ? '' : 's'} (mobile, one run, local gzip server). Cap is ${MAX_PAGES}.`);
  if (report.selection) {
    lines.push(`Selection: ${report.selection.mode}${report.selection.fallback ? ' (representative catalog, no single affected page)' : ''}.`);
  }
  if (pages.length) {
    lines.push('');
    lines.push('| Page | LCP ms | Ceiling | CLS | Ceiling | TBT ms | Ceiling | Bytes | Ceiling |');
    lines.push('| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |');
    const ceilings = (report.baseline && report.baseline.pages) || {};
    for (const page of pages) {
      const actual = measured[page];
      const ceiling = ceilings[page] || {};
      lines.push(`| \`${page}\` | ${show(actual.lcpMs)} | ${show(ceiling.lcpMs)} | ${showCls(actual.cls)} | ${showCls(ceiling.cls)} | ${show(actual.tbtMs)} | ${show(ceiling.tbtMs)} | ${show(actual.totalBytes)} | ${show(ceiling.totalBytes)} |`);
    }
  }
  const findings = report.findings || [];
  if (!findings.length && !report.error) lines.push('', 'Measured pages are within their ceilings.');
  for (const type of ['regression', 'shrink', 'unbudgeted', 'missing']) {
    const group = findings.filter((finding) => finding.type === type);
    if (!group.length) continue;
    lines.push('', `${type}:`);
    for (const finding of group) lines.push(`- ${finding.message}`);
  }
  lines.push('', 'Lighthouse budgets are advisory. Findings are warnings and this job exits 0.', '');
  return lines.join('\n');
}

function show(value) {
  return typeof value === 'number' ? String(Math.round(value)) : '—';
}

function showCls(value) {
  return typeof value === 'number' ? value.toFixed(3) : '—';
}

function writeGithubOutput(pairs) {
  if (!process.env.GITHUB_OUTPUT) return;
  const lines = Object.entries(pairs).map(([key, value]) => `${key}=${value}`).join('\n');
  fs.appendFileSync(process.env.GITHUB_OUTPUT, `${lines}\n`);
}

function selectAndWrite(outPath, { catalogOnly }) {
  const catalog = loadCatalog(path.join(TOOL_ROOT, 'tests-ui/pages.json'));
  const localeIndex = loadLocaleIndex(path.join(TOOL_ROOT, 'locales/registry.json'));
  let selection;
  if (catalogOnly) {
    selection = { mode: 'catalog', pages: catalog.slice(0, MAX_PAGES), fallback: true };
  } else {
    let files = [];
    try {
      files = changedFiles(TOOL_ROOT);
    } catch (error) {
      console.error(`lighthouse select: ${error.message}`);
      selection = { mode: 'catalog', pages: catalog.slice(0, MAX_PAGES), fallback: true };
    }
    if (!selection) selection = pagesForRun({ files, catalog, localeIndex });
  }
  fs.mkdirSync(path.dirname(path.resolve(outPath)), { recursive: true });
  fs.writeFileSync(path.resolve(outPath), `${JSON.stringify(selection, null, 2)}\n`);
  console.log(`lighthouse select: mode=${selection.mode} pages=${selection.pages.length}`);
  if (selection.pages.length) console.log(selection.pages.join('\n'));
  writeGithubOutput({ count: selection.pages.length, mode: selection.mode });
  return 0;
}

function baselinePath(explicit) {
  return explicit || path.join(TOOL_ROOT, 'scripts/qa/lighthouse-baseline.json');
}

function runCheck({ lhrDir, baselineFile, reportFile, pagesFile, update }) {
  if (!fs.existsSync(lhrDir)) {
    console.error(`lighthouse: no results in ${lhrDir}`);
    return 1;
  }
  const measured = readMeasurements(lhrDir);
  if (!Object.keys(measured).length) {
    console.error('lighthouse: the collect directory has no LHR files');
    return 1;
  }
  const previous = fs.existsSync(baselineFile)
    ? loadBaseline(fs.readFileSync(baselineFile, 'utf8'))
    : { comment: SEED_COMMENT, pages: {} };
  if (update) {
    const { pages, refused } = nextBaseline(measured, previous.pages);
    if (refused.length) {
      for (const item of refused) console.error(item.message);
      return 1;
    }
    const text = serializeBaseline(pages, previous.comment);
    if (fs.existsSync(baselineFile) && fs.readFileSync(baselineFile, 'utf8') === text) {
      console.log('baseline already matches');
      return 0;
    }
    fs.writeFileSync(baselineFile, text);
    console.log(`updated ${baselineFile}`);
    return 0;
  }
  const findings = compareBudgets(measured, previous.pages);
  let selection = null;
  if (pagesFile && fs.existsSync(pagesFile)) {
    try {
      selection = JSON.parse(fs.readFileSync(pagesFile, 'utf8'));
    } catch {
      selection = null;
    }
  }
  const report = { ok: findings.length === 0, measured, baseline: previous, findings, selection };
  if (reportFile) {
    fs.mkdirSync(path.dirname(path.resolve(reportFile)), { recursive: true });
    fs.writeFileSync(reportFile, `${JSON.stringify(report)}\n`);
  }
  for (const finding of findings) console.error(finding.message);
  if (!findings.length) console.log(`lighthouse ceilings hold for ${Object.keys(measured).length} pages`);
  return findings.length ? 1 : 0;
}

function runSummary(env) {
  let report = null;
  if (env.LH_REPORT && fs.existsSync(env.LH_REPORT)) {
    try {
      report = JSON.parse(fs.readFileSync(env.LH_REPORT, 'utf8'));
    } catch {
      report = { error: 'Could not read the Lighthouse report.' };
    }
  }
  if (!report) {
    const why = [];
    if (env.SELECT_OUTCOME && env.SELECT_OUTCOME !== 'success') why.push(`page selection ${env.SELECT_OUTCOME}`);
    if (env.COLLECT_OUTCOME && env.COLLECT_OUTCOME !== 'success' && env.COLLECT_OUTCOME !== 'skipped') why.push(`collect ${env.COLLECT_OUTCOME}`);
    if (env.BUDGET_OUTCOME && env.BUDGET_OUTCOME !== 'success' && env.BUDGET_OUTCOME !== 'skipped') why.push(`budget ${env.BUDGET_OUTCOME}`);
    report = { error: why.length ? `No Lighthouse report (${why.join(', ')}).` : 'No pages were measured.' };
  }
  for (const finding of report.findings || []) console.log(`::warning::${finding.message}`);
  const summary = formatSummary(report);
  console.log(summary);
  if (env.GITHUB_STEP_SUMMARY) fs.appendFileSync(env.GITHUB_STEP_SUMMARY, summary);
  return 0;
}

function parseArgs(argv) {
  const args = {
    select: null,
    catalog: false,
    check: false,
    update: false,
    summary: false,
    lhrDir: path.join(TOOL_ROOT, '.lighthouseci'),
    baseline: null,
    report: null,
    pagesFile: null,
  };
  for (let index = 0; index < argv.length; index += 1) {
    const arg = argv[index];
    if (arg === '--select') args.select = argv[++index];
    else if (arg === '--catalog') args.catalog = true;
    else if (arg === '--check') args.check = true;
    else if (arg === '--update-baseline') args.update = true;
    else if (arg === '--github-summary') args.summary = true;
    else if (arg === '--lhr-dir') args.lhrDir = argv[++index];
    else if (arg === '--baseline') args.baseline = argv[++index];
    else if (arg === '--report') args.report = argv[++index];
    else if (arg === '--pages-file') args.pagesFile = argv[++index];
    else throw new Error(`Unknown argument: ${arg}`);
  }
  return args;
}

function main() {
  const args = parseArgs(process.argv.slice(2));
  if (args.summary) {
    return runSummary({
      LH_REPORT: process.env.LH_REPORT,
      SELECT_OUTCOME: process.env.SELECT_OUTCOME,
      COLLECT_OUTCOME: process.env.COLLECT_OUTCOME,
      BUDGET_OUTCOME: process.env.BUDGET_OUTCOME,
      GITHUB_STEP_SUMMARY: process.env.GITHUB_STEP_SUMMARY,
    });
  }
  if (args.select) return selectAndWrite(args.select, { catalogOnly: args.catalog });
  if (args.check || args.update) {
    return runCheck({
      lhrDir: path.resolve(args.lhrDir),
      baselineFile: path.resolve(baselinePath(args.baseline)),
      reportFile: args.report ? path.resolve(args.report) : null,
      pagesFile: args.pagesFile ? path.resolve(args.pagesFile) : null,
      update: args.update,
    });
  }
  throw new Error('pass --select, --check, --update-baseline, or --github-summary');
}

const invoked = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (invoked) {
  try {
    process.exitCode = main();
  } catch (error) {
    console.error(error.message || error);
    process.exitCode = 1;
  }
}

// Advisory ratchet for raw-px spacing and inline spacing styles.
// A count above the baseline is a new violation. A count below the baseline
// fails until someone lowers the baseline. --update-baseline rewrites the
// file only when every count stays the same or drops.
//
// home.css is skipped because scripts/build-home-css.mjs generates it from
// styles.css. Lint the source. Disable comments are ignored so a comment
// cannot hide a new px length from the count.

import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import stylelint from 'stylelint';

export const KINDS = ['cssPx', 'inlineAttribute', 'inlineStylePx'];

export const KIND_LABEL = {
  cssPx: 'raw-px spacing declarations',
  inlineAttribute: 'inline spacing attributes',
  inlineStylePx: 'inline <style> raw-px spacing declarations',
};

export const SEED_COMMENT = [
  'Seeded from stage on 2026-12-14.',
  'cssPx counts raw-px spacing declarations on margin*, padding*, gap*, inset*, row-gap, and column-gap, after dropping 0px and 1px hairlines.',
  'Unitless 0 is not px, so it is not counted. -1px is not a hairline.',
  'inlineAttribute counts style attributes that set those spacing properties, at any unit.',
  'inlineStylePx is the same raw-px declaration count inside <style> blocks.',
  'home.css is omitted because scripts/build-home-css.mjs generates it from styles.css.',
  'scripts/qa/fixtures/css-spacing/ is unit-test input and is omitted.',
  'A higher count is a new violation. A lower count fails until the baseline is lowered. The ratchet only shrinks.',
].join(' ');

const RULE = 'declaration-property-unit-disallowed-list';
const FIXTURE_PREFIX = 'scripts/qa/fixtures/css-spacing/';
const TOOL_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const CONFIG_FILE = path.join(TOOL_ROOT, 'stylelint.config.cjs');

const HELP = `Usage: node scripts/qa/check_css_spacing.mjs [--update-baseline] [--root dir] [--baseline file] [--report file]
       node scripts/qa/check_css_spacing.mjs --github-summary

Compares tracked CSS and HTML spacing counts with the baseline.
--update-baseline rewrites the baseline only when no count increases.
`;

export function isSiteFile(file) {
  if (file === 'home.css') return false;
  if (file.startsWith(FIXTURE_PREFIX)) return false;
  return true;
}

export function isHairlinePx(token) {
  const match = /^([+-]?(?:\d+\.?\d*|\.\d+))px$/i.exec(String(token).trim());
  if (!match) return false;
  const value = Number(match[1]);
  return Number.isFinite(value) && (value === 0 || value === 1);
}

export function lineColumnOffset(text, line, column) {
  let offset = 0;
  let current = 1;
  while (current < line && offset < text.length) {
    const next = text.indexOf('\n', offset);
    if (next === -1) return text.length;
    offset = next + 1;
    current += 1;
  }
  return Math.min(text.length, offset + Math.max(0, column - 1));
}

function warningToken(css, warning) {
  const start = lineColumnOffset(css, warning.line || 1, warning.column || 1);
  if (warning.endColumn != null) {
    const end = lineColumnOffset(css, warning.endLine || warning.line || 1, warning.endColumn);
    if (end > start) return { start, token: css.slice(start, end) };
  }
  const match = /^[+-]?(?:\d+\.?\d*|\.\d+)px/i.exec(css.slice(start));
  return { start, token: match ? match[0] : '' };
}

function declarationStart(css, offset) {
  let start = offset;
  while (start > 0) {
    const ch = css[start - 1];
    if (ch === ';' || ch === '{' || ch === '}') break;
    start -= 1;
  }
  return start;
}

export function countSpacingDeclarations(css, warnings) {
  const groups = new Map();
  for (const warning of warnings) {
    if (warning.rule !== RULE) continue;
    const { start, token } = warningToken(css, warning);
    const key = declarationStart(css, start);
    const group = groups.get(key) || { hairlineOnly: true };
    if (!isHairlinePx(token)) group.hairlineOnly = false;
    groups.set(key, group);
  }
  let count = 0;
  for (const group of groups.values()) {
    if (!group.hairlineOnly) count += 1;
  }
  return count;
}

function styleBlockPattern() {
  return /<style\b([^>]*)>([\s\S]*?)<\/style>/gi;
}

function styleAttributePattern() {
  return /\bstyle\s*=\s*(?:"([^"]*)"|'([^']*)')/gi;
}

function spacingDeclarationPattern() {
  return /(?:^|;)\s*(?:padding|margin|row-gap|column-gap|gap|inset)(?:-[a-z-]+)?\s*:/i;
}

export function styleBlocks(html) {
  const blocks = [];
  for (const match of html.matchAll(styleBlockPattern())) {
    const attrs = match[1] || '';
    const typeMatch = /\btype\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/i.exec(attrs);
    const type = (typeMatch?.[1] || typeMatch?.[2] || typeMatch?.[3] || 'text/css').split(';')[0].trim().toLowerCase();
    if (type !== 'text/css') continue;
    blocks.push(match[2]);
  }
  return blocks;
}

export function countInlineSpacingAttributes(html) {
  const source = html.replace(styleBlockPattern(), '');
  const spacing = spacingDeclarationPattern();
  let count = 0;
  for (const match of source.matchAll(styleAttributePattern())) {
    const value = match[1] ?? match[2] ?? '';
    if (spacing.test(value)) count += 1;
  }
  return count;
}

export function emptyCounts() {
  return { cssPx: {}, inlineAttribute: {}, inlineStylePx: {} };
}

export function compareCounts(actual, baseline) {
  const findings = [];
  for (const kind of KINDS) {
    const actualFiles = actual[kind] || {};
    const baseFiles = baseline[kind] || {};
    const files = new Set([...Object.keys(actualFiles), ...Object.keys(baseFiles)]);
    for (const file of [...files].sort()) {
      const got = actualFiles[file] || 0;
      const allowed = baseFiles[file] || 0;
      if (got === allowed) continue;
      const direction = got > allowed
        ? 'new spacing violation'
        : 'lower the baseline (the ratchet only shrinks)';
      findings.push({
        file,
        kind,
        actual: got,
        baseline: allowed,
        message: `${file}: ${KIND_LABEL[kind]} is ${got}, baseline allows ${allowed}; ${direction}`,
      });
    }
  }
  return findings;
}

export function serializeBaseline(counts, comment) {
  const body = { comment };
  for (const kind of KINDS) {
    const sorted = {};
    for (const file of Object.keys(counts[kind] || {}).sort()) {
      const value = counts[kind][file];
      if (value > 0) sorted[file] = value;
    }
    body[kind] = sorted;
  }
  return `${JSON.stringify(body, null, 2)}\n`;
}

export function loadBaseline(text) {
  let data;
  try {
    data = JSON.parse(text);
  } catch (error) {
    throw new Error(`css spacing baseline: ${error.message}`);
  }
  if (!data || typeof data !== 'object' || Array.isArray(data)) {
    throw new Error('css spacing baseline: expected an object');
  }
  const counts = emptyCounts();
  for (const kind of KINDS) {
    const table = data[kind];
    if (!table || typeof table !== 'object' || Array.isArray(table)) {
      throw new Error(`css spacing baseline: ${kind} must be an object`);
    }
    for (const [file, value] of Object.entries(table)) {
      if (!Number.isInteger(value) || value < 1) {
        throw new Error(`css spacing baseline: ${file} ${kind} must be a positive integer`);
      }
      counts[kind][file] = value;
    }
  }
  return {
    comment: typeof data.comment === 'string' ? data.comment : SEED_COMMENT,
    counts,
  };
}

export function summarize(counts) {
  const totals = {};
  for (const kind of KINDS) {
    const values = Object.values(counts[kind] || {});
    totals[kind] = {
      files: values.length,
      count: values.reduce((sum, value) => sum + value, 0),
    };
  }
  return totals;
}

export function formatTotals(counts) {
  const totals = summarize(counts);
  return KINDS.map((kind) => `${kind} ${totals[kind].count}`).join('\n');
}

function workflowValue(value) {
  return String(value).replaceAll('%', '%25').replaceAll('\r', '').replaceAll('\n', '');
}

export function formatAnnotations(report, { unitFailed = false } = {}) {
  const lines = [];
  if (unitFailed) lines.push('::warning title=CSS spacing::CSS spacing unit tests failed');
  if (!report) {
    lines.push('::warning title=CSS spacing::CSS spacing check did not write a report');
    return lines;
  }
  for (const finding of report.findings || []) {
    const file = workflowValue(finding.file).replaceAll(',', '%2C');
    const message = workflowValue(finding.message);
    lines.push(`::warning file=${file},title=CSS spacing::${message}`);
  }
  return lines;
}

export function formatStepSummary(report, { unitFailed = false } = {}) {
  const lines = ['### CSS spacing (advisory)', ''];
  if (unitFailed) {
    lines.push('Unit tests failed. This job stays green because the check is advisory.', '');
  }
  if (!report || !report.totals) {
    lines.push('The spacing check did not write a report.', '');
    lines.push('This job does not block merge.', '');
    return `${lines.join('\n')}\n`;
  }
  lines.push(report.ok
    ? 'Counts match the baseline.'
    : 'Counts do not match the baseline. The ratchet only shrinks: remove the new spacing, or lower the baseline after a real removal.');
  lines.push('');
  lines.push('| Kind | Files | Count |');
  lines.push('| --- | ---: | ---: |');
  for (const kind of KINDS) {
    const row = report.totals[kind];
    lines.push(`| ${KIND_LABEL[kind]} | ${row.files} | ${row.count} |`);
  }
  lines.push('');
  const findings = report.findings || [];
  if (findings.length) {
    lines.push('| File | Kind | Baseline | Actual | Result |');
    lines.push('| --- | --- | ---: | ---: | --- |');
    for (const finding of findings.slice(0, 100)) {
      const result = finding.actual > finding.baseline ? 'new spacing violation' : 'lower the baseline';
      lines.push(`| \`${finding.file}\` | ${KIND_LABEL[finding.kind]} | ${finding.baseline} | ${finding.actual} | ${result} |`);
    }
    if (findings.length > 100) {
      lines.push('');
      lines.push(`And ${findings.length - 100} more.`);
    }
    lines.push('');
  }
  lines.push('This job does not block merge.');
  lines.push('');
  return `${lines.join('\n')}\n`;
}

export function trackedFiles(root) {
  try {
    return execFileSync('git', ['ls-files', '-z'], { cwd: root, encoding: 'utf8' })
      .split('\0')
      .filter(Boolean)
      .sort();
  } catch (error) {
    throw new Error(`css spacing: git ls-files failed in ${root} (${error.message})`);
  }
}

export function measuredFiles(files) {
  const css = [];
  const html = [];
  for (const file of files) {
    if (!isSiteFile(file)) continue;
    if (file.endsWith('.css')) css.push(file);
    else if (file.endsWith('.html')) html.push(file);
  }
  return { css, html };
}

function relativeSource(root, source) {
  return path.relative(root, source).split(path.sep).join('/');
}

async function lintCss(root, files) {
  const counts = {};
  if (!files.length) return counts;
  const result = await stylelint.lint({
    files: files.map((file) => path.join(root, file)),
    cwd: root,
    configFile: CONFIG_FILE,
    allowEmptyInput: true,
    ignoreDisables: true,
  });
  const seen = new Set();
  for (const fileResult of result.results) {
    if (!fileResult.source || fileResult.ignored) continue;
    const rel = relativeSource(root, fileResult.source);
    const css = fs.readFileSync(fileResult.source, 'utf8');
    for (const warning of fileResult.warnings || []) {
      if (warning.rule === 'CssSyntaxError') {
        console.error(`css spacing: ${rel} did not parse at ${warning.line}:${warning.column}`);
      }
    }
    const count = countSpacingDeclarations(css, fileResult.warnings || []);
    if (count > 0) counts[rel] = count;
    seen.add(rel);
  }
  for (const file of files) {
    if (!seen.has(file)) console.error(`css spacing: ${file} produced no stylelint result`);
  }
  return counts;
}

function bundleStyleBlocks(jobs) {
  let nextLine = 1;
  const parts = [];
  const ranges = [];
  for (const job of jobs) {
    const text = job.css.endsWith('\n') ? job.css : `${job.css}\n`;
    const lines = text.split('\n').length - 1;
    ranges.push({ file: job.file, startLine: nextLine, lines, text });
    parts.push(text);
    nextLine += lines;
  }
  return { code: parts.join(''), ranges };
}

function warningsForRange(warnings, range) {
  const local = [];
  for (const warning of warnings) {
    const line = warning.line || 1;
    if (line < range.startLine || line >= range.startLine + range.lines) continue;
    const shift = range.startLine - 1;
    local.push({
      ...warning,
      line: line - shift,
      endLine: (warning.endLine || line) - shift,
    });
  }
  return local;
}

async function lintStyleBlocks(jobs) {
  const counts = {};
  if (!jobs.length) return counts;
  const bundled = bundleStyleBlocks(jobs);
  const result = await stylelint.lint({
    code: bundled.code,
    codeFilename: 'inline-style-blocks.css',
    configFile: CONFIG_FILE,
    ignoreDisables: true,
  });
  const warnings = result.results[0]?.warnings || [];
  if (warnings.some((warning) => warning.rule === 'CssSyntaxError')) {
    for (const job of jobs) {
      const single = await stylelint.lint({
        code: job.css,
        codeFilename: `${job.file}.css`,
        configFile: CONFIG_FILE,
        ignoreDisables: true,
      });
      const fileWarnings = single.results[0]?.warnings || [];
      for (const warning of fileWarnings) {
        if (warning.rule === 'CssSyntaxError') {
          console.error(`css spacing: <style> in ${job.file} did not parse at ${warning.line}:${warning.column}`);
        }
      }
      const count = countSpacingDeclarations(job.css, fileWarnings);
      if (count > 0) counts[job.file] = count;
    }
    return counts;
  }
  for (const range of bundled.ranges) {
    const count = countSpacingDeclarations(range.text, warningsForRange(warnings, range));
    if (count > 0) counts[range.file] = count;
  }
  return counts;
}

export async function measure(root) {
  const { css, html } = measuredFiles(trackedFiles(root));
  const counts = emptyCounts();
  counts.cssPx = await lintCss(root, css);
  const jobs = [];
  for (const file of html) {
    const source = fs.readFileSync(path.join(root, file), 'utf8');
    const attributes = countInlineSpacingAttributes(source);
    if (attributes > 0) counts.inlineAttribute[file] = attributes;
    const cssText = styleBlocks(source).filter((block) => /px/i.test(block)).join('\n');
    if (cssText.trim()) jobs.push({ file, css: cssText });
  }
  counts.inlineStylePx = await lintStyleBlocks(jobs);
  return counts;
}

function baselinePathFor(root, explicit) {
  return explicit || path.join(root, 'scripts/qa/css-spacing-baseline.json');
}

function writeReport(reportPath, report) {
  if (!reportPath) return;
  fs.mkdirSync(path.dirname(reportPath), { recursive: true });
  fs.writeFileSync(reportPath, `${JSON.stringify(report, null, 2)}\n`);
}

function buildReport(counts, findings) {
  return {
    ok: findings.length === 0,
    totals: summarize(counts),
    counts,
    findings,
  };
}

function applyUpdate(baselineFile, counts) {
  // A missing file is the initial seed. After that, a new or larger count is refused.
  if (!fs.existsSync(baselineFile)) {
    fs.mkdirSync(path.dirname(baselineFile), { recursive: true });
    fs.writeFileSync(baselineFile, serializeBaseline(counts, SEED_COMMENT));
    console.log(`updated ${baselineFile}`);
    return 0;
  }
  const previousText = fs.readFileSync(baselineFile, 'utf8');
  const previous = loadBaseline(previousText);
  const increases = compareCounts(counts, previous.counts).filter((finding) => finding.actual > finding.baseline);
  if (increases.length) {
    for (const finding of increases) {
      console.error(`${finding.file}: ${KIND_LABEL[finding.kind]} is ${finding.actual}, baseline allows ${finding.baseline}; refusing to raise the baseline (the ratchet only shrinks)`);
    }
    return 1;
  }
  const next = serializeBaseline(counts, previous.comment);
  if (previousText === next) {
    console.log('baseline already matches');
    return 0;
  }
  fs.mkdirSync(path.dirname(baselineFile), { recursive: true });
  fs.writeFileSync(baselineFile, next);
  console.log(`updated ${baselineFile}`);
  return 0;
}

function parseArgs(argv) {
  const args = {
    updateBaseline: false,
    githubSummary: false,
    help: false,
    root: TOOL_ROOT,
    baseline: null,
    report: null,
  };
  for (let index = 0; index < argv.length; index += 1) {
    const arg = argv[index];
    if (arg === '--update-baseline') args.updateBaseline = true;
    else if (arg === '--github-summary') args.githubSummary = true;
    else if (arg === '--help' || arg === '-h') args.help = true;
    else if (arg === '--root') args.root = path.resolve(requiredArg(argv, ++index, '--root'));
    else if (arg === '--baseline') args.baseline = path.resolve(requiredArg(argv, ++index, '--baseline'));
    else if (arg === '--report') args.report = path.resolve(requiredArg(argv, ++index, '--report'));
    else throw new Error(`Unknown argument: ${arg}`);
  }
  return args;
}

function requiredArg(argv, index, flag) {
  const value = argv[index];
  if (!value || value.startsWith('--')) throw new Error(`css spacing: ${flag} needs a value`);
  return value;
}

function writeGithubSummary(env) {
  const unitFailed = Boolean(env.UNIT_OUTCOME) && env.UNIT_OUTCOME !== 'success';
  let report = null;
  const reportPath = env.CSS_SPACING_REPORT;
  if (reportPath && fs.existsSync(reportPath)) {
    try {
      report = JSON.parse(fs.readFileSync(reportPath, 'utf8'));
    } catch {
      report = null;
    }
  }
  for (const line of formatAnnotations(report, { unitFailed })) console.log(line);
  const summary = formatStepSummary(report, { unitFailed });
  if (env.GITHUB_STEP_SUMMARY) fs.appendFileSync(env.GITHUB_STEP_SUMMARY, summary);
  else console.log(summary);
  return 0;
}

export async function run(argv = process.argv.slice(2), env = process.env) {
  try {
    const args = parseArgs(argv);
    if (args.help) {
      console.log(HELP);
      return 0;
    }
    if (args.githubSummary) return writeGithubSummary(env);
    const baselineFile = baselinePathFor(args.root, args.baseline);
    const counts = await measure(args.root);
    if (args.updateBaseline) {
      const code = applyUpdate(baselineFile, counts);
      if (code !== 0) return code;
    }
    if (!fs.existsSync(baselineFile)) {
      throw new Error(`css spacing baseline: missing ${baselineFile}; run with --update-baseline to seed it`);
    }
    const baseline = loadBaseline(fs.readFileSync(baselineFile, 'utf8')).counts;
    const findings = compareCounts(counts, baseline);
    writeReport(args.report, buildReport(counts, findings));
    console.log(formatTotals(counts));
    for (const finding of findings) console.error(finding.message);
    return findings.length ? 1 : 0;
  } catch (error) {
    console.error(error instanceof Error ? error.message : String(error));
    return 2;
  }
}

const entry = process.argv[1] ? pathToFileURL(path.resolve(process.argv[1])).href : '';
if (import.meta.url === entry) {
  process.exit(await run());
}

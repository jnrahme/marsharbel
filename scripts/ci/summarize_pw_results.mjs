#!/usr/bin/env node
// Summarizes Playwright's built-in JSON report into a slowest-first per-spec
// duration table (milliseconds, retry attempts included). Instrumentation only:
// reads output/playwright/pw-results.json, writes a TSV next to it, prints the
// top rows, and mirrors them to GITHUB_STEP_SUMMARY when set. No dependencies.
import fs from 'node:fs';
import path from 'node:path';

const input = process.argv[2] || 'output/playwright/pw-results.json';
const out = process.argv[3] || 'output/playwright/pw-spec-timings.tsv';

// Wall time, flaky count and failures are recorded for the manual worker bench.
// A missing or corrupt report still must not fail the shard: the Playwright
// exit code is the test result, and this script only describes it.
const integerEnv = (name) => {
  const raw = process.env[name];
  if (raw == null || !/^[0-9]+$/.test(raw)) return null;
  return Number(raw);
};

const writeBenchCell = (fields) => {
  const cellPath = process.env.BQ_CELL_JSON;
  if (!cellPath) return;
  const workers = integerEnv('BQ_WORKERS');
  const shard = integerEnv('BQ_SHARD');
  const repeat = integerEnv('BQ_REPEAT');
  const runner = process.env.BQ_RUNNER || '';
  if (workers == null || shard == null || repeat == null || !runner) {
    console.log('[pw-timings] bench cell identity is incomplete; not writing a cell file');
    return;
  }
  const stepRaw = process.env.BQ_STEP_WALL_S;
  const stepWall = stepRaw != null && stepRaw !== '' && Number.isFinite(Number(stepRaw)) ? Number(stepRaw) : null;
  const cell = {
    workers,
    runner,
    shard,
    repeat,
    wall_ms: fields.wallMs,
    step_wall_s: stepWall,
    flaky: fields.flaky,
    failures: fields.failures,
    expected: fields.expected,
    skipped: fields.skipped,
    flaky_tests: fields.flakyTests || [],
    failed_tests: fields.failedTests || [],
  };
  if (fields.reason) cell.note = fields.reason;
  try {
    fs.mkdirSync(path.dirname(cellPath), { recursive: true });
    fs.writeFileSync(cellPath, `${JSON.stringify(cell)}\n`);
  } catch (err) {
    console.log(`[pw-timings] could not write bench cell: ${err.message}`);
    return;
  }
  const line = `bq-bench workers=${workers} runner=${runner} shard=${shard} repeat=${repeat} wall_ms=${fields.wallMs ?? ''} step_wall_s=${stepWall ?? ''} flaky=${fields.flaky ?? ''} failures=${fields.failures ?? ''}`;
  console.log(line);
  if (process.env.GITHUB_STEP_SUMMARY) {
    fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, `\n### Bench cell\n\`${line}\`\n`);
  }
};

const noteMissing = (reason) => {
  writeBenchCell({
    wallMs: null,
    flaky: null,
    failures: null,
    expected: null,
    skipped: null,
    flakyTests: [],
    failedTests: [],
    reason,
  });
};

if (!fs.existsSync(input)) {
  console.log(`[pw-timings] no JSON report at ${input}`);
  noteMissing('no JSON report');
  process.exit(0);
}

let report;
try {
  report = JSON.parse(fs.readFileSync(input, 'utf8'));
} catch (err) {
  // Instrumentation must never fail the shard: a truncated/corrupt/unreadable
  // report (e.g. an interrupted Playwright run) means timings are unavailable,
  // not that tests failed. Report and exit 0; real test results stand.
  console.log(`[pw-timings] report at ${input} unreadable or malformed, timings unavailable: ${err.message}`);
  noteMissing('unreadable JSON report');
  process.exit(0);
}
// Full title path (file > describe... > title [project]) so parameterized tests
// such as site-quality's per-page describes keep unique identities in the TSV.
// refresh_bq_spec_timings.mjs converts that row into the Playwright list
// identity ("[project] › file › title") the duration-balanced shard planner packs by.
const rows = [];
const flakyTests = [];
const failedTests = [];
const reasons = [];
const counted = { expected: 0, unexpected: 0, flaky: 0, skipped: 0 };
// Why a test failed stands thousands of lines above the end of the log. Whoever reads only the end finds it here.
const reasonOf = (name, test) => {
  const last = (test.results || []).at(-1);
  const error = last?.error || last?.errors?.[0] || {};
  const at = error.location ? ` (${path.basename(error.location.file)}:${error.location.line})` : '';
  const text = String(error.message || last?.status || 'no message').replace(/\u001b\[[0-9;]*m/g, '');
  return `${name}${at}\n${text.split('\n').slice(0, 20).map((l) => `    ${l.slice(0, 300)}`).join('\n')}`;
};
const walk = (suite, prefix) => {
  const here = suite.title ? [...prefix, suite.title] : prefix;
  for (const spec of suite.specs || []) {
    const file = spec.file || suite.file || '';
    const titlePath = [...(here.length ? here : [file]), spec.title].join(' > ');
    for (const test of spec.tests || []) {
      const name = `${titlePath} [${test.projectName || 'default'}]`;
      const ms = (test.results || []).reduce((acc, r) => acc + (r.duration || 0), 0);
      rows.push([ms, name]);
      if (Object.prototype.hasOwnProperty.call(counted, test.status)) counted[test.status] += 1;
      if (test.status === 'flaky') flakyTests.push(name);
      if (test.status === 'unexpected') {
        failedTests.push(name);
        reasons.push(reasonOf(name, test));
      }
    }
  }
  for (const child of suite.suites || []) walk(child, here);
};
for (const suite of report.suites || []) walk(suite, []);

rows.sort((a, b) => b[0] - a[0]);
const body = rows.map(([ms, name]) => `${ms}\t${name}`).join('\n') + '\n';
fs.mkdirSync(path.dirname(out), { recursive: true });
fs.writeFileSync(out, body);

console.log(`[pw-timings] per-spec durations (ms, slowest first, ${rows.length} rows, retries included):`);
for (const [ms, name] of rows.slice(0, 40)) console.log(`  ${ms}\t${name}`);

const stats = report.stats && typeof report.stats === 'object' ? report.stats : {};
const finite = (value) => (Number.isFinite(value) ? value : null);
const flaky = finite(stats.flaky) ?? counted.flaky;
const failures = finite(stats.unexpected) ?? counted.unexpected;
const expected = finite(stats.expected) ?? counted.expected;
const skipped = finite(stats.skipped) ?? counted.skipped;
const wallMs = finite(stats.duration);
const totals = [
  '### Playwright run totals',
  `wall_ms=${wallMs ?? ''}`,
  `flaky=${flaky}`,
  `failures=${failures}`,
  `expected=${expected}`,
  `skipped=${skipped}`,
].join('\n');
console.log(totals);
if (flakyTests.length) console.log(`[pw-timings] flaky tests:\n${flakyTests.slice(0, 30).join('\n')}`);
if (failedTests.length) console.log(`[pw-timings] failed tests:\n${failedTests.slice(0, 30).join('\n')}`);
if (reasons.length) console.log(`[pw-timings] why they failed:\n${reasons.slice(0, 12).join('\n')}`);

if (process.env.GITHUB_STEP_SUMMARY) {
  const top = rows.slice(0, 60).map(([ms, n]) => `${ms}\t${n}`).join('\n');
  fs.appendFileSync(
    process.env.GITHUB_STEP_SUMMARY,
    `### Playwright per-spec durations (ms, retries included)\n\`\`\`\n${top}\n\`\`\`\n${totals}\n`
  );
}

writeBenchCell({
  wallMs,
  flaky,
  failures,
  expected,
  skipped,
  flakyTests: flakyTests.slice(0, 30),
  failedTests: failedTests.slice(0, 30),
});

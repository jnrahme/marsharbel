import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const foundDir = path.join(root, 'output', 'ui-layout', 'found');
const selectionPath = path.join(root, 'output', 'ui-layout', 'pages.json');

function readJson(file) {
  return JSON.parse(fs.readFileSync(file, 'utf8'));
}

function cell(value) {
  return String(value ?? '').replace(/\|/g, '\\|').replace(/\r?\n/g, ' ');
}

function warn(message) {
  const text = String(message).replace(/\r?\n/g, ' ');
  console.log(`::warning title=UI layout::${text}`);
}

function loadRows() {
  if (!fs.existsSync(foundDir)) return [];
  const rows = [];
  for (const name of fs.readdirSync(foundDir).filter((file) => file.endsWith('.json')).sort()) {
    const data = readJson(path.join(foundDir, name));
    for (const violation of data.violations || []) rows.push(violation);
    for (const stale of data.stale || []) rows.push({ ...stale, status: 'stale' });
  }
  return rows;
}

function summarize(rows) {
  const counts = {};
  for (const row of rows) {
    const status = row.status || 'found';
    const bucket = counts[row.assertion] || { allowlisted: 0, new: 0, stale: 0 };
    bucket[status] = (bucket[status] || 0) + 1;
    counts[row.assertion] = bucket;
  }
  return counts;
}

const lines = ['## UI layout (advisory)', ''];
let selection = null;
if (fs.existsSync(selectionPath)) {
  try {
    selection = readJson(selectionPath);
  } catch (error) {
    warn(`Could not read page selection: ${error.message}`);
  }
}

if (selection && selection.mode === 'skip') {
  lines.push('No layout-relevant changes. The invariant check skipped.');
} else {
  const rows = loadRows();
  if (!rows.length && (!selection || selection.mode !== 'skip')) {
    lines.push('No layout report was written. If the Playwright step failed before measuring, see the job log.');
    warn('UI layout produced no measurement report');
  }
  const counts = summarize(rows);
  const assertions = Object.keys(counts).sort();
  if (assertions.length) {
    lines.push('| assertion | allowlisted | new | stale |');
    lines.push('| --- | ---: | ---: | ---: |');
    for (const assertion of assertions) {
      const bucket = counts[assertion];
      lines.push(`| ${assertion} | ${bucket.allowlisted || 0} | ${bucket.new || 0} | ${bucket.stale || 0} |`);
    }
    lines.push('');
  }
  const actionable = rows.filter((row) => row.status === 'new' || row.status === 'stale');
  for (const row of actionable) {
    warn(`${row.page}|${row.viewport}|${row.assertion}|${row.selector} ${JSON.stringify(row.values || {})}`);
  }
  const tableRows = actionable.length ? actionable : rows.filter((row) => row.status !== 'stale');
  if (tableRows.length) {
    lines.push('| page | viewport | assertion | selector | values |');
    lines.push('| --- | --- | --- | --- | --- |');
    const shown = tableRows.slice(0, 200);
    for (const row of shown) {
      lines.push(`| ${cell(row.page)} | ${cell(row.viewport)} | ${cell(row.assertion)} | \`${cell(row.selector)}\` | ${cell(JSON.stringify(row.values || {}))} |`);
    }
    if (tableRows.length > shown.length) {
      lines.push('');
      lines.push(`Showing ${shown.length} of ${tableRows.length} rows. The full JSON is in the ui-layout artifact.`);
    }
  } else if (selection && selection.mode !== 'skip') {
    lines.push('No violations. The measured pages held their gutter, overflow, and tap-target floors.');
  }
  const fresh = rows.filter((row) => row.status === 'new').length;
  const stale = rows.filter((row) => row.status === 'stale').length;
  lines.push('');
  lines.push(`New violations: ${fresh}. Stale allowlist entries: ${stale}. This check is advisory and does not fail the job.`);
}

const body = `${lines.join('\n')}\n`;
console.log(body);
if (process.env.GITHUB_STEP_SUMMARY) {
  fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, body);
}

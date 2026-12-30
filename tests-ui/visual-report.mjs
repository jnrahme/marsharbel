import fs from 'node:fs';

const reportPath = process.argv[2] || 'output/ui-visual/pw-results.json';

function strip(text) {
  return String(text || '').replace(/\u001b\[[0-9;]*m/g, '');
}

function walk(suite, out) {
  for (const spec of suite.specs || []) {
    for (const test of spec.tests || []) {
      const results = test.results || [];
      const result = [...results].reverse().find((item) => item.status && item.status !== 'skipped')
        || results[results.length - 1]
        || {};
      out.push({
        title: spec.title || '',
        project: test.projectName || test.projectId || '',
        status: result.status || (spec.ok === false ? 'failed' : 'unknown'),
        message: strip(result.error?.message || result.error?.snippet || ''),
        attachments: result.attachments || [],
      });
    }
  }
  for (const child of suite.suites || []) walk(child, out);
}

function pageOf(title) {
  const match = String(title).match(/visual\s+(\S+)/);
  return match ? match[1] : title;
}

function pngSize(file) {
  try {
    const buf = fs.readFileSync(file);
    if (buf.length < 24 || buf.toString('ascii', 12, 16) !== 'IHDR') return null;
    return { width: buf.readUInt32BE(16), height: buf.readUInt32BE(20) };
  } catch {
    return null;
  }
}

function describe(test) {
  const message = test.message;
  const pixels = message.match(/(\d+) pixels \(ratio ([0-9.]+) of all image pixels\) are different/);
  const size = message.match(/Expected an image (\d+)px by (\d+)px, received (\d+)px by (\d+)px/);
  const actual = test.attachments.find((item) => item.path && /(?:^|-)actual\.png$/.test(item.name || ''));
  const dimensions = actual ? pngSize(actual.path) : null;
  let ratio = pixels ? pixels[2] : null;
  if (pixels && dimensions && !size) {
    const precise = Number(pixels[1]) / (dimensions.width * dimensions.height);
    if (Number.isFinite(precise)) ratio = precise.toFixed(6);
  }
  return {
    page: pageOf(test.title),
    viewport: test.project,
    status: test.status,
    pixels: pixels ? Number(pixels[1]) : null,
    ratio,
    size: size ? `${size[1]}x${size[2]} -> ${size[3]}x${size[4]}` : null,
    note: size ? `size ${size[1]}x${size[2]} -> ${size[3]}x${size[4]}` : 'pixel diff',
  };
}

function line(diff) {
  const ratio = diff.ratio == null ? 'n/a' : diff.ratio;
  const extra = [
    diff.pixels == null ? null : `${diff.pixels} pixels`,
    diff.size ? `size ${diff.size}` : null,
    diff.ratio == null && diff.status !== 'failed' ? diff.status : null,
  ].filter(Boolean).join(', ');
  return `${diff.page} ${diff.viewport} ratio ${ratio}${extra ? ` (${extra})` : ''}`;
}

function main() {
  const tests = [];
  let note = '';
  if (!fs.existsSync(reportPath)) {
    note = `Visual report not found at ${reportPath}. The compare step did not produce results.`;
  } else {
    try {
      const data = JSON.parse(fs.readFileSync(reportPath, 'utf8'));
      for (const suite of data.suites || []) walk(suite, tests);
    } catch (error) {
      note = `Visual report at ${reportPath} could not be read (${error.message}).`;
    }
  }

  const compared = tests.filter((test) => test.status !== 'skipped');
  const changed = tests
    .filter((test) => test.status !== 'passed' && test.status !== 'skipped')
    .map(describe);

  const rows = changed.length
    ? changed.map((diff) => `| ${diff.page} | ${diff.viewport} | ${diff.ratio == null ? 'n/a' : diff.ratio} | ${diff.pixels == null ? '' : diff.pixels} | ${diff.note} |`)
    : ['| — | — | — | — | no differences |'];

  const summary = [
    '## UI visual diff (advisory)',
    '',
    note,
    '',
    `Compared ${compared.length} page/viewport shots. Threshold maxDiffPixelRatio 0.002. Differences do not fail the job.`,
    '',
    '| Page | Viewport | Diff ratio | Pixels | Notes |',
    '| --- | --- | --- | --- | --- |',
    ...rows,
    '',
  ].filter((part, index, all) => part !== '' || all[index - 1] !== '').join('\n');

  if (process.env.GITHUB_STEP_SUMMARY) {
    fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, `${summary}\n`);
  }
  fs.mkdirSync('output/ui-visual', { recursive: true });
  fs.writeFileSync('output/ui-visual/summary.md', `${summary}\n`);
  console.log(summary);

  const warn = (text) => {
    if (process.env.GITHUB_ACTIONS) {
      console.log(`::warning file=tests-ui/visual.spec.js::${text}`);
    } else {
      console.log(`WARNING ${text}`);
    }
  };
  if (note) warn(note);
  for (const diff of changed) warn(`Visual diff ${line(diff)}`);
  if (!note && changed.length === 0) {
    console.log(`No visual diffs across ${compared.length} page/viewport pairs.`);
  }
}

try {
  main();
} catch (error) {
  console.log(`::warning file=tests-ui/visual-report.mjs::Visual summary failed: ${error.message}`);
}
process.exit(0);

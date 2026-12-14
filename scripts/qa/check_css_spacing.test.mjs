import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  KIND_LABEL,
  compareCounts,
  countInlineSpacingAttributes,
  countSpacingDeclarations,
  formatAnnotations,
  formatStepSummary,
  isHairlinePx,
  isSiteFile,
  loadBaseline,
  styleBlocks,
} from './check_css_spacing.mjs';

const require = createRequire(import.meta.url);
const HERE = path.dirname(fileURLToPath(import.meta.url));
const FIXTURE = path.join(HERE, 'fixtures/css-spacing');
const SCRIPT = path.join(HERE, 'check_css_spacing.mjs');
const config = require('../../stylelint.config.cjs');

function copyFixtureRepo() {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'css-spacing-'));
  for (const name of ['sample.css', 'page.html', 'home.css']) {
    fs.copyFileSync(path.join(FIXTURE, name), path.join(root, name));
  }
  const init = spawnSync('git', ['init', '-q'], { cwd: root });
  assert.equal(init.status, 0, init.stderr?.toString());
  const added = spawnSync('git', ['add', '.'], { cwd: root });
  assert.equal(added.status, 0, added.stderr?.toString());
  return root;
}

function warningFor(css, token, from = 0) {
  const index = css.indexOf(token, from);
  const line = css.slice(0, index).split('\n').length;
  const lineStart = css.lastIndexOf('\n', index - 1) + 1;
  const column = index - lineStart + 1;
  return {
    rule: 'declaration-property-unit-disallowed-list',
    line,
    column,
    endLine: line,
    endColumn: column + token.length,
    next: index + token.length,
  };
}

function runChecker(root, args, env = {}) {
  return spawnSync(process.execPath, [SCRIPT, '--root', root, ...args], {
    cwd: root,
    encoding: 'utf8',
    env: { ...process.env, ...env },
  });
}

test('the config is the one core spacing rule and ignores generated home.css', () => {
  assert.deepEqual(Object.keys(config.rules), ['declaration-property-unit-disallowed-list']);
  assert.ok(config.ignoreFiles.includes('home.css'));
  const units = config.rules['declaration-property-unit-disallowed-list'];
  assert.deepEqual(units['/^margin/'], ['px']);
  assert.deepEqual(units['/^padding/'], ['px']);
  assert.deepEqual(units['/^gap/'], ['px']);
  assert.deepEqual(units['/^inset/'], ['px']);
  assert.deepEqual(units['row-gap'], ['px']);
  assert.deepEqual(units['column-gap'], ['px']);
});

test('0px and 1px are hairlines and other px lengths are not', () => {
  assert.equal(isHairlinePx('0px'), true);
  assert.equal(isHairlinePx('0.0px'), true);
  assert.equal(isHairlinePx('1px'), true);
  assert.equal(isHairlinePx('1.0px'), true);
  assert.equal(isHairlinePx('-1px'), false);
  assert.equal(isHairlinePx('12px'), false);
  assert.equal(isHairlinePx('1rem'), false);
});

test('a declaration counts once, and a hairline-only declaration does not count', () => {
  const css = '.a { padding: 1px 12px; margin: 1px; gap: 0px; }';
  const first = warningFor(css, '1px');
  const second = warningFor(css, '12px', first.next);
  const margin = warningFor(css, '1px', second.next);
  const gap = warningFor(css, '0px', margin.next);
  assert.equal(countSpacingDeclarations(css, [first, second, margin, gap]), 1);
});

test('inline spacing attributes ignore shadow and clip inset keywords', () => {
  const html = fs.readFileSync(path.join(FIXTURE, 'page.html'), 'utf8');
  assert.equal(countInlineSpacingAttributes(html), 3);
  const blocks = styleBlocks(html);
  assert.equal(blocks.length, 1);
  assert.match(blocks[0], /padding: 10px/);
});

test('generated home.css and the fixture directory are not site files', () => {
  assert.equal(isSiteFile('home.css'), false);
  assert.equal(isSiteFile('styles.css'), true);
  assert.equal(isSiteFile('scripts/qa/fixtures/css-spacing/sample.css'), false);
  assert.equal(isSiteFile('scripts/qa/fixtures/css-spacing/page.html'), false);
});

test('a higher count is a new violation and a lower count must lower the baseline', () => {
  const actual = { cssPx: { 'a.css': 2 }, inlineAttribute: { 'a.html': 1 }, inlineStylePx: {} };
  const raised = { cssPx: { 'a.css': 1 }, inlineAttribute: { 'a.html': 1 }, inlineStylePx: {} };
  const dropped = { cssPx: { 'a.css': 2, 'gone.css': 4 }, inlineAttribute: { 'a.html': 1 }, inlineStylePx: {} };
  const up = compareCounts(actual, raised);
  const down = compareCounts(actual, dropped);
  assert.equal(up.length, 1);
  assert.match(up[0].message, /new spacing violation/);
  assert.match(down.map((finding) => finding.message).join('\n'), /lower the baseline \(the ratchet only shrinks\)/);
  assert.equal(compareCounts(actual, actual).length, 0);
});

test('a corrupt baseline is rejected', () => {
  assert.throws(() => loadBaseline('{"cssPx": []}'), /cssPx must be an object/);
  assert.throws(() => loadBaseline('{"cssPx": {"a.css": 0}, "inlineAttribute": {}, "inlineStylePx": {}}'), /positive integer/);
});

test('the summary table and warning annotations follow the report', () => {
  const report = {
    ok: false,
    totals: {
      cssPx: { files: 1, count: 2 },
      inlineAttribute: { files: 0, count: 0 },
      inlineStylePx: { files: 0, count: 0 },
    },
    findings: [{
      file: 'styles.css',
      kind: 'cssPx',
      actual: 2,
      baseline: 1,
      message: 'styles.css: raw-px spacing declarations is 2, baseline allows 1; new spacing violation',
    }],
  };
  const notes = formatAnnotations(report, { unitFailed: true });
  assert.match(notes[0], /unit tests failed/);
  assert.match(notes[1], /::warning file=styles\.css,title=CSS spacing::/);
  const table = formatStepSummary(report);
  assert.match(table, /\| raw-px spacing declarations \| 1 \| 2 \|/);
  assert.match(table, /new spacing violation/);
  assert.equal(KIND_LABEL.cssPx, 'raw-px spacing declarations');
});

test('fixture repo matches its seeded baseline and the ratchet only shrinks', () => {
  const root = copyFixtureRepo();
  const baseline = path.join(root, 'baseline.json');
  const seeded = runChecker(root, ['--baseline', baseline, '--update-baseline']);
  assert.equal(seeded.status, 0, seeded.stderr);
  assert.match(seeded.stdout, /cssPx 8/);
  assert.match(seeded.stdout, /inlineAttribute 3/);
  assert.match(seeded.stdout, /inlineStylePx 1/);
  const saved = JSON.parse(fs.readFileSync(baseline, 'utf8'));
  assert.equal(saved.cssPx['sample.css'], 8);
  assert.equal(saved.cssPx['home.css'], undefined);
  assert.equal(saved.inlineAttribute['page.html'], 3);
  assert.equal(saved.inlineStylePx['page.html'], 1);

  const matched = runChecker(root, ['--baseline', baseline]);
  assert.equal(matched.status, 0, matched.stderr);

  fs.appendFileSync(path.join(root, 'sample.css'), '\n.extra { margin: 20px; }\n');
  const grew = runChecker(root, ['--baseline', baseline]);
  assert.equal(grew.status, 1);
  assert.match(grew.stderr, /new spacing violation/);
  const refused = runChecker(root, ['--baseline', baseline, '--update-baseline']);
  assert.equal(refused.status, 1);
  assert.match(refused.stderr, /refusing to raise the baseline \(the ratchet only shrinks\)/);
  assert.equal(JSON.parse(fs.readFileSync(baseline, 'utf8')).cssPx['sample.css'], 8);

  const cssPath = path.join(root, 'sample.css');
  fs.writeFileSync(cssPath, fs.readFileSync(cssPath, 'utf8').replace('margin-top: 8px; ', '').replace('\n.extra { margin: 20px; }\n', ''));
  const shrank = runChecker(root, ['--baseline', baseline]);
  assert.equal(shrank.status, 1);
  assert.match(shrank.stderr, /lower the baseline \(the ratchet only shrinks\)/);
  const lowered = runChecker(root, ['--baseline', baseline, '--update-baseline']);
  assert.equal(lowered.status, 0, lowered.stderr);
  assert.equal(JSON.parse(fs.readFileSync(baseline, 'utf8')).cssPx['sample.css'], 7);
});

test('github summary exits 0 and writes the step table', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'css-spacing-summary-'));
  const reportPath = path.join(dir, 'report.json');
  const summaryPath = path.join(dir, 'summary.md');
  fs.writeFileSync(reportPath, JSON.stringify({
    ok: true,
    totals: {
      cssPx: { files: 2, count: 4 },
      inlineAttribute: { files: 1, count: 3 },
      inlineStylePx: { files: 0, count: 0 },
    },
    findings: [],
  }));
  const result = spawnSync(process.execPath, [SCRIPT, '--github-summary'], {
    encoding: 'utf8',
    env: {
      ...process.env,
      CSS_SPACING_REPORT: reportPath,
      GITHUB_STEP_SUMMARY: summaryPath,
      UNIT_OUTCOME: 'success',
    },
  });
  assert.equal(result.status, 0, result.stderr);
  assert.doesNotMatch(result.stdout, /::warning/);
  const summary = fs.readFileSync(summaryPath, 'utf8');
  assert.match(summary, /\| inline spacing attributes \| 1 \| 3 \|/);
  assert.match(summary, /does not block merge/);
});

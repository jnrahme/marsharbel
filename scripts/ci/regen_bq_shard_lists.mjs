#!/usr/bin/env node
// Regenerate the duration-balanced browser-quality shard lists in
// scripts/ci/bq-shards/ after tests are added, renamed or removed.
//
// Semantics (the historical regen rule, kept): existing assignments are
// preserved; lines that no longer resolve to any collected test are dropped;
// every newly collected but unselected identity is appended to the currently
// smallest shard. A line may be an individual identity
// ("[project] › file › describe › title") or a suite entry
// ("[project] › file") that expands to all of that file+project's tests.
// After writing, the script re-runs the full partition proof and fails
// closed if the lists do not partition the collection.
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '../..');
const LIST_DIR = path.join(ROOT, 'scripts/ci/bq-shards');
const SHARDS = 8;
const SEP = '›';

const raw = execFileSync('npx', ['playwright', 'test', '--config', 'playwright.config.cjs', '--list', '--reporter=json'],
  { cwd: ROOT, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024, stdio: ['ignore', 'pipe', 'inherit'] });
const collection = JSON.parse(raw);

const ids = [];
const walk = (suite, prefix) => {
  const here = suite.title ? [...prefix, suite.title] : prefix;
  for (const spec of suite.specs || []) {
    const specPath = [...here, spec.title].join(` ${SEP} `);
    for (const test of spec.tests || []) ids.push(`[${test.projectName || 'default'}] ${SEP} ${specPath}`);
  }
  for (const child of suite.suites || []) walk(child, here);
};
for (const suite of collection.suites || []) walk(suite, []);
const idSet = new Set(ids);
if (idSet.size !== ids.length) {
  console.error('[bq-shards regen] FAIL: duplicate identities in the collection itself');
  process.exit(1);
}

const resolves = (line) => idSet.has(line) || ids.some((id) => id.startsWith(line + ` ${SEP} `));

let dropped = 0, added = 0;
const shards = [];
for (let i = 1; i <= SHARDS; i++) {
  const file = path.join(LIST_DIR, `shard-${i}.txt`);
  const lines = fs.readFileSync(file, 'utf8').split('\n');
  const kept = [];
  for (const line of lines) {
    const t = line.trim();
    if (!t || t.startsWith('#')) { kept.push(line); continue; }
    if (resolves(t)) kept.push(t);
    else { dropped++; console.log(`[bq-shards regen] drop stale shard-${i}: ${t}`); }
  }
  shards.push({ file, lines: kept, count: kept.filter((l) => l.trim() && !l.trim().startsWith('#')).length });
}

const selected = new Set();
for (const { lines } of shards)
  for (const line of lines) {
    const t = line.trim();
    if (!t || t.startsWith('#')) continue;
    if (idSet.has(t)) selected.add(t);
    else for (const id of ids) if (id.startsWith(t + ` ${SEP} `)) selected.add(id);
  }

for (const id of ids) {
  if (selected.has(id)) continue;
  const target = shards.reduce((a, b) => (b.count < a.count ? b : a));
  target.lines.push(id);
  target.count++;
  added++;
  console.log(`[bq-shards regen] add ${path.basename(target.file)}: ${id}`);
}

if (dropped || added) {
  for (const { file, lines } of shards) fs.writeFileSync(file, lines.join('\n').replace(/\n*$/, '\n'));
}
console.log(`[bq-shards regen] dropped ${dropped} stale, added ${added} new; verifying partition`);
execFileSync('node', [path.join(ROOT, 'scripts/ci/check_bq_shard_lists.mjs')], { cwd: ROOT, stdio: 'inherit' });

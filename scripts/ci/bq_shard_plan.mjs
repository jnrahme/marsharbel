// Runtime browser-quality shard plan.
//
// Checked-in scripts/ci/bq-shards/shard-N.txt files are a seed, not the CI
// gate. They keep the historical packing of tests that already have a home.
// Any collected test the seed does not select is appended to the smallest
// shard (lowest index wins a tie). The result is deterministic for a given
// collection and seed, and it never drops a test the seed still selects.
//
// A list line is either one test identity
// ("[project] › file › describe › title") or a file entry
// ("[project] › file") that expands to every collected test of that file
// in that project. That is the same selection the old completeness check used.
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

export const SHARDS = 8;
export const SEP = '\u203A';
export const GLUE = ` ${SEP} `;
export const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '../..');
export const LIST_DIR = path.join(ROOT, 'scripts/ci/bq-shards');

export function suiteKeyForIdentity(id) {
  const parts = id.split(GLUE);
  if (parts.length < 2 || !parts[0] || !parts[1]) return null;
  return `${parts[0]}${GLUE}${parts[1]}`;
}

export function deriveSuiteMap(ids) {
  const bySuite = new Map();
  for (const id of ids) {
    const key = suiteKeyForIdentity(id);
    if (!key) throw new Error(`identity has no file suite key: ${id.slice(0, 140)}`);
    if (!bySuite.has(key)) bySuite.set(key, []);
    bySuite.get(key).push(id);
  }
  return bySuite;
}

export function resolveLine(line, idSet, bySuite) {
  if (idSet.has(line)) return [line];
  if (bySuite.has(line)) return bySuite.get(line);
  return null;
}

function spread(counts) {
  return Math.max(...counts) - Math.min(...counts);
}

// ids: collected identities, in any order.
// seedShards: length SHARDS, each an array of raw file lines (comments kept).
// bySuite: optional file-suite map from the Playwright walk. When omitted,
// the map is derived from identity text, which matches the walk for titles
// that do not themselves contain the › separator.
export function planShards(ids, seedShards, bySuite = null) {
  if (!Array.isArray(ids) || ids.length === 0) throw new Error('collection is empty');
  if (!Array.isArray(seedShards) || seedShards.length !== SHARDS) {
    throw new Error(`expected ${SHARDS} seed shards`);
  }
  if (new Set(ids).size !== ids.length) throw new Error('duplicate identities in the collection itself');

  const idSet = new Set(ids);
  const suiteMap = bySuite || deriveSuiteMap(ids);
  const covered = new Map();
  const shards = [];
  const droppedLines = [];

  for (let i = 0; i < SHARDS; i++) {
    const lines = [];
    const selected = [];
    for (const raw of seedShards[i]) {
      const trimmed = String(raw).trim();
      if (!trimmed || trimmed.startsWith('#')) {
        lines.push(raw);
        continue;
      }
      const hit = resolveLine(trimmed, idSet, suiteMap);
      if (!hit || hit.length === 0) {
        droppedLines.push({ shard: i + 1, line: trimmed });
        continue;
      }
      for (const id of hit) {
        if (covered.has(id)) {
          throw new Error(`test selected more than once (shard ${covered.get(id)} and shard ${i + 1}): ${id.slice(0, 140)}`);
        }
        covered.set(id, i + 1);
        selected.push(id);
      }
      lines.push(trimmed);
    }
    shards.push({ lines, ids: selected, count: selected.length });
  }

  const before = covered.size;
  const beforeCounts = shards.map((shard) => shard.count);
  const added = [];
  const fresh = ids.filter((id) => !covered.has(id)).sort();
  for (const id of fresh) {
    let best = 0;
    for (let i = 1; i < SHARDS; i++) {
      if (shards[i].count < shards[best].count) best = i;
    }
    shards[best].lines.push(id);
    shards[best].ids.push(id);
    shards[best].count++;
    covered.set(id, best + 1);
    added.push({ id, shard: best + 1 });
  }

  if (covered.size !== ids.length) throw new Error('partition incomplete');
  for (const [id, shard] of covered) {
    if (!idSet.has(id)) throw new Error(`planned test is not in the collection: ${id.slice(0, 140)}`);
    if (shard < 1 || shard > SHARDS) throw new Error(`planned shard out of range for ${id.slice(0, 140)}`);
  }
  // Seed hits were recorded before any append. Appending cannot move them.
  const seedHits = before;
  let stillThere = 0;
  for (const [id, shard] of covered) {
    if (added.some((item) => item.id === id)) continue;
    stillThere++;
    if (shards[shard - 1].ids.includes(id) === false) {
      throw new Error(`coverage dropped: ${id.slice(0, 140)}`);
    }
  }
  if (stillThere !== seedHits) throw new Error(`coverage shrank from ${seedHits} to ${stillThere}`);
  if (covered.size < seedHits) throw new Error(`coverage ${covered.size} is below seed coverage ${seedHits}`);

  const afterCounts = shards.map((shard) => shard.count);
  const allowedSpread = Math.max(spread(beforeCounts), added.length > 0 ? 1 : 0);
  if (spread(afterCounts) > allowedSpread) {
    throw new Error(`assignment unbalanced the shards (${spread(afterCounts)} > ${allowedSpread})`);
  }

  for (const shard of shards) {
    const got = [];
    for (const raw of shard.lines) {
      const trimmed = String(raw).trim();
      if (!trimmed || trimmed.startsWith('#')) continue;
      const hit = resolveLine(trimmed, idSet, suiteMap);
      if (!hit || hit.length === 0) throw new Error(`planned line resolves to nothing: ${trimmed.slice(0, 140)}`);
      got.push(...hit);
    }
    if (new Set(got).size !== got.length) throw new Error('planned shard repeats a test');
    if (got.length !== shard.ids.length || got.some((id) => !shard.ids.includes(id))) {
      throw new Error('planned shard lines do not match the assigned tests');
    }
  }

  return { shards, covered, before, added, dropped: droppedLines.length, droppedLines };
}

export function renderShard(lines) {
  return `${lines.join('\n').replace(/\n*$/, '')}\n`;
}

export function loadSeedShards(dir = LIST_DIR) {
  const seeds = [];
  for (let k = 1; k <= SHARDS; k++) {
    const file = path.join(dir, `shard-${k}.txt`);
    if (!fs.existsSync(file)) throw new Error(`missing shard list ${file}`);
    seeds.push(fs.readFileSync(file, 'utf8').split('\n'));
  }
  return seeds;
}

export function collectIdentities(root = ROOT) {
  let raw;
  try {
    raw = execFileSync(
      'npx',
      ['playwright', 'test', '--config', 'playwright.config.cjs', '--list', '--reporter=json'],
      { cwd: root, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024, stdio: ['ignore', 'pipe', 'inherit'] },
    );
  } catch (err) {
    throw new Error(`could not collect the test list: ${err.message}`);
  }
  let collection;
  try {
    collection = JSON.parse(raw);
  } catch (err) {
    throw new Error(`could not parse the test list: ${err.message}`);
  }

  const ids = [];
  const bySuite = new Map();
  const walk = (suite, prefix) => {
    const here = suite.title ? [...prefix, suite.title] : prefix;
    for (const spec of suite.specs || []) {
      const specPath = [...here, spec.title].join(GLUE);
      for (const test of spec.tests || []) {
        const project = test.projectName || 'default';
        const id = `[${project}]${GLUE}${specPath}`;
        ids.push(id);
        // File-level list entries ("[project] › file") expand to every
        // collected test of that file in that project. here[0] is the file
        // suite title Playwright puts at the top of the spec path.
        const suiteKey = `[${project}]${GLUE}${here[0]}`;
        if (!bySuite.has(suiteKey)) bySuite.set(suiteKey, []);
        bySuite.get(suiteKey).push(id);
      }
    }
    for (const child of suite.suites || []) walk(child, here);
  };
  for (const suite of collection.suites || []) walk(suite, []);
  return { ids, bySuite };
}

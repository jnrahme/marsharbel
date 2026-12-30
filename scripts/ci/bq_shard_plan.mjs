// Runtime browser-quality shard plan.
//
// Checked-in scripts/ci/bq-shards/shard-N.txt files are a seed, not the CI
// gate. With scripts/ci/bq-spec-timings.json they record a greedy
// longest-processing-time-first (LPT) packing: specs are placed heaviest
// first onto the shard whose running total is lightest (lowest index wins a
// tie). Regenerating from an empty seed rebuilds that packing. At CI time the
// seed keeps every spec it still selects, and any collected spec it does not
// select is placed by the same rule. A spec with no measured duration takes a
// deterministic fallback weight (the lower median of measured durations, or 1
// when nothing was measured) so the partition stays complete, stable, and
// fail-closed: every collected spec is assigned to exactly one shard.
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
export const TIMINGS_PATH = path.join(ROOT, 'scripts/ci/bq-spec-timings.json');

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

function cmpIdentity(a, b) {
  if (a < b) return -1;
  if (a > b) return 1;
  return 0;
}

// Lower median, so the fallback weight is always one of the measured samples.
export function lowerMedian(values) {
  if (!values.length) throw new Error('lower median of an empty list');
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.floor((sorted.length - 1) / 2)];
}

function normalizeDurations(durations) {
  if (durations == null) return null;
  if (durations instanceof Map) return durations;
  if (typeof durations === 'object' && !Array.isArray(durations)) return new Map(Object.entries(durations));
  throw new Error('durations must be a Map or a plain object');
}

function readDuration(map, id) {
  if (map == null || !map.has(id)) return null;
  const ms = map.get(id);
  if (!Number.isInteger(ms) || ms < 0) {
    throw new Error(`duration for ${id.slice(0, 140)} must be a non-negative integer millisecond value`);
  }
  return ms;
}

// Playwright's JSON timing summary writes "file > title [project]".
// Shard lists and --test-list use "[project] › file › title".
export function identityFromTimingRow(name) {
  const marker = ' [';
  const end = name.lastIndexOf(marker);
  if (end <= 0 || !name.endsWith(']')) {
    throw new Error(`timing row has no project suffix: ${String(name).slice(0, 140)}`);
  }
  const project = name.slice(end + marker.length, -1);
  if (!project || project.includes('[') || project.includes(']')) {
    throw new Error(`timing row has an unreadable project: ${String(name).slice(0, 140)}`);
  }
  const parts = name.slice(0, end).split(' > ');
  if (parts.some((part) => part.length === 0)) {
    throw new Error(`timing row has an empty title segment: ${String(name).slice(0, 140)}`);
  }
  return `[${project}]${GLUE}${parts.join(GLUE)}`;
}

export function parseTimingTsv(text) {
  const map = new Map();
  const lines = String(text).split('\n');
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (!line.trim()) continue;
    const tab = line.indexOf('\t');
    if (tab <= 0) throw new Error(`timing TSV row ${i + 1} is missing a duration column`);
    const rawMs = line.slice(0, tab);
    if (!/^\d+$/.test(rawMs)) throw new Error(`timing TSV row ${i + 1} duration is not a non-negative integer`);
    const ms = Number(rawMs);
    const id = identityFromTimingRow(line.slice(tab + 1));
    if (map.has(id) && map.get(id) !== ms) {
      throw new Error(`conflicting durations for ${id.slice(0, 140)} (${map.get(id)} and ${ms})`);
    }
    map.set(id, ms);
  }
  return map;
}

export function loadTimingsFile(file = TIMINGS_PATH) {
  let raw;
  try {
    raw = JSON.parse(fs.readFileSync(file, 'utf8'));
  } catch (err) {
    throw new Error(`could not read spec timings ${file}: ${err.message}`);
  }
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) throw new Error(`spec timings ${file} must be a JSON object`);
  if (raw.unit != null && raw.unit !== 'ms') throw new Error(`spec timings ${file} unit must be ms`);
  if (!raw.specs || typeof raw.specs !== 'object' || Array.isArray(raw.specs)) {
    throw new Error(`spec timings ${file} is missing a specs object`);
  }
  const durations = new Map();
  for (const [id, ms] of Object.entries(raw.specs)) {
    if (typeof id !== 'string' || !id.startsWith('[') || !id.includes(GLUE)) {
      throw new Error(`spec timings key is not a shard identity: ${String(id).slice(0, 140)}`);
    }
    if (!Number.isInteger(ms) || ms < 0) {
      throw new Error(`spec timings duration for ${id.slice(0, 140)} must be a non-negative integer`);
    }
    durations.set(id, ms);
  }
  if (durations.size === 0) throw new Error(`spec timings ${file} has no specs`);
  return { durations, source: raw.source ?? null, unit: 'ms' };
}

export function loadSpecDurations(file = TIMINGS_PATH) {
  return loadTimingsFile(file).durations;
}

export function buildTimingsDocument(durations, source = null) {
  const map = normalizeDurations(durations);
  if (map == null || map.size === 0) throw new Error('no spec timings to write');
  const specs = {};
  for (const id of [...map.keys()].sort(cmpIdentity)) {
    const ms = readDuration(map, id);
    if (ms == null) throw new Error(`missing duration while writing ${id.slice(0, 140)}`);
    specs[id] = ms;
  }
  const doc = { unit: 'ms' };
  if (source != null) doc.source = source;
  doc.specs = specs;
  return doc;
}

// ids: collected identities, in any order.
// seedShards: length SHARDS, each an array of raw file lines (comments kept).
// bySuite: optional file-suite map from the Playwright walk. When omitted,
// the map is derived from identity text, which matches the walk for titles
// that do not themselves contain the › separator.
// durations: optional Map or object of identity -> milliseconds. When any
// collected spec has a measurement, uncovered specs are packed LPT by that
// weight. Unmeasured specs use the lower-median fallback. With no durations
// the fallback weight is 1, which keeps the historical smallest-count fill.
export function planShards(ids, seedShards, bySuite = null, durations = null) {
  if (!Array.isArray(ids) || ids.length === 0) throw new Error('collection is empty');
  if (!Array.isArray(seedShards) || seedShards.length !== SHARDS) {
    throw new Error(`expected ${SHARDS} seed shards`);
  }
  if (new Set(ids).size !== ids.length) throw new Error('duplicate identities in the collection itself');

  const durationMap = normalizeDurations(durations);
  const measuredValues = [];
  for (const id of ids) {
    const ms = readDuration(durationMap, id);
    if (ms != null) measuredValues.push(ms);
  }
  const fallbackMs = measuredValues.length ? lowerMedian(measuredValues) : 1;
  const weightOf = (id) => {
    const ms = readDuration(durationMap, id);
    return ms == null ? fallbackMs : ms;
  };

  const idSet = new Set(ids);
  const suiteMap = bySuite || deriveSuiteMap(ids);
  const covered = new Map();
  const shards = [];
  const droppedLines = [];
  const totals = [];

  for (let i = 0; i < SHARDS; i++) {
    const lines = [];
    const selected = [];
    let durationMs = 0;
    let measuredMs = 0;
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
        durationMs += weightOf(id);
        const measured = readDuration(durationMap, id);
        if (measured != null) measuredMs += measured;
      }
      lines.push(trimmed);
    }
    totals.push(durationMs);
    shards.push({ lines, ids: selected, count: selected.length, durationMs, measuredMs });
  }

  const before = covered.size;
  const beforeCounts = shards.map((shard) => shard.count);
  const added = [];
  const fresh = ids.filter((id) => !covered.has(id));
  const measuredFresh = [];
  const unmeasuredFresh = [];
  for (const id of fresh) {
    if (readDuration(durationMap, id) != null) measuredFresh.push(id);
    else unmeasuredFresh.push(id);
  }
  // Heaviest first. Equal weights break ties by identity so the pack does not
  // depend on the collection order Playwright happened to emit.
  measuredFresh.sort((a, b) => weightOf(b) - weightOf(a) || cmpIdentity(a, b));
  unmeasuredFresh.sort(cmpIdentity);

  const place = (id) => {
    let best = 0;
    for (let i = 1; i < SHARDS; i++) {
      if (totals[i] < totals[best]) best = i;
    }
    const measured = readDuration(durationMap, id);
    shards[best].lines.push(id);
    shards[best].ids.push(id);
    shards[best].count++;
    totals[best] += weightOf(id);
    shards[best].durationMs = totals[best];
    if (measured != null) shards[best].measuredMs += measured;
    covered.set(id, best + 1);
    added.push({ id, shard: best + 1 });
  };
  for (const id of measuredFresh) place(id);
  for (const id of unmeasuredFresh) place(id);

  if (covered.size !== ids.length) throw new Error('partition incomplete');
  for (const [id, shard] of covered) {
    if (!idSet.has(id)) throw new Error(`planned test is not in the collection: ${id.slice(0, 140)}`);
    if (shard < 1 || shard > SHARDS) throw new Error(`planned shard out of range for ${id.slice(0, 140)}`);
  }
  // Seed hits were recorded before any append. Appending cannot move them.
  const seedHits = before;
  const addedIds = new Set(added.map((item) => item.id));
  let stillThere = 0;
  for (const [id, shard] of covered) {
    if (addedIds.has(id)) continue;
    stillThere++;
    if (shards[shard - 1].ids.includes(id) === false) {
      throw new Error(`coverage dropped: ${id.slice(0, 140)}`);
    }
  }
  if (stillThere !== seedHits) throw new Error(`coverage shrank from ${seedHits} to ${stillThere}`);
  if (covered.size < seedHits) throw new Error(`coverage ${covered.size} is below seed coverage ${seedHits}`);

  // Count spread is the balance invariant only when every weight is equal
  // (no measured durations). LPT may put a few long specs on one shard and
  // many short ones on another; that widens the count spread on purpose.
  if (measuredValues.length === 0) {
    const afterCounts = shards.map((shard) => shard.count);
    const allowedSpread = Math.max(spread(beforeCounts), added.length > 0 ? 1 : 0);
    if (spread(afterCounts) > allowedSpread) {
      throw new Error(`assignment unbalanced the shards (${spread(afterCounts)} > ${allowedSpread})`);
    }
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

  return {
    shards,
    covered,
    before,
    added,
    dropped: droppedLines.length,
    droppedLines,
    fallbackMs,
    measured: measuredValues.length,
  };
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

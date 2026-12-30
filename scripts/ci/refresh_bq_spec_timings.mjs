#!/usr/bin/env node
// Refresh scripts/ci/bq-spec-timings.json from Playwright pw-spec-timings-* artifacts.
//
//   node scripts/ci/refresh_bq_spec_timings.mjs --dir /path/to/artifacts --run 48743189591 --sha <40-hex>
//   node scripts/ci/refresh_bq_spec_timings.mjs --run 48743189591 --sha <40-hex>
//
// --dir is searched recursively for pw-spec-timings-<N>.tsv. --run without
// --dir downloads all 8 shard artifacts with gh. Pass both to record the run
// id for a directory you already downloaded. Conflicting durations for one
// spec fail closed.
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {
  SHARDS,
  TIMINGS_PATH,
  buildTimingsDocument,
  parseTimingTsv,
} from './bq_shard_plan.mjs';

const fail = (msg) => {
  console.error(`[bq-timings] FAIL: ${msg}`);
  process.exit(1);
};

const walkTsvs = (dir) => {
  const found = [];
  const stack = [dir];
  while (stack.length) {
    const current = stack.pop();
    let entries;
    try {
      entries = fs.readdirSync(current, { withFileTypes: true });
    } catch (err) {
      fail(`could not read ${current}: ${err.message}`);
    }
    for (const entry of entries) {
      const full = path.join(current, entry.name);
      if (entry.isDirectory()) stack.push(full);
      else if (/^pw-spec-timings-\d+\.tsv$/.test(entry.name)) found.push(full);
    }
  }
  return found.sort();
};

const repoSlug = () => {
  try {
    const url = execFileSync('git', ['remote', 'get-url', 'origin'], { encoding: 'utf8' }).trim();
    const match = url.match(/github\.com[:/]([^/]+\/[^/.]+)(?:\.git)?$/);
    if (match) return match[1];
  } catch {
    return null;
  }
  return null;
};

const parseArgs = (argv) => {
  let dir = null;
  let runId = null;
  let sha = null;
  let out = TIMINGS_PATH;
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === '--dir') dir = argv[++i];
    else if (arg === '--run') runId = argv[++i];
    else if (arg === '--sha') sha = argv[++i];
    else if (arg === '--out') out = argv[++i];
    else fail(`unknown argument ${arg}`);
  }
  if (!dir && !runId) fail('pass --dir DIR, --run RUN_ID, or both');
  if ((dir != null && dir.length === 0) || (runId != null && runId.length === 0) || (sha != null && sha.length === 0) || !out) {
    fail('missing value for an argument');
  }
  if (runId && !/^\d+$/.test(runId)) fail('--run must be a numeric GitHub Actions run id');
  if (sha && !/^[0-9a-f]{40}$/.test(sha)) fail('--sha must be a 40-character commit sha');
  return { dir, runId, sha, out };
};

const { dir: dirArg, runId, sha, out } = parseArgs(process.argv.slice(2));
let dir = dirArg;
if (runId && !dir) {
  dir = fs.mkdtempSync(path.join(os.tmpdir(), 'bq-spec-timings-'));
  for (let shard = 1; shard <= SHARDS; shard++) {
    try {
      execFileSync(
        'gh',
        ['run', 'download', runId, '-n', `pw-spec-timings-${shard}`, '-D', path.join(dir, `shard-${shard}`)],
        { stdio: 'inherit' },
      );
    } catch (err) {
      fail(`could not download pw-spec-timings-${shard} from run ${runId}: ${err.message}`);
    }
  }
}

const files = walkTsvs(dir);
if (files.length === 0) fail(`no pw-spec-timings-*.tsv files under ${dir}`);

const merged = new Map();
for (const file of files) {
  let part;
  try {
    part = parseTimingTsv(fs.readFileSync(file, 'utf8'));
  } catch (err) {
    fail(`${file}: ${err.message}`);
  }
  if (part.size === 0) fail(`${file} has no spec rows`);
  for (const [id, ms] of part) {
    if (merged.has(id) && merged.get(id) !== ms) {
      fail(`conflicting durations for ${id} (${merged.get(id)} and ${ms} in ${file})`);
    }
    merged.set(id, ms);
  }
}

const source = {
  workflow: 'quality.yml',
  artifact: 'pw-spec-timings-*',
};
if (runId) {
  source.runId = Number(runId);
  const slug = repoSlug();
  if (slug) source.runUrl = `https://github.com/${slug}/actions/runs/${runId}`;
}
if (sha) source.headSha = sha;

let doc;
try {
  doc = buildTimingsDocument(merged, source);
} catch (err) {
  fail(err.message);
}
fs.mkdirSync(path.dirname(path.resolve(out)), { recursive: true });
fs.writeFileSync(out, `${JSON.stringify(doc, null, 2)}\n`);
console.log(`[bq-timings] wrote ${merged.size} spec durations to ${out} from ${files.length} TSV files`);

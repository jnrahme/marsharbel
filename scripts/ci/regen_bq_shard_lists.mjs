#!/usr/bin/env node
// Rebuild the checked-in browser-quality shard seeds from measured durations.
//
// The seeds are rewritten as a greedy longest-processing-time packing of the
// live Playwright collection against scripts/ci/bq-spec-timings.json. Specs
// with no measurement take the planner's deterministic fallback weight.
// CI does not need this commit to cover a new page: check_bq_shard_lists.mjs
// places any unselected spec with the same rule. Run
// scripts/ci/refresh_bq_spec_timings.mjs first when a newer quality.yml
// pw-spec-timings-* artifact should become the measurement source.
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import {
  LIST_DIR,
  ROOT,
  SHARDS,
  collectIdentities,
  loadTimingsFile,
  planShards,
  renderShard,
} from './bq_shard_plan.mjs';

const emptySeeds = () => Array.from({ length: SHARDS }, () => []);

let collected;
let timings;
let plan;
try {
  collected = collectIdentities();
  timings = loadTimingsFile();
  plan = planShards(collected.ids, emptySeeds(), collected.bySuite, timings.durations);
} catch (err) {
  console.error(`[bq-shards regen] FAIL: ${err.message}`);
  process.exit(1);
}

if (plan.dropped !== 0 || plan.covered.size !== collected.ids.length) {
  console.error('[bq-shards regen] FAIL: duration packing did not partition the collection');
  process.exit(1);
}

const run = timings.source?.runId ? `quality.yml run ${timings.source.runId}` : 'scripts/ci/bq-spec-timings.json';
for (let i = 0; i < plan.shards.length; i++) {
  const header = `# BQ shard ${i + 1}/${SHARDS} - duration-balanced LPT from scripts/ci/bq-spec-timings.json (${run}). Specs missing from that file are assigned at plan time by deterministic fallback.`;
  const lines = [header, ...plan.shards[i].ids.slice().sort((a, b) => (a < b ? -1 : a > b ? 1 : 0))];
  fs.writeFileSync(path.join(LIST_DIR, `shard-${i + 1}.txt`), renderShard(lines));
}

const measuredLoads = plan.shards.map((shard) => shard.measuredMs);
const weights = plan.shards.map((shard) => shard.durationMs);
const unmeasured = collected.ids.length - plan.measured;
console.log(
  `[bq-shards regen] LPT assigned ${collected.ids.length} specs; measured ${plan.measured}; `
  + `unmeasured fallback ${unmeasured} at ${plan.fallbackMs}ms`,
);
console.log(`[bq-shards regen] known duration ms by shard: ${measuredLoads.join(', ')}`);
console.log(`[bq-shards regen] packing weight ms by shard: ${weights.join(', ')}`);
console.log('[bq-shards regen] verifying partition');
execFileSync('node', [path.join(ROOT, 'scripts/ci/check_bq_shard_lists.mjs')], { cwd: ROOT, stdio: 'inherit' });

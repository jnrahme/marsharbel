#!/usr/bin/env node
// Fail-closed proof for the browser-quality shard that CI is about to run.
//
// Membership is computed at run time from the Playwright collection
// (see bq_shard_plan.mjs) and scripts/ci/bq-spec-timings.json. Checked-in
// shard lists seed the duration-balanced packing. A new or renamed test is
// assigned by the same longest-processing-time rule, using its measured
// duration or a deterministic fallback when it has none, so adding a page
// does not require a hand edit. The proof fails closed when the plan is not
// a partition, when one test would run twice, when a collected test would be
// dropped, or when the timings file is missing or malformed.
//
//   node scripts/ci/check_bq_shard_lists.mjs
//   node scripts/ci/check_bq_shard_lists.mjs --shard 3 --out tmp/bq-shard.txt
import fs from 'node:fs';
import path from 'node:path';
import {
  SHARDS,
  collectIdentities,
  loadSeedShards,
  loadSpecDurations,
  planShards,
  renderShard,
} from './bq_shard_plan.mjs';

const fail = (msg) => {
  console.error(`[bq-shards] FAIL: ${msg}`);
  process.exit(1);
};

const parseArgs = (argv) => {
  let shard = null;
  let out = null;
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === '--shard') {
      shard = Number(argv[++i]);
      if (!Number.isInteger(shard) || shard < 1 || shard > SHARDS) fail(`--shard must be an integer from 1 to ${SHARDS}`);
    } else if (arg === '--out') {
      out = argv[++i];
      if (!out) fail('--out needs a path');
    } else {
      fail(`unknown argument ${arg}`);
    }
  }
  if ((shard === null) !== (out === null)) fail('--shard and --out must be passed together');
  return { shard, out };
};

const { shard, out } = parseArgs(process.argv.slice(2));

let collected;
let plan;
try {
  collected = collectIdentities();
  plan = planShards(collected.ids, loadSeedShards(), collected.bySuite, loadSpecDurations());
} catch (err) {
  fail(err.message);
}

const measuredLoads = plan.shards.map((shard) => shard.measuredMs);
const minLoad = Math.min(...measuredLoads);
const maxLoad = Math.max(...measuredLoads);
const avgLoad = Math.round(measuredLoads.reduce((sum, load) => sum + load, 0) / measuredLoads.length);

const counts = Array.from({ length: SHARDS }, () => 0);
for (const item of plan.added) counts[item.shard - 1]++;
const unmeasured = collected.ids.length - plan.measured;
console.log(
  `[bq-shards] PASS: ${collected.ids.length} collected tests partition across ${SHARDS} shards. `
  + `Seed still covers ${plan.before}; auto-assigned ${plan.added.length}; dropped ${plan.dropped} stale seed lines. `
  + `Measured ${plan.measured}; unmeasured fallback ${unmeasured} at ${plan.fallbackMs}ms. `
  + `Known duration ms min=${minLoad} max=${maxLoad} avg=${avgLoad} (${measuredLoads.join(', ')}). `
  + `Coverage ${collected.ids.length} >= ${plan.before}.`,
);
if (plan.added.length) {
  console.log(`[bq-shards] new tests by shard: ${counts.map((count, index) => `${index + 1}=${count}`).join(', ')}`);
  for (const item of plan.added) console.log(`[bq-shards] auto-assign shard ${item.shard}: ${item.id}`);
}

if (shard !== null) {
  const slice = plan.shards[shard - 1];
  fs.mkdirSync(path.dirname(path.resolve(out)), { recursive: true });
  fs.writeFileSync(out, renderShard(slice.lines));
  console.log(`[bq-shards] shard ${shard} runs ${slice.count} tests (${counts[shard - 1]} newly assigned). Wrote ${out}`);
}

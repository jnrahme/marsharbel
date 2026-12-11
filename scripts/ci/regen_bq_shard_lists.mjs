#!/usr/bin/env node
// Refresh the checked-in browser-quality shard seeds.
//
// CI does not need this commit to cover a new page: check_bq_shard_lists.mjs
// assigns any unselected test at run time with the same plan. Running this
// keeps the seed aligned so the next pack starts from the tests already
// placed. Existing resolving lines stay on their shard. Stale lines are
// dropped. Newly collected identities are appended to the smallest shard.
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import {
  LIST_DIR,
  ROOT,
  collectIdentities,
  loadSeedShards,
  planShards,
  renderShard,
} from './bq_shard_plan.mjs';

let collected;
let plan;
try {
  collected = collectIdentities();
  plan = planShards(collected.ids, loadSeedShards(), collected.bySuite);
} catch (err) {
  console.error(`[bq-shards regen] FAIL: ${err.message}`);
  process.exit(1);
}

for (const item of plan.droppedLines) {
  console.log(`[bq-shards regen] drop stale shard-${item.shard}: ${item.line}`);
}
for (const item of plan.added) {
  console.log(`[bq-shards regen] add shard-${item.shard}.txt: ${item.id}`);
}

if (plan.dropped || plan.added.length) {
  for (let i = 0; i < plan.shards.length; i++) {
    fs.writeFileSync(path.join(LIST_DIR, `shard-${i + 1}.txt`), renderShard(plan.shards[i].lines));
  }
}
console.log(`[bq-shards regen] dropped ${plan.dropped} stale, added ${plan.added.length} new; verifying partition`);
execFileSync('node', [path.join(ROOT, 'scripts/ci/check_bq_shard_lists.mjs')], { cwd: ROOT, stdio: 'inherit' });

import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  GLUE,
  SHARDS,
  LIST_DIR,
  deriveSuiteMap,
  loadSeedShards,
  planShards,
  renderShard,
  suiteKeyForIdentity,
} from '../ci/bq_shard_plan.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');

const emptySeeds = () => Array.from({ length: SHARDS }, () => []);

const placement = (plan, id) => plan.covered.get(id);

test('a new page lands on the smallest shard and previously covered tests stay there', () => {
  const seeds = emptySeeds();
  seeds[0] = ['[phone] › a.spec.js › one', '[phone] › a.spec.js › two'];
  seeds[1] = ['[phone] › b.spec.js › one'];
  const previous = [
    '[phone] › a.spec.js › one',
    '[phone] › a.spec.js › two',
    '[phone] › b.spec.js › one',
  ];
  const fresh = '[laptop] › accessibility-sitemap.spec.js › axe /christmas-week';
  const plan = planShards([...previous, fresh], seeds);

  assert.equal(placement(plan, previous[0]), 1);
  assert.equal(placement(plan, previous[1]), 1);
  assert.equal(placement(plan, previous[2]), 2);
  assert.equal(placement(plan, fresh), 3);
  assert.equal(plan.added.length, 1);
  assert.equal(plan.added[0].shard, 3);
  assert.equal(plan.covered.size, previous.length + 1);
  assert.ok(plan.covered.size >= plan.before);
  assert.equal(plan.before, previous.length);
  assert.match(renderShard(plan.shards[2].lines), /christmas-week/);
  for (const id of previous) assert.equal(plan.shards[placement(plan, id) - 1].ids.includes(id), true);
});

test('several new pages fill the smallest shards in sorted order', () => {
  const seeds = emptySeeds();
  seeds[0] = ['[phone] › a.spec.js › kept'];
  const fresh = [
    '[phone] › accessibility-sitemap.spec.js › axe /novena-day-9',
    '[phone] › accessibility-sitemap.spec.js › axe /novena-day-1',
  ];
  const plan = planShards(['[phone] › a.spec.js › kept', fresh[0], fresh[1]], seeds);
  assert.deepEqual(plan.added.map((item) => item.id), [...fresh].sort());
  assert.deepEqual(plan.added.map((item) => item.shard), [2, 3]);
  assert.equal(placement(plan, '[phone] › a.spec.js › kept'), 1);
  assert.equal(plan.covered.size, 3);
  assert.ok(plan.covered.size >= 1);

  const reversed = planShards([fresh[1], fresh[0], '[phone] › a.spec.js › kept'], seeds);
  assert.deepEqual(reversed.added, plan.added);
  assert.equal(reversed.covered.size, plan.covered.size);
});

test('a file-level seed entry covers a new test in that file without a second copy', () => {
  const seeds = emptySeeds();
  seeds[4] = ['[phone] › navigation-consistency.spec.js'];
  const previous = '[phone] › navigation-consistency.spec.js › old.html: shared menu fits and opens/closes';
  const fresh = '[phone] › navigation-consistency.spec.js › new-page.html: shared menu fits and opens/closes';
  const plan = planShards([previous, fresh], seeds);
  assert.equal(plan.added.length, 0);
  assert.equal(placement(plan, previous), 5);
  assert.equal(placement(plan, fresh), 5);
  assert.equal(plan.shards[4].lines.filter((line) => line.includes('new-page')).length, 0);
  assert.equal(plan.covered.size, 2);
  assert.ok(plan.covered.size >= plan.before);
});

test('a stale seed line is dropped and the tests that remain stay covered', () => {
  const seeds = emptySeeds();
  seeds[0] = ['# shard note', '[phone] › a.spec.js › gone', '[phone] › a.spec.js › stays'];
  const stays = '[phone] › a.spec.js › stays';
  const fresh = '[phone] › a.spec.js › new-page';
  const plan = planShards([stays, fresh], seeds);
  assert.equal(plan.dropped, 1);
  assert.equal(placement(plan, stays), 1);
  assert.equal(placement(plan, fresh), 2);
  assert.equal(plan.before, 1);
  assert.equal(plan.covered.size, 2);
  assert.ok(plan.covered.size >= plan.before);
  assert.equal(renderShard(plan.shards[0].lines).includes('gone'), false);
  assert.match(renderShard(plan.shards[0].lines), /# shard note/);
});

test('the same test on two shards is rejected', () => {
  const seeds = emptySeeds();
  const id = '[phone] › a.spec.js › one';
  seeds[0] = [id];
  seeds[1] = [id];
  assert.throws(() => planShards([id], seeds), /more than once/);
});

test('an empty collection and a duplicate identity are rejected', () => {
  assert.throws(() => planShards([], emptySeeds()), /empty/);
  assert.throws(() => planShards(['[phone] › a.spec.js › one', '[phone] › a.spec.js › one'], emptySeeds()), /duplicate/);
});

test('suite key is the project and the file, not a later describe', () => {
  const id = `[laptop]${GLUE}accessibility-sitemap.spec.js${GLUE}axe /new-page`;
  assert.equal(suiteKeyForIdentity(id), `[laptop]${GLUE}accessibility-sitemap.spec.js`);
  const described = `[laptop]${GLUE}site-quality.spec.js${GLUE}group${GLUE}renders`;
  assert.equal(suiteKeyForIdentity(described), `[laptop]${GLUE}site-quality.spec.js`);
  const map = deriveSuiteMap([id, described]);
  assert.deepEqual(map.get(suiteKeyForIdentity(id)), [id]);
});

test('committed seeds plus one new page keep every current seed hit and cover the new page', () => {
  const seeds = loadSeedShards(LIST_DIR);
  const ids = [];
  const seedPlacement = new Map();
  for (let i = 0; i < seeds.length; i++) {
    for (const raw of seeds[i]) {
      const line = raw.trim();
      if (!line || line.startsWith('#')) continue;
      const parts = line.split(GLUE);
      const id = parts.length === 2 ? `${line}${GLUE}covered case` : line;
      assert.equal(seedPlacement.has(id), false, id);
      ids.push(id);
      seedPlacement.set(id, i + 1);
    }
  }
  const fresh = `[laptop]${GLUE}accessibility-sitemap.spec.js${GLUE}axe /brand-new-page`;
  assert.equal(ids.includes(fresh), false);
  const beforeCounts = Array.from({ length: SHARDS }, () => 0);
  for (const shard of seedPlacement.values()) beforeCounts[shard - 1]++;
  let smallest = 0;
  for (let i = 1; i < SHARDS; i++) if (beforeCounts[i] < beforeCounts[smallest]) smallest = i;

  const plan = planShards([...ids, fresh], seeds);
  assert.equal(plan.dropped, 0);
  assert.equal(plan.added.length, 1);
  assert.equal(plan.added[0].id, fresh);
  assert.equal(plan.added[0].shard, smallest + 1);
  assert.equal(plan.covered.size, ids.length + 1);
  assert.ok(plan.covered.size >= plan.before);
  assert.equal(plan.before, ids.length);
  for (const [id, shard] of seedPlacement) assert.equal(plan.covered.get(id), shard);
  const again = planShards([fresh, ...ids], seeds);
  assert.deepEqual(again.added, plan.added);
});

test('browser-quality runs the runtime shard list, not the checked-in seed alone', () => {
  const workflow = fs.readFileSync(path.join(ROOT, '.github/workflows/quality.yml'), 'utf8');
  assert.match(workflow, /check_bq_shard_lists\.mjs --shard \$\{\{ matrix\.shard \}\} --out tmp\/bq-shard\.txt/);
  assert.match(workflow, /--test-list=tmp\/bq-shard\.txt/);
  assert.equal(workflow.includes('--test-list=scripts/ci/bq-shards/'), false);
});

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
  identityFromTimingRow,
  loadSeedShards,
  loadSpecDurations,
  parseTimingTsv,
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

const specId = (name) => `[phone]${GLUE}t.spec.js${GLUE}${name}`;

test('greedy LPT packs longer specs onto the current lightest shard', () => {
  const specs = [
    ['a', 50],
    ['b', 40],
    ['c', 30],
    ['d', 20],
    ['e', 10],
    ['f', 10],
    ['g', 10],
    ['h', 10],
    ['i', 15],
  ].map(([name, ms]) => [specId(name), ms]);
  const ids = specs.map(([id]) => id);
  const durations = new Map(specs);
  const plan = planShards(ids, emptySeeds(), null, durations);

  assert.equal(placement(plan, specId('a')), 1);
  assert.equal(placement(plan, specId('b')), 2);
  assert.equal(placement(plan, specId('c')), 3);
  assert.equal(placement(plan, specId('d')), 4);
  assert.equal(placement(plan, specId('i')), 5);
  assert.equal(placement(plan, specId('e')), 6);
  assert.equal(placement(plan, specId('h')), 6);
  assert.equal(placement(plan, specId('f')), 7);
  assert.equal(placement(plan, specId('g')), 8);
  assert.deepEqual(plan.shards.map((shard) => shard.durationMs), [50, 40, 30, 20, 15, 20, 10, 10]);
  assert.equal(plan.covered.size, ids.length);
  assert.equal(plan.dropped, 0);
  assert.equal(plan.measured, ids.length);

  const again = planShards([...ids].reverse(), emptySeeds(), null, durations);
  for (const id of ids) assert.equal(placement(again, id), placement(plan, id));
  const seen = new Set(plan.shards.flatMap((shard) => shard.ids));
  assert.equal(seen.size, ids.length);
});

test('unmeasured specs take a deterministic median fallback and do not move measured specs', () => {
  const measured = [
    [specId('m-long'), 100],
    [specId('m-mid'), 60],
    [specId('m-short'), 20],
  ];
  const durations = new Map(measured);
  const measuredIds = measured.map(([id]) => id);
  const base = planShards(measuredIds, emptySeeds(), null, durations);
  assert.equal(base.fallbackMs, 60);
  assert.equal(placement(base, specId('m-long')), 1);
  assert.equal(placement(base, specId('m-mid')), 2);
  assert.equal(placement(base, specId('m-short')), 3);

  const extra = [specId('zzz-new'), specId('aaa-new')];
  const plan = planShards([...measuredIds, ...extra], emptySeeds(), null, durations);
  for (const id of measuredIds) assert.equal(placement(plan, id), placement(base, id));
  assert.equal(placement(plan, specId('aaa-new')), 4);
  assert.equal(placement(plan, specId('zzz-new')), 5);
  assert.equal(plan.covered.size, measuredIds.length + extra.length);
  assert.equal(plan.dropped, 0);
  assert.equal(plan.measured, measuredIds.length);

  const reversed = planShards([...extra].reverse().concat(measuredIds), emptySeeds(), null, Object.fromEntries(durations));
  for (const id of [...measuredIds, ...extra]) assert.equal(placement(reversed, id), placement(plan, id));
  const seen = new Set(plan.shards.flatMap((shard) => shard.ids));
  assert.equal(seen.size, plan.covered.size);
});

test('a measured spec the seed does not list joins the lightest duration shard', () => {
  const seeds = emptySeeds();
  const pinned = specId('pinned');
  const fresh = specId('heavy');
  seeds[7] = [pinned];
  const plan = planShards([pinned, fresh], seeds, null, new Map([[pinned, 5], [fresh, 80]]));
  assert.equal(placement(plan, pinned), 8);
  assert.equal(placement(plan, fresh), 1);
  assert.equal(plan.added.length, 1);
  assert.equal(plan.covered.size, 2);
  assert.equal(plan.dropped, 0);
  assert.equal(plan.shards[7].measuredMs, 5);
  assert.equal(plan.shards[0].measuredMs, 80);
});

test('duration packing may widen count spread and still assigns every spec once', () => {
  const ids = [specId('huge')];
  const durations = new Map([[ids[0], 1000]]);
  for (let n = 0; n < 20; n++) {
    const id = specId(`s${String(n).padStart(2, '0')}`);
    ids.push(id);
    durations.set(id, 1);
  }
  const plan = planShards(ids, emptySeeds(), null, durations);
  assert.equal(plan.covered.size, ids.length);
  assert.equal(plan.dropped, 0);
  const counts = plan.shards.map((shard) => shard.count);
  assert.ok(Math.max(...counts) - Math.min(...counts) > 1);
  const seen = new Set(plan.shards.flatMap((shard) => shard.ids));
  assert.equal(seen.size, ids.length);
});

test('a non-integer or negative duration is rejected', () => {
  const id = specId('one');
  assert.throws(() => planShards([id], emptySeeds(), null, new Map([[id, -1]])), /non-negative integer/);
  assert.throws(() => planShards([id], emptySeeds(), null, new Map([[id, 1.5]])), /non-negative integer/);
});

test('timing rows convert to shard identities and conflicting durations fail closed', () => {
  const row = '14655\tprayer-keyed-masters.spec.js > /ru/novena full keyed master 1280px [phone]';
  assert.equal(
    identityFromTimingRow(row.split('\t')[1]),
    `[phone]${GLUE}prayer-keyed-masters.spec.js${GLUE}/ru/novena full keyed master 1280px`,
  );
  const parsed = parseTimingTsv(`${row}\n`);
  assert.equal(parsed.get(`[phone]${GLUE}prayer-keyed-masters.spec.js${GLUE}/ru/novena full keyed master 1280px`), 14655);
  assert.throws(
    () => parseTimingTsv('1\ta.spec.js > one [phone]\n2\ta.spec.js > one [phone]\n'),
    /conflicting durations/,
  );
  assert.throws(() => parseTimingTsv('nope\ta.spec.js > one [phone]\n'), /not a non-negative integer/);
});

test('committed shard seeds are the duration LPT partition and stay pinned', () => {
  const durations = loadSpecDurations();
  assert.ok(durations.size > 1000);
  const seeds = loadSeedShards(LIST_DIR);
  const ids = [];
  const seedPlacement = new Map();
  for (let i = 0; i < seeds.length; i++) {
    for (const raw of seeds[i]) {
      const line = raw.trim();
      if (!line || line.startsWith('#')) continue;
      assert.ok(line.split(GLUE).length >= 3, `seed line is not a full spec identity: ${line}`);
      assert.equal(seedPlacement.has(line), false, line);
      ids.push(line);
      seedPlacement.set(line, i + 1);
    }
  }
  const packed = planShards(ids, emptySeeds(), null, durations);
  assert.equal(packed.dropped, 0);
  assert.equal(packed.covered.size, ids.length);
  for (const [id, shard] of seedPlacement) assert.equal(packed.covered.get(id), shard);

  const pinned = planShards(ids, seeds, null, durations);
  assert.equal(pinned.added.length, 0);
  assert.equal(pinned.dropped, 0);
  assert.equal(pinned.covered.size, ids.length);
  for (const [id, shard] of seedPlacement) assert.equal(pinned.covered.get(id), shard);
});

test('browser-quality runs the runtime shard list, not the checked-in seed alone', () => {
  const workflow = fs.readFileSync(path.join(ROOT, '.github/workflows/quality.yml'), 'utf8');
  assert.match(workflow, /check_bq_shard_lists\.mjs --shard \$\{\{ matrix\.shard \}\} --out tmp\/bq-shard\.txt/);
  assert.match(workflow, /--test-list=tmp\/bq-shard\.txt/);
  assert.equal(workflow.includes('--test-list=scripts/ci/bq-shards/'), false);
});

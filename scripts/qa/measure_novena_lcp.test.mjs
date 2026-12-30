import assert from 'node:assert/strict';
import { once } from 'node:events';
import { readFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { test } from 'node:test';
import { delivery, median, novenaHints } from './measure_novena_lcp.mjs';

const config = await readFile(new URL('../../.htaccess', import.meta.url), 'utf8');
const route = '/saint-charbel-novena';

test('read both existing media queries and fail on a missing or duplicate hint', () => {
  const hints = novenaHints(config);
  assert.equal(hints.length, 2);
  assert(hints.some(h => /^<\/media\/prayer\/first-tall\.avif>; rel=preload; .*media="\(max-width: 37\.49em\) and \(max-aspect-ratio: 999\/1000\)"$/.test(h)));
  assert(hints.some(h => /^<\/media\/prayer\/first-wide\.avif>; rel=preload; .*media="\(min-width: 37\.5em\), \(min-aspect-ratio: 1\/1\)"$/.test(h)));
  const rule = config.match(/Header add Link .* env=prayer_room/)[0];
  assert.throws(() => novenaHints(config.replace(rule, '')), /both media-specific/);
  assert.throws(() => novenaHints(config + '\n' + rule), /both media-specific/);
  assert.throws(() => novenaHints(config + '\nSetEnvIf Request_URI "^/saint-charbel-novena$" !prayer_room'), /missing/);
});

test('compress text on both sides and send the hints only on the candidate novena', async t => {
  const binary = Buffer.from([255, 0, 1]);
  const source = createServer((req, res) => {
    if (req.url === '/image.webp') return res.writeHead(200, { 'Content-Type': 'image/webp' }).end(binary);
    res.writeHead(200, { 'Content-Type': req.url === '/styles.css' ? 'text/css' : 'text/html' }).end(req.url);
  });
  source.listen(0, '127.0.0.1');
  await once(source, 'listening');
  t.after(() => source.close());
  for (const hints of [[], novenaHints(config)]) {
    const { origin, close } = await delivery(source.address().port, hints);
    t.after(close);
    for (const path of [route, '/styles.css', '/other']) {
      const res = await fetch(origin + path, { headers: { 'Accept-Encoding': 'gzip' } });
      assert.equal(res.headers.get('content-encoding'), 'gzip');
      assert.equal(res.headers.get('link'), hints.length && path === route ? hints.join(', ') : null);
      assert.equal(await res.text(), path);
    }
    const css = await fetch(origin + '/styles.css', { headers: { 'Accept-Encoding': 'identity' } });
    assert.equal(css.headers.get('content-encoding'), null);
    assert.equal(await css.text(), '/styles.css');
    const image = await fetch(origin + '/image.webp');
    assert.equal(image.headers.get('content-encoding'), null);
    assert.deepEqual(Buffer.from(await image.arrayBuffer()), binary);
  }
});

test('compare numeric medians even when the sample count is even', () => {
  assert.equal(median([120, 22, 77, 400]), 98.5);
  assert.equal(median([120, 22, 77]), 77);
});

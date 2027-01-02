import { markQa } from './qa_marker.cjs';
// P2, docs/specs/vigil-visual-revamp.md. Compare two local servers without changing either one.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { once } from 'node:events';
import { createServer } from 'node:http';
import { pathToFileURL } from 'node:url';
import { gzipSync } from 'node:zlib';
import { chromium, devices } from '@playwright/test';

const host = '127.0.0.1', route = '/saint-charbel-novena';

export function novenaHints(config) {
  const rules = [...config.matchAll(/SetEnvIf Request_URI "([^"]+)" (!?)prayer_room/g)];
  const applies = rules.reduce((on, [, pattern, off]) => new RegExp(pattern).test(route) ? !off : on, false);
  assert(applies, 'The novena is missing from the prayer_room rules');
  const links = [...config.matchAll(/^\s*Header add Link (".*") env=prayer_room\s*$/gm)].map(m => JSON.parse(m[1]));
  assert.equal(links.length, 2, 'Expected both media-specific cave hints in .htaccess');
  return links;
}

// Only the candidate has a cave. Read its two media conditions verbatim, just for this document.
export async function delivery(port, links = []) {
  const server = createServer(async (req, res) => {
    try {
      const { pathname, search } = new URL(req.url, `http://${host}`);
      const source = await fetch(`http://${host}:${port}${pathname}${search}`, { redirect: 'manual', headers: { 'Accept-Encoding': 'identity' } });
      const type = source.headers.get('content-type') || 'application/octet-stream';
      const headers = { 'Content-Type': type };
      let body = Buffer.from(await source.arrayBuffer());
      if (source.status === 200 && pathname === route && links.length) headers.Link = links;
      if (/^(text\/|application\/(json|javascript|xml|manifest\+json))/.test(type) &&
          /(?:^|,)\s*gzip\s*(?:,|$)/i.test(req.headers['accept-encoding'] || '')) {
        body = gzipSync(body);
        headers['Content-Encoding'] = 'gzip';
      }
      headers['Content-Length'] = body.length;
      res.writeHead(source.status, headers);
      res.end(body);
    } catch (error) {
      res.writeHead(502).end(error.message);
    }
  });
  server.listen(0, host);
  await once(server, 'listening');
  return { origin: `http://${host}:${server.address().port}`, close: () => server.close() };
}

async function measure(browser, origin, candidate) {
  const context = await browser.newContext({ ...devices['iPhone 13'], viewport: { width: 390, height: 844 }, serviceWorkers: 'block' });
  try {
    await context.route(url => url.origin !== origin || /^\/(store|shop)([/.]|$)/.test(url.pathname), req => req.abort());
    await context.addInitScript(() => {
      window.__MARSHARBEL_QA__ = { runner: 'look' };
      window.paints = { cls: 0 };
      new PerformanceObserver(list => {
        const e = list.getEntries().at(-1);
        Object.assign(window.paints, { lcp: e.startTime, element: e.element?.tagName, image: e.url && new URL(e.url).pathname });
      }).observe({ type: 'largest-contentful-paint', buffered: true });
      new PerformanceObserver(list => {
        for (const e of list.getEntries()) if (!e.hadRecentInput) window.paints.cls += e.value;
      }).observe({ type: 'layout-shift', buffered: true });
    });
    const page = await context.newPage(), cdp = await context.newCDPSession(page);
    await cdp.send('Network.enable');
    await cdp.send('Network.setCacheDisabled', { cacheDisabled: true });
    await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
    await cdp.send('Network.emulateNetworkConditions', {
      offline: false, latency: 150, downloadThroughput: 200000, uploadThroughput: 93750, connectionType: 'cellular4g'
    });
    const response = await page.goto(origin + route, { waitUntil: 'load', timeout: 60000 });
    assert.equal(response.status(), 200, 'Check the local server and port');
    assert.equal(response.headers()['content-encoding'], 'gzip');
    // Allow the last buffered LCP candidate to replace the text.
    await page.waitForTimeout(1300);
    const data = await page.evaluate(() => {
      const assets = performance.getEntriesByType('resource');
      const css = assets.find(e => new URL(e.name).pathname === '/styles.css');
      const cave = assets.filter(e => /\/first-(tall|wide)\./.test(e.name)).map(e => [new URL(e.name).pathname, e.initiatorType, e.encodedBodySize]);
      return { ...window.paints, viewport: [innerWidth, innerHeight, devicePixelRatio], css: [css.encodedBodySize, css.decodedBodySize], cave };
    });
    assert.deepEqual(data.viewport, [390, 844, 3]);
    assert(data.lcp > 0 && data.css[0] > 0 && data.css[0] < data.css[1], 'Missing LCP or uncompressed CSS');
    assert.equal(data.cave.length, candidate ? 1 : 0, 'Use an opening without the room as the baseline');
    if (candidate) {
      assert.match(response.headers().link, /first-tall\.avif/);
      assert.deepEqual(data.cave[0].slice(0, 2), ['/media/prayer/first-tall.avif', 'link']);
      assert(data.cave[0][2] > 0, 'The cave did not load');
    }
    return data;
  } finally {
    await context.close();
  }
}

export function median(values) {
  const sorted = [...values].sort((a, b) => a - b), middle = Math.floor(values.length / 2);
  return values.length % 2 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2;
}

async function main(baseline, candidate, pairs = 10) {
  assert([baseline, candidate].every(n => Number.isInteger(n) && n > 0 && n < 65536) && baseline !== candidate &&
    Number.isInteger(pairs) && pairs > 0, 'Usage: node scripts/qa/measure_novena_lcp.mjs BASELINE_PORT CANDIDATE_PORT [PAIRS]');
  const hints = novenaHints(await readFile(new URL('../../.htaccess', import.meta.url), 'utf8'));
  const servers = [], times = [[], []];
  let browser;
  try {
    servers.push(await delivery(baseline));
    servers.push(await delivery(candidate, hints));
    browser = markQa(await chromium.launch({ channel: 'chromium', args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] }));
    for (let i = 0; i < pairs; i++) {
      for (const k of i % 2 ? [1, 0] : [0, 1]) {
        const sample = await measure(browser, servers[k].origin, k === 1);
        times[k].push(sample.lcp);
        console.log(JSON.stringify({ pair: i + 1, port: k ? candidate : baseline, ...sample }));
      }
    }
    const [before, after] = times.map(median);
    console.log(JSON.stringify({ pairs, before, after, deltaMs: after - before, limitMs: 150 }));
    if (after - before > 150) process.exitCode = 1;
  } finally {
    servers.forEach(server => server.close());
    await browser?.close();
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) await main(...process.argv.slice(2).map(Number));

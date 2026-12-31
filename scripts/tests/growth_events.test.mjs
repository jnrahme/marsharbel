import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import vm from 'node:vm';

const source = readFileSync('analytics-init.js', 'utf8');
function setup(qa = false, hostname = 'marsharbel.com', navigator = { webdriver: false }, { path = '/', referrer = '' } = {}) {
  const listeners = {};
  const window = { __MARSHARBEL_QA__: qa };
  const tags = [];
  const document = { referrer, createElement: () => ({}), head: { appendChild(tag) { tags.push(tag); } }, addEventListener(name, fn) { listeners[name] = fn; } };
  vm.runInNewContext(source, { window, document, navigator, location: new URL(path, 'https://' + hostname), URL, URLSearchParams });
  const rows = () => Array.from(window.dataLayer || []).map(row => JSON.parse(JSON.stringify([...row])));
  return { window, tags, listeners, rows, events: () => Array.from(window.dataLayer || []).filter(row => row[0] === 'event').map(row => [row[1], JSON.parse(JSON.stringify(row[2]))]) };
}
test('personal addresses and referrers skip the tag before page views or events', () => {
  const visit = options => setup(false, 'marsharbel.com', undefined, options);
  for (const key of ['token', '%74oken', 'token_hash', 'access_token', 'refresh_token']) {
    for (const fragment of ['?source=mail&', '#type=signup&']) {
      for (const value of ['', '=synthetic']) {
        const path = '/history' + fragment + key + value;
        for (const options of [{ path }, { referrer: 'https://marsharbel.com' + path }]) {
          const s = visit(options);
          assert.equal(s.tags.length, 0);
          assert.equal(s.window.dataLayer, undefined);
          assert.equal(s.window.MarGrowth, undefined);
          assert.deepEqual(s.listeners, {});
        }
      }
    }
  }
  assert.equal(visit({ path: '/history?source=mail#story', referrer: 'https://marsharbel.com/' }).tags.length, 1);
});
test('a feedback source can contain a private link even after encoding', () => {
  const visit = options => setup(false, 'marsharbel.com', undefined, options);
  const source = encodeURIComponent('https://marsharbel.com/daily-prayer-result?token=synthetic');
  for (const form of ['/feedback', '/ar/feedback.html', '/feedback/', '/ar/%66eedback']) {
    const path = form + '?%70age=' + source;
    for (const options of [{ path }, { referrer: 'https://marsharbel.com' + path }]) {
      const s = visit(options);
      assert.equal(s.tags.length, 0);
      assert.equal(s.window.dataLayer, undefined);
      assert.equal(s.window.MarGrowth, undefined);
      assert.deepEqual(s.listeners, {});
    }
  }
  assert.equal(visit({ path: '/history?page=2' }).tags.length, 1);
  assert.equal(visit({ path: '/feedback' }).tags.length, 1);
});
test('finite event names and no copied parameters or PII', () => {
  const s = setup();
  assert.equal(s.window.MarGrowth.event('daily_prayer_signup', 'email@example.invalid'), true);
  assert.equal(s.window.MarGrowth.event('testimony_submit', 'private story'), true);
  assert.equal(s.window.MarGrowth.event('unapproved', 'anything'), false);
  assert.equal(s.window.MarGrowth.event('share', 'email@example.invalid'), false);
  assert.deepEqual(s.events(), [['daily_prayer_signup', {}], ['testimony_submit', {}]]);
});
test('every existing share method once per explicitly reported action', () => {
  const s = setup();
  const methods = ['native', 'copy', 'facebook', 'x', 'whatsapp', 'telegram', 'viber', 'email', 'pinterest', 'line', 'vk'];
  for (const method of methods) assert.equal(s.window.MarGrowth.event('share', method), true);
  assert.deepEqual(s.events(), methods.map(method => ['share', { method }]));
});
test('QA flag suppresses all growth events even if flag becomes active later', () => {
  for (const qa of [true, { runner: 'QA' }]) {
    const s = setup(qa); s.window.MarGrowth.event('share', 'copy'); s.window.MarGrowth.event('testimony_submit'); assert.equal(s.events().length, 0);
  }
  const s = setup(); s.window.__MARSHARBEL_QA__ = true; s.window.MarGrowth.event('daily_prayer_signup'); assert.equal(s.events().length, 0);
});
test('a browser that a program steers counts as internal, a reader never does', () => {
  const internal = ['set', { traffic_type: 'internal' }];
  const robot = setup(false, 'marsharbel.com', { webdriver: true });
  const names = robot.rows().map(row => row[0]);
  assert.deepEqual(robot.rows()[names.indexOf('set')], internal);
  assert.ok(names.indexOf('set') < names.indexOf('config'), 'the sign comes before the page view');
  assert.equal(robot.window.MarGrowth.event('daily_prayer_signup'), false);
  assert.equal(robot.events().length, 0);
  for (const navigator of [{ webdriver: false }, {}, undefined]) {
    const reader = setup(false, 'marsharbel.com', navigator);
    assert.equal(reader.rows().some(row => row[0] === 'set'), false);
    assert.equal(reader.window.MarGrowth.event('daily_prayer_signup'), true);
  }
});
test('exact YouTube hostname only, no URL/query/fragment transmission, once per click', () => {
  const s = setup();
  const click = (href, rest = {}) => s.listeners.click({ target: { closest: () => ({ href }) }, button: 0, ...rest });
  for (const href of ['https://youtube.com/watch?v=abc&private=not-sent', 'https://www.youtube.com/watch?v=x', 'https://m.youtube.com/watch?v=x', 'https://youtu.be/x']) click(href);
  assert.deepEqual(s.events(), Array.from({ length: 4 }, () => ['outbound_youtube', {}]));
  for (const href of ['https://youtube.com.evil.invalid/watch', 'https://notyoutube.com/', 'javascript:youtube.com', 'https://example.invalid/youtube.com']) click(href);
  click('https://youtube.com/', { defaultPrevented: true }); click('https://youtube.com/', { button: 2 });
  assert.equal(s.events().length, 4);
});
test('nonproduction hosts do not install growth tracking', () => { assert.equal(setup(false, 'localhost').window.MarGrowth, undefined); });
test('form hooks are downstream of confirmed accepted responses, never home draft navigation', () => {
  for (const [file, event, condition] of [
    ['daily-prayer.js', 'daily_prayer_signup', 'if (result?.accepted !== true)'],
    ['submit-testimony.js', 'testimony_submit', "if (result?.accepted !== true || typeof result.reference !== 'string' || !result.reference.trim())"]
  ]) {
    const text = readFileSync(file, 'utf8');
    assert.ok(text.includes(condition), file + ' must verify a confirmed response');
    assert.ok(text.indexOf(condition) < text.indexOf("window.MarGrowth?.event('" + event + "')"));
    assert.equal(text.split("window.MarGrowth?.event('" + event + "')").length - 1, 1);
  }
  assert.equal(readFileSync('home-letter.js', 'utf8').includes("event('testimony_submit'"), false);
});

test('calendar_download names only the two listed calendar files, once per click, never for robots', () => {
  const click = (s, href) => s.listeners.click({ target: { closest: () => ({ href }) }, button: 0 });
  const s = setup();
  for (const file of ['saint-charbel-22nd-2027.ics', 'saint-charbel-nine-days-2026.ics']) click(s, 'https://marsharbel.com/' + file);
  click(s, 'https://marsharbel.com/other.ics');
  click(s, 'https://example.com/saint-charbel-22nd-2027.ics');
  assert.equal(s.window.MarGrowth.event('calendar_download', undefined, { file_name: 'other.ics', link_path: '/saint-charbel-22nd-2027.ics' }), false);
  assert.equal(s.window.MarGrowth.event('calendar_download'), false);
  assert.deepEqual(s.events(), ['saint-charbel-22nd-2027.ics', 'saint-charbel-nine-days-2026.ics'].map(file => ['calendar_download', { file_name: file, link_path: '/' + file }]));
  const robot = setup(true);
  click(robot, 'https://marsharbel.com/saint-charbel-22nd-2027.ics');
  assert.equal(robot.events().length, 0);
});
test('outbound_shopify sends only a listed shop path, never a cart address or a query', () => {
  const s = setup();
  const send = link_path => s.window.MarGrowth.event('outbound_shopify', undefined, { link_path });
  for (const path of ['/products/saint-charbel-prayer-mug', '/collections/all', '/policies/refund-policy', '/checkout']) assert.equal(send(path), true, path);
  for (const path of ['/cart/c/abc123', '/cart/c/abc123?key=secret', '/products/unlisted', '/checkout?key=secret', '', undefined]) assert.equal(send(path), false, String(path));
  assert.equal(s.window.MarGrowth.event('outbound_shopify'), false);
  assert.deepEqual(s.events().map(([name, params]) => [name, params.link_domain, params.link_path]),
    ['/products/saint-charbel-prayer-mug', '/collections/all', '/policies/refund-policy', '/checkout'].map(path => ['outbound_shopify', 'aca2dx-ts.myshopify.com', path]));
});
test('a click on a shop link is counted once by its listed path; robots are not counted', () => {
  const click = (s, href) => s.listeners.click({ target: { closest: () => ({ href }) }, button: 0 });
  const s = setup();
  click(s, 'https://aca2dx-ts.myshopify.com/collections/all?utm_source=marsharbel&utm_content=collections-all');
  click(s, 'https://aca2dx-ts.myshopify.com/cart/c/abc?key=secret');
  click(s, 'https://other.myshopify.com/collections/all');
  assert.deepEqual(s.events(), [['outbound_shopify', { link_domain: 'aca2dx-ts.myshopify.com', link_path: '/collections/all' }]]);
  const robot = setup(true);
  click(robot, 'https://aca2dx-ts.myshopify.com/collections/all');
  assert.equal(robot.events().length, 0);
});
test('every shop product link in the store pages is on the event list', () => {
  const pages = ['store.html', ...readdirSync('store').filter(f => f.endsWith('.html')).map(f => 'store/' + f)];
  const handles = new Set(pages.flatMap(f => [...readFileSync(f, 'utf8').matchAll(/<a [^>]*href="https:\/\/aca2dx-ts\.myshopify\.com(\/products\/[a-z0-9-]+)/g)].map(m => m[1])));
  assert.ok(handles.size >= 14);
  const s = setup();
  for (const link_path of handles) assert.equal(s.window.MarGrowth.event('outbound_shopify', undefined, { link_path }), true, link_path);
});

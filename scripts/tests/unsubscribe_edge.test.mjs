import { test } from 'node:test';
import assert from 'node:assert/strict';
import { build } from 'esbuild';

const env = { TESTIMONY_ALLOWED_ORIGINS: 'https://marsharbel.com', SUPABASE_URL: 'https://example.supabase.co', SUPABASE_SERVICE_ROLE_KEY: 'test-key' };
const mocks = {
  'https://esm.sh/@supabase/supabase-js@2.57.4': 'export const createClient = () => ({ rpc: async () => ({ data: { ok: true }, error: null }) });',
  '../_shared/subscriber-token.ts': 'export const verifySubscriberToken = async token => token === "good" ? "id" : null;'
};

async function load() {
  let handler;
  globalThis.Deno = { env: { get: key => env[key] }, serve: h => { handler = h; } };
  const result = await build({
    entryPoints: ['supabase/functions/unsubscribe-prayer/index.ts'], bundle: true, write: false, format: 'esm', platform: 'neutral',
    plugins: [{ name: 'mocks', setup(b) {
      b.onResolve({ filter: /supabase-js|subscriber-token/ }, args => ({ path: args.path, namespace: 'mock' }));
      b.onLoad({ filter: /.*/, namespace: 'mock' }, args => ({ contents: mocks[args.path], loader: 'js' }));
    } }]
  });
  await import('data:text/javascript;base64,' + Buffer.from(result.outputFiles[0].text).toString('base64'));
  return handler;
}

test('the site may read the unsubscribe reply; other sites may not; one-click without an origin still works', async () => {
  const handler = await load();
  const post = (token, origin) => handler(new Request('https://example.test/unsubscribe-prayer?token=' + token, { method: 'POST', headers: origin ? { origin } : {} }));
  for (const [token, status] of [['good', 200], ['bad', 400]]) {
    const reply = await post(token, 'https://marsharbel.com');
    assert.equal(reply.status, status);
    assert.equal(reply.headers.get('access-control-allow-origin'), 'https://marsharbel.com');
  }
  assert.equal((await post('good', 'https://evil.test')).headers.get('access-control-allow-origin'), null);
  assert.equal((await post('good')).status, 200);
});

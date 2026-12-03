import assert from 'node:assert/strict';
import worker from '../worker/index.mjs';

const origin = 'https://ihatetool.test';
const calls = [];
const env = {
  AI: { run: async (model, input) => { calls.push({ model, input }); return { translated_text: 'Accueil' }; } },
  TRANSLATION_LIMIT: { limit: async () => ({ success: true }) },
  ASSETS: { fetch: async () => new Response('static') },
};
const ctx = { waitUntil() {} };

function request(text, language = 'fr', source = origin) {
  return new Request(origin + '/api/language', {
    method: 'POST',
    headers: { Origin: source, 'Content-Type': 'application/json' },
    body: JSON.stringify({ text, language }),
  });
}

let result = await worker.fetch(request('Home'), env, ctx);
assert.equal(result.status, 200);
assert.deepEqual(await result.json(), { text: 'Accueil' });
assert.deepEqual(calls[0].input, { text: 'Home', source_lang: 'en', target_lang: 'fr' });
assert.equal((await worker.fetch(request('private input never published'), env, ctx)).status, 400);
assert.equal((await worker.fetch(request('Home', 'xx'), env, ctx)).status, 400);
assert.equal((await worker.fetch(request('Home', 'fr', 'https://unrelated.test'), env, ctx)).status, 403);
const limited = { ...env, TRANSLATION_LIMIT: { limit: async () => ({ success: false }) } };
assert.equal((await worker.fetch(request('Home'), limited, ctx)).status, 429);
assert.equal(calls.length, 1);
result = await worker.fetch(new Request(origin + '/about/'), env, ctx);
assert.equal(await result.text(), 'static');
console.log('Translation Worker passed allowlist, origin, rate-limit, output, and static routing checks.');

const { default: codes } = await import('../worker/languages.json', { with: { type: 'json' } });
const routed = { ...env, ASSETS: { fetch: async request => {
  const url = new URL(request.url);
  if (!['/', '/about/', '/tools/json-formatter/', '/favicon.ico'].includes(url.pathname)) {
    return new Response(null, { status: 404 });
  }
  const type = url.pathname.endsWith('/') ? 'text/html' : 'image/x-icon';
  return new Response(request.method === 'HEAD' ? null : url.pathname + url.search,
    { headers: { 'Content-Type': type } });
} } };
for (const code of codes) {
  for (const page of ['/', '/about/', '/tools/json-formatter/']) {
    const response = await worker.fetch(new Request(origin + '/' + code + page + '?a=1'), routed, ctx);
    assert.equal(response.status, 200, code + page);
    assert.equal(response.headers.get('X-Robots-Tag'), 'noindex, follow');
    assert.equal(await response.text(), page + '?a=1');
  }
}
result = await worker.fetch(new Request(origin + '/hi/tools/json-formatter?a=1'), routed, ctx);
assert.equal(result.status, 308);
assert.equal(result.headers.get('Location'), origin + '/hi/tools/json-formatter/?a=1');
assert.equal((await worker.fetch(new Request(origin + '/hi/not-a-page/'), routed, ctx)).status, 404);
assert.equal((await worker.fetch(new Request(origin + '/xx/about/'), routed, ctx)).status, 404);
assert.equal((await worker.fetch(new Request(origin + '/hi/favicon.ico'), routed, ctx)).status, 404);
assert.equal((await worker.fetch(new Request(origin + '/favicon.ico'), routed, ctx)).status, 200);
result = await worker.fetch(new Request(origin + '/en/about/', { method: 'HEAD' }), routed, ctx);
assert.equal(result.status, 200);
assert.equal(await result.text(), '');
console.log('Locale mounts passed for all 100 languages, redirects, HEAD, and missing paths.');

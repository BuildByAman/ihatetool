import assert from 'node:assert/strict';
import worker from '../worker/index.mjs';

const origin = 'https://ihatetool.test';
const env = { ASSETS: { fetch: async request => {
  const url = new URL(request.url);
  if (!['/', '/about/', '/tools/pdf-merge/', '/favicon.ico'].includes(url.pathname)) {
    return new Response(null, { status: 404 });
  }
  return new Response(request.method === 'HEAD' ? null : url.pathname + url.search, {
    headers: { 'Content-Type': url.pathname.endsWith('/') ? 'text/html' : 'image/x-icon' },
  });
} } };

for (const code of ['en', 'zh', 'ja']) {
  for (const path of ['/', '/about/', '/tools/pdf-merge/']) {
    const result = await worker.fetch(new Request(origin + '/' + code + path + '?a=1'), env);
    assert.equal(result.status, 200);
    assert.equal(await result.text(), path + '?a=1');
  }
}
const redirect = await worker.fetch(new Request(origin + '/ja/tools/pdf-merge?a=1'), env);
assert.equal(redirect.status, 308);
assert.equal(redirect.headers.get('Location'), origin + '/ja/tools/pdf-merge/?a=1');
for (const path of ['/hi/about/', '/ja/missing/', '/ja/favicon.ico', '/api/language']) {
  assert.equal((await worker.fetch(new Request(origin + path), env)).status, 404);
}
const head = await worker.fetch(new Request(origin + '/zh/about/', { method: 'HEAD' }), env);
assert.equal(head.status, 200);
assert.equal(await head.text(), '');
console.log('English, Chinese and Japanese mounts, direct tool paths and removed API passed.');

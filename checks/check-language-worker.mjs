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

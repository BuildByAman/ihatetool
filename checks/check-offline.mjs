import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import vm from 'node:vm';

const origin = 'https://replica.example';
const handlers = new Map();
const files = new Map();
const deleted = [];
const cache = {
  put: async (request, response) => files.set(request.url, response),
  match: async (request) => files.get(request.url)?.clone(),
};
let networkResponse;
let offline = false;
vm.runInNewContext(await readFile(new URL('../dist/sw.js', import.meta.url), 'utf8'), {
  URL,
  Response,
  caches: {
    open: async () => cache,
    keys: async () => ['ihatetool-static-v2', 'ihatetool-static-v4', 'ihatetool-static-v5', 'ihatetool-static-v6', 'ihatetool-static-v7', 'different-app', 'jelly' + 'kit-replica-static-v3'],
    delete: async (key) => deleted.push(key),
  },
  self: {
    location: { origin },
    clients: { claim: async () => {} },
    addEventListener: (name, listener) => handlers.set(name, listener),
  },
  fetch: async () => {
    if (offline) throw new Error('Offline');
    return networkResponse.clone();
  },
});

await new Promise((resolve) => handlers.get('activate')({ waitUntil: (work) => resolve(work) }));
assert.deepEqual(deleted, ['ihatetool-static-v2', 'ihatetool-static-v4', 'ihatetool-static-v5', 'ihatetool-static-v6', 'jelly' + 'kit-replica-static-v3']);

function dispatch(path, mode = 'cors', method = 'GET') {
  let result;
  handlers.get('fetch')({
    request: { url: new URL(path, origin).href, mode, method, headers: new Headers() },
    respondWith: (response) => { result = response; },
  });
  return result;
}

const page = '/tools/json-formatter/';
const asset = '/_next/static/chunks/script.js';
const protectedAsset = '/_next/static/chunks/private.js';
assert.equal(dispatch(page, 'navigate'), undefined);
assert.equal(dispatch(page + 'index.txt'), undefined);
assert.equal(dispatch('https://unrelated.example' + asset), undefined);
assert.equal(dispatch(asset, 'cors', 'POST'), undefined);

networkResponse = new Response('const ready = true;', { headers: { 'Content-Type': 'text/javascript' } });
assert.equal((await dispatch(asset)).status, 200);
networkResponse = new Response('private', { headers: { 'Cache-Control': 'no-store' } });
await dispatch(protectedAsset);
networkResponse = new Response('Sign in required', { status: 401 });
assert.equal((await dispatch(asset)).status, 401);
offline = true;
assert.equal(await (await dispatch(asset)).text(), 'const ready = true;');
assert.equal((await dispatch(protectedAsset)).type, 'error');
console.log('Passed: legacy cache removal, private route exclusion, static asset fallback and authorization handling.');

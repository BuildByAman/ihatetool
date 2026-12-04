import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import worker, { VisitorCounter } from '../worker/index.mjs';

const db = new DatabaseSync(':memory:');
const state = { storage: { sql: {
  exec(statement, ...args) {
    return { one: () => db.prepare(statement).get(...args), ...(
      /^SELECT/i.test(statement) ? {} : db.prepare(statement).run(...args)
    ) };
  },
} } };
const object = new VisitorCounter(state);
let active = object;
const origin = 'https://ihatetool.site';
const url = origin + '/api/visitors';
const env = {
  VISITOR_COUNTER: { idFromName: name => name, get: () => ({ fetch: req => active.fetch(req) }) },
  VISITOR_WRITE_LIMIT: { limit: async () => ({ success: false }) },
};
const get = () => worker.fetch(new Request(url), env);
const visit = (id, headers = {}) => worker.fetch(new Request(url, {
  method: 'POST',
  headers: { Origin: origin, 'X-Visitor-ID': id, ...headers },
}), env);
const first = '00000000-0000-4000-8000-000000000001';
const second = '00000000-0000-4000-8000-000000000002';

assert.deepEqual(await (await get()).json(), { count: 0 });
assert.deepEqual(await (await visit(first)).json(), { count: 1 });
assert.deepEqual(await (await visit(first)).json(), { count: 1 });
assert.deepEqual(await (await visit(second)).json(), { count: 2 });
assert.equal((await visit('invalid')).status, 400);
assert.equal((await visit(first, { Origin: 'https://other.example' })).status, 403);
assert.equal((await visit(first, { 'CF-Connecting-IP': '192.0.2.1' })).status, 429);
active = new VisitorCounter(state, { VISITOR_BASELINE: '125' });
assert.deepEqual(await (await get()).json(), { count: 127 });
assert.equal((await get()).headers.get('Cache-Control'), 'no-store');
db.close();
console.log('First visitor, duplicate IDs, durable total, historical seed, and request controls passed.');

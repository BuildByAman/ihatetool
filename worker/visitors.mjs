const visitorId = /^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/;

export class VisitorCounter {
  constructor(state, env = {}) {
    const baseline = Number(env.VISITOR_BASELINE || 0);
    this.baseline = Number.isSafeInteger(baseline) && baseline >= 0 ? baseline : 0;
    this.sql = state.storage.sql;
    this.sql.exec('CREATE TABLE IF NOT EXISTS visitors (id TEXT PRIMARY KEY)');
    this.sql.exec('CREATE TABLE IF NOT EXISTS total (key INTEGER PRIMARY KEY CHECK(key = 1), count INTEGER NOT NULL)');
    this.sql.exec('INSERT OR IGNORE INTO total VALUES (1, 0)');
    this.sql.exec(`CREATE TRIGGER IF NOT EXISTS count_visitor
      AFTER INSERT ON visitors BEGIN UPDATE total SET count = count + 1 WHERE key = 1; END`);
  }

  fetch(request) {
    if (request.method === 'POST') {
      const id = request.headers.get('X-Visitor-ID');
      if (!visitorId.test(id)) return Response.json({ error: 'Invalid visitor ID' }, { status: 400 });
      this.sql.exec('INSERT OR IGNORE INTO visitors (id) VALUES (?)', id);
    }
    const { count } = this.sql.exec('SELECT count FROM total WHERE key = 1').one();
    return Response.json({ count: this.baseline + count }, { headers: { 'Cache-Control': 'no-store' } });
  }
}

export async function visitorResponse(request, env, url) {
  if (request.method !== 'GET' && request.method !== 'POST') {
    return new Response(null, { status: 405, headers: { Allow: 'GET, POST' } });
  }
  if (request.method === 'POST') {
    if (request.headers.get('Origin') !== url.origin || request.headers.get('Sec-Fetch-Site') === 'cross-site') {
      return new Response(null, { status: 403 });
    }
    if (!visitorId.test(request.headers.get('X-Visitor-ID'))) return new Response(null, { status: 400 });
    const ip = request.headers.get('CF-Connecting-IP');
    if (ip && !(await env.VISITOR_WRITE_LIMIT.limit({ key: ip })).success) {
      return new Response(null, { status: 429, headers: { 'Retry-After': '60' } });
    }
  }
  const counter = env.VISITOR_COUNTER.get(env.VISITOR_COUNTER.idFromName('ihatetool.site'));
  return counter.fetch(request);
}

import codes from './languages.json' with { type: 'json' };
import catalog from './translation-catalog.json' with { type: 'json' };

const languages = new Set(codes);
const phrases = new Set(catalog);

function json(data, status = 200) {
  return Response.json(data, { status, headers: { 'Cache-Control': 'no-store' } });
}

async function servePage(request, env, url) {
  const [, language, ...segments] = url.pathname.split('/');
  if (!languages.has(language) || !['GET', 'HEAD'].includes(request.method)) {
    return env.ASSETS.fetch(request);
  }

  const pathname = '/' + segments.join('/');
  // Locales mount page URLs. Static assets and translation requests stay at the root.
  if (pathname.split('/').some(segment => segment.startsWith('_') || segment.includes('.'))) {
    return new Response(null, { status: 404 });
  }
  if (!url.pathname.endsWith('/')) {
    url.pathname += '/';
    return Response.redirect(url, 308);
  }

  const assetUrl = new URL(url);
  assetUrl.pathname = pathname;
  const response = await env.ASSETS.fetch(new Request(assetUrl, request));
  if (!response.ok || !response.headers.get('Content-Type')?.includes('text/html')) return response;
  const headers = new Headers(response.headers);
  // Localized pages translate after loading, so only the base English pages are indexed.
  headers.set('X-Robots-Tag', 'noindex, follow');
  return new Response(response.body, { status: response.status, headers });
}

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    if (url.pathname !== '/api/language') return servePage(request, env, url);
    if (request.method !== 'POST') return json({ error: 'Use POST' }, 405);
    if (request.headers.get('Origin') !== url.origin) return json({ error: 'Origin not allowed' }, 403);
    if (!env.AI) return json({ error: 'Translation is unavailable' }, 503);

    let body;
    try {
      const payload = await request.text();
      if (payload.length > 4096) return json({ error: 'Request too large' }, 413);
      body = JSON.parse(payload);
    } catch {
      return json({ error: 'Invalid JSON' }, 400);
    }
    const { language, text } = body || {};
    if (!languages.has(language) || language === 'en' || !phrases.has(text)) {
      return json({ error: 'Unsupported language or interface text' }, 400);
    }

    const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
    const id = Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, '0')).join('');
    const cacheKey = new Request(new URL('/_translation/v1/' + language + '/' + id, url.origin));
    const cache = globalThis.caches?.default;
    const saved = await cache?.match(cacheKey);
    if (saved) return saved;

    if (env.TRANSLATION_LIMIT) {
      const key = request.headers.get('CF-Connecting-IP') || 'local';
      const { success } = await env.TRANSLATION_LIMIT.limit({ key });
      if (!success) return json({ error: 'Translation is busy. Try again shortly.' }, 429);
    }

    try {
      const result = await env.AI.run('@cf/meta/m2m100-1.2b', {
        text,
        source_lang: 'en',
        target_lang: language,
      });
      const translated = result.translated_text ?? result.translation_text;
      if (typeof translated !== 'string' || !translated.trim()) return json({ error: 'Translation unavailable' }, 502);
      const response = Response.json({ text: translated }, { headers: { 'Cache-Control': 'public, max-age=86400' } });
      if (cache) ctx.waitUntil(cache.put(cacheKey, response.clone()));
      return response;
    } catch {
      return json({ error: 'Translation unavailable' }, 503);
    }
  },
};

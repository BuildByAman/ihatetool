import { visitorResponse } from './visitors.mjs';
export { VisitorCounter } from './visitors.mjs';

const languages = new Set(['en', 'zh', 'ja', 'fr', 'ar']);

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
  fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname === '/api/visitors' || url.pathname === '/api/visitors/') {
      return visitorResponse(request, env, url);
    }
    return servePage(request, env, url);
  },
};

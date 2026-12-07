const { chromium } = require('playwright');
const fs = require('node:fs/promises');
const path = require('node:path');

const dist = path.resolve(__dirname, '../dist');
const loopback = process.env.IHATETOOL_LOOPBACK_URL;
const origin = loopback || 'https://replica.test';
const mime = {
  '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript',
  '.css': 'text/css', '.txt': 'text/plain', '.svg': 'image/svg+xml',
  '.wasm': 'application/wasm', '.png': 'image/png', '.jpg': 'image/jpeg',
};
(async () => {
  const browser = await chromium.launch({ executablePath: process.env.IHATETOOL_CHROMIUM || '/usr/bin/chromium', headless: true });
  try {
    const mobileWidth = Number(process.env.IHATETOOL_MOBILE_WIDTH || 0);
    const context = await browser.newContext(mobileWidth ? {
      viewport: { width: mobileWidth, height: 800 }, isMobile: true, hasTouch: true,
    } : {});
    // Block worker registration in the virtual test origin without injecting
    // Playwright's service worker shim into sandboxed tool preview frames.
    await context.addInitScript(() => {
      if (window === window.top && navigator.serviceWorker) {
        navigator.serviceWorker.register = async () => undefined;
      }
    });
    const assetCache = new Map();
    await context.route('**/*', async (route) => {
      const url = new URL(route.request().url());
      if (url.origin !== origin) return route.abort();
      if (loopback) return route.continue();
      const item = path.join(dist, url.pathname, url.pathname.endsWith('/') ? 'index.html' : '');
      try {
        if (!assetCache.has(item)) assetCache.set(item, fs.readFile(item));
        await route.fulfill({ body: await assetCache.get(item), contentType: mime[path.extname(item)] || 'application/octet-stream' });
      } catch {
        await route.fulfill({ status: 404 });
      }
    });
    const directory = await fs.readdir(path.join(dist, 'tools'), { withFileTypes: true });
    const requested = new Set(process.argv.slice(2));
    const tools = directory.filter(entry => entry.isDirectory() && (!requested.size || requested.has(entry.name))).map(entry => entry.name);
    if (!tools.length || (requested.size && tools.length !== requested.size)) throw new Error('Unknown tool slug');
    let cursor = 0;
    let completed = 0;
    let failures = 0;
    const parallel = Number(process.env.IHATETOOL_TEST_WORKERS || 6);
    await Promise.all(Array.from({ length: parallel }, async () => {
      const page = await context.newPage();
      let errors = [];
      page.on('pageerror', error => errors.push(error.stack || error.message));
      page.on('response', response => {
        if (response.status() >= 400 && response.url().startsWith(origin + '/') && /^\/(?:_next\/static|vendor)\//.test(new URL(response.url()).pathname)) {
          errors.push(`${response.status()} ${new URL(response.url()).pathname}`);
        }
      });
      while (cursor < tools.length) {
        const tool = tools[cursor++];
        errors = [];
        try {
          const response = await page.goto(`${origin}/tools/${tool}/`, { waitUntil: 'domcontentloaded', timeout: 20000 });
          if (!response?.ok()) throw new Error(`HTTP ${response?.status()}`);
          await page.locator('#main h1').first().waitFor({ timeout: 10000 });
          if (tool === 'audio-transcription') await page.locator('#recording').waitFor({ timeout: 10000 });
          await page.getByText('Loading tool…', { exact: false }).waitFor({ state: 'hidden', timeout: 15000 });
          if (mobileWidth && tool !== 'audio-transcription') {
            const header = page.locator('#main header:has(> a:first-child + div + div + span + button)');
            await header.waitFor({ timeout: 10000 });
            const outside = await header.locator('button:visible, a:visible, summary:visible').evaluateAll(nodes =>
              nodes.filter(node => {
                const bounds = node.getBoundingClientRect();
                return bounds.left < -1 || bounds.right > innerWidth + 1;
              }).map(node => node.textContent.trim() || node.getAttribute('aria-label')));
            if (outside.length) throw new Error('Header controls outside viewport: ' + outside.join(', '));
          }
          if (errors.length) throw new Error(errors.join('; '));
        } catch (error) {
          console.error(`${tool}: ${error.message}`);
          failures++;
        }
        if (++completed % 50 === 0) console.log(`${completed}/${tools.length} tool pages checked`);
      }
      await page.close();
    }));
    console.log(`${tools.length - failures}/${tools.length} tool pages mounted without startup errors.`);
    if (failures) process.exitCode = 1;
  } finally {
    await browser.close();
  }
})().catch(error => { console.error(error); process.exitCode = 1; });

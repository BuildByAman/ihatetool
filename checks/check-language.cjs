const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const { chromium } = require('playwright');

(async () => {
  const browser = await chromium.launch({
    executablePath: process.env.IHATETOOL_CHROMIUM || '/usr/bin/chromium',
  });
  const origin = 'https://language.test';
  const { default: worker } = await import('../worker/index.mjs');
  const dist = path.resolve(__dirname, '../dist');
  try {
    const context = await browser.newContext({ serviceWorkers: 'block' });
    await context.route(origin + '/**', async route => {
      const request = route.request();
      const response = await worker.fetch(new Request(request.url(), {
        method: request.method(),
        headers: await request.allHeaders(),
        body: request.postData() ?? undefined,
      }), {
        AI: { run: async (_, { target_lang, text }) => {
          assert.doesNotMatch(text, /Keep this input in English/);
          return { translated_text: '[' + target_lang + '] ' + text };
        } },
        ASSETS: { fetch: async assetRequest => {
          const { pathname } = new URL(assetRequest.url);
          const file = path.join(dist, pathname, pathname.endsWith('/') ? 'index.html' : '');
          const type = { '.html':'text/html', '.js':'text/javascript', '.css':'text/css', '.txt':'text/plain', '.json':'application/json' }[path.extname(file)];
          try {
            return new Response(await fs.readFile(file), { headers: { 'Content-Type': type || 'application/octet-stream' } });
          } catch {
            return new Response(null, { status: 404 });
          }
        } },
      }, { waitUntil() {} });
      return route.fulfill({
        status: response.status,
        headers: Object.fromEntries(response.headers),
        body: Buffer.from(await response.arrayBuffer()),
      });
    });
    const page = await context.newPage();
    await page.goto(origin + '/about/?test=1#main');
    const selector = page.locator('#ihatetool-language');
    assert.equal(await selector.inputValue(), 'en');
    assert.ok(await selector.locator('option').count() === 100);
    await selector.selectOption('hi');
    await page.getByRole('button', { name: 'Apply', exact: true }).click();
    await page.getByRole('heading', { name: '[hi] About ihatetool' }).waitFor();
    assert.equal(page.url(), origin + '/hi/about/?test=1#main');
    await page.reload();
    await page.getByRole('heading', { name: '[hi] About ihatetool' }).waitFor();
    await page.evaluate(() => {
      const link = document.createElement('a');
      link.href = '/tools/json-formatter/?from=about';
      link.textContent = 'Test navigation';
      document.body.append(link);
    });
    await page.getByRole('link', { name: 'Test navigation' }).click();
    assert.equal(page.url(), origin + '/hi/tools/json-formatter/?from=about');
    const field = page.getByRole('textbox', { name: 'JSON input' });
    await field.fill('{"note":"Keep this input in English"}');
    await page.getByRole('heading', { name: '[hi] JSON Formatter' }).waitFor();
    assert.equal(await field.inputValue(), '{"note":"Keep this input in English"}');
    assert.equal(await selector.inputValue(), 'hi');
    await selector.selectOption('en');
    await page.getByRole('button', { name: 'लागू करें' }).click();
    await page.getByRole('heading', { name: 'JSON Formatter', exact: true }).waitFor();
    assert.equal(await field.inputValue(), '{"note":"Keep this input in English"}');
    assert.equal(page.url(), origin + '/en/tools/json-formatter/?from=about');
    await page.goto(origin + '/fr/about/');
    await page.getByRole('heading', { name: '[fr] About ihatetool' }).waitFor();
    assert.equal(await selector.inputValue(), 'fr');
    console.log('Language header, persistence, page and tool translation, English reset, and input isolation passed.');
  } finally {
    await browser.close();
  }
})().catch(error => { console.error(error); process.exitCode = 1; });

const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const { chromium } = require('playwright');

(async () => {
  const browser = await chromium.launch({ executablePath: process.env.IHATETOOL_CHROMIUM || '/usr/bin/chromium' });
  const { default: worker } = await import('../worker/index.mjs');
  const origin = 'https://language.test';
  const dist = path.resolve(__dirname, '../dist');
  const types = { '.html':'text/html', '.js':'text/javascript', '.css':'text/css', '.txt':'text/plain', '.json':'application/json', '.svg':'image/svg+xml' };
  try {
    const context = await browser.newContext({ serviceWorkers: 'block' });
    await context.route('**/*', async route => {
      const req = route.request();
      if (new URL(req.url()).origin !== origin) return route.abort();
      assert.ok(!req.url().includes('/api/language'));
      const response = await worker.fetch(new Request(req.url()), {
        ASSETS: { fetch: async request => {
          const { pathname } = new URL(request.url);
          const file = path.join(dist, pathname, pathname.endsWith('/') ? 'index.html' : '');
          try {
            return new Response(await fs.readFile(file), { headers: { 'Content-Type': types[path.extname(file)] || 'application/octet-stream' } });
          } catch {
            return new Response(null, { status: 404 });
          }
        } },
      });
      return route.fulfill({ status: response.status, headers: Object.fromEntries(response.headers), body: Buffer.from(await response.arrayBuffer()) });
    });
    const page = await context.newPage();
    await page.setViewportSize({ width: 360, height: 780 });
    await page.goto(origin + '/contact/');
    const menu = page.locator('.locale-menu');
    await menu.locator('summary').click();
    assert.equal(await menu.locator('a').count(), 3);
    await menu.getByText('简体中文').click();
    await page.getByRole('heading', { name: '联系我们' }).waitFor();
    assert.equal(page.url(), origin + '/zh/contact/');
    assert.match(await page.locator('.info-article p').first().innerText(), /[\u3400-\u9fff]/u);
    await page.reload();
    await page.getByRole('heading', { name: '联系我们' }).waitFor();
    await page.goto(origin + '/ja/tools/pdf-merge/');
    await page.getByText('ファイルを選択', { exact: true }).waitFor();
    for (const width of [320, 360, 390, 768, 1440]) {
      await page.setViewportSize({ width, height: 780 });
      assert.equal(await page.evaluate(() => document.body.scrollWidth <= innerWidth), true);
      for (const box of await page.locator('#main header:has(> a:first-child + div + div + span + button) button:visible').evaluateAll(nodes => nodes.map(node => {
        const { left, right } = node.getBoundingClientRect();
        return { left, right };
      }))) {
        assert.ok(box.left >= -1 && box.right <= width + 1, JSON.stringify({ width, box }));
      }
    }
    await page.goto(origin + '/ja/tools/json-formatter/');
    const data = page.locator('textarea').first();
    await data.fill('{"important":"Keep this unchanged"}');
    await menu.locator('summary').click();
    await menu.getByText('English', { exact: true }).click();
    await page.getByRole('heading', { name: 'JSON Formatter', exact: true }).waitFor();
    assert.equal(await data.inputValue(), '{"important":"Keep this unchanged"}');
    assert.equal(page.url(), origin + '/en/tools/json-formatter/');
    console.log('Actual local dictionaries, info page, tool content, input, and mobile header passed.');
  } finally {
    await browser.close();
  }
})().catch(error => { console.error(error); process.exitCode = 1; });

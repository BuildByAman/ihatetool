const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const { chromium } = require('playwright');

(async () => {
  const browser = await chromium.launch({
    executablePath: process.env.IHATETOOL_CHROMIUM || '/usr/bin/chromium',
  });
  const origin = 'https://language.test';
  const dist = path.resolve(__dirname, '../dist');
  try {
    const context = await browser.newContext({ serviceWorkers: 'block' });
    await context.route(origin + '/**', async route => {
      const url = new URL(route.request().url());
      if (url.pathname === '/api/language') {
        const { language, text } = route.request().postDataJSON();
        assert.doesNotMatch(text, /Keep this input in English/);
        return route.fulfill({ json: { text: '[' + language + '] ' + text } });
      }
      const file = path.join(dist, url.pathname, url.pathname.endsWith('/') ? 'index.html' : '');
      const type = { '.html':'text/html', '.js':'text/javascript', '.css':'text/css', '.txt':'text/plain', '.json':'application/json' }[path.extname(file)];
      try {
        await route.fulfill({ body: await fs.readFile(file), contentType: type });
      } catch {
        await route.fulfill({ status: 404 });
      }
    });
    const page = await context.newPage();
    await page.goto(origin + '/about/');
    const selector = page.locator('#ihatetool-language');
    assert.equal(await selector.inputValue(), 'en');
    assert.ok(await selector.locator('option').count() === 100);
    await selector.selectOption('hi');
    await page.getByRole('button', { name: 'Apply', exact: true }).click();
    await page.getByRole('heading', { name: '[hi] About ihatetool' }).waitFor();
    await page.goto(origin + '/tools/json-formatter/');
    const field = page.getByRole('textbox', { name: 'JSON input' });
    await field.fill('{"note":"Keep this input in English"}');
    await page.getByRole('heading', { name: '[hi] JSON Formatter' }).waitFor();
    assert.equal(await field.inputValue(), '{"note":"Keep this input in English"}');
    assert.equal(await selector.inputValue(), 'hi');
    await selector.selectOption('en');
    await page.getByRole('button', { name: 'लागू करें' }).click();
    await page.getByRole('heading', { name: 'JSON Formatter', exact: true }).waitFor();
    assert.equal(await field.inputValue(), '{"note":"Keep this input in English"}');
    console.log('Language header, persistence, page and tool translation, English reset, and input isolation passed.');
  } finally {
    await browser.close();
  }
})().catch(error => { console.error(error); process.exitCode = 1; });

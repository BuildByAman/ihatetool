const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const { chromium } = require('playwright');

const dist = path.resolve(process.argv[2]);
const origin = 'https://appassets.androidplatform.net';
const source = path.join(__dirname, '../android/app/src/main/java/site/ihatetool/ihatetool/ToolWebView.java');
const mime = {
  '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css',
  '.txt': 'text/plain', '.svg': 'image/svg+xml', '.json': 'application/json', '.png': 'image/png',
  '.wasm': 'application/wasm', '.woff2': 'font/woff2',
};

(async () => {
  const java = await fs.readFile(source, 'utf8');
  const themeScript = java.match(/return """([\s\S]*?)""".replace/)[1];
  const exportScript = java.match(/EXPORT_SCRIPT = """([\s\S]*?)""";/)[1];
  const browser = await chromium.launch({
    executablePath: process.env.IHATETOOL_CHROMIUM || '/usr/bin/chromium',
  });
  try {
    for (const theme of ['light', 'dark']) {
      const context = await browser.newContext({
        viewport: { width: 390, height: 780 }, serviceWorkers: 'block',
      });
      const messages = [];
      await context.exposeBinding('recordExport', (_, payload) => messages.push(JSON.parse(payload)));
      await context.addInitScript({
        content: 'window.AndroidExports = { postMessage: window.recordExport };' +
          themeScript.replace('%s', theme),
      });
      await context.route('**/*', async route => {
        const url = new URL(route.request().url());
        if (url.origin !== origin) return route.abort();
        let name = decodeURIComponent(url.pathname);
        if (!path.extname(name)) name = name.replace(/\/$/, '') + '/index.html';
        try {
          const file = await fs.readFile(path.join(dist, name));
          return route.fulfill({ body: file, contentType: mime[path.extname(name)] });
        } catch {
          return route.fulfill({ status: 404 });
        }
      });
      const page = await context.newPage();
      await page.goto(origin + '/tools/json-formatter/');
      assert.equal(await page.locator('html').getAttribute('data-theme'), theme);
      await page.locator('#android-shell-style').waitFor({ state: 'attached' });
      const input = page.getByRole('textbox', { name: 'JSON input' });
      await input.fill('{"ready":true}');
      await page.getByRole('button', { name: 'Details' }).click();
      await page.getByRole('button', { name: 'Beautify' }).click();
      await page.waitForFunction(() => document.querySelector('[aria-label="JSON input"]').value.includes('"ready": true'));
      assert.equal(await page.locator('body').evaluate(body => body.scrollWidth > innerWidth), false);

      await page.goto(origin + '/tools/image-resize/', { waitUntil: 'networkidle' });
      await page.evaluate(exportScript);
      await page.locator('input[type=file]').first().setInputFiles(path.join(dist, 'logo.png'));
      await page.getByRole("button", { name: "Resize", exact: true }).click();
      await page.waitForFunction(() => [...document.querySelectorAll('input')].some(el => el.value === '512'));
      await page.getByRole('button', { name: '50%', exact: true }).click();
      await page.keyboard.press("Escape");
      await page.getByRole("dialog", { name: "Resize" }).waitFor({ state: "hidden" });
      await page.getByRole('button', { name: 'Download', exact: true }).click();
      await expectExport(messages);
      const start = messages[0];
      const png = Buffer.concat(messages.filter(message => message.event === 'chunk')
        .map(message => Buffer.from(message.bytes, 'base64')));
      assert.equal(start.event, 'start');
      assert.equal(start.mime, 'image/png');
      assert.equal(start.size, png.length);
      assert.equal(png.readUInt32BE(16), 256);
      assert.equal(png.readUInt32BE(20), 256);
      await context.close();
    }
  } finally {
    await browser.close();
  }
  console.log('Both themes, mobile JSON editing, image import, resize, and PNG transfer passed.');
})().catch(error => { console.error(error); process.exitCode = 1; });

async function expectExport(messages) {
  for (let attempt = 0; attempt < 100; attempt++) {
    if (messages.some(message => message.event === 'finish')) return;
    if (messages.some(message => message.event === 'error')) break;
    await new Promise(resolve => setTimeout(resolve, 50));
  }
  assert.fail('Export bridge did not receive a complete file.');
}

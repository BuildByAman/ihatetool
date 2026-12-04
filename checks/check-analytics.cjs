const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');

(async () => {
  const dist = path.resolve(__dirname, '../dist');
  const browser = await chromium.launch({
    executablePath: process.env.IHATETOOL_CHROMIUM || '/usr/bin/chromium',
  });
  try {
    const context = await browser.newContext();
    const requests = [];
    await context.route('**/*', async route => {
      const url = new URL(route.request().url());
      if (url.origin !== 'https://ihatetool.site') {
        requests.push(url.hostname);
        return route.fulfill({ body: '', contentType: 'text/javascript' });
      }
      const file = path.join(dist, url.pathname, url.pathname.endsWith('/') ? 'index.html' : '');
      if (url.pathname === '/analytics-config.js') {
        return route.fulfill({
          body: "window.ihatetoolAnalytics={googleMeasurementId:'G-TEST12345',clarityProjectId:'abc123'};",
          contentType: 'text/javascript',
        });
      }
      const type = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css' }[path.extname(file)];
      try { await route.fulfill({ body: await fs.readFile(file), contentType: type }); }
      catch { await route.fulfill({ status: 404 }); }
    });
    const page = await context.newPage();
    await page.goto('https://ihatetool.site/privacy/', { waitUntil: 'networkidle' });
    assert.deepEqual(requests.sort(), ['www.clarity.ms', 'www.googletagmanager.com']);
    assert.equal(await page.locator('.analytics-panel').count(), 0);
    assert.equal(await page.evaluate(() => window.dataLayer[0][2].analytics_storage), 'denied');
    assert.equal(await page.evaluate(() => window.clarity.q[0][1].analytics_Storage), 'denied');
    await page.getByRole('button', { name: 'Change analytics preference' }).click();
    await page.getByRole('button', { name: 'Allow analytics' }).click();
    await page.waitForFunction(() => !!window.gtag && !!window.clarity);
    await page.waitForLoadState('networkidle');
    assert.deepEqual(requests.sort(), ['www.clarity.ms', 'www.googletagmanager.com']);
    await page.getByRole('button', { name: 'Change analytics preference' }).click();
    await page.getByRole('button', { name: 'Decline' }).click();
    await page.waitForLoadState('networkidle');
    assert.equal(await page.evaluate(() => localStorage.getItem('ihatetool-analytics-consent')), 'decline');
    await page.goto('https://ihatetool.site/contact/', { waitUntil: 'networkidle' });
    assert.equal(requests.length, 2);
    await page.goto('https://ihatetool.site/tools/json-formatter/');
    assert.equal(requests.length, 2);
    console.log('Automatic analytics, storage preferences, opt-out and tool exclusion passed with mocked vendors.');
  } finally {
    await browser.close();
  }
})().catch(error => { console.error(error); process.exitCode = 1; });

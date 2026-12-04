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
    assert.equal(await page.evaluate(() => window.dataLayer[0][2].analytics_storage), 'granted');
    assert.equal(await page.evaluate(() => window.clarity.q[0][1].analytics_Storage), 'granted');
    for (const route of ['/', '/all-tools/', '/pdf/', '/tools/json-formatter/']) {
      await page.goto('https://ihatetool.site' + route, { waitUntil: 'networkidle' });
      assert.equal(await page.locator('.analytics-panel').count(), 0);
      assert.equal(await page.locator('body').getAttribute('data-clarity-mask'), 'true');
      assert.deepEqual(await page.evaluate(() => Array.from(window.dataLayer.find(entry => entry[1] === 'page_view'))[2].page_location), 'https://ihatetool.site' + route);
    }
    await page.evaluate(() => history.pushState({}, '', '/tools/pdf-merge/?draft=private'));
    assert.equal(await page.evaluate(() => Array.from(window.dataLayer.filter(entry => entry[1] === 'page_view').at(-1))[2].page_location), 'https://ihatetool.site/tools/pdf-merge/');
    await page.goto('https://ihatetool.site/privacy/', { waitUntil: 'networkidle' });
    const startedRequests = requests.length;
    await page.getByRole('button', { name: 'Change analytics preference' }).click();
    await page.getByRole('button', { name: 'Decline' }).click();
    await page.waitForLoadState('networkidle');
    assert.equal(await page.evaluate(() => localStorage.getItem('ihatetool-analytics-consent')), 'decline');
    for (const route of ['/contact/', '/tools/json-formatter/']) {
      await page.goto('https://ihatetool.site' + route, { waitUntil: 'networkidle' });
      assert.equal(await page.evaluate(() => Boolean(window.gtag || window.clarity)), false);
    }
    assert.equal(requests.length, startedRequests);
    console.log('Site-wide analytics, default storage, masking, navigation and opt-out passed with mocked vendors.');
  } finally {
    await browser.close();
  }
})().catch(error => { console.error(error); process.exitCode = 1; });

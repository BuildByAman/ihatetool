const { chromium } = require('playwright');
const fs = require('node:fs/promises');
const path = require('node:path');
const assert = require('node:assert/strict');

const dist = path.resolve(__dirname, '../dist');
const loopback = process.env.IHATETOOL_LOOPBACK_URL;
const origin = loopback || 'https://replica.test';
const mime = {
  '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript',
  '.css': 'text/css', '.txt': 'text/plain', '.svg': 'image/svg+xml',
  '.wasm': 'application/wasm', '.png': 'image/png', '.jpg': 'image/jpeg',
};
function samplePdf() {
  const objects = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 200 200] /Resources << >> >>',
  ];
  let document = '%PDF-1.4\n';
  const offsets = [];
  objects.forEach((object, i) => {
    offsets.push(document.length);
    document += `${i + 1} 0 obj\n${object}\nendobj\n`;
  });
  const xref = document.length;
  document += 'xref\n0 4\n0000000000 65535 f \n';
  for (const offset of offsets) document += `${String(offset).padStart(10, '0')} 00000 n \n`;
  document += `trailer\n<< /Root 1 0 R /Size 4 >>\nstartxref\n${xref}\n%%EOF\n`;
  return Buffer.from(document, 'ascii');
}

(async () => {
  const browser = await chromium.launch({ executablePath: process.env.IHATETOOL_CHROMIUM || '/usr/bin/chromium', headless: true });
  try {
    const context = await browser.newContext({ serviceWorkers: 'block' });
    await context.route('**/*', async (route) => {
      const url = new URL(route.request().url());
      if (url.origin !== origin) return route.abort();
      if (loopback) return route.continue();
      const item = path.join(dist, url.pathname, url.pathname.endsWith('/') ? 'index.html' : '');
      try {
        await route.fulfill({ body: await fs.readFile(item), contentType: mime[path.extname(item)] || 'application/octet-stream' });
      } catch {
        await route.fulfill({ status: 404 });
      }
    });
    const page = await context.newPage();
    const errors = [];
    page.on('pageerror', (error) => errors.push(error.message));
    page.on('console', message => {
      if (message.type() === 'error' && /hydration|Content Security Policy/.test(message.text())) errors.push(message.text());
    });
    for (const width of [320, 393, 768, 1024, 1440]) {
      await page.setViewportSize({ width, height: 900 });
      await page.goto(origin, { waitUntil: 'networkidle' });
      assert.equal(await page.locator('body').evaluate(el => getComputedStyle(el).backgroundColor), 'rgb(250, 250, 250)');
      assert.equal(await page.locator('#main').evaluate(el => {
        const bounds = el.getBoundingClientRect();
        return bounds.left >= 0 && bounds.right <= innerWidth + 1 && bounds.bottom <= innerHeight + 1;
      }), true);
      await page.locator('.start-page').waitFor();
      assert.equal(await page.locator('.start-categories a').count(), 4);
      await page.locator('.start-workspace').click();
      const hero = page.locator('.workspace-dashboard section[aria-label=ihatetool]');
      const drop = hero.locator(':scope > .workspace-file-drop');
      await drop.waitFor();
      const cta = page.locator('.start-search');
      const sponsors = page.locator('.start-sponsors');
      assert.equal(await sponsors.locator('li a').count(), 8);
      assert.equal(await sponsors.getByRole('link', {name: /Advertise/}).getAttribute('href'), 'https://x.com/BuildByAman/');
      assert.equal(await page.locator('.rail-donate').getAttribute('href'), 'https://buymeacoffee.com/amangautam');
      const overflow = await page.locator('body').evaluate(el => el.scrollWidth > innerWidth);
      assert.equal(overflow, false, String(width));
      const columns = await hero.evaluate(el => getComputedStyle(el).gridTemplateColumns.split(' ').length);
      assert.equal(columns, 1);
      const masthead = page.locator('.site-masthead');
      await masthead.waitFor();
      const mastheadBox = await masthead.boundingBox();
      assert.ok(mastheadBox.x >= -1 && mastheadBox.x + mastheadBox.width <= width + 1);
      await masthead.locator('.masthead-menu summary').click();
      const browseLinks = masthead.locator('.masthead-menu').getByRole('link', { name: 'All tools', exact: true });
      assert.equal(await browseLinks.getAttribute('href'), '/all-tools/');
      assert.ok(await browseLinks.isVisible());
      await page.keyboard.press('Escape');
      assert.equal(await browseLinks.isVisible(), false);
      const footer = page.locator('.site-end');
      assert.equal(await footer.getByRole('navigation', { name: 'Tools' }).getByRole('link').count(), 13);
      assert.equal(await footer.getByRole('link', { name: 'Microsoft Store' }).getAttribute('href'), 'https://apps.microsoft.com/detail/9P3RWFQ5TPCV');
      const footerBox = await footer.boundingBox();
      assert.ok(footerBox.x >= -1 && footerBox.x + footerBox.width <= width + 1);
      if (width === 1440) {
        await footer.getByRole('link', { name: 'Back to top' }).click();
        assert.equal(await masthead.locator('.masthead-brand').evaluate(el => document.activeElement === el), true);
        assert.equal(await footer.evaluate(el => el.parentElement.scrollTop), 0);
      }
      if (width === 393 || width === 1440) {
        await cta.click();
        await page.getByRole('dialog').waitFor({ timeout: 5000 });
        await page.keyboard.press('Escape');
      }
      console.log(width + 'px passed');
    }
    await page.setViewportSize({ width: 320, height: 480 });
    await page.goto(origin, { waitUntil: 'networkidle' });
    await page.locator('.start-search').click();
    const searchDialog = page.locator('dialog:has(> .tool-search-content)');
    const searchField = searchDialog.getByRole('combobox', { name: 'Search tools' });
    const closeSearch = searchDialog.getByRole('button', { name: 'Close', exact: true });
    assert.equal(await searchDialog.locator('.tool-search-footer').isVisible(), false);
    const searchBounds = await searchDialog.boundingBox();
    assert.ok(searchBounds.x >= 0 && searchBounds.x + searchBounds.width <= 320);
    assert.ok(searchBounds.y + searchBounds.height <= 480);
    await closeSearch.focus();
    await page.keyboard.press('Enter');
    await searchDialog.waitFor({ state: 'hidden' });
    await page.getByRole('button', { name: 'Search tools', exact: true }).first().click();
    await searchField.fill('Word Counter');
    await searchDialog.getByRole('option', { name: /^Word Counter/ }).first().click();
    await page.waitForURL(origin + '/tools/word-counter/');
    await page.getByRole('textbox', { name: 'Text to analyze' }).fill('one two three');
    console.log('320px compact search, keyboard close and tool navigation passed');

    for (const [width, theme] of [[320, 'dark'], [1440, 'light']]) {
      await page.setViewportSize({ width, height: 900 });
      await page.goto(origin, { waitUntil: 'networkidle' });
      await page.locator('html').evaluate((element, value) => element.dataset.theme = value, theme);
      await page.locator('.start-workspace').click();
      const fileWorkspace = page.locator('.workspace-file-drop');
      await fileWorkspace.locator('input[type=file]').setInputFiles(path.join(dist, 'logo.png'));
      const resize = fileWorkspace.locator('button').filter({ hasText: 'Image Resizer' });
      await resize.waitFor();
      assert.ok(await resize.getByText('Image Resizer', { exact: true }).isVisible());
      await resize.click();
      await page.waitForURL(origin + '/tools/image-resize/');
    }
    console.log('Detected image labels and tool handoff passed in light and dark');

    await page.setViewportSize({ width: 393, height: 852 });
    await page.goto(origin + '/data/', { waitUntil: 'networkidle' });
    await page.getByRole('textbox', { name: 'Filter Data tools' }).fill('JSON Formatter');
    await page.getByRole('link', { name: /JSON Formatter/ }).first().waitFor();
    assert.equal(await page.locator('body').evaluate(el => el.scrollWidth > innerWidth), false);
    await page.goto(origin + '/tools/json-formatter/', { waitUntil: 'networkidle' });
    await page.getByRole('navigation', { name: 'Breadcrumb' }).getByRole('link', { name: 'Data' }).waitFor();
    const input = page.getByRole('textbox', { name: 'JSON input' });
    await input.fill('{"name":"Aman","ready":true}');
    await page.getByRole('button', { name: 'Details' }).click();
    await page.getByRole('button', { name: 'Beautify' }).click({ timeout: 8000 });
    await page.waitForFunction(() => {
      const input = document.querySelector('textarea[aria-label="JSON input"]');
      return input?.value.includes('"ready": true') && input.value.split(String.fromCharCode(10)).length > 2;
    }, null, { timeout: 8000 });
    console.log('Mobile category filtering and JSON Formatter passed');
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto(origin, { waitUntil: 'networkidle' });
    await page.getByRole('button', { name: 'Search tools', exact: true }).click();
    await page.getByRole('dialog', { name: 'Search tools' }).waitFor();
    await page.keyboard.press('Escape');
    await page.getByRole('dialog', { name: 'Search tools' }).waitFor({ state: 'hidden' });
    const categoryRail = page.getByRole('navigation', { name: 'Tool categories' });
    assert.equal(await categoryRail.getByRole('link').count(), 5);
    await page.locator('.masthead-menu summary').click();
    await page.locator('.masthead-sidebar').click();
    const sidebar = page.getByRole('complementary', { name: 'Main navigation' });
    await sidebar.getByRole('button', { name: 'Collapse sidebar' }).click({ timeout: 10000 });
    await sidebar.getByRole('button', { name: 'Expand sidebar' }).waitFor({ timeout: 10000 });
    assert.equal(await sidebar.getByRole('link', { name: 'All tools' }).count(), 0);
    await page.goto(origin + '/all-tools/');
    assert.equal(await page.locator('#catalog a').count(), 547);
    await page.getByRole('searchbox', { name: 'Search by name' }).fill('JSON Formatter');
    await page.getByRole('combobox', { name: 'Category' }).selectOption('data');
    await page.getByRole('link', { name: 'JSON Formatter', exact: true }).waitFor();
    assert.equal(await page.locator('#catalog a:visible').count(), 1);
    const categories = page.getByRole('group', { name: 'Category' });
    assert.equal(await categories.getByRole('button', { name: 'Data' }).getAttribute('aria-pressed'), 'true');
    await categories.getByRole('button', { name: 'PDF' }).click();
    assert.equal(await page.locator('#catalog a:visible').count(), 0);
    await page.setViewportSize({ width: 393, height: 852 });
    await page.goto(origin, { waitUntil: 'networkidle' });
    await page.locator('.masthead-menu summary').click();
    const drawer = page.locator('.masthead-panel');
    await drawer.getByRole('button', { name: 'PDF', exact: true }).click();
    await drawer.locator('a[href="/tools/pdf-merge/"]').waitFor();
    await page.keyboard.press('Escape');
    assert.equal(await page.locator('body').evaluate(el => el.scrollWidth > innerWidth), false);
    console.log('Desktop rail, mobile browse drawer, and directory filters passed');
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto(origin + '/tools/word-counter/');
    await page.getByRole('textbox', { name: 'Text to analyze' }).fill('one two three');
    const stats = page.getByRole('complementary', { name: 'Statistics' });
    await stats.getByRole('heading', { name: 'Counts' }).waitFor();
    await page.waitForFunction(() => /words\s*3/i.test(document.querySelector('aside[aria-label="Statistics"]')?.innerText || ''));

    await page.goto(origin + '/tools/image-resize/');
    await page.locator('input[type=file]').first().setInputFiles(path.join(dist, 'logo.png'));
    const width = page.getByRole('spinbutton', { name: 'Width' });
    await page.waitForFunction(() => [...document.querySelectorAll('input')].some(el => el.value === '512'));
    await page.getByRole('button', { name: '50%', exact: true }).click();
    assert.equal(await width.inputValue(), '256');
    const [download] = await Promise.all([
      page.waitForEvent('download'),
      page.getByRole('button', { name: 'Download', exact: true }).click(),
    ]);
    const resized = await fs.readFile(await download.path());
    assert.equal(resized.toString('ascii', 12, 16), 'IHDR');
    assert.equal(resized.readUInt32BE(16), 256);
    assert.equal(resized.readUInt32BE(20), 256);
    console.log('Word Counter and Image Resizer file export passed');
    await page.goto(origin + '/tools/pdf-merge/');
    const chooserPromise = page.waitForEvent('filechooser');
    await page.getByRole('button', { name: 'Add PDFs', exact: true }).first().click();
    const chooser = await chooserPromise;
    await chooser.setFiles(['one.pdf', 'two.pdf'].map(name => ({
      name, mimeType: 'application/pdf', buffer: samplePdf(),
    })));
    await page.getByText(/Output: 2 pages/).waitFor();
    const [mergedFile] = await Promise.all([
      page.waitForEvent('download'),
      page.getByRole('button', { name: 'Merge 2 files', exact: true }).click(),
    ]);
    const merged = await fs.readFile(await mergedFile.path());
    assert.equal(merged.toString('ascii', 0, 5), '%PDF-');
    assert.ok(merged.length > samplePdf().length);
    console.log('PDF file picker, two-file merge, and downloadable PDF passed');
    for (const [width, height] of [[1024, 600], [1280, 720], [1920, 1080]]) {
      await page.setViewportSize({ width, height });
      for (const route of ['/', '/data/', '/tools/json-formatter/']) {
        await page.goto(origin + route, { waitUntil: 'domcontentloaded' });
        const boxes = await page.locator('#main').evaluate(el => {
          const b = el.getBoundingClientRect();
          return { right: b.right, bottom: b.bottom, document: document.documentElement.scrollWidth };
        });
        assert.ok(boxes.right <= width + 1 && boxes.bottom <= height + 1 && boxes.document <= width + 1, `${route} overflow at ${width}×${height}`);
      }
    }
    console.log('Desktop viewport bounds passed at 1024×600, 1280×720 and 1920×1080');

    await page.goto(origin, { waitUntil: 'networkidle' });
    await page.locator('.site-end').getByRole('link', { name: 'Contact', exact: true }).click();
    await page.getByRole('heading', { name: 'Report a bug' }).waitFor();
    for (const [route, heading] of [['about', 'About ihatetool'], ['privacy', 'Keep your work on this device'], ['windows', 'ihatetool for Windows']]) {
      await page.goto(origin + '/' + route + '/');
      await page.getByRole('heading', { name: heading, exact: true }).waitFor();
    }
    await page.goto(origin + '/privacy/');
    await page.locator('.masthead-menu summary').click();
    await page.locator('.masthead-sidebar').click();
    const infoRail = page.locator('.info-page > aside');
    assert.equal(await infoRail.getByRole('link', { name: 'All tools' }).count(), 0);
    assert.equal(await infoRail.locator('li[data-cat]').count(), 12);
    await infoRail.getByRole('button', { name: 'Expand PDF' }).click();
    await infoRail.locator('li[data-cat="pdf"] .info-category-links a').first().waitFor();
    await infoRail.getByRole('button', { name: 'Collapse sidebar' }).click();
    await infoRail.getByRole('button', { name: 'Expand sidebar' }).click();
    await page.setViewportSize({ width: 320, height: 780 });
    await page.locator('.masthead-menu summary').click();
    await page.locator('.masthead-sidebar').click();
    await infoRail.getByRole('link', { name: 'Favorites', exact: true }).waitFor();
    await page.keyboard.press('Escape');
    assert.ok(await page.locator('.info-hero').evaluate(element => element.getBoundingClientRect().right <= innerWidth));
    console.log('Shared info-page sidebar, categories, and mobile hero passed');
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
  }
})().catch(error => { console.error(error); process.exitCode = 1; });

// Smoke test for the public website: opens every page in a real browser
// (desktop and phone) and fails if anything a visitor would notice is broken.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { readFile, readdir, stat } from 'node:fs/promises';
import { extname, join, normalize, resolve } from 'node:path';
import { chromium } from 'playwright';

const ROOT = resolve(import.meta.dirname, '..');
const TYPES = { '.html': 'text/html', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.svg': 'image/svg+xml', '.webp': 'image/webp', '.css': 'text/css', '.js': 'text/javascript', '.ico': 'image/x-icon' };
const MAX_IMAGE_MB = 3; // bigger images make the site slow on phones

let server, base, browser;

before(async () => {
  server = createServer(async (req, res) => {
    const path = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    const file = normalize(join(ROOT, path.endsWith('/') ? path + 'index.html' : path));
    if (!file.startsWith(ROOT)) { res.writeHead(403).end(); return; }
    let body;
    try { body = await readFile(file); } catch { res.writeHead(404).end('not found'); return; }
    res.writeHead(200, { 'content-type': TYPES[extname(file)] || 'application/octet-stream' }).end(body);
  });
  await new Promise((ok) => server.listen(0, '127.0.0.1', ok));
  base = `http://127.0.0.1:${server.address().port}`;
  browser = await chromium.launch(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {});
});
after(async () => { await browser?.close(); server?.close(); });

const pages = (await readdir(ROOT)).filter((f) => f.endsWith('.html'));
const sizes = { desktop: { width: 1366, height: 900 }, phone: { width: 390, height: 844, isMobile: true, hasTouch: true } };

for (const page of pages) {
  for (const [device, viewport] of Object.entries(sizes)) {
    test(`${page} works on ${device}`, { timeout: 60000 }, async () => {
      const ctx = await browser.newContext({ viewport: { width: viewport.width, height: viewport.height }, isMobile: viewport.isMobile, hasTouch: viewport.hasTouch });
      const tab = await ctx.newPage();
      const problems = [];
      tab.on('pageerror', (e) => problems.push('Script error: ' + e.message));
      tab.on('console', (m) => { if (m.type() === 'error' && !m.text().startsWith('Failed to load resource')) problems.push('Console error: ' + m.text()); });
      // Missing files are caught here (the browser's own favicon.ico request is ignored: the site has no favicon yet;
      // /_vercel/ scripts such as Web Analytics only exist on Vercel, not on this test server).
      tab.on('response', (r) => { if (r.url().startsWith(base) && r.status() >= 400 && !r.url().endsWith('/favicon.ico') && !r.url().includes('/_vercel/')) problems.push(`Missing file (${r.status()}): ${r.url().slice(base.length)}`); });

      await tab.goto(`${base}/${page}`, { waitUntil: 'load' });
      assert.ok((await tab.title()).trim(), 'page has no title');
      assert.ok(await tab.locator('meta[name="description"]').getAttribute('content'), 'page has no description for Google');
      assert.equal(await tab.locator('h1').count(), 1, 'page should have exactly one main heading');

      // Every image actually shows up.
      // Lazy images below the fold never start loading in a headless check, so load them all now.
      await tab.evaluate(() => document.querySelectorAll('img[loading="lazy"]').forEach((i) => { i.loading = 'eager'; }));
      await tab.evaluate(() => Promise.all([...document.images].map((i) => i.complete ? 0 : new Promise((r) => { i.onload = i.onerror = r; }))));
      const broken = await tab.$$eval('img', (imgs) => imgs.filter((i) => !i.naturalWidth).map((i) => i.getAttribute('src')));
      assert.deepEqual(broken, [], 'images that do not load');

      // Links to sections on the page point at something that exists.
      const deadAnchors = await tab.$$eval('a[href^="#"]', (as) => as.map((a) => a.getAttribute('href')).filter((h) => h.length > 1 && !document.getElementById(h.slice(1))));
      assert.deepEqual(deadAnchors, [], 'links to sections that do not exist');

      // Nothing sticks out sideways on a phone.
      if (device === 'phone') {
        const overflow = await tab.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
        assert.ok(overflow <= 1, `page is ${overflow}px wider than the phone screen`);
        const menu = tab.locator('button.menu');
        if (await menu.count()) {
          await menu.click();
          assert.ok(await tab.locator('nav.nav').isVisible(), 'phone menu does not open');
        }
      }

      assert.deepEqual(problems, [], 'errors while loading the page');
      await ctx.close();
    });
  }
}

test('images are not too big for phones', async () => {
  const big = [];
  for (const f of await readdir(ROOT)) {
    if (/\.(png|jpe?g|webp)$/i.test(f)) {
      const mb = (await stat(join(ROOT, f))).size / 1048576;
      if (mb > MAX_IMAGE_MB) big.push(`${f} (${mb.toFixed(1)} MB)`);
    }
  }
  assert.deepEqual(big, [], `images over ${MAX_IMAGE_MB} MB`);
});

test('starter kit downloads are separate from optional email signup', async () => {
  const ctx = await browser.newContext({ viewport: sizes.phone, isMobile: true, hasTouch: true });
  try {
    const tab = await ctx.newPage();
    const requests = [];
    await tab.route('**/api/subscribe', async (route) => {
      requests.push(route.request().postDataJSON());
      await route.fulfill({ json: { ok: true } });
    });
    await tab.goto(`${base}/new-carrier-starter-kit.html`);
    const downloads = await tab.locator('main a[download]').evaluateAll((links) =>
      links.map((link) => link.getAttribute('href')));
    assert.equal(downloads.length, 4);
    assert.ok(downloads.every((path) => path.startsWith('/templates/') && path.endsWith('.xlsx')));
    for (const path of downloads) {
      const file = await tab.request.get(base + path);
      assert.equal(file.status(), 200, path);
      assert.equal((await file.body()).subarray(0, 2).toString(), 'PK', `${path} is a real workbook`);
    }
    assert.equal(await tab.locator('#kit-opt-in').isChecked(), false);
    await tab.locator('#kit-email').fill('example@example.test');
    await tab.getByRole('button', { name: 'Join the email list' }).click();
    assert.equal(requests.length, 0);
    await tab.locator('#kit-opt-in').check();
    await tab.getByRole('button', { name: 'Join the email list' }).click();
    await tab.getByRole('status').getByText('You’re on the list.').waitFor();
    assert.equal(requests.length, 1);
    assert.equal(requests[0].resource, 'new-carrier-starter-kit');
    assert.match(requests[0].consent, /occasional emails/);
  } finally {
    await ctx.close();
  }
});

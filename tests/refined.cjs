'use strict';
// 2.19.0: Refined Emerald tokens and phone chrome — frosted sticky header, full-width tab bar,
// bottom-sheet windows with a grab handle, theme-colour that follows the theme.
const { chromium } = require('playwright'), assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path'), { spawn } = require('node:child_process');
const base = 'http://127.0.0.1:8787', server = spawn('python3', ['-m', 'http.server', '8787', '--bind', '127.0.0.1'], { stdio: 'ignore' });
const shots = path.resolve('docs/screenshots/release-2.21.1');
let browser, n = 0;
const check = async (name, fn) => { await fn(); console.log(`PASS Refined ${++n}: ${name}`); };
const rgb = (hex) => `rgb(${hex.match(/\w\w/g).map((h) => parseInt(h, 16)).join(', ')})`;

(async () => {
  for (let i = 0; i < 50; i++) { try { if ((await fetch(base)).ok) break; } catch {} await new Promise((r) => setTimeout(r, 100)); }
  browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined, headless: true, args: ['--no-sandbox'] });
  fs.mkdirSync(shots, { recursive: true });
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2, timezoneId: 'Asia/Dubai' });
  await context.route((u) => !u.href.startsWith('http://127.0.0.1'), (r) => r.abort());
  await context.addInitScript(() => localStorage.setItem('istiqamah.releaseSeen.2.45.0', 'seen'));
  const page = await context.newPage(), errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(base); await page.waitForFunction(() => !!window.Istiqamah);

  await check('wizard opens as a bottom sheet with a grab handle on phones', async () => {
    await page.locator('#wizard').evaluate((e) => Promise.all(e.getAnimations().map((x) => x.finished))); // the slide up has ended
    const box = await page.locator('#wizard').boundingBox();
    assert(Math.round(box.x) === 0 && Math.round(box.width) === 390, JSON.stringify(box));
    assert(Math.abs(box.y + box.height - 844) <= 1, `sheet sits on the bottom edge (${box.y + box.height})`);
    const handle = await page.locator('#wizard').evaluate((d) => { const s = getComputedStyle(d, '::before'); return [s.content, s.width, s.height]; });
    assert.deepEqual(handle, ['""', '40px', '5px']);
    assert.equal(await page.locator('#wizard').evaluate((d) => getComputedStyle(d).borderTopLeftRadius), '24px');
  });

  await page.locator('[data-action="skip-wizard"]').click();
  const skip = page.locator('[data-action="ramadan-setup-skip"]');
  if (await skip.isVisible()) await skip.click();
  await page.evaluate(() => { Istiqamah.state.profile.name = 'Riyad'; Istiqamah.storage.save(); });
  await page.reload(); await page.waitForFunction(() => !!document.querySelector('.topbar') && !document.querySelector('dialog[open]'));
  await page.waitForTimeout(1200); await page.screenshot({ path: path.join(shots, 'phone-today-light.png') });

  await check('Refined Emerald tokens: canvas, ink, primary, hairline and card radius', async () => {
    const v = await page.evaluate(() => { const c = getComputedStyle(document.documentElement); return ['--bg', '--ink', '--primary', '--line', '--r-card', '--chrome'].map((k) => c.getPropertyValue(k).trim()); });
    assert.deepEqual(v, ['#F6F5EE', '#10231C', '#174D38', '#DCE3DC', '22px', '#F6F5EE']);
    assert.equal(await page.evaluate(() => getComputedStyle(document.body).backgroundColor), rgb('F6F5EE'));
  });

  await check('phone meta: viewport-fit=cover, standalone web-app tags, theme-colour #F6F5EE', async () => {
    const m = await page.evaluate(() => Object.fromEntries(['viewport', 'mobile-web-app-capable', 'apple-mobile-web-app-capable', 'apple-mobile-web-app-title', 'apple-mobile-web-app-status-bar-style', 'theme-color'].map((k) => [k, document.querySelector(`meta[name="${k}"]`)?.content])));
    assert.match(m.viewport, /viewport-fit=cover/);
    assert.equal(m['mobile-web-app-capable'], 'yes'); assert.equal(m['apple-mobile-web-app-capable'], 'yes');
    assert.equal(m['apple-mobile-web-app-title'], 'Istiqamah'); assert.equal(m['apple-mobile-web-app-status-bar-style'], 'black-translucent');
    // 2.21.2: on Today the status bar takes the sky's top colour.
    assert.equal(m['theme-color'], await page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--sky-top').trim()));
  });

  await check('tab bar: floating above the bottom edge, solid (a blur drew a square box behind it), hairline around pill, 44px+ targets', async () => {
    const bar = page.locator('#sidebar'), box = await bar.boundingBox();
    assert(Math.round(box.x) === 12 && Math.round(box.width) === 366 && Math.abs(box.y + box.height - 834) <= 1, JSON.stringify(box));
    // 2.33.3: a blur here would trap the page fade inside the bar's rectangle.
    assert.equal(await bar.evaluate((e) => getComputedStyle(e).backdropFilter), 'none');
    assert.equal(await bar.locator('.dock-pill').evaluate((e) => getComputedStyle(e).borderTopWidth), '1px');
    for (const b of await bar.locator('.navbtn').all()) { const r = await b.boundingBox(); assert(r.height >= 44 && r.width >= 44, JSON.stringify(r)); }
    assert.equal(await bar.locator('.dock-pill').evaluate((e) => getComputedStyle(e).backgroundColor), rgb('FDFDFB'));
  });

  await check('header: sticky, frosts after 8px of scroll and clears at the top again (Today keeps dark pine on alabaster)', async () => {
    const top = page.locator('.topbar');
    assert.equal(await top.evaluate((e) => getComputedStyle(e).position), 'sticky');
    assert.equal(await top.evaluate((e) => e.classList.contains('scrolled')), false);
    await page.mouse.wheel(0, 600); await page.waitForFunction(() => document.querySelector('.topbar')?.classList.contains('scrolled'));
    await page.waitForTimeout(260);
    const r = await top.boundingBox(); assert(Math.abs(r.y) <= 1, `header stays on top (${r.y})`);
    const st = await top.evaluate((e) => { const c = getComputedStyle(e); return [c.backdropFilter, c.color, c.backgroundColor]; });
    assert.match(st[0], /blur\(16px\)/); assert.equal(st[1], 'rgb(16, 35, 28)'); assert.notEqual(st[2], 'rgba(0, 0, 0, 0)');
    await page.screenshot({ path: path.join(shots, 'phone-today-scrolled.png') });
    await page.evaluate(() => scrollTo(0, 0)); await page.waitForFunction(() => !document.querySelector('.topbar').classList.contains('scrolled'));
  });

  await check('header frosts on other pages with the canvas colour, and survives navigation', async () => {
    await page.locator('#sidebar .navbtn[data-id="progress"]').click();
    await page.waitForFunction(() => document.documentElement.dataset.page === 'progress');
    await page.mouse.wheel(0, 500); await page.waitForFunction(() => document.querySelector('.topbar')?.classList.contains('scrolled'));
    await page.waitForTimeout(260);
    assert.equal(await page.locator('.topbar').evaluate((e) => getComputedStyle(e).color), rgb('10231C'));
    await page.screenshot({ path: path.join(shots, 'phone-progress-scrolled.png') });
    await page.locator('#sidebar .navbtn[data-id="today"]').click();
    await page.waitForFunction(() => document.documentElement.dataset.page === 'today');
    await page.evaluate(() => scrollTo(0, 0));
  });

  await check('dark theme: dark tokens apply; theme-colour is the sky on Today and #10291F elsewhere', async () => {
    const sky = () => page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--sky-top').trim());
    const meta = () => page.evaluate(() => document.querySelector('meta[name="theme-color"]').content);
    await page.evaluate(() => { Istiqamah.state.settings.theme = 'dark'; Istiqamah.storage.save(); document.documentElement.dataset.theme = 'dark'; });
    assert.equal(await page.evaluate(() => getComputedStyle(document.body).backgroundColor), rgb('0B1612'));
    await page.reload(); await page.waitForFunction(() => !!document.querySelector('.topbar'));
    await page.waitForFunction(() => document.querySelector('meta[name="theme-color"]').content === getComputedStyle(document.documentElement).getPropertyValue('--sky-top').trim());
    assert.equal(await meta(), await sky());
    await page.screenshot({ path: path.join(shots, 'phone-today-dark.png') });
    await page.locator('#sidebar .navbtn[data-id="progress"]').click();
    await page.waitForFunction(() => document.querySelector('meta[name="theme-color"]').content === '#10291F');
    await page.evaluate(() => { Istiqamah.state.settings.theme = 'light'; Istiqamah.storage.save(); document.documentElement.dataset.theme = 'light'; });
    await page.waitForFunction(() => document.querySelector('meta[name="theme-color"]').content === '#F6F5EE');
    await page.locator('#sidebar .navbtn[data-id="today"]').click();
    await page.waitForFunction(() => document.documentElement.dataset.page === 'today');
  });

  await check('a window (reminders) slides up as a sheet; pick sheets and the dhikr counter keep their own layout', async () => {
    await page.locator('[data-reminders-open]').first().click();
    const sheet = page.locator('dialog[open]').first(); await sheet.waitFor(); await page.waitForTimeout(400);
    const isPick = await sheet.evaluate((d) => d.classList.contains('pick-sheet'));
    const box = await sheet.boundingBox();
    assert(Math.abs(box.y + box.height - 844) <= 1 && Math.round(box.width) === 390, JSON.stringify(box));
    if (!isPick) assert.equal(await sheet.evaluate((d) => getComputedStyle(d).animationName), 'sheet-up');
    await page.screenshot({ path: path.join(shots, 'phone-reminders-sheet.png') });
    await page.keyboard.press('Escape'); await page.waitForFunction(() => !document.querySelector('dialog[open]'));
    const css = fs.readFileSync('css/app.css', 'utf8');
    assert.match(css, /dialog:not\(\.dhikr-modal\):not\(\.pick-sheet\)\[open\] \{ animation: sheet-up/);
  });

  await check('tap feedback: habit and location cards press to 0.98; reduced motion turns it off', async () => {
    const css = fs.readFileSync('css/app.css', 'utf8');
    assert.match(css, /\.habit-card:active, \.loc-card:active \{ transform: scale\(0\.98\); \}/);
    const rm = await browser.newContext({ viewport: { width: 390, height: 844 }, reducedMotion: 'reduce' });
    await rm.route((u) => !u.href.startsWith('http://127.0.0.1'), (r) => r.abort());
    const p = await rm.newPage(); await p.goto(base); await p.waitForFunction(() => !!document.querySelector('#wizard[open]'));
    assert.equal(await p.locator('#wizard').evaluate((d) => getComputedStyle(d).animationName), 'none');
    await rm.close();
  });

  await check('wide screens keep the 2.18.0 sidebar, now in the new primary', async () => {
    await page.setViewportSize({ width: 1280, height: 900 }); await page.waitForTimeout(500);
    const s = await page.locator('#sidebar').boundingBox(); assert.equal(Math.round(s.width), 300);
    assert.equal(await page.locator('#sidebar .navbtn.active').evaluate((e) => getComputedStyle(e).backgroundColor), rgb('174D38'));
    assert.equal(await page.locator('.topbar').evaluate((e) => getComputedStyle(e).position) === 'sticky', false);
    assert.deepEqual(errors, []);
  });

  console.log(`Refined: ${n} checks passed.`);
})().catch((e) => { console.error(e); process.exitCode = 1; }).finally(async () => { await browser?.close(); server.kill(); });

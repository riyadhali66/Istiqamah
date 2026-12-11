'use strict';
// 2.18.0: wide-screen sidebar — pillars mark, "Dunya & Akhirah" line, five-item navigation with
// Quick tools last, footer with the running version; the phone dock is unchanged.
const { chromium } = require('playwright'), assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path'), { spawn } = require('node:child_process');
const base = 'http://127.0.0.1:8786', server = spawn('python3', ['-m', 'http.server', '8786', '--bind', '127.0.0.1'], { stdio: 'ignore' });
const shots = path.resolve('docs/screenshots/release-2.19.0');
let browser, n = 0;
const check = async (name, fn) => { await fn(); console.log(`PASS Sidebar ${++n}: ${name}`); };

(async () => {
  for (let i = 0; i < 50; i++) { try { if ((await fetch(base)).ok) break; } catch {} await new Promise((r) => setTimeout(r, 100)); }
  browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined, headless: true, args: ['--no-sandbox'] });
  fs.mkdirSync(shots, { recursive: true });
  const context = await browser.newContext({ viewport: { width: 1280, height: 900 }, timezoneId: 'Asia/Dubai' });
  await context.route((u) => !u.href.startsWith('http://127.0.0.1'), (r) => r.abort());
  await context.addInitScript(() => localStorage.setItem('istiqamah.releaseSeen.2.19.0', 'seen'));
  const page = await context.newPage(), errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(base); await page.waitForFunction(() => !!window.Istiqamah);
  await page.locator('[data-action="skip-wizard"]').click();
  const skip = page.locator('[data-action="ramadan-setup-skip"]');
  if (await skip.isVisible()) await skip.click();
  await page.evaluate(() => { Istiqamah.state.profile.name = 'Riyad'; Istiqamah.storage.save(); });
  await page.reload(); await page.waitForFunction(() => !!document.querySelector('#sidebar .side-brand'));
  const side = page.locator('#sidebar');
  const setLang = (lang, theme) => page.evaluate(async ({ lang, theme }) => { Istiqamah.state.profile.language = lang; Istiqamah.state.settings.theme = theme; Istiqamah.storage.save(); }, { lang, theme });

  await check('brand: pillars mark in an emerald tile, name, tagline and the Arabic + "Dunya & Akhirah" line', async () => {
    assert.equal(await side.locator('.side-logo svg rect').count(), 5);
    assert.equal(await side.locator('.side-logo svg circle').count(), 1);
    const tile = await side.locator('.side-logo').boundingBox();
    assert(tile.width === 56 && tile.height === 56, JSON.stringify(tile));
    assert.equal(await side.locator('.brand-info b').innerText(), 'Istiqamah');
    assert.equal(await side.locator('.brand-info small').innerText(), 'Your daily companion');
    const line = side.locator('.side-brand .two-worlds');
    assert.equal(await line.locator('.ar').innerText(), 'في الدنيا والآخرة');
    assert.equal(await line.locator('.ar').getAttribute('lang'), 'ar');
    assert.match(await line.innerText(), /Dunya & Akhirah/);
    const h = (await line.boundingBox()).height; assert(h <= 42, `two-worlds line is too tall (${h}px)`);
  });

  await check('navigation: Today, Progress, Reflections, Settings, Quick tools; active item is a filled emerald pill', async () => {
    const labels = await side.locator('.dock .navbtn > span').allInnerTexts();
    assert.deepEqual(labels, ['Today', 'Progress', 'Quick tools', 'Reflections', 'Settings']);
    assert.deepEqual(await side.locator('.dock .navbtn > svg > use').evaluateAll((u) => u.map((x) => x.getAttribute('href'))), ['#i-home', '#i-trend', '#i-grid', '#i-journal', '#i-settings']);
    const active = side.locator('.navbtn.active');
    assert.equal(await active.count(), 1); assert.equal(await active.getAttribute('aria-current'), 'page');
    const cs = await active.evaluate((e) => { const s = getComputedStyle(e); return [s.backgroundColor, s.color, s.borderRadius]; });
    assert.equal(cs[0], 'rgb(27, 90, 73)'); assert.equal(cs[1], 'rgb(255, 255, 255)'); assert(parseFloat(cs[2]) >= 12);
    for (const b of await side.locator('.dock .navbtn').all()) assert((await b.boundingBox()).height >= 44);
    await side.locator('.navbtn[data-id="progress"]').click();
    await page.waitForFunction(() => document.querySelector('#sidebar .navbtn.active')?.dataset.id === 'progress');
    await side.locator('.navbtn[data-id="today"]').click();
    await page.waitForFunction(() => document.querySelector('#sidebar .navbtn.active')?.dataset.id === 'today');
  });

  await check('footer: tagline, initial badge, "Works offline • Device-only • v<running version>" matching the service worker', async () => {
    assert.match(await side.locator('.side-note > p').first().innerText(), /Steadfast habits\. Prophetic rhythm\. Lasting transformation\./);
    assert.equal(await side.locator('.avatar').innerText(), 'R');
    assert.equal(await side.locator('.profile h3').innerText(), 'Your journey, at your pace.');
    const sw = fs.readFileSync('sw.js', 'utf8').match(/istiqamah-v(\d+)-(\d+)-(\d+)/).slice(1).join('.');
    assert.equal(await side.locator('.profile small').innerText(), `Works offline • Device-only • v${sw}`);
    const foot = await side.locator('.profile').boundingBox();
    assert(foot.y + foot.height <= 900, 'footer is on screen');
    await side.screenshot({ path: path.join(shots, 'sidebar-light.png') });
  });

  await check('Quick tools opens its menu right under the button, fully inside the window', async () => {
    const fab = side.locator('.fab'); await fab.click();
    const menu = page.locator('#quick-menu.open'); await menu.waitFor(); await page.waitForTimeout(450);
    const f = await fab.boundingBox(), m = await menu.boundingBox();
    assert(m.y >= f.y + f.height && m.y - (f.y + f.height) < 16, JSON.stringify({ f, m }));
    assert(m.y + m.height <= 900 && m.x >= 0);
    await page.screenshot({ path: path.join(shots, 'sidebar-quick-tools.png') });
    await page.keyboard.press('Escape'); await page.mouse.click(900, 450);
  });

  await check('dark theme and Arabic: tokens follow the theme, the Arabic line shows once, layout mirrors', async () => {
    await setLang('ar', 'dark'); await page.reload();
    await page.waitForFunction(() => document.documentElement.dir === 'rtl' && !!document.querySelector('#sidebar .side-brand'));
    assert.equal(await side.locator('.side-brand .two-worlds .tw-dot').count(), 0);
    assert.equal(await side.locator('.side-brand .two-worlds .ar').innerText(), 'في الدنيا والآخرة');
    const box = await side.boundingBox(); assert(box.x + box.width === 1280, 'sidebar on the right in RTL');
    const bg = await page.evaluate(() => getComputedStyle(document.querySelector('#sidebar')).backgroundColor);
    assert.notEqual(bg, 'rgb(255, 255, 255)');
    await side.screenshot({ path: path.join(shots, 'sidebar-dark-ar.png') });
    await setLang('en', 'light'); await page.reload(); await page.waitForFunction(() => document.documentElement.dir === 'ltr');
  });

  await check('every language has the new sidebar words', async () => {
    const files = ['en', 'ar', 'ur', 'ml', 'hi'].map((l) => JSON.parse(fs.readFileSync(`js/i18n/${l}.json`, 'utf8')));
    for (const k of ['Dunya & Akhirah', 'Works offline', 'Device-only', "What's new in 2.18.0"]) assert(files.every((f) => typeof f[k] === 'string' && f[k]), k);
  });

  await check('tablet (1000px): narrower sidebar, header line tucked away, nothing overflows', async () => {
    await page.setViewportSize({ width: 1000, height: 760 }); await page.waitForTimeout(200);
    assert.equal(Math.round((await side.boundingBox()).width), 248);
    assert(!(await side.locator('.side-brand .two-worlds').isVisible()));
    assert.equal(await side.evaluate((s) => s.scrollWidth <= s.clientWidth), true);
    const mainX = await page.evaluate(() => document.querySelector('main').getBoundingClientRect().left);
    assert.equal(Math.round(mainX), 248);
  });

  await check('phone (390px): the floating dock is unchanged and the sidebar extras stay hidden', async () => {
    await page.setViewportSize({ width: 390, height: 844 }); await page.waitForTimeout(200);
    for (const s of ['.side-brand', '.side-note', '.profile']) assert(!(await side.locator(s).isVisible()), s);
    assert.equal(await side.locator('.dock-pill .navbtn').count(), 5);
    const fab = await side.locator('.fab').boundingBox(); assert(fab.width === 52 && fab.height === 52);
    assert.deepEqual(errors, []);
  });

  console.log(`Sidebar: ${n} checks passed.`);
})().catch((e) => { console.error(e); process.exitCode = 1; }).finally(async () => { await browser?.close(); server.kill(); });

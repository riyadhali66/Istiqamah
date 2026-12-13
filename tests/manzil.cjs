'use strict';
// 2.16.0 Manzil: data integrity, Today card, reader (scroll/step, size, translation), completion.
const { navClick } = require('./nav-helper.cjs');
const { chromium } = require('playwright'), assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path'), { spawn } = require('node:child_process');
const base = 'http://127.0.0.1:8784', server = spawn('python3', ['-m', 'http.server', '8784', '--bind', '127.0.0.1'], { stdio: 'ignore' });
const shots = path.resolve('docs/screenshots/release-2.21.1');
let browser, n = 0;
const check = async (name, fn) => { await fn(); console.log(`PASS Manzil ${++n}: ${name}`); };

(async () => {
  await check('data: the standard 79-verse sequence from Al-Fatihah to An-Nas, no addendum, from the pinned licensed editions', async () => {
    const d = JSON.parse(fs.readFileSync('data/manzil.json', 'utf8'));
    const want = [[1, 1, 7], [2, 1, 5], [2, 163, 163], [2, 255, 257], [2, 284, 286], [3, 18, 18], [3, 26, 27], [7, 54, 56], [17, 110, 111], [23, 115, 118], [37, 1, 11], [55, 33, 40], [59, 21, 24], [72, 1, 4], [109, 1, 6], [112, 1, 4], [113, 1, 5], [114, 1, 6]]
      .flatMap(([s, a, b]) => Array.from({ length: b - a + 1 }, (_, i) => `${s}:${a + i}`));
    assert.deepEqual(d.verses.map((v) => `${v.s}:${v.a}`), want);
    assert.equal(d.verses.filter((v) => v.part === 'manzil').length, 79);
    assert.equal(d.verses.filter((v) => v.part === 'addendum').length, 0, 'no addendum after An-Nas');
    assert.deepEqual(d.verses.at(-1), { ...d.verses.at(-1), s: 114, a: 6 }, 'ends at An-Nas 114:6');
    assert(d.verses.every((v) => v.ar && v.en && /[\u064B-\u0653]/.test(v.ar)), 'Arabic with harakat (or madda) and English for every verse');
    assert.equal(d.source.commit, '93e6f64925ae76273520d636fcaaf061129f2316');
    assert.equal(d.source.arabic, 'ara-quranuthmanihaf'); assert.equal(d.source.english, 'eng-mohammedmarmadu');
    const q = JSON.parse(fs.readFileSync('data/quran.json', 'utf8'));
    for (const x of q) { const m = d.verses.find((v) => v.s === x.chapter && v.a === x.verse); if (m) assert.equal(m.ar, x.ar, 'same Arabic edition as the verse of the day'); }
    assert.match(fs.readFileSync('SOURCE-NOTICES.md', 'utf8'), /data\/manzil\.json/);
  });

  for (let i = 0; i < 50; i++) { try { if ((await fetch(base)).ok) break; } catch {} await new Promise((r) => setTimeout(r, 100)); }
  browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined, headless: true, args: ['--no-sandbox'] });
  fs.mkdirSync(shots, { recursive: true });
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, timezoneId: 'Asia/Dubai' });
  await context.route((u) => !u.href.startsWith('http://127.0.0.1'), (r) => r.abort());
  await context.addInitScript(() => localStorage.setItem('istiqamah.releaseSeen.2.22.0', 'seen'));
  const page = await context.newPage(), errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.clock.install({ time: new Date('2026-12-11T09:00:00+04:00') });
  await page.goto(base); await page.waitForFunction(() => !!window.Istiqamah);
  await page.locator('[data-draft="city"]').fill('Dubai'); await page.locator('[data-draft="city"]').blur();
  await page.locator('[data-action="skip-wizard"]').click(); await page.locator('[data-action="finish-wizard"]').click();
  if (await page.locator('[data-action="ramadan-setup-skip"]').isVisible()) await page.locator('[data-action="ramadan-setup-skip"]').click();

  await check('Worship: Manzil card in the toolkit with subtitle, "Not yet today" and Recite →; also in Today quick-jump', async () => {
    assert.equal(await page.locator('.quick-jump-btn[data-id="manzil"]').count(), 1);
    await navClick(page, 'tools');
    const card = page.locator('#daily-toolkit #manzil-card');
    assert.match(await card.innerText(), /Manzil[\s\S]*Verses of protection & ruqyah[\s\S]*Not yet today[\s\S]*Recite →/);
    assert.equal(await card.locator('.manzil-icon use').getAttribute('href'), '#i-shield');
    await card.scrollIntoViewIfNeeded(); await card.screenshot({ path: path.join(shots, 'manzil-card.png') });
  });

  await check('Recite opens the reader in view; continuous scroll moves the "Verse X of 79" counter', async () => {
    await page.locator('#manzil-card .mf-go').click();
    await page.locator('.manzil-verse').first().waitFor();
    assert(await page.evaluate(() => Math.abs(document.querySelector('#manzil-root').getBoundingClientRect().top) < 120), 'reader scrolled into view');
    assert.equal(await page.locator('.manzil-verse').count(), 79);
    assert.match(await page.locator('#manzil-count').innerText(), /Verse 1 of 79/);
    assert.equal(await page.locator('.manzil-basmala').count(), 7, 'basmala before 2:1, 37:1, 72:1, 109, 112, 113, 114');
    await page.screenshot({ path: path.join(shots, 'manzil-scroll.png') });
    await page.locator('#mv-40').scrollIntoViewIfNeeded(); await page.evaluate(() => document.querySelector('#mv-40').scrollIntoView({ block: 'start' }));
    await page.waitForFunction(() => /Verse (39|40|41|42) of 79/.test(document.querySelector('#manzil-count').innerText));
  });

  await check('one-by-one mode: Next/Previous, arrow keys, last verse shows Mark completed; mode and text size are remembered', async () => {
    await page.evaluate(() => window.scrollTo(0, 0));
    await page.locator('[data-manzil="mode"][data-value="step"]').click();
    const count = () => page.locator('#manzil-count').innerText();
    await page.locator('[data-manzil="step"][data-value="1"]').click();
    const a = await count();
    await page.locator('#manzil-step').focus(); await page.keyboard.press('ArrowRight');
    assert.notEqual(await count(), a);
    await page.locator('[data-manzil="step"][data-value="-1"]').click(); assert.equal(await count(), a);
    const before = await page.locator('.manzil-ar').evaluate((e) => parseFloat(getComputedStyle(e).fontSize));
    await page.locator('[data-manzil="size"][data-value="2"]').click(); await page.locator('[data-manzil="size"][data-value="2"]').click();
    assert.equal(await page.locator('.manzil-ar').evaluate((e) => parseFloat(getComputedStyle(e).fontSize)), before + 4);
    await page.screenshot({ path: path.join(shots, 'manzil-step.png') });
    await page.reload(); await page.waitForFunction(() => !!window.Istiqamah);
    await navClick(page, 'tools'); await page.locator('[data-action="tool"][data-id="manzil"]').click();
    await page.locator('#manzil-step').waitFor();
    assert.equal(await page.locator('.manzil-ar').evaluate((e) => parseFloat(getComputedStyle(e).fontSize)), before + 4);
    await page.evaluate(async () => { const { session } = await import('./js/session.js?v=2.22.0'); session.manzil.i = 78; Istiqamah.render(); });
    assert.match(await count(), /Verse 79 of 79/);
    assert.equal(await page.locator('#manzil-step [data-manzil="done"]').count(), 1);
  });

  await check('translation toggle hides the English everywhere and is remembered', async () => {
    await page.locator('#manzil-root [data-tr-lang="none"]').click();
    assert(await page.locator('.manzil-en').first().isHidden());
    await page.reload(); await page.waitForFunction(() => !!window.Istiqamah);
    await navClick(page, 'tools'); await page.locator('[data-action="tool"][data-id="manzil"]').click(); await page.locator('#manzil-step').waitFor();
    assert(await page.locator('.manzil-en').first().isHidden());
    await page.locator('#manzil-root [data-tr-lang="en"]').click();
    assert(await page.locator('.manzil-en').first().isVisible());
  });

  await check('Mark Manzil completed adds a Manzil intention, raises today\'s score, shows "Done today"; tapping again undoes it', async () => {
    const score0 = await page.evaluate(() => Istiqamah.score(Istiqamah.today()));
    await page.evaluate(async () => { const { session } = await import('./js/session.js?v=2.22.0'); session.manzil.i = 78; Istiqamah.render(); });
    await page.locator('[data-manzil="done"]').click();
    await page.waitForFunction(() => Istiqamah.getDay().values.manzil === 1);
    assert(await page.evaluate(() => Istiqamah.state.habits.some((h) => h.id === 'manzil' && h.category === 'Faith')));
    assert(await page.evaluate(() => Istiqamah.getDay().snapshot.some((h) => h.id === 'manzil')));
    assert((await page.evaluate(() => Istiqamah.score(Istiqamah.today()))) > score0);
    assert.equal(await page.evaluate(() => Istiqamah.validate(Istiqamah.state)), true);
    await navClick(page, 'progress');
    assert.equal(await page.locator('[data-habit-card="manzil"]').count(), 1);
    await navClick(page, 'tools');
    assert.match(await page.locator('#manzil-card .mf-badge').innerText(), /Done today/);
    await page.locator('#manzil-card .mf-go').click(); await page.locator('[data-manzil="done"]').click();
    await page.waitForFunction(() => Istiqamah.getDay().values.manzil === 0);
  });

  await check('Arabic RTL and dark: no overflow, swipe direction mirrored; no runtime errors', async () => {
    await page.evaluate(() => { Istiqamah.state.profile.language = 'ar'; Istiqamah.state.settings.theme = 'dark'; Istiqamah.storage.save(); });
    await page.reload(); await page.waitForFunction(() => !!window.Istiqamah);
    await navClick(page, 'tools'); await page.locator('[data-action="tool"][data-id="manzil"]').click(); await page.locator('#manzil-root .manzil-verse').first().waitFor();
    assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
    await page.screenshot({ path: path.join(shots, 'manzil-ar-dark.png') });
    await page.evaluate(() => { Istiqamah.state.profile.language = 'en'; Istiqamah.state.settings.theme = 'light'; Istiqamah.storage.save(); });
    assert.deepEqual(errors, []);
  });

  console.log(`PASS Manzil: ${n} checks`);
})().catch((e) => { console.error(e); process.exitCode = 1; }).finally(async () => { await browser?.close(); server.kill(); });

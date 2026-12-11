'use strict';
// 2.15.0 redesign: onboarding skills, header cards, greeting, mood orbs, full-width intentions,
// time-aware daily dhikr, Daily Toolkit with seasonal Ramadan, toolkit cards, tagline and icons.
const { navClick } = require('./nav-helper.cjs');
const { chromium } = require('playwright'), assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path'), { spawn } = require('node:child_process');
const base = 'http://127.0.0.1:8783', server = spawn('python3', ['-m', 'http.server', '8783', '--bind', '127.0.0.1'], { stdio: 'ignore' });
const shots = path.resolve('docs/screenshots/release-2.19.0');
let browser, n = 0;
const check = async (name, fn) => { await fn(); console.log(`PASS Redesign ${++n}: ${name}`); };

(async () => {
  for (let i = 0; i < 50; i++) { try { if ((await fetch(base)).ok) break; } catch {} await new Promise((r) => setTimeout(r, 100)); }
  browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined, headless: true, args: ['--no-sandbox'] });
  fs.mkdirSync(shots, { recursive: true });
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, timezoneId: 'Asia/Dubai' });
  await context.route((u) => !u.href.startsWith('http://127.0.0.1'), (r) => r.abort());
  await context.addInitScript(() => localStorage.setItem('istiqamah.releaseSeen.2.19.0', 'seen'));
  const page = await context.newPage(), errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.clock.install({ time: new Date('2026-12-11T09:46:00+04:00') });
  await page.goto(base); await page.waitForFunction(() => !!window.Istiqamah);
  const skip = async () => { if (await page.locator('[data-action="ramadan-setup-skip"]').isVisible()) await page.locator('[data-action="ramadan-setup-skip"]').click(); };

  await check('onboarding: name, city and skills to grow (presets + custom) become real Skills', async () => {
    await page.locator('[data-draft="name"]').fill('Riyad');
    await page.locator('[data-draft="city"]').fill('Dubai'); await page.locator('[data-draft="city"]').blur();
    await page.locator('[data-action="wizard-next"]').click();
    const picker = page.locator('.skills-pick'); await picker.waitFor();
    await picker.locator('[data-action="skill-pick"][data-id="Quran Recitation"]').click();
    await page.locator('#skill-custom').fill('Public speaking'); await page.locator('[data-action="skill-custom"]').click();
    assert.equal(await page.locator('[data-action="skill-pick"][aria-pressed="true"]').count(), 2);
    await page.locator('#wizard').screenshot({ path: path.join(shots, 'onboarding-skills.png') });
    await page.locator('[data-action="wizard-next"]').click(); await page.locator('[data-action="wizard-next"]').click();
    await page.locator('[data-action="finish-wizard"]').click(); await skip();
    const names = await page.evaluate(() => (Istiqamah.state.settings.skills?.items || Istiqamah.state.skills?.items || []).map((s) => s.name));
    assert.deepEqual(names, ['Quran Recitation', 'Public speaking']);
    assert(await page.evaluate(() => Istiqamah.state.habits.some((h) => h.id.startsWith('skill-'))));
  });

  await check('header: "Assalamu Alaikum, Riyad"; date card, location card and stats are the same width; location card opens prayer times', async () => {
    assert.equal((await page.locator('.dash-hero h1').innerText()).replace(/\s+/g, ' ').trim(), 'Assalamu Alaikum, Riyad');
    const w = await page.$$eval('.dash-hero .date-card, .dash-hero .loc-card, .dash-hero .sky-stats', (els) => els.map((e) => Math.round(e.getBoundingClientRect().width)));
    assert.equal(w.length, 3); assert(w.every((x) => x === w[0]), w.join(','));
    assert((await page.locator('.dash-hero .loc-card').boundingBox()).height >= 64);
    assert.equal(await page.locator('.date-card .date-icon use').getAttribute('href'), '#i-calendar');
    await page.locator('.dash-hero').screenshot({ path: path.join(shots, 'header.png') });
    await page.locator('.dash-hero .loc-card').click();
    await page.locator('#prayer-times-card').waitFor();
    await navClick(page, 'today');
  });

  await check('intentions: every card is full width; mood orbs reveal their label when chosen', async () => {
    const w = await page.$$eval('#intentions .habit-card', (els) => els.map((e) => Math.round(e.getBoundingClientRect().width)));
    assert(w.length >= 3 && w.every((x) => x === w[0]), w.join(','));
    const orbs = page.locator('.mood-orbs .mood-orb');
    assert.equal(await orbs.count(), 5);
    assert.deepEqual(await orbs.evaluateAll((b) => b.map((x) => x.getAttribute('aria-label'))), ['Heavy', 'Low', 'Steady', 'Calm', 'Grateful']);
    assert.equal(await page.locator('.mood-orbs').innerText().then((t) => /[😔😕😐🙂😊]/u.test(t)), false, 'no emoji');
    await orbs.nth(3).click();
    await page.waitForFunction(() => document.querySelectorAll('.mood-orb')[3].classList.contains('selected'));
    assert.equal(await page.locator('.mood-orb.selected .orb-label').evaluate((el) => getComputedStyle(el).opacity), '1');
    assert.equal(await page.evaluate(() => Istiqamah.getDay().mood), 4);
    await page.locator('.checkin-card').screenshot({ path: path.join(shots, 'mood-orbs.png') });
  });

  await check('daily dhikr follows the time: morning adhkar at 09:46, evening adhkar after Asr', async () => {
    await page.locator('[data-dash="reminder"][data-id="adhkar"]').click();
    const badge = await page.locator('#daily-dhikr-today .dd-badge').innerText();
    assert.match(badge, /Morning/);
    const r = await page.evaluate(async () => {
      const m = await import('./js/ui/daily-dhikr.js?v=2.19.0');
      return [m.dhikrPeriod(Date.parse('2026-12-11T09:46:00+04:00'), '2026-12-11'), m.dhikrPeriod(Date.parse('2026-12-11T16:00:00+04:00'), '2026-12-11'), m.dhikrPeriod(Date.parse('2026-12-11T02:00:00+04:00'), '2026-12-11'), m.dailyDhikr('2026-12-11', Date.parse('2026-12-11T16:00:00+04:00')).category];
    });
    assert.deepEqual(r, ['morning', 'evening', 'evening', 'tarefe-evening']);
  });

  await check('Daily Toolkit on Today: icon cards for every daily tool; Ramadan only in season (and 3 days before)', async () => {
    const ids = await page.$$eval('#daily-toolkit .tool-tile', (els) => els.map((e) => e.dataset.id));
    assert.deepEqual(ids, ['tasbih', 'qibla', 'prayers', 'duas', 'calendar', 'skills', 'hifz', 'fasting', 'wealth', 'library', 'words']);
    assert(await page.$$eval('#daily-toolkit .tool-icon use', (u) => u.every((x) => document.querySelector(x.getAttribute('href')))));
    const season = await page.evaluate(async () => { const m = await import('./js/ui/toolkit.js?v=2.19.0'); const { hijri } = await import('./js/faith.js?v=2.19.0'); const { offsetDay } = await import('./js/dates.js?v=2.19.0'); let k = '2027-01-15'; while (hijri(k).month !== 9) k = offsetDay(k, 1); return [m.ramadanSeason(offsetDay(k, -3)), m.ramadanSeason(offsetDay(k, -4)), m.ramadanSeason(k), m.ramadanSeason('2026-12-11')]; });
    assert.deepEqual(season, [true, false, true, false]);
    await page.locator('#daily-toolkit').screenshot({ path: path.join(shots, 'daily-toolkit.png') });
    await page.locator('#daily-toolkit [data-id="qibla"]').click();
    await page.waitForFunction(() => document.querySelector('[data-action="tool"][data-id="qibla"]')?.getAttribute('aria-pressed') === 'true');
  });

  await check('Toolkit page: icon bento cards (Ramadan kept last out of season); new tagline in header and footer', async () => {
    const tiles = page.locator('.tool-tabs .tool-tile');
    assert((await tiles.count()) >= 12);
    assert.equal(await tiles.last().getAttribute('data-id'), 'ramadan');
    assert.equal(await page.locator('.tool-tabs .tool-tile .tool-icon').count(), await tiles.count());
    assert.match(await page.locator('#main').innerText(), /Steadfast habits\. Prophetic rhythm\. Lasting transformation\./);
    assert.match(await page.locator('.footer').innerText(), /Transform your daily life through consistent, intentional deeds\./);
    await page.locator('.tool-tabs').screenshot({ path: path.join(shots, 'toolkit-cards.png') });
  });

  await check('navigation icons share one 1.5px stroke; the quick-tools button shows the 8-point star', async () => {
    const strokes = await page.$$eval('.dock .icon', (els) => els.map((e) => getComputedStyle(e).strokeWidth));
    assert(strokes.length >= 5 && strokes.every((s) => s === '1.5px'), strokes.join(','));
    assert.equal(await page.locator('.dock .fab use').getAttribute('href'), '#i-grid');
  });

  await check('Feeling card has a calm ambient light that stops with reduced motion; dark + Arabic hold at 390px; no errors', async () => {
    await navClick(page, 'today');
    assert.equal(await page.locator('#feeling-card .feel-aura i').count(), 3);
    assert.notEqual(await page.locator('#feeling-card .feel-aura i').first().evaluate((e) => getComputedStyle(e).animationName), 'none');
    await page.emulateMedia({ reducedMotion: 'reduce' });
    assert.equal(await page.locator('#feeling-card .feel-aura i').first().evaluate((e) => getComputedStyle(e).animationName), 'none');
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await page.evaluate(() => { Istiqamah.state.profile.language = 'ar'; Istiqamah.state.settings.theme = 'dark'; Istiqamah.storage.save(); });
    await page.reload(); await page.waitForFunction(() => !!window.Istiqamah); await skip();
    assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
    await page.screenshot({ path: path.join(shots, 'today-ar-dark.png') });
    await page.evaluate(() => { Istiqamah.state.profile.language = 'en'; Istiqamah.state.settings.theme = 'light'; Istiqamah.storage.save(); });
    assert.deepEqual(errors, []);
  });

  console.log(`PASS Redesign: ${n} checks`);
})().catch((e) => { console.error(e); process.exitCode = 1; }).finally(async () => { await browser?.close(); server.kill(); });

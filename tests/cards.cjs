'use strict';
// 2.40.0: Progress cards — the water glass, the sleep dial and the month cards.
const { chromium } = require('playwright'), assert = require('node:assert/strict'), { spawn } = require('node:child_process');
const base = 'http://127.0.0.1:8795', server = spawn('python3', ['-m', 'http.server', '8795', '--bind', '127.0.0.1'], { stdio: 'ignore' });
let browser, n = 0;
const check = async (name, fn) => { await fn(); console.log(`PASS Cards ${++n}: ${name}`); };
(async () => {
  for (let i = 0; i < 50; i++) { try { if ((await fetch(base)).ok) break; } catch {} await new Promise((r) => setTimeout(r, 100)); }
  browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined, headless: true, args: ['--no-sandbox'] });
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, timezoneId: 'Asia/Dubai', reducedMotion: 'reduce' });
  await context.route((u) => !u.href.startsWith('http://127.0.0.1'), (r) => r.abort());
  await context.addInitScript(() => localStorage.setItem('istiqamah.releaseSeen.2.44.0', 'seen'));
  const page = await context.newPage(), errors = []; page.on('pageerror', (e) => errors.push(e.message));
  await page.clock.setFixedTime(new Date('2026-12-23T16:20:00+04:00'));
  const load = async () => { await page.goto(base); await page.waitForFunction(() => !!window.Istiqamah); };
  const open = async () => { await page.locator('.dock [data-id="progress"]').click(); await page.locator('.month-cards').waitFor(); };
  const val = (id) => page.evaluate((id) => JSON.parse(localStorage.getItem('istiqamah.v1')).days['2026-12-23'].values[id] || 0, id);
  await load(); await page.locator('[data-action="skip-wizard"]').click(); await page.locator('[data-action="finish-wizard"]').click();
  // Three weeks of records: Quran done except on the 5th; all prayers only on even days.
  assert.equal(await page.evaluate(() => {
    const s = Istiqamah.state; s.settings.startedOn = '2026-12-03';
    s.habits.push({ ...s.habits.find((h) => h.id === 'water'), id: 'sleep', label: 'Sleep hours', unit: 'hours', target: 8 });
    const snapshot = s.habits.map((h) => ({ ...h }));
    for (let i = 3; i <= 23; i++) { const values = {}; if (i < 23) for (const h of snapshot) if (h.id.startsWith('prayer-') ? i % 2 === 0 || h.id === 'prayer-Fajr' : h.id !== 'quran' || i !== 5) values[h.id] = h.target;
      s.days['2026-12-' + String(i).padStart(2, '0')] = { values, mood: 0, stress: 0, journal: {}, adhkar: {}, fasted: false, pauseFaith: false, snapshot, kids: {} }; }
    return Istiqamah.storage.save();
  }), true);
  await load(); await open();

  await check('water: each tap adds one glass, cells and level follow, undo and full', async () => {
    const w = page.locator('#water-glass'), level = () => w.locator('.wg-glass').getAttribute('data-level');
    assert.equal(await level(), '0'); assert.equal(await w.locator('.wg-undo').count(), 0);
    await w.locator('.wg-add').click(); await w.locator('.wg-add').click();
    assert.equal(await val('water'), 2); assert.equal(await level(), '25'); assert.equal(await w.locator('.wg-cells .on').count(), 2);
    await w.locator('.wg-undo').click(); assert.equal(await val('water'), 1);
    for (let i = 1; i < 8; i++) await w.locator('.wg-add').click();
    assert.equal(await val('water'), 8); assert.equal(await level(), '100'); assert.equal(await w.locator('.wg-add').isDisabled(), true);
  });
  await check('sleep: first tap is seven hours, buttons step by 30 minutes, dragging and keyboard save', async () => {
    const s = page.locator('#sleep-dial');
    await s.locator('[data-sleep="0.5"]').click(); assert.equal(await val('sleep'), 7);
    await s.locator('[data-sleep="0.5"]').click(); assert.equal(await val('sleep'), 7.5);
    assert.equal(await s.locator('.sd-num bdi').innerText(), '7:30');
    assert(await page.locator('.body-cards').evaluate((e) => e.scrollLeft > 100), 'the row stays on the dial');
    await s.locator('.sd-range').focus(); await page.keyboard.press('ArrowRight');
    assert.equal(await val('sleep'), 8); assert.equal(await s.locator('.sd-num bdi').innerText(), '8:00');
    const b = await s.locator('.sd-range').boundingBox(); await page.mouse.click(b.x + b.width / 2, b.y + b.height / 2);
    assert.equal(await val('sleep'), 6);
  });
  await check('month cards: counts, dots and today match the records', async () => {
    const q = page.locator('[data-month-card="quran"]'), p = page.locator('[data-month-card="prayers"]');
    assert.match(await q.innerText(), /19 of 21 days/); assert.equal(await q.locator('.mc-dots .on').count(), 19);
    assert.equal(await q.locator('.mc-dots i').count(), 31); assert.equal(await q.locator('.mc-dots .off').count(), 10);
    assert.match(await p.innerText(), /10 of 21 days/); assert.equal(await p.locator('.mc-dots .half').count(), 10);
  });
  await check('"I did it today" marks the habit, can be undone, and the row stays in place', async () => {
    const q = page.locator('[data-month-card="quran"]'), row = page.locator('.month-cards');
    await q.scrollIntoViewIfNeeded(); await row.evaluate((e) => { e.scrollLeft = 340; }); await page.waitForTimeout(150);
    const before = await row.evaluate((e) => e.scrollLeft); assert(before > 100);
    await q.locator('.btn').click(); assert(await val('quran') > 0); assert.match(await q.innerText(), /20 of 21 days[\s\S]*Done today/);
    await page.waitForTimeout(100); assert.equal(await row.evaluate((e) => e.scrollLeft), before);
    await q.locator('.btn').click(); assert.equal(await val('quran'), 0);
  });
  await check('a past month shows its days without buttons for today', async () => {
    await page.locator('#month-picker').fill('2026-11'); await page.locator('#month-picker').dispatchEvent('change');
    await page.locator('[data-month-card="quran"] .mc-dots i:nth-child(30)').waitFor({ state: 'attached' });
    assert.equal(await page.locator('.month-card .btn').count(), 0);
    await page.locator('#month-picker').fill('2026-12'); await page.locator('#month-picker').dispatchEvent('change');
  });
  await check('nine languages at 320px: nothing cut off, digits in the right order', async () => {
    await page.setViewportSize({ width: 320, height: 700 });
    for (const language of ['en', 'ar', 'ur', 'ml', 'hi', 'ta', 'bn', 'id', 'tr']) {
      await page.evaluate((l) => { Istiqamah.state.profile.language = l; Istiqamah.storage.save(); }, language); await load(); await open();
      const bad = await page.evaluate(() => [...document.querySelectorAll('#water-glass *, .statgrid *')].filter((e) => !e.closest('.wg-glass, .roll') && e.getBoundingClientRect().width && (e.getBoundingClientRect().right > innerWidth || e.getBoundingClientRect().left < 0)).map((e) => e.className));
      assert.deepEqual(bad, [], language); assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), 320, language);
      assert(await page.locator('.statgrid .roll').first().evaluate((r) => { const x = [...r.querySelectorAll('.roll-col')].map((c) => c.getBoundingClientRect().left); return x.every((v, i) => !i || v > x[i - 1]); }), language);
    }
  });
  await check('with motion on, the water moves', async () => {
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    const wave = await page.locator('#water-glass .wave').first().evaluate((e) => { const c = getComputedStyle(e); return [c.animationName, c.animationTimingFunction]; });
    assert.deepEqual(wave, ['wave', 'ease-in-out']);
  });
  assert.deepEqual(errors, []);
})().catch((e) => { console.error(e); process.exitCode = 1; }).finally(async () => { await browser?.close(); server.kill(); });

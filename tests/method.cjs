'use strict';
// 2.38.0: the calculation method suggestion — asks first, keeps or changes, offline country lookup.
const { chromium } = require('playwright'), assert = require('node:assert/strict'), { spawn } = require('node:child_process');
const base = 'http://127.0.0.1:8794', server = spawn('python3', ['-m', 'http.server', '8794', '--bind', '127.0.0.1'], { stdio: 'ignore' });
let browser, n = 0;
const check = async (name, fn) => { await fn(); console.log(`PASS Method ${++n}: ${name}`); };
(async () => {
  for (let i = 0; i < 50; i++) { try { if ((await fetch(base)).ok) break; } catch {} await new Promise((r) => setTimeout(r, 100)); }
  browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined, headless: true, args: ['--no-sandbox'] });
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, timezoneId: 'Asia/Dubai', reducedMotion: 'reduce', permissions: ['geolocation'], geolocation: { latitude: 24.2075, longitude: 55.7447 } });
  const outside = [];
  await context.route((u) => !u.href.startsWith('http://127.0.0.1'), (r) => { outside.push(r.request().url()); r.abort(); });
  await context.addInitScript(() => localStorage.setItem('istiqamah.releaseSeen.2.43.0', 'seen'));
  const page = await context.newPage(), errors = []; page.on('pageerror', (e) => errors.push(e.message));
  await page.clock.setFixedTime(new Date('2026-12-24T09:00:00+04:00'));
  const load = async () => { await page.goto(base); await page.waitForFunction(() => !!window.Istiqamah); };
  const method = () => page.evaluate(() => JSON.parse(localStorage.getItem('istiqamah.v1')).profile.method);
  const setProfile = async (o) => { await page.evaluate((o) => { Object.assign(Istiqamah.state.profile, o); Istiqamah.storage.save(); localStorage.removeItem('istiqamah.methodKept'); }, o); await load(); };
  const openSettings = async () => { await page.locator('.dock [data-id="settings"]').click(); await page.locator('details[data-panel="prayer-times"] > summary').click(); };
  await load();

  await check('setup: "Use my location" fills in the UAE method', async () => {
    await page.locator('[data-action="geolocate"]').click();
    await page.waitForFunction(async () => (await import('./js/session.js?v=2.43.0')).session.draft?.method === 'Dubai');
    await page.locator('[data-action="skip-wizard"]').click(); await page.locator('[data-action="finish-wizard"]').click();
  });
  await check('an earlier location with another method gets a quiet line, not a pop-up', async () => {
    await setProfile({ lat: 24.2075, lon: 55.7447, tz: 'Asia/Dubai', method: 'MuslimWorldLeague' });
    assert.equal(await page.locator('#modal[open]').count(), 0);
    await openSettings();
    await page.locator('#prayer-settings [data-method="compare"]').waitFor();
    assert.equal(await method(), 'MuslimWorldLeague');
  });
  await check('"Use my location" shows both times and changes nothing by itself', async () => {
    await page.locator('[data-action="settings-geolocate"]').click();
    await page.locator('#method-compare').waitFor();
    const rows = await page.locator('.mc-table tbody tr').allInnerTexts();
    assert.deepEqual(rows.map((r) => r.split(/\t|\n/).map((x) => x.trim()).filter(Boolean)), [
      ['Fajr', '5:36 am', '5:35 am'], ['Dhuhr', '12:18 pm', '12:20 pm'], ['Asr', '3:16 pm', '3:19 pm'], ['Maghrib', '5:36 pm', '5:39 pm'], ['Isha', '6:52 pm', '6:58 pm']]);
    assert.match(await page.locator('.mc-place').innerText(), /United Arab Emirates/);
    assert.equal(await method(), 'MuslimWorldLeague');
    if (process.env.SHOT) await page.screenshot({ path: process.env.SHOT });
  });
  await check('"Keep my times" keeps them and hides the line', async () => {
    await page.locator('[data-method="keep"]').click();
    assert.equal(await method(), 'MuslimWorldLeague');
    await load(); await openSettings(); await page.waitForTimeout(300);
    assert.equal(await page.locator('[data-method="compare"]').count(), 0);
  });
  await check('"Use these times" saves the method and updates the times', async () => {
    await page.locator('[data-action="settings-geolocate"]').click();
    await page.locator('[data-method="use"]').click();
    assert.equal(await method(), 'Dubai');
    assert.equal(await page.evaluate(() => Istiqamah.prayerService.format(Istiqamah.prayerService.calculate('2026-12-24')[4].date)), '6:58 pm');
    await page.locator('[data-action="settings-geolocate"]').click(); await page.waitForTimeout(400);
    assert.equal(await page.locator('#method-compare').count() && await page.locator('#modal[open]').count(), 0);
  });
  await check('other countries: right method, border and unlisted places', async () => {
    for (const [lat, lon, code, want] of [[11.2588, 75.7804, 'IN', 'Karachi'], [21.4225, 39.8262, 'SA', 'UmmAlQura'], [43.6532, -79.3832, 'CA', 'NorthAmerica'], [23.588, 58.3829, 'OM', null], [51.5074, -0.1278, 'GB', null], [0, -30, undefined, null]]) {
      const r = await page.evaluate(async ([lat, lon]) => {
        const places = await import('./js/places.js?v=2.43.0'), m = await import('./js/ui/method.js?v=2.43.0');
        await places.resolvePlace(lat, lon);
        return { code: places.cachedCountry(lat, lon), method: m.suggestion({ lat, lon, method: 'MuslimWorldLeague' })?.method || null };
      }, [lat, lon]);
      assert.deepEqual([r.code, r.method], [code, want]);
    }
  });
  await check('every language fits a small screen, light and dark', async () => {
    await page.setViewportSize({ width: 320, height: 640 });
    for (const [i, language] of ['en', 'ar', 'ur', 'ml', 'hi', 'ta', 'bn', 'id', 'tr'].entries()) {
      await setProfile({ lat: 24.2075, lon: 55.7447, method: 'MuslimWorldLeague', language });
      await page.evaluate((d) => { document.documentElement.dataset.theme = d ? 'dark' : 'light'; }, i % 2);
      await openSettings(); await page.locator('#prayer-settings [data-method="compare"]').click();
      const box = await page.evaluate(() => { const d = document.querySelector('#modal'); return { over: d.scrollWidth - d.clientWidth, off: [...d.querySelectorAll('.btn,td,th')].filter((e) => { const r = e.getBoundingClientRect(); return r.left < 0 || r.right > innerWidth; }).length, small: [...d.querySelectorAll('.btn')].filter((e) => e.getBoundingClientRect().height < 44).length }; });
      assert.deepEqual(box, { over: 0, off: 0, small: 0 }, language);
      if (language === 'ml' && process.env.SHOT) { await page.setViewportSize({ width: 390, height: 844 }); await page.screenshot({ path: process.env.SHOT.replace('.png', '-ml.png') }); await page.setViewportSize({ width: 320, height: 640 }); }
    }
  });
  await check('Settings: the card on top names the place, method and Asr rule, and every row is still there', async () => {
    const PANELS = ['personal', 'habits', 'prayer-times', 'reminders', 'ramadan', 'language', 'theme', 'time-format', 'privacy', 'calendar', 'library', 'downloads', 'install', 'about'];
    for (const language of ['ar', 'ml', 'ta', 'en']) {
      await setProfile({ lat: 24.2075, lon: 55.7447, city: 'Al Ain', method: 'Dubai', madhab: 'Hanafi', language });
      await page.locator('.dock [data-id="settings"]').click(); await page.locator('#settings-prayer-card').waitFor();
      assert.deepEqual(await page.locator('.settings-groups details[data-panel]').evaluateAll((d) => d.map((x) => x.dataset.panel)), PANELS, language);
      const fit = await page.evaluate(() => { const c = document.querySelector('#settings-prayer-card').getBoundingClientRect(), box = document.querySelector('#settings-prayer-card .now-set-text').getBoundingClientRect();
        return { wide: document.documentElement.scrollWidth - innerWidth, inside: box.top >= c.top + 120 && box.bottom <= c.bottom, cut: [...document.querySelectorAll('.settings-menu summary .sg-text *')].filter((e) => e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).display !== 'inline').length }; });
      assert.deepEqual(fit, { wide: 0, inside: true, cut: 0 }, language);
    }
    assert.match(await page.locator('#settings-prayer-card').innerText(), /Al Ain[\s\S]*Dubai \(UAE\)[\s\S]*Asr: Hanafi/);
    await page.locator('[data-settings-open="prayer-times"]').click();
    assert.equal(await page.locator('#prayer-settings [data-profile="method"]').isVisible(), true);
    await page.locator('[data-profile="madhab"]').selectOption('Shafi');
    await page.waitForFunction(() => /Asr: Standard/.test(document.querySelector('#settings-prayer-card').innerText));
    await page.locator('[data-panel="theme"] > summary').click(); await page.locator('#theme-select').selectOption('dark');
    await page.waitForFunction(() => document.documentElement.dataset.theme === 'dark' && /Dark/.test(document.querySelector('[data-panel="theme"] > summary').innerText));
    await setProfile({ lat: '', lon: '', city: '' }); await page.locator('.dock [data-id="settings"]').click();
    assert.match(await page.locator('#settings-prayer-card').innerText(), /Set your location/);
  });
  await check('nothing was sent online', async () => { assert.deepEqual(outside, []); });
  assert.deepEqual(errors, []);
})().catch((e) => { console.error(e); process.exitCode = 1; }).finally(async () => { await browser?.close(); server.kill(); });

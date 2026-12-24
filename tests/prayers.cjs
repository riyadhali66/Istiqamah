'use strict';
// 2.14.0: iqama offsets, sunrise, prayer check-in / sunrise / Friday salawat reminders,
// the Friday salawat card, the remembered translation language and the At-Tarefe sets.
const { navClick } = require('./nav-helper.cjs');
const { chromium } = require('playwright'), assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path'), { spawn } = require('node:child_process');
const base = 'http://127.0.0.1:8782', server = spawn('python3', ['-m', 'http.server', '8782', '--bind', '127.0.0.1'], { stdio: 'ignore' });
const shots = path.resolve('docs/screenshots/release-2.21.1');
let browser, n = 0;
const check = async (name, fn) => { await fn(); console.log(`PASS Prayers ${++n}: ${name}`); };

(async () => {
  for (let i = 0; i < 50; i++) { try { if ((await fetch(base)).ok) break; } catch {} await new Promise((r) => setTimeout(r, 100)); }
  browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined, headless: true, args: ['--no-sandbox'] });
  fs.mkdirSync(shots, { recursive: true });
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, timezoneId: 'Asia/Dubai' });
  await context.route((u) => !u.href.startsWith('http://127.0.0.1'), (r) => r.abort());
  await context.addInitScript(() => localStorage.setItem('istiqamah.releaseSeen.2.41.0', 'seen'));
  const page = await context.newPage(), errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  // Friday 11 December 2026, 07:30 in Dubai.
  await page.clock.install({ time: new Date('2026-12-11T07:30:00+04:00') });
  await page.goto(base); await page.waitForFunction(() => !!window.Istiqamah);
  await page.locator('[data-draft="city"]').fill('Dubai'); await page.locator('[data-draft="city"]').blur();
  await page.locator('[data-action="skip-wizard"]').click(); await page.locator('[data-action="finish-wizard"]').click();
  const skip = async () => { if (await page.locator('[data-action="ramadan-setup-skip"]').isVisible()) await page.locator('[data-action="ramadan-setup-skip"]').click(); };
  await skip();

  await check('Prayers: every prayer shows adhan and iqama (default offsets 20/15/15/5/15) and sunrise ends Fajr', async () => {
    const r = await page.evaluate(async () => {
      const { prayerService } = await import('./js/prayer.js?v=2.41.0');
      const key = '2026-12-11', list = prayerService.calculate(key), sr = prayerService.sunrise(key);
      return { times: list.map((p) => [p.name, prayerService.format(p.date), prayerService.format(new Date(+p.date + { Fajr: 20, Dhuhr: 15, Asr: 15, Maghrib: 5, Isha: 15 }[p.name] * 60000))]), sunrise: prayerService.format(sr), fajrBefore: +list[0].date < +sr && +sr < +list[1].date };
    });
    assert(r.fajrBefore);
    await page.locator(".hero-all").click();
    for (const [name, adhan, iqama] of r.times) {
      const chip = page.locator('#prayer-checks .prayer-chip', { hasText: name });
      assert.equal((await chip.locator('time').innerText()).trim(), adhan);
      assert.equal((await chip.locator('.chip-iqama').innerText()).replace('Iqama', '').trim(), iqama);
    }
    assert.equal((await page.locator('#prayer-checks .sunrise-line time').innerText()).trim(), r.sunrise);
    await page.locator('#prayer-checks').screenshot({ path: path.join(shots, 'prayers-iqama-sunrise.png') });
  });

  await check('Prayers page: editable iqama offsets, sunrise row, reminders off by default; bad values refused', async () => {
    await navClick(page, 'tools'); await page.locator('[data-action="tool"][data-id="prayers"]').click();
    const card = page.locator('#prayer-times-card'); await card.waitFor();
    assert.equal(await card.locator('.sunrise-row').count(), 1);
    assert.equal(await card.locator('#iqama-Fajr').inputValue(), '20');
    assert.equal(await card.locator('[data-field="checkin"]').isChecked(), false);
    assert.equal(await card.locator('[data-field="sunrise"]').isChecked(), false);
    assert.equal(await card.locator('[data-field="salawat"]').isChecked(), true);
    await card.locator('#iqama-Dhuhr').fill('25'); await card.locator('#iqama-Dhuhr').blur();
    await page.waitForFunction(() => Istiqamah.state.faith.iqama?.Dhuhr === 25);
    assert.equal(await page.evaluate(async () => (await import('./js/faith.js?v=2.41.0')).setIqama('Asr', 120)), false);
    assert.equal(await page.evaluate(async () => (await import('./js/faith-model.js?v=2.41.0')).validFaith({ ...Istiqamah.state.faith, iqama: { Fajr: -1, Dhuhr: 1, Asr: 1, Maghrib: 1, Isha: 1 } })), false);
    const old = await page.evaluate(async () => { const m = await import('./js/faith-model.js?v=2.41.0'); const f = structuredClone(Istiqamah.state.faith); delete f.iqama; f.reminders = { jumuah: true, dhulHijjah: true }; return m.validFaith(f); });
    assert.equal(old, true, '2.13 saved data without iqama is still valid');
    await card.screenshot({ path: path.join(shots, 'prayer-times-card.png') });
  });

  await check('Android reminders: check-in 20 min after iqama, sunrise warning 15 min before, Friday salawat 30 min after sunrise', async () => {
    await page.locator('#prayer-times-card [data-field="checkin"]').check();
    await page.locator('#prayer-times-card [data-field="sunrise"]').check();
    const r = await page.evaluate(async () => {
      const { faithProviders } = await import('./js/faith.js?v=2.41.0');
      const { prayerService } = await import('./js/prayer.js?v=2.41.0');
      const { buildNotifications, nativeDefaults } = await import('./js/native-model.js?v=2.41.0');
      const { offsetDay } = await import('./js/dates.js?v=2.41.0');
      const { zonedDate } = await import('./js/schedule.js?v=2.41.0');
      const { t } = await import('./js/i18n.js?v=2.41.0');
      const key = '2026-12-11', providers = faithProviders({ timeOnDate: zonedDate });
      const items = providers.flatMap((p) => p(key));
      const list = prayerService.calculate(key), sr = prayerService.sunrise(key), iq = Istiqamah.state.faith.iqama;
      const prefs = { ...nativeDefaults(), enabled: true };
      const built = buildNotifications({ prefs, start: '2026-12-11', now: Date.parse('2026-12-11T00:00:00+04:00'), offsetDay, calculate: (k) => prayerService.calculate(k), timeOnDate: zonedDate, preparation: () => [], t, providers });
      return {
        slots: items.map((i) => i.slot).sort((a, b) => a - b),
        checkin: items.filter((i) => i.slot >= 40 && i.slot <= 44).map((i) => [i.slot, +i.date - (+list[i.slot - 40].date + iq[list[i.slot - 40].name] * 60000)]),
        sunrise: items.find((i) => i.slot === 45) && [+sr - +items.find((i) => i.slot === 45).date, items.find((i) => i.slot === 45).body, prayerService.format(sr)],
        salawat: items.find((i) => i.slot === 34) && [+items.find((i) => i.slot === 34).date - +sr, items.find((i) => i.slot === 34).body],
        thursday: providers.flatMap((p) => p('2026-12-10')).some((i) => i.slot === 34),
        builtBodies: built.filter((n) => n.title.startsWith('Prayer completed?')).length,
        uniqueIds: new Set(built.map((n) => n.id)).size === built.length,
      };
    });
    for (const s of [34, 40, 41, 42, 43, 44, 45]) assert(r.slots.includes(s), `slot ${s}`);
    for (const [, diff] of r.checkin) assert.equal(diff, 20 * 60000);
    assert.equal(r.sunrise[0], 15 * 60000); assert(r.sunrise[1].endsWith(r.sunrise[2]));
    assert.equal(r.salawat[0], 30 * 60000); assert.match(r.salawat[1], /blessings upon Prophet Muhammad ﷺ/);
    assert.equal(r.thursday, false, 'salawat reminder only on Fridays');
    assert(r.builtBodies >= 5 && r.uniqueIds);
  });

  await check('Friday salawat card on Worship; Mark done ticks the Jumu\'ah checklist item too; not on other days', async () => {
    await navClick(page, 'tools');
    const card = page.locator('#salawat-card'); await card.waitFor();
    assert.match(await card.innerText(), /Don't forget to send blessings upon Prophet Muhammad ﷺ today\./);
    await card.screenshot({ path: path.join(shots, 'friday-salawat.png') });
    await card.locator('input[data-field="salawat"]').check();
    await page.waitForFunction(() => Istiqamah.getDay('2026-12-11').jumuah?.salawat === true);
    assert(await page.locator('#jumuah-card input[data-field="salawat"]').isChecked());
    const notFriday = await page.evaluate(async () => { const { session } = await import('./js/session.js?v=2.41.0'); const { fridaySalawatCard } = await import('./js/ui/faith.js?v=2.41.0'); const { prayerService } = await import('./js/prayer.js?v=2.41.0'); void prayerService; const real = Date.now; session.selectedDate = '2026-12-10'; const html = fridaySalawatCard(); session.selectedDate = '2026-12-11'; return html; });
    assert.equal(notFriday, '');
  });

  // 2.32.0: Tamil, Bengali, Indonesian and Turkish were rejected by the storage check, so nothing was saved.
  await check('every app language saves and survives reload', async () => {
    const before = await page.evaluate(() => Istiqamah.state.profile.language);
    for (const lang of ['ar', 'ur', 'ml', 'hi', 'ta', 'bn', 'id', 'tr', 'en']) {
      assert.equal(await page.evaluate((l) => { Istiqamah.state.profile.language = l; return Istiqamah.storage.save(); }, lang), true, lang);
      await page.reload(); await page.waitForFunction(() => !!window.Istiqamah);
      assert.equal(await page.evaluate(() => Istiqamah.state.profile.language), lang);
    }
    assert.equal(before, 'en');
  });

  await check('translation language: English by default, provided languages appear, Arabic-only preference survives reload, and legacy off is respected', async () => {
    await page.evaluate(() => localStorage.removeItem('istiqamah.adhkarLang'));
    await navClick(page, 'reflections');
    const pill = page.locator('.tr-pill:has([data-tr-lang])').first(); await pill.waitFor();
    assert.deepEqual(await pill.locator('[data-tr-lang]').evaluateAll((b) => b.map((x) => x.dataset.trLang)), ['en', 'ml', 'ur', 'hi', 'none']);
    assert.equal(await pill.locator('[data-tr-lang="en"]').getAttribute('aria-checked'), 'true');
    // 2.31.2: no saved choice follows the app language when the sources provide it; otherwise English.
    assert.deepEqual(await page.evaluate(async () => { const { session } = await import('./js/session.js?v=2.41.0'); const { translationLang } = await import('./js/translation-pref.js?v=2.41.0'); const real = session.lang; const out = ['ml', 'ta', 'en'].map((l) => { session.lang = l; return translationLang(); }); session.lang = real; return out; }), ['ml', 'en', 'en']);
    await pill.locator('[data-tr-lang="none"]').click();
    await page.reload(); await page.waitForFunction(() => !!window.Istiqamah); await navClick(page, 'reflections');
    assert(await page.locator('#adhkar-list .tr').first().isHidden());
    await page.evaluate(() => { localStorage.removeItem('istiqamah.adhkarLang'); localStorage.setItem('istiqamah.showTranslation', 'off'); });
    assert.equal(await page.evaluate(async () => (await import('./js/translation-pref.js?v=2.41.0')).translationLang()), 'none');
    await page.evaluate(() => { localStorage.setItem('istiqamah.adhkarLang', 'en'); localStorage.removeItem('istiqamah.showTranslation'); });
  });

  await check('At-Tarefe sets: 16 morning, 15 evening, 1 after sunset; licensed catalog text; summary counts and references', async () => {
    const r = await page.evaluate(async () => {
      const L = Istiqamah.adhkarLibrary, data = await import('./js/adhkar-data.js?v=2.41.0'), byId = new Map(data.entries.map((e) => [e.id, e]));
      const sets = ['tarefe-morning', 'tarefe-evening', 'tarefe-night'].map((c) => L.list(c));
      return {
        sizes: sets.map((s) => s.length),
        sameText: sets.flat().every((e) => e.text === byId.get(e.base).text && e.en === byId.get(e.base).en),
        counts: sets[0].map((e) => e.count),
        evCounts: sets[1].map((e) => e.count),
        refs: [sets[0][0].reference, sets[1].at(-1).reference, sets[2][0].reference],
        noTranslit: sets.flat().every((e) => !e.transliteration),
        credit: sets.flat().every((e) => /At-Tarefe/.test(e.provenance.selection)),
        uniqueIds: new Set(L.entries.map((e) => e.id)).size === L.entries.length,
      };
    });
    assert.deepEqual(r.sizes, [16, 15, 1]);
    assert(r.sameText && r.noTranslit && r.credit && r.uniqueIds);
    assert.deepEqual(r.counts, [1, 10, 100, 1, 1, 3, 3, 3, 3, 1, 1, 1, 1, 3, 1, 7]);
    assert.deepEqual(r.evCounts, [1, 10, 100, 1, 1, 3, 3, 3, 3, 1, 1, 1, 1, 7, 1]);
    assert.deepEqual(r.refs, ['Sahih al-Bukhari 6306', 'Sahih Muslim 2708, 2709', 'Sahih al-Bukhari 4008 & Sahih Muslim 807']);
  });

  await check('Reflections: At-Tarefe list by default, after-sunset note in the evening, completing the set marks the morning habit, Full list remembered', async () => {
    await navClick(page, 'reflections');
    assert.equal(await page.locator('#adhkar-list .adhkar-item').count(), 16);
    assert.equal(await page.locator('[data-action="adhkar-set"][data-id="tarefe"]').getAttribute('aria-checked'), 'true');
    await page.locator('[data-action="adhkar-tab"][data-id="evening"]').click();
    assert.equal(await page.locator('#adhkar-list .adhkar-item').count(), 16);
    assert.equal(await page.locator('#adhkar-list .when-note').count(), 1);
    const done = await page.evaluate(() => { const L = Istiqamah.adhkarLibrary; L.list('tarefe-morning').forEach((e) => L.set(e, e.count)); return Istiqamah.getDay().values['adhkar-am']; });
    assert.equal(done, 1);
    const undone = await page.evaluate(() => { const L = Istiqamah.adhkarLibrary; L.set(L.list('tarefe-morning')[0], 0); return Istiqamah.getDay().values['adhkar-am']; });
    assert.equal(undone, 0);
    await page.locator('[data-action="adhkar-tab"][data-id="morning"]').click();
    await page.locator('#adhkar-heading').scrollIntoViewIfNeeded(); await page.screenshot({ path: path.join(shots, 'adhkar-at-tarefe.png') });
    await page.locator('[data-action="adhkar-set"][data-id="full"]').click();
    const full = await page.evaluate(() => Istiqamah.adhkarLibrary.list('morning').length);
    assert.equal(await page.locator('#adhkar-list .adhkar-item').count(), full);
    assert.equal(await page.evaluate(() => localStorage.getItem('istiqamah.adhkarSet')), 'full');
    await page.locator('[data-action="adhkar-set"][data-id="tarefe"]').click();
  });

  await check('Arabic and Malayalam layouts: no overflow on Today or Prayers; no runtime errors', async () => {
    for (const lang of ['ar', 'ml']) {
      await page.evaluate((l) => { Istiqamah.state.profile.language = l; Istiqamah.storage.save(); }, lang);
      await page.reload(); await page.waitForFunction(() => !!window.Istiqamah); await skip();
      await page.locator('#prayers-card').waitFor();
      assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), lang);
      if (lang === 'ar') await page.locator('#prayers-card').screenshot({ path: path.join(shots, 'prayers-ar.png') });
    }
    await page.evaluate(() => { Istiqamah.state.profile.language = 'en'; Istiqamah.storage.save(); });
    assert.deepEqual(errors, []);
  });

  console.log(`PASS Prayers: ${n} checks`);
})().catch((e) => { console.error(e); process.exitCode = 1; }).finally(async () => { await browser?.close(); server.kill(); });

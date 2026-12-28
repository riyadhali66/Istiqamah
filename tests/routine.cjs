'use strict';
// 2.35.0: Small Steps — adding steps, ticking, counting, links, the 30-day challenge,
// saving and restoring, pausing, and small screens in every language.
const { chromium } = require('playwright'), assert = require('node:assert/strict'), fs = require('node:fs'), { spawn } = require('node:child_process');
const base = 'http://127.0.0.1:8792', server = spawn('python3', ['-m', 'http.server', '8792', '--bind', '127.0.0.1'], { stdio: 'ignore' });
let browser, n = 0;
const check = async (name, fn) => { await fn(); console.log(`PASS Routine ${++n}: ${name}`); };
const DAY = '2026-12-23';

(async () => {
  for (let i = 0; i < 50; i++) { try { if ((await fetch(base)).ok) break; } catch {} await new Promise((r) => setTimeout(r, 100)); }
  browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined, headless: true, args: ['--no-sandbox'] });
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, timezoneId: 'Asia/Dubai', reducedMotion: 'reduce' });
  await context.route((u) => !u.href.startsWith('http://127.0.0.1'), (r) => r.abort());
  await context.addInitScript(() => localStorage.setItem('istiqamah.releaseSeen.2.46.0', 'seen'));
  const page = await context.newPage(), errors = []; page.on('pageerror', (e) => errors.push(e.message));
  const at = (day, time = '14:20:00') => page.clock.setFixedTime(new Date(`${day}T${time}+04:00`));
  const load = async () => { await page.goto(base); await page.waitForFunction(() => !!window.Istiqamah); };
  const openPage = async () => { await page.locator('.dock [data-id="tools"]').click(); await page.locator('[data-feature-names^="routine"] .routine-link').click(); await page.locator('.routine-page').waitFor(); };
  // 2.41.0: one part of the day at a time; go() opens the part a step belongs to.
  const part = async (id) => { await page.locator(`.rt-part[data-id="${id}"]`).click(); await page.locator(`[data-group="${id}"]`).waitFor(); };
  const go = async (id) => { await part(await page.evaluate(async (id) => (await import('./js/routine-model.js?v=2.46.0')).ROUTINE.find(([, , items]) => items.some((s) => s.id === id))[0], id)); return step(id); };
  const step = (id) => page.locator(`[data-step="${id}"]`), saved = () => page.evaluate(() => JSON.parse(localStorage.getItem('istiqamah.v1')));
  await at(DAY); await load();
  await page.locator('[data-action="skip-wizard"]').click(); await page.locator('[data-action="finish-wizard"]').click();
  await page.evaluate(() => { Object.assign(Istiqamah.state.profile, { lat: 24.2075, lon: 55.7447, city: 'Al Ain', tz: 'Asia/Dubai' }); Istiqamah.storage.save(); }); await load();

  await check('model: anchors, last third of the night, challenge days and validation', async () => {
    const r = await page.evaluate(async () => {
      const m = await import('./js/routine-model.js?v=2.46.0');
      const d = (s) => new Date(`2026-12-${s}:00Z`);
      return { ids: m.STEPS.map((s) => s.id), third: m.lastThird(d('22T18:00'), d('23T03:00')).toISOString(), bad: m.lastThird(NaN, 1),
        days: ['2026-12-22', '2026-12-23', '2027-01-21', '2027-01-22'].map((k) => m.challengeDay('2026-12-23', k)),
        valid: [m.validRoutine({ start: '', goal: '', note: '' }), m.validRoutine({ start: '2026-12-23', goal: 'x', note: '' }), m.validRoutine({ start: 'soon', goal: '', note: '' }), m.validRoutine({ start: '', goal: 'x'.repeat(201), note: '' }), m.validRoutine({ start: '', goal: '', note: '', z: 1 })] };
    });
    assert.equal(new Set(r.ids).size, r.ids.length); assert.equal(r.ids.length, 25);
    assert.equal(r.third, '2026-12-23T00:00:00.000Z'); assert.equal(r.bad, null);
    assert.deepEqual(r.days, [null, { day: 1, over: false }, { day: 30, over: false }, { day: 30, over: true }]);
    assert.deepEqual(r.valid, [true, true, false, false, false]);
  });
  await check('nothing is added by itself; one step can be added alone; "add all" leaves the optional surahs out', async () => {
    const before = (await saved()).habits.length;
    await openPage(); assert.equal((await saved()).habits.length, before);
    await (await go('salawat-100')).getByRole('button').click();
    assert.equal((await saved()).habits.length, before + 1);
    await page.locator('[data-routine="add-all"]').click();
    const ids = (await saved()).habits.map((h) => h.id);
    assert.equal(new Set(ids).size, ids.length);
    for (const id of ['wake-early', 'tahajjud', 'dua-tahajjud', 'sunnah-duha', 'bismillah-work', 'surah-mulk', 'sunnah-witr', 'sleep-early', 'istighfar-100', 'good-deed', 'parents', 'adhkar-pm']) assert(ids.includes(id), id);
    assert(!ids.includes('surah-yasin') && !ids.includes('surah-waqiah'));
    assert.equal(await page.locator('[data-routine="add-all"]').count(), 0);
    assert.match(await (await go('surah-yasin')).innerText(), /Optional/);
  });
  await check('the time before Fajr follows Fajr, not a fixed clock time', async () => {
    await part('night'); const shown = await page.locator('[data-group="night"] time').innerText(); await part('fajr'); const fajr = await page.locator('[data-group="fajr"] .rt-title time').first().innerText();
    const mins = (s) => { const [, h, m] = s.match(/(\d+):(\d+)/); return +h * 60 + +m; };
    assert(mins(shown) < mins(fajr) && mins(fajr) - mins(shown) > 180, `${shown} / ${fajr}`);
  });
  await check('the page opens on the part of the day it is now, with and without a location', async () => {
    const opened = async (time) => { await at(DAY, time); await load(); await openPage(); return page.locator('.rt-group').getAttribute('data-group'); };
    for (const [time, id] of [['04:30:00', 'night'], ['05:50:00', 'fajr'], ['09:00:00', 'morning'], ['12:40:00', 'dhuhr'], ['16:00:00', 'asr'], ['18:00:00', 'maghrib'], ['21:00:00', 'isha'], ['00:30:00', 'isha']]) assert.equal(await opened(time), id, time);
    await page.evaluate(() => { window.keep = { ...Istiqamah.state.profile }; Object.assign(Istiqamah.state.profile, { lat: '', lon: '' }); Istiqamah.storage.save(); });
    for (const [time, id] of [['03:00:00', 'night'], ['10:00:00', 'morning'], ['22:00:00', 'isha']]) assert.equal(await opened(time), id, 'no location ' + time);
    await page.evaluate(() => { Object.assign(Istiqamah.state.profile, { lat: 24.2075, lon: 55.7447 }); Istiqamah.storage.save(); });
    await opened('14:20:00'); await part('asr'); assert.match(await page.locator('.rt-title').innerText(), /Asr\s+\d+:\d+ pm – \d+:\d+ pm/);
    // A chosen part is kept while ticking, and a fresh visit starts at the present part again.
    await step('prayer-Asr').locator('.check').click(); assert.equal(await page.locator('.rt-group').getAttribute('data-group'), 'asr');
    await step('prayer-Asr').locator('.check').click(); await page.locator('.dock [data-id="today"]').click(); await openPage();
    assert.equal(await page.locator('.rt-group').getAttribute('data-group'), 'dhuhr');
    await step('prayer-Dhuhr').locator('.check').click(); assert.match(await page.locator('.rt-part[data-id="dhuhr"]').getAttribute('class'), /full/); await step('prayer-Dhuhr').locator('.check').click();
  });
  await check('ticks and counts are saved on the day and reach the target', async () => {
    await (await go('surah-mulk')).locator('.check').click();
    await go('istighfar-100');
    await step('istighfar-100').locator('[data-value="1"]').click();
    for (let i = 0; i < 10; i++) if (await step('istighfar-100').locator('[data-value="10"]').count()) await step('istighfar-100').locator('[data-value="10"]').click();
    const v = (await saved()).days[DAY].values;
    assert.equal(v['surah-mulk'], 1); assert(v['istighfar-100'] >= 100);
    assert.equal(await step('istighfar-100').locator('.check').getAttribute('aria-pressed'), 'true');
    assert.equal(await step('istighfar-100').locator('[data-routine="count"]').count(), 0);
  });
  await check('steps open their own reading, and Back returns to the page', async () => {
    await (await go('surah-mulk')).locator('[data-routine="open"]').click();
    await page.locator('.quran-reader, .quran-ayah, [data-quran="back"]').first().waitFor();
    assert.match(await page.locator('#main').innerText(), /Mulk/);
    await page.goBack(); await page.locator('[data-group="maghrib"]').waitFor(); // the same part, not the start
    for (const id of ['sleep-early', 'wake-early', 'adhkar-pm']) {
      await (await go(id)).locator('[data-routine="open"]').click();
      await page.locator('details[data-library-entry]').first().waitFor();
      await page.goBack(); await page.locator('.routine-page').waitFor();
    }
  });
  await check('challenge: start with a goal, shown on Today, a missed day does not reset it, ends after 30 days', async () => {
    assert.equal(await page.evaluate(() => 'routine' in Istiqamah.state.settings), false, 'nothing is stored before it is used');
    await page.locator('#routine-goal').fill('Fajr on time'); await page.locator('#routine-goal').blur();
    await page.locator('[data-routine="start"]').click();
    assert.deepEqual((await saved()).settings.routine, { start: DAY, goal: 'Fajr on time', note: '' });
    assert.equal(await page.locator('.rt-days li').count(), 30); assert.equal(await page.locator('.rt-days .now').count(), 1);
    await page.locator('.dock [data-id="today"]').click();
    assert.match(await page.locator('.routine-link').innerText(), /Day 1 of 30/);
    await at('2026-12-26'); await load(); await openPage();
    assert.match(await page.locator('#routine-challenge .badge').innerText(), /Day 4 of 30/);
    assert.equal(await page.locator('.rt-days li').nth(0).getAttribute('class').then((c) => c.trim()), 'part');
    assert.match(await page.locator('.rt-days li').nth(1).getAttribute('aria-label'), /No record/);
    await page.locator('#routine-note').fill('Calmer mornings'); await page.locator('#routine-note').blur();
    await at('2027-01-25'); await load();
    assert.equal(await page.locator('.routine-link').count(), 0, 'leaves Today when it is over');
    await openPage(); assert.match(await page.locator('#routine-challenge .badge').innerText(), /30 days complete/);
    assert.equal(await page.locator('#routine-note').inputValue(), 'Calmer mornings');
    await at(DAY); await load(); await openPage();
  });
  await check('backup and restore keep the routine; a damaged one is refused', async () => {
    const r = await page.evaluate(async () => {
      const { validate } = await import('./js/storage.js?v=2.46.0');
      const good = JSON.parse(JSON.stringify(Istiqamah.state)), bad = structuredClone(good); bad.settings.routine.start = '<b>';
      return [validate(good), validate(bad)];
    });
    assert.deepEqual(r, [true, false]);
  });
  await check('removing a step keeps earlier records; the five prayers cannot be removed here', async () => {
    await page.locator('[data-routine="edit"]').click();
    assert.equal(await (await go('prayer-Fajr')).locator('[data-routine="remove"]').count(), 0);
    await (await go('surah-mulk')).locator('[data-routine="remove"]').click();
    const s = await saved(); assert(!s.habits.some((h) => h.id === 'surah-mulk')); assert.equal(s.days[DAY].values['surah-mulk'], 1);
    await page.locator('[data-routine="edit"]').click();
  });
  await check('when prayer is paused, voluntary prayers pause too and do not lower the day', async () => {
    const r = await page.evaluate(async () => {
      const { isPaused } = await import('./js/records.js?v=2.46.0');
      const f = (id) => isPaused(Istiqamah.state.habits.find((h) => h.id === id), { pauseFaith: true });
      return ['tahajjud', 'sunnah-witr', 'sunnah-duha', 'sunnah-rawatib', 'salawat-100', 'good-deed'].map((id) => !!f(id));
    });
    assert.deepEqual(r, [true, true, true, true, false, false]);
  });
  await check('nine languages at 360px: no sideways overflow, no English left in the steps', async () => {
    await page.setViewportSize({ width: 360, height: 780 });
    for (const lang of ['ar', 'ur', 'ml', 'hi', 'ta', 'bn', 'id', 'tr', 'en']) {
      await page.evaluate((l) => { Istiqamah.state.profile.language = l; Istiqamah.storage.save(); }, lang); await load(); await openPage();
      assert.equal(await page.locator('.standalone-tool .arrow').evaluate((e) => getComputedStyle(e).transform !== 'none'), ['ar', 'ur'].includes(lang), lang + ': the back arrow follows the reading direction');
      for (const id of ['night', 'fajr', 'morning', 'dhuhr', 'asr', 'maghrib', 'isha', 'day']) {
        await part(id);
        const r = await page.evaluate(() => { const chip = document.querySelector('.rt-part[aria-pressed="true"]').getBoundingClientRect(); return { over: document.documentElement.scrollWidth - innerWidth, chip: chip.left >= 0 && chip.right <= innerWidth, cut: [...document.querySelectorAll('.rt-item, .rt-item button, .rt-add, .rt-title, .routine-page .btn')].filter((e) => e.innerText.trim() && e.scrollWidth > e.clientWidth + 1).map((e) => e.innerText), text: [...document.querySelectorAll('.rt-name span, .rt-add-name, .rt-title h2')].map((e) => e.innerText).join('|') }; });
        assert(r.over <= 0, lang + r.over); assert.deepEqual(r.cut, [], lang); assert(r.chip, `${lang} ${id}: the chosen part is in sight`);
        if (['ar', 'ur', 'ml', 'hi', 'ta', 'bn'].includes(lang)) assert(!/[A-Za-z]{3}/.test(r.text), lang + ': ' + r.text);
      }
    }
  });
  await check('installed files include the new modules', async () => {
    const sw = fs.readFileSync('sw.js', 'utf8'); for (const f of ['routine-model', 'ui/routine', 'ui/motion']) assert(sw.includes(`./js/${f}.js`), f);
  });
  assert.deepEqual(errors, []);
})().then(() => 0, (e) => { console.error(e); return 1; }).then(async (code) => { await browser?.close(); server.kill(); process.exit(code); });

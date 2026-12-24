'use strict';
const { navClick } = require('./nav-helper.cjs');
const openPanel = async (page, id) => { const d = page.locator(`details[data-panel="${id}"]`); if (!(await d.evaluate((e) => e.open))) await d.locator(':scope > summary').click(); };
// 2.2.0 Phase 3: Qibla, prayer log and qada, hifz, Jumu'ah, Dhul-Hijjah and
// events calendar, situation duas, high-latitude rule, schema 4 migration.
const { chromium } = require('playwright'), assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path'), { spawn } = require('node:child_process');
const base = 'http://127.0.0.1:8768', server = spawn('python3', ['-m', 'http.server', '8768', '--bind', '127.0.0.1'], { stdio: 'ignore' });
const shots = path.resolve('docs/screenshots/release-2.21.1');
let browser, n = 0;
const check = async (name, fn) => { await fn(); console.log(`PASS Phase 3 ${++n}: ${name}`); };
const V = '?v=2.43.0';
(async () => {
  for (let i = 0; i < 50; i++) { try { if ((await fetch(base)).ok) break; } catch {} await new Promise(r => setTimeout(r, 100)); }
  browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || (fs.existsSync('/usr/bin/chromium') ? '/usr/bin/chromium' : undefined), headless: true, args: ['--no-sandbox'] });
  fs.mkdirSync(shots, { recursive: true });
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, timezoneId: 'Asia/Dubai', acceptDownloads: true });
  await context.addInitScript(() => localStorage.setItem('istiqamah.releaseSeen.2.43.0', 'seen'));
  const page = await context.newPage(), errors = [];
  page.on('pageerror', e => errors.push(e.message));
  // Thursday 10 December 2026, morning (Dubai).
  await page.clock.install({ time: new Date('2026-12-10T09:00:00+04:00') });
  await page.goto(base); await page.waitForFunction(() => !!window.Istiqamah);
  await page.locator('[data-draft="name"]').fill('Phase Three');
  await page.locator('[data-draft="city"]').fill('Dubai'); await page.locator('[data-draft="city"]').blur();
  await page.locator('[data-action="skip-wizard"]').click(); await page.locator('[data-action="finish-wizard"]').click();
  const skipRamadan = async () => { if (await page.locator('[data-action="ramadan-setup-skip"]').isVisible()) await page.locator('[data-action="ramadan-setup-skip"]').click(); };
  await skipRamadan();
  const nav = async id => { await skipRamadan(); await navClick(page, id); };
  const openLog = async () => { if (!(await page.locator('.prayer-log').evaluate(d => d.open))) await page.locator('.prayer-log summary').click(); };
  const tool = async id => { await nav('tools'); await page.locator(`[data-action="tool"][data-id="${id}"]`).click(); };
  const f = (code, arg) => page.evaluate(async ({ code, arg, V }) => { const m = await import('./js/faith.js' + V), model = await import('./js/faith-model.js' + V); return new Function('m', 'model', 'a', 'arg', `return (async()=>{${code}})()`)(m, model, window.Istiqamah, arg); }, { code, arg, V });
  const at = async iso => { await page.clock.setSystemTime(new Date(iso)); await page.evaluate(async V => { const { session } = await import('./js/session.js' + V); session.selectedDate = Istiqamah.today(); }, V); };

  await check('Qibla bearing matches published values within ±0.5° and the screen shows it', async () => {
    const r = await f(`return [[51.5074,-0.1278],[40.7128,-74.006],[-6.2088,106.8456],[-33.8688,151.2093],[24.2075,55.7447]].map(([a,b])=>model.qiblaBearing(a,b));`);
    // Published: London 118.99, New York 58.48, Jakarta 295.15, Sydney 277.50.
    // Al Ain: independent spherical-trigonometry calculation below.
    const rad = Math.PI / 180, b = (la, lo) => { const y = Math.sin((39.8262 - lo) * rad) * Math.cos(21.4225 * rad), x = Math.cos(la * rad) * Math.sin(21.4225 * rad) - Math.sin(la * rad) * Math.cos(21.4225 * rad) * Math.cos((39.8262 - lo) * rad); return (Math.atan2(y, x) / rad + 360) % 360; };
    [118.99, 58.48, 295.15, 277.50, b(24.2075, 55.7447)].forEach((want, i) => assert(Math.abs(r[i] - want) <= 0.5, `bearing ${i}: ${r[i]} vs ${want}`));
    assert(Math.abs(r[4] - 262.4) < 1);
    await tool('qibla');
    const shown = +(await page.locator('#qibla-bearing').getAttribute('data-bearing'));
    assert(Math.abs(shown - (await f('const p=a.state.profile;return model.qiblaBearing(+p.lat,+p.lon);'))) < 0.01);
    assert((await page.locator('#qibla-dial').getAttribute('aria-label')).includes('°'));
  });

  await check('live compass: Android absolute alpha, iPhone webkitCompassHeading, turn hints and denied permission', async () => {
    await tool('qibla');
    const bearing = +(await page.locator('#qibla-bearing').getAttribute('data-bearing'));
    // Read the initial instruction before headless Chromium sends its empty sensor event.
    const instruction = await page.evaluate(() => {
      document.querySelector('[data-faith-action="compass"]').click();
      return document.querySelector('#qibla-status').textContent;
    });
    assert.match(instruction, /turn slowly/);
    const fire = (heading, extra = {}) => page.evaluate(({ heading, extra }) => {
      const type = 'ondeviceorientationabsolute' in window ? 'deviceorientationabsolute' : 'deviceorientation';
      const e = new Event(type); Object.assign(e, { alpha: (360 - heading) % 360, absolute: true }, extra); window.dispatchEvent(e);
      // Read at once: headless Chromium may send an empty sensor event right after.
      return { text: document.querySelector('#qibla-status').textContent, heading: +document.querySelector('#qibla-rose').getAttribute('data-heading') };
    }, { heading, extra });
    // The app listens once the browser has allowed the sensor, a moment after the tap.
    let facing; for (let i = 0; i < 50; i++) { facing = await fire(bearing); if (Number.isFinite(facing.heading) && facing.heading) break; await page.waitForTimeout(50); }
    assert.equal(facing.text, 'You are facing the Qibla.');
    assert(Math.abs(facing.heading - bearing) < 0.2);
    assert.match((await fire((bearing + 40) % 360)).text, /Turn left/);
    assert.match((await fire((bearing + 320) % 360)).text, /Turn right/);
    // iPhone-style event: webkitCompassHeading wins over alpha.
    await fire(0, { webkitCompassHeading: bearing, absolute: false, alpha: 123 });
    assert.equal(await page.locator('#qibla-status').innerText(), 'You are facing the Qibla.');
    await fire(0, { webkitCompassHeading: bearing, webkitCompassAccuracy: 40 });
    assert.match(await page.locator('#qibla-status').innerText(), /Low compass accuracy/);
    await page.evaluate(() => { DeviceOrientationEvent.requestPermission = async () => 'denied'; });
    await page.locator('[data-faith-action="compass"]').click();
    await page.waitForFunction(() => /not granted/.test(document.querySelector('#qibla-status').textContent));
    await page.evaluate(() => { delete DeviceOrientationEvent.requestPermission; });
  });

  await check('prayer log: on time / late / missed set the prayer habit, toggle off, streaks skip paused days', async () => {
    await tool('prayers');
    await openLog();
    const btn = (p, v) => page.locator(`[data-faith-action="prayer-status"][data-prayer="${p}"][data-value="${v}"]`);
    await btn('Fajr', 'on-time').click();
    assert.equal(await page.evaluate(() => Istiqamah.getDay().values['prayer-Fajr']), 1);
    assert.equal(await btn('Fajr', 'on-time').getAttribute('aria-pressed'), 'true');
    await btn('Dhuhr', 'late').click();
    await btn('Asr', 'missed').click();
    let d = await page.evaluate(() => Istiqamah.getDay());
    assert.deepEqual(d.prayerStatus, { Fajr: 'on-time', Dhuhr: 'late', Asr: 'missed' });
    assert.equal(d.values['prayer-Dhuhr'], 1); assert.equal(d.values['prayer-Asr'], 0);
    await btn('Dhuhr', 'late').click();
    d = await page.evaluate(() => Istiqamah.getDay());
    assert.equal(d.prayerStatus.Dhuhr, undefined); assert.equal(d.values['prayer-Dhuhr'], 0);
    // Three earlier days on time, one paused day between them.
    const streak = await f(`const key=a.today();for(const n of [1,2,3]){const d=a.getDay(a.offsetDay(key,-n));d.values['prayer-Fajr']=1;d.prayerStatus={Fajr:'on-time'};}a.getDay(a.offsetDay(key,-2)).pauseFaith=true;return model.onTimeStreak(a.state.days,'Fajr',key,a.offsetDay);`);
    assert.equal(streak, 3);
    assert.equal(await f(`return model.effectiveStatus({values:{'prayer-Isha':1}},'Isha')`), 'prayed');
  });

  await check('qada: missed prayers feed the private tracker only when opted in, make-ups are capped and undoable', async () => {
    await tool('prayers');
    await page.locator('[data-faith="option"][data-field="qada.auto"]').check();
    await tool('prayers'); await openLog();
    await page.locator('[data-faith-action="prayer-status"][data-prayer="Isha"][data-value="missed"]').click();
    let q = await f('return structuredClone(m.faith().qada)');
    assert.equal(q.owed.Isha, 1); assert.equal(q.owed.Asr, 0, 'Asr was missed before opting in');
    await page.locator('[data-faith-action="prayer-status"][data-prayer="Isha"][data-value="on-time"]').click();
    q = await f('return structuredClone(m.faith().qada)'); assert.equal(q.owed.Isha, 0);
    await tool('prayers');
    await page.locator('details:has(#qada-years) summary').click();
    await page.locator('#qada-years').fill('1'); await page.locator('#qada-days').fill('10');
    await page.locator('[data-faith-action="qada-estimate"]').click();
    q = await f('return structuredClone(m.faith().qada)');
    assert(Object.values(q.owed).every(v => v === 375));
    await page.locator('[data-faith-action="make-up"][data-prayer="Fajr"]').click();
    await page.locator('[data-faith-action="make-up"][data-prayer="Fajr"]').click();
    await page.locator('[data-faith-action="make-up-undo"][data-prayer="Fajr"]').click();
    q = await f('return structuredClone(m.faith().qada)');
    assert.equal(q.made.Fajr, 1);
    assert.equal(await page.evaluate(() => Istiqamah.getDay(Istiqamah.today()).qadaMade), 1);
    await page.locator('#owed-Fajr').fill('0'); await page.locator('#owed-Fajr').dispatchEvent('change');
    q = await f('return structuredClone(m.faith().qada)'); assert.equal(q.owed.Fajr, 1, 'owed never below made');
    assert.equal(await f('m.makeUp("Fajr",5);return m.faith().qada.made.Fajr'), 1, 'cannot exceed owed');
    await page.locator('#qada-card').screenshot({ path: path.join(shots, 'qada-en-light.png') });
  });

  await check('sunnah prayers become optional habits and can be removed again', async () => {
    await tool('prayers');
    await page.locator('[data-faith-action="sunnah"][data-id="sunnah-witr"]').check();
    assert(await page.evaluate(() => Istiqamah.state.habits.some(h => h.id === 'sunnah-witr' && h.category === 'Faith')));
    assert(await page.evaluate(() => Istiqamah.getDay(Istiqamah.today()).snapshot.some(h => h.id === 'sunnah-witr')));
    await page.locator('[data-faith-action="sunnah"][data-id="sunnah-witr"]').uncheck();
    assert(!(await page.evaluate(() => Istiqamah.state.habits.some(h => h.id === 'sunnah-witr'))));
  });

  await check('high-latitude rule: Middle of the night stays the default; Oslo midsummer gives finite, different times', async () => {
    const r = await f(`const p=a.state.profile,keep={...p,faith:m.faith().highLatitude};Object.assign(p,{lat:59.9139,lon:10.7522,tz:'Europe/Oslo',method:'MuslimWorldLeague'});
      const out={};for(const rule of model.HIGH_LATITUDE_RULES){m.faith().highLatitude=rule;out[rule]=Object.fromEntries((await import('./js/prayer.js${V}')).prayerService.calculate('2027-06-21').map(x=>[x.name,+x.date]));}
      m.faith().highLatitude=keep.faith;Object.assign(p,{lat:keep.lat,lon:keep.lon,tz:keep.tz,method:keep.method});return {out,def:model.faithDefaults().highLatitude};`);
    assert.equal(r.def, 'MiddleOfTheNight');
    for (const rule of Object.keys(r.out)) assert.equal(Object.keys(r.out[rule]).length, 5, rule);
    assert.notEqual(r.out.MiddleOfTheNight.Fajr, r.out.SeventhOfTheNight.Fajr);
    assert.notEqual(r.out.MiddleOfTheNight.Isha, r.out.SeventhOfTheNight.Isha);
    await tool('prayers');
    await page.locator('[data-faith="option"][data-field="highLatitude"]').selectOption('SeventhOfTheNight');
    assert.equal(await f('return m.faith().highLatitude'), 'SeventhOfTheNight');
    await page.locator('[data-faith="option"][data-field="highLatitude"]').selectOption('MiddleOfTheNight');
  });

  await check('hifz: surah/juz/range marking, sabaq, sabqi and manzil plan, spaced-repetition intervals, juz overview', async () => {
    await tool('hifz');
    await page.locator('#hifz-plan').waitFor();
    // Al-Kahf spans pages 293–304 (12 pages) in the Madani mushaf.
    const kahf = await page.locator('#hifz-surah option').nth(18).getAttribute('value');
    assert.equal(kahf, '293-304');
    await page.locator('#hifz-surah').selectOption(kahf);
    await page.locator('[data-faith-action="hifz-add"]').click();
    let h = await f('return structuredClone(m.faith().hifz)');
    assert.equal(Object.keys(h.pages).length, 12);
    // Juz 30 starts on page 582.
    await page.locator('#hifz-juz').selectOption({ index: 30 });
    assert.equal(await page.locator('#hifz-juz').inputValue(), '582-604');
    await page.locator('#hifz-surah').selectOption('');
    await page.locator('[data-faith-action="hifz-add"]').click();
    h = await f('return structuredClone(m.faith().hifz)');
    assert.equal(Object.keys(h.pages).length, 12 + 23);
    const juz30 = await f(`const meta=m.quranMeta();return model.juzProgress(m.faith().hifz,meta.juzStart,meta.pages)[29]`);
    assert.deepEqual([juz30.done, juz30.count, juz30.percent], [23, 23, 100]);
    // Plan math with fixed data.
    const plan = await f(`const off=a.offsetDay;const h={pages:{1:{s:0,last:'',added:'',due:'2026-12-01'},2:{s:3,last:'2026-12-05',added:'',due:'2026-12-13'},3:{s:1,last:'',added:'',due:'2026-12-10'},10:{s:0,last:'2026-12-08',added:'2026-12-08',due:'2026-12-09'},11:{s:0,last:'2026-12-10',added:'2026-12-10',due:'2026-12-11'},20:{s:0,last:'',added:'2026-11-01',due:'2026-12-02'}},newPerDay:2,oldPerDay:2,nextNew:4,direction:'forward'};
      return {plan:model.planDay(h,'2026-12-10',off),solid:model.ratePage(h.pages[3],'solid','2026-12-10',off),shaky:model.ratePage(h.pages[2],'shaky','2026-12-10',off),forgot:model.ratePage(h.pages[2],'forgot','2026-12-10',off),back:model.nextNewPages({...h,nextNew:12,direction:'backward'},3)};`);
    assert.deepEqual(plan.plan, { sabaq: [4, 5], sabqi: [10], manzil: [1, 20] });
    assert.deepEqual([plan.solid.s, plan.solid.due], [2, '2026-12-14']);
    assert.deepEqual([plan.shaky.s, plan.shaky.due], [2, '2026-12-14']);
    assert.deepEqual([plan.forgot.s, plan.forgot.due], [0, '2026-12-11']);
    assert.deepEqual(plan.back, [12, 9, 8], 'backward from 12 skips memorized pages 11 and 10');
    // UI: learning the sabaq page advances the next new page.
    await page.locator('#hifz-next').fill('1'); await page.locator('#hifz-next').dispatchEvent('change');
    await page.locator('[data-faith-action="hifz-learn"][data-page="1"]').click();
    h = await f('return structuredClone(m.faith().hifz)');
    assert(h.pages[1] && h.pages[1].added === '2026-12-10'); assert.equal(h.nextNew, 2);
    // Reviewing a manzil page records today's rating and pushes it back.
    const manzilPage = await page.locator('#hifz-plan [data-faith-action="hifz-rate"]').first().getAttribute('data-page');
    await page.locator(`[data-faith-action="hifz-rate"][data-page="${manzilPage}"][data-value="solid"]`).click();
    h = await f('return structuredClone(m.faith().hifz)');
    assert.equal(h.pages[manzilPage].s, 1); assert.equal(h.pages[manzilPage].due, '2026-12-12');
    assert.equal(await page.evaluate(p => Istiqamah.getDay(Istiqamah.today()).hifz.reviewed[p], manzilPage), 'solid');
    await page.screenshot({ path: path.join(shots, 'hifz-en-light.png'), fullPage: true });
  });

  await check("Jumu'ah: shows from Thursday Maghrib to Friday Maghrib, stores on Friday, Al-Kahf capped at 12, references only", async () => {
    await at('2026-12-10T12:00:00+04:00'); await nav('tools');
    assert.equal(await page.locator('#jumuah-card').count(), 0, 'Thursday before Maghrib');
    const maghrib = await page.evaluate(async V => +(await import('./js/prayer.js' + V)).prayerService.calculate('2026-12-10').find(p => p.name === 'Maghrib').date, V);
    await at(new Date(maghrib + 60000).toISOString()); await nav('progress'); await nav('tools');
    assert.equal(await page.locator('#jumuah-card').count(), 1, 'Thursday after Maghrib');
    await page.locator('#kahf-pages').fill('40'); await page.locator('#kahf-pages').dispatchEvent('change');
    await page.locator('[data-faith="jumuah"][data-field="salawat"]').check();
    const fri = await page.evaluate(() => Istiqamah.state.days['2026-12-11'].jumuah);
    assert.deepEqual(fri, { kahfPages: 12, salawat: true });
    const links = await page.locator('#jumuah-card a').evaluateAll(a => a.map(x => x.href));
    assert.deepEqual(links.sort(), ['https://sunnah.com/abudawud:1047', 'https://sunnah.com/abudawud:1048', 'https://sunnah.com/bukhari:877', 'https://sunnah.com/bukhari:881', 'https://sunnah.com/mishkat:2175'].sort());
    await page.locator('#jumuah-card').screenshot({ path: path.join(shots, 'jumuah-en-light.png') });
    await at('2026-12-11T10:00:00+04:00'); await nav('progress'); await nav('tools');
    assert.equal(await page.locator('#jumuah-card').count(), 1, 'Friday morning');
    assert.equal(await page.locator('#kahf-pages').inputValue(), '12');
    const friMaghrib = await page.evaluate(async V => +(await import('./js/prayer.js' + V)).prayerService.calculate('2026-12-11').find(p => p.name === 'Maghrib').date, V);
    await at(new Date(friMaghrib + 60000).toISOString()); await nav('progress'); await nav('tools');
    assert.equal(await page.locator('#jumuah-card').count(), 0, 'Friday after Maghrib');
    assert.equal(await f('return m.setJumuah("2026-12-10","ghusl",true)'), false, 'only Friday records');
  });

  await check('Dhul-Hijjah 1448: Umm al-Qura dates, ten-day card, Arafah prompt, no fasting checkbox on Eid, ±1 adjustment', async () => {
    const dates = await f(`return ['2027-05-06','2027-05-07','2027-05-14','2027-05-15','2027-05-16','2027-05-17'].map(k=>m.dhulHijjah(k)?.day||0)`);
    assert.deepEqual(dates, [0, 1, 8, 9, 10, 0]);
    const ev = await f(`return ['2027-02-08','2027-03-09','2027-05-15','2027-05-16','2027-06-06'].map(k=>m.eventsOn(k).filter(e=>e.major).map(e=>e.id)[0])`);
    assert.deepEqual(ev, ['ramadan', 'eid-fitr', 'arafah', 'eid-adha', 'new-year']);
    assert(!(await f(`return m.eventsOn('2027-05-19').some(e=>e.id==='white')`)), '13 Dhul-Hijjah (Tashriq) is not a White Day');
    await at('2027-05-14T09:00:00+04:00'); await nav('progress'); await nav('tools');
    assert.match(await page.locator('#dhul-hijjah-card').innerText(), /Tomorrow is the Day of Arafah/);
    await page.locator('[data-faith="dhul-hijjah"][data-field="fasted"]').check();
    assert.deepEqual(await page.evaluate(() => Istiqamah.state.days['2027-05-14'].dhulHijjah), { fasted: true });
    // The page may redraw the card while it is being pictured; take the new one then.
    for (let i = 0; ; i++) { try { await page.locator('#dhul-hijjah-card').screenshot({ path: path.join(shots, 'dhul-hijjah-en-light.png') }); break; } catch (e) { if (i > 2) throw e; } }
    await at('2027-05-16T09:00:00+04:00'); await nav('progress'); await nav('tools');
    assert.equal(await page.locator('[data-faith="dhul-hijjah"][data-field="fasted"]').count(), 0, 'Eid: no fasting checkbox');
    assert.equal(await f('return m.setDhulHijjah("fasted",true)'), false);
    await f('return m.setAdjustment(1)');
    assert.equal(await f(`return m.dhulHijjah('2027-05-16').day`), 9, 'local sighting one day later');
    await f('return m.setAdjustment(0)');
  });

  await check('events calendar: month view, upcoming list, all-day .ics export with correct dates', async () => {
    await at('2026-12-10T09:00:00+04:00'); await tool('calendar');
    assert.equal(await page.locator('.cal-cell:not(.empty)').count(), 31);
    assert.equal(await page.locator('.cal-cell.today').count(), 1);
    const upcoming = await page.locator('.event-row').allInnerTexts();
    assert(upcoming.some(t => /Ramadan begins/.test(t) && /2027/.test(t)));
    assert(!upcoming.join(' ').includes('1,448'), 'Hijri years are not grouped');
    for (let i = 0; i < 5; i++) await page.locator('[data-faith-action="cal-month"][data-value="1"]').click();
    assert.match(await page.locator('#islamic-calendar h2').innerText(), /May 2027/);
    assert.equal(await page.locator('.cal-cell.major[title*="Day of Arafah"]').count(), 1);
    const dl = page.waitForEvent('download');
    await page.locator('[data-faith-action="export-events"]').click();
    const ics = fs.readFileSync(await (await dl).path(), 'utf8');
    assert(ics.startsWith('BEGIN:VCALENDAR'));
    assert(/DTSTART;VALUE=DATE:20270208\r\nDTEND;VALUE=DATE:20270209\r\nSUMMARY:Ramadan begins/.test(ics));
    assert(/DTSTART;VALUE=DATE:20270515\r\nDTEND;VALUE=DATE:20270516\r\nSUMMARY:Day of Arafah/.test(ics));
  });

  await check('situation duas: bundled readings, matched to onboarding struggles, hideable, open in Tasbih', async () => {
    await page.evaluate(() => { Istiqamah.state.profile.struggles = ['Stress / anxiety', 'Money problems', 'Loneliness']; Istiqamah.storage.save(); });
    await nav('progress'); await nav('tools');
    const card = page.locator('#situation-dua');
    assert.equal(await card.count(), 1);
    const shown = await card.locator('p.quote').innerText();
    const catalog = await page.evaluate(async V => [...(await import('./js/adhkar-data.js' + V)).entries, ...Istiqamah.adhkarLibrary.entries].map(e => e.text), V);
    assert(catalog.includes(shown.trim()) || catalog.some(t => t.trim() === shown.trim()), 'text is a verbatim catalog entry');
    const sections = await f('return m.situations().map(s=>[s.id,s.entries.length])');
    assert.deepEqual(sections.map(s => s[0]), ['distress', 'debt', 'sleep', 'waking', 'home', 'food', 'travel']);
    assert(sections.every(s => s[1] > 0));
    assert(!(await f('return m.situations().some(s=>s.struggle==="Loneliness")')), 'no licensed entry: hidden');
    await card.locator('[data-faith-action="hide-dua"]').click();
    await card.waitFor({ state: 'detached' }).catch(() => {});
    const after = await page.locator('#situation-dua').count();
    if (after) { await page.locator('#situation-dua [data-faith-action="hide-dua"]').click(); }
    assert.equal(await page.locator('#situation-dua').count(), 0);
    await tool('duas');
    await page.locator('[data-library-nav="topic"][data-topic="travel"]').click();
    const selected = page.locator('#duas-browse [data-library-entry]').first();
    const id = await selected.getAttribute('data-library-entry');
    await selected.locator(':scope > summary').click();
    await selected.locator('.dua-more > summary').click(); // 2.31.0: in the reader's ••• menu
    await selected.locator('[data-faith-action="dua-tasbih"]').click();
    assert.equal(await page.evaluate(() => Istiqamah.state.adhkarPrefs.selected), id);
  });

  await check('Android providers: Thursday/Friday Jumu\'ah and Dhul-Hijjah reminders in reserved slots, off switches respected', async () => {
    const r = await f(`const nm=await import('./js/native-model.js${V}'),dates=await import('./js/dates.js${V}'),sched=await import('./js/schedule.js${V}'),prayer=await import('./js/prayer.js${V}');
      const run=(start,now)=>nm.buildNotifications({prefs:{...nm.nativeDefaults(),enabled:true},start,now,offsetDay:dates.offsetDay,calculate:k=>prayer.prayerService.calculate(k),timeOnDate:sched.zonedDate,preparation:()=>[],t:x=>x,providers:m.faithProviders({timeOnDate:sched.zonedDate})});
      const week=run('2026-12-07',Date.parse('2026-12-07T00:00:00+04:00')),dh=[...run('2027-05-07',Date.parse('2027-05-07T00:00:00+04:00')),...run('2027-05-10',Date.parse('2027-05-10T00:00:00+04:00'))];
      m.faith().reminders.jumuah=false;const off=run('2026-12-07',Date.parse('2026-12-07T00:00:00+04:00'));m.faith().reminders.jumuah=true;
      const slot=n=>n.id%100;return {week:week.filter(n=>slot(n)>=30).map(n=>[slot(n),n.extra.day]),dh:dh.filter(n=>slot(n)>=30).map(n=>[slot(n),n.extra.day]),off:off.filter(n=>slot(n)>=30&&slot(n)!==34).length};`);
    // 2.14.0: slot 34 is the Friday salawat reminder (its own switch, on by default).
    assert.deepEqual(r.week, [[30, '2026-12-10'], [34, '2026-12-11'], [31, '2026-12-11']]);
    assert.deepEqual([...new Map(r.dh.filter(x => x[0] === 32 || x[0] === 33).map(x => [x.join(), x])).values()], [[32, '2027-05-07'], [33, '2027-05-14']]);
    assert.equal(r.off, 0);
  });

  await check('schema 3 → 4 migration keeps exact original bytes, adds defaults only, is idempotent; strict validation', async () => {
    const r = await page.evaluate(async V => {
      const { migrate, validate } = await import('./js/storage.js' + V);
      const old = structuredClone(Istiqamah.state); old.schemaVersion = 3; delete old.faith;
      for (const d of Object.values(old.days)) { delete d.prayerStatus; delete d.qadaAuto; delete d.qadaMade; delete d.jumuah; delete d.dhulHijjah; delete d.hifz; }
      const up = migrate(old), again = migrate(up);
      const bad = [s => { s.faith.highLatitude = 'Nowhere'; }, s => { s.faith.hifz.pages['605'] = { s: 0, last: '', added: '', due: '2026-12-10' }; }, s => { s.days[Object.keys(s.days)[0]].prayerStatus = { Fajr: 'early' }; }, s => { s.faith.qada.made.Fajr = s.faith.qada.owed.Fajr + 1; }, s => { s.days[Object.keys(s.days)[0]].jumuah = { kahfPages: 13 }; }, s => { s.faith.duas.hidden = ['x'.repeat(81)]; }, s => { s.faith.hifz.pages['5'] = { s: 0, last: '', added: '', due: '2026-13-01' }; }];
      return { schema: up.schemaVersion, faith: JSON.stringify(up.faith.qada), unchanged: Object.keys(old).filter(k => k !== 'schemaVersion').every(k => JSON.stringify(old[k]) === JSON.stringify(up[k])), idem: JSON.stringify(up) === JSON.stringify(again), rejected: bad.map(fn => { const s = structuredClone(up); fn(s); return validate(s); }) };
    }, V);
    assert.equal(r.schema, 4); assert(r.unchanged); assert(r.idem);
    assert.equal(r.faith, JSON.stringify({ owed: { Fajr: 0, Dhuhr: 0, Asr: 0, Maghrib: 0, Isha: 0 }, made: { Fajr: 0, Dhuhr: 0, Asr: 0, Maghrib: 0, Isha: 0 }, target: 0, auto: false }));
    assert.deepEqual(r.rejected, [false, false, false, false, false, false, false], 'impossible dates are rejected without throwing');
    // A real stored schema 3 record upgrades on load with its exact bytes kept.
    const c2 = await browser.newContext({ timezoneId: 'Asia/Dubai' }), p2 = await c2.newPage();
    const v3 = await page.evaluate(() => { const s = structuredClone(Istiqamah.state); s.schemaVersion = 3; delete s.faith; for (const d of Object.values(s.days)) { delete d.prayerStatus; delete d.qadaAuto; delete d.qadaMade; delete d.jumuah; delete d.dhulHijjah; delete d.hifz; } return JSON.stringify(s); });
    await c2.addInitScript(raw => { if (!sessionStorage.getItem('seeded')) { localStorage.setItem('istiqamah.v1', raw); localStorage.setItem('istiqamah.releaseSeen.2.43.0', 'seen'); sessionStorage.setItem('seeded', '1'); } }, v3);
    await p2.goto(base); await p2.waitForFunction(() => window.Istiqamah?.state.schemaVersion === 4);
    assert.equal(await p2.evaluate(() => localStorage.getItem('istiqamah.migration.v4')), v3);
    assert.equal(await p2.evaluate(() => JSON.parse(localStorage.getItem('istiqamah.v1')).schemaVersion), 4);
    await c2.close();
  });

  await check('backups include Phase 3 records and restore them', async () => {
    await nav('settings');
    await openPanel(page, 'privacy'); // 2.25.0: Settings sections sit inside collapsed rows
    const dl = page.waitForEvent('download');
    await page.locator('[data-action="backup"]').first().click();
    const data = JSON.parse(fs.readFileSync(await (await dl).path(), 'utf8'));
    assert.equal(data.schemaVersion, 4);
    assert(data.faith.qada.owed.Dhuhr === 375 && Object.keys(data.faith.hifz.pages).length >= 35);
    assert.equal(data.days['2026-12-11'].jumuah.kahfPages, 12);
    assert(await page.evaluate(s => Istiqamah.validate(s), data));
  });

  await check('all five languages and both themes fit 390px on every new screen, with translated titles', async () => {
    const titles = { en: 'Qibla', ar: 'القبلة', ur: 'قبلہ', ml: 'ഖിബ്‌ല', hi: 'क़िबला' };
    for (const lang of ['en', 'ar', 'ur', 'ml', 'hi']) for (const theme of ['light', 'dark']) {
      await page.evaluate(async ({ lang, theme, V }) => { const { session } = await import('./js/session.js' + V), { loadTranslations } = await import('./js/i18n.js' + V); await loadTranslations(lang); session.state.profile.language = lang; session.lang = lang; session.state.settings.theme = theme; Istiqamah.storage.save(); }, { lang, theme, V });
      for (const id of ['qibla', 'prayers', 'hifz', 'calendar', 'duas']) {
        await tool(id); await page.waitForTimeout(id === 'hifz' ? 150 : 30);
        const w = await page.evaluate(() => [document.documentElement.scrollWidth, document.documentElement.clientWidth]);
        assert(w[0] <= w[1], `${lang}/${theme}/${id} overflows: ${w}`);
        if (id === 'qibla') assert.equal((await page.locator('#qibla-card h2').innerText()).trim(), titles[lang]);
        if (theme === 'light' && ['en', 'ar'].includes(lang) || id === 'qibla' && theme === 'dark' && ['en', 'ar'].includes(lang))
          await page.screenshot({ path: path.join(shots, `${id}-${lang}-${theme}.png`), fullPage: id !== 'hifz' && id !== 'calendar' });
      }
      assert.equal(await page.evaluate(() => document.documentElement.dir), ['ar', 'ur'].includes(lang) ? 'rtl' : 'ltr');
    }
    await page.evaluate(async V => { const { session } = await import('./js/session.js' + V); session.state.profile.language = 'en'; session.lang = 'en'; session.state.settings.theme = 'light'; Istiqamah.storage.save(); }, V);
  });

  await check('works offline after one online visit', async () => {
    await page.evaluate(async () => { await navigator.serviceWorker.ready; });
    await page.reload(); await page.waitForFunction(() => !!navigator.serviceWorker.controller && !!window.Istiqamah);
    await context.setOffline(true);
    await page.reload(); await page.waitForFunction(() => !!window.Istiqamah);
    await tool('hifz'); await page.locator('#hifz-plan').waitFor();
    await tool('calendar'); await page.locator('#islamic-calendar').waitFor();
    await context.setOffline(false);
  });

  await check('no runtime exceptions', async () => assert.deepEqual(errors, []));
  console.log(`${n} Phase 3 checks passed.`);
})().catch(e => { console.error(e); process.exitCode = 1; }).finally(async () => { await browser?.close(); server.kill(); });

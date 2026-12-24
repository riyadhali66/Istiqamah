'use strict';
// 2.45.0: the Tahajjud page: tonight's time, steps with references, bundled duas, counter, tick and reminder.
const { chromium } = require('playwright'), assert = require('node:assert/strict'), { spawn } = require('node:child_process');
const base = 'http://127.0.0.1:8815', server = spawn('python3', ['-m', 'http.server', '8815', '--bind', '127.0.0.1'], { stdio: 'ignore' });
let browser, n = 0;
const check = async (name, fn) => { await fn(); console.log(`PASS Tahajjud ${++n}: ${name}`); };
(async () => {
  for (let i = 0; i < 50; i++) { try { if ((await fetch(base)).ok) break; } catch {} await new Promise((r) => setTimeout(r, 100)); }
  browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined, args: ['--no-sandbox'] });
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, timezoneId: 'Asia/Dubai', reducedMotion: 'reduce' });
  await context.route((u) => !u.href.startsWith(base), (r) => r.abort());
  await context.addInitScript(() => localStorage.setItem('istiqamah.releaseSeen.2.45.0', 'seen'));
  const page = await context.newPage(), errors = []; page.on('pageerror', (e) => errors.push(e.message));
  const load = async () => { await page.goto(base); await page.waitForFunction(() => !!window.Istiqamah); };
  const at = async (day, time) => { await page.clock.setFixedTime(new Date(`${day}T${time}:00+04:00`)); await load(); };
  const open = async () => { await page.locator('.dock [data-id="tools"]').click(); await page.locator('.tahajjud-card .btn').click(); await page.locator('#tahajjud-root').waitFor(); };
  const profile = async (patch) => { await page.evaluate((x) => { Object.assign(Istiqamah.state.profile, x); Istiqamah.storage.save(); }, patch); await load(); };
  await page.clock.setFixedTime(new Date('2026-12-24T14:30:00+04:00')); await load();
  await page.locator('[data-action="skip-wizard"]').click(); await page.locator('[data-action="finish-wizard"]').click();

  await check('without a location it asks for one and everything else works', async () => {
    await open();
    assert.equal(await page.locator('#tahajjud-third').count(), 0);
    assert.equal(await page.locator('.tj-steps li').count(), 8);
  });
  await profile({ lat: 24.2075, lon: 55.7447, city: 'Al Ain', tz: 'Asia/Dubai', method: 'Dubai' });
  await check('the last third belongs to the right night, by day and after midnight', async () => {
    const third = () => page.evaluate(async () => { const n = (await import('./js/ui/tahajjud-card.js?v=2.45.0')).tonight(); return [new Date(n.third).toISOString().slice(0, 13), n.now, n.night]; });
    await at('2026-12-24', '14:30'); assert.deepEqual(await third(), ['2026-12-24T21', false, false]);
    await at('2026-12-24', '23:00'); assert.deepEqual(await third(), ['2026-12-24T21', false, true]);
    await at('2026-12-25', '00:30'); assert.deepEqual(await third(), ['2026-12-24T21', false, true]);
    await at('2026-12-25', '02:30'); assert.deepEqual(await third(), ['2026-12-24T21', true, true]);
  });
  await check('the card is on Today only at night, and always on Worship', async () => {
    assert.equal(await page.locator('.dash .tahajjud-card').count(), 1);
    await at('2026-12-24', '14:30'); assert.equal(await page.locator('.dash .tahajjud-card').count(), 0);
    await page.locator('.dock [data-id="tools"]').click(); await page.locator('#more-hub').waitFor(); assert(await page.locator('#more-hub .tahajjud-card').isVisible());
    await page.fill('#more-search', 'qiyam'); assert(await page.locator('#more-hub .tahajjud-card').isVisible()); await page.fill('#more-search', '');
  });
  await check('every step names its hadith; links go to sunnah.com only', async () => {
    await at('2026-12-25', '02:30'); await open();
    const links = await page.locator('#tahajjud-root .tj-ref').evaluateAll((a) => a.map((x) => [x.href, x.rel, x.closest('li') ? 1 : 0]));
    assert(links.length === 11 && links.every(([h, rel]) => /^https:\/\/sunnah\.com\/(bukhari|muslim):\d+l?$/.test(h) && rel.includes('noreferrer')));
    assert.equal(links.filter((x) => x[2]).length, 8);
  });
  await check('the three duas are the bundled entries, unchanged', async () => {
    const r = await page.evaluate(async () => { const { reviewedEntries } = await import('./js/reviewed-adhkar.js?v=2.45.0');
      return [...document.querySelectorAll('.tj-duas details[data-library-entry]')].map((d) => { const e = reviewedEntries.find((x) => x.id === d.dataset.libraryEntry); return [e.reference.split(' |')[0], d.querySelector('.dua-arabic').textContent === e.text]; }); });
    assert.deepEqual(r, [['Muslim (no. 770)', true], ['Muslim (no. 771)', true], ["Abu Dawoud (no. 1425) and an-Nasâ'î (no. 1745)", true]]);
    await page.locator('.tj-duas details.dua-pick > summary').nth(1).click(); await page.locator('.tj-duas .dua-reader:visible').waitFor();
    await page.locator('.tj-duas details.dua-pick[open] > summary').first().click();
  });
  await check('counter and tick save, survive a reload, and the tick is the Small Steps habit', async () => {
    await page.locator('[data-tahajjud="add"][data-value="2"]').click(); await page.locator('[data-tahajjud="add"][data-value="1"]').click();
    assert.equal(await page.locator('#tahajjud-count').innerText(), '3');
    await page.locator('[data-tahajjud="done"]').click(); await load(); await open();
    assert.equal(await page.locator('#tahajjud-count').innerText(), '3');
    assert.equal(await page.locator('[data-tahajjud="done"]').getAttribute('aria-pressed'), 'true');
    const s = await page.evaluate(() => { const s = JSON.parse(localStorage.getItem('istiqamah.v1')), d = s.days['2026-12-25']; return [d.tahajjudRakahs, d.values.tahajjud, s.habits.filter((h) => h.id === 'tahajjud').length]; });
    assert.deepEqual(s, [3, 1, 1]);
    await page.locator('[data-tahajjud="done"]').click(); await page.locator('[data-tahajjud="reset"]').click();
    assert.equal(await page.locator('#tahajjud-count').innerText(), '0');
  });
  await check('steps open the Quran at 3:190 and the wudu guide', async () => {
    await page.locator('[data-tahajjud="open"][data-id="quran"]').click(); await page.locator('#qa-3-190').waitFor();
    await page.locator('.dock [data-id="tools"]').click(); await page.locator('.tahajjud-card .btn').click();
    await page.locator('[data-tahajjud="open"][data-id="wudu"]').click(); await page.waitForFunction(() => !document.querySelector('#tahajjud-root'));
  });
  await check('the reminder is off at first; when on, Android gets one at the start of each last third', async () => {
    const slots = () => page.evaluate(async () => { const { faithProviders } = await import('./js/faith.js?v=2.45.0'); return faithProviders({ timeOnDate: () => null })[0]('2026-12-26').filter((x) => x.slot === 46).map((x) => +x.date); });
    assert.deepEqual(await slots(), []);
    await page.locator('.dock [data-id="tools"]').click(); await page.locator('.tahajjud-card .btn').click();
    await page.locator('[data-field="tahajjud"]').check();
    const [when] = await slots(), fajr = await page.evaluate(() => +Istiqamah.prayerService.calculate('2026-12-26').find((p) => p.name === 'Fajr').date);
    assert(when < fajr && fajr - when > 3.5 * 36e5 && fajr - when < 4.5 * 36e5);
    await load(); assert.equal(await page.evaluate(() => Istiqamah.state.faith.reminders.tahajjud), true);
  });
  await check('all languages fit from 320 px, and buttons are at least 44 px', async () => {
    for (const language of ['ar', 'ur', 'ml', 'hi', 'ta', 'bn', 'id', 'tr', 'en']) for (const width of [320, 390]) {
      await page.setViewportSize({ width, height: 844 }); await profile({ language }); await open();
      const r = await page.evaluate(() => ({ wide: document.documentElement.scrollWidth - innerWidth, small: [...document.querySelectorAll('#tahajjud-root > section:not(.tj-duas) :is(button, a, label)')].filter((e) => e.getBoundingClientRect().height < 43.5).map((e) => e.outerHTML.slice(0, 80)) }));
      assert.deepEqual(r, { wide: 0, small: [] }, `${language} ${width}`);
    }
  });
  assert.deepEqual(errors, []); console.log(`PASS Tahajjud: ${n} checks`);
})().catch((e) => { console.error(e); process.exitCode = 1; }).finally(async () => { await browser?.close(); server.kill(); });

'use strict';
// 2.11.0: fixes from the app pages audit (10 Dec 2026).
const { chromium } = require('playwright'), assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path'), { spawn } = require('node:child_process');
const openPanel = async (page, id) => { const d = page.locator(`details[data-panel="${id}"]`); if (!(await d.evaluate((e) => e.open))) await d.locator(':scope > summary').click(); };
const { navClick } = require('./nav-helper.cjs');
const base = 'http://127.0.0.1:8777', server = spawn('python3', ['-m', 'http.server', '8777', '--bind', '127.0.0.1'], { stdio: 'ignore' });
const shots = path.resolve('docs/screenshots/release-2.21.1');
let browser, n = 0;
const check = async (name, fn) => { await fn(); console.log(`PASS Audit ${++n}: ${name}`); };

async function fresh(time, { lang } = {}) {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, timezoneId: 'Asia/Dubai' });
  await context.route((u) => !u.href.startsWith('http://127.0.0.1'), (r) => r.abort());
  await context.addInitScript(() => localStorage.setItem('istiqamah.releaseSeen.2.40.0', 'seen'));
  const page = await context.newPage(), errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.clock.install({ time: new Date(time) });
  await page.goto(base); await page.waitForFunction(() => !!window.Istiqamah);
  await page.locator('[data-draft="name"]').fill('Audit');
  if (lang) await page.locator('[data-draft="language"]').selectOption(lang).catch(() => {});
  for (let i = 0; i < 3; i++) await page.locator('[data-action="wizard-next"]').click();
  await page.locator('[data-action="finish-wizard"]').click();
  if (await page.locator('[data-action="ramadan-setup-skip"]').isVisible()) await page.locator('[data-action="ramadan-setup-skip"]').click();
  return { context, page, errors };
}

(async () => {
  const tr = await import(require('node:url').pathToFileURL(path.resolve('js/tracking.js')).href);
  await check('date rule: upcoming, before tracking, no record and recorded are distinct; setup day never counts as missed', async () => {
    const state = { settings: { startedOn: '2026-12-09' }, days: { '2026-12-09': { values: { a: 0 } }, '2026-12-10': { values: {} } } };
    assert.equal(tr.dayStatus(state, '2026-12-11', '2026-12-10'), 'upcoming');
    assert.equal(tr.dayStatus(state, '2026-12-08', '2026-12-10'), 'before');
    assert.equal(tr.dayStatus(state, '2026-12-09', '2026-12-10'), 'recorded');
    assert.equal(tr.dayStatus(state, '2026-12-10', '2026-12-10'), 'no-record');
    assert.equal(tr.missEligible(state, '2026-12-09', '2026-12-10'), false, 'setup day is partial');
    assert.equal(tr.missEligible({ settings: { startedOn: '2026-12-01' }, days: {} }, '2026-12-09', '2026-12-10'), true);
    assert.equal(tr.trackingStart({ days: { '2026-11-03': {}, '2026-11-01': {} } }, '2026-12-10'), '2026-11-01', 'older profiles use their earliest record');
  });

  for (let i = 0; i < 50; i++) { try { if ((await fetch(base)).ok) break; } catch {} await new Promise((r) => setTimeout(r, 100)); }
  browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined, headless: true, args: ['--no-sandbox'] });
  fs.mkdirSync(shots, { recursive: true });

  await check('Today: setting up at 23:58 in Dubai does not list yesterday as missed after midnight', async () => {
    const { context, page } = await fresh('2026-12-09T23:58:00+04:00');
    assert.equal(await page.evaluate(() => Istiqamah.state.settings.startedOn), '2026-12-09');
    await page.clock.fastForward('00:05:00'); await page.reload(); await page.waitForFunction(() => !!window.Istiqamah);
    assert.equal(await page.evaluate(() => Istiqamah.today()), '2026-12-10');
    assert.equal(await page.locator('#recovery-card, .recovery-card').count(), 0);
    assert.doesNotMatch(await page.locator('#main').innerText(), /What you missed/);
    await context.close();
  });

  await check('Progress: Dec 9, 10 and 11 are distinct; labels name the habit, date and state; check-ins count eligible days', async () => {
    const { context, page, errors } = await fresh('2026-12-10T09:00:00+04:00');
    // A profile that started on Dec 9 with a recorded zero that day and nothing saved today.
    await page.evaluate(() => { const s = Istiqamah.state; s.settings.startedOn = '2026-12-09'; s.days['2026-12-09'] = structuredClone(s.days['2026-12-10']); s.days['2026-12-09'].values = { quran: 0 }; s.days['2026-12-10'].values = {}; Istiqamah.storage.save(); });
    await navClick(page, 'progress');
    await page.locator('[data-panel="consistency"] > summary').click();
    const label = (day) => page.locator('table.heatmap tbody tr').filter({ hasText: 'Pray Fajr' }).locator('td').nth(day).getAttribute('aria-label');
    assert.match(await label(8), /Pray Fajr, December 8, 2026: Before you started/);
    assert.match(await label(9), /Pray Fajr, December 9, 2026: 0%/);
    assert.match(await label(10), /Pray Fajr, December 10, 2026: No record/);
    assert.match(await label(11), /Pray Fajr, December 11, 2026: Upcoming/);
    assert.match(await label(31), /Upcoming/);
    const cls = (day) => page.locator('table.heatmap tbody tr').first().locator('td').nth(day).getAttribute('class');
    assert.equal(await cls(8), 'before'); assert.equal(await cls(11), 'future');
    const days = page.locator('.statgrid strong').filter({ has: page.locator('[data-roll="p-days"]') });
    assert.equal(await days.locator('[data-roll]').getAttribute('aria-label'), '0');
    assert.match(await days.innerText(), /\/ 2$/, 'Dec 9 and 10 are the only eligible days');
    assert.match(await page.locator('.heat-legend').innerText(), /Upcoming[\s\S]*Before you started/);
    await page.locator('table.heatmap').scrollIntoViewIfNeeded();
    await page.screenshot({ path: path.join(shots, 'progress-day-states-en.png') });
    // A past month with real records keeps its percentages.
    await page.evaluate(() => { const s = Istiqamah.state; s.settings.startedOn = '2026-11-01'; s.days['2026-11-05'] = structuredClone(s.days['2026-12-09']); s.days['2026-11-05'].values = { 'prayer-Fajr': 1 }; Istiqamah.storage.save(); });
    await page.locator('#month-picker').fill('2026-11'); await page.locator('#month-picker').dispatchEvent('change');
    assert.match(await label(5), /November 5, 2026: 100%/);
    assert.match(await label(30), /No record/);
    assert.deepEqual(errors, []);
    await context.close();
  });

  const { context, page, errors } = await fresh('2026-12-10T09:00:00+04:00');
  await check('Reflections: a visible Write a reflection action edits the same record as Today', async () => {
    await navClick(page, 'reflections');
    await page.locator('#your-writing').waitFor({ timeout: 5000 });
    assert.equal(await page.locator('#your-writing h2 span').first().innerText(), 'Your writing');
    assert.match(await page.locator('#adhkar-heading').innerText(), /Adhkar/);
    await page.locator('[data-reflect-write]').click();
    await page.locator('#rj-well').fill('Prayed Fajr with the family');
    await page.locator('#modal .btn[data-action="close-modal"]').click();
    await page.waitForFunction(() => /Prayed Fajr with the family/.test(document.querySelector('#your-writing').innerText));
    assert.equal(await page.evaluate(() => Istiqamah.getDay('2026-12-10').journal.well), 'Prayed Fajr with the family');
    await navClick(page, 'progress');
    assert.equal(await page.locator('.journal-fold').getAttribute('open'), null);
    await page.locator('.journal-fold summary').click();
    assert.equal(await page.locator('#journal-well').inputValue(), 'Prayed Fajr with the family');
    await page.locator('#journal-well').fill('Edited on Today');
    await navClick(page, 'reflections');
    assert.match(await page.locator('#your-writing').innerText(), /Edited on Today/);
    await page.screenshot({ path: path.join(shots, 'reflections-writing-en.png') });
  });

  await check('Settings: friendly prayer method names (stored value unchanged) and habit-specific control names', async () => {
    await navClick(page, 'settings');
    await openPanel(page, 'prayer-times'); // 2.25.0: Settings sections sit inside collapsed rows
    const sel = page.locator('select[data-profile="method"]');
    assert.equal(await sel.inputValue(), await page.evaluate(() => Istiqamah.state.profile.method));
    const texts = await sel.locator('option').allInnerTexts();
    assert(texts.includes('Muslim World League') && texts.includes('Moonsighting Committee'), texts.join('|'));
    assert(!texts.some((x) => /^[A-Z][a-z]+[A-Z]/.test(x)), 'no CamelCase names');
    await sel.selectOption('MoonsightingCommittee');
    assert.equal(await page.evaluate(() => Istiqamah.state.profile.method), 'MoonsightingCommittee');
    const quranRemove = page.locator('[data-action="remove-habit"][data-id="quran"]');
    assert.match(await quranRemove.getAttribute('aria-label'), /^Remove: Read Quran/);
    const ups = await page.locator('[data-action="move-habit"][data-value="-1"]').evaluateAll((els) => els.map((e) => e.getAttribute('aria-label')));
    assert.equal(new Set(ups).size, ups.length, 'every Move up button has its own name');
  });

  await check('Qibla: explains on-device direction to Makkah; manual city returns to Qibla with a bearing', async () => {
    await navClick(page, 'tools'); await page.locator('#main [data-action="tool"][data-id="qibla"]').click();
    assert.match(await page.locator('#qibla-setup').innerText(), /used only on this device to calculate the direction to the Kaaba in Makkah/);
    await page.locator('#qibla-setup [data-action="location"]').click();
    assert(await page.locator('#qibla-return [data-qibla-return]').isDisabled());
    await page.locator('#main [data-profile="city"]').fill('Dubai'); await page.locator('#main [data-profile="city"]').blur();
    await page.locator('#qibla-return [data-qibla-return]:not([disabled])').waitFor();
    await page.locator('[data-qibla-return]').click();
    assert(await page.locator('#qibla-bearing').isVisible());
    assert.match(await page.locator('#qibla-bearing').innerText(), /° from North/);
  });

  await check('Toolkit, Tasbih, Fasting and Prayer log: clear names and empty states', async () => {
    const openTool = async (id) => { await navClick(page, 'tools'); await page.locator(`#more-hub [data-action="tool"][data-id="${id}"]`).click(); };
    await openTool('tasbih');
    assert.equal(await page.locator('#tasbih-title').innerText(), 'Free counter');
    await openTool('fasting');
    assert.equal(await page.locator('#month-picker').getAttribute('aria-label'), 'Fasting month');
    assert.equal(await page.getByLabel('Fasting month').count(), 1);
    await openTool('prayers');
    assert.equal(await page.locator('#qada-card .badge').innerText(), 'Nothing owed');
    assert.equal(await page.locator('#qada-card .progress-track').count(), 0);
    await openTool('library');
    assert.match(await page.locator('.third-party-note').innerText(), /Third-party content/);
  });

  await check('Arabic and keyboard: friendly labels translate, RTL holds, no sideways scroll', async () => {
    await page.evaluate(async () => { const { session } = await import('./js/session.js?v=2.40.0'), { loadTranslations } = await import('./js/i18n.js?v=2.40.0'); session.lang = 'ar'; session.state.profile.language = 'ar'; await loadTranslations('ar'); document.documentElement.dir = 'rtl'; document.documentElement.lang = 'ar'; Istiqamah.render(); });
    await navClick(page, 'settings');
    await openPanel(page, 'prayer-times');
    assert((await page.locator('select[data-profile="method"] option').allInnerTexts()).includes('رابطة العالم الإسلامي'));
    assert.match(await page.locator('[data-action="remove-habit"][data-id="quran"]').getAttribute('aria-label'), /^حذف|^إزالة|: /);
    await navClick(page, 'reflections');
    await page.locator('[data-reflect-write]').focus(); await page.keyboard.press('Enter');
    assert(await page.locator('#modal').isVisible());
    await page.keyboard.press('Escape');
    assert(!(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1)));
    await page.screenshot({ path: path.join(shots, 'reflections-writing-ar.png') });
    assert.deepEqual(errors, []);
  });

  await context.close();
  console.log(`PASS Audit: ${n} checks`);
})().catch((e) => { console.error(e); process.exitCode = 1; }).finally(async () => { await browser?.close(); server.kill(); });

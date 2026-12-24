'use strict';
// 2.17.0: reminders sheet, toolkit organiser, universal search, daily inspiration reader.
const { navClick } = require('./nav-helper.cjs');
const { chromium } = require('playwright'), assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path'), { spawn } = require('node:child_process');
const base = 'http://127.0.0.1:8785', server = spawn('python3', ['-m', 'http.server', '8785', '--bind', '127.0.0.1'], { stdio: 'ignore' });
const shots = path.resolve('docs/screenshots/release-2.21.1');
let browser, n = 0;
const check = async (name, fn) => { await fn(); console.log(`PASS Smart ${++n}: ${name}`); };

(async () => {
  for (let i = 0; i < 50; i++) { try { if ((await fetch(base)).ok) break; } catch {} await new Promise((r) => setTimeout(r, 100)); }
  browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined, headless: true, args: ['--no-sandbox'] });
  fs.mkdirSync(shots, { recursive: true });
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, timezoneId: 'Asia/Dubai', acceptDownloads: true });
  await context.grantPermissions(['notifications', 'clipboard-read', 'clipboard-write'], { origin: base });
  await context.route((u) => !u.href.startsWith('http://127.0.0.1'), (r) => r.abort());
  await context.addInitScript(() => {
    localStorage.setItem('istiqamah.releaseSeen.2.42.0', 'seen');
    // A fake speech recogniser: no audio leaves the test.
    window.__spoke = 0;
    window.SpeechRecognition = window.webkitSpeechRecognition = class { start() { window.__spoke++; setTimeout(() => { this.onresult?.({ results: [[{ transcript: 'travel' }]] }); this.onend?.(); }, 20); } };
  });
  const page = await context.newPage(), errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.clock.install({ time: new Date('2026-12-11T09:00:00+04:00') });
  await page.goto(base); await page.waitForFunction(() => !!window.Istiqamah);
  await page.locator('[data-draft="name"]').fill('Riyad');
  await page.locator('[data-draft="city"]').fill('Dubai'); await page.locator('[data-draft="city"]').blur();
  await page.locator('[data-action="skip-wizard"]').click(); await page.locator('[data-action="finish-wizard"]').click();
  // Wait for a sheet's slide-up (and any other running animations on it) to finish before tapping inside.
  const settled = (loc) => loc.evaluate((el) => Promise.all(el.getAnimations({ subtree: true }).filter((a) => a.effect?.getTiming().iterations !== Infinity).map((a) => a.finished.catch(() => {})))).then(() => page.waitForTimeout(60));
  const skip = async () => { if (await page.locator('[data-action="ramadan-setup-skip"]').isVisible()) await page.locator('[data-action="ramadan-setup-skip"]').click(); };
  await skip();

  await check('bell: "Choose your reminders" with five groups; Quran is on automatically with a Quran goal; Save stores every choice', async () => {
    await page.locator('.topbar [data-reminders-open]').click();
    const d = page.locator('#reminder-sheet[open]'); await d.waitFor(); await settled(d);
    assert.match(await d.innerText(), /Choose your reminders[\s\S]*Turn on the reminders you want\. You can change your choices anytime\./);
    assert.equal(await d.locator('[data-rem-group]').count(), 5);
    assert.equal(await d.locator('[data-rem-group="quran"]').isChecked(), true, 'auto-on: today has a Read Quran habit');
    assert(await d.locator('.rem-sub').isHidden());
    await d.locator('label[for="rem-prayer"]').click();
    assert(await d.locator('.rem-sub').isVisible());
    await d.locator('[data-rem-sub="checkin"]').check();
    await d.locator('label[for="rem-fasting"]').click(); await d.locator('label[for="rem-adhkar"]').click();
    await page.waitForTimeout(400); await page.screenshot({ path: path.join(shots, 'reminders-sheet.png') });
    await d.locator('[data-rem="save"]').click();
    await page.waitForFunction(() => !document.querySelector('#reminder-sheet[open]'));
    // The browser permission prompt resolves after the sheet closes; give it a moment.
    await page.waitForFunction(() => Istiqamah.state.settings.reminders === true, null, { timeout: 5000 }).catch(() => {});
    const s = await page.evaluate(() => ({ n: Istiqamah.state.settings.nativeNotifications, f: Istiqamah.state.faith.reminders, web: Istiqamah.state.settings.reminders }));
    assert.equal(s.n.enabled, true); assert(Object.values(s.n.prayers).every(Boolean));
    assert.deepEqual([s.n.habits.morning, s.n.habits.evening, s.n.habits.bedtime, s.n.habits.quran, s.n.habits.suhoor], [true, true, true, true, true]);
    assert.deepEqual([s.f.checkin, s.f.sunrise, s.f.fasting, s.f.jumuah, s.f.salawat], [true, false, true, true, true]);
    assert.equal(s.web, true, 'browser notification permission asked and granted');
    assert.equal(await page.evaluate(() => Istiqamah.validate(Istiqamah.state)), true);
    await page.locator('.topbar [data-reminders-open]').click();
    assert.equal(await page.locator('#reminder-sheet [data-rem-group="fasting"]').isChecked(), true);
    await page.locator('#reminder-sheet [data-rem="settings"]').click();
    await page.locator('#reminder-settings').waitFor();
    await navClick(page, 'today');
  });

  await check('fasting reminders: evening before Monday/Thursday (slot 35) and before the White Days (slot 36)', async () => {
    const r = await page.evaluate(async () => {
      const { faithProviders, hijri } = await import('./js/faith.js?v=2.42.0');
      const { zonedDate } = await import('./js/schedule.js?v=2.42.0');
      const { offsetDay } = await import('./js/dates.js?v=2.42.0');
      const p = faithProviders({ timeOnDate: zonedDate });
      const slots = (k) => p.flatMap((f) => f(k)).map((x) => x.slot);
      let k12 = '2026-12-01'; while (hijri(k12).day !== 12) k12 = offsetDay(k12, 1);
      return { sun: slots('2026-12-13'), wed: slots('2026-12-16'), tue: slots('2026-12-15'), w12: slots(k12) };
    });
    assert(r.sun.includes(35) && r.wed.includes(35) && !r.tue.includes(35)); assert(r.w12.includes(36));
  });

  await check('toolkit organiser: Edit or long-press; 2×2 / 3×3 / pills; pin, hide and reorder (drag or keys); remembered', async () => {
    await navClick(page, 'tools');
    await page.locator('#daily-toolkit [data-toolkit="edit"]').click();
    const d = page.locator('#organise-sheet[open]'); await d.waitFor(); await settled(d); // let the sheet finish sliding up
    assert.equal(await d.locator('.org-row').count(), 17); // Includes four independent book guides
    await d.locator('[data-org="qibla"] [data-org-hide]').click();
    await d.locator('[data-org="fasting"] [data-org-pin]').click();
    const order = async () => d.locator('.org-row').evaluateAll((rows) => rows.map((r) => r.dataset.org));
    const wordsAt = (await order()).indexOf('words');
    await d.locator('[data-org="words"] [data-org-drag]').focus(); await page.keyboard.press('ArrowUp');
    assert.equal((await order()).indexOf('words'), wordsAt - 1, 'ArrowUp moves the tool up one place'); // 2.25.0: position-independent (15 tools)
    await d.locator('[data-org="wealth"]').scrollIntoViewIfNeeded();
    const h = await d.locator('[data-org="wealth"] [data-org-drag]').boundingBox(), target = await d.locator('[data-org="skills"]').boundingBox();
    await page.mouse.move(h.x + h.width / 2, h.y + h.height / 2); await page.mouse.down();
    await page.mouse.move(h.x + h.width / 2, target.y + 4, { steps: 8 }); await page.mouse.up();
    await d.locator('[data-org-density="2x2"]').click();
    await page.waitForTimeout(400); await page.screenshot({ path: path.join(shots, 'organise-menu.png') });
    await d.locator('[data-org-save]').click();
    // Today re-renders after the save; read the grid once the new layout is in.
    await page.waitForFunction(() => !document.querySelector('#organise-sheet[open]') && !!document.querySelector('#daily-toolkit .tool-grid.density-2x2'));
    const ids = await page.$$eval('#daily-toolkit .tool-tile', (els) => els.map((e) => e.dataset.id));
    assert.equal(ids[0], 'fasting', 'pinned first (after the Manzil feature card)');
    assert(!ids.includes('qibla'), 'hidden from the organized grid');
    await page.fill('#more-search', 'Qibla');
    assert(await page.locator('.search-hidden [data-id="qibla"]').isVisible());
    await page.fill('#more-search', '');
    assert(!(await page.locator('.search-hidden [data-id="qibla"]').isVisible()));
    assert(ids.indexOf('wealth') < ids.indexOf('skills'), 'dragged above Skills');
    assert(await page.locator('#daily-toolkit .tool-grid.density-2x2').count());
    await page.locator('#daily-toolkit').screenshot({ path: path.join(shots, 'toolkit-2x2.png') });
    await page.reload(); await page.waitForFunction(() => !!window.Istiqamah);
    await navClick(page, 'tools');
    await page.locator('#daily-toolkit').waitFor();
    assert(await page.locator('#daily-toolkit .tool-grid.density-2x2').count(), 'remembered');
    await page.locator('#daily-toolkit .tool-tile').first().scrollIntoViewIfNeeded();
    const tile = await page.locator('#daily-toolkit .tool-tile').first().boundingBox();
    await page.mouse.move(tile.x + 20, tile.y + 20); await page.mouse.down(); await page.waitForTimeout(700); await page.mouse.up();
    await page.locator('#organise-sheet[open]').waitFor(); await page.waitForTimeout(450);
    await page.locator('#organise-sheet [data-org-density="pills"]').click(); await page.locator('#organise-sheet [data-org-save]').click();
    await page.locator('#daily-toolkit .tool-pills').waitFor();
    assert.equal(await page.locator('#daily-toolkit .tool-pill').count(), 10, 'seven visible secondary tools plus Ramadan, Reflections and Qada');
    for (const id of ['ramadan','reflections','progress']) assert(await page.locator(`.tool-pill[data-id="${id}"]`).isVisible());
    assert.equal(await page.locator('#manzil-card').count(), 0, 'compact pills omit the pinned card');
    await page.locator('#daily-toolkit [data-toolkit="edit"]').click(); await page.locator('#organise-sheet[open]').waitFor(); await page.waitForTimeout(450); await page.locator('#organise-sheet [data-org-reset]').click(); await page.locator('#organise-sheet [data-org-save]').click();
    await page.locator('#manzil-card').waitFor();
  });

  await check('search: header pill (or "/"); occasions like "anxiety", Arabic without harakat, Manzil and habits; results open their screen', async () => {
    await page.locator('.topbar [data-search-open]').click();
    const d = page.locator('#search-sheet[open]'); await d.waitFor();
    assert.equal(await d.locator('#global-search').getAttribute('placeholder'), 'Search adhkar, duas, Manzil, or habits...');
    await d.locator('#global-search').fill('anxiety');
    await d.locator('[data-srch-kind="situation"][data-srch-id="distress"]').waitFor();
    await d.locator('#global-search').fill('سبحان الله وبحمده');
    assert((await d.locator('[data-srch-kind="dhikr"]').count()) >= 1);
    await d.locator('#global-search').fill('Ikhlaas');
    await d.locator('[data-srch-kind="manzil"]').first().waitFor();
    await page.screenshot({ path: path.join(shots, 'search.png') });
    await d.locator('[data-srch-kind="manzil"]').first().click();
    await page.locator('#manzil-root .manzil-verse').first().waitFor();
    await navClick(page, 'today');
    await page.keyboard.press('/'); await page.locator('#search-sheet[open]').waitFor();
    await page.locator('#global-search').fill('water');
    await page.locator('[data-srch-kind="habit"][data-srch-id="water"]').click();
    await page.waitForFunction(() => document.querySelector('[data-habit-card="water"]')?.getBoundingClientRect().top < innerHeight);
  });

  await check('voice search: asks once what it sends and to whom, then fills the box', async () => {
    await page.locator('.topbar [data-search-open]').click();
    await page.locator('#search-sheet [data-srch-voice]').click();
    assert.match(await page.locator('.voice-consent').innerText(), /may send your voice to its provider/);
    assert.equal(await page.evaluate(() => window.__spoke), 0, 'nothing heard before agreeing');
    await page.locator('[data-voice-ok]').click();
    await page.waitForFunction(() => document.querySelector('#global-search').value === 'travel');
    await page.locator('[data-srch-kind="situation"][data-srch-id="travel"]').waitFor();
    await page.locator('[data-srch-close]').click();
  });

  await check('daily inspiration: tap a card to open; arrows and dots browse 7 days; Share makes a clean image; More copies text', async () => {
    await navClick(page, 'reflections');
    await page.locator('.verse-slide .quran').first().click();
    const d = page.locator('#insp-dialog[open]'); await d.waitFor();
    assert.equal(await d.locator('.insp-dots .dot').count(), 7);
    const first = await d.locator('.insp-ar').innerText();
    await d.locator('[data-insp="prev"]').click();
    assert.notEqual(await d.locator('.insp-ar').innerText(), first);
    assert.equal(await d.locator('.insp-dots .dot.on').getAttribute('data-back'), '1');
    await d.locator('.insp-dots .dot').last().click(); assert.equal(await d.locator('.insp-ar').innerText(), first);
    await page.screenshot({ path: path.join(shots, 'inspiration-modal.png') });
    const dl = page.waitForEvent('download');
    await d.locator('[data-insp="share"]').click();
    const file = await dl; const p = await file.path();
    assert.equal(fs.readFileSync(p).subarray(1, 4).toString(), 'PNG');
    fs.copyFileSync(p, path.join(shots, 'share-card.png'));
    await d.locator('.insp-more summary').click(); await d.locator('[data-insp="copy"]').click();
    assert.match(await page.evaluate(() => navigator.clipboard.readText()), /Quran \d+:\d+/);
    await d.locator('[data-insp="close"]').click();
    await page.locator('.name-slide [data-insp-open]').click();
    assert.match(await page.locator('#insp-dialog .insp-title, #insp-dialog h2').first().innerText(), /Name/);
    await page.locator('#insp-dialog [data-insp="close"]').click();
  });

  await check('logo returns to Today; Arabic RTL and dark hold at 390px; no runtime errors', async () => {
    await navClick(page, 'settings');
    await page.locator('.topbar .home-link').click();
    await page.locator('.dash-hero').waitFor();
    await page.evaluate(() => { Istiqamah.state.profile.language = 'ar'; Istiqamah.state.settings.theme = 'dark'; Istiqamah.storage.save(); });
    await page.reload(); await page.waitForFunction(() => !!window.Istiqamah); await skip();
    await page.locator('.topbar [data-reminders-open]').click(); await page.waitForTimeout(400);
    assert(await page.evaluate(() => document.querySelector('#reminder-sheet').scrollWidth <= innerWidth + 1));
    await page.screenshot({ path: path.join(shots, 'reminders-ar-dark.png') });
    await page.locator('#reminder-sheet [data-rem="close"]').click();
    await page.evaluate(() => { Istiqamah.state.profile.language = 'en'; Istiqamah.state.settings.theme = 'light'; Istiqamah.storage.save(); });
    assert.deepEqual(errors, []);
  });

  console.log(`PASS Smart: ${n} checks`);
})().catch((e) => { console.error(e); process.exitCode = 1; }).finally(async () => { await browser?.close(); server.kill(); });

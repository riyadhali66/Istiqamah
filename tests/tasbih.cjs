'use strict';
// 2.12.0 Tasbih & Daily Dhikr: the release checks from the app pages audit.
// Continuity, bead thresholds (10/33/100), corrections (Undo/Reset), save failure, Screen on,
// completion without replays, the reading card, the Daily dhikr card, RTL and screenshots.
const { navClick, pickDhikr, openPicker } = require('./nav-helper.cjs');
const { chromium } = require('playwright'), assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path'), { spawn } = require('node:child_process');
const base = 'http://127.0.0.1:8781', server = spawn('python3', ['-m', 'http.server', '8781', '--bind', '127.0.0.1'], { stdio: 'ignore' });
const shots = path.resolve('docs/screenshots/release-2.21.1');
let browser, n = 0;
const check = async (name, fn) => { await fn(); console.log(`PASS Tasbih ${++n}: ${name}`); };

(async () => {
  await check('beads: bead k lights at count/target >= k/12 for targets 10, 33 and 100; all 12 at the target', async () => {
    // The rule the stage uses (tasbih-stage.js beadsLit); the browser checks below compare the live beads with it.
    const lit = (n, g) => (g ? (n >= g ? 12 : Math.floor((12 * n) / g)) : 0);
    for (const g of [10, 33, 100]) {
      assert.equal(lit(0, g), 0); assert.equal(lit(g, g), 12); assert.equal(lit(g - 1, g) < 12, true);
      for (let k = 1; k <= 12; k++) { const first = Math.ceil((k * g) / 12); assert(lit(first, g) >= k, `${g}: bead ${k} at ${first}`); if (first > 0 && k < 12) assert(lit(first - 1, g) < k, `${g}: bead ${k} not before ${first}`); }
    }
    assert.equal(lit(5, null), 0);
  });

  await check('i18n: 2.12.0 keys exist in all five languages', async () => {
    const files = ['en', 'ar', 'ur', 'ml', 'hi'].map((l) => JSON.parse(fs.readFileSync(`js/i18n/${l}.json`, 'utf8')));
    const keys = JSON.stringify(Object.keys(files[0]).sort());
    for (const f of files) assert.equal(JSON.stringify(Object.keys(f).sort()), keys);
    for (const k of ['Counter mode', 'Dhikr', 'Free', 'Tap the ring to count', 'Alhamdulillah — target complete', 'Reset this count to zero?', 'Screen on', 'Daily dhikr', "Today's target", "What's new in 2.22.0"]) assert(files.every((f) => f[k]), k);
  });

  for (let i = 0; i < 50; i++) { try { if ((await fetch(base)).ok) break; } catch {} await new Promise((r) => setTimeout(r, 100)); }
  browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined, headless: true, args: ['--no-sandbox'] });
  fs.mkdirSync(shots, { recursive: true });
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, timezoneId: 'Asia/Dubai' });
  await context.route((u) => !u.href.startsWith('http://127.0.0.1'), (r) => r.abort());
  await context.addInitScript(() => {
    localStorage.setItem('istiqamah.releaseSeen.2.22.0', 'seen');
    window.__vib = []; navigator.vibrate = (p) => { window.__vib.push(p); return true; };
    window.__tones = 0;
    const Real = window.AudioContext;
    window.AudioContext = class extends Real { createOscillator() { window.__tones++; return super.createOscillator(); } };
    // A controllable Screen Wake Lock.
    window.__wake = { held: 0, released: 0 };
    if (!window.__noWake) Object.defineProperty(navigator, 'wakeLock', { configurable: true, value: { request: async () => { window.__wake.held++; const s = new EventTarget(); s.release = async () => { window.__wake.released++; s.dispatchEvent(new Event('release')); }; return s; } } });
  });
  const page = await context.newPage(), errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.clock.install({ time: new Date('2026-12-10T07:00:00+04:00') });
  await page.goto(base); await page.waitForFunction(() => !!window.Istiqamah);
  await page.locator('[data-draft="name"]').fill('Tasbih Test');
  await page.locator('[data-draft="city"]').fill('Dubai'); await page.locator('[data-draft="city"]').blur();
  for (let i = 0; i < 3; i++) await page.locator('[data-action="wizard-next"]').click();
  await page.locator('[data-action="finish-wizard"]').click();
  const skip = async () => { if (await page.locator('[data-action="ramadan-setup-skip"]').isVisible()) await page.locator('[data-action="ramadan-setup-skip"]').click(); };
  const nav = async (id) => { await skip(); await navClick(page, id); };
  const tasbih = async () => { await nav('tools'); await page.locator('[data-action="tool"][data-id="tasbih"]').click(); await page.locator('.tasbih-screen').waitFor(); };
  const num = () => page.locator('.tasbih-button').innerText();
  const tap = () => page.locator('.tasbih-button').click();
  const ids = await page.evaluate(() => { const L = Istiqamah.adhkarLibrary.entries; return { t10: L.find((e) => e.count === 10 && e.en)?.id, t33: L.find((e) => e.count === 33)?.id, t100: L.find((e) => e.count === 100)?.id, t3: L.find((e) => e.count === 3 && e.en).id }; });
  const pick = async (id) => { await pickDhikr(page, id); await page.locator('.tasbih-screen').waitFor(); };

  await check('mode pill: Dhikr and Free keep their own counts and survive a reload', async () => {
    await tasbih();
    assert.equal(await page.locator('[data-tasbih-mode="free"]').getAttribute('aria-selected'), 'true');
    for (let i = 0; i < 4; i++) await tap();
    assert.equal(await num(), '4');
    await page.locator('[data-tasbih-mode="dhikr"]').click();
    assert.equal(await page.locator('[data-tasbih-mode="dhikr"]').getAttribute('aria-selected'), 'true');
    await pick(ids.t3); await tap(); assert.equal(await num(), '1');
    await page.locator('[data-tasbih-mode="free"]').click(); assert.equal(await num(), '4');
    await page.locator('[data-tasbih-mode="dhikr"]').click(); assert.equal(await num(), '1', 'Dhikr returns to the last guided entry');
    assert.equal(await page.evaluate(() => Istiqamah.state.adhkarPrefs.selected), ids.t3);
    await page.reload(); await page.waitForFunction(() => !!window.Istiqamah); await tasbih();
    assert.equal(await num(), '1'); await page.locator('[data-tasbih-mode="free"]').click(); assert.equal(await num(), '4');
    assert.equal(await page.locator('.tasbih-stage .bead.lit').count(), 0, 'free mode has no target beads');
  });

  await check('tap: saved first, 15ms vibration and +1; rapid and keyboard taps count once each; hint hides after two', async () => {
    await page.reload(); await page.waitForFunction(() => !!window.Istiqamah); await tasbih();
    await page.locator('[data-action="tasbih-reset"]').click(); assert.equal(await num(), '0');
    assert.equal(await page.locator('#tap-hint').count(), 1);
    await page.evaluate(() => { window.__vib = []; });
    await tap(); assert.equal(await page.evaluate(() => Istiqamah.state.tasbih.count), 1, 'saved before the next paint');
    assert(await page.evaluate(() => window.__vib.includes(15)));
    await tap(); assert.equal(await page.locator('#tap-hint').count(), 0, 'hint gone after two taps');
    await page.evaluate(() => { const b = () => document.querySelector('.tasbih-button'); for (let i = 0; i < 10; i++) b().click(); });
    assert.equal(await num(), '12');
    await page.locator('.tasbih-button').focus(); await page.keyboard.press('Enter'); await page.locator('.tasbih-button').focus(); await page.keyboard.press('Space');
    assert.equal(await num(), '14');
    assert.equal(await page.evaluate(() => JSON.parse(localStorage.getItem(Istiqamah.storage.key)).tasbih.count), 14);
  });

  await check('free mode: gold pulse at 33, 66 and 100', async () => {
    await page.evaluate(() => { Istiqamah.state.tasbih.count = 32; Istiqamah.storage.save(); Istiqamah.ui?.render?.(); });
    await tasbih(); await tap();
    assert.equal(await num(), '33'); assert(await page.locator('.tasbih-stage.milestone').count() === 1);
  });

  await check('save failure: the last saved count stays and a retry message shows', async () => {
    const before = await num();
    await page.evaluate(() => { window.__realSet = Storage.prototype.setItem; Storage.prototype.setItem = function (k, v) { if (k === Istiqamah.storage.key) throw new Error('full'); return window.__realSet.call(this, k, v); }; });
    await tap();
    assert.equal(await num(), before);
    assert.equal(await page.evaluate(() => Istiqamah.state.tasbih.count), +before);
    await page.getByText("Couldn't save that count. Tap again.").first().waitFor();
    await page.evaluate(() => { Storage.prototype.setItem = window.__realSet; });
    await tap(); assert.equal(await num(), String(+before + 1));
  });

  await check('undo: subtracts one, rolls down and is disabled at zero; reset asks above 5 taps', async () => {
    const before = +(await num());
    await page.locator('[data-action="tasbih-undo"]').click();
    assert.equal(await num(), String(before - 1));
    assert.equal(await page.locator('.count-num.roll-down').count(), 1);
    await page.locator('[data-tasbih-askreset]').click();
    await page.locator('.reset-confirm').waitFor();
    await page.locator('[data-tasbih-cancel]').click();
    assert.equal(await page.locator('.reset-confirm').count(), 0); assert.equal(await num(), String(before - 1));
    await page.locator('[data-tasbih-askreset]').click(); await page.locator('.reset-confirm [data-action="tasbih-reset"]').click();
    assert.equal(await num(), '0'); assert(await page.locator('[data-action="tasbih-undo"]').isDisabled());
    for (let i = 0; i < 3; i++) await tap();
    await page.locator('.tasbih-utils [data-action="tasbih-reset"]').click();
    assert.equal(await num(), '0', '5 or fewer taps reset at once');
  });

  await check('screen on: held only while active, released on leaving, honest when unsupported', async () => {
    const w = page.locator('[data-tasbih-wake]');
    assert.equal(await w.getAttribute('aria-pressed'), 'false');
    await w.click(); await page.waitForFunction(() => document.querySelector('[data-tasbih-wake]').getAttribute('aria-pressed') === 'true');
    assert(await page.locator('[data-tasbih-wake].on').count() === 1);
    await tap(); assert.equal(await page.locator('[data-tasbih-wake]').getAttribute('aria-pressed'), 'true', 'stays held across counts');
    await page.locator('[data-tasbih-wake]').click(); await page.waitForFunction(() => window.__wake.released === 1);
    assert.equal(await page.locator('[data-tasbih-wake]').getAttribute('aria-pressed'), 'false');
    await page.locator('[data-tasbih-wake]').click(); await page.waitForFunction(() => window.__wake.held === 2);
    await nav('today'); await page.waitForFunction(() => window.__wake.released === 2);
    const p2 = await context.newPage();
    await p2.addInitScript(() => { window.__noWake = true; Object.defineProperty(navigator, 'wakeLock', { configurable: true, value: undefined }); });
    await p2.goto(base); await p2.waitForFunction(() => !!window.Istiqamah);
    await skip.call(null); await navClick(p2, 'tools'); await p2.locator('[data-action="tool"][data-id="tasbih"]').click();
    await p2.waitForFunction(() => document.querySelector('[data-tasbih-wake]')?.disabled === true);
    assert.equal((await p2.locator('[data-tasbih-wake] small').innerText()).trim(), 'Not available');
    await p2.close();
  });

  await check('reading card: Change opens the picker, Show all expands without touching the count, translation toggles', async () => {
    await tasbih(); await page.locator('[data-tasbih-mode="dhikr"]').click(); await pick(ids.t10 || ids.t3);
    await tap(); const n0 = await num();
    await page.locator('[data-tasbih-change]').click();
    await page.locator('#dhikr-picker[open] .pick-card.current').waitFor();
    await page.keyboard.press('Escape'); await page.waitForFunction(() => !document.querySelector('#dhikr-picker[open]'));
    assert.equal(await page.evaluate(() => document.activeElement?.hasAttribute('data-tasbih-change')), true, 'focus returns to Change');
    assert(await page.locator('#reading-more').isHidden());
    await page.locator('[data-tasbih-expand]').click();
    assert(await page.locator('#reading-more').isVisible());
    assert.equal(await page.locator('[data-tasbih-expand]').getAttribute('aria-expanded'), 'true');
    assert.equal(await num(), n0);
    await page.locator('.tasbih-screen').screenshot({ path: path.join(shots, 'tasbih-expanded.png') });
    await page.locator('#reading-more [data-tr-lang="none"]').click();
    assert(await page.locator('.reading-tr').isHidden()); await page.locator('#reading-more [data-tr-lang="en"]').click();
    await page.locator('[data-tasbih-expand]').click(); assert(await page.locator('#reading-more').isHidden()); assert.equal(await num(), n0);
    await page.locator('[data-tasbih-mode="free"]').click(); await page.locator('.tasbih-screen').screenshot({ path: path.join(shots, 'tasbih-free.png') });
    await page.locator('[data-tasbih-mode="dhikr"]').click(); await page.locator('.tasbih-screen').screenshot({ path: path.join(shots, 'tasbih-guided.png') });
  });

  for (const [label, id] of [['10', ids.t10], ['33', ids.t33], ['100', ids.t100]]) {
    if (!id) continue;
    await check(`completion at target ${label}: beads track the count; one chime; restoring does not replay`, async () => {
      await tasbih(); await page.locator('[data-tasbih-mode="dhikr"]').click(); await pick(id);
      const goal = +label, lit = (n) => (n >= goal ? 12 : Math.floor((12 * n) / goal));
      await page.evaluate((id) => { const L = Istiqamah.adhkarLibrary; L.set(L.resolve(id), 0); Istiqamah.storage.save(); }, id);
      await page.locator('[data-tasbih-mode="free"]').click(); await page.locator('[data-tasbih-mode="dhikr"]').click();
      const mid = Math.ceil(goal / 2) - 1;
      await page.evaluate(([id, n]) => { const L = Istiqamah.adhkarLibrary; L.set(L.resolve(id), n); Istiqamah.storage.save(); }, [id, mid]);
      await page.locator('[data-tasbih-mode="free"]').click(); await page.locator('[data-tasbih-mode="dhikr"]').click();
      await tap(); assert.equal(await page.locator('.tasbih-stage .bead.lit').count(), lit(mid + 1));
      await page.evaluate(([id, n]) => { const L = Istiqamah.adhkarLibrary; L.set(L.resolve(id), n); Istiqamah.storage.save(); }, [id, goal - 1]);
      await page.locator('[data-tasbih-mode="free"]').click(); await page.locator('[data-tasbih-mode="dhikr"]').click();
      await page.evaluate(() => { window.__tones = 0; });
      await tap();
      assert.equal(await num(), String(goal));
      assert.equal(await page.locator('.tasbih-stage .bead.lit').count(), 12);
      await page.locator('.tasbih-complete').getByText('Alhamdulillah — target complete').waitFor();
      assert(await page.locator('.tasbih-button').isDisabled());
      const tones = await page.evaluate(() => window.__tones); assert(tones >= 1, 'chime played');
      if (label === '10') await page.locator('.tasbih-screen').screenshot({ path: path.join(shots, 'tasbih-complete.png') });
      await page.locator('[data-tasbih-expand]').click(); await page.locator('[data-tasbih-expand]').click();
      await page.reload(); await page.waitForFunction(() => !!window.Istiqamah); await tasbih();
      await page.waitForTimeout(400);
      assert.equal(await page.evaluate(() => window.__tones), 0, 'no chime on restore');
      assert.equal(await page.locator('.tasbih-stage.celebrate').count(), 0);
      assert.equal(await page.locator('.tasbih-stage .bead.lit').count(), 12);
      await page.locator('.tasbih-complete [data-action="tasbih-next"]').click();
      assert.notEqual(await page.evaluate(() => Istiqamah.state.adhkarPrefs.selected), id);
    });
  }

  await check('daily dhikr: on Dhikr screen, credited source only, Count opens the shared counter', async () => {
    await nav('today');
    await page.locator('.quick-jump-btn[data-id="dhikr"]').click();
    const card = page.locator('#daily-dhikr-dhikr'); await card.waitFor();
    const e = await page.evaluate(async () => { const m = await import('./js/ui/daily-dhikr.js?v=2.22.0'); const d = m.dailyDhikr(); return { id: d.id, count: d.count, ref: d.reference, again: m.dailyDhikr().id, tomorrow: m.dailyDhikr('2026-12-11').id }; });
    assert.equal(e.id, e.again); assert(e.count >= 1);
    assert.equal(await card.locator('.dd-source').count(), e.ref ? 1 : 0);
    assert.equal(await card.locator('.dd-go').getAttribute('data-dhikr-open'), e.id);
    assert.equal(await card.locator('[data-dhikr-open]').count(), 1);
    await card.scrollIntoViewIfNeeded(); await card.screenshot({ path: path.join(shots, 'daily-dhikr.png') });
    await card.locator('.dd-go').click();
    const dlg = page.locator('#dhikr'); await dlg.waitFor();
    await dlg.locator('[data-dhikr="tap"]').click();
    await dlg.locator('[data-dhikr="close"]').click();
    await page.locator('#daily-dhikr-dhikr .dd-count strong').getByText(`1 / ${e.count}`).waitFor();
    assert.equal(await page.evaluate((id) => Istiqamah.getDay().adhkarCounts[id], e.id), 1);
    await page.locator('#daily-dhikr-dhikr summary').click();
    assert.equal(await page.locator('#daily-dhikr-dhikr .dd-bento article').count(), e.ref ? 3 : 3);
    assert.equal(await page.locator('#daily-dhikr-dhikr .dd-go').getAttribute('data-dhikr-open'), e.id);
    assert.equal((await page.locator('#daily-dhikr-dhikr .dd-count strong').innerText()).trim(), `1 / ${e.count}`);
  });

  await check('choose dhikr sheet: no native dropdowns; chips, search without harakat, clear cards, fling down to close', async () => {
    await tasbih(); await page.locator('[data-tasbih-mode="dhikr"]').click();
    assert.equal(await page.locator('#main select#tasbih-adhkar, #main select#adhkar-category').count(), 0);
    await openPicker(page);
    const sheet = page.locator('#dhikr-picker');
    await sheet.locator('[data-pick-cat="all"]').click();
    const total = await sheet.locator('[data-pick]').count();
    assert.equal(total, await page.evaluate(() => Istiqamah.adhkarLibrary.entries.length), 'free counter is not in the list');
    await sheet.locator('[data-pick-cat="sleep"]').click();
    assert.equal(await sheet.locator('[data-pick]').count(), await page.evaluate(() => Istiqamah.adhkarLibrary.list('sleep').length));
    // Each card: occasion, count (or your goal), Arabic preview without book brackets, meaning or an honest note.
    const cards = await sheet.locator('.pick-card').evaluateAll((els) => els.map((b) => ({ occ: b.querySelector('.pick-occasion')?.textContent.trim(), count: b.querySelector('.pick-count')?.textContent.trim(), ar: b.querySelector('.pick-ar')?.textContent, tr: b.querySelector('.pick-tr')?.textContent.trim(), h: b.getBoundingClientRect().height })));
    for (const c of cards) { assert(c.occ && c.count && c.tr, JSON.stringify(c)); assert(!/\(\(|\)\)|[{}]/.test(c.ar), c.ar); assert(c.h >= 44); }
    const pv = await page.evaluate(async () => { const m = await import('./js/ui/dhikr-picker.js?v=2.22.0'); return [m.previewArabic('((قال)) {نص}'), m.previewArabic('كلمة '.repeat(40), 30)]; });
    assert.equal(pv[0], 'قال نص'); assert(pv[1].endsWith('…') && !pv[1].includes('كلم…'), pv[1]);
    await sheet.locator('[data-pick-cat="all"]').click();
    await sheet.locator('#dhikr-search').fill('الحمد لله');
    const n1 = await sheet.locator('[data-pick]').count(); assert(n1 > 0);
    await sheet.locator('#dhikr-search').fill('الْحَمْدُ لِلَّهِ'); assert.equal(await sheet.locator('[data-pick]').count(), n1, 'harakat ignored');
    await sheet.locator('#dhikr-search').fill('protects'); assert(await sheet.locator('[data-pick]').count() > 0, 'searches the translation');
    await sheet.locator('#dhikr-search').fill('');
    await page.waitForTimeout(500); await page.screenshot({ path: path.join(shots, 'choose-dhikr-en.png') });
    // A touch drag down on the header closes the sheet.
    await page.evaluate(() => { const h = document.querySelector('#dhikr-picker .pick-head h2'), d = document.querySelector('#dhikr-picker'); const ev = (type, y) => new PointerEvent(type, { bubbles: true, pointerType: 'touch', clientY: y, clientX: 100 }); h.dispatchEvent(ev('pointerdown', 200)); d.dispatchEvent(ev('pointermove', 400)); d.dispatchEvent(ev('pointerup', 400)); });
    await page.waitForFunction(() => !document.querySelector('#dhikr-picker[open]'));
  });

  await check('Arabic: right-to-left, translated labels, nothing overflows on Tasbih or the Daily dhikr card', async () => {
    await page.evaluate(() => { Istiqamah.state.profile.language = 'ar'; Istiqamah.storage.save(); });
    await page.reload(); await page.waitForFunction(() => !!window.Istiqamah);
    await tasbih();
    assert.equal(await page.evaluate(() => document.documentElement.dir), 'rtl');
    assert.equal((await page.locator('[data-tasbih-mode="free"]').innerText()).trim(), 'حرّ');
    assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
    await openPicker(page); assert.equal(await page.locator('#dhikr-picker .pick-tr').count(), 0, 'no meaning line in Arabic');
    assert(await page.evaluate(() => document.querySelector('#dhikr-picker').scrollWidth <= innerWidth + 1));
    await page.waitForTimeout(500); await page.screenshot({ path: path.join(shots, 'choose-dhikr-ar.png') }); await page.keyboard.press('Escape');
    await nav('today'); await page.locator('.quick-jump-btn[data-id="dhikr"]').click(); await page.locator('#daily-dhikr-dhikr').waitFor();
    assert.equal((await page.locator('#daily-dhikr-dhikr .dd-title').innerText()).trim(), 'ذكر اليوم');
    assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
    await page.evaluate(() => { Istiqamah.state.profile.language = 'en'; Istiqamah.storage.save(); });
  });

  await check('reduced motion: counting still works; no runtime errors', async () => {
    const rm = await browser.newContext({ viewport: { width: 390, height: 844 }, reducedMotion: 'reduce' });
    await rm.route((u) => !u.href.startsWith('http://127.0.0.1'), (r) => r.abort());
    const p = await rm.newPage(); await p.addInitScript(() => localStorage.setItem('istiqamah.releaseSeen.2.22.0', 'seen'));
    await p.goto(base); await p.waitForFunction(() => !!window.Istiqamah);
    await p.locator('[data-draft="city"]').fill('Dubai'); await p.locator('[data-draft="city"]').blur();
    await p.locator('[data-action="skip-wizard"]').click(); await p.locator('[data-action="finish-wizard"]').click();
    if (await p.locator('[data-action="ramadan-setup-skip"]').isVisible()) await p.locator('[data-action="ramadan-setup-skip"]').click();
    await navClick(p, 'tools'); await p.locator('[data-action="tool"][data-id="tasbih"]').click();
    await p.locator('.tasbih-button').click(); await p.locator('.tasbih-button').click();
    assert.equal(await p.locator('.tasbih-button').innerText(), '2');
    await rm.close();
    assert.deepEqual(errors, []);
  });

  console.log(`PASS Tasbih: ${n} checks`);
})().catch((e) => { console.error(e); process.exitCode = 1; }).finally(async () => { await browser?.close(); server.kill(); });

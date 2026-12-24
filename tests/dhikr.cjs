'use strict';
const { navClick, pickDhikr, openPicker } = require('./nav-helper.cjs');
// 2.7.0 Dhikr counter: themes and tiers from the licensed catalog, saved counts shared
// with the rest of the app, sound/haptic feedback, scrubbed scenes, RTL and reduced motion.
const { chromium } = require('playwright'), assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path'), { spawn } = require('node:child_process');
const base = 'http://127.0.0.1:8774', server = spawn('python3', ['-m', 'http.server', '8774', '--bind', '127.0.0.1'], { stdio: 'ignore' });
const shots = path.resolve('docs/screenshots/release-2.21.1');
let browser, n = 0;
const check = async (name, fn) => { await fn(); console.log(`PASS Dhikr ${++n}: ${name}`); };

(async () => {
  const m = await import(require('node:url').pathToFileURL(path.resolve('js/dhikr-model.js')).href);
  const data = await import(require('node:url').pathToFileURL(path.resolve('js/adhkar-data.js')).href);

  await check('model: detailed themes map to bundled entries; everything else is ambient', async () => {
    const e = (id) => data.byId.get(id);
    assert.equal(m.themeFor(e('azkar-5a0feb3546279c367a2f')), 'rizq');
    assert.equal(m.themeFor(e('seen-morning-33')), 'forgiveness');
    assert.equal(m.themeFor(e('seen-morning-2')), 'morning');
    assert.equal(m.themeFor(data.entries.find((x) => x.category === 'sleep' && x.id !== 'azkar-5a0feb3546279c367a2f')), 'sleep');
    assert.equal(m.themeFor(data.entries.find((x) => x.category === 'forgiveness')), 'forgiveness');
    assert.equal(m.tierFor(data.entries.find((x) => x.category === 'evening')), 'simple');
    assert.equal(m.tierFor(data.entries.find((x) => x.category === 'general')), 'simple');
    for (const id of Object.keys({ 'azkar-5a0feb3546279c367a2f': 1, 'seen-morning-33': 1 })) assert(data.byId.has(id), 'theme ids exist in the catalog');
  });

  await check('model: dhikr text is the catalog text, never generated; only bundled clips under media/dhikr are used', async () => {
    for (const entry of data.entries) {
      const item = m.dhikrItem(entry, { lang: 'en' });
      assert.equal(item.arabic, entry.text); assert.equal(item.translation, entry.en || '');
      assert.equal(item.transliteration, ''); assert.equal(m.dhikrItem(entry, { lang: 'ar' }).translation, entry.en || '');
      assert(['detailed', 'simple'].includes(item.animationTier)); assert.equal(item.mediaUrl, item.animationTier === 'detailed' ? `media/dhikr/${item.theme}.mp4` : '');
    }
    m.MEDIA.rizq = 'https://example.com/x.mp4'; assert.equal(m.mediaFor(data.byId.get('azkar-5a0feb3546279c367a2f')), '');
    m.MEDIA.rizq = 'media/dhikr/rizq.mp4'; assert.equal(m.mediaFor(data.byId.get('azkar-5a0feb3546279c367a2f')), 'media/dhikr/rizq.mp4');
    for (const t of m.DETAILED) assert(fs.statSync(`media/dhikr/${t}.mp4`).size < 2.5e6, `${t}.mp4 stays small`);
  });

  await check('model: progress with a target, and rounds of 33 without one', async () => {
    assert.deepEqual(m.progressFor(1, 3), { ring: 1 / 3, scene: 1 / 3, goal: 3, done: false, shown: 1 });
    assert.equal(m.progressFor(3, 3).done, true);
    const free = m.progressFor(33, null); assert.equal(free.ring, 1); assert.equal(free.round, true); assert.equal(free.scene, 1);
    assert.equal(m.progressFor(34, null).ring, 1 / 33); assert.equal(m.progressFor(0, null).ring, 0);
  });

  await check('i18n: new keys exist in all five languages', async () => {
    const files = ['en', 'ar', 'ur', 'ml', 'hi'].map((l) => JSON.parse(fs.readFileSync(`js/i18n/${l}.json`, 'utf8')));
    const keys = JSON.stringify(Object.keys(files[0]).sort());
    for (const f of files) assert.equal(JSON.stringify(Object.keys(f).sort()), keys);
    for (const k of ['Open counter', 'Tap sound', 'Count', 'Target reached', 'Round complete', "What's new in 2.45.0"]) assert(files.every((f) => f[k]), k);
  });

  // ---------- Browser ----------
  for (let i = 0; i < 50; i++) { try { if ((await fetch(base)).ok) break; } catch {} await new Promise((r) => setTimeout(r, 100)); }
  browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined, headless: true, args: ['--no-sandbox'] });
  fs.mkdirSync(shots, { recursive: true });
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, timezoneId: 'Asia/Dubai' });
  await context.route((u) => !u.href.startsWith('http://127.0.0.1'), (r) => r.abort());
  await context.addInitScript(() => {
    // These checks exercise the full Hisn al-Muslim list; the At-Tarefe default has its own suite (prayers.cjs).
    if (!localStorage.getItem('istiqamah.adhkarSet')) localStorage.setItem('istiqamah.adhkarSet', 'full');
    localStorage.setItem('istiqamah.releaseSeen.2.45.0', 'seen');
    window.__vib = []; navigator.vibrate = (p) => { window.__vib.push(p); return true; };
    window.__tones = 0;
    const Real = window.AudioContext;
    window.AudioContext = class extends Real { createOscillator() { window.__tones++; return super.createOscillator(); } };
  });
  const page = await context.newPage(), errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.clock.install({ time: new Date('2026-12-09T07:00:00+04:00') });
  await page.goto(base); await page.waitForFunction(() => !!window.Istiqamah);
  await page.locator('[data-draft="name"]').fill('Dhikr Test');
  await page.locator('[data-draft="city"]').fill('Dubai'); await page.locator('[data-draft="city"]').blur();
  for (let i = 0; i < 3; i++) await page.locator('[data-action="wizard-next"]').click();
  await page.locator('[data-action="finish-wizard"]').click();
  const skip = async () => { if (await page.locator('[data-action="ramadan-setup-skip"]').isVisible()) await page.locator('[data-action="ramadan-setup-skip"]').click(); };
  const nav = async (id) => { await skip(); await navClick(page, id); };
  const count = (id) => page.evaluate((id) => Istiqamah.getDay().adhkarCounts[id] || 0, id);
  const dlg = page.locator('#dhikr');

  await check('reflections: tapping a morning dhikr opens the full-screen counter', async () => {
    await nav('reflections');
    await page.locator('[data-dhikr-open="seen-morning-20"]').click();
    assert(await dlg.isVisible()); await page.waitForTimeout(400);
    assert.equal(await dlg.getAttribute('data-theme'), 'morning'); assert.equal(await dlg.getAttribute('data-tier'), 'detailed');
    const box = await dlg.boundingBox(); assert.equal(Math.round(box.width), 390); assert.equal(Math.round(box.height), 844);
    const card = await page.locator('.dhikr-card').boundingBox(); assert(card.y > 844 / 2, 'card sits in the lower part');
    assert.equal(await page.locator('.dhikr-ar').innerText(), await page.evaluate(() => Istiqamah.adhkarLibrary.resolve('seen-morning-20').text));
    assert.equal((await page.locator('.dhikr-n').innerText()).replace(/\s+/g, ' ').trim(), '0 / ' + (await page.evaluate(() => Istiqamah.adhkarLibrary.resolve('seen-morning-20').count)));
  });

  await check('tap: count saved first, ring moves, +1 floats, light vibration and pop sound', async () => {
    const before = await page.locator('.dhikr-tap .bar').evaluate((el) => getComputedStyle(el).strokeDashoffset);
    await page.locator('.dhikr-tap').click();
    assert.equal(await count('seen-morning-20'), 1);
    assert.equal(JSON.parse(await page.evaluate(() => localStorage.getItem('istiqamah.v1'))).days[await page.evaluate(() => Istiqamah.today())].adhkarCounts['seen-morning-20'], 1);
    assert.equal(await page.locator('.dhikr-plus').count(), 1);
    assert.deepEqual(await page.evaluate(() => window.__vib), [15]);
    assert(await page.evaluate(() => window.__tones) >= 1);
    await page.waitForTimeout(500);
    assert.notEqual(await page.locator('.dhikr-tap .bar').evaluate((el) => getComputedStyle(el).strokeDashoffset), before);
    // Tapping the card (outside the button) counts too.
    await page.locator('.dhikr-ar').click();
    assert.equal(await count('seen-morning-20'), 2);
  });

  await check('target: the last tap celebrates, stops counting, and completes the day like before', async () => {
    const goal = await page.evaluate(() => Istiqamah.adhkarLibrary.resolve('seen-morning-20').count);
    for (let i = await count('seen-morning-20'); i < goal + 2; i++) await page.locator('.dhikr-tap').click({ force: true });
    assert.equal(await count('seen-morning-20'), goal);
    assert.match(await page.locator('.dhikr-status').innerText(), /Target reached/);
    assert.equal(await page.locator('.dhikr-tap').getAttribute('aria-disabled'), 'true');
    assert.deepEqual((await page.evaluate(() => window.__vib)).at(-1), [20, 40, 20]);
  });

  await check('sound toggle is remembered; muted taps play nothing', async () => {
    await page.locator('[data-dhikr="sound"]').click();
    assert.equal(await page.evaluate(() => localStorage.getItem('istiqamah.dhikrSound')), 'off');
    assert.equal(await page.locator('[data-dhikr="sound"]').getAttribute('aria-pressed'), 'false');
    await page.locator('[data-dhikr="reset"]').click();
    assert.equal(await count('seen-morning-20'), 0);
    const tones = await page.evaluate(() => window.__tones);
    await page.locator('.dhikr-tap').click();
    assert.equal(await page.evaluate(() => window.__tones), tones);
    assert.equal(await count('seen-morning-20'), 1);
    await page.locator('[data-dhikr="sound"]').click();
  });

  await check('close: × closes and the list behind shows the new count', async () => {
    await page.locator('[data-dhikr="close"]').click();
    assert(!(await dlg.isVisible()));
    // The dialog's close event arrives as a task, then the list re-renders.
    await page.waitForFunction(() => /^\s*1 \/ /.test(document.querySelector('[data-dhikr-open="seen-morning-20"]').innerText));
    await page.locator('[data-dhikr-open="seen-morning-20"]').click(); await page.keyboard.press('Escape');
    assert(!(await dlg.isVisible()));
  });

  await check('scenes: progress scrubs each detailed scene (start and end frames differ)', async () => {
    const res = await page.evaluate(async () => {
      const { drawScene } = await import('./js/ui/dhikr-scenes.js?v=2.45.0');
      const c = document.createElement('canvas'); c.width = 120; c.height = 200; const ctx = c.getContext('2d'), out = {};
      for (const theme of ['rizq', 'sleep', 'morning', 'forgiveness', 'simple']) {
        const px = (p) => { drawScene(ctx, 120, 200, { theme, p, time: 1, palette: ['#152A3A', '#2E5A6B', '#9FD6BC'] }); return Array.from(ctx.getImageData(0, 0, 120, 200).data); };
        const a = px(0), b = px(1); let diff = 0; for (let i = 0; i < a.length; i += 4) diff += Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2]);
        out[theme] = diff / (a.length / 4);
      }
      return out;
    });
    for (const k of ['rizq', 'sleep', 'morning', 'forgiveness']) assert(res[k] > 20, `${k} changes with progress: ${res[k]}`);
  });

  await check('duas: the debt dua opens the Rizq scene; forgiveness and general entries pick their tier', async () => {
    await nav('tools'); await page.locator('[data-action="tool"][data-id="duas"]').click();
    await page.locator("#search-duas").fill("debt");
    const debt = page.locator('#duas-results [data-library-entry="azkar-5a0feb3546279c367a2f"]');
    await debt.locator(":scope > summary").click();
    await debt.locator('.dua-more > summary').click(); // 2.31.0: in the reader's ••• menu
    await debt.locator('[data-dhikr-open]').click();
    assert.equal(await dlg.getAttribute('data-theme'), 'rizq'); assert.equal(await dlg.getAttribute('data-tier'), 'detailed');
    assert.match(await page.locator('.dhikr-n').innerText(), /33/); // no prescribed count: rounds of 33
    for (let i = 0; i < 10; i++) await page.locator('.dhikr-tap').click();
    await page.waitForTimeout(1600);
    await page.screenshot({ path: path.join(shots, 'dhikr-rizq-en.png') });
    await page.locator('[data-dhikr="close"]').click();
    const general = await page.evaluate(() => Istiqamah.adhkarLibrary.list('general')[0].id);
    await page.evaluate((id) => { const b = document.createElement('button'); b.dataset.dhikrOpen = id; b.id = 'probe'; b.style.cssText = 'position:fixed;top:0;left:0;width:20px;height:20px;z-index:99'; document.body.append(b); }, general);
    await page.locator('#probe').click();
    assert.equal(await dlg.getAttribute('data-tier'), 'simple');
    await page.locator('[data-dhikr="close"]').click();
  });

  await check('tasbih: the selected dhikr opens full screen and shares the same count', async () => {
    await nav('tools'); await page.locator('[data-action="tool"][data-id="tasbih"]').click();
    await page.evaluate(() => { Istiqamah.state.adhkarPrefs.personalTargets['reviewed-b32'] = 100; });
    await pickDhikr(page, 'reviewed-b32');
    await page.locator('[data-action="tasbih"]').click();
    await page.locator('#main [data-dhikr-open="reviewed-b32"]').click();
    assert.equal(await dlg.getAttribute('data-theme'), 'forgiveness');
    assert.equal((await page.locator('.dhikr-n b').innerText()).trim(), '1');
    for (let i = 0; i < 59; i++) await page.locator('.dhikr-tap').click();
    await page.waitForTimeout(1600);
    await page.screenshot({ path: path.join(shots, 'dhikr-forgiveness-en.png') });
    await page.locator('[data-dhikr="close"]').click();
    await page.waitForFunction(() => document.querySelector('.tasbih-button')?.innerText.trim() === '60');
  });

  await check('tasbih tool: counter sits on an animated scene; each count rings, pops, vibrates and floats +1', async () => {
    const stage = page.locator('#main .tasbih-stage');
    assert.equal(await stage.getAttribute('data-theme'), 'forgiveness', 'istighfar uses the Forgiveness scene');
    const painted = await page.locator('.tasbih-scene').evaluate((c) => { const d = c.getContext('2d').getImageData(c.width / 2, 8, 1, 1).data; return d[3] > 0; });
    assert(painted, 'the scene is drawn behind the counter');
    const ring = () => page.locator('.tasbih-ring .bar').evaluate((el) => parseFloat(getComputedStyle(el).strokeDashoffset));
    const before = await ring(), vib = (await page.evaluate(() => window.__vib)).length, tones = await page.evaluate(() => window.__tones);
    await page.locator('.tasbih-button').click();
    assert.equal((await page.locator('.tasbih-button').innerText()).trim(), '61');
    assert.equal(await page.evaluate(() => Istiqamah.getDay().adhkarCounts['reviewed-b32']), 61, 'saved first');
    assert.equal(await page.locator('.tasbih-plus').count(), 1);
    assert.match(await page.locator('.tasbih-button').getAttribute('class'), /pressed/);
    assert.deepEqual((await page.evaluate(() => window.__vib)).slice(vib), [15]);
    assert(await page.evaluate(() => window.__tones) > tones);
    await page.waitForTimeout(500);
    assert(await ring() < before, 'ring moves forward');
    await page.locator('[data-tasbih-sound]').click();
    assert.equal(await page.evaluate(() => localStorage.getItem('istiqamah.dhikrSound')), 'off');
    const t2 = await page.evaluate(() => window.__tones);
    await page.locator('.tasbih-button').click();
    assert.equal(await page.evaluate(() => window.__tones), t2, 'muted');
    await page.locator('[data-tasbih-sound]').click();
    await pickDhikr(page, '');
    assert.equal(await page.locator('#main .tasbih-stage').getAttribute('data-theme'), 'simple', 'free counter uses the ambient scene');
    await page.locator('#main .tasbih-stage').screenshot({ path: path.join(shots, 'tasbih-stage-free-en.png') });
    await pickDhikr(page, 'reviewed-b32');
    await page.waitForTimeout(1200);
    await page.locator('#main .tasbih-stage').screenshot({ path: path.join(shots, 'tasbih-stage-forgiveness-en.png') });
  });

  await check('Arabic: right-to-left layout, translated labels, nothing overflows', async () => {
    await page.evaluate(async () => { const { session } = await import('./js/session.js?v=2.45.0'), { loadTranslations } = await import('./js/i18n.js?v=2.45.0'); session.lang = 'ar'; session.state.profile.language = 'ar'; await loadTranslations('ar'); document.documentElement.dir = 'rtl'; document.documentElement.lang = 'ar'; Istiqamah.render(); });
    const id = await page.evaluate(() => Istiqamah.adhkarLibrary.list('sleep').find((entry) => !entry.count).id);
    await page.evaluate((id) => { const b = document.createElement('button'); b.dataset.dhikrOpen = id; b.id = 'probe2'; b.style.cssText = 'position:fixed;top:0;left:0;width:20px;height:20px;z-index:99'; document.body.append(b); }, id);
    await page.locator('#probe2').click();
    assert.equal(await dlg.getAttribute('data-theme'), 'sleep');
    assert.equal(await page.locator('[data-dhikr="close"]').getAttribute('aria-label'), 'إغلاق');
    const sw = await page.locator('.dhikr-card').evaluate((el) => el.scrollWidth <= el.clientWidth + 1); assert(sw);
    const tap = await page.locator('.dhikr-tap').boundingBox(); assert(tap.x > 390 / 2, 'counter button is on the start (right) side in RTL');
    for (let i = 0; i < 25; i++) await page.locator('.dhikr-tap').click();
    await page.waitForTimeout(1600);
    await page.screenshot({ path: path.join(shots, 'dhikr-sleep-ar.png') });
    await page.locator('[data-dhikr="close"]').click();
    await page.evaluate(async () => { const { session } = await import('./js/session.js?v=2.45.0'), { loadTranslations } = await import('./js/i18n.js?v=2.45.0'); session.lang = 'en'; session.state.profile.language = 'en'; await loadTranslations('en'); document.documentElement.dir = 'ltr'; document.documentElement.lang = 'en'; Istiqamah.render(); });
  });

  await check('reduced motion: counting still works, no floating +1', async () => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await nav('reflections');
    await page.locator('[data-dhikr-open="seen-morning-20"]').click();
    const b = await count('seen-morning-20');
    await page.locator('.dhikr-tap').click();
    assert.equal(await count('seen-morning-20'), b + 1);
    assert.equal(await page.locator('.dhikr-plus').count(), 0);
    await page.locator('[data-dhikr="close"]').click();
    await nav('tools'); await page.locator('#main [data-action="tool"][data-id="tasbih"]').click();
    await page.locator('.tasbih-button').click();
    assert.equal(await page.locator('.tasbih-plus').count(), 0, 'no floating +1 with reduced motion');
    await nav('reflections');
    await page.emulateMedia({ reducedMotion: 'no-preference' });
  });

  await check('video: each detailed theme plays its bundled clip, scrubbed forward by taps', async () => {
    for (const [theme, id] of [['rizq', 'azkar-5a0feb3546279c367a2f'], ['forgiveness', 'reviewed-b32'], ['morning', 'seen-morning-20'], ['sleep', await page.evaluate(() => Istiqamah.adhkarLibrary.list('sleep').find((entry) => !entry.count).id)]]) {
      await page.evaluate((id) => { document.querySelector('#probe-v')?.remove(); const b = document.createElement('button'); b.dataset.dhikrOpen = id; b.id = 'probe-v'; b.style.cssText = 'position:fixed;top:0;left:0;width:20px;height:20px;z-index:99'; document.body.append(b); }, id);
      await page.locator('#probe-v').click();
      assert.equal(await dlg.getAttribute('data-theme'), theme);
      await page.waitForFunction(() => document.querySelector('#dhikr').classList.contains('has-video'), null, { timeout: 10000 });
      const t0 = await page.locator('.dhikr-video').evaluate((v) => v.currentTime);
      for (let i = 0; i < 3; i++) await page.locator('.dhikr-tap').click({ force: true });
      await page.waitForTimeout(1500);
      const v = await page.locator('.dhikr-video').evaluate((v) => ({ t: v.currentTime, d: v.duration, paused: v.paused, w: v.videoWidth }));
      assert(v.d > 3 && v.w >= 360 && v.paused, JSON.stringify(v));
      if (theme !== 'morning') assert(v.t > t0, `${theme} advanced ${t0} -> ${v.t}`);
      if (theme === 'rizq') await page.screenshot({ path: path.join(shots, 'dhikr-video-rizq-en.png') });
      await page.locator('[data-dhikr="close"]').click(); await page.waitForTimeout(100);
    }
  });

  await check('video fallback: a clip that fails to load leaves the drawn scene and counting works', async () => {
    await context.route('**/media/dhikr/sleep.*', (r) => r.fulfill({ status: 404, body: '' }));
    await page.evaluate(async () => { for (const k of await caches.keys()) { const c = await caches.open(k); for (const r of await c.keys()) if (r.url.includes('media/dhikr/sleep')) await c.delete(r); } });
    await page.reload(); await page.waitForFunction(() => !!window.Istiqamah);
    const id = await page.evaluate(() => Istiqamah.adhkarLibrary.list('sleep')[2].id);
    await page.evaluate((id) => { const b = document.createElement('button'); b.dataset.dhikrOpen = id; b.id = 'probe-f'; b.style.cssText = 'position:fixed;top:0;left:0;width:20px;height:20px;z-index:99'; document.body.append(b); }, id);
    await page.locator('#probe-f').click(); await page.waitForTimeout(800);
    assert(!(await page.evaluate(() => document.querySelector('#dhikr').classList.contains('has-video'))));
    assert.equal(await page.locator('.dhikr-video').count(), 0);
    const b = await count(id); await page.locator('.dhikr-tap').click(); assert.equal(await count(id), b + 1);
    await page.locator('[data-dhikr="close"]').click(); await context.unroute('**/media/dhikr/sleep.*');
  });

  await check('screenshot: golden morning at the end of a morning dhikr', async () => {
    await nav('reflections');
    await page.locator('[data-dhikr-open="seen-morning-20"]').click();
    const goal = await page.evaluate(() => Istiqamah.adhkarLibrary.resolve('seen-morning-20').count);
    for (let i = await count('seen-morning-20'); i < goal; i++) await page.locator('.dhikr-tap').click();
    await page.waitForTimeout(1600);
    await page.screenshot({ path: path.join(shots, 'dhikr-morning-en.png') });
    await page.locator('[data-dhikr="close"]').click();
    assert.deepEqual(errors, []);
  });

  console.log(`PASS Dhikr: ${n} checks`);
})().catch((e) => { console.error(e); process.exitCode = 1; }).finally(async () => { await browser?.close(); server.kill(); });

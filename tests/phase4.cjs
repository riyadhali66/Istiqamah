'use strict';
const { navClick } = require('./nav-helper.cjs');
const openPanel = async (page, id) => { const d = page.locator(`details[data-panel="${id}"]`); if (!(await d.evaluate((e) => e.open))) await d.locator(':scope > summary').click(); };
// 2.3.0 Phase 4A: quick setup and "Personalize more", next good deed, weekly
// review, share images, invites, accountability summary and feedback links.
const { chromium } = require('playwright'), assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path'), { spawn } = require('node:child_process');
const base = 'http://127.0.0.1:8769', server = spawn('python3', ['-m', 'http.server', '8769', '--bind', '127.0.0.1'], { stdio: 'ignore' });
const shots = path.resolve('docs/screenshots/release-2.21.1');
const V = '?v=2.39.0';
let browser, n = 0;
const check = async (name, fn) => { await fn(); console.log(`PASS Phase 4 ${++n}: ${name}`); };
const pngSize = (buf) => ({ sig: buf.subarray(0, 8).toString('hex'), w: buf.readUInt32BE(16), h: buf.readUInt32BE(20) });
(async () => {
  for (let i = 0; i < 50; i++) { try { if ((await fetch(base)).ok) break; } catch {} await new Promise(r => setTimeout(r, 100)); }
  browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || (fs.existsSync('/usr/bin/chromium') ? '/usr/bin/chromium' : undefined), headless: true, args: ['--no-sandbox'] });
  fs.mkdirSync(shots, { recursive: true });
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, timezoneId: 'Asia/Dubai', acceptDownloads: true });
  await context.grantPermissions(['clipboard-read', 'clipboard-write'], { origin: base });
  await context.addInitScript(() => localStorage.setItem('istiqamah.releaseSeen.2.39.0', 'seen'));
  const page = await context.newPage(), errors = [];
  page.on('pageerror', e => errors.push(e.message));
  // Sunday 13 December 2026, 16:00 Dubai: after Asr.
  await page.clock.install({ time: new Date('2026-12-13T16:00:00+04:00') });
  await page.goto(base); await page.waitForFunction(() => !!window.Istiqamah);
  const skipRamadan = async () => { if (await page.locator('[data-action="ramadan-setup-skip"]').isVisible()) await page.locator('[data-action="ramadan-setup-skip"]').click(); };
  const nav = async id => { await skipRamadan(); await navClick(page, id); };
  const refresh = async () => { await nav('progress'); await nav('today'); };
  const at = async iso => { await page.clock.setSystemTime(new Date(iso)); await page.evaluate(async V => { const { session } = await import('./js/session.js' + V); session.selectedDate = Istiqamah.today(); }, V); };
  const g = (code) => page.evaluate(async ({ code, V }) => { const m = await import('./js/growth.js' + V); return new Function('m', 'a', `return (async()=>{${code}})()`)(m, window.Istiqamah); }, { code, V });

  await check('quick setup asks 3 steps (About you, Goals, Pace) and marks the plan for personalization', async () => {
    assert.match(await page.locator('.wizard-step').innerText(), /1 \/ 3/);
    await page.screenshot({ path: path.join(shots, 'quick-setup-en-light.png') });
    await page.locator('[data-draft="name"]').fill('Phase Four');
    await page.locator('[data-draft="city"]').fill('Dubai'); await page.locator('[data-draft="city"]').blur();
    await page.locator('[data-action="wizard-next"]').click();
    assert.equal(await page.locator('#wizard-title').innerText(), 'Your goals');
    await page.locator('[data-action="wizard-back"]').click();
    assert.equal(await page.locator('[data-draft="name"]').inputValue(), 'Phase Four');
    await page.locator('[data-action="wizard-next"]').click(); await page.locator('[data-action="wizard-next"]').click();
    assert.equal(await page.locator('#wizard-title').innerText(), 'Choose your pace');
    assert.match(await page.locator('[data-action="wizard-next"]').innerText(), /Create my plan/);
    await page.locator('[data-action="wizard-next"]').click(); await page.locator('[data-action="finish-wizard"]').click(); await skipRamadan();
    assert.deepEqual(await page.evaluate(() => Istiqamah.state.settings.growth), { quick: true, personalized: [], personalizeHidden: false, reviewSeen: '' });
  });

  await check('Personalize more: one section at a time, adds habits without removing any, Skip never regenerates', async () => {
    await refresh();
    await nav('settings');
    await openPanel(page, 'personal'); // 2.25.0: Settings sections sit inside collapsed rows
    await page.locator('[data-growth-action="personalize"]').first().waitFor();
    const sections = await page.locator('[data-growth-action="personalize"]').allInnerTexts();
    assert.deepEqual(sections, ['Life situation', 'What gets in the way?', 'Your faith journey', 'Your daily rhythm', 'Money, privately']);
    await page.evaluate(() => { const s = Istiqamah.state; s.habits.push({ id: 'custom-walk', label: 'Evening walk', category: 'Health & Fitness', target: 1, unit: '', weight: 1 }); Istiqamah.storage.save(); });
    const before = await page.evaluate(() => Istiqamah.state.habits.map(h => h.id));
    // Skip closes the section without touching the plan.
    await page.locator('[data-growth-action="personalize"][data-step="3"]').click();
    assert.match(await page.locator('.wizard-step').innerText(), /1 \/ 1/);
    await page.locator('[data-action="skip-wizard"]').click();
    assert.deepEqual(await page.evaluate(() => Istiqamah.state.habits.map(h => h.id)), before);
    // Money: add a debt, save.
    await page.locator('[data-growth-action="personalize"][data-step="6"]').click();
    await page.locator('[data-draft="hasDebts"]').check();
    await page.locator('[data-draft-debt="name"]').fill('Car loan'); await page.locator('[data-draft-debt="total"]').fill('5000');
    assert.match(await page.locator('[data-action="wizard-next"]').innerText(), /Save/);
    await page.locator('[data-action="wizard-next"]').click();
    const after = await page.evaluate(() => ({ habits: Istiqamah.state.habits.map(h => h.id), debts: Istiqamah.state.debts.map(d => d.name), growth: Istiqamah.state.settings.growth, open: document.querySelector('#wizard').open }));
    assert(before.every(id => after.habits.includes(id)), 'nothing removed');
    assert(after.habits.includes('custom-walk'));
    assert(after.habits.some(id => ['no-spend', 'expenses'].includes(id)), 'debt habits added');
    assert.deepEqual(after.debts, ['Car loan']); assert.deepEqual(after.growth.personalized, [6]); assert.equal(after.open, false);
    assert.equal(await page.locator('[data-growth-action="personalize"][data-step="6"]').count(), 0);
    await page.locator('#personalize-more').screenshot({ path: path.join(shots, 'personalize-en-light.png') });
    await page.locator('[data-growth-action="personalize-hide"]').click();
    assert.equal(await page.locator('#personalize-more').count(), 0);
    // A full redo is not "quick" and shows 8 steps.
    await nav('settings'); await page.locator('[data-panel="personal"] summary').first().click(); await page.locator('[data-action="onboarding"]').click();
    assert.match(await page.locator('.wizard-step').innerText(), /1 \/ 8/);
    await page.keyboard.press('Escape');
  });

  await check('next good deed: current prayer first, then remembrance, then the plan; prayer button logs on time', async () => {
    await refresh();
    await nav('progress');
    await page.locator('[data-panel="daily-habits"] > summary').click();
    assert.match(await page.locator('#next-deed h2').innerText(), /Pray Asr/);
    await page.locator('#next-deed [data-growth-action="deed-prayer"]').click();
    assert.deepEqual(await page.evaluate(() => [Istiqamah.getDay().values['prayer-Asr'], Istiqamah.getDay().prayerStatus.Asr]), [1, 'on-time']);
    const after = await page.locator('#next-deed h2').innerText();
    assert(!/Pray Asr/.test(after));
    // Evening adhkar after Asr if it is in the plan.
    const r = await g(`const s=a.state;if(!s.habits.some(h=>h.id==='adhkar-pm'))s.habits.push({id:'adhkar-pm',label:'Evening adhkar',category:'Faith',target:1,unit:'',weight:1});a.getDay().snapshot=s.habits.map(h=>({...h}));return m.nextDeed(Date.parse('2026-12-13T16:00:00+04:00'))`);
    assert.equal(r.id, 'adhkar-pm');
    const morning = await g(`a.getDay().snapshot.push({id:'adhkar-am',label:'Morning adhkar',category:'Faith',target:1,unit:'',weight:1});const d=a.getDay();for(const p of ['Fajr'])d.values['prayer-'+p]=1;return m.nextDeed(Date.parse('2026-12-13T09:00:00+04:00'))`);
    assert.equal(morning.id, 'adhkar-am');
    // Completing a habit from the card.
    await refresh(); await nav('progress');
    await page.locator('[data-panel="daily-habits"] > summary').click();
    const id = await page.locator('#next-deed [data-growth-action="deed-done"]').getAttribute('data-id');
    await page.locator('#next-deed [data-growth-action="deed-done"]').click();
    const h = await page.evaluate(id => [Istiqamah.getDay().values[id], Istiqamah.getDay().snapshot.find(h => h.id === id).target], id);
    assert.equal(h[0], h[1]);
    // Everything done: the card points to the next prayer.
    const wait = await g(`const d=a.getDay();for(const h of d.snapshot)d.values[h.id]=h.target;return m.nextDeed(Date.parse('2026-12-13T16:00:00+04:00'))`);
    assert.equal(wait.kind, 'wait'); assert.equal(wait.prayer, 'Maghrib');
    assert.equal((await g(`return m.nextDeed(Date.parse('2026-12-13T23:30:00+04:00'))`)).kind, 'done');
    // Jumu'ah: Thursday after Maghrib, Al-Kahf comes first once prayers are logged.
    const kahf = await g(`const key='2026-12-17',d=a.getDay(key);for(const p of ['Fajr','Dhuhr','Asr','Maghrib'])d.values['prayer-'+p]=1;return m.nextDeed(Date.parse('2026-12-17T18:30:00+04:00'),key)`);
    assert.equal(kahf.kind, 'kahf');
  });

  await check('weekly review: Sunday/Monday after 3+ active days, real numbers, fresh start hides it for the week', async () => {
    await page.evaluate(() => {
      const a = Istiqamah;
      for (let i = 1; i <= 7; i++) { const d = a.getDay(a.offsetDay(a.today(), -i)); d.snapshot = a.state.habits.map(h => ({ ...h })); d.values = {}; if (i <= 5) { d.values['prayer-Fajr'] = 1; d.values['prayer-Dhuhr'] = 1; } }
      for (let i = 8; i <= 14; i++) { const d = a.getDay(a.offsetDay(a.today(), -i)); d.snapshot = a.state.habits.map(h => ({ ...h })); d.values = { 'prayer-Fajr': i % 2 ? 1 : 0 }; }
      a.storage.save();
    });
    await refresh();
    await nav('progress');
    await page.locator('[data-panel="monthly-review"] > summary').click();
    const card = page.locator('#weekly-review');
    assert.equal(await card.count(), 1);
    const s = await g('return m.weekSummary()');
    assert.equal(s.activeDays, 5);
    assert.equal(s.strongest.id, 'prayer-Dhuhr', 'kept 5 of 5 counted days → strongest (alphabetical tie-break)');
    assert(s.weakest && s.weakest.percent === 0);
    assert.match(await card.innerText(), new RegExp(`${s.score}%`));
    await card.screenshot({ path: path.join(shots, 'weekly-review-en-light.png') });
    await card.locator('[data-growth-action="review-done"]').click();
    assert.equal(await page.locator('#weekly-review').count(), 0);
    assert.equal(await page.evaluate(() => Istiqamah.state.settings.growth.reviewSeen), '2026-12-13');
    assert.equal(await g(`return m.reviewDue('2026-12-14')`), false, 'Monday after dismissing on Sunday');
    assert.equal(await g(`return m.reviewDue('2026-12-15')`), false, 'Tuesday');
    assert.equal(await g(`return m.reviewDue('2026-12-20')`), false, 'next Sunday: fewer than 3 active days');
  });

  await check('share images: 1080×1350 PNG, only the card content and app link, never the person\'s name', async () => {
    await page.evaluate(() => { navigator.canShare = () => false; window.__texts = []; const f = CanvasRenderingContext2D.prototype.fillText; CanvasRenderingContext2D.prototype.fillText = function (t, ...r) { window.__texts.push(String(t)); return f.call(this, t, ...r); }; });
    await nav('progress');
    await page.locator('[data-panel="accountability"] > summary').click();
    for (const kind of ['streak', 'verse']) {
      await page.evaluate(() => { window.__texts = []; });
      const dl = page.waitForEvent('download');
      await page.locator(`#share-hub [data-growth-action="share"][data-kind="${kind}"]`).click();
      const file = await dl, buf = fs.readFileSync(await file.path());
      const p = pngSize(buf);
      assert.equal(p.sig, '89504e470d0a1a0a'); assert.deepEqual([p.w, p.h], [1080, 1350]);
      fs.copyFileSync(await file.path(), path.join(shots, `share-${kind}.png`));
      const texts = await page.evaluate(() => window.__texts);
      assert(texts.includes('Istiqamah')); assert(!texts.some(t => /github|https?:/i.test(t)), 'no address on the picture');
      assert(!texts.some(t => t.includes('Phase Four')), 'no personal name');
      if (kind === 'verse') {
        const v = await page.evaluate(async V => (await import('./js/quran.js' + V)).quranService.daily(), V);
        assert(texts.join(' ').includes(`${v.chapter}:${v.verse}`));
      }
    }
    assert.deepEqual(await g('return m.shareKinds()'), ['streak', 'verse'], 'no Ramadan image outside Ramadan');
    await page.locator('#share-hub').screenshot({ path: path.join(shots, 'share-hub-en-light.png') });
  });

  await check('invite a friend: Web Share when available, clipboard otherwise; WhatsApp link carries the text', async () => {
    await nav('progress');
    await page.locator('[data-panel="accountability"] > summary').click();
    const wa = await page.locator('#share-hub a[href^="https://wa.me/"]').getAttribute('href');
    assert(decodeURIComponent(wa.split('text=')[1]).includes('free, private and works offline'));
    await page.locator('[data-growth-action="invite"]').click();
    await page.waitForFunction(async () => (await navigator.clipboard.readText()).includes('Istiqamah'));
    await page.evaluate(() => { window.__shared = null; navigator.share = async d => { window.__shared = d; }; });
    await page.locator('[data-growth-action="invite"]').click();
    const shared = await page.evaluate(() => window.__shared);
    assert(shared.text.includes('free, private and works offline'));
    await page.evaluate(() => { delete navigator.share; });
  });

  await check('accountability summary: editable, no missed prayers or private trackers, edits flow to Share and WhatsApp', async () => {
    await page.evaluate(() => { const a = Istiqamah; a.getDay(a.offsetDay(a.today(), -1)).prayerStatus = { Fajr: 'on-time', Isha: 'missed' }; a.state.faith.qada.owed.Fajr = 9; a.storage.save(); });
    await nav('progress');
    await page.locator('[data-panel="accountability"] > summary').click();
    await page.locator('#share-hub [data-growth-action="partner"]').click();
    const text = await page.locator('#partner-text').inputValue();
    assert.match(text, /My Istiqamah week/); assert.match(text, /Average daily score: \d+%/); assert.match(text, /Prayers logged on time: 1/);
    assert(!/missed|qada|owed/i.test(text), 'no missed or qada figures');
    assert(!text.includes('Phase Four'));
    await page.locator('#partner-text').fill('Custom note for my brother');
    assert(decodeURIComponent((await page.locator('#partner-whatsapp').getAttribute('href')).split('text=')[1]) === 'Custom note for my brother');
    await page.evaluate(() => { window.__shared = null; navigator.share = async d => { window.__shared = d; }; });
    await page.locator('[data-growth-action="partner-share"]').click();
    assert.equal((await page.evaluate(() => window.__shared)).text, 'Custom note for my brother');
    await page.evaluate(() => { delete navigator.share; });
    await page.keyboard.press('Escape');
  });

  await check('2.33.2: the app, website and privacy page carry no personal name, username or project link', async () => {
    const walk = (dir) => fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => e.isDirectory() ? walk(path.join(dir, e.name)) : /\.(js|json|html|css|svg|webmanifest|java|xml|gradle)$/.test(e.name) ? [path.join(dir, e.name)] : []);
    const files = ['index.html', 'privacy.html', 'sw.js', 'manifest.webmanifest', 'capacitor.config.json', 'LICENSE', 'android/app/build.gradle', ...['js', 'css', 'welcome', 'android/app/src/main/java', 'android/app/src/main/res'].flatMap((d) => walk(path.resolve(d)))];
    assert.deepEqual(files.filter((f) => /riyadh?ali|riyad mohammed|66riyadh/i.test(fs.readFileSync(f, 'utf8'))), []);
    await nav('settings'); assert.equal(await page.locator('.feedback-links').count(), 0);
  });

  await check('growth settings are validated; records without them stay valid; schema stays 4', async () => {
    const r = await page.evaluate(async V => {
      const { validate } = await import('./js/storage.js' + V);
      const s = structuredClone(Istiqamah.state), without = structuredClone(s); delete without.settings.growth;
      const bad = [x => { x.settings.growth.quick = 'yes'; }, x => { x.settings.growth.personalized = [0]; }, x => { x.settings.growth.reviewSeen = '2026-13-01'; }, x => { x.settings.growth.extra = 1; }];
      return { ok: validate(s), without: validate(without), bad: bad.map(fn => { const x = structuredClone(s); fn(x); return validate(x); }), schema: s.schemaVersion };
    }, V);
    assert(r.ok); assert(r.without); assert.deepEqual(r.bad, [false, false, false, false]); assert.equal(r.schema, 4);
  });

  await check('Android: share images go through the share sheet as binary PNG', async () => {
    const r = await page.evaluate(async V => {
      const calls = []; globalThis.Capacitor = { isNativePlatform: () => true };
      globalThis.IstiqamahPlugins = { Filesystem: { writeFile: async o => { calls.push(['write', o]); }, getUri: async () => ({ uri: 'file:///cache/x.png' }) }, Share: { share: async o => { calls.push(['share', o]); } } };
      const { shareImageFile } = await import('./js/native-platform.js' + V);
      const blob = await new Promise(r => { const c = document.createElement('canvas'); c.width = 4; c.height = 4; c.toBlob(r, 'image/png'); });
      await shareImageFile('istiqamah-streak.png', blob);
      delete globalThis.Capacitor; delete globalThis.IstiqamahPlugins;
      const w = calls[0][1];
      return { encoding: w.encoding, png: w.data.startsWith('iVBOR'), dir: w.directory, files: calls[1][1].files };
    }, V);
    assert.equal(r.encoding, undefined); assert(r.png); assert.equal(r.dir, 'CACHE'); assert.deepEqual(r.files, ['file:///cache/x.png']);
  });

  await check('five languages and both themes fit 390px: Today cards, share hub and quick setup', async () => {
    await page.evaluate(() => { Istiqamah.state.faith.qada.owed.Fajr = 0; Istiqamah.state.settings.growth = { quick: true, personalized: [], personalizeHidden: false, reviewSeen: '' }; Istiqamah.storage.save(); });
    for (const lang of ['en', 'ar', 'ur', 'ml', 'hi']) for (const theme of ['light', 'dark']) {
      await page.evaluate(async ({ lang, theme, V }) => { const { session } = await import('./js/session.js' + V), { loadTranslations } = await import('./js/i18n.js' + V); await loadTranslations(lang); session.state.profile.language = lang; session.lang = lang; session.state.settings.theme = theme; Istiqamah.storage.save(); }, { lang, theme, V });
      for (const id of ['today', 'progress']) {
        await nav(id); await page.waitForTimeout(40);
        const w = await page.evaluate(() => [document.documentElement.scrollWidth, document.documentElement.clientWidth]);
        assert(w[0] <= w[1], `${lang}/${theme}/${id} overflows ${w}`);
      }
      await nav('today');
      for (const sel of ['#next-deed', '#weekly-review', '#personalize-more']) if (await page.locator(sel).count()) { const t = await page.locator(sel + ' .eyebrow').first().innerText(); assert(t.trim().length > 0); }
      if (['en', 'ar'].includes(lang)) await page.screenshot({ path: path.join(shots, `today-${lang}-${theme}.png`) });
      if (lang !== 'en' && await page.locator('#next-deed').count()) assert.notEqual((await page.locator('#next-deed .eyebrow').innerText()).toUpperCase(), 'NEXT GOOD DEED', `${lang} translated`);
    }
    await page.evaluate(async V => { const { session } = await import('./js/session.js' + V); session.state.profile.language = 'en'; session.lang = 'en'; session.state.settings.theme = 'light'; Istiqamah.storage.save(); }, V);
  });

  await check('no runtime exceptions', async () => assert.deepEqual(errors, []));
  console.log(`${n} Phase 4 checks passed.`);
})().catch(e => { console.error(e); process.exitCode = 1; }).finally(async () => { await browser?.close(); server.kill(); });

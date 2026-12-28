'use strict';
// 2.46.0: after-salah guide, own counters, count notes, collections, and the Android extras (simulated phone).
const { chromium } = require('playwright'), assert = require('node:assert/strict'), { spawn } = require('node:child_process');
const base = 'http://127.0.0.1:8816', server = spawn('python3', ['-m', 'http.server', '8816', '--bind', '127.0.0.1'], { stdio: 'ignore' }), V = '2.46.0';
let browser, n = 0;
const check = async (name, fn) => { await fn(); console.log(`PASS Companion ${++n}: ${name}`); };
(async () => {
  for (let i = 0; i < 50; i++) { try { if ((await fetch(base)).ok) break; } catch {} await new Promise((r) => setTimeout(r, 100)); }
  browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined, args: ['--no-sandbox'] });
  const errors = [];
  const make = async (native) => {
    const context = await browser.newContext({ viewport: { width: 390, height: 844 }, timezoneId: 'Asia/Dubai', reducedMotion: 'reduce' });
    await context.route((u) => !u.href.startsWith(base), (r) => r.abort());
    await context.addInitScript((v) => localStorage.setItem('istiqamah.releaseSeen.' + v, 'seen'), V);
    if (native) {
      await context.addInitScript(() => { window.Capacitor = { isNativePlatform: () => true }; });
      await context.route('**/js/native-plugins.js', (r) => r.fulfill({ contentType: 'text/javascript', body: `
        window.calls=[];window.handlers={};window.taps={};const f=(k,out)=>async(x)=>{calls.push([k,x]);return typeof out==='function'?out(x):out||{}};
        const P=(o)=>new Proxy(o,{get:(t,k)=>k==='then'?undefined:t[k]||f(String(k))});
        window.IstiqamahPlugins={App:P({addListener:async(k,h)=>{handlers[k]=h}}),LocalNotifications:P({addListener:async(k,h)=>{handlers[k]=h},getPending:f('pending',{notifications:[]}),checkPermissions:f('check',{display:'granted'}),checkExactNotificationSetting:f('exact?',{exact_alarm:'granted'})}),
        PrayerCard:P({addListener:async(k,h)=>{handlers[k]=h},takeCounterTaps:f('take',()=>{const t=window.taps;window.taps={};return{taps:t}}),pinCounterWidget:f('pinCounter',{supported:true})}),StatusBar:P({}),SplashScreen:P({}),KeepAwake:P({}),Browser:P({}),Filesystem:P({}),Share:P({})};` }));
    }
    const page = await context.newPage(); page.on('pageerror', (e) => errors.push(e.message));
    const load = async () => { await page.goto(base); await page.waitForFunction(() => !!window.Istiqamah); };
    await page.clock.install({ time: new Date('2026-12-29T12:40:00+04:00') }); await load();
    if (native) await page.locator('#native-welcome-new').click();
    await page.locator('[data-action="skip-wizard"]').click(); await page.locator('[data-action="finish-wizard"]').click();
    const set = async (patch) => { await page.evaluate((x) => { Object.assign(Istiqamah.state.profile, x); Istiqamah.storage.save(); }, patch); await load(); };
    await set({ lat: 24.2075, lon: 55.7447, city: 'Al Ain', tz: 'Asia/Dubai', method: 'Dubai' });
    const at = async (iso) => { await page.clock.setFixedTime(new Date(iso)); await load(); };
    const tool = async (id) => { await page.locator('.dock [data-id="tools"]').click(); await page.locator(`#more-hub [data-id="${id}"]`).first().click(); };
    const saved = () => page.evaluate(() => JSON.parse(localStorage.getItem('istiqamah.v1')));
    return { page, load, set, at, tool, saved };
  };
  const { page, load, set, at, tool, saved } = await make(false);
  const tap = async (times = 1) => { for (let i = 0; i < times; i++) await page.locator('.as-tap').click(); };
  const step = () => page.locator('#as-step').innerText();
  const steps = (prayer) => page.evaluate(async ([p, v]) => (await import(`./js/after-salah.js?v=${v}`)).stepsFor(p).map((s) => ({ id: s.id, goal: s.goal, n: s.n || 0, text: s.entry.text, entry: s.entry.id })), [prayer, V]);

  await check('every reading in the guide is bundled text, letter for letter, and only sourced numbers are repeated', async () => {
    const list = await steps('Fajr');
    const known = await page.evaluate(async (v) => { const a = await import(`./js/reviewed-adhkar.js?v=${v}`), b = await import(`./js/adhkar-library.js?v=${v}`); return [...a.reviewedEntries.map((e) => e.text), b.adhkarLibrary.resolve('seen-morning-33').text]; }, V);
    for (const s of list) assert(s.id === 'istighfar' ? known.some((t) => t.startsWith(s.text)) && s.text.length > 10 : known.includes(s.text), s.id);
    assert.deepEqual(list.filter((s) => s.goal > 1).map((s) => [s.id, s.goal]), [['istighfar', 3], ['subhanallah', 33], ['alhamdulillah', 33], ['allahuakbar', 33]]);
    assert.equal(list.length, 12); assert.equal((await steps('Asr')).length, 11);
  });
  await check('Today offers it in the hour after the adhan; it opens on the right prayer', async () => {
    assert.match(await page.locator('.dash .after-salah-link').innerText(), /After Dhuhr · 0 of 11/);
    await page.locator('.dash .after-salah-link').click();
    assert.equal(await page.locator('[data-as="prayer"][aria-pressed="true"]').innerText(), 'Dhuhr');
  });
  await check('it counts, moves on by itself, and keeps the exact place after a reload', async () => {
    await tap(3); assert.deepEqual((await saved()).days['2026-12-29'].afterSalah.Dhuhr, { i: 1, n: 0 });
    await page.clock.runFor(700); await page.waitForFunction(() => /^2 of/.test(document.querySelector('#as-step').innerText));
    for (let i = 0; i < 3; i++) await page.locator('[data-as="skip"]').click();
    await tap(5); await load(); await page.locator('.dash .after-salah-link').click();
    assert.equal(await step(), '5 of 11'); assert.equal(await page.locator('.as-tap b').innerText(), '5');
    await page.locator('[data-as="undo"]').click(); assert.equal(await page.locator('.as-tap b').innerText(), '4');
  });
  await check('a second fast tap during the change does not count on the next one', async () => {
    await page.evaluate(() => { for (let i = 0; i < 32; i++) document.querySelector('.as-tap').click(); });
    assert.deepEqual((await saved()).days['2026-12-29'].afterSalah.Dhuhr, { i: 5, n: 0 });
    await page.clock.runFor(700); assert.equal(await step(), '6 of 11');
  });
  await check('finishing shows it, marks the prayer, and Today stops offering it', async () => {
    for (let k = 0; k < 6; k++) { await page.evaluate(() => { const g = +document.querySelector('.as-tap small').innerText.replace(/\D/g, ''); for (let i = 0; i < g; i++) document.querySelector('.as-tap').click(); }); await page.clock.runFor(700); }
    await page.locator('.as-done').waitFor(); assert.equal(await page.locator('[data-as="prayer"][data-id="Dhuhr"] .icon').count(), 1);
    assert.equal((await saved()).days['2026-12-29'].adhkarCounts['azkar-ff21a4a8959870146ad7'], 33);
    await page.locator('.dock [data-id="today"]').click(); assert.equal(await page.locator('.dash .after-salah-link').count(), 0);
  });
  await check('after midnight it is still last night\'s Isha, saved on that day', async () => {
    await at('2026-12-30T00:20:00+04:00'); await tool('dhikr'); await page.locator('.after-salah-link').click();
    assert.equal(await page.locator('[data-as="prayer"][aria-pressed="true"]').innerText(), 'Isha');
    await tap(1); const s = await saved(); assert.deepEqual(s.days['2026-12-29'].afterSalah.Isha, { i: 0, n: 1 }); assert(!s.days['2026-12-30']?.afterSalah);
    await at('2026-12-29T12:40:00+04:00');
  });
  await check('own counters: several, each with its own goal and count; nothing else changes', async () => {
    await tool('tasbih'); await page.locator('[data-tasbih-mode="mine"]').click();
    const add = async (name, goal) => { await page.fill('#counter-name', name); await page.fill('#counter-target', String(goal)); await page.locator('.counter-form .btn').first().click(); };
    await add('Istighfar', 5); for (let i = 0; i < 7; i++) await page.locator('.tasbih-button').click();
    assert.match(await page.locator('.counter-goal').innerText(), /7 \/ 5/);
    await page.locator('[data-counter="new"]').click(); await add('<b>صلوات</b>', 100); await page.locator('.tasbih-button').click();
    assert.equal(await page.locator('#tasbih-title').innerText(), '<b>صلوات</b>');
    await load(); await tool('tasbih'); assert.match(await page.locator('.counter-goal').innerText(), /1 \/ 100/);
    await page.locator('[data-counter="pick"]').first().click(); assert.match(await page.locator('.counter-goal').innerText(), /7 \/ 5/);
    await page.locator('[data-action="tasbih-undo"]').click(); assert.match(await page.locator('.counter-goal').innerText(), /6 \/ 5/);
    assert.match(await page.locator('.tasbih-reading .count-note.own').innerText(), /your own goal/);
    await page.locator('[data-tasbih-mode="free"]').click(); assert.equal(await page.locator('.tasbih-button').innerText(), '0');
    await page.locator('[data-tasbih-mode="mine"]').click();
    await page.locator('[data-counter="ask"]').click(); await page.locator('[data-counter="delete"]').click(); assert.equal((await saved()).tasbih.counters.length, 1);
  });
  await check('a count says where its number comes from', async () => {
    const kinds = await page.evaluate(async (v) => { const { noteKind } = await import(`./js/count-note.js?v=${v}`), { adhkarLibrary: l } = await import(`./js/adhkar-library.js?v=${v}`), { session } = await import(`./js/session.js?v=${v}`);
      const out = ['reviewed-a10', 'tarefe-morning-3', 'reviewed-a4', 'seen-morning-11'].map((id) => noteKind(l.resolve(id)));
      session.state.adhkarPrefs.personalTargets['reviewed-a4'] = 50; out.push(noteKind(l.resolve('reviewed-a4'))); delete session.state.adhkarPrefs.personalTargets['reviewed-a4']; return out; }, V);
    assert.deepEqual(kinds, ['hadith', 'book', 'none', 'none', 'own']);
  });
  await check('collections: make one from a dua, open it, rename and delete it; the dua stays', async () => {
    await tool('duas'); await page.locator('[data-library-nav="topic"][data-topic="travel"]').click();
    await page.locator('details.dua-pick > summary').first().click(); await page.locator('details.dua-pick[open] .dua-more > summary').click();
    await page.locator('details.dua-pick[open] [data-col-add]').click(); await page.fill('#collection-sheet #col-name', 'Parents'); await page.locator('#collection-sheet .btn').click();
    assert.equal(await page.locator('#collection-sheet [data-col-dua]').isChecked(), true); await page.locator('#collection-sheet [data-col="close"]').click();
    await page.keyboard.press('Escape'); await load(); await tool('duas'); await page.locator('[data-faith-action="dua-tab"][data-id="bookmarks"]').click();
    await page.locator('[data-col="open"]').click(); assert.equal(await page.locator('.col-view details.dua-pick').count(), 1);
    await page.locator('[data-col="rename"]').click(); await page.fill('#col-name', 'Travel'); await page.locator('.col-form .btn').click(); assert.equal(await page.locator('#col-title').innerText(), 'Travel');
    await page.locator('[data-col="ask"]').click(); await page.locator('[data-col="delete"]').click();
    assert.deepEqual((await saved()).adhkarPrefs.collections, []);
  });
  await check('saved data with the new fields is valid, and damaged fields are refused', async () => {
    const r = await page.evaluate(async (v) => { const { validate } = await import(`./js/storage.js?v=${v}`), ok = structuredClone(Istiqamah.state), bad = (f) => { const s = structuredClone(ok); f(s); return validate(s); };
      return [validate(ok), bad((s) => { s.tasbih.counters = [{ id: 'x', name: '', target: 0 }]; }), bad((s) => { s.adhkarPrefs.collections = [{ id: 'ab', name: 'A', ids: [5] }]; }), bad((s) => { Object.values(s.days)[0].afterSalah = { Noon: { i: 0, n: 0 } }; }), bad((s) => { Object.values(s.days)[0].tally = { ab: -1 }; })]; }, V);
    assert.deepEqual(r, [true, false, false, false, false]);
  });
  await check('all languages fit at 320 and 390 px', async () => {
    for (const language of ['ar', 'ur', 'ml', 'hi', 'ta', 'bn', 'id', 'tr', 'en']) for (const width of [320, 390]) {
      await page.setViewportSize({ width, height: 844 }); await set({ language });
      for (const open of [async () => { await tool('dhikr'); await page.locator('.after-salah-link').click(); }, async () => { await tool('tasbih'); }, async () => { await tool('duas'); await page.locator('[data-faith-action="dua-tab"][data-id="bookmarks"]').click(); }]) {
        await open(); const r = await page.evaluate(() => ({ wide: document.documentElement.scrollWidth - innerWidth, small: [...document.querySelectorAll('.as-card button:not([role="radio"]), .counter-chips button, .col-group button')].filter((e) => e.getClientRects().length && e.getBoundingClientRect().height < 43.5).map((e) => e.outerHTML.slice(0, 90)) }));
        assert.deepEqual(r, { wide: 0, small: [] }, `${language} ${width}`);
      }
    }
  });

  const phone = await make(true), p = phone.page, calls = (k) => p.evaluate((k) => calls.filter((c) => c[0] === k).map((c) => c[1]), k);
  await check('Android: the test notification uses its own id, a few seconds from now', async () => {
    await p.locator('.dock [data-id="settings"]').click(); await p.locator('details[data-panel="native"] > summary').click();
    await p.locator('[data-native-action="test"]').click(); await p.waitForFunction(() => calls.some((c) => c[0] === 'schedule' && c[1].notifications?.[0]?.id === 110000001));
    await p.locator('[data-native-action="counter-widget"]').click(); await p.waitForFunction(() => calls.some((c) => c[0] === 'pinCounter'));
  });
  await check('Android: widget taps are added to the day they were made on, once', async () => {
    await p.evaluate(() => { Istiqamah.state.tasbih.counters = [{ id: 'c1', name: 'Salawat', target: 100 }]; Istiqamah.state.tasbih.mode = 'mine'; Istiqamah.state.adhkarPrefs.selected = ''; Istiqamah.storage.save(); });
    await p.waitForFunction(() => calls.filter((c) => c[0] === 'updateCounterWidget').at(-1)?.[1].name === 'Salawat');
    await p.evaluate(() => { window.taps = { '2026-12-29|c1': 4, '2026-12-28|c1': 2, '2026-12-29|gone': 9 }; handlers.appStateChange({ isActive: true }); });
    await p.waitForFunction(() => calls.filter((c) => c[0] === 'updateCounterWidget').at(-1)?.[1].count === 4);
    await p.evaluate(() => handlers.appStateChange({ isActive: true })); await p.waitForTimeout(100);
    const s = await phone.saved(); assert.equal(s.days['2026-12-29'].tally.c1, 4); assert.equal(s.days['2026-12-28'].tally.c1, 2); assert(!s.days['2026-12-29'].tally.gone);
  });
  await check('Android: volume buttons count only when switched on and a counter is on the screen', async () => {
    await phone.tool('tasbih'); await p.clock.runFor(200); assert.deepEqual(await calls('setVolumeCount'), []);
    await p.locator('[data-volume-count]').click(); await p.clock.runFor(200); assert.deepEqual(await calls('setVolumeCount'), [{ on: true }]);
    await p.evaluate(() => handlers.volumeTap({})); assert.match(await p.locator('.counter-goal').innerText(), /5 \/ 100/);
    await p.locator('.dock [data-id="today"]').click(); await p.clock.runFor(200); assert.deepEqual((await calls('setVolumeCount')).at(-1), { on: false });
    await p.evaluate(() => handlers.volumeTap({})); assert.equal((await phone.saved()).days['2026-12-29'].tally.c1, 5);
  });
  assert.deepEqual(errors, []); console.log(`PASS Companion: ${n} checks`);
})().catch((e) => { console.error(e); process.exitCode = 1; }).finally(async () => { await browser?.close(); server.kill(); });

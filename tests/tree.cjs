'use strict';
// 2.36.0: My tree — planting, growing from ticks only, never drying up, nine pictures, replanting.
const { chromium } = require('playwright'), assert = require('node:assert/strict'), fs = require('node:fs'), { spawn } = require('node:child_process');
const base = 'http://127.0.0.1:8793', server = spawn('python3', ['-m', 'http.server', '8793', '--bind', '127.0.0.1'], { stdio: 'ignore' });
let browser, n = 0;
const check = async (name, fn) => { await fn(); console.log(`PASS Tree ${++n}: ${name}`); };
(async () => {
  for (let i = 0; i < 50; i++) { try { if ((await fetch(base)).ok) break; } catch {} await new Promise((r) => setTimeout(r, 100)); }
  browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined, headless: true, args: ['--no-sandbox'] });
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, timezoneId: 'Asia/Dubai' });
  await context.route((u) => !u.href.startsWith('http://127.0.0.1'), (r) => r.abort());
  await context.addInitScript(() => localStorage.setItem('istiqamah.releaseSeen.2.43.0', 'seen'));
  const page = await context.newPage(), errors = []; page.on('pageerror', (e) => errors.push(e.message));
  const at = (day) => page.clock.setFixedTime(new Date(`${day}T14:20:00+04:00`)), card = page.locator('#my-tree');
  const load = async () => { await page.goto(base); await page.waitForFunction(() => !!window.Istiqamah); };
  const saved = () => page.evaluate(() => JSON.parse(localStorage.getItem('istiqamah.v1')));
  await at('2026-12-23'); await load();
  await page.locator('[data-action="skip-wizard"]').click(); await page.locator('[data-action="finish-wizard"]').click();
  await check('model: stages in order, growth never negative, only finished habits from the planting day count, bad data refused', async () => {
    const r = await page.evaluate(async () => {
      const m = await import('./js/tree-model.js?v=2.43.0'), h = [{ id: 'a', target: 1 }, { id: 'b', target: 8 }];
      const days = { '2026-12-01': { snapshot: h, values: { a: 1, b: 8 } }, '2026-12-05': { snapshot: h, values: { a: 1, b: 7 } }, '2026-12-06': { snapshot: h, values: { a: 1, b: 9 } }, '2026-12-07': { values: { a: 1 } } };
      return { up: m.STAGES.every(([v], i) => !i || v > m.STAGES[i - 1][0]), n: m.STAGES.length, stages: [-5, 0, 2, 3, 12, 30, 70, 140, 230, 330, 449, 450, 9999].map((x) => m.growth(x).stage), deeds: m.deedsSince(days, '2026-12-05'),
        valid: [m.validTree({ start: '2026-12-05', base: 0, grown: 0 }), m.validTree({ start: 'x', base: 0, grown: 0 }), m.validTree({ start: '2026-12-05', base: -1, grown: 0 }), m.validTree({ start: '2026-12-05', base: 0, grown: 0, x: 1 }), m.validTree([])] };
    });
    assert(r.up); assert.equal(r.n, 9); assert.deepEqual(r.stages, [0, 0, 0, 1, 2, 3, 4, 5, 6, 7, 7, 8, 8]); assert.equal(r.deeds, 3); assert.deepEqual(r.valid, [true, false, false, false, false]);
  });
  await check('last card on Today; nothing is stored until the seed is planted; earlier ticks do not count', async () => {
    assert.equal(await page.locator('.dash > *').last().getAttribute('id'), 'my-tree');
    assert.equal((await saved()).settings.tree, undefined);
    await page.evaluate(() => { const d = Istiqamah.getDay(Istiqamah.today()); d.values['prayer-Fajr'] = 1; Istiqamah.storage.save(); Istiqamah.render(); });
    await card.getByRole('button', { name: 'Plant my seed' }).click();
    assert.deepEqual((await saved()).settings.tree, { start: '2026-12-23', base: 1, grown: 0 });
    assert.equal(await card.getAttribute('data-stage'), '0'); assert.match(await card.innerText(), /Your seed is planted/);
  });
  await check('three ticks turn the seed into a sprout, shown once when the card is on screen', async () => {
    await page.evaluate(() => { const d = Istiqamah.getDay(Istiqamah.today()); for (const p of ['Dhuhr', 'Asr', 'Maghrib']) d.values['prayer-' + p] = 1; Istiqamah.storage.save(); window.scrollTo(0, 0); Istiqamah.render(); });
    assert.equal(await card.getAttribute('data-from'), '0'); assert.equal(await card.locator('.tree-img').count(), 2);
    assert(!(await card.evaluate((e) => e.classList.contains('grown'))), 'waits until it can be seen');
    await card.scrollIntoViewIfNeeded(); await page.waitForFunction(() => document.querySelector('#my-tree').classList.contains('grown'));
    await page.waitForFunction(() => document.querySelectorAll('#my-tree .tree-img').length === 1, null, { timeout: 5000 });
    assert.match(await card.locator('.tree-img').getAttribute('src'), /tree\/2\.webp$/); assert.match(await card.innerText(), /A sprout[\s\S]*3 good deeds[\s\S]*Next: A seedling/);
    await page.evaluate(() => Istiqamah.render()); assert.equal(await card.getAttribute('data-from'), null);
  });
  await check('weeks without a tick change nothing', async () => {
    await at('2027-01-20'); await load(); assert.equal(await card.getAttribute('data-stage'), '1'); assert.match(await card.innerText(), /3 good deeds/); await at('2026-12-23'); await load();
  });
  await check('all stages open from the picture; later ones are dimmed; the note about reward is there', async () => {
    await card.locator('.tree-photo').click(); const m = page.locator('#modal');
    assert.equal(await m.locator('.tree-stages li').count(), 9); assert.equal(await m.locator('.tree-stages .later').count(), 7);
    assert.match(await m.innerText(), /The reward is with Allah/);
    assert(await page.waitForFunction(() => [...document.querySelectorAll('.tree-stages img')].every((i) => i.complete && i.naturalWidth === 960)));
    await m.locator('[data-action="close-modal"]').click();
  });
  await check('a full tree can be followed by another seed, and is counted', async () => {
    await page.evaluate(() => { const s = Istiqamah.state, snap = s.habits.map((h) => ({ ...h })); for (let i = 0; i < 60; i++) { const k = new Date(Date.UTC(2026, 9, 1 + i)).toISOString().slice(0, 10); s.days[k] = { values: Object.fromEntries(snap.map((h) => [h.id, h.target])), snapshot: snap, mood: 0, stress: 0, journal: {}, adhkar: {}, kids: {} }; } s.settings.tree.start = '2026-10-01'; Istiqamah.storage.save(); });
    await load(); assert.equal(await card.getAttribute('data-stage'), '8');
    await card.getByRole('button', { name: 'Plant another seed' }).click();
    assert.equal(await card.getAttribute('data-stage'), '0'); assert.equal((await saved()).settings.tree.grown, 1);
    await card.locator('.tree-photo').click(); assert.match(await page.locator('#modal').innerText(), /Trees you have grown: 1/); await page.locator('#modal [data-action="close-modal"]').click();
  });
  await check('backup check accepts a tree and refuses a damaged one; pictures are stored for offline use and small', async () => {
    assert.deepEqual(await page.evaluate(async () => { const { validate } = await import('./js/storage.js?v=2.43.0'); const a = JSON.parse(JSON.stringify(Istiqamah.state)), b = structuredClone(a); b.settings.tree.base = 'many'; return [validate(a), validate(b)]; }), [true, false]);
    const sw = fs.readFileSync('sw.js', 'utf8'); let size = 0;
    for (let i = 1; i <= 9; i++) { assert(sw.includes(`./assets/tree/${i}.webp`)); size += fs.statSync(`assets/tree/${i}.webp`).size; }
    assert(size < 900e3, String(size)); assert(sw.includes('./js/ui/tree.js') && sw.includes('./js/tree-model.js'));
  });
  await check('nine languages at 360px fit, with no English left', async () => {
    await page.setViewportSize({ width: 360, height: 780 });
    for (const lang of ['ar', 'ur', 'ml', 'hi', 'ta', 'bn', 'id', 'tr']) {
      await page.evaluate((l) => { Istiqamah.state.profile.language = l; Istiqamah.storage.save(); }, lang); await load();
      assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), lang);
      if (!['id', 'tr'].includes(lang)) assert(!/[A-Za-z]{3}/.test(await card.innerText()), lang);
    }
  });
  assert.deepEqual(errors, []);
})().then(() => 0, (e) => { console.error(e); return 1; }).then(async (code) => { await browser?.close(); server.kill(); process.exit(code); });

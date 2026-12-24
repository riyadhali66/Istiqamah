'use strict';
// 2.34.0: calm motion — direction of page slides, fills from the old value,
// completion ticks and glows, nothing left behind, and none of it with reduced motion.
const { chromium } = require('playwright'), assert = require('node:assert/strict'), { spawn } = require('node:child_process');
const base = 'http://127.0.0.1:8791', server = spawn('python3', ['-m', 'http.server', '8791', '--bind', '127.0.0.1'], { stdio: 'ignore' });
let browser, n = 0;
const check = async (name, fn) => { await fn(); console.log(`PASS Motion ${++n}: ${name}`); };
async function open(options = {}, lang = 'en') {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, timezoneId: 'Asia/Dubai', ...options });
  await context.route((u) => !u.href.startsWith('http://127.0.0.1'), (r) => r.abort());
  await context.addInitScript(() => localStorage.setItem('istiqamah.releaseSeen.2.44.0', 'seen'));
  const page = await context.newPage(); page.errors = []; page.on('pageerror', (e) => page.errors.push(e.message));
  await page.clock.setFixedTime(new Date('2026-12-23T14:20:00+04:00'));
  await page.goto(base); await page.waitForFunction(() => !!window.Istiqamah);
  await page.locator('[data-action="skip-wizard"]').click(); await page.locator('[data-action="finish-wizard"]').click();
  await page.evaluate((l) => { const p = Istiqamah.state.profile; Object.assign(p, { language: l, lat: 24.2075, lon: 55.7447, city: 'Al Ain', timezone: 'Asia/Dubai' }); Istiqamah.storage.save(); }, lang);
  await page.reload(); await page.waitForFunction(() => !!window.Istiqamah); await page.waitForTimeout(1600);
  return { context, page };
}
// Taps, then lists the scripted animations that started on the next frames.
const tap = (page, selector) => page.evaluate(async (s) => {
  const started = [], original = Element.prototype.animate;
  Element.prototype.animate = function (frames, timing) { started.push({ el: this.getAttribute('class') || this.parentElement.className, first: frames[0], ms: timing.duration + (timing.delay || 0) }); return original.call(this, frames, timing); };
  document.querySelector(s).click();
  const saved = localStorage.getItem('istiqamah.v1');
  await new Promise((r) => setTimeout(r, 120));
  Element.prototype.animate = original;
  return { started, saved };
}, selector);
const fromX = (page) => page.evaluate(() => document.querySelector('.view-arrival')?.style.getPropertyValue('--from-x'));
const dock = (id) => `.dock [data-id="${id}"]`;

(async () => {
  for (let i = 0; i < 50; i++) { try { if ((await fetch(base)).ok) break; } catch {} await new Promise((r) => setTimeout(r, 100)); }
  browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined, headless: true, args: ['--no-sandbox'] });
  const { context, page } = await open();
  await check('pages slide along the bottom bar, into a tool and back out; no sideways scrolling', async () => {
    await tap(page, dock('progress')); assert.equal(await fromX(page), '22px');
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), 390);
    await tap(page, dock('tools')); assert.equal(await fromX(page), '-22px');
    await tap(page, '[data-action="tool"][data-id="prayers"]'); assert.equal(await fromX(page), '22px');
    await tap(page, dock('tools')); assert.equal(await fromX(page), '-22px');
  });
  await check('the chosen bar icon moves once, then the class is gone', async () => {
    await tap(page, dock('today'));
    assert.equal(await page.locator('.dock .icon-play').count(), 1);
    assert.equal(await page.locator('.dock .icon-play').getAttribute('data-id'), 'today');
    await page.waitForFunction(() => !document.querySelector('.icon-play'));
  });
  await check('Today: the bar towards the next prayer fills once and stops at the right place', async () => {
    await tap(page, dock('settings'));
    const { started } = await tap(page, dock('today')), bar = started.find((a) => a.el?.includes?.('nn-bar'));
    assert.equal(bar.first.width, '0%'); assert(bar.ms <= 1000);
    const at = await page.locator('#sky-bar').evaluate((e) => e.style.width); assert(parseFloat(at) > 50 && parseFloat(at) < 80, at); // 2:20 pm, between 12:17 and 3:15
  });
  await check('marking a prayer saves first, draws the tick, glows once, and does not replay', async () => {
    await tap(page, dock('tools')); await tap(page, '[data-action="tool"][data-id="prayers"]');
    const on = await tap(page, '[data-id="prayer-Dhuhr"]');
    assert.equal(JSON.parse(on.saved).days['2026-12-23'].values['prayer-Dhuhr'], 1);
    assert.equal(on.started.filter((a) => a.first.strokeDashoffset === 30).length, 1);
    assert.equal(on.started.filter((a) => a.first.boxShadow).length, 1);
    const off = await tap(page, '[data-id="prayer-Dhuhr"]'); assert.equal(off.started.length, 0);
  });
  await check('a bar moves from its old value, not from zero, and ends at the saved value', async () => {
    await tap(page, dock('progress')); await tap(page, '.progress-detail:has(#intentions) > summary');
    const add = '[data-action="read-pages"][data-value="1"]';
    await page.locator(add).first().scrollIntoViewIfNeeded(); await tap(page, add); await page.waitForTimeout(600);
    const was = await page.locator('.quran-card .mini-progress > span').evaluate((e) => e.style.width);
    const { started } = await tap(page, add), bars = started.filter((a) => a.first.width);
    if (was !== '100%') assert(bars.some((a) => a.first.width === was), JSON.stringify([was, bars]));
    await page.waitForTimeout(700);
    assert.equal(await page.locator('.quran-card .mini-progress > span').evaluate((e) => e.getAnimations().length), 0);
  });
  await check('prayer card scene: decorative, loaded, moving; the Features dots follow the row', async () => {
    await tap(page, dock('today'));
    assert.equal(await page.locator('.hero-scene').getAttribute('aria-hidden'), 'true');
    assert(await page.waitForFunction(() => [...document.querySelectorAll('.hero-scene img')].every((i) => i.complete && i.naturalWidth > 400)));
    assert.equal(await page.locator('.sc-leaf').evaluate((e) => getComputedStyle(e).animationName), 'sc-fall');
    assert(await page.locator('.hero-scene').evaluate((e) => getComputedStyle(e).pointerEvents === 'none'));
    // The breeze: the picture really changes, keeps one canvas through redraws, and rests off screen.
    await page.waitForFunction(() => document.querySelector('.hero-scene.breeze canvas'));
    const shot = () => page.locator('.sc-breeze').evaluate((c) => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => r(c.toDataURL().length + ':' + c.width)))));
    const box = await page.locator('.hero-scene').boundingBox(), clip = { x: box.x + box.width * 0.55, y: box.y, width: box.width * 0.45, height: box.height * 0.3 };
    const one = await page.screenshot({ clip }); await page.waitForTimeout(700); const two = await page.screenshot({ clip });
    assert(!one.equals(two), 'leaves move'); assert.match(await shot(), /:\d{2,}$/);
    await page.evaluate(() => { window.__c = document.querySelector('.sc-breeze'); Istiqamah.render(); });
    assert(await page.waitForFunction(() => document.querySelector('.sc-breeze') === window.__c && document.querySelectorAll('canvas.sc-breeze').length === 1));
    await page.locator('.quick-jump-row').evaluate((e) => { e.scrollLeft = e.scrollWidth; });
    await page.waitForFunction(() => document.querySelector('.qj-dots i:last-child').classList.contains('on'));
  });
  assert.deepEqual(page.errors, []); await context.close();
  await check('Arabic slides the other way', async () => {
    const a = await open({}, 'ar'); await tap(a.page, dock('progress')); assert.equal(await fromX(a.page), '-22px');
    assert.deepEqual(a.page.errors, []); await a.context.close();
  });
  await check('reduced motion: nothing is animated and the same values are shown', async () => {
    const r = await open({ reducedMotion: 'reduce' });
    assert.equal(await r.page.locator('.sc-breeze').count(), 0); assert(await r.page.locator('.sc-palm').isVisible());
    for (const sel of ['.sc-palm', '.sc-sun', '.bird.one', '.sc-leaf']) assert.equal(await r.page.locator(sel).evaluate((e) => getComputedStyle(e).animationName), 'none', sel);
    for (const id of ['progress', 'today', 'tools']) assert.equal((await tap(r.page, dock(id))).started.length, 0);
    await tap(r.page, '[data-action="tool"][data-id="prayers"]');
    assert.equal((await tap(r.page, '[data-id="prayer-Dhuhr"]')).started.length, 0);
    assert.equal(await r.page.locator('[data-id="prayer-Dhuhr"]').getAttribute('aria-pressed'), 'true');
    assert.deepEqual(r.page.errors, []); await r.context.close();
  });
})().then(() => 0, (e) => { console.error(e); return 1; }).then(async (code) => { await browser?.close(); server.kill(); process.exit(code); });

'use strict';
// 2.9.0 bento dashboard: bug fixes, tokens, layout, motion rules and the verification checklist.
const { chromium } = require('playwright'), assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path'), { spawn } = require('node:child_process');
const base = 'http://127.0.0.1:8776', server = spawn('python3', ['-m', 'http.server', '8776', '--bind', '127.0.0.1'], { stdio: 'ignore' });
const shots = path.resolve('docs/screenshots/release-2.21.1');
let browser, n = 0;
const check = async (name, fn) => { await fn(); console.log(`PASS Dashboard ${++n}: ${name}`); };
const lum = (hex) => { const c = hex.match(/\d+/g).slice(0, 3).map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }); return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]; };
const contrast = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };

(async () => {
  for (let i = 0; i < 50; i++) { try { if ((await fetch(base)).ok) break; } catch {} await new Promise((r) => setTimeout(r, 100)); }
  browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined, headless: true, args: ['--no-sandbox'] });
  fs.mkdirSync(shots, { recursive: true });
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, timezoneId: 'Asia/Dubai', permissions: ['geolocation'], geolocation: { latitude: 24.2075, longitude: 55.7447 } });
  await context.route((u) => !u.href.startsWith('http://127.0.0.1'), (r) => r.abort());
  await context.addInitScript(() => localStorage.setItem('istiqamah.releaseSeen.2.39.0', 'seen'));
  const page = await context.newPage(), errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.clock.install({ time: new Date('2026-12-09T09:30:00+04:00') });
  await page.goto(base);
  await check('skeleton: warm bento shimmer is in the page before the app renders', async () => {
    const html = fs.readFileSync('index.html', 'utf8');
    assert.match(html, /class="skeleton-dash"/); assert.match(html, /class="sk sk-card/);
  });
  await page.waitForFunction(() => !!window.Istiqamah);
  await page.locator('[data-draft="name"]').fill('Riyad');
  for (let i = 0; i < 3; i++) await page.locator('[data-action="wizard-next"]').click();
  await page.locator('[data-action="finish-wizard"]').click();
  if (await page.locator('[data-action="ramadan-setup-skip"]').isVisible()) await page.locator('[data-action="ramadan-setup-skip"]').click();
  await page.waitForTimeout(500);

  await check('Hijri date: real month name with AH, never a Gregorian month or BC', async () => {
    const text = await page.locator('.hero-meta .date-text b').innerText();
    assert.match(text, /^\d{1,2} (Muharram|Safar|Rabi al-Awwal|Rabi al-Thani|Jumada al-Awwal|Jumada al-Thani|Rajab|Sha'ban|Ramadan|Shawwal|Dhu al-Qa'dah|Dhu al-Hijjah) 14\d\d AH$/, text);
    assert.doesNotMatch(text, /BC|June|December/);
    // A WebView without Islamic calendar data must still get the right month (fallback path).
    const fallback = await page.evaluate(async () => {
      const real = Intl.DateTimeFormat;
      Intl.DateTimeFormat = function (loc, o) { const f = new real('en', o); return { resolvedOptions: () => ({ calendar: 'gregory' }), formatToParts: (d) => f.formatToParts(d), format: (d) => f.format(d) }; };
      try { return Istiqamah.hijriService.format('2026-12-09'); } finally { Intl.DateTimeFormat = real; }
    });
    assert.match(fallback, /Jumada al-Thani 1448 AH/);
  });

  await check('header: pine brand on alabaster, muted habit summary, alabaster status bar', async () => {
    // 2.21.2: on Today the status bar follows the sky's top colour.
    assert.equal(await page.locator('meta[name="theme-color"]').getAttribute('content'), await page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--sky-top').trim()));
    assert.equal(await page.locator('.topbar .mobile-brand').evaluate((el) => getComputedStyle(el).color), 'rgb(14, 51, 37)');
    const note = await page.locator('.dr-row small').evaluate((el) => getComputedStyle(el).color);
    assert(contrast(note, 'rgb(255, 255, 255)') >= 4.5, 'summary copy on the card surface');
    assert(contrast('rgb(255, 255, 255)', 'rgb(15, 58, 46)') >= 4.5);
    assert.equal(await page.locator('.topbar .logo-mark img').getAttribute('src'), 'icon.svg');
  });

  await check('hero: one location capsule followed by the day rings', async () => {
    assert.equal(await page.locator('.dash-hero .loc-capsule').count(), 1);
    assert.equal(await page.getByText('Set your location', { exact: true }).count(), 1, 'no duplicate location prompts');
    const rings = page.locator('.dash > .day-rings'); // 2.39.0: below Features
    assert(await rings.evaluate((el) => el.previousElementSibling.matches('.quick-jump-card')));
    assert.match(await rings.innerText(), /Day streak[\s\S]*Prayers\s*0\/5/);
  });

  await check('location: step-by-step status while finding coordinates and calculating times', async () => {
    await page.evaluate(() => {
      const real = navigator.geolocation.getCurrentPosition.bind(navigator.geolocation);
      navigator.geolocation.getCurrentPosition = ok => { window.resolveLocation = () => ok({ coords: { latitude: 24.2075, longitude: 55.7447 } }); };
    });
    await page.locator('[data-dash="locate"]').click();
    assert.equal(await page.locator('#loc-status').innerText(), 'Finding coordinates…');
    assert.equal(await page.evaluate(() => { resolveLocation(); return document.querySelector('#loc-status').textContent; }), 'Calculating prayer times…');
    await page.waitForFunction(() => !!document.querySelector('#sky-next'));
    assert.match(await page.locator('#sky-next').innerText(), /^(Fajr|Dhuhr|Asr|Maghrib|Isha)$/);
    assert.match(await page.locator('.next-line').innerText(), /left until/);
    // 2.38.0: the UAE uses another method than the default, so the app asks; this suite keeps its times.
    await page.locator('[data-method="keep"]').click();
  });

  await check('next good deed: emerald focal card, gold pill, time badge, white Mark done, duration tag', async () => {
    await page.locator('.day-rings').click();
    await page.locator('[data-panel="daily-habits"] > summary').click();
    const card = page.locator('#next-deed');
    assert.match(await card.locator('.gold-pill').innerText(), /Next good deed/);
    assert(await card.locator('.time-badge').count());
    assert.match(await card.evaluate((el) => getComputedStyle(el).borderTopColor), /rgba\(217, 164, 59/);
    const btn = card.locator('.deed-btn');
    assert.equal(await btn.evaluate((el) => getComputedStyle(el).backgroundColor), 'rgb(255, 255, 255)');
  });

  await check('a ticked prayer stays readable when it is also the next one', async () => {
    await page.locator('.dock [data-id="today"]').click(); await page.locator('.hero-all').click();
    const chip = page.locator('#prayer-checks .prayer-chip.next'); await chip.click();
    await page.waitForFunction(() => document.querySelector('#prayer-checks .prayer-chip.next.done'));
    const [bg, ink] = await chip.evaluate((e) => { const c = getComputedStyle(e); return [c.backgroundColor, c.color]; });
    assert(contrast(ink, bg) >= 4.5, `${ink} on ${bg}`);
    await chip.click();
  });

  await check('daily prayers: one card, 0/5 badge, five 44px+ chips with instant optimistic fill', async () => {
    await page.locator('.dock [data-id="today"]').click();
    await page.locator('.hero-all').click();
    await page.locator('#prayer-checks').waitFor();
    const chips = page.locator('#prayer-checks .prayer-chip');
    assert.equal(await chips.count(), 5);
    assert.match(await page.locator('#prayer-checks .badge').innerText(), /0\/5 completed/);
    for (const b of await chips.all()) { const r = await b.boundingBox(); assert(r.height >= 44 && r.width >= 44, JSON.stringify(r)); }
    const fajr = page.locator('.prayer-chip[data-id="prayer-Fajr"]');
    // Read in the same step: a late redraw between two calls would replace the chip.
    assert.match(await fajr.evaluate((el) => { el.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true })); return el.className; }), /pending/, 'fill shows before the save');
    await fajr.click();
    await page.waitForFunction(() => document.querySelector('.prayer-chip[data-id="prayer-Fajr"]').classList.contains('done'));
    assert.match(await page.locator('#prayer-checks .badge').innerText(), /1\/5/);
    await page.locator('.dock [data-id="today"]').click();
    assert.equal(await page.locator('.day-rings').evaluate((el) => el.classList.contains('rose')), true, 'score ring pulses when the score rises');
  });

  await check('habits: Quran progress bar and page badge; no strikethrough on completed habits', async () => {
    await page.locator('.dock [data-id="progress"]').click();
    await page.locator('#progress-qada').waitFor();
    await page.locator('[data-panel="daily-habits"] > summary').click();
    const q = page.locator('[data-habit-card="quran"]');
    assert(await q.locator('.page-badge .icon').count());
    assert.equal(await q.locator('.mini-progress').evaluate((el) => getComputedStyle(el).height), '5px');
    await q.locator('[data-action="check"]').click();
    await page.waitForFunction(() => document.querySelector('[data-habit-card="quran"]').classList.contains('done'));
    assert.equal(await page.locator('[data-habit-card="quran"] .habit-name > span').evaluate((el) => getComputedStyle(el).textDecorationLine), 'none');
  });

  await check('water: + Tap pours one droplet; 8/8 tints the card sky and ripples', async () => {
    const tap = () => page.locator('[data-habit-card="water"] .tap-btn').click();
    await tap();
    assert.equal(await page.locator('[data-habit-card="water"] .drop.filled').count(), 1);
    assert.equal(await page.locator('[data-habit-card="water"] .drop.pour').count(), 1);
    for (let i = 1; i < 8; i++) await tap().catch(() => {});
    await page.waitForFunction(() => document.querySelector('[data-habit-card="water"]').classList.contains('tint-sky'));
    assert.match(await page.locator('[data-habit-card="water"] .habit-count').innerText(), /8 \/ 8/);
    assert.match(await page.locator('[data-habit-card="water"]').getAttribute('class'), /ripple/);
    assert.equal(await page.locator('[data-habit-card="water"]').evaluate((el) => getComputedStyle(el).backgroundColor), 'rgb(238, 246, 252)');
    await page.locator('[data-habit-card="water"] .pillbtn.ghost').click();
    assert.match(await page.locator('[data-habit-card="water"] .habit-count').innerText(), /7 \/ 8/);
  });

  await check('gratitude: Tap to reflect opens a sheet from the card, saves and marks done (sage tint)', async () => {
    await page.locator('[data-dash="reflect"]').click();
    assert(await page.locator('#modal.sheet-modal').isVisible());
    // The origin is set on the next frame, from the tap point.
    await page.waitForFunction(() => /px/.test(document.querySelector('#modal').style.getPropertyValue('--ox') + document.querySelector('#modal').style.getPropertyValue('--oy')));
    await page.locator('#reflect-text').fill('My family, a calm morning, good health');
    await page.locator('[data-dash="reflect-save"]').click();
    await page.waitForFunction(() => document.querySelector('[data-habit-card="gratitude"]')?.classList.contains('tint-sage'));
    assert.equal(await page.evaluate(() => Istiqamah.getDay().journal.grateful), 'My family, a calm morning, good health');
  });

  await check('reflection: no resize handles, gentle distinct placeholders, chevrons instead of ▶', async () => {
    await page.goBack();
    await page.locator('#progress-qada').waitFor();
    await page.locator('.journal-fold summary').click();
    for (const ta of await page.locator('.journal-grid textarea').all()) {
      assert.equal(await ta.evaluate((el) => getComputedStyle(el).resize), 'none');
      const label = await page.locator(`label[for="${await ta.getAttribute('id')}"]`).innerText();
      assert.notEqual(await ta.getAttribute('placeholder'), label);
    }
    assert.equal(await page.locator('#journal-well').getAttribute('placeholder'), 'Write one small win from today…');
    const markers = await page.$$eval('details > summary', (els) => els.filter((s) => s.offsetParent).map((s) => getComputedStyle(s).listStyleType + '|' + getComputedStyle(s).display));
    assert(markers.every((m) => m.startsWith('none') || !m.includes('list-item')), markers.join(','));
  });

  await check('inspiration: verse, hadith and Name as stacked full-width cards (no carousel); no developer string; nothing off-screen', async () => {
    await page.locator('.dock [data-id="tools"]').click();
    await page.locator('#more-hub [data-action="nav"][data-id="reflections"]').click();
    await page.locator('.insp-stack').waitFor();
    const stack = page.locator('.insp-stack');
    assert.equal(await stack.locator('.insp-card').count(), 3);
    assert.equal(await page.locator('#inspiration-carousel, .dots').count(), 0);
    const widths = await page.$$eval('.insp-card', (els) => els.map((e) => Math.round(e.getBoundingClientRect().width)));
    assert(widths.every((w) => w === widths[0]), widths.join(','));
    assert(await stack.locator('.verse-slide [data-speak]').count()); assert(await stack.locator('.verse-slide [data-growth-action="share"]').count());
    assert.equal(await page.getByText('Names of Allah JSON').count(), 0);
    await stack.locator('[aria-controls="verse-clamp"]').click();
    assert.equal(await stack.locator('[aria-controls="verse-clamp"]').getAttribute('aria-expanded'), 'true');
    const off = await page.evaluate(() => [...document.querySelectorAll('#main *')].filter((e) => !e.closest('.rhythm-menu, .sr-only, .feel-aura, .dd-star') && getComputedStyle(e).visibility !== 'hidden' && e.getBoundingClientRect().width > 0 && e.getBoundingClientRect().right > innerWidth + 1).map((e) => e.className || e.tagName));
    assert.deepEqual(off, [], 'nothing bleeds off the right edge');
  });

  await check('daily rhythm: prayer windows, the current one glows, habits open their screen, "+ Anchor a habit" moves a habit', async () => {
    await page.locator('.dock [data-id="progress"]').click();
    await page.locator('[data-panel="consistency"] > summary').click();
    await page.locator('#daily-rhythm').waitFor();
    const now = page.locator('#daily-rhythm .rhythm-window.now');
    assert.equal(await now.count(), 1);
    assert.notEqual(await now.locator('.rw-dot').evaluate((el) => getComputedStyle(el).animationName), 'none');
    assert.equal(await page.locator('#daily-rhythm .rhythm-window').first().locator('h3').innerText(), 'After Fajr');
    await page.locator('#daily-rhythm [data-rhythm="anchor"]').click();
    await page.locator('#anchor-habit').selectOption('water'); await page.locator('#anchor-window').selectOption('isha');
    await page.locator('[data-rhythm="anchor-save"]').click();
    assert.equal(await page.evaluate(() => JSON.parse(localStorage.getItem('istiqamah.anchors')).water), 'isha');
    assert.equal(await page.locator('#daily-rhythm .rhythm-window', { has: page.locator('h3', { hasText: 'After Isha' }) }).locator('[data-goto-habit="water"]').count(), 1);
    await page.locator('#daily-rhythm [data-goto-habit="water"]').click();
    await page.waitForFunction(() => document.querySelector('[data-habit-card="water"]')?.getBoundingClientRect().top < innerHeight);
    await page.evaluate(() => localStorage.removeItem('istiqamah.anchors'));
  });

  await check('Worship tab replaces old quick-tools FAB; 4 equal tabs with no floating menu', async () => {
    assert.equal(await page.locator('.fab, #quick-menu').count(), 0, 'no floating FAB or quick-menu');
    assert.equal(await page.locator('.dock-pill .navbtn').count(), 4);
    await page.locator('.dock [data-id="tools"]').click();
    await page.locator('#more-hub .worship-bento').waitFor();
    await page.locator('.dock [data-id="progress"]').click();
    await page.locator('[data-panel="consistency"] > summary').click();
    await page.locator('#daily-rhythm').waitFor();
  });

  await check('bottom: 96px padding (2.19.0 tab bar) and a fade, nothing clipped behind the dock', async () => {
    assert(parseFloat(await page.locator('main').evaluate((el) => getComputedStyle(el).paddingBottom)) >= 96);
    await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
    await page.waitForTimeout(200);
    const dockTop = (await page.locator('.dock').boundingBox()).y;
    for (const sel of ['#daily-rhythm .anchor-btn', '#daily-rhythm .rhythm-more summary']) {
      const r = await page.locator(sel).boundingBox(); assert(r.y + r.height <= dockTop, `${sel} sits above the dock`);
    }
    assert.notEqual(await page.locator('.sidebar').evaluate((el) => getComputedStyle(el, '::before').backgroundImage), 'none');
  });

  await check('checklist: every visible control on Today is at least 44×44', async () => {
    await page.locator('.dock [data-id="today"]').click();
    await page.locator('.dash-hero').waitFor();
    await page.evaluate(() => window.scrollTo(0, 0));
    const small = await page.$$eval('#main button, #main input:not([type=hidden]), #main a.linkbtn, .dock button', (els) => els.filter((e) => e.offsetParent && !e.closest('[hidden], details:not([open]) > :not(summary)')).map((e) => { const r = e.getBoundingClientRect(); return { t: (e.innerText || e.getAttribute('aria-label') || e.id || e.className).slice(0, 30), w: Math.round(r.width), h: Math.round(r.height) }; }).filter((x) => x.w < 44 || x.h < 44));
    assert.deepEqual(small, []);
  });

  await check('checklist: no linear timing; reduced motion falls back to short fades', async () => {
    const bad = await page.$$eval('#main *, .dock *, #quick-menu *', (els) => els.map((e) => getComputedStyle(e)).flatMap((cs) => [cs.transitionTimingFunction, cs.animationTimingFunction]).filter((f) => /(^|, )linear(,|$)/.test(f)));
    assert.deepEqual([...new Set(bad)], []);
    const css = fs.readFileSync('css/app.css', 'utf8');
    assert.match(css, /cubic-bezier\(0\.22, 1, 0\.36, 1\)/);
    assert.match(css, /@media \(prefers-reduced-motion: reduce\)[\s\S]*transition: opacity 150ms ease/);
    await page.emulateMedia({ reducedMotion: 'reduce' });
    assert.match(await page.locator('.nav-indicator').evaluate((el) => getComputedStyle(el).transitionProperty), /opacity/);
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await page.screenshot({ path: path.join(shots, 'today-top-en.png') });
  });

  await check('dark mode and Arabic: prayer sky stays readable, RTL layout holds', async () => {
    const hero = page.locator('#prayers-card');
    const gradient = await hero.evaluate((el) => getComputedStyle(el).backgroundImage);
    await page.locator('[data-action="theme"]').click();
    assert.equal(await hero.evaluate((el) => getComputedStyle(el).backgroundImage), gradient);
    const color = await hero.locator('#sky-current').evaluate(el => getComputedStyle(el).color);
    const background = 'rgb(23, 77, 56)'; // Lighter pine stop
    assert(gradient.includes(background));
    assert(contrast(color, background) >= 4.5, `${color} on ${background}`);
    await page.screenshot({ path: path.join(shots, 'today-dark-en.png') });
    await page.locator('[data-action="theme"]').click();
    await page.evaluate(async () => { const { session } = await import('./js/session.js?v=2.39.0'), { loadTranslations } = await import('./js/i18n.js?v=2.39.0'); session.lang = 'ar'; session.state.profile.language = 'ar'; await loadTranslations('ar'); document.documentElement.dir = 'rtl'; document.documentElement.lang = 'ar'; Istiqamah.render(); });
    assert.match(await page.locator('.hero-meta .date-text b').innerText(), /جمادى الآخرة .* هـ/);
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1); assert(!overflow, 'no sideways scroll');
    await page.screenshot({ path: path.join(shots, 'today-ar.png'), fullPage: false });
    assert.deepEqual(errors, []);
  });

  console.log(`PASS Dashboard: ${n} checks`);
})().catch((e) => { console.error(e); process.exitCode = 1; }).finally(async () => { await browser?.close(); server.kill(); });

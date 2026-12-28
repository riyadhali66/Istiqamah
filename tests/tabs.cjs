'use strict';
const assert = require('assert');
const { spawn } = require('node:child_process');
const fs = require('node:fs');
const { chromium } = require('playwright');

const port = 8791;
const url = `http://127.0.0.1:${port}`;
const server = spawn(process.platform === 'win32' ? 'python' : 'python3', ['-m', 'http.server', String(port), '--bind', '127.0.0.1'], { stdio: 'ignore' });

(async () => {
  for (let i = 0; i < 50; i++) {
    if (await fetch(url).then((r) => r.ok).catch(() => false)) break;
    await new Promise((r) => setTimeout(r, 100));
  }
  fs.mkdirSync('docs/screenshots/release-2.24.0', { recursive: true });
  const browser = await chromium.launch({
    executablePath: process.env.CHROMIUM_PATH || undefined,
    channel: process.env.CHROMIUM_PATH ? undefined : 'msedge',
    headless: true,
    args: ['--no-sandbox'],
  });
  try {
    const context = await browser.newContext({ viewport: { width: 390, height: 844 }, timezoneId: 'Asia/Dubai', reducedMotion: 'reduce' });
    const page = await context.newPage();
    await page.clock.install({ time: new Date('2026-12-29T10:30:00+04:00') }); // Today shows more cards at night and after each adhan
    await context.addInitScript(() => {
      localStorage.setItem('istiqamah.releaseSeen.2.46.0', 'seen');
    });
    await page.goto(url, { waitUntil: 'networkidle' });
    await page.waitForFunction(() => !!window.Istiqamah);
    await page.locator('[data-action="skip-wizard"]').click();
    await page.locator('[data-action="finish-wizard"]').click();
    await page.evaluate(() => {
      Object.assign(Istiqamah.state.profile, { name: 'Riyadh', city: 'Dubai', lat: 25.2048, lon: 55.2708, tz: 'Asia/Dubai' });
      Istiqamah.storage.save();
      Istiqamah.render();
    });
    await page.locator('.dash-hero').waitFor();

    // 1. 4 tabs only (no FAB, no quick-menu), >=44px targets
    assert.strictEqual(await page.locator('.dock-pill .navbtn').count(), 4, '4 tabs in dock');
    assert.strictEqual(await page.locator('.fab, #quick-menu').count(), 0, 'no FAB or quick-menu');
    const labels = await page.locator('.dock-pill .navbtn span').allTextContents();
    assert.deepStrictEqual(labels, ['Today', 'Worship', 'Progress', 'Settings']);
    const boxes = await page.locator('.dock-pill .navbtn').evaluateAll((els) => els.map((e) => e.getBoundingClientRect().height));
    assert(boxes.every((h) => h >= 44), 'all tabs >=44px');

    // 2. Today has exactly the 4 blocks + 0d streak
    assert.strictEqual(await page.locator('.dash > *').count(), 5, 'dash has hero, quick-jump, day rings, contextual, my tree');
    assert.strictEqual(await page.locator('.dash > .day-rings').count(), 1, 'day rings');
    const skyStatsText = await page.locator('.day-rings').textContent();
    assert(/0.*d/.test(skyStatsText), `streak shows 0d (got: ${skyStatsText})`);
    assert.strictEqual(await page.locator('.quick-jump-btn').count(), 15, 'fifteen feature tiles (Qibla added in 2.27.1)');
    const rail = page.locator('.quick-jump-row');
    assert(await rail.evaluate(el => el.scrollWidth > el.clientWidth && getComputedStyle(el).scrollSnapType === 'x mandatory'));
    for (const icon of await rail.locator('svg').all()) {
      const size = await icon.boundingBox();
      assert(size.width >= 60 && size.width <= 64 && size.width === size.height);
      assert(await icon.evaluate(el => getComputedStyle(el).backgroundImage.includes('rgb(29, 90, 67)') && getComputedStyle(el).borderRadius === '16px' && getComputedStyle(el).borderColor === 'rgb(18, 63, 46)'));
    }
    await page.screenshot({ animations:'disabled', path: 'docs/screenshots/release-2.24.0/tab-today.png' });

    assert.equal(await page.locator('.dash #day-picker, .dash .prayer-chip, .dash .deed-card, .quick-jump-card [data-id="more"]').count(), 0);
    assert(await page.locator('.daily-link[data-anchor="progress-qada"]').isVisible());
    const first = page.locator('.quick-check');
    const habit = await first.getAttribute("data-id");
    await first.click();
    assert(await page.evaluate(id => Istiqamah.getDay().values[id] > 0, habit));
    await page.locator('.day-rings').click();
    await page.locator('[data-panel="prayer-qada"] > summary').click();
    await page.locator('#owed-Fajr').fill('2');
    await page.locator('#owed-Fajr').dispatchEvent('change');
    await page.locator('.dock-pill [data-action="nav"][data-id="today"]').click();
    await page.locator('#qada-reminder').waitFor();
    assert.strictEqual(await page.locator('.deed-card').count(), 0, 'no duplicate deed prompt');

    await page.locator('.quick-intentions').evaluate(el => window.scrollTo(0, el.getBoundingClientRect().top + scrollY - 75));
    await page.screenshot({ animations:'disabled', path: 'docs/screenshots/release-2.24.0/tab-today-scrolled.png' });
    await page.locator('.daily-link[data-feeling]').evaluate(el => el.scrollIntoView({block: 'center'}));
    await page.locator('.daily-link[data-feeling]').click();
    await page.locator('.feeling-sheet').waitFor();
    await page.keyboard.press('Escape');

    // 4. Worship tab: 2-column Bento shelf + all tools reachable
    await page.locator('.dock-pill [data-action="nav"][data-id="tools"]').click();
    await page.locator('.worship-bento').waitFor();
    assert.strictEqual(await page.locator('.worship-bento li').count(), 10, '10 primary Bento items');
    // 2.39.0: line-art tiles, readable text over the art.
    assert.deepEqual(await page.locator('.art-tile').evaluateAll(els => els.map(e => e.dataset.id).slice(0, 10)), ['quran', 'prayers', 'duas', 'dhikr', 'umrah', 'hajj', 'tasbih', 'manzil', 'wudu', 'salah']);
    assert(await page.locator('.art-tile').evaluateAll(els => els.every(e => e.offsetHeight >= 96 && e.querySelector('svg').getAttribute('aria-hidden') === 'true')));
    const motion = () => page.locator('.worship-bento > li').evaluateAll(items => items.map(item => {
      const style = getComputedStyle(item);
      return [style.animationName, style.animationDuration, style.animationDelay];
    }));
    assert((await motion()).every(([name, time]) => name === 'fade-in' && time === '0.15s'));
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    const animation = await motion();
    assert(animation.every(([name, time]) => name === 'rise' && time === '0.32s'));
    assert.deepEqual(animation.map(([, , delay]) => Math.round(parseFloat(delay) * 1000)), [0,35,70,105,140,175,210,210,210,210]);
    await page.emulateMedia({ reducedMotion: 'reduce' });
    for (const id of ['quran', 'duas', 'dhikr', 'tasbih', 'manzil', 'qibla', 'prayers', 'calendar', 'hifz', 'fasting', 'ramadan', 'wealth', 'skills', 'words', 'library']) {
      assert.strictEqual(await page.locator(`#more-hub [data-action="tool"][data-id="${id}"]`).count(), 1, `tool ${id} reachable`);
    }
    await page.screenshot({ animations:'disabled', path: 'docs/screenshots/release-2.24.0/tab-worship.png' });

    assert.equal(await page.locator('.utility-shelf button').count(), 3);
    for (const tool of ['dhikr', 'duas']) {
      await page.locator(`.worship-bento [data-id="${tool}"]`).click();
      await page.locator('.guide-pill').waitFor();
      await page.screenshot({ animations:'disabled', path: `docs/screenshots/release-2.24.0/tab-${tool}.png` });
      await page.locator('.dock [data-id="tools"]').click();
    }

    await page.locator('.worship-bento [data-id="quran"]').click();
    await page.locator('.quran-surah-card').first().click();
    await page.locator('.quran-reader-head').waitFor();
    const back = () => page.evaluate(() => history.back());
    await back();
    await page.locator('.quran-surah-card').first().waitFor();
    await back();
    await page.locator('.worship-bento [data-id="dhikr"]').click();
    for (const topic of ['morning', 'evening', 'after-prayer', 'remembrance']) {
      // 2.33.0: the set for this time of day is the large card; the others are rows.
      if (!await page.locator(`[data-library-nav="topic"][data-topic="${topic}"]`).count()) continue;
      await page.locator(`[data-library-nav="topic"][data-topic="${topic}"]`).click();
      const expected = await page.evaluate((id) => Istiqamah.adhkarLibrary.list(id).length, topic);
      assert(expected > 0);
      assert.equal(await page.locator('#dhikr-browse [data-library-entry]').count(), expected);
      await back();
      await page.locator(`[data-library-nav="topic"][data-topic="${topic}"]`).waitFor();
    }
    await page.locator('.dock [data-id="tools"]').click();
    await page.locator('.worship-bento [data-id="duas"]').click();
    await page.locator('[data-library-nav="topic"][data-topic="sleep"]').click();
    const debt = page.locator('#duas-browse [data-library-entry="azkar-5a0feb3546279c367a2f"]');
    await debt.locator(':scope > summary').click();
    await page.evaluate(() => Object.defineProperty(window, 'speechSynthesis', {configurable:true, value:{ getVoices:()=>[{lang:'en-US'}] }}));
    await debt.locator('[data-speak]').click();
    await debt.locator('.reading-highlight').waitFor();
    assert.match(await page.locator('#toast').innerText(), /Install an Arabic voice/);
    await back(); // 2.31.1: Back closes the full-screen dua first…
    assert.equal(await page.locator('details.dua-pick[open]').count(), 0);
    await back(); // …then steps up from the topic
    await page.locator('[data-library-nav="topic"][data-topic="sleep"]').waitFor();

    // 5. Progress tab: Daily intentions, score + streak, Qada tracker
    await page.locator('.dock-pill [data-action="nav"][data-id="progress"]').click();
    await page.locator('#progress-qada').waitFor();
    await page.screenshot({ animations:'disabled', path: 'docs/screenshots/release-2.24.0/tab-progress.png' });

    // Same wizard defaults and 390 × 844 viewport as main at 8d473ef.
    const height = await page.evaluate(() => document.documentElement.scrollHeight);
    console.log(`Progress height: ${height}px (was 5277px)`);
    assert(height < 5277 * 0.4 && height <= 2.5 * 844);
    assert.equal(await page.locator('#main footer, #main .feedback-links').count(), 0);
    for (const [id, control] of Object.entries({
      'daily-habits': '#intentions',
      'prayer-qada': '#qada-target',
      'fast-qada': '#fast-qada-year',
      'feeling-history': '.stack',
      'monthly-review': '[data-review="wins"]',
      accountability: '[data-growth-action="partner"]',
    })) {
      const panel = page.locator(`[data-panel="${id}"]`);
      const row = panel.locator('> summary');
      await row.evaluate(el => el.scrollIntoView({ block: 'center' }));
      const position = await page.evaluate(() => scrollY);
      await row.click();
      await panel.locator(control).first().waitFor();
      assert.equal(await page.locator('.progress-detail[open]').count(), 1);
      assert.equal(await page.locator('.week-bars').isVisible(), false);
      assert.equal(await page.evaluate(() => scrollY), 0);
      if (id === 'feeling-history') await row.click();
      else await back();
      await page.locator('.week-bars').waitFor();
      assert.equal(await page.evaluate(() => scrollY), position, id);
      assert.equal(await page.locator('.progress-detail[open]').count(), 0);
    }


    assert.match(await page.locator('[data-panel="prayer-qada"] > summary').innerText(), /2 owed/);
    assert.equal(await page.locator('.week-bars time').count(), 7);
    await page.locator('[data-panel="consistency"] > summary').click();
    assert(await page.locator('.heatmap').first().isVisible());
    await back();
    await page.locator('[data-panel="consistency"]:not([open])').waitFor();
    await page.locator('[data-panel="daily-habits"] > summary').click();
    const pages = () => page.evaluate(() => Istiqamah.getDay().values.quran || 0);
    const initial = await pages();
    for (const label of ['+1 Page','+5 Pages','+10 Pages','+1 Juz','−','+']) {
      await page.locator('.reading-steps').getByRole('button',{name:label, exact:true}).click();
    }
    assert.equal(await pages(),initial + 36);
    await page.locator('[data-action="edit-plan"]').click();
    await page.locator('#habit-form input[name="label"]').fill('Walk outdoors');
    await page.locator('#habit-form button').click();
    assert(await page.locator('[data-edit-habit][value="Walk outdoors"]').isVisible());
    await page.locator('.plan-editor summary').click();
    await page.goBack();
    await page.locator('#progress-qada').waitFor();
    await page.locator('[data-panel="fast-qada"] > summary').click();
    await page.locator('#fast-qada-year').fill('1447');
    await page.locator('form [data-faith-action="fast-missed"]').click();
    await page.locator('[data-faith-action="fast-missed"][data-year="1447"]').click();
    await page.locator('[data-faith-action="fast-qada"][data-year="1447"][data-value="1"]').click();
    const row = await page.evaluate(() => Istiqamah.ramadanService.fastingYears().find(r => r.year === 1447));
    assert.deepStrictEqual([row.missed, row.paid, row.remaining, row.fasted], [2,1,1,0]);
    assert([29,30].includes(row.length));

    await page.locator('#fast-qada-year').fill('1447');
    const save = page.locator('[data-fast-qada-form] [type=submit]');
    await save.click();
    assert.equal(await save.innerText(), 'Saved ✓');
    assert.equal(await page.locator('#toast').innerText(), 'Saved');
    await page.locator('#fast-qada-count').fill('3');
    assert.equal(await save.innerText(), 'Save');
    await back();
    await page.locator('#progress-qada').waitFor();
    assert.match(await page.locator('[data-panel="fast-qada"] > summary').innerText(), /1447 AH · 1 left · 0\/(29|30)/);

    // 6. Settings tab: all required sections
    await page.locator('.dock-pill [data-action="nav"][data-id="settings"]').click();
    await page.locator('#time-format-select').waitFor({ state: 'attached' });
    assert.strictEqual(await page.locator('[data-profile="language"] option').count(), 9, '9 languages');
    assert.strictEqual(await page.locator('#theme-select').count(), 1, 'theme select');
    assert.strictEqual(await page.locator('#sources').count(), 1, 'sources section');
    await page.locator("#toast.hide").waitFor({state:"attached"});
    await page.screenshot({ animations:'disabled', path: 'docs/screenshots/release-2.24.0/tab-settings.png' });

    for (const panel of ['personal','habits','ramadan','downloads']) {
      const detail = page.locator(`[data-panel="${panel}"]`);
      await detail.locator('> summary').click();
      await detail.locator('> section').waitFor();
      await back();
      await detail.locator('> section').waitFor({state:'hidden'});
    }
    await back();
    await page.locator(".navbtn.active[data-id=today]").waitFor();
    const issues = [];
    for (const [width, height] of [[360,800], [390,844], [1280,900]]) {
      await page.setViewportSize({ width, height });
      for (const lang of ['en','ar','ur','ml','hi','ta','bn','id','tr']) {
        for (const theme of ['dark','light']) {
          await page.evaluate(async ({lang,theme}) => {
            const {session} = await import('./js/session.js?v=2.46.0');
            const {loadTranslations} = await import('./js/i18n.js?v=2.46.0');
            session.lang = session.state.profile.language = lang;
            session.state.settings.theme = theme;
            await loadTranslations(lang);
          }, {lang,theme});
          for (const name of ['today','tools','dhikr','duas','progress','settings']) {
            const errors = await page.evaluate(async name => {
              const {session} = await import('./js/session.js?v=2.46.0');
              session.page = ['dhikr','duas'].includes(name) ? 'tools' : name;
              session.tool = name === 'tools' ? 'more' : name;
              Istiqamah.render();
              scrollTo(0,0);
              await document.fonts.ready;
              const errors = [];
              if (document.documentElement.scrollWidth > innerWidth) errors.push('page width');
              for (const el of document.querySelectorAll('.dock .navbtn span, .prayer-chip time, .category-tile, .week-bars, .day-rings, .hero-meta, .cardhead, .hero-top')) {
                const r = el.getBoundingClientRect();
                if (r.width && (r.left < -1 || r.right > innerWidth + 1 || el.scrollWidth > el.clientWidth + 2 || (el.matches('.navbtn span') && (r.width < 5 || r.width > el.parentElement.clientWidth)))) errors.push(el.className || el.parentElement.className);
              }
              return [...new Set(errors)];
            }, name);
            if (lang === 'ar' && theme === 'dark' && width === 390 && ['today','tools'].includes(name)) {
              await page.screenshot({ animations:'disabled', path: `docs/screenshots/release-2.24.0/tab-${name}-ar-dark.png` });
            }
            if (errors.length) issues.push([width,lang,theme,name,...errors]);
          }
        }
      }
    }
    assert.deepStrictEqual(issues, []);
    console.log('PASS 324 layout checks across six screens, three sizes, nine languages and both themes');
    console.log('PASS tabs: 4-tab architecture, Worship Bento, Progress Qada+intentions, Settings 12h/24h');
  } finally {
    await browser.close();
    server.kill();
  }
})();

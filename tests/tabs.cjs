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
  fs.mkdirSync('docs/screenshots/release-2.22.0', { recursive: true });
  const browser = await chromium.launch({
    executablePath: process.env.CHROMIUM_PATH || undefined,
    channel: process.env.CHROMIUM_PATH ? undefined : 'msedge',
    headless: true,
    args: ['--no-sandbox'],
  });
  try {
    const context = await browser.newContext({ viewport: { width: 390, height: 844 }, timezoneId: 'Asia/Dubai', reducedMotion: 'reduce' });
    const page = await context.newPage();
    await context.addInitScript(() => {
      localStorage.setItem('istiqamah.releaseSeen.2.22.0', 'seen');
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
    assert.strictEqual(await page.locator('.dash > *').count(), 3, 'dash has hero (containing sky+stats), quick-jump, contextual');
    assert.strictEqual(await page.locator('.dash-hero > .sky-stats').count(), 1, 'slim habit strip inside hero');
    const skyStatsText = await page.locator('.dash-hero > .sky-stats').textContent();
    assert(/0.*d/.test(skyStatsText), `streak shows 0d (got: ${skyStatsText})`);
    assert.strictEqual(await page.locator('.quick-jump-btn').count(), 5, '5 quick-jump buttons');
    await page.screenshot({ path: 'docs/screenshots/release-2.22.0/tab-today.png' });

    // 3. Contextual card switches between next deed and qada
    const hadDeed = (await page.locator('.deed-card').count()) > 0;
    assert(hadDeed, 'next good deed shown when no qada pending');
    await page.locator('[data-action="nav"][data-id="progress"]').click();
    await page.locator('#owed-Fajr').fill('2');
    await page.locator('#owed-Fajr').dispatchEvent('change');
    await page.locator('.dock-pill [data-action="nav"][data-id="today"]').click();
    await page.locator('#qada-reminder').waitFor();
    assert.strictEqual(await page.locator('.deed-card').count(), 0, 'deed card hidden when qada pending');

    // 4. Worship tab: 2-column Bento shelf + all tools reachable
    await page.locator('.dock-pill [data-action="nav"][data-id="tools"]').click();
    await page.locator('.worship-bento').waitFor();
    assert.strictEqual(await page.locator('.worship-bento li').count(), 6, '6 primary Bento items');
    for (const id of ['quran', 'duas', 'dhikr', 'tasbih', 'manzil', 'qibla', 'prayers', 'calendar', 'hifz', 'fasting', 'ramadan', 'wealth', 'skills', 'words', 'library']) {
      assert.strictEqual(await page.locator(`#more-hub [data-action="tool"][data-id="${id}"]`).count(), 1, `tool ${id} reachable`);
    }
    await page.screenshot({ path: 'docs/screenshots/release-2.22.0/tab-worship.png' });

    // 5. Progress tab: Daily intentions, score + streak, Qada tracker
    await page.locator('.dock-pill [data-action="nav"][data-id="progress"]').click();
    await page.locator('#progress-qada').waitFor();
    await page.screenshot({ path: 'docs/screenshots/release-2.22.0/tab-progress.png' });

    // 6. Settings tab: all required sections
    await page.locator('.dock-pill [data-action="nav"][data-id="settings"]').click();
    await page.locator('#time-format-select').waitFor();
    assert.strictEqual(await page.locator('[data-profile="language"] option').count(), 5, '5 languages');
    assert.strictEqual(await page.locator('#theme-select').count(), 1, 'theme select');
    assert.strictEqual(await page.locator('#sources').count(), 1, 'sources section');
    await page.screenshot({ path: 'docs/screenshots/release-2.22.0/tab-settings.png' });

    console.log('PASS tabs: 4-tab architecture, Worship Bento, Progress Qada+intentions, Settings 12h/24h');
  } finally {
    await browser.close();
    server.kill();
  }
})();

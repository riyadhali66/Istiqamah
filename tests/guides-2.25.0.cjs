'use strict';
const assert = require('node:assert/strict');
const { spawn } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');

const LANGS = ['en', 'ar', 'ur', 'ml', 'hi', 'ta', 'bn', 'id', 'tr'];
const FORBIDDEN_METADATA = [
  /wisdomislam\.org/i,
  /wisdom\s+global\s+islamic/i,
  /sayyidpalakkad/i,
  /sayyid1999/i,
  /scribd\.com/i,
  /slideshare\.net/i,
  /السيد\s+محمد\s+مصطفى/,
  /സയ്യിദ്\s+മുഹമ്മദ്\s+മുസ്ത്വഫ/,
  /المكتب\s+التعاوني/,
  /--- Slide \d+ ---/,
  /--- Page \d+ ---/,
  /\bISBN\b/i,
  /Bazmool/i,
  /Albani/i,
];

const port = 8795;
const url = `http://127.0.0.1:${port}`;
const server = spawn(process.platform === 'win32' ? 'python' : 'python3', ['-m', 'http.server', String(port), '--bind', '127.0.0.1'], { stdio: 'ignore' });

(async () => {
  // 1. Static verification: 9 UI i18n catalogs + 9 guide packs + zero book metadata leaks
  const enUi = JSON.parse(fs.readFileSync('js/i18n/en.json', 'utf8'));
  const enUiKeys = Object.keys(enUi).sort();
  for (const lang of LANGS) {
    const cat = JSON.parse(fs.readFileSync(`js/i18n/${lang}.json`, 'utf8'));
    assert.deepEqual(Object.keys(cat).sort(), enUiKeys, `UI catalog key parity failed for ${lang}`);
    assert(cat["What's new in 2.25.1"], `Missing 2.25.0 release note title in ${lang}`);
  }
  console.log('PASS 1: All 9 UI i18n catalogs have 100% key parity (' + enUiKeys.length + ' keys each)');

  const enGuide = JSON.parse(fs.readFileSync('data/guides/en.json', 'utf8'));
  const enGuideKeys = Object.keys(enGuide).sort();
  const dataFilesToScan = ['js/data/pray-guide.js', 'js/data/hajj-umrah.js'];
  for (const lang of LANGS) {
    const f = `data/guides/${lang}.json`;
    dataFilesToScan.push(f);
    const pack = JSON.parse(fs.readFileSync(f, 'utf8'));
    assert.deepEqual(Object.keys(pack).sort(), enGuideKeys, `Guide pack key parity failed for ${lang}`);
  }
  for (const f of dataFilesToScan) {
    const txt = fs.readFileSync(f, 'utf8');
    for (const rx of FORBIDDEN_METADATA) {
      assert(!rx.test(txt), `Forbidden book metadata matched ${rx} in ${f}`);
    }
  }
  console.log('PASS 2: All 9 guide packs have 100% key parity and ZERO book metadata leaks');

  for (let i = 0; i < 50; i++) {
    if (await fetch(url).then((r) => r.ok).catch(() => false)) break;
    await new Promise((r) => setTimeout(r, 100));
  }

  const shotsDir = path.resolve('docs/screenshots/release-2.25.0');
  fs.mkdirSync(shotsDir, { recursive: true });

  const browser = await chromium.launch({
    executablePath: process.env.CHROMIUM_PATH || undefined,
    channel: process.env.CHROMIUM_PATH ? undefined : 'msedge',
    headless: true,
    args: ['--no-sandbox'],
  });
  try {
    const context = await browser.newContext({ viewport: { width: 390, height: 844 }, timezoneId: 'Asia/Dubai', reducedMotion: 'reduce' });
    const page = await context.newPage();
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await context.addInitScript(() => localStorage.setItem('istiqamah.releaseSeen.2.25.1', 'seen'));
    await page.goto(url, { waitUntil: 'networkidle' });
    await page.waitForFunction(() => !!window.Istiqamah);
    await page.locator('[data-action="skip-wizard"]').click();
    await page.locator('[data-action="finish-wizard"]').click();
    await page.evaluate(() => {
      Object.assign(Istiqamah.state.profile, { name: 'Riyadh', city: 'Dubai', lat: 25.2048, lon: 55.2708, tz: 'Asia/Dubai' });
      Istiqamah.storage.save();
      Istiqamah.render();
    });

    // 3. Home Features carousel includes pray-guide & hajj-umrah
    const homeFeatures = await page.locator('.quick-jump-btn').evaluateAll((els) => els.map((e) => e.dataset.feature));
    assert(homeFeatures.includes('pray-guide'), 'Home carousel includes How to Pray');
    assert(homeFeatures.includes('hajj-umrah'), 'Home carousel includes Hajj & Umrah');
    console.log('PASS 3: Home 3D carousel includes How to Pray and Hajj & Umrah');

    // 4. Worship tab: 3D tactile icon badges on EVERY card + new cards
    await page.locator('.dock-pill [data-action="nav"][data-id="tools"]').click();
    await page.locator('.worship-bento').waitFor();
    assert.equal(await page.locator('.worship-bento li').count(), 8, '8 primary Worship Bento items');
    const badgeStyles = await page.locator('#more-hub .tool-icon').evaluateAll((els) =>
      els.map((e) => {
        const cs = getComputedStyle(e);
        return { bg: cs.backgroundImage, shadow: cs.boxShadow };
      })
    );
    assert(badgeStyles.length >= 11, 'All Worship cards have icon badges');
    assert(badgeStyles.every((s) => s.bg.includes('linear-gradient') && s.shadow.includes('inset')), 'Every Worship card uses 3D tactile emerald badge');
    await page.screenshot({ animations: 'disabled', path: path.join(shotsDir, 'worship-3d.png') });
    console.log('PASS 4: Worship tab 3D tactile badges verified across all ' + badgeStyles.length + ' cards');

    // 5. How to Pray view: Wudu, Salah, Supplications, SVG load, checklist, Back nav
    await page.locator('.worship-bento [data-id="pray-guide"]').click();
    await page.locator('#pray-guide-view').waitFor();
    await page.waitForFunction(() => [...document.querySelectorAll('#pray-guide-view img')].every((img) => img.complete && img.naturalWidth > 0));
    const wuduText = await page.locator('#pray-guide-view').innerText();
    for (const rx of FORBIDDEN_METADATA) assert(!rx.test(wuduText), `Metadata leaked in Wudu UI: ${rx}`);
    await page.locator('[data-guide-check="wudu-1"]').click();
    assert.equal(await page.locator('[data-guide-check="wudu-1"]').getAttribute('aria-pressed'), 'true');
    await page.screenshot({ animations: 'disabled', path: path.join(shotsDir, 'how-to-pray-wudu.png') });

    await page.locator('[data-guide-tab="pray"][data-value="salah"]').click();
    await page.locator('#fard-rakah-summary').waitFor();
    await page.waitForFunction(() => [...document.querySelectorAll('#pray-guide-view img')].every((img) => img.complete && img.naturalWidth > 0));
    await page.screenshot({ animations: 'disabled', path: path.join(shotsDir, 'how-to-pray-salah.png') });

    await page.locator('[data-guide-tab="pray"][data-value="duas"]').click();
    assert.equal(await page.locator('#pray-guide-view .guide-dua-card').count(), 10);

    // Dark mode check on How to Pray
    await page.evaluate(() => { Istiqamah.state.settings.theme = 'dark'; Istiqamah.render(); });
    await page.locator('[data-guide-tab="pray"][data-value="salah"]').click();
    await page.screenshot({ animations: 'disabled', path: path.join(shotsDir, 'how-to-pray-dark.png') });
    await page.evaluate(() => { Istiqamah.state.settings.theme = 'light'; Istiqamah.render(); });
    console.log('PASS 5: How to Pray tabs, SVGs, checklist, and dark mode verified');

    // 6. Hajj & Umrah view: Umrah, Hajj day-by-day, Supplications, SVG load, zero metadata
    await page.locator('.dock-pill [data-action="nav"][data-id="tools"]').click();
    await page.locator('.worship-bento [data-id="hajj-umrah"]').click();
    await page.locator('#hajj-umrah-view').waitFor();
    await page.waitForFunction(() => [...document.querySelectorAll('#hajj-umrah-view img')].every((img) => img.complete && img.naturalWidth > 0));
    const umrahText = await page.locator('#hajj-umrah-view').innerText();
    for (const rx of FORBIDDEN_METADATA) assert(!rx.test(umrahText), `Metadata leaked in Umrah UI: ${rx}`);
    await page.screenshot({ animations: 'disabled', path: path.join(shotsDir, 'hajj-umrah.png') });

    await page.locator('[data-guide-tab="hajj"][data-value="hajj"]').click();
    assert.equal(await page.locator('#hajj-umrah-view .guide-step').count(), 6);
    await page.locator('[data-guide-tab="hajj"][data-value="duas"]').click();
    assert.equal(await page.locator('#hajj-umrah-view .guide-dua-card').count(), 8);
    console.log('PASS 6: Hajj & Umrah tabs, SVGs, and sanitized content verified');

    // 7. Settings compact single-line drill-down rows + Back navigation + 9 languages
    await page.locator('.dock-pill [data-action="nav"][data-id="settings"]').click();
    await page.locator('.settings-groups').waitFor();
    assert.equal(await page.locator('.settings-groups details[data-panel]').count(), 13, '13 compact Settings drill-down rows');
    assert.equal(await page.locator('[data-profile="language"] option').count(), 9, '9 languages in Settings picker');
    const rowHeights = await page.locator('.settings-groups details[data-panel] > summary').evaluateAll((els) => els.map((e) => e.getBoundingClientRect().height));
    assert(rowHeights.every((h) => h >= 44 && h <= 64), `Compact single-line Settings row heights: ${rowHeights.join(',')}`);
    await page.screenshot({ animations: 'disabled', path: path.join(shotsDir, 'settings-compact.png') });

    // Open a detail panel and verify Back returns to compact list
    await page.locator('[data-panel="language"] > summary').click();
    await page.locator('#language-settings').waitFor();
    await page.evaluate(() => history.back());
    await page.locator('[data-panel="language"]:not([open])').waitFor();
    console.log('PASS 7: Compact Settings rows (13), 9-language picker, and Back navigation verified');

    // 8. Check Author's Note card on Today & Settings -> About & Credits across all 9 languages (zero personal identity leaks)
    const IDENTITY_LEAKS = [/\briyadh\b/i, /\briyadhali/i];
    const P1_KEY = "Alhamdulillah, I am deeply grateful and happy to be a Muslim by the grace of Allah. I hold an indescribable gratitude and respect for my parents who taught me, my teachers (Ustads), and the scholars sharing beneficial knowledge on YouTube. Even though I was born a Muslim, my life was filled with many inconsistencies and struggles—which led me to wish for a tool like this to help bring positive change and discipline into my daily life. What I originally built for my own personal need, I am now sharing in the hope that it benefits everyone.";
    for (const lang of LANGS) {
      const cat = JSON.parse(fs.readFileSync(`js/i18n/${lang}.json`, 'utf8'));
      const noteText = [cat["Author's Note"], cat[P1_KEY], cat["Send Correction or Suggestion ✉"]].join('\n');
      assert(noteText.length > 200, `Author's Note text present in ${lang}`);
      for (const rx of IDENTITY_LEAKS) assert(!rx.test(noteText), `Personal identity leaked in ${lang} Author's Note`);
    }
    await page.locator('.dock-pill [data-action="nav"][data-id="today"]').click();
    await page.locator('#authors-note-home').waitFor();
    const homeNoteBtn = page.locator('#authors-note-home a.authors-note-btn');
    assert.match(await homeNoteBtn.getAttribute('href'), /^mailto:contact@istiqamah\.app\?/);
    assert((await homeNoteBtn.boundingBox()).height >= 44, 'Author Note contact button >= 44px');
    const homeNoteText = await page.locator('#authors-note-home').innerText();
    assert(homeNoteText.includes('Alhamdulillah, I am deeply grateful'), 'Full English Author Note rendered');
    for (const rx of IDENTITY_LEAKS) assert(!rx.test(homeNoteText), 'No personal identity in Home Author Note');
    const shots251 = path.resolve('docs/screenshots/release-2.25.1');
    fs.mkdirSync(shots251, { recursive: true });
    await page.locator('#authors-note-home').scrollIntoViewIfNeeded();
    await page.screenshot({ animations: 'disabled', path: path.join(shots251, 'authors-note-home.png') });

    await page.locator('.dock-pill [data-action="nav"][data-id="settings"]').click();
    await page.locator('[data-panel="about"] > summary').click();
    await page.locator('#authors-note-about').waitFor();
    assert.match(await page.locator('#authors-note-about a.authors-note-btn').getAttribute('href'), /^mailto:contact@istiqamah\.app\?/);

    // 9. Check all 9 languages render without horizontal overflow on Today (with Author's Note) and How to Pray
    for (const lang of LANGS) {
      await page.evaluate(async (l) => {
        const { session } = await import('./js/session.js?v=2.25.1');
        const { loadTranslations } = await import('./js/i18n.js?v=2.25.1');
        session.lang = session.state.profile.language = l;
        session.state.settings.theme = l === 'ar' ? 'dark' : 'light';
        await loadTranslations(l);
        session.page = 'today';
        Istiqamah.render();
      }, lang);
      await page.waitForTimeout(80);
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false, `Horizontal overflow in ${lang} on Today`);
      if (lang === 'ar') {
        assert((await page.locator('#authors-note-home').innerText()).includes('الحمد لله'), 'Arabic Author Note rendered');
        await page.locator('#authors-note-home').scrollIntoViewIfNeeded();
        await page.screenshot({ animations: 'disabled', path: path.join(shots251, 'authors-note-home-ar-dark.png') });
      }
      await page.evaluate(() => {
        Istiqamah.state.settings.theme = 'light';
        Istiqamah.render();
      });
      await page.evaluate(async () => {
        const { session } = await import('./js/session.js?v=2.25.1');
        session.page = 'tools';
        session.tool = 'pray-guide';
        Istiqamah.render();
      });
      await page.waitForTimeout(60);
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false, `Horizontal overflow in ${lang} on How to Pray`);
    }
    assert.deepEqual(errors, [], `Runtime errors: ${errors.join('; ')}`);
    console.log('PASS 8: Author Note card (Home & Settings), zero identity leaks, and all 9 languages verified at 390px');
  } finally {
    await browser.close();
    server.kill();
  }
})();

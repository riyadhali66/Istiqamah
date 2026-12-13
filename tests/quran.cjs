'use strict';
// 2.21.0: the offline Quran — data integrity (Tanzil verbatim with its notice, King Fahd parity,
// Pickthall English), offline cache, i18n parity, and the reader in the browser.
const assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path'), crypto = require('node:crypto');
const { chromium } = require('playwright'), { spawn } = require('node:child_process');
const base = 'http://127.0.0.1:8788', server = spawn('python3', ['-m', 'http.server', '8788', '--bind', '127.0.0.1'], { stdio: 'ignore' });
const shots = path.resolve('docs/screenshots/release-2.21.1');
const json = (f) => JSON.parse(fs.readFileSync(f, 'utf8'));
const sha = (f) => crypto.createHash('sha256').update(fs.readFileSync(f)).digest('hex');
let browser, n = 0;
const check = async (name, fn) => { await fn(); console.log(`PASS Quran ${++n}: ${name}`); };

(async () => {
  const { surahs } = json('data/quran/surahs.json'), { juzs } = json('data/quran/juzs.json');
  const U = json('data/quran/quran-uthmani.json'), E = json('data/quran/quran-en.json');
  const tanzilFile = fs.readFileSync('tests/fixtures/tanzil-uthmani.txt', 'utf8');
  const tanzil = new Map(tanzilFile.split(/\r?\n/).filter((l) => /^\d+\|\d+\|/.test(l)).map((l) => { const [s, a, ...x] = l.split('|'); return [`${s}:${a}`, x.join('|')]; }));
  const kfgqpc = json('tests/fixtures/quran-kfgqpc-hafs.json').quran;

  await check('114 surahs, 30 juz, 6,236 ayahs; per-surah counts match the metadata (Al-Fatihah 7, Al-Baqarah 286)', async () => {
    assert.equal(surahs.length, 114); assert.equal(juzs.length, 30);
    assert.equal(U.text.flat().length, 6236); assert.equal(E.text.flat().length, 6236);
    surahs.forEach((s, i) => { assert.equal(U.text[i].length, s.ayas, `surah ${i + 1}`); assert.equal(E.text[i].length, s.ayas, `surah ${i + 1} en`); });
    assert.equal(U.text[0].length, 7); assert.equal(U.text[1].length, 286);
    assert.deepEqual([juzs[0].sura, juzs[0].aya, juzs[29].sura, juzs[29].aya], [1, 1, 78, 1]);
  });

  await check('Arabic is Tanzil verbatim: fixture hash pinned, copyright block kept, only the export Basmala prefix removed', async () => {
    assert.equal(sha('tests/fixtures/tanzil-uthmani.txt'), 'bf4f57b968d03f4131c070b1e285da9be0e0a108a21c910e872801ca273312c8');
    assert.match(U.notice, /PLEASE DO NOT REMOVE OR CHANGE THIS COPYRIGHT BLOCK/); assert.match(U.notice, /Tanzil Quran Text \(Uthmani, Version 1\.1\)/);
    assert.match(U.notice, /CHANGING IT IS NOT ALLOWED/); assert.equal(U.basmala, tanzil.get('1:1'));
    let prefixed = 0;
    surahs.forEach((s, i) => U.text[i].forEach((ayah, j) => {
      const raw = tanzil.get(`${i + 1}:${j + 1}`);
      if (j === 0 && i !== 0 && i !== 8) { assert(raw.endsWith(' ' + ayah) && raw.length > ayah.length, `${i + 1}:1`); const pre = raw.slice(0, raw.length - ayah.length - 1); assert(pre === U.basmala || pre === U.basmala[0] + '\u0651' + U.basmala.slice(1), `${i + 1}:1 prefix`); prefixed++; }
      else assert.equal(ayah, raw, `${i + 1}:${j + 1}`);
    }));
    assert.equal(prefixed, 112);
    assert.equal(U.text[1][0], 'الٓمٓ'); // 2:1 is the muqatta'at alone, not the Basmala
    assert(!U.text[8][0].includes(U.basmala), 'At-Tawbah opens without a Basmala');
  });

  await check('every ayah has the same letters, word for word, as the King Fahd Complex Hafs text (quran-api pinned)', async () => {
    // The two publishers encode marks differently (sukun shapes, hamza seats, pause signs, open tanween);
    // compare the letters themselves: drop marks, unify hamza seats, ignore spacing around open tanween.
    const letters = (s) => [...s.normalize('NFC')].filter((c) => !/\p{Mn}|\p{Cf}/u.test(c) && !'ـ۞۩ۥۦ'.includes(c))
      .map((c) => ({ 'أ': 'ا', 'إ': 'ا', 'آ': 'ا', 'ٱ': 'ا', 'ؤ': 'و', 'ئ': 'ي', 'ى': 'ي' })[c] ?? c).filter((c) => c !== 'ء').join('').replace(/\s+/g, '');
    assert.equal(kfgqpc.length, 6236);
    const bad = kfgqpc.filter((v) => letters(U.text[v.chapter - 1][v.verse - 1]) !== letters(v.text));
    assert.deepEqual(bad.map((v) => `${v.chapter}:${v.verse}`), []);
  });

  await check('English is Pickthall (public domain), identical to the Manzil verses; no restricted translation bundled', async () => {
    assert.match(E.source, /Pickthall/); assert.match(E.source, /93e6f64925ae76273520d636fcaaf061129f2316/);
    for (const v of json('data/manzil.json').verses) assert.equal(E.text[v.s - 1][v.a - 1], v.en, `${v.s}:${v.a}`);
    assert(!fs.existsSync('tests/fixtures/en-abdelhaleem.json'));
    assert.doesNotMatch(fs.readFileSync('tools/build-quran-data.mjs', 'utf8'), /abdelhaleem|sahih/i);
  });

  await check('offline: cache v2-21-0 holds the reader and all four data files; hashes recorded; sources credited', async () => {
    const sw = fs.readFileSync('sw.js', 'utf8'), assets = fs.readFileSync('ASSET-SHA256.txt', 'utf8'), notes = fs.readFileSync('SOURCE-NOTICES.md', 'utf8');
    assert.match(sw, /istiqamah-v2-22-0/);
    for (const f of ['surahs.json', 'juzs.json', 'quran-uthmani.json', 'quran-en.json']) {
      assert(sw.includes(`./data/quran/${f}`), f); assert(assets.includes(`${sha(`data/quran/${f}`)}  data/quran/${f}`), `hash ${f}`);
    }
    assert(sw.includes('./js/ui/quran.js'));
    assert.match(notes, /tanzil\.net/); assert.match(notes, /data\/quran\/quran-en\.json/);
  });

  await check('all 5 languages share identical keys, including the Quran words', async () => {
    const keys = (l) => Object.keys(json(`js/i18n/${l}.json`)).sort();
    for (const l of ['ar', 'ur', 'ml', 'hi']) assert.deepEqual(keys(l), keys('en'), l);
    for (const k of ['Quran', 'Continue Reading', 'Surahs', 'Juz', 'Bookmarks', 'Mark as Read', 'Arabic text', 'English translation', "What's new in 2.21.0"]) assert(keys('en').includes(k), k);
  });

  for (let i = 0; i < 50; i++) { try { if ((await fetch(base)).ok) break; } catch {} await new Promise((r) => setTimeout(r, 100)); }
  browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined, headless: true, args: ['--no-sandbox'] });
  fs.mkdirSync(shots, { recursive: true });
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, timezoneId: 'Asia/Dubai' });
  await context.route((u) => !u.href.startsWith('http://127.0.0.1'), (r) => r.abort());
  await context.addInitScript(() => localStorage.setItem('istiqamah.releaseSeen.2.22.0', 'seen'));
  const page = await context.newPage(), errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(base); await page.waitForFunction(() => !!window.Istiqamah);
  await page.locator('[data-action="skip-wizard"]').click(); await page.locator('[data-action="finish-wizard"]').click();
  const skip = page.locator('[data-action="ramadan-setup-skip"]'); if (await skip.isVisible()) await skip.click();
  const { navClick } = require('./nav-helper.cjs');
  await navClick(page, 'tools'); await page.locator('[data-action="tool"][data-id="quran"]').click();
  await page.locator('.quran-surah-card').first().waitFor();

  await check('reader index: 114 surahs, search by number / name / Arabic, Juz tab, credit line', async () => {
    assert.equal(await page.locator('.quran-surah-card').count(), 114);
    await page.locator('#quran-search').fill('36'); await page.waitForFunction(() => document.querySelectorAll('.quran-surah-card').length === 1);
    assert.match(await page.locator('.quran-surah-card').innerText(), /Yaseen/);
    await page.locator('#quran-search').fill('kahf'); await page.waitForFunction(() => document.querySelectorAll('.quran-surah-card').length === 1);
    await page.locator('#quran-search').fill(''); await page.waitForFunction(() => document.querySelectorAll('.quran-surah-card').length === 114);
    await page.locator('[data-quran="tab"][data-tab="juz"]').click(); await page.waitForFunction(() => document.querySelectorAll('.quran-surah-card').length === 30);
    await page.locator('[data-quran="tab"][data-tab="surahs"]').click();
    assert.match(await page.locator('.quran-credit').innerText(), /Tanzil Quran Text \(Uthmani 1\.1\).*Pickthall/);
    assert.equal(await page.locator('.quran-credit a').getAttribute('href'), 'https://tanzil.net');
    await page.screenshot({ path: path.join(shots, 'quran-index.png') });
  });

  await check('Al-Baqarah: Basmala header once, ayah 1 is الٓمٓ, 286 ayahs with markers and Pickthall English', async () => {
    await page.locator('.quran-surah-card[data-s="2"]').click(); await page.locator('#qa-2-1').waitFor();
    assert.equal(await page.locator('.quran-bismillah').count(), 1);
    assert.equal(await page.locator('.quran-bismillah').innerText(), U.basmala);
    assert.equal(await page.locator('.quran-ayah').count(), 286);
    const first = await page.locator('#qa-2-1 .quran-ar-text').innerText();
    assert(first.startsWith('الٓمٓ') && !first.includes(U.basmala), first);
    assert.match(await page.locator('#qa-2-1 .quran-ayah-end').innerText(), /١/);
    assert.equal(await page.locator('#qa-2-1 .quran-ar-text').getAttribute('dir'), 'rtl');
    assert.equal(await page.locator('#qa-2-2 .quran-en-text').innerText(), `2. ${E.text[1][1]}`);
    await page.screenshot({ path: path.join(shots, 'quran-reader.png') });
  });

  await check('font size, translation switch, bookmark and mark-as-read persist on this device', async () => {
    const before = parseFloat(await page.locator('#qa-2-1 .quran-ar-text').evaluate((e) => getComputedStyle(e).fontSize));
    await page.locator('[data-quran="size"][data-v="2"]').click();
    await page.waitForFunction((b) => parseFloat(getComputedStyle(document.querySelector('#qa-2-1 .quran-ar-text')).fontSize) > b, before);
    await page.locator('[data-quran="tr"]').click(); await page.waitForFunction(() => !document.querySelector('.quran-en-text'));
    await page.locator('[data-quran="tr"]').click(); await page.waitForFunction(() => !!document.querySelector('.quran-en-text'));
    await page.locator('#qa-2-5 [data-quran="bm"]').click();
    await page.locator('#qa-2-7 [data-quran="last"]').click();
    const st = await page.evaluate(() => ({ bm: JSON.parse(localStorage.getItem('istiqamah.quranBookmarks')), last: JSON.parse(localStorage.getItem('istiqamah.quranLast')), size: localStorage.getItem('istiqamah.quranSize'), daily: JSON.parse(localStorage.getItem('istiqamah.quranDaily')) }));
    assert.deepEqual(st.bm, ['2:5']); assert.deepEqual(st.last, { s: 2, a: 7 }); assert.equal(st.size, '30'); assert.equal(st.daily.count, 1);
  });

  await check('At-Tawbah has no Basmala header; Al-Fatihah has none either (it is ayah 1); next / previous surah', async () => {
    await page.locator('.quran-nav-bottom [data-quran="open"][data-s="3"]').click(); await page.locator('#qa-3-200').waitFor();
    await page.locator('.quran-nav-bottom [data-quran="open"][data-s="2"]').click(); await page.locator('#qa-2-286').waitFor();
    await page.locator('[data-quran="back"]').click();
    await page.locator('.quran-surah-card[data-s="9"]').click(); await page.locator('#qa-9-1').waitFor();
    assert.equal(await page.locator('.quran-bismillah').count(), 0);
    await page.locator('[data-quran="back"]').click(); await page.locator('.quran-surah-card[data-s="1"]').click(); await page.locator('#qa-1-7').waitFor();
    assert.equal(await page.locator('.quran-bismillah').count(), 0); assert.equal(await page.locator('.quran-ayah').count(), 7);
  });

  await check('works offline after the first visit', async () => {
    await page.evaluate(async () => { await navigator.serviceWorker.ready; });
    await page.reload(); await page.waitForFunction(() => !!navigator.serviceWorker.controller && !!window.Istiqamah);
    await context.setOffline(true);
    await page.reload(); await page.waitForFunction(() => !!window.Istiqamah);
    await navClick(page, 'tools'); await page.locator('[data-action="tool"][data-id="quran"]').click();
    await page.locator('.quran-surah-card[data-s="114"]').click(); await page.locator('#qa-114-6').waitFor();
    await context.setOffline(false);
    assert.deepEqual(errors, []);
  });

  console.log(`Quran: ${n} checks passed.`);
})().catch((e) => { console.error(e); process.exitCode = 1; }).finally(async () => { await browser?.close(); server.kill(); });

'use strict';
const { navClick } = require('./nav-helper.cjs');
// 2.8.0: Feeling check-in, dua/adhkar search, translation toggle, read aloud.
const { chromium } = require('playwright'), assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path'), { spawn } = require('node:child_process');
const base = 'http://127.0.0.1:8775', server = spawn('python3', ['-m', 'http.server', '8775', '--bind', '127.0.0.1'], { stdio: 'ignore' });
const shots = path.resolve('docs/screenshots/release-2.21.1');
let browser, n = 0;
const check = async (name, fn) => { await fn(); console.log(`PASS Feeling ${++n}: ${name}`); };

(async () => {
  const fm = await import(require('node:url').pathToFileURL(path.resolve('js/feeling-model.js')).href);
  const sm = await import(require('node:url').pathToFileURL(path.resolve('js/dua-search.js')).href);
  const data = await import(require('node:url').pathToFileURL(path.resolve('js/adhkar-data.js')).href);
  const quran = JSON.parse(fs.readFileSync('data/quran.json', 'utf8'));

  await check('model: every suggested verse and dhikr exists in the bundled licensed data', async () => {
    const { verses, dhikr } = fm.allRefs();
    for (const ref of verses) assert.equal(fm.versesFor([ref], quran).length, 1, ref);
    for (const id of dhikr) assert(data.byId.has(id), id);
    assert(!/[؀-ۿ]/.test(fs.readFileSync('js/feeling-model.js', 'utf8')), 'no Arabic text is written in the model');
  });

  await check('model: emotion and reason pick the guidance; light feelings ignore the reason', async () => {
    assert.deepEqual(fm.guidanceFor('overwhelmed', null), { emotion: 'overwhelmed', reason: null, verse: ['94:5', '94:6'], dhikr: 'seen-morning-22' });
    assert.deepEqual(fm.guidanceFor('anxious', 'finances').verse, ['65:3']);
    assert.equal(fm.guidanceFor('anxious', 'finances').dhikr, 'azkar-5a0feb3546279c367a2f');
    assert.deepEqual(fm.guidanceFor('anxious', 'family').verse, ['13:28']);
    assert.deepEqual(fm.guidanceFor('grateful', 'finances').verse, ['14:7']);
    assert.equal(fm.refLabel(['94:5', '94:6']), '94:5–6');
    assert.equal(fm.guidanceFor('nope'), null);
  });

  await check('model: saved check-ins are validated strictly', async () => {
    const ok = { emotion: 'sad', intensity: 40, reason: 'work', note: 'deadline', at: '2026-12-09T10:00:00.000Z' };
    assert(fm.validFeeling(ok));
    assert(fm.validFeeling({ ...ok, reason: null, note: null }));
    for (const bad of [{ ...ok, intensity: 101 }, { ...ok, intensity: 4.5 }, { ...ok, emotion: 'x' }, { ...ok, reason: 'x' }, { ...ok, note: 'x'.repeat(141) }, { ...ok, at: 'soon' }, { ...ok, extra: 1 }]) assert(!fm.validFeeling(bad), JSON.stringify(bad));
  });

  await check('search model: English, keywords, and Arabic with or without harakat', async () => {
    const ids = (q) => sm.search(data.entries, q).map((e) => e.id);
    assert(ids('debt').includes('azkar-5a0feb3546279c367a2f'));
    assert(ids('anxiety').includes('seen-morning-22'));
    assert(ids('forgiveness').includes('seen-morning-33'));
    assert.equal(data.byId.get(ids('sleep')[0]).category, 'sleep', 'situation matches come first');
    assert(ids('حسبي الله').includes('seen-morning-17'), 'without harakat');
    assert(ids('حَسْبِيَ اللَّهُ').includes('seen-morning-17'), 'with harakat');
    assert(ids('استغفر الله').includes('seen-morning-33'));
    assert.equal(sm.normalize('أَعُوذُ بِاللَّهِ'), 'اعوذ بالله');
    assert.deepEqual(ids('qqqzzz'), []);
  });

  await check('i18n: identical keys in all five languages', async () => {
    const files = ['en', 'ar', 'ur', 'ml', 'hi'].map((l) => JSON.parse(fs.readFileSync(`js/i18n/${l}.json`, 'utf8')));
    const keys = JSON.stringify(Object.keys(files[0]).sort());
    for (const f of files) assert.equal(JSON.stringify(Object.keys(f).sort()), keys);
    for (const e of fm.EMOTIONS) assert(files.every((f) => f[e.label]), e.label);
    for (const r of fm.REASONS) assert(files.every((f) => f[r.label]), r.label);
  });

  // ---------- Browser ----------
  for (let i = 0; i < 50; i++) { try { if ((await fetch(base)).ok) break; } catch {} await new Promise((r) => setTimeout(r, 100)); }
  browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined, headless: true, args: ['--no-sandbox'] });
  fs.mkdirSync(shots, { recursive: true });
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, timezoneId: 'Asia/Dubai' });
  await context.route((u) => !u.href.startsWith('http://127.0.0.1'), (r) => r.abort());
  await context.addInitScript(() => {
    // These checks search the full Hisn al-Muslim list; the At-Tarefe default has its own suite (prayers.cjs).
    if (!localStorage.getItem('istiqamah.adhkarSet')) localStorage.setItem('istiqamah.adhkarSet', 'full');
    localStorage.setItem('istiqamah.releaseSeen.2.32.0', 'seen');
    window.__tts = [];
    const fake = { getVoices: () => [{ lang: 'ar-SA', name: 'Test Arabic' }], speak(u) { window.__tts.push(['speak', u.text, u.lang]); fake.last = u; }, cancel() { window.__tts.push(['cancel']); }, addEventListener() {} };
    Object.defineProperty(window, 'speechSynthesis', { value: fake, configurable: true });
    window.SpeechSynthesisUtterance = class { constructor(text) { this.text = text; } };
  });
  const page = await context.newPage(), errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(base); await page.waitForFunction(() => !!window.Istiqamah);
  await page.locator('[data-draft="name"]').fill('Feeling Test');
  await page.locator('[data-draft="city"]').fill('Dubai'); await page.locator('[data-draft="city"]').blur();
  for (let i = 0; i < 3; i++) await page.locator('[data-action="wizard-next"]').click();
  await page.locator('[data-action="finish-wizard"]').click();
  const skip = async () => { if (await page.locator('[data-action="ramadan-setup-skip"]').isVisible()) await page.locator('[data-action="ramadan-setup-skip"]').click(); };
  const nav = async (id) => { await skip(); await navClick(page, id); };
  const feeling = () => page.evaluate(() => Istiqamah.getDay(Istiqamah.today()).feeling || null);
  const modal = page.locator('#modal');

  await check('dashboard: Feeling card opens step 1 with emotions and a live percentage', async () => {
    await nav('progress');
    assert(await page.locator('#feeling-card').isVisible());
    await page.locator('[data-feeling="open"]').click();
    assert(await modal.isVisible());
    assert.equal(await page.locator('[data-feeling="emotion"]').count(), 7);
    assert(await page.locator('[data-feeling="next"]').isDisabled());
    await page.locator('[data-feeling="emotion"][data-id="anxious"]').click();
    assert.equal(await page.locator('[data-feeling="emotion"][data-id="anxious"]').getAttribute('aria-checked'), 'true');
    await page.locator('#feeling-intensity').fill('70');
    assert.equal((await page.locator('#feeling-pct').innerText()).trim(), '70%');
    await page.screenshot({ path: path.join(shots, 'feeling-step1-en.png') });
    await page.locator('[data-feeling="next"]').click();
  });

  await check('step 2 → 3: reason Finances gives Surah At-Talaq 65:3 and the debt dua; saved first', async () => {
    assert.match(await modal.innerText(), /What is the reason\?/);
    await page.locator('[data-feeling="reason"][data-id="finances"]').click();
    await page.locator('#feeling-note').fill('rent this month');
    await page.locator('[data-feeling="save"]').click();
    const f = await feeling();
    assert.equal(f.emotion, 'anxious'); assert.equal(f.intensity, 70); assert.equal(f.reason, 'finances'); assert.equal(f.note, 'rent this month'); assert(Date.parse(f.at));
    const raw = JSON.parse(await page.evaluate(() => localStorage.getItem('istiqamah.v1')));
    assert.equal(raw.days[await page.evaluate(() => Istiqamah.today())].feeling.intensity, 70);
    const verse = await page.evaluate(() => window.SOURCE_DATA.quran.find((q) => q.chapter === 65 && q.verse === 3));
    assert.equal(await page.locator('.guide-verse .quote').innerText(), verse.ar);
    assert.equal(await page.locator('.guide-verse .tr').innerText(), verse.en);
    assert.match(await page.locator('.guide-verse .source').innerText(), /65:3/);
    const dua = await page.evaluate(() => Istiqamah.adhkarLibrary.resolve('azkar-5a0feb3546279c367a2f').text);
    assert.equal(await page.locator('.guide-dhikr .quote').innerText(), dua);
    await page.screenshot({ path: path.join(shots, 'feeling-guidance-en.png') });
  });

  await check('Start dhikr opens the full-screen counter for the suggested dhikr', async () => {
    await page.locator('[data-feeling="start"]').click();
    await page.waitForFunction(() => document.querySelector('#dhikr').open);
    assert.equal(await page.locator('#dhikr').getAttribute('data-theme'), 'rizq');
    assert(!(await modal.isVisible()));
    await page.locator('[data-dhikr="close"]').click();
  });

  await check('dashboard card shows today\'s feeling and percentage', async () => {
    await page.waitForFunction(() => /70%/.test(document.querySelector('#feeling-card')?.innerText || ''));
    assert.match(await page.locator('#feeling-card').innerText(), /Anxious \/ Stressed\s+70%/);
    assert.equal(await page.locator('#feeling-card .feeling-bar span').evaluate((s) => s.style.width), '70%');
  });

  await check('Skip: no reason; gratitude gets Ibrahim 14:7 and its dhikr; high heavy feelings get a care note', async () => {
    await page.locator('[data-feeling="open"]').click();
    await page.locator('[data-feeling="emotion"][data-id="grateful"]').click();
    await page.locator('#feeling-intensity').fill('90');
    await page.locator('[data-feeling="next"]').click();
    await page.locator('[data-feeling="reason"][data-id="work"]').click();
    await page.locator('[data-feeling="skip"]').click();
    const f = await feeling(); assert.equal(f.emotion, 'grateful'); assert.equal(f.reason, null); assert.equal(f.note, null);
    assert.match(await page.locator('.guide-verse .source').innerText(), /14:7/);
    assert.equal(await page.locator('.guide-dhikr [data-speak]').getAttribute('data-speak'), 'seen-morning-34');
    assert.equal(await page.locator('.feeling-care').count(), 0);
    await page.locator('[data-feeling="done"]').click();
    await page.locator('[data-feeling="open"]').click();
    await page.locator('[data-feeling="emotion"][data-id="sad"]').click();
    await page.locator('#feeling-intensity').fill('85');
    await page.locator('[data-feeling="next"]').click(); await page.locator('[data-feeling="skip"]').click();
    assert.equal(await page.locator('.feeling-care').count(), 1);
    assert.match(await page.locator('.guide-verse .source').innerText(), /2:286/);
  });

  await check('play: verse recitation needs the network and never falls back to a synthetic voice', async () => {
    const before = (await page.evaluate(() => window.__tts)).filter((x) => x[0] === 'speak').length;
    await page.locator('.guide-verse [data-speak]').click();
    await page.waitForFunction(() => !document.querySelector('.guide-verse [data-speak]').classList.contains('playing'));
    assert.match(await page.locator('#toast').innerText(), /internet/);
    assert.equal((await page.evaluate(() => window.__tts)).filter((x) => x[0] === 'speak').length, before);
  });

  await check('play/pause: dua reads aloud in Arabic, shows a playing state, pauses, and stops on close', async () => {
    const btn = page.locator('.guide-dhikr [data-speak]');
    await btn.click();
    assert.equal(await btn.getAttribute('aria-pressed'), 'true'); assert.match(await btn.getAttribute('class'), /playing/);
    const last = (await page.evaluate(() => window.__tts)).at(-1);
    assert.equal(last[0], 'speak'); assert.equal(last[2], 'ar-SA'); assert(!/[()]/.test(last[1]));
    await btn.click();
    assert.equal(await btn.getAttribute('aria-pressed'), 'false');
    assert.equal((await page.evaluate(() => window.__tts)).at(-1)[0], 'cancel');
    await btn.click();
    await page.locator('[data-action="close-modal"]').click();
    await page.waitForFunction(() => window.__tts.at(-1)[0] === 'cancel');
  });

  await check('search (Duas): live results, Arabic without harakat, empty state and clear', async () => {
    await nav('tools'); await page.locator('[data-action="tool"][data-id="duas"]').click();
    const input = page.locator('#search-duas');
    await input.fill('debt');
    assert(await page.locator('#duas-results').isVisible()); assert(!(await page.locator('#duas-browse').isVisible()));
    assert(await page.locator('#duas-results [data-speak="azkar-5a0feb3546279c367a2f"]').count());
    // 2.30.0: the reviewed library (Arabic search ignores harakat and hamza forms).
    await input.fill('اللهم اني اعوذ بك من الخبث والخبائث');
    assert(await page.locator('#duas-results [data-speak="reviewed-a19"]').count());
    assert.equal(await input.evaluate((el) => el === document.activeElement), true, 'focus stays in the search box');
    await input.fill('qqqzzz');
    assert(await page.locator('#duas-results .search-empty').isVisible());
    await page.screenshot({ path: path.join(shots, 'duas-search-empty-en.png') });
    await page.locator('[data-search-clear="duas"]').click();
    assert.equal(await input.inputValue(), '');
    assert(await page.locator('#duas-browse').isVisible()); assert(!(await page.locator('#duas-results').isVisible()));
    assert(await page.locator('[data-search-clear="duas"]').isHidden());
    await input.fill('sleep');
    await page.screenshot({ path: path.join(shots, 'duas-search-sleep-en.png') });
  });

  await check('play/pause: switching duas stops the first', async () => {
    await page.locator('#search-duas').fill('anxiety');
    // 2.30.0: reviewed library cards fold open before their play buttons show.
    const cards = page.locator('#duas-results details[data-library-entry]');
    // 2.31.0: the reader shows one dua at a time; Next moves to the second.
    await cards.nth(0).locator(':scope > summary').click();
    const a = cards.nth(0).locator('[data-speak]'), b = cards.nth(1).locator('[data-speak]');
    await a.click(); assert.equal(await a.getAttribute('aria-pressed'), 'true');
    await cards.nth(0).locator('[data-dua-step="1"]').click();
    await b.click();
    const dbg = await page.evaluate(() => [...document.querySelectorAll('#duas-results [data-speak]')].slice(0, 3).map((x) => x.dataset.speak + ':' + x.getAttribute('aria-pressed')).join(' ') + ' tts=' + JSON.stringify(window.__tts.slice(-3).map((x) => x[0])));
    assert.equal(await a.getAttribute('aria-pressed'), 'false', dbg); assert.equal(await b.getAttribute('aria-pressed'), 'true');
    await page.evaluate(() => window.speechSynthesis.last.onend());
    assert.equal(await b.getAttribute('aria-pressed'), 'false', dbg + ' last=' + await page.evaluate(() => window.speechSynthesis.last.text.slice(0, 30)));
  });

  await check('search (Adhkar): filters the morning list in place', async () => {
    await nav('reflections');
    await page.locator('#adhkar-list [data-search-id]').first().waitFor();
    const all = await page.locator('#adhkar-list [data-search-id]').count();
    // 2.30.0: the reviewed morning list (14 readings; 7 begin with or contain "Allahumma").
    await page.locator('#search-adhkar').fill('اللهم');
    const shown = await page.locator('#adhkar-list [data-search-id]:not([hidden])').count();
    assert(shown >= 1 && shown < all, `${shown} of ${all}`);
    assert(await page.locator('#adhkar-list [data-search-id="seen-morning-11"]').isVisible());
    await page.locator('#search-adhkar').fill('qqqzzz');
    assert(await page.locator('#adhkar-list .search-empty').isVisible());
    await page.locator('[data-search-clear="adhkar"]').click();
    assert.equal(await page.locator('#adhkar-list [data-search-id]:not([hidden])').count(), all);
  });

  await check('translation: shown with every dua, the language pill hides it everywhere and is remembered', async () => {
    assert(await page.locator('#adhkar-list .tr').first().isVisible());
    assert.equal(await page.locator('[data-tr-lang="en"]').first().getAttribute('aria-checked'), 'true', 'English by default');
    await page.locator('[data-tr-lang="none"]').first().click();
    assert.equal(await page.evaluate(() => localStorage.getItem('istiqamah.adhkarLang')), 'none');
    assert(await page.locator('#adhkar-list .tr').first().isHidden());
    await page.reload(); await page.waitForFunction(() => !!window.Istiqamah); await nav('reflections');
    assert(await page.locator('#adhkar-list .tr').first().isHidden());
    assert.equal(await page.locator('[data-tr-lang="none"]').first().getAttribute('aria-checked'), 'true');
    await page.locator('[data-dhikr-open="seen-morning-11"]').click();
    assert(await page.locator('#dhikr .dhikr-tr').isHidden());
    await page.locator('#dhikr [data-tr-lang="en"]').click();
    assert(await page.locator('#dhikr .dhikr-tr').isVisible());
    assert.equal(await page.evaluate(() => localStorage.getItem('istiqamah.adhkarLang')), 'en');
  });

  await check('counter: Play does not count, and closing the counter stops reading', async () => {
    const id = 'seen-morning-11', before = await page.evaluate((id) => Istiqamah.getDay().adhkarCounts[id] || 0, id);
    await page.locator('#dhikr [data-speak]').click();
    assert.equal(await page.locator('#dhikr [data-speak]').getAttribute('aria-pressed'), 'true');
    assert.equal(await page.evaluate((id) => Istiqamah.getDay().adhkarCounts[id] || 0, id), before);
    await page.locator('#dhikr .dhikr-tap').click();
    assert.equal(await page.evaluate((id) => Istiqamah.getDay().adhkarCounts[id] || 0, id), before + 1);
    await page.screenshot({ path: path.join(shots, 'dhikr-play-translation-en.png') });
    await page.locator('[data-dhikr="close"]').click();
    await page.waitForFunction(() => window.__tts.at(-1)[0] === 'cancel');
  });

  await check('Quran passages in adhkar use the recitation, not the synthetic voice', async () => {
    const before = (await page.evaluate(() => window.__tts)).filter((x) => x[0] === 'speak').length;
    // 2.30.0: Al-Ikhlas, Al-Falaq and An-Nas in the reviewed morning list (reviewed-a12).
    await page.locator('#adhkar-list [data-speak="reviewed-a12"]').click();
    await page.waitForFunction(() => !document.querySelector('[data-speak="reviewed-a12"]').classList.contains('playing'));
    assert.equal((await page.evaluate(() => window.__tts)).filter((x) => x[0] === 'speak').length, before);
  });

  await check('Arabic UI: right-to-left feeling sheet, English translation still shown', async () => {
    await page.evaluate(async () => { const { session } = await import('./js/session.js?v=2.32.0'), { loadTranslations } = await import('./js/i18n.js?v=2.32.0'); session.lang = 'ar'; session.state.profile.language = 'ar'; await loadTranslations('ar'); document.documentElement.dir = 'rtl'; document.documentElement.lang = 'ar'; Istiqamah.render(); });
    await nav('progress');
    await page.locator('[data-feeling="open"]').click();
    await page.locator('[data-feeling="emotion"][data-id="hope"]').click();
    await page.locator('[data-feeling="next"]').click(); await page.locator('[data-feeling="skip"]').click();
    assert.match(await page.locator('.guide-verse .source').innerText(), /39:53/);
    assert(await page.locator('.guide-dhikr .tr').isVisible());
    assert.equal(await page.locator('.guide-dhikr .tr').getAttribute('lang'), 'en');
    const overflow = await page.locator('#modal').evaluate((el) => el.scrollWidth > el.clientWidth + 1); assert(!overflow);
    await page.screenshot({ path: path.join(shots, 'feeling-guidance-ar.png') });
    await page.locator('[data-action="close-modal"]').click();
    assert.deepEqual(errors, []);
  });

  console.log(`PASS Feeling: ${n} checks`);
})().catch((e) => { console.error(e); process.exitCode = 1; }).finally(async () => { await browser?.close(); server.kill(); });

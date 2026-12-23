'use strict';
const { navClick } = require('./nav-helper.cjs');
const openPanel = async (page, id) => { const d = page.locator(`details[data-panel="${id}"]`); if (!(await d.evaluate((e) => e.open))) await d.locator(':scope > summary').click(); };
// 2.4.0: optional SunnahSource online library. Worker proxy (key stays server-side),
// response normalization, opt-in UI, caching, errors, languages and layout.
// Fixtures are synthetic placeholders: no Quran, hadith or dua text is reproduced here.
const { chromium } = require('playwright'), assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path'), { spawn } = require('node:child_process');
const base = 'http://127.0.0.1:8771', server = spawn('python3', ['-m', 'http.server', '8771', '--bind', '127.0.0.1'], { stdio: 'ignore' });
const shots = path.resolve('docs/screenshots/release-2.21.1');
const V = '?v=2.33.2';
let browser, n = 0;
const check = async (name, fn) => { await fn(); console.log(`PASS SunnahSource ${++n}: ${name}`); };

const tr = (lang, v) => ({ [lang]: v, en: v });
function fixture(endpoint, q) {
  const lang = q.get('lang'), L = (s) => `${s} [${lang}]`;
  const many = (k, f) => Array.from({ length: k }, (_, i) => f(i + 1));
  switch (endpoint) {
    case 'quran': return { title: 'Sample', surah: { number: +q.get('surah'), name_english: L('Surah ' + q.get('surah')), name_arabic: 'سورة', ayah_count: 3 }, ayahs: many(3, (i) => ({ number: i, arabic: 'نص ' + i, transliteration: 'nass ' + i, translations: tr(lang, L('Sample ayah ' + i)) })) };
    case 'tafseer': return { title: L('Sample commentary'), surah: { number: +q.get('surah'), name: L('Surah ' + q.get('surah')), arabic: 'سورة' }, items: many(2, (i) => ({ ayah: i, arabic: 'نص', translations: tr(lang, L('Sample commentary ' + i)) })) };
    case 'wbw': return { title: 'Sample', surah: +q.get('surah'), items: many(2, (i) => ({ ayah: i, arabic: 'نص نص', words: [{ arabic: 'نص', meaning_en: 'word-a', meaning_ur: 'word-a-ur' }, { arabic: 'كلمة', meaning_en: 'word-b' }] })) };
    case 'topics': return { title: L('Topics'), items: many(3, (i) => ({ id: i, slug: 'topic-' + i, icon: '*', translations: tr(lang, { title: L('Topic ' + i), description: 'Sample description', verses: ['1:1', '2:3'] }) })) };
    case 'hadith': return { title: 'Sample', items: [{ id: 1, collection: q.get('book'), book: 1, hadith_number: +q.get('number'), arabic: 'نص', narrator: 'Sample narrator', translations: tr(lang, L('Sample report ' + q.get('number'))) }] };
    case 'duas': return { title: L('Supplications'), items: many(2, (i) => ({ id: i, category: 'Sample category', reference: 'Sample ref', arabic: 'نص', transliteration: 'nass', translations: tr(lang, L('Sample meaning ' + i)) })) };
    case 'anbiya': return { title: L('Stories'), items: many(2, (i) => ({ id: i, name_ar: 'اسم', name_en: 'Person ' + i, order: i, translations: tr(lang, { title: L('Story title ' + i), story: 'Sample story. '.repeat(40) }) })) };
    case 'sahaba': return { title: L('Companions'), items: many(2, (i) => ({ id: i, name_ar: 'اسم', name_en: 'Companion ' + i, title: 'Sample title', translations: tr(lang, { bio: L('Sample biography ' + i) }) })) };
    case 'azwaj': return { title: L('Mothers'), items: many(2, (i) => ({ id: i, name_ar: 'اسم', name_en: 'Mother ' + i, translations: tr(lang, { bio: L('Sample biography ' + i) }) })) };
    case 'seerat': return { title: L('Biography'), prophet: { name_en: 'Sample' }, chapters: [{ id: +q.get('chapter'), slug: 'c', translations: tr(lang, { title: L('Chapter ' + q.get('chapter')), content: 'Sample chapter text.' }) }] };
    case 'allah-names': return { title: L('Names'), total: 99, items: many(5, (i) => ({ number: i, arabic: 'اسم', transliteration: 'Name ' + i, translations: tr(lang, L('Meaning ' + i)) })) };
    case 'kalimas': return { title: L('Kalimas'), items: many(6, (i) => ({ id: i, name: 'Kalima ' + i, arabic: 'نص', transliteration: 'nass', translations: tr(lang, L('Sample kalima meaning ' + i)) })) };
    case 'baby-names': return { title: L('Baby names'), items: many(95, (i) => ({ name_ar: 'اسم', name_en: (i === 77 ? 'Zubayr-test' : 'Babyname') + i, gender: i % 2 ? 'male' : 'female', translations: tr(lang, 'Meaning ' + i) })) };
  }
  return null;
}

(async () => {
  // ---------- Worker and model (no browser) ----------
  const worker = await import(require('node:url').pathToFileURL(path.resolve('worker/proxy.js')).href);
  const entry = await import(require('node:url').pathToFileURL(path.resolve('worker/index.js')).href);
  const model = await import(require('node:url').pathToFileURL(path.resolve('js/sunnahsource-model.js')).href);
  const KEY = 'test-key-XYZ';
  const req = (p, origin) => new Request('https://istiqamah.example.workers.dev' + p, { headers: origin ? { Origin: origin } : {} });
  const env = { SUNNAHSOURCE_API_KEY: KEY };
  const body = async (r) => JSON.parse(await r.text());

  await check('worker: key stays server-side, params are validated, CORS limited to the app origins', async () => {
    let called = null;
    const ok = async (url) => { called = url; return new Response(JSON.stringify({ items: [{ id: 1, note: 'echo ' + KEY }] }), { status: 200 }); };
    const r = await worker.proxy(req('/api/ss/quran?surah=2&lang=ur', 'https://riyadhali66.github.io'), env, ok);
    assert.equal(r.status, 200);
    const u = new URL(called);
    assert.equal(u.origin + u.pathname, 'https://sunnahsource.org/islamicapis/api/v1/quran.php');
    assert.equal(u.searchParams.get('api_key'), KEY); assert.equal(u.searchParams.get('surah'), '2'); assert.equal(u.searchParams.get('lang'), 'ur');
    const text = await r.text();
    assert(!text.includes(KEY), 'key must never be echoed'); assert(text.includes('[key]'));
    assert.equal(r.headers.get('Access-Control-Allow-Origin'), 'https://riyadhali66.github.io');
    assert.equal((await worker.proxy(req('/api/ss/quran?surah=1', 'https://evil.example'), env, ok)).status, 403);
    assert.equal((await body(await worker.proxy(req('/api/ss/quran?surah=1'), {}, ok))).error, 'not_configured');
    assert.equal((await worker.proxy(req('/api/ss/nope'), env, ok)).status, 404);
    assert.equal((await body(await worker.proxy(req('/api/ss/quran?surah=115'), env, ok))).param, 'surah');
    assert.equal((await body(await worker.proxy(req('/api/ss/quran?surah=1&api_key=steal'), env, ok))).param, 'api_key');
    assert.equal((await body(await worker.proxy(req('/api/ss/quran?surah=1&lang=xx'), env, ok))).error, 'bad_lang');
    assert.equal((await body(await worker.proxy(req('/api/ss/hadith?book=../x&number=1'), env, ok))).param, 'book');
    assert.equal((await worker.proxy(new Request('https://w.dev/api/ss/topics', { method: 'POST' }), env, ok)).status, 405);
    assert.equal((await worker.proxy(new Request('https://w.dev/api/ss/topics', { method: 'OPTIONS', headers: { Origin: 'https://localhost' } }), env, ok)).status, 204);
    for (const name of Object.keys(worker.ENDPOINTS)) assert.ok(worker.ENDPOINTS[name][0].endsWith('.php'));
    assert.equal(Object.keys(worker.ENDPOINTS).length, 15);
  });

  await check('worker: one key per section (JSON secret) with a shared fallback; unknown sections are not configured', async () => {
    let called = null;
    const ok = async (url) => { called = new URL(url); return new Response(JSON.stringify({ items: [{ id: 1, note: 'k-quran k-hadith' }] }), { status: 200 }); };
    const multi = { SUNNAHSOURCE_API_KEYS: JSON.stringify({ quran: 'k-quran', 'hadith.php': 'k-hadith' }) };
    await worker.proxy(req('/api/ss/quran?surah=1'), multi, ok); assert.equal(called.searchParams.get('api_key'), 'k-quran');
    const r = await worker.proxy(req('/api/ss/hadith?book=bukhari&number=1'), multi, ok); assert.equal(called.searchParams.get('api_key'), 'k-hadith');
    assert(!(await r.text()).includes('k-hadith'));
    assert.equal((await body(await worker.proxy(req('/api/ss/topics'), multi, ok))).error, 'not_configured');
    await worker.proxy(req('/api/ss/topics'), { ...multi, SUNNAHSOURCE_API_KEY: 'k-shared' }, ok); assert.equal(called.searchParams.get('api_key'), 'k-shared');
    await worker.proxy(req('/api/ss/topics'), { SUNNAHSOURCE_API_KEYS: '{"default":"k-def"}' }, ok); assert.equal(called.searchParams.get('api_key'), 'k-def');
    assert.equal((await body(await worker.proxy(req('/api/ss/topics'), { SUNNAHSOURCE_API_KEYS: 'not json' }, ok))).error, 'not_configured');
  });

  await check('worker: upstream failures map to safe errors; other paths are served as static assets', async () => {
    const e = async (f) => (await body(await worker.proxy(req('/api/ss/topics'), env, f))).error;
    assert.equal(await e(async () => new Response('<html>', { status: 200 })), 'invalid_json');
    assert.equal(await e(async () => new Response('{}', { status: 401 })), 'key_rejected');
    assert.equal(await e(async () => new Response('{}', { status: 429 })), 'rate_limited');
    assert.equal(await e(async () => new Response('{}', { status: 500 })), 'upstream_error');
    assert.equal(await e(async () => { throw new Error('down'); }), 'upstream_unreachable');
    let served = false;
    await entry.default.fetch(req('/index.html'), { ...env, ASSETS: { fetch: async () => { served = true; return new Response('ok'); } } });
    assert(served);
    assert.deepEqual(Object.keys(entry), ['default'], 'Workers entry may only export handlers');
  });

  await check('model: every documented response shape normalizes to a safe list; language mapping and params', async () => {
    for (const ep of ['quran', 'tafseer', 'wbw', 'topics', 'hadith', 'duas', 'anbiya', 'sahaba', 'azwaj', 'seerat', 'allah-names', 'kalimas', 'baby-names']) {
      const q = new URLSearchParams({ lang: 'en', surah: '1', source: 'x', book: 'bukhari', number: '7', chapter: '2' });
      const d = model.normalize(fixture(ep, q), 'en');
      assert(d.items.length > 0, ep);
      assert(d.items.every((it) => typeof it.title === 'string' && Array.isArray(it.meta)), ep);
    }
    assert.equal(model.normalize(fixture('quran', new URLSearchParams({ lang: 'en', surah: '1' })), 'en').items[0].body, 'Sample ayah 1 [en]');
    assert.equal(model.normalize(fixture('wbw', new URLSearchParams({ lang: 'ur', surah: '1' })), 'ur').items[0].words[0].meaning, 'word-a-ur');
    assert.equal(model.normalize(fixture('wbw', new URLSearchParams({ lang: 'ur', surah: '1' })), 'ur').items[0].words[1].meaning, 'word-b');
    assert.match(model.normalize(fixture('anbiya', new URLSearchParams({ lang: 'en' })), 'en').items[0].body, /Sample story/);
    assert.throws(() => model.normalize('nope'), /Invalid/);
    assert.throws(() => model.normalize({}), /Empty/);
    assert.deepEqual(model.apiLang('ur'), { lang: 'ur', fallback: false });
    assert.deepEqual(model.apiLang('ml'), { lang: 'en', fallback: true });
    assert.deepEqual(model.apiLang('ar'), { lang: 'en', fallback: false });
    assert.equal(model.query('quran', { surah: 3 }, 'en'), 'quran?lang=en&surah=3');
    assert.throws(() => model.query('quran', { surah: 0 }, 'en'));
    assert.throws(() => model.query('hadith', { book: 'a/b', number: 1 }, 'en'));
  });

  // ---------- Browser ----------
  for (let i = 0; i < 50; i++) { try { if ((await fetch(base)).ok) break; } catch {} await new Promise(r => setTimeout(r, 100)); }
  browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined, headless: true, args: ['--no-sandbox'] });
  fs.mkdirSync(shots, { recursive: true });
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, timezoneId: 'Asia/Dubai' });
  await context.addInitScript(() => localStorage.setItem('istiqamah.releaseSeen.2.33.2', 'seen'));
  const calls = []; let mode = 'ok';
  await context.route(/\/api\/ss\//, async (route) => {
    const u = new URL(route.request().url()), ep = u.pathname.split('/api/ss/')[1];
    calls.push(ep + '?' + u.searchParams);
    if (mode === 'offline') return route.abort('internetdisconnected');
    if (mode === 'unconfigured') return route.fulfill({ status: 503, contentType: 'application/json', body: '{"error":"not_configured"}' });
    if (mode === 'down') return route.fulfill({ status: 502, contentType: 'application/json', body: '{"error":"upstream_error"}' });
    if (mode === 'garbage') return route.fulfill({ status: 200, contentType: 'application/json', body: '"just a string"' });
    const f = fixture(ep, u.searchParams);
    return route.fulfill({ status: f ? 200 : 404, contentType: 'application/json', body: JSON.stringify(f || { error: 'unknown_endpoint' }) });
  });
  const page = await context.newPage(), errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(base); await page.waitForFunction(() => !!window.Istiqamah);
  await page.locator('[data-draft="name"]').fill('Library Test');
  await page.locator('[data-draft="city"]').fill('Dubai'); await page.locator('[data-draft="city"]').blur();
  for (let i = 0; i < 3; i++) await page.locator('[data-action="wizard-next"]').click(); await page.locator('[data-action="finish-wizard"]').click();
  const skipRamadan = async () => { if (await page.locator('[data-action="ramadan-setup-skip"]').isVisible()) await page.locator('[data-action="ramadan-setup-skip"]').click(); };
  const nav = async (id) => { await skipRamadan(); await navClick(page, id); };
  const openLibrary = async () => { await nav('tools'); await page.locator('[data-action="tool"][data-id="library"]').click(); };
  const tab = async (id) => { await page.locator('#lib-section').selectOption(id); await page.locator('#library-results .lib-item, #library-results .lib-error').first().waitFor(); };
  const recordsBefore = await page.evaluate(() => localStorage.getItem('istiqamah.v1'));

  await check('off by default: no online request until the user turns it on; the intro explains source and privacy', async () => {
    await openLibrary();
    const intro = await page.locator('#library-intro').innerText();
    assert.match(intro, /does not name the translators/); assert.match(intro, /personal records are never sent/);
    await page.waitForTimeout(300);
    assert.equal(calls.length, 0);
    assert.equal(await page.evaluate(() => Istiqamah.state.settings.library), undefined);
  });

  await check('turning it on loads Surah 1 with Arabic, translation and a source label; Next loads Surah 2', async () => {
    await page.locator('[data-library-action="enable"]').click();
    await page.locator('#library-results .lib-item').first().waitFor();
    const txt = await page.locator('#library').innerText();
    assert.match(txt, /Sample ayah 1 \[en\]/); assert.match(txt, /SunnahSource \(sunnahsource\.org\)/); assert.match(txt, /translators not named/);
    assert.equal(await page.locator('#library-results .lib-arabic').count(), 3);
    assert.equal(calls.at(-1), 'quran?lang=en&surah=1');
    assert.deepEqual(await page.evaluate(() => Istiqamah.state.settings.library), { enabled: true });
    assert.equal(await page.evaluate(() => Istiqamah.validate(Istiqamah.state)), true);
    await page.screenshot({ path: path.join(shots, 'library-quran-en-light.png') });
    await page.locator('[data-library-action="step"][data-value="1"]').click();
    await page.getByText('Surah 2 [en]').waitFor();
    assert.equal(calls.at(-1), 'quran?lang=en&surah=2');
  });

  await check('all 13 sections render from their endpoints with loading and source labels', async () => {
    const expect = { tafseer: /Sample commentary 1/, wbw: /word-a/, topics: /Topic 1/, hadith: /Sample report 1/, duas: /Sample meaning 1/, anbiya: /Story title 1/, sahaba: /Sample biography 1/, azwaj: /Mother 1/, seerat: /Chapter 1/, names: /Meaning 1/, kalimas: /Sample kalima meaning 1/, baby: /Babyname1/ };
    for (const [id, re] of Object.entries(expect)) { await tab(id); assert.match(await page.locator('#library-results').innerText(), re, id); }
    for (const ep of ['tafseer?lang=en&source=en-tafisr-ibn-kathir&surah=2', 'wbw?lang=en&surah=2', 'topics?lang=en', 'hadith?lang=en&book=bukhari&number=1', 'duas?lang=en', 'anbiya?lang=en', 'sahaba?lang=en', 'azwaj?lang=en', 'seerat?lang=en&chapter=1', 'allah-names?lang=en', 'kalimas?lang=en', 'baby-names?lang=en']) assert(calls.includes(ep), ep);
    await tab('anbiya'); assert.equal(await page.locator('#library-results details').count(), 2, 'long stories fold');
  });

  await check('search filters, "Show more" pages long lists, and hadith inputs are validated', async () => {
    await tab('baby');
    assert.equal(await page.locator('#library-results .lib-item').count(), 40);
    await page.locator('[data-library-action="more"]').click();
    assert.equal(await page.locator('#library-results .lib-item').count(), 80);
    await page.locator('#lib-search').fill('zubayr');
    await page.waitForFunction(() => document.querySelectorAll('#library-results .lib-item').length === 1);
    assert.equal(await page.evaluate(() => document.activeElement?.id), 'lib-search');
    await tab('hadith');
    const before = calls.length;
    await page.locator('#lib-book').fill('../etc'); await page.locator('#lib-book').blur();
    assert.equal(await page.locator('#lib-book').inputValue(), 'bukhari');
    await page.locator('#lib-number').fill('42'); await page.locator('#lib-number').blur();
    await page.getByText('Sample report 42').waitFor();
    assert.equal(calls.slice(before).join(), 'hadith?lang=en&book=bukhari&number=42');
  });

  await check('errors are friendly with retry; bad data is rejected; saved copies open offline', async () => {
    await tab('quran');
    mode = 'down'; await page.locator('#lib-section').selectOption('seerat');
    await page.locator('[data-library-action="step"][data-param="chapter"][data-value="1"]').click();
    await page.locator('.lib-error').waitFor();
    assert.match(await page.locator('.lib-error').innerText(), /not answering/);
    mode = 'ok'; await page.locator('[data-library-action="retry"]').click();
    await page.getByText('Chapter 2 [en]').waitFor();
    mode = 'garbage'; await page.locator('[data-library-action="step"][data-param="chapter"][data-value="1"]').click();
    await page.locator('.lib-error').waitFor(); assert.match(await page.locator('.lib-error').innerText(), /could not read/);
    mode = 'unconfigured'; await page.locator('[data-library-action="retry"]').click();
    await page.locator('.lib-error', { hasText: 'not set up' }).waitFor();
    // Reload offline: Surah 2 and Chapter 2 were saved in Cache Storage.
    mode = 'offline'; await page.reload(); await page.waitForFunction(() => !!window.Istiqamah); await openLibrary();
    await page.locator('#lib-section').selectOption('quran');
    await page.locator('[data-library-action="step"][data-value="1"]').click();
    await page.getByText('Sample ayah 1 [en]').waitFor();
    assert.match(await page.locator('#library').innerText(), /Saved for offline reading/);
    await page.locator('[data-library-action="step"][data-value="1"]').click();
    await page.locator('.lib-error').waitFor(); assert.match(await page.locator('.lib-error').innerText(), /offline|not answering/);
    mode = 'ok';
  });

  await check('Urdu asks SunnahSource in Urdu; Malayalam falls back to English with a note; Arabic RTL fits 390px', async () => {
    for (const [lang, apiLang] of [['ur', 'ur'], ['ml', 'en'], ['ar', 'en']]) {
      await page.evaluate((l) => { Istiqamah.state.profile.language = l; Istiqamah.storage.save(); }, lang);
      await page.reload(); await page.waitForFunction(() => !!window.Istiqamah); await openLibrary();
      await tab('kalimas');
      assert(calls.includes('kalimas?lang=' + apiLang), lang);
      const txt = await page.locator('#library-results').innerText();
      if (lang === 'ml') assert.match(txt, /showing English|ഇംഗ്ലീഷിൽ/); else assert.doesNotMatch(txt, /showing English|انگریزی میں دکھایا/);
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), true, lang + ' overflow');
      if (lang === 'ar') { assert.equal(await page.evaluate(() => document.documentElement.dir), 'rtl'); await page.screenshot({ path: path.join(shots, 'library-kalimas-ar-light.png') }); }
    }
    await page.evaluate(() => { Istiqamah.state.profile.language = 'en'; Istiqamah.storage.save(); });
  });

  await check('settings toggle turns it off, clears saved copies, and keeps every personal record unchanged', async () => {
    await page.reload(); await page.waitForFunction(() => !!window.Istiqamah);
    await nav('settings');
    await openPanel(page, 'library'); // 2.25.0: Settings sections sit inside collapsed rows
    const toggle = page.locator('[data-library-toggle]');
    assert.equal(await toggle.isChecked(), true);
    await toggle.uncheck();
    await page.waitForFunction(async () => !(await caches.keys()).includes('sunnahsource-v1'));
    assert.deepEqual(await page.evaluate(() => Istiqamah.state.settings.library), { enabled: false });
    const after = JSON.parse(await page.evaluate(() => localStorage.getItem('istiqamah.v1'))), before = JSON.parse(recordsBefore);
    for (const k of ['days', 'habits', 'profile', 'debts', 'words', 'children']) if (k !== 'profile') assert.deepEqual(after[k], before[k], k);
    assert.equal(after.profile.name, 'Library Test');
    const bad = await page.evaluate(() => { const s = structuredClone(Istiqamah.state); s.settings.library = { enabled: true, extra: 1 }; return Istiqamah.validate(s); });
    assert.equal(bad, false);
    assert.deepEqual(errors, []);
  });

  console.log(`${n} SunnahSource checks passed.`);
})().catch((e) => { console.error(e); process.exitCode = 1; }).finally(async () => { await browser?.close(); server.kill(); });

'use strict';
const { navClick } = require('./nav-helper.cjs');
const openPanel = async (page, id) => { const d = page.locator(`details[data-panel="${id}"]`); if (!(await d.evaluate((e) => e.open))) await d.locator(':scope > summary').click(); };
// 2.6.0 Skills coach: offline plans, daily practice as a habit, follow-ups, and the
// optional AI coach (Worker guardrails, minimal payload, opt-in UI).
const { chromium } = require('playwright'), assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path'), { spawn } = require('node:child_process');
const base = 'http://127.0.0.1:8773', server = spawn('python3', ['-m', 'http.server', '8773', '--bind', '127.0.0.1'], { stdio: 'ignore' });
const shots = path.resolve('docs/screenshots/release-2.21.1');
let browser, n = 0;
const check = async (name, fn) => { await fn(); console.log(`PASS Skills ${++n}: ${name}`); };

(async () => {
  const m = await import(require('node:url').pathToFileURL(path.resolve('js/skills-model.js')).href);
  const coach = await import(require('node:url').pathToFileURL(path.resolve('worker/coach.js')).href);
  const entry = await import(require('node:url').pathToFileURL(path.resolve('worker/index.js')).href);
  const off = (k, d) => { const x = new Date(k + 'T12:00:00Z'); x.setUTCDate(x.getUTCDate() + d); return x.toISOString().slice(0, 10); };
  let c = 0; const mk = () => 'id' + (++c).toString().padStart(4, '0');

  await check('model: kind detection, level skips first steps, strict validation', async () => {
    assert.equal(m.detectType('MQL5 expert advisors'), 'coding');
    assert.equal(m.detectType('Arabic for Quran'), 'quran');
    assert.equal(m.detectType('Spoken English'), 'language');
    assert.equal(m.detectType('Gold price action trading'), 'trading');
    assert.equal(m.detectType('Photoshop'), 'design');
    assert.equal(m.detectType('Public speaking'), 'general');
    const s = m.newSkill({ name: 'MQL5', level: 'some', minutes: 30 }, '2026-12-01', mk);
    assert.equal(s.type, 'coding'); assert.equal(s.milestones.length, 6);
    assert.deepEqual(s.milestones.map((x) => x.done), [true, false, false, false, false, false]);
    assert(m.validSkills({ items: [s], ai: false }));
    assert(!m.validSkills({ items: [{ ...s, minutes: 7 }], ai: false }));
    assert(!m.validSkills({ items: [{ ...s, extra: 1 }], ai: false }));
    assert(!m.validSkills({ items: [s, s], ai: false }), 'duplicate ids');
    assert(!m.validSkills({ items: [{ ...s, milestones: [] }], ai: false }));
  });

  await check('model: progress, streak, weekly minutes, weeks-to-go and follow-ups', async () => {
    const s = m.newSkill({ name: 'Arabic', level: 'new', minutes: 20 }, '2026-12-01', mk), id = m.habitId(s), days = {};
    for (const k of ['2026-12-07', '2026-12-08', '2026-12-09']) days[k] = { values: { [id]: 20 } };
    const p = m.progress(s, days, '2026-12-09', off);
    assert.equal(p.streak, 3); assert.equal(p.week, 60); assert.equal(p.minutes, 60); assert.equal(p.weeks, Math.ceil(6 * 6 * 60 / (20 * 7)));
    assert.equal(m.followUp(s, days, '2026-12-09', off).kind, 'steady');
    assert.equal(m.followUp(s, {}, '2026-12-01', off).kind, 'start');
    assert.equal(m.followUp(s, days, '2026-12-13', off).kind, 'behind', 'three empty days');
    assert.equal(m.followUp({ ...s, nudged: '2026-12-13' }, days, '2026-12-13', off).kind, 'steady');
    const big = {}; for (let i = 0; i < 20; i++) big[off('2026-12-01', i)] = { values: { [id]: 20 } };
    assert.equal(m.followUp(s, big, '2026-12-20', off).kind, 'milestone');
    assert.equal(m.followUp({ ...s, status: 'paused' }, days, '2026-12-09', off), null);
    assert.deepEqual(m.cleanLines(['<b>Do</b> **this**', 7, 'x', 'Read #2 [docs]']), ['bDo/b this', 'Read 2 docs']);
  });

  await check('worker: coach guardrails, minimal request shape, safe parsing, and errors', async () => {
    const ok = { mode: 'next', lang: 'en', skill: { name: 'MQL5', type: 'coding', level: 'some', minutes: 30, milestones: [{ title: 'Set up your tools', done: true }, { title: 'Build a tiny project', done: false }] } };
    assert(coach.validRequest(ok));
    assert(!coach.validRequest({ ...ok, mode: 'chat' }));
    assert(!coach.validRequest({ ...ok, question: 'x' }), 'question only for ask');
    assert(!coach.validRequest({ ...ok, mode: 'ask' }), 'ask needs a question');
    assert(!coach.validRequest({ ...ok, skill: { ...ok.skill, minutes: 999 } }));
    const msgs = coach.buildMessages(ok), sys = msgs[0].content;
    assert.match(sys, /Never give religious rulings/); assert.match(sys, /Never quote, translate or paraphrase Quran verses, hadith/); assert.match(sys, /Never suggest specific trades/);
    assert.match(msgs[1].content, /Current milestone: "Build a tiny project"/);
    assert.deepEqual(coach.parseReply('Sure! {"steps":["<i>Open</i> MetaEditor","Write OnTick"],"tip":"Small `daily` steps"}'), { steps: ['iOpen/i MetaEditor', 'Write OnTick'], tip: 'Small daily steps' });
    assert.equal(coach.parseReply('no json here'), null);
    const req = (body, origin = 'https://riyadhali66.github.io', method = 'POST') => new Request('https://istiqamah.example.workers.dev/api/coach', { method, headers: { Origin: origin, 'Content-Type': 'application/json' }, body: method === 'POST' ? JSON.stringify(body) : undefined });
    let seen = null;
    const env = { AI: { run: async (model, input) => { seen = { model, input }; return { response: '{"steps":["Open MetaEditor","Write one OnTick function","Compile and test"],"tip":"Keep it small"}' }; } } };
    const r = await entry.default.fetch(req(ok), env);
    assert.equal(r.status, 200); assert.equal(r.headers.get('Access-Control-Allow-Origin'), 'https://riyadhali66.github.io');
    assert.equal((await r.json()).steps.length, 3); assert.equal(seen.model, coach.MODEL);
    assert.equal((await entry.default.fetch(req(ok), {})).status, 503);
    assert.equal((await entry.default.fetch(req(ok, 'https://evil.example'), env)).status, 403);
    assert.equal((await entry.default.fetch(req({ ...ok, lang: 'xx' }), env)).status, 400);
    assert.equal((await entry.default.fetch(req(ok, undefined, 'GET'), env)).status, 405);
    assert.equal((await entry.default.fetch(req(ok), { AI: { run: async () => ({ response: 'sorry' }) } })).status, 502);
    assert.equal((await entry.default.fetch(req(ok), { AI: { run: async () => { throw new Error('quota'); } } })).status, 502);
    assert.equal((await entry.default.fetch(new Request('https://w.dev/api/other'), env)).status, 404);
  });

  await check('recovery model: misses from the last 3 days, strengths from 7, focus on a non-prayer habit, anchored', async () => {
    const r = await import(require('node:url').pathToFileURL(path.resolve('js/recovery-model.js')).href);
    const hs = [{ id: 'prayer-Fajr', label: 'Pray Fajr', category: 'Faith', target: 1, unit: '', weight: 1 }, { id: 'prayer-Asr', label: 'Pray Asr', category: 'Faith', target: 1, unit: '', weight: 1 }, { id: 'gym', label: 'Gym session', category: 'Health & Fitness', target: 45, unit: 'minutes', weight: 1 }, { id: 'read', label: 'Read Quran', category: 'Faith', target: 2, unit: 'pages', weight: 1 }, { id: 'skill-abcd1234', label: 'MQL5', category: 'Skills', target: 20, unit: 'minutes', weight: 1 }];
    const days = {};
    for (let i = 1; i <= 7; i++) { const k = off('2026-12-09', -i); days[k] = { snapshot: hs, values: { 'prayer-Fajr': 1, ...(i > 3 ? { gym: 45, read: 2, 'prayer-Asr': 1 } : i === 3 ? { read: 2 } : {}) } }; }
    const state = { created: '2026-12-01T08:00:00Z', habits: hs, days };
    const p = r.recoveryPlan(state, '2026-12-09', off, () => false);
    assert.equal(p.yesterdayRate, 25); assert(p.prayerMissed);
    assert.deepEqual(p.missed.map((m) => m.id), ['prayer-Asr', 'gym', 'read'], 'prayers first, skills excluded');
    assert.equal(p.focus.id, 'gym'); assert.equal(p.focus.small, 23, 'half the target');
    assert.equal(p.anchor.id, 'prayer-Fajr');
    assert.equal(r.recoveryPlan({ ...state, days: Object.fromEntries(Object.entries(days).map(([k, d]) => [k, { ...d, values: { 'prayer-Fajr': 1, 'prayer-Asr': 1, gym: 45, read: 2 } }])) }, '2026-12-09', off, () => false), null, 'a good yesterday needs no recovery');
    assert.equal(r.recoveryPlan({ ...state, settings: { startedOn: '2026-12-09' } }, '2026-12-09', off, () => false), null, 'new users are not judged');
    assert.equal(r.recoveryPlan({ ...state, settings: { startedOn: '2026-12-08' } }, '2026-12-09', off, () => false), null, 'the setup day is partial, so it is not judged either');
    assert(r.validRecovery({ date: '2026-12-09', habit: 'gym', target: 23 }));
    assert(r.validRecovery({ date: '2026-12-09', dismissed: true }));
    assert(!r.validRecovery({ date: '2026-12-09', habit: 'gym' }));
    assert(!r.validRecovery({ date: '2026-12-09', dismissed: true, habit: 'gym', target: 1 }));
  });

  // ---------- Browser ----------
  for (let i = 0; i < 50; i++) { try { if ((await fetch(base)).ok) break; } catch {} await new Promise((r) => setTimeout(r, 100)); }
  browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined, headless: true, args: ['--no-sandbox'] });
  fs.mkdirSync(shots, { recursive: true });
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, timezoneId: 'Asia/Dubai' });
  await context.addInitScript(() => localStorage.setItem('istiqamah.releaseSeen.2.43.0', 'seen'));
  const bodies = []; let aiMode = 'ok';
  await context.route(/\/api\/coach/, async (route) => {
    const b = JSON.parse(route.request().postData() || '{}'); bodies.push(b);
    if (aiMode === 'down') return route.fulfill({ status: 503, contentType: 'application/json', body: '{"error":"not_configured"}' });
    const steps = b.mode === 'plan' ? ['Install MetaTrader 5', 'Write a first indicator', 'Test it on a demo chart', 'Add risk settings', 'Back-test for a month', 'Share for review'] : ['Open MetaEditor', 'Write one function', 'Compile and test'];
    return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ steps, tip: 'Small steps every day.' }) });
  });
  const page = await context.newPage(), errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.clock.install({ time: new Date('2026-12-09T10:00:00+04:00') });
  await page.goto(base); await page.waitForFunction(() => !!window.Istiqamah);
  await page.locator('[data-draft="name"]').fill('Skills Test');
  await page.locator('[data-draft="city"]').fill('Dubai'); await page.locator('[data-draft="city"]').blur();
  for (let i = 0; i < 3; i++) await page.locator('[data-action="wizard-next"]').click();
  await page.locator('[data-action="finish-wizard"]').click();
  const skip = async () => { if (await page.locator('[data-action="ramadan-setup-skip"]').isVisible()) await page.locator('[data-action="ramadan-setup-skip"]').click(); };
  const nav = async (id) => { await skip(); await navClick(page, id); };
  const openSkills = async () => { await nav('tools'); await page.locator('[data-action="tool"][data-id="skills"]').click(); };
  const st = () => page.evaluate(() => Istiqamah.state.skills);
  const daysBefore = await page.evaluate(() => JSON.stringify(Istiqamah.state.days));

  await check('ask: empty Skills asks what to learn; an empty name shakes and nothing is saved', async () => {
    await openSkills();
    assert.match(await page.locator('#skill-new').innerText(), /What do you want to learn\?/);
    await page.locator('[data-skill-action="create"]').click();
    await page.locator('#skill-name.shake').waitFor();
    assert.equal(await st(), undefined);
    await page.waitForTimeout(900); await page.screenshot({ path: path.join(shots, 'skills-new-en-light.png') });
  });

  let sid;
  await check('plan: MQL5 at "I know some", 30 min → coding plan, first step done, daily habit on Today', async () => {
    await page.locator('#skill-name').fill('MQL5');
    await page.locator('#skill-why').fill('Private reason never sent');
    await page.locator('[data-skill-action="draft-level"][data-value="some"]').click();
    await page.locator('[data-skill-action="draft-minutes"][data-value="30"]').click();
    assert.equal(await page.locator('#skill-name').inputValue(), 'MQL5', 'draft kept across re-render');
    await page.locator('[data-skill-action="create"]').click();
    const s = (await st()).items[0]; sid = s.id;
    assert.equal(s.type, 'coding'); assert.equal(s.minutes, 30); assert.equal(s.milestones[0].done, true);
    assert(await page.evaluate((id) => Istiqamah.state.habits.some((h) => h.id === 'skill-' + id && h.target === 30 && h.category === 'Skills'), sid));
    assert.equal(await page.evaluate(() => Istiqamah.validate(Istiqamah.state)), true);
    const card = await page.locator(`#skill-${sid}`).innerText();
    assert.match(card, /Coding & tech/); assert.match(card, /Learn the basics: variables, loops, functions/); assert.match(card, /Weeks to go/);
    await nav('progress');
    // 2.40.0: once on its month card and once in the habit list.
    assert.equal(await page.locator(`.month-card [data-action="check"][data-id="skill-${sid}"]`).count(), 1);
    assert.equal(await page.locator(`#intentions [data-action="check"][data-id="skill-${sid}"]`).count(), 1);
  });

  await check('track: +10 / +30 minutes, step Done morphs and advances, plan can be edited', async () => {
    await openSkills();
    await page.locator(`#skill-${sid} [data-skill-action="log"][data-value="10"]`).click();
    await page.locator(`#skill-${sid} [data-skill-action="log"][data-value="30"]`).click();
    assert.equal(await page.evaluate((id) => Istiqamah.getDay().values['skill-' + id], sid), 40);
    await page.locator(`#skill-${sid} .skill-current [data-skill-action="milestone"]`).click();
    assert.equal((await st()).items[0].milestones.filter((x) => x.done).length, 2);
    assert.match(await page.locator(`#skill-${sid} .skill-current`).innerText(), /Build a tiny project/);
    if (!(await page.locator(`#skill-${sid} details`).evaluate((d) => d.open))) await page.locator(`#skill-${sid} summary`).click();
    const title = page.locator(`#skill-${sid} .step-title`).nth(5);
    await title.fill('Publish my EA on GitHub'); await title.blur();
    assert.equal((await st()).items[0].milestones[5].title, 'Publish my EA on GitHub');
    assert.equal((await st()).items[0].milestones[5].key, undefined);
    await page.locator(`[data-skill-new-step="${sid}"]`).fill('Write a strategy tester report'); await page.locator(`[data-skill-action="add-step"][data-id="${sid}"]`).click();
    assert.equal((await st()).items[0].milestones.length, 7);
    await page.locator(`#skill-${sid} [data-skill-action="remove-step"]`).last().click();
    assert.equal((await st()).items[0].milestones.length, 6);
    assert.equal(await page.evaluate(() => Istiqamah.validate(Istiqamah.state)), true);
    await page.waitForTimeout(900); await page.screenshot({ path: path.join(shots, 'skills-card-en-light.png'), fullPage: true });
  });

  await check('AI is opt-in: no coach buttons or requests until switched on; payload has no name, reason or records', async () => {
    assert.equal(await page.locator('[data-skill-action="ai-next"]').count(), 0);
    assert.equal(bodies.length, 0);
    await page.locator('[data-skill-ai]').check();
    assert.equal((await st()).ai, true);
    await page.locator(`[data-skill-action="ai-next"][data-id="${sid}"]`).click();
    await page.locator(`#skill-${sid} .coach-answer`).waitFor();
    assert.match(await page.locator(`#skill-${sid} .coach-answer`).innerText(), /Open MetaEditor/);
    const b = bodies.at(-1);
    assert.deepEqual(Object.keys(b).sort(), ['lang', 'mode', 'skill']);
    assert.deepEqual(Object.keys(b.skill).sort(), ['level', 'milestones', 'minutes', 'name', 'type']);
    const raw = JSON.stringify(b);
    assert(!raw.includes('Private reason') && !raw.includes('Skills Test'), 'no why or profile name');
    assert.equal(b.skill.milestones[0].title, 'Set up your tools', 'template titles sent as shown');
  });

  await check('AI plan: "Use this plan" replaces only unfinished steps; ask + errors are friendly', async () => {
    await page.locator(`[data-skill-action="ai-plan"][data-id="${sid}"]`).click();
    await page.locator(`[data-skill-action="use-plan"][data-id="${sid}"]`).click();
    const ms = (await st()).items[0].milestones;
    assert.deepEqual(ms.slice(0, 2).map((x) => x.done), [true, true]);
    assert.equal(ms[2].title, 'Install MetaTrader 5'); assert.equal(ms.length, 8);
    await page.locator(`[data-skill-ask="${sid}"]`).fill('How do I test without losing money?');
    await page.locator(`[data-skill-action="ai-ask"][data-id="${sid}"]`).click();
    await page.locator(`#skill-${sid} .coach-answer`).waitFor();
    assert.equal(bodies.at(-1).question, 'How do I test without losing money?');
    aiMode = 'down';
    await page.locator(`[data-skill-action="ai-next"][data-id="${sid}"]`).click();
    await page.locator(`#skill-${sid} .coach [role="alert"]`, { hasText: 'not set up' }).waitFor();
    aiMode = 'ok';
  });

  await check('follow-up: after 3 missed days Today nudges; "Log 10 minutes" logs and clears it', async () => {
    await page.clock.setSystemTime(new Date('2026-12-13T10:00:00+04:00'));
    await page.reload(); await page.waitForFunction(() => !!window.Istiqamah); await skip();
    await nav('progress');
    await page.locator('[data-panel="daily-habits"] > summary').click();
    await page.locator('#skill-nudge').waitFor();
    assert.match(await page.locator('#skill-nudge').innerText(), /no practice for 3 days/);
    await page.waitForTimeout(900); await page.screenshot({ path: path.join(shots, 'skills-nudge-en-light.png') });
    await page.locator('#skill-nudge [data-skill-action="log"]').click();
    assert.equal(await page.evaluate((id) => Istiqamah.getDay().values['skill-' + id], sid), 10);
    assert.equal(await page.locator('#skill-nudge').count(), 0);
  });

  await check('pause hides the habit, remove needs two taps; earlier days keep their records', async () => {
    await openSkills();
    await page.locator(`#skill-${sid} [data-skill-action="pause"]`).click();
    assert.equal(await page.evaluate((id) => Istiqamah.state.habits.some((h) => h.id === 'skill-' + id), sid), false);
    await page.locator(`#skill-${sid} [data-skill-action="resume"]`).click();
    assert.equal(await page.evaluate((id) => Istiqamah.state.habits.some((h) => h.id === 'skill-' + id), sid), true);
    await page.locator(`#skill-${sid} [data-skill-action="remove"]`).click();
    assert.equal((await st()).items.length, 1, 'first tap only arms');
    await page.locator(`#skill-${sid} [data-skill-action="remove"]`).click();
    assert.equal((await st()).items.length, 0);
    assert.equal(await page.evaluate(() => Istiqamah.state.days['2026-12-09'].values[Object.keys(Istiqamah.state.days['2026-12-09'].values).find((k) => k.startsWith('skill-'))]), 40);
    const before = JSON.parse(daysBefore);
    for (const k of Object.keys(before)) for (const f of Object.keys(before[k])) if (f !== 'values' && f !== 'snapshot') assert.deepEqual(await page.evaluate(([k, f]) => Istiqamah.state.days[k][f], [k, f]), before[k][f]);
  });

  await check('Today: recovery card after a weak day; goal set, done, celebrated; "Not today" hides it; credits fold', async () => {
    await page.evaluate(() => { const s = Istiqamah.state; s.profile.language = 'en'; s.settings.theme = 'light'; const hs = s.habits.map((h) => ({ ...h })); for (let i = 1; i <= 7; i++) { const k = Istiqamah.offsetDay(Istiqamah.today(), -i); const v = {}; hs.forEach((h, j) => { if (h.id === 'prayer-Fajr' || i > 3 || j % 4 === 0) v[h.id] = h.target; }); s.days[k] = { ...(s.days[k] || { journal: {}, adhkar: {}, kids: {} }), values: v, snapshot: hs }; } s.created = '2026-11-20T08:00:00.000Z'; Istiqamah.storage.save(); });
    await page.reload(); await page.waitForFunction(() => !!window.Istiqamah); await skip();
    await nav('progress');
    await page.locator('[data-panel="daily-habits"] > summary').click();
    await page.locator('#recovery').waitFor();
    const txt = await page.locator('#recovery').innerText();
    // 2.15.0: compact card: yesterday's %, encouragement and one tappable focus (no missed list).
    assert.match(txt, /Yesterday/); assert.match(txt, /consistency beats perfection/); assert.match(txt, /Focus next/);
    assert.doesNotMatch(txt, /What you missed/);
    assert.equal(await page.locator('#recovery .focus-go[data-goto-habit]').count(), 1);
    assert((await page.locator('#recovery').boundingBox()).height < 420, 'compact');
    assert.equal(await page.locator('.score-card').count(), 0, 'duplicate score card removed');
    assert.equal(await page.locator('.habits-card').count(), 1);
    await page.waitForTimeout(900); await page.screenshot({ path: path.join(shots, 'recovery-en-light.png') });
    const target = await page.locator('[data-recovery-action="set"]').getAttribute('data-target'), habit = await page.locator('[data-recovery-action="set"]').getAttribute('data-habit');
    assert(!habit.startsWith('prayer-') && !habit.startsWith('skill-'));
    await page.locator('[data-recovery-action="set"]').click();
    assert.deepEqual(await page.evaluate(() => Istiqamah.state.settings.recovery), { date: '2026-12-13', habit, target: +target });
    assert.equal(await page.evaluate(() => Istiqamah.validate(Istiqamah.state)), true);
    await page.locator('[data-recovery-action="done"]').click();
    await page.locator('#recovery.done').waitFor();
    assert(await page.evaluate(([h, tg]) => (Istiqamah.getDay().values[h] || 0) >= tg, [habit, +target]));
    await page.evaluate(() => { delete Istiqamah.state.settings.recovery; Istiqamah.storage.save(); });
    await page.reload(); await page.waitForFunction(() => !!window.Istiqamah); await skip();
    await nav('progress');
    await page.locator('[data-panel="daily-habits"] > summary').click();
    await page.locator('[data-recovery-action="dismiss"]').click();
    assert.equal(await page.locator('#recovery').count(), 0);
    await nav('settings');
    await openPanel(page, 'about'); // 2.25.0: Settings sections sit inside collapsed rows
    assert.equal(await page.locator('.credits-body a').first().isVisible(), false, 'credits hidden by default');
    await page.locator('.credits-fold > summary').click();
    assert.equal(await page.locator('.credits-body a').first().isVisible(), true);
  });

  await check('Skills fits 390px in all five languages, both themes; no runtime errors', async () => {
    await openSkills(); await page.locator('#skill-name').fill('Spoken Arabic'); await page.locator('[data-skill-action="create"]').click();
    for (const [lang, theme] of [['en', 'dark'], ['ar', 'light'], ['ur', 'dark'], ['ml', 'light'], ['hi', 'light']]) {
      await page.evaluate(([l, th]) => { Istiqamah.state.profile.language = l; Istiqamah.state.settings.theme = th; Istiqamah.storage.save(); }, [lang, theme]);
      await page.reload(); await page.waitForFunction(() => !!window.Istiqamah); await openSkills();
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), true, lang);
      if (lang === 'ar') { await page.waitForTimeout(900); await page.screenshot({ path: path.join(shots, 'skills-ar-light.png'), fullPage: true }); }
    }
    assert.deepEqual(errors, []);
  });

  console.log(`${n} Skills checks passed.`);
})().catch((e) => { console.error(e); process.exitCode = 1; }).finally(async () => { await browser?.close(); server.kill(); });

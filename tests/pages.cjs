// 2.46.0: Manzil marks, guide scenes, headings on the last pages, and long words at 360 px.
const { chromium } = require('playwright');
const assert = require('node:assert/strict'), fs = require('node:fs'), http = require('node:http'), path = require('node:path');
const root = path.join(__dirname, '..'), V = JSON.parse(fs.readFileSync(path.join(root, 'package.json'))).version;
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.woff2': 'font/woff2', '.webp': 'image/webp', '.svg': 'image/svg+xml' };
(async () => {
  const server = http.createServer((q, r) => { const f = path.join(root, decodeURIComponent(q.url.split('?')[0]).replace(/\/$/, '/index.html')); fs.readFile(f, (e, d) => { r.writeHead(e ? 404 : 200, { 'content-type': types[path.extname(f)] || 'application/octet-stream' }); r.end(d); }); }).listen(0);
  const base = `http://127.0.0.1:${server.address().port}/`;
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH, args: ['--no-sandbox'] });
  const errors = [];
  try {
    const context = await browser.newContext({ viewport: { width: 360, height: 780 }, timezoneId: 'Asia/Dubai', reducedMotion: 'reduce', serviceWorkers: 'block' }), page = await context.newPage();
    page.on('pageerror', (e) => errors.push(e.message));
    await page.clock.setFixedTime(new Date('2026-12-29T12:35:00+04:00'));
    await page.addInitScript((v) => localStorage.setItem('istiqamah.releaseSeen.' + v, 'seen'), V);
    await page.goto(base); await page.waitForFunction(() => !!window.Istiqamah);
    await page.locator('[data-action="skip-wizard"]').click(); await page.locator('[data-action="finish-wizard"]').click();
    await page.evaluate(() => { const s = Istiqamah.state; Object.assign(s.profile, { lat: 24.2075, lon: 55.7447, city: 'Al Ain', tz: 'Asia/Dubai', method: 'Dubai', language: 'ml' }); Istiqamah.storage.save(); });
    await page.reload(); await page.waitForFunction(() => !!window.Istiqamah);
    const open = async (id) => { await page.locator('.dock [data-id="tools"]').click(); await page.locator(`#more-hub [data-id="${id}"]`).first().click(); await page.locator('#main .lead').waitFor(); };

    await page.evaluate(() => { const d = document.createElement('p'); d.id = 'glyphs'; d.style.cssText = 'font-family:Amiri;position:absolute;top:0'; d.textContent = 'هُدࣰى نُورࣱ ضَلَـٰلࣲ'; document.body.append(d); });
    await page.evaluate(() => document.fonts.load('20px Amiri', 'هُدࣰى')); await page.waitForTimeout(200);
    const cdp = await context.newCDPSession(page); await cdp.send('DOM.enable'); await cdp.send('CSS.enable');
    const { root: doc } = await cdp.send('DOM.getDocument'), { nodeId } = await cdp.send('DOM.querySelector', { nodeId: doc.nodeId, selector: '#glyphs' });
    const { fonts } = await cdp.send('CSS.getPlatformFontsForNode', { nodeId });
    assert(fonts.length && fonts.every((f) => /Amiri/.test(f.familyName)), JSON.stringify(fonts));
    await page.evaluate(() => document.querySelector('#glyphs').remove());
    console.log('PASS the open tanween marks are drawn by the bundled font');

    for (const id of ['quran', 'prayers', 'manzil']) { await open(id); assert.equal(await page.locator('#main .now-set.art-tile .tile-art').count(), 1, id); }
    await open('prayers');
    assert.equal(await page.locator('.prayer-next h2').textContent(), 'അസ്വർ');
    assert.equal(await page.locator('.prayer-times time').evaluateAll((l) => l.filter((e) => e.getClientRects().length > 1).length), 0);
    console.log('PASS Quran, Prayer times and Manzil open in the new look; times stay on one line');

    for (const [id, n] of [['wudu', 6], ['umrah', 7], ['hajj', 16]]) {
      await open(id); await page.locator('.book-pills [data-topic]').first().waitFor();
      const label = await page.locator('.book-reader article > header label').first().evaluate((e) => ({ inside: e.getBoundingClientRect().right <= innerWidth - 8, cut: e.scrollWidth > e.clientWidth }));
      assert.deepEqual(label, { inside: true, cut: false }, id);
      await page.locator('.book-pills [data-topic]').evaluateAll((l) => l.length).then((c) => assert(c >= n, `${id} ${c}`));
      for (const key of await page.locator('.book-pills [data-topic]').evaluateAll((l) => l.map((e) => e.dataset.topic))) {
        await page.locator(`.book-pills [data-topic="${key}"]`).click();
        assert(await page.locator('.book-scene svg :is(path, circle, ellipse)').count() > 4, `${id} ${key}`);
        assert(!/={4,}|NaN|undefined/.test(await page.locator('.book-reader').innerHTML()), `${id} ${key}`);
      }
    }
    console.log('PASS guides show line drawings, no ruled lines, and a whole Done label');

    await page.locator('.dock [data-id="today"]').click();
    const split = () => page.evaluate(() => { const r = document.createRange(), bad = []; for (const e of document.querySelectorAll('.quick-jump-btn > span, .dr-row > span, .topic-name')) { const n = e.firstChild; if (!n || !e.getClientRects().length) continue; for (const m of n.data.matchAll(/\S+/g)) { r.setStart(n, m.index); r.setEnd(n, m.index + m[0].length); if (new Set([...r.getClientRects()].filter((q) => q.width > 1).map((q) => Math.round(q.top / 8))).size > 1) bad.push(m[0]); } } return bad; });
    const first = await page.locator('.quick-jump-btn > span, .dr-row > span').count(); assert(first > 5);
    assert.deepEqual((await split()).filter((w) => ['തസ്ബീഹ്', 'ഖുർആൻ'].includes(w)), []);
    await open('duas'); assert.deepEqual(await split(), []);
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), 360);
    console.log('PASS long words stay whole at 360 px');
    assert.deepEqual(errors, []);
  } finally { await browser.close(); server.close(); }
})().catch((e) => { console.error(e); process.exit(1); });

'use strict';
// 2.33.1: the website next to the app, and the offline copy it must never replace.
const { chromium } = require('playwright'), assert = require('node:assert/strict'), fs = require('node:fs'), { spawn } = require('node:child_process');
const base = 'http://127.0.0.1:8791', server = spawn('python3', ['-m', 'http.server', '8791', '--bind', '127.0.0.1'], { stdio: 'ignore' }); let browser;
(async () => {
  for (let i = 0; i < 50; i++) { try { if ((await fetch(base)).ok) break; } catch {} await new Promise((r) => setTimeout(r, 100)); }
  browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH, headless: true, args: ['--no-sandbox'] });
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, timezoneId: 'Asia/Dubai' }), page = await context.newPage(), problems = [];
  page.on('pageerror', (e) => problems.push(e.message)); page.on('response', (r) => { if (r.status() >= 400) problems.push(r.status() + ' ' + r.url()); });
  await page.goto(base + '/welcome/', { waitUntil: 'networkidle' });
  await page.evaluate(() => document.querySelectorAll('img').forEach((i) => { i.loading = 'eager'; })); await page.waitForTimeout(500);
  assert.equal(await page.locator('#times li').count(), 6); assert.match(await page.locator('#next').innerText(), /^(Fajr|Sunrise|Dhuhr|Asr|Maghrib|Isha) in /);
  const alAin = await page.locator('#times').innerText(); await page.locator('#city').selectOption({ label: 'London' }); assert.notEqual(await page.locator('#times').innerText(), alAin);
  assert.equal(await page.locator('#wall li').count(), 26); await page.waitForFunction(() => document.querySelectorAll('#wall svg.tile-art').length === 26); assert.equal(await page.evaluate(() => [...document.images].filter((i) => !i.naturalWidth).length), 0);
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false); assert.deepEqual(problems, []);
  // Install the app, visit the website and the privacy page, then go offline: the app must still open.
  await page.goto(base + '/'); await page.waitForFunction(() => !!window.Istiqamah); await page.evaluate(() => navigator.serviceWorker.ready); await page.waitForFunction(() => navigator.serviceWorker.controller, null, { timeout: 20000 }).catch(() => {});
  await page.reload(); await page.waitForFunction(() => !!window.Istiqamah && !!navigator.serviceWorker.controller);
  for (const path of ['/welcome/', '/privacy.html']) { await page.goto(base + path); await page.waitForTimeout(300); }
  await context.setOffline(true); server.kill(); await page.goto(base + '/'); await page.waitForFunction(() => !!window.Istiqamah, null, { timeout: 20000 });
  assert.equal(await page.locator('#main').count(), 1);
  console.log('PASS website: live times, city change, pictures, no overflow; app still opens offline after visiting other pages');
})().catch((e) => { console.error(e); process.exitCode = 1; }).finally(async () => { await browser?.close(); server.kill(); });

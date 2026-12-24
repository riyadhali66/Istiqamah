"use strict";
const assert = require("node:assert/strict");
const { spawn } = require("node:child_process");
const { existsSync } = require("node:fs");
const { chromium } = require("playwright");
const { navClick } = require("./nav-helper.cjs");

const port = process.env.DUA_TEST_PORT || "8770";
const origin = `http://127.0.0.1:${port}`;
const server = spawn("python3", ["-m", "http.server", port, "--bind", "127.0.0.1"], { stdio: "ignore" });

async function run() {
  for (let attempt = 0; attempt < 50; attempt++) {
    try { if ((await fetch(origin)).ok) break; } catch {}
    await new Promise((resolve) => setTimeout(resolve, 100));
  }
  const browser = await chromium.launch({
    executablePath: process.env.CHROMIUM_PATH || (existsSync("/usr/bin/chromium") ? "/usr/bin/chromium" : undefined),
    headless: true,
    args: ["--no-sandbox"],
  });
  try {
    const context = await browser.newContext({ viewport: { width: 360, height: 840 }, reducedMotion: "reduce" });
    await context.route((url) => url.origin !== origin, (route) => route.abort());
    await context.addInitScript(() => localStorage.setItem("istiqamah.releaseSeen.2.43.0", "seen"));
    const page = await context.newPage();
    // In the morning, Morning adhkar is the "Now" card and leaves the list, so the hour is fixed.
    await page.clock.setFixedTime(new Date("2026-12-24T20:00:00+04:00"));
    const errors = [];
    page.on("pageerror", (error) => errors.push(error.message));
    await page.goto(origin);
    await page.waitForFunction(() => !!window.Istiqamah);
    await page.locator('[data-draft="name"]').fill("Dua Test");
    await page.locator('[data-draft="city"]').fill("Dubai");
    await page.locator('[data-draft="city"]').blur();
    for (let step = 0; step < 3; step++) await page.locator('[data-action="wizard-next"]').click();
    await page.locator('[data-action="finish-wizard"]').click();
    const skip = page.locator('[data-action="ramadan-setup-skip"]');
    if (await skip.isVisible()) await skip.click();
    const openTool = async (id) => {
      await navClick(page, "tools");
      await page.locator(`[data-action="tool"][data-id="${id}"]`).first().click();
    };

    const facts = await page.evaluate(async () => {
      const library = Istiqamah.adhkarLibrary;
      const { recitedRefs } = await import("./js/read-aloud.js?v=2.43.0");
      const { TOPICS } = await import("./js/dua-topics.js?v=2.43.0");
      const topics = new Set(TOPICS.flatMap((topic) => topic.children.map(([id]) => id)));
      const prefs = Istiqamah.state.adhkarPrefs;
      const previous = prefs.category;
      prefs.category = "general";
      const legacyFilter = library.pickerCategory();
      prefs.category = previous;
      return {
        legacyFilter,
        total: library.entries.length,
        reviewed: new Set(library.entries.map((entry) => entry.reviewId)).size,
        unique: new Set(library.entries.map((entry) => entry.id)).size,
        discoverable: library.entries.every((entry) => entry.contexts.every((topic) => topics.has(topic))),
        legacyAvailable: !!library.resolve("seen-morning-17"),
        legacyListed: library.entries.some((entry) => entry.id === "seen-morning-17"),
        morningRecitationVerses: recitedRefs("reviewed-a12").length,
        fullKursi: library.entries.find((entry) => entry.reviewId === "A15").text.length > 300,
        reviewedTargets: library.entries.filter((entry) => entry.needsSourceReview).every((entry) => entry.count === null),
      };
    });
    assert.deepEqual(facts, {
      legacyFilter: "remembrance", total: 226, reviewed: 218, unique: 226, // 2.30.0: + restored حسبي الله (morning and evening)
      discoverable: true, legacyAvailable: true,
      legacyListed: true, morningRecitationVerses: 15, fullKursi: true, reviewedTargets: true,
    });

    await openTool("duas");
    const search = page.locator("#search-duas");
    await search.fill("سيد الاستغفار");
    const master = page.locator('#duas-results [data-library-entry="seen-morning-11"]');
    await master.waitFor();
    await master.locator(":scope > summary").click();
    assert.match(await master.locator(".dua-arabic").textContent(), /أَنْتَ رَبِّي/);
    await master.getByRole("button", { name: "Bookmark", exact: true }).click();
    await page.waitForSelector('#duas-results [data-library-entry="seen-morning-11"][open] button[aria-pressed="true"]');

    await page.keyboard.press("Escape"); // 2.31.1: close the full-screen dua first
    await page.locator('[data-search-clear="duas"]').click();
    const morning = page.locator('[data-library-nav="topic"][data-topic="morning"]');
    assert.equal(await morning.locator("svg.tile-art").isVisible(), true);
    await morning.click();
    const protection = page.locator('#duas-browse [data-library-entry="seen-morning-20"]');
    await protection.locator(":scope > summary").click();
    // 2.31.1: an opened dua fills the screen.
    assert.deepEqual(await protection.evaluate((d) => { const r = d.getBoundingClientRect(); return [getComputedStyle(d).position, r.top, Math.round(r.width) === innerWidth]; }), ["fixed", 0, true]);
    await protection.locator(".dua-more > summary").click(); // 2.31.0: Open counter lives in the ••• menu
    await protection.getByRole("button", { name: "Open counter" }).click();
    await page.locator('#dhikr [data-dhikr="tap"]').click();
    assert.equal(await page.evaluate(() => Istiqamah.getDay().adhkarCounts["seen-morning-20"]), 1);
    assert.equal(await page.evaluate(() => {
      const library = Istiqamah.adhkarLibrary;
      return library.count(library.resolve("seen-evening-20"));
    }), 0);
    await page.locator('#dhikr [data-dhikr="close"]').click();
    for (let i = 0; i < 20 && await page.locator("details.dua-pick[open]").count(); i++) { await page.keyboard.press("Escape"); await page.waitForTimeout(100); }
    // 2.31.2: counting keeps the reading position, and the action bar is always in view.
    const longDua = page.locator('.dua-browse-level details[data-library-entry]').first();
    if (await longDua.count()) {
      await longDua.locator(":scope > summary").click();
      await longDua.evaluate((e) => { e.scrollTop = 300; });
      const before = await longDua.evaluate((e) => e.scrollTop);
      assert(before > 0, "the test dua must be long enough to scroll");
      const bar = await longDua.locator(".dua-tap").boundingBox();
      assert(bar.y + bar.height <= page.viewportSize().height, "counter is in reach without scrolling");
      await longDua.locator(".dua-tap").click();
      assert.equal(await longDua.evaluate((e) => e.scrollTop), before);
      await page.keyboard.press("Escape");
    } else assert.fail("a topic list should be showing here"); // 2.31.1
    await page.getByRole("button", { name: "Bookmarks", exact: true }).click();
    await page.locator('#duas-browse [data-library-entry="seen-morning-11"]').waitFor();

    await openTool("dhikr");
    await page.locator("#search-dhikr").fill("اللهم بك أصبحنا");
    await page.locator('#dhikr-results [data-library-entry="seen-morning-9"]').waitFor();
    await page.locator('[data-search-clear="dhikr"]').click();
    await page.evaluate(async () => {
      const { session } = await import("./js/session.js?v=2.43.0");
      const { loadTranslations } = await import("./js/i18n.js?v=2.43.0");
      await loadTranslations("ar");
      session.lang = "ar";
      Istiqamah.render();
    });
    assert(await page.locator("#dhikr-view").getByText("أذكار الصباح", { exact: true }).first().isVisible());
    const overflow = await page.evaluate(() => {
      const main = document.querySelector("#dhikr-view");
      return [...main.querySelectorAll("*")].filter((el) => {
        if (el.closest(".dd-star, .tile-art")) return false; // drawings are clipped by their tile
        const rect = el.getBoundingClientRect();
        return rect.width && (rect.right > innerWidth + 1 || rect.left < -1);
      }).map((el) => [el.tagName, el.className, el.getBoundingClientRect().width]);
    });
    assert.deepEqual(overflow, []);
    assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
    await page.getByRole("button", { name: "أذكار الصباح" }).click();
    assert(await page.locator('#dhikr-browse [data-library-entry="seen-morning-20"]').isVisible());

    if (process.env.DUA_SCREENSHOT_DIR) {
      const folder = process.env.DUA_SCREENSHOT_DIR;
      await page.screenshot({ path: `${folder}/morning-ar.png` });
      await page.evaluate(async () => {
        const { session } = await import("./js/session.js?v=2.43.0");
        session.lang = "en";
        Istiqamah.render();
      });
      await page.locator('#dhikr-browse [data-library-entry="seen-morning-20"] > summary').click();
      await page.screenshot({ path: `${folder}/morning-en.png` });
    }
    assert.deepEqual(errors, []);
    console.log("PASS: replacement catalog, localized hierarchy, cross-library search, bookmarks, counters and mobile layout");
  } finally {
    await browser.close();
  }
}

run().catch((error) => {
  console.error(error);
  process.exitCode = 1;
}).finally(() => server.kill());

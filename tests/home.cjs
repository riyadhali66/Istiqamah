"use strict";
const assert = require("node:assert/strict");
const { spawn } = require("node:child_process");
const fs = require("node:fs");
const { chromium } = require("playwright");

const port = 8789;
const base = `http://127.0.0.1:${port}`;
const server = spawn("python3", ["-m", "http.server", String(port), "--bind", "127.0.0.1"], { stdio: "ignore" });
let browser, count = 0;
async function check(label, fn) {
  await fn();
  console.log(`PASS Home ${++count}: ${label}`);
}

(async () => {
  for (let attempt = 0; attempt < 50; attempt++) {
    if (await fetch(base).then((response) => response.ok).catch(() => false)) break;
    await new Promise((resolve) => setTimeout(resolve, 100));
  }
  browser = await chromium.launch({
    executablePath: process.env.CHROMIUM_PATH || undefined,
    headless: true,
    args: ["--no-sandbox"],
  });
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, timezoneId: "Asia/Dubai", reducedMotion: "reduce" });
  const page = await context.newPage(), errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await context.route((url) => url.origin !== base, (route) => route.abort());
  await context.addInitScript(() => localStorage.setItem("istiqamah.releaseSeen.2.45.0", "seen"));
  await page.clock.setFixedTime(new Date("2026-12-09T06:05:00+04:00"));
  await page.goto(base);
  await page.waitForFunction(() => !!window.Istiqamah);
  await page.locator('[data-action="skip-wizard"]').click();
  await page.locator('[data-action="finish-wizard"]').click();

  const closeDua = async () => { for (let i = 0; i < 20 && await page.locator("details.dua-pick[open]").count(); i++) { await page.keyboard.press("Escape"); await page.waitForTimeout(100); } }; // 2.31.1
  const home = async () => { await closeDua(); await page.locator('.dock [data-id="today"]').click(); };
  const feature = async (id) => { await closeDua(); return id === "more" ? page.locator('.dock [data-id="tools"]').click() : page.locator(`.quick-jump-btn[data-id="${id}"]`).click(); };
  const goToPrayer = async (name, offset = 0) => {
    const instant = await page.evaluate(({ name, offset }) => {
      const { prayerService, today } = Istiqamah;
      const date = name === "Sunrise" ? prayerService.sunrise(today()) : prayerService.calculate(today()).find((p) => p.name === name).date;
      return +date + offset;
    }, { name, offset });
    await page.clock.setFixedTime(new Date(instant));
    await page.waitForFunction((phase) => document.querySelector(".dash-hero")?.dataset.sky === phase, name.toLowerCase());
  };

  await check("clock fallback and live adhan/sunrise phases use the pine gradient", async () => {
    assert.equal(await page.locator(".dash-hero").getAttribute("data-sky"), "sunrise");
    await page.evaluate(() => {
      const app = Istiqamah;
      Object.assign(app.state.profile, { city: "Dubai", lat: 25.2048, lon: 55.2708, tz: "Asia/Dubai" });
      if (!app.storage.save()) throw new Error("Could not save test location");
      app.render();
    });
    for (const phase of ["Fajr", "Sunrise", "Dhuhr", "Asr", "Maghrib", "Isha"]) {
      await goToPrayer(phase, 1000);
      assert.equal(await page.locator("#sky-current").innerText(), phase);
      const image = await page.locator("#prayers-card").evaluate(el => getComputedStyle(el).backgroundImage);
      assert(image.includes("rgb(23, 77, 56)") && image.includes("rgb(14, 51, 37)"), image);
    }
    // 2.37.0: the sky follows the same phases: moon and stars at night, sun by day.
    for (const phase of ["Fajr", "Dhuhr", "Asr", "Maghrib", "Isha"]) {
      await goToPrayer(phase, 1000);
      const night = ["Fajr", "Isha"].includes(phase);
      assert.deepEqual([await page.locator(".sc-moon").isVisible(), await page.locator(".sc-stars i").first().isVisible(), await page.locator(".sc-sun").isVisible()], [night, night, !night], phase);
    }
  });

  await check("2.44.0: people walk to the masjid around the adhan, home after the prayer, and nobody is there in between", async () => {
    const at = (list, now) => page.evaluate(async ([list, now]) => (await import("./js/prayer.js?v=2.45.0")).prayerService.masjid(list.map((x) => ({ ...x, date: new Date(x.date) })), now), [list, now]);
    const base = Date.UTC(2026, 11, 24, 8), min = 6e4;
    for (const [name, steps] of Object.entries({ Asr: [[-11, ""], [-9, "in"], [17, "in"], [20, ""], [33, "out"], [48, ""]], Maghrib: [[-6, ""], [0, "in"], [7, ""], [20, "out"], [34, ""]], Fajr: [[20, "in"], [30, ""], [40, "out"], [60, ""]] }))
      for (const [m, want] of steps) assert.equal(await at([{ name, date: base }], base + m * min), want, `${name} ${m}`);
    for (const [ms, want] of [[60e3, "in"], [40 * 60e3, "out"], [90 * 60e3, ""]]) {
      await goToPrayer("Asr", ms);
      await page.waitForFunction((w) => document.querySelector(".dash-hero").dataset.masjid === w, want);
      assert.equal(await page.locator(".sc-people").isVisible(), !!want);
    }
    assert.equal(await page.locator(".hero-scene").getAttribute("aria-hidden"), "true");
    await goToPrayer("Asr", 60e3);
    const low = await page.evaluate(() => Math.max(...[...document.querySelectorAll(".wk:not(.extra)")].map((e) => e.getBoundingClientRect().bottom)) - document.querySelector(".nn-box:nth-child(2) .nn-label").getBoundingClientRect().top);
    assert(low <= 1, `feet stay above the text (${low})`);
  });

  await check("Today places the prayer card before habits, features and the next good deed", async () => {
    assert.equal(await page.locator(".dash-hero h1").innerText(), "Assalamu Alaikum");
    assert.equal(await page.locator(".dash-hero .prayer-chip, .dash #day-picker").count(), 0);
    assert.match(await page.locator(".hero-meta .date-text").innerText(), /1448 AH/);
    assert(await page.locator("#sky-count").isVisible());
    const cards = await page.locator(".dash").evaluate((el) => [...el.children].map((node) => node.id || node.classList[0]));
    assert.deepEqual(cards, ["sky", "quick-jump-card", "card", "daily-actions", "my-tree"]);
    assert.match(await page.locator(".day-rings").innerText(), /Today[\s\S]*Day streak[\s\S]*Prayers\s*\d\/5[\s\S]*Quran[\s\S]*pages[\s\S]*Habits/);
    assert.deepEqual(await page.locator(".quick-jump-btn").evaluateAll((tiles) => tiles.map((tile) => tile.dataset.feature)),
      ["quran", "duas", "dhikr", "tasbih", "manzil", "prayers", "qibla", "wudu", "salah", "umrah", "hajj", "qada", "guide", "reminders", "sources"]);
    // 2.27.1: Qibla sits between Prayers and Wudu, with the Worship tile's icon, styling and route.
    const qibla = page.locator('.quick-jump-btn[data-feature="qibla"]');
    assert.equal(await qibla.locator("use").getAttribute("href"), "#feature-qibla");
    const look = (el) => { const c = getComputedStyle(el), i = getComputedStyle(el.querySelector(".feature-art")); return [c.width, c.height, c.borderRadius, i.backgroundColor, i.borderRadius]; };
    assert.deepEqual(await qibla.evaluate(look), await page.locator('.quick-jump-btn[data-feature="prayers"]').evaluate(look));
    await qibla.scrollIntoViewIfNeeded();
    await qibla.click();
    await page.locator("#qibla-card").waitFor();
    await page.locator('.dock-pill [data-id="today"]').click();
    await page.locator(".quick-jump-card").waitFor();
    for (const width of [320, 390]) {
      await page.setViewportSize({ width, height: 844 });
      assert(await page.locator(".quick-jump-btn").evaluateAll((chips) => chips.every((chip) => chip.offsetWidth >= 44 && chip.offsetHeight >= 44)));
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), width);
    }
    await page.getByRole("button", { name: "View all prayer times" }).click();
    await page.locator("#prayer-times-card").waitFor();
    await home();
  });

  await check("2.21.1: one hero card holds now/next, location, Hijri date and View all", async () => {
    await home();
    await goToPrayer("Dhuhr", 60 * 60 * 1000);
    const card = page.locator(".dash-hero #prayers-card");
    assert.equal(await page.locator(".dash-hero > .card").count(), 1, "a single prayer card on the sky");
    assert.equal(await page.locator(".dash-hero .date-card").count(), 0, "no separate date card");
    assert.equal(await page.locator(".dash-hero > .loc-card").count(), 0, "no separate location card");
    assert.equal((await card.locator(".nn-box.now").innerText()).replace(/\s+/g, " ").replace(/\d.*/, "").trim(), "Now Dhuhr");
    assert.match(await card.locator(".hero-top #sky-current-time").innerText(), /^\d{1,2}:\d{2} (am|pm)$/);
    assert.match((await card.locator(".nn-box").nth(1).innerText()).replace(/\s+/g, " "), /^Next Asr \d{1,2}:\d{2} pm$/);
    assert.match(await card.locator("#sky-left").innerText(), /^\d+h \d+min left until Asr$/);
    // The bar is the share of the time between the two prayers that has passed: one hour of Dhuhr.
    const wait = await page.evaluate(() => { const p = Istiqamah.prayerService.calculate(Istiqamah.today()), at = (n) => +p.find((x) => x.name === n).date; return Math.round(36e7 / (at("Asr") - at("Dhuhr"))); });
    assert(Math.abs(parseFloat(await card.locator("#sky-bar").evaluate((e) => e.style.width)) - wait) <= 1);
    assert.equal(await card.locator(".hero-meta .loc-capsule").innerText(), "Dubai");
    assert.match(await card.locator(".hero-meta .date-text").innerText(), /1448 AH/);
    assert.equal(await card.locator(".prayer-chip, #day-picker").count(), 0);
    assert.equal((await card.locator(".hero-all").innerText()).replace(/\s+/g, " "), "View all prayer times →");
    assert.match((await page.locator(".dash-hero > .lead").innerText()), /December \d+\s+Assalamu Alaikum\s+One prayer at a time\./);
    // Card order inside: now/next + meta, then the prayers, then the link.
    const order = await card.evaluate((el) => ["hero-top", "now-next", "hero-times", "hero-all"].map((c) => [...el.querySelectorAll("*")].findIndex((n) => n.classList.contains(c))));
    assert(order.every((n, i) => n >= 0 && (!i || n > order[i - 1])), order.join(","));
    for (const sel of [".hero-meta .loc-capsule", ".hero-all"]) assert((await card.locator(sel).boundingBox()).height >= 44, sel);
    fs.mkdirSync("docs/screenshots/release-2.21.1", { recursive: true });
    await page.screenshot({ path: "docs/screenshots/release-2.21.1/home-2.21.1.png" });
  });

  await check("2.21.1: gold marks the current prayer, not the next one, and follows the clock", async () => {
    for (const phase of ["Dhuhr", "Asr", "Sunrise"]) {
      await goToPrayer(phase, 60000);
      await page.locator(".hero-all").click();
      await page.locator("#prayer-checks").waitFor();
      assert.equal(await page.locator("#day-picker").inputValue(), "2026-12-09");
      const active = await page.locator(".prayer-chip.now[aria-current=time]").evaluateAll(els => els.map(e => e.dataset.id));
      assert.deepEqual(active, phase === "Sunrise" ? [] : ["prayer-" + phase]);
      await home();
    }
  });

  await check("2.21.1: Dhikr and Duas headers open the Adab guide from a 44px Guide / Adab pill", async () => {
    for (const id of ["dhikr", "duas"]) {
      await home(); await feature(id);
      const pill = page.locator(".standalone-tool .guide-pill");
      await pill.waitFor();
      assert.equal(await pill.innerText(), "Guide / Adab");
      assert((await pill.boundingBox()).height >= 44);
      assert.equal(await pill.locator("svg use").getAttribute("href"), "#i-book");
      await pill.click();
      await page.locator("#adab-guide").waitFor();
      await page.keyboard.press("Escape");
      await page.waitForFunction(() => !document.querySelector("dialog[open] #adab-guide"));
    }
    await home();
    await goToPrayer("Isha", 1000); // leave the clock where the next checks expect it
  });

  await check("2.21.2: a touch that becomes a scroll leaves no tick; empty circles are crisp rings", async () => {
    await goToPrayer("Isha", 60 * 60 * 1000); // Isha on the selected prayer date
    await page.locator(".hero-all").click();
    const isha = page.locator('#prayer-checks [data-id="prayer-Isha"]');
    assert.equal(await isha.evaluate((e) => e.classList.contains("now")), true);
    // Inspect the immediate visual state before the clock can redraw the prayer card.
    assert.equal(await isha.evaluate((el) => {
      el.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true, pointerType: "touch" }));
      return el.classList.contains("pending");
    }), true, "optimistic fill on press");
    await isha.dispatchEvent("pointercancel", { bubbles: true, pointerType: "touch" });
    assert.equal(await isha.evaluate((e) => e.classList.contains("pending")), false, "scroll cancels the fill");
    await isha.dispatchEvent("pointerdown", { bubbles: true, pointerType: "touch" });
    await isha.dispatchEvent("pointerup", { bubbles: true, pointerType: "touch" });
    await page.waitForFunction(() => !document.querySelector('#prayer-checks [data-id="prayer-Isha"]').classList.contains("pending"));
    await page.waitForFunction(() => [...document.querySelectorAll("#prayer-checks .prayer-chip:not(.done) .chip-tick .icon")].every((e) => getComputedStyle(e).opacity === "0"), null, { timeout: 3000 }).catch(() => {});
    assert.equal(await page.locator("#prayer-checks .prayer-chip:not(.done) .chip-tick .icon").evaluateAll((els) => els.filter((e) => getComputedStyle(e).opacity !== "0").length), 0, "no tick on unprayed prayers");
    const ring = await isha.locator(".chip-tick").evaluate((e) => { const c = getComputedStyle(e); return [c.opacity, c.borderTopWidth, c.borderTopStyle]; });
    assert.equal(ring[0], "1"); assert.match(ring[1], /^1(\.5)?px$/); assert.equal(ring[2], "solid"); // 1.5px rounds to 1px at 1x
    await home(); await goToPrayer("Isha", 1000);
  });

  await check("2.21.2: times are 12-hour (\"6:47 pm\") by default; the Prayer times switch flips to 24h and back", async () => {
    await home();
    assert.match(await page.locator("#sky-current-time").innerText(), /^\d{1,2}:\d{2} pm$/);
    // 2.35.1: the clock is live; the box beside it keeps the current prayer's time.
    const clock = await page.evaluate(() => { const d = new Date(), h = d.getHours(); return `${h % 12 || 12}:${String(d.getMinutes()).padStart(2, "0")} ${h < 12 ? "am" : "pm"}`; });
    assert.equal(await page.locator("#sky-current-time").innerText(), clock, "the clock shows the current time");
    const start = await page.locator("#sky-prayer-time").innerText();
    assert.equal(start, await page.locator('.hero-time[data-name="Isha"] time').innerText(), "the Now box shows Isha's time");
    await goToPrayer("Isha", 2 * 3600e3 + 1000); // two hours into Isha: the clock moves on, the prayer time stays
    await page.waitForFunction((c) => document.querySelector("#sky-current-time")?.textContent !== c, clock);
    assert.equal(await page.locator("#sky-prayer-time").innerText(), start, "the prayer time does not move with the clock");
    assert.notEqual(await page.locator("#sky-current-time").innerText(), clock, "the clock moves");
    await goToPrayer("Isha", 1000);
    assert.equal(await page.locator("#sky-next").innerText(), "Fajr");
    assert.match(await page.locator("#sky-next-time").innerText(), /^\d{1,2}:\d{2} am$/);
    assert.match(await page.locator("#sky-left").innerText(), /left until Fajr$/);
    await page.locator('#prayers-card [data-action="prayer-times"]').last().click();
    await page.locator("#prayer-times-card").waitFor();
    for (const t of await page.locator("#prayer-checks .prayer-chip time").allInnerTexts()) assert.match(t, /^\d{1,2}:\d{2} (am|pm)$/, t);
    assert.match(await page.locator("#prayer-checks .sunrise-line time").innerText(), /^\d{1,2}:\d{2} am$/);
    await page.locator('[data-faith-action="time-format"][data-value="24h"]').click();
    await page.waitForFunction(() => /^\d{2}:\d{2}$/.test(document.querySelector("#prayer-times-card tbody time")?.textContent || ""));
    assert.equal(await page.evaluate(() => localStorage.getItem("istiqamah.timeFormat")), "24h");
    await home();
    assert.match(await page.locator("#sky-current-time").innerText(), /^\d{2}:\d{2}$/);
    await page.evaluate(() => localStorage.setItem("istiqamah.timeFormat", "12h"));
    await home();
    assert.match(await page.locator("#sky-current-time").innerText(), /(am|pm)$/);
  });

  await check("2.21.2: coordinates become a place name offline (24.22, 55.76 → Al Ain City); a typed city wins; never raw numbers", async () => {
    const saved = await page.evaluate(() => { const p = Istiqamah.state.profile, keep = { city: p.city, lat: p.lat, lon: p.lon }; Object.assign(p, { city: "", country: "", lat: 24.22, lon: 55.76 }); Istiqamah.storage.save(); localStorage.removeItem("istiqamah.placeName"); return keep; });
    await home();
    await page.waitForFunction(() => document.querySelector("#loc-capsule .loc-place")?.textContent === "Al Ain City");
    assert.deepEqual(await page.evaluate(() => JSON.parse(localStorage.getItem("istiqamah.placeName"))), { at: "24.220,55.760", name: "Al Ain City", country: "AE" });
    await home(); // cached: shows at once, no lookup
    assert.equal(await page.locator("#loc-capsule .loc-place").innerText(), "Al Ain City");
    assert.doesNotMatch(await page.locator(".dash-hero").innerText(), /\d+\.\d{2}, \d+\.\d{2}/);
    const { nearest } = await page.evaluate(async () => ({ nearest: (await import("./js/places.js?v=2.45.0")).nearest([["Far", 0, 0, "XX"]], 24.22, 55.76) }));
    assert.equal(nearest, null, "nothing within 40 km gives no name");
    await page.evaluate(() => { Istiqamah.state.profile.city = "My Town"; Istiqamah.storage.save(); });
    await home();
    assert.equal(await page.locator("#loc-capsule .loc-place").innerText(), "My Town");
    await page.evaluate((k) => { Object.assign(Istiqamah.state.profile, k); Istiqamah.storage.save(); }, saved);
    await home();
  });

  await check("2.21.2: alabaster top bar, pine hero card and day rings; Features above the fold", async () => {
    const glass = await page.locator(".dash-hero #prayers-card").evaluate((e) => { const c = getComputedStyle(e); return [c.backgroundImage, c.color, c.backdropFilter]; });
    assert(glass[0].includes("linear-gradient")); assert.equal(glass[1], "rgb(255, 255, 255)"); assert.match(glass[2], /blur\(14px\)/);
    assert.equal(await page.locator(".topbar").evaluate((e) => getComputedStyle(e).backgroundColor), "rgb(246, 245, 238)");
    // 2.39.0: the strip became day rings below Features; each ring shows its true share.
    const day = await page.evaluate(() => { const d = Istiqamah.getDay().values; return ["Fajr", "Dhuhr", "Asr", "Maghrib", "Isha"].filter((n) => d["prayer-" + n]).length; });
    assert.equal((await page.locator(".dr-row.ring-prayers b").innerText()).trim(), `${day}/5`);
    if (day) assert(await page.locator("svg .ring-prayers .bar").evaluate((e, n) => Math.abs(1 - e.getAttribute("stroke-dashoffset") / e.getAttribute("stroke-dasharray") - n / 5) < 0.01, day));
    else assert.equal(await page.locator("svg .ring-prayers .bar").count(), 0, "an empty ring has no dot");
    assert.equal(await page.locator(".dash-hero .prayer-log").count(), 0, "How did you pray? is not in the hero");
    await page.evaluate(() => scrollTo(0, 0));
    const tile = await page.locator('.quick-jump-btn[data-id="manzil"]').boundingBox(), dock = await page.locator("#sidebar").boundingBox();
    assert(tile.y + tile.height <= dock.y + 1, `Quick-jump above the fold (${tile.y + tile.height} vs ${dock.y})`);
    await page.screenshot({ path: "docs/screenshots/release-2.21.1/home-2.21.2.png" });
  });

  await check("only a confirmed missed prayer enters qada; Prayed completes the same log", async () => {
    const prompt = page.locator("#prayer-checkin .check-strip");
    assert.equal(await prompt.count(), 1);
    assert.match(await prompt.innerText(), /Prayed Maghrib/);
    assert.equal(await page.locator("#qada-reminder").count(), 0);
    await prompt.getByRole("button", { name: /Yes/ }).click();
    assert.equal(await page.evaluate(() => Istiqamah.getDay().values["prayer-Maghrib"]), 1);
    assert.match(await prompt.innerText(), /Prayed Asr/);
    assert.equal(await page.evaluate(() => Istiqamah.state.faith.qada.owed.Asr), 0);
    await prompt.getByRole("button", { name: "Missed" }).click();
    await page.locator("#qada-reminder").waitFor();
    assert.deepEqual(await page.evaluate(() => [Istiqamah.getDay().prayerStatus.Asr, Istiqamah.state.faith.qada.owed.Asr]), ["missed", 1]);
    assert.equal(await page.evaluate(() => Istiqamah.state.faith.qada.owed.Maghrib), 0);
    await page.locator("#qada-reminder").getByRole("button", { name: "Log qada" }).click();
    await page.locator("#qada-log").getByRole("button", { name: /Asr/ }).click();
    assert.equal(await page.evaluate(() => Istiqamah.state.faith.qada.made.Asr), 1);
    assert.equal(await page.locator("#qada-reminder").count(), 0);
  });

  await check("searchable Worship hub opens the shared qada tracker and groups tools in two columns", async () => {
    await feature("more");
    const hub = page.locator("#more-hub");
    assert.equal(await hub.locator(".worship-bento").evaluate((el) => getComputedStyle(el).gridTemplateColumns.split(" ").length), 2);
    await hub.locator("#more-search").fill("qada");
    assert.deepEqual(await hub.locator("li:visible").allTextContents(), ["Qada tracker"]);
    await hub.getByRole("button", { name: "Qada tracker" }).click();
    await page.locator('#progress-qada').waitFor();
    await page.locator('[data-panel="prayer-qada"] > summary').click();
    await page.locator('#qada-card [data-prayer="Fajr"][data-faith-action="add-past-prayer"]').click();
    await page.goBack();
    await page.locator('#progress-qada').waitFor();
    await page.locator('[data-panel="fast-qada"] > summary').click();
    const fasting = page.locator("#fast-qada-card");
    await fasting.locator("#fast-qada-year").fill("1447");
    await fasting.locator("#fast-qada-count").fill("3");
    await fasting.getByRole("button", { name: "Save" }).click();
    await fasting.getByRole("button", { name: "Log a make-up fast" }).click();
    assert.deepEqual(await page.evaluate(() => Istiqamah.ramadanService.qadaYears()), [
      { year: 1447, recorded: 0, added: 3, missed: 3, paid: 1, remaining: 2 },
    ]);
    await home();
    await page.locator("#qada-reminder").getByRole("button", { name: "Manage" }).click();
    await page.locator('[data-panel="fast-qada"] > summary').click();
    await fasting.getByText(/1447 AH/).waitFor();
  });

  await check("legacy make-up totals are allocated oldest first without rewriting records", async () => {
    const result = await page.evaluate(() => {
      const app = Istiqamah, state = app.state;
      const dayRecords = state.days, config = state.ramadanConfig;
      try {
        state.days = {
          "2025-03-01": { ramadanV3: { season: 1446, makeUpNeeded: true } },
          "2026-02-18": { ramadanV3: { season: 1447, makeUpNeeded: true } },
        };
        const { qadaYears, ...legacy } = config;
        state.ramadanConfig = { ...legacy, qadaPaid: 1 };
        return {
          rows: app.ramadanService.qadaYears().map(({ year, paid, remaining }) => [year, paid, remaining]),
          persistedYearData: "qadaYears" in state.ramadanConfig,
        };
      } finally {
        state.days = dayRecords;
        state.ramadanConfig = config;
      }
    });
    assert.deepEqual(result, { rows: [[1446, 1, 0], [1447, 0, 1]], persistedYearData: false });
    await home();
    assert.match(await page.locator("#qada-reminder").innerText(), /Ramadan 1447 AH · Missed 3 · Make-ups logged 1/);
  });

  await check("Dhikr browses the reviewed library by topic, with shared counts and no Guided mode", async () => {
    await feature("dhikr");
    const view = page.locator("#dhikr-view");
    // 2.30.0: Category → topic → reading (the reviewed library) replaced the four fixed category buttons.
    await view.locator('[data-library-nav="topic"][data-topic="after-prayer"]').click();
    const entries = view.locator("#dhikr-browse details[data-library-entry]");
    await entries.first().waitFor();
    assert(await entries.count() >= 5, "After salah lists its readings");
    const first = entries.first(), id = await first.getAttribute("data-library-entry");
    await first.locator(":scope > summary").click();
    assert.equal(await view.getByLabel("Guided mode").count(), 0);
    await first.locator(".dua-more > summary").click(); // 2.31.0: Open counter lives in the ••• menu
    await first.getByRole("button", { name: "Open counter" }).click();
    await page.locator('#dhikr [data-dhikr="tap"]').click();
    assert.equal(await page.evaluate((id) => Istiqamah.getDay().adhkarCounts[id], id), 1, "one shared counter per reading");
    await page.locator('#dhikr [data-dhikr="close"]').click();
  });

  await check("2.33.0: topics have their own pictures, and a set shows progress and resumes at the first unfinished reading", async () => {
    await home(); await feature("duas");
    const tiles = page.locator("#duas-view .topic-tile");
    assert.equal(await tiles.count(), 26);
    const art = await tiles.locator("svg.tile-art").evaluateAll((els) => els.map((e) => e.innerHTML)); // 2.42.0: line art
    assert.equal(new Set(art).size, 26, "no picture is shared"); assert(art.every((a) => a.length > 200 && !/NaN|undefined/.test(a)));
    // The round buttons show one section, both collections, and everything again.
    const group = (id) => page.locator(`#duas-sections [data-group="${id}"]`);
    await group("support").click(); assert.equal(await tiles.count(), 4); assert.equal(await group("support").getAttribute("aria-pressed"), "true");
    await page.locator('#duas-view [data-topic="illness"]').click(); await page.locator('[data-library-nav="back"]').click(); assert.equal(await tiles.count(), 4, "back returns to the section");
    await page.getByRole("button", { name: "Bookmarks" }).click(); assert.equal(await tiles.count(), 0); assert.equal(await page.locator('#duas-sections [aria-pressed="true"]').count(), 1);
    await group("all").click(); assert.equal(await tiles.count(), 26);
    const total = await page.evaluate(() => { const L = Istiqamah.adhkarLibrary, list = L.list("sleep"); L.set(list[0], L.target(list[0]) || 1); return list.length; });
    await home(); await feature("dhikr");
    if (await page.locator('[data-library-nav="back"]').count()) await page.locator('[data-library-nav="back"]').click(); // the topic opened above is remembered
    const row = page.locator('#dhikr-view .set-row[data-topic="sleep"]');
    assert.equal(await row.locator("small").innerText(), `1 of ${total}`);
    await row.click();
    assert.equal(await page.locator(".dua-no.done").count(), 1, "a finished reading shows a tick"); assert.equal(await page.locator(".dua-no").nth(1).innerText(), "2");
    await page.locator('[data-set-start="sleep"]').click();
    assert.equal(await page.locator("details.dua-pick[open]").getAttribute("data-library-entry"), await page.evaluate(() => Istiqamah.adhkarLibrary.list("sleep")[1].id));
    await closeDua();
  });

  await check("Dua situations, search and bookmarks use bundled entries; Rabbana is verbatim Quran", async () => {
    await home();
    await feature("duas");
    const view = page.locator("#duas-view");
    await view.locator("#search-duas").fill("debt");
    // 2.30.0: reviewed library cards fold open before their buttons show.
    const row = view.locator("#duas-results details[data-library-entry]").first();
    const id = await row.getAttribute("data-library-entry");
    await row.locator(":scope > summary").click();
    await row.getByRole("button", { name: "Bookmark", exact: true }).click();
    await view.locator("#search-duas").fill("");
    await view.getByRole("button", { name: "Bookmarks" }).click();
    assert(await view.locator(`[data-library-entry="${id}"]`).isVisible());
    await closeDua(); // 2.31.1: the bookmarked dua is open full screen
    await view.getByRole("button", { name: "Rabbana duas" }).click();
    const first = view.locator('[data-rabbana="2:127"]');
    await first.waitFor();
    await first.locator(":scope > summary").click(); // 2.30.0: Rabbana cards fold open too
    const corpus = JSON.parse(fs.readFileSync("data/quran/quran-uthmani.json"));
    assert.equal(await first.locator(".quote").textContent(), corpus.text[1][126]);
    await first.getByRole("button", { name: "Bookmark", exact: true }).click();
    await view.getByRole("button", { name: "Bookmarks" }).click();
    assert(await first.isVisible());
    assert.equal(await page.locator("#dhikr-view").count(), 0);
  });

  await check("Adab shows bundled references for both timing and etiquette", async () => {
    await home();
    await feature("more");
    await page.getByRole("button", { name: "Adab & guides" }).click();
    const guide = page.locator("#adab-guide");
    await guide.getByText("Dua etiquette").waitFor();
    assert.equal(await guide.locator("[data-guide-reference] .source").count(), 2);
    assert.match(await guide.locator("#adab-etiquette .source").innerText(), /Quran 7:55/);
    const source = await page.evaluate(() => {
      const e = Istiqamah.adhkarLibrary.resolve("azkar-5f4c8bd3bb1fc1b4f284");
      return [e.text, e.reference];
    });
    assert.equal(await guide.locator("[data-guide-reference] .quote").first().textContent(), source[0]);
    assert.equal(await guide.locator("[data-guide-reference] .source").first().textContent(), source[1]);
    await page.locator("#modal").getByRole("button", { name: "Close" }).click();
  });

  await check("notification action and body clicks complete today's prayer; stale clicks do not", async () => {
    await home();
    await page.evaluate(() => navigator.serviceWorker.ready.then(() => true));
    await page.waitForFunction(() => !!navigator.serviceWorker.controller);
    const worker = context.serviceWorkers()[0];
    const key = await page.evaluate(() => Istiqamah.today());
    for (const [prayer, action, day, done] of [
      ["Dhuhr", "PRAYER_TRACK", key, true],
      ["Fajr", "", key, true],
      ["Isha", "PRAYER_TRACK", "2026-12-08", false],
    ]) {
      await worker.evaluate(({ prayer, action, day }) => new Promise((resolve, reject) => {
        const event = new Event("notificationclick");
        Object.assign(event, {
          action, notification: { data: { type: "PRAYER_TRACK", prayer, day }, close() {} },
          waitUntil(operation) {
            // Chromium reserves window focus for trusted notification clicks.
            operation.then(resolve, (error) => error.name === "InvalidAccessError" ? resolve() : reject(error));
          },
        });
        self.dispatchEvent(event);
      }), { prayer, action, day });
      if (done) await page.waitForFunction(name => Istiqamah.getDay().values["prayer-" + name] === 1, prayer);
      assert.equal(await page.evaluate(name => !!Istiqamah.getDay().values["prayer-" + name], prayer), done);
    }
    await page.goto(`${base}/?prayerTrack=Isha&prayerDay=${key}`);
    await page.locator(".hero-all").click();
    await page.locator('.prayer-chip[data-id="prayer-Isha"][aria-pressed="true"]').waitFor();
    assert.equal(new URL(page.url()).search, "");
  });

  await check("all five catalogs match, and the new worker serves the worship views offline", async () => {
    const catalogs = ["en", "ar", "ur", "ml", "hi", "ta", "bn", "id", "tr"].map((lang) => JSON.parse(fs.readFileSync(`js/i18n/${lang}.json`)));
    for (const catalog of catalogs) assert.deepEqual(Object.keys(catalog).sort(), Object.keys(catalogs[0]).sort());
    assert(catalogs.every((catalog) => catalog["Did you pray {prayer}?"].includes("{prayer}") && catalog["What's new in 2.45.0"]));
    assert(await page.evaluate(async () => (await caches.keys()).includes("istiqamah-v2-45-0")));
    await context.setOffline(true);
    await page.reload();
    await feature("duas");
    await page.getByRole("button", { name: "Rabbana duas" }).click();
    await page.locator('[data-rabbana="2:127"]').waitFor();
    await page.setViewportSize({ width: 320, height: 844 });
    await page.evaluate(async () => {
      const { loadTranslations } = await import("./js/i18n.js?v=2.45.0");
      const { session } = await import("./js/session.js?v=2.45.0");
      await loadTranslations("ar");
      session.lang = "ar";
      session.state.settings.theme = "dark";
      Istiqamah.render();
    });
    await home();
    assert.equal(await page.locator("html").getAttribute("dir"), "rtl");
    await feature("more");
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), 320);
    await page.locator('#more-hub [data-id="dhikr"]').click();
    await page.locator("#dhikr-browse").waitFor(); // 2.30.0: reviewed library browse view
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), 320);
    assert.deepEqual(errors, []);
  });
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
}).finally(async () => {
  await browser?.close();
  server.kill();
});

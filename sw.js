"use strict";
const CACHE = "istiqamah-v2-41-0";
const SHELL = [
  "./",
  "./index.html",
  "./manifest.webmanifest",
  "./icon.svg",
  "./icon-dark.svg",
  "./icon-192.png",
  "./icon-512.png",
  "./brand-mark.png",
  "./privacy.html",
  "./media/dhikr/rizq.mp4",
  "./media/dhikr/sleep.mp4",
  "./media/dhikr/morning.mp4",
  "./media/dhikr/forgiveness.mp4",
  "./js/native-platform.js",
  "./js/native-model.js",
  "./js/native.js",
  "./js/ui/native.js",
  "./js/boot-2.41.0.js",
  "./js/release.js",
  "./js/migrations.js",
  "./js/adhkar-data.js",
  "./js/reviewed-adhkar.js",
  "./js/dua-topics.js",
  "./js/ui/dua-library.js",
  "./js/adhkar-library.js",
  "./js/adhkar.js",
  "./js/faith-model.js",
  "./js/faith.js",
  "./js/faith-events.js",
  "./js/growth-model.js",
  "./js/growth.js",
  "./js/growth-events.js",
  "./js/library-events.js",
  "./js/skills-events.js",
  "./js/recovery-events.js",
  "./js/recovery-model.js",
  "./js/recovery.js",
  "./js/dhikr-model.js",
  "./js/feeling-model.js",
  "./js/dua-search.js",
  "./js/read-aloud.js",
  "./js/translation-pref.js",
  "./js/skills-model.js",
  "./js/skills.js",
  "./js/online-config.js",
  "./js/sunnahsource-model.js",
  "./js/sunnahsource.js",
  "./js/app.js",
  "./js/backup-crypto.js",
  "./js/config.js",
  "./js/content.js",
  "./js/dates.js",
  "./js/engine.js",
  "./js/hadith.js",
  "./js/hijri.js",
  "./js/places.js",
  "./data/places/index.json",
  "./data/places/20_30.json",
  "./data/places/20_40.json",
  "./data/places/20_50.json",
  "./js/i18n/ar.json",
  "./js/i18n/bn.json",
  "./js/i18n/en.json",
  "./js/i18n/hi.json",
  "./js/i18n/id.json",
  "./js/i18n/ml.json",
  "./js/i18n/ta.json",
  "./js/i18n/tr.json",
  "./js/i18n/ur.json",
  "./js/i18n.js",
  "./js/offline.js",
  "./js/optional-content.js",
  "./js/prayer.js",
  "./js/quran.js",
  "./js/ramadan-model.js",
  "./js/ramadan.js",
  "./js/records.js",
  "./js/reminders.js",
  "./js/schedule.js",
  "./js/session.js",
  "./js/navigation.js",
  "./js/snapshots.js",
  "./js/storage.js",
  "./js/ui/backups.js",
  "./js/ui/charts.js",
  "./js/ui/core.js",
  "./js/ui/motion.js",
  "./js/routine-model.js",
  "./js/tree-model.js",
  "./js/ui/tree.js",
  "./js/ui/scene.js",
  "./js/ui/breeze.js",
  "./assets/hero/mosque.webp",
  "./assets/hero/palm.webp",
  "./js/ui/routine.js",
  "./js/ui/method.js",
  "./js/ui/art.js",
  "./js/ui/cards.js",
  "./js/ui/downloads.js",
  "./js/ui/faith.js",
  "./js/ui/growth.js",
  "./js/ui/fasting.js",
  "./js/ui/footer.js",
  "./js/ui/heading.js",
  "./js/ui/kids.js",
  "./js/ui/library.js",
  "./js/ui/skills.js",
  "./js/ui/recovery.js",
  "./js/ui/dhikr-modal.js",
  "./js/ui/dhikr-scenes.js",
  "./js/ui/feeling.js",
  "./js/ui/dua-search-ui.js",
  "./js/ui/dashboard.js",
  "./js/ui/tasbih-stage.js",
  "./js/ui/daily-dhikr.js",
  "./js/ui/dhikr-picker.js",
  "./js/adhkar-tarefe.js",
  "./js/ui/goto.js",
  "./js/ui/rhythm.js",
  "./js/ui/toolkit.js",
  "./js/ui/manzil.js",
  "./js/ui/quran.js",
  "./data/quran/surahs.json",
  "./data/quran/juzs.json",
  "./data/quran/quran-uthmani.json",
  "./data/quran/quran-en.json",
  "./data/manzil.json",
  "./js/ui/reminder-sheet.js",
  "./js/ui/search.js",
  "./js/ui/inspiration.js",
  "./js/dhikr-feedback.js",
  "./js/tracking.js",
  "./js/ui/onboarding.js",
  "./js/ui/progress.js", // Compact Progress panels share the offline shell.
  "./js/ui/ramadan.js",
  "./js/ui/reflections.js",
  "./js/ui/review.js",
  "./js/ui/settings.js",
  "./js/ui/shell.js",
  "./js/ui/tasbih.js",
  "./js/ui/today.js",
  "./js/ui/tools.js",
  "./js/ui/book.js",
  "./assets/guides-3d/arafah.webp",
  "./assets/guides-3d/book.webp",
  "./assets/tree/1.webp",
  "./assets/tree/2.webp",
  "./assets/tree/3.webp",
  "./assets/tree/4.webp",
  "./assets/tree/5.webp",
  "./assets/tree/6.webp",
  "./assets/tree/7.webp",
  "./assets/tree/8.webp",
  "./assets/tree/9.webp",
  "./assets/topics/after-prayer.webp",
  "./assets/topics/beginning-prayer.webp",
  "./assets/topics/bereavement.webp",
  "./assets/topics/clothing.webp",
  "./assets/topics/during-prayer.webp",
  "./assets/topics/end-prayer.webp",
  "./assets/topics/evening.webp",
  "./assets/topics/family.webp",
  "./assets/topics/fasting.webp",
  "./assets/topics/food.webp",
  "./assets/topics/gatherings.webp",
  "./assets/topics/greetings.webp",
  "./assets/topics/guidance.webp",
  "./assets/topics/hardship.webp",
  "./assets/topics/home.webp",
  "./assets/topics/illness.webp",
  "./assets/topics/lavatory.webp",
  "./assets/topics/morning.webp",
  "./assets/topics/mosque.webp",
  "./assets/topics/purification.webp",
  "./assets/topics/remembrance.webp",
  "./assets/topics/sleep.webp",
  "./assets/topics/special-prayers.webp",
  "./assets/topics/tasbih.webp",
  "./assets/topics/travel.webp",
  "./assets/topics/waking.webp",
  "./assets/topics/weather.webp",
  "./assets/guides-3d/bow.webp",
  "./assets/guides-3d/ihram.webp",
  "./assets/guides-3d/kaaba.webp",
  "./assets/guides-3d/mina.webp",
  "./assets/guides-3d/night.webp",
  "./assets/guides-3d/prostration.webp",
  "./assets/guides-3d/seated.webp",
  "./assets/guides-3d/itidal.webp",
  "./assets/guides-3d/standing.webp",
  "./assets/guides-3d/takbir.webp",
  "./assets/guides-3d/wash.webp",
  "./data/guides-v2/ar.json",
  "./data/guides-v2/bn.json",
  "./data/guides-v2/en.json",
  "./data/guides-v2/hi.json",
  "./data/guides-v2/id.json",
  "./data/guides-v2/ml.json",
  "./data/guides-v2/ta.json",
  "./data/guides-v2/tr.json",
  "./data/guides-v2/ur.json",
  "./js/ui/top.js",
  "./js/ui/views.js",
  "./js/ui/wealth.js",
  "./js/ui/words.js",
  "./js/utils.js",
  "./css/app.css",
  "./data/adhkar.json",
  "./data/hadith.json",
  "./data/names.json",
  "./data/quran.json",
  "./data/quran-meta.json",
  "./data/ramadan-dua.json",
  "./vendor/adhan.js",
  "./vendor/amiri.woff2",
  "./vendor/arabic-core.js",
  "./vendor/chart.js",
  "./vendor/inter.woff2",
];
self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(CACHE)
      .then((cache) =>
        cache.addAll(
          SHELL.map((path) => new Request(path, { cache: "reload" })),
        ),
      ),
  );
});
self.addEventListener("message", event => { if(event.data?.type === "SKIP_WAITING") self.skipWaiting(); });
self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((key) => key.startsWith("istiqamah-") && key !== CACHE)
            .map((key) => caches.delete(key)),
        ),
      )
      .then(() => self.clients.claim()),
  );
});
self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  // Online library and coach requests are handled by their own modules, never cached here.
  if (url.pathname.includes("/api/")) return;
  if (url.origin === self.location.origin) {
    event.respondWith(
      caches.open(CACHE).then(async (cache) => {
        // Prefer fresh HTML online; preserve the last working page for offline use.
        // 2.33.1: only the app's own page. The website (welcome/) and privacy page are separate:
        // saving them here replaced the app when offline.
        const home = new URL("./", self.registration.scope).pathname;
        const appPage = url.pathname === home || url.pathname === home + "index.html";
        if (request.mode === "navigate" && !appPage) {
          try { return await fetch(request); }
          catch (error) { const saved = await cache.match(request, { ignoreSearch: true }); if (saved) return saved; throw error; }
        }
        if (appPage) {
          const controller = new AbortController();
          const timeout = setTimeout(() => controller.abort(), 5000);
          try {
            const response = await fetch(request, {
              cache: "no-cache",
              signal: controller.signal,
            });
            if (!response.ok) throw new Error("Page unavailable");
            await cache.put("./index.html", response.clone());
            return response;
          } catch (error) {
            const cached = await cache.match("./index.html");
            if (cached) return cached;
            throw error;
          } finally {
            clearTimeout(timeout);
          }
        }
        const cached = await cache.match(request, { ignoreSearch: true });
        if (cached) return cached;
        const response = await fetch(request);
        if (response.ok) await cache.put(request, response.clone());
        return response;
      }),
    );
  } else if (
    ["cdn.jsdelivr.net", "everyayah.com", "cdn.islamic.network"].includes(
      url.hostname,
    )
  ) {
    event.respondWith(
      caches.open(CACHE).then(async (cache) => {
        const cached = await cache.match(request, { ignoreSearch: true });
        if (cached) return cached;
        const response = await fetch(request);
        if (response.ok || response.type === "opaque") {
          try {
            await cache.put(request, response.clone());
          } catch {}
        }
        return response;
      }),
    );
  }
});

self.addEventListener("notificationclick", (event) => {
  const { type, day, prayer } = event.notification.data || {};
  if (type !== "PRAYER_TRACK" || (event.action && event.action !== "PRAYER_TRACK") ||
      !/^\d{4}-\d{2}-\d{2}$/.test(day) || !["Fajr", "Dhuhr", "Asr", "Maghrib", "Isha"].includes(prayer)) return;
  event.notification.close();
  event.waitUntil((async () => {
    const home = new URL("./", self.registration.scope);
    const windows = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
    const client = windows.find(({ url }) => {
      const page = new URL(url);
      return page.origin === home.origin && [home.pathname, home.pathname + "index.html"].includes(page.pathname);
    });
    if (client) {
      client.postMessage({ type, day, prayer });
      return client.focus();
    }
    home.search = new URLSearchParams({ prayerTrack: prayer, prayerDay: day });
    return self.clients.openWindow(home.href);
  })());
});

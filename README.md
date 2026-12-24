# Istiqamah 2.37.1

**Progress** shows your score, weekly rhythm, daily habits, Qada balances and wellbeing. Select a row to manage habits, record missed prayers or fasts, see feeling history, review monthly goals or share a summary. Use Back to return to the overview.

A local-first companion for small, consistent steps. English, Arabic, Urdu, Malayalam, Hindi, Tamil, Bengali, Indonesian and Turkish; mobile, RTL, dark mode, offline use. No account or analytics. The only server code is an optional Cloudflare Worker for the online library and the opt-in AI skills coach.

Run `python3 tools/serve.py` (Windows: `py tools/serve.py`) and open http://localhost:8000. Python's basic static server also works. Use HTTPS for a public installation. No build step is required.

**New in 2.36.0** • My tree: a seed on Today that grows into a fruit tree as good deeds are ticked.

**New in 2.33.0** • Duas with every topic on one page and its own picture; Dhikr with today's sets and progress; a new Mihrab logo.

**New in 2.32.0** • The sun's path and all five times on the prayer card; on Android, the full azan and a home screen prayer widget.

**New in 2.31.0** • A dua reader: one dua at a time with Listen, a one-tap counter and Previous / Next.

**New in 2.30.0** • A reviewed Duas and Dhikr library: 217 readings by topic, searchable, with pictures, sources and counters.

**New in 2.29.0** • Android prayer card: a rich notification at each prayer and at sunrise with the time, city, the sun's path and the next prayer, plus Mark as prayed.

**New in 2.28.1** • The prayer card shows the live clock, with "Isha since 6:47 pm" underneath.

**New in 2.28.0** • A compact Progress tab (about 1.7 screens instead of 6): daily habits, qada and wellbeing at a glance, with each editor opening in its own view.

**New in 2.27.1** • Qibla in the Today Features row (between Prayers and Wudu) and an upright I'tidal picture in the Salah guide.

**New in 2.27.0** • A calmer Pine Green & Champagne Gold look: warm alabaster, a pine-green prayer card with a champagne-gold watermark, a stepped-arch crescent logo and two-tone feature icons.

**New in 2.26.0** • Today and Worship open four illustrated readers for Wudu, Salah, Umrah, and Hajj with selected supplications. Choose a topic in the sticky strip, use Previous and Next, or browse All in Wudu and Salah. Checkmarks stay on this device. Open the evidence panels for references. The illustrative scenes are separate from the supplied text.

[Worship](docs/screenshots/release-2.26.0/worship.png) · [Wudu](docs/screenshots/release-2.26.0/wudu.png) · [Salah](docs/screenshots/release-2.26.0/salah.png) · [Umrah](docs/screenshots/release-2.26.0/umrah.png) · [Hajj](docs/screenshots/release-2.26.0/hajj.png)

Run `node tools/parse-full-book-9lang.mjs` to rebuild `data/guides-v2` from `namaskaram_and_hajj_umra_full_book_9_languages.txt`. The parser pins the source digest and uses a separate line index for each edition. Review the boundaries before changing editions. The web build ships the nine packs and thirteen WebP illustrations. `npm run test:guides` checks reproducibility, exact reconstruction, offline rendering, topic navigation and mobile screenshots. Transliteration and glossary coverage follow each edition. Fidelity checks do not authenticate religious references.

**New in 2.24.0** • Swipe through ten tools on Today. Open Prayers to choose a date or check all five prayers. Progress puts the charts inside Consistency & Rhythm. The Quran shortcuts add pages to the existing daily record. The +1 Juz shortcut estimates 20 pages, adjustable with the stepper.

When an Arabic voice is unavailable, Listen highlights the reading and plays a short chime where supported. Relieving has no verified entry in the current offline bundle. The category explains this when opened.

[Today](docs/screenshots/release-2.24.0/tab-today.png) · [Worship](docs/screenshots/release-2.24.0/tab-worship.png) · [Duas](docs/screenshots/release-2.24.0/tab-duas.png) · [Dhikr](docs/screenshots/release-2.24.0/tab-dhikr.png) · [Progress](docs/screenshots/release-2.24.0/tab-progress.png) · [Settings](docs/screenshots/release-2.24.0/tab-settings.png)

**New in 2.23.0** • Today keeps intention checks, the next deed, Qada and Feeling together. Tap the score strip to manage goals, review your week or log missed prayers and fasts. Worship puts Prayers first and gives Adab, Smart Reminders and Sources their own shortcuts.

[Feature inventory and UX review](docs/inventory-2.23.0.md) · [Mobile screenshots](docs/screenshots/release-2.23.0)

**New in 2.22.0:** organized 4-tab architecture (Today, Worship, Progress, Settings) with one home per feature, no floating gear/FAB, 2-column Worship Bento shelf, Qada + daily intentions on Progress, and 12h/24h switch in Settings.

**New in 2.21.2:** one glass sky on Today with a slim score strip and Features above the fold; 12-hour times (24h optional); place names instead of coordinates, offline (GeoNames, CC BY 4.0).

**New in 2.21.1:** Today shows the current prayer, countdown, location, date and your five prayers in one card; gold marks the prayer whose time it is; Dhikr and Duas open the Adab guide from their header.

**New in 2.21.0:** Today follows the prayer times with a changing sky and one prayer card. Confirm missed prayers before they enter qada, track Ramadan make-up fasts by Hijri year, and open separate Dhikr and Dua views from Home or the searchable More hub. Prayer check-in notifications can mark a prayer as prayed.

**New in 2.20.0:** the full Quran offline: 114 surahs and 30 juz, Tanzil Uthmani Arabic with Pickthall's English, bookmarks, continue reading, font size and a daily count of ayahs read.

**New in 2.19.0:** Refined Emerald, a calmer palette in light and dark. On phones: a frosted sticky header, a full-width tab bar, and windows that slide up as swipeable sheets.

**New in 2.18.0:** a new sidebar on larger screens: a pillars mark, "Dunya & Akhirah", clearer navigation with Quick tools in the list, and the app version at a glance.

**New in 2.17.0:** choose all your reminders from the bell, organise the Daily Toolkit (2 × 2, 3 × 3 or pills; drag, pin, hide), search everything from the header (with optional voice), and browse and share the daily verse, hadith and Name of Allah as clean image cards.

**New in 2.16.0:** Manzil, the verses of protection and ruqyah with an addendum, in a quiet reader (scroll or one verse at a time, text size, English on or off) that counts toward today's intentions.

**New in 2.15.0:** a redesigned Today with a clearer header, a prayer-anchored Daily Rhythm, a Daily Toolkit, mood orbs, full-width intentions, stacked daily cards, a time-aware daily dhikr and skills chosen during setup.

**New in 2.14.0:** iqama and sunrise times, optional prayer check-in and sunrise reminders on Android, a Friday salawat reminder, Shaykh At-Tarefe's morning and evening adhkar sets, and a remembered translation language.

**New in 2.13.0:** a clearer "Choose dhikr" sheet with search, category chips and a card for each dhikr showing when it is said, how many times, a clean Arabic preview and the start of its translation.

**New in 2.12.0:** Tasbih has Dhikr and Free modes, 12 beads that light up toward your target, Undo, a check before Reset and a Screen on button. A Daily dhikr card on Today and Duas opens the counter in one tap.

**New in 2.11.0:** fixes from a full app review: clearer Progress day states, no false missed prayers after setting up near midnight, a Write a reflection button, friendly prayer method names and a clearer Qibla setup.

**New in 2.10.0:** the Tasbih counter sits on the same calm animated scenes as the full-screen dhikr counter, with a ring, a soft tap sound and a light vibration.

**New in 2.9.0:** a new logo and a calmer bento Today: emerald header, prayers as chips, habit cards, a swipeable verse, hadith and Name of Allah, and a quick-tools menu with the focus timer.

**New in 2.8.0:** a Feeling check-in on Today that gives a Quran verse and a dhikr for how you feel; search, clear translations and Play on every dua and dhikr.

**New in 2.7.1:** the dhikr counter's four detailed scenes are short films that move forward with every tap.

**New in 2.7.0:** a full-screen dhikr counter: tap a dhikr or dua to count it over a calm scene that moves forward with every count (desert sunrise for rizq, night sky for sleep, morning hills, rain to rainbow for forgiveness), with a soft tap sound you can mute and a light vibration.

**New in 2.6.0:** a Skills coach in Toolkit: tell it what you want to learn and it builds a step-by-step plan and a small daily practice, follows up when you miss days, and can ask an optional AI coach that never sees your name or records.

**New in 2.5.0:** a calmer redesign (see [DESIGN.md](DESIGN.md)): the top of Today takes the colours of the current prayer, a floating dock with a Toolkit button, and gentle motion when you complete a deed.

**New in 2.4.0:** an optional online library from SunnahSource (Toolkit → Online library, off by default): Quran translations, tafseer, word by word, topics, hadith, duas, Prophets, Sahaba, Seerah, 99 Names, Six Kalimas and baby names. Setup: [docs/SUNNAHSOURCE.md](docs/SUNNAHSOURCE.md).

**New in 2.3.0:** a "Next good deed" card, a 3-step quick setup with "Personalize more" later, a weekly review, share images, invite a friend, an accountability summary and feedback buttons.

**New in 2.2.0:** Qibla compass, private prayer log with missed-prayer (qada) tracking, sunnah prayers, high-latitude rule, Quran memorization (hifz) planner, Jumu'ah checklist, Islamic events calendar with Dhul-Hijjah days, and duas for situations. See the [changelog](CHANGELOG.md).

Release 2.1.0 combines the modular foundation and Ramadan work with the permitted broader adhkar library. See [migration and operating notes](docs/PHASE-2-NOTES.md), [source register](SOURCE-NOTICES.md), [validation results](docs/RELEASE-2.1.0-VALIDATION.md), and [phone/update checklist](docs/UPDATE-2.1.0.md).

## Validation

```sh
npm ci
npm test
npm run test:phase2
npm run test:phase3
npm run test:phase4
npm run test:sunnahsource
npm run test:skills
npm run test:release
npm run test:sources
npm run test:optional
```

Browser checks use Playwright Chromium (or `CHROMIUM_PATH`). Source/optional checks explicitly contact pinned providers. All source versions needed for the real-upgrade suite must be present in Git history.

## Data safety

Export a backup in Settings before changing installations. Keep the same origin: protocol, hostname and port identify browser storage. Clearing site data deletes local records. Moving from localhost to a public site requires an exported backup; no automatic cloud transfer exists. Migration keeps original bytes and blocks writes if it cannot back them up. Optional encrypted exports protect the exported file; local records and safety copies remain unencrypted.

A GitHub branch push or pull request is not a live-site deployment. Merge and your hosting deployment must complete before a public site can offer the update.

## Install on Android

Download the signed APK from [GitHub Releases](https://github.com/riyadhali66/Istiqamah/releases) once a maintainer publishes a version tag. Android may require allowing installation from your browser/files app. Check the release checksum. PR debug APKs are available as GitHub Actions artifacts after a PR build; they use a different certificate from production. **Export a backup before uninstalling or changing build types.** You can also keep using the web/PWA version.

What works: the complete offline app, same schema 3 records and backups, optional seven-day prayer/habit/Ramadan notifications, per-prayer switches and before-prayer offsets, optional exact alarms with fallback, Android share-sheet plain/encrypted exports and file-picker imports, external-browser links, native back navigation, five languages/RTL and dark mode. Website data requires an explicit backup import. System-default notification sound only; no unlicensed audio/font is bundled. Sensor availability depends on the device; the Qibla compass falls back to the bearing when no sensor is available. 2.2.0 adds Jumu'ah and Dhul-Hijjah reminders that can be switched off in the Islamic calendar tab.

[Android build, signing, install and phone checklist](docs/ANDROID.md) · [Store listing/privacy/Data safety drafts](docs/play-store/LISTING.md) · [Privacy policy](privacy.html).

```sh
npm ci
npm run android:sync
# JDK 21 + Android SDK 36 required
bash android/gradlew -p android assembleDebug --no-daemon
```

The web app still runs without a build step. Cloudflare uses static-only `wrangler.jsonc` + `.assetsignore`; no Worker source or app build is required. `npm run test:paths` verifies both root hosting and GitHub Pages' `/Istiqamah/` scope/offline behavior.

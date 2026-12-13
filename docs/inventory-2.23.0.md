# Istiqamah feature audit

Baseline b33b1f3 (2.22.0). The user interface lives in index.html, css/app.css, js/app.js and js/ui. Bundled data lives in data and top-level js modules. There is no js/data directory. The last column records the 2.23.0 entry points.

| Feature and controls | 2.22.0 | 2.23.0 |
|---|---|---|
| Short or full onboarding, profile, family, goals, skills, debts, preview and personalization | Wizard, Settings | Same |
| Four routes, active indicator, brand, profile, offline status, version, footer and privacy | Icon dock, desktop sidebar | Labeled dock, desktop sidebar |
| Global search, optional voice, light/dark toggle, reminders bell | Header | Same |
| Six prayer skies, greeting, current and next time, countdown, city lookup, locate, Hijri date, weekday, past-day picker | Today | Today, dates grouped at right |
| Five prayer completion rings, current highlight, sunrise, iqama, full timetable, unlogged prayer prompt | Today | Today and Worship → Prayers |
| Prayer statuses, on-time history, streaks, sunnah habits and high-latitude rules | Worship → More tools | Worship → Prayers |
| Qibla bearing and direction setup | More tools | Prayers and More tools |
| Score, streak, completed intentions | Static Today strip | Today → Progress |
| Five worship shortcuts | Today, no hub link | Today → Features and More |
| Suggested good deed, later, completion, Friday checklist | Today unless Qada due | Today alongside Qada |
| Daily intentions, categories, target inputs, water, gratitude, habit streaks, pause protection, next habit | Progress | Today quick checks and Progress |
| Create, rename, reorder, change targets, remove, regenerate plan | Settings | Progress manager and Settings |
| Missed prayer confirmation, owed, paid, undo, estimate, target and automatic logging | Progress, conditional Today, Worship | Always visible Today entry, Progress, Worship |
| Hijri-year fast debts, historical entries, Ramadan records, make-ups and undo | Fasting, Progress, conditional Today | Same plus permanent Today entry and yearly totals |
| Feeling, intensity, reason, private notes, bundled guidance and counter | Progress | Today pill, Progress and history |
| Five moods, stress, journal prompts, gratitude, sleep | Progress, Reflections | Progress and Reflections |
| Monthly average, active days, milestones, weekly summaries, heatmap, category radar, daily and mood charts, print | Progress | Progress plus rolling week and best streak |
| Prayer windows, daily schedule, habit anchors, recovery, skill nudges, weekly review, partner and sharing | Progress | Progress |
| Quran index, 114 surahs, 30 juz, search, bookmarks, continue, font, English toggle and daily count | Today, Worship | Same |
| Duas by situation, 40 Rabbana, search, favorites, translation, playback, counting and guide | Today, Worship | Same |
| Morning, evening, after prayer, general dhikr, daily selection, counts, optional guided mode, Adab | Today, Worship | Same plus utility guide |
| Tasbih presets, search, favorites, free mode, beads, target, undo, reset, screen awake, scenes, sound, vibration | Today, Worship | Same |
| Manzil protection reader, addendum, scroll or step, font, translation and completion | Today, Worship, pinned tile | Same |
| Feature search, organizer, density, reorder, pin, hide | Worship, pills omit extras | Worship, all densities include extras and search can reveal hidden tools |
| Friday salawat, Thursday evening / Friday checklist, Al-Kahf pages and references | Above Worship tools | Below Worship tools and linked from the next deed |
| Dhul-Hijjah ten-day card, Arafah and Eid states | Above Worship tools | Worship below the toolkit |
| Personalized situation card, hide and show preferences | Worship despite the Today preference | Today expandable card and Worship |
| Daily verse, hadith and Name, explanations, browsing, read aloud, image/text sharing, writing and At-Tarefe lists | Worship → Reflections | Same, including pills |
| Hifz surah, juz and range, sabaq, sabqi, manzil and spaced revision, Hijri calendar, upcoming events and ICS export | More tools | Worship → More tools |
| Recommended fasts, calendar, Shawwal, Ramadan setup and preview, suhoor/iftar, planner, night worship, reading goals, fitr, reviews and print | Worship and Settings | Same |
| Skills, custom practice, optional AI coach, word log and flashcards, children's stars and Quran minutes | More tools, children by profile | Same |
| Debt payments, history, savings, zakat, gold price and nisab | Worship → Wealth | Same |
| Focus timer, pause and reset | Timer logic without visible controls | Worship |
| Optional online library, tafseer, collections, pagination and source links | Worship and Settings | Same |
| Reminder selection, Adhan preview, check-ins, sunrise, Friday, native scheduling and permission controls | Bell and Settings | Also Worship utility shelf |
| Location, city, coordinates, timezone, calculation, madhab, 12/24h, language and theme | Settings | Settings and Prayers shortcut |
| Schedule, day/week calendar export, downloads, sources, credits and licenses | Settings | Settings and direct Sources shelf link |
| Import/export, encrypted backup, snapshots, undo, boot recovery, local migration, installation, offline updates, release notes and Android integration | Settings and boot | Same |

## UX findings and verification

- A single conditional slot made a pending debt displace the next deed. Separate actions keep both available. Today shows up to three non-prayer intentions and links to the full set.
- The dock text previously occupied a clipped one-pixel box. The new mobile dock places the same translated text below each icon. Desktop retains the sidebar.
- The former three-column mobile summary stranded the fourth statistic. The four statistics now occupy two rows of two on phones.
- A 360-pixel Malayalam heading needed wrapping. The release layout test checks document width, key elements and labels across six screens, five languages, two themes and three viewport sizes.
- The yearly view counts actual recorded Ramadan fasts separately from missed and paid totals. It does not assume that unrecorded dates were fasted or missed. Prior manual debt and legacy payments stay in the existing store.
- The private Feeling history lists date, label and intensity for the selected month. Notes stay private. The dated journal, full mood and sleep charts, review and print flows are still available.

## Mobile proof

[Today](screenshots/release-2.23.0/tab-today.png) · [Intentions](screenshots/release-2.23.0/tab-today-scrolled.png) · [Heart](screenshots/release-2.23.0/tab-heart.png) · [Worship](screenshots/release-2.23.0/tab-worship.png) · [Progress](screenshots/release-2.23.0/tab-progress.png) · [Settings](screenshots/release-2.23.0/tab-settings.png) · [Dhikr](screenshots/release-2.23.0/tab-dhikr.png) · [Duas](screenshots/release-2.23.0/tab-duas.png) · [Arabic dark Today](screenshots/release-2.23.0/tab-today-ar-dark.png) · [Arabic dark Worship](screenshots/release-2.23.0/tab-tools-ar-dark.png)

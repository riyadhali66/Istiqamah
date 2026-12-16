# Sources, attribution and redistribution — 2.20.0

No religious text, translation, reference, grade, or prescribed repetition count is generated. **Exception, decided by the project owner for 2.4.0:** the optional online library shows text fetched live from SunnahSource, whose sources are not named (see below). Nothing from SunnahSource is bundled in this repository. The following register lists each provider once. `ASSET-SHA256.txt` covers distributed derivatives and license files. `npm run test:sources` compares the religious source fields and permission files against pinned upstream bytes.

| Provider | Distributed content and pinned version | License / limitations |
| --- | --- | --- |
| [Adhan JS](https://github.com/batoulapps/adhan-js) | `vendor/adhan.js`, adhan 4.4.3 | MIT, `vendor/LICENSE-adhan.txt` |
| [Arabic Core](https://github.com/getkirnu/arabic-core) | `vendor/arabic-core.js`, 0.1.1 | MIT, `vendor/LICENSE-arabic-core.txt`; ICU Umm al-Qura data uses Unicode License |
| [Chart.js](https://www.chartjs.org) | `vendor/chart.js`, 4.4.8 | MIT, `vendor/LICENSE-chart.txt` |
| [Fontsource Inter](https://github.com/fontsource/fontsource) | `vendor/inter.woff2`, 5.2.5 Latin regular | SIL OFL 1.1, `vendor/LICENSE-inter.txt` |
| [Amiri](https://www.amirifont.org/) | `vendor/amiri.woff2`, @fontsource/amiri 5.2.5 Arabic regular | SIL OFL 1.1, `vendor/LICENSE-amiri.txt` |
| [Quran API](https://github.com/fawazahmed0/quran-api) | `data/quran.json`, release 1; Arabic Uthmani, Abdel Haleem English, Fateh Muhammad Jalandhari Urdu | API repository: The Unlicense, `vendor/LICENSE-quran-api.txt`. Underlying translations retain their independent attribution and rights; the repository license does not establish independent translation rights. Missing verified Malayalam/Hindi translations display Arabic. |
| [Quran API](https://github.com/fawazahmed0/quran-api) | `data/manzil.json` (2.16.0, standard sequence since 2.16.1): the Manzil passages from Al-Fatihah to An-Nas, built by `tools/build-manzil.py` from commit `93e6f64925ae76273520d636fcaaf061129f2316`. Arabic: `ara-quranuthmanihaf` (King Fahd Quran Complex Uthmani Hafs, the same edition as `data/quran.json`, unmodified). English: `eng-mohammedmarmadu` (Marmaduke Pickthall, *The Meaning of the Glorious Koran*, 1930) | API repository: The Unlicense. Pickthall (d. 1936) is in the public domain. Verses are only selected and ordered; no text is edited. No transliteration is bundled. |
| [GeoNames](https://www.geonames.org) via [lutangar/cities.json](https://github.com/lutangar/cities.json) | `data/places/*.json` (2.21.2): place names and coordinates (population > 1000 or admin seats, 170,055 places) for the location badge, copied from `cities.json` at commit `16010a13ce8d15721c67ecefcda50ca7589eebec` (SHA-256 `b5d7880b…`) by `tools/build-places.py`; coordinates rounded to 0.01° and split into 10° tiles | Creative Commons Attribution 4.0, `vendor/LICENSE-geonames-cities.txt`; the Prayer times card credits GeoNames |
| [Tanzil](https://tanzil.net) | `data/quran/quran-uthmani.json` (2.20.0): the full Quran, **Tanzil Quran Text (Uthmani, Version 1.1)**, copied verbatim from Tanzil's export (`tests/fixtures/tanzil-uthmani.txt`, SHA-256 `bf4f57b9…`) by `tools/build-quran-data.mjs`. Tanzil's optional export adds the Basmala in front of ayah 1 of surahs 2–114 except 9; that prefix is removed (giving Tanzil's standard text) and shown once as the reader's header; no other character is changed. `data/quran/surahs.json` and `juzs.json`: surah names, Meccan/Medinan, ayah counts and juz starts from Tanzil Quran metadata (`tests/fixtures/tanzil-metadata.xml`). Every ayah is checked letter by letter against the King Fahd Complex Hafs text in `tests/fixtures/quran-kfgqpc-hafs.json` (quran-api commit `93e6f649…`, `tests/quran.cjs`) | Text: Creative Commons Attribution 3.0, verbatim copies only; Tanzil's full copyright block is kept in `quran-uthmani.json` (`notice`) and in the fixture, and the reader credits Tanzil with a link to tanzil.net. Metadata: © 2008-2009 Tanzil.info, CC BY |
| [Quran API](https://github.com/fawazahmed0/quran-api) | `data/quran/quran-en.json` (2.20.0): Marmaduke Pickthall's English for all 6,236 ayahs, edition `eng-mohammedmarmadu`, commit `93e6f64925ae76273520d636fcaaf061129f2316` (same text as `data/manzil.json`; file SHA-256 checked by the build) | Pickthall (1930) is in the public domain; API repository The Unlicense, `vendor/LICENSE-quran-api.txt` |
| [Quran API metadata](https://github.com/fawazahmed0/quran-api) | `data/quran-meta.json` (2.2.0): surah numbers, names, verse counts and Madani 604-page / 30-juz boundaries from `info.json`, branch `1`, commit `93e6f64925ae76273520d636fcaaf061129f2316`, source SHA-256 `99c654caeea7c63bf9634703167ea0f806d90c55f98d23e2e82d3e3d1b74075c`; rebuilt by `tools/build-quran-meta.py` | The Unlicense, `vendor/LICENSE-quran-api.txt`; structural metadata only, no Quran text |
| [Hadith API](https://github.com/fawazahmed0/hadith-api) | `data/hadith.json`, release 1 Abu Dawud; `data/ramadan-dua.json`, release 1 Tirmidhi 3513 Arabic/English | The Unlicense, `vendor/LICENSE-hadith-api.txt`; translations retain independent source attribution/rights. Complete source narration, references and all grades retained. Tirmidhi source graders differ; no independent authentication or ruling is offered. |
| [Names of Allah JSON](https://github.com/rn0x/Names_Of_Allah_Json) | `data/names.json`, `asma_allah_alhusna_saeed_alqahtani.json` | MIT, `vendor/LICENSE-names.txt`; Arabic meanings only |
| [Seen Arabic](https://github.com/Seen-Arabic/Morning-And-Evening-Adhkar-DB) | `data/adhkar.json`; primary morning/evening catalog in `js/adhkar-data.js`; commit `29d7623fede52eca835a789025dfda866e8cfe44` | MIT © 2024 Seen Arabic, verbatim `vendor/LICENSE-adhkar-seen.txt`. 34 source rows expand to 26 morning and 24 evening contexts. Exact Arabic, English, reference, count and description; source identifies Hisn Muslim/Sunnah and cited books. No new translation. |
| [Azkar DB, osamayy](https://github.com/osamayy/azkar-db) | Supplementary categories and historical source manifest `data/adhkar-legacy.json`; commit `fbdfa017782c907fd0ca4ee2726060cbc527072f`, `azkar.json` | Upstream README explicitly grants free use and redistribution; verbatim grant in `data/AZKAR-REUSE.txt`. This is a README reuse grant, not an SPDX license. No separate upstream translation rights are established; no Azkar translations are bundled. |
| [EveryAyah](https://everyayah.com) | Optional external Alafasy 128kbps verse playback: the daily verse, the Feeling guidance verse, and (2.8.0) Play on adhkar that are wholly Quran passages (Ayat al-Kursi, the last two verses of Al-Baqarah, the three Quls, Aal Imran 190–200) | Provider terms; no audio bundled. Quran is never read by a synthetic voice |
| [Quran.com](https://quran.com) | External commentary links; optional King Fahd Quran Complex Uthmani font download from frontend commit `aff1a035b09b66f28047b3216edcae4c5c949a49` | No tafsir copied. Font redistribution rights unresolved; font excluded from repository/install cache. Explicit credited user download only if terms permit use. |
| [Athan-MP3](https://github.com/abodehq/Athan-MP3) | Optional Makkah / Mishary Alafasi downloads, commit `cf1a9dd4f1e5e10009439099c5af74479ad332c0` | No explicit license. Attribution is not permission. Both MP3s excluded from repository/install cache; explicit credited user download only if terms permit use. |
| [Sunnah.com](https://sunnah.com) | External hadith reference links; 2.2.0 Jumu'ah checklist links only (verified 2026-12-09): Sahih al-Bukhari 877 (ghusl) and 881 (going early), Sunan Abi Dawud 1047 (salawat) and 1048 (last hour after Asr, graded Sahih by al-Albani), Mishkat al-Masabih 2175 (Surah Al-Kahf on Friday, graded Hasan by al-Albani) | No Sunnah.com text is copied; only the reference and link are shown. API integration is disabled |
| [SunnahSource](https://sunnahsource.org) (independent provider; site built by Hafiz Developers; not affiliated with sunnah.com) | **Not bundled.** Optional online library (2.4.0), off by default: Quran translations, tafseer, word by word, Quran topics, hadith, duas/adhkar, Prophets, Sahaba, Azwaj, Seerah, 99 Names, Six Kalimas, baby names. Fetched at the user's request through the Istiqamah Cloudflare Worker (`worker/proxy.js`), which holds the API key as the secret `SUNNAHSOURCE_API_KEY` | **Unverified source.** SunnahSource publishes no terms, license or usage-rights page and does not name translators, editions or tafseer sources; its emails state the data is free to use. This does not meet the licensed-source rule used for bundled content; the project owner approved it as an exception on 2026-12-09. Every screen labels the text "Source: SunnahSource · translators not named". Re-check if SunnahSource publishes sources or terms, and switch off on request |
| [Cloudflare Workers AI](https://developers.cloudflare.com/workers-ai/), model `@cf/meta/llama-3.1-8b-instruct` | **Not bundled.** Optional AI skills coach (2.6.0), off by default, through `worker/coach.js` | Used as a service under Cloudflare's terms and the Llama 3.1 Community License. It generates short practice suggestions only; the prompt forbids religious rulings and quoting or paraphrasing Quran, hadith, duas or adhkar, and every answer is labelled "AI suggestions can be wrong. They are not religious guidance." No AI output is bundled or treated as a source. |
| [@capacitor-community/text-to-speech](https://github.com/capacitor-community/text-to-speech) 8.0.2 | Android app only (2.8.0): native Arabic text-to-speech for Play on duas and dhikr | MIT. Speech comes from the device's own TTS engine; no voice data bundled |
| [@capacitor-community/keep-awake](https://github.com/capacitor-community/keep-awake) 8.0.1 | Android app only (2.12.0): Tasbih **Screen on** keeps the display awake while counting | MIT. The browser uses the standard Screen Wake Lock API instead |
| [Higgsfield](https://higgsfield.ai) (seedance 2.5) | `media/dhikr/rizq.mp4`, `sleep.mp4`, `morning.mp4`, `forgiveness.mp4` (2.7.1): AI-generated landscape time-lapse clips for the dhikr counter backgrounds, generated on the project owner's Higgsfield account from text prompts only (no reference images, no people, no text). Re-encoded silent, 540×960, every frame a key frame | Generated by the project owner under his Higgsfield plan terms, which grant the user rights to use generated outputs. No religious text appears in the clips |

## Source boundaries and historical counts

The previous selectable catalog contained 101 entries from Seen Arabic and Azkar DB. Its source files and aliases remain for earlier records and guided sets. The active Duas and Dhikr library uses the 217-entry reviewed collection described below.

The immutable 113-entry Azkar manifest is historical provenance, not a second selectable library. Unmatched old morning/evening counts retain their original source text and stable IDs in Earlier counter progress. Reviewed PR #3 positional aliases are retained; other positional keys are never guessed into a different text. Old source records, favorites and selections remain archived unchanged even when no safe canonical match exists. Missing references and counts are labeled honestly. Personal counting goals are separate from source repetition counts.

Legacy Seen entries retain their supplied English translations. Reviewed entries use the supplied language fields where available.

## Optional content and privacy

Pinned optional source URLs and SHA-256 values live in `js/optional-content.js`. Downloads occur only after an explicit tap, are verified before storage in local IndexedDB, work offline afterwards, and are removable. Old sound selections never trigger a download. Providers receive ordinary request metadata, including network address; personal records are never transmitted. No unlicensed MP3 or Uthmani font is distributed. The bundled Amiri font remains the Arabic fallback.

## Android wrapper — 2.1.1

[Capacitor](https://github.com/ionic-team/capacitor) core/Android **8.6.0** and the [official plugins](https://github.com/ionic-team/capacitor-plugins) App **8.1.2**, Browser **8.0.5**, Filesystem **8.1.5**, Local Notifications **8.3.1**, Share **8.0.3**, Splash Screen **8.0.2**, Status Bar **8.0.4** use the **MIT license**. Exact notices for every distributed package are retained in `vendor/LICENSE-capacitor.txt`. `package-lock.json` pins their npm integrity hashes. The native-only JS bridge is bundled by esbuild from these packages; it is generated into `www/js/native-plugins.js`, not requested by the web app. Native Android dependencies retain their own licenses: AndroidX/Google Maven libraries, Kotlin and Apache Cordova Android are Apache-2.0; their pinned Maven dependencies are resolved by Gradle. Gradle's wrapper is Apache-2.0. No SDK, JDK or signing key is distributed in the repository.

The app logo (gold arch, steps and crescent on emerald) in `icon-192.png`, `icon-512.png`, `brand-mark.png`, the Android launcher icons and splash (2.9.0) was supplied by the project owner, Riyad Mohammed Ali, for this project. `icon.svg` remains in the repository under the project's MIT licence. No religious text is introduced.

Runtime transitive packages: Capacitor Synapse **1.0.4** (MIT) and [tslib **2.9.1**](https://github.com/microsoft/tslib) (BSD Zero Clause / 0BSD). Their exact notices are also retained in `vendor/LICENSE-capacitor.txt`.

## Phase 3 — 2.2.0

- **Situation duas** show existing entries of the bundled catalog only: Seen Arabic `seen-morning-22` and `seen-morning-17` (distress), Azkar DB `azkar-5a0feb3546279c367a2f` (its text asks for debt to be settled), and the Azkar DB `sleep`, `waking`, `home`, `food` and `travel` categories. Sadness, loneliness and other situations without a licensed entry are left out rather than filled with unlicensed text.
- **Jumu'ah** items are short interface labels with a link to the verified reference above; no hadith text is reproduced.
- **Qibla** uses the great-circle bearing to the Kaaba (21.4225, 39.8262) calculated on the device. **Events** and **Dhul-Hijjah** dates come from the bundled Umm al-Qura calendar (Arabic Core) with an optional ±1 day local-sighting adjustment.

### Reviewed Duas and Dhikr collection

The active cards come from the user-supplied `dua_dhikr_merged_review.txt`.
The `A` and `B` review IDs in `js/reviewed-adhkar.js` identify its proposed
additions and existing-entry matches respectively. The sheet credits *The Book
of Dhikr and Supplication* (King Fahd Complex, 2004) and *Muslim Dikr Malayalam
Everyday*. Transliterations and translations are supplied by the review unless
a card uses the app's existing Qur'an text or existing full catalog reading.
The source label is attribution. It does not certify an individual narration,
translation, or publisher reuse grant.

A12, A14, and A15 use the app's complete Qur'an passages in place of the
attachment's excerpts. A13 retains the full existing morning supplication.
The revised review adds Tamil, Bengali, Indonesian, and Turkish translations.
For A12–A15 those translations cover only the excerpts in the review, so
the complete readings continue to use their existing English translations.
A2 and A3 use the recitable Arabic corresponding to the supplied
transliterations, and A2 and A4 cite Sahih Muslim 720 and 223 respectively.
Prescribed counter targets are taken from matched existing rows or supported
by the entry's cited context. B3 uses the 100 repetitions described in its cited narration. B32 uses a separate ID because it adds wording to the earlier entry. Counts or claimed benefits flagged for source
review are not displayed as prescribed practice. Repeatable morning and evening contexts use independent counters. The old catalog remains
available to historical IDs and the dedicated At-Tarefe guided sets so that
stored data can still be read.

The 3D subject illustrations were generated for this interface using the app’s existing prayer-guide art as a visual reference.

# Google Play listing: copy and paste

Package `com.riyadhali66.istiqamah`. Prepared for 2.33.1 (December 2026). Nothing here has been submitted. Check each answer against the current Play Console form before sending it.

## Store listing

**App name (30 max):** Istiqamah: Prayer & Duas

**Short description (80 max):** Prayer times, azan, duas, dhikr and Quran. Free, no ads, no account.

**Full description:**

Istiqamah helps you keep your day around prayer and build small, steady habits. It is free, open source, and has no ads and no account.

PRAYER
• Prayer times for your location, with several calculation methods
• The full azan, a short sound or silent, chosen for each prayer
• A reminder before the azan
• A home screen widget with the next prayer and a countdown
• Qibla direction, qada list and Hijri calendar

DUAS AND DHIKR
• 226 readings in 26 topics, with Arabic text and source references
• Morning, evening, after salah and before sleep, each with its own progress
• A tasbih counter
• Translations in English, Malayalam, Urdu and Hindi for most readings

QURAN AND GUIDES
• All 114 surahs offline, with bookmarks
• Recitation by Mishary Alafasy (needs internet)
• Guides for wudu, salah, umrah and hajj

HABITS AND RAMADAN
• Track daily habits, streaks and reflections
• Ramadan and fasting planner

PRIVATE
• Your prayers, habits and notes stay on your phone
• Export a backup and lock it with a passphrase
• Optional online features are off until you turn them on

Available in English, Arabic, Urdu, Malayalam, Hindi, Tamil, Bengali, Indonesian and Turkish.

Istiqamah shows the source of its religious content. It does not give religious rulings or medical advice.

**Arabic short description:** أوقات الصلاة والأذان والأدعية والأذكار والقرآن. مجاني وبلا إعلانات أو حساب.

**Category:** Lifestyle. **Contains ads:** No. **In-app purchases:** No.
**Website:** https://riyadhali66.github.io/Istiqamah/welcome/
**Privacy policy:** https://riyadhali66.github.io/Istiqamah/privacy.html

**Graphics (`docs/play-store/graphics`):** `icon-512.png`, `feature-graphic-1024x500.png`, and eight 1080×1920 phone screenshots. The screens are the real interface with sample data. The widget picture is drawn by the app's own Android code; replace it with a phone screenshot once you have one.

## App content answers

- **App access:** all features are available without a login.
- **Target audience:** 13 and over. The app is not designed for children.
- **Content rating:** utility or reference app; no violence, sexual content, gambling, drugs or user-to-user communication.
- **Government, financial or health app:** no. The mood check-in is a private diary, not medical advice.
- **Advertising ID:** not used.

## Data safety

- **Location:** used on the phone to calculate prayer times; not sent to the developer. Not collected.
- **Prayers, habits, moods, notes:** stored on the phone. Not collected or shared.
- **Optional AI skills coach (off by default):** when the user asks it something, the skill name and type, level, minutes a day, step titles and any typed question are sent over HTTPS to the project's Cloudflare Worker and Workers AI, answered, and not stored. In the form this is user content that is optional, processed ephemerally, encrypted in transit and used for app functionality.
- **Optional online library and audio:** the requested passage is fetched from the credited provider, which sees the IP address.
- **Deletion:** records are removed by clearing app data or uninstalling. There is no server account.

## Permission declarations

- **Foreground service, media playback (`AzanService`):** "At the prayer time the user has chosen, the app plays the full azan recording (about 1.5 to 4 minutes). A notification shows the prayer with a Stop button. The user turns this on for each prayer in Settings. If it is interrupted, the azan is cut off part-way." A short screen recording is needed: turn on azan, tap Play azan, show the notification, tap Stop.
- **Exact alarms (`SCHEDULE_EXACT_ALARM`):** granted by the user in Android settings; without it reminders may arrive late. `USE_EXACT_ALARM` is not requested.
- **Location:** foreground only, requested when the user taps Use my location.

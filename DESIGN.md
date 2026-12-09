# Istiqamah design system (2.5.0, "Calm Bento + prayer sky")

Calm, editorial, iOS-native Bento. One clear focal point per screen, generous
space, hairlines instead of shadows. Tokens live at the end of `css/app.css`
(section "2.5.0 Calm Bento"). Use the variables, never raw colours.

## Colour

| Token | Light | Dark | Use |
| --- | --- | --- | --- |
| `--bg` | `#F2F4F7` | `#0E1612` | Canvas |
| `--card` | `#FFFFFF` | `#1A2420` | Cards |
| `--ink` | `#111827` | `#FFFFFF` | Primary text |
| `--muted` | `#6B7280` | `#9CA3AF` | Secondary text, muted half of headlines |
| `--hair` | `rgba(0,0,0,.06)` | `rgba(255,255,255,.08)` | 1px card borders |
| `--strong` / `--on-strong` | `#111827` / `#FFF` | `#FFF` / `#0E1612` | Primary buttons, the Next good deed card, active dock tab |
| `--green` | `#1B5A49` | `#9FD6BC` | Brand: Toolkit button, checks, progress |
| `--tint` | `#E7F1EC` | `#21352D` | Soft badges |
| `--gold` / `--goldsoft` | `#8A5A12` / `#FBF1E1` | `#E3C27E` / `#3A3224` | Current prayer |

**Prayer sky** (Today hero): `.sky-fajr`, `.sky-dhuhr`, `.sky-asr`,
`.sky-maghrib`, `.sky-isha` set `--s1..--s3` and blend into `--bg` with a
gradient; no divider line. The period follows the current prayer and updates
live; without a location it follows the clock.

## Type

Inter (bundled), Noto Sans Arabic/Amiri for Arabic script. Display numbers and
page titles weight 300, letter-spacing -0.03em. Labels 12–14px weight 500. No
all-caps labels. Headlines are dual-tone: the noun in `--ink`, a short phrase
in `--muted` on the same line (`heading.js`).

## Shape and space

Cards 26px radius, inner tiles 17px, buttons/tabs/badges/inputs-in-pills full
pill. Margins 18px on phones, gaps 14px, card padding 20px. Touch targets ≥44px.

## Navigation

Phones and tablets (≤850px): floating split dock. A pill with Today, Progress,
Reflections and Settings (sliding dark indicator) plus a detached round green
Toolkit button. Wide screens: the same items as a sidebar.

## Motion (see the UX animation principles)

- Rolling numbers for score, streak and intentions (`rollMarkup`).
- Cards stagger in (45ms) only when the page changes, never on re-render.
- Buttons press to 0.95; checks pop when done.
- Marking a deed morphs the button into a tick with a small burst; finishing
  the last intention of the day celebrates (peak-end). State saves first, so
  nothing waits on animation (Doherty threshold).
- Dialogs grow from the control that opened them and can be swiped down
  (distance or velocity) to close; upward drag rubber-bands.
- Skeletons with plain status text while the online library loads; invalid
  input shakes.
- Easing `cubic-bezier(.22,1,.36,1)`, springs `cubic-bezier(.34,1.45,.64,1)`,
  150–550ms. Everything is off under `prefers-reduced-motion`.

## States

Every view handles loading, empty (with a next step), error (with recovery),
success and offline. Errors say what happened and what to do.

## Today: what belongs on it (2.6.0)

In this order, and nothing else:

1. Prayer sky (next prayer, score, streak, tasks).
2. Next good deed: the single action to take now.
3. Recovery goal, only after a weak day or a missed prayer: what was missed, what is kept, and one small focus anchored to a kept habit.
4. Seasonal or contextual cards, only when they apply: Skills nudge, weekly review, Ramadan, Jumu'ah or Dhul-Hijjah.
5. Intentions for today (the task list), Prayers, Check in, Your day plan (folded), Verse of the day, folded Hadith and Name of Allah, Focus timer.
6. Personalize more, last.

There is one dark card per screen (Next good deed). Everything secondary is folded rather than removed.


## Dhikr counter (2.7.0)

- **Exception to the one-dark-card rule:** the counter is a full-screen scene, not a page. Its single focal point is the glass card in the lower third.
- **Glass:** a dark tint (`rgba(14,22,18,.38)` with a 16px blur) keeps text readable over both bright and dark scenes. The top pills use the same tint.
- **Ring:** gold (`#E9C48F`) on a faint track. The number uses light weight with -0.03em tracking.
- **Motion:**
  - The scene moves only with counts, eased towards the new point.
  - The ambient backgrounds breathe slowly.
  - Reduced motion freezes all of this.

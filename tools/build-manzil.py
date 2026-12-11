#!/usr/bin/env python3
"""Build data/manzil.json (2.16.0): the Manzil passages plus the addendum.

Text comes unchanged from the Quran API (fawazahmed0/quran-api, The Unlicense) at a pinned commit:
  Arabic  ara-quranuthmanihaf  King Fahd Quran Complex Uthmani Hafs (same edition as data/quran.json)
  English eng-mohammedmarmadu  Marmaduke Pickthall (1930), public domain
Nothing is written, translated or edited here; verses are only selected and ordered.
"""
import json, sys, urllib.request, hashlib
SHA = "93e6f64925ae76273520d636fcaaf061129f2316"
BASE = f"https://raw.githubusercontent.com/fawazahmed0/quran-api/{SHA}/editions"
AR, EN = "ara-quranuthmanihaf", "eng-mohammedmarmadu"
PASSAGES = [
    ("manzil", 1, [(1, 7)]), ("manzil", 2, [(1, 5), (163, 163), (255, 257), (284, 286)]), ("manzil", 3, [(18, 18), (26, 27)]),
    ("manzil", 7, [(54, 56)]), ("manzil", 17, [(110, 111)]), ("manzil", 23, [(115, 118)]), ("manzil", 37, [(1, 11)]),
    ("manzil", 55, [(33, 40)]), ("manzil", 59, [(21, 24)]), ("manzil", 72, [(1, 4)]), ("manzil", 109, [(1, 6)]),
    ("manzil", 112, [(1, 4)]), ("manzil", 113, [(1, 5)]), ("manzil", 114, [(1, 6)]),
    ("addendum", 9, [(51, 51)]), ("addendum", 10, [(107, 107)]), ("addendum", 11, [(6, 6), (56, 56)]),
    ("addendum", 29, [(60, 60)]), ("addendum", 35, [(2, 2)]), ("addendum", 39, [(38, 38)]),
]
def chapter(ed, ch):
    with urllib.request.urlopen(f"{BASE}/{ed}/{ch}.json", timeout=60) as r:
        return {v["verse"]: v["text"] for v in json.load(r)["chapter"]}
meta = {s["n"]: s for s in json.load(open("data/quran-meta.json"))["surahs"]}
out = []
cache = {}
for part, ch, ranges in PASSAGES:
    for ed in (AR, EN):
        cache.setdefault((ed, ch), chapter(ed, ch))
    for a, b in ranges:
        for v in range(a, b + 1):
            out.append({"part": part, "s": ch, "a": v, "ar": cache[(AR, ch)][v], "en": cache[(EN, ch)][v]})
basmala = chapter(AR, 1)[1]
doc = {
    "source": {"repo": "https://github.com/fawazahmed0/quran-api", "commit": SHA, "arabic": AR, "english": EN,
               "license": "The Unlicense (repository); Pickthall's 1930 translation is in the public domain; Uthmani Hafs text from the King Fahd Quran Complex, unmodified"},
    "basmala": basmala,
    "surahs": {str(ch): {"ar": meta[ch]["ar"], "en": meta[ch]["en"]} for ch in sorted({c for _, c, _ in PASSAGES})},
    "verses": out,
}
json.dump(doc, open("data/manzil.json", "w"), ensure_ascii=False, separators=(",", ":"))
print(len(out), "verses", hashlib.sha256(open("data/manzil.json", "rb").read()).hexdigest())

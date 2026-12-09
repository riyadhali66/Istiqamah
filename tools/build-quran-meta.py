#!/usr/bin/env python3
"""Build data/quran-meta.json for the hifz tracker.

Source: fawazahmed0/quran-api (The Unlicense), branch "1", info.json.
Only structural metadata is kept: surah numbers, names, verse counts and the
Madani 604-page / 30-juz boundaries. No Quran text is copied.

Usage: python3 -I tools/build-quran-meta.py path/to/info.json
"""
import hashlib
import json
import sys

SOURCE_URL = "https://github.com/fawazahmed0/quran-api"
REVISION = "93e6f64925ae76273520d636fcaaf061129f2316"
EXPECTED_SHA256 = "99c654caeea7c63bf9634703167ea0f806d90c55f98d23e2e82d3e3d1b74075c"


def main(path):
    raw = open(path, "rb").read()
    digest = hashlib.sha256(raw).hexdigest()
    if digest != EXPECTED_SHA256:
        sys.exit(f"info.json checksum {digest} does not match the pinned source")
    info = json.loads(raw)
    page_of = {}
    surahs = []
    for chapter in info["chapters"]:
        verses = chapter["verses"]
        for v in verses:
            page_of[(chapter["chapter"], v["verse"])] = v["page"]
        surahs.append({
            "n": chapter["chapter"],
            "ar": chapter["arabicname"],
            "en": chapter["name"],
            "verses": len(verses),
            "start": verses[0]["page"],
            "end": verses[-1]["page"],
        })
    juz_start = [
        page_of[(j["start"]["chapter"], j["start"]["verse"])]
        for j in info["juzs"]["references"]
    ]
    pages = info["pages"]["count"]
    assert pages == 604 and len(surahs) == 114 and len(juz_start) == 30
    out = {
        "source": {
            "name": "quran-api info.json",
            "url": SOURCE_URL,
            "revision": REVISION,
            "sha256": EXPECTED_SHA256,
            "license": "The Unlicense",
        },
        "pages": pages,
        "juzStart": juz_start,
        "surahs": surahs,
    }
    with open("data/quran-meta.json", "w", encoding="utf-8") as f:
        json.dump(out, f, ensure_ascii=False, separators=(",", ":"))
        f.write("\n")


if __name__ == "__main__":
    main(sys.argv[1])

#!/usr/bin/env python3
"""Build data/places/*.json: offline place names for the location badge (2.21.2).

Source: GeoNames places (population > 1000 or admin seats) via lutangar/cities.json,
CC BY 4.0, pinned below and checked by SHA-256. Nothing is written by hand: each row is
copied (name, latitude, longitude, country) and grouped into 10° x 10° tiles so the app
only loads the tile around the user. Coordinates are rounded to 0.01° (~1 km); when two
places round to the same point the first one in the source file is kept.

Usage: python3 tools/build-places.py [path-to-cities.json]
"""
import hashlib, json, math, os, sys, urllib.request

COMMIT = "16010a13ce8d15721c67ecefcda50ca7589eebec"
URL = f"https://raw.githubusercontent.com/lutangar/cities.json/{COMMIT}/cities.json"
SHA256 = "b5d7880bc94a02842a7a4a77707435e119c5eec2f8073892231093924afbdf7d"
OUT = "data/places"

raw = open(sys.argv[1], "rb").read() if len(sys.argv) > 1 else urllib.request.urlopen(URL).read()
got = hashlib.sha256(raw).hexdigest()
if got != SHA256:
    sys.exit(f"cities.json SHA-256 {got} != {SHA256}")

tiles, seen = {}, set()
for c in json.loads(raw):
    lat, lon = float(c["lat"]), float(c["lng"])
    la, lo = round(lat * 100), round(lon * 100)
    if (la, lo) in seen:
        continue
    seen.add((la, lo))
    key = f"{math.floor(lat / 10) * 10}_{math.floor(lon / 10) * 10}"
    tiles.setdefault(key, []).append([c["name"], la, lo, c["country"]])

os.makedirs(OUT, exist_ok=True)
for old in os.listdir(OUT):
    if old.endswith(".json"):
        os.remove(os.path.join(OUT, old))
for key, rows in sorted(tiles.items()):
    with open(os.path.join(OUT, f"{key}.json"), "w", encoding="utf-8") as f:
        json.dump(rows, f, ensure_ascii=False, separators=(",", ":"))
index = {"source": f"GeoNames via lutangar/cities.json@{COMMIT}, CC BY 4.0 — https://www.geonames.org",
         "tiles": sorted(tiles), "places": sum(len(r) for r in tiles.values())}
with open(os.path.join(OUT, "index.json"), "w", encoding="utf-8") as f:
    json.dump(index, f, ensure_ascii=False, separators=(",", ":"))
print(index["places"], "places in", len(tiles), "tiles")

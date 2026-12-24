// 2.21.2: a place name for the location badge, offline. GeoNames places (CC BY 4.0) are split
// into 10° tiles under data/places/; only the tile around the user is loaded (the Gulf tiles are
// precached by the service worker). The answer is remembered on this device per coordinate.
const KEY = "istiqamah.placeName";
const MAX_KM = 40; // beyond this the nearest named place would mislead

const read = () => { try { return JSON.parse(localStorage.getItem(KEY) || "null"); } catch { return null; } };
const coordKey = (lat, lon) => `${(+lat).toFixed(3)},${(+lon).toFixed(3)}`;

/** The remembered name for these coordinates, or "" if none yet. */
export function cachedPlace(lat, lon) {
  const c = read();
  return c && c.at === coordKey(lat, lon) ? c.name : "";
}
/** The remembered country code ("AE"); undefined when these coordinates were not looked up yet. */
export function cachedCountry(lat, lon) {
  const c = read();
  return c && c.at === coordKey(lat, lon) ? c.country : undefined;
}

function km(aLat, aLon, bLat, bLon) {
  const r = Math.PI / 180, x = (bLon - aLon) * r * Math.cos(((aLat + bLat) / 2) * r), y = (bLat - aLat) * r;
  return Math.sqrt(x * x + y * y) * 6371;
}

/** Nearest place to (lat, lon) from one or more rows of [name, lat*100, lon*100, country]. */
export function nearest(rows, lat, lon) {
  let best = null, bestKm = Infinity;
  for (const [name, la, lo, country] of rows) {
    const d = km(lat, lon, la / 100, lo / 100);
    if (d < bestKm) { bestKm = d; best = { name, country, km: d }; }
  }
  return best && bestKm <= MAX_KM ? best : null;
}

const tileOf = (lat, lon) => `${Math.floor(lat / 10) * 10}_${Math.floor(lon / 10) * 10}`;

/** Resolve and remember a name; returns "" when offline without the tile or nothing is near. */
export async function resolvePlace(lat, lon, base = "./data/places/") {
  lat = +lat; lon = +lon;
  if (!Number.isFinite(lat) || !Number.isFinite(lon)) return "";
  const hit = cachedPlace(lat, lon);
  // Names saved before 2.38.0 have no country, so those are looked up once more.
  if (hit && cachedCountry(lat, lon)) return hit;
  // Look in this tile and the neighbours a point near a tile edge may need.
  const keys = new Set();
  for (const dLat of [-0.4, 0, 0.4]) for (const dLon of [-0.4, 0, 0.4]) keys.add(tileOf(lat + dLat, lon + dLon));
  const rows = [];
  for (const key of keys) {
    try {
      const res = await fetch(`${base}${key}.json`);
      if (res.ok) rows.push(...(await res.json()));
    } catch { /* offline without this tile: try the others */ }
  }
  const found = nearest(rows, lat, lon);
  if (!found) return hit;
  try { localStorage.setItem(KEY, JSON.stringify({ at: coordKey(lat, lon), name: found.name, country: found.country })); } catch { /* storage full: name still shown this time */ }
  return found.name;
}

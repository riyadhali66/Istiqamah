"use strict";
const assert = require("node:assert/strict");
const fs = require("node:fs");

const surahs = JSON.parse(fs.readFileSync("data/quran/surahs.json", "utf8"));
const juzs = JSON.parse(fs.readFileSync("data/quran/juzs.json", "utf8"));
const uthmani = JSON.parse(fs.readFileSync("data/quran/quran-uthmani.json", "utf8"));
const en = JSON.parse(fs.readFileSync("data/quran/quran-en.json", "utf8"));
const kfgqpc = JSON.parse(fs.readFileSync("tests/fixtures/quran-kfgqpc-hafs.json", "utf8")).quran;

assert.equal(surahs.length, 114, "Expected 114 surahs");
assert.equal(juzs.length, 30, "Expected 30 juzs");
assert.equal(uthmani.length, 114, "Expected 114 surah arrays in uthmani");
assert.equal(en.length, 114, "Expected 114 surah arrays in en");

const totalAyahs = uthmani.reduce((sum, s) => sum + s.length, 0);
assert.equal(totalAyahs, 6236, "Expected 6,236 total ayahs");
assert.equal(surahs[0].ayas, 7, "Surah 1 must have 7 ayahs");
assert.equal(uthmani[0].length, 7, "Surah 1 uthmani must have 7 ayahs");

const BISMILLAH = "بِسْمِ ٱللَّهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ";
assert(!uthmani[8][0].startsWith(BISMILLAH), "Surah 9 must not have Bismillah prepended");

// Compare every ayah against pinned quran-api KFGQPC Hafs text
const norm = (s) =>
  s
    .replace(/[\u08F0-\u08FF]/g, "")
    .replace(/[\u200E\u200F]/g, "")
    .replace(/[\u064B-\u065F\u0670\u06D6-\u06ED\u0640]/g, "")
    .replace(/[\u0671\u0622\u0623\u0625]/g, "\u0627")
    .replace(/\u0624/g, "\u0648")
    .replace(/\u0626/g, "\u064A")
    .replace(/\u0621/g, "")
    .replace(/\u0649/g, "\u064A")
    .replace(/\s+/g, "")
    .trim();

const bismillahNorm = norm(BISMILLAH);
for (const v of kfgqpc) {
  let u = uthmani[v.chapter - 1]?.[v.verse - 1];
  assert(u, `Missing ayah ${v.chapter}:${v.verse} in Tanzil Uthmani`);
  let nu = norm(u);
  if (v.chapter !== 1 && v.chapter !== 9 && v.verse === 1 && nu.startsWith(bismillahNorm)) {
    nu = nu.slice(bismillahNorm.length).trim();
  }
  const nk = norm(v.text);
  assert.equal(nu, nk, `Mismatch at ${v.chapter}:${v.verse}`);
}

// Verify sw.js offline bundle entries
const sw = fs.readFileSync("sw.js", "utf8");
assert(sw.includes("istiqamah-v2-20-0"), "sw.js must use istiqamah-v2-20-0 cache");
for (const entry of [
  "./js/ui/quran.js",
  "./data/quran/surahs.json",
  "./data/quran/juzs.json",
  "./data/quran/quran-uthmani.json",
  "./data/quran/quran-en.json",
]) {
  assert(sw.includes(entry), `sw.js SHELL must include ${entry}`);
}

// Verify all 5 i18n files have identical keys
const langs = ["en", "ar", "ur", "ml", "hi"];
const baseKeys = Object.keys(JSON.parse(fs.readFileSync("js/i18n/en.json", "utf8"))).sort();
for (const lang of langs.slice(1)) {
  const keys = Object.keys(JSON.parse(fs.readFileSync(`js/i18n/${lang}.json`, "utf8"))).sort();
  assert.deepEqual(keys, baseKeys, `i18n keys mismatch in ${lang}.json`);
}

console.log("PASS: Quran 114 surahs, 6236 ayahs, KFGQPC Hafs parity, offline sw.js, and 5-language i18n");

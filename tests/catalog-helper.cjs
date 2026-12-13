"use strict";
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const locales = ["en", "ar", "ur", "ml", "hi", "ta", "bn", "id", "tr"];
const tokens = value => (value.match(/\{[^{}]+\}/g) || []).sort();

function checkCatalogs() {
  const catalogs = locales.map(lang => JSON.parse(
    fs.readFileSync(path.join(__dirname, "..", "js", "i18n", `${lang}.json`), "utf8")
  ));
  const keys = Object.keys(catalogs[0]).sort();
  catalogs.forEach((catalog, index) => {
    const lang = locales[index];
    assert.deepEqual(Object.keys(catalog).sort(), keys, lang);
    for (const key of keys) {
      const value = catalog[key];
      assert(typeof value === "string" && value.trim(), `${lang} empty: ${key}`);
      assert.deepEqual(tokens(value), tokens(key), `${lang} placeholders: ${key}`);
    }
  });
  return catalogs;
}

module.exports = { locales, checkCatalogs };

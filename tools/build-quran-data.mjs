import fs from "node:fs";

const uTxt = fs.readFileSync("tests/fixtures/tanzil-uthmani.txt", "utf8");
const mXml = fs.readFileSync("tests/fixtures/tanzil-metadata.xml", "utf8");
const kJson = JSON.parse(fs.readFileSync("tests/fixtures/quran-kfgqpc-hafs.json", "utf8"));
const enJson = JSON.parse(fs.readFileSync("tests/fixtures/en-abdelhaleem.json", "utf8"));

const surahs = [];
for (const m of mXml.matchAll(/<sura\s+([^/>]+)\/>/g)) {
  const attrs = Object.fromEntries([...m[1].matchAll(/(\w+)="([^"]*)"/g)].map((x) => [x[1], x[2]]));
  surahs.push({
    n: Number(attrs.index),
    ayas: Number(attrs.ayas),
    name: attrs.name,
    tname: attrs.tname,
    ename: attrs.ename,
    type: attrs.type,
  });
}

const juzs = [];
for (const m of mXml.matchAll(/<juz\s+([^/>]+)\/>/g)) {
  const attrs = Object.fromEntries([...m[1].matchAll(/(\w+)="([^"]*)"/g)].map((x) => [x[1], x[2]]));
  juzs.push({ n: Number(attrs.index), sura: Number(attrs.sura), aya: Number(attrs.aya) });
}

const uthmani = Array.from({ length: 114 }, () => []);
for (const line of uTxt.split(/\r?\n/)) {
  if (!line || line.startsWith("#")) continue;
  const [s, , ...rest] = line.split("|");
  const si = Number(s) - 1;
  if (si >= 0 && si < 114) uthmani[si].push(rest.join("|"));
}

const en = Array.from({ length: 114 }, () => []);
for (const v of enJson.quran) {
  en[v.chapter - 1].push(v.text);
}

fs.mkdirSync("data/quran", { recursive: true });
fs.writeFileSync("data/quran/surahs.json", JSON.stringify(surahs));
fs.writeFileSync("data/quran/juzs.json", JSON.stringify(juzs));
fs.writeFileSync("data/quran/quran-uthmani.json", JSON.stringify(uthmani));
fs.writeFileSync("data/quran/quran-en.json", JSON.stringify(en));

const totalU = uthmani.reduce((acc, s) => acc + s.length, 0);
const totalEn = en.reduce((acc, s) => acc + s.length, 0);
console.log("surahs:", surahs.length, "juzs:", juzs.length, "uthmani ayahs:", totalU, "en ayahs:", totalEn);

let diffs = 0;
for (const v of kJson.quran) {
  const u = uthmani[v.chapter - 1]?.[v.verse - 1];
  if (u !== v.text) {
    if (diffs < 3) console.log("DIFF", v.chapter + ":" + v.verse);
    diffs++;
  }
}
console.log("Exact string diffs between tanzil-uthmani and kfgqpc-hafs:", diffs);

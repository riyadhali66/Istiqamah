// Build data/quran/*: the full Quran for the 2.20.0 reader.
//
// Nothing is written, translated or edited here: text is copied as published and only arranged.
//   Arabic   Tanzil Quran Text (Uthmani, Version 1.1), CC BY 3.0, verbatim, with its copyright block.
//            Source file: tests/fixtures/tanzil-uthmani.txt (Tanzil's "with Bismillah" export).
//            Tanzil's export option adds the Basmala in front of ayah 1 of every surah except 1 and 9;
//            that prefix is not part of the ayah, so it is removed to give Tanzil's standard text
//            (the reader shows the Basmala as its own header). No other character is touched.
//   Metadata Tanzil Quran metadata (tests/fixtures/tanzil-metadata.xml), CC BY.
//   English  Marmaduke Pickthall (1930), public domain, from fawazahmed0/quran-api at the same pinned
//            commit as data/manzil.json (eng-mohammedmarmadu). Its SHA-256 is checked below.
//
// Usage: node tools/build-quran-data.mjs [path-to-eng-mohammedmarmadu.json]
//        (without a path the file is downloaded from the pinned commit)
import fs from "node:fs";
import crypto from "node:crypto";

const sha = (b) => crypto.createHash("sha256").update(b).digest("hex");
const need = (file, want) => {
  const b = fs.readFileSync(file);
  if (sha(b) !== want) throw new Error(`${file}: SHA-256 ${sha(b)} != ${want}`);
  return b.toString("utf8");
};
const TANZIL_SHA = "bf4f57b968d03f4131c070b1e285da9be0e0a108a21c910e872801ca273312c8";
const META_SHA = "423afa57b81ccee79a4f15a2df1b8aa6a6c06498cfe8ce12e627adc41512c4a9";
const QAPI_COMMIT = "93e6f64925ae76273520d636fcaaf061129f2316";
const PICKTHALL_URL = `https://raw.githubusercontent.com/fawazahmed0/quran-api/${QAPI_COMMIT}/editions/eng-mohammedmarmadu.json`;
const PICKTHALL_SHA = "aaff752d4349005282d977eebb86398279330c8df8736d4528a7afe80dd9ce66";

const uTxt = need("tests/fixtures/tanzil-uthmani.txt", TANZIL_SHA);
const mXml = need("tests/fixtures/tanzil-metadata.xml", META_SHA);
const pickBytes = process.argv[2] ? fs.readFileSync(process.argv[2]) : Buffer.from(await (await fetch(PICKTHALL_URL)).arrayBuffer());
if (sha(pickBytes) !== PICKTHALL_SHA) throw new Error(`Pickthall SHA-256 ${sha(pickBytes)} != ${PICKTHALL_SHA}`);
const pick = JSON.parse(pickBytes.toString("utf8")).quran;

const attrs = (s) => Object.fromEntries([...s.matchAll(/(\w+)="([^"]*)"/g)].map((x) => [x[1], x[2]]));
const surahs = [...mXml.matchAll(/<sura\s+([^/>]+)\/>/g)].map((m) => {
  const a = attrs(m[1]);
  return { n: +a.index, ayas: +a.ayas, name: a.name, tname: a.tname, ename: a.ename, type: a.type };
});
const juzs = [...mXml.matchAll(/<juz\s+([^/>]+)\/>/g)].map((m) => { const a = attrs(m[1]); return { n: +a.index, sura: +a.sura, aya: +a.aya }; });

// The copyright block, kept word for word (Tanzil: "shall be reproduced appropriately in all files derived").
const lines = uTxt.split(/\r?\n/);
const notice = lines.slice(lines.findIndex((l) => l.startsWith("# PLEASE DO NOT REMOVE"))).filter((l) => l.startsWith("#")).join("\n");
if (!notice.includes("Tanzil Quran Text (Uthmani, Version 1.1)")) throw new Error("Tanzil copyright block not found");

const uthmani = Array.from({ length: 114 }, () => []);
for (const l of lines) {
  const m = /^(\d+)\|(\d+)\|(.*)$/.exec(l);
  if (!m) continue;
  const list = uthmani[+m[1] - 1];
  if (+m[2] !== list.length + 1) throw new Error(`out of order at ${m[1]}:${m[2]}`);
  list.push(m[3]);
}
const BASMALA = uthmani[0][0];
let stripped = 0;
for (let s = 2; s <= 114; s++) {
  if (s === 9) continue;
  const first = uthmani[s - 1][0];
  // Tanzil writes the Basmala's ba with a shadda before surahs 95 and 97 (idgham into the preceding text).
  const prefix = [BASMALA + " ", BASMALA[0] + "ّ" + BASMALA.slice(1) + " "].find((p) => first.startsWith(p));
  if (!prefix) throw new Error(`surah ${s}: Basmala prefix missing`);
  uthmani[s - 1][0] = first.slice(prefix.length);
  stripped++;
}
if (stripped !== 112) throw new Error(`expected 112 Basmala prefixes, removed ${stripped}`);

const en = Array.from({ length: 114 }, () => []);
for (const v of pick) {
  if (v.verse !== en[v.chapter - 1].length + 1) throw new Error(`Pickthall out of order at ${v.chapter}:${v.verse}`);
  en[v.chapter - 1].push(v.text);
}

const total = (a) => a.reduce((n, s) => n + s.length, 0);
for (const [i, s] of surahs.entries()) if (uthmani[i].length !== s.ayas || en[i].length !== s.ayas) throw new Error(`count mismatch in surah ${i + 1}`);
if (total(uthmani) !== 6236 || total(en) !== 6236 || surahs.length !== 114 || juzs.length !== 30) throw new Error("totals");

fs.mkdirSync("data/quran", { recursive: true });
const write = (f, v) => fs.writeFileSync(`data/quran/${f}`, JSON.stringify(v));
write("surahs.json", { source: "Tanzil Quran metadata, (C) 2008-2009 Tanzil.info, CC BY — https://tanzil.net", surahs });
write("juzs.json", { source: "Tanzil Quran metadata, (C) 2008-2009 Tanzil.info, CC BY — https://tanzil.net", juzs });
write("quran-uthmani.json", { notice, source: "https://tanzil.net — Tanzil Quran Text (Uthmani, Version 1.1); Basmala export prefix removed from ayah 1 of surahs 2–114 except 9", basmala: BASMALA, text: uthmani });
write("quran-en.json", { source: `Marmaduke Pickthall (1930), public domain — fawazahmed0/quran-api@${QAPI_COMMIT} eng-mohammedmarmadu`, text: en });
for (const f of ["surahs.json", "juzs.json", "quran-uthmani.json", "quran-en.json"]) console.log(sha(fs.readFileSync(`data/quran/${f}`)), `data/quran/${f}`);

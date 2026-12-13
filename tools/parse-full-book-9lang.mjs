import { readFileSync, mkdirSync, writeFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../", import.meta.url));
const source = resolve(root, "namaskaram_and_hajj_umra_full_book_9_languages.txt");
const output = resolve(process.argv[2] || resolve(root, "data/guides-v2"));
const book = readFileSync(source, "utf8");
// The supplied editions differ in headings, line breaks and omitted transliterations.
// Pin the edition: never silently apply these one-based boundaries to a revised book.
if (createHash("sha256").update(book).digest("hex") !== "0aa806483d6f12bf5e1166ea1c3367427596e5cd822e98c8abb80600728504bb")
  throw Error("Book changed. Review the topic index before rebuilding.");
const lines = book.match(/[^\n]*\n|[^\n]+$/g);
const offset = (start, positions) => positions.map(n => start + n);
const prayer = start => offset(start, [16,29,39,53,67,77,89,97,138,174,194,220,257,280,300,369,406,421]);
const days = start => offset(start, [0,16,20,24,28,40,44]);
const expandedDays = start => offset(start, [0,19,26,33,42,56,60]);
// Wudu (6), Salah (13), Umrah (7), Hajj and supplications (16).
const index = {
  en: [1,23,36,46,60,74,84,96,104,145,181,201,227,260,283,303,372,409,424,
    445,457,487,509,527,557,567,597,672,720,...days(836),918,1022,1031,1065,1080,1185],
  ar: [1201,1217,1228,1236,1250,1264,1272,1284,1290,1308,1343,1360,1383,1415,1433,1447,1496,1514,1530,
    1548,1560,1583,1600,1614,1637,1645,1668,1727,1764,1854,1870,1876,1882,1890,1901,1904,1947,2001,2007,2026,2040,2106],
  ur: [2116,...prayer(2117),2559,2571,2601,2623,2641,2671,2681,2711,2786,2834,...days(2950),3032,3112,3121,3154,3170,3257],
  ml: [3269,...prayer(3271),3713,3725,3755,3779,3797,3827,3839,3869,3943,3991,...days(4107),4189,4334,4345,4391,4408,4528],
  hi: [4544,...prayer(4546),4988,5000,5030,5052,5070,5100,5110,5140,5215,5263,...days(5379),5461,5594,5605,5651,5668,5789],
  ta: [5805,...prayer(5807),6249,6261,6291,6313,6331,6361,6371,6401,6476,6524,...days(6640),6722,6861,6872,6918,6935,7056],
  bn: [7072,...prayer(7074),7516,7528,7558,7580,7598,7628,7638,7668,7743,7791,...days(7907),7989,8097,8108,8154,8171,8292],
  id: [8308,...prayer(8309),8751,8763,8793,8815,8833,8863,8873,8903,8978,9026,...expandedDays(9142),9240,9372,9383,9429,9446,9567],
  tr: [9583,9600,9613,9623,9637,9651,9660,9672,9680,9720,9756,9776,9802,9835,9858,9878,9946,9982,9997,
    10018,10030,10060,10082,10100,10130,10140,10170,10245,10293,...expandedDays(10409),10519,10625,10636,10682,10699,10816]
};

mkdirSync(output, { recursive: true });
const starts = Object.values(index).flat().concat(lines.length + 1);
let cursor = 0;
for (const [language, positions] of Object.entries(index)) {
  const pack = { language };
  if (positions.length !== 42) throw Error(language);
  for (const [guide, count] of Object.entries({ wudu:6, salah:13, umrah:7, hajj:16 })) {
    pack[guide] = Array.from({ length: count }, () => {
      const start = starts[cursor++];
      if (!lines[start - 1]?.trim()) throw Error("Missing heading at " + start);
      const text = lines.slice(start - 1, starts[cursor] - 1).join("");
      return { start, paragraphs: text.match(/(?:[^\n]+\n?)+\n*/g) };
    });
  }
  writeFileSync(resolve(output, language + ".json"), JSON.stringify(pack, null, 2) + "\n");
}

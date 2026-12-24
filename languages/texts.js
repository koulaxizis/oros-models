#!/usr/bin/env node
// ============================================================
// orOS models — languages/texts.js: writes languages/texts/<code>.json,
// the practice material of each language's keyboard (orOS LANG-DL Λ3,
// Chris 2026-12-24: "texts for practice from free literature").
//
// Every source is public-domain literature: an author who died more
// than 70 years ago, a work published before 1930. The books come from
// Project Gutenberg (www.gutenberg.org, plain text) or Wikisource (the
// page's text). They are fetched into a cache folder, never kept here:
//   node languages/texts.js --cache <dir>
// then `node languages/keyboards.js` puts the material into
// keyboard/<code>.json and `node languages/make.js` updates the index.
//
// Out of each language's books:
//   texts      a few passages of 300-900 characters (a work's famous
//              opening where `start` finds it, else whole paragraphs
//              spread over the book), with author, work and year;
//   words      the 1500 most frequent words of all its books;
//   sentences  short sentences (20-90 characters) from them.
// keyboards.js keeps only what the language's layout can type.
// Never edit languages/texts/*.json by hand; run this again.
// ============================================================
"use strict";
const fs = require("fs");
const path = require("path");
const { execFileSync } = require("child_process");

const argv = process.argv.slice(2);
const CACHE = argv.indexOf("--cache") !== -1 ? argv[argv.indexOf("--cache") + 1] : null;
if (!CACHE) { console.error("usage: texts.js --cache <dir>"); process.exit(2); }
const UA = "oros-langs-texts/1.0 (https://github.com/koulaxizis/oros-models)";

// g: Project Gutenberg number; ws: [Wikisource host, page title].
// start: the first words of the passage to take (else: paragraphs).
const SOURCES = {
  bg: [
    { a: "Иван Вазов", w: "Епопея на забравените", y: 1884, g: 2890 },
    { a: "Христо Ботев", w: "Стихотворения", y: 1875, g: 2790 },
    { a: "Пенчо Славейков", w: "Епически песни", y: 1896, g: 3433 }
  ],
  cs: [
    { a: "Karel Čapek", w: "R.U.R.", y: 1920, g: 13083 }
  ],
  es: [
    { a: "Miguel de Cervantes", w: "Don Quijote", y: 1605, g: 2000, start: "En un lugar de la Mancha" },
    { a: "Benito Pérez Galdós", w: "Marianela", y: 1878, g: 17340, start: "Se puso el sol" }
  ],
  fi: [
    { a: "Aleksis Kivi", w: "Seitsemän veljestä", y: 1870, g: 11940, start: "Jukolan talo, eteläisessä Hämeessä" },
    { a: "Elias Lönnrot", w: "Kalevala", y: 1849, g: 7000, start: "Mieleni minun tekevi" },
    { a: "Juhani Aho", w: "Rautatie", y: 1884, g: 10481 }
  ],
  fr: [
    { a: "Jules Verne", w: "Le Tour du monde en quatre-vingts jours", y: 1872, g: 800, start: "En l'année 1872" },
    { a: "Jules Verne", w: "Voyage au centre de la Terre", y: 1864, g: 4791, start: "Le 24 mai 1863" },
    { a: "Victor Hugo", w: "Le Dernier Jour d'un condamné", y: 1829, g: 6838, start: "Condamné à mort" }
  ],
  hu: [
    { a: "Jókai Mór", w: "Jocus és Momus", y: 1882, g: 34788 },
    { a: "Jókai Mór", w: "Az új földesúr", y: 1862, g: 43777 },
    { a: "Gárdonyi Géza", w: "Figurák", y: 1898, g: 41683 },
    { a: "Mikszáth Kálmán", w: "A fészek regényei", y: 1890, g: 43194 }
  ],
  it: [
    { a: "Carlo Collodi", w: "Le avventure di Pinocchio", y: 1883, g: 52484, start: "C'era una volta..." },
    { a: "Alessandro Manzoni", w: "I promessi sposi", y: 1840, g: 45334, start: "Quel ramo del lago di Como" },
    { a: "Dante Alighieri", w: "Divina Commedia", y: 1320, g: 1012, start: "Nel mezzo del cammin" }
  ],
  pt: [
    { a: "Eça de Queirós", w: "O Mandarim", y: 1880, g: 16384, start: "Eu chamo-me Theodoro" },
    { a: "Eça de Queirós", w: "A Cidade e as Serras", y: 1901, g: 18220, start: "O meu amigo Jacintho" },
    { a: "Luís de Camões", w: "Os Lusíadas", y: 1572, g: 3333, start: "As armas e os barões" }
  ],
  ro: [
    { a: "Ioan Slavici", w: "Povești", y: 1881, g: 62916 },
    { a: "Ion Luca Caragiale", w: "Nuvele", y: 1908, g: 64597 }
  ],
  sv: [
    { a: "August Strindberg", w: "Hemsöborna", y: 1887, g: 30078, start: "Han kom som ett yrväder" },
    { a: "Selma Lagerlöf", w: "Bannlyst", y: 1918, g: 39147 }
  ]
};
// From Wikisource (languages/texts-wikisource.json): ru, uk, tr (y 0:
// the story's year is not on its page). Albanian
// has no public-domain prose there or on Gutenberg yet: its course uses
// the letters only until a source is found.
const WS = require("./texts-wikisource.json");
Object.keys(WS).forEach((c) => { SOURCES[c] = (SOURCES[c] || []).concat(WS[c]); });

// Romanian: the comma letters, not the cedilla ones the old editions use.
// The 19th-century stress marks (făcù, oprì) are not written today.
const FIX = { ro: (s) => s.replace(/ş/g, "ș").replace(/Ş/g, "Ș").replace(/ţ/g, "ț").replace(/Ţ/g, "Ț")
  .replace(/[àèìòù]/g, (c) => ({ "à": "a", "è": "e", "ì": "i", "ò": "o", "ù": "u" })[c]),
  // Turkish: â î û (hâsılı) have no key on the Turkish Q keyboard and
  // are mostly written without the mark today
  tr: (s) => s.replace(/[âîûÂÎÛ]/g, (c) => ({ "â": "a", "î": "i", "û": "u", "Â": "A", "Î": "İ", "Û": "U" })[c]) };

function sleep(ms) { return new Promise((r) => setTimeout(r, ms)); }
// curl, so the machine's proxy settings apply; waits between requests
async function get(url, file) {
  if (fs.existsSync(file) && fs.statSync(file).size > 0) return fs.readFileSync(file, "utf8");
  for (let i = 0; i < 5; i++) {
    let code = "";
    try { code = execFileSync("curl", ["-s", "-m", "90", "-A", UA, "-o", file, "-w", "%{http_code}", url]).toString(); } catch (e) { code = "err"; }
    if (code === "200") { await sleep(2000); return fs.readFileSync(file, "utf8"); }
    try { fs.unlinkSync(file); } catch (e) {}
    if (code === "429" || code === "err") { await sleep(20000 * (i + 1)); continue; }
    throw new Error(url + " " + code);
  }
  throw new Error(url + " 429");
}
// Project Gutenberg: the book between its START and END lines.
function gutenberg(t) {
  const a = t.search(/\*\*\* ?START OF (THE|THIS) PROJECT GUTENBERG[^\n]*\n/);
  const b = t.search(/\*\*\* ?END OF (THE|THIS) PROJECT GUTENBERG/);
  t = t.slice(a === -1 ? 0 : t.indexOf("\n", a) + 1, b === -1 ? t.length : b);
  return t.replace(/\r/g, "").replace(/\[(Illustration|Ilustración|Illustrazione)[^\]]*\]/gi, "").replace(/_/g, "").replace(/--/g, " – ");
}
// Wikisource: the page's text, from its HTML (paragraphs, poem lines).
function wikisource(html) {
  html = html.replace(/<(style|script|table|sup|div class="(noprint|ws-noexport)[^"]*")[\s\S]*?<\/(style|script|table|sup|div)>/gi, "");
  html = html.replace(/<br\s*\/?>/gi, "\n").replace(/<\/(p|div|h\d|li|dd)>/gi, "\n\n");
  const text = html.replace(/<[^>]+>/g, "").replace(/&nbsp;/g, " ").replace(/&#(\d+);/g, (m, n) => String.fromCodePoint(+n))
    .replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, "\"").replace(/&#039;|&apos;/g, "'");
  return text.replace(/https?:\/\/\S+|www\.\S+/g, " ").replace(/\u00ad/g, "");
}
async function book(code, s) {
  if (s.g) return gutenberg(await get("https://www.gutenberg.org/cache/epub/" + s.g + "/pg" + s.g + ".txt", path.join(CACHE, "pg" + s.g + ".txt")));
  // the page itself (action=render), not the API, which answers busy
  // clients with 429 more often
  const [host, title] = s.ws;
  const u = "https://" + host + "/w/index.php?action=render&title=" + encodeURIComponent(title);
  return wikisource(await get(u, path.join(CACHE, "ws-" + host + "-" + title.replace(/[^\p{L}\p{N}]+/gu, "_") + ".html")));
}

// lines from editors and transcribers, not from the work
const NOTES = /[0-9]{3}|http|Gutenberg|ISBN|©|Produced by|Proofread|Thanks to|transcri|edition|e-?text|\bthe\b/i;
const one = (s) => s.replace(/\s+/g, " ").trim();
function paragraphs(t) {
  return t.split(/\n\s*\n/).map(one).filter((p) => p.length >= 220 && p.length <= 900 && /[.!?»"”]$/.test(p) &&
    (p.match(/\p{L}/gu) || []).length / p.length > 0.7 && !/[0-9]{3}|http|Gutenberg|ISBN|©/i.test(p));
}
// A passage starting at `start`, cut after a sentence near 700 characters.
function passage(t, start) {
  const flat = one(t), i = flat.indexOf(start);
  if (i === -1) return null;
  const s = flat.slice(i, i + 1100);
  const cut = Math.max(s.lastIndexOf(". ", 900), s.lastIndexOf("! ", 900), s.lastIndexOf("? ", 900));
  return cut > 250 ? s.slice(0, cut + 1) : s.slice(0, 700);
}

(async () => {
  fs.mkdirSync(CACHE, { recursive: true });
  fs.mkdirSync(path.join(__dirname, "texts"), { recursive: true });
  for (const code of Object.keys(SOURCES).sort()) {
    const fix = FIX[code] || ((x) => x);
    const texts = [], count = new Map(), sentences = new Set();
    for (const s of SOURCES[code]) {
      const whole = fix((await book(code, s)).normalize("NFC"));
      // the title pages and transcriber's notes: paragraphs, words and
      // sentences come from the first 3% on (the opening is searched in all)
      const t = s.g ? whole.slice(Math.floor(whole.length * 0.03)) : whole;
      const slug = s.w.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 30) ||
        "w" + (SOURCES[code].indexOf(s) + 1);
      const picks = [];
      const first = s.start && passage(whole, s.start);
      if (first) picks.push(first);
      const ps = paragraphs(t);
      for (let k = 1; picks.length < (first ? 2 : 3) && k <= 3 && ps.length; k++) picks.push(ps[Math.floor(ps.length * k / 4)]);
      [...new Set(picks)].forEach((p, n) => texts.push({ id: code + "-" + slug.replace(/-+$/, "") + (n ? "-" + (n + 1) : ""), a: s.a, w: s.w, y: s.y, t: p }));
      for (const w of t.split(/[^\p{L}\p{M}'’-]+/u)) {
        const x = w.replace(/^['’-]+|['’-]+$/g, "").replace(/’/g, "'");
        if (!x || x.length > 30 || /\p{Lu}.*\p{Lu}/u.test(x.slice(1))) continue;
        count.set(x, (count.get(x) || 0) + 1);
      }
      // whole sentences: after a sentence end, starting with a capital
      for (const m of (" " + one(t)).split(/(?<=[.!?])\s+/u)) {
        const x = m.trim();
        if (x.length >= 20 && x.length <= 90 && /^\p{Lu}/u.test(x) && /[.!?]$/.test(x) && !/[«»"“”()\[\]:;]|\s-|-\s/.test(x) && !NOTES.test(x)) sentences.add(x);
      }
    }
    // a word written with a capital only at the start of a sentence counts
    // as its small form; one never written small is a name, left out
    const merged = new Map();
    for (const [w, n] of count) { const low = w.toLowerCase(); if (count.has(low)) merged.set(low, (merged.get(low) || 0) + n); }
    // words met three times or more; in a small set of books twice is enough
    const min = [...merged.values()].filter((n) => n >= 3).length >= 1500 ? 3 : 2;
    const words = [...merged.entries()].filter((e) => e[1] >= min).sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1)).slice(0, 1500).map((e) => e[0]);
    const sents = [...sentences].filter((x) => x.split(" ").length >= 4);
    const pick = [];
    for (let k = 0; k < 40 && sents.length; k++) pick.push(sents[Math.floor(sents.length * k / 40)]);
    const out = { ver: 1, code, note: "Generated by languages/texts.js from public-domain literature; see sources.", sources: SOURCES[code].map((s) => ({ a: s.a, w: s.w, y: s.y, from: s.g ? "Project Gutenberg #" + s.g : "Wikisource " + s.ws.join(": ") })),
      texts, words, sentences: [...new Set(pick)] };
    fs.writeFileSync(path.join(__dirname, "texts", code + ".json"), JSON.stringify(out, null, 1) + "\n");
    console.log("languages/texts/" + code + ".json", texts.length, "passages,", words.length, "words,", out.sentences.length, "sentences");
  }
})().catch((e) => { console.error(e); process.exit(1); });

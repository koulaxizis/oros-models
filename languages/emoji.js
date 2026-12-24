#!/usr/bin/env node
// ============================================================
// orOS models — languages/emoji.js: writes emoji/<code>.json, the
// "emoji" part of a language for your texts (orOS LANG-DL wave Λ3):
// the names and keywords of every emoji of orOS's emoji picker in that
// language, so the picker finds 😀 by "sourire" or "улыбка" once the
// language is added in Settings › Language & search.
//
// Sources (npm packages, fetched into a scratch folder, never kept here):
//   npm pack unicode-emoji-json@0.9.0 cldr-annotations-full@49.0.0 cldr-annotations-derived-full@49.0.0
//   tar xzf each into <dir>/u, <dir>/c, <dir>/d
//   node languages/emoji.js <dir>/u/package <dir>/c/package <dir>/d/package
// unicode-emoji-json (MIT): which emoji, the same ones as orOS's
// emoji/data.js (emoji 15.0 and older). CLDR annotations and derived
// annotations 49.0.0 (Unicode License V3, emoji/LICENSE.txt): names
// and keywords.
//
// Each file is plain data: { ver: 1, code, source, rows } where rows is
// one line per emoji: emoji \t name \t other words (folded: lower case,
// no accents). An emoji the language has no name for is left out.
// ============================================================
"use strict";
const fs = require("fs");
const path = require("path");

const [uDir, cDir, dDir] = process.argv.slice(2);
if (!uDir || !cDir || !dDir) { console.error("usage: emoji.js <unicode-emoji-json> <cldr-annotations-full> <cldr-annotations-derived-full>"); process.exit(2); }
const ROOT = path.join(__dirname, "..");
const MAX_VERSION = 15.0;
const CODES = ["ar", "bg", "cs", "de", "es", "fi", "fr", "hu", "it", "ja", "nl", "pl", "pt", "ro", "ru", "sq", "sv", "tr", "uk", "zh"];

const groups = JSON.parse(fs.readFileSync(path.join(uDir, "data-by-group.json"), "utf8"));
const list = [];
for (const g of groups) for (const e of g.emojis) if (parseFloat(e.emoji_version) <= MAX_VERSION) list.push(e.emoji);

const noVs = (e) => e.replace(/\uFE0F/g, "");
const fold = (x) => String(x || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/ß/g, "ss");
const clean = (x) => String(x).replace(/[\t\n|]/g, " ").trim();

fs.mkdirSync(path.join(ROOT, "emoji"), { recursive: true });
for (const code of CODES) {
  const ann = {};
  for (const [dir, kind] of [[cDir, "annotations"], [dDir, "annotationsDerived"]]) {
    const f = path.join(dir, kind, code, "annotations.json");
    if (!fs.existsSync(f)) continue;
    const j = JSON.parse(fs.readFileSync(f, "utf8"));
    const a = (j.annotations && j.annotations.annotations) || (j.annotationsDerived && j.annotationsDerived.annotations) || {};
    for (const k of Object.keys(a)) if (!ann[k]) ann[k] = a[k];
  }
  const rows = [];
  for (const e of list) {
    const a = ann[e] || ann[noVs(e)];
    if (!a || !a.tts || !a.tts[0]) continue;
    const name = clean(a.tts[0]);
    const words = new Set();
    for (const w of a.default || []) fold(w).split(/[\s:,]+/).forEach((x) => { if (x) words.add(x); });
    fold(name).split(/[\s:,]+/).forEach((x) => words.delete(x));
    rows.push([e, name, [...words].join(" ")].join("\t"));
  }
  const out = { ver: 1, code, source: "Unicode CLDR annotations 49.0.0 (Unicode License V3)", rows: rows.join("\n") };
  fs.writeFileSync(path.join(ROOT, "emoji", code + ".json"), JSON.stringify(out) + "\n");
  console.log("emoji/" + code + ".json", rows.length, "of", list.length, "emoji,", JSON.stringify(out).length, "bytes");
}

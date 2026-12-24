#!/usr/bin/env node
// ============================================================
// orOS models — languages/make.js: writes languages/index.json, the
// catalogue of "languages for your texts" (orOS LANG-DL, Chris
// 2026-12-22/24). orOS's Settings › Language & search › Languages for
// your texts reads it: for each language, what orOS can download for
// it (translation, a reading voice; later spell checking, text
// recognition, keyboards, emoji names), with each part's size,
// licence and source. English and Greek are not listed: orOS always
// has them.
//
// Nothing here is a model: the catalogue only points at files that
// orOS's own mirrors already hold, checked by SHA-256 where they are
// kept (translation: translate/index.json and orOS translate/engine.js;
// voices: koulaxizis/oros-models-vision index.json and orOS
// voicekit/voicekit.js). Parts that are plain files kept here (from
// wave Λ2 on: spell/, ocr/; Λ3: keyboard/, emoji/) carry their own size and SHA-256 under "files".
//
// A new language is one line in LANGS below; run `node languages/make.js`
// and commit languages/index.json. Never edit index.json by hand.
// ============================================================
"use strict";
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");

const ROOT = path.join(__dirname, "..");
const TR = JSON.parse(fs.readFileSync(path.join(ROOT, "translate", "index.json"), "utf8"));

// code, English name, Greek name, the language's own name
const LANGS = [
  ["ar", "Arabic", "Αραβικά", "العربية"],
  ["bg", "Bulgarian", "Βουλγαρικά", "Български"],
  ["cs", "Czech", "Τσέχικα", "Čeština"],
  ["de", "German", "Γερμανικά", "Deutsch"],
  ["es", "Spanish", "Ισπανικά", "Español"],
  ["fi", "Finnish", "Φινλανδικά", "Suomi"],
  ["fr", "French", "Γαλλικά", "Français"],
  ["hu", "Hungarian", "Ουγγρικά", "Magyar"],
  ["it", "Italian", "Ιταλικά", "Italiano"],
  ["ja", "Japanese", "Ιαπωνικά", "日本語"],
  ["nl", "Dutch", "Ολλανδικά", "Nederlands"],
  ["pl", "Polish", "Πολωνικά", "Polski"],
  ["pt", "Portuguese", "Πορτογαλικά", "Português"],
  ["ro", "Romanian", "Ρουμανικά", "Română"],
  ["ru", "Russian", "Ρωσικά", "Русский"],
  ["sq", "Albanian", "Αλβανικά", "Shqip"],
  ["sv", "Swedish", "Σουηδικά", "Svenska"],
  ["tr", "Turkish", "Τουρκικά", "Türkçe"],
  ["uk", "Ukrainian", "Ουκρανικά", "Українська"],
  ["zh", "Chinese (Simplified)", "Κινέζικα (απλοποιημένα)", "简体中文"]
];

// Reading voices orOS's voicekit knows, free for any use (Bible VOICE-*).
// bytes: the voice's own files (model + config) in oros-models-vision
// (de) or koulaxizis/oros-voices (LANG-DL Λ4: the others; CC BY 4.0 ones
// come from the Hi-Fi TTS base model, credited in orOS).
const VOICES = {
  de: [{ id: "de-thorsten", name: "Thorsten", bytes: 63221984 + 6455, licence: "CC0-1.0",
         source: "Piper voice de_DE-thorsten-medium (Thorsten-Voice, rhasspy/piper-voices)" }],
  es: [{ id: "es-davefx", name: "Davefx", bytes: 63221984 + 6175, licence: "CC0-1.0",
         source: "Piper voice es_ES-davefx-medium (rhasspy/piper-voices)" }],
  it: [{ id: "it-paola", name: "Paola", bytes: 63221984 + 6114, licence: "CC-BY-4.0",
         source: "Piper voice it_IT-paola-medium (rhasspy/piper-voices; base Hi-Fi TTS, NVIDIA, reader Cori Samuel)" }],
  pt: [{ id: "pt-tugao", name: "Tugão", bytes: 63221984 + 6280, licence: "CC-BY-4.0",
         source: "Piper voice pt_PT-tugão-medium (rhasspy/piper-voices; base Hi-Fi TTS, NVIDIA, reader Cori Samuel)" }],
  ro: [{ id: "ro-mihai", name: "Mihai", bytes: 63221984 + 6164, licence: "CC0-1.0",
         source: "Piper voice ro_RO-mihai-medium (rhasspy/piper-voices)" }],
  fi: [{ id: "fi-harri", name: "Harri", bytes: 63221984 + 6079, licence: "CC0-1.0",
         source: "Piper voice fi_FI-harri-medium (rhasspy/piper-voices)" }],
  hu: [{ id: "hu-anna", name: "Anna", bytes: 63221984 + 6106, licence: "CC-BY-4.0",
         source: "Piper voice hu_HU-anna-medium (rhasspy/piper-voices; base Hi-Fi TTS, NVIDIA, reader Cori Samuel)" }],
  cs: [{ id: "cs-jirka", name: "Jirka", bytes: 63221984 + 6154, licence: "CC-BY-4.0",
         source: "Piper voice cs_CZ-jirka-medium (rhasspy/piper-voices; base Hi-Fi TTS, NVIDIA, reader Cori Samuel)" }],
  pl: [{ id: "pl-gosia", name: "Gosia", bytes: 63221984 + 6131, licence: "CC-BY-4.0",
         source: "Piper voice pl_PL-gosia-medium (rhasspy/piper-voices; base Hi-Fi TTS, NVIDIA, reader Cori Samuel)" }],
  sq: [{ id: "sq-edon", name: "Edon", bytes: 63221984 + 6208, licence: "CC0-1.0",
         source: "Piper voice sq_AL-edon-medium (rhasspy/piper-voices)" }]
};

// Spell checking (Λ2): Hunspell dictionaries in spell/<code>/ (<code>.aff,
// <code>.dic.gz), unchanged copies of wooorm/dictionaries (from
// LibreOffice and the projects named in each LICENSE.txt) or, for
// Arabic and Albanian, of LibreOffice/dictionaries. licence as each
// dictionary states it (SPDX).
const SPELL = {
  ar: ["GPL-2.0-or-later OR LGPL-2.1-or-later OR MPL-1.1", "Ayaspell (LibreOffice dictionaries)"],
  bg: ["GPL-2.0 OR LGPL-2.1 OR MPL-1.1", "LibreOffice dictionaries via wooorm/dictionaries"],
  cs: ["GPL-2.0", "LibreOffice dictionaries via wooorm/dictionaries"],
  de: ["GPL-2.0 OR GPL-3.0", "igerman98 (LibreOffice) via wooorm/dictionaries"],
  es: ["GPL-3.0 OR LGPL-3.0 OR MPL-1.1", "RLA-ES via wooorm/dictionaries"],
  fr: ["MPL-2.0", "Grammalecte via wooorm/dictionaries"],
  hu: ["GPL-2.0 OR LGPL-2.1 OR MPL-1.1", "Magyar Ispell via wooorm/dictionaries"],
  it: ["GPL-3.0", "LibreOffice dictionaries via wooorm/dictionaries"],
  nl: ["BSD-3-Clause OR CC-BY-3.0", "OpenTaal via wooorm/dictionaries"],
  pl: ["GPL-3.0 OR LGPL-3.0 OR MPL-2.0", "SJP.PL via wooorm/dictionaries"],
  pt: ["LGPL-3.0 OR MPL-2.0", "VERO (Brazil) via wooorm/dictionaries"],
  ro: ["GPL-2.0 OR LGPL-2.1 OR MPL-1.1", "ROSPELL via wooorm/dictionaries"],
  ru: ["BSD-3-Clause", "LibreOffice dictionaries via wooorm/dictionaries"],
  sq: ["GPL-2.0-or-later", "LibreOffice dictionaries (shkenca.org)"],
  sv: ["LGPL-3.0", "Den stora svenska ordlistan via wooorm/dictionaries"],
  tr: ["MIT", "tdd-ai/hunspell-tr via wooorm/dictionaries"],
  uk: ["GPL-3.0", "LibreOffice dictionaries via wooorm/dictionaries"]
};
// Text recognition (Λ2): Tesseract tessdata_fast models in ocr/
// (<tess>.traineddata.gz, gzip of the unchanged file, Apache-2.0).
// English and Greek come with every language, so a page in two
// languages reads in one go (orOS reads "<tess>+eng+ell").
const OCR = { ar: "ara", bg: "bul", cs: "ces", de: "deu", es: "spa", fi: "fin", fr: "fra", hu: "hun", it: "ita",
  ja: "jpn", nl: "nld", pl: "pol", pt: "por", ro: "ron", ru: "rus", sq: "sqi", sv: "swe", tr: "tur", uk: "ukr", zh: "chi_sim" };

// Keyboards (Λ3): keyboard/<code>.json from languages/keyboards.js
// (xkeyboard-config layouts; practice texts from public-domain
// literature). typing: false = the on-screen keyboard only (see there).
const KEYBOARD_TYPING_OFF = ["ar", "pl"];
// Emoji names (Λ3): emoji/<code>.json from languages/emoji.js (CLDR).

function fileOf(rel) {
  const buf = fs.readFileSync(path.join(ROOT, rel));
  return { p: rel, size: buf.length, sha: crypto.createHash("sha256").update(buf).digest("hex") };
}
function filesPart(files, licence, source, extra) {
  const out = { files: files.map(fileOf), licence, source };
  out.bytes = out.files.reduce((n, f) => n + f.size, 0);
  return Object.assign(out, extra || {});
}

// Λ5: Chromium's own dictionary for the same language (languages/
// chromium-spell.js, spell/<code>/chromium/), for orOS USB's and orOS
// Portable's browser only; orOS itself never downloads it. lang is
// Chromium's language-region; each file (gzip of the .bdic) lists the names the browser may
// look for it under (a -3-1 file also serves Chromium releases that still
// ask for -3-0).
const CHROMIUM = require("./chromium-spell.js");
function chromiumSpell(code) {
  const reg = CHROMIUM.REGION[code], dir = "spell/" + code + "/chromium/";
  if (!reg || !fs.existsSync(path.join(ROOT, dir))) return null;
  const names = fs.readdirSync(path.join(ROOT, dir)).filter((n) => /\.bdic\.gz$/.test(n)).sort();
  if (!names.length) return null;
  const files = names.map((n) => {
    const f = fileOf(dir + n);
    const b = n.replace(/\.gz$/, "");
    f.names = [b];
    const m = /^(.*)-3-1\.bdic$/.exec(b);
    if (m && names.indexOf(m[1] + "-3-0.bdic.gz") === -1) f.names.push(m[1] + "-3-0.bdic");
    return f;
  });
  return { lang: reg, files, bytes: files.reduce((n, f) => n + f.size, 0),
    source: "Chromium hunspell_dictionaries " + CHROMIUM.COMMIT.slice(0, 12) + " (README in the folder)" };
}

function translatePart(code) {
  const pairs = [code + "-en", "en-" + code].filter((p) => TR.pairs[p]);
  if (!pairs.length) return null;
  let bytes = 0;
  pairs.forEach((p) => Object.values(TR.pairs[p].files).forEach((f) => { bytes += f.gz; }));
  return { pairs, bytes, licence: "MPL-2.0", source: "Mozilla Firefox Translations (github.com/mozilla/translations)" };
}

const out = { version: 1, note: "Generated by languages/make.js; read by orOS Settings › Language & search › Languages for your texts. English and Greek are always in orOS and not listed.", languages: [] };
LANGS.forEach(([code, en, el, own]) => {
  const parts = {};
  const t = translatePart(code);
  if (t) parts.translate = t;
  if (SPELL[code]) parts.spell = filesPart(["spell/" + code + "/" + code + ".aff", "spell/" + code + "/" + code + ".dic.gz"], SPELL[code][0], SPELL[code][1]);
  if (parts.spell) {
    const c = chromiumSpell(code);
    if (c) parts.spell.chromium = c;
  }
  if (OCR[code]) parts.ocr = filesPart(["ocr/" + OCR[code] + ".traineddata.gz", "ocr/eng.traineddata.gz", "ocr/ell.traineddata.gz"],
    "Apache-2.0", "Tesseract tessdata_fast (github.com/tesseract-ocr/tessdata_fast)", { tess: OCR[code] });
  if (fs.existsSync(path.join(ROOT, "keyboard", code + ".json")))
    parts.keyboard = filesPart(["keyboard/" + code + ".json"], "MIT",
      "xkeyboard-config layouts; practice texts from public-domain literature",
      { typing: KEYBOARD_TYPING_OFF.indexOf(code) === -1 });
  if (fs.existsSync(path.join(ROOT, "emoji", code + ".json")))
    parts.emoji = filesPart(["emoji/" + code + ".json"], "Unicode-3.0", "Unicode CLDR annotations 49.0.0");
  if (VOICES[code]) parts.voice = { voices: VOICES[code].map((v) => ({ id: v.id, name: v.name, bytes: v.bytes, licence: v.licence, source: v.source })) };
  out.languages.push({ code, name: { en, el }, own, parts });
});
fs.writeFileSync(path.join(__dirname, "index.json"), JSON.stringify(out, null, 1) + "\n");
console.log("languages/index.json: " + out.languages.length + " languages");

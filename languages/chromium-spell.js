#!/usr/bin/env node
// Chromium's own spell-check dictionaries for the catalogue's languages
// (LANG-DL Λ5): the browser of orOS USB and orOS Portable checks spelling
// in web pages and plain text fields with these, never with a file it
// fetched from Google itself. Chromium reads only its own .bdic format
// (Hunspell converted by its convert_dict), so these are unchanged copies
// of chromium/deps/hunspell_dictionaries at a pinned commit (gzipped:
// <name>.bdic.gz), each with the README that names its authors and
// licence, in spell/<code>/chromium/.
// The browser looks a dictionary up by a versioned file name that changes
// between Chromium releases (spellcheck_common.cc), so every version the
// repository holds is copied, and make.js lists the names each one serves.
//   node languages/chromium-spell.js   (needs curl; writes the files, prints the table)
"use strict";
const fs = require("fs"), path = require("path"), crypto = require("crypto"), zlib = require("zlib"), { execFileSync } = require("child_process");

const REPO = "https://chromium.googlesource.com/chromium/deps/hunspell_dictionaries";
const COMMIT = "7829d0c2864eb4a17d3d28e09160621ed1f76728";
// catalogue code → Chromium's language-region (its kSupportedSpellCheckerLanguages)
const REGION = { bg: "bg-BG", cs: "cs-CZ", de: "de-DE", es: "es-ES", fr: "fr-FR", hu: "hu-HU", it: "it-IT",
  nl: "nl-NL", pl: "pl-PL", pt: "pt-BR", ro: "ro-RO", ru: "ru-RU", sq: "sq", sv: "sv-SE", tr: "tr-TR", uk: "uk-UA" };
// the README of a dictionary whose name is not README_<region>.txt
const README = { de: "README_de_DE_neu.txt", tr: "README_tr.txt" };
const ROOT = path.join(__dirname, "..");

function get(name) {
  const b64 = execFileSync("curl", ["-fsSL", "--retry", "3", `${REPO}/+/${COMMIT}/${encodeURIComponent(name)}?format=TEXT`], { maxBuffer: 1 << 28 });
  return Buffer.from(b64.toString("ascii"), "base64");
}
function list() {
  const t = execFileSync("curl", ["-fsSL", `${REPO}/+/${COMMIT}/?format=JSON`]).toString().replace(/^\)\]\}'\n/, "");
  return JSON.parse(t).entries.map((e) => e.name);
}

if (require.main === module) {
  const names = list();
  for (const [code, reg] of Object.entries(REGION)) {
    const dir = path.join(ROOT, "spell", code, "chromium");
    fs.mkdirSync(dir, { recursive: true });
    const files = names.filter((n) => new RegExp("^" + reg.replace(/-/g, "\\-") + "-\\d+-\\d+\\.bdic$").test(n));
    if (!files.length) throw new Error("no dictionary for " + code);
    for (const f of files) {
      const b = get(f);
      if (b.subarray(0, 4).toString("latin1") !== "BDic") throw new Error(f + " is not a Chromium dictionary");
      // kept as gzip of the unchanged file (as the .dic.gz beside it), so
      // oros-models' Pages site stays under GitHub's 1 GB
      fs.writeFileSync(path.join(dir, f + ".gz"), zlib.gzipSync(b, { level: 9 }));
      console.log(code, f, b.length, crypto.createHash("sha256").update(b).digest("hex"));
    }
    const readme = README[code] || "README_" + reg.replace(/-/g, "_") + ".txt";
    if (names.includes(readme)) fs.writeFileSync(path.join(dir, readme), get(readme));
    else console.log(code, "no", readme);
  }
}
module.exports = { REGION, COMMIT };

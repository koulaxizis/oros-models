#!/usr/bin/env node
// ============================================================
// orOS models — languages/keyboards.js: writes keyboard/<code>.json,
// the "keyboard" part of a language for your texts (orOS LANG-DL wave
// Λ3, Chris 2026-12-24). orOS's on-screen keyboard (osk.js) and Typing
// Tutor (typing/) read it once the language's keyboard is added in
// Settings › Language & search › Languages for your texts.
//
// The layouts come from xkeyboard-config (the X11/Wayland keyboard
// data, MIT/X11 licence), compiled by xkbcomp on the machine that runs
// this script (Debian/Ubuntu: apt install x11-xkb-utils xkb-data):
//   node languages/keyboards.js [--xkb /usr/share/X11/xkb]
// Practice texts (public-domain literature) come from
// languages/texts/<code>.json (written by languages/texts.js); the
// Typing Tutor's practice words are the most frequent words of those
// texts, its sentences their shorter sentences. A language with no
// texts file still gets its layouts (the course then has no words).
//
// Each file is plain data, never code:
//   { ver: 1, code, name, short, source,
//     osk: { rows: [[ch…]…], shifted: { ch: ch }, dead: { ch: name },
//            combine: { name: { ch: ch } } },
//     typing?: { iso, rows: [[code…]×4], keys: { code: [normal, shift] },
//                dead: { name: { ch: ch } }, words: [], sentences: [],
//                texts: [{ id, a, w, y, t }] } }
// A key value "dead:<name>" is a dead key. typing is left out where a
// language's letters need AltGr (Polish) or the text runs right to left
// (Arabic): the on-screen keyboard still has them.
// Never edit keyboard/*.json by hand; run this again.
// ============================================================
"use strict";
const fs = require("fs");
const path = require("path");
const os = require("os");
const { execFileSync } = require("child_process");

const ROOT = path.join(__dirname, "..");
const argv = process.argv.slice(2);
const XKB = argv.indexOf("--xkb") !== -1 ? argv[argv.indexOf("--xkb") + 1] : "/usr/share/X11/xkb";
const KEYSYMDEF = "/usr/include/X11/keysymdef.h";

// code → [xkb layout(variant), layout name, short, options]
//   typing: false  no Typing Tutor course (see above)
//   altgr: true    the letters on AltGr get a row of their own on the
//                  on-screen keyboard (Polish: ą ć ę ł ń ó ś ź ż)
const LAYOUTS = {
  ar: ["ara", "العربية", "ع", { typing: false }],
  bg: ["bg(bds)", "Български (БДС)", "БГ", {}],
  cs: ["cz", "Čeština (QWERTZ)", "CS", {}],
  de: ["de", "Deutsch (QWERTZ)", "DE", {}],
  es: ["es", "Español", "ES", {}],
  fi: ["fi", "Suomi", "FI", {}],
  fr: ["fr", "Français (AZERTY)", "FR", {}],
  hu: ["hu", "Magyar (QWERTZ)", "HU", {}],
  it: ["it", "Italiano", "IT", {}],
  pl: ["pl", "Polski (programisty)", "PL", { typing: false, altgr: true }],
  pt: ["pt", "Português (Portugal)", "PT", {}],
  ro: ["ro(std)", "Română (standard)", "RO", {}],
  ru: ["ru", "Русский (ЙЦУКЕН)", "РУ", {}],
  sq: ["al", "Shqip", "SQ", {}],
  sv: ["se", "Svenska", "SV", {}],
  tr: ["tr", "Türkçe (Q)", "TR", {}],
  uk: ["ua", "Українська", "УК", {}]
};

// XKB key names → KeyboardEvent.code (the physical keys orOS knows).
const DIG = ["Digit1", "Digit2", "Digit3", "Digit4", "Digit5", "Digit6", "Digit7", "Digit8", "Digit9", "Digit0", "Minus", "Equal"];
const AD = ["KeyQ", "KeyW", "KeyE", "KeyR", "KeyT", "KeyY", "KeyU", "KeyI", "KeyO", "KeyP", "BracketLeft", "BracketRight"];
const AC = ["KeyA", "KeyS", "KeyD", "KeyF", "KeyG", "KeyH", "KeyJ", "KeyK", "KeyL", "Semicolon", "Quote"];
const AB = ["KeyZ", "KeyX", "KeyC", "KeyV", "KeyB", "KeyN", "KeyM", "Comma", "Period", "Slash"];
const CODE = { TLDE: "Backquote", BKSL: "Backslash", LSGT: "IntlBackslash" };
DIG.forEach((c, i) => { CODE["AE" + String(i + 1).padStart(2, "0")] = c; });
AD.forEach((c, i) => { CODE["AD" + String(i + 1).padStart(2, "0")] = c; });
AC.forEach((c, i) => { CODE["AC" + String(i + 1).padStart(2, "0")] = c; });
AB.forEach((c, i) => { CODE["AB" + String(i + 1).padStart(2, "0")] = c; });

// Dead keys: our name and the combining mark it puts on the next letter.
const DEAD = {
  dead_grave: ["grave", "\u0300"], dead_acute: ["acute", "\u0301"], dead_circumflex: ["circ", "\u0302"],
  dead_tilde: ["tilde", "\u0303"], dead_macron: ["macron", "\u0304"], dead_breve: ["breve", "\u0306"],
  dead_abovedot: ["dot", "\u0307"], dead_diaeresis: ["dial", "\u0308"], dead_abovering: ["ring", "\u030A"],
  dead_doubleacute: ["dacute", "\u030B"], dead_caron: ["caron", "\u030C"], dead_cedilla: ["cedil", "\u0327"],
  dead_ogonek: ["ogonek", "\u0328"], dead_belowdot: ["bdot", "\u0323"], dead_belowcomma: ["bcomma", "\u0326"]
};
// What the on-screen keyboard shows on a dead key.
const MARK = { grave: "`", acute: "´", circ: "^", tilde: "~", macron: "¯", breve: "˘", dot: "˙", dial: "¨",
  ring: "˚", dacute: "˝", caron: "ˇ", cedil: "¸", ogonek: "˛", bdot: "̣", bcomma: "̦" };

// keysym name → character
const SYM = {};
for (const line of fs.readFileSync(KEYSYMDEF, "utf8").split("\n")) {
  const m = /^#define XK_(\w+)\s+0x([0-9a-f]+)\s*\/\*[ (]*U\+([0-9A-F]{4,6})/i.exec(line);
  if (m && !SYM[m[1]]) SYM[m[1]] = String.fromCodePoint(parseInt(m[3], 16));
}
function charOf(name) {
  if (!name || name === "NoSymbol" || name === "VoidSymbol") return null;
  if (DEAD[name]) return "dead:" + DEAD[name][0];
  if (/^U[0-9A-Fa-f]{4,6}$/.test(name)) return (String.fromCodePoint(parseInt(name.slice(1), 16))).normalize("NFKC");
  if (/^0x100[0-9a-f]{4,5}$/i.test(name)) return String.fromCodePoint(parseInt(name.slice(5), 16));
  if (/^[0-9]$/.test(name)) return name;
  if (SYM[name]) return SYM[name];
  return null;
}

function compile(spec) {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "xkb-"));
  const src = path.join(tmp, "in.xkb"), dst = path.join(tmp, "out.xkb");
  fs.writeFileSync(src, 'xkb_keymap { xkb_keycodes {include "evdev+aliases(qwerty)"}; xkb_types {include "complete"}; ' +
    'xkb_compat {include "complete"}; xkb_symbols {include "pc+' + spec + '"}; };\n');
  execFileSync("xkbcomp", ["-w0", "-I" + XKB, "-xkb", src, dst]);
  const text = fs.readFileSync(dst, "utf8");
  fs.rmSync(tmp, { recursive: true, force: true });
  const keys = {};
  const re = /key <(\w+)> \{([^}]*)\}/g;
  let m;
  while ((m = re.exec(text))) {
    const code = CODE[m[1]];
    // "symbols[Group1]= [ … ]", or a plain "[ … ]" for a key with one group
    const s = /symbols\[Group1\]\s*=\s*\[([^\]]*)\]/.exec(m[2]) || /^\s*\[([^\]]*)\]\s*$/.exec(m[2]);
    if (!code || !s) continue;
    keys[code] = s[1].split(",").map((x) => charOf(x.trim()));
  }
  return keys;
}

// a letter (the Arabic lam-alef key types two: ل ا)
const isLetter = (c) => typeof c === "string" && /^\p{L}{1,2}$/u.test(c);
const isDead = (c) => typeof c === "string" && c.indexOf("dead:") === 0;

function build(code) {
  const [spec, name, short, opt] = LAYOUTS[code];
  const k = compile(spec);
  const L1 = (c) => (k[c] || [])[0] || null, L2 = (c) => (k[c] || [])[1] || null;

  // ---- the on-screen keyboard: letter keys and dead keys ----
  const shifted = {}, dead = {}, used = new Set();
  function oskKey(c, deadOk) {
    const a = L1(c), b = L2(c);
    if (isDead(a) && deadOk) {
      const mk = MARK[a.slice(5)];
      dead[mk] = a.slice(5);
      if (isDead(b)) { const mk2 = MARK[b.slice(5)]; dead[mk2] = b.slice(5); shifted[mk] = mk2; }
      return mk;
    }
    if (!isLetter(a)) return null;
    // Shift gives the capital, unless the key's own second level is
    // another letter (Turkish i İ, ı I) or, in a script without
    // capitals (Arabic), a mark or a letter.
    const caseless = a.toUpperCase() === a && a.toLowerCase() === a;
    if (b && !isDead(b) && b !== a.toUpperCase() &&
        (caseless ? /^[\p{L}\p{M}]$/u.test(b) : isLetter(b))) shifted[a] = b;
    used.add(a);
    return a;
  }
  const rowOf = (codes, deadOk) => codes.map((c) => oskKey(c, deadOk)).filter(Boolean);
  const top = rowOf(DIG, true);                        // letters on the number row (cs, fr, hu …)
  const r1 = rowOf(AD, true);
  const r2 = rowOf(AC, true).concat(rowOf(["Backslash", "Backquote"], false));
  const r3 = rowOf(["IntlBackslash"], true).concat(rowOf(AB, true));
  const rows = [];
  if (top.filter(isLetter).length >= 3) rows.push(top);
  else top.forEach((c) => r1.push(c));
  rows.push(r1, r2);
  if (opt.altgr) {
    const extra = [];
    AD.concat(AC, AB).forEach((c) => { const x = (k[c] || [])[2]; if (isLetter(x) && !used.has(x) && x === x.toLowerCase()) extra.push(x); });
    rows.push(extra.filter((x) => /[ąćęłńóśźż]/.test(x)));
    rows[rows.length - 1].forEach((x) => used.add(x));
  }
  rows.push(r3);
  const letters = new Set();
  rows.forEach((r) => r.forEach((c) => { if (isLetter(c)) { letters.add(c); letters.add(shifted[c] || c.toUpperCase()); } }));
  const combine = {};
  Object.values(dead).forEach((d) => { combine[d] = composeTable(d, letters); });
  const osk = { rows, shifted, dead, combine };

  const out = { ver: 1, code, name, short, source: "xkeyboard-config " + XKB_VERSION + ", " + spec + " (MIT)", osk };
  if (opt.typing === false) return out;

  // ---- the Typing Tutor: every physical key, two levels ----
  const keys = {};
  ["Backquote"].concat(DIG, AD, AC, ["Backslash", "IntlBackslash"], AB).forEach((c) => {
    if (!k[c]) return;
    const a = k[c][0] || "", b = k[c][1] || "";
    if (a || b) keys[c] = [a, b];
  });
  const iso = !!(keys.IntlBackslash && keys.IntlBackslash[0]);
  const trows = [
    ["Backquote"].concat(DIG),
    AD.concat(iso ? [] : ["Backslash"]),
    AC.concat(iso ? ["Backslash"] : []),
    ["ShiftLeft"].concat(iso ? ["IntlBackslash"] : [], AB, ["ShiftRight"])
  ];
  const typed = new Set();
  Object.values(keys).forEach((v) => v.forEach((c) => { if (c && !isDead(c)) typed.add(c); }));
  const tdead = {};
  Object.values(keys).forEach((v) => v.forEach((c) => { if (isDead(c)) tdead[c.slice(5)] = composeTable(c.slice(5), typed); }));
  const typing = { iso, rows: trows, keys, dead: tdead };
  Object.assign(typing, practice(code, keys, tdead));
  out.typing = typing;
  return out;
}

// base letter → the letter with the dead key's mark (one character only)
function composeTable(d, bases) {
  const mark = Object.values(DEAD).find((x) => x[0] === d)[1];
  const t = {};
  [...bases].sort().forEach((b) => {
    if (!isLetter(b)) return;
    const o = (b + mark).normalize("NFC");
    // only the letters European languages write (Latin-1, Latin
    // Extended-A, Romanian ș ț), not every letter Unicode can compose
    const cp = o.codePointAt(0);
    if (Array.from(o).length === 1 && o !== b && ((cp >= 0xC0 && cp <= 0x17F) || (cp >= 0x218 && cp <= 0x21B))) t[b] = o;
  });
  return t;
}

// ---- practice words, sentences and texts from languages/texts/<code>.json ----
// (languages/texts.js picked them; here only what the layout types)
const skipped = [];
function practice(code, keys, dead) {
  const f = path.join(__dirname, "texts", code + ".json");
  if (!fs.existsSync(f)) return { words: [], sentences: [], texts: [] };
  const src = JSON.parse(fs.readFileSync(f, "utf8"));
  // what the layout types: every key's character and every composition
  const can = new Set([" "]);
  Object.values(keys).forEach((v) => v.forEach((c) => { if (c && !isDead(c)) can.add(c); }));
  Object.values(dead).forEach((t) => Object.values(t).forEach((c) => can.add(c)));
  const plain = (s) => s.replace(/[‘’‚]/g, "'").replace(/[“”„«»]/g, "\"").replace(/[–—]/g, "-").replace(/…/g, "...").replace(/\s+/g, " ").trim();
  const typeable = (s) => Array.from(s).every((c) => can.has(c));
  // punctuation the layout has no key for: ";" becomes ",", other marks
  // are dropped (a letter it cannot type leaves the passage out)
  // a capital with an accent the layout cannot type (À, É on AZERTY) is
  // written without it, as people do on those keyboards
  const bare = (c) => { const b = c.normalize("NFD")[0]; return !can.has(c) && c !== c.toLowerCase() && can.has(b) ? b : c; };
  const fit = (s) => Array.from(s.replace(/;/g, can.has(";") ? ";" : ",")).map(bare).filter((c) => can.has(c) || /\p{L}/u.test(c)).join("").replace(/ +/g, " ").replace(/ ([,.!?])/g, "$1");
  // passages: as written, with the typographic quotes and dashes made
  // plain; one with a letter the layout cannot type is left out
  const texts = [];
  for (const x of src.texts) {
    const t = fit(plain(x.t));
    if (typeable(t)) texts.push({ id: x.id, a: x.a, w: x.w, y: x.y, t });
    else skipped.push(x.id + " (" + [...new Set(Array.from(t).filter((c) => !can.has(c)))].join("") + ")");
  }
  // at most 24 passages, spread over the books
  const few = texts.length <= 24 ? texts.slice() : Array.from({ length: 24 }, (_, i) => texts[Math.floor(i * texts.length / 24)]);
  const words = src.words.filter(typeable).slice(0, 800);
  const sentences = src.sentences.map((x) => fit(plain(x))).filter(typeable);
  return { words, sentences: [...new Set(sentences)].slice(0, 40), texts: few };
}

const XKB_VERSION = (() => {
  try { return execFileSync("dpkg-query", ["-W", "-f=${Version}", "xkb-data"]).toString().split("-")[0]; } catch (e) { return "?"; }
})();

fs.mkdirSync(path.join(ROOT, "keyboard"), { recursive: true });
for (const code of Object.keys(LAYOUTS)) {
  const o = build(code);
  fs.writeFileSync(path.join(ROOT, "keyboard", code + ".json"), JSON.stringify(o) + "\n");
  console.log("keyboard/" + code + ".json", o.osk.rows.map((r) => r.join("")).join(" | "),
    o.typing ? "typing: " + o.typing.words.length + " words, " + o.typing.sentences.length + " sentences, " + o.typing.texts.length + " texts" : "(on-screen only)");
}
if (skipped.length) console.log("passages left out (letters the layout cannot type):", skipped.join(", "));

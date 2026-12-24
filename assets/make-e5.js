#!/usr/bin/env node
// ============================================================
// orOS models — assets/make-e5.js: search-by-meaning vectors for the
// packs (Atelier wave 2 of the Canva-level plan, 2026-12-24).
//
//   node assets/make-e5.js <oros checkout>     (after assets/make.js)
//
// Atelier finds icons and emoji by meaning with multilingual-e5-small
// on the device (orOS semantic.js). Embedding a whole pack there takes
// minutes on a computer and much longer on a phone, so the vectors are
// made here once, by orOS's own semantic.js in Chromium (Playwright),
// the same code and model a device runs: the model is read from
// orOS's mirror (koulaxizis.github.io/oros-models-vision), pinned by
// SHA-256 in semantic.js.
//
// Writes assets/<pack id>.e5: one vector per item, in the pack's item
// order, 384 signed bytes each (semantic-core pack: direction only,
// largest number ±127), nothing else; and adds to each pack's entry in
// assets/index.json  e5: { file, size, sha }.
// The text of an item is the one Atelier reads (atelier/packs.js
// packMeaningText): its name with spaces for dashes, ". ", its words.
// ============================================================
"use strict";
const fs = require("fs"), path = require("path"), http = require("http"), crypto = require("crypto");
const { chromium } = require("playwright");

const OROS = process.argv[2];
const OUT = __dirname;
if (!OROS || !fs.existsSync(path.join(OROS, "semantic.js"))) {
  console.error("usage: node assets/make-e5.js <oros checkout>");
  process.exit(1);
}
const index = JSON.parse(fs.readFileSync(path.join(OUT, "index.json"), "utf8"));

function textOf(item) {
  return [String(item[0]).replace(/-/g, " "), item[2]].filter(Boolean).join(". ");
}

const MIME = { ".js": "application/javascript", ".mjs": "application/javascript", ".wasm": "application/wasm", ".html": "text/html" };
const PAGE = '<!DOCTYPE html><meta charset="utf-8"><script src="modelfetch.js"></script><script src="semantic-core.js"></script><script src="semantic.js"></script>';
const srv = http.createServer(function (q, r) {
  const p = decodeURIComponent(q.url.split("?")[0]);
  if (p === "/") { r.writeHead(200, { "Content-Type": "text/html" }); return r.end(PAGE); }
  const f = path.join(OROS, p);
  if (!f.startsWith(path.resolve(OROS)) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); return r.end(); }
  r.writeHead(200, { "Content-Type": MIME[path.extname(f)] || "application/octet-stream" });
  fs.createReadStream(f).pipe(r);
});

srv.listen(0, "127.0.0.1", async function () {
  const browser = await chromium.launch();
  const page = await browser.newPage();
  page.on("pageerror", function (e) { console.error("page:", e.message); });
  await page.goto("http://127.0.0.1:" + srv.address().port + "/");
  console.log("model: downloading and checking…");
  await page.evaluate(function () { return window.orosMeaning.install(null, null, { quiet: true }); });
  const done = {};          // text → Buffer(384), shared by packs with the same names
  for (const id of Object.keys(index.packs)) {
    const P = index.packs[id];
    const pack = JSON.parse(fs.readFileSync(path.join(OUT, P.file), "utf8"));
    const texts = pack.items.map(textOf);
    const todo = [...new Set(texts.filter(function (t) { return !done[t]; }))];
    const t0 = Date.now();
    for (let i = 0; i < todo.length; i += 32) {
      const part = todo.slice(i, i + 32);
      const vecs = await page.evaluate(function (l) {
        return window.orosMeaning.passages(l).then(function (v) { return v.map(function (x) { return Array.from(x); }); });
      }, part);
      part.forEach(function (t, j) { done[t] = Buffer.from(Int8Array.from(vecs[j]).buffer); });
      if (i % 640 === 0) process.stdout.write("\r" + id + " " + Math.min(todo.length, i + 32) + "/" + todo.length + "   ");
    }
    const buf = Buffer.concat(texts.map(function (t) { return done[t]; }));
    const file = id + ".e5";
    fs.writeFileSync(path.join(OUT, file), buf);
    P.e5 = { file: file, size: buf.length, sha: crypto.createHash("sha256").update(buf).digest("hex") };
    console.log("\r" + id + ": " + texts.length + " items, " + todo.length + " new texts, " + (buf.length / 1048576).toFixed(2) + " MB, " + Math.round((Date.now() - t0) / 1000) + " s");
  }
  fs.writeFileSync(path.join(OUT, "index.json"), JSON.stringify(index, null, 1) + "\n");
  await browser.close();
  srv.close();
});

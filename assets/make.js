#!/usr/bin/env node
// ============================================================
// orOS models — assets/make.js: the graphics packs Atelier downloads
// (Atelier wave 1 of the Canva-level plan, 2026-12-22).
//
//   node assets/make.js <sources folder>
//
// <sources folder> holds the upstream releases, unpacked, unchanged:
//   tabler-icons-<v>/package        npm pack @tabler/icons
//   phosphor-icons-core-<v>/package npm pack @phosphor-icons/core
//   lucide-static-<v>/package       npm pack lucide-static
//   fe                              git clone microsoft/fluentui-emoji
//                                   (sparse: assets/*/metadata.json,
//                                   Flat, High Contrast, LICENSE)
//
// Writes assets/<id>.json (one pack), assets/LICENSE-<set>.txt (the
// upstream licence, unchanged) and assets/index.json (id, file, size,
// SHA-256, count, licence, author, source, version). Never edit those by
// hand: run this again.
//
// What changes on the way (the pictures themselves do not):
//   - brand logos are left out (Tabler's "Brand" category, Phosphor's
//     "brands", Lucide's company icons): trade marks, not ours to hand on
//   - one-colour icons keep only their outlines as SVG path data (circle,
//     rect, line, ellipse, polyline written as paths), in the set's own
//     24 or 256 unit box; an icon whose data would not fit a design
//     element (≤ 3900 characters a path, ≤ 7000 in all) is left out
//   - colour emoji keep their SVG text with only the drawing elements
//     orOS reads faithfully (paths, shapes, gradients; no comments,
//     metadata, scripts, links, clip paths, masks or filters: anything
//     else drops the emoji), people in the default skin tone
//
// Pack JSON (v 1):
//   { v, id, kind "mono"|"color", vb, mode "s" (stroked, round caps) |
//     "f" (filled), sw (stroke width, "s" only), cats: [ids],
//     items: [[name, cat index, "search words", data]] }
//   data: mono → [path d, …]; color → "<svg …>…</svg>"
// ============================================================
"use strict";

var fs = require("fs"), path = require("path"), crypto = require("crypto");

var SRC = process.argv[2];
if (!SRC) { console.error("usage: node assets/make.js <sources folder>"); process.exit(2); }
var OUT = __dirname;

function find(prefix) {
  var d = fs.readdirSync(SRC).filter(function (n) { return n.indexOf(prefix) === 0 && fs.statSync(path.join(SRC, n)).isDirectory(); }).sort();
  if (!d.length) throw new Error("missing " + prefix + "* in " + SRC);
  return path.join(SRC, d[d.length - 1], "package");
}
function readJson(p) { return JSON.parse(fs.readFileSync(p, "utf8")); }
function words(list) {
  var seen = {}, out = [];
  list.join(" ").toLowerCase().replace(/[^a-z0-9\s-]/g, " ").split(/[\s-]+/).forEach(function (w) {
    if (w && !seen[w]) { seen[w] = 1; out.push(w); }
  });
  return out.join(" ");
}

// ---------- SVG elements → path data ----------
function num(v) { var n = Number(v); return isFinite(n) ? n : 0; }
function f(n) { return String(Math.round(n * 1000) / 1000); }
function nodeToD(tag, a) {
  if (tag === "path") return a.d || "";
  if (tag === "circle" || tag === "ellipse") {
    var cx = num(a.cx), cy = num(a.cy), rx = num(tag === "circle" ? a.r : a.rx), ry = num(tag === "circle" ? a.r : a.ry);
    if (!(rx > 0 && ry > 0)) return "";
    return "M" + f(cx - rx) + " " + f(cy) + "a" + f(rx) + " " + f(ry) + " 0 1 0 " + f(2 * rx) + " 0a" + f(rx) + " " + f(ry) + " 0 1 0 " + f(-2 * rx) + " 0";
  }
  if (tag === "rect") {
    var x = num(a.x), y = num(a.y), w = num(a.width), h = num(a.height), r = num(a.rx || a.ry);
    if (!(w > 0 && h > 0)) return "";
    r = Math.min(r, w / 2, h / 2);
    if (!(r > 0)) return "M" + f(x) + " " + f(y) + "h" + f(w) + "v" + f(h) + "h" + f(-w) + "z";
    return "M" + f(x + r) + " " + f(y) + "h" + f(w - 2 * r) + "a" + f(r) + " " + f(r) + " 0 0 1 " + f(r) + " " + f(r) + "v" + f(h - 2 * r) +
      "a" + f(r) + " " + f(r) + " 0 0 1 " + f(-r) + " " + f(r) + "h" + f(-(w - 2 * r)) + "a" + f(r) + " " + f(r) + " 0 0 1 " + f(-r) + " " + f(-r) +
      "v" + f(-(h - 2 * r)) + "a" + f(r) + " " + f(r) + " 0 0 1 " + f(r) + " " + f(-r) + "z";
  }
  if (tag === "line") return "M" + f(num(a.x1)) + " " + f(num(a.y1)) + "L" + f(num(a.x2)) + " " + f(num(a.y2));
  if (tag === "polyline" || tag === "polygon") {
    var p = String(a.points || "").trim().split(/[\s,]+/).map(num);
    if (p.length < 4) return "";
    var d = "M" + f(p[0]) + " " + f(p[1]);
    for (var i = 2; i + 1 < p.length; i += 2) d += "L" + f(p[i]) + " " + f(p[i + 1]);
    return tag === "polygon" ? d + "z" : d;
  }
  return null;                       // anything else: the icon is left out
}
var D_OK = /^[MmLlHhVvCcSsQqTtAaZz0-9eE.,\s+-]+$/;
function monoItem(name, cat, tags, ds) {
  if (!ds || !ds.length) return null;
  var total = 0;
  for (var i = 0; i < ds.length; i++) {
    var d = String(ds[i] || "").replace(/\s+/g, " ").trim();
    if (!d || !D_OK.test(d) || d.length > 3900) return null;
    ds[i] = d; total += d.length;
  }
  if (total > 7000 || ds.length > 60) return null;
  return [name, cat, tags, ds];
}

// a very small reader for the plain SVG files of the sets (no DOM)
function svgNodes(text) {
  var out = [], re = /<([a-zA-Z]+)\b([^>]*?)\/?>/g, m;
  while ((m = re.exec(text))) {
    var tag = m[1], attrs = {}, ar = /([a-zA-Z:-]+)\s*=\s*"([^"]*)"/g, a;
    while ((a = ar.exec(m[2]))) attrs[a[1]] = a[2];
    out.push([tag, attrs]);
  }
  return out;
}

// ---------- the sets ----------
var packs = [], licences = {};

function addPack(p) { packs.push(p); }

// Tabler: outline (stroked) and filled
(function () {
  var dir = find("tabler-icons-"), meta = readJson(path.join(dir, "icons.json")), ver = readJson(path.join(dir, "package.json")).version;
  licences.tabler = fs.readFileSync(path.join(dir, "LICENSE"), "utf8");
  [["outline", "tabler-line", "s"], ["filled", "tabler-solid", "f"]].forEach(function (st) {
    var nodes = readJson(path.join(dir, "tabler-nodes-" + st[0] + ".json"));
    var cats = [], items = [];
    Object.keys(nodes).sort().forEach(function (name) {
      var m = meta[name] || {}, cat = m.category || "Other";
      if (cat === "Brand" || /^brand-/.test(name)) return;
      var ds = [];
      for (var i = 0; i < nodes[name].length; i++) {
        var d = nodeToD(nodes[name][i][0], nodes[name][i][1]);
        if (d === null) return;
        if (d) ds.push(d);
      }
      if (cats.indexOf(cat) < 0) cats.push(cat);
      var it = monoItem(name, cats.indexOf(cat), words([name.replace(/-/g, " "), cat].concat(m.tags || [])), ds);
      if (it) items.push(it);
    });
    addPack({ v: 1, id: st[1], kind: "mono", vb: 24, mode: st[2], sw: st[2] === "s" ? 2 : 0, cats: cats, items: items,
      _meta: { set: "tabler", name: "Tabler Icons " + st[0], lic: "MIT", by: "Paweł Kuna", url: "https://tabler.io/icons", ver: ver } });
  });
})();

// Phosphor: five weights (duotone needs two tones, left out)
(function () {
  var dir = find("phosphor-icons-core-"), ver = readJson(path.join(dir, "package.json")).version;
  licences.phosphor = fs.readFileSync(path.join(dir, "LICENSE"), "utf8");
  // the metadata: icons = [{ name, categories, tags }]
  return import(path.join(dir, "dist", "index.mjs")).then(function (mod) {
    var meta = {};
    mod.icons.forEach(function (e) { meta[e.name] = e; });
    ["regular", "bold", "fill", "light", "thin"].forEach(function (w) {
      var cats = [], items = [];
      var files = fs.readdirSync(path.join(dir, "assets", w)).filter(function (n) { return /\.svg$/.test(n); }).sort();
      files.forEach(function (file) {
        var name = file.replace(/(-(bold|fill|light|thin))?\.svg$/, "");
        var m = meta[name];
        if (!m) return;
        if ((m.categories || []).indexOf("brands") >= 0) return;
        var cat = (m.categories || ["other"])[0];
        var ds = [], ok = true;
        svgNodes(fs.readFileSync(path.join(dir, "assets", w, file), "utf8")).forEach(function (n) {
          if (n[0] === "svg") return;
          var d = nodeToD(n[0], n[1]);
          if (d === null || n[1].transform || n[1].opacity) { ok = false; return; }
          if (d) ds.push(d);
        });
        if (!ok) return;
        if (cats.indexOf(cat) < 0) cats.push(cat);
        var it = monoItem(name, cats.indexOf(cat), words([name.replace(/-/g, " "), cat].concat(m.tags || []).filter(function (t) { return t.charAt(0) !== "*"; })), ds);
        if (it) items.push(it);
      });
      addPack({ v: 1, id: "phosphor-" + w, kind: "mono", vb: 256, mode: "f", sw: 0, cats: cats, items: items,
        _meta: { set: "phosphor", name: "Phosphor Icons " + w, lic: "MIT", by: "Phosphor Icons (Helena Zhang, Tobias Fried)", url: "https://phosphoricons.com", ver: ver } });
    });
  });
})().then(function () {
  // Lucide (stroked); its company icons are left out
  var dir = find("lucide-static-"), ver = readJson(path.join(dir, "package.json")).version;
  licences.lucide = fs.readFileSync(path.join(dir, "LICENSE"), "utf8");
  var nodes = readJson(path.join(dir, "icon-nodes.json")), tags = readJson(path.join(dir, "tags.json"));
  var BRANDS = /^(github|gitlab|chrome|chromium|facebook|instagram|linkedin|twitter|youtube|twitch|figma|framer|codepen|codesandbox|dribbble|slack|trello|pocket|pocket-knife-x|rail-symbol-x|apple|android|amazon|google|microsoft|windows|dropbox|bluetooth|app-window-mac)$/;
  var items = [], cats = ["icons"];
  Object.keys(nodes).sort().forEach(function (name) {
    if (BRANDS.test(name)) return;
    var ds = [];
    for (var i = 0; i < nodes[name].length; i++) {
      var d = nodeToD(nodes[name][i][0], nodes[name][i][1]);
      if (d === null) return;
      if (d) ds.push(d);
    }
    var it = monoItem(name, 0, words([name.replace(/-/g, " ")].concat(tags[name] || [])), ds);
    if (it) items.push(it);
  });
  addPack({ v: 1, id: "lucide", kind: "mono", vb: 24, mode: "s", sw: 2, cats: cats, items: items,
    _meta: { set: "lucide", name: "Lucide", lic: "ISC", by: "Lucide Contributors", url: "https://lucide.dev", ver: ver } });

  // Fluent Emoji: Flat (colour) and High Contrast (one colour)
  var fe = path.join(SRC, "fe");
  licences.fluent = fs.readFileSync(path.join(fe, "LICENSE"), "utf8").replace(/^ {4}/gm, "");
  var rev = "main";
  try { rev = require("child_process").execSync("git -C " + JSON.stringify(fe) + " rev-parse HEAD").toString().trim(); } catch (e) { /* keep main */ }
  // only what orOS's SVG reader draws faithfully (no clip paths, masks,
  // filters or <use>): an emoji that needs more is left out
  var ALLOWED = /^(svg|g|path|circle|ellipse|rect|line|polyline|polygon|defs|linearGradient|radialGradient|stop)$/;
  [["Flat", "_flat.svg", "fluent-flat"], ["High Contrast", "_high_contrast.svg", "fluent-mono"]].forEach(function (st) {
    var cats = [], items = [];
    fs.readdirSync(path.join(fe, "assets")).sort().forEach(function (folder) {
      var base = path.join(fe, "assets", folder), mf = path.join(base, "metadata.json");
      if (!fs.existsSync(mf)) return;
      var m = readJson(mf);
      var dir2 = fs.existsSync(path.join(base, st[0])) ? path.join(base, st[0]) : path.join(base, "Default", st[0]);
      if (!fs.existsSync(dir2)) return;
      var file = fs.readdirSync(dir2).filter(function (n) { return n.slice(-st[1].length) === st[1] || n.slice(-st[1].length - 8) === st[1].replace(".svg", "_default.svg"); })[0];
      if (!file) return;
      var svg = fs.readFileSync(path.join(dir2, file), "utf8");
      svg = svg.replace(/<\?xml[^>]*>/g, "").replace(/<!--[\s\S]*?-->/g, "").replace(/>\s+</g, "><").trim();
      var bad = false, tagRe = /<\/?([a-zA-Z][a-zA-Z0-9]*)/g, t;
      while ((t = tagRe.exec(svg))) if (!ALLOWED.test(t[1])) { bad = true; break; }
      if (bad || /\s(on[a-z]+|href|xlink:href)\s*=/i.test(svg) || /javascript:|url\((?!#)/i.test(svg)) return;
      if (svg.length > 60000) return;
      var cat = m.group || "Other";
      if (cats.indexOf(cat) < 0) cats.push(cat);
      var name = folder.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
      items.push([name, cats.indexOf(cat), words([m.cldr || folder, cat].concat(m.keywords || [])), svg]);
    });
    addPack({ v: 1, id: st[2], kind: "color", vb: 32, mode: "", sw: 0, cats: cats, items: items,
      _meta: { set: "fluent", name: "Fluent Emoji " + st[0], lic: "MIT", by: "Microsoft Corporation", url: "https://github.com/microsoft/fluentui-emoji", ver: rev.slice(0, 12) } });
  });

  // ---------- write ----------
  var index = { note: "Written by assets/make.js; never edit by hand. size = bytes, sha = SHA-256 of the file.", packs: {} };
  packs.forEach(function (p) {
    var meta = p._meta; delete p._meta;
    var text = JSON.stringify(p);
    var file = p.id + ".json";
    fs.writeFileSync(path.join(OUT, file), text);
    var buf = Buffer.from(text, "utf8");
    index.packs[p.id] = { file: file, size: buf.length, sha: crypto.createHash("sha256").update(buf).digest("hex"), count: p.items.length,
      kind: p.kind, set: meta.set, name: meta.name, lic: meta.lic, by: meta.by, url: meta.url, ver: meta.ver };
    console.log(p.id, p.items.length, (buf.length / 1048576).toFixed(2) + " MB");
  });
  Object.keys(licences).forEach(function (k) { fs.writeFileSync(path.join(OUT, "LICENSE-" + k + ".txt"), licences[k]); });
  fs.writeFileSync(path.join(OUT, "index.json"), JSON.stringify(index, null, 1) + "\n");
}).catch(function (e) { console.error(e); process.exit(1); });

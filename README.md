# orOS models

Model files that [orOS](https://useoros.online) downloads on the person's
device, only when the person asks for them. Nothing here is built into orOS,
and nothing here is changed: each file is an exact copy of its upstream
release, so orOS checks it by SHA-256 before it keeps it.

Served from GitHub Pages: `https://koulaxizis.github.io/oros-models/`.

## translate/

Mozilla's [Firefox Translations](https://github.com/mozilla/translations)
models (the ones Firefox's own page translation uses), for orOS's translation
on the device (`translate/engine.js` in [koulaxizis/oros](https://github.com/koulaxizis/oros):
Text Tools › Translate, and Writer's suggestions later).

Every language goes to and from English; other pairs go through English
(two models, as Firefox does). English and 21 languages, 39 directions:

| Language | Code | → English | English → | Download |
|---|---|---|---|---|
| Arabic | `ar` | yes | yes | 51 MB |
| Bulgarian | `bg` | yes | yes | 50 MB |
| Czech | `cs` | yes | yes | 51 MB |
| German | `de` | yes | yes | 51 MB |
| Greek | `el` | yes | yes | 30 MB |
| Spanish | `es` | yes | yes | 52 MB |
| Finnish | `fi` | yes | yes | 51 MB |
| French | `fr` | yes | yes | 52 MB |
| Hungarian | `hu` | yes | yes | 41 MB |
| Italian | `it` | yes | yes | 53 MB |
| Japanese | `ja` | — | yes | 36 MB |
| Dutch | `nl` | yes | yes | 52 MB |
| Polish | `pl` | yes | yes | 50 MB |
| Portuguese | `pt` | yes | yes | 51 MB |
| Romanian | `ro` | yes | yes | 30 MB |
| Russian | `ru` | yes | — | 15 MB |
| Albanian | `sq` | yes | yes | 31 MB |
| Swedish | `sv` | yes | yes | 31 MB |
| Turkish | `tr` | yes | yes | 30 MB |
| Ukrainian | `uk` | yes | yes | 40 MB |
| Chinese (Simplified) | `zh` | — | yes | 37 MB |

Russian has only Russian → English, Chinese and Japanese only English → them:
Mozilla has not released the other direction yet. The folder of each
direction is `translate/<from>-<to>/<Mozilla's folder>/`.

Each folder holds the files exactly as Mozilla publishes them (gzip):
`model.*.intgemm.alphas.bin.gz`, `lex.50.50.*.s2t.bin.gz` and `vocab.*.spm.gz`
(Chinese and Japanese: `srcvocab.*.spm.gz` and `trgvocab.*.spm.gz`).
`translate/index.json` records where they came from (Mozilla's model registry
`models.json` and when it was generated), each file's unpacked size and
SHA-256, and Mozilla's quality scores (flores200-plus).

Licence: [MPL-2.0](LICENSE), © Mozilla Corporation and contributors.

### Why a copy

Mozilla's storage does not allow downloads from other web sites (no CORS),
and its addresses change with each training round. A copy here keeps orOS
working offline-first, on a static site, with files whose hashes are written
into orOS itself.

### Adding or updating a direction

1. Read `https://storage.googleapis.com/moz-fx-translations-data--303e-prod-translations-data/db/models.json`
   and take the entry of the direction with `"releaseStatus": "Release"`.
2. Download its three files from the registry's `baseUrl` + `path`, unchanged,
   into `translate/<from>-<to>/<folder>/`.
3. Add the direction to `translate/index.json` with each file's unpacked
   size, download size and SHA-256 (the model's must equal Mozilla's
   `uncompressedHash`), and add the row above.
4. In koulaxizis/oros run `node translate/make-models.js <this checkout>`:
   it writes the `MODELS` table of `translate/engine.js` from `index.json`.

GitHub Pages serves up to 1 GB per site: a direction is 15 to 30 MB, all of
them together about 885 MB, so a language more than these needs a second
repository.

## languages/

The catalogue of **languages for your texts** (orOS Settings › Language &
search › Languages for your texts, Bible LANG-DL). orOS itself speaks
English and Greek; for any other language a person can download, on
request only, what orOS has for it: translation, a reading voice, and
spell checking, text recognition, keyboards and emoji names.

`languages/index.json` lists each language (code, English and Greek name,
its own name) and its parts, each with its size, licence and source.
Translation and voice parts point at files the mirrors already hold
(`translate/` here, the voices in
[oros-models-vision](https://github.com/koulaxizis/oros-models-vision)),
which orOS checks by SHA-256 as before. Spell checking and text
recognition are plain files kept here, each with its size and SHA-256 in
the index:

- `spell/<code>/` — Hunspell dictionaries (`<code>.aff`, `<code>.dic.gz`
  = gzip of the unchanged `.dic`), copied from
  [wooorm/dictionaries](https://github.com/wooorm/dictionaries) (Arabic
  and Albanian from [LibreOffice/dictionaries](https://github.com/LibreOffice/dictionaries));
  each folder keeps its licence (`LICENSE.txt` / `README.txt`; GPL, LGPL,
  MPL, BSD or MIT as the dictionary states, listed in the index). orOS
  reads them as data only. No dictionary yet for Finnish, Japanese and
  Chinese.
- `spell/<code>/chromium/` — the same language's dictionary in Chromium's
  own `.bdic` format, for the browser of orOS USB and orOS Portable (web
  pages and plain text fields), so it never fetches one from Google:
  unchanged copies of [Chromium's hunspell_dictionaries](https://chromium.googlesource.com/chromium/deps/hunspell_dictionaries/)
  at a pinned commit, gzipped (`<name>.bdic.gz`), with the README that
  names each one's authors and licence. `languages/chromium-spell.js`
  copies them; the index lists them under `spell.chromium` (Chromium's
  language tag, and per file the names the browser may look for). orOS
  itself never downloads them. None for Arabic (Chromium has none).
- `ocr/` — Tesseract [tessdata_fast](https://github.com/tesseract-ocr/tessdata_fast)
  models (`<code>.traineddata.gz`, gzip of the unchanged file; Apache-2.0,
  `ocr/LICENSE.txt`), with English and Greek, which every language's text
  recognition loads too.
- `keyboard/<code>.json` — the on-screen keyboard and Typing Tutor layout,
  generated by `languages/keyboards.js` from
  [xkeyboard-config](https://gitlab.freedesktop.org/xkeyboard-config/xkeyboard-config)
  2.41 (`xkbcomp`, MIT/X11, `keyboard/LICENSE-xkeyboard-config.txt`),
  with dead keys and their accented letters. 17 languages (no keyboard
  for Dutch, Japanese, Chinese; Arabic and Polish on the screen keyboard
  only). Typing Tutor practice (words, sentences, passages) comes from
  public-domain literature: `languages/texts.js` reads Project Gutenberg
  and Wikisource (`languages/texts-wikisource.json`) into
  `languages/texts/<code>.json` (each passage with author, work, year and
  link); `keyboards.js` keeps only what the layout can type. Albanian
  has no texts yet, German stays built into orOS.
- `emoji/<code>.json` — emoji names and keywords for the emoji search,
  from Unicode CLDR annotations 49.0.0 (`languages/emoji.js`,
  Unicode licence `emoji/LICENSE.txt`).

To rebuild: `node languages/texts.js --cache <dir>` (needs the network
once), `node languages/emoji.js`, `node languages/keyboards.js`, then
`node languages/make.js`. A new language is one line in
`languages/make.js`: run `node languages/make.js` and commit the index;
never edit it by hand.

## assets/

The icon and emoji packs of orOS Atelier ("Elements › More icons and emoji",
`designkit/packs.js` in [koulaxizis/oros](https://github.com/koulaxizis/oros)).
Unlike the folders above these are not upstream files as they stand: each
pack is one JSON file that `assets/make.js` writes from the unchanged upstream
releases (`node assets/make.js <sources folder>`; the header of `make.js` says
what goes in and what changes on the way). Brand logos are left out of every
set. Each set's licence is next to its packs, unchanged.

| Pack | File | Items | Download | Licence |
|---|---|---|---|---|
| Tabler Icons 3.61.0 outline | `tabler-line.json` | 5321 | 1.4 MB | MIT, [LICENSE-tabler.txt](assets/LICENSE-tabler.txt) |
| Tabler Icons 3.61.0 filled | `tabler-solid.json` | 1341 | 0.7 MB | MIT |
| Phosphor Icons 2.1.1 regular | `phosphor-regular.json` | 1434 | 0.7 MB | MIT, [LICENSE-phosphor.txt](assets/LICENSE-phosphor.txt) |
| Phosphor Icons 2.1.1 bold | `phosphor-bold.json` | 1434 | 0.7 MB | MIT |
| Phosphor Icons 2.1.1 fill | `phosphor-fill.json` | 1434 | 0.6 MB | MIT |
| Phosphor Icons 2.1.1 light | `phosphor-light.json` | 1434 | 0.7 MB | MIT |
| Phosphor Icons 2.1.1 thin | `phosphor-thin.json` | 1434 | 0.7 MB | MIT |
| Lucide 1.94.0 | `lucide.json` | 2196 | 0.7 MB | ISC, [LICENSE-lucide.txt](assets/LICENSE-lucide.txt) |
| Fluent Emoji Flat (microsoft/fluentui-emoji `1ffb34c`, 2026-08-24) | `fluent-flat.json` | 1586 | 5.3 MB | MIT, [LICENSE-fluent.txt](assets/LICENSE-fluent.txt) |
| Fluent Emoji High Contrast (same commit) | `fluent-mono.json` | 1514 | 5.8 MB | MIT |

Each pack also has `<id>.e5`: its search-by-meaning vectors (Atelier's
"By meaning"), one per item in the pack's order, 384 signed bytes each, made
by `node assets/make-e5.js <oros checkout>` after `make.js`. The script runs
orOS's own `semantic.js` (multilingual-e5-small, from the
oros-models-vision mirror, checked by SHA-256) in Chromium through
Playwright, so the vectors are the ones a device would make; a phone then
does not spend minutes embedding thousands of names.

`assets/index.json` lists each file's size and SHA-256 (the vectors under `e5`). orOS pins the same
table in its code (`node designkit/make-packs.js <this checkout>` rewrites it
there), downloads a pack only when the person presses Download and keeps it
in IndexedDB after checking size, hash and contents. To update a set, unpack
the new upstream release, run `make.js`, open a pull request here, and only
after it is live update the table in orOS.

## mockups/

The garment models of orOS Mockups (`mockups/goods/cloth3d.js` in
[koulaxizis/oros](https://github.com/koulaxizis/oros)): a T-shirt and a tote
bag, a hoodie and a pair of socks, laid flat (the cap is drawn by orOS in code). Unlike the folders above these are our own work, made from
nothing but `mockups/make.py` with Blender 5.2.3 LTS as a Python module
(`pip install bpy==5.2.3`, then `python mockups/make.py`), and released under
CC0. A run writes the same bytes every time, so `index.json` (sizes, SHA-256,
print areas in mm) can be checked by anyone.

| Model | File | Download |
|---|---|---|
| T-shirt | `tshirt.glb` | 0.9 MB |
| Tote bag | `tote.glb` | 0.5 MB |
| Hoodie | `hoodie.glb` | 1.9 MB |
| Socks (a pair) | `socks.glb` | 0.6 MB |

orOS downloads a model only when the person presses "Download the 3D model"
and keeps it in the browser's Cache Storage after checking its SHA-256.

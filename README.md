# Poke — the file toolkit that never uploads

**531 file tools that run 100% in your browser.** No uploads, no signup, no limits, no watermarks, no ads.

**Live site:** https://poke-nine-omega.vercel.app — static export deployed on Vercel.

> **v1.5:** **Paste text on the home page** (Ctrl/⌘+V) — Poke detects what it is (JSON, JWT, CSV, Markdown, URL, code, prose…) and suggests the right tools, carrying the text straight in. The former “Live & API Tools” category is **merged into the categories its tools belong to** (weather & time → Utility, AQI → Health, currency/crypto/gold → Calculators, DNS/IP/WHOIS/HTTP → Web & Dev, SSL/SHA → Security, dictionary/synonyms → Text) with a “Live lookup” chip. Plus **44 smarter new tools**: quiz maker, Cornell notes, BibTeX, timetable → .ics, curl builder, SQL formatter, CSP headers, JSON → C#/Rust/Java, JSON diff, regex explainer, tsconfig generator, ASCII art, pixel art, posterize, polaroid & meme makers, PDF flatten & metadata editor, password entropy, passphrase & TOTP generators, UUID/ULID inspector, Markdown TOC & table formatter, word cloud and more.
>
> **v1.4:** **Self-healing** (blank-page recovery card, stale-chunk reload, error-burst recovery, memory relief, retry on failed runs) and **77 new tools** including 18 live-lookup tools built on free, no-key public APIs.

Built with SvelteKit (static export) + Tailwind CSS + TypeScript. Every byte of processing happens on the user's device using WebAssembly and browser APIs (pdf-lib, pdf.js, JSZip, ffmpeg-free canvas/MediaRecorder pipelines, Tesseract.js, SheetJS, WebCrypto). The server only ships static files.

Poke covers **21 categories** — PDF, Images, Video, Audio, Documents, Data & Code, Archives, Utilities, Security, Fonts, 3D & Design, Web & Dev, Spreadsheets, Ebooks, OCR & AI, Social & Sharing, **Calculators** (loans, investments, tax, GST, health & fitness), **Text & Writing**, **Converters**, **Generators** and **Health & Fitness** — all free. Everything runs 100% locally except a handful of “Live lookup” tools (weather, currency, DNS, Wikipedia…) that call free public APIs straight from your browser with no key and a clear needs-internet note on the page.

## Quick start

```bash
npm install --legacy-peer-deps
npm run dev        # http://localhost:5173
npm run build      # static site → ./build (adapter-static, fully prerendered)
npm run preview    # serve ./build on :4173
```

`npm run gen` (auto-run via `predev`/`prebuild`) regenerates the tool metadata,
lazy-load registry, `sitemap.xml` and `llms.txt` from the tool definitions.

## Deploying to Vercel

The repo ships with `vercel.json` (framework `null`, `npm run build`, output `build`,
long-lived caching for `/_app/immutable/*` and no-cache for `sw.js`).

```bash
npm i -g vercel
vercel link --yes
vercel deploy --prod
```

Production URL: https://poke-nine-omega.vercel.app

## Verified test suite

| Layer | Command | Result |
| --- | --- | --- |
| Registry / engine / self-heal unit tests (vitest) | `npm test` | 78/78 pass |
| Type + a11y check | `npm run check` | 0 errors |
| End-to-end smoke (real Chromium, built site) | `npm run smoke` (needs preview server on :4173) | 129/129 pass |
| Static build | `npm run build` | 531 tool pages + 21 category pages + 7 core pages, 63 MB incl. 23 MB self-hosted OCR models |

The smoke test (`scripts/smoke.mjs`, fixtures built by `scripts/smoke-fixtures.py`)
drives the *built* site with headless Chromium and asserts real outputs: magic-byte
detection on drop, PDF merge/split (ranges + bookmarks)/compress/rotate/protect/
to-JPG/to-Word/extract-images, image compress/resize/crop (incl. the drag CropBox)/
convert/EXIF-strip/upscale/vectorize/background-removal/colour-pick, JSON & CSV
conversion, JSON validation, hashing + checksum verify, stego hide/extract, QR
generation, ZIP + 7z create/extract, Base64, password generation, unit/timestamp/
file-size conversion, Markdown → PDF, DOCX → HTML, RTF → PDF, EPUB ⇄ MOBI, XLSX/CSV
dedup, formula evaluation, text summarisation, fonts (TTF ⇄ WOFF/WOFF2, @font-face,
subset, preview), design tools (glTF ⇄ GLB, 3D preview, SVG optimize, sprite sheet,
box-shadow), webdev/social tools (meta tags, OG image, X card, JSON ⇄ SQL, OpenAPI
docs, CORS test, is.gd short links, screenshot → HTML), audio (convert/merge/trim),
video (frame grab, GIF), audio (convert/merge/trim), AES encrypt/decrypt round-trip, OCR, JSON-LD presence, 404
status, robots/sitemap/llms, and 360 px mobile overflow.

## Routes

- `/` — full-screen drop zone: drop / click / Ctrl+V → magic-byte detection → tool suggestions
- `/tools` — all 531 tools with instant search (`?q=`), category filters (`?cat=`) and favourites-only view (`?fav=1`)
- `/t/:slug` — one prerendered page per tool (531), with HowTo + FAQ + SoftwareApplication + BreadcrumbList JSON-LD
- `/tools/:category` — 21 category pages
- `/pipeline` — the pipeline builder: queue tools, reorder steps, drop files once and let output flow step to step
- `/install` — install hub with Android / iOS / desktop instructions and one-tap install when the browser offers it
- `/about` — the privacy promise · `/compare` — Poke vs upload-based converters · `/changelog` · `/self-check` — on-device health check & recovery

## Self-healing layer (v1.4)

Poke is built to recover from its own failures without asking the user to do anything technical.

| Failure | What Poke does | Where |
| --- | --- | --- |
| App never finishes starting (JS error, blocked chunk) | Friendly **recovery card** with *Reload Poke* and *Reset app data & reload*; one automatic retry first (60 s guard so it can never loop) | inline script in `src/app.html` (`#__poke_heal`), `window.__pokeBoot` set by `+layout.svelte` |
| Stale cached chunk after a deploy (`Failed to fetch dynamically imported module`) | One silent reload to fetch fresh assets (10-min guard) | `classifyError` + `installErrorTap` in `src/lib/selfheal.ts` |
| 4+ unexpected errors within 8 s | One silent reload; all caught errors go to a 40-entry ring buffer (`poke-diag-v1` in sessionStorage) | `src/lib/selfheal.ts` |
| Low memory (`Array buffer allocation failed`) | Frees object URLs, asks the service worker to purge bulky caches (`PURGE_CACHE`, keeps the core shell), toast explains — no reload, no lost work | `__pokeHealMemory` in `+layout.svelte`, `static/sw.js` |
| A tool run fails | **“Try again”** button re-runs with the same inputs & files (no re-upload); plain-English message | `ToolRunner.svelte` |
| Storage quota full | `safeSet()` clears disposable keys (drafts, API cache, diag) and retries once — favourites still save | `src/lib/selfheal.ts`, `prefs.svelte.ts` |
| Dead route / server error | Friendly `+error.svelte` with Reload, Go home, and a *Self-heal options* panel (reset, last captured errors) | `src/routes/+error.svelte` |
| Anything mysterious | `/self-check` runs **10 on-device checks** (storage, crypto, canvas, WebAssembly, workers, service worker, catalog, engine, errors) + Clear log / Reset app data | `src/routes/self-check/+page.svelte` |

The service worker cache moved to `poke-v3` so the v1.4 shell replaces v1.3 cleanly.

## 77 new tools (v1.4)

| Area | Count | Highlights |
| --- | --- | --- |
| College students | 15 | CGPA → %, SGPA → CGPA, marks %, exam %, attendance calculator + **shortfall planner** (“attend 12 in a row to reach 75%”), study timer, study-plan generator, **flashcards from notes** (Anki TSV), citation generator (APA/MLA/Chicago/Harvard), essay outliner, assertion generator, resume bullets, paraphrase, reading level, formula sheet, **lecture-notes cleaner**, **weekly timetable builder** |
| Developers | 21 | Cron generator + crontab explainer, .gitignore / Dockerfile / docker-compose / .env / nginx / systemd-timer generators, JSON → .env / PHP array / Go struct, CSS variables extractor, CSS specificity calculator, Tailwind → CSS, slug collision checker, colour shade generator (50–950), ULID, NanoID, **chmod calculator** |
| Images | 11 | LQIP blur placeholders, duotone, aspect-ratio padder (1:1 / 4:5 / 16:9 / 9:16), extract colours, caption overlay, photo grid, SVG recolor, metadata viewer, photo-sheet tiler (4×6″), before/after compare, base64 → image |
| PDF | 9 | N-up printing (2/4/6 per sheet), **booklet imposition**, poster tiling (2×2–4×4), crop margins, logo watermark, A4 ⇄ Letter, page reorder/reverse, multi-image PDF, **quick summary** (keywords + key lines + reading time) |
| Audio / video | 4 | Bleep censor, pause inserter, video → WAV, video contact sheet |
| **Live & API Tools** (new category) | 18 | Weather now + 7-day, air quality, currency converter, crypto prices, gold & silver, DNS lookup (A/AAAA/MX/TXT/NS/…), IP geolocation, time in any city, WHOIS via RDAP, HTTP status, SSL cert check, Wikipedia summary, dictionary, synonyms/antonyms, SHA via Web Crypto |

API tools are **opt-in to the internet**: they fetch only when you press Run, name their source (Open-Meteo, exchangerate-api, CoinGecko, gold-api, Google DoH, ipapi.co, rdap.org, certspotter, Wikipedia, dictionaryapi.dev, Datamuse), cache replies in sessionStorage for 1–10 minutes, and show a plain “you’re offline” message instead of failing silently. Every other tool still works with no connection.

## Invisible smart layer (v1.3)

Everything below is progressive enhancement in `src/lib/smart.ts` + `src/lib/stores/ecosystem.svelte.ts` —
if a capability is missing (no IndexedDB, no Worker, small screen, low memory) the plain path
still works exactly as before.

- **Smart batch / combine** — single-file tools accept many files: run them all in one pass and
  get back one zip (`runCombine` / `runBatch` / `zipOutputs`), with per-file progress and a
  failed-files summary. Text tools auto-batch when several files are dropped.
- **Draft guard** — textarea drafts are saved per tool in `sessionStorage` and restored after a
  reload (`saveDraft` / `takeDraft` / `clearDraft`).
- **Drop guard** — a dropped file is stashed in IndexedDB and resurrected after an accidental
  reload (same tool, < 20 min, ≤ 20 MB) — `persistDrop` / `recoverDrop` / `clearDrop`.
- **Memory watchdog + crash guard** — blob URLs are tracked and revoked (`trackUrl` /
  `releaseUrl`), memory pressure is polled (`checkMemory`), runaway OOM is caught and surfaced
  as a friendly toast, and a hidden-tab reload clears the heap (`installVisibilityReload`).
- **Invisible provenance stamp** — PNG downloads get a tiny `tEXt` "Software: Poke" chunk
  (`stampMeta`) — zero visual change, verifiable origin.
- **File-type guard** — `accept` rules are checked client-side; mismatches get a warning naming
  the expected types (still allowed to try).
- **Keyboard + option polish** — `Ctrl/⌘ + Enter` runs the current tool; tools with > 6 options
  collapse the extras behind "Show N more options".
- **Offline favourites** — the service worker (`PRECACHE` message) quietly pre-caches
  favourite tool pages; offline opens are instant.
- **Welcome + onboarding** — returning users see a quiet local run-count line; first-time
  visitors on the home page get a 3-step tour (dismissable, stored in `localStorage`).
- **One-click install** — `beforeinstallprompt` is captured early in `pwa.init()`, the header
  + install page + SmartBar all call `promptInstall()`, `appinstalled` fires a celebration
  toast, and iPadOS-Safari (desktop UA + touch) is detected for the Share-sheet tip.

### Deeper tools (v1.3)

| Tool | Upgrade |
|---|---|
| JSON Formatter | JSON Lines → array; optional TypeScript interfaces (`types.ts` artifact) |
| Word Counter | Flesch reading level + score, speaking time, avg word length, long-word share |
| Sort Lines | pin first line as header, reverse result, duplicate count |
| Password Generator | bulk generation, crack-time estimate, look-alike-free charset |
| Favicon Generator | full app-icon set: 8 PNGs + real ICO + maskable PWA icons + `site.webmanifest` + HTML snippet, optional rounded corners |
| QR Generator | batch mode — one QR per line → `qr-batch.zip` + `index.txt` |
| Base64 | optional `data:` URI output for files |
| Hash Checker | verify against a pasted MD5/SHA-1/SHA-256/SHA-512 (auto-detects algorithm) |
| HTML → PDF | fetches + inlines linked stylesheets when online (skips gracefully offline) |
| ZIP | compression ratio + timing stats |
| Timestamp Converter | relative date, weekday, week/day-of-year |

## Smart features (v1.2)

- **Command palette** — `Ctrl K` (or `/` off inputs) opens a full command palette:
  recents & favourites when empty, fuzzy tool search as you type, and `>` quick
  actions (toggle dark mode, open pipeline, install, all tools, privacy…).
- **Smart search** (`src/lib/meta.ts`) — stop-word filtering plus a synonym map,
  so "make pdf smaller" → Compress PDF, "pic to icon" → Favicon Maker,
  "mp4 to mp3" → Extract Audio, even with typos.
- **Favourites & recents** (`src/lib/stores/prefs.svelte.ts`, localStorage
  `poke-prefs-v1`) — star tools from any tool page, a Continue rail on the home
  page, and a favourites filter on All Tools.
- **Tool pipelines** — build a chain on `/pipeline` (or "Add to pipeline" on any
  tool page); files dropped once are handed from step to step via the in-memory
  `handoff` store, with a "Next: …" banner on each step. After any run, "What
  next?" chips carry the result straight into related tools.
- **PWA done properly** (`src/lib/stores/pwa.svelte.ts`) — install prompt
  (`promptInstall()`), iOS add-to-home tip, offline and "update ready" toasts
  (SmartBar) with one-tap `SKIP_WAITING` reload, shortcuts + `display_override`
  in the manifest.
- **Native-app mobile feel** — bottom tab bar (Home / Tools / centre Search /
  Pipeline / Install) with safe-area padding, touch-action manipulation,
  no tap highlight / overscroll bounce, responsive from 360 px to desktop.

## Architecture

```
src/lib/tools/defs/*      531 tool definitions across 50 modules (one defineTool()/q()/t2() each; run() does the real work)
src/lib/tools/defs/extra/ v1.4 wave: tpl.ts (t2 factory) + student-dev / media / api-tools / final7 / stats / api-helpers
src/lib/tools/engine.ts   run helper, progress, output types
src/lib/tools/types.ts    ToolContext { buffer, file, files, text, options, onProgress } → ToolOutput
src/lib/generated/        DO NOT EDIT — meta json + lazy runner map (npm run gen)
src/lib/components/       ToolRunner (shared UI + "What next?" chips), DropZone, SearchModal (command
                          palette), BottomNav, SmartBar (offline/update/install toasts), Header/Footer, icons
src/lib/stores/           prefs (favourites/recents/pipeline), pwa (install/offline/update),
                          handoff (multi-file hand-off), session, eco (runs/undo),
                          toast (notifications)
src/lib/smart.ts          invisible smart layer: batch/combine engine, draft + drop guards,
                          memory watchdog, provenance stamp, OPFS result helpers
src/lib/meta.ts           searchTools + smartSuggest (stop-words, synonyms, fuzzy)
src/lib/utils/            detect.ts (magic bytes), pdfrender.ts (pdf.js legacy build), images.ts,
                          units.ts, ocr.ts (self-hosted Tesseract paths), errors.ts, download.ts
src/routes/               SvelteKit routes (all prerendered)
static/                   sitemap.xml, llms.txt, robots.txt, sw.js, manifest, favicon,
                          icons/, fonts/ (Inter woff2), tesseract/ (worker + LSTM cores + 10 lang models)
scripts/                  gen-meta.mjs, gen-static.mjs, smoke.mjs, smoke-fixtures.py
```

### Key decisions

- **Magic bytes, never extensions.** `detectFile()` reads the first 16 bytes to
  identify PDF, ZIP, PNG, JPEG, GIF, WebP, MP3, MP4, etc.
- **Lazy tool runners.** Each tool's `run()` lives in its own dynamically
  imported chunk (`runners.ts`); the home page ships ~15 KB of JS logic.
- **Self-hosted everything.** pdf.js worker, Tesseract worker/core/language
  models, and the Inter font are all served same-origin from `static/` — zero
  third-party requests, and the service worker can cache it all for offline use.
- **pdf.js legacy build** for the polyfilled `Map.getOrInsertComputed` etc. —
  works on older browsers too.
- **zip.js v2.27 API** requires explicit `new BlobReader(blob)` on all inputs.
- **compress-image never grows a file**: in auto mode it tries WebP/JPEG
  candidates at several qualities and returns the original bytes if nothing
  is smaller.

The smoke suite also covers the newer families: EMI/SIP/GST/BMI calculators,
Devanagari transliteration, fancy-text Unicode, number-to-words, meta-tag & SQL
generators, invoice HTML, passport photo crop, image→Base64, audio→WAV, audio
inspector, blur and circle-crop images.

## Design

Editorial, playful aesthetic: the whole app sits in a floating cream "window"
(`.app-frame` in `src/app.css`) on a dotted lavender canvas. Display headlines
use the self-hosted **Fraunces** variable serif (with italic accents); UI copy uses
**Inter**. Category cards use the pastel palette (lilac / mint / butter / blush /
sky / peach) with ink borders and hard offset shadows, pill nav and pill buttons —
black primary with a cyan (`#35c9e8`) accent, both themes supported through CSS
custom properties in `:root` / `.dark`. On phones the header collapses and a
native-style bottom tab bar appears; safe-area insets, `overscroll-behavior` and
`touch-action: manipulation` keep it feeling like an installed app.

## Known notes

- OCR language models (~23 MB for 10 languages) are in the static bundle; they
  are only fetched the first time OCR is used and then cached by the browser.
- The full build output is 54 MB (37 MB is OCR models). Everything else,
  including all 531 tool pages, is ~28 MB.

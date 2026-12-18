<script lang="ts">
	import { TOOLS } from '$lib/meta';
	const toolCount = TOOLS.length;
</script>

<svelte:head>
	<title>Changelog — building Poke in public</title>
	<meta name="description" content="Poke's build-in-public changelog: what shipped, what's next." />
	<link rel="canonical" href="https://usepoke.vercel.app/changelog" />
</svelte:head>

<div class="mx-auto max-w-3xl px-4 py-12">
	<h1 class="text-4xl font-black tracking-tight sm:text-5xl" style="color: var(--ink)">Changelog</h1>
	<p class="muted mt-2">Building Poke in public. Every release, what changed and why.</p>

	<div class="mt-10 space-y-10">
		<article>
			<div class="flex items-center gap-3">
				<span class="chip !text-[color:var(--bg)]" style="background: var(--ink); border-color: var(--ink)">v1.5.1 — Short URL, sharper directory + tool reliability</span>
				<time class="muted text-sm" datetime="2026-12-17">December 17, 2026</time>
			</div>
			<h2 class="mt-3 text-2xl font-bold" style="color: var(--ink)">One short address and a directory that finds things fast</h2>
			<ul class="mt-3 space-y-2 text-sm leading-relaxed">
				<li>→ <strong>Short, clean URL</strong> — Poke now lives at <a href="https://usepoke.vercel.app" class="font-semibold underline">usepoke.vercel.app</a>. Canonical links, sitemap, robots.txt, llms.txt and share links all updated.</li>
				<li>→ <strong>Rebuilt <a href="/tools" class="font-semibold underline">All 531 tools</a> directory</strong> — sticky search + category chips, live result counts, relevance-ranked results, shareable filter URLs, and per-category previews with “Show all” instead of a 531-card wall.</li>
				<li>→ <strong>Tighter tool cards</strong> — icon, name and one-line summary with a hover arrow; category hubs got their own instant local search.</li>
				<li>→ <strong>Calmer onboarding</strong> — the first-run tour is now a compact card in the corner (close button + Esc), waits 1.8s before appearing and never blocks the drop zone.</li>
				<li>→ <strong>Lighter home page on phones</strong> — 21 categories in a tidy two-column grid instead of a long single-file list.</li>
				<li>→ <strong>Clearer live lookups</strong> — weather, currency, crypto, DNS, WHOIS, HTTP, SSL, Wikipedia, dictionary and synonym tools now ask for exactly what they need (a city, domain or word) in a one-line field that runs on Enter, with honest “reachable, hidden by CORS” results instead of false failures.</li>
				<li>→ <strong>Reliability fixes across tools</strong> — clearer plain-English error messages (no more “password-protected” or “image decode” mix-ups), fixed Add Subtitles parser, real audio in Merge Videos, fixed Word to PDF &amp; Text Compare aliases, fixed Synonym Finder API parameters, unique names in Batch Watermark, correct PDF Logo Watermark inputs, clearer audio errors for silent videos, and accurate Split File limits.</li>
			</ul>
		</article>

		<article>
			<div class="flex items-center gap-3">
				<span class="chip !text-[color:var(--bg)]" style="background: var(--ink); border-color: var(--ink)">v1.5 — Smarter tools + paste on home + tidy categories</span>
				<time class="muted text-sm" datetime="2026-12-14">December 14, 2026</time>
			</div>
			<h2 class="mt-3 text-2xl font-bold" style="color: var(--ink)">Paste anything on the home page — and 44 new tools that think for you</h2>
			<ul class="mt-3 space-y-2 text-sm leading-relaxed">
				<li>• <strong>Paste text on the home page</strong> — press Ctrl/⌘+V anywhere on the landing page with text on your clipboard. Poke looks at its shape (JSON, JWT, data URI, Base64, URL, HTML, CSS, CSV, Markdown, code, emails, hex colours, prose…) tells you what it detected with a one-line summary, and offers the tools that actually fit. Pick one and the text is carried straight into the tool — just press Run.</li>
				<li>• <strong>“Live &amp; API Tools” category is gone — the tools got better and moved in with the neighbours.</strong> Weather, forecasts, AQI, live currency, crypto and gold prices, DNS, IP geolocation, WHOIS, HTTP status, SSL checks, time in any city, Wikipedia, dictionary &amp; synonyms, and SHA-256 via Web Crypto now live inside the categories they belong to (utility, health, calculator, webdev, security, text). Each still carries a “Live lookup — free public API, no key” chip and an honest needs-internet note, and offline gives a friendly explanation instead of failing.</li>
				<li>• <strong>44 smarter new tools</strong> (487 → 531): 7 for students (quiz maker from notes, Cornell notes, exam countdown, grade-needed &amp; weighted-grade calculators, BibTeX generator, timetable → .ics calendar), 8 developer tools (curl builder, SQL formatter, .editorconfig, CSP header generator, JSON → C#, Rust, Java, JSON diff, regex explainer, SemVer tool, commit-message generator, tsconfig generator), 7 image/design (ASCII art, pixel art, posterize, polaroid frame, meme generator, placeholder image generator, aspect-ratio calculator), PDF (flatten, metadata editor), 7 text (Markdown TOC, Markdown table formatter, word cloud, find &amp; highlight, …), 5 data (JSON diff, significant figures, scientific notation, percent error, probability, binary translator), 4 security (password entropy &amp; crack-time, passphrase generator, TOTP generator, UUID/ULID inspector) and more — every one runs 100% in your browser.</li>
				<li>• <strong>Counts &amp; docs everywhere</strong> — 531-tool references across the site; 21 categories; sitemap regenerated.</li>
			</ul>
		</article>

		<article>
			<div class="flex items-center gap-3">
				<span class="chip !text-[color:var(--bg)]" style="background: var(--ink); border-color: var(--ink)">v1.4 — Self-healing + 77 new tools + Live APIs</span>
				<time class="muted text-sm" datetime="2026-12-14">December 14, 2026</time>
			</div>
			<h2 class="mt-3 text-2xl font-bold" style="color: var(--ink)">Poke now fixes itself — and grew by 77 genuinely useful tools</h2>
			<ul class="mt-3 space-y-2 text-sm leading-relaxed">
				<li>• <strong>Self-healing layer</strong> — a blank-page guard (if the app never finishes starting, a friendly recovery card with one-tap Reload / Reset appears after one automatic retry), stale-chunk reload after new deploys, an error-tap that recovers from error bursts with a single silent reload, memory-pressure relief that frees caches instead of reloading, and “Try again” on failed tool runs that keeps your inputs — no re-upload.</li>
				<li>• <strong>Self-Check &amp; Recovery page</strong> (<code>/self-check</code>, linked in the footer) — runs 10 on-device health checks (storage, crypto, canvas, WebAssembly, workers, service worker, catalog, engine, error log) and offers Clear diagnostic log / Reset app data, plus a plain-language list of everything that heals automatically.</li>
				<li>• <strong>Quota-guarded preferences</strong> — when browser storage is full, Poke clears disposable drafts and caches, retries the write, and your favourites still save.</li>
				<li>• <strong>77 brand-new tools</strong> (410 → 487): 14 college-student tools (CGPA/SGPA converters, marks &amp; exam percentage, attendance shortfall planner, study timer, study-plan generator, flashcards from notes, citation generator, essay outliner, assertion generator, resume bullets, paraphrase, reading-level checker, formula sheet, lecture-notes cleaner, timetable builder), 21 developer tools (cron generator &amp; explainer, .gitignore / Dockerfile / docker-compose / .env / nginx / systemd-timer generators, JSON → .env / PHP array / Go struct, CSS variables extractor, CSS specificity calculator, Tailwind → CSS, slug collision checker, colour shade generator, ULID &amp; NanoID, chmod calculator), 22 image tools (LQIP placeholders, duotone, aspect-ratio padder, colour extraction, caption overlay, photo grids, SVG recolor, metadata viewer, photo-sheet tiler, before/after compare, base64 → image) and 10 PDF tools (N-up printing, booklet imposition, poster tiling, crop margins, logo watermark, paper-size A4 ⇄ Letter, page reorder, multi-image PDF, quick summary) plus 4 audio/video tools (bleep censor, pause inserter, video audio extract, contact sheet).</li>
				<li>• <strong>New “Live &amp; API Tools” category</strong> — 18 tools powered by free, no-key public APIs, called straight from your browser: live weather &amp; 7-day forecast, air quality (AQI), live currency conversion, Bitcoin/crypto prices, gold &amp; silver rates, DNS lookup, IP geolocation &amp; “what’s my IP”, time in any city, domain WHOIS (RDAP), HTTP status checker, SSL certificate checker, Wikipedia summaries, dictionary, synonyms/antonyms, and SHA-256 via Web Crypto. Clear “needs internet” note on each page; offline gives a friendly explanation instead of failing; results cache briefly so repeat runs are instant.</li>
				<li>• <strong>Cleaner error messages</strong> — tools now show the plain-English fix (“Invalid JSON: …”, “Couldn’t find that city…”) instead of a generic prefix, and API rate limits / timeouts say exactly what to do.</li>
				<li>• <strong>Counts &amp; docs everywhere</strong> — 487-tool references across install, pipeline, command palette and first-run tips; sitemap now 517 URLs.</li>
			</ul>
		</article>

		<article>
			<div class="flex items-center gap-3">
				<span class="chip !text-[color:var(--bg)]" style="background: var(--ink); border-color: var(--ink)">v1.3 — Invisible smart + one-click install</span>
				<time class="muted text-sm" datetime="2026-12-16">December 16, 2026</time>
			</div>
			<h2 class="mt-3 text-2xl font-bold" style="color: var(--ink)">Eleven invisible upgrades — Poke now anticipates what you need</h2>
			<ul class="mt-3 space-y-2 text-sm leading-relaxed">
				<li>• <strong>One-click install</strong> — the native install prompt now fires everywhere it&rsquo;s supported (Chrome, Edge, Android), with a header button, a celebration toast and an iOS Share-sheet tip when it can&rsquo;t.</li>
				<li>• <strong>Smart batch</strong> — drop several files on any single-file tool and Poke processes every one in a single pass and hands you one tidy zip (or all-at-once for text tools).</li>
				<li>• <strong>Draft guard</strong> — text you typed survives an accidental reload or tab crash and comes back with a &ldquo;Draft restored&rdquo; note.</li>
				<li>• <strong>Drop guard</strong> — a file you dropped comes back if the page reloads before you&rsquo;ve run it (stored locally for 20 minutes, same tool only).</li>
				<li>• <strong>Memory watchdog</strong> — Poke tracks its own memory, clears blob caches before they hurt, and warns you softly when the browser is getting full.</li>
				<li>• <strong>Crash guard</strong> — if the tab dies out of memory, a gentle toast explains what happened instead of a blank screen.</li>
				<li>• <strong>Invisible provenance stamp</strong> — every PNG you download carries a tiny &ldquo;Software: Poke&rdquo; metadata chunk, so you can always tell it was processed locally.</li>
				<li>• <strong>File-type guard</strong> — wrong file type for a tool? You get a friendly warning naming what it expects before you run.</li>
				<li>• <strong>Ctrl/⌘ + Enter</strong> runs any tool from anywhere on the page; options fold away when a tool has more than six.</li>
				<li>• <strong>Offline favourites</strong> — your starred tools are quietly pre-cached, so they open instantly with zero connection.</li>
				<li>• <strong>Returning-user welcome</strong> — a quiet &ldquo;welcome back&rdquo; line with your local run count, and a one-time quick tour on your first visit.</li>
				<li>• <strong>Deeper tools</strong> — JSON formatter understands JSON Lines and emits TypeScript interfaces; Word Counter adds Flesch reading level, speaking time and keyword stats; Favicon Generator now outputs a full app-icon set (ICO, maskable PWA icons, manifest, snippet); Password Generator adds bulk mode, crack-time estimates and look-alike avoidance; QR Generator adds batch zips; Base64 outputs data: URIs; Hash Checker verifies against published hashes; HTML→PDF inlines linked stylesheets; Sort Lines pins headers; timestamps add relative dates.</li>
				<li>• <strong>Every one of the 410 tools now has an FAQ</strong> (auto-derived where hand-written was missing) — better pages, better answers.</li>
				<li>• <strong>Still 100% local</strong> — nothing uploaded, ever. Smoke 108/108, Vitest 34/34.</li>
			</ul>
		</article>

		<article>
			<div class="flex items-center gap-3">
				<span class="chip">v1.2 — The Smart Update</span>
				<time class="muted text-sm" datetime="2026-12-14">December 14, 2026</time>
			</div>
			<h2 class="mt-3 text-2xl font-bold" style="color: var(--ink)">Poke gets a brain — and native-app feel on every screen</h2>
			<ul class="mt-3 space-y-2 text-sm leading-relaxed">
				<li>• <strong>Command palette (Ctrl K or /)</strong> — one keystroke for everything: smart search, your recent tools, favourites, and <code>&gt; actions</code> like &ldquo;dark mode&rdquo;, &ldquo;pipeline&rdquo;, &ldquo;install&rdquo; or &ldquo;privacy&rdquo;.</li>
				<li>• <strong>Smarter search</strong> — understands natural phrasing and typos (&ldquo;make pdf smaller&rdquo; → Compress PDF, &ldquo;pic to icon&rdquo; → Favicon Maker, &ldquo;mp4 to mp3&rdquo; → Extract Audio) with stop-word filtering and synonym expansion.</li>
				<li>• <strong>Favourites &amp; Recents</strong> — star any tool, get a Continue rail on the home page, and filter All Tools to favourites only.</li>
				<li>• <strong>Tool Pipelines</strong> — chain tools (e.g. Compress → Resize → Convert to WebP), reorder steps, and drop files once: each step hands its output to the next, with a &ldquo;Next step&rdquo; banner guiding you through.</li>
				<li>• <strong>&ldquo;What next?&rdquo; chaining</strong> — after every run, one-tap chips carry your result straight into a related tool.</li>
				<li>• <strong>Install hub + smart nudges</strong> — a dedicated install page with Android/iOS/desktop steps, a header Install button, and toast prompts when Poke can be installed. Offline and &ldquo;update ready&rdquo; toasts now tell you exactly what&rsquo;s happening.</li>
				<li>• <strong>Native-app feel on mobile</strong> — bottom tab bar (Home / Tools / Search / Pipeline / Install), safe-area handling, no tap highlight or overscroll bounce, and crisp layouts from 360 px phones to desktop.</li>
				<li>• <strong>410 tools, still 100% local</strong> — nothing uploaded, ever. Smoke suite 108/108.</li>
			</ul>
		</article>

		<article>
			<div class="flex items-center gap-3">
				<span class="chip">v1.1 — 410 tools + new look</span>
				<time class="muted text-sm" datetime="2026-12-14">December 14, 2026</time>
			</div>
			<h2 class="mt-3 text-2xl font-bold" style="color: var(--ink)">More than twice the toolbox, and a full redesign</h2>
			<ul class="mt-3 space-y-2 text-sm leading-relaxed">
				<li>• <strong>{toolCount} tools across 21 categories</strong> — new Calculators (61: EMI, loans, SIP, tax, GST, GPA…), Text &amp; Writing (38), Converters (35), Generators (28), Health &amp; Fitness (26), plus new image and audio tools (collage maker, passport photo, blur, circle crop, spectrogram, ringtone maker…).</li>
				<li>• <strong>Complete UI revamp</strong> — editorial look with a floating cream window on a lavender canvas, Fraunces display serif, pastel category cards, pill navigation, black &amp; cyan buttons, and a hand-drawn hero illustration.</li>
				<li>• <strong>Light / Dark pill toggle</strong> with a warm dark theme.</li>
				<li>• <strong>108 end-to-end smoke tests</strong> against the built site in real Chromium.</li>
			</ul>
		</article>

		<article>
			<div class="flex items-center gap-3">
				<span class="chip">v1.0 — Launch</span>
				<time class="muted text-sm" datetime="2026-12-14">December 14, 2026</time>
			</div>
			<h2 class="mt-3 text-2xl font-bold" style="color: var(--ink)">The local-first toolkit ships</h2>
			<ul class="mt-3 space-y-2 text-sm leading-relaxed">
				<li>• <strong>196 working tools</strong> across the core categories — PDF, Images, Video, Audio, Documents, Data &amp; Code, Archives, Utilities, Security, Fonts, Design, Web, Spreadsheets, Ebooks, AI.</li>
				<li>• <strong>Magic-byte file detection</strong> — drop any file and Poke sniffs its real type from the first bytes, not the extension.</li>
				<li>• <strong>3-step flow</strong> — drop → Poke suggests the right tools → preview before/after → download. No account, ever.</li>
				<li>• <strong>PWA + offline</strong> — installable, service-worker cached app shell, works in airplane mode.</li>
				<li>• <strong>Real AES encryption</strong> — password-protected PDFs and ZIPs (AES-256), plus AES-GCM text/file encryption, all in-browser.</li>
				<li>• <strong>OCR</strong> — image and scanned-PDF text extraction with Tesseract, 100+ languages.</li>
				<li>• <strong>Built for search &amp; AI answers</strong> — per-tool pages with SoftwareApplication, FAQPage, HowTo and BreadcrumbList schema, plus an <a href="/llms.txt" class="underline">llms.txt</a>.</li>
			</ul>
		</article>

		<article>
			<div class="flex items-center gap-3">
				<span class="chip">Next</span>
				<time class="muted text-sm">Upcoming</time>
			</div>
			<h2 class="mt-3 text-2xl font-bold" style="color: var(--ink)">On the roadmap</h2>
			<ul class="mt-3 space-y-2 text-sm leading-relaxed">
				<li>• Batch queue: apply one tool to 50 files in sequence.</li>
				<li>• Embeddable tool widgets (one <code>&lt;script&gt;</code> tag per tool).</li>
				<li>• i18n: EN, HI, ES, PT, AR, ZH, JA, DE, FR, ID.</li>
				<li>• More local-AI tools (Whisper transcription, image upscaling).</li>
				<li>• Community-contributed tools via an open plugin format.</li>
				<li>• Tauri desktop wrapper for a ~10 MB installer.</li>
			</ul>
		</article>
	</div>
</div>

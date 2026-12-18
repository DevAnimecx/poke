<script lang="ts">
	import Icon from '$lib/components/Icon.svelte';
	import Seo from '$lib/components/Seo.svelte';
	import { TOOLS } from '$lib/meta';
	import { SITE, absUrl, publisherNode } from '$lib/site';
	const toolCount = TOOLS.length;

	const title = 'Changelog — building Poke in public';
	const description = 'Poke’s build-in-public changelog: what shipped, what changed and why — from launch to the latest premium release.';
	const jsonLd = [
		{
			'@context': 'https://schema.org',
			'@type': 'WebPage',
			name: 'Poke Changelog',
			description,
			url: absUrl('/changelog'),
			isPartOf: { '@type': 'WebSite', name: SITE.name, url: `${SITE.url}/` },
			publisher: publisherNode()
		},
		{
			'@context': 'https://schema.org',
			'@type': 'BreadcrumbList',
			itemListElement: [
				{ '@type': 'ListItem', position: 1, name: 'Poke', item: `${SITE.url}/` },
				{ '@type': 'ListItem', position: 2, name: 'Changelog', item: absUrl('/changelog') }
			]
		}
	];
</script>

<Seo {title} {description} path="/changelog" {jsonLd} />

<div class="mx-auto max-w-3xl px-4 pb-16 pt-8 sm:px-6 sm:pt-12">
	<nav class="text-xs font-semibold muted" aria-label="Breadcrumb">
		<a href="/" class="hover:underline">Poke</a> <span class="mx-1.5 opacity-50">/</span> <span style="color: var(--text)">Changelog</span>
	</nav>
	<header class="mt-6">
		<p class="eyebrow">Build in public</p>
		<h1 class="mt-2 text-[2.6rem] leading-[1.04] tracking-tight sm:text-6xl" style="color: var(--ink)">Changelog</h1>
		<p class="muted mt-3 text-base">Every release, what changed and why.</p>
	</header>

	<div class="relative mt-10 space-y-8 border-l pl-6 sm:pl-8" style="border-color: var(--border)">
		{#each [
			{
				ver: 'v1.6.0',
				title: 'The premium release — calmer UI, sharper SEO, 531/531 tools verified',
				date: '2026-12-18',
				dateLabel: 'December 18, 2026',
				items: [
					'<strong>Premium redesign.</strong> A softer, calmer interface built around a floating app frame on a lilac canvas: hairline-bordered white panels, layered shadows, editorial Fraunces headlines, pastel tiles, pill navigation, a refined search palette and a polished tool runner with clear result banners.',
					'<strong>Every tool verified in a real browser.</strong> A permanent Chromium audit script now loads all 531 tool pages, generates fixtures for each input type and confirms every tool runs — with barcode decoding switched to a native BarcodeDetector plus a local ZXing fallback so QR and barcode reading work in browsers that lack the native API.',
					`<strong>Rich, truthful metadata for all ${toolCount} tools.</strong> Every tool now carries a tuned SEO title, a concise meta description, three hand-checked FAQs (or grounded auto-generated ones), step-by-step instructions, input placeholders and option hints — so every tool page answers “what is this, how do I use it, what can go wrong?” before you even run it.`,
					'<strong>AI-search and answer-engine ready.</strong> New Guides hub with eight in-depth, practical walkthroughs, an FAQ page with schema for every category, structured data on every template (SoftwareApplication, FAQPage, HowTo, Article, CollectionPage, BreadcrumbList, Organization), per-tool and per-guide Open Graph cards rendered at build time, a concise llms.txt plus llms-full.txt, and an ai/tools.json catalog for agents.',
					'<strong>Technical SEO + performance.</strong> Smarter sitemap with lastmod, robots.txt welcoming AI crawlers, RSS feed, canonical redirects from the old URL, security and cache headers, cleaned-up static assets, build-versioned service worker with a friendly offline fallback, font preloading and lazy-loaded tool engines.',
					'<strong>Faster home for everyone.</strong> Metadata for cards and search comes from a tiny index that loads everywhere; full tool details load only on the tool page they belong to.'
				]
			},
			{
				ver: 'v1.5.1',
				title: 'One short address and a directory that finds things fast',
				date: '2026-12-17',
				dateLabel: 'December 17, 2026',
				items: [
					'<strong>Short, clean URL</strong> — Poke now lives at <a href="https://usepoke.vercel.app" class="font-semibold underline">usepoke.vercel.app</a>. Canonical links, sitemap, robots.txt, llms.txt and share links all updated.',
					'<strong>Rebuilt <a href="/tools" class="font-semibold underline">All 531 tools</a> directory</strong> — sticky search + category chips, live result counts, relevance-ranked results, shareable filter URLs, and per-category previews with “Show all” instead of a 531-card wall.',
					'<strong>Tighter tool cards</strong> — icon, name and one-line summary with a hover arrow; category hubs got their own instant local search.',
					'<strong>Calmer onboarding</strong> — the first-run tour is now a compact card in the corner (close button + Esc), waits 1.8s before appearing and never blocks the drop zone.',
					'<strong>Lighter home page on phones</strong> — 21 categories in a tidy two-column grid instead of a long single-file list.',
					'<strong>Clearer live lookups</strong> — weather, currency, crypto, DNS, WHOIS, HTTP, SSL, Wikipedia, dictionary and synonym tools now ask for exactly what they need (a city, domain or word) in a one-line field that runs on Enter, with honest “reachable, hidden by CORS” results instead of false failures.',
					'<strong>Reliability fixes across tools</strong> — clearer plain-English error messages, fixed Add Subtitles parser, real audio in Merge Videos, fixed Word to PDF &amp; Text Compare aliases, fixed Synonym Finder API parameters, unique names in Batch Watermark, correct PDF Logo Watermark inputs, clearer audio errors for silent videos, and accurate Split File limits.'
				]
			},
			{
				ver: 'v1.5',
				title: 'Paste anything on the home page — and 44 new tools that think for you',
				date: '2026-12-14',
				dateLabel: 'December 14, 2026',
				items: [
					'<strong>Paste text on the home page</strong> — press Ctrl/⌘+V anywhere on the landing page with text on your clipboard. Poke looks at its shape (JSON, JWT, data URI, Base64, URL, HTML, CSS, CSV, Markdown, code, emails, hex colours, prose…) tells you what it detected with a one-line summary, and offers the tools that actually fit. Pick one and the text is carried straight into the tool — just press Run.',
					'<strong>“Live &amp; API Tools” category is gone — the tools moved in with the neighbours.</strong> Weather, forecasts, AQI, live currency, crypto and gold prices, DNS, IP geolocation, WHOIS, HTTP status, SSL checks, time in any city, Wikipedia, dictionary &amp; synonyms, and SHA-256 via Web Crypto now live inside the categories they belong to (utility, health, calculator, webdev, security, text). Each still carries a “Live lookup — free public API, no key” chip and an honest needs-internet note, and offline gives a friendly explanation instead of failing.',
					'<strong>44 smarter new tools</strong> (487 → 531): 7 for students, 8 developer tools, 7 image/design, 2 PDF, 7 text, 5 data, 4 security and more — every one runs 100% in your browser.',
					'<strong>Counts &amp; docs everywhere</strong> — 531-tool references across the site; 21 categories; sitemap regenerated.'
				]
			},
			{
				ver: 'v1.4',
				title: 'Poke now fixes itself — and grew by 77 genuinely useful tools',
				date: '2026-12-14',
				dateLabel: 'December 14, 2026',
				items: [
					'<strong>Self-healing layer</strong> — a blank-page guard, stale-chunk reload after new deploys, an error-tap that recovers from error bursts with a single silent reload, memory-pressure relief that frees caches instead of reloading, and “Try again” on failed tool runs that keeps your inputs.',
					'<strong>Self-Check &amp; Recovery page</strong> (<code>/self-check</code>) — runs 10 on-device health checks and offers Clear diagnostic log / Reset app data, plus a plain-language list of everything that heals automatically.',
					'<strong>Quota-guarded preferences</strong> — when browser storage is full, Poke clears disposable drafts and caches, retries the write, and your favourites still save.',
					'<strong>77 brand-new tools</strong> (410 → 487): 14 college-student tools, 21 developer tools, 22 image tools, 10 PDF tools and 10 audio/video/text tools.',
					'<strong>Live lookup tools</strong> — 18 tools powered by free, no-key public APIs, called straight from your browser, with honest “needs internet” notes and brief result caching.',
					'<strong>Cleaner error messages</strong> — tools show the plain-English fix instead of a generic prefix; rate limits and timeouts say exactly what to do.',
					'<strong>Counts &amp; docs everywhere</strong> — 487-tool references across install, pipeline, command palette and first-run tips; sitemap to 517 URLs.'
				]
			},
			{
				ver: 'v1.3',
				title: 'Eleven invisible upgrades — Poke now anticipates what you need',
				date: '2026-12-16',
				dateLabel: 'December 16, 2026',
				items: [
					'<strong>One-click install</strong> — the native install prompt fires everywhere it’s supported, with a header button, a celebration toast and an iOS Share-sheet tip when it can’t.',
					'<strong>Smart batch</strong> — drop several files on any single-file tool and Poke processes every one in a single pass and hands you one tidy zip.',
					'<strong>Draft guard</strong> — text you typed survives an accidental reload or tab crash and comes back with a “Draft restored” note.',
					'<strong>Drop guard</strong> — a file you dropped comes back if the page reloads before you’ve run it (stored locally for 20 minutes, same tool only).',
					'<strong>Memory watchdog &amp; crash guard</strong> — Poke tracks its own memory, clears blob caches before they hurt, and explains what happened instead of a blank screen.',
					'<strong>Invisible provenance stamp</strong> — every PNG you download carries a tiny “Software: Poke” metadata chunk, so you can always tell it was processed locally.',
					'<strong>File-type guard</strong> — wrong file type for a tool? A friendly warning names what it expects before you run. Ctrl/⌘ + Enter runs any tool; options fold away when a tool has more than six.',
					'<strong>Offline favourites, returning-user welcome &amp; deeper tools</strong> — favourites pre-cache, a quiet “welcome back” line appears, and tools like JSON Formatter, Word Counter, Favicon Generator, Password Generator, QR Generator, Base64 and Hash Checker gained meaningful new capabilities.',
					'<strong>Every one of the 410 tools now has an FAQ</strong> — better pages, better answers. Still 100% local.'
				]
			},
			{
				ver: 'v1.2',
				title: 'Poke gets a brain — and native-app feel on every screen',
				date: '2026-12-14',
				dateLabel: 'December 14, 2026',
				items: [
					'<strong>Command palette (Ctrl K or /)</strong> — one keystroke for everything: smart search, recents, favourites, and <code>&gt; actions</code> like “dark mode”, “pipeline”, “install” or “privacy”.',
					'<strong>Smarter search</strong> — understands natural phrasing and typos (“make pdf smaller” → Compress PDF, “pic to icon” → Favicon Maker, “mp4 to mp3” → Extract Audio).',
					'<strong>Favourites &amp; Recents</strong> — star any tool, get a Continue rail on the home page, and filter All Tools to favourites only.',
					'<strong>Tool Pipelines</strong> — chain tools, reorder steps, and drop files once: each step hands its output to the next, with a “Next step” banner guiding you through.',
					'<strong>“What next?” chaining</strong> — after every run, one-tap chips carry your result straight into a related tool.',
					'<strong>Install hub + smart nudges</strong> — a dedicated install page with Android/iOS/desktop steps, a header Install button, and toast prompts when Poke can be installed.',
					'<strong>Native-app feel on mobile</strong> — bottom tab bar (Home / Tools / Search / Pipeline / Install), safe-area handling, no tap highlight or overscroll bounce, crisp layouts from 360 px phones to desktop.',
					'<strong>410 tools, still 100% local</strong> — nothing uploaded, ever.'
				]
			},
			{
				ver: 'v1.1',
				title: 'More than twice the toolbox, and a full redesign',
				date: '2026-12-14',
				dateLabel: 'December 14, 2026',
				items: [
					'<strong>{toolCount} tools across 21 categories</strong> — new Calculators, Text &amp; Writing, Converters, Generators and Health &amp; Fitness, plus image and audio tools.',
					'<strong>Complete UI revamp</strong> — editorial look with a floating cream window on a lavender canvas, Fraunces display serif, pastel category cards, pill navigation, and a hand-drawn hero illustration.',
					'<strong>Light / Dark pill toggle</strong> with a warm dark theme.',
					'<strong>End-to-end smoke tests</strong> against the built site in real Chromium.'
				]
			},
			{
				ver: 'v1.0',
				title: 'The local-first toolkit ships',
				date: '2026-12-14',
				dateLabel: 'December 14, 2026',
				items: [
					'<strong>196 working tools</strong> across the core categories — PDF, Images, Video, Audio, Documents, Data &amp; Code, Archives, Utilities, Security, Fonts, Design, Web, Spreadsheets, Ebooks, AI.',
					'<strong>Magic-byte file detection</strong> — drop any file and Poke sniffs its real type from the first bytes, not the extension.',
					'<strong>3-step flow</strong> — drop → Poke suggests the right tools → preview before/after → download. No account, ever.',
					'<strong>PWA + offline</strong> — installable, service-worker cached app shell, works in airplane mode.',
					'<strong>Real AES encryption</strong> — password-protected PDFs and ZIPs (AES-256), plus AES-GCM text/file encryption, all in-browser.',
					'<strong>OCR</strong> — image and scanned-PDF text extraction with Tesseract, 100+ languages.',
					'<strong>Built for search &amp; AI answers</strong> — per-tool pages with SoftwareApplication, FAQPage, HowTo and BreadcrumbList schema, plus an <a href="/llms.txt" class="underline">llms.txt</a>.'
				]
			}
		] as rel}
			<article class="relative">
				<span class="absolute -left-[35px] top-1.5 grid h-[22px] w-[22px] place-items-center rounded-full border-2 sm:-left-[43px]" style="background: var(--surface); border-color: {rel.ver === 'v1.6.0' ? 'var(--accent)' : 'var(--border-strong)'}">
					<span class="h-2 w-2 rounded-full" style="background: {rel.ver === 'v1.6.0' ? 'var(--accent)' : 'var(--border-strong)'}"></span>
				</span>
				<div class="flex flex-wrap items-center gap-2.5">
					<span class="chip font-bold" class:chip-active={rel.ver === 'v1.6.0'}>{rel.ver}</span>
					<time class="muted text-xs" datetime={rel.date}>{rel.dateLabel}</time>
				</div>
				<h2 class="mt-3 text-2xl leading-snug tracking-tight" style="color: var(--ink)">{rel.title}</h2>
				<ul class="mt-3 space-y-2 text-sm leading-relaxed">
					{#each rel.items as item}
						<li class="flex gap-2.5"><span class="mt-[9px] h-1.5 w-1.5 shrink-0 rounded-full" style="background: var(--accent)"></span><span>{@html item}</span></li>
					{/each}
				</ul>
			</article>
		{/each}
	</div>

	<div class="surface-2 mt-12 p-6 text-center">
		<p class="eyebrow">Want a feature?</p>
		<p class="mt-1.5 text-lg tracking-tight" style="color: var(--ink); font-family: var(--font-display)">Poke is built in the open — requests are welcome.</p>
		<a href={SITE.repo} rel="noopener" class="btn btn-secondary mt-4"><Icon name="github" size={15} /> Open an issue on GitHub</a>
	</div>
</div>

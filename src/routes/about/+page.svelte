<script lang="ts">
	import Icon from '$lib/components/Icon.svelte';
	import Seo from '$lib/components/Seo.svelte';
	import { TOOLS } from '$lib/meta';
	import { SITE, absUrl, publisherNode } from '$lib/site';
	const toolCount = TOOLS.length;

	const title = 'About & Privacy Promise — Poke';
	const description = `Poke processes every file locally in your browser. No uploads, no servers touching your data, no accounts, no tracking. Read the privacy promise and how it works.`;

	const jsonLd = [
		{
			'@context': 'https://schema.org',
			'@type': 'AboutPage',
			name: 'About & Privacy Promise — Poke',
			description,
			url: absUrl('/about'),
			mainEntity: {
				...publisherNode(),
				'@type': 'Organization',
				description: `Poke is an open-source collection of ${toolCount} free, local-first file tools built by ${SITE.author.name}. No files are ever uploaded, no accounts, no tracking.`,
				foundingDate: '2026'
			}
		},
		{
			'@context': 'https://schema.org',
			'@type': 'BreadcrumbList',
			itemListElement: [
				{ '@type': 'ListItem', position: 1, name: 'Poke', item: `${SITE.url}/` },
				{ '@type': 'ListItem', position: 2, name: 'About', item: absUrl('/about') }
			]
		}
	];

	const promises = [
		{ icon: 'upload', tone: 'pastel-lilac', t: 'No uploads', d: 'Files are read with the browser’s File API and processed with WebAssembly and JavaScript in the same tab. Disconnect from the internet after the page loads and everything still works.' },
		{ icon: 'lock', tone: 'pastel-mint', t: 'No accounts', d: 'There is no signup, no email and no cookie consent banner — because there are no cookies to consent to.' },
		{ icon: 'zap', tone: 'pastel-butter', t: 'No limits', d: 'No daily caps, no file counts, no watermarks. The only ceiling is your browser’s memory (~2 GB per file).' },
		{ icon: 'shield', tone: 'pastel-blush', t: 'No tracking', d: 'No third-party analytics scripts, no ad networks, no fingerprinting. The page itself is static files.' }
	];
	const verify = [
		{ t: 'Open DevTools → Network', d: 'Drop a file and run a tool. No request carries your file. The only traffic is the static app shell and, once per tool family, the WASM library.' },
		{ t: 'Turn on airplane mode', d: 'Load Poke once, then go offline. Drop a file and convert it — it keeps working, because nothing depends on a server.' },
		{ t: 'Read the source', d: 'Every tool is plain TypeScript in the repository. The transformation code runs where you can see it.' }
	];
	const stack: [string, string][] = [
		['pdf-lib / @cantoo/pdf-lib', 'PDF building, merging, encrypting'],
		['PDF.js', 'rendering PDF pages to canvas'],
		['Tesseract.js', 'OCR for images and scanned PDFs'],
		['SheetJS (xlsx)', 'Excel read/write'],
		['JSZip / zip.js', 'ZIP, including AES-encrypted archives'],
		['gifenc', 'animated GIF encoding'],
		['@breezystack/lamejs', 'MP3 encoding'],
		['marked / turndown', 'Markdown → HTML'],
		['js-yaml, qrcode, jsQR, @zxing/library', 'YAML, QR generation & reading, barcodes'],
		['Web Crypto / Web Audio / WebCodecs', 'AES, audio, video — native browser APIs']
	];
	const never = ['Upload your files to a server', 'Add ads or tracking', 'Add daily limits or paywalls', 'Require an account or email', 'Put watermarks on your results', 'Sell your data'];
</script>

<Seo {title} {description} path="/about" {jsonLd} />

<div class="mx-auto max-w-4xl px-4 pb-16 pt-8 sm:px-6 sm:pt-12">
	<nav class="text-xs font-semibold muted" aria-label="Breadcrumb">
		<a href="/" class="hover:underline">Poke</a> <span class="mx-1.5 opacity-50">/</span> <span style="color: var(--text)">About</span>
	</nav>

	<header class="mt-6 max-w-3xl">
		<p class="eyebrow flex items-center gap-2"><Icon name="lock" size={13} /> About Poke</p>
		<h1 class="mt-3 text-balance text-[2.6rem] leading-[1.03] tracking-tight sm:text-6xl" style="color: var(--ink)">The privacy <span class="italic" style="color: var(--pop)">promise</span></h1>
		<p class="mt-5 max-w-2xl text-pretty text-base leading-relaxed sm:text-lg">
			Poke exists because the biggest file-conversion sites make you <em>upload your files to their servers</em> and then meter you with daily limits, signups and ads. Poke does the opposite: <strong style="color: var(--ink)">every tool runs inside your browser</strong>. Your files never leave your device.
		</p>
		<div class="mt-5 flex flex-wrap gap-2">
			<span class="chip" style="background: var(--accent-soft); border-color: color-mix(in srgb, var(--accent) 24%, var(--border)); color: var(--accent-strong)"><Icon name="zap" size={12} /> {toolCount} local tools</span>
			<span class="chip"><Icon name="upload" size={12} /> 0 bytes uploaded</span>
			<span class="chip"><Icon name="github" size={12} /> Open source · MIT</span>
		</div>
	</header>

	<section class="mt-10">
		<h2 class="text-2xl tracking-tight sm:text-3xl" style="color: var(--ink)">What “local-first” actually means</h2>
		<div class="mt-5 grid gap-3 sm:grid-cols-2">
			{#each promises as p}
				<div class="surface p-5">
					<span class="tile-ink grid h-11 w-11 place-items-center {p.tone}" style="border-radius: 13px; color: var(--ink)"><Icon name={p.icon} size={19} /></span>
					<h3 class="mt-3.5 text-lg font-bold tracking-tight" style="color: var(--ink); font-family: var(--font-display)">{p.t}</h3>
					<p class="muted mt-1.5 text-sm leading-relaxed">{p.d}</p>
				</div>
			{/each}
		</div>
	</section>

	<section class="mt-14">
		<p class="eyebrow">Verify it yourself</p>
		<h2 class="mt-2 text-2xl tracking-tight sm:text-3xl" style="color: var(--ink)">Every claim is checkable in about a minute</h2>
		<div class="mt-5 grid gap-3 sm:grid-cols-3">
			{#each verify as c, i}
				<div class="surface-2 p-5">
					<span class="text-xs font-bold" style="color: var(--accent-strong)">0{i + 1}</span>
					<p class="mt-1.5 text-sm font-bold" style="color: var(--ink)">{c.t}</p>
					<p class="muted mt-1.5 text-xs leading-relaxed">{c.d}</p>
				</div>
			{/each}
		</div>
	</section>

	<section class="mt-14">
		<p class="eyebrow">Under the hood</p>
		<h2 class="mt-2 text-2xl tracking-tight sm:text-3xl" style="color: var(--ink)">How it’s built</h2>
		<p class="muted mt-3 max-w-2xl text-sm leading-relaxed">Poke is a static site: SvelteKit + TypeScript + Tailwind, exported to plain HTML/CSS/JS. The heavy lifting is done by open-source, permissively licensed libraries, all running client-side:</p>
		<div class="surface mt-4 grid gap-px overflow-hidden sm:grid-cols-2" style="background: var(--border)">
			{#each stack as l}
				<div class="p-4" style="background: var(--surface)">
					<code class="text-xs font-semibold" style="color: var(--ink)">{l[0]}</code>
					<p class="muted mt-0.5 text-xs">{l[1]}</p>
				</div>
			{/each}
		</div>
	</section>

	<section class="mt-14 grid gap-5 md:grid-cols-2">
		<div class="surface p-6">
			<h2 class="text-xl font-bold tracking-tight sm:text-2xl" style="color: var(--ink)">What Poke will never do</h2>
			<ul class="mt-4 space-y-2.5 text-sm">
				{#each never as item}
					<li class="flex items-center gap-2.5"><span class="grid h-5 w-5 shrink-0 place-items-center rounded-full" style="background: color-mix(in srgb, #e5484d 12%, transparent); color: #c0353a"><Icon name="x" size={12} strokeWidth={3} /></span> {item}</li>
				{/each}
			</ul>
		</div>
		<div class="surface-ink flex flex-col justify-between gap-5 p-6" style="background: linear-gradient(135deg, color-mix(in srgb, var(--accent-soft) 65%, var(--surface)), var(--surface) 70%)">
			<div>
				<p class="eyebrow">Made by a human</p>
				<h2 class="mt-2 text-2xl leading-tight tracking-tight" style="color: var(--ink)">Built in public by {SITE.author.name}</h2>
				<p class="muted mt-2 text-sm leading-relaxed">Poke is designed, coded and maintained in the open. Read the changelog, open an issue on GitHub, or just drop a file and see how fast local can be.</p>
			</div>
			<div class="flex flex-wrap gap-2">
				<a href="/" class="btn btn-primary"><Icon name="upload" size={16} /> Drop a file</a>
				<a href={SITE.repo} rel="noopener" class="btn btn-secondary"><Icon name="github" size={16} /> View source</a>
			</div>
		</div>
	</section>

	<p class="muted mt-10 text-center text-xs">{toolCount} tools. Zero uploads. Free forever. <a href="/faq" class="font-semibold underline">Read the FAQ</a> or <a href="/compare" class="font-semibold underline">compare Poke with cloud converters</a>.</p>
</div>

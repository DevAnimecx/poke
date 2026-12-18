<script lang="ts">
	import Icon from '$lib/components/Icon.svelte';
	import Seo from '$lib/components/Seo.svelte';
	import { TOOLS } from '$lib/meta';
	import { SITE, absUrl, publisherNode } from '$lib/site';
	const toolCount = TOOLS.length;
	const rows: [string, string, string, string][] = [
		['Do files leave your device?', 'Yes — uploaded to their servers', 'Yes — uploaded to their servers', 'No — processed in your browser'],
		['Signup required?', 'No (for basic tasks)', 'No (for basic tasks)', 'Never'],
		['Daily / free limits?', '~5 files per day, size caps', '~3 tasks per day, 100 MB cap', 'None — unlimited'],
		['File size limit?', '~500 MB', '~100 MB (free)', 'Browser memory (~2 GB)'],
		['Works offline?', 'No', 'No', 'Yes — installable PWA'],
		['Ads & trackers?', 'Yes', 'Yes', 'None'],
		['Watermark on output?', 'Sometimes on free tier', 'Sometimes on free tier', 'Never'],
		['Price for unlimited?', 'Paid subscription', 'Paid subscription', 'Free'],
		['Open source?', 'No', 'No', 'Yes (MIT)']
	];
	const reasons = [
		{ t: 'Privacy by architecture', d: 'A cloud converter has to receive your file to process it. That means copies on servers you don’t control. A local tool structurally cannot leak what it never sends.' },
		{ t: 'Speed with no upload wait', d: 'A 100 MB PDF over a typical upload link takes tens of seconds just to reach the server, then more time to process and download. Locally, the bottleneck is your CPU — and there is no round-trip at all.' },
		{ t: 'Works when the internet doesn’t', d: 'Poke is an installable PWA. Load it once and it keeps working in airplane mode or on a flaky connection — where cloud tools simply stop.' },
		{ t: 'No meter, no lock-in', d: 'There is no server cost per conversion to recoup, so there is no reason to cap you at five files a day. No account means nothing to cancel.' }
	];
	const faqs = [
		{ q: 'Is Poke really free compared to iLovePDF and Smallpdf?', a: `Yes. All ${toolCount} Poke tools are free with no daily limits, no subscription and no watermarks. Poke is open source under the MIT licence and has no servers to pay for.` },
		{ q: 'Are Poke’s tools as capable as cloud converters?', a: 'For everyday tasks — merging, splitting and compressing PDFs, image conversion, HEIC, unit and data conversion, text and developer utilities — Poke is equivalent and faster because there is no upload wait. Very large video re-encoding and exotic formats depend on your browser’s memory and codec support.' },
		{ q: 'How can I be sure Poke does not upload my files?', a: 'Open your browser’s DevTools → Network tab while running any tool: no request contains your file. Or load the page once and turn on airplane mode — local tools keep working.' }
	];

	const title = 'Poke vs iLovePDF & Smallpdf — local, no-upload tools compared';
	const description = 'How Poke compares to iLovePDF and Smallpdf: no uploads, no signup, no daily limits, no watermark. A factual comparison of local-first vs cloud file tools.';
	const jsonLd = [
		{
			'@context': 'https://schema.org',
			'@type': 'Article',
			headline: 'Poke vs iLovePDF and Smallpdf: the local-first difference',
			description,
			image: absUrl('/og/default.png'),
			datePublished: '2026-12-14',
			dateModified: '2026-12-18',
			author: { '@type': 'Person', name: SITE.author.name, url: SITE.author.url },
			publisher: publisherNode(),
			mainEntityOfPage: absUrl('/compare'),
			about: ['File conversion', 'Privacy', 'Local-first software']
		},
		{
			'@context': 'https://schema.org',
			'@type': 'FAQPage',
			mainEntity: faqs.map((f) => ({ '@type': 'Question', name: f.q, acceptedAnswer: { '@type': 'Answer', text: f.a } }))
		},
		{
			'@context': 'https://schema.org',
			'@type': 'BreadcrumbList',
			itemListElement: [
				{ '@type': 'ListItem', position: 1, name: 'Poke', item: `${SITE.url}/` },
				{ '@type': 'ListItem', position: 2, name: 'Compare', item: absUrl('/compare') }
			]
		}
	];
</script>

<Seo {title} {description} path="/compare" type="article" publishedTime="2026-12-14T09:00:00Z" modifiedTime="2026-12-18T09:00:00Z" {jsonLd} />

<div class="mx-auto max-w-5xl px-4 pb-16 pt-8 sm:px-6 sm:pt-12">
	<nav class="text-xs font-semibold muted" aria-label="Breadcrumb">
		<a href="/" class="hover:underline">Poke</a> <span class="mx-1.5 opacity-50">/</span> <span style="color: var(--text)">Compare</span>
	</nav>

	<header class="mt-6 max-w-3xl">
		<p class="eyebrow flex items-center gap-2"><Icon name="layers" size={13} /> Honest comparison</p>
		<h1 class="mt-3 text-balance text-[2.3rem] leading-[1.05] tracking-tight sm:text-[3.3rem]" style="color: var(--ink)">Poke vs iLovePDF &amp; Smallpdf</h1>
		<p class="mt-5 text-pretty text-base leading-relaxed sm:text-lg">iLovePDF and Smallpdf are good products — but their architecture is cloud-first: <strong style="color: var(--ink)">your files get uploaded to their servers</strong> to be converted, then you’re metered with daily limits and nudged toward a subscription. Poke takes the opposite approach and runs the whole toolkit in your browser.</p>
	</header>

	<div class="surface mt-8 overflow-x-auto">
		<table class="w-full min-w-[680px] text-sm">
			<caption class="sr-only">Feature comparison of Poke, iLovePDF and Smallpdf</caption>
			<thead>
				<tr class="border-b" style="border-color: var(--border)">
					<th scope="col" class="px-4 py-3.5 text-left text-xs font-semibold uppercase tracking-wider muted">Feature</th>
					<th scope="col" class="px-4 py-3.5 text-left font-semibold">iLovePDF</th>
					<th scope="col" class="px-4 py-3.5 text-left font-semibold">Smallpdf</th>
					<th scope="col" class="px-4 py-3.5 text-left"><span class="rounded-full px-3 py-1 text-xs font-bold text-white" style="background: linear-gradient(145deg, var(--accent), var(--accent-strong))">Poke</span></th>
				</tr>
			</thead>
			<tbody>
				{#each rows as r}
					<tr class="border-b last:border-0" style="border-color: var(--border)">
						<th scope="row" class="px-4 py-3.5 text-left font-medium" style="color: var(--ink)">{r[0]}</th>
						<td class="px-4 py-3.5 muted">{r[1]}</td>
						<td class="px-4 py-3.5 muted">{r[2]}</td>
						<td class="px-4 py-3.5 font-semibold" style="color: var(--accent-strong)">{r[3]}</td>
					</tr>
				{/each}
			</tbody>
		</table>
	</div>
	<p class="muted mt-2.5 text-xs">Comparison reflects the free tiers as commonly described by each service in 2025–2026; plans change, so check their pricing pages for the latest. Poke’s column is verifiable in your own browser’s network tab.</p>

	<section class="mt-14">
		<p class="eyebrow">The bigger picture</p>
		<h2 class="mt-2 text-2xl tracking-tight sm:text-3xl" style="color: var(--ink)">Why local-first matters</h2>
		<div class="mt-5 grid gap-3 sm:grid-cols-2">
			{#each reasons as c, i}
				<div class="surface card-lift p-5">
					<span class="tile-ink grid h-10 w-10 place-items-center {['pastel-lilac', 'pastel-mint', 'pastel-butter', 'pastel-sky'][i % 4]}" style="border-radius: 12px; color: var(--ink)"><Icon name={['lock', 'zap', 'wifi-off', 'heart'][i % 4]} size={17} /></span>
					<h3 class="mt-3.5 text-lg font-bold tracking-tight" style="color: var(--ink); font-family: var(--font-display)">{c.t}</h3>
					<p class="muted mt-1.5 text-sm leading-relaxed">{c.d}</p>
				</div>
			{/each}
		</div>
	</section>

	<section class="mt-12 grid gap-5 md:grid-cols-[1.1fr_.9fr]">
		<div>
			<h2 class="text-2xl tracking-tight" style="color: var(--ink)">Honest trade-offs</h2>
			<p class="muted mt-3 text-sm leading-relaxed">Poke is not magic. Running in the browser has real limits: very large video files depend on your device’s memory and CPU (and video re-encoding runs at roughly real time); some exotic formats a cloud service supports with a dedicated transcoder may not decode in your browser; and features like cloud storage sync are out of scope by design. For the common 95% — merging PDFs, compressing images, converting HEIC, formatting data — local processing is faster, more private, and free.</p>
		</div>
		<div class="surface-2 p-5">
			<p class="eyebrow !text-[10px]">Quick answers</p>
			<div class="mt-2 divide-y" style="border-color: var(--border)">
				{#each faqs as f}
					<details class="group py-3">
						<summary class="flex cursor-pointer list-none items-center justify-between gap-3 text-sm font-semibold" style="color: var(--ink)">
							{f.q}
							<Icon name="chevron-down" size={15} class="muted shrink-0 transition-transform group-open:rotate-180" />
						</summary>
						<p class="muted mt-2 text-xs leading-relaxed">{f.a}</p>
					</details>
				{/each}
			</div>
		</div>
	</section>

	<div class="mt-12 flex flex-wrap gap-3">
		<a href="/" class="btn btn-primary"><Icon name="upload" size={16} /> Try Poke — drop a file</a>
		<a href="/tools" class="btn btn-secondary">Browse all {toolCount} tools</a>
		<a href="/guides" class="btn btn-ghost">Read the guides <Icon name="arrow-right" size={14} /></a>
	</div>
</div>

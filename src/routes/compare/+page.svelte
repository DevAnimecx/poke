<script lang="ts">
	import Icon from '$lib/components/Icon.svelte';
	import { TOOLS } from '$lib/meta';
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
</script>

<svelte:head>
	<title>Poke vs iLovePDF — local, no-upload file tools compared</title>
	<meta name="description" content="How Poke compares to iLovePDF and Smallpdf: no uploads, no signup, no daily limits, no watermark. A factual comparison of local-first vs cloud file tools." />
	<link rel="canonical" href="https://poke-nine-omega.vercel.app/compare" />
	<script type="application/ld+json">{JSON.stringify({
		'@context': 'https://schema.org',
		'@type': 'Article',
		headline: 'Poke vs iLovePDF and Smallpdf: the local-first difference',
		description: 'A factual comparison of Poke (local, in-browser) against cloud file-conversion services.',
		about: ['File conversion', 'Privacy', 'Local-first software']
	})}</script>
</svelte:head>

<div class="mx-auto max-w-4xl px-4 py-12">
	<h1 class="text-4xl font-black tracking-tight sm:text-5xl" style="color: var(--ink)">Poke vs iLovePDF &amp; Smallpdf</h1>
	<p class="mt-4 max-w-2xl text-lg leading-relaxed">iLovePDF and Smallpdf are good products — but their architecture is cloud-first: <strong>your files get uploaded to their servers</strong> to be converted, then you're metered with daily limits and nudged toward a subscription. Poke takes the opposite approach and runs the whole toolkit in your browser.</p>

	<div class="surface-ink mt-8 overflow-x-auto">
		<table class="w-full min-w-[640px] text-sm">
			<thead>
				<tr class="border-b" style:border-color="var(--border)">
					<th class="px-4 py-3 text-left font-semibold muted"></th>
					<th class="px-4 py-3 text-left font-semibold">iLovePDF</th>
					<th class="px-4 py-3 text-left font-semibold">Smallpdf</th>
					<th class="px-4 py-3 text-left"><span class="rounded-full px-2.5 py-0.5 text-xs font-bold" style="background: var(--accent); color: #0c1c22">Poke</span></th>
				</tr>
			</thead>
			<tbody>
				{#each rows as r}
					<tr class="border-b last:border-0" style:border-color="var(--border)">
						<td class="px-4 py-3 font-medium">{r[0]}</td>
						<td class="px-4 py-3 muted">{r[1]}</td>
						<td class="px-4 py-3 muted">{r[2]}</td>
						<td class="px-4 py-3 font-bold" style="color: var(--accent-strong)">{r[3]}</td>
					</tr>
				{/each}
			</tbody>
		</table>
	</div>
	<p class="muted mt-2 text-xs">Comparison reflects the free tiers as commonly described by each service in 2025–2026; plans change, so check their pricing pages for the latest. Poke's column is verifiable in your own browser's network tab.</p>

	<h2 class="mt-14 text-3xl font-bold" style="color: var(--ink)">Why local-first matters</h2>
	<div class="mt-4 grid gap-3 sm:grid-cols-2">
		{#each [
			{ t: 'Privacy by architecture', d: 'A cloud converter has to receive your file to process it. That means copies on servers you don\'t control. A local tool structurally cannot leak what it never sends.' },
			{ t: 'Speed with no upload wait', d: 'A 100 MB PDF over a typical upload link takes tens of seconds just to reach the server, then more time to process and download. Locally, the bottleneck is your CPU — and there is no round-trip at all.' },
			{ t: 'Works when the internet doesn\'t', d: 'Poke is an installable PWA. Load it once and it keeps working in airplane mode or on a flaky connection — where cloud tools simply stop.' },
			{ t: 'No meter, no lock-in', d: 'There is no server cost per conversion to recoup, so there is no reason to cap you at five files a day. No account means nothing to cancel.' }
		] as c}
			<div class="surface p-5">
				<p class="font-bold">{c.t}</p>
				<p class="muted mt-1.5 text-sm leading-relaxed">{c.d}</p>
			</div>
		{/each}
	</div>

	<h2 class="mt-12 text-2xl font-bold">Honest trade-offs</h2>
	<p class="muted mt-3 text-sm leading-relaxed">Poke is not magic. Running in the browser has real limits: very large video files depend on your device's memory and CPU (and video re-encoding runs at roughly real time); some exotic formats a cloud service supports with a dedicated transcoder may not decode in your browser; and features like cloud storage sync are out of scope by design. For the common 95% — merging PDFs, compressing images, converting HEIC, formatting data — local processing is faster, more private, and free.</p>

	<div class="mt-12 flex flex-wrap gap-3">
		<a href="/" class="btn btn-primary"><Icon name="upload" size={16} /> Try Poke — drop a file</a>
		<a href="/tools" class="btn btn-secondary">Browse all {toolCount} tools</a>
	</div>
</div>

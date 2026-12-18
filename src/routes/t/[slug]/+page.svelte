<script lang="ts">
	import ToolRunner from '$lib/components/ToolRunner.svelte';
	import ToolCard from '$lib/components/ToolCard.svelte';
	import Icon from '$lib/components/Icon.svelte';
	import Seo from '$lib/components/Seo.svelte';
	import { catOf, metaOf, TOOLS, CATS, type ToolIndexEntry } from '$lib/meta';
	import { prefs } from '$lib/stores/prefs.svelte';
	import { SITE, absUrl, publisherNode } from '$lib/site';
	import { onMount } from 'svelte';

	const ALL = TOOLS;
	const PASTELS = ['pastel-lilac', 'pastel-mint', 'pastel-butter', 'pastel-blush', 'pastel-sky', 'pastel-peach'];

	let { data } = $props();
	const meta = $derived(data.meta);
	const cat = $derived(catOf(meta.category));
	const catIndex = $derived(Math.max(0, CATS.findIndex((c) => c.id === meta.category)));
	const catPastel = $derived(PASTELS[catIndex % PASTELS.length]);
	const fav = $derived(prefs.favorites.includes(meta.slug));
	const inPipe = $derived(prefs.inPipeline.includes(meta.slug));
	const pipeSteps = $derived(prefs.inPipeline.map((s) => metaOf(s)).filter((t): t is ToolIndexEntry => !!t));
	const pipeIdx = $derived(prefs.inPipeline.indexOf(meta.slug));
	const nextStep = $derived(pipeIdx >= 0 ? metaOf(prefs.inPipeline[pipeIdx + 1] ?? '') : undefined);

	onMount(() => {
		prefs.init();
		prefs.visit(meta.slug);
	});

	function goNextStep() {
		if (nextStep) location.href = `/t/${nextStep.slug}`;
	}
	const related = $derived((meta.related ?? []).map((s) => metaOf(s)).filter((t): t is ToolIndexEntry => Boolean(t)));
	const sameCategory = $derived(TOOLS.filter((t) => t.category === meta.category && t.slug !== meta.slug).slice(0, 8));
	const steps = $derived(
		meta.steps ??
			(meta.live
				? ['Type what you want to look up — only that text leaves your browser.', 'Poke asks the free public API directly from your browser.', 'Read the answer, copy it or download it.']
				: (meta.input?.mode ?? 'file') === 'text'
					? ['Paste or type your text, or drop a file to read it.', 'Poke processes it locally in your browser — nothing is uploaded.', 'Copy or download the result.']
					: ['Drop your file — it stays on your device.', 'Poke processes it locally in your browser.', 'Download the result. Nothing was uploaded.'])
	);
	const toolCount = ALL.length;
	const seoTitle = $derived(meta.seoTitle || `${meta.name} — Free, No Upload, No Signup | Poke`);
	const seoDescription = $derived(meta.seoDescription || meta.description);
	const ogImage = $derived(`/og/tools/${meta.slug}.png`);
	const canonicalUrl = $derived(absUrl(`/t/${meta.slug}`));
	const faqs = $derived(meta.faq ?? []);

	const jsonLd = $derived([
		{
			'@context': 'https://schema.org',
			'@type': 'SoftwareApplication',
			'@id': `${canonicalUrl}#app`,
			name: meta.name,
			url: canonicalUrl,
			description: meta.description,
			applicationCategory: 'UtilityApplication',
			applicationSubCategory: cat.name,
			operatingSystem: 'Any (web browser)',
			browserRequirements: 'Requires a modern browser with JavaScript and WebAssembly',
			isAccessibleForFree: true,
			inLanguage: 'en',
			image: absUrl(ogImage),
			screenshot: absUrl(ogImage),
			offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD', availability: 'https://schema.org/InStock' },
			featureList: meta.keywords,
			author: { '@type': 'Person', name: SITE.author.name, url: SITE.author.url },
			publisher: publisherNode(),
			isPartOf: { '@type': 'WebSite', name: SITE.name, url: `${SITE.url}/` },
			mainEntityOfPage: canonicalUrl,
			...(meta.live ? { permissions: 'Sends only the words you type to a free public API' } : { permissions: 'Runs entirely in your browser; no file upload' })
		},
		{
			'@context': 'https://schema.org',
			'@type': 'FAQPage',
			mainEntity: faqs.map((f) => ({ '@type': 'Question', name: f.q, acceptedAnswer: { '@type': 'Answer', text: f.a } }))
		},
		{
			'@context': 'https://schema.org',
			'@type': 'HowTo',
			name: `How to use ${meta.name}`,
			description: `Use ${meta.name} in your browser — ${meta.live ? 'only the words you type leave your device.' : 'nothing is uploaded.'}`,
			totalTime: 'PT10S',
			step: steps.map((s, i) => ({ '@type': 'HowToStep', position: i + 1, text: s }))
		},
		{
			'@context': 'https://schema.org',
			'@type': 'BreadcrumbList',
			itemListElement: [
				{ '@type': 'ListItem', position: 1, name: 'Poke', item: `${SITE.url}/` },
				{ '@type': 'ListItem', position: 2, name: cat.name, item: absUrl(`/tools/${cat.id}`) },
				{ '@type': 'ListItem', position: 3, name: meta.name, item: canonicalUrl }
			]
		}
	]);
</script>

<Seo title={seoTitle} description={seoDescription} path={`/t/${meta.slug}`} image={ogImage} {jsonLd} />

<!-- Breadcrumb -->
<nav class="mx-auto max-w-4xl px-4 pt-7 text-xs font-semibold muted sm:px-6" aria-label="Breadcrumb">
	<ol class="flex flex-wrap items-center gap-1.5">
		<li><a href="/" class="hover:underline">Poke</a></li>
		<li aria-hidden="true" class="opacity-50">/</li>
		<li><a href="/tools/{cat.id}" class="hover:underline">{cat.name}</a></li>
		<li aria-hidden="true" class="opacity-50">/</li>
		<li class="font-medium" style="color: var(--text)">{meta.name}</li>
	</ol>
</nav>

<article class="mx-auto max-w-4xl px-4 pb-8 sm:px-6">
	<!-- Header -->
	<header class="pb-6 pt-5">
		<div class="flex items-start gap-4">
			<span class="tile-ink grid h-16 w-16 shrink-0 place-items-center {catPastel} sm:h-[72px] sm:w-[72px]" style="border-radius: 22px; color: var(--ink)"><Icon name={cat.icon} size={30} /></span>
			<div class="min-w-0">
				<p class="eyebrow mb-1.5 flex items-center gap-1.5"><Icon name={cat.icon} size={11} /> {cat.name}</p>
				<h1 class="text-balance text-[2.25rem] leading-[1.04] tracking-tight sm:text-[3.25rem]" style="color: var(--ink)">{meta.name}</h1>
				<p class="mt-2.5 text-pretty text-base leading-relaxed muted sm:text-lg">{meta.tagline}</p>
			</div>
		</div>
		<div class="mt-5 flex flex-wrap items-center gap-2">
			{#if meta.live}
				<span class="chip" style="background: var(--accent-soft); border-color: color-mix(in srgb, var(--accent) 28%, var(--border)); color: var(--accent-strong)"><Icon name="globe" size={12} /> Live lookup — free public API, no key</span>
				<span class="chip"><Icon name="heart" size={12} /> Free forever</span>
				<span class="chip"><Icon name="zap" size={12} /> Only what you type is sent</span>
				<span class="chip"><Icon name="info" size={12} /> Needs internet</span>
			{:else}
				<span class="chip" style="background: var(--accent-soft); border-color: color-mix(in srgb, var(--accent) 28%, var(--border)); color: var(--accent-strong)"><Icon name="lock" size={12} /> 100% local — no upload</span>
				<span class="chip"><Icon name="heart" size={12} /> Free forever</span>
				<span class="chip"><Icon name="zap" size={12} /> No signup</span>
				<span class="chip"><Icon name="wifi-off" size={12} /> Works offline</span>
			{/if}
			<button
				onclick={() => prefs.toggleFavorite(meta.slug)}
				class="chip chip-btn cursor-pointer"
				class:chip-active={fav}
				aria-pressed={fav}
				aria-label={fav ? 'Remove from favourites' : 'Add to favourites'}
			>
				<Icon name="favorite" size={12} strokeWidth={fav ? 3 : 2} /> {fav ? 'Favourited' : 'Favourite'}
			</button>
			<button
				onclick={() => (inPipe ? prefs.removeFromPipeline(meta.slug) : prefs.addToPipeline(meta.slug))}
				class="chip chip-btn cursor-pointer"
				class:chip-active={inPipe}
				aria-pressed={inPipe}
				aria-label={inPipe ? 'Remove from pipeline' : 'Add to pipeline'}
			>
				<Icon name="layers" size={12} /> {inPipe ? `In pipeline · step ${pipeIdx + 1}` : 'Add to pipeline'}
			</button>
		</div>

		{#if inPipe && pipeSteps.length > 1}
			<div class="mt-4 flex flex-wrap items-center gap-2 rounded-[20px] border px-4 py-3" style="border-color: color-mix(in srgb, var(--accent) 20%, var(--border)); background: color-mix(in srgb, var(--accent-soft) 55%, var(--surface)); box-shadow: var(--shadow-xs)">
				<Icon name="layers" size={15} style="color: var(--accent-strong)" />
				<span class="text-xs font-bold" style="color: var(--ink)">Pipeline step {pipeIdx + 1} of {pipeSteps.length}:</span>
				<span class="flex flex-wrap items-center gap-1">
					{#each pipeSteps as st, i}
						{#if i > 0}<span class="muted text-[10px]">→</span>{/if}
						{#if st.slug === meta.slug}
							<span class="rounded-full px-2.5 py-0.5 text-[11px] font-bold text-white" style="background: var(--accent)">{st.name}</span>
						{:else}
							<a href="/t/{st.slug}" class="rounded-full border px-2.5 py-0.5 text-[11px] font-semibold transition-colors hover:border-[color:var(--accent)]" style="border-color: var(--border); background: var(--surface); color: var(--text)">{st.name}</a>
						{/if}
					{/each}
				</span>
				{#if nextStep}
					<button onclick={goNextStep} class="btn btn-cyan ml-auto !min-h-8 !px-3.5 !text-xs">Next: {nextStep.name} <Icon name="arrow-right" size={12} /></button>
				{/if}
			</div>
		{/if}

		{#if meta.live}
			<div class="mt-4 flex items-start gap-2.5 rounded-[20px] border px-4 py-3 text-xs" style="border-color: var(--border); background: var(--surface); box-shadow: var(--shadow-xs)">
				<Icon name="globe" size={15} class="mt-0.5 shrink-0" style="color: var(--accent-strong)" />
				<span class="muted leading-relaxed"><strong style="color: var(--ink)">Live lookup:</strong> this tool asks a free, no-key public API for fresh data — only the words you type leave your browser, and the reply comes straight back here. The source is named in the result. Nothing is stored on any Poke server because there is no Poke server. Offline? It tells you clearly instead of failing silently. Every other Poke tool stays 100% local.</span>
			</div>
		{/if}
	</header>

	<!-- THE TOOL -->
	<ToolRunner {meta} />

	<!-- Direct answer (AEO) -->
	<section class="prose-poke mt-14 max-w-none">
		<div class="rounded-[24px] border p-5 sm:p-6" style="border-color: color-mix(in srgb, var(--accent) 20%, var(--border)); background: color-mix(in srgb, var(--accent-soft) 45%, var(--surface))">
			<p class="eyebrow !text-[10px]">The short answer</p>
			<h2 class="!mt-2 !mb-1.5 !text-[1.55rem] sm:!text-[1.8rem]">What is {meta.name}?</h2>
			<p class="!m-0 text-[15px] leading-relaxed" style="color: var(--ink)">{meta.answer}</p>
		</div>

		<h2>How it works</h2>
		<ol class="ml-5 list-decimal space-y-1.5">
			{#each steps as s}<li>{s}</li>{/each}
		</ol>

		{#if faqs.length}
			<h2>Frequently asked questions</h2>
			<div class="surface mt-2 divide-y px-5 sm:px-6" style="border-color: var(--border)">
				{#each faqs as f}
					<details class="group py-4">
						<summary class="flex cursor-pointer list-none items-center justify-between gap-3 text-[15px] font-semibold" style="color: var(--ink)">
							{f.q}
							<Icon name="chevron-down" size={16} class="muted shrink-0 transition-transform group-open:rotate-180" />
						</summary>
						<p class="muted mt-2 text-sm leading-relaxed">{f.a}</p>
					</details>
				{/each}
			</div>
		{/if}
	</section>
</article>

<!-- Related tools -->
<section class="mx-auto max-w-4xl px-4 pb-6 sm:px-6">
	{#if related.length}
		<div class="mb-4 flex items-end justify-between gap-3">
			<h2 class="text-2xl tracking-tight" style="color: var(--ink)">Related tools</h2>
			<a href="/tools" class="text-xs font-bold hover:underline" style="color: var(--accent-strong)">All {toolCount} tools <span aria-hidden="true">→</span></a>
		</div>
		<div class="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
			{#each related as t (t.slug)}
				<ToolCard tool={t} compact />
			{/each}
		</div>
	{/if}
	<div class="mb-4 mt-10 flex items-end justify-between gap-3">
		<h2 class="text-2xl tracking-tight" style="color: var(--ink)">More {cat.name} tools</h2>
		<a href="/tools/{cat.id}" class="text-xs font-bold hover:underline" style="color: var(--accent-strong)">{cat.name} hub <span aria-hidden="true">→</span></a>
	</div>
	<div class="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
		{#each sameCategory as t (t.slug)}
			<ToolCard tool={t} compact />
		{/each}
	</div>
	<div class="mt-8 text-center">
		<a href="/tools" class="btn btn-secondary">Browse all {toolCount} tools <Icon name="arrow-right" size={15} /></a>
	</div>
</section>

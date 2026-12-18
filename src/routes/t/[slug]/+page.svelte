<script lang="ts">
	import ToolRunner from '$lib/components/ToolRunner.svelte';
	import ToolCard from '$lib/components/ToolCard.svelte';
	import Icon from '$lib/components/Icon.svelte';
	import { catOf, metaOf, TOOLS } from '$lib/meta';
	import { prefs } from '$lib/stores/prefs.svelte';
	import { onMount } from 'svelte';
	const ALL = TOOLS;

	let { data } = $props();
	const meta = $derived(data.meta);
	const cat = $derived(catOf(meta.category));
	const fav = $derived(prefs.favorites.includes(meta.slug));
	const inPipe = $derived(prefs.inPipeline.includes(meta.slug));
	const pipeSteps = $derived(prefs.inPipeline.map((s) => metaOf(s)).filter((t): t is NonNullable<typeof t> => !!t));
	const pipeIdx = $derived(prefs.inPipeline.indexOf(meta.slug));
	const nextStep = $derived(pipeIdx >= 0 ? metaOf(prefs.inPipeline[pipeIdx + 1] ?? '') : undefined);

	onMount(() => {
		prefs.init();
		prefs.visit(meta.slug);
	});

	function goNextStep() {
		if (nextStep) location.href = `/t/${nextStep.slug}`;
	}
	const related = $derived((meta.related ?? []).map((s) => metaOf(s)).filter(Boolean));
	const sameCategory = $derived(TOOLS.filter((t) => t.category === meta.category && t.slug !== meta.slug).slice(0, 8));
	const steps = $derived(
		meta.steps ??
			(meta.live
				? [`Type what you want to look up — only that text leaves your browser.`, `Poke asks the free public API directly from your browser.`, `Read the answer, copy it or download it.`]
				: (meta.input?.mode ?? 'file') === 'text'
					? [`Paste or type your text, or drop a file to read it.`, `Poke processes it locally in your browser — nothing is uploaded.`, `Copy or download the result.`]
					: [`Drop your file — it stays on your device.`, `Poke processes it locally in your browser.`, `Download the result. Nothing was uploaded.`])
	);
	const toolCount = ALL.length;

	const jsonLd = $derived([
		{
			'@context': 'https://schema.org',
			'@type': 'SoftwareApplication',
			name: `${meta.name} — Poke`,
			applicationCategory: 'UtilityApplication',
			operatingSystem: 'Web',
			offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' },
			description: meta.description,
			featureList: meta.keywords
		},
		{
			'@context': 'https://schema.org',
			'@type': 'FAQPage',
			mainEntity: (meta.faq ?? []).map((f) => ({ '@type': 'Question', name: f.q, acceptedAnswer: { '@type': 'Answer', text: f.a } }))
		},
		{
			'@context': 'https://schema.org',
			'@type': 'HowTo',
			name: `How to use ${meta.name}`,
			step: steps.map((s, i) => ({ '@type': 'HowToStep', position: i + 1, text: s }))
		},
		{
			'@context': 'https://schema.org',
			'@type': 'BreadcrumbList',
			itemListElement: [
				{ '@type': 'ListItem', position: 1, name: 'Poke', item: 'https://usepoke.vercel.app/' },
				{ '@type': 'ListItem', position: 2, name: cat.name, item: `https://usepoke.vercel.app/tools/${cat.id}` },
				{ '@type': 'ListItem', position: 3, name: meta.name, item: `https://usepoke.vercel.app/t/${meta.slug}` }
			]
		}
	]);
</script>

<svelte:head>
	<title>{meta.name} — Free, No Upload, No Signup | Poke</title>
	<meta name="description" content={meta.description} />
	<link rel="canonical" href="https://usepoke.vercel.app/t/{meta.slug}" />
	<meta property="og:title" content="{meta.name} — free, local, no signup | Poke" />
	<meta property="og:description" content={meta.description} />
	<meta property="og:type" content="website" />
	<meta name="twitter:card" content="summary_large_image" />
	{#each jsonLd as ld}
		<script type="application/ld+json">{JSON.stringify(ld)}</script>
	{/each}
</svelte:head>

<!-- Breadcrumb -->
<nav class="mx-auto max-w-4xl px-4 pt-7 text-xs font-semibold muted" aria-label="Breadcrumb">
	<ol class="flex flex-wrap items-center gap-1.5">
		<li><a href="/" class="hover:underline">Poke</a></li>
		<li aria-hidden="true">/</li>
		<li><a href="/tools/{cat.id}" class="hover:underline">{cat.name}</a></li>
		<li aria-hidden="true">/</li>
		<li class="font-medium" style:color="var(--text)">{meta.name}</li>
	</ol>
</nav>

<article class="mx-auto max-w-4xl px-4 pb-8">
	<!-- Header -->
	<header class="pb-6 pt-4">
		<div class="flex items-start gap-4">
			<span class="tile-ink grid h-16 w-16 shrink-0 place-items-center pastel-lilac" style="border-radius: 20px; color: var(--ink)"><Icon name={cat.icon} size={30} /></span>
			<div class="min-w-0">
				<h1 class="text-balance text-3xl font-black leading-[1.05] tracking-tight sm:text-5xl" style="color: var(--ink)">{meta.name}</h1>
				<p class="mt-2.5 text-pretty text-base muted sm:text-lg">{meta.tagline}</p>
			</div>
		</div>
		<div class="mt-4 flex flex-wrap items-center gap-2">
			{#if meta.live}
				<span class="chip" style="background: var(--accent-soft); border-color: var(--accent); color: var(--accent-strong)"><Icon name="globe" size={12} /> Live lookup — free public API, no key</span>
				<span class="chip"><Icon name="heart" size={12} /> Free forever</span>
				<span class="chip"><Icon name="zap" size={12} /> Only what you type is sent</span>
				<span class="chip"><Icon name="info" size={12} /> Needs internet</span>
			{:else}
				<span class="chip" style="background: var(--accent-soft); border-color: var(--accent); color: var(--accent-strong)"><Icon name="lock" size={12} /> 100% local — no upload</span>
				<span class="chip"><Icon name="heart" size={12} /> Free forever</span>
				<span class="chip"><Icon name="zap" size={12} /> No signup</span>
				<span class="chip"><Icon name="wifi-off" size={12} /> Works offline</span>
			{/if}
			<button onclick={() => prefs.toggleFavorite(meta.slug)} class="chip cursor-pointer transition-all hover:-translate-y-0.5 hover:border-[color:var(--ink)]" class:!border-[color:var(--ink)]={fav} class:!bg-[var(--butter)]={fav} aria-pressed={fav} aria-label={fav ? 'Remove from favourites' : 'Add to favourites'}>
				<Icon name="favorite" size={12} strokeWidth={fav ? 3 : 2} /> {fav ? 'Favourited' : 'Favourite'}
			</button>
			<button onclick={() => (inPipe ? prefs.removeFromPipeline(meta.slug) : prefs.addToPipeline(meta.slug))} class="chip cursor-pointer transition-all hover:-translate-y-0.5 hover:border-[color:var(--ink)]" class:!border-[color:var(--ink)]={inPipe} class:!bg-[var(--mint)]={inPipe} aria-pressed={inPipe} aria-label={inPipe ? 'Remove from pipeline' : 'Add to pipeline'}>
				<Icon name="layers" size={12} /> {inPipe ? `In pipeline · step ${pipeIdx + 1}` : 'Add to pipeline'}
			</button>
		</div>

		{#if inPipe && pipeSteps.length > 1}
			<div class="mt-4 flex flex-wrap items-center gap-2 rounded-2xl border-[1.5px] px-4 py-3" style="border-color: var(--ink); background: var(--surface); box-shadow: 2px 3px 0 0 var(--ink)">
				<Icon name="layers" size={15} style="color: var(--pop)" />
				<span class="text-xs font-bold" style="color: var(--ink)">Pipeline step {pipeIdx + 1} of {pipeSteps.length}:</span>
				<span class="flex flex-wrap items-center gap-1">
					{#each pipeSteps as st, i}
						{#if i > 0}<span class="muted text-[10px]">→</span>{/if}
						{#if st.slug === meta.slug}
							<span class="rounded-full px-2 py-0.5 text-[11px] font-bold" style="background: var(--ink); color: var(--bg)">{st.name}</span>
						{:else}
							<a href="/t/{st.slug}" class="rounded-full border px-2 py-0.5 text-[11px] font-semibold hover:border-[color:var(--ink)]" style="border-color: var(--border)">{st.name}</a>
						{/if}
					{/each}
				</span>
				{#if nextStep}
					<button onclick={goNextStep} class="btn btn-cyan ml-auto !min-h-8 !px-3.5 !text-xs">Next: {nextStep.name} <Icon name="arrow-right" size={12} /></button>
				{/if}
			</div>
		{/if}

		{#if meta.live}
			<div class="mt-4 flex items-start gap-2.5 rounded-2xl border-[1.5px] px-4 py-3 text-xs" style="border-color: var(--border); background: var(--surface)">
				<Icon name="globe" size={15} class="mt-0.5 shrink-0" style="color: var(--accent-strong)" />
				<span class="muted"><strong style="color: var(--ink)">Live lookup:</strong> this tool asks a free, no-key public API for fresh data — only the words you type leave your browser, and the reply comes straight back here. The source is named in the result. Nothing is stored on any Poke server because there is no Poke server. Offline? It tells you clearly instead of failing silently. Every other Poke tool stays 100% local.</span>
			</div>
		{/if}
	</header>

	<!-- THE TOOL -->
	<ToolRunner {meta} />

	<!-- Direct answer (AEO) -->
	<section class="prose-poke mt-12 max-w-none">
		<h2>What is {meta.name}?</h2>
		<p>{meta.answer}</p>

		<h2>How it works</h2>
		<ol class="ml-5 list-decimal space-y-1.5">
			{#each steps as s}<li>{s}</li>{/each}
		</ol>

		{#if meta.faq?.length}
			<h2>Frequently asked questions</h2>
			<div class="mt-2 divide-y" style:border-color="var(--border)">
				{#each meta.faq as f}
					<details class="group py-3">
						<summary class="flex cursor-pointer list-none items-center justify-between gap-3 text-[15px] font-semibold">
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
<section class="mx-auto max-w-4xl px-4 pb-4">
	{#if related.length}
		<h2 class="mb-4 text-2xl font-bold" style="color: var(--ink)">Related tools</h2>
		<div class="grid grid-cols-1 gap-2 sm:grid-cols-2">
			{#each related as t}
				{#if t}<ToolCard tool={t} compact />{/if}
			{/each}
		</div>
	{/if}
	<h2 class="mb-4 mt-10 text-2xl font-bold" style="color: var(--ink)">More {cat.name} tools</h2>
	<div class="grid grid-cols-1 gap-2 sm:grid-cols-2">
		{#each sameCategory as t (t.slug)}
			<ToolCard tool={t} compact />
		{/each}
	</div>
	<div class="mt-8 text-center">
		<a href="/tools" class="btn btn-secondary">Browse all {toolCount} tools <Icon name="arrow-right" size={15} /></a>
	</div>
</section>

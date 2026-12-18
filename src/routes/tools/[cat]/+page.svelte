<script lang="ts">
	import ToolCard from '$lib/components/ToolCard.svelte';
	import Icon from '$lib/components/Icon.svelte';
	import { CATS, searchTools, TOOLS } from '$lib/meta';

	let { data } = $props();
	const cat = $derived(data.cat);
	const tools = $derived(data.tools);
	let query = $state('');

	const filtered = $derived.by(() => {
		const q = query.trim();
		if (!q) return tools;
		return searchTools(q, TOOLS.length).filter((t) => t.category === cat.id);
	});
</script>

<svelte:head>
	<title>{cat.name} tools — {tools.length} free, local, no-upload tools | Poke</title>
	<meta name="description" content="{tools.length} free {cat.name} tools that run entirely in your browser. {cat.blurb} No uploads, no signup, no limits." />
	<link rel="canonical" href="https://usepoke.vercel.app/tools/{cat.id}" />
	<script type="application/ld+json">{JSON.stringify({
		'@context': 'https://schema.org',
		'@type': 'CollectionPage',
		name: `${cat.name} tools — Poke`,
		description: cat.blurb,
		hasPart: tools.map((t: any) => ({ '@type': 'SoftwareApplication', name: t.name, url: `https://usepoke.vercel.app/t/${t.slug}`, applicationCategory: 'UtilityApplication' }))
	})}</script>
</svelte:head>

<div class="mx-auto max-w-6xl px-4 pb-12 pt-8 sm:px-6 sm:pt-12">
	<nav class="mb-5 text-xs font-semibold muted" aria-label="Breadcrumb">
		<a href="/" class="hover:underline">Poke</a> / <a href="/tools" class="hover:underline">Tools</a> / <span style:color="var(--text)">{cat.name}</span>
	</nav>
	<header class="mb-7 flex items-start gap-4">
		<span class="tile-ink grid h-14 w-14 shrink-0 place-items-center pastel-lilac sm:h-16 sm:w-16" style="border-radius: 18px; color: var(--ink)"><Icon name={cat.icon} size={28} /></span>
		<div class="min-w-0">
			<h1 class="text-4xl font-black tracking-tight sm:text-5xl" style="color: var(--ink)">{cat.name} tools</h1>
			<p class="muted mt-2.5 max-w-2xl text-[15px] sm:text-base">{cat.blurb} All {tools.length} tools run locally — your files never leave your device.</p>
		</div>
	</header>

	{#if tools.length > 6}
		<div class="mb-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
			<div class="relative w-full sm:max-w-sm">
				<Icon name="search" size={16} class="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 muted" />
				<input bind:value={query} class="input !min-h-[42px] !rounded-full !pl-10 !pr-10 !text-sm" placeholder={`Search ${cat.name} tools…`} aria-label={`Search ${cat.name} tools`} autocomplete="off" spellcheck="false" />
				{#if query}
					<button type="button" onclick={() => (query = '')} class="absolute right-2 top-1/2 grid h-8 w-8 -translate-y-1/2 place-items-center rounded-full transition-colors hover:bg-[var(--surface-2)]" aria-label="Clear search"><Icon name="x" size={14} /></button>
				{/if}
			</div>
			<div class="flex items-center gap-2">
				<span class="chip" aria-live="polite">{query.trim() ? `${filtered.length} of ${tools.length} tools` : `${tools.length} tools`}</span>
				<span class="chip"><Icon name="lock" size={12} /> 100% local</span>
			</div>
		</div>
	{/if}

	{#if filtered.length === 0}
		<div class="surface-ink px-6 py-10 text-center">
			<p class="text-lg font-black" style="color: var(--ink)">No {cat.name} tools match “{query.trim()}”</p>
			<p class="muted mt-1 text-sm">Try a different word, or browse every {cat.name} tool.</p>
			<button class="btn btn-primary mt-4 !min-h-10" onclick={() => (query = '')}>Show all {tools.length} {cat.name} tools</button>
		</div>
	{:else}
		<div class="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
			{#each filtered as t (t.slug)}
				<ToolCard tool={t} />
			{/each}
		</div>
	{/if}

	<section class="mt-12">
		<div class="mb-4 flex flex-wrap items-end justify-between gap-2">
			<h2 class="text-2xl font-black" style="color: var(--ink)">Other categories</h2>
			<a href="/tools" class="text-xs font-bold hover:underline" style="color: var(--accent-strong)">All {TOOLS.length} tools <span aria-hidden="true">→</span></a>
		</div>
		<div class="chip-scroll">
			{#each CATS.filter((c) => c.id !== cat.id) as c}
				<a href="/tools/{c.id}" class="chip chip-btn"><Icon name={c.icon} size={13} /> {c.name} <span class="muted">· {TOOLS.filter((t) => t.category === c.id).length}</span></a>
			{/each}
		</div>
	</section>
</div>

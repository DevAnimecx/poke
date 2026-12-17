<script lang="ts">
	import ToolCard from '$lib/components/ToolCard.svelte';
	import Icon from '$lib/components/Icon.svelte';
	import { CATS } from '$lib/meta';

	let { data } = $props();
	const cat = $derived(data.cat);
	const tools = $derived(data.tools);
</script>

<svelte:head>
	<title>{cat.name} tools — {tools.length} free, local, no-upload tools | Poke</title>
	<meta name="description" content="{tools.length} free {cat.name} tools that run entirely in your browser. {cat.blurb} No uploads, no signup, no limits." />
	<link rel="canonical" href="https://poke-nine-omega.vercel.app/tools/{cat.id}" />
	<script type="application/ld+json">{JSON.stringify({
		'@context': 'https://schema.org',
		'@type': 'CollectionPage',
		name: `${cat.name} tools — Poke`,
		description: cat.blurb,
		hasPart: tools.map((t: any) => ({ '@type': 'SoftwareApplication', name: t.name, url: `https://poke-nine-omega.vercel.app/t/${t.slug}`, applicationCategory: 'UtilityApplication' }))
	})}</script>
</svelte:head>

<div class="mx-auto max-w-6xl px-4 pb-10 pt-12">
	<nav class="mb-4 text-xs muted" aria-label="Breadcrumb">
		<a href="/" class="hover:underline">Poke</a> / <a href="/tools" class="hover:underline">Tools</a> / <span style:color="var(--text)">{cat.name}</span>
	</nav>
	<header class="mb-8 flex items-start gap-4">
		<span class="tile-ink grid h-16 w-16 shrink-0 place-items-center pastel-lilac" style="border-radius: 20px; color: var(--ink)"><Icon name={cat.icon} size={30} /></span>
		<div>
			<h1 class="text-4xl font-black tracking-tight sm:text-5xl" style="color: var(--ink)">{cat.name} tools</h1>
			<p class="muted mt-3 max-w-2xl text-base">{cat.blurb} All {tools.length} tools run locally — your files never leave your device.</p>
		</div>
	</header>

	<div class="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
		{#each tools as t (t.slug)}
			<ToolCard tool={t} />
		{/each}
	</div>

	<section class="mt-14">
		<h2 class="mb-4 text-2xl font-bold" style="color: var(--ink)">Other categories</h2>
		<div class="flex flex-wrap gap-2">
			{#each CATS.filter((c) => c.id !== cat.id) as c}
				<a href="/tools/{c.id}" class="chip transition-all hover:-translate-y-0.5 hover:border-[color:var(--ink)]"><Icon name={c.icon} size={13} /> {c.name}</a>
			{/each}
		</div>
	</section>
</div>

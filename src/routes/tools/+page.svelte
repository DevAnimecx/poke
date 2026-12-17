<script lang="ts">
	import ToolCard from '$lib/components/ToolCard.svelte';
	import Icon from '$lib/components/Icon.svelte';
	import { TOOLS, CATS, searchTools } from '$lib/meta';
	import { prefs } from '$lib/stores/prefs.svelte';
	import { page } from '$app/state';
	import { onMount } from 'svelte';

	let query = $state('');
	let activeCat = $state('all');
	let onlyFav = $state(false);

	onMount(() => prefs.init());

	$effect(() => {
		// Pick up ?q= (and a category filter) on the client after hydration.
		const q = page.url.searchParams.get('q') ?? '';
		if (q && !query) query = q;
		const cat = page.url.searchParams.get('cat');
		if (cat && CATS.some((c) => c.id === cat)) activeCat = cat;
		if (page.url.searchParams.get('fav') === '1') onlyFav = true;
	});

	const filtered = $derived.by(() => {
		let list = query.trim() ? searchTools(query, 200) : TOOLS;
		if (activeCat !== 'all') list = list.filter((t) => t.category === activeCat);
		if (onlyFav) list = list.filter((t) => prefs.favorites.includes(t.slug));
		return list;
	});
	const grouped = $derived(
		CATS.map((c) => ({ cat: c, tools: filtered.filter((t) => t.category === c.id) })).filter((g) => g.tools.length > 0)
	);
	const toolCount = TOOLS.length;
</script>

<svelte:head>
	<title>All {toolCount} tools — Free, Local, No Upload | Poke</title>
	<meta name="description" content="Browse all {toolCount} free Poke file tools: PDF, image, video, audio, documents, data, archives, security and utilities. Everything runs in your browser — no uploads, no signup." />
	<link rel="canonical" href="https://poke-nine-omega.vercel.app/tools" />
</svelte:head>

<div class="mx-auto max-w-6xl px-4 pb-10 pt-12">
	<header class="mb-8">
		<h1 class="text-4xl font-black tracking-tight sm:text-5xl" style="color: var(--ink)">All {toolCount} tools</h1>
		<p class="muted mt-3 max-w-2xl text-base">Every tool runs 100% in your browser. No uploads, no accounts, no daily limits, no watermarks. Pick a category or search.</p>
	</header>

	<div class="mb-6 space-y-4">
		<div class="relative max-w-xl">
			<Icon name="search" size={17} class="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 muted" />
			<input bind:value={query} class="input !pl-10" placeholder="Search tools…" aria-label="Search tools" />
		</div>
		<div class="flex flex-wrap gap-1.5" role="tablist" aria-label="Filter by category">
			<button onclick={() => (activeCat = 'all')} class="chip transition-colors" class:!bg-[var(--ink)]={activeCat === 'all'} class:!text-[color:var(--bg)]={activeCat === 'all'} class:!border-[color:var(--ink)]={activeCat === 'all'}>All · {toolCount}</button>
			<button onclick={() => (onlyFav = !onlyFav)} class="chip transition-colors" class:!bg-[var(--butter)]={onlyFav} class:!border-[color:var(--ink)]={onlyFav} aria-pressed={onlyFav} aria-label="Show favourites only"><Icon name="favorite" size={12} /> Favourites{prefs.favorites.length ? ` · ${prefs.favorites.length}` : ''}</button>
			{#each CATS as c}
				<button onclick={() => (activeCat = c.id)} class="chip transition-colors" class:!bg-[var(--ink)]={activeCat === c.id} class:!text-[color:var(--bg)]={activeCat === c.id} class:!border-[color:var(--ink)]={activeCat === c.id} aria-label="Show {c.name} tools">
					<Icon name={c.icon} size={13} /> {c.name} · {TOOLS.filter((t) => t.category === c.id).length}
				</button>
			{/each}
		</div>
	</div>

	{#if filtered.length === 0}
		<p class="muted py-12 text-center">{onlyFav && !query.trim() ? 'No favourites yet — tap the ★ Favourite chip on any tool page.' : `No tools match “${query}”. Try a different search.`}</p>
	{/if}

	{#each grouped as g (g.cat.id)}
		<section class="mb-10">
			<div class="mb-3 flex items-center gap-2.5">
				<span class="tile-ink grid h-8 w-8 place-items-center pastel-lilac" style="color: var(--ink); border-radius: 10px"><Icon name={g.cat.icon} size={15} /></span>
				<h2 class="text-2xl font-bold" style="color: var(--ink)">{g.cat.name}</h2>
				<span class="chip">{g.tools.length}</span>
				<a href="/tools/{g.cat.id}" class="ml-auto text-xs font-bold hover:underline" style="color: var(--accent-strong)">Category page →</a>
			</div>
			<div class="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
				{#each g.tools as t (t.slug)}
					<ToolCard tool={t} />
				{/each}
			</div>
		</section>
	{/each}
</div>

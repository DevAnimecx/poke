<script lang="ts">
	import ToolCard from '$lib/components/ToolCard.svelte';
	import Icon from '$lib/components/Icon.svelte';
	import Seo from '$lib/components/Seo.svelte';
	import { TOOLS, CATS, searchTools } from '$lib/meta';
	import { prefs } from '$lib/stores/prefs.svelte';
	import { SITE, absUrl, publisherNode } from '$lib/site';
	import { afterNavigate } from '$app/navigation';
	import { onMount } from 'svelte';

	let query = $state('');
	let activeCat = $state('all');
	let onlyFav = $state(false);
	let expanded = $state<Record<string, boolean>>({});
	let wide = $state(true);
	let ready = $state(false);

	function applyUrl() {
		const sp = new URLSearchParams(location.search);
		const q = sp.get('q') ?? '';
		query = q;
		const cat = sp.get('cat');
		activeCat = cat && CATS.some((c) => c.id === cat) ? cat : 'all';
		onlyFav = sp.get('fav') === '1';
		expanded = {};
	}

	onMount(() => {
		prefs.init();
		applyUrl();
		const mq = window.matchMedia('(min-width: 640px)');
		wide = mq.matches;
		const onChange = (e: MediaQueryListEvent) => (wide = e.matches);
		mq.addEventListener('change', onChange);
		ready = true;
		return () => mq.removeEventListener('change', onChange);
	});

	afterNavigate(() => {
		applyUrl();
	});

	// Keep filters shareable in the URL without adding history entries on every keystroke.
	$effect(() => {
		if (!ready) return;
		const sp = new URLSearchParams();
		const q = query.trim();
		if (q) sp.set('q', q);
		if (activeCat !== 'all') sp.set('cat', activeCat);
		if (onlyFav) sp.set('fav', '1');
		const qs = sp.toString();
		history.replaceState(history.state, '', qs ? `/tools?${qs}` : '/tools');
	});

	const searching = $derived(!!query.trim());
	const results = $derived.by(() => {
		let list = searching ? searchTools(query, TOOLS.length) : TOOLS;
		if (activeCat !== 'all') list = list.filter((t) => t.category === activeCat);
		if (onlyFav) list = list.filter((t) => prefs.favorites.includes(t.slug));
		return list;
	});
	const resultCount = $derived(results.length);
	const isFiltered = $derived(searching || activeCat !== 'all' || onlyFav);

	const grouped = $derived.by(() => {
		if (searching) return [];
		return CATS.map((c) => ({ cat: c, tools: results.filter((t) => t.category === c.id) })).filter((g) => g.tools.length > 0);
	});

	const PAGE_ALL = $derived(wide ? 6 : 2);
	const PAGE_FILTERED = 24;
	const FLAT_LIMIT = 24;

	function limitFor(key: string) {
		if (expanded[key]) return Infinity;
		if (!searching && !onlyFav && activeCat === 'all') return PAGE_ALL;
		return PAGE_FILTERED;
	}

	function toggle(key: string) {
		expanded = { ...expanded, [key]: !expanded[key] };
	}

	function setCat(id: string) {
		activeCat = id;
		expanded = {};
	}

	function toggleFav() {
		onlyFav = !onlyFav;
		expanded = {};
	}

	function setQuery(q: string) {
		query = q;
		expanded = {};
	}

	function clearAll() {
		query = '';
		activeCat = 'all';
		onlyFav = false;
		expanded = {};
	}

	const flat = $derived(searching ? results.slice(0, expanded.__flat ? Infinity : FLAT_LIMIT) : []);
	const toolCount = TOOLS.length;
	const activeCatMeta = $derived(activeCat !== 'all' ? CATS.find((c) => c.id === activeCat) : undefined);
	const matchLabel = $derived.by(() => {
		if (searching) return `${resultCount} match${resultCount === 1 ? '' : 'es'} for “${query.trim()}”`;
		if (activeCat !== 'all') return `${resultCount} tool${resultCount === 1 ? '' : 's'} in ${activeCatMeta?.name ?? activeCat}`;
		if (onlyFav) return `${resultCount} favourite${resultCount === 1 ? '' : 's'}`;
		return `${toolCount} tools across ${CATS.length} categories`;
	});
	const SUGGESTIONS = ['compress pdf', 'resize image', 'json', 'qr code', 'merge video'];

	const title = `All ${toolCount} tools — Free, Local, No Upload | Poke`;
	const description = `Browse all ${toolCount} free Poke tools — PDF, image, video, audio, document, data, archive and security utilities that run in your browser. No uploads, no signup.`;
	const jsonLd = [
		{
			'@context': 'https://schema.org',
			'@type': 'CollectionPage',
			'@id': absUrl('/tools#page'),
			name: `All ${toolCount} tools — Poke`,
			description,
			url: absUrl('/tools'),
			inLanguage: 'en',
			isPartOf: { '@type': 'WebSite', name: SITE.name, url: `${SITE.url}/` },
			publisher: publisherNode(),
			mainEntity: {
				'@type': 'ItemList',
				name: `All ${toolCount} Poke tools`,
				numberOfItems: toolCount,
				itemListOrder: 'https://schema.org/ItemListUnordered',
				itemListElement: TOOLS.map((t, i) => ({
					'@type': 'ListItem',
					position: i + 1,
					url: absUrl(`/t/${t.slug}`),
					name: t.name
				}))
			}
		},
		{
			'@context': 'https://schema.org',
			'@type': 'BreadcrumbList',
			itemListElement: [
				{ '@type': 'ListItem', position: 1, name: 'Poke', item: `${SITE.url}/` },
				{ '@type': 'ListItem', position: 2, name: 'All tools', item: absUrl('/tools') }
			]
		}
	];
</script>

<Seo {title} {description} path="/tools" {jsonLd} />

<div class="mx-auto max-w-6xl px-4 pb-12 pt-8 sm:px-6 sm:pt-12">
	<header class="mb-6">
		<div class="flex flex-wrap items-end justify-between gap-4">
			<div>
				<p class="eyebrow mb-2 flex items-center gap-2">
					<Icon name="grid" size={13} /> Tool directory
				</p>
				<h1 class="text-balance text-[2.35rem] leading-[1.04] tracking-tight sm:text-[3.25rem]" style="color: var(--ink)">All {toolCount} tools</h1>
				<p class="muted mt-3 max-w-2xl text-[15px] leading-relaxed sm:text-base">Every tool runs 100% in your browser. No uploads, no accounts, no daily limits, no watermarks. Pick a category or search.</p>
			</div>
			<div class="hidden items-center gap-2 md:flex">
				<span class="chip"><Icon name="lock" size={12} /> 0 uploads</span>
				<span class="chip"><Icon name="wifi-off" size={12} /> Works offline</span>
			</div>
		</div>
	</header>

	<!-- Sticky search + category filters -->
	<div class="sticky top-[71px] z-30 -mx-4 mb-6 border-y px-4 py-3 sm:-mx-6 sm:px-6" style="background: color-mix(in srgb, var(--bg) 93%, transparent); backdrop-filter: blur(12px); border-color: var(--border)">
		<div class="flex items-center gap-3">
			<div class="relative min-w-0 flex-1 sm:max-w-xl">
				<Icon name="search" size={17} class="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 muted" />
				<input
					bind:value={query}
					oninput={() => (expanded = {})}
					class="input !min-h-[44px] !rounded-full !pl-10 !pr-10"
					placeholder={`Search ${toolCount} tools — try “compress pdf”…`}
					aria-label="Search tools"
					autocomplete="off"
					spellcheck="false"
				/>
				{#if query}
					<button type="button" onclick={() => setQuery('')} class="absolute right-2 top-1/2 grid h-8 w-8 -translate-y-1/2 place-items-center rounded-full transition-colors hover:bg-[var(--surface-2)]" aria-label="Clear search"><Icon name="x" size={14} /></button>
				{/if}
			</div>
			<span class="chip ml-auto hidden shrink-0 !bg-[var(--surface)] sm:inline-flex" aria-live="polite">
				{#if isFiltered}<Icon name="sparkles" size={12} style="color: var(--pop)" />{/if}
				{resultCount} of {toolCount} tools
			</span>
		</div>
		<div class="chip-scroll mt-2.5" role="group" aria-label="Filter by category">
			<button onclick={() => setCat('all')} class="chip chip-btn" class:chip-active={activeCat === 'all'} aria-pressed={activeCat === 'all'}>All · {toolCount}</button>
			<button onclick={toggleFav} class="chip chip-btn" class:!bg-[var(--butter)]={onlyFav} class:!border-[color:var(--accent)]={onlyFav} aria-pressed={onlyFav} aria-label="Show favourites only"><Icon name="favorite" size={12} /> Favourites{prefs.favorites.length ? ` · ${prefs.favorites.length}` : ''}</button>
			{#each CATS as c}
				<button onclick={() => setCat(c.id)} class="chip chip-btn" class:chip-active={activeCat === c.id} aria-pressed={activeCat === c.id} aria-label="Show {c.name} tools">
					<Icon name={c.icon} size={13} /> {c.name} · {TOOLS.filter((t) => t.category === c.id).length}
				</button>
			{/each}
		</div>
	</div>

	{#if isFiltered}
		<div class="mb-5 flex flex-wrap items-center gap-2">
			<span class="text-xs font-bold uppercase tracking-wider muted">{matchLabel}</span>
			{#if searching}<span class="chip !bg-[var(--surface)] !text-[11px]"><Icon name="search" size={11} /> “{query.trim()}”</span>{/if}
			{#if activeCatMeta}<span class="chip !bg-[var(--surface)] !text-[11px]"><Icon name={activeCatMeta.icon} size={11} /> {activeCatMeta.name}</span>{/if}
			{#if onlyFav}<span class="chip !bg-[var(--butter)] !text-[11px]"><Icon name="favorite" size={11} /> Favourites</span>{/if}
			<button onclick={clearAll} class="ml-auto inline-flex items-center gap-1 text-xs font-bold hover:underline" style="color: var(--accent-strong)"><Icon name="x" size={12} /> Clear filters</button>
		</div>
	{/if}

	{#if resultCount === 0}
		<div class="surface-ink mx-auto max-w-xl px-6 py-12 text-center">
			<span class="tile-ink mx-auto grid h-14 w-14 place-items-center pastel-lilac" style="border-radius: 18px; color: var(--ink)">
				<Icon name={onlyFav && !searching ? 'favorite' : 'search'} size={24} />
			</span>
			{#if onlyFav && !searching}
				<h2 class="mt-4 text-2xl tracking-tight" style="color: var(--ink)">{prefs.favorites.length ? 'No favourites match these filters' : 'No favourites yet'}</h2>
				<p class="muted mx-auto mt-1.5 max-w-md text-sm">{prefs.favorites.length ? 'Try another category or clear the filters.' : 'Tap the Favourite chip on any tool page and it will show up here for one-tap access.'}</p>
				<div class="mt-5 flex flex-wrap justify-center gap-2">
					{#if prefs.favorites.length}<button class="btn btn-primary !min-h-10" onclick={() => setCat('all')}>Show all favourites</button>{/if}
					<a href="/tools/pdf" class="btn btn-secondary !min-h-10">Browse PDF tools <Icon name="arrow-right" size={14} /></a>
				</div>
			{:else}
				<h2 class="mt-4 text-2xl tracking-tight" style="color: var(--ink)">No tools match “{query.trim() || matchLabel}”</h2>
				<p class="muted mx-auto mt-1.5 max-w-md text-sm">Try a simpler phrase, or start from one of these popular searches.</p>
				<div class="mt-4 flex flex-wrap justify-center gap-2">
					{#each SUGGESTIONS as s}
						<button class="chip chip-btn" onclick={() => { setQuery(s); if (onlyFav) onlyFav = false; }}><Icon name="search" size={11} /> {s}</button>
					{/each}
				</div>
				<button class="btn btn-primary mt-6 !min-h-10" onclick={clearAll}><Icon name="refresh" size={14} /> Browse all {toolCount} tools</button>
			{/if}
		</div>
	{:else if searching}
		<section aria-label="Search results" aria-live="polite">
			<div class="mb-4 flex flex-wrap items-baseline gap-2">
				<h2 class="text-2xl tracking-tight" style="color: var(--ink)">Results for “{query.trim()}”</h2>
				<span class="chip">{resultCount} tool{resultCount === 1 ? '' : 's'}</span>
			</div>
			<div class="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
				{#each flat as t (t.slug)}
					<ToolCard tool={t} showCategory />
				{/each}
			</div>
			{#if resultCount > FLAT_LIMIT}
				<div class="mt-5 flex justify-center">
					<button class="btn btn-secondary !min-h-10" onclick={() => toggle('__flat')} aria-expanded={!!expanded.__flat}>
						<Icon name={expanded.__flat ? 'chevron-up' : 'chevron-down'} size={14} />
						{expanded.__flat ? 'Show fewer results' : `Show all ${resultCount} results`}
					</button>
				</div>
			{/if}
		</section>
	{:else}
		{#each grouped as g (g.cat.id)}
			{@const limit = limitFor(g.cat.id)}
			{@const shown = g.tools.slice(0, limit)}
			{@const hidden = g.tools.length - shown.length}
			{@const baseLimit = !onlyFav && activeCat === 'all' ? PAGE_ALL : PAGE_FILTERED}
			<section class="mb-9" aria-labelledby="cat-{g.cat.id}">
				<div class="mb-3 flex items-center gap-2.5">
					<span class="tile-ink grid h-9 w-9 place-items-center pastel-lilac" style="color: var(--ink); border-radius: 11px"><Icon name={g.cat.icon} size={16} /></span>
					<h2 id="cat-{g.cat.id}" class="text-xl tracking-tight sm:text-2xl" style="color: var(--ink)">{g.cat.name}</h2>
					<span class="chip">{g.tools.length}</span>
					<a href="/tools/{g.cat.id}" class="ml-auto text-xs font-bold hover:underline" style="color: var(--accent-strong)">Category page <span aria-hidden="true">→</span></a>
				</div>
				<div class="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
					{#each shown as t (t.slug)}
						<ToolCard tool={t} />
					{/each}
				</div>
				{#if hidden > 0 || (expanded[g.cat.id] && g.tools.length > baseLimit)}
					<div class="mt-3 flex flex-wrap items-center gap-2">
						{#if hidden > 0}
							<button class="btn btn-secondary !min-h-9 !px-4 !text-xs" onclick={() => toggle(g.cat.id)} aria-expanded={false}>
								Show all {g.tools.length} {g.cat.name} tools <Icon name="chevron-down" size={13} />
							</button>
						{:else}
							<button class="btn btn-ghost !min-h-9 !px-3 !text-xs" onclick={() => toggle(g.cat.id)} aria-expanded={true}>
								Show fewer <Icon name="chevron-up" size={13} />
							</button>
						{/if}
					</div>
				{/if}
			</section>
		{/each}
	{/if}
</div>

<script lang="ts">
	import ToolCard from '$lib/components/ToolCard.svelte';
	import Icon from '$lib/components/Icon.svelte';
	import Seo from '$lib/components/Seo.svelte';
	import { CATS, searchTools, TOOLS } from '$lib/meta';
	import { SITE, absUrl, publisherNode } from '$lib/site';

	let { data } = $props();
	const cat = $derived(data.cat);
	const tools = $derived(data.tools);
	let query = $state('');

	const filtered = $derived.by(() => {
		const q = query.trim();
		if (!q) return tools;
		return searchTools(q, TOOLS.length).filter((t) => t.category === cat.id);
	});

	const faqs = $derived(cat.faqs ?? []);
	const catIndex = $derived(Math.max(0, CATS.findIndex((c) => c.id === cat.id)));
	const pastel = $derived(['pastel-lilac', 'pastel-mint', 'pastel-butter', 'pastel-blush', 'pastel-sky', 'pastel-peach'][catIndex % 6]);

	const title = $derived(`${cat.name} tools — ${tools.length} free, local, no-upload tools | Poke`);
	const description = $derived(`${tools.length} free ${cat.name} tools that run entirely in your browser. ${cat.blurb} No uploads, no signup, no limits.`);
	const canonical = $derived(absUrl(`/tools/${cat.id}`));
	const ogImage = $derived(`/og/categories/${cat.id}.png`);

	const jsonLd = $derived([
		{
			'@context': 'https://schema.org',
			'@type': 'CollectionPage',
			'@id': `${canonical}#page`,
			name: `${cat.name} tools — Poke`,
			description,
			url: canonical,
			inLanguage: 'en',
			isPartOf: { '@type': 'WebSite', name: SITE.name, url: `${SITE.url}/` },
			publisher: publisherNode(),
			mainEntity: {
				'@type': 'ItemList',
				name: `${cat.name} tools`,
				numberOfItems: tools.length,
				itemListOrder: 'https://schema.org/ItemListUnordered',
				itemListElement: tools.map((t, i) => ({
					'@type': 'ListItem',
					position: i + 1,
					url: absUrl(`/t/${t.slug}`),
					name: t.name
				}))
			}
		},
		...(faqs.length
			? [
					{
						'@context': 'https://schema.org',
						'@type': 'FAQPage',
						mainEntity: faqs.map((f) => ({ '@type': 'Question', name: f.q, acceptedAnswer: { '@type': 'Answer', text: f.a } }))
					}
				]
			: []),
		{
			'@context': 'https://schema.org',
			'@type': 'BreadcrumbList',
			itemListElement: [
				{ '@type': 'ListItem', position: 1, name: 'Poke', item: `${SITE.url}/` },
				{ '@type': 'ListItem', position: 2, name: 'All tools', item: absUrl('/tools') },
				{ '@type': 'ListItem', position: 3, name: cat.name, item: canonical }
			]
		}
	]);
</script>

<Seo {title} {description} path={`/tools/${cat.id}`} image={ogImage} {jsonLd} />

<div class="mx-auto max-w-6xl px-4 pb-14 pt-8 sm:px-6 sm:pt-12">
	<nav class="mb-6 text-xs font-semibold muted" aria-label="Breadcrumb">
		<ol class="flex flex-wrap items-center gap-1.5">
			<li><a href="/" class="hover:underline">Poke</a></li>
			<li aria-hidden="true" class="opacity-50">/</li>
			<li><a href="/tools" class="hover:underline">All tools</a></li>
			<li aria-hidden="true" class="opacity-50">/</li>
			<li style="color: var(--text)">{cat.name}</li>
		</ol>
	</nav>
	<header class="mb-8 flex flex-col gap-5 sm:flex-row sm:items-start">
		<span class="tile-ink grid h-16 w-16 shrink-0 place-items-center {pastel} sm:h-[72px] sm:w-[72px]" style="border-radius: 22px; color: var(--ink)"><Icon name={cat.icon} size={30} /></span>
		<div class="min-w-0 flex-1">
			<p class="eyebrow mb-1.5">Category · {tools.length} tools</p>
			<h1 class="text-balance text-[2.3rem] leading-[1.04] tracking-tight sm:text-[3.1rem]" style="color: var(--ink)">{cat.name} tools</h1>
			<p class="muted mt-3 max-w-2xl text-pretty text-[15px] leading-relaxed sm:text-base">{cat.blurb} All {tools.length} tools run locally — your files never leave your device.</p>
			{#if cat.intro}
				<p class="mt-2 max-w-2xl text-pretty text-sm leading-relaxed muted">{cat.intro}</p>
			{/if}
			<div class="mt-4 flex flex-wrap items-center gap-2">
				<span class="chip"><Icon name="lock" size={12} /> 0 uploads</span>
				<span class="chip"><Icon name="wifi-off" size={12} /> Works offline</span>
				<span class="chip"><Icon name="zap" size={12} /> Free forever</span>
			</div>
		</div>
	</header>

	{#if tools.length > 6}
		<div class="mb-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
			<div class="relative w-full sm:max-w-sm">
				<Icon name="search" size={16} class="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 muted" />
				<input bind:value={query} class="input !min-h-[44px] !rounded-full !pl-10 !pr-10 !text-sm" placeholder={`Search ${cat.name} tools…`} aria-label={`Search ${cat.name} tools`} autocomplete="off" spellcheck="false" />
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
			<p class="text-lg font-semibold" style="color: var(--ink)">No {cat.name} tools match “{query.trim()}”</p>
			<p class="muted mt-1 text-sm">Try a different word, or browse every {cat.name} tool.</p>
			<button class="btn btn-primary mt-4 !min-h-10" onclick={() => (query = '')}>Show all {tools.length} {cat.name} tools</button>
		</div>
	{:else}
		<div class="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
			{#each filtered as t (t.slug)}
				<ToolCard tool={t} />
			{/each}
		</div>
	{/if}

	{#if faqs.length}
		<section class="mt-14 max-w-3xl">
			<p class="eyebrow">Common questions</p>
			<h2 class="mt-1.5 text-2xl tracking-tight sm:text-3xl" style="color: var(--ink)">{cat.name} tools, answered</h2>
			<div class="surface mt-4 divide-y px-5 sm:px-6" style="border-color: var(--border)">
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
		</section>
	{/if}

	<section class="mt-14">
		<div class="mb-4 flex flex-wrap items-end justify-between gap-2">
			<h2 class="text-2xl tracking-tight" style="color: var(--ink)">Other categories</h2>
			<a href="/tools" class="text-xs font-bold hover:underline" style="color: var(--accent-strong)">All {TOOLS.length} tools <span aria-hidden="true">→</span></a>
		</div>
		<div class="chip-scroll">
			{#each CATS.filter((c) => c.id !== cat.id) as c (c.id)}
				<a href="/tools/{c.id}" class="chip chip-btn"><Icon name={c.icon} size={13} /> {c.name} <span class="muted">· {TOOLS.filter((t) => t.category === c.id).length}</span></a>
			{/each}
		</div>
	</section>
</div>

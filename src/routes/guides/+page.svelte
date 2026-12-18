<script lang="ts">
	import Icon from '$lib/components/Icon.svelte';
	import Seo from '$lib/components/Seo.svelte';
	import { GUIDES, GUIDES_UPDATED, prettyDate } from '$lib/content/guides';
	import { metaOf, TOOLS } from '$lib/meta';
	import { SITE, absUrl, publisherNode } from '$lib/site';

	const PASTELS = ['pastel-lilac', 'pastel-mint', 'pastel-butter', 'pastel-blush', 'pastel-sky', 'pastel-peach'];
	const toolCount = TOOLS.length;
	const title = `Guides — file tasks done privately, without uploads | Poke`;
	const description = `Practical, plain-English guides for compressing PDFs, converting HEIC, stripping EXIF, merging documents, formatting JSON and more — every method runs locally in your browser.`;

	const jsonLd = [
		{
			'@context': 'https://schema.org',
			'@type': 'CollectionPage',
			name: 'Poke Guides',
			description,
			url: absUrl('/guides'),
			dateModified: GUIDES_UPDATED,
			isPartOf: { '@type': 'WebSite', name: SITE.name, url: `${SITE.url}/` },
			publisher: publisherNode(),
			hasPart: GUIDES.map((g) => ({
				'@type': 'Article',
				headline: g.title,
				description: g.description,
				url: absUrl(`/guides/${g.slug}`),
				datePublished: g.date,
				dateModified: g.updated,
				author: { '@type': 'Person', name: SITE.author.name, url: SITE.author.url }
			}))
		},
		{
			'@context': 'https://schema.org',
			'@type': 'BreadcrumbList',
			itemListElement: [
				{ '@type': 'ListItem', position: 1, name: 'Poke', item: `${SITE.url}/` },
				{ '@type': 'ListItem', position: 2, name: 'Guides', item: absUrl('/guides') }
			]
		}
	];
</script>

<Seo {title} {description} path="/guides" {jsonLd} />

<div class="mx-auto max-w-6xl px-4 pb-16 pt-8 sm:px-6 sm:pt-14">
	<nav class="mb-6 text-xs font-semibold muted" aria-label="Breadcrumb">
		<a href="/" class="hover:underline">Poke</a> <span class="mx-1.5 opacity-50">/</span> <span style="color: var(--text)">Guides</span>
	</nav>

	<header class="max-w-3xl">
		<p class="eyebrow flex items-center gap-2"><Icon name="book" size={13} /> Poke Guides</p>
		<h1 class="mt-3 text-balance text-[2.6rem] leading-[1.03] tracking-tight sm:text-6xl" style="color: var(--ink)">
			File tasks, done <span class="italic" style="color: var(--pop)">privately.</span>
		</h1>
		<p class="muted mt-4 max-w-2xl text-pretty text-base leading-relaxed sm:text-lg">
			Short, practical walkthroughs for the jobs people search for every day — compress a PDF, convert iPhone photos, strip GPS metadata, merge documents. No signup, no software to install, and nothing ever uploaded.
		</p>
		<div class="mt-5 flex flex-wrap items-center gap-2 text-xs">
			<span class="chip"><Icon name="book" size={12} /> {GUIDES.length} guides</span>
			<span class="chip"><Icon name="lock" size={12} /> 100% local methods</span>
			<span class="chip"><Icon name="zap" size={12} /> {toolCount} tools to do the work</span>
		</div>
	</header>

	<div class="mt-10 grid gap-4 md:grid-cols-2">
		{#each GUIDES as g, i (g.slug)}
			{@const toolNames = g.tools.map((s) => metaOf(s)).filter(Boolean).slice(0, 3)}
			<article class="surface card-lift flex flex-col p-5 sm:p-7">
				<div class="flex items-center gap-2">
					<span class="tile-ink grid h-10 w-10 shrink-0 place-items-center {PASTELS[i % PASTELS.length]}" style="border-radius: 12px; color: var(--ink)">
						<Icon name="book" size={17} />
					</span>
					<div class="min-w-0">
						<p class="eyebrow !text-[10px]">{g.category}</p>
						<p class="muted text-[11px]">{g.readMinutes} min read · {prettyDate(g.updated)}</p>
					</div>
				</div>
				<h2 class="mt-4 text-pretty text-[1.45rem] leading-[1.16] tracking-tight" style="color: var(--ink)">
					<a href="/guides/{g.slug}" class="transition-colors hover:text-[color:var(--accent-strong)]">{g.title}</a>
				</h2>
				<p class="muted mt-2.5 text-sm leading-relaxed">{g.description}</p>
				<div class="mt-4 flex flex-wrap gap-1.5">
					{#each toolNames as t}
						{#if t}<span class="chip !bg-[var(--surface-2)] !text-[11px]"><Icon name="zap" size={10} /> {t.name}</span>{/if}
					{/each}
				</div>
				<a href="/guides/{g.slug}" class="mt-5 inline-flex w-fit items-center gap-1.5 text-sm font-semibold" style="color: var(--accent-strong)">
					Read the guide <Icon name="arrow-right" size={14} />
				</a>
			</article>
		{/each}
	</div>

	<section class="surface-ink mt-10 flex flex-col items-start gap-4 p-6 sm:flex-row sm:items-center sm:justify-between sm:p-8">
		<div>
			<p class="eyebrow">Skip the reading</p>
			<h2 class="mt-1.5 text-2xl tracking-tight sm:text-3xl" style="color: var(--ink)">Got the file? Every tool is one drop away.</h2>
			<p class="muted mt-1.5 text-sm">No upload, no account, no watermark. Works offline once installed.</p>
		</div>
		<a href="/tools" class="btn btn-primary shrink-0">Browse all {toolCount} tools <Icon name="arrow-right" size={14} /></a>
	</section>
</div>

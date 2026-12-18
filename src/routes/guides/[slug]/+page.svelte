<script lang="ts">
	import ToolCard from '$lib/components/ToolCard.svelte';
	import Icon from '$lib/components/Icon.svelte';
	import Seo from '$lib/components/Seo.svelte';
	import { prettyDate } from '$lib/content/guides';
	import { metaOf, type ToolIndexEntry } from '$lib/meta';
	import { SITE, absUrl, publisherNode } from '$lib/site';

	let { data } = $props();
	const g = $derived(data.guide);
	const related = $derived(data.related);
	const tools = $derived(g.tools.map((s) => metaOf(s)).filter((t): t is ToolIndexEntry => Boolean(t)));
	const pageTitle = $derived(g.seoTitle);
	const pageDesc = $derived(g.description);
	const ogImage = $derived(`/og/guides/${g.slug}.png`);

	const jsonLd = $derived([
		{
			'@context': 'https://schema.org',
			'@type': 'Article',
			headline: g.title,
			description: g.description,
			image: absUrl(ogImage),
			datePublished: g.date,
			dateModified: g.updated,
			wordCount: g.sections.reduce((n, s) => n + s.body.join(' ').replace(/<[^>]+>/g, ' ').split(/\s+/).filter(Boolean).length, 0) + g.lede.split(/\s+/).length,
			inLanguage: 'en',
			articleSection: g.category,
			author: { '@type': 'Person', name: SITE.author.name, url: SITE.author.url, sameAs: [SITE.author.github] },
			publisher: publisherNode(),
			mainEntityOfPage: { '@type': 'WebPage', '@id': absUrl(`/guides/${g.slug}`) },
			isPartOf: { '@type': 'WebSite', name: SITE.name, url: `${SITE.url}/` },
			about: g.tools.map((s) => metaOf(s)).filter(Boolean).map((t) => ({ '@type': 'SoftwareApplication', name: t!.name, url: absUrl(`/t/${t!.slug}`), applicationCategory: 'UtilityApplication', operatingSystem: 'Web' }))
		},
		{
			'@context': 'https://schema.org',
			'@type': 'FAQPage',
			mainEntity: g.faqs.map((f) => ({ '@type': 'Question', name: f.q, acceptedAnswer: { '@type': 'Answer', text: f.a } }))
		},
		{
			'@context': 'https://schema.org',
			'@type': 'BreadcrumbList',
			itemListElement: [
				{ '@type': 'ListItem', position: 1, name: 'Poke', item: `${SITE.url}/` },
				{ '@type': 'ListItem', position: 2, name: 'Guides', item: absUrl('/guides') },
				{ '@type': 'ListItem', position: 3, name: g.title, item: absUrl(`/guides/${g.slug}`) }
			]
		}
	]);
</script>

<Seo title={pageTitle} description={pageDesc} path={`/guides/${g.slug}`} image={ogImage} type="article" publishedTime={`${g.date}T09:00:00Z`} modifiedTime={`${g.updated}T09:00:00Z`} {jsonLd} />

<div class="mx-auto max-w-6xl px-4 pb-16 pt-7 sm:px-6 sm:pt-10">
	<nav class="text-xs font-semibold muted" aria-label="Breadcrumb">
		<ol class="flex flex-wrap items-center gap-1.5">
			<li><a href="/" class="hover:underline">Poke</a></li>
			<li aria-hidden="true" class="opacity-50">/</li>
			<li><a href="/guides" class="hover:underline">Guides</a></li>
			<li aria-hidden="true" class="opacity-50">/</li>
			<li class="font-medium" style="color: var(--text)">{g.category}</li>
		</ol>
	</nav>

	<header class="mt-6 max-w-3xl">
		<div class="flex flex-wrap items-center gap-2">
			<span class="chip" style="background: var(--accent-soft); border-color: color-mix(in srgb, var(--accent) 30%, var(--border)); color: var(--accent-strong)"><Icon name="book" size={12} /> {g.category} guide</span>
			<span class="chip"><Icon name="clock" size={12} /> {g.readMinutes} min read</span>
			<span class="chip"><Icon name="lock" size={12} /> Local method</span>
		</div>
		<h1 class="mt-4 text-balance text-[2.15rem] leading-[1.06] tracking-tight sm:text-[3.1rem]" style="color: var(--ink)">{g.title}</h1>
		<p class="mt-4 text-pretty text-base leading-relaxed sm:text-lg" style="color: var(--text)">{g.lede}</p>
		<div class="mt-5 flex flex-wrap items-center gap-3 border-t pt-4 text-xs muted" style="border-color: var(--border)">
			<span class="flex items-center gap-2">
				<span class="grid h-8 w-8 place-items-center rounded-full text-[11px] font-bold text-white" style="background: linear-gradient(145deg, #6553e8, #5040c9)">AK</span>
				<span><span class="font-semibold" style="color: var(--ink)">{SITE.author.name}</span> · Poke maintainer</span>
			</span>
			<span class="opacity-40">•</span>
			<time datetime={g.date}>Published {prettyDate(g.date)}</time>
			{#if g.updated !== g.date}
				<span class="opacity-40">•</span>
				<time datetime={g.updated}>Updated {prettyDate(g.updated)}</time>
			{/if}
		</div>
	</header>

	<div class="mt-9 grid gap-8 lg:grid-cols-[minmax(0,1fr)_320px] lg:gap-10">
		<article class="surface overflow-hidden p-6 sm:p-9">
			<!-- At-a-glance box (AEO: direct answer) -->
			<div class="rounded-[20px] border p-4 sm:p-5" style="border-color: color-mix(in srgb, var(--accent) 22%, var(--border)); background: color-mix(in srgb, var(--accent-soft) 55%, var(--surface))">
				<p class="eyebrow !text-[10px]">The short answer</p>
				<p class="mt-2 text-sm leading-relaxed" style="color: var(--ink)"><strong>{g.description.split('. ')[0]}.</strong> Everything below runs in your browser — no upload, no signup, no watermark.</p>
				{#if tools.length}
					<div class="mt-3 flex flex-wrap gap-1.5">
						{#each tools.slice(0, 4) as t}
							<a href="/t/{t.slug}" class="chip chip-btn !bg-[var(--surface)] !text-[11px] font-semibold"><Icon name="zap" size={11} style="color: var(--accent-strong)" /> {t.name}</a>
						{/each}
					</div>
				{/if}
			</div>

			<div class="prose-poke mt-2">
				{#each g.sections as s}
					<section>
						<h2>{s.h}</h2>
						{#each s.body as html}
							{@html html}
						{/each}
					</section>
				{/each}
			</div>

			<!-- CTA -->
			<div class="mt-10 flex flex-col items-start gap-3 rounded-[22px] p-5 sm:flex-row sm:items-center sm:justify-between" style="background: var(--ink); color: var(--bg)">
				<div>
					<p class="font-semibold" style="font-family: var(--font-display); font-size: 1.35rem; letter-spacing: -0.02em">Ready to try it on your own file?</p>
					<p class="mt-1 text-xs" style="opacity: 0.75">Nothing is uploaded. Works offline. Free forever.</p>
				</div>
				<a href="/tools" class="btn shrink-0" style="background: var(--bg); color: var(--ink)">Browse tools <Icon name="arrow-right" size={14} /></a>
			</div>
		</article>

		<!-- Tools in this guide -->
		<aside class="space-y-4 lg:sticky lg:top-24 lg:self-start">
			{#if tools.length}
				<div class="surface p-5">
					<p class="eyebrow !text-[10px]">Tools in this guide</p>
					<p class="mt-1 text-lg tracking-tight" style="color: var(--ink); font-family: var(--font-display)">Do it now, locally</p>
					<div class="mt-3 space-y-2">
						{#each tools as t (t.slug)}
							<ToolCard tool={t} compact />
						{/each}
					</div>
				</div>
			{/if}
			<div class="surface-2 p-5">
				<p class="flex items-center gap-1.5 text-sm font-bold" style="color: var(--ink)"><Icon name="lock" size={14} style="color: var(--accent-strong)" /> Privacy by architecture</p>
				<p class="muted mt-1.5 text-xs leading-relaxed">Poke is a static site with no upload endpoint. File bytes never cross the network — you can verify in the browser's Network tab or by going offline.</p>
				<a href="/about" class="mt-2.5 inline-flex items-center gap-1 text-xs font-semibold" style="color: var(--accent-strong)">Read the privacy promise <Icon name="arrow-right" size={12} /></a>
			</div>
		</aside>
	</div>

	<!-- FAQ -->
	{#if g.faqs.length}
		<section class="mt-10 max-w-3xl">
			<p class="eyebrow">Common questions</p>
			<h2 class="mt-1.5 text-2xl tracking-tight sm:text-3xl" style="color: var(--ink)">Frequently asked</h2>
			<div class="surface mt-4 divide-y px-5" style="border-color: var(--border)">
				{#each g.faqs as f}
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

	<!-- Related guides -->
	{#if related.length}
		<section class="mt-12">
			<div class="mb-4 flex items-end justify-between gap-3">
				<h2 class="text-2xl tracking-tight sm:text-3xl" style="color: var(--ink)">Keep reading</h2>
				<a href="/guides" class="text-xs font-bold hover:underline" style="color: var(--accent-strong)">All guides <span aria-hidden="true">→</span></a>
			</div>
			<div class="grid gap-4 md:grid-cols-2">
				{#each related as r (r.slug)}
					<a href="/guides/{r.slug}" class="surface card-lift block p-5">
						<p class="eyebrow !text-[10px]">{r.category} · {r.readMinutes} min</p>
						<h3 class="mt-2 text-xl leading-snug tracking-tight" style="color: var(--ink)">{r.title}</h3>
						<p class="muted mt-2 text-sm leading-relaxed">{r.description}</p>
						<span class="mt-3 inline-flex items-center gap-1.5 text-xs font-semibold" style="color: var(--accent-strong)">Read the guide <Icon name="arrow-right" size={12} /></span>
					</a>
				{/each}
			</div>
		</section>
	{/if}
</div>

<script lang="ts">
	import { SITE, absUrl } from '$lib/site';

	interface Props {
		title: string;
		description: string;
		/** Site-relative path used for canonical + og:url, e.g. `/tools/pdf`. */
		path: string;
		/** Optional site-relative OG image path; defaults to /og/default.png */
		image?: string;
		type?: 'website' | 'article' | 'profile';
		noindex?: boolean;
		/** One or more JSON-LD objects — each is rendered as its own script tag. */
		jsonLd?: Record<string, unknown>[];
		/** Extra article metadata. */
		publishedTime?: string;
		modifiedTime?: string;
	}

	let {
		title,
		description,
		path,
		image = SITE.ogImage,
		type = 'website',
		noindex = false,
		jsonLd = [],
		publishedTime,
		modifiedTime
	}: Props = $props();

	const canonical = $derived(absUrl(path));
	const ogImage = $derived(absUrl(image));
</script>

<svelte:head>
	<title>{title}</title>
	<meta name="description" content={description} />
	{#if noindex}
		<meta name="robots" content="noindex, follow" />
	{:else}
		<link rel="canonical" href={canonical} />
	{/if}
	<meta property="og:site_name" content={SITE.name} />
	<meta property="og:locale" content={SITE.locale} />
	<meta property="og:type" content={type} />
	<meta property="og:title" content={title} />
	<meta property="og:description" content={description} />
	<meta property="og:url" content={canonical} />
	<meta property="og:image" content={ogImage} />
	<meta property="og:image:width" content="1200" />
	<meta property="og:image:height" content="630" />
	<meta property="og:image:alt" content={title} />
	{#if publishedTime}<meta property="article:published_time" content={publishedTime} />{/if}
	{#if modifiedTime}<meta property="article:modified_time" content={modifiedTime} />{/if}
	<meta name="twitter:card" content="summary_large_image" />
	<meta name="twitter:title" content={title} />
	<meta name="twitter:description" content={description} />
	<meta name="twitter:image" content={ogImage} />
	<meta name="twitter:image:alt" content={title} />
	{#each jsonLd as ld}
		{@html `<script type="application/ld+json">${JSON.stringify(ld).replace(/</g, '\\u003c')}</script>`}
	{/each}
</svelte:head>

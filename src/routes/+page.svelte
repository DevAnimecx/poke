<script lang="ts">
	import ToolCard from '$lib/components/ToolCard.svelte';
	import DropZone from '$lib/components/DropZone.svelte';
	import Icon from '$lib/components/Icon.svelte';
	import Seo from '$lib/components/Seo.svelte';
	import { TOOLS, CATS, searchTools, catOf, metaOf, type ToolIndexEntry } from '$lib/meta';
	import { detectFile, SUGGESTED_TOOLS, type DetectedType } from '$lib/utils/detect';
	import { suggestForText, textSummary, type TextKind } from '$lib/utils/textsuggest';
	import { formatBytes } from '$lib/utils/format';
	import { prefs } from '$lib/stores/prefs.svelte';
	import { handoff } from '$lib/stores/handoff.svelte';
	import { eco } from '$lib/stores/ecosystem.svelte';
	import { session } from '$lib/stores/session.svelte';
	import { SITE, absUrl, publisherNode } from '$lib/site';
	import { goto } from '$app/navigation';
	import { onMount } from 'svelte';

	const toolCount = TOOLS.length;
	const catCount = CATS.length;
	const PASTELS = ['pastel-lilac', 'pastel-mint', 'pastel-butter', 'pastel-blush', 'pastel-sky', 'pastel-peach'];

	let query = $state('');

	interface PickedFile {
		files: File[];
		detected: DetectedType;
	}
	let picked = $state<PickedFile | null>(null);
	let pasted = $state<{ text: string; kind: TextKind; tools: ToolIndexEntry[] } | null>(null);

	onMount(() => {
		prefs.init();
		eco.init();
		window.addEventListener('paste', onPaste);
		return () => window.removeEventListener('paste', onPaste);
	});

	const hits = $derived(query.trim() ? searchTools(query, 24) : []);
	const recentTools = $derived(
		[...prefs.recents, ...prefs.favorites]
			.map((s) => metaOf(s))
			.filter((t, i, arr): t is ToolIndexEntry => Boolean(t) && arr.findIndex((x) => x?.slug === t!.slug) === i)
			.slice(0, 6)
	);

	const pickedTools = $derived.by((): ToolIndexEntry[] => {
		if (!picked) return [];
		const slugs = SUGGESTED_TOOLS[picked.detected.category] ?? SUGGESTED_TOOLS.unknown;
		return slugs.map((s) => metaOf(s)).filter((t): t is ToolIndexEntry => Boolean(t)).slice(0, 6);
	});

	function countIn(catId: string) {
		return TOOLS.filter((t) => t.category === catId).length;
	}

	async function onFiles(files: File[]) {
		if (!files.length) return;
		const detected = await detectFile(files[0]);
		picked = { files, detected };
		pasted = null;
	}

	function onPaste(e: ClipboardEvent) {
		// File pastes are handled by DropZone; here we only look after plain text.
		if (e.clipboardData?.files?.length) return;
		const el = e.target as HTMLElement | null;
		if (el && ['INPUT', 'TEXTAREA', 'SELECT'].includes(el.tagName)) return;
		const text = e.clipboardData?.getData('text/plain') ?? '';
		if (!text.trim()) return;
		const res = suggestForText(text);
		pasted = { text, kind: res.kind, tools: res.tools };
		picked = null;
	}

	function openFileTool(slug: string) {
		if (!picked) return;
		handoff.set(picked.files);
		goto(`/t/${slug}`);
	}

	function openTextTool(slug: string) {
		if (!pasted) return;
		handoff.setText(pasted.text);
		goto(`/t/${slug}`);
	}

	function clearPicked() {
		picked = null;
	}

	function clearPasted() {
		pasted = null;
	}

	function submitSearch(e: Event) {
		e.preventDefault();
		if (query.trim()) goto(`/tools?q=${encodeURIComponent(query.trim())}`);
	}

	const viaLabel = (d: DetectedType) =>
		d.via === 'magic' ? 'Identified by magic bytes — not the file extension.' : d.via === 'heuristic' ? 'Sniffed from the file contents.' : 'Guessed from the file extension.';

	const title = `Poke — Drop any file. Get it done. Free. No upload. No signup.`;
	const description = `${toolCount} free file tools that run 100% in your browser — PDF, images, video, audio, documents, data, archives and more. No uploads, no signup, no limits. Works offline.`;

	const jsonLd = [
		{
			'@context': 'https://schema.org',
			'@type': 'WebSite',
			'@id': `${SITE.url}/#website`,
			name: SITE.name,
			alternateName: 'Poke Tools',
			url: `${SITE.url}/`,
			description,
			inLanguage: 'en',
			publisher: { '@id': `${SITE.url}/#organization` },
			potentialAction: {
				'@type': 'SearchAction',
				target: { '@type': 'EntryPoint', urlTemplate: `${SITE.url}/tools?q={search_term_string}` },
				'query-input': 'required name=search_term_string'
			}
		},
		{
			'@context': 'https://schema.org',
			...publisherNode(),
			'@type': 'Organization',
			'@id': `${SITE.url}/#organization`,
			description: `Poke is an open-source collection of ${toolCount} free, local-first file tools built by ${SITE.author.name}.`,
			foundingDate: '2026'
		},
		{
			'@context': 'https://schema.org',
			'@type': 'WebApplication',
			'@id': `${SITE.url}/#app`,
			name: SITE.name,
			url: `${SITE.url}/`,
			description,
			applicationCategory: 'UtilityApplication',
			applicationSubCategory: 'File converter and productivity toolkit',
			operatingSystem: 'Any (web browser)',
			browserRequirements: 'Requires a modern browser with JavaScript and WebAssembly',
			isAccessibleForFree: true,
			offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' },
			featureList: [
				`${toolCount} file tools across ${catCount} categories`,
				'100% client-side processing with no file uploads',
				'No signup, no daily limits, no watermarks',
				'Installable PWA that works offline',
				'Open source under the MIT licence'
			],
			publisher: { '@id': `${SITE.url}/#organization` }
		}
	];
</script>

<Seo {title} {description} path="/" {jsonLd} />

<!-- ============ HERO ============ -->
<section class="relative overflow-hidden px-4 pb-6 pt-9 sm:px-6 sm:pt-14">
	<!-- soft editorial accents -->
	<svg class="doodle-star hidden sm:block" style="left: 3%; top: 14%" width="34" height="34" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 1.5l2.6 6.7 7.2.5-5.5 4.6 1.7 7-6-3.8-6 3.8 1.7-7L2.2 8.7l7.2-.5z" /></svg>
	<svg class="doodle-star hidden md:block" style="right: 3%; top: 9%; opacity: .5" width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M12 2v20M2 12h20M5 5l14 14M19 5 5 19" /></svg>

	<div class="mx-auto grid max-w-6xl items-center gap-9 lg:grid-cols-[1.08fr_.92fr] lg:gap-12">
		<div class="relative z-10 text-center lg:text-left">
			<div class="mb-5 flex flex-wrap items-center justify-center gap-2 lg:justify-start">
				<span class="chip" style="background: var(--accent-soft); border-color: color-mix(in srgb, var(--accent) 22%, var(--border)); color: var(--accent-strong)"><Icon name="sparkles" size={12} /> {toolCount} tools · 0 uploads</span>
				<span class="chip"><Icon name="lock" size={12} /> 100% in your browser</span>
			</div>

			<h1 class="text-balance text-[2.75rem] leading-[1.0] tracking-tight sm:text-6xl lg:text-[4.35rem]" style="color: var(--ink)">
				Drop any file.<br />
				<span class="italic" style="color: var(--pop)"><span class="underline-squiggle">Get it done.</span></span>
			</h1>

			<p class="mx-auto mt-5 max-w-xl text-pretty text-base leading-relaxed muted sm:text-lg lg:mx-0">
				PDF, images, video, audio, docs, data, archives and more — <strong style="color: var(--ink)">{toolCount} free tools</strong> that run entirely on your device. No uploads, no signup, no watermarks, no limits. Ever.
			</p>

			{#if eco.returning || session.files > 0}
				<p class="mt-3 flex items-center justify-center gap-1.5 text-xs font-semibold lg:justify-start" style="color: var(--accent-strong)">
					<Icon name="history" size={13} />
					{#if eco.returning}Welcome back — {eco.runs} tool run{eco.runs === 1 ? '' : 's'} on this device.{:else}{session.files} file{session.files === 1 ? '' : 's'} processed this session.{/if}
				</p>
			{/if}

			<!-- Instant search -->
			<form class="relative mx-auto mt-7 max-w-xl lg:mx-0" onsubmit={submitSearch} role="search">
				<Icon name="search" size={18} class="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 muted" />
				<input
					bind:value={query}
					class="input !min-h-[54px] !rounded-full !pl-11 !pr-24"
					style="box-shadow: var(--shadow-card)"
					placeholder={`Search ${toolCount} tools — try “compress pdf”…`}
					aria-label="Search tools"
					autocomplete="off"
					spellcheck="false"
				/>
				{#if query.trim()}
					<button type="button" onclick={() => (query = '')} class="absolute right-3 top-1/2 grid h-8 w-8 -translate-y-1/2 place-items-center rounded-full hover:bg-[var(--surface-2)]" aria-label="Clear search"><Icon name="x" size={14} /></button>
				{:else}
					<kbd class="pointer-events-none absolute right-4 top-1/2 hidden -translate-y-1/2 rounded-lg border px-2 py-1 text-[11px] font-semibold muted sm:block" style="border-color: var(--border); background: var(--surface-2)">Ctrl K</kbd>
				{/if}
			</form>

			<div class="mt-5 flex flex-wrap items-center justify-center gap-x-4 gap-y-2 text-xs font-medium muted lg:justify-start">
				<span class="flex items-center gap-1.5"><Icon name="check" size={13} style="color: var(--accent-strong)" /> No signup</span>
				<span class="flex items-center gap-1.5"><Icon name="check" size={13} style="color: var(--accent-strong)" /> No limits</span>
				<span class="flex items-center gap-1.5"><Icon name="check" size={13} style="color: var(--accent-strong)" /> No watermarks</span>
				<span class="flex items-center gap-1.5"><Icon name="wifi-off" size={13} style="color: var(--accent-strong)" /> Works offline</span>
			</div>
		</div>

		<!-- Hero illustration -->
		<div class="relative mx-auto w-full max-w-[540px]">
			<div class="overflow-hidden rounded-[32px] border p-2" style="border-color: var(--border); box-shadow: var(--shadow-pop); background: var(--surface)">
				<img src="/illustrations/hero.webp" alt="Three friendly file helpers — a document, a folder and a frame — waving in a meadow" width="1400" height="770" class="block h-auto w-full rounded-[25px]" fetchpriority="high" />
			</div>
			<span class="float-soft absolute -left-4 top-6 hidden items-center gap-1.5 rounded-full border px-3.5 py-2 text-xs font-semibold sm:inline-flex" style="--rot: -4deg; border-color: color-mix(in srgb, var(--accent) 22%, var(--border)); background: var(--butter); color: var(--ink); box-shadow: var(--shadow-card)">
				<Icon name="lock" size={13} /> Files stay on your device
			</span>
			<span class="float-soft absolute -bottom-4 right-4 hidden items-center gap-1.5 rounded-full border px-3.5 py-2 text-xs font-semibold sm:inline-flex" style="--rot: 2.5deg; animation-delay: 1.4s; border-color: color-mix(in srgb, var(--accent) 22%, var(--border)); background: var(--mint); color: var(--ink); box-shadow: var(--shadow-card)">
				<Icon name="zap" size={13} /> Instant, local results
			</span>
		</div>
	</div>
</section>

<!-- ============ SEARCH RESULTS ============ -->
{#if query.trim()}
	<section class="mx-auto max-w-6xl px-4 pb-6 pt-4 sm:px-6" aria-live="polite">
		<div class="mb-4 flex flex-wrap items-center gap-2">
			<h2 class="text-2xl tracking-tight" style="color: var(--ink)">Results for “{query.trim()}”</h2>
			<span class="chip">{hits.length}{hits.length === 24 ? '+' : ''} tool{hits.length === 1 ? '' : 's'}</span>
			<a href="/tools?q={encodeURIComponent(query.trim())}" class="ml-auto text-xs font-bold hover:underline" style="color: var(--accent-strong)">Open in all tools →</a>
		</div>
		{#if hits.length}
			<div class="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
				{#each hits as t (t.slug)}
					<ToolCard tool={t} />
				{/each}
			</div>
		{:else}
			<div class="surface-2 p-8 text-center">
				<p class="text-sm font-bold" style="color: var(--ink)">No tools match “{query.trim()}”.</p>
				<p class="muted mt-1 text-xs">Try a simpler phrase like “compress pdf”, “resize image” or “json”. Or <a href="/tools" class="font-semibold underline">browse all {toolCount} tools</a>.</p>
			</div>
		{/if}
	</section>
{:else}
	<!-- ============ DROP ZONE ============ -->
	<section class="mx-auto max-w-4xl px-4 pb-2 pt-5 sm:px-6">
		<DropZone
			multiple
			onfiles={onFiles}
			label="Drop any file here"
			hint="or click to browse — or paste text anywhere on this page (Ctrl/⌘ + V)"
		/>
		<p class="mt-3 flex flex-wrap items-center justify-center gap-x-4 gap-y-1 text-center text-xs muted">
			<span class="flex items-center gap-1.5"><Icon name="lock" size={12} /> Nothing is uploaded — ever</span>
			<span class="flex items-center gap-1.5"><Icon name="sparkles" size={12} /> Poke sniffs the real file type from its magic bytes</span>
			<span class="hidden items-center gap-1.5 sm:flex"><Icon name="keyboard" size={12} /> Ctrl/⌘ + V pastes text for smart suggestions</span>
		</p>
	</section>

	<!-- ============ FILE RESULT ============ -->
	{#if picked}
		<section class="fade-up mx-auto max-w-4xl px-4 pt-5 sm:px-6" aria-live="polite">
			<div class="surface p-5 sm:p-6">
				<div class="flex flex-wrap items-start gap-3">
					<span class="tile-ink grid h-12 w-12 shrink-0 place-items-center pastel-lilac" style="border-radius: 14px; color: var(--ink)"><Icon name="file-text" size={22} /></span>
					<div class="min-w-0 flex-1">
						<p class="truncate text-base font-bold" style="color: var(--ink)">{picked.files[0].name}{#if picked.files.length > 1} <span class="muted font-semibold">+ {picked.files.length - 1} more</span>{/if}</p>
						<p class="muted mt-0.5 text-xs">
							{formatBytes(picked.files.reduce((s, f) => s + f.size, 0))} ·
							<span class="font-bold" style="color: var(--accent-strong)">{picked.detected.label}</span> ·
							{picked.detected.ext.toUpperCase()}
						</p>
						<p class="muted mt-1.5 flex items-center gap-1.5 text-xs">
							<Icon name="sparkles" size={12} style="color: var(--pop)" /> {viaLabel(picked.detected)}
						</p>
					</div>
					<button onclick={clearPicked} class="btn btn-ghost !min-h-9 !px-2.5 !py-1" aria-label="Clear dropped file"><Icon name="x" size={16} /></button>
				</div>

				{#if pickedTools.length}
					<div class="mt-5 border-t pt-4" style="border-color: var(--border)">
						<p class="mb-3 text-xs font-bold uppercase tracking-wider muted">Suggested tools for this file</p>
						<div class="grid grid-cols-1 gap-2 sm:grid-cols-2">
							{#each pickedTools as t (t.slug)}
								<button
									type="button"
									onclick={() => openFileTool(t.slug)}
									class="surface card-lift flex items-center gap-3 p-3 text-left"
									style="border-radius: 18px; box-shadow: none"
								>
									<span class="tile-ink grid h-10 w-10 shrink-0 place-items-center pastel-mint" style="border-radius: 12px; color: var(--ink)"><Icon name={catOf(t.category).icon} size={18} /></span>
									<span class="min-w-0 flex-1">
										<span class="block truncate text-sm font-bold" style="color: var(--ink)">{t.name}</span>
										<span class="block truncate text-xs muted">{t.tagline}</span>
									</span>
									<Icon name="arrow-right" size={15} class="muted shrink-0" />
								</button>
							{/each}
						</div>
					</div>
				{/if}
			</div>
		</section>
	{/if}

	<!-- ============ PASTED TEXT RESULT ============ -->
	{#if pasted}
		<section class="fade-up mx-auto max-w-4xl px-4 pt-5 sm:px-6" aria-live="polite">
			<div class="surface p-5 sm:p-6">
				<div class="flex flex-wrap items-start gap-3">
					<span class="tile-ink grid h-12 w-12 shrink-0 place-items-center pastel-sky" style="border-radius: 14px; color: var(--ink)"><Icon name={pasted.kind.icon} size={22} /></span>
					<div class="min-w-0 flex-1">
						<p class="text-base font-bold" style="color: var(--ink)">Smart suggestions for this text</p>
						<div class="mt-1.5 flex flex-wrap items-center gap-2">
							<span class="chip" style="background: var(--accent-soft); border-color: color-mix(in srgb, var(--accent) 22%, var(--border)); color: var(--accent-strong)"><Icon name={pasted.kind.icon} size={12} /> {pasted.kind.label}</span>
							<span class="text-xs muted">{textSummary(pasted.text)}</span>
						</div>
						<p class="mt-2 truncate rounded-xl px-3 py-1.5 font-mono text-[11px] muted" style="background: var(--surface-2)">{pasted.text.trim().slice(0, 180).replace(/\s+/g, ' ')}</p>
					</div>
					<button onclick={clearPasted} class="btn btn-ghost !min-h-9 !px-2.5 !py-1" aria-label="Clear pasted text"><Icon name="x" size={16} /></button>
				</div>

				{#if pasted.tools.length}
					<div class="mt-5 border-t pt-4" style="border-color: var(--border)">
						<p class="mb-3 text-xs font-bold uppercase tracking-wider muted">Pick a tool — your text comes along</p>
						<div class="grid grid-cols-1 gap-2 sm:grid-cols-2">
							{#each pasted.tools as t (t.slug)}
								<button
									type="button"
									onclick={() => openTextTool(t.slug)}
									class="surface card-lift flex items-center gap-3 p-3 text-left"
									style="border-radius: 18px; box-shadow: none"
								>
									<span class="tile-ink grid h-10 w-10 shrink-0 place-items-center pastel-butter" style="border-radius: 12px; color: var(--ink)"><Icon name={catOf(t.category).icon} size={18} /></span>
									<span class="min-w-0 flex-1">
										<span class="block truncate text-sm font-bold" style="color: var(--ink)">{t.name}</span>
										<span class="block truncate text-xs muted">{t.tagline}</span>
									</span>
									<Icon name="arrow-right" size={15} class="muted shrink-0" />
								</button>
							{/each}
						</div>
					</div>
				{/if}
			</div>
		</section>
	{/if}

	<!-- ============ CONTINUE RAIL ============ -->
	{#if recentTools.length}
		<section class="mx-auto max-w-6xl px-4 pt-12 sm:px-6">
			<div class="mb-4 flex items-center gap-2">
				<h2 class="text-2xl tracking-tight" style="color: var(--ink)">Continue where you left off</h2>
				<span class="chip"><Icon name="history" size={12} /> recent &amp; favourites</span>
			</div>
			<div class="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
				{#each recentTools as t (t.slug)}
					<ToolCard tool={t} compact />
				{/each}
			</div>
		</section>
	{/if}

	<!-- ============ CATEGORIES ============ -->
	<section class="mx-auto max-w-6xl px-4 pt-14 sm:px-6 sm:pt-20">
		<div class="mb-6 flex flex-wrap items-end justify-between gap-3">
			<div>
				<p class="eyebrow">Browse by category</p>
				<h2 class="mt-2 text-[1.9rem] leading-[1.08] tracking-tight sm:text-[2.6rem]" style="color: var(--ink)">{catCount} categories. <span class="italic" style="color: var(--pop)">{toolCount} tools.</span></h2>
			</div>
			<a href="/tools" class="btn btn-secondary !min-h-10">All {toolCount} tools <Icon name="arrow-right" size={14} /></a>
		</div>

		<div class="grid grid-cols-2 gap-3 lg:grid-cols-3">
			{#each CATS as c, i (c.id)}
				<a
					href="/tools/{c.id}"
					class="surface card-lift group flex flex-col gap-2 p-4 sm:gap-3 sm:p-6"
				>
					<div class="flex items-center gap-2.5 sm:gap-3">
						<span class="tile-ink grid h-11 w-11 shrink-0 place-items-center {PASTELS[i % PASTELS.length]} sm:h-12 sm:w-12" style="border-radius: 14px; color: var(--ink)">
							<Icon name={c.icon} size={20} class="sm:hidden" />
							<Icon name={c.icon} size={22} class="hidden sm:block" />
						</span>
						<div class="min-w-0 flex-1">
							<h3 class="text-base font-bold leading-tight tracking-tight sm:text-lg" style="color: var(--ink)">{c.name}</h3>
							<p class="mt-0.5 text-[11px] font-semibold muted sm:text-xs">{countIn(c.id)} tool{countIn(c.id) === 1 ? '' : 's'}</p>
						</div>
						<span class="hidden h-8 w-8 shrink-0 place-items-center rounded-full border transition-all group-hover:translate-x-0.5 group-hover:border-[color:color-mix(in_srgb,var(--accent)_45%,var(--border))] group-hover:text-[color:var(--accent-strong)] sm:grid" style="border-color: var(--border); background: var(--surface); color: var(--muted)"><Icon name="arrow-right" size={14} /></span>
					</div>
					<p class="hidden text-[13px] leading-snug muted sm:block">{c.blurb}</p>
					<div class="mt-auto hidden flex-wrap gap-1.5 pt-1 sm:flex">
						{#each TOOLS.filter((t) => t.category === c.id).slice(0, 2) as t (t.slug)}
							<span class="chip !text-[11px]">{t.name}</span>
						{/each}
						<span class="chip !text-[11px] muted">+{Math.max(0, countIn(c.id) - 2)} more</span>
					</div>
				</a>
			{/each}
		</div>
	</section>

	<!-- ============ HOW IT WORKS ============ -->
	<section class="mx-auto max-w-6xl px-4 pt-16 sm:px-6 sm:pt-24">
		<div class="text-center">
			<p class="eyebrow">Three seconds, start to finish</p>
			<h2 class="mt-2 text-3xl tracking-tight sm:text-[2.6rem]" style="color: var(--ink)">Drop. <span class="italic" style="color: var(--pop)">Pick.</span> Done.</h2>
		</div>
		<div class="mt-8 grid gap-4 md:grid-cols-3">
			<div class="surface card-lift relative p-6">
				<span class="tile-ink grid h-11 w-11 place-items-center pastel-lilac text-lg font-bold" style="border-radius: 13px; color: var(--ink); font-family: var(--font-display)">1</span>
				<h3 class="mt-4 text-lg font-bold tracking-tight" style="color: var(--ink); font-family: var(--font-display)">Drop or paste anything</h3>
				<p class="muted mt-1.5 text-sm leading-relaxed">A file, a folder, a batch of photos — or just paste text. Poke reads the magic bytes and works out what it really is.</p>
			</div>
			<div class="surface card-lift relative p-6">
				<span class="tile-ink grid h-11 w-11 place-items-center pastel-mint text-lg font-bold" style="border-radius: 13px; color: var(--ink); font-family: var(--font-display)">2</span>
				<h3 class="mt-4 text-lg font-bold tracking-tight" style="color: var(--ink); font-family: var(--font-display)">Pick the right tool</h3>
				<p class="muted mt-1.5 text-sm leading-relaxed">Smart suggestions surface what fits — or search all {toolCount} tools in plain language. Your file comes along for the ride.</p>
			</div>
			<div class="surface card-lift relative p-6">
				<span class="tile-ink grid h-11 w-11 place-items-center pastel-butter text-lg font-bold" style="border-radius: 13px; color: var(--ink); font-family: var(--font-display)">3</span>
				<h3 class="mt-4 text-lg font-bold tracking-tight" style="color: var(--ink); font-family: var(--font-display)">Download the result</h3>
				<p class="muted mt-1.5 text-sm leading-relaxed">Everything happens on your device in milliseconds. No queue, no upload bar, no watermark — nothing leaves your browser.</p>
			</div>
		</div>
	</section>

	<!-- ============ TRUST PANEL ============ -->
	<section class="mx-auto max-w-6xl px-4 pt-14 sm:px-6 sm:pt-20">
		<div class="surface-ink grid gap-6 p-6 sm:p-9 md:grid-cols-[1.2fr_.8fr] md:items-center" style="background: linear-gradient(135deg, color-mix(in srgb, var(--accent-soft) 62%, var(--surface)), var(--surface) 62%)">
			<div>
				<span class="chip" style="background: var(--surface); border-color: color-mix(in srgb, var(--accent) 24%, var(--border)); color: var(--accent-strong)"><Icon name="lock" size={12} /> Privacy by architecture</span>
				<h2 class="mt-3 text-3xl leading-[1.08] tracking-tight sm:text-[2.4rem]" style="color: var(--ink)">Your files never leave <span class="italic" style="color: var(--pop)">your device.</span></h2>
				<p class="mt-3 max-w-xl text-sm leading-relaxed" style="color: var(--text)">Poke is a static site with no upload endpoint. Every conversion, compression, OCR pass and calculation runs in your browser tab using WebAssembly and native browser APIs. Disconnect from the internet after the page loads and everything still works.</p>
				<div class="mt-5 flex flex-wrap gap-2">
					<a href="/about" class="btn btn-primary !min-h-10">Read the privacy promise <Icon name="arrow-right" size={14} /></a>
					<a href="/compare" class="btn btn-secondary !min-h-10">Poke vs iLovePDF</a>
				</div>
			</div>
			<div class="grid grid-cols-3 gap-2.5">
				<div class="tile-ink pastel-lilac p-3.5 text-center" style="color: var(--ink); border-radius: 18px">
					<p class="text-2xl font-bold" style="font-family: var(--font-display)">{toolCount}</p>
					<p class="mt-0.5 text-[11px] font-semibold">free tools</p>
				</div>
				<div class="tile-ink pastel-mint p-3.5 text-center" style="color: var(--ink); border-radius: 18px">
					<p class="text-2xl font-bold" style="font-family: var(--font-display)">0</p>
					<p class="mt-0.5 text-[11px] font-semibold">bytes uploaded</p>
				</div>
				<div class="tile-ink pastel-butter p-3.5 text-center" style="color: var(--ink); border-radius: 18px">
					<p class="text-2xl font-bold" style="font-family: var(--font-display)">∞</p>
					<p class="mt-0.5 text-[11px] font-semibold">no daily limits</p>
				</div>
				<div class="col-span-3 rounded-[18px] border p-3.5" style="border-color: var(--border); background: color-mix(in srgb, var(--surface) 75%, transparent); color: var(--ink)">
					<div class="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs font-semibold">
						<span class="flex items-center gap-1.5"><Icon name="check" size={13} style="color: var(--accent-strong)" /> No account</span>
						<span class="flex items-center gap-1.5"><Icon name="check" size={13} style="color: var(--accent-strong)" /> No ads or trackers</span>
						<span class="flex items-center gap-1.5"><Icon name="check" size={13} style="color: var(--accent-strong)" /> No watermark</span>
						<span class="flex items-center gap-1.5"><Icon name="check" size={13} style="color: var(--accent-strong)" /> Open source · MIT</span>
					</div>
				</div>
			</div>
		</div>
	</section>
{/if}

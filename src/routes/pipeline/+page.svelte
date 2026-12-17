<script lang="ts">
	import Icon from '$lib/components/Icon.svelte';
	import DropZone from '$lib/components/DropZone.svelte';
	import { metaOf, catOf, searchTools, type ToolMeta } from '$lib/meta';
	import { prefs } from '$lib/stores/prefs.svelte';
	import { handoff } from '$lib/stores/handoff.svelte';
	import { goto } from '$app/navigation';
	import { onMount } from 'svelte';

	let files: File[] = $state([]);
	let query = $state('');
	let searchInput: HTMLInputElement | undefined = $state();

	const steps = $derived(prefs.inPipeline.map((s) => metaOf(s)).filter(Boolean) as ToolMeta[]);
	const hits = $derived(query.trim().length > 0 ? searchTools(query, 8) : []);

	onMount(() => prefs.init());

	function add(slug: string) {
		prefs.addToPipeline(slug);
		query = '';
	}

	function start() {
		if (!steps.length) return;
		// hand the files to the first tool; the user walks the chain with "Add to pipeline" on each tool page
		if (files.length) handoff.set(files);
		goto(`/t/${steps[0].slug}`);
	}

	// If nothing is in the pipeline yet, show curated common chains.
	const CHAINS: { title: string; slugs: string[]; blurb: string }[] = [
		{ title: 'Photo → Web', blurb: 'Resize, compress, then convert to WebP.', slugs: ['resize-image', 'compress-image', 'to-webp'] },
		{ title: 'Doc → Print-ready PDF', blurb: 'Word to PDF, add page numbers, then compress.', slugs: ['word-to-pdf', 'pdf-page-numbers', 'compress-pdf'] },
		{ title: 'Screen recording → Shareable GIF', blurb: 'Grab the clip, convert to GIF, resize down.', slugs: ['video-to-gif', 'gif-speed-changer', 'resize-image'] },
		{ title: 'ID photo, print sheet', blurb: 'Passport crop, then grid into a 4×6 sheet.', slugs: ['passport-photo-maker', 'photo-collage-maker'] }
	];

	function useChain(c: { slugs: string[] }) {
		prefs.clearPipeline();
		for (const s of c.slugs) prefs.addToPipeline(s);
	}
</script>

<svelte:head>
	<title>Pipeline Builder — chain local tools without uploading | Poke</title>
	<meta name="description" content="Chain Poke tools into a pipeline: drop files once, then move through each step — resize → compress → convert. Everything stays on your device." />
	<link rel="canonical" href="https://poke-nine-omega.vercel.app/pipeline" />
</svelte:head>

<div class="mx-auto max-w-4xl px-4 pb-10 pt-12">
	<div class="text-center">
		<p class="mb-4 inline-flex items-center gap-1.5 rounded-full border-[1.5px] px-3.5 py-1 text-xs font-bold" style="border-color: var(--ink); background: var(--surface); box-shadow: 2px 3px 0 0 var(--ink)">
			<Icon name="layers" size={13} /> Smart tools
		</p>
		<h1 class="text-4xl font-black tracking-tight sm:text-5xl" style="color: var(--ink)">Pipeline <span class="italic" style="color: var(--pop)">builder</span></h1>
		<p class="mx-auto mt-3 max-w-xl text-base muted">Batch the steps you always repeat. Drop your files once, then hop through each tool in order — your file travels with you, never leaving the device.</p>
	</div>

	<!-- file drop -->
	<div class="mx-auto mt-8 max-w-2xl">
		{#if !files.length}
			<DropZone onfiles={(f) => (files = f)} multiple label="Drop your files here (optional)" hint="They'll be carried into step 1 — or just start the pipeline without files" compact />
		{:else}
			<div class="surface flex flex-wrap items-center gap-3 p-4">
				<span class="tile-ink grid h-10 w-10 shrink-0 place-items-center pastel-lilac" style="border-radius: 12px; color: var(--ink)"><Icon name="file-text" size={18} /></span>
				<div class="min-w-0 flex-1">
					<p class="truncate text-sm font-bold">{files.length} file{files.length > 1 ? 's' : ''} ready</p>
					<p class="truncate text-xs muted">{files.map((f) => f.name).join(', ').slice(0, 90)}</p>
				</div>
				<button class="btn btn-ghost !min-h-9" onclick={() => (files = [])}><Icon name="x" size={14} /> Clear</button>
			</div>
		{/if}
	</div>

	<!-- current steps -->
	<section class="mt-10">
		<div class="mb-4 flex items-end justify-between">
			<h2 class="text-2xl font-bold" style="color: var(--ink)">Your pipeline</h2>
			{#if steps.length}
				<button class="text-xs font-bold hover:underline" style="color: var(--accent-strong)" onclick={() => prefs.clearPipeline()}>Clear all</button>
			{/if}
		</div>

		{#if !steps.length}
			<div class="surface-2 flex flex-col items-center gap-2 p-8 text-center">
				<span class="tile-ink grid h-12 w-12 place-items-center pastel-butter" style="color: var(--ink); border-radius: 16px"><Icon name="layers" size={22} /></span>
				<p class="mt-1 text-sm font-bold" style="color: var(--ink)">No steps yet — add tools below or start from a recipe.</p>
				<p class="text-xs muted">Every tool page has an “Add to pipeline” button.</p>
			</div>
		{:else}
			<ol class="space-y-2.5">
				{#each steps as t, i (t.slug)}
					<li class="surface flex items-center gap-3 p-3.5">
						<span class="tile-ink grid h-9 w-9 shrink-0 place-items-center text-sm font-black" style="background: var(--accent); color: #0c1c22; border-radius: 11px; font-family: var(--font-display)">{i + 1}</span>
						<span class="tile-ink grid h-9 w-9 shrink-0 place-items-center pastel-lilac" style="border-radius: 11px; color: var(--ink)"><Icon name={catOf(t.category).icon} size={16} /></span>
						<div class="min-w-0 flex-1">
							<p class="truncate text-sm font-bold" style="color: var(--ink)">{t.name}</p>
							<p class="truncate text-xs muted">{t.tagline}</p>
						</div>
						<button onclick={() => prefs.moveInPipeline(t.slug, -1)} disabled={i === 0} class="grid h-8 w-8 place-items-center rounded-lg hover:bg-[var(--surface-2)] disabled:opacity-30" aria-label="Move {t.name} up"><Icon name="chevron-up" size={14} /></button>
						<button onclick={() => prefs.moveInPipeline(t.slug, 1)} disabled={i === steps.length - 1} class="grid h-8 w-8 place-items-center rounded-lg hover:bg-[var(--surface-2)] disabled:opacity-30" aria-label="Move {t.name} down"><Icon name="chevron-down" size={14} /></button>
						<button onclick={() => prefs.removeFromPipeline(t.slug)} class="grid h-8 w-8 place-items-center rounded-lg hover:bg-red-500/10 hover:text-red-600" aria-label="Remove {t.name}"><Icon name="x" size={14} /></button>
					</li>
				{/each}
			</ol>
			<div class="mt-5 flex flex-wrap items-center gap-3">
				<button class="btn btn-cyan" onclick={start}><Icon name="zap" size={16} /> Start with step 1{files.length ? ` · ${files.length} file${files.length > 1 ? 's' : ''}` : ''}</button>
				<span class="text-xs muted">Each step is a normal tool page — when you're done, go back and open the next step.</span>
			</div>
		{/if}
	</section>

	<!-- add tools -->
	<section class="mt-12">
		<h2 class="mb-3 text-2xl font-bold" style="color: var(--ink)">Add a step</h2>
		<div class="relative max-w-xl">
			<Icon name="search" size={16} class="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 muted" />
			<input bind:this={searchInput} bind:value={query} class="input !rounded-full !pl-10" placeholder="Search any of the 531 tools — e.g. “compress”, “pdf”, “resize”…" aria-label="Search tools to add" />
		</div>
		{#if hits.length}
			<div class="mt-3 grid gap-1.5 sm:grid-cols-2">
				{#each hits as t (t.slug)}
					<button onclick={() => add(t.slug)} class="flex items-center gap-3 rounded-2xl border-[1.5px] p-3 text-left transition-all hover:-translate-y-0.5 hover:border-[color:var(--ink)]" style="border-color: var(--border); background: var(--surface)">
						<span class="tile-ink grid h-9 w-9 shrink-0 place-items-center pastel-mint" style="border-radius: 11px; color: var(--ink)"><Icon name={catOf(t.category).icon} size={15} /></span>
						<span class="min-w-0 flex-1"><span class="block truncate text-sm font-semibold">{t.name}</span><span class="block truncate text-xs muted">{t.tagline}</span></span>
						<Icon name="plus" size={15} class="muted shrink-0" />
					</button>
				{/each}
			</div>
		{/if}
	</section>

	<!-- recipes -->
	<section class="mt-12">
		<h2 class="mb-3 text-2xl font-bold" style="color: var(--ink)">Recipes — start from a chain</h2>
		<div class="grid grid-cols-1 gap-3 sm:grid-cols-2">
			{#each CHAINS as c}
				<button onclick={() => useChain(c)} class="surface p-4 text-left transition-all hover:-translate-y-0.5 hover:border-[color:var(--ink)] hover:!shadow-[var(--shadow-hard)]">
					<p class="text-sm font-bold" style="color: var(--ink)">{c.title}</p>
					<p class="mt-1 text-xs muted">{c.blurb}</p>
					<div class="mt-2.5 flex flex-wrap items-center gap-1.5">
						{#each c.slugs as s, i}
							<span class="chip !text-[11px]">{s}</span>
							{#if i < c.slugs.length - 1}<Icon name="arrow-right" size={11} class="muted" />{/if}
						{/each}
					</div>
				</button>
			{/each}
		</div>
	</section>
</div>

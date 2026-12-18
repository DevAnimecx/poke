<script lang="ts">
	import { smartSuggest, catOf, TOOLS, CATS, metaOf, type ToolIndexEntry } from '$lib/meta';
	import { prefs } from '$lib/stores/prefs.svelte';
	import { theme } from '$lib/stores/theme.svelte';
	import { pwa } from '$lib/stores/pwa.svelte';
	import Icon from './Icon.svelte';
	import { goto } from '$app/navigation';
	import { onMount, tick } from 'svelte';

	let { open = $bindable(false) }: { open: boolean } = $props();
	let query = $state('');
	let active = $state(0);
	let inputEl: HTMLInputElement | undefined = $state();
	let panelEl: HTMLDivElement | undefined = $state();

	type Item = { kind: 'tool'; tool: ToolIndexEntry; hint?: string } | { kind: 'action'; id: string; label: string; icon: string; hint?: string };

	const smart = $derived(query.trim() ? smartSuggest(query) : { tools: [] as ToolIndexEntry[] });
	const recentTools = $derived(prefs.recents.map((s) => metaOf(s)).filter(Boolean) as ToolIndexEntry[]);
	const favTools = $derived(prefs.favorites.slice(0, 6).map((s) => metaOf(s)).filter(Boolean) as ToolIndexEntry[]);

	const ACTIONS: { id: string; label: string; icon: string; hint?: string; kw: string[]; run: () => void }[] = [
		{ id: 'dark', label: 'Toggle dark mode', icon: 'moon', hint: 'Appearance', kw: ['dark', 'light', 'theme', 'mode', 'appearance'], run: () => theme.toggle() },
		{ id: 'install', label: 'Install Poke as an app', icon: 'install', hint: 'PWA', kw: ['install', 'app', 'pwa', 'download', 'desktop'], run: () => { open = false; location.href = '/install'; } },
		{ id: 'tools', label: `Browse all ${TOOLS.length} tools`, icon: 'grid', hint: 'Navigate', kw: ['all', 'tools', 'browse', 'catalog'], run: () => { open = false; goto('/tools'); } },
		{ id: 'pipeline', label: 'Open the pipeline builder', icon: 'layers', hint: 'Smart tools', kw: ['pipeline', 'chain', 'batch', 'flow', 'sequence'], run: () => { open = false; goto('/pipeline'); } },
		{ id: 'fav', label: 'Open favourites', icon: 'favorite', hint: 'Navigate', kw: ['favourites', 'favorites', 'starred', 'saved'], run: () => { open = false; goto('/tools?fav=1'); } },
		{ id: 'privacy', label: 'Read the privacy promise', icon: 'lock', hint: 'About', kw: ['privacy', 'about', 'local', 'safe', 'security'], run: () => { open = false; goto('/about'); } }
	];

	const items = $derived.by((): Item[] => {
		const q = query.trim().toLowerCase();
		if (!q) {
			const list: Item[] = [];
			for (const t of recentTools) list.push({ kind: 'tool', tool: t, hint: 'Recent' });
			for (const t of favTools) if (!list.some((i) => i.kind === 'tool' && i.tool.slug === t.slug)) list.push({ kind: 'tool', tool: t, hint: 'Favourite' });
			for (const t of CATS.flatMap((c) => TOOLS.filter((x) => x.category === c.id)).slice(0, Math.max(0, 6 - list.length))) {
				if (list.length >= 6) break;
				if (!list.some((i) => i.kind === 'tool' && i.tool.slug === t.slug)) list.push({ kind: 'tool', tool: t });
			}
			return list;
		}
		const list: Item[] = smart.tools.slice(0, 14).map((t) => ({ kind: 'tool' as const, tool: t }));
		// "> action" prefix or keyword-matched quick actions
		const acts = ACTIONS.filter((a) => q.startsWith('>') ? a.label.toLowerCase().includes(q.slice(1).trim()) : a.kw.some((k) => k.startsWith(q)));
		for (const a of acts.slice(0, 3)) list.push({ kind: 'action', id: a.id, label: a.label, icon: a.icon, hint: a.hint });
		return list;
	});

	let restoreFocus: HTMLElement | null = null;

	$effect(() => {
		if (open) {
			restoreFocus = (document.activeElement as HTMLElement) || null;
			query = '';
			active = 0;
			setTimeout(() => inputEl?.focus(), 30);
		} else if (restoreFocus) {
			restoreFocus.focus?.();
			restoreFocus = null;
		}
	});
	$effect(() => { void query; active = 0; });

	function runItem(it: Item | undefined) {
		if (!it) return;
		if (it.kind === 'tool') { open = false; goto(`/t/${it.tool.slug}`); }
		else { ACTIONS.find((a) => a.id === it.id)?.run(); }
	}

	async function onKey(e: KeyboardEvent) {
		if (e.key === 'ArrowDown') { e.preventDefault(); active = Math.min(items.length - 1, active + 1); scrollActive(); }
		if (e.key === 'ArrowUp') { e.preventDefault(); active = Math.max(0, active - 1); scrollActive(); }
		if (e.key === 'Enter') { e.preventDefault(); runItem(items[active]); }
		if (e.key === 'Escape') { e.preventDefault(); open = false; }
		if (e.key === 'Tab') {
			const root = panelEl;
			if (!root) return;
			const focusables = [...root.querySelectorAll<HTMLElement>('a[href], button:not([disabled]), input, select, textarea, [tabindex]:not([tabindex="-1"])')].filter((el) => el.offsetParent !== null || el === document.activeElement);
			if (!focusables.length) return;
			const first = focusables[0], last = focusables[focusables.length - 1];
			if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
			else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
		}
	}

	async function scrollActive() {
		await tick();
		panelEl?.querySelector('[data-active="true"]')?.scrollIntoView({ block: 'nearest' });
	}

	onMount(() => prefs.init());
</script>

{#if open}
	<div class="fixed inset-0 z-[90] flex items-start justify-center bg-[#14112a]/45 px-4 pt-[10vh] backdrop-blur-sm" role="presentation" onclick={(e) => { if (e.target === e.currentTarget) open = false; }}>
		<div bind:this={panelEl} class="fade-up relative w-full max-w-xl overflow-hidden rounded-[26px] border" style="background: var(--surface); border-color: var(--border); box-shadow: var(--shadow-pop), 0 40px 90px -30px rgba(10,6,40,.55)" role="dialog" aria-modal="true" aria-label="Command palette">
			<div class="flex items-center gap-3 border-b px-4" style="border-color: var(--border)">
				<Icon name="search" size={18} class="shrink-0" style="color: var(--accent)" />
				<input bind:this={inputEl} bind:value={query} onkeydown={onKey} class="h-14 flex-1 bg-transparent text-base outline-none" style:color="var(--ink)" placeholder={`Search ${TOOLS.length} tools, or type > for actions…`} aria-label="Search tools" autocomplete="off" spellcheck="false" />
				<button type="button" onclick={() => (open = false)} class="grid h-7 w-7 place-items-center rounded-lg hover:bg-[var(--surface-2)]" aria-label="Close search"><Icon name="x" size={14} /></button>
			</div>

			<div class="max-h-[56vh] overflow-y-auto p-2">
				{#if query.trim() && smart.retyped}
					<p class="px-3 pb-1 pt-2 text-[11px] font-medium muted">No exact match — showing results for “{smart.retyped}”</p>
				{/if}
				{#if query.trim() && !items.length}
					<div class="px-4 py-8 text-center">
						<span class="mx-auto grid h-11 w-11 place-items-center rounded-2xl" style="background: var(--surface-2); color: var(--muted)"><Icon name="search" size={18} /></span>
						<p class="mt-3 text-sm font-semibold" style="color: var(--ink)">No tools match “{query.trim()}”</p>
						<p class="muted mt-1 text-xs">Try “compress pdf”, “heic”, “emi”… or type <kbd class="rounded border px-1" style="border-color: var(--border)">></kbd> for quick actions.</p>
					</div>
				{/if}
				{#if items.length}
					<div class="px-3 pb-1 pt-2 text-[11px] font-bold uppercase tracking-[0.12em] muted">{query.trim() ? 'Best matches' : 'Jump back in'}</div>
				{/if}
				{#each items as it, i}
					{#if it.kind === 'tool'}
						<button onclick={() => runItem(it)} onmouseenter={() => (active = i)} data-active={i === active} class="flex w-full items-center gap-3 rounded-2xl px-3 py-2.5 text-left transition-colors" class:bg-[var(--surface-2)]={i === active} aria-label={it.tool.name}>
							<span class="tile-ink grid h-9 w-9 shrink-0 place-items-center pastel-lilac" style="border-radius: 11px; color: var(--ink)">
								<Icon name={catOf(it.tool.category).icon} size={16} />
							</span>
							<span class="min-w-0 flex-1">
								<span class="block truncate text-sm font-semibold" style="color: var(--ink)">{it.tool.name}</span>
								<span class="block truncate text-xs muted">{it.tool.tagline}</span>
							</span>
							{#if it.hint}<span class="hidden shrink-0 rounded-full px-2 py-0.5 text-[10px] font-semibold sm:inline" style="background: var(--accent-soft); color: var(--accent-strong)">{it.hint}</span>{/if}
							<span class="chip hidden shrink-0 sm:inline-flex">{catOf(it.tool.category).name}</span>
						</button>
					{:else}
						<button onclick={() => runItem(it)} onmouseenter={() => (active = i)} data-active={i === active} class="flex w-full items-center gap-3 rounded-2xl px-3 py-2.5 text-left transition-colors" class:bg-[var(--surface-2)]={i === active}>
							<span class="grid h-9 w-9 shrink-0 place-items-center rounded-[11px]" style="background: var(--butter); color: var(--ink)"><Icon name={it.icon} size={16} /></span>
							<span class="min-w-0 flex-1">
								<span class="block truncate text-sm font-semibold" style="color: var(--ink)">{it.label}</span>
								<span class="block text-xs muted">Quick action{it.hint ? ` · ${it.hint}` : ''}</span>
							</span>
							<Icon name="arrow-right" size={14} class="muted shrink-0" />
						</button>
					{/if}
				{/each}

				{#if !query.trim()}
					<div class="mx-1 mt-2 border-t px-2 pb-1 pt-3" style="border-color: var(--border)">
						<div class="text-[11px] font-bold uppercase tracking-[0.12em] muted">Browse all {CATS.length} categories</div>
						<div class="mt-2 grid grid-cols-2 gap-1 sm:grid-cols-3">
							{#each CATS as c, i}
								<a href="/tools/{c.id}" onclick={() => (open = false)} class="flex items-center gap-2 rounded-xl px-2.5 py-2 text-xs font-medium transition-colors hover:bg-[var(--surface-2)]" style="color: var(--text)">
									<span class="grid h-6 w-6 shrink-0 place-items-center rounded-lg {['pastel-lilac','pastel-mint','pastel-butter','pastel-blush','pastel-sky','pastel-peach'][i % 6]}" style="color: var(--ink)"><Icon name={c.icon} size={13} /></span>
									<span class="truncate">{c.name}</span>
								</a>
							{/each}
						</div>
					</div>
				{/if}
			</div>

			<div class="flex items-center gap-4 border-t px-4 py-2.5 text-[11px] muted" style="border-color: var(--border); background: color-mix(in srgb, var(--surface-2) 50%, var(--surface))">
				<span class="flex items-center gap-1"><kbd class="rounded border px-1 py-0.5" style="border-color: var(--border); background: var(--surface)">↑↓</kbd> navigate</span>
				<span class="flex items-center gap-1"><kbd class="rounded border px-1 py-0.5" style="border-color: var(--border); background: var(--surface)">↵</kbd> open</span>
				<span class="hidden items-center gap-1 sm:flex"><kbd class="rounded border px-1 py-0.5" style="border-color: var(--border); background: var(--surface)">></kbd> actions</span>
				{#if !pwa.online}<span class="font-semibold" style="color: var(--accent-strong)">offline — everything still works</span>{/if}
				<span class="ml-auto flex items-center gap-1"><Icon name="lock" size={11} /> local processing</span>
			</div>
		</div>
	</div>
{/if}

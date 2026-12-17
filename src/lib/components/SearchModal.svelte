<script lang="ts">
	import { smartSuggest, catOf, TOOLS, CATS, metaOf, type ToolMeta } from '$lib/meta';
	import { prefs } from '$lib/stores/prefs.svelte';
	import { theme } from '$lib/stores/theme.svelte';
	import { pwa } from '$lib/stores/pwa.svelte';
	import Icon from './Icon.svelte';
	import { goto } from '$app/navigation';
	import { onMount } from 'svelte';

	let { open = $bindable(false) }: { open: boolean } = $props();
	let query = $state('');
	let active = $state(0);
	let inputEl: HTMLInputElement | undefined = $state();

	type Item = { kind: 'tool'; tool: ToolMeta; hint?: string } | { kind: 'action'; id: string; label: string; icon: string; hint?: string };

	const smart = $derived(query.trim() ? smartSuggest(query) : { tools: [] as ToolMeta[] });
	const recentTools = $derived(prefs.recents.map((s) => metaOf(s)).filter(Boolean) as ToolMeta[]);
	const favTools = $derived(prefs.favorites.slice(0, 6).map((s) => metaOf(s)).filter(Boolean) as ToolMeta[]);

	const ACTIONS: { id: string; label: string; icon: string; hint?: string; kw: string[]; run: () => void }[] = [
		{ id: 'dark', label: 'Toggle dark mode', icon: 'moon', hint: 'Appearance', kw: ['dark', 'light', 'theme', 'mode', 'appearance'], run: () => theme.toggle() },
		{ id: 'install', label: 'Install Poke as an app', icon: 'install', hint: 'PWA', kw: ['install', 'app', 'pwa', 'download', 'desktop'], run: () => { open = false; location.href = '/install'; } },
		{ id: 'tools', label: 'Browse all 531 tools', icon: 'grid', hint: 'Navigate', kw: ['all', 'tools', 'browse', 'catalog'], run: () => { open = false; goto('/tools'); } },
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
			for (const t of TOOLS.slice(0, Math.max(0, 8 - list.length))) if (!list.some((i) => i.kind === 'tool' && i.tool.slug === t.slug)) list.push({ kind: 'tool', tool: t });
			return list;
		}
		const list: Item[] = smart.tools.slice(0, 14).map((t) => ({ kind: 'tool' as const, tool: t }));
		// "> action" prefix or keyword-matched quick actions
		const acts = ACTIONS.filter((a) => q.startsWith('>') ? a.label.toLowerCase().includes(q.slice(1).trim()) : a.kw.some((k) => k.startsWith(q)));
		for (const a of acts.slice(0, 3)) list.push({ kind: 'action', id: a.id, label: a.label, icon: a.icon, hint: a.hint });
		return list;
	});

	$effect(() => {
		if (open) {
			query = '';
			active = 0;
			setTimeout(() => inputEl?.focus(), 30);
		}
	});
	$effect(() => { void query; active = 0; });

	function runItem(it: Item | undefined) {
		if (!it) return;
		if (it.kind === 'tool') { open = false; goto(`/t/${it.tool.slug}`); }
		else { ACTIONS.find((a) => a.id === it.id)?.run(); }
	}

	function onKey(e: KeyboardEvent) {
		if (e.key === 'ArrowDown') { e.preventDefault(); active = Math.min(items.length - 1, active + 1); }
		if (e.key === 'ArrowUp') { e.preventDefault(); active = Math.max(0, active - 1); }
		if (e.key === 'Enter') { e.preventDefault(); runItem(items[active]); }
	}

	onMount(() => prefs.init());
</script>

{#if open}
	<div class="fixed inset-0 z-[90] flex items-start justify-center bg-black/40 px-4 pt-[10vh] backdrop-blur-sm">
		<button type="button" class="absolute inset-0 h-full w-full cursor-default" aria-label="Close command palette" tabindex="-1" onclick={() => (open = false)}></button>
		<div class="fade-up relative w-full max-w-xl overflow-hidden rounded-[26px] border-[1.5px] shadow-2xl" style="background: var(--bg); border-color: var(--ink); box-shadow: var(--shadow-hard), 0 30px 60px -30px rgba(0,0,0,.4)" role="dialog" aria-modal="true" aria-label="Command palette">
			<div class="flex items-center gap-3 border-b px-4" style="border-color: var(--border)">
				<Icon name="search" size={18} class="muted" />
				<input bind:this={inputEl} bind:value={query} onkeydown={onKey} class="h-14 flex-1 bg-transparent text-base outline-none" placeholder={`Search ${TOOLS.length} tools, or type > for actions…`} aria-label="Search tools" autocomplete="off" spellcheck="false" />
				<kbd class="rounded-md border px-1.5 py-0.5 text-[10px] muted" style="border-color: var(--border)">ESC</kbd>
			</div>

			<div class="max-h-[56vh] overflow-y-auto p-2">
				{#if query.trim() && smart.retyped}
					<p class="px-3 pb-1 pt-2 text-[11px] font-semibold muted">No exact match — showing results for “{smart.retyped}”</p>
				{/if}
				{#if !query.trim() && !items.length}
					<div class="px-3 pb-1 pt-2 text-[11px] font-bold uppercase tracking-wider muted">Browse categories</div>
					<div class="grid grid-cols-3 gap-1.5 p-1 md:grid-cols-4">
						{#each CATS as c}
							<a href="/tools/{c.id}" onclick={() => (open = false)} class="flex items-center gap-2 rounded-xl px-2.5 py-2 text-xs font-semibold transition-colors hover:bg-[var(--surface-2)]">
								<Icon name={c.icon} size={15} style="color: var(--pop)" /> {c.name}
							</a>
						{/each}
					</div>
				{/if}
				{#if query.trim() && !items.length}
					<p class="px-3 py-8 text-center text-sm muted">No tools match “{query}”. Try “compress pdf”, “heic”, “emi”… or type <kbd class="rounded border px-1" style="border-color: var(--border)">></kbd> for actions.</p>
				{/if}
				{#if items.length}
					<div class="px-3 pb-1 pt-2 text-[11px] font-bold uppercase tracking-wider muted">{query.trim() ? 'Best matches' : 'Jump back in'}</div>
				{/if}
				{#each items as it, i}
					{#if it.kind === 'tool'}
						<button onclick={() => runItem(it)} onmouseenter={() => (active = i)} class="flex w-full items-center gap-3 rounded-2xl px-3 py-2.5 text-left transition-colors" class:bg-[var(--surface-2)]={i === active} aria-label={it.tool.name}>
							<span class="tile-ink grid h-9 w-9 shrink-0 place-items-center" style="background: var(--surface); border-radius: 11px; color: var(--ink)">
								<Icon name={catOf(it.tool.category).icon} size={16} />
							</span>
							<span class="min-w-0 flex-1">
								<span class="block truncate text-sm font-bold" style="color: var(--ink)">{it.tool.name}</span>
								<span class="block truncate text-xs muted">{it.tool.tagline}</span>
							</span>
							{#if it.hint}<span class="hidden shrink-0 rounded-full px-2 py-0.5 text-[10px] font-bold sm:inline" style="background: var(--accent-soft); color: var(--accent-strong)">{it.hint}</span>{/if}
							<span class="chip hidden shrink-0 sm:inline-flex">{catOf(it.tool.category).name}</span>
						</button>
					{:else}
						<button onclick={() => runItem(it)} onmouseenter={() => (active = i)} class="flex w-full items-center gap-3 rounded-2xl px-3 py-2.5 text-left transition-colors" class:bg-[var(--surface-2)]={i === active}>
							<span class="grid h-9 w-9 shrink-0 place-items-center rounded-[11px] border-[1.5px]" style="border-color: var(--ink); background: var(--butter); color: var(--ink)"><Icon name={it.icon} size={16} /></span>
							<span class="min-w-0 flex-1">
								<span class="block truncate text-sm font-bold" style="color: var(--ink)">{it.label}</span>
								<span class="block text-xs muted">Quick action{it.hint ? ` · ${it.hint}` : ''}</span>
							</span>
							<Icon name="arrow-right" size={14} class="muted shrink-0" />
						</button>
					{/if}
				{/each}
			</div>

			<div class="flex items-center gap-4 border-t px-4 py-2.5 text-[11px] muted" style="border-color: var(--border)">
				<span class="flex items-center gap-1"><kbd class="rounded border px-1" style="border-color: var(--border)">↑↓</kbd> navigate</span>
				<span class="flex items-center gap-1"><kbd class="rounded border px-1" style="border-color: var(--border)">↵</kbd> open</span>
				<span class="hidden items-center gap-1 sm:flex"><kbd class="rounded border px-1" style="border-color: var(--border)">></kbd> actions</span>
				{#if !pwa.online}<span class="font-bold" style="color: var(--accent-strong)">offline — everything still works</span>{/if}
				<span class="ml-auto flex items-center gap-1"><Icon name="lock" size={11} /> local processing</span>
			</div>
		</div>
	</div>
{/if}

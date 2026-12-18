<script lang="ts">
	import { page } from '$app/state';
	import { theme } from '$lib/stores/theme.svelte';
	import Icon from './Icon.svelte';
	import { onMount } from 'svelte';
	import { TOOLS } from '$lib/meta';
	import { pwa } from '$lib/stores/pwa.svelte';
	const allToolCount = TOOLS.length;

	let { onSearch }: { onSearch?: () => void } = $props();
	let menuOpen = $state(false);
	let menuEl: HTMLDivElement | undefined = $state();
	let toggleEl: HTMLButtonElement | undefined = $state();

	onMount(() => {
		theme.init();
		pwa.init();
		const onKey = (e: KeyboardEvent) => {
			if (e.key === 'Escape' && menuOpen) menuOpen = false;
		};
		const onPointerDown = (e: PointerEvent) => {
			if (!menuOpen) return;
			const t = e.target as Node;
			if (menuEl?.contains(t) || toggleEl?.contains(t)) return;
			menuOpen = false;
		};
		window.addEventListener('keydown', onKey);
		window.addEventListener('pointerdown', onPointerDown);
		return () => {
			window.removeEventListener('keydown', onKey);
			window.removeEventListener('pointerdown', onPointerDown);
		};
	});

	// Close the mobile menu whenever the route changes.
	$effect(() => {
		page.url.pathname;
		menuOpen = false;
	});

	async function quickInstall() {
		const r = await pwa.promptInstall();
		if (r === 'unavailable') location.href = '/install';
	}

	function setTheme(dark: boolean) {
		if (theme.dark !== dark) theme.toggle();
	}

	const links = [
		{ href: '/tools', label: 'All tools' },
		{ href: '/pipeline', label: 'Pipeline' },
		{ href: '/about', label: 'Privacy' }
	];
	const isActive = (href: string) => (href === '/tools' ? page.url.pathname === '/tools' || page.url.pathname.startsWith('/tools/') || page.url.pathname.startsWith('/t/') : page.url.pathname === href);
</script>

<header class="sticky top-0 z-50 border-b" style="background: color-mix(in srgb, var(--bg) 88%, transparent); backdrop-filter: blur(12px); border-color: color-mix(in srgb, var(--ink) 9%, transparent)">
	<div class="mx-auto grid h-[72px] max-w-6xl grid-cols-[1fr_auto] items-center gap-3 px-4 sm:px-6 lg:grid-cols-[1fr_auto_1fr]">
		<!-- Logo -->
		<a href="/" class="flex w-fit shrink-0 items-center gap-2 text-[21px] font-extrabold tracking-tight" aria-label="Poke home" style:font-family="var(--font-display)">
			<span class="tile-ink h-9 w-9 pastel-lilac text-[color:var(--ink)]" aria-hidden="true" style:border-radius="12px">
				<svg width="17" height="17" viewBox="0 0 24 24" fill="currentColor"><path d="M13 2 3 14h7l-1 8 10-12h-7l1-8z"/></svg>
			</span>
			<span style:color="var(--ink)">Poke</span>
		</a>

		<!-- Center pill nav (lg+) -->
		<nav class="hidden items-center gap-0.5 justify-self-center rounded-full border-[1.5px] py-1.5 pl-2 pr-1.5 lg:flex" style="border-color: var(--ink); background: var(--surface); box-shadow: var(--shadow-card)" aria-label="Main">
			{#each links as l}
				{@const active = isActive(l.href)}
				<a href={l.href} aria-current={active ? 'page' : undefined} class="rounded-full px-3 py-1.5 text-[13px] font-semibold transition-colors hover:bg-[var(--surface-2)] xl:px-3.5 xl:text-sm" style:color={active ? 'var(--ink)' : 'var(--muted)'} style:background={active ? 'var(--surface-2)' : 'transparent'}>{l.label}</a>
			{/each}
			<a href="/tools" class="btn btn-primary ml-1.5 !min-h-9 !px-4 !text-[13px]">Try now</a>
		</nav>

		<div class="flex items-center gap-2 justify-self-end">
			{#if onSearch}
				<button onclick={onSearch} class="flex shrink-0 items-center gap-2 whitespace-nowrap rounded-full border-[1.5px] px-3.5 py-2 text-sm muted transition-colors hover:border-[color:var(--ink)] hover:text-[color:var(--ink)]" style="border-color: var(--border); background: var(--surface); box-shadow: var(--shadow-card)" aria-label="Search tools" aria-keyshortcuts="Control+K">
					<Icon name="search" size={15} />
					<span class="hidden xl:inline">Search {allToolCount} tools…</span>
					<kbd class="hidden rounded-md border px-1.5 py-0.5 text-[10px] xl:inline" style="border-color: var(--border); background: var(--surface-2)">Ctrl K</kbd>
				</button>
			{/if}

			{#if !pwa.installed}
				<button onclick={quickInstall} class="hidden items-center gap-1.5 rounded-full border-[1.5px] px-3.5 py-2 text-xs font-bold transition-transform hover:-translate-y-0.5 sm:flex" style="border-color: var(--ink); background: var(--accent); color: #0c1c22; box-shadow: 2px 3px 0 0 var(--ink)" aria-label="Install Poke app">
					<Icon name="install" size={14} /> <span>Install</span>
				</button>
			{/if}

			<!-- Light / Dark segmented pill -->
			<div class="flex items-center rounded-full border-[1.5px] p-1" style="border-color: var(--border); background: var(--surface); box-shadow: var(--shadow-card)" role="group" aria-label="Colour theme">
				<button onclick={() => setTheme(false)} class="flex items-center gap-1.5 rounded-full px-2.5 py-1.5 text-xs font-bold transition-all" class:text-[color:var(--bg)]={!theme.dark} class:muted={theme.dark} style:background={!theme.dark ? 'var(--ink)' : 'transparent'} aria-label="Switch to light mode" aria-pressed={!theme.dark}>
					<Icon name="sun" size={13} /> <span class="hidden sm:inline">Light</span>
				</button>
				<button onclick={() => setTheme(true)} class="flex items-center gap-1.5 rounded-full px-2.5 py-1.5 text-xs font-bold transition-all" class:text-[color:var(--bg)]={theme.dark} class:muted={!theme.dark} style:background={theme.dark ? 'var(--ink)' : 'transparent'} aria-label="Switch to dark mode" aria-pressed={theme.dark}>
					<Icon name="moon" size={13} /> <span class="hidden sm:inline">Dark</span>
				</button>
			</div>

			<span class="lg:hidden">
				<button bind:this={toggleEl} onclick={() => (menuOpen = !menuOpen)} class="tile-ink grid h-10 w-10 place-items-center" style="background: var(--surface); color: var(--ink); border-radius: 14px" aria-label="Menu" aria-expanded={menuOpen} aria-controls="mobile-menu">
					<Icon name={menuOpen ? 'x' : 'menu'} size={18} />
				</button>
			</span>
		</div>
	</div>
	{#if menuOpen}
		<div bind:this={menuEl} id="mobile-menu" class="fade-up relative z-50 mx-4 mb-3 rounded-2xl border-[1.5px] p-2 lg:hidden" style="border-color: var(--ink); background: var(--surface); box-shadow: var(--shadow-hard)">
			{#each links as l}
				{@const active = isActive(l.href)}
				<a href={l.href} onclick={() => (menuOpen = false)} class="flex items-center justify-between rounded-xl px-3 py-3 text-sm font-semibold transition-colors hover:bg-[var(--surface-2)]" style:background={active ? 'var(--surface-2)' : 'transparent'} style:color={active ? 'var(--ink)' : 'var(--text)'} aria-current={active ? 'page' : undefined}>
					{l.label}
					<Icon name="arrow-right" size={14} class="muted" />
				</a>
			{/each}
			<a href="/tools" onclick={() => (menuOpen = false)} class="btn btn-primary mt-1.5 w-full justify-center">Browse all {allToolCount} tools <Icon name="arrow-right" size={14} /></a>
		</div>
	{/if}
</header>

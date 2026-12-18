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
		{ href: '/guides', label: 'Guides' },
		{ href: '/about', label: 'Privacy' }
	];
	const isActive = (href: string) =>
		href === '/tools'
			? page.url.pathname === '/tools' || page.url.pathname.startsWith('/tools/') || page.url.pathname.startsWith('/t/')
			: href === '/guides'
				? page.url.pathname.startsWith('/guides') || page.url.pathname === '/faq'
				: page.url.pathname === href;
</script>

<header class="sticky top-0 z-50 border-b" style="background: color-mix(in srgb, var(--bg) 86%, transparent); backdrop-filter: saturate(1.4) blur(14px); border-color: color-mix(in srgb, var(--ink) 8%, transparent)">
	<div class="mx-auto grid h-[72px] max-w-6xl grid-cols-[1fr_auto] items-center gap-3 px-4 sm:px-6 lg:grid-cols-[1fr_auto_1fr]">
		<!-- Logo -->
		<a href="/" class="flex w-fit shrink-0 items-center gap-2.5 text-[22px] font-bold tracking-tight" aria-label="Poke home" style:font-family="var(--font-display)">
			<span class="grid h-9 w-9 place-items-center rounded-[12px] text-white" style="background: linear-gradient(145deg, var(--accent) 0%, var(--accent-strong) 100%); box-shadow: 0 8px 16px -8px color-mix(in srgb, var(--accent) 80%, transparent), 0 1px 0 rgba(255,255,255,.35) inset" aria-hidden="true">
				<svg width="17" height="17" viewBox="0 0 24 24" fill="currentColor"><path d="M13 2 3 14h7l-1 8 10-12h-7l1-8z"/></svg>
			</span>
			<span style:color="var(--ink)">Poke</span>
			<span class="mt-0.5 hidden rounded-full px-2 py-0.5 text-[10px] font-bold tracking-wide sm:inline" style="background: var(--accent-soft); color: var(--accent-strong)">{allToolCount} tools</span>
		</a>

		<!-- Center pill nav (lg+) -->
		<nav class="hidden items-center gap-0.5 justify-self-center rounded-full border p-1.5 lg:flex" style="border-color: var(--border); background: color-mix(in srgb, var(--surface) 88%, transparent); box-shadow: var(--shadow-card)" aria-label="Main">
			{#each links as l}
				{@const active = isActive(l.href)}
				<a href={l.href} aria-current={active ? 'page' : undefined} class="rounded-full px-3.5 py-1.5 text-[13px] font-medium transition-colors hover:text-[color:var(--ink)] xl:px-4" style:color={active ? 'var(--ink)' : 'var(--muted)'} style:background={active ? 'var(--surface-2)' : 'transparent'}>{l.label}</a>
			{/each}
			<a href="/tools" class="btn btn-primary ml-1.5 !min-h-9 !px-4 !text-[13px]">Try now</a>
		</nav>

		<div class="flex items-center gap-2 justify-self-end">
			{#if onSearch}
				<button onclick={onSearch} class="flex shrink-0 items-center gap-2 whitespace-nowrap rounded-full border px-3.5 py-2 text-sm muted transition-all hover:text-[color:var(--ink)]" style="border-color: var(--border); background: var(--surface); box-shadow: var(--shadow-xs)" aria-label="Search tools" aria-keyshortcuts="Control+K">
					<Icon name="search" size={15} />
					<span class="hidden xl:inline">Search {allToolCount} tools…</span>
					<kbd class="hidden rounded-md border px-1.5 py-0.5 text-[10px] font-semibold xl:inline" style="border-color: var(--border); background: var(--surface-2); color: var(--muted)">Ctrl K</kbd>
				</button>
			{/if}

			{#if !pwa.installed}
				<button onclick={quickInstall} class="hidden items-center gap-1.5 rounded-full border px-3.5 py-2 text-xs font-semibold transition-all hover:-translate-y-px sm:flex" style="border-color: color-mix(in srgb, var(--accent) 28%, var(--border)); background: var(--accent-soft); color: var(--accent-strong)" aria-label="Install Poke app">
					<Icon name="install" size={14} /> <span>Install</span>
				</button>
			{/if}

			<!-- Light / Dark segmented pill -->
			<div class="flex items-center rounded-full border p-1" style="border-color: var(--border); background: var(--surface); box-shadow: var(--shadow-xs)" role="group" aria-label="Colour theme">
				<button onclick={() => setTheme(false)} class="flex items-center gap-1.5 rounded-full px-2.5 py-1.5 text-xs font-semibold transition-all" class:text-[color:var(--bg)]={!theme.dark} class:muted={theme.dark} style:background={!theme.dark ? 'var(--ink)' : 'transparent'} aria-label="Switch to light mode" aria-pressed={!theme.dark}>
					<Icon name="sun" size={13} /> <span class="hidden sm:inline">Light</span>
				</button>
				<button onclick={() => setTheme(true)} class="flex items-center gap-1.5 rounded-full px-2.5 py-1.5 text-xs font-semibold transition-all" class:text-[color:var(--bg)]={theme.dark} class:muted={!theme.dark} style:background={theme.dark ? 'var(--ink)' : 'transparent'} aria-label="Switch to dark mode" aria-pressed={theme.dark}>
					<Icon name="moon" size={13} /> <span class="hidden sm:inline">Dark</span>
				</button>
			</div>

			<span class="lg:hidden">
				<button bind:this={toggleEl} onclick={() => (menuOpen = !menuOpen)} class="grid h-10 w-10 place-items-center rounded-[13px] border transition-colors" style="background: var(--surface); border-color: var(--border); color: var(--ink)" aria-label="Menu" aria-expanded={menuOpen} aria-controls="mobile-menu">
					<Icon name={menuOpen ? 'x' : 'menu'} size={18} />
				</button>
			</span>
		</div>
	</div>
	{#if menuOpen}
		<div bind:this={menuEl} id="mobile-menu" class="fade-up relative z-50 mx-4 mb-3 rounded-[22px] border p-2 lg:hidden" style="border-color: var(--border); background: var(--surface); box-shadow: var(--shadow-pop)">
			{#each links as l}
				{@const active = isActive(l.href)}
				<a href={l.href} onclick={() => (menuOpen = false)} class="flex items-center justify-between rounded-2xl px-3.5 py-3 text-sm font-semibold transition-colors hover:bg-[var(--surface-2)]" style:background={active ? 'var(--surface-2)' : 'transparent'} style:color={active ? 'var(--ink)' : 'var(--text)'} aria-current={active ? 'page' : undefined}>
					{l.label}
					<Icon name="arrow-right" size={14} class="muted" />
				</a>
			{/each}
			<a href="/tools" onclick={() => (menuOpen = false)} class="btn btn-primary mt-1.5 w-full justify-center">Browse all {allToolCount} tools <Icon name="arrow-right" size={14} /></a>
		</div>
	{/if}
</header>

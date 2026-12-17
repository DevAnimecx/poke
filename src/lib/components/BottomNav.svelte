<script lang="ts">
	import { page } from '$app/state';
	import Icon from './Icon.svelte';

	let { onSearch }: { onSearch: () => void } = $props();

	const tabs = [
		{ href: '/', label: 'Home', icon: 'home' },
		{ href: '/tools', label: 'Tools', icon: 'grid' },
		{ href: '/pipeline', label: 'Pipeline', icon: 'layers' },
		{ href: '/install', label: 'Install', icon: 'install' }
	];
	const path = $derived(page.url.pathname);
	function isActive(href: string) {
		if (href === '/') return path === '/';
		if (href === '/tools') return path === '/tools' || path.startsWith('/t/') || path.startsWith('/tools/');
		return path.startsWith(href);
	}
</script>

<!-- Native-app style bottom tab bar (mobile only) -->
<nav class="fixed inset-x-0 bottom-0 z-40 px-3 pb-3 lg:hidden" aria-label="Mobile navigation" style="padding-bottom: max(0.75rem, env(safe-area-inset-bottom))">
	<div class="mx-auto flex max-w-md items-center justify-between rounded-[22px] border-[1.5px] p-1.5" style="border-color: var(--ink); background: color-mix(in srgb, var(--surface) 94%, transparent); backdrop-filter: blur(12px); box-shadow: var(--shadow-hard), 0 18px 40px -20px rgba(0,0,0,.35)">
		{#each tabs.slice(0, 2) as t}
			<a href={t.href} class="flex flex-1 flex-col items-center gap-0.5 rounded-[16px] px-1 py-1.5 text-[10px] font-bold transition-all" class:text-[color:var(--ink)]={isActive(t.href)} class:muted={!isActive(t.href)} style:background={isActive(t.href) ? 'var(--surface-2)' : 'transparent'} aria-current={isActive(t.href) ? 'page' : undefined}>
				<Icon name={t.icon} size={19} strokeWidth={isActive(t.href) ? 2.5 : 2} />
				{t.label}
			</a>
		{/each}
		<button onclick={onSearch} class="tile-ink grid h-11 w-11 shrink-0 place-items-center" style="background: var(--accent); color: #0c1c22; border-radius: 15px" aria-label="Search tools">
			<Icon name="search" size={20} strokeWidth={2.5} />
		</button>
		{#each tabs.slice(2) as t}
			<a href={t.href} class="flex flex-1 flex-col items-center gap-0.5 rounded-[16px] px-1 py-1.5 text-[10px] font-bold transition-all" class:text-[color:var(--ink)]={isActive(t.href)} class:muted={!isActive(t.href)} style:background={isActive(t.href) ? 'var(--surface-2)' : 'transparent'} aria-current={isActive(t.href) ? 'page' : undefined}>
				<Icon name={t.icon} size={19} strokeWidth={isActive(t.href) ? 2.5 : 2} />
				{t.label}
			</a>
		{/each}
	</div>
</nav>

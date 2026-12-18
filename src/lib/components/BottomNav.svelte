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
	<div class="mx-auto flex max-w-md items-center justify-between rounded-[24px] border p-1.5" style="border-color: var(--border); background: color-mix(in srgb, var(--surface) 92%, transparent); backdrop-filter: saturate(1.4) blur(16px); box-shadow: var(--shadow-pop)">
		{#each tabs.slice(0, 2) as t}
			<a href={t.href} class="flex flex-1 flex-col items-center gap-0.5 rounded-[17px] px-1 py-1.5 text-[10px] font-semibold transition-all" class:text-[color:var(--ink)]={isActive(t.href)} class:muted={!isActive(t.href)} style:background={isActive(t.href) ? 'var(--surface-2)' : 'transparent'} aria-current={isActive(t.href) ? 'page' : undefined}>
				<Icon name={t.icon} size={19} strokeWidth={isActive(t.href) ? 2.5 : 2} />
				{t.label}
			</a>
		{/each}
		<button onclick={onSearch} class="grid h-11 w-11 shrink-0 place-items-center rounded-[16px] text-white" style="background: linear-gradient(145deg, var(--accent) 0%, var(--accent-strong) 100%); box-shadow: 0 10px 20px -8px color-mix(in srgb, var(--accent) 80%, transparent)" aria-label="Search tools">
			<Icon name="search" size={20} strokeWidth={2.5} />
		</button>
		{#each tabs.slice(2) as t}
			<a href={t.href} class="flex flex-1 flex-col items-center gap-0.5 rounded-[17px] px-1 py-1.5 text-[10px] font-semibold transition-all" class:text-[color:var(--ink)]={isActive(t.href)} class:muted={!isActive(t.href)} style:background={isActive(t.href) ? 'var(--surface-2)' : 'transparent'} aria-current={isActive(t.href) ? 'page' : undefined}>
				<Icon name={t.icon} size={19} strokeWidth={isActive(t.href) ? 2.5 : 2} />
				{t.label}
			</a>
		{/each}
	</div>
</nav>

<script lang="ts">
	import type { ToolIndexEntry } from '$lib/meta';
	import { catOf } from '$lib/meta';
	import Icon from './Icon.svelte';

	let { tool, showCategory = false, compact = false }: { tool: ToolIndexEntry; showCategory?: boolean; compact?: boolean } = $props();

	const PASTELS = ['pastel-lilac', 'pastel-mint', 'pastel-butter', 'pastel-blush', 'pastel-sky', 'pastel-peach'];
	const pastel = $derived(PASTELS[(tool.slug.split('').reduce((a, c) => a + c.charCodeAt(0), 0)) % PASTELS.length]);
</script>

<a
	href="/t/{tool.slug}"
	class="group surface card-lift {compact ? '!flex items-center gap-3 !rounded-2xl p-3' : '!flex items-start gap-3.5 !rounded-[20px] p-3.5'}"
	aria-label={tool.name}
>
	<span class="tile-ink {pastel} {compact ? 'h-9 w-9 !rounded-[11px]' : 'h-10 w-10 !rounded-[13px]'} shrink-0" style="color: var(--ink)">
		<Icon name={catOf(tool.category).icon} size={compact ? 17 : 18} />
	</span>
	<span class="min-w-0 flex-1">
		<span class="flex items-start gap-2">
			<span class="min-w-0 flex-1 {compact ? 'truncate text-sm' : 'text-[14.5px]'} font-semibold leading-snug" style:color="var(--ink)">{tool.name}</span>
			{#if tool.live}
				<span class="mt-0.5 shrink-0 rounded-full px-1.5 py-0.5 text-[9.5px] font-bold uppercase tracking-wide" style="background: var(--accent-soft); color: var(--accent-strong)">Live</span>
			{/if}
			{#if !compact}
				<Icon name="arrow-right" size={14} class="mt-0.5 shrink-0 opacity-0 transition-all duration-150 group-hover:translate-x-0.5 group-hover:opacity-100" style="color: var(--accent)" />
			{/if}
		</span>
		{#if !compact}
			<span class="muted mt-1 block text-[12.5px] leading-snug line-clamp-2">{tool.tagline}</span>
		{/if}
		{#if showCategory && !compact}
			<span class="chip mt-2.5 !py-0.5 !text-[10.5px]">{catOf(tool.category).name}</span>
		{/if}
	</span>
	{#if compact}
		<Icon name="chevron-right" size={15} class="muted shrink-0 transition-transform duration-150 group-hover:translate-x-0.5" />
	{/if}
</a>

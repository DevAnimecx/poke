<script lang="ts">
	import type { ToolMeta } from '$lib/meta';
	import { catOf } from '$lib/meta';
	import Icon from './Icon.svelte';

	let { tool, showCategory = false, compact = false }: { tool: ToolMeta; showCategory?: boolean; compact?: boolean } = $props();

	const PASTELS = ['pastel-lilac', 'pastel-mint', 'pastel-butter', 'pastel-blush', 'pastel-sky', 'pastel-peach'];
	const pastel = $derived(PASTELS[(tool.slug.split('').reduce((a, c) => a + c.charCodeAt(0), 0)) % PASTELS.length]);
</script>

<a
	href="/t/{tool.slug}"
	class="group surface {compact ? 'flex items-center gap-3 !rounded-2xl p-3' : 'flex items-start gap-3.5 !rounded-[20px] p-3.5'} transition-all duration-150 hover:-translate-x-0.5 hover:-translate-y-0.5 hover:border-[color:var(--ink)] hover:!shadow-[var(--shadow-hard)]"
>
	<span class="tile-ink {pastel} {compact ? 'h-9 w-9 !rounded-[11px]' : 'h-10 w-10 !rounded-[13px]'} shrink-0" style="color: var(--ink)">
		<Icon name={catOf(tool.category).icon} size={compact ? 17 : 18} />
	</span>
	<span class="min-w-0 flex-1">
		<span class="flex items-start gap-2">
			<span class="min-w-0 flex-1 {compact ? 'truncate text-sm' : 'text-[14.5px]'} font-bold leading-snug" style:color="var(--ink)">{tool.name}</span>
			{#if !compact}
				<Icon name="arrow-right" size={14} class="muted mt-0.5 shrink-0 opacity-0 transition-all duration-150 group-hover:translate-x-0.5 group-hover:opacity-100" />
			{/if}
		</span>
		{#if !compact}
			<span class="muted mt-0.5 block text-[12.5px] leading-snug line-clamp-2">{tool.tagline}</span>
		{/if}
		{#if showCategory && !compact}
			<span class="chip mt-2 !py-0.5 !text-[10.5px]">{catOf(tool.category).name}</span>
		{/if}
	</span>
	{#if compact}
		<Icon name="chevron-right" size={15} class="muted shrink-0 transition-transform duration-150 group-hover:translate-x-0.5" />
	{/if}
</a>

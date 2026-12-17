<script lang="ts">
	import type { ToolMeta } from '$lib/meta';
	import { catOf } from '$lib/meta';
	import Icon from './Icon.svelte';

	let { tool, showCategory = false, compact = false }: { tool: ToolMeta; showCategory?: boolean; compact?: boolean } = $props();

	const PASTELS = ['pastel-lilac', 'pastel-mint', 'pastel-butter', 'pastel-blush', 'pastel-sky', 'pastel-peach'];
	const pastel = $derived(PASTELS[(tool.slug.split('').reduce((a, c) => a + c.charCodeAt(0), 0)) % PASTELS.length]);
</script>

<a href="/t/{tool.slug}" class="group surface {compact ? 'flex items-center gap-3 !rounded-2xl p-3' : 'flex flex-col gap-3 p-4'} transition-all hover:-translate-y-0.5 hover:-translate-x-0.5 hover:border-[color:var(--ink)] hover:!shadow-[var(--shadow-hard)]">
	<span class="tile-ink {pastel} {compact ? 'h-9 w-9 !rounded-[11px]' : 'h-11 w-11'}" style="color: var(--ink)">
		<Icon name={catOf(tool.category).icon} size={compact ? 17 : 20} />
	</span>
	<span class="min-w-0 flex-1">
		<span class="block truncate {compact ? 'text-sm' : 'text-[15px]'} font-bold leading-snug" style:color="var(--ink)">{tool.name}</span>
		{#if !compact}
			<span class="muted mt-1 block text-[13px] leading-snug line-clamp-2">{tool.tagline}</span>
		{/if}
	</span>
	{#if showCategory && !compact}
		<span class="chip w-fit">{catOf(tool.category).name}</span>
	{/if}
	{#if compact}
		<Icon name="chevron-right" size={15} class="muted shrink-0" />
	{/if}
</a>

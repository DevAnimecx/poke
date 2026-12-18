<script lang="ts">
	import { onMount } from 'svelte';
	import Icon from './Icon.svelte';

	interface Props {
		accept?: string;
		multiple?: boolean;
		label?: string;
		hint?: string;
		/** Compact variant for tool pages. */
		compact?: boolean;
		onfiles: (files: File[]) => void;
	}
	let { accept = '', multiple = false, label = 'Drop any file here', hint = 'or click to browse — or paste from your clipboard', compact = false, onfiles }: Props = $props();

	let dragDepth = $state(0);
	let inputEl: HTMLInputElement | undefined = $state();
	let dragging = $derived(dragDepth > 0);

	function emit(files: FileList | File[] | null) {
		if (!files) return;
		const arr = [...files];
		if (arr.length) onfiles(multiple ? arr : [arr[0]]);
	}

	function onDrop(e: DragEvent) {
		e.preventDefault();
		dragDepth = 0;
		const items = e.dataTransfer?.items;
		if (items && items.length && (items[0] as any).webkitGetAsEntry) {
			// Support dropped folders by reading entries (non-recursive is fine for most cases)
			const entries: any[] = [];
			for (const it of items) { const entry = (it as any).webkitGetAsEntry?.(); if (entry) entries.push(entry); }
			if (entries.some((en) => en.isDirectory)) { collectEntries(entries).then((files) => files.length && onfiles(files)); return; }
		}
		emit(e.dataTransfer?.files ?? null);
	}

	async function collectEntries(entries: any[]): Promise<File[]> {
		const out: File[] = [];
		const readAll = async (reader: any): Promise<any[]> => new Promise((res) => { const all: any[] = []; const read = () => reader.readEntries((batch: any[]) => { if (!batch.length) res(all); else { all.push(...batch); read(); } }); read(); });
		for (const entry of entries) {
			if (entry.isFile) { out.push(await new Promise<File>((res) => entry.file((f: File) => res(f)))); }
			else if (entry.isDirectory) { const kids = await readAll(entry.createReader()); out.push(...(await collectEntries(kids))); }
		}
		return out;
	}

	function onPaste(e: ClipboardEvent) {
		const files = e.clipboardData?.files;
		if (files && files.length) emit(files);
	}

	onMount(() => {
		window.addEventListener('paste', onPaste);
		return () => window.removeEventListener('paste', onPaste);
	});
</script>

<div
	class="dropzone relative {compact ? '' : 'py-1'}"
	class:drag-active={dragging}
	role="button"
	tabindex="0"
	aria-label="{label} — click or press Enter to browse files"
	onclick={() => inputEl?.click()}
	onkeydown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); inputEl?.click(); } }}
	ondragenter={(e) => { e.preventDefault(); dragDepth++; }}
	ondragover={(e) => { e.preventDefault(); }}
	ondragleave={(e) => { e.preventDefault(); dragDepth = Math.max(0, dragDepth - 1); }}
	ondrop={onDrop}
>
	<input bind:this={inputEl} type="file" class="sr-only" {accept} {multiple} tabindex="-1" aria-hidden="true" onchange={(e) => { emit(e.currentTarget.files); e.currentTarget.value = ''; }} />
	<div class="dropzone-inner flex flex-col items-center justify-center gap-4 text-center transition-all {compact ? 'rounded-[22px] border border-dashed px-4 py-9' : 'rounded-[30px] border-2 border-dashed px-6 py-14 sm:py-16'}" style="border-color: color-mix(in srgb, var(--accent) 32%, var(--border-strong)); background: linear-gradient(180deg, var(--surface) 0%, color-mix(in srgb, var(--accent-soft) 36%, var(--surface)) 100%); box-shadow: var(--shadow-card)">
		<div class="grid place-items-center {compact ? 'h-12 w-12' : 'h-[68px] w-[68px]'} rounded-[20px] text-white" style="background: linear-gradient(145deg, var(--accent) 0%, var(--accent-strong) 100%); box-shadow: 0 14px 28px -12px color-mix(in srgb, var(--accent) 75%, transparent)">
			<Icon name="upload" size={compact ? 22 : 28} />
		</div>
		<div>
			<p class="font-semibold {compact ? 'text-lg' : 'text-2xl sm:text-[2rem]'}" style="color: var(--ink); font-family: var(--font-display); letter-spacing: -0.02em">{dragging ? 'Release to drop' : label}</p>
			{#if hint}<p class="muted mx-auto mt-1.5 max-w-md text-sm">{hint}</p>{/if}
		</div>
		{#if !compact}
			<span class="btn btn-cyan pointer-events-none px-7" aria-hidden="true">
				<Icon name="upload" size={16} /> Choose file{multiple ? 's' : ''}
			</span>
		{/if}
	</div>
</div>

<script lang="ts">
	/**
	 * Interactive crop drag-box: shows the image with a draggable rectangle.
	 * Emits trim percentages (top/bottom/left/right) matching the crop-image options.
	 */
	import { onDestroy, onMount } from 'svelte';

	let {
		file,
		top = 0,
		bottom = 0,
		left = 0,
		right = 0,
		onchange
	}: {
		file: File;
		top: number;
		bottom: number;
		left: number;
		right: number;
		onchange: (v: { top: number; bottom: number; left: number; right: number }) => void;
	} = $props();

	let url = $state('');
	let natural = $state({ w: 0, h: 0 });
	let boxEl = $state<HTMLDivElement | null>(null);

	$effect(() => {
		const u = URL.createObjectURL(file);
		url = u;
		const img = new Image();
		img.onload = () => { natural = { w: img.naturalWidth, h: img.naturalHeight }; };
		img.src = u;
		return () => URL.revokeObjectURL(u);
	});

	// The page may reload scrolled down (SvelteKit restores scroll) — bring the crop
	// stage into view as soon as an image is picked so it is ready to drag.
	onMount(() => {
		requestAnimationFrame(() => boxEl?.scrollIntoView({ block: 'center' }));
	});

	type Mode = 'move' | 'n' | 's' | 'e' | 'w' | 'nw' | 'ne' | 'sw' | 'se' | 'new' | null;
	let drag = $state<{ mode: Mode; startX: number; startY: number; orig: { top: number; bottom: number; left: number; right: number } } | null>(null);

	const clamp = (n: number, a: number, b: number) => Math.max(a, Math.min(b, n));

	// Rect in % of the full image: left%, top%, width%, height%
	const rect = $derived({
		l: left,
		t: top,
		w: Math.max(2, 100 - left - right),
		h: Math.max(2, 100 - top - bottom)
	});

	function pos(e: PointerEvent) {
		const el = boxEl!;
		const r = el.getBoundingClientRect();
		return { x: clamp(((e.clientX - r.left) / r.width) * 100, 0, 100), y: clamp(((e.clientY - r.top) / r.height) * 100, 0, 100) };
	}

	function start(e: PointerEvent, mode: Mode) {
		e.preventDefault();
		e.stopPropagation();
		(e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId);
		drag = { mode, startX: e.clientX, startY: e.clientY, orig: { top, bottom, left, right } };
	}

	function startNew(e: PointerEvent) {
		// drag on the dimmed area → draw a fresh rectangle
		if (drag) return;
		const p = pos(e);
		drag = { mode: 'new', startX: e.clientX, startY: e.clientY, orig: { top: p.y, left: p.x, bottom: 0, right: 0 } };
		onchange({ top: Math.round(p.y), left: Math.round(p.x), bottom: Math.round(100 - p.y), right: Math.round(100 - p.x) });
		(e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId);
	}

	function move(e: PointerEvent) {
		if (!drag || !boxEl) return;
		const r = boxEl.getBoundingClientRect();
		const dx = ((e.clientX - drag.startX) / r.width) * 100;
		const dy = ((e.clientY - drag.startY) / r.height) * 100;
		const o = drag.orig;
		let l = o.left, t = o.top, rr = o.right, b = o.bottom;
		const MIN = 3;
		const m = drag.mode;
		if (m === 'new') {
			const nx = clamp(((e.clientX - r.left) / r.width) * 100, 0, 100);
			const ny = clamp(((e.clientY - r.top) / r.height) * 100, 0, 100);
			const l2 = Math.min(o.left, nx), t2 = Math.min(o.top, ny);
			const r2 = Math.max(o.left, nx), b2 = Math.max(o.top, ny);
			l = l2; t = t2; rr = 100 - r2; b = 100 - b2;
			if (100 - l - rr < MIN) rr = Math.max(0, 100 - l - MIN);
			if (100 - t - b < MIN) b = Math.max(0, 100 - t - MIN);
		} else if (m === 'move') {
			const w = 100 - o.left - o.right, h = 100 - o.top - o.bottom;
			l = clamp(o.left + dx, 0, 100 - w);
			t = clamp(o.top + dy, 0, 100 - h);
			rr = 100 - l - w; b = 100 - t - h;
		} else if (m) {
			if (m.includes('w')) l = clamp(o.left + dx, 0, 100 - o.right - MIN);
			if (m.includes('e')) rr = clamp(o.right - dx, 0, 100 - o.left - MIN);
			if (m.includes('n')) t = clamp(o.top + dy, 0, 100 - o.bottom - MIN);
			if (m.includes('s')) b = clamp(o.bottom - dy, 0, 100 - o.top - MIN);
		}
		onchange({ top: Math.round(t), bottom: Math.round(b), left: Math.round(l), right: Math.round(rr) });
	}

	function end() { drag = null; }

	onDestroy(() => drag = null);
</script>

<div class="space-y-2">
	<div class="flex items-center justify-between text-xs muted">
		<span class="font-semibold">Drag the box to choose the crop area</span>
		<span class="font-mono">{Math.round(100 - left - right)}% × {Math.round(100 - top - bottom)}%</span>
	</div>
	<div
		class="crop-stage relative w-full touch-none overflow-hidden rounded-xl border select-none"
		style="border-color: var(--border); background: var(--surface-2); cursor: crosshair;{natural.w ? '' : ' min-height: 220px;'}"
		bind:this={boxEl}
		onpointerdown={startNew}
		onpointermove={move}
		onpointerup={end}
		onpointercancel={end}
		role="application"
		aria-label="Crop area preview — drag the rectangle handles or the shaded area"
	>
		{#if url}
			<img src={url} alt="" class="pointer-events-none block max-h-[420px] w-full object-contain" draggable="false" />
		{/if}
		<!-- dimmed overlay via 4 panels around the crop rect -->
		<div class="pointer-events-none absolute inset-0">
			<div class="absolute left-0 top-0 bg-black/50" style="width:100%;height:{rect.t}%"></div>
			<div class="absolute left-0 bg-black/50" style="top:{rect.t + rect.h}%;width:100%;height:{Math.max(0, 100 - rect.t - rect.h)}%"></div>
			<div class="absolute left-0 bg-black/50" style="top:{rect.t}%;width:{rect.l}%;height:{rect.h}%"></div>
			<div class="absolute bg-black/50" style="top:{rect.t}%;left:{rect.l + rect.w}%;width:{Math.max(0, 100 - rect.l - rect.w)}%;height:{rect.h}%"></div>
		</div>
		<!-- crop rectangle -->
		<div
			class="absolute cursor-move"
			style="left:{rect.l}%;top:{rect.t}%;width:{rect.w}%;height:{rect.h}%;box-shadow:0 0 0 2px #35c9e8 inset; background: transparent"
			onpointerdown={(e) => {
				// A full-size box cannot be "moved" (there is nowhere to move it) — dragging inside it
				// starts a fresh crop rectangle instead, so the initial drag-to-select gesture works.
				if (rect.w >= 99.5 && rect.h >= 99.5) startNew(e);
				else start(e, 'move');
			}}
			role="slider"
			aria-label="Move crop area"
			aria-valuenow={rect.l}
			tabindex="-1"
		>
			<!-- handles -->
			<button type="button" class="crop-handle" style="left:0;top:0;cursor:nwse-resize" onpointerdown={(e) => start(e, 'nw')} aria-label="Resize top-left"></button>
			<button type="button" class="crop-handle" style="right:0;top:0;cursor:nesw-resize" onpointerdown={(e) => start(e, 'ne')} aria-label="Resize top-right"></button>
			<button type="button" class="crop-handle" style="left:0;bottom:0;cursor:nesw-resize" onpointerdown={(e) => start(e, 'sw')} aria-label="Resize bottom-left"></button>
			<button type="button" class="crop-handle" style="right:0;bottom:0;cursor:nwse-resize" onpointerdown={(e) => start(e, 'se')} aria-label="Resize bottom-right"></button>
			<button type="button" class="crop-handle" style="left:50%;top:0;margin-left:-12px;cursor:ns-resize;width:24px;height:8px" onpointerdown={(e) => start(e, 'n')} aria-label="Resize top"></button>
			<button type="button" class="crop-handle" style="left:50%;bottom:0;margin-left:-12px;cursor:ns-resize;width:24px;height:8px" onpointerdown={(e) => start(e, 's')} aria-label="Resize bottom"></button>
			<button type="button" class="crop-handle" style="top:50%;left:0;margin-top:-12px;cursor:ew-resize;width:8px;height:24px" onpointerdown={(e) => start(e, 'w')} aria-label="Resize left"></button>
			<button type="button" class="crop-handle" style="top:50%;right:0;margin-top:-12px;cursor:ew-resize;width:8px;height:24px" onpointerdown={(e) => start(e, 'e')} aria-label="Resize right"></button>
		</div>
	</div>
	<div class="flex items-center justify-between">
		<p class="text-xs muted">Or fine-tune with the sliders below · {natural.w}×{natural.h}px source</p>
		<button type="button" class="text-xs font-bold hover:underline" style="color: var(--accent-strong)" onclick={() => onchange({ top: 0, bottom: 0, left: 0, right: 0 })}>Reset</button>
	</div>
</div>

<style>
	.crop-handle {
		position: absolute;
		width: 14px;
		height: 14px;
		border-radius: 3px;
		background: #35c9e8;
		border: 2px solid #ffffff;
		box-shadow: 0 1px 3px rgb(0 0 0 / 0.5);
		transform: translate(-50%, -50%);
		left: 0;
		top: 0;
		touch-action: none;
	}
	/* corner handles: nudge back onto the corner */
	.crop-handle:nth-of-type(1) { left: 0; top: 0; }
	.crop-handle:nth-of-type(2) { left: 100%; top: 0; }
	.crop-handle:nth-of-type(3) { left: 0; top: 100%; }
	.crop-handle:nth-of-type(4) { left: 100%; top: 100%; }
	.crop-handle:nth-of-type(5) { left: 50%; top: 0; transform: translate(-50%, -50%); }
	.crop-handle:nth-of-type(6) { left: 50%; top: 100%; transform: translate(-50%, -50%); }
	.crop-handle:nth-of-type(7) { left: 0; top: 50%; transform: translate(-50%, -50%); }
	.crop-handle:nth-of-type(8) { left: 100%; top: 50%; transform: translate(-50%, -50%); }
</style>

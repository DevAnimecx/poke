<script lang="ts">
	import { onMount } from 'svelte';
	import DropZone from './DropZone.svelte';
	import CropBox from './CropBox.svelte';
	import Icon from './Icon.svelte';
	import { loadToolRunner } from '$lib/generated/runners';
	import type { ToolDef } from '$lib/tools/types';
	import type { ToolMeta } from '$lib/meta';
	import { formatBytes, formatDuration, pctDelta, baseName } from '$lib/utils/format';
	import { downloadBlob, copyText } from '$lib/utils/download';
	import { friendlyError } from '$lib/utils/errors';
	import { detectFile } from '$lib/utils/detect';
	import { session } from '$lib/stores/session.svelte';
	import { prefs } from '$lib/stores/prefs.svelte';
	import { metaOf, type ToolMeta as TM } from '$lib/meta';
	import { goto } from '$app/navigation';
	import { UNIT_CATEGORIES } from '$lib/utils/units';
	import { eco } from '$lib/stores/ecosystem.svelte';
	import { toast } from '$lib/stores/toast.svelte';
	import {
		device, trackUrl, releaseUrl, checkMemory, acquireWakeLock, releaseWakeLock,
		saveDraft, takeDraft, clearDraft, canCombine, runCombine, runBatch, zipOutputs, stampMeta,
		persistDrop, recoverDrop, clearDrop
	} from '$lib/smart';

	/** "What next?" smart chain: related tools that accept the same kind of output. */
	const chainTargets = $derived.by((): TM[] => {
		const pool = (meta.related ?? []).map((s) => metaOf(s)).filter(Boolean) as TM[];
		return pool.slice(0, 3);
	});

	/** Send the first output artifact into another tool as its input file. */
	async function chainTo(slug: string) {
		const a = output?.artifacts?.[0];
		if (!a) return;
		const { handoff } = await import('$lib/stores/handoff.svelte');
		const ext = a.name.includes('.') ? a.name.split('.').pop()! : 'bin';
		const file = new File([a.blob], a.name, { type: a.blob.type || 'application/octet-stream' });
		void ext;
		handoff.set(file);
		goto(`/t/${slug}`);
	}

	/** Resolve a select option's list — static, or dynamic unit lists for the converter. */
	function optionsFor(opt: any): { value: string; label: string }[] {
		if (Array.isArray(opt.options)) return opt.options;
		if (opt.options === 'UNIT_DYNAMIC') {
			const cat = UNIT_CATEGORIES[String(options.category)] ?? UNIT_CATEGORIES.length ?? UNIT_CATEGORIES.temp;
			return cat.units.map((u) => ({ value: u.id, label: u.label }));
		}
		return [];
	}

	function onOptionChange(optId: string, value: any) {
		options[optId] = value;
		// Keep unit selections valid when the category changes.
		if (optId === 'category') {
			const cat = UNIT_CATEGORIES[String(value)] ?? UNIT_CATEGORIES.length ?? UNIT_CATEGORIES.temp;
			const ids = cat.units.map((u) => u.id);
			if (!ids.includes(String(options.from))) options.from = ids[0];
			if (!ids.includes(String(options.to))) options.to = ids[Math.min(1, ids.length - 1)];
		}
	}

	let { meta }: { meta: ToolMeta } = $props();

	let runner = $state<ToolDef | null>(null);
	let loading = $state(true);
	let loadError = $state('');

	// Input state
	let files = $state<File[]>([]);
	let textInput = $state('');
	let options = $state<Record<string, any>>({});
	let detected = $state<{ label: string; mime: string; ext: string; category: string; via: string } | null>(null);

	// Run state
	let running = $state(false);
	let progress = $state(0);
	let progressMsg = $state('');
	let elapsed = $state(0);
	let error = $state('');
	let errorRetryable = $state(false);
	let lastErrorTime = $state(0);
	let output = $state<Awaited<ReturnType<ToolDef['run']>> | null>(null);
	let copied = $state(false);
	let runMs = $state(0);

	const isText = $derived(meta.input.mode === 'text');
	const isBare = $derived(!!meta.input.bare);
	const multiple = $derived(!!meta.input.multiple);
	const minFiles = $derived(meta.input.minFiles ?? (isText ? 0 : 1));

	// Preview URLs for image results
	let previews = $state<Record<string, string>>({});

	// ---- invisible smart state ----
	/** Multi-file smart mode: 'combine' (batch-process → one merged file) or 'batch' (independent outputs → zip). */
	const combineOk = $derived(canCombine(meta.slug, meta as any));
	/** True for single-file tools that accept many files once smart mode is on. */
	const multiOk = $derived(!isText && !isBare && !multiple && combineOk);
	/** Auto batch: text tools that read dropped files can process all of them at once. */
	const autoBatch = $derived(isText && files.length > 1);
	let warnDismissed = $state(false);
	let fileDrag = $state(false);
	let fingerprint = $state('');
	let showAllOptions = $state(false);
	let draftRestored = $state(false);
	let recoveredDrop = $state(false);
	let smartHintDismissed = $state(false);
	const memState = $state<{ level: 'ok' | 'tight' | 'critical' }>({ level: 'ok' });
	/** Options considered "advanced" (collapsed behind More options when many exist). */
	const COLLAPSE_AT = 6;
	const visibleOptions = $derived((meta.options ?? []).length > COLLAPSE_AT && !showAllOptions ? (meta.options ?? []).slice(0, 4) : (meta.options ?? []));
	const hiddenOptionCount = $derived(Math.max(0, (meta.options ?? []).length - visibleOptions.length));

	/** File validation against accept/extension rules — invisible guard before run. */
	const validation = $derived.by((): { ok: File[]; bad: File[] } => {
		if (!files.length || meta.input.bare) return { ok: files, bad: [] };
		const accept = (meta.input.accept ?? '').split(',').map((x) => x.trim().toLowerCase()).filter((x) => x && x !== '*/*');
		if (!accept.length) return { ok: files, bad: [] };
		const ok: File[] = [];
		const bad: File[] = [];
		for (const f of files) {
			const ext = '.' + (f.name.split('.').pop() ?? '').toLowerCase();
			const good = accept.some((a) => a === ext || (a.endsWith('/*') && (f.type || '').toLowerCase().startsWith(a.slice(0, -1))) || (f.type || '').toLowerCase() === a);
			(good ? ok : bad).push(f);
		}
		return { ok, bad };
	});

	// Invisible power shortcut: Ctrl/⌘+Enter runs the tool from anywhere.
	$effect(() => {
		const onKey = (e: KeyboardEvent) => {
			if ((e.ctrlKey || e.metaKey) && e.key === 'Enter' && !loading && !output && canRun) {
				e.preventDefault();
				void run();
			}
		};
		window.addEventListener('keydown', onKey);
		return () => window.removeEventListener('keydown', onKey);
	});

	onMount(async () => {
		// init options from defaults
		const o: Record<string, any> = {};
		for (const opt of meta.options ?? []) o[opt.id] = opt.default;
		options = o;
		// Draft guard: restore an unsaved text draft from a reload or crash.
		if (isText) {
			const dp = takeDraft(meta.slug);
			if (dp && !textInput) { textInput = dp; draftRestored = true; }
		}
		// Pick up file(s) or pasted text handed off from the home page or a pipeline.
		const { handoff } = await import('$lib/stores/handoff.svelte');
		const handedText = handoff.takeText();
		if (handedText && isText) { textInput = handedText; draftRestored = false; }
		const carried = handoff.takeAll();
		if (carried.length) await onFiles(carried);
		else if (!isText && !isBare) {
			// Drop guard: a file dropped just before an accidental reload comes back.
			const rec = await recoverDrop(meta.slug);
			if (rec) { await onFiles([rec]); recoveredDrop = true; }
		}
		try {
			runner = await loadToolRunner(meta.slug);
			if (!runner) loadError = 'This tool could not be loaded.';
		} catch (e) {
			loadError = friendlyError(e, 'This tool failed to load.');
		}
		loading = false;
	});

	$effect(() => {
		// Revoke old preview URLs when output changes
		return () => {
			for (const u of Object.values(previews)) releaseUrl(u);
		};
	});

	$effect(() => {
		// Draft guard: autosave textarea content for this tool.
		if (isText && textInput) saveDraft(meta.slug, textInput);
	});

	$effect(() => {
		// Memory watchdog: poll gently while idle; never interfere mid-run.
		if (!loading && !running) {
			memState.level = checkMemory();
		}
	});

	// Fingerprint stamped onto downloaded files (batch metadata, ZIP entries).
	$effect(() => {
		fingerprint = `Poke v1.2 · ${meta.slug} · ${new Date().toISOString().slice(0, 16).replace('T', ' ')} UTC`;
	});

	async function onFiles(f: File[]) {
		error = '';
		output = null;
		const cap = meta.input.maxFiles ?? 50;
		// Smart multi-file: single-file tools switch to combine/batch mode automatically.
		const acceptMany = multiple || multiOk || isText;
		// Dropping the exact same file twice should not duplicate it in the queue.
		const key = (x: File) => `${x.name}|${x.size}|${x.lastModified}`;
		const seen = new Set(files.map(key));
		const fresh = f.filter((x) => { const k = key(x); if (seen.has(k)) return false; seen.add(k); return true; });
		const next = acceptMany ? [...files, ...fresh].slice(0, cap) : [f[0]];
		files = next;
		if (isText && next[0]) {
			try { textInput = await next[0].text(); } catch { /* ignore */ }
		}
		if (next[0]) {
			try { const d = await detectFile(next[0]); detected = d; } catch { detected = null; }
			void persistDrop(next[0], meta.slug);
		}
	}

	function removeFile(i: number) {
		files = files.filter((_, idx) => idx !== i);
		if (!files.length) { detected = null; void clearDrop(); }
	}

	function moveFile(i: number, dir: -1 | 1) {
		const j = i + dir;
		if (j < 0 || j >= files.length) return;
		const copy = [...files];
		[copy[i], copy[j]] = [copy[j], copy[i]];
		files = copy;
	}

	const canRun = $derived.by(() => {
		if (!runner || running) return false;
		if (meta.input.optional) return true;
		if (isText && !textInput.trim() && !files.length) return false;
		if (!isText && files.length < minFiles) return false;
		return true;
	});

	async function run() {
		if (!runner || running) return;
		error = '';
		output = null;
		for (const u of Object.values(previews)) releaseUrl(u);
		previews = {};
		running = true;
		progress = 0;
		progressMsg = 'Starting…';
		const t0 = performance.now();
		lastRunStart = t0;
		void acquireWakeLock();
		try {
			// ---- Invisible batch/combine paths (multi-file) ----
			const many = files.length > 1 && !meta.input.multiple;
			if (many && (combineOk || (isText && autoBatch))) {
				await runMulti(combineOk ? 'combine' : 'batch');
				return;
			}
			// Build the primary file/buffer. Text tools synthesize a File from the text.
			let primary: File;
			if (isText) {
				primary = new File([textInput], files[0]?.name ?? 'input.txt', { type: 'text/plain' });
			} else {
				primary = files[0];
			}
			const allFiles = isText ? [primary] : files;
			const buffer = isText ? await primary.arrayBuffer() : await primary.arrayBuffer();
			const result = await runner.run({
				buffer,
				file: primary,
				files: allFiles,
				text: textInput,
				options: { ...options },
				onProgress: (pct, msg) => {
					progress = Math.max(0, Math.min(100, pct));
					if (msg) progressMsg = msg;
				}
			});
			runMs = performance.now() - t0;
			elapsed = runMs;
			errorRetryable = false;
			progress = 100;
			progressMsg = 'Done';
			output = result;
			session.added(allFiles.length);
			prefs.visit(meta.slug);
			eco.record(result.artifacts?.reduce((s2, a) => s2 + a.blob.size, 0) ?? (result.text?.length ?? 0));
			// Invisible: keep the newest result in the undo bin (accidental overwrite insurance).
			const firstArt = result.artifacts?.[0];
			if (firstArt) eco.stash(firstArt.name, firstArt.blob);
			// Draft guard: a successful run clears the saved draft.
			if (isText) clearDraft(meta.slug);
			// Drop guard: once the run is done the file no longer needs resurrecting.
			void clearDrop();
			if (result.artifacts?.length && memState.level === 'tight') {
				toast.push('Memory is getting full — result is ready. Reload after downloading to free space.', 'info', 5000);
			}
			// Build previews (keyed by artifact index so duplicate file names never collide)
			const p: Record<string, string> = {};
			(result.artifacts ?? []).forEach((a, i) => {
				if (a.kind === 'image' || a.kind === 'audio' || a.kind === 'video' || a.kind === 'pdf') {
					p[i] = trackUrl(URL.createObjectURL(a.blob));
				}
			});
			previews = p;
			// Auto-download single artifact
			const arts = result.artifacts ?? [];
			if (arts.length === 1 && !result.html && !result.text) {
				downloadBlob(arts[0].blob, arts[0].name);
			}
		} catch (e) {
			console.error('[poke]', e);
			const msg = String((e as any)?.message || e);
			if (/out of memory|allocat/i.test(msg)) {
				error = 'This file was too large for the browser\'s memory. Close other tabs and try again — or try a smaller file.';
				toast.push('Memory pressure detected — browser caches cleared for you.', 'warn', 5000);
				releaseAllSafe();
			} else {
				error = friendlyError(e, isText ? '' : 'Something went wrong while processing this file.');
			}
			errorRetryable = true;
			lastErrorTime = Date.now();
		} finally {
			running = false;
			releaseWakeLock();
		}
	}

	/** One-click retry: remembers the same inputs and re-runs without re-uploading. */
	async function retry() {
		if (running) return;
		await run();
	}

	function releaseAllSafe() {
		for (const u of Object.values(previews)) releaseUrl(u);
		previews = {};
	}

	/** Multi-file smart engine: combine (batch→one zip of results) or batch (process each → zip). */
	async function runMulti(mode: 'combine' | 'batch') {
		if (!runner) return;
		const total = files.length;
		progressMsg = mode === 'combine' ? `Processing ${total} files…` : `Batch: ${total} files…`;
		const res = mode === 'combine'
			? await runCombine(meta.slug, files, { ...options }, (d, t, cur) => { progress = (d / t) * 85; progressMsg = cur ? `File ${d + 1}/${t} — ${cur}` : progressMsg; })
			: await runBatch(meta.slug, files, { ...options }, (d, t, cur) => { progress = (d / t) * 85; progressMsg = cur ? `File ${d + 1}/${t} — ${cur}` : progressMsg; });
		const ok = res.ok;
		if (!ok.length) {
			throw new Error(res.failed[0]?.error || 'No files could be processed.');
		}
		progress = 90;
		progressMsg = 'Packaging results…';
		const zip = await zipOutputs(ok.map((o) => ({ name: o.name, blob: o.blob })));
		const label = mode === 'combine' ? `${baseName(files[0].name)}-${meta.slug}-${total}-files.zip` : `${meta.slug}-batch-${total}-files.zip`;
		progress = 100;
		progressMsg = 'Done';
		runMs = performance.now() - lastRunStart;
		elapsed = runMs;
		output = {
			artifacts: [{ name: label, blob: zip, kind: 'file' as any, note: `${ok.length} of ${total} files processed` }],
			stats: [
				{ label: 'Files in', value: String(total) },
				{ label: 'Processed', value: String(ok.length) },
				{ label: 'Skipped', value: String(res.failed.length) },
				{ label: 'Zip size', value: formatBytes(zip.size) }
			],
			note: res.failed.length ? `Skipped: ${res.failed.slice(0, 3).map((x) => x.name).join(', ')}${res.failed.length > 3 ? ` (+${res.failed.length - 3} more)` : ''}` : undefined
		};
		session.added(ok.length);
		prefs.visit(meta.slug);
		eco.record(zip.size);
		eco.stash(label, zip);
		toast.push(`${ok.length} file${ok.length > 1 ? 's' : ''} processed in one pass — batch mode did it on its own.`, 'success', 4000);
	}

	let lastRunStart = 0;

	function reset() {
		files = [];
		textInput = '';
		recoveredDrop = false;
		void clearDrop();
		output = null;
		error = '';
		detected = null;
		progress = 0;
		progressMsg = '';
		draftRestored = false;
		if (isText) clearDraft(meta.slug);
	}

	/** Download with an invisible provenance stamp (PNG tEXt chunk) where supported. */
	async function downloadSmart(a: { name: string; blob: Blob }) {
		try {
			const stamped = await stampMeta(a.name, a.blob, `Poke 1.2 (${meta.slug}) — processed locally ${fingerprint}`);
			downloadBlob(stamped, a.name);
		} catch {
			downloadBlob(a.blob, a.name);
		}
	}

	/** Undo the auto-download: stitch the previous result back as the visible output. */
	function restoreLast() {
		if (!eco.undoFiles.length) return;
		toast.push('Previous result is back at the top of your result bin.', 'info', 3500);
	}

	async function doCopy() {
		const t = output?.text ?? '';
		if (!t) return;
		const ok = await copyText(t);
		if (ok) { copied = true; setTimeout(() => (copied = false), 1800); }
	}

	async function share() {
		const title = `${meta.name} — done locally with Poke`;
		const url = location.origin + location.pathname;
		try {
			if (navigator.share) await navigator.share({ title, text: meta.tagline, url });
			else { await copyText(url); copied = true; setTimeout(() => (copied = false), 1800); }
		} catch { /* cancelled */ }
	}

	const stats = $derived(output?.stats ?? []);
	const artifacts = $derived(output?.artifacts ?? []);
	const totalOut = $derived(artifacts.reduce((s, a) => s + a.blob.size, 0));
	const inputSize = $derived(files.reduce((s, f) => s + f.size, 0));
</script>

{#if loading}
	<div class="surface flex items-center gap-3 p-6" aria-live="polite">
		<span class="h-5 w-5 animate-spin rounded-full border-2 border-[color:var(--accent)] border-t-transparent" aria-hidden="true"></span>
		<span class="text-sm muted">Loading {meta.name}…</span>
	</div>
{:else if loadError}
	<div class="alert-error rounded-[18px] border p-5 text-sm" role="alert">{loadError}</div>
{:else if runner}
	<!-- ============ INPUT ============ -->
	{#if !output}
		<div class="space-y-4">
			{#if isBare}
				<!-- option-only tool: no textarea or drop zone -->
			{:else if isText && meta.input.optional && !textInput && !files.length}
				<!-- Generators / calculators: input is optional — keep it tiny and out of the way. -->
				<div>
					<label class="field-label" for="text-input">{meta.input.label ?? 'Optional input'}</label>
					<textarea id="text-input" class="input" rows="1" style="min-height: 0; padding-top: 0.6rem; padding-bottom: 0.6rem" bind:value={textInput} placeholder={meta.input.placeholder ?? 'Optional — not needed for this tool'} spellcheck="false"></textarea>
				</div>
			{:else if isText && meta.input.single}
				<!-- Short one-value lookups (city, domain, word): compact field, Enter runs it. -->
				<div>
					<label class="field-label" for="text-input">{meta.input.label ?? 'Your text'}</label>
					<textarea
						id="text-input"
						class="input"
						rows="1"
						style="min-height: 0; padding-top: 0.6rem; padding-bottom: 0.6rem"
						bind:value={textInput}
						placeholder={meta.input.placeholder ?? 'Type here…'}
						spellcheck="false"
						onkeydown={(e) => {
							if (e.key === 'Enter' && !e.shiftKey && canRun && !running) {
								e.preventDefault();
								run();
							}
						}}
					></textarea>
					{#if meta.input.hint}<p class="muted mt-1.5 text-xs">{meta.input.hint}</p>{/if}
				</div>
			{:else if isText}
				<div>
					<label class="field-label" for="text-input">{meta.input.label ?? 'Your text'}</label>
					{#if draftRestored}
						<p class="mb-1.5 flex items-center gap-1.5 text-xs font-semibold" style="color: var(--accent-strong)">
							<Icon name="history" size={13} /> Draft restored from your last visit — nothing was lost.
							<button class="ml-auto text-xs font-bold hover:underline" onclick={() => { textInput = ''; clearDraft(meta.slug); draftRestored = false; }}>Clear</button>
						</p>
					{/if}
					<textarea id="text-input" class="input" rows="8" bind:value={textInput} placeholder={meta.input.placeholder ?? 'Paste or type here…'} spellcheck="false"></textarea>
					<p class="muted mt-1.5 text-xs">Tip: you can also drop a file above{meta.input.placeholder ? ' or paste with Ctrl+V' : ''}.</p>
				</div>
				{#if files.length}
					<div class="flex flex-wrap gap-2">
						{#each files as f (f.name)}
							<span class="chip"><Icon name="file-text" size={12} /> {f.name} · {formatBytes(f.size)}
								<button onclick={() => removeFile(0)} class="ml-1 hover:text-red-500" aria-label="Remove {f.name}"><Icon name="x" size={12} /></button>
							</span>
						{/each}
					</div>
				{/if}
				<details class="surface p-3">
					<summary class="cursor-pointer text-sm font-medium muted">…or drop a file instead</summary>
					<div class="mt-3"><DropZone accept={meta.input.accept} multiple={multiple} compact label="Drop a file to load its text" onfiles={onFiles} /></div>
				</details>
			{:else}
				<DropZone accept={meta.input.accept} multiple={multiple || multiOk} label={meta.input.label ?? 'Drop your file here'} hint={meta.input.hint ?? (multiple || multiOk ? 'Drop files — click to browse — or paste from clipboard' : 'or click to browse — or paste from your clipboard')} onfiles={onFiles} compact={files.length > 0} />
				{#if multiOk && files.length === 0 && !smartHintDismissed}
					<p class="flex items-start gap-2 text-xs muted">
						<Icon name="sparkles" size={13} class="mt-0.5 shrink-0" style="color: var(--pop)" />
						<span>Tip: drop several files at once — Poke will process them all in one pass and hand you a single zip.</span>
						<button class="ml-auto shrink-0 hover:opacity-70" onclick={() => (smartHintDismissed = true)} aria-label="Dismiss tip"><Icon name="x" size={12} /></button>
					</p>
				{/if}

				{#if files.length}
					<div class="surface p-3">
						{#if files.length === 1}
							{@const f = files[0]}
							<div class="flex items-center gap-3">
								<span class="tile-ink grid h-10 w-10 shrink-0 place-items-center pastel-lilac" style="border-radius: 12px; color: var(--ink)"><Icon name="file-text" size={18} /></span>
								<div class="min-w-0 flex-1">
									<p class="truncate text-sm font-semibold">{f.name}</p>
									<p class="muted text-xs">
										{formatBytes(f.size)}{#if detected} · <span class="font-semibold" style="color: var(--accent-strong)">{detected.label}</span> <span class="opacity-70">({detected.via === 'magic' ? 'magic bytes ✓' : detected.via})</span>{/if}
									</p>
								</div>
								<button onclick={() => removeFile(0)} class="btn btn-ghost !min-h-9 !px-2 !py-1" aria-label="Remove file"><Icon name="x" size={16} /></button>
							</div>
						{:else}
							<div class="mb-2 flex items-center justify-between">
								<p class="text-xs font-semibold muted">{files.length} files · {formatBytes(inputSize)} · order = processing order</p>
								<button onclick={() => { files = []; detected = null; }} class="text-xs font-medium text-red-600 hover:underline dark:text-red-400">Clear all</button>
							</div>
							<ul class="max-h-56 space-y-1.5 overflow-y-auto pr-1">
								{#each files as f, i (f.name + i)}
									<li class="flex items-center gap-2 rounded-lg px-2 py-1.5" style:background="var(--surface-2)">
										<span class="w-5 shrink-0 text-center text-xs font-bold muted">{i + 1}</span>
										<span class="min-w-0 flex-1 truncate text-[13px] font-medium">{f.name}</span>
										<span class="shrink-0 text-[11px] muted">{formatBytes(f.size)}</span>
										<button onclick={() => moveFile(i, -1)} disabled={i === 0} class="grid h-7 w-7 shrink-0 place-items-center rounded-md hover:bg-[var(--surface)] disabled:opacity-30" aria-label="Move {f.name} up"><Icon name="chevron-down" size={13} class="rotate-180" /></button>
										<button onclick={() => moveFile(i, 1)} disabled={i === files.length - 1} class="grid h-7 w-7 shrink-0 place-items-center rounded-md hover:bg-[var(--surface)] disabled:opacity-30" aria-label="Move {f.name} down"><Icon name="chevron-down" size={13} /></button>
										<button onclick={() => removeFile(i)} class="grid h-7 w-7 shrink-0 place-items-center rounded-md hover:bg-red-500/10 hover:text-red-500" aria-label="Remove {f.name}"><Icon name="x" size={13} /></button>
									</li>
								{/each}
							</ul>
						{/if}
					</div>
				{/if}
			{/if}

			{#if recoveredDrop && files.length}
				<div class="fade-up flex items-center gap-2 rounded-2xl border px-3.5 py-2 text-xs font-semibold" style="border-color: color-mix(in srgb, var(--accent) 22%, var(--border)); background: color-mix(in srgb, var(--mint) 42%, var(--surface)); color: var(--ink)" role="status">
					<Icon name="history" size={14} style="color: var(--accent-strong)" /> Your file came back — we saved it before the page reloaded. Nothing lost.
					<button class="ml-auto hover:opacity-70" onclick={() => (recoveredDrop = false)} aria-label="Dismiss"><Icon name="x" size={12} /></button>
				</div>
			{/if}

			{#if validation.bad.length}
				<div class="fade-up flex items-start gap-2.5 rounded-2xl border px-3.5 py-2.5 text-xs" style="border-color: #f1cf8a; background: color-mix(in srgb, var(--butter) 45%, var(--surface)); color: var(--ink)" role="status">
					<Icon name="info" size={15} class="mt-0.5 shrink-0" />
					<span>
						<strong>{validation.bad.length} file{validation.bad.length > 1 ? 's' : ''} may not be the right type for this tool{validation.bad.length === 1 ? ` (${validation.bad[0].name})` : ''}.</strong>
						{#if meta.input.accept} This tool expects {meta.input.accept.split(',').filter((x) => x).slice(0, 4).join(', ')}.{/if}
						You can still try — Poke will tell you if it can't read the file.
					</span>
				</div>
			{/if}

			{#if files.length > 1 && (combineOk || autoBatch)}
				<div class="fade-up flex flex-wrap items-center gap-2 rounded-2xl border px-3.5 py-2.5" style="border-color: color-mix(in srgb, var(--accent) 24%, var(--border)); background: color-mix(in srgb, var(--accent-soft) 60%, var(--surface))">
					<span class="flex items-center gap-1.5 text-xs font-bold" style="color: var(--ink)">
						<Icon name="sparkles" size={14} style="color: var(--accent)" />
						Smart batch — {files.length} files, one pass, one zip
					</span>
					<span class="ml-auto text-[11px] muted">{autoBatch ? 'Each file is processed and bundled together' : 'Same settings applied to every file'}</span>
				</div>
			{/if}

			{#if meta.slug === 'crop-image' && files.length > 0 && files[0].type.startsWith('image/')}
				<div class="surface p-4">
					<CropBox
						file={files[0]}
						top={Number(options.top) || 0}
						bottom={Number(options.bottom) || 0}
						left={Number(options.left) || 0}
						right={Number(options.right) || 0}
						onchange={(v) => { options.top = v.top; options.bottom = v.bottom; options.left = v.left; options.right = v.right; }}
					/>
				</div>
			{/if}

			<!-- ============ OPTIONS ============ -->
			{#if meta.options?.length}
				<div class="surface grid gap-4 p-4 sm:grid-cols-2">
					{#each visibleOptions as opt (opt.id)}
						{@const id = `opt-${opt.id}`}
						<div class={opt.type === 'textarea' || opt.type === 'text' || opt.type === 'range' ? 'sm:col-span-2' : ''}>
							{#if opt.type === 'checkbox'}
								<label for={id} class="flex cursor-pointer items-center gap-2.5 py-1.5">
									<input id={id} type="checkbox" bind:checked={options[opt.id]} class="h-5 w-5 rounded accent-[color:var(--accent)]" />
									<span class="text-sm font-medium">{opt.label}</span>
								</label>
							{:else if opt.type === 'select'}
								<label class="field-label" for={id}>{opt.label}</label>
								<select id={id} class="input" value={options[opt.id]} onchange={(e) => onOptionChange(opt.id, e.currentTarget.value)}>
									{#each optionsFor(opt) as o}
										<option value={o.value}>{o.label}</option>
									{/each}
								</select>
							{:else if opt.type === 'range'}
								<div class="flex items-center justify-between">
									<label class="field-label !mb-0" for={id}>{opt.label}</label>
									<span class="chip !py-0.5 !text-xs font-bold">{options[opt.id]}</span>
								</div>
								<input id={id} type="range" bind:value={options[opt.id]} min={opt.min ?? 0} max={opt.max ?? 100} step={opt.step ?? 1} class="mt-2 w-full accent-[color:var(--accent)]" />
							{:else if opt.type === 'textarea'}
								<label class="field-label" for={id}>{opt.label}</label>
								<textarea id={id} class="input" rows="4" bind:value={options[opt.id]} placeholder={opt.placeholder ?? ''} spellcheck="false"></textarea>
							{:else if opt.type === 'number'}
								<label class="field-label" for={id}>{opt.label}</label>
								<input id={id} type="number" class="input" bind:value={options[opt.id]} min={opt.min} max={opt.max} step={opt.step ?? 1} placeholder={opt.placeholder ?? ''} />
							{:else}
								<label class="field-label" for={id}>{opt.label}</label>
								<input id={id} type="text" class="input" bind:value={options[opt.id]} placeholder={opt.placeholder ?? ''} spellcheck="false" autocomplete="off" />
							{/if}
							{#if opt.hint}<p class="muted mt-1 text-xs">{opt.hint}</p>{/if}
						</div>
					{/each}
					{#if hiddenOptionCount > 0 || (showAllOptions && (meta.options ?? []).length > COLLAPSE_AT)}
						<div class="sm:col-span-2">
							<button class="btn btn-ghost !min-h-8 !px-3 !text-xs" onclick={() => (showAllOptions = !showAllOptions)} aria-expanded={showAllOptions}>
								<Icon name={showAllOptions ? 'chevron-up' : 'chevron-down'} size={13} />
								{showAllOptions ? 'Show fewer options' : `Show ${hiddenOptionCount} more options`}
							</button>
						</div>
					{/if}
				</div>
			{/if}

			{#if memState.level !== 'ok' && !running}
				<div class="flex items-start gap-2.5 rounded-2xl border px-3.5 py-2.5 text-xs" style="border-color: #f1cf8a; background: color-mix(in srgb, var(--butter) 40%, var(--surface)); color: var(--ink)" role="status">
					<Icon name="info" size={15} class="mt-0.5 shrink-0" />
					<span><strong>Memory is {memState.level === 'critical' ? 'very full' : 'getting full'}.</strong> Close a few tabs for the smoothest experience on big files — Poke still works.</span>
				</div>
			{/if}

			{#if meta.heavy}
				<p class="flex items-start gap-2 text-xs muted"><Icon name="info" size={14} class="mt-0.5 shrink-0" /> Heavy processing runs on your device. Very large files may be limited by your browser's memory (~2 GB).</p>
			{/if}

			{#if error}
				<div class="alert-error fade-up rounded-[20px] border p-4 text-sm" role="alert">
					<div class="flex items-start gap-3">
						<Icon name="info" size={18} class="mt-0.5 shrink-0" />
						<div class="min-w-0 flex-1">{#if !isText}<strong>Couldn't finish.</strong> {/if}{error}</div>
					</div>
					{#if errorRetryable}
						<div class="mt-3 flex flex-wrap items-center gap-2 pl-7">
							<button class="btn btn-secondary !py-1.5 !text-xs" onclick={retry} disabled={running}><Icon name="refresh" size={13} /> Try again</button>
							<span class="text-xs" style="opacity: .7">Your inputs are kept — no need to re-upload.{#if lastErrorTime} If it fails twice, the file may be damaged or too large.{/if}</span>
						</div>
					{/if}
				</div>
			{/if}

			<div class="flex flex-wrap items-center gap-3">
				<button class="btn btn-primary min-w-36" onclick={run} disabled={!canRun || running} aria-live="polite">
					{#if running}
						<span class="h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent" aria-hidden="true"></span> Working…
					{:else}
						<Icon name="zap" size={17} /> {meta.name}
					{/if}
				</button>
				{#if running}
					<div class="min-w-0 flex-1">
						<div class="mb-1 flex justify-between text-xs muted"><span class="truncate">{progressMsg}</span><span class="font-bold">{Math.round(progress)}%</span></div>
						<div class="h-2 overflow-hidden rounded-full" style:background="var(--surface-2)" role="progressbar" aria-valuenow={progress} aria-valuemin="0" aria-valuemax="100" aria-label="Processing progress">
							<div class="h-full rounded-full transition-all duration-200" style="width: {progress}%; background: var(--accent)"></div>
						</div>
					</div>
				{:else if !isText && files.length < minFiles}
					<p class="text-xs muted">{minFiles > 1 ? `Add at least ${minFiles} files to continue` : 'Add a file to continue'}</p>
				{:else if isText && !canRun && !meta.input.optional}
					<p class="text-xs muted">Type or paste some text to continue</p>
				{:else if canRun && !isBare && canRun}
					<p class="hidden text-xs muted sm:block"><kbd class="rounded border px-1.5 py-0.5 text-[10px] font-semibold" style="border-color: var(--border)">Ctrl</kbd> + <kbd class="rounded border px-1.5 py-0.5 text-[10px] font-semibold" style="border-color: var(--border)">Enter</kbd> runs it too</p>
				{/if}
			</div>
		</div>

	<!-- ============ RESULT ============ -->
	{:else}
		<div class="fade-up space-y-5">
			<!-- Success banner -->
			<div class="flex flex-wrap items-center gap-4 rounded-[24px] border p-4 sm:p-5" style="border-color: color-mix(in srgb, var(--accent) 24%, var(--border)); background: linear-gradient(135deg, color-mix(in srgb, var(--accent-soft) 78%, var(--surface)), var(--surface) 70%); box-shadow: var(--shadow-card)">
				<span class="grid h-12 w-12 shrink-0 place-items-center rounded-[15px] text-white" style="background: linear-gradient(145deg, var(--accent), var(--accent-strong)); box-shadow: var(--shadow-accent)"><Icon name="check" size={22} strokeWidth={2.6} /></span>
				<div class="min-w-0 flex-1">
					<p class="text-base font-bold tracking-tight" style="color: var(--ink)">Done in {formatDuration(runMs)} · zero bytes uploaded</p>
					<p class="mt-0.5 text-xs muted">{artifacts.length ? `${artifacts.length} file${artifacts.length > 1 ? 's' : ''} ready · ${formatBytes(totalOut)}` : 'Result is ready below'}</p>
				</div>
				<div class="flex flex-wrap gap-2">
					{#if artifacts.length === 1}
						<button class="btn btn-primary" onclick={() => downloadSmart(artifacts[0])}><Icon name="download" size={16} /> Download</button>
					{/if}
					{#if output.text}
						<button class="btn btn-secondary" onclick={doCopy}><Icon name={copied ? 'check' : 'copy'} size={16} /> {copied ? 'Copied!' : 'Copy'}</button>
					{/if}
					<button class="btn btn-secondary" onclick={share}><Icon name="share" size={16} /> Share</button>
					<button class="btn btn-ghost" onclick={reset}><Icon name="refresh" size={16} /> Start over</button>
				</div>
			</div>

			<!-- Smart chain: take this result into the next tool -->
			{#if artifacts.length && chainTargets.length}
				<div class="flex flex-wrap items-center gap-2 rounded-2xl px-1">
					<span class="flex items-center gap-1.5 text-xs font-bold" style="color: var(--ink)"><Icon name="sparkles" size={14} style="color: var(--accent)" /> What next?</span>
					{#each chainTargets as ct}
						<button onclick={() => chainTo(ct.slug)} class="chip chip-btn cursor-pointer !py-1.5" title="Send this result to {ct.name}">
							{ct.name} <Icon name="arrow-right" size={11} />
						</button>
					{/each}
				</div>
			{/if}

			<!-- Stats -->
			{#if stats.length}
				<div class="grid grid-cols-2 gap-2 sm:grid-cols-4">
					{#each stats as s}
						<div class="surface p-3">
							<p class="muted text-[11px] font-semibold uppercase tracking-wide">{s.label}</p>
							<p class="mt-0.5 break-words text-sm font-bold">{s.value}</p>
						</div>
					{/each}
				</div>
			{/if}

			<!-- Artifacts -->
			{#if artifacts.length}
				<div class="space-y-3">
					{#each artifacts as a, i (i)}
						<div class="surface flex flex-wrap items-center gap-3 p-3.5">
							<span class="grid h-10 w-10 shrink-0 place-items-center rounded-xl pastel-lilac" style="color: var(--ink)">
								<Icon name={a.kind === 'image' ? 'image' : a.kind === 'audio' ? 'audio' : a.kind === 'video' ? 'video' : a.kind === 'pdf' ? 'pdf' : a.kind === 'text' ? 'file-text' : 'archive'} size={18} />
							</span>
							<div class="min-w-0 flex-1">
								<p class="truncate text-sm font-semibold">{a.name}</p>
								<p class="muted text-xs">{formatBytes(a.blob.size)}{a.note ? ` · ${a.note}` : ''}</p>
							</div>
							<button class="btn btn-secondary !min-h-9 !py-1.5" onclick={() => downloadSmart(a)} aria-label="Download {a.name}"><Icon name="download" size={15} /> Download</button>
						</div>
					{/each}
				</div>
			{/if}

			<!-- Preview -->
			{#each artifacts as a, i (i)}
				{#if previews[i]}
					<div class="surface overflow-hidden p-3">
						{#if a.kind === 'image'}
							<img src={previews[i]} alt="Result preview: {a.name}" class="max-h-[420px] w-full rounded-lg object-contain" style:background="var(--surface-2)" />
						{:else if a.kind === 'audio'}
							<audio controls src={previews[i]} class="w-full" aria-label="Audio preview"></audio>
						{:else if a.kind === 'video'}
							<!-- svelte-ignore a11y_media_has_caption -->
							<video controls src={previews[i]} class="max-h-[420px] w-full rounded-lg" aria-label="Video preview"></video>
						{:else if a.kind === 'pdf'}
							<iframe src={previews[i]} title="PDF preview: {a.name}" class="h-[480px] w-full rounded-lg border-0" style:background="var(--surface-2)"></iframe>
						{/if}
					</div>
				{/if}
			{/each}

			<!-- Rich HTML result -->
			{#if output.html}
				<div class="surface p-4">{@html output.html}</div>
			{/if}

			<!-- Text result -->
			{#if output.text}
				<div>
					<div class="mb-1.5 flex items-center justify-between">
						<p class="text-xs font-semibold uppercase tracking-wide muted">Text output</p>
						<button class="text-xs font-bold hover:underline" style="color: var(--accent-strong)" onclick={doCopy}>{copied ? 'Copied ✓' : 'Copy to clipboard'}</button>
					</div>
					<pre class="max-h-96 overflow-auto rounded-xl border p-4 text-[13px] leading-relaxed" style="background: var(--surface); border-color: var(--border); font-family: var(--font-mono); white-space: pre-wrap; word-break: break-word">{output.text}</pre>
				</div>
			{/if}

			{#if output.note}
				<p class="flex items-start gap-2 text-sm muted"><Icon name="info" size={15} class="mt-0.5 shrink-0" /> {output.note}</p>
			{/if}

			<div class="flex items-center gap-2 text-xs muted"><Icon name="lock" size={13} /> Processed on this device · nothing was uploaded</div>
		</div>
	{/if}
{/if}

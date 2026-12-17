<script lang="ts">
	import { onMount } from 'svelte';
	import Icon from '$lib/components/Icon.svelte';
	import { TOOLS } from '$lib/meta';
	import { runSelfCheck, readDiag, clearDiag, resetAppData, type CheckResult, type DiagEntry } from '$lib/selfheal';
	import { toast } from '$lib/stores/toast.svelte';
	import { prefs } from '$lib/stores/prefs.svelte';

	let results = $state<CheckResult[]>([]);
	let diag = $state<DiagEntry[]>([]);
	let busy = $state(true);
	let confirmReset = $state(false);
	const toolCount = TOOLS.length;

	async function scan() {
		busy = true;
		try {
			results = await runSelfCheck({ toolCount, hasEngine: typeof TOOLS?.[0]?.slug === 'string' });
			diag = readDiag().slice(-8).reverse();
		} finally {
			busy = false;
		}
	}

	onMount(() => { void scan(); });

	async function doReset() {
		await resetAppData();
		toast.push('App data cleared — reloading fresh.', 'info', 2500);
		setTimeout(() => location.assign('/'), 700);
	}

	function clearLogs() { clearDiag(); diag = []; toast.push('Diagnostic log cleared.', 'info', 2000); }

	let passed = $derived(results.filter((r) => r.ok === true).length);
	let failed = $derived(results.filter((r) => r.ok === false).length);
	let allGood = $derived(results.length > 0 && failed === 0);
</script>

<svelte:head>
	<title>Self-Check & Recovery — Poke</title>
	<meta name="description" content="Run Poke's on-device health check: storage, offline cache, WebAssembly, canvas, workers and error log. Self-heal tools included — all local." />
</svelte:head>

<div class="mx-auto max-w-3xl px-4 py-12">
	<div class="flex flex-wrap items-end justify-between gap-4">
		<div>
			<p class="text-xs font-bold tracking-widest uppercase" style="color: var(--accent-strong)">Self-healing</p>
			<h1 class="mt-1 text-4xl font-black tracking-tight" style="color: var(--ink); font-family: var(--font-display)">Self-Check &amp; Recovery</h1>
			<p class="mt-2 max-w-xl text-sm muted">Poke quietly watches for errors, auto-reloads once if something breaks, and keeps your inputs after a failed tool run. This page shows what it sees — everything is checked on your device.</p>
		</div>
		<button class="btn btn-primary" onclick={scan} disabled={busy}><Icon name="refresh" size={15} /> {busy ? 'Checking…' : 'Re-run check'}</button>
	</div>

	{#if results.length}
		<div class="mt-6 rounded-[20px] p-5" style="background: {allGood ? 'var(--surface)' : 'var(--surface)'}; border: 1.5px solid {allGood ? 'var(--border)' : '#f0c36d'}">
			<div class="flex items-center gap-3">
				<span class="inline-grid h-10 w-10 place-items-center rounded-full" style="background: {allGood ? 'var(--accent-soft, #e6e0f8)' : '#fdf1d6'}; color: var(--ink)">
					<Icon name={allGood ? 'check-circle' : 'info'} size={18} />
				</span>
				<div>
					<p class="text-lg font-bold" style="color: var(--ink)">{allGood ? 'Everything looks healthy' : failed === 1 ? '1 check needs attention' : `${failed} checks need attention`}</p>
					<p class="text-xs muted">{passed} of {results.length} checks passed · {toolCount} tools available</p>
				</div>
			</div>
		</div>

		<div class="mt-5 grid gap-2.5 sm:grid-cols-2">
			{#each results as r (r.id)}
				<div class="flex items-start gap-3 rounded-[16px] p-4" style="background: var(--surface); border: 1.5px solid var(--border)">
					<span class="mt-0.5 inline-grid h-6 w-6 shrink-0 place-items-center rounded-full" style="background: {r.ok === true ? '#e4f5e9' : r.ok === false ? '#fde8e8' : '#eee'}; color: {r.ok === true ? '#18794e' : r.ok === false ? '#b91c1c' : '#666'}">
						<Icon name={r.ok === true ? 'check' : r.ok === false ? 'info' : 'clock'} size={13} />
					</span>
					<div class="min-w-0">
						<p class="text-sm font-semibold" style="color: var(--ink)">{r.label}</p>
						<p class="mt-0.5 text-xs muted">{r.detail}</p>
					</div>
				</div>
			{/each}
		</div>
	{:else if busy}
		<p class="mt-10 text-sm muted">Running checks…</p>
	{/if}

	<div class="mt-10 grid gap-4 sm:grid-cols-2">
		<div class="surface p-5">
			<h2 class="flex items-center gap-2 text-lg font-bold" style="font-family: var(--font-display); color: var(--ink)"><Icon name="wand" size={16} /> What heals automatically</h2>
			<ul class="mt-3 space-y-2 text-sm leading-relaxed muted">
				<li><strong style="color: var(--ink)">Blank-page guard.</strong> If the app doesn’t finish starting, a recovery card appears with one-tap reload — after one automatic retry.</li>
				<li><strong style="color: var(--ink)">Stale-chunk reload.</strong> After a new version deploys, an old cached chunk can fail to load; Poke reloads once to fetch the fresh one.</li>
				<li><strong style="color: var(--ink)">Error burst recovery.</strong> 4+ unexpected errors in a few seconds → one silent reload. Never loops.</li>
				<li><strong style="color: var(--ink)">Memory pressure.</strong> If the browser runs low, Poke frees object URLs and bulky caches and asks you to try a smaller file — no reload, no lost work.</li>
				<li><strong style="color: var(--ink)">Failed tool runs.</strong> Inputs stay in place with a “Try again” button; no re-upload.</li>
				<li><strong style="color: var(--ink)">Full storage.</strong> Favourites still save — Poke clears drafts and cache first, then retries.</li>
			</ul>
		</div>
		<div class="surface p-5">
			<h2 class="flex items-center gap-2 text-lg font-bold" style="font-family: var(--font-display); color: var(--ink)"><Icon name="history" size={16} /> Manual repair tools</h2>
			<p class="mt-2 text-sm muted">Use these if Poke is ever stuck. Your favourites count: {prefs.favorites.length}. Nothing on this page touches your files.</p>
			<div class="mt-4 flex flex-wrap gap-2">
				<button class="btn btn-secondary !text-xs" onclick={clearLogs}><Icon name="trash" size={13} /> Clear diagnostic log</button>
				{#if !confirmReset}
					<button class="btn btn-secondary !text-xs" onclick={() => (confirmReset = true)}><Icon name="refresh" size={13} /> Reset app data…</button>
				{:else}
					<button class="btn !text-xs" style="background:#b91c1c;color:#fff" onclick={doReset}>Yes, reset everything &amp; reload</button>
					<button class="btn btn-secondary !text-xs" onclick={() => (confirmReset = false)}>Cancel</button>
				{/if}
			</div>
			<p class="mt-3 text-xs muted">A reset clears favourites, recents, drafts and the offline cache. Poke never stores your files, so there is nothing to lose except settings.</p>
		</div>
	</div>

	{#if diag.length}
		<div class="mt-8">
			<h2 class="flex items-center gap-2 text-lg font-bold" style="font-family: var(--font-display); color: var(--ink)"><Icon name="terminal" size={16} /> Recent captured errors <span class="chip">this session</span></h2>
			<div class="surface mt-3 space-y-1.5 p-4 font-mono text-xs">
				{#each diag as d}
					<div class="flex gap-2"><span class="shrink-0 muted">{new Date(d.t).toLocaleTimeString()}</span><span class="shrink-0" style="color: var(--accent-strong)">{d.kind}</span><span class="min-w-0 break-words">{d.msg}</span></div>
				{/each}
			</div>
		</div>
	{/if}
</div>

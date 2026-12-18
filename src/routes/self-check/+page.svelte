<script lang="ts">
	import { onMount } from 'svelte';
	import Icon from '$lib/components/Icon.svelte';
	import Seo from '$lib/components/Seo.svelte';
	import { TOOLS } from '$lib/meta';
	import { SITE, absUrl, publisherNode } from '$lib/site';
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

	const title = 'Self-Check & Recovery — Poke';
	const description = `Run Poke’s on-device health check: storage, offline cache, WebAssembly, canvas, workers and error log. Self-heal tools included — everything is checked locally.`;
	const jsonLd = [
		{
			'@context': 'https://schema.org',
			'@type': 'WebPage',
			name: 'Self-Check & Recovery — Poke',
			description,
			url: absUrl('/self-check'),
			isPartOf: { '@type': 'WebSite', name: SITE.name, url: `${SITE.url}/` },
			publisher: publisherNode()
		},
		{
			'@context': 'https://schema.org',
			'@type': 'BreadcrumbList',
			itemListElement: [
				{ '@type': 'ListItem', position: 1, name: 'Poke', item: `${SITE.url}/` },
				{ '@type': 'ListItem', position: 2, name: 'Self-check', item: absUrl('/self-check') }
			]
		}
	];
</script>

<Seo {title} {description} path="/self-check" {jsonLd} />

<div class="mx-auto max-w-3xl px-4 pb-16 pt-8 sm:px-6 sm:pt-12">
	<nav class="text-xs font-semibold muted" aria-label="Breadcrumb">
		<a href="/" class="hover:underline">Poke</a> <span class="mx-1.5 opacity-50">/</span> <span style="color: var(--text)">Self-check</span>
	</nav>
	<div class="mt-6 flex flex-wrap items-end justify-between gap-4">
		<div class="max-w-xl">
			<p class="eyebrow flex items-center gap-2"><Icon name="shield" size={13} /> Self-healing</p>
			<h1 class="mt-2 text-[2.3rem] leading-[1.04] tracking-tight sm:text-5xl" style="color: var(--ink)">Self-Check &amp; Recovery</h1>
			<p class="muted mt-3 text-sm leading-relaxed">Poke quietly watches for errors, auto-reloads once if something breaks, and keeps your inputs after a failed tool run. This page shows what it sees — everything is checked on your device.</p>
		</div>
		<button class="btn btn-primary" onclick={scan} disabled={busy}><Icon name="refresh" size={15} /> {busy ? 'Checking…' : 'Re-run check'}</button>
	</div>

	{#if results.length}
		<div class="mt-6 rounded-[24px] border p-5" style="background: {allGood ? 'color-mix(in srgb, var(--mint) 32%, var(--surface))' : 'color-mix(in srgb, var(--butter) 36%, var(--surface))'}; border-color: {allGood ? 'color-mix(in srgb, var(--accent) 20%, var(--border))' : 'color-mix(in srgb, #d99a2b 35%, var(--border))'}; box-shadow: var(--shadow-card)">
			<div class="flex items-center gap-3">
				<span class="tile-ink grid h-11 w-11 shrink-0 place-items-center {allGood ? 'pastel-mint' : 'pastel-butter'}" style="border-radius: 14px; color: var(--ink)">
					<Icon name={allGood ? 'check-circle' : 'info'} size={19} />
				</span>
				<div>
					<p class="text-lg font-semibold tracking-tight" style="color: var(--ink)">{allGood ? 'Everything looks healthy' : failed === 1 ? '1 check needs attention' : `${failed} checks need attention`}</p>
					<p class="text-xs muted">{passed} of {results.length} checks passed · {toolCount} tools available</p>
				</div>
			</div>
		</div>

		<div class="mt-5 grid gap-2.5 sm:grid-cols-2">
			{#each results as r (r.id)}
				<div class="surface flex items-start gap-3 !rounded-[18px] p-4" style="box-shadow: var(--shadow-xs)">
					<span class="mt-0.5 inline-grid h-6 w-6 shrink-0 place-items-center rounded-full" style="background: {r.ok === true ? 'var(--mint)' : r.ok === false ? 'var(--blush)' : 'var(--surface-2)'}; color: {r.ok === true ? '#18794e' : r.ok === false ? '#b91c1c' : 'var(--muted)'}">
						<Icon name={r.ok === true ? 'check' : r.ok === false ? 'info' : 'clock'} size={13} />
					</span>
					<div class="min-w-0">
						<p class="text-sm font-semibold" style="color: var(--ink)">{r.label}</p>
						<p class="muted mt-0.5 text-xs leading-relaxed">{r.detail}</p>
					</div>
				</div>
			{/each}
		</div>
	{:else if busy}
		<p class="mt-10 flex items-center gap-2 text-sm muted"><span class="h-4 w-4 animate-spin rounded-full border-2 border-[color:var(--accent)] border-t-transparent" aria-hidden="true"></span> Running checks…</p>
	{/if}

	<div class="mt-10 grid gap-4 sm:grid-cols-2">
		<div class="surface p-5">
			<h2 class="flex items-center gap-2 text-xl tracking-tight" style="color: var(--ink)"><Icon name="wand" size={16} style="color: var(--accent-strong)" /> What heals automatically</h2>
			<ul class="muted mt-3 space-y-2 text-sm leading-relaxed">
				<li><strong style="color: var(--ink)">Blank-page guard.</strong> If the app doesn’t finish starting, a recovery card appears with one-tap reload — after one automatic retry.</li>
				<li><strong style="color: var(--ink)">Stale-chunk reload.</strong> After a new version deploys, an old cached chunk can fail to load; Poke reloads once to fetch the fresh one.</li>
				<li><strong style="color: var(--ink)">Error burst recovery.</strong> 4+ unexpected errors in a few seconds → one silent reload. Never loops.</li>
				<li><strong style="color: var(--ink)">Memory pressure.</strong> If the browser runs low, Poke frees object URLs and bulky caches and asks you to try a smaller file — no reload, no lost work.</li>
				<li><strong style="color: var(--ink)">Failed tool runs.</strong> Inputs stay in place with a “Try again” button; no re-upload.</li>
				<li><strong style="color: var(--ink)">Full storage.</strong> Favourites still save — Poke clears drafts and cache first, then retries.</li>
			</ul>
		</div>
		<div class="surface p-5">
			<h2 class="flex items-center gap-2 text-xl tracking-tight" style="color: var(--ink)"><Icon name="history" size={16} style="color: var(--accent-strong)" /> Manual repair tools</h2>
			<p class="muted mt-2 text-sm leading-relaxed">Use these if Poke is ever stuck. Your favourites count: {prefs.favorites.length}. Nothing on this page touches your files.</p>
			<div class="mt-4 flex flex-wrap gap-2">
				<button class="btn btn-secondary !min-h-9 !px-3.5 !text-xs" onclick={clearLogs}><Icon name="trash" size={13} /> Clear diagnostic log</button>
				{#if !confirmReset}
					<button class="btn btn-secondary !min-h-9 !px-3.5 !text-xs" onclick={() => (confirmReset = true)}><Icon name="refresh" size={13} /> Reset app data…</button>
				{:else}
					<button class="btn !min-h-9 !px-3.5 !text-xs" style="background: #b91c1c; color: #fff" onclick={doReset}>Yes, reset everything &amp; reload</button>
					<button class="btn btn-secondary !min-h-9 !px-3.5 !text-xs" onclick={() => (confirmReset = false)}>Cancel</button>
				{/if}
			</div>
			<p class="muted mt-3 text-xs leading-relaxed">A reset clears favourites, recents, drafts and the offline cache. Poke never stores your files, so there is nothing to lose except settings.</p>
		</div>
	</div>

	{#if diag.length}
		<div class="mt-8">
			<h2 class="flex items-center gap-2 text-xl tracking-tight" style="color: var(--ink)"><Icon name="terminal" size={16} style="color: var(--accent-strong)" /> Recent captured errors <span class="chip">this session</span></h2>
			<div class="surface mt-3 space-y-1.5 p-4 font-mono text-xs" style="background: var(--surface-2); box-shadow: none">
				{#each diag as d}
					<div class="flex gap-2"><span class="shrink-0 muted">{new Date(d.t).toLocaleTimeString()}</span><span class="shrink-0" style="color: var(--accent-strong)">{d.kind}</span><span class="min-w-0 break-words">{d.msg}</span></div>
				{/each}
			</div>
		</div>
	{/if}
</div>

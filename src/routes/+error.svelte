<script lang="ts">
	import { page } from '$app/state';
	import Icon from '$lib/components/Icon.svelte';
	import { onMount } from 'svelte';
	import { readDiag } from '$lib/selfheal';

	let diag = $state<{ msg: string }[]>([]);
	let status = $derived(page.status || 404);
	let message = $derived(page.error?.message || '');
	let isCrash = $derived(status >= 500);

	onMount(() => {
		if (isCrash) {
			try { diag = readDiag().filter((d) => d.kind === 'error' || d.kind === 'rejection').slice(-3).reverse(); } catch { /* ignore */ }
		}
	});

	function retry() { location.reload(); }
	function resetAll() {
		try { localStorage.clear(); } catch { /* ignore */ }
		try { sessionStorage.clear(); } catch { /* ignore */ }
		try { if ('caches' in window) caches.keys().then((k) => k.forEach((n) => caches.delete(n))); } catch { /* ignore */ }
		try { if ('serviceWorker' in navigator) navigator.serviceWorker.getRegistration().then((r) => r?.unregister()); } catch { /* ignore */ }
		location.href = '/';
	}
</script>

<svelte:head>
	<title>{isCrash ? 'Something went wrong' : 'Page not found'} — Poke</title>
	<meta name="robots" content="noindex" />
</svelte:head>

<div class="mx-auto max-w-xl px-4 py-20 text-center sm:py-28">
	<span class="tile-ink mx-auto grid h-16 w-16 place-items-center {isCrash ? 'pastel-butter' : 'pastel-lilac'}" style="border-radius: 22px; color: var(--ink)">
		<Icon name={isCrash ? 'wand' : 'search'} size={28} />
	</span>
	<p class="mt-5 text-xs font-bold uppercase tracking-[0.18em]" style="color: var(--accent-strong)">Error {status}</p>
	<h1 class="mt-2 text-balance text-[2.1rem] leading-[1.06] tracking-tight sm:text-5xl" style="color: var(--ink)">{isCrash ? 'Poke hit a snag — and it’s fixable' : 'We couldn’t find that page'}</h1>

	{#if isCrash}
		<p class="muted mx-auto mt-3 max-w-md text-sm leading-relaxed">A page failed to load. Nothing was uploaded and your files are safe — try a reload first. If it keeps happening, reset the app data below.</p>
		{#if message && message !== 'Internal Error'}
			<p class="muted mt-3 inline-block rounded-full border px-3.5 py-1 text-xs" style="border-color: var(--border); background: var(--surface-2)">{message.slice(0, 140)}</p>
		{/if}
		<div class="mt-6 flex flex-wrap justify-center gap-3">
			<button class="btn btn-primary" onclick={retry}><Icon name="refresh" size={16} /> Reload this page</button>
			<a href="/" class="btn btn-secondary"><Icon name="home" size={16} /> Go home</a>
		</div>
		<details class="surface-2 mx-auto mt-7 max-w-md p-4 text-left text-xs muted">
			<summary class="cursor-pointer select-none text-center font-semibold" style="color: var(--ink)">Still broken? Self-heal options</summary>
			<div class="mt-3 space-y-3">
				<p class="leading-relaxed">A reset clears favourites, drafts and offline cache — but never your files (Poke never stores your files).</p>
				<button class="btn btn-secondary !min-h-9 !px-3.5 !text-xs" onclick={resetAll}><Icon name="trash" size={14} /> Reset app data &amp; reload</button>
				{#if diag.length}
					<div class="space-y-1 pt-2">
						<div class="font-semibold" style="color: var(--ink)">Last captured errors</div>
						{#each diag as d}
							<div class="truncate rounded-lg px-2 py-1" style="background: var(--surface)">{d.msg}</div>
						{/each}
					</div>
				{/if}
			</div>
		</details>
	{:else}
		<p class="muted mx-auto mt-3 max-w-md text-sm leading-relaxed">The tool or page you were looking for doesn’t exist. Try the full tool list, the command palette (<kbd class="rounded-md border px-1.5 py-0.5 text-[10px]" style="border-color: var(--border); background: var(--surface)">Ctrl K</kbd>) or the drop zone.</p>
		<div class="mt-6 flex flex-wrap justify-center gap-3">
			<a href="/" class="btn btn-primary"><Icon name="upload" size={16} /> Drop a file</a>
			<a href="/tools" class="btn btn-secondary">All tools</a>
		</div>
		<p class="muted mt-6 text-xs">Or search: <a class="font-semibold underline" href="/tools?q=pdf">pdf</a> · <a class="font-semibold underline" href="/tools?q=image">image</a> · <a class="font-semibold underline" href="/tools?q=calculator">calculator</a></p>
	{/if}
</div>

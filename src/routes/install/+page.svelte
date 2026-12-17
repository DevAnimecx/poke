<script lang="ts">
	import Icon from '$lib/components/Icon.svelte';
	import { pwa } from '$lib/stores/pwa.svelte';
	import { onMount } from 'svelte';

	let status = $state<'idle' | 'accepted' | 'dismissed' | 'unavailable'>('idle');
	onMount(() => pwa.init());

	async function install() {
		status = await pwa.promptInstall();
	}
</script>

<svelte:head>
	<title>Install Poke — a native-feel offline app in one tap</title>
	<meta name="description" content="Install Poke as an app on Android, iOS, Windows, macOS or Linux. Full-screen, offline-ready, no store and no signup — your files still never leave the device." />
	<link rel="canonical" href="https://poke-nine-omega.vercel.app/install" />
</svelte:head>

<div class="mx-auto max-w-4xl px-4 pb-10 pt-12">
	<div class="text-center">
		<p class="mb-4 inline-flex items-center gap-1.5 rounded-full border-[1.5px] px-3.5 py-1 text-xs font-bold" style="border-color: var(--ink); background: var(--surface); box-shadow: 2px 3px 0 0 var(--ink)">
			<Icon name="mobile" size={13} /> PWA · works like a native app
		</p>
		<h1 class="text-4xl font-black tracking-tight sm:text-5xl" style="color: var(--ink)">Install <span class="italic" style="color: var(--pop)">Poke</span></h1>
		<p class="mx-auto mt-3 max-w-xl text-base muted">One tap and Poke lives on your home screen or dock: full-screen, its own icon, and every one of the 531 tools keeps working with zero connection.</p>
	</div>

	<!-- Primary install CTA -->
	<div class="surface-ink mx-auto mt-8 flex max-w-xl flex-col items-center gap-3 p-6 text-center">
		<span class="tile-ink grid h-16 w-16 place-items-center pastel-lilac" style="border-radius: 20px; color: var(--ink)">
			<svg width="30" height="30" viewBox="0 0 24 24" fill="currentColor"><path d="M13 2 3 14h7l-1 8 10-12h-7l1-8z"/></svg>
		</span>
		<p class="text-lg font-bold" style="color: var(--ink); font-family: var(--font-display)">Poke — local file tools</p>
		<p class="text-xs muted">531 tools · 0 uploads · ~2 MB app shell + on-demand tool chunks</p>
		{#if pwa.installed}
			<span class="chip" style="background: var(--accent-soft); border-color: var(--accent); color: var(--accent-strong)"><Icon name="check" size={13} /> Already installed — you're running the app</span>
		{:else if pwa.canInstall}
			<button class="btn btn-cyan !min-h-12 !px-8 !text-base" onclick={install}><Icon name="install" size={18} /> Install Poke</button>
			{#if status === 'dismissed'}<p class="text-xs muted">No problem — the button stays here whenever you want it.</p>{/if}
		{:else}
			<p class="max-w-sm text-xs muted">Your browser hasn't offered the one-tap prompt (it only fires on HTTPS and supported browsers). Use the manual steps below — it takes about ten seconds.</p>
		{/if}
	</div>

	<!-- per-platform steps -->
	<div class="mt-12 grid gap-4 md:grid-cols-3">
		<div class="surface p-5">
			<span class="tile-ink grid h-10 w-10 place-items-center pastel-mint" style="color: var(--ink); border-radius: 12px"><Icon name="mobile" size={18} /></span>
			<h2 class="mt-3 text-lg font-bold" style="color: var(--ink); font-family: var(--font-display)">Android · Chrome</h2>
			<ol class="mt-2 list-decimal space-y-1.5 pl-4 text-sm muted">
				<li>Tap the <strong>⋮</strong> menu in Chrome.</li>
				<li>Choose <strong>Add to Home screen</strong> → <strong>Install</strong>.</li>
				<li>Confirm — Poke appears as its own app icon.</li>
			</ol>
		</div>
		<div class="surface p-5">
			<span class="tile-ink grid h-10 w-10 place-items-center pastel-blush" style="color: var(--ink); border-radius: 12px"><Icon name="share" size={18} /></span>
			<h2 class="mt-3 text-lg font-bold" style="color: var(--ink); font-family: var(--font-display)">iPhone &amp; iPad · Safari</h2>
			<ol class="mt-2 list-decimal space-y-1.5 pl-4 text-sm muted">
				<li>Tap the <strong>Share</strong> button (square with ↑).</li>
				<li>Scroll and tap <strong>Add to Home Screen</strong>.</li>
				<li>Tap <strong>Add</strong> — it opens full-screen with no browser bars.</li>
			</ol>
		</div>
		<div class="surface p-5">
			<span class="tile-ink grid h-10 w-10 place-items-center pastel-butter" style="color: var(--ink); border-radius: 12px"><Icon name="install" size={18} /></span>
			<h2 class="mt-3 text-lg font-bold" style="color: var(--ink); font-family: var(--font-display)">Windows · macOS · Linux</h2>
			<ol class="mt-2 list-decimal space-y-1.5 pl-4 text-sm muted">
				<li>In Chrome or Edge, click the <strong>install icon</strong> in the address bar (or menu → <strong>Install Poke</strong>).</li>
				<li>Confirm — it becomes a standalone window in your dock / taskbar.</li>
				<li>On Firefox, use <strong>Add <em>this site</em> to Home screen</strong> or just bookmark it.</li>
			</ol>
		</div>
	</div>

	<!-- what you get -->
	<div class="surface-2 mt-10 grid gap-4 p-6 sm:grid-cols-2">
		{#each [
			{ icon: 'zap', t: 'Instant launch', d: 'Opens straight into the app shell from cache — no browser chrome, no URL bar.', pastel: 'pastel-lilac' },
			{ icon: 'wifi-off', t: 'Truly offline', d: 'After first load, every tool you have visited works in airplane mode.', pastel: 'pastel-mint' },
			{ icon: 'lock', t: 'Still zero uploads', d: 'Installing changes nothing about privacy: files never leave the device.', pastel: 'pastel-blush' },
			{ icon: 'refresh', t: 'Self-updating', d: 'When a new version ships you get a one-tap "update ready" toast.', pastel: 'pastel-butter' }
		] as f}
			<div class="flex items-start gap-3">
				<span class="tile-ink grid h-10 w-10 shrink-0 place-items-center {f.pastel}" style="color: var(--ink); border-radius: 12px"><Icon name={f.icon} size={18} /></span>
				<div>
					<p class="text-sm font-bold" style="color: var(--ink)">{f.t}</p>
					<p class="mt-0.5 text-xs muted">{f.d}</p>
				</div>
			</div>
		{/each}
	</div>

	<div class="mt-10 text-center">
		<a href="/" class="btn btn-primary">Back to the tools <Icon name="arrow-right" size={15} /></a>
	</div>
</div>

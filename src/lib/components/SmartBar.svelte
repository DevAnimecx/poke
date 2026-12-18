<script lang="ts">
	import Icon from './Icon.svelte';
	import { pwa } from '$lib/stores/pwa.svelte';
	import { prefs } from '$lib/stores/prefs.svelte';
	import { toast } from '$lib/stores/toast.svelte';
	import { eco } from '$lib/stores/ecosystem.svelte';
	import { onMount } from 'svelte';

	let showInstall = $state(false);

	onMount(() => {
		pwa.init();
		prefs.init();
		eco.init();
	});

	// Show the install nudge when the browser offers a prompt, or on iOS Safari (Share sheet tip).
	$effect(() => {
		showInstall = (pwa.canInstall || pwa.iosTip) && !pwa.installed && !prefs.installDismissed;
	});

	async function install() {
		const r = await pwa.promptInstall();
		if (r === 'accepted') showInstall = false;
	}
</script>

<!-- Offline pill -->
{#if !pwa.online}
	<div class="fixed left-1/2 top-3 z-[95] -translate-x-1/2" role="status">
		<span class="flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-semibold" style="border-color: color-mix(in srgb, var(--ink) 14%, transparent); background: var(--surface); color: var(--ink); box-shadow: var(--shadow-pop)">
			<Icon name="wifi-off" size={13} style="color: var(--accent-strong)" /> Offline — everything still works
		</span>
	</div>
{/if}

<!-- Update ready toast -->
{#if pwa.updateReady}
	<div class="fixed left-1/2 top-3 z-[95] -translate-x-1/2" role="status">
		<button onclick={() => pwa.applyUpdate()} class="flex items-center gap-2 rounded-full px-4 py-2 text-xs font-semibold text-white transition-transform hover:-translate-y-0.5" style="background: linear-gradient(145deg, var(--accent) 0%, var(--accent-strong) 100%); box-shadow: var(--shadow-accent)">
			<Icon name="refresh" size={13} /> A new version is ready — tap to update
		</button>
	</div>
{/if}

<!-- Just installed — celebrate -->
{#if pwa.justInstalled}
	<div class="fixed left-1/2 top-3 z-[95] -translate-x-1/2" role="status">
		<span class="flex items-center gap-1.5 rounded-full border px-4 py-2 text-xs font-semibold" style="border-color: var(--border); background: var(--surface); color: var(--ink); box-shadow: var(--shadow-pop)">
			<Icon name="check" size={13} strokeWidth={3} style="color: var(--accent-strong)" /> Installed — look for Poke on your home screen or dock
		</span>
	</div>
{/if}

<!-- Toast stack (invisible wins surfaced briefly) -->
{#if toast.toasts.length}
	<div class="pointer-events-none fixed inset-x-3 bottom-[88px] z-[70] flex flex-col items-center gap-2 lg:inset-x-auto lg:bottom-6 lg:right-6 lg:items-end" aria-live="polite">
		{#each toast.toasts as t (t.id)}
			<div class="fade-up pointer-events-auto flex max-w-sm items-center gap-2.5 rounded-2xl border px-3.5 py-2.5 text-xs font-medium" style="border-color: var(--border); background: var(--surface); color: var(--ink); box-shadow: var(--shadow-pop)" role="status">
				<Icon name={t.kind === 'success' ? 'check' : 'sparkles'} size={14} style="color: {t.kind === 'success' ? 'var(--accent-strong)' : t.kind === 'warn' ? '#b45309' : 'var(--pop)'}" />
				<span class="min-w-0 flex-1">{t.message}</span>
				<button onclick={() => toast.dismiss(t.id)} class="grid h-6 w-6 shrink-0 place-items-center rounded-md hover:bg-[var(--surface-2)]" aria-label="Dismiss"><Icon name="x" size={12} /></button>
			</div>
		{/each}
	</div>
{/if}

<!-- Install nudge -->
{#if showInstall}
	<div class="fixed inset-x-3 bottom-[86px] z-[60] lg:inset-x-auto lg:bottom-5 lg:right-5 lg:w-[360px]">
		<div class="fade-up flex items-start gap-3 rounded-[22px] border p-4" style="border-color: var(--border); background: var(--surface); box-shadow: var(--shadow-pop)" role="dialog" aria-label="Install Poke">
			<span class="grid h-11 w-11 shrink-0 place-items-center rounded-[14px] text-white" style="background: linear-gradient(145deg, var(--accent) 0%, var(--accent-strong) 100%)"><Icon name="install" size={20} /></span>
			<div class="min-w-0 flex-1">
				<p class="text-sm font-semibold" style="color: var(--ink)">Install Poke as an app</p>
				{#if pwa.iosTip}
					<p class="mt-0.5 text-xs muted">Tap <strong>Share</strong> <Icon name="share" size={11} class="inline" /> then <strong>Add to Home Screen</strong> — full screen, offline, no browser chrome.</p>
				{:else}
					<p class="mt-0.5 text-xs muted">Full-screen, own icon in your dock, works offline. No store, no signup.</p>
					<div class="mt-2.5 flex flex-wrap gap-2">
						<button onclick={install} class="btn btn-cyan !min-h-8 !px-3.5 !text-xs"><Icon name="install" size={13} /> Install now</button>
						<a href="/install" class="btn btn-ghost !min-h-8 !px-3 !text-xs">How it works</a>
					</div>
				{/if}
			</div>
			<button onclick={() => { prefs.dismissInstall(); showInstall = false; }} class="grid h-7 w-7 shrink-0 place-items-center rounded-lg hover:bg-[var(--surface-2)]" aria-label="Dismiss install prompt"><Icon name="x" size={14} /></button>
		</div>
	</div>
{/if}

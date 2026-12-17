<script lang="ts">
	import '../app.css';
	import { onMount } from 'svelte';
	import Header from '$lib/components/Header.svelte';
	import Footer from '$lib/components/Footer.svelte';
	import SearchModal from '$lib/components/SearchModal.svelte';
	import BottomNav from '$lib/components/BottomNav.svelte';
	import SmartBar from '$lib/components/SmartBar.svelte';
	import { theme } from '$lib/stores/theme.svelte';
	import { prefs } from '$lib/stores/prefs.svelte';
	import { pwa } from '$lib/stores/pwa.svelte';
	import { eco } from '$lib/stores/ecosystem.svelte';
	import { device, installCrashGuard, installVisibilityReload, releaseAllUrls } from '$lib/smart';
	import { installErrorTap, pushDiag, autoReloadJustHappened, recentlyAutoReloaded } from '$lib/selfheal';
	import { toast } from '$lib/stores/toast.svelte';
	import FirstRun from '$lib/components/FirstRun.svelte';

	let { children } = $props();
	let searchOpen = $state(false);

	onMount(() => {
		theme.init();
		prefs.init();
		pwa.init();
		eco.init();
		device.init();
		installCrashGuard();
		installVisibilityReload();
		// Self-healing: mark hydrated for the pre-hydration recovery card, then install the error-tap.
		try {
			const b = (window as any).__pokeBoot;
			if (b) b.hydrated = true;
			// If we only got here because of an auto-reload, let the user know everything is fine.
			if (autoReloadJustHappened()) {
				pushDiag('boot', 'Recovered after an automatic reload.');
				setTimeout(() => toast.push('Recovered automatically — you’re back on track.', 'info', 3500), 600);
			}
			// Memory-pressure handler the error-tap calls: release object URLs and ask the SW to drop caches.
			(window as any).__pokeHealMemory = () => {
				try { releaseAllUrls(); } catch { /* ignore */ }
				try { navigator.serviceWorker?.controller?.postMessage({ type: 'PURGE_CACHE' }); } catch { /* ignore */ }
				toast.push('Memory was running low — Poke freed what it could. Try a smaller file or close a tab.', 'warn', 6000);
			};
		} catch { /* ignore */ }
		installErrorTap({
			onError: (msg, kind) => {
				if (kind === 'unknown') console.warn('[poke:heal] captured error:', msg);
			}
		});
		void recentlyAutoReloaded;
		// Register the service worker for offline/PWA.
		if ('serviceWorker' in navigator) {
			navigator.serviceWorker.register('/sw.js').catch(() => {});
		}
		// Offline smartness: whenever favourites change, ask the SW to pre-cache those tool pages.
		$effect(() => {
			const urls = prefs.favorites.map((s) => `/t/${s}`);
			if (!urls.length || !('serviceWorker' in navigator)) return;
			navigator.serviceWorker.ready
				.then((reg) => reg.active?.postMessage({ type: 'PRECACHE', urls }))
				.catch(() => {});
		});
		const onKey = (e: KeyboardEvent) => {
			if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); searchOpen = !searchOpen; }
			if (e.key === '/' && !searchOpen && !['INPUT', 'TEXTAREA', 'SELECT'].includes((e.target as HTMLElement)?.tagName)) {
				e.preventDefault();
				searchOpen = true;
			}
			if (e.key === 'Escape') searchOpen = false;
		};
		window.addEventListener('keydown', onKey);
		return () => window.removeEventListener('keydown', onKey);
	});
</script>

<a href="#main" class="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-[100] focus:rounded-full focus:bg-[var(--ink)] focus:px-4 focus:py-2 focus:text-[color:var(--bg)]">Skip to content</a>

<div class="app-frame">
	<Header onSearch={() => (searchOpen = true)} />

	<main id="main" class="min-h-[70vh] pb-24 lg:pb-0">
		{@render children()}
	</main>

	<Footer />
</div>
<BottomNav onSearch={() => (searchOpen = true)} />
<SmartBar />
<SearchModal bind:open={searchOpen} />
<FirstRun />

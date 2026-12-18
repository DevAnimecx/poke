<script lang="ts">
	import Icon from '$lib/components/Icon.svelte';
	import Seo from '$lib/components/Seo.svelte';
	import { pwa } from '$lib/stores/pwa.svelte';
	import { TOOLS } from '$lib/meta';
	import { SITE, absUrl, publisherNode } from '$lib/site';
	import { onMount } from 'svelte';

	const toolCount = TOOLS.length;
	let status = $state<'idle' | 'accepted' | 'dismissed' | 'unavailable'>('idle');
	onMount(() => pwa.init());

	async function install() {
		status = await pwa.promptInstall();
	}

	const title = 'Install Poke — a native-feel offline app in one tap';
	const description = 'Install Poke as an app on Android, iOS, Windows, macOS or Linux. Full-screen, offline-ready, no store and no signup — your files still never leave the device.';

	const steps = [
		{ h: 'Android — Chrome, Edge, Samsung Internet', body: ['Tap the ⋮ menu in Chrome (or the install icon in the address bar).', 'Choose Add to Home screen → Install.', 'Confirm — Poke appears as its own app icon.'] },
		{ h: 'iPhone & iPad — Safari', body: ['Open the site in Safari and tap the Share button (square with an upward arrow).', 'Scroll and tap Add to Home Screen.', 'Tap Add — it opens full-screen with no browser bars.'] },
		{ h: 'Windows, macOS & Linux — Chrome or Edge', body: ['Click the install icon at the right end of the address bar (or menu → Install Poke).', 'Confirm — it becomes a standalone window in your dock or taskbar.', 'On Firefox, bookmark the page or use Add this site to Home screen.'] }
	];
	const perks = [
		{ icon: 'zap', t: 'Instant launch', d: 'Opens straight into the app shell from cache — no browser chrome, no URL bar.', pastel: 'pastel-lilac' },
		{ icon: 'wifi-off', t: 'Truly offline', d: 'After first load, every tool you have visited works in airplane mode.', pastel: 'pastel-mint' },
		{ icon: 'lock', t: 'Still zero uploads', d: 'Installing changes nothing about privacy: files never leave the device.', pastel: 'pastel-blush' },
		{ icon: 'refresh', t: 'Self-updating', d: 'When a new version ships you get a one-tap “update ready” toast.', pastel: 'pastel-butter' }
	];

	const jsonLd = [
		{
			'@context': 'https://schema.org',
			'@type': 'HowTo',
			name: 'How to install Poke as an app',
			description,
			totalTime: 'PT30S',
			step: steps.map((s, i) => ({
				'@type': 'HowToStep',
				position: i + 1,
				name: s.h,
				text: s.body.join(' ')
			}))
		},
		{
			'@context': 'https://schema.org',
			'@type': 'WebPage',
			name: 'Install Poke',
			description,
			url: absUrl('/install'),
			isPartOf: { '@type': 'WebSite', name: SITE.name, url: `${SITE.url}/` },
			publisher: publisherNode()
		},
		{
			'@context': 'https://schema.org',
			'@type': 'BreadcrumbList',
			itemListElement: [
				{ '@type': 'ListItem', position: 1, name: 'Poke', item: `${SITE.url}/` },
				{ '@type': 'ListItem', position: 2, name: 'Install', item: absUrl('/install') }
			]
		}
	];
</script>

<Seo {title} {description} path="/install" {jsonLd} />

<div class="mx-auto max-w-4xl px-4 pb-16 pt-8 sm:px-6 sm:pt-12">
	<header class="text-center">
		<p class="mb-4 inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1 text-xs font-semibold" style="border-color: color-mix(in srgb, var(--accent) 24%, var(--border)); background: var(--surface); color: var(--accent-strong); box-shadow: var(--shadow-xs)">
			<Icon name="mobile" size={13} /> PWA · works like a native app
		</p>
		<h1 class="text-[2.6rem] leading-[1.04] tracking-tight sm:text-6xl" style="color: var(--ink)">Install <span class="italic" style="color: var(--pop)">Poke</span></h1>
		<p class="mx-auto mt-4 max-w-xl text-pretty text-base leading-relaxed muted">One tap and Poke lives on your home screen or dock: full-screen, its own icon, and every one of the {toolCount} tools keeps working with zero connection.</p>
	</header>

	<!-- Primary install CTA -->
	<div class="surface-ink mx-auto mt-8 flex max-w-xl flex-col items-center gap-3 p-7 text-center" style="background: linear-gradient(140deg, color-mix(in srgb, var(--accent-soft) 75%, var(--surface)), var(--surface) 72%)">
		<span class="grid h-16 w-16 place-items-center rounded-[20px] text-white" style="background: linear-gradient(145deg, var(--accent), var(--accent-strong)); box-shadow: var(--shadow-accent)">
			<svg width="30" height="30" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M13 2 3 14h7l-1 8 10-12h-7l1-8z"/></svg>
		</span>
		<p class="text-xl font-bold tracking-tight" style="color: var(--ink); font-family: var(--font-display)">Poke — local file tools</p>
		<p class="text-xs muted">{toolCount} tools · 0 uploads · ~2 MB app shell + on-demand tool chunks</p>
		{#if pwa.installed}
			<span class="chip" style="background: var(--surface); border-color: color-mix(in srgb, var(--accent) 26%, var(--border)); color: var(--accent-strong)"><Icon name="check" size={13} /> Already installed — you’re running the app</span>
		{:else if pwa.canInstall}
			<button class="btn btn-cyan !min-h-12 !px-8 !text-base" onclick={install}><Icon name="install" size={18} /> Install Poke</button>
			{#if status === 'dismissed'}<p class="text-xs muted">No problem — the button stays here whenever you want it.</p>{/if}
		{:else}
			<p class="max-w-sm text-xs muted">Your browser hasn’t offered the one-tap prompt (it only fires on HTTPS and supported browsers). Use the manual steps below — it takes about ten seconds.</p>
		{/if}
	</div>

	<!-- per-platform steps -->
	<div class="mt-12 grid gap-4 md:grid-cols-3">
		{#each steps as s, i}
			<div class="surface p-5">
				<span class="tile-ink grid h-10 w-10 place-items-center {['pastel-mint', 'pastel-blush', 'pastel-butter'][i]}" style="color: var(--ink); border-radius: 12px"><Icon name={['mobile', 'share', 'install'][i]} size={18} /></span>
				<h2 class="mt-3.5 text-lg font-bold tracking-tight" style="color: var(--ink); font-family: var(--font-display)">{s.h}</h2>
				<ol class="mt-2.5 list-decimal space-y-1.5 pl-4 text-sm muted">
					{#each s.body as line}<li>{line}</li>{/each}
				</ol>
			</div>
		{/each}
	</div>

	<!-- what you get -->
	<div class="surface-2 mt-10 grid gap-5 p-6 sm:grid-cols-2">
		{#each perks as f}
			<div class="flex items-start gap-3">
				<span class="tile-ink grid h-10 w-10 shrink-0 place-items-center {f.pastel}" style="color: var(--ink); border-radius: 12px"><Icon name={f.icon} size={18} /></span>
				<div>
					<p class="text-sm font-bold" style="color: var(--ink)">{f.t}</p>
					<p class="mt-0.5 text-xs leading-relaxed muted">{f.d}</p>
				</div>
			</div>
		{/each}
	</div>

	<div class="mt-10 flex flex-wrap justify-center gap-3">
		<a href="/" class="btn btn-primary">Back to the tools <Icon name="arrow-right" size={15} /></a>
		<a href="/guides/install-poke-as-an-offline-app" class="btn btn-secondary">Read the install guide</a>
	</div>
</div>

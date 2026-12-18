<script lang="ts">
	import Icon from './Icon.svelte';
	import { browser } from '$app/environment';
	import { onMount } from 'svelte';
	import { TOOLS } from '$lib/meta';

	const KEY = 'poke-tour-v1';
	let step = $state(-1);
	let leaving = $state(false);

	const STEPS = [
		{ icon: 'command', title: 'Press Ctrl K anywhere', body: `The command palette searches all ${TOOLS.length} tools, your recents and favourites — and runs actions like “dark mode”.` },
		{ icon: 'layers', title: 'Chain tools into a pipeline', body: 'Drop a file once and Poke walks it through every step — compress → resize → convert — handing the output along.' },
		{ icon: 'install', title: 'Install it like a real app', body: 'One click puts Poke in your dock or home screen. It opens full-screen and works completely offline.' }
	];

	function done() {
		try { localStorage.setItem(KEY, new Date().toISOString()); } catch { /* ignore */ }
		leaving = true;
		setTimeout(() => (step = -2), 180);
	}

	function next() {
		if (step >= STEPS.length - 1) done();
		else step += 1;
	}

	onMount(() => {
		if (!browser) return;
		// Onboarding only on the home page — never mid-task on a tool page.
		if (location.pathname !== '/') return;
		let timer: ReturnType<typeof setTimeout> | undefined;
		try {
			if (!localStorage.getItem(KEY)) {
				// Wait a beat so the page settles before the tour slides in.
				timer = setTimeout(() => { if (step === -1 && location.pathname === '/') step = 0; }, 1800);
			}
		} catch { /* private mode */ }
		const onKey = (e: KeyboardEvent) => {
			if (e.key === 'Escape' && step >= 0 && step < STEPS.length) done();
		};
		window.addEventListener('keydown', onKey);
		return () => {
			if (timer) clearTimeout(timer);
			window.removeEventListener('keydown', onKey);
		};
	});
</script>

{#if step >= 0 && step < STEPS.length}
	{@const s = STEPS[step]}
	<div class="pointer-events-none fixed inset-x-3 bottom-[88px] z-[65] flex justify-center lg:inset-x-auto lg:bottom-6 lg:right-6 lg:justify-end" role="dialog" aria-label="Welcome tour" aria-live="polite">
		<div class="fade-up pointer-events-auto relative w-full max-w-[324px] rounded-[22px] border-[1.5px] p-4 pr-9" style="border-color: var(--ink); background: var(--surface); box-shadow: var(--shadow-hard), 0 24px 48px -24px rgba(0,0,0,.35); {leaving ? 'opacity: 0; transform: translateY(8px); transition: opacity 160ms ease-out, transform 160ms ease-out;' : ''}">
			<button onclick={done} class="absolute right-2.5 top-2.5 grid h-7 w-7 place-items-center rounded-full transition-colors hover:bg-[var(--surface-2)]" aria-label="Close tour"><Icon name="x" size={13} /></button>
			<div class="flex items-start gap-3">
				<span class="tile-ink grid h-10 w-10 shrink-0 place-items-center pastel-sky" style="border-radius: 13px; color: var(--ink)"><Icon name={s.icon} size={19} /></span>
				<div class="min-w-0 flex-1">
					<p class="text-[10.5px] font-bold uppercase tracking-wider" style="color: var(--accent-strong)">Quick tour · {step + 1} of {STEPS.length}</p>
					<p class="mt-0.5 text-sm font-bold leading-snug" style="color: var(--ink)">{s.title}</p>
					<p class="mt-1 text-xs leading-relaxed muted">{s.body}</p>
				</div>
			</div>
			<div class="mt-3 flex items-center gap-2 pl-[52px]">
				<button class="btn btn-cyan !min-h-8 !px-3.5 !text-xs" onclick={next}>{step === STEPS.length - 1 ? 'Got it' : 'Next'} <Icon name="arrow-right" size={12} /></button>
				<button class="btn btn-ghost !min-h-8 !px-2.5 !text-xs" onclick={done}>Skip</button>
				<span class="ml-auto flex gap-1" aria-hidden="true">
					{#each STEPS as _, i}
						<span class="h-1.5 rounded-full transition-all" style="width: {i === step ? '14px' : '6px'}; background: {i === step ? 'var(--ink)' : 'var(--border)'}"></span>
					{/each}
				</span>
			</div>
		</div>
	</div>
{/if}

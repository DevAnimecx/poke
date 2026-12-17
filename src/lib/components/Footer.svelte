<script lang="ts">
	import Icon from './Icon.svelte';
	import { CATS, TOOLS } from '$lib/meta';
	const allToolCount = TOOLS.length;

	const year = new Date().getFullYear();
</script>

<footer class="mt-24 px-4 pb-28 sm:px-6 lg:pb-6">
	<div class="mx-auto max-w-6xl">
		<div class="rounded-[28px] border-[1.5px] p-6 sm:p-9" style="border-color: var(--ink); background: var(--surface); box-shadow: var(--shadow-hard)">
			<div class="grid grid-cols-1 gap-10 md:grid-cols-4">
				<div class="md:col-span-1">
					<a href="/" class="flex items-center gap-2 text-xl font-extrabold" style:font-family="var(--font-display)">
						<span class="tile-ink h-8 w-8 pastel-lilac text-[color:var(--ink)]" aria-hidden="true" style:border-radius="10px">
							<svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor"><path d="M13 2 3 14h7l-1 8 10-12h-7l1-8z"/></svg>
						</span>
						<span style:color="var(--ink)">Poke</span>
					</a>
					<p class="muted mt-3 text-sm leading-relaxed">Drop any file. Get it done. Locally. Free. No signup. Ever.</p>
					<p class="mt-3 flex items-center gap-1.5 text-xs font-bold" style="color: var(--accent-strong)">
						<Icon name="lock" size={13} /> Your files never leave your device
					</p>
				</div>
				<div>
					<h3 class="mb-3 text-xs font-bold uppercase tracking-wider muted">Categories</h3>
					<ul class="space-y-2 text-sm">
						{#each CATS.slice(0, 5) as c}
							<li><a href="/tools/{c.id}" class="muted transition-colors hover:text-[var(--ink)]">{c.name}</a></li>
						{/each}
					</ul>
				</div>
				<div>
					<h3 class="mb-3 text-xs font-bold uppercase tracking-wider muted">More</h3>
					<ul class="space-y-2 text-sm">
						{#each CATS.slice(5) as c}
							<li><a href="/tools/{c.id}" class="muted transition-colors hover:text-[var(--ink)]">{c.name}</a></li>
						{/each}
						<li><a href="/tools" class="muted transition-colors hover:text-[var(--ink)]">All {allToolCount} tools</a></li>
					</ul>
				</div>
				<div>
					<h3 class="mb-3 text-xs font-bold uppercase tracking-wider muted">Poke</h3>
					<ul class="space-y-2 text-sm">
						<li><a href="/about" class="muted transition-colors hover:text-[var(--ink)]">Privacy promise</a></li>
						<li><a href="/compare" class="muted transition-colors hover:text-[var(--ink)]">Poke vs iLovePDF</a></li>
						<li><a href="/changelog" class="muted transition-colors hover:text-[var(--ink)]">Changelog</a></li>
						<li><a href="/self-check" class="muted transition-colors hover:text-[var(--ink)]">Self-check &amp; recovery</a></li>
						<li><a href="/llms.txt" class="muted transition-colors hover:text-[var(--ink)]">llms.txt (for AI)</a></li>
					</ul>
				</div>
			</div>
			<div class="mt-10 flex flex-col items-start justify-between gap-3 border-t pt-6 text-xs muted sm:flex-row sm:items-center" style="border-color: var(--border)">
				<p>© {year} Poke · Developed by <span class="font-semibold" style="color: var(--ink)">Adarsh Kushwah</span> · MIT licensed</p>
				<p class="flex items-center gap-1.5"><Icon name="zap" size={12} /> {allToolCount} tools · 0 bytes uploaded</p>
			</div>
		</div>
	</div>
</footer>

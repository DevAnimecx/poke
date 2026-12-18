<script lang="ts">
	import Icon from './Icon.svelte';
	import { CATS, TOOLS } from '$lib/meta';
	const allToolCount = TOOLS.length;

	const year = new Date().getFullYear();
</script>

<footer class="mt-24 px-4 pb-28 sm:px-6 lg:pb-8">
	<div class="mx-auto max-w-6xl">
		<div class="rounded-[28px] border p-6 sm:p-9" style="border-color: var(--border); background: var(--surface); box-shadow: var(--shadow-card)">
			<div class="grid grid-cols-1 gap-10 md:grid-cols-[1.15fr_.85fr_.85fr_.85fr]">
				<div>
					<a href="/" class="flex items-center gap-2.5 text-xl font-bold" style:font-family="var(--font-display)">
						<span class="grid h-8 w-8 place-items-center rounded-[10px] text-white" style="background: linear-gradient(145deg, var(--accent) 0%, var(--accent-strong) 100%)" aria-hidden="true">
							<svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor"><path d="M13 2 3 14h7l-1 8 10-12h-7l1-8z"/></svg>
						</span>
						<span style="color: var(--ink)">Poke</span>
					</a>
					<p class="muted mt-3 max-w-xs text-sm leading-relaxed">Drop any file. Get it done. Locally. {allToolCount} free tools that never upload your files — no signup, no limits, no watermarks.</p>
					<p class="mt-4 inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold" style="background: var(--accent-soft); color: var(--accent-strong)">
						<Icon name="lock" size={12} /> Your files never leave your device
					</p>
				</div>
				<div>
					<h3 class="mb-3 text-[11px] font-bold uppercase tracking-[0.12em] muted">Categories</h3>
					<ul class="space-y-2 text-sm">
						{#each CATS.slice(0, 7) as c}
							<li><a href="/tools/{c.id}" class="muted transition-colors hover:text-[var(--ink)]">{c.name}</a></li>
						{/each}
						<li><a href="/tools" class="font-semibold transition-colors hover:text-[var(--accent-strong)]" style="color: var(--accent-strong)">All {allToolCount} tools →</a></li>
					</ul>
				</div>
				<div>
					<h3 class="mb-3 text-[11px] font-bold uppercase tracking-[0.12em] muted">More categories</h3>
					<ul class="space-y-2 text-sm">
						{#each CATS.slice(7) as c}
							<li><a href="/tools/{c.id}" class="muted transition-colors hover:text-[var(--ink)]">{c.name}</a></li>
						{/each}
					</ul>
				</div>
				<div>
					<h3 class="mb-3 text-[11px] font-bold uppercase tracking-[0.12em] muted">Explore</h3>
					<ul class="space-y-2 text-sm">
						<li><a href="/guides" class="muted transition-colors hover:text-[var(--ink)]">Guides</a></li>
						<li><a href="/faq" class="muted transition-colors hover:text-[var(--ink)]">FAQ</a></li>
						<li><a href="/pipeline" class="muted transition-colors hover:text-[var(--ink)]">Pipeline builder</a></li>
						<li><a href="/compare" class="muted transition-colors hover:text-[var(--ink)]">Poke vs iLovePDF</a></li>
						<li><a href="/install" class="muted transition-colors hover:text-[var(--ink)]">Install the app</a></li>
						<li><a href="/about" class="muted transition-colors hover:text-[var(--ink)]">Privacy promise</a></li>
						<li><a href="/changelog" class="muted transition-colors hover:text-[var(--ink)]">Changelog</a></li>
						<li><a href="/self-check" class="muted transition-colors hover:text-[var(--ink)]">Self-check &amp; recovery</a></li>
						<li><a href="/llms.txt" class="muted transition-colors hover:text-[var(--ink)]">llms.txt (for AI)</a></li>
					</ul>
				</div>
			</div>
			<div class="mt-10 flex flex-col items-start justify-between gap-3 border-t pt-6 text-xs muted sm:flex-row sm:items-center" style="border-color: var(--border)">
				<p>© {year} Poke · Developed by <a href="https://github.com/DevAnimecx" rel="noopener" class="font-semibold hover:underline" style="color: var(--ink)">Adarsh Kushwah</a> · MIT licensed</p>
				<p class="flex items-center gap-1.5"><Icon name="zap" size={12} style="color: var(--accent)" /> {allToolCount} tools · 0 bytes uploaded</p>
			</div>
		</div>
	</div>
</footer>

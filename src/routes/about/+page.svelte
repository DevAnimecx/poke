<script lang="ts">
	import Icon from '$lib/components/Icon.svelte';
	import { TOOLS } from '$lib/meta';
	const toolCount = TOOLS.length;
</script>

<svelte:head>
	<title>About & Privacy Promise — Poke</title>
	<meta name="description" content="Poke processes every file locally in your browser. No uploads, no servers touching your data, no accounts, no tracking. Read the privacy promise and how it works." />
	<link rel="canonical" href="https://poke-nine-omega.vercel.app/about" />
</svelte:head>

<div class="mx-auto max-w-3xl px-4 py-12">
	<h1 class="text-4xl font-black tracking-tight sm:text-5xl" style="color: var(--ink)">The privacy promise</h1>
	<p class="mt-4 text-lg leading-relaxed">Poke exists because the biggest file-conversion sites make you <em>upload your files to their servers</em> and then meter you with daily limits, signups and ads. Poke does the opposite: <strong>every tool runs inside your browser</strong>. Your files never leave your device.</p>

	<div class="surface mt-8 p-6">
		<h2 class="flex items-center gap-2 text-xl font-bold" style="font-family: var(--font-display)"><span class="tile-ink inline-grid h-8 w-8 place-items-center pastel-lilac" style="border-radius: 10px; color: var(--ink)"><Icon name="lock" size={15} /></span> What "local-first" actually means</h2>
		<ul class="mt-3 space-y-2.5 text-sm leading-relaxed">
			<li class="flex gap-2.5"><Icon name="check" size={16} class="mt-0.5 shrink-0" style="color: var(--accent-strong)" /> <span><strong>No uploads.</strong> Files are read with the browser's File API and processed with WebAssembly and JavaScript in the same tab. You can disconnect from the internet after the page loads and everything still works.</span></li>
			<li class="flex gap-2.5"><Icon name="check" size={16} class="mt-0.5 shrink-0" style="color: var(--accent-strong)" /> <span><strong>No accounts.</strong> There is no signup, no email, no cookie consent banner — because there are no cookies to consent to.</span></li>
			<li class="flex gap-2.5"><Icon name="check" size={16} class="mt-0.5 shrink-0" style="color: var(--accent-strong)" /> <span><strong>No limits.</strong> No daily caps, no file counts, no watermarks. The only ceiling is your browser's memory (~2 GB per file).</span></li>
			<li class="flex gap-2.5"><Icon name="check" size={16} class="mt-0.5 shrink-0" style="color: var(--accent-strong)" /> <span><strong>No tracking.</strong> No third-party analytics scripts, no ad networks, no fingerprinting. The page itself is static files.</span></li>
		</ul>
	</div>

	<h2 class="mt-14 text-2xl font-bold" style="color: var(--ink)">How you can verify it yourself</h2>
	<p class="mt-2 text-sm leading-relaxed muted">You don't have to take our word for it — every claim here is checkable in about a minute:</p>
	<div class="mt-4 grid gap-3 sm:grid-cols-3">
		{#each [
			{ t: 'Open DevTools → Network', d: 'Drop a file and run a tool. No request carries your file. The only traffic is the static app shell and, once per tool family, the WASM library.' },
			{ t: 'Turn on airplane mode', d: 'Load Poke once, then go offline. Drop a file and convert it — it keeps working, because nothing depends on a server.' },
			{ t: 'Read the source', d: 'Every tool is plain TypeScript in the repository. The transformation code runs where you can see it.' }
		] as c}
			<div class="surface p-4">
				<p class="text-sm font-bold">{c.t}</p>
				<p class="muted mt-1.5 text-xs leading-relaxed">{c.d}</p>
			</div>
		{/each}
	</div>

	<h2 class="mt-14 text-2xl font-bold" style="color: var(--ink)">How it's built</h2>
	<p class="mt-2 text-sm leading-relaxed muted">Poke is a static site: SvelteKit + TypeScript + Tailwind, exporting to plain HTML/CSS/JS. The heavy lifting is done by open-source, permissively licensed libraries, all running client-side:</p>
	<ul class="mt-4 grid gap-2 text-sm sm:grid-cols-2">
		{#each [
			['pdf-lib / @cantoo/pdf-lib', 'PDF building, merging, encrypting'],
			['PDF.js', 'rendering PDF pages to canvas'],
			['Tesseract.js', 'OCR for images and scanned PDFs'],
			['SheetJS (xlsx)', 'Excel read/write'],
			['JSZip / zip.js', 'ZIP, including AES-encrypted archives'],
			['gifenc', 'animated GIF encoding'],
			['@breezystack/lamejs', 'MP3 encoding'],
			['marked / turndown', 'Markdown ↔ HTML'],
			['js-yaml, qrcode, jsQR', 'YAML, QR generation & reading'],
			['Web Crypto / Web Audio / WebCodecs', 'AES, audio, video — native browser APIs']
		] as l}
			<li class="surface flex flex-col gap-0.5 p-3"><code class="text-xs font-semibold">{l[0]}</code><span class="muted text-xs">{l[1]}</span></li>
		{/each}
	</ul>

	<h2 class="mt-14 text-2xl font-bold" style="color: var(--ink)">What Poke will never do</h2>
	<ul class="mt-3 space-y-2 text-sm">
		{#each ['Upload your files to a server', 'Add ads or tracking', 'Add daily limits or paywalls', 'Require an account or email', 'Put watermarks on your results', 'Sell your data'] as item}
			<li class="flex items-center gap-2.5"><span class="grid h-5 w-5 shrink-0 place-items-center rounded-full bg-red-500/12 text-red-600"><Icon name="x" size={12} strokeWidth={3} /></span> {item}</li>
		{/each}
	</ul>

	<div class="surface-ink mt-14 flex flex-wrap items-center gap-4 p-6">
		<div class="min-w-0 flex-1">
			<p class="font-bold">{toolCount} tools. Zero uploads. Free forever.</p>
			<p class="muted mt-1 text-sm">Start with the drop zone — Poke works out what your file is and what you can do with it.</p>
		</div>
		<a href="/" class="btn btn-primary"><Icon name="upload" size={16} /> Drop a file</a>
	</div>
</div>

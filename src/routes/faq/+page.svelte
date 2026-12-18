<script lang="ts">
	import Icon from '$lib/components/Icon.svelte';
	import Seo from '$lib/components/Seo.svelte';
	import { CATS, TOOLS } from '$lib/meta';
	import { SITE, absUrl, publisherNode } from '$lib/site';

	const toolCount = TOOLS.length;

	const GENERAL: { q: string; a: string; icon: string }[] = [
		{
			icon: 'lock',
			q: 'Are my files uploaded to a server?',
			a: 'No. Poke is a static website with no upload endpoint. Every tool runs inside your browser tab using WebAssembly and native browser APIs, so your files never leave your device. You can confirm this in your browser’s Network tab, or load a tool once and keep working with Wi-Fi turned off.'
		},
		{
			icon: 'heart',
			q: 'Is Poke really free? What’s the catch?',
			a: 'Poke is free with no catch: no account, no email, no subscription, no daily limits, no watermarks and no ads or trackers. It is an open-source project (MIT licence) built and maintained by Adarsh Kushwah.'
		},
		{
			icon: 'zap',
			q: 'How many tools does Poke have and what do they cover?',
			a: `${toolCount} tools across ${CATS.length} categories: PDF, images, video, audio, documents, data, archives, security, web and developer utilities, calculators, health, text, ebooks, fonts and more. Every tool is listed on the All tools page with search and category filters.`
		},
		{
			icon: 'wifi-off',
			q: 'Does Poke work offline?',
			a: 'Yes. Install Poke as a PWA (or simply load a tool page once while online) and it keeps working without a connection. The app shell is cached, and each tool’s engine is cached the first time you use it. A handful of clearly labelled “Live lookup” tools — weather, currency rates, DNS, WHOIS and similar — need internet because they fetch fresh public data.'
		},
		{
			icon: 'info',
			q: 'Which tools need an internet connection?',
			a: 'Only the tools marked “Live lookup” on their page — for example weather forecasts, live currency and crypto rates, DNS lookups, WHOIS, HTTP status checks and dictionary lookups. They call free, no-key public APIs directly from your browser. Only the words you type are sent, the source is named in the result, and offline they show a clear message instead of failing. Every other tool runs 100% locally.'
		},
		{
			icon: 'mobile',
			q: 'Does Poke work on a phone or tablet?',
			a: 'Yes. Poke is a responsive web app that works in Safari on iPhone and iPad, Chrome on Android and every modern desktop browser. You can add it to your home screen to launch it full-screen like a native app — no app store required.'
		},
		{
			icon: 'layers',
			q: 'Is there a file-size or usage limit?',
			a: 'There are no daily quotas, file-count limits or artificial size caps. The only ceiling is your device’s available memory — typically around 1–2 GB per file in a desktop browser, less on phones. Very large files simply take longer to process on-device.'
		},
		{
			icon: 'check',
			q: 'Are the outputs safe to use commercially?',
			a: 'Yes. Files you process with Poke are yours. There are no watermarks, no hidden metadata stamps beyond an optional local provenance note in supported PNG files, and no attribution requirements. Poke itself is MIT-licensed open source.'
		},
		{
			icon: 'shield',
			q: 'How is Poke different from iLovePDF or Smallpdf?',
			a: 'Cloud converters upload your files to their servers, cap free usage and require accounts or subscriptions for larger jobs. Poke removes the server entirely: files stay on your device, usage is unlimited, and there is no signup. The trade-off is that very large or exotic files are bounded by your browser’s memory and codec support.'
		},
		{
			icon: 'globe',
			q: 'Which browsers are supported?',
			a: 'Recent versions of Chrome, Edge, Firefox and Safari on desktop and mobile. Heavy tools such as OCR, video conversion and archive handling rely on WebAssembly and work best in a current browser with hardware acceleration enabled.'
		},
		{
			icon: 'sparkles',
			q: 'What happens to my favourites, recents and pipeline?',
			a: 'They are stored only in your own browser (localStorage) so Poke can pick up where you left off. Nothing is synced to a server. Clearing site data or tapping “Reset app data” on the Self-check page removes them completely.'
		},
		{
			icon: 'zap',
			q: 'Can I chain several tools in a row?',
			a: 'Yes. Use the Pipeline builder to line up tools in order and carry your files with you from one step to the next, or use the “What next?” suggestions on a result to send your output straight into a follow-up tool.'
		}
	];

	const catFaqs = CATS.flatMap((c) => (c.faqs ?? []).map((f) => ({ ...f, cat: c.name, catId: c.id })));
	const allQa = [...GENERAL.map((f) => ({ q: f.q, a: f.a })), ...catFaqs.map((f) => ({ q: f.q, a: f.a }))];

	const title = `FAQ — Free, private, local file tools | Poke`;
	const description = `Answers to common questions about Poke: are files uploaded, is it really free, does it work offline, which tools need internet, and how it compares to cloud converters.`;

	const jsonLd = [
		{
			'@context': 'https://schema.org',
			'@type': 'FAQPage',
			mainEntity: allQa.map((f) => ({ '@type': 'Question', name: f.q, acceptedAnswer: { '@type': 'Answer', text: f.a } }))
		},
		{
			'@context': 'https://schema.org',
			'@type': 'BreadcrumbList',
			itemListElement: [
				{ '@type': 'ListItem', position: 1, name: 'Poke', item: `${SITE.url}/` },
				{ '@type': 'ListItem', position: 2, name: 'FAQ', item: absUrl('/faq') }
			]
		},
		{
			'@context': 'https://schema.org',
			'@type': 'WebPage',
			name: 'Poke FAQ',
			description,
			url: absUrl('/faq'),
			isPartOf: { '@type': 'WebSite', name: SITE.name, url: `${SITE.url}/` },
			publisher: publisherNode()
		}
	];
</script>

<Seo {title} {description} path="/faq" {jsonLd} />

<div class="mx-auto max-w-5xl px-4 pb-16 pt-8 sm:px-6 sm:pt-12">
	<nav class="text-xs font-semibold muted" aria-label="Breadcrumb">
		<a href="/" class="hover:underline">Poke</a> <span class="mx-1.5 opacity-50">/</span> <span style="color: var(--text)">FAQ</span>
	</nav>

	<header class="mt-6 max-w-2xl">
		<p class="eyebrow flex items-center gap-2"><Icon name="info" size={13} /> Frequently asked</p>
		<h1 class="mt-3 text-balance text-[2.5rem] leading-[1.04] tracking-tight sm:text-[3.4rem]" style="color: var(--ink)">
			Questions, <span class="italic" style="color: var(--pop)">answered.</span>
		</h1>
		<p class="muted mt-4 text-pretty text-base leading-relaxed sm:text-lg">Everything you might want to know about how Poke handles your files, your privacy and your browser.</p>
	</header>

	<div class="mt-10 grid gap-8 lg:grid-cols-[minmax(0,1fr)_240px]">
		<div class="space-y-10">
			<section>
				<h2 class="mb-3 text-2xl tracking-tight" style="color: var(--ink)">General</h2>
				<div class="surface divide-y overflow-hidden px-5 sm:px-6" style="border-color: var(--border)">
					{#each GENERAL as f, i}
						<details class="group py-4" open={i === 0}>
							<summary class="flex cursor-pointer list-none items-center justify-between gap-3 text-[15px] font-semibold" style="color: var(--ink)">
								<span class="flex items-center gap-2.5">
									<span class="grid h-8 w-8 shrink-0 place-items-center rounded-[10px]" style="background: var(--accent-soft); color: var(--accent-strong)"><Icon name={f.icon} size={15} /></span>
									{f.q}
								</span>
								<Icon name="chevron-down" size={16} class="muted shrink-0 transition-transform group-open:rotate-180" />
							</summary>
							<p class="muted ml-[42px] mt-2 text-sm leading-relaxed">{f.a}</p>
						</details>
					{/each}
				</div>
			</section>

			<section>
				<h2 class="mb-3 text-2xl tracking-tight" style="color: var(--ink)">Category questions</h2>
				<p class="muted mb-4 text-sm">Specific answers for each group of tools.</p>
				<div class="space-y-3">
					{#each CATS as c, i (c.id)}
						{#if c.faqs?.length}
							<details class="surface group px-5 py-4 sm:px-6" open={i === 0}>
								<summary class="flex cursor-pointer list-none items-center gap-3">
									<span class="tile-ink grid h-10 w-10 shrink-0 place-items-center {['pastel-lilac', 'pastel-mint', 'pastel-butter', 'pastel-blush', 'pastel-sky', 'pastel-peach'][i % 6]}" style="border-radius: 12px; color: var(--ink)"><Icon name={c.icon} size={17} /></span>
									<span class="min-w-0 flex-1">
										<span class="block text-base font-bold" style="color: var(--ink); font-family: var(--font-display); letter-spacing: -0.015em">{c.name}</span>
										<span class="muted text-xs">{TOOLS.filter((t) => t.category === c.id).length} tools · {c.faqs.length} questions</span>
									</span>
									<Icon name="chevron-down" size={17} class="muted shrink-0 transition-transform group-open:rotate-180" />
								</summary>
								<div class="mt-3 space-y-3 border-t pt-3" style="border-color: var(--border)">
									{#each c.faqs as f}
										<div>
											<p class="text-sm font-semibold" style="color: var(--ink)">{f.q}</p>
											<p class="muted mt-1 text-sm leading-relaxed">{f.a}</p>
										</div>
									{/each}
									<a href="/tools/{c.id}" class="inline-flex items-center gap-1.5 text-xs font-semibold" style="color: var(--accent-strong)">Browse {c.name} tools <Icon name="arrow-right" size={12} /></a>
								</div>
							</details>
						{/if}
					{/each}
				</div>
			</section>
		</div>

		<aside class="space-y-4 lg:sticky lg:top-24 lg:self-start">
			<div class="surface-2 p-5">
				<p class="eyebrow !text-[10px]">Still curious?</p>
				<p class="mt-1.5 text-lg leading-snug tracking-tight" style="color: var(--ink); font-family: var(--font-display)">Read the privacy promise</p>
				<p class="muted mt-1.5 text-xs leading-relaxed">How Poke keeps every byte on your device, and why there is no server to leak it.</p>
				<a href="/about" class="mt-3 inline-flex items-center gap-1.5 text-xs font-semibold" style="color: var(--accent-strong)">About Poke <Icon name="arrow-right" size={12} /></a>
			</div>
			<div class="surface-2 p-5">
				<p class="eyebrow !text-[10px]">Step-by-step</p>
				<p class="mt-1.5 text-lg leading-snug tracking-tight" style="color: var(--ink); font-family: var(--font-display)">Practical guides</p>
				<p class="muted mt-1.5 text-xs leading-relaxed">Walkthroughs for compressing PDFs, converting HEIC, stripping EXIF and more.</p>
				<a href="/guides" class="mt-3 inline-flex items-center gap-1.5 text-xs font-semibold" style="color: var(--accent-strong)">Browse guides <Icon name="arrow-right" size={12} /></a>
			</div>
			<div class="surface-2 p-5">
				<p class="eyebrow !text-[10px]">Contribute</p>
				<p class="mt-1.5 text-lg leading-snug tracking-tight" style="color: var(--ink); font-family: var(--font-display)">Open source, MIT</p>
				<p class="muted mt-1.5 text-xs leading-relaxed">Found a bug or want a new tool? Open an issue on GitHub.</p>
				<a href={SITE.repo} rel="noopener" class="mt-3 inline-flex items-center gap-1.5 text-xs font-semibold" style="color: var(--accent-strong)">View on GitHub <Icon name="github" size={12} /></a>
			</div>
		</aside>
	</div>
</div>

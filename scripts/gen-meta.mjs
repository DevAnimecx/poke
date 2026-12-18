/**
 * Build-time generator: inspects the tool registry and writes
 *   src/lib/generated/tool-meta.json    — full generated metadata (build tooling, static/SEO)
 *   src/lib/generated/tool-index.json   — lightweight client index for cards & search
 *   src/lib/generated/details/<slug>.json — full metadata per tool (lazy-loaded on tool pages)
 *   src/lib/generated/details.ts        — slug → lazy detail import map
 *   src/lib/generated/runners.ts        — slug → lazy import() of the module that defines it
 *
 * Run via `node scripts/gen-meta.mjs` (hooked into predev/prebuild).
 */
import { createServer } from 'vite';
import { writeFileSync, mkdirSync, readdirSync, statSync, rmSync, existsSync } from 'node:fs';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const GEN = join(root, 'src/lib/generated');

function walk(dir) {
	const out = [];
	for (const name of readdirSync(dir)) {
		const p = join(dir, name);
		if (statSync(p).isDirectory()) out.push(...walk(p));
		else if (p.endsWith('.ts') && !p.endsWith('.test.ts')) out.push(p);
	}
	return out;
}

function clean(text) {
	return String(text ?? '').replace(/\s+/g, ' ').trim();
}

/** Collapse spaces inside each line but keep line breaks (for multi-line textarea placeholders). */
function cleanLines(text) {
	return String(text ?? '')
		.split(/\r?\n/)
		.map((l) => l.replace(/[ \t]+/g, ' ').trim())
		.filter(Boolean)
		.slice(0, 8)
		.join('\n');
}

/** Extra editorial copy per category (intro paragraph + FAQs for the category hub page). */
const CATEGORY_COPY = {
	pdf: {
		intro: 'PDFs are where most file tools hide a paywall — so Poke handles them entirely on your device. Merge, split, compress, rotate, watermark, sign or convert PDF pages right in the browser tab. Nothing is uploaded, so even contracts, invoices and ID scans stay private.',
		faqs: [
			{ q: 'How can I edit a PDF without uploading it?', a: 'Pick any PDF tool above, drop your file and it is processed locally with WebAssembly and browser APIs. The result downloads straight to your device — no server ever sees the document.' },
			{ q: 'Are there file-size or page limits?', a: 'Poke sets no artificial limits. Practical limits depend only on your device memory (usually around 1–2 GB per tab), and large files simply take a little longer.' },
			{ q: 'Can I use these PDF tools offline?', a: 'Yes. Once the page has loaded, the tool works without an internet connection — and you can install Poke as an app for one-tap offline access.' }
		]
	},
	image: {
		intro: 'Convert, compress, resize, crop and clean up photos without handing them to a stranger’s server. Poke’s image tools decode files with the browser’s native codecs or small local WebAssembly modules, so a 20 MP photo is processed on your own machine in moments.',
		faqs: [
			{ q: 'Which image formats are supported?', a: 'Most tools accept JPG, PNG, WebP, GIF, BMP and SVG, with AVIF and HEIC supported where your browser can decode them. Each tool lists its accepted formats before you drop a file.' },
			{ q: 'Will compressing an image reduce quality?', a: 'You choose the quality slider. At 80–85% most photos look identical to the original while shrinking dramatically; PNG output stays lossless when you select it.' },
			{ q: 'Is EXIF metadata removed?', a: 'Use the Remove EXIF tool to strip camera, GPS and date metadata before sharing. Other tools keep most metadata unless you convert formats that cannot store it.' }
		]
	},
	video: {
		intro: 'Trim clips, convert formats, grab frames and build GIFs with nothing but your browser. Loading a video into a local <video> element and re-encoding through canvas or WebCodecs means your footage never leaves the device.',
		faqs: [
			{ q: 'Why is video processing slower than image tools?', a: 'Video contains many frames, and the realtime preview or re-encode happens on your own hardware. Short clips and frame grabs finish in seconds; long conversions depend on your CPU.' },
			{ q: 'What video formats can I use?', a: 'Anything your browser can play — typically MP4 (H.264), WebM and Ogg. For unsupported codecs, convert to MP4 first, then use the other video tools.' },
			{ q: 'Are my videos uploaded for conversion?', a: 'Never. The file is read locally through browser APIs, processed in the tab and saved back to your device.' }
		]
	},
	audio: {
		intro: 'Trim, merge, convert, speed up or normalise sound using the Web Audio API — no ffmpeg download and no upload. Waveform previews are drawn from the decoded audio on your own device.',
		faqs: [
			{ q: 'Which audio formats work?', a: 'MP3, WAV, OGG, FLAC and M4A play and decode in modern browsers. Output is typically WAV or MP3 depending on the tool; exporting WAV keeps full quality.' },
			{ q: 'Can I edit a podcast episode or voice memo?', a: 'Yes — trim silence, cut sections, merge clips, boost volume or change speed. Since everything is local, sensitive recordings never leave your computer.' },
			{ q: 'Is audio processing lossy?', a: 'WAV export is lossless. MP3 export uses your chosen bitrate, so use 192 kbps or higher for music and 128 kbps is fine for speech.' }
		]
	},
	document: {
		intro: 'Turn Word docs, Markdown, HTML and plain text into clean PDFs or exchange between formats — without uploading confidential drafts. Office files are parsed in the tab with lightweight local libraries, and PDFs are generated by the browser itself.',
		faqs: [
			{ q: 'Can I convert Word to PDF without Microsoft Office?', a: 'Yes. Drop a .docx file into a document tool; Poke reads the text and formatting locally in your browser and builds the PDF on your device.' },
			{ q: 'How faithful is HTML or Markdown to PDF?', a: 'Headings, lists, tables, code blocks and inline styles are preserved. Print-style page breaks and fonts are rendered by your browser’s own layout engine, so it matches what you see in the preview.' },
			{ q: 'Do my documents stay confidential?', a: 'Completely. There is no upload endpoint — the conversion runs inside the tab and the result is saved directly to your device.' }
		]
	},
	data: {
		intro: 'Format, validate and convert JSON, CSV, YAML, XML, SQL and spreadsheets in a private workspace. Paste data or drop a file and see the cleaned result instantly — perfect for API responses, config files and exported reports that should not be sent to random web tools.',
		faqs: [
			{ q: 'Is my data sent to an API for formatting?', a: 'No. Parsing and formatting happen with local JavaScript in your browser tab, even for large files, so credentials or customer records stay on your device.' },
			{ q: 'Which data formats can I convert between?', a: 'JSON, CSV, TSV, YAML, XML, HTML tables, Markdown tables, SQL, TypeScript types and more. Use the category list above to see every converter.' },
			{ q: 'Can these tools handle large datasets?', a: 'Datasets of a few megabytes are usually instant. Very large files depend on available browser memory — close extra tabs if a conversion stalls.' }
		]
	},
	archive: {
		intro: 'Zip, unzip, password-protect and convert archives without uploading your files. Poke reads ZIP, 7z, TAR and GZIP with a WebAssembly engine running locally in your tab, and builds new archives in memory.',
		faqs: [
			{ q: 'Can I extract a ZIP or 7z file locally?', a: 'Yes. Drop the archive into an extract or convert tool and Poke lists its contents on your device; you can then download individual files or a repacked archive.' },
			{ q: 'Are archives encrypted?', a: 'Password-protected output uses standard ZIP encryption and is created locally. Stronger AES-256 ZIP encryption is available in the password-protect tool.' },
			{ q: 'Is there a size limit?', a: 'No fixed limit — large archives are bounded only by your device’s RAM. Splitting very large folders into smaller archives is the safest approach.' }
		]
	},
	utility: {
		intro: 'Everyday helpers that do not deserve a signup: QR codes, barcodes, colour conversion, date maths, reference lookups, timers and quick text transforms. All of them run instantly in your browser with no upload and no account.',
		faqs: [
			{ q: 'Do the QR and barcode tools need an account?', a: 'No. Generate codes for links, WiFi, contact cards or plain text freely, with unlimited scans and downloads. They default to usepoke.vercel.app links when you scan a generated Poke QR.' },
			{ q: 'How does the barcode reader work?', a: 'Drop or capture an image containing a QR code or 1D barcode. Poke decodes it locally — with the built-in BarcodeDetector API where available and a bundled fallback decoder elsewhere.' },
			{ q: 'Are colours and dates computed locally?', a: 'Yes, everything on these pages uses JavaScript or browser APIs on your device, so results are instant and private.' }
		]
	},
	security: {
		intro: 'Hash, encrypt, generate keys and strip metadata in a tab that never talks to a server. Cryptography runs in local JavaScript — Web Crypto or audited libraries — so secrets and passphrases stay on your device.',
		faqs: [
			{ q: 'Is it safe to hash or encrypt something here?', a: 'The operations run locally and nothing is uploaded. For high-stakes secrets, you can also install Poke as an app, go offline and then run the tool.' },
			{ q: 'Which hashing and encryption algorithms are supported?', a: 'SHA-1, SHA-256, SHA-384 and SHA-512 hashes, plus AES encryption and common encoders. Each tool states its algorithm and parameters on the page.' },
			{ q: 'What happens to my passwords?', a: 'They stay in the tab’s memory while the tool runs and are never logged, stored or transmitted. Reload the page and they are gone.' }
		]
	},
	font: {
		intro: 'Convert TTF, OTF, WOFF and WOFF2 files, preview typefaces side by side and generate ready-to-paste @font-face CSS — entirely in the browser with a WebAssembly font engine.',
		faqs: [
			{ q: 'Can I convert WOFF2 back to TTF?', a: 'Yes. The browser decompresses WOFF2 locally and converts it to TTF or OTF so you can edit it in design software.' },
			{ q: 'Is font subsetting supported?', a: 'Yes — subset tools let you trim a font to the characters you need, which makes web fonts much smaller. Everything is processed on-device.' },
			{ q: 'Are uploaded fonts kept private?', a: 'Yes. Commercial or unreleased typefaces never leave your computer, making Poke safe for licensed font workflows.' }
		]
	},
	design: {
		intro: 'Designer shortcuts for the browser: preview 3D models, optimise SVG, generate favicons and sprites, craft gradients and shadows, and inspect palettes — all rendered live on your device so assets stay private.',
		faqs: [
			{ q: 'Can I preview a 3D model without uploading it?', a: 'Yes. Drop an OBJ, STL or GLB file and it renders with WebGL in your browser — ideal for confidential product models.' },
			{ q: 'Does SVG optimisation lose quality?', a: 'SVGO-style optimisation removes metadata, comments and redundant precision while preserving vector shapes, so it stays razor sharp at any size.' },
			{ q: 'Can I generate all favicon sizes at once?', a: 'Upload one square image and the favicon tool produces the standard PNG/ICO set plus the HTML snippet, zipped for download.' }
		]
	},
	webdev: {
		intro: 'Small utilities that save a trip to the terminal: minify HTML, CSS and JS, preview meta tags, convert JSON to SQL, encode URLs, decode JWTs and check HTTP status codes or DNS records.',
		faqs: [
			{ q: 'Are the network lookup tools live?', a: 'DNS, HTTP status, SSL and WHOIS checks ask free public APIs directly from your browser — only the domain or URL you type is sent. Every other tool runs fully offline.' },
			{ q: 'Is minified code uploaded anywhere?', a: 'No. Minification and formatting happen locally with JavaScript, so proprietary source code stays on your machine.' },
			{ q: 'Can I decode a JWT safely?', a: 'Yes — decoding happens in your tab and tokens are never transmitted. Treat decoded tokens carefully and avoid pasting production secrets into shared screens.' }
		]
	},
	spreadsheet: {
		intro: 'Work with Excel and CSV sheets without opening a heavyweight app: convert XLSX to CSV, merge or split sheets, remove duplicates and evaluate formulas locally with a lightweight spreadsheet engine.',
		faqs: [
			{ q: 'Can I open an XLSX file without Excel?', a: 'Yes. Drop the workbook into a spreadsheet tool; Poke unzips and parses it in your browser, then lets you download CSV, JSON or a cleaned workbook.' },
			{ q: 'Do formulas recalculate?', a: 'The formula evaluator tool handles common arithmetic, logical and lookup formulas locally. Complex macros are not executed — Poke reads computed values from the file.' },
			{ q: 'Is financial data safe here?', a: 'Yes. Spreadsheets stay on your device and are never uploaded, which makes these tools suitable for budgets, payroll exports and client reports.' }
		]
	},
	ebook: {
		intro: 'Convert EPUB and MOBI files, extract chapters, change fonts and inspect ebook metadata in your browser — handy for authors and readers who want a quick fix without installing Calibre.',
		faqs: [
			{ q: 'Can I convert EPUB to text or HTML?', a: 'Yes. Poke unpacks the EPUB locally and extracts clean chapters or HTML you can edit, all inside the browser tab.' },
			{ q: 'Will my manuscript stay private?', a: 'Completely. Unpublished drafts never leave your computer — there is no upload step.' },
			{ q: 'Which ebook formats are supported?', a: 'EPUB is fully supported; MOBI and plain-text inputs are supported where the browser can parse them. Each tool lists its accepted formats.' }
		]
	},
	ai: {
		intro: 'On-device OCR, image upscaling, audio transcription and text summarising — clever tools that still respect your privacy. Models run locally in WebAssembly or WebGPU, so documents and recordings never leave the machine.',
		faqs: [
			{ q: 'Does OCR require an internet connection?', a: 'The OCR engine is bundled with the site, so after the page loads it works offline. First use in a session may take a moment to initialise the language model.' },
			{ q: 'How accurate is the on-device OCR?', a: 'For clean scans and screenshots of printed text it is very accurate across many languages. Handwriting and low-resolution photos may need a sharper image.' },
			{ q: 'Is anything sent to an AI service?', a: 'No. Recognition, summarising and transcription run locally in your browser tab; no server or external AI API is involved.' }
		]
	},
	social: {
		intro: 'Create share-ready images without design software: Open Graph cards, social previews, quote cards and screenshots, all generated on canvas in your own browser.',
		faqs: [
			{ q: 'What size are generated social images?', a: 'Typically 1200×630 for Open Graph and Twitter cards, with presets for other networks. You can export PNG or JPG at full resolution.' },
			{ q: 'Can I preview how a link will look on social media?', a: 'Yes — paste a title, description and image to preview the card layout before sharing. Everything is rendered locally.' },
			{ q: 'Do I need a Canva or Figma account?', a: 'No account, no watermark and no signup. Pick a template, edit the text and download.' }
		]
	},
	calculator: {
		intro: 'Clear, transparent calculators for money and life: EMI, SIP, GST, income tax, salary, loans, BMI, pregnancy, fuel costs and more. Every formula runs locally on your input, with step-by-step breakdowns so you can check the maths.',
		faqs: [
			{ q: 'Are the financial calculators accurate?', a: 'They use standard formulas and current published rates where relevant, and show the working so you can verify the result. They are informational tools, not personalised financial advice.' },
			{ q: 'Is my salary or loan data stored?', a: 'No. Numbers are processed in your browser tab and never sent anywhere — not even anonymously.' },
			{ q: 'Do the calculators work offline?', a: 'Yes. Once the page has loaded, every calculation works without a connection.' }
		]
	},
	text: {
		intro: 'Writers’ workbench: change case, count words, clean messy text, compare versions, generate names and transform copy — with zero uploads and instant results.',
		faqs: [
			{ q: 'Can I paste confidential text here?', a: 'Yes. All text tools run locally in your tab, so drafts, legal copy and private notes never leave your device.' },
			{ q: 'Is there a character limit?', a: 'There is no imposed limit; very large documents are bounded only by browser memory. Typical articles and scripts of hundreds of thousands of characters work fine.' },
			{ q: 'Can I undo a change?', a: 'Your original input stays in the box until you clear it, so you can edit the settings and run again or copy the original back.' }
		]
	},
	converter: {
		intro: 'Quick unit and number converters — temperature, length, weight, data size, Roman numerals, CRC checksums, timestamps and colours — calculated precisely on your device.',
		faqs: [
			{ q: 'How precise are the conversions?', a: 'They use exact standard conversion factors or high-precision arithmetic, and the result shows enough decimal places for technical use.' },
			{ q: 'Do unit converters work offline?', a: 'Yes, all conversion tables are bundled with the site, so there is no network call at all.' },
			{ q: 'Which units are supported?', a: 'Metric and imperial length, weight, temperature, area, volume, speed, data sizes and time units. Each tool lists its full set in the dropdowns.' }
		]
	},
	generator: {
		intro: 'Create passwords, barcodes, QR codes, placeholder text, mock data, colour palettes and names — all generated locally with cryptographically strong randomness where it matters.',
		faqs: [
			{ q: 'Are generated passwords safe?', a: 'They are created with the browser’s cryptographically secure random generator and never transmitted or stored. Copy yours straight into a password manager.' },
			{ q: 'Can I use generated mock data commercially?', a: 'Yes — the fake names, addresses, lorem ipsum and palettes are yours to use anywhere, with no attribution required.' },
			{ q: 'Do generators need an internet connection?', a: 'No. After loading, every generator works offline and none of the generated content leaves your browser.' }
		]
	},
	health: {
		intro: 'Private wellness calculators — BMI, calories, body fat, water intake, due dates and more. Health numbers are sensitive, which is exactly why these tools run locally with no accounts and no tracking.',
		faqs: [
			{ q: 'Are these health calculators medical advice?', a: 'No. They provide general estimates based on standard formulas for educational use. Talk to a qualified clinician for personal medical decisions.' },
			{ q: 'Is my health data kept private?', a: 'Yes. Everything is computed in your browser tab; nothing is uploaded, stored or shared.' },
			{ q: 'Which formula do the calculators use?', a: 'Each tool states its formula — for example BMI uses weight/height², while calorie estimates use the Mifflin-St Jeor equation.' }
		]
	}
};

/** Friendly summary of a tool's accepted file types from its accept string. */
function acceptedTypes(accept) {
	if (!accept) return '';
	const seen = new Set();
	for (const raw of String(accept).split(',')) {
		const a = raw.trim().toLowerCase();
		if (!a || a === '*/*') continue;
		let label = a;
		if (a.startsWith('.')) label = a.slice(1).toUpperCase();
		else if (a === 'image/*') label = 'images';
		else if (a === 'audio/*') label = 'audio files';
		else if (a === 'video/*') label = 'videos';
		else if (a === 'text/*') label = 'text files';
		else if (a === 'application/pdf') label = 'PDF';
		else if (a.includes('wordprocessingml')) label = 'DOCX';
		else if (a.includes('spreadsheetml')) label = 'XLSX';
		else if (a.includes('presentationml')) label = 'PPTX';
		else if (a === 'application/zip' || a.includes('zip')) label = 'ZIP';
		else if (a.includes('json')) label = 'JSON';
		else if (a.includes('xml')) label = 'XML';
		else if (a.startsWith('application/') || a.startsWith('text/')) continue;
		else label = a.toUpperCase();
		if (label) seen.add(label);
	}
	const list = [...seen].slice(0, 5);
	if (!list.length) return '';
	return list.length === 1 ? list[0] : `${list.slice(0, -1).join(', ')} or ${list.at(-1)}`;
}

function listLabels(items, max = 3) {
	const labels = items.map((s) => String(s).replace(/[.?]+$/, '').trim()).filter(Boolean);
	if (labels.length <= max) return labels.join(', ');
	return `${labels.slice(0, max).join(', ')} and ${labels.length - max} more`;
}

/** Derive accurate third+ FAQs from real metadata — never invented features. */
function ensureFaqs(t) {
	const faq = (t.faq ?? []).map((f) => ({ q: clean(f.q), a: clean(f.a) }));
	const has = (re) => faq.some((f) => re.test(f.q));
	const add = (q, a) => {
		const key = q.toLowerCase().slice(0, 24);
		if (faq.length >= 3 || faq.some((f) => f.q.toLowerCase().startsWith(key))) return;
		faq.push({ q, a });
	};
	const name = t.name;
	const isText = (t.input?.mode ?? 'file') === 'text';
	const live = !!t.live;
	const opts = t.options ?? [];

	// 1–2. Privacy + price: the two questions every answer engine asks about a file tool.
	if (!has(/upload|sent to a server|leave (my|your) device|privacy|data.*sent/i)) {
		faq.unshift(
			live
				? {
						q: `Is anything stored when I use ${name}?`,
						a: `No. ${name} asks a free, no-key public API directly from your browser and shows the source in the result. Only the text you type is sent, nothing is stored on a Poke server — there is no Poke server.`
					}
				: {
						q: isText ? `Is my text sent to a server when I use ${name}?` : `Is my file uploaded when I use ${name}?`,
						a: isText
							? `No. Everything happens locally in your browser tab — your text is never sent to a server.`
							: `No. Poke runs entirely in your browser — your file never leaves this device and nothing is uploaded.`
					}
		);
	}
	if (!has(/really free|is .* free|cost|price|sign.?up|account/i)) {
		add(
			`Is ${name} really free?`,
			live
				? `Yes — ${name} is free with no signup, no API key, no daily limit set by Poke and no ads. It needs an internet connection because it asks a free public service for fresh data.`
				: `Yes — ${name} is completely free with no signup, no watermark, no daily limit and no ads. It works offline once the page has loaded.`
		);
	}

	// 3. A trait-specific answer that is genuinely useful.
	if (live) {
		add(
			`Does ${name} work offline?`,
			`No — ${name} needs an internet connection because it fetches fresh data from a free public API. Offline, Poke tells you clearly instead of failing silently; every local tool keeps working without a connection.`
		);
	} else if (opts.length) {
		add(
			`Can I customise ${name}?`,
			`Yes. Before running, you can adjust ${listLabels(opts.map((o) => o.label))}. The default settings work well if you just want a quick result.`
		);
	} else if (t.input?.multiple) {
		add(
			`Can I use ${name} with more than one file?`,
			`Yes — drop or select several files together. Poke lists every file in your browser so you can check the order before running; nothing is uploaded.`
		);
	} else {
		add(
			`Do I need to install anything to use ${name}?`,
			`No. ${name} runs in your browser on desktop, tablet and mobile. There is nothing to install, no account to create and no daily limit.`
		);
	}

	// 4. A fourth only when the list is still short.
	if (faq.length < 3) {
		if (live) {
			add(
				`Where does ${name} get its data?`,
				`Poke calls a free, no-key public API directly from your browser and names the source in the result. The reply comes straight back to you — no Poke server sits in between.`
			);
		} else if (isText) {
			add(
				`Do I need to install anything to use ${name}?`,
				`No. ${name} runs in your browser on desktop, tablet and mobile. Paste your text, adjust any options and run it — nothing to install and no account.`
			);
		} else {
			add(
				`What happens to my file in ${name}?`,
				`It stays on your device. Poke reads it with browser APIs and does the work in your tab — zero bytes are uploaded.`
			);
		}
	}
	if (faq.length < 3) {
		add(`Does ${name} work on my phone?`, `Yes — ${name} runs in modern mobile and desktop browsers. Everything is processed locally in your browser tab.`);
	}
	return faq.slice(0, 4);
}

/** Derive three honest, tool-specific steps when the definition doesn't provide its own. */
function ensureSteps(t) {
	if (Array.isArray(t.steps) && t.steps.length === 3) return t.steps.map(clean);
	const name = t.name;
	const live = !!t.live;
	const isText = (t.input?.mode ?? 'file') === 'text';
	const bare = !!t.input?.bare;
	const optional = !!t.input?.optional;
	const opts = t.options ?? [];
	const accepts = acceptedTypes(t.input?.accept);
	const label = clean(t.input?.label || '');
	const optsHint = opts.length ? ` Adjust ${listLabels(opts.map((o) => o.label), 2)} if needed — the defaults work for most cases.` : '';

	if (live) {
		return [
			label ? `Enter the ${label.toLowerCase()} in the box.` : 'Type what you want to look up.',
			'Poke asks a free, no-key public API directly from your browser and shows the source.',
			'Copy the answer — only the text you typed left your device.'
		].map(clean);
	}
	if (bare) {
		return [
			opts.length ? 'Open the tool — sensible defaults are ready, or adjust the options first.' : 'Open the tool — everything is ready with sensible defaults.',
			`Poke runs the ${name} calculation right in your browser in milliseconds.`,
			'Copy the result. Nothing is sent anywhere.'
		].map(clean);
	}
	if (isText) {
		if (optional) {
			return [
				label ? `${label} — leave it blank to use the defaults.` : 'Leave the optional input blank to use the defaults, or type your own.',
				opts.length ? `Adjust ${listLabels(opts.map((o) => o.label), 2)} if needed, then run it.` : 'Poke does the work right in your browser tab.',
				'Copy or download the result — nothing was uploaded.'
			].map(clean);
		}
		return [
			`Paste or type your text${t.input?.accept ? ' — or drop a text file to load it' : ''}.`,
			opts.length ? `${optsHint.trim()} Then run ${name}.` : 'Poke processes the text locally in your browser tab.',
			'Copy or download the result — nothing was uploaded.'
		].map(clean);
	}
	return [
		`Drop or choose ${t.input?.multiple ? 'your files' : 'your file'}${accepts ? ` (${accepts})` : ''} — it stays on your device.`,
		opts.length ? `${optsHint.trim()} Then run ${name}.` : 'Poke processes it locally in your browser with no upload step.',
		'Download the result — no watermark, no signup, no limit.'
	].map(clean);
}

/** Hand-written example placeholders for text tools that shipped without one. */
const TEXT_PLACEHOLDERS = {
	'html-to-text': '<h1>Hello</h1><p>Some <b>bold</b> text and a <a href="https://example.com">link</a>.</p>',
	'text-to-pdf': 'Paste or write the text you want as a clean PDF…',
	'remove-duplicate-lines': 'banana\napple\nbanana\ncherry',
	'word-count': 'Paste your text to count words, characters, sentences and reading time…',
	'format-text': 'Paste untidy text —  extra   spaces, mixed case, one big paragraph…',
	'lorem-ipsum': 'No input needed — just click Generate',
	'random-number': 'No input needed — just click Generate',
	'random-data': 'No input needed — just click Generate',
	'rsa-keygen': 'No input needed — just click Generate',
	'css-reset-generator': 'Optional: a short note to include as a comment in the CSS',
	'assertion-generator': 'e.g. user signs in with a valid email and password',
	'citation-generator': 'e.g. Clean Code by Robert C. Martin, 2008',
	'study-plan-generator': 'e.g. Chapter 4 Photosynthesis, 6 topics, exam on 20 May',
	'formula-sheet': 'e.g. Class 10 algebra or physics motion formulas',
	'resume-bullet-generator': 'e.g. Managed a team of 5 and cut support costs by 20%',
	'essay-outliner': 'e.g. Should social media be regulated?',
	'paraphrase-tool': 'Paste a sentence or paragraph you want to rewrite…',
	'reading-level-checker': 'Paste text to check its reading level and readability…',
	'gitignore-generator': 'e.g. node, python, macos, vscode',
	'crontab-explainer': '0 9 * * 1-5',
	'json-to-env': '{"API_URL":"https://example.com","DEBUG":true}',
	'json-to-php-array': '{"name":"Poke","tags":["fast","local"]}',
	'json-to-go-struct': '{"id":1,"name":"Poke","active":true}',
	'css-variables-extractor': ':root { --brand: #6f52d9; --radius: 12px; }',
	'css-specificity-calculator': '#app .card > a:hover',
	'tailwind-to-css': 'flex items-center gap-2 rounded-full px-4 py-2',
	'slug-collision-checker': 'My First Post\nmy-first-post\nMy First Post!',
	'color-shade-generator': '#6f52d9',
	'ulid-generator': 'e.g. 5 — how many ULIDs to generate (optional)',
	'nanoid-generator': 'e.g. 12 — length of each ID (optional)',
	'base64-to-image': 'data:image/png;base64,iVBORw0KGgo…',
	'ip-geolocation': 'e.g. 8.8.8.8 — leave blank for your own IP',
	'sha-hash-live': 'Type any text to hash…',
	'flashcard-generator': 'Photosynthesis: plants make food from sunlight\nMitosis → cell division',
	'lecture-notes-cleaner': 'Paste your messy lecture notes…',
	'cornell-notes': 'Paste your notes or a paragraph…',
	'password-entropy': 'Type a password to check its strength (stays on your device)',
	'uid-generator': 'e.g. 550e8400-e29b-41d4-a716-446655440000 — or leave blank to generate',
	'word-cloud': 'Paste text to turn into a word cloud…'
};

/** Sensible, accurate hints for common option ids (only used when the definition has none). */
const OPTION_HINTS = {
	quality: 'Higher keeps more detail; lower makes a smaller file.',
	format: 'Choose the format for the output file.',
	rate: 'Bitrate in kbps — higher sounds better and makes a larger file.',
	bitrate: 'Bitrate in kbps — higher sounds better and makes a larger file.',
	size: 'Larger values keep more detail.',
	width: 'Output width in pixels — leave empty to keep the original.',
	height: 'Output height in pixels — leave empty to keep the original.',
	mode: 'Pick the approach that matches what you want to do.',
	count: 'How many items to produce.',
	years: 'Number of years for the estimate.',
	level: 'Higher compresses more but takes a little longer.',
	password: 'Stays in your browser — never sent or stored.',
	speed: 'Speed multiplier — 2 means twice as fast.',
	pageSize: 'Paper size for the output pages.',
	bg: 'Background colour behind transparent areas.',
	background: 'Background colour behind transparent areas.',
	opacity: '0 is fully transparent, 1 is fully solid.',
	radius: 'Corner radius in pixels — 0 keeps square corners.',
	dpi: 'Dots per inch — higher means sharper and larger.',
	scale: 'Scale factor — 2 doubles the dimensions.',
	margin: 'Space kept clear around the content.',
	angle: 'Rotation angle in degrees.',
	rotate: 'Rotation angle in degrees.',
	columns: 'Number of columns in the output.',
	cols: 'Number of columns in the output.',
	delimiter: 'Character placed between values.',
	sep: 'Character placed between values.',
	separator: 'Character placed between values.',
	prefix: 'Text added to the start of each item.',
	suffix: 'Text added to the end of each item.',
	reverse: 'Reverse the order of the results.',
	unique: 'Skip values that repeat.',
	from: 'Unit (or value) to convert from.',
	to: 'Unit (or value) to convert to.',
	start: 'First value or starting point.',
	end: 'Last value or end point.',
	step: 'Increment between values.',
	fps: 'Frames per second — higher is smoother and larger.',
	sampleRate: 'Sample rate in Hz — 44100 is CD quality.',
	channels: 'Mono for one channel, stereo for two.',
	gain: 'Volume adjustment in decibels.',
	dark: 'Use a dark version of the result.',
	pad: 'Extra space in pixels.',
	padding: 'Extra space in pixels.',
	gap: 'Space between items in pixels.',
	name: 'Name included in the output.',
	title: 'Title included in the output.',
	author: 'Author name included in the output.',
	url: 'Web address included in the output.',
	text: 'Text included in the output.',
	color: 'Colour used in the output.',
	colour: 'Colour used in the output.',
	type: 'Pick the variant you want.',
	style: 'Pick the visual style.',
	unit: 'Unit for the measurement.',
	lang: 'Language used for the output.',
	marginTop: 'Top margin in the chosen unit.',
	marginBottom: 'Bottom margin in the chosen unit.'
};

function enrichInput(t) {
	const input = { ...(t.input ?? {}) };
	if (input.bare) return input;
	const isText = (input.mode ?? 'file') === 'text';
	const accepts = acceptedTypes(input.accept);
	if (isText) {
		if (!clean(input.placeholder)) input.placeholder = TEXT_PLACEHOLDERS[t.slug] ?? 'Paste or type here…';
		if (!clean(input.hint)) {
			if (input.optional) input.hint = 'Optional — leave it blank to use the defaults. Nothing you type is uploaded.';
			else if (input.single) input.hint = 'Only what you type is sent — Poke asks the public API straight from your browser.';
			else if (input.accept) input.hint = `Drop ${accepts ? `a ${accepts} file` : 'a file'} or paste the text — nothing leaves your device.`;
			else input.hint = 'Runs entirely in your browser — nothing you paste is uploaded.';
		}
		if (input.optional && /no input needed|just click generate/i.test(input.label ?? '')) input.placeholder = '';
	} else if (!clean(input.hint)) {
		if (input.multiple) input.hint = `Accepts ${accepts || 'common file types'}${input.maxFiles ? `, up to ${input.maxFiles} files` : ''}. Nothing is uploaded — files stay on your device.`;
		else if (accepts) input.hint = `Accepts ${accepts}. The file stays on your device — nothing is uploaded.`;
		else input.hint = 'Nothing is uploaded — everything is processed on your device.';
	}
	input.label = clean(input.label);
	input.placeholder = cleanLines(input.placeholder);
	input.hint = clean(input.hint);
	return input;
}

function optionHint(opt) {
	if (clean(opt.hint)) return clean(opt.hint);
	const id = String(opt.id ?? '');
	if (OPTION_HINTS[id]) return OPTION_HINTS[id];
	const l = String(opt.label ?? '').toLowerCase();
	const rules = [
		[/quality/, 'Higher keeps more detail; lower makes a smaller file.'],
		[/bitrate|kbps/, 'Higher sounds better and makes a larger file.'],
		[/password|passphrase/, 'Stays in your browser — never sent or stored.'],
		[/width/, 'Output width in pixels — leave empty to keep the original.'],
		[/height/, 'Output height in pixels — leave empty to keep the original.'],
		[/margin/, 'Space kept clear around the content.'],
		[/radius|round/, 'Corner radius in pixels — 0 keeps square corners.'],
		[/opacity|transparen/, '0 is fully transparent, 1 is fully solid.'],
		[/dpi|density/, 'Dots per inch — higher means sharper and larger.'],
		[/scale|zoom/, 'Scale factor — 2 doubles the dimensions.'],
		[/angle|rotat/, 'Angle in degrees.'],
		[/prefix/, 'Text added to the start of each item.'],
		[/suffix/, 'Text added to the end of each item.'],
		[/delimiter|separator/, 'Character placed between values.']
	];
	for (const [re, hint] of rules) if (re.test(l)) return hint;
	return '';
}

/** Explicit SEO titles for tools whose names would otherwise collide. */
const SEO_TITLE_OVERRIDES = {
	'cgpa-percentage-calculator': 'CGPA Percentage Calculator — Free & Local | Poke',
	'data-transfer-time-calculator': 'Data Transfer Time Calculator — Free & Local | Poke',
	'aspect-ratio': 'Aspect Ratio Calculator — Resize & Scale | Poke'
};

/** SEO title (≤60 chars) and meta description (≤158 chars) for every tool. */
function seoFor(t) {
	const name = clean(t.name);
	if (SEO_TITLE_OVERRIDES[t.slug]) {
		const seoTitle = SEO_TITLE_OVERRIDES[t.slug];
		const tail = t.live ? 'No signup, works in your browser.' : 'Free, local, no upload, no signup.';
		let base = clean(t.tagline);
		if (base && !/[.!?]$/.test(base)) base += '.';
		let seoDescription = base + ' ' + tail;
		if (seoDescription.length > 158) seoDescription = base.slice(0, 157 - tail.length).replace(/\s+\S*$/, '') + ' ' + tail;
		return { seoTitle, seoDescription: clean(seoDescription) };
	}
	const titleCandidates = [`${name} — Free & Local | Poke`, `${name} — Free | Poke`, `${name} | Poke`, name];
	const seoTitle = titleCandidates.find((s) => s.length <= 60) ?? name.slice(0, 60);
	let base = clean(t.tagline);
	if (base && !/[.!?]$/.test(base)) base += '.';
	const tails = t.live
		? [' No signup, works in your browser.', ' Works in any browser.']
		: [' Free, local, no upload, no signup.', ' Free & local, no upload.', ''];
	let seoDescription = '';
	for (const tail of tails) {
		const d = base + tail;
		if (d.length <= 158) {
			seoDescription = d;
			break;
		}
	}
	if (!seoDescription) {
		seoDescription = base.slice(0, 157).replace(/\s+\S*$/, '').replace(/[,;:.\-]+$/, '') + '…';
	}
	if (seoDescription.length < 90) {
		const extra = t.live ? ' Works in any browser with no account.' : ' Works offline in your browser with no account.';
		if (seoDescription.length + extra.length <= 158) seoDescription += extra;
	}
	return { seoTitle, seoDescription: clean(seoDescription) };
}

const server = await createServer({ root, server: { middlewareMode: true }, appType: 'custom', logLevel: 'error' });
try {
	// 1. Full registry metadata
	const engine = await server.ssrLoadModule('/src/lib/tools/engine.ts');
	await server.ssrLoadModule('/src/lib/tools/index.ts');
	const tools = engine.allTools();

	const categories = engine.CATEGORIES.map((c) => ({
		...c,
		intro: CATEGORY_COPY[c.id]?.intro ?? '',
		faqs: CATEGORY_COPY[c.id]?.faqs ?? []
	}));

	const meta = tools.map((t) => {
		const faq = ensureFaqs(t);
		const steps = ensureSteps(t);
		const input = enrichInput(t);
		const options = (t.options ?? []).map((o) => ({ ...o, hint: optionHint(o) }));
		const { seoTitle, seoDescription } = seoFor(t);
		return {
			slug: t.slug,
			name: t.name,
			category: t.category,
			tagline: t.tagline,
			description: t.description,
			answer: t.answer,
			seoTitle,
			seoDescription,
			keywords: t.keywords ?? [],
			faq,
			steps,
			input,
			options,
			related: t.related ?? [],
			heavy: !!t.heavy,
			live: !!t.live
		};
	});

	// 2. Module → slugs map for lazy runners
	const defsDir = join(root, 'src/lib/tools/defs');
	const files = walk(defsDir);
	const modules = {};
	for (const file of files) {
		const modPath = '/' + relative(root, file).replaceAll('\\', '/');
		try {
			const mod = await server.ssrLoadModule(modPath);
			const slugs = Object.values(mod)
				.filter((v) => v && typeof v === 'object' && typeof v.slug === 'string' && typeof v.run === 'function')
				.map((v) => v.slug);
			if (slugs.length) modules[modPath] = slugs;
		} catch (e) {
			console.warn('skip', modPath, e.message?.slice(0, 100));
		}
	}

	// preserve registry order within modules
	const orderedSlugs = meta.map((t) => t.slug);
	const slugToModule = {};
	for (const [modPath, slugs] of Object.entries(modules)) {
		for (const s of slugs) if (orderedSlugs.includes(s) && !slugToModule[s]) slugToModule[s] = modPath;
	}
	const missing = orderedSlugs.filter((s) => !slugToModule[s]);

	mkdirSync(GEN, { recursive: true });

	// 3. Full metadata (build tooling / static generators)
	writeFileSync(
		join(GEN, 'tool-meta.json'),
		JSON.stringify({ generatedAt: new Date().toISOString(), count: meta.length, categories, tools: meta }, null, 1)
	);

	// 4. Lightweight client index — everything cards, search and category pages need.
	const index = {
		count: meta.length,
		categories,
		tools: meta.map((t) => ({
			slug: t.slug,
			name: t.name,
			category: t.category,
			tagline: t.tagline,
			keywords: t.keywords,
			related: t.related,
			live: t.live,
			heavy: t.heavy
		}))
	};
	writeFileSync(join(GEN, 'tool-index.json'), JSON.stringify(index));

	// 5. Per-tool detail files + lazy loader map (only the current tool ships to the browser).
	const DETAILS = join(GEN, 'details');
	if (existsSync(DETAILS)) rmSync(DETAILS, { recursive: true, force: true });
	mkdirSync(DETAILS, { recursive: true });
	for (const t of meta) writeFileSync(join(DETAILS, `${t.slug}.json`), JSON.stringify(t));
	const detailLines = [];
	detailLines.push('// AUTO-GENERATED by scripts/gen-meta.mjs — do not edit by hand.');
	detailLines.push("import type { ToolMeta } from '$lib/meta';");
	detailLines.push('');
	detailLines.push('const loaders: Record<string, () => Promise<{ default: unknown }>> = {');
	for (const t of meta) detailLines.push(`  ${JSON.stringify(t.slug)}: () => import('./details/${t.slug}.json'),`);
	detailLines.push('};');
	detailLines.push('');
	detailLines.push('export async function loadToolDetail(slug: string): Promise<ToolMeta | null> {');
	detailLines.push('  const loader = loaders[slug];');
	detailLines.push('  if (!loader) return null;');
	detailLines.push('  const mod = await loader();');
	detailLines.push('  return (mod.default ?? mod) as unknown as ToolMeta;');
	detailLines.push('}');
	detailLines.push('');
	writeFileSync(join(GEN, 'details.ts'), detailLines.join('\n'));

	// 6. runners.ts — lazy import per slug
	const lines = [];
	lines.push('// AUTO-GENERATED by scripts/gen-meta.mjs — do not edit by hand.');
	lines.push("import type { ToolDef } from '$lib/tools/types';");
	lines.push('');
	lines.push('export const runners: Record<string, () => Promise<ToolDef>> = {');
	for (const [modPath, slugs] of Object.entries(modules)) {
		const spec = modPath.replace('/src/lib/', '$lib/').replace(/\.ts$/, '');
		for (const s of slugs) {
			if (slugToModule[s] !== modPath) continue;
			lines.push(`  ${JSON.stringify(s)}: async () => (await import(${JSON.stringify(spec)})) as unknown as ToolDef,`);
		}
	}
	lines.push('};');
	lines.push('');
	lines.push('export async function loadToolRunner(slug: string): Promise<ToolDef | null> {');
	lines.push('  const loader = runners[slug];');
	lines.push('  if (!loader) return null;');
	lines.push('  const mod: any = await loader();');
	lines.push('  const found = Object.values(mod).find((v: any) => v && typeof v === "object" && v.slug === slug && typeof v.run === "function");');
	lines.push('  return (found as ToolDef) ?? null;');
	lines.push('}');
	writeFileSync(join(GEN, 'runners.ts'), lines.join('\n'));

	const faqOk = meta.filter((t) => t.faq.length >= 3).length;
	console.log(`gen-meta: ${meta.length} tools, ${Object.keys(modules).length} modules, ${faqOk}/${meta.length} with 3+ FAQs${missing.length ? `, ${missing.length} unrouted: ${missing.join(', ')}` : ''}`);
} finally {
	await server.close();
}

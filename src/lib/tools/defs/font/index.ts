import { defineTool } from '../../engine';
import { baseName, formatBytes } from '$lib/utils/format';

type FontType = 'ttf' | 'woff' | 'woff2' | 'otf';

/** Sniff the font format from magic bytes (never trust the extension). */
export function sniffFont(head: Uint8Array): FontType | null {
	const s = (o: number, n: number) => String.fromCharCode(...head.subarray(o, o + n));
	if (s(0, 4) === 'ttcf' || s(0, 4) === 'OTTO') return 'otf';
	if (head[0] === 0x00 && head[1] === 0x01 && head[2] === 0x00 && head[3] === 0x00) return 'ttf';
	if (s(0, 3) === 'true') return 'ttf';
	if (s(0, 4) === 'wOFF') return 'woff';
	if (s(0, 4) === 'wOF2') return 'woff2';
	return null;
}

/**
 * Load fonteditor-core lazily and initialise its bundled WOFF2 WASM module
 * (served from the same origin — no CDN).
 */
/** Absolute same-origin URL for a static asset (handles SvelteKit's BASE_URL="./"). */
function absUrl(path: string): string {
	let base = import.meta.env.BASE_URL || '/';
	if (base === '.' || base === './') base = '/';
	return `${location.origin}${base.replace(/\/+$/, '')}${path}`;
}

async function fontlib() {
	const mod: any = await import('fonteditor-core');
	const woff2 = mod.woff2;
	if (woff2 && !woff2.isInited()) {
		// The WOFF2 WASM module is self-hosted at /fontlib/woff2.wasm (copied from fonteditor-core).
		await woff2.init(absUrl('/fontlib/woff2.wasm'));
	}
	return mod;
}

const FONT_ACCEPT = '.ttf,.otf,.woff,.woff2,font/ttf,font/otf,font/woff,font/woff2,application/font-sfnt';
const FONT_ACCEPT_LEGACY = '.ttf,.otf,font/ttf,font/otf,application/font-sfnt';

function fontMime(type: FontType): string {
	return type === 'ttf' ? 'font/ttf' : type === 'otf' ? 'font/otf' : type === 'woff' ? 'font/woff' : 'font/woff2';
}

/** Describe a font after conversion for the stats grid. */
function fontStats(type: FontType, bytes: number, extra?: { label: string; value: string }[]) {
	return [{ label: 'Format', value: type.toUpperCase() }, { label: 'Size', value: formatBytes(bytes) }, ...(extra ?? [])];
}

async function convertFont(file: File, to: FontType): Promise<{ bytes: Uint8Array; from: FontType }> {
	const head = new Uint8Array(await file.slice(0, 8).arrayBuffer());
	const from = sniffFont(head);
	if (!from) throw new Error('This does not look like a font file (expected TTF, OTF, WOFF or WOFF2).');
	const { Font } = await fontlib();
	// fonteditor-core reads TTF/OTF/WOFF/WOFF2 natively (type must match the real format).
	const font: any = Font.create(await file.arrayBuffer(), { type: from, hinting: false } as any);
	const out: any = font.write({ type: to, toBuffer: false });
	return { bytes: out instanceof ArrayBuffer ? new Uint8Array(out) : new Uint8Array(out.buffer ?? out), from };
}

export const ttfToWoff = defineTool({
	slug: 'ttf-to-woff',
	name: 'TTF to WOFF',
	category: 'font',
	tagline: 'Convert TTF or OTF fonts to the compressed WOFF web format.',
	description: 'Convert TTF and OTF fonts to WOFF in your browser. Smaller files for the web — no upload, no signup.',
	answer: "Poke's TTF to WOFF converter repackages TTF or OTF fonts into the WOFF web format entirely in your browser, so they load faster on websites. Drop a font, download the .woff. Nothing is uploaded — free, no signup.",
	keywords: ['ttf to woff', 'otf to woff', 'convert ttf to woff', 'woff converter', 'font converter'],
	input: { accept: FONT_ACCEPT_LEGACY, multiple: true, maxFiles: 20, label: 'Drop TTF/OTF fonts to convert' },
	related: ['ttf-to-woff2', 'woff-to-ttf', 'fontface-generator', 'font-preview'],
	faq: [
		{ q: 'What is WOFF?', a: 'WOFF (Web Open Font Format) is a TTF/OTF wrapped with zlib compression and a small metadata header — same glyphs, typically 30–50% smaller. All modern browsers load it.' },
		{ q: "What's the difference from WOFF2?", a: 'WOFF2 uses Brotli and a better table layout for roughly 30% smaller files than WOFF. Use WOFF2 when you can and WOFF as a fallback.' }
	],
	async run({ files, onProgress }) {
		const out: { name: string; blob: Blob; before: number }[] = [];
		for (let i = 0; i < files.length; i++) {
			const f = files[i];
			onProgress((i / files.length) * 90, `Converting ${f.name}…`);
			const { bytes } = await convertFont(f, 'woff');
			out.push({ name: `${baseName(f.name)}.woff`, blob: new Blob([bytes as unknown as BlobPart], { type: fontMime('woff') }), before: f.size });
		}
		onProgress(100, 'Converted');
		const totalBefore = out.reduce((s, o) => s + o.before, 0);
		const totalAfter = out.reduce((s, o) => s + o.blob.size, 0);
		if (out.length === 1) {
			return { artifacts: [{ name: out[0].name, blob: out[0].blob, kind: 'file' }], stats: fontStats('woff', out[0].blob.size, [{ label: 'Before', value: formatBytes(out[0].before) }]) };
		}
		const JSZip = (await import('jszip')).default;
		const zip = new JSZip();
		out.forEach((o) => zip.file(o.name, o.blob));
		const zblob = await zip.generateAsync({ type: 'blob' });
		return { artifacts: [{ name: 'woff-fonts.zip', blob: zblob, kind: 'file', note: `${out.length} WOFF files` }], stats: [{ label: 'Fonts', value: String(out.length) }, { label: 'Before', value: formatBytes(totalBefore) }, { label: 'After', value: formatBytes(totalAfter) }] };
	}
});

export const ttfToWoff2 = defineTool({
	slug: 'ttf-to-woff2',
	name: 'TTF to WOFF2',
	category: 'font',
	tagline: 'Convert TTF or OTF fonts to WOFF2 — the smallest web font format.',
	description: 'Convert TTF and OTF fonts to WOFF2 in your browser. Brotli-compressed, smallest possible files — no upload, no signup.',
	answer: "Poke's TTF to WOFF2 converter compresses TTF or OTF fonts into the WOFF2 web format entirely in your browser using a bundled WebAssembly encoder. WOFF2 is typically 30% smaller than WOFF. Nothing is uploaded — free.",
	keywords: ['ttf to woff2', 'otf to woff2', 'convert ttf to woff2', 'woff2 converter', 'woff2 font'],
	input: { accept: FONT_ACCEPT_LEGACY, multiple: true, maxFiles: 20, label: 'Drop TTF/OTF fonts to convert' },
	related: ['ttf-to-woff', 'woff-to-ttf', 'fontface-generator', 'font-subset'],
	faq: [
		{ q: 'Which browsers support WOFF2?', a: 'Every current browser: Chrome, Firefox, Safari, Edge, iOS Safari and Android Chrome all load WOFF2. It is the recommended format for web fonts.' },
		{ q: 'Is the conversion lossless?', a: 'Yes — WOFF2 is a lossless re-encoding of the same glyph outlines and metrics. The font renders pixel-identically.' }
	],
	async run({ files, onProgress }) {
		const out: { name: string; blob: Blob; before: number }[] = [];
		for (let i = 0; i < files.length; i++) {
			const f = files[i];
			onProgress((i / files.length) * 90, `Compressing ${f.name}…`);
			const { bytes } = await convertFont(f, 'woff2');
			out.push({ name: `${baseName(f.name)}.woff2`, blob: new Blob([bytes as unknown as BlobPart], { type: fontMime('woff2') }), before: f.size });
		}
		onProgress(100, 'Converted');
		if (out.length === 1) {
			return { artifacts: [{ name: out[0].name, blob: out[0].blob, kind: 'file' }], stats: fontStats('woff2', out[0].blob.size, [{ label: 'Before', value: formatBytes(out[0].before) }, { label: 'Saved', value: out[0].before > out[0].blob.size ? formatBytes(out[0].before - out[0].blob.size) : '0 B' }]) };
		}
		const JSZip = (await import('jszip')).default;
		const zip = new JSZip();
		out.forEach((o) => zip.file(o.name, o.blob));
		const zblob = await zip.generateAsync({ type: 'blob' });
		return { artifacts: [{ name: 'woff2-fonts.zip', blob: zblob, kind: 'file', note: `${out.length} WOFF2 files` }], stats: [{ label: 'Fonts', value: String(out.length) }, { label: 'After', value: formatBytes(out.reduce((s, o) => s + o.blob.size, 0)) }] };
	}
});

export const woffToTtf = defineTool({
	slug: 'woff-to-ttf',
	name: 'WOFF / WOFF2 to TTF',
	category: 'font',
	tagline: 'Unpack WOFF or WOFF2 web fonts back into editable TTF files.',
	description: 'Convert WOFF and WOFF2 fonts to TTF in your browser. Get desktop-installable fonts — no upload, no signup.',
	answer: "Poke's WOFF to TTF converter decodes WOFF and WOFF2 web fonts back into standard TTF files that you can install on your computer or open in a font editor — entirely in your browser. Nothing is uploaded — free.",
	keywords: ['woff to ttf', 'woff2 to ttf', 'convert woff to ttf', 'web font to desktop font'],
	input: { accept: FONT_ACCEPT, multiple: true, maxFiles: 20, label: 'Drop WOFF/WOFF2 fonts to convert' },
	related: ['ttf-to-woff', 'ttf-to-woff2', 'font-preview', 'fontface-generator'],
	faq: [
		{ q: 'Can I install the result?', a: 'Yes — the TTF works in Windows Font Viewer, macOS Font Book, and any font editor. OTF-flavoured WOFF2 files are converted to TTF outlines.' },
		{ q: 'What if the WOFF file is broken?', a: "Poke reports an error if the file cannot be decoded — usually a sign it isn't a real WOFF or it's truncated." }
	],
	async run({ files, onProgress }) {
		const out: { name: string; blob: Blob }[] = [];
		for (let i = 0; i < files.length; i++) {
			const f = files[i];
			onProgress((i / files.length) * 90, `Converting ${f.name}…`);
			const { bytes } = await convertFont(f, 'ttf');
			out.push({ name: `${baseName(f.name)}.ttf`, blob: new Blob([bytes as unknown as BlobPart], { type: fontMime('ttf') }) });
		}
		onProgress(100, 'Converted');
		if (out.length === 1) return { artifacts: [{ name: out[0].name, blob: out[0].blob, kind: 'file' }], stats: fontStats('ttf', out[0].blob.size) };
		const JSZip = (await import('jszip')).default;
		const zip = new JSZip();
		out.forEach((o) => zip.file(o.name, o.blob));
		const zblob = await zip.generateAsync({ type: 'blob' });
		return { artifacts: [{ name: 'ttf-fonts.zip', blob: zblob, kind: 'file', note: `${out.length} TTF files` }], stats: [{ label: 'Fonts', value: String(out.length) }, { label: 'After', value: formatBytes(out.reduce((s, o) => s + o.blob.size, 0)) }] };
	}
});

export const fontPreview = defineTool({
	slug: 'font-preview',
	name: 'Font Preview',
	category: 'font',
	tagline: 'Type sample text and see any TTF, OTF, WOFF or WOFF2 font at multiple sizes.',
	description: 'Preview any font file in your browser. Type your own sample text and compare sizes — no upload, no signup.',
	answer: "Poke's Font Previewer loads any TTF, OTF, WOFF or WOFF2 font straight into your browser and renders your own sample text at several sizes, so you can judge it before installing. Nothing is uploaded — free, no signup.",
	keywords: ['font preview', 'preview font online', 'font viewer', 'test font', 'typeface preview'],
	input: { accept: FONT_ACCEPT, label: 'Drop a font to preview' },
	options: [
		{ id: 'text', label: 'Sample text', type: 'text', default: 'The quick brown fox jumps over the lazy dog 0123456789', placeholder: 'Type to preview…' }
	],
	related: ['ttf-to-woff2', 'fontface-generator', 'font-subset', 'ttf-to-woff'],
	faq: [
		{ q: 'Which formats can I preview?', a: 'TTF, OTF, WOFF and WOFF2. The font is decoded in your browser and rendered with the CSS Font Loading API.' },
		{ q: 'Can I download the sample as an image?', a: 'Use a screenshot tool, or convert the font and use it on your own page — the preview is your browser’s own rendering.' }
	],
	async run({ file, options, onProgress }) {
		const head = new Uint8Array(await file.slice(0, 8).arrayBuffer());
		const type = sniffFont(head);
		if (!type) throw new Error('This does not look like a font file (expected TTF, OTF, WOFF or WOFF2).');
		const buf = await file.arrayBuffer();
		onProgress(40, 'Loading font…');
		// Register the font with the CSS Font Loading API and wait until it's usable.
		let family = `poke-preview-${Math.random().toString(36).slice(2, 8)}`;
		try {
			const face = new FontFace(family, buf);
			await face.load();
			(document as any).fonts.add(face);
		} catch {
			// fall back to a blob URL @font-face
			const url = URL.createObjectURL(new Blob([buf], { type: fontMime(type) }));
			const style = document.createElement('style');
			style.textContent = `@font-face{font-family:"${family}";src:url("${url}");}`;
			document.head.appendChild(style);
			try { await (document as any).fonts.load(`16px "${family}"`); } catch {}
		}
		const sample = String(options.text || 'The quick brown fox jumps over the lazy dog 0123456789');
		const sizes = [14, 18, 24, 36, 48, 72];
		const rows = sizes.map((s) => `<div style="border-bottom:1px solid var(--border);padding:10px 0;overflow:hidden"><div style="font-size:11px;color:var(--muted);margin-bottom:2px">${s}px</div><div style="font-family:'${family}',sans-serif;font-size:${s}px;line-height:1.25;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${escapeHtmlLite(sample)}</div></div>`).join('');
		onProgress(100, 'Font loaded');
		return {
			html: `<div style="width:100%">${rows}</div>`,
			stats: [{ label: 'Format', value: type.toUpperCase() }, { label: 'Size', value: formatBytes(file.size) }, { label: 'Family', value: safeFamily(family) }],
			note: 'Rendered with your browser’s own font engine — exactly how the font will look in a page.'
		};
	}
});

function escapeHtmlLite(s: string) {
	return s.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');
}
function safeFamily(f: string) {
	return f.replaceAll('-', ' ');
}

export const fontfaceGenerator = defineTool({
	slug: 'fontface-generator',
	name: '@font-face CSS Generator',
	category: 'font',
	tagline: 'Generate ready-to-paste @font-face CSS for your web font files.',
	description: 'Generate @font-face CSS from your font files in your browser. Pick formats and weights — no upload, no signup.',
	answer: "Poke's @font-face Generator reads one or more font files and writes the CSS rules you need to ship them on a website, including woff2, woff and ttf sources in the right order. Nothing is uploaded — free.",
	keywords: ['font-face generator', 'font face css', 'generate font css', 'webfont css generator', 'css font face'],
	input: { accept: FONT_ACCEPT, multiple: true, maxFiles: 12, label: 'Drop your font files (woff2 / woff / ttf)' },
	options: [
		{ id: 'family', label: 'Font family name', type: 'text', default: '', placeholder: 'Auto from filename' },
		{ id: 'weight', label: 'Font weight', type: 'select', default: '400', options: [{ value: '300', label: '300 Light' }, { value: '400', label: '400 Regular' }, { value: '500', label: '500 Medium' }, { value: '600', label: '600 SemiBold' }, { value: '700', label: '700 Bold' }, { value: 'normal', label: 'normal (variable)' }] },
		{ id: 'style', label: 'Font style', type: 'select', default: 'normal', options: [{ value: 'normal', label: 'normal' }, { value: 'italic', label: 'italic' }] }
	],
	related: ['ttf-to-woff2', 'ttf-to-woff', 'font-preview', 'font-subset'],
	faq: [
		{ q: 'In what order should the sources be listed?', a: 'Browsers pick the first format they support, so the CSS lists woff2 first, then woff, then ttf — newest and smallest first.' },
		{ q: 'How do I name the files?', a: 'Poke uses each file’s name as the URL. Put all fonts in the same folder as your stylesheet (or edit the paths).' }
	],
	async run({ files, options, onProgress }) {
		onProgress(20, 'Reading fonts…');
		const family = String(options.family || '').trim() || baseName(files[0].name).replace(/[-_](regular|normal)$/i, '').replace(/[-_]+/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase()) || 'MyFont';
		const order: Record<string, number> = { woff2: 0, woff: 1, ttf: 2, otf: 3 };
		const entries: { type: FontType; name: string; size: number }[] = [];
		for (const f of files) {
			const head = new Uint8Array(await f.slice(0, 8).arrayBuffer());
			const type = sniffFont(head) ?? 'ttf';
			entries.push({ type, name: f.name, size: f.size });
		}
		entries.sort((a, b) => (order[a.type] ?? 9) - (order[b.type] ?? 9));
		const fmt: Record<string, string> = { woff2: 'woff2', woff: 'woff', ttf: 'truetype', otf: 'opentype' };
		const src = entries.map((e) => `    url('${e.name}') format('${fmt[e.type]}')`).join(',\n');
		const weight = options.weight === 'normal' ? 'normal' : String(options.weight);
		const css = `@font-face {\n  font-family: '${family}';\n  src:\n${src};\n  font-weight: ${weight};\n  font-style: ${options.style || 'normal'};\n  font-display: swap;\n}\n`;
		onProgress(100, 'CSS generated');
		return {
			text: css,
			artifacts: [{ name: `${family.toLowerCase().replaceAll(/\s+/g, '-')}.css`, blob: new Blob([css], { type: 'text/css' }), kind: 'text' }],
			stats: [{ label: 'Family', value: family }, { label: 'Sources', value: String(entries.length) }, { label: 'Weight', value: weight }],
			note: 'Copy the CSS into your stylesheet and put the font files in the same folder (rename the URLs if needed).'
		};
	}
});

export const fontSubset = defineTool({
	slug: 'font-subset',
	name: 'Font Subset',
	category: 'font',
	tagline: 'Cut a font down to just the characters you need — often 90% smaller.',
	description: 'Subset a TTF or OTF font to only the characters you need, in your browser. Huge size savings — no upload, no signup.',
	answer: "Poke's Font Subsetter reads your font, finds the glyphs for the characters you list (plus any required structure), and writes a smaller font containing only those. Ideal for web fonts and embedded PDFs — nothing is uploaded, free.",
	keywords: ['font subset', 'subset font online', 'reduce font size', 'glyph subsetting', 'shrink font file'],
	input: { accept: FONT_ACCEPT_LEGACY, label: 'Drop a TTF or OTF font' },
	options: [
		{ id: 'chars', label: 'Characters to keep', type: 'textarea', default: 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789 .,;:!?-_()[]{}#&@%+=*/\'"', hint: 'Every character you type is kept; the rest are dropped.' },
		{ id: 'ascii', label: 'Also keep full basic Latin (ASCII 32–126)', type: 'checkbox', default: false }
	],
	related: ['ttf-to-woff2', 'ttf-to-woff', 'fontface-generator', 'font-preview'],
	faq: [
		{ q: 'How much smaller will it get?', a: 'A typical Latin font has thousands of glyphs for dozens of languages. Keep only the 70–100 characters you need and the file often drops by more than 90%.' },
		{ q: 'Do ligatures and accents still work?', a: 'Only glyphs for the characters you list (plus the font’s required .notdef and layout pieces) are kept, so accented letters are dropped unless you include them. Add any extra characters to the box.' }
	],
	async run({ file, options, onProgress }) {
		const head = new Uint8Array(await file.slice(0, 8).arrayBuffer());
		const from = sniffFont(head);
		if (!from || (from !== 'ttf' && from !== 'otf')) throw new Error('Font Subset works on TTF and OTF files. Convert WOFF/WOFF2 to TTF first (WOFF to TTF tool).');
		onProgress(25, 'Reading glyphs…');
		const { Font } = await fontlib();
		const keep = new Set<number>();
		for (const ch of String(options.chars || '')) {
			const cp = ch.codePointAt(0);
			if (cp !== undefined) keep.add(cp);
		}
		if (options.ascii) for (let i = 32; i <= 126; i++) keep.add(i);
		keep.add(32); // always keep space
		onProgress(55, `Keeping ${keep.size} characters…`);
		// `subset` is a READ option in fonteditor-core: glyphs for other code points are dropped on load.
		const font: any = Font.create(await file.arrayBuffer(), { type: 'ttf', hinting: false, subset: [...keep] } as any);
		const out: any = font.write({ type: 'ttf', toBuffer: false, hinting: false });
		const bytes: Uint8Array = out instanceof ArrayBuffer ? new Uint8Array(out) : new Uint8Array(out.buffer ?? out);
		if (bytes.length >= file.size) {
			onProgress(100, 'No glyphs removed');
			return { artifacts: [{ name: `${baseName(file.name)}-subset.ttf`, blob: new Blob([bytes as unknown as BlobPart], { type: fontMime('ttf') }), kind: 'file' }], stats: [{ label: 'Before', value: formatBytes(file.size) }, { label: 'After', value: formatBytes(bytes.length) }], note: 'Your character list already covered most of this font — add fewer characters to shrink it further.' };
		}
		onProgress(100, 'Subset complete');
		return {
			artifacts: [{ name: `${baseName(file.name)}-subset.ttf`, blob: new Blob([bytes as unknown as BlobPart], { type: fontMime('ttf') }), kind: 'file' }],
			stats: [{ label: 'Before', value: formatBytes(file.size) }, { label: 'After', value: formatBytes(bytes.length) }, { label: 'Saved', value: `${Math.round((1 - bytes.length / file.size) * 100)}%` }, { label: 'Characters', value: String(keep.size) }]
		};
	}
});

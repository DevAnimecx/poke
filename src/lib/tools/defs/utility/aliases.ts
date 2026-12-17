import { defineTool } from '../../engine';
import { baseName, formatBytes, escapeHtml } from '$lib/utils/format';

export const wordToPdf = defineTool({
	slug: 'word-to-pdf',
	name: 'Word to PDF (DOC / DOCX)',
	category: 'document',
	tagline: 'The classic "Word to PDF" — .docx files typeset into a clean PDF.',
	description: 'Convert Word to PDF for free in your browser. Drop a .docx and get a cleanly typeset PDF — no upload, no watermark, no signup.',
	answer: "Poke's Word to PDF converter turns .docx documents into cleanly typeset PDFs entirely in your browser — headings, paragraphs and lists preserved with proper pagination. Nothing is uploaded — free, no signup, no watermark.",
	keywords: ['word to pdf', 'docx to pdf', 'doc to pdf', 'convert word document to pdf free', 'ms word to pdf'],
	input: { accept: '.docx', label: 'Drop a .docx file' },
	options: [{ id: 'pageSize', label: 'Page size', type: 'select', default: 'a4', options: [{ value: 'a4', label: 'A4' }, { value: 'letter', label: 'US Letter' }] }],
	related: ['docx-to-pdf', 'pdf-to-word', 'markdown-to-pdf', 'docx-to-markdown'],
	faq: [
		{ q: 'Does it work with old .doc files?', a: 'No — legacy binary .doc is not supported. Open it in Word/Google Docs/LibreOffice and save as .docx first, then convert here.' },
		{ q: 'Are images kept?', a: 'Headings, paragraphs and lists are typeset into the PDF; embedded images and tables are skipped to keep conversion fast and fully local.' }
	],
	async run(ctx) {
		const { getTool } = await import('../../engine');
		const t = getTool('docx-to-pdf')!;
		return t.run(ctx);
	}
});

export const minifyCss = defineTool({
	slug: 'minify-css',
	name: 'Minify CSS',
	category: 'webdev',
	tagline: 'Strip comments and whitespace from CSS for production.',
	description: 'Minify CSS in your browser. Remove comments, collapse whitespace and shrink your stylesheet — free, private, no upload.',
	answer: "Poke's CSS Minifier removes comments, collapses whitespace, and shortens your stylesheet for production, entirely in your browser. Paste or drop a .css file and copy the minified output. Nothing is uploaded — free.",
	keywords: ['minify css', 'css minifier', 'compress css', 'css optimizer'],
	input: { mode: 'text', label: 'Drop a .css file or paste CSS', placeholder: 'body {\n  color: red;\n}' },
	related: ['minify-js', 'html-formatter', 'minify-html-inline', 'css-gradient'],
	faq: [{ q: 'Is the minified CSS safe?', a: 'Poke only removes comments and redundant whitespace — it does not rewrite or restructure rules, so the stylesheet behaves identically.' }],
	async run({ text }) {
		const src = text.trim();
		if (!src) throw new Error('Paste some CSS first.');
		const out = src
			.replace(/\/\*[\s\S]*?\*\//g, '')
			.replace(/\s+/g, ' ')
			.replace(/\s*([{}:;,>~+])\s*/g, '$1')
			.replace(/;}/g, '}')
			.trim();
		return { text: out, artifacts: [{ name: 'styles.min.css', blob: new Blob([out], { type: 'text/css' }), kind: 'text' }], stats: [{ label: 'Before', value: `${src.length.toLocaleString()} chars` }, { label: 'After', value: `${out.length.toLocaleString()} chars` }, { label: 'Saved', value: `${Math.max(0, Math.round((1 - out.length / src.length) * 100))}%` }] };
	}
});

export const minifyJs = defineTool({
	slug: 'minify-js',
	name: 'Minify JavaScript',
	category: 'webdev',
	tagline: 'Safely strip comments and whitespace from JavaScript.',
	description: 'Minify JavaScript in your browser. Remove comments and collapse whitespace without renaming identifiers — free, private.',
	answer: "Poke's JavaScript Minifier safely removes comments and redundant whitespace from JS files, entirely in your browser, without renaming variables or restructuring code. Nothing is uploaded — free.",
	keywords: ['minify js', 'javascript minifier', 'js compressor', 'uglify online'],
	input: { mode: 'text', label: 'Drop a .js file or paste JavaScript', placeholder: 'function hi() {\n  // comment\n  return 1;\n}' },
	related: ['minify-css', 'html-formatter', 'json-formatter', 'regex-tester'],
	faq: [{ q: 'Does it rename variables?', a: 'No — Poke does a conservative whitespace/comment strip only. It will not break code that relies on function names or stack traces; for maximum compression, use a full optimizer like esbuild.' }],
	async run({ text }) {
		const src = text.trim();
		if (!src) throw new Error('Paste some JavaScript first.');
		// Conservative: strip /* */ and // comments (outside strings), collapse whitespace lines
		let out = '';
		let i = 0;
		const n = src.length;
		let quote: string | null = null;
		while (i < n) {
			const c = src[i], next = src[i + 1];
			if (quote) {
				out += c;
				if (c === '\\') { out += src[i + 1] ?? ''; i += 2; continue; }
				if (c === quote) quote = null;
				i++; continue;
			}
			if (c === '"' || c === "'" || c === '`') { quote = c; out += c; i++; continue; }
			if (c === '/' && next === '/') { while (i < n && src[i] !== '\n') i++; continue; }
			if (c === '/' && next === '*') { i += 2; while (i < n && !(src[i] === '*' && src[i + 1] === '/')) i++; i += 2; continue; }
			out += c; i++;
		}
		out = out.split('\n').map((l) => l.trim()).filter(Boolean).join('\n').replace(/\n{2,}/g, '\n');
		return { text: out, artifacts: [{ name: 'script.min.js', blob: new Blob([out], { type: 'text/javascript' }), kind: 'text' }], stats: [{ label: 'Before', value: `${src.length.toLocaleString()} chars` }, { label: 'After', value: `${out.length.toLocaleString()} chars` }], note: 'Conservative mode: comments and blank lines removed, code untouched.' };
	}
});

export const svgToPng = defineTool({
	slug: 'svg-to-png',
	name: 'SVG to PNG',
	category: 'image',
	tagline: 'Rasterize SVG vector images to PNG at any size.',
	description: 'Convert SVG to PNG for free in your browser. Choose the output size and background — no upload, no signup.',
	answer: "Poke's SVG to PNG converter rasterizes your vector SVG to a crisp PNG at the size you choose, entirely in your browser. Pick transparent or solid background and the output dimensions. Nothing is uploaded — free.",
	keywords: ['svg to png', 'convert svg to png', 'svg to image', 'export svg png'],
	input: { accept: '.svg,image/svg+xml', label: 'Drop an .svg file' },
	options: [
		{ id: 'width', label: 'Output width (px)', type: 'number', default: 1024, min: 16, max: 8192 },
		{ id: 'bg', label: 'Background', type: 'select', default: 'transparent', options: [{ value: 'transparent', label: 'Transparent' }, { value: '#ffffff', label: 'White' }, { value: '#0a0a0a', label: 'Black' }] }
	],
	related: ['png-to-jpg', 'to-webp', 'favicon-generator', 'resize-image'],
	faq: [{ q: 'Are SVG scripts executed?', a: 'No — the SVG is drawn as an image, so scripts never run. External resources referenced by the SVG will not load (embed them as data URIs for complete results).' }],
	async run({ file, options, onProgress }) {
		const src = await file.text();
		if (!/<svg/i.test(src)) throw new Error('This does not look like an SVG file.');
		const blob = new Blob([src], { type: 'image/svg+xml' });
		const url = URL.createObjectURL(blob);
		try {
			const img = await new Promise<HTMLImageElement>((resolve, reject) => {
				const el = new Image();
				el.onload = () => resolve(el);
				el.onerror = () => reject(new Error('Could not render this SVG — it may reference external resources or be malformed.'));
				el.src = url;
			});
			const w = Math.max(16, Math.min(8192, Number(options.width) || 1024));
			const aspect = img.naturalHeight && img.naturalWidth ? img.naturalHeight / img.naturalWidth : 1;
			const canvas = document.createElement('canvas');
			canvas.width = w; canvas.height = Math.max(1, Math.round(w * aspect));
			const ctx = canvas.getContext('2d')!;
			if (options.bg !== 'transparent') { ctx.fillStyle = String(options.bg); ctx.fillRect(0, 0, canvas.width, canvas.height); }
			ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
			const out = await new Promise<Blob>((res, rej) => canvas.toBlob((b) => (b ? res(b) : rej(new Error('PNG encode failed'))), 'image/png'));
			onProgress(100, 'Converted');
			return { artifacts: [{ name: `${baseName(file.name)}.png`, blob: out, kind: 'image' }], stats: [{ label: 'Output', value: `${canvas.width} × ${canvas.height}px` }, { label: 'Size', value: formatBytes(out.size) }] };
		} finally { URL.revokeObjectURL(url); }
	}
});

export const textCompare = defineTool({
	slug: 'text-compare',
	name: 'Compare Two Texts',
	category: 'data',
	tagline: 'See exactly what changed between two versions — line by line.',
	description: 'Compare two texts online and highlight every difference in your browser. Free, private, no upload.',
	answer: "Poke's Text Compare tool shows exactly what changed between two versions of a text — added lines in green, removed lines in red — entirely in your browser. Nothing is uploaded — free.",
	keywords: ['compare two texts', 'text comparison', 'diff two texts', 'find text differences'],
	input: { mode: 'text', label: 'First text (original)', placeholder: 'original text…' },
	options: [{ id: 'modified', label: 'Second text (changed)', type: 'textarea', default: '', placeholder: 'changed text…' }],
	related: ['text-diff', 'remove-duplicate-lines', 'format-text', 'word-count'],
	faq: [{ q: 'Is there a size limit?', a: 'Very large texts (tens of thousands of lines) may hit the diff matrix limit; split them into chunks and compare section by section.' }],
	async run(ctx) {
		const { getTool } = await import('../../engine');
		return getTool('text-diff')!.run(ctx);
	}
});

export const urlParser = defineTool({
	slug: 'url-parser',
	name: 'URL Parser',
	category: 'data',
	tagline: 'Break any URL into protocol, host, path, query params and hash.',
	description: 'Parse URLs into their components in your browser — protocol, host, port, path, query parameters, hash. Free, private.',
	answer: "Poke's URL Parser splits any URL into its components — scheme, host, port, path, query parameters, and fragment — and shows each decoded, entirely in your browser. Nothing is uploaded — free.",
	keywords: ['url parser', 'parse url online', 'url query params', 'url breakdown'],
	input: { mode: 'text', label: 'Paste a URL', placeholder: 'https://example.com:8443/docs?lang=en&page=2#install' },
	related: ['url-encode', 'html-entities', 'json-formatter', 'qr-code-generator'],
	faq: [{ q: 'Are query parameters decoded?', a: 'Yes — both the raw and percent-decoded values are shown for each parameter.' }],
	async run({ text }) {
		const src = text.trim();
		if (!src) throw new Error('Paste a URL first.');
		let u: URL;
		try { u = new URL(src.includes('://') ? src : 'https://' + src); } catch { throw new Error('That does not parse as a URL.'); }
		const params = [...u.searchParams.entries()];
		const stats = [
			{ label: 'Protocol', value: u.protocol.replace(':', '') },
			{ label: 'Username', value: u.username || '(none)' },
			{ label: 'Host', value: u.hostname },
			{ label: 'Port', value: u.port || '(default)' },
			{ label: 'Path', value: u.pathname },
			{ label: 'Hash', value: u.hash || '(none)' },
			...params.map(([k, v], i) => ({ label: `Param ${i + 1} "${k}"`, value: v }))
		];
		const textOut = stats.map((s) => `${s.label}: ${s.value}`).join('\n');
		return { stats, text: textOut, note: params.length ? undefined : 'No query parameters.' };
	}
});

export const aspectRatio = defineTool({
	slug: 'aspect-ratio',
	name: 'Aspect Ratio Calculator',
	category: 'utility',
	tagline: 'Find the missing width or height that keeps your ratio.',
	description: 'Calculate proportional width and height for any aspect ratio in your browser. Free, private, no upload.',
	answer: "Poke's Aspect Ratio Calculator finds the width or height that preserves a ratio — like scaling a 1920×1080 video to 1280 wide — and simplifies any dimensions to their ratio, entirely in your browser. Nothing is uploaded — free.",
	keywords: ['aspect ratio calculator', 'resize maintaining ratio', '16:9 calculator', 'image ratio calculator'],
	input: { mode: 'text', label: 'Original width', placeholder: '1920' },
	options: [
		{ id: 'origH', label: 'Original height', type: 'number', default: 1080, min: 1 },
		{ id: 'newW', label: 'New width (or leave 0 and set new height)', type: 'number', default: 1280, min: 0 },
		{ id: 'newH', label: 'New height (blank/0 = auto)', type: 'number', default: 0, min: 0 }
	],
	related: ['resize-image', 'unit-converter', 'crop-image', 'color-converter'],
	faq: [{ q: 'How is the ratio simplified?', a: 'Both dimensions are divided by their greatest common divisor, so 1920×1080 shows as 16:9.' }],
	async run({ text, options }) {
		const w = parseFloat(text.trim()) || 1920;
		const h = Number(options.origH) || 1080;
		const gcd = (a: number, b: number): number => (b ? gcd(b, a % b) : a);
		const g = gcd(Math.round(w), Math.round(h));
		const ratio = `${Math.round(w / g)}:${Math.round(h / g)}`;
		const nw = Number(options.newW) || 0, nh = Number(options.newH) || 0;
		let outW = nw, outH = nh;
		if (nw && !nh) outH = Math.round((h / w) * nw);
		else if (nh && !nw) outW = Math.round((w / h) * nh);
		else if (nw && nh) { /* keep both as entered */ }
		else { outW = w; outH = h; }
		return {
			stats: [
				{ label: 'Ratio', value: ratio },
				{ label: 'Original', value: `${Math.round(w)} × ${Math.round(h)}` },
				{ label: 'New size', value: `${outW} × ${outH}` }
			],
			text: `${ratio} — ${outW} × ${outH}`
		};
	}
});

export const renamePdf = defineTool({
	slug: 'rename-pdf',
	name: 'Rename a File',
	category: 'utility',
	tagline: 'Give any file a new name and download it under that name.',
	description: 'Rename a file in your browser without uploading it — type the new name and download. Free, private.',
	answer: "Poke's File Renamer lets you rename any file — PDF, photo, document — by typing the new name and downloading it, with no upload and no install. Free, private.",
	keywords: ['rename file online', 'rename pdf', 'change filename online', 'rename document'],
	input: { label: 'Drop a file to rename' },
	options: [{ id: 'name', label: 'New file name (with extension)', type: 'text', default: '', placeholder: 'quarterly-report-final.pdf' }],
	related: ['file-renamer', 'file-info', 'slugify', 'zip-files'],
	faq: [{ q: 'Does the extension have to match the content?', a: 'Keep the original extension so the file opens correctly. For renaming many files at once, use Batch Rename Files.' }],
	async run({ file, options }) {
		let name = String(options.name || '').trim().replace(/[\\/:*?"<>|]+/g, '_');
		if (!name) name = 'renamed-' + file.name;
		if (!name.includes('.') && file.name.includes('.')) name += '.' + file.name.split('.').pop();
		return { artifacts: [{ name, blob: new Blob([await file.arrayBuffer()], { type: file.type || 'application/octet-stream' }), kind: 'file' }], stats: [{ label: 'Before', value: file.name }, { label: 'After', value: name }] };
	}
});

export const minifyHtmlInline = defineTool({
	slug: 'minify-html-inline',
	name: 'Minify HTML Inline',
	category: 'webdev',
	tagline: 'Alternative HTML minifier — collapses whitespace between tags.',
	description: 'Minify HTML in your browser by collapsing whitespace and removing comments — free, private, no upload.',
	answer: "Poke's HTML Minifier removes comments and collapses inter-tag whitespace to shrink your HTML, entirely in your browser. Nothing is uploaded — free.",
	keywords: ['minify html', 'html minifier', 'compress html', 'html optimizer'],
	input: { mode: 'text', label: 'Drop an .html file or paste HTML', placeholder: '<div>\n  <p>Hello</p>\n</div>' },
	related: ['html-formatter', 'minify-css', 'minify-js', 'html-to-pdf'],
	faq: [{ q: 'Is <pre> content touched?', a: 'No — Poke preserves <pre>, <textarea> and <script> bodies, only collapsing whitespace between block tags and removing comments.' }],
	async run({ text }) {
		const src = text.trim();
		if (!src) throw new Error('Paste some HTML first.');
		const protectedParts: string[] = [];
		let out = src.replace(/<(pre|textarea|script)[\s\S]*?<\/\1>/gi, (m) => { protectedParts.push(m); return `\u0000PROTECTED${protectedParts.length - 1}\u0000`; });
		out = out.replace(/<!--[\s\S]*?-->/g, '').replace(/>\s+</g, '><').replace(/\s{2,}/g, ' ').trim();
		out = out.replace(/\u0000PROTECTED(\d+)\u0000/g, (_, i) => protectedParts[+i]);
		return { text: out, stats: [{ label: 'Before', value: `${src.length.toLocaleString()} chars` }, { label: 'After', value: `${out.length.toLocaleString()} chars` }] };
	}
});

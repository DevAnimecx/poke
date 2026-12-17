import { t2, TEXT, BARE2 } from './tpl';
import { nf } from './stats';
import { baseName } from '$lib/utils/format';
import { decodeImage, imageToCanvas, canvasToBlob } from '$lib/utils/images';

const IMG = 'image/*,.heic,.heif,.avif';
const imgIn = (label = 'Drop an image') => ({ accept: IMG, label });

/* ============================================================
 *  SMART WAVE (v1.5) — Part B: images (8), PDF (3), smart maths (8),
 *  security / utility (6)
 * ============================================================ */

/* ---------------- IMAGES ---------------- */

export const asciiArt = t2({
	slug: 'ascii-art-generator', name: 'Image → ASCII Art', cat: 'image',
	tag: 'Turn any photo into printable ASCII art — adjustable width, character set and contrast.',
	input: imgIn(), rel: ['pixel-art-converter', 'duotone-image', 'posterize-image', 'polaroid-frame'],
	options: [
		{ id: 'width', label: 'Width (characters)', type: 'number', default: 100, min: 20, max: 240 },
		{ id: 'charset', label: 'Character set', type: 'select', default: 'classic', options: [{ value: 'classic', label: 'Classic ·#@ (dense)' }, { value: 'blocks', label: 'Unicode blocks ░▒▓█' }, { value: 'simple', label: 'Simple .:-=+*#' }, { value: 'binary', label: 'Binary 0/1' }] },
		{ id: 'invert', label: 'Invert (for light backgrounds)', type: 'checkbox', default: false }
	],
	run: async ({ files, options }) => {
		const w = Math.round(nf(options.width, 'width', 100));
		const { width, height } = await decodeImage(files[0], files[0].name);
		const h = Math.max(4, Math.round((w * height) / width * 0.5));
		const c = await imageToCanvas(files[0], files[0].name, { width: w, height: h });
		const d = c.getContext('2d')!.getImageData(0, 0, w, h).data;
		const sets: Record<string, string> = { classic: '@%#*+=-:. ', blocks: '█▓▒░ ', simple: '#*+=-:. ', binary: '10 ' };
		let chars = sets[String(options.charset)] ?? sets.classic;
		if (options.invert) chars = [...chars].reverse().join('');
		let rows: string[] = [], buf = '';
		for (let y = 0; y < h; y++) {
			let line = '';
			for (let x = 0; x < w; x++) {
				const i = (y * w + x) * 4;
				const lum = (0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2]) / 255;
				line += chars[Math.min(chars.length - 1, Math.floor(lum * chars.length))];
			}
			buf += line + '\n';
			if (rows.length < 2 && y === 0) rows.push(line);
		}
		return { text: buf, stats: [{ label: 'Size', value: `${w} × ${h} chars` }, { label: 'Lines', value: String(h) }, { label: 'Charset', value: String(options.charset) }], note: 'Paste into a monospace box (code block, terminal, notes) so the rows line up.' };
	}
});

export const pixelArtConverter = t2({
	slug: 'pixel-art-converter', name: 'Pixel Art Converter', cat: 'image',
	tag: 'Shrink a photo into crisp, palette-limited pixel art — pick the resolution and colour count.',
	input: imgIn(), rel: ['posterize-image', 'ascii-art-generator', 'pixelate-image', 'duotone-image'],
	options: [
		{ id: 'size', label: 'Pixel grid (longest side)', type: 'number', default: 64, min: 8, max: 256 },
		{ id: 'colors', label: 'Colours', type: 'number', default: 16, min: 2, max: 64 },
		{ id: 'scale', label: 'Export scale (× pixels per block)', type: 'number', default: 8, min: 1, max: 32 }
	],
	run: async ({ files, options }) => {
		const size = Math.round(nf(options.size, 'size', 64)), nColors = Math.round(nf(options.colors, 'colors', 16)), scale = Math.round(nf(options.scale, 'scale', 8));
		const { width, height } = await decodeImage(files[0], files[0].name);
		const gw = width >= height ? size : Math.max(1, Math.round((size * width) / height));
		const gh = width >= height ? Math.max(1, Math.round((size * height) / width)) : size;
		const small = await imageToCanvas(files[0], files[0].name, { width: gw, height: gh });
		const ctx = small.getContext('2d')!;
		const img = ctx.getImageData(0, 0, gw, gh);
		// median-cut-ish: quantise each channel to n levels then snap via simple k-means seeding (fast)
		const px: [number, number, number][] = [];
		for (let i = 0; i < img.data.length; i += 4) px.push([img.data[i], img.data[i + 1], img.data[i + 2]]);
		const k = Math.max(2, Math.min(nColors, 32));
		// initial centroids spread over luminance
		const sorted = [...px].sort((a, b) => (a[0] + a[1] + a[2]) - (b[0] + b[1] + b[2]));
		let centroids: [number, number, number][] = Array.from({ length: k }, (_, i) => sorted[Math.floor(((i + 0.5) / k) * sorted.length)] ?? [0, 0, 0]);
		for (let iter = 0; iter < 6; iter++) {
			const sums = Array.from({ length: k }, () => [0, 0, 0, 0]);
			for (const p of px) {
				let best = 0, bd = Infinity;
				for (let ci = 0; ci < k; ci++) { const c = centroids[ci]; const dd = (p[0] - c[0]) ** 2 + (p[1] - c[1]) ** 2 + (p[2] - c[2]) ** 2; if (dd < bd) { bd = dd; best = ci; } }
				sums[best][0] += p[0]; sums[best][1] += p[1]; sums[best][2] += p[2]; sums[best][3]++;
			}
			centroids = centroids.map((c, i) => (sums[i][3] ? [sums[i][0] / sums[i][3], sums[i][1] / sums[i][3], sums[i][2] / sums[i][3]] as [number, number, number] : c));
		}
		for (let i = 0, j = 0; i < img.data.length; i += 4, j++) {
			const p = px[j]; let best = 0, bd = Infinity;
			for (let ci = 0; ci < k; ci++) { const c = centroids[ci]; const dd = (p[0] - c[0]) ** 2 + (p[1] - c[1]) ** 2 + (p[2] - c[2]) ** 2; if (dd < bd) { bd = dd; best = ci; } }
			img.data[i] = Math.round(centroids[best][0]); img.data[i + 1] = Math.round(centroids[best][1]); img.data[i + 2] = Math.round(centroids[best][2]); img.data[i + 3] = 255;
		}
		ctx.putImageData(img, 0, 0);
		const out = document.createElement('canvas'); out.width = gw * scale; out.height = gh * scale;
		const octx = out.getContext('2d')!;
		octx.imageSmoothingEnabled = false;
		try { octx.imageSmoothingQuality = 'low'; } catch { /* ignore */ }
		octx.drawImage(small, 0, 0, out.width, out.height);
		const blob = await canvasToBlob(out, 'image/png', 1);
		const palette = centroids.map((c) => '#' + c.map((x) => Math.round(x).toString(16).padStart(2, '0')).join('')).join(' ');
		return { artifacts: [{ name: `${baseName(files[0].name)}-pixel-${gw}x${gh}.png`, blob, kind: 'image' }], stats: [{ label: 'Pixel grid', value: `${gw} × ${gh}` }, { label: 'Colours used', value: String(k) }, { label: 'Export', value: `${out.width} × ${out.height}px` }], note: 'Palette: ' + palette.slice(0, 140) };
	}
});

export const posterize = t2({
	slug: 'posterize-image', name: 'Posterize Image (Screen-Print Look)', cat: 'image',
	tag: 'Flatten tones into bold colour bands for a screen-printed poster look.',
	input: imgIn(), rel: ['pixel-art-converter', 'duotone-image', 'ascii-art-generator', 'sharpen-image'],
	options: [
		{ id: 'levels', label: 'Tone levels per channel', type: 'number', default: 4, min: 2, max: 16 },
		{ id: 'gray', label: 'Convert to greyscale first', type: 'checkbox', default: false }
	],
	run: async ({ files, options }) => {
		const levels = Math.max(2, Math.round(nf(options.levels, 'levels', 4)));
		const c = await imageToCanvas(files[0], files[0].name);
		const ctx = c.getContext('2d')!;
		const img = ctx.getImageData(0, 0, c.width, c.height);
		const d = img.data; const step = 255 / (levels - 1);
		for (let i = 0; i < d.length; i += 4) {
			if (options.gray) { const g = 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2]; const q = Math.round(g / step) * step; d[i] = d[i + 1] = d[i + 2] = q; }
			else { d[i] = Math.round(d[i] / step) * step; d[i + 1] = Math.round(d[i + 1] / step) * step; d[i + 2] = Math.round(d[i + 2] / step) * step; }
		}
		ctx.putImageData(img, 0, 0);
		const blob = await canvasToBlob(c, 'image/png', 0.95);
		return { artifacts: [{ name: `${baseName(files[0].name)}-posterized.png`, blob, kind: 'image' }], stats: [{ label: 'Levels', value: String(levels) }, { label: 'Output', value: `${c.width} × ${c.height}px` }, { label: 'Mode', value: options.gray ? 'Greyscale' : 'Colour' }] };
	}
});

export const polaroidFrame = t2({
	slug: 'polaroid-frame', name: 'Polaroid / Instant Photo Frame', cat: 'image',
	tag: 'Add the classic instant-photo white border with a handwritten-style caption.',
	input: imgIn(), rel: ['add-border-to-image', 'image-caption-overlay', 'photo-grid-maker', 'meme-generator'],
	options: [
		{ id: 'caption', label: 'Caption (optional)', type: 'text', default: '', placeholder: 'Summer ’26' },
		{ id: 'size', label: 'Border style', type: 'select', default: 'classic', options: [{ value: 'classic', label: 'Classic instant photo' }, { value: 'mini', label: 'Mini (thin border)' }, { value: 'square', label: 'Square (even border)' }] },
		{ id: 'rotate', label: 'Tilt (degrees)', type: 'number', default: 0, min: -15, max: 15 }
	],
	run: async ({ files, options }) => {
		const base = await imageToCanvas(files[0], files[0].name);
		const style = String(options.size);
		const frame = style === 'mini' ? 0.05 : style === 'square' ? 0.09 : 0.07;
		const bottom = style === 'classic' ? frame + 0.2 : frame;
		const fw = Math.round(base.width * frame), fb = Math.round(base.height * bottom);
		const W = base.width + fw * 2, H = base.height + fw + fb;
		const pad = Math.round(Math.max(W, H) * 0.06);
		const canvas = document.createElement('canvas'); canvas.width = W + pad * 2; canvas.height = H + pad * 2;
		const ctx = canvas.getContext('2d')!;
		ctx.fillStyle = '#f4f1ea'; ctx.fillRect(0, 0, canvas.width, canvas.height);
		ctx.save();
		const deg = nf(options.rotate, 'rotate', 0);
		ctx.translate(canvas.width / 2, canvas.height / 2);
		ctx.rotate((deg * Math.PI) / 180);
		ctx.translate(-W / 2, -H / 2);
		ctx.shadowColor = 'rgba(0,0,0,0.28)'; ctx.shadowBlur = pad * 0.9; ctx.shadowOffsetY = pad * 0.35;
		ctx.fillStyle = '#fffdf8'; ctx.fillRect(0, 0, W, H);
		ctx.shadowColor = 'transparent'; ctx.shadowBlur = 0; ctx.shadowOffsetY = 0;
		ctx.drawImage(base, fw, fw);
		const cap = String(options.caption || '').trim();
		if (cap) {
			ctx.fillStyle = '#3b342a';
			ctx.font = `${Math.round(fb * 0.42)}px "Segoe Script", "Bradley Hand", "Comic Sans MS", cursive`;
			ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
			ctx.fillText(cap.slice(0, 40), W / 2, fw + base.height + fb / 2, W - fw * 2);
		}
		ctx.restore();
		const blob = await canvasToBlob(canvas, 'image/jpeg', 0.93);
		return { artifacts: [{ name: `${baseName(files[0].name)}-polaroid.jpg`, blob, kind: 'image' }], stats: [{ label: 'Style', value: style }, { label: 'Output', value: `${canvas.width} × ${canvas.height}px` }, { label: 'Caption', value: cap || '—' }] };
	}
});

export const memeGen = t2({
	slug: 'meme-generator', name: 'Meme Generator (Top / Bottom Text)', cat: 'image',
	tag: 'Classic impact-font top and bottom captions on any picture — auto-fitted, outlined for readability.',
	input: imgIn(), rel: ['image-caption-overlay', 'polaroid-frame', 'add-border-to-image', 'photo-grid-maker'],
	options: [
		{ id: 'top', label: 'Top text', type: 'text', default: 'WHEN THE CODE', placeholder: 'Top caption' },
		{ id: 'bottom', label: 'Bottom text', type: 'text', default: 'WORKS FIRST TRY', placeholder: 'Bottom caption' },
		{ id: 'size', label: 'Font size (% of image height)', type: 'range', default: 10, min: 4, max: 22 }
	],
	run: async ({ files, options }) => {
		const c = await imageToCanvas(files[0], files[0].name);
		const ctx = c.getContext('2d')!;
		const draw = (txtRaw: string, y: number, top: boolean) => {
			const txt = String(txtRaw || '').toUpperCase().trim();
			if (!txt) return;
			let fs = Math.round((c.height * nf(options.size, 'size', 10)) / 100);
			ctx.font = `900 ${fs}px Impact, "Arial Black", "Helvetica Neue", sans-serif`;
			const maxW = c.width * 0.92;
			const lines: string[] = [];
			// wrap by words; shrink if needed
			const wrap = () => { lines.length = 0; let line = ''; for (const w of txt.split(/\s+/)) { const t = line ? line + ' ' + w : w; if (ctx.measureText(t).width > maxW && line) { lines.push(line); line = w; } else line = t; } if (line) lines.push(line); };
			wrap();
			let widest = Math.max(...lines.map((l) => ctx.measureText(l).width), 1);
			if (widest > maxW) { const k = maxW / widest; fs = Math.max(10, Math.round(fs * k)); ctx.font = `900 ${fs}px Impact, "Arial Black", sans-serif`; wrap(); widest = Math.max(...lines.map((l) => ctx.measureText(l).width), 1); }
			const lh = fs * 1.06;
			let startY = top ? fs + 8 : c.height - 8 - (lines.length - 1) * lh;
			void y;
			ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic'; ctx.lineJoin = 'round';
			ctx.strokeStyle = '#000'; ctx.lineWidth = Math.max(3, fs / 9);
			ctx.fillStyle = '#fff';
			for (const line of lines) { ctx.strokeText(line, c.width / 2, startY, maxW); ctx.fillText(line, c.width / 2, startY, maxW); startY += lh; }
			void widest;
		};
		draw(String(options.top || ''), 0, true);
		draw(String(options.bottom || ''), c.height, false);
		const blob = await canvasToBlob(c, 'image/jpeg', 0.94);
		return { artifacts: [{ name: `${baseName(files[0].name)}-meme.jpg`, blob, kind: 'image' }], stats: [{ label: 'Top', value: String(options.top || '—').slice(0, 24) }, { label: 'Bottom', value: String(options.bottom || '—').slice(0, 24) }, { label: 'Output', value: `${c.width} × ${c.height}px` }] };
	}
});

export const placeholderImage = t2({
	slug: 'placeholder-image-generator', name: 'Placeholder Image Generator', cat: 'image',
	tag: 'Generate clean SVG/PNG placeholders at any size — colour, text, pattern and aspect preset.',
	kw: ['placeholder image', 'dummy image generator', 'image placeholder maker', 'svg placeholder'],
	input: { mode: 'text', optional: true, bare: true, label: '' },
	rel: ['lqip-generator', 'favicon-generator', 'svg-to-png', 'aspect-ratio-padder'],
	options: [
		{ id: 'w', label: 'Width (px)', type: 'number', default: 1200, min: 16, max: 4000 },
		{ id: 'h', label: 'Height (px)', type: 'number', default: 630, min: 16, max: 4000 },
		{ id: 'text', label: 'Label', type: 'text', default: '1200 × 630' },
		{ id: 'bg', label: 'Background', type: 'text', default: '#ece5ff' },
		{ id: 'fg', label: 'Text colour', type: 'text', default: '#17140f' },
		{ id: 'pattern', label: 'Pattern', type: 'select', default: 'none', options: [{ value: 'none', label: 'Plain' }, { value: 'grid', label: 'Grid' }, { value: 'dots', label: 'Dots' }, { value: 'diagonal', label: 'Diagonal stripes' }] }
	],
	run: async ({ options }) => {
		const w = Math.round(nf(options.w, 'width', 1200)), h = Math.round(nf(options.h, 'height', 630));
		const bg = String(options.bg || '#ece5ff'), fg = String(options.fg || '#17140f');
		const text = String(options.text || `${w} × ${h}`);
		const fs = Math.max(14, Math.round(Math.min(w, h) * 0.1));
		let pat = '';
		if (options.pattern === 'grid') {
			const step = Math.round(Math.min(w, h) / 12);
			pat = `<defs><pattern id="p" width="${step}" height="${step}" patternUnits="userSpaceOnUse"><path d="M ${step} 0 L 0 0 0 ${step}" fill="none" stroke="${fg}" stroke-opacity="0.12" stroke-width="1"/></pattern></defs><rect width="${w}" height="${h}" fill="url(#p)"/>`;
		} else if (options.pattern === 'dots') {
			pat = `<defs><pattern id="p" width="28" height="28" patternUnits="userSpaceOnUse"><circle cx="3" cy="3" r="2.4" fill="${fg}" fill-opacity="0.14"/></pattern></defs><rect width="${w}" height="${h}" fill="url(#p)"/>`;
		} else if (options.pattern === 'diagonal') {
			pat = `<defs><pattern id="p" width="28" height="28" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="10" height="28" fill="${fg}" fill-opacity="0.08"/></pattern></defs><rect width="${w}" height="${h}" fill="url(#p)"/>`;
		}
		const esc = (s: string) => s.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
		const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" role="img" aria-label="${esc(text)}"><rect width="${w}" height="${h}" fill="${bg}"/>${pat}<text x="50%" y="50%" dominant-baseline="central" text-anchor="middle" font-family="system-ui, -apple-system, Segoe UI, sans-serif" font-weight="800" font-size="${fs}" fill="${fg}">${esc(text)}</text></svg>`;
		const blob = new Blob([svg], { type: 'image/svg+xml' });
		return { artifacts: [{ name: `placeholder-${w}x${h}.svg`, blob, kind: 'image' }], stats: [{ label: 'Size', value: `${w} × ${h}px` }, { label: 'Pattern', value: String(options.pattern) }, { label: 'Format', value: 'SVG (tiny, scales perfectly)' }], note: 'Tip: href="/placeholder-1200x630.svg" — SVG keeps the file a few hundred bytes.' };
	}
});

/* ---------------- PDF ---------------- */

export const pdfFlatten = t2({
	slug: 'pdf-flatten', name: 'Flatten PDF (Forms & Layers → Print)', cat: 'pdf',
	tag: 'Bake form fields and annotations into the page so nothing can be edited or hidden — a true flat PDF.',
	input: { accept: '.pdf,application/pdf', label: 'Drop a PDF' }, heavy: true,
	rel: ['compress-pdf', 'pdf-metadata-editor', 'protect-pdf', 'pdf-to-jpg'],
	run: async ({ buffer, file, onProgress }) => {
		const { PDFDocument } = await import('pdf-lib');
		const { renderPdfToImages, buildPdfFromImages } = await import('$lib/utils/pdfrender');
		const src = await PDFDocument.load(buffer, { ignoreEncryption: true });
		const pageCount = src.getPageCount();
		const hadFields = (src.getForm?.().getFields?.() ?? []).length;
		onProgress(10, 'Rendering pages…');
		const pages = await renderPdfToImages(buffer, { scale: 1.8, mime: 'image/jpeg', quality: 0.9, onProgress: (p) => onProgress(10 + Math.round(p * 0.75)) });
		onProgress(88, 'Rebuilding flat PDF…');
		const bytes = await buildPdfFromImages(pages.map((p) => ({ blob: p.blob, width: p.width, height: p.height })));
		onProgress(100, 'Flat PDF ready');
		return { artifacts: [{ name: `${baseName(file.name)}-flattened.pdf`, blob: new Blob([bytes as unknown as BlobPart], { type: 'application/pdf' }), kind: 'pdf' }], stats: [{ label: 'Pages', value: String(pageCount) }, { label: 'Form fields flattened', value: String(hadFields) }, { label: 'Result', value: 'Image-only PDF (nothing editable)' }], note: 'Flattening converts each page to an image, so text is no longer selectable. Use it for final signatures or to lock a layout.' };
	}
});

export const pdfMetadataEditor = t2({
	slug: 'pdf-metadata-editor', name: 'PDF Metadata Editor (Title, Author, Subject)', cat: 'pdf',
	tag: 'Read and rewrite the hidden document properties — title, author, subject, keywords, creator.',
	input: { accept: '.pdf,application/pdf', label: 'Drop a PDF' },
	rel: ['pdf-info', 'strip-exif', 'pdf-flatten', 'pdf-summary'],
	options: [
		{ id: 'title', label: 'Title (blank = keep)', type: 'text', default: '' },
		{ id: 'author', label: 'Author (blank = keep)', type: 'text', default: '' },
		{ id: 'subject', label: 'Subject (blank = keep)', type: 'text', default: '' },
		{ id: 'keywords', label: 'Keywords, comma separated (blank = keep)', type: 'text', default: '' },
		{ id: 'stripAll', label: 'Strip all metadata instead (privacy)', type: 'checkbox', default: false }
	],
	run: async ({ buffer, file, options }) => {
		const { PDFDocument } = await import('pdf-lib');
		const doc = await PDFDocument.load(buffer, { ignoreEncryption: true });
		const before = { title: doc.getTitle() ?? '', author: doc.getAuthor() ?? '', subject: doc.getSubject() ?? '', keywords: doc.getKeywords() ?? '', creator: doc.getCreator() ?? '', producer: doc.getProducer() ?? '' };
		if (options.stripAll) {
			doc.setTitle(''); doc.setAuthor(''); doc.setSubject(''); doc.setKeywords([]); doc.setCreator(''); doc.setProducer('');
		} else {
			if (String(options.title).trim()) doc.setTitle(String(options.title).trim());
			if (String(options.author).trim()) doc.setAuthor(String(options.author).trim());
			if (String(options.subject).trim()) doc.setSubject(String(options.subject).trim());
			if (String(options.keywords).trim()) doc.setKeywords(String(options.keywords).split(',').map((k) => k.trim()).filter(Boolean));
		}
		const bytes = await doc.save();
		const after = { title: doc.getTitle() ?? '', author: doc.getAuthor() ?? '', subject: doc.getSubject() ?? '', keywords: doc.getKeywords() ?? '' };
		const rows: [string, string][] = [
			['Title', `${before.title || '—'}  →  ${after.title || '—'}`],
			['Author', `${before.author || '—'}  →  ${after.author || '—'}`],
			['Subject', `${before.subject || '—'}  →  ${after.subject || '—'}`],
			['Keywords', `${before.keywords || '—'}  →  ${after.keywords || '—'}`],
			['Creator', before.creator || '—'], ['Producer', before.producer || '—']
		];
		return { text: rows.map(([k, v]) => `${k.padEnd(10)} ${v}`).join('\n'), artifacts: [{ name: `${baseName(file.name)}-metadata.pdf`, blob: new Blob([bytes as unknown as BlobPart], { type: 'application/pdf' }), kind: 'pdf' }], stats: [{ label: 'Title', value: after.title || '(empty)' }, { label: 'Author', value: after.author || '(empty)' }, { label: 'Mode', value: options.stripAll ? 'All stripped' : 'Edited' }], note: options.stripAll ? 'All document metadata cleared — good before sharing a file publicly.' : undefined };
	}
});

/* ---------------- SMART MATHS / SCIENCE (8) ---------------- */
/* Soft-grey deterministic calculators that students reach for. */

export const significantFigures = t2({
	slug: 'significant-figures', name: 'Significant Figures Counter & Rounder', cat: 'calculator',
	tag: 'Count sig figs in any number and round to the number you want — with the rule explained.',
	kw: ['significant figures calculator', 'sig fig counter', 'round to significant figures', 'sig figs'],
	input: { mode: 'text', label: 'Paste numbers (one per line or comma separated)', placeholder: '0.00450\n123.4\n1200' },
	rel: ['scientific-notation', 'percent-error-calculator', 'unit-converter', 'percentage-calculator'],
	options: [{ id: 'round', label: 'Also round to N sig figs (0 = just count)', type: 'number', default: 0, min: 0, max: 15 }],
	run: async ({ text, options }) => {
		const nums = (text.match(/-?\d[\d,]*(?:\.\d+)?(?:[eE][-+]?\d+)?/g) ?? []).map((x) => x.replaceAll(',', ''));
		if (!nums.length) throw new Error('Paste at least one number.');
		const n = Math.round(nf(options.round, 'round', 0));
		const countSig = (s: string): { count: number; why: string } => {
			const neg = s.startsWith('-'); const raw = neg ? s.slice(1) : s;
			const [mant] = raw.split(/[eE]/);
			if (/[eE]/.test(raw)) { const digits = mant.replace('.', '').replace(/^0+/, ''); return { count: digits.length, why: 'all digits in the mantissa of scientific notation count' }; }
			const [int, dec] = mant.split('.');
			if (!dec) {
				const trimmed = int.replace(/^0+/, '');
				if (!trimmed) return { count: 1, why: 'zero itself has 1 sig fig' };
				if (/0+$/.test(trimmed)) return { count: trimmed.length, why: 'trailing zeros in a whole number are ambiguous (assumed significant here)' };
				return { count: trimmed.length, why: 'all non-zero digits count' };
			}
			// has decimal part
			if (/^0+$/.test(int)) { const decTrim = dec.replace(/^0+/, ''); return { count: decTrim.length, why: 'leading zeros are placeholders — they never count' }; }
			return { count: (int.replace(/^0+/, '') + dec).length, why: 'all digits from the first non-zero to the last digit count (trailing zeros after a decimal do count)' };
		};
		const roundTo = (s: string, sf: number): string => {
			const x = Number(s); if (!isFinite(x) || x === 0) return '0';
			const exp = Math.floor(Math.log10(Math.abs(x)));
			const factor = Math.pow(10, sf - 1 - exp);
			const r = Math.round(x * factor) / factor;
			return String(r);
		};
		const out = nums.map((s) => {
			const { count, why } = countSig(s);
			const rounded = n > 0 ? ` → rounded to ${n} s.f.: ${roundTo(s, n)}` : '';
			return `${s}  (${count} sig fig${count === 1 ? '' : 's'})${rounded}\n   ↳ ${why}`;
		});
		return { text: out.join('\n'), stats: [{ label: 'Numbers', value: String(nums.length) }, { label: 'First number', value: `${countSig(nums[0]).count} sig figs` }, { label: 'Rounded to', value: n ? `${n} s.f.` : '—' }] };
	}
});

export const scientificNotation = t2({
	slug: 'scientific-notation', name: 'Scientific Notation Converter', cat: 'calculator',
	tag: 'Plain number ⇄ scientific notation (and engineering notation) — both directions, exact.',
	kw: ['scientific notation converter', 'standard form converter', 'numbers in scientific notation', 'engineering notation'],
	input: { mode: 'text', label: 'Number or scientific notation (e.g. 4.2e-7)', placeholder: '0.000042\n3.5 × 10^6' },
	rel: ['significant-figures', 'number-base', 'unit-converter', 'percent-error-calculator'],
	run: async ({ text }) => {
		const cleaned = text.replace(/×\s*10\s*\^?/g, 'e').replace(/x\s*10\s*\^?/g, 'e').replace(/\s+/g, '');
		if (!cleaned) throw new Error('Type a number like 0.000042 or 3.5e6.');
		const x = Number(cleaned);
		if (!isFinite(x)) throw new Error(`“${text.trim()}” isn’t a number.`);
		if (x === 0) return { text: '0 = 0 × 10^0', stats: [{ label: 'Scientific', value: '0 × 10⁰' }, { label: 'Engineering', value: '0' }] };
		const exp = Math.floor(Math.log10(Math.abs(x)));
		const mant = x / Math.pow(10, exp);
		const sci = `${mant.toFixed(6).replace(/\.?0+$/, '')} × 10^${exp}`;
		const engExp = Math.floor(exp / 3) * 3;
		const engMant = x / Math.pow(10, engExp);
		const eng = `${engMant.toFixed(4).replace(/\.?0+$/, '')} × 10^${engExp}`;
		const sup = (s: string) => s.replace('× 10^', '× 10^').replace(/\^(-?\d+)/, (_, d) => '^' + d);
		const lines = [`Plain:        ${x}`, `Scientific:   ${sci}`, `Engineering:  ${eng}`, `Superscript:  ${String(mant.toFixed(6).replace(/\.?0+$/, '')) + ' × 10' + [...String(exp)].map((c) => '⁻⁰¹²³⁴⁵⁶⁷⁸⁹'['0123456789'.indexOf(c) + (c === '-' ? 1 : 0)] ?? c).join('')}`, `E-notation:   ${x.toExponential()}`];
		void sup;
		return { text: lines.join('\n'), stats: [{ label: 'Exponent', value: String(exp) }, { label: 'Mantissa', value: mant.toFixed(4) }, { label: 'Engineering exp', value: String(engExp) }] };
	}
});

export const percentError = t2({
	slug: 'percent-error-calculator', name: 'Percent Error Calculator', cat: 'calculator',
	tag: 'Compare an experimental value with the true value — percent error, difference and accuracy.',
	kw: ['percent error calculator', 'percentage error formula', 'experimental error', 'accuracy calculator'],
	input: BARE2, rel: ['significant-figures', 'percentage-calculator', 'scientific-notation', 'average-calculator'],
	options: [
		{ id: 'experimental', label: 'Experimental / measured value', type: 'number', default: 9.8, step: 0.0001 },
		{ id: 'theoretical', label: 'Theoretical / accepted value', type: 'number', default: 9.81, step: 0.0001 }
	],
	run: async ({ options }) => {
		const e = nf(options.experimental, 'experimental value', 9.8);
		const t = nf(options.theoretical, 'theoretical value', 9.81);
		if (t === 0) throw new Error('The theoretical value can’t be 0 (percent error divides by it).');
		const diff = e - t;
		const pctErr = Math.abs(diff / t) * 100;
		const accuracy = 100 - pctErr;
		const rows: [string, string][] = [
			['Experimental', String(e)], ['Theoretical', String(t)], ['Difference', String(diff)],
			['Percent error', `${pctErr.toFixed(4)}%`], ['Relative error', Math.abs(diff / t).toExponential(3)],
			['Accuracy', `${accuracy.toFixed(4)}%`],
			['Verdict', pctErr < 1 ? 'Excellent agreement ✓' : pctErr < 5 ? 'Good agreement' : pctErr < 10 ? 'Acceptable — check your method' : 'Large discrepancy ⚠']
		];
		return { text: rows.map(([k, v]) => `${k.padEnd(16)} ${v}`).join('\n') + '\n\nFormula: |experimental − theoretical| ÷ |theoretical| × 100', stats: [{ label: 'Percent error', value: `${pctErr.toFixed(4)}%` }, { label: 'Accuracy', value: `${accuracy.toFixed(2)}%` }, { label: 'Difference', value: String(diff) }] };
	}
});

export const probabilityCalc = t2({
	slug: 'probability-calculator', name: 'Probability Calculator (Odds, Dice, Coins)', cat: 'calculator',
	tag: 'Single events, combinations (nCr), permutations (nPr) and “at least once” chance in a set of trials.',
	kw: ['probability calculator', 'odds calculator', 'combination calculator ncr', 'permutation npr', 'chance calculator'],
	input: BARE2, rel: ['dice-roller', 'percentage-calculator', 'significant-figures', 'average-calculator'],
	options: [
		{ id: 'mode', label: 'What to calculate', type: 'select', default: 'event', options: [{ value: 'event', label: 'Event probability (favourable ÷ total)' }, { value: 'ncr', label: 'Combinations — nCr (order doesn’t matter)' }, { value: 'npr', label: 'Permutations — nPr (order matters)' }, { value: 'once', label: 'At least once in N tries' }] },
		{ id: 'a', label: 'Favourable / n', type: 'number', default: 1, min: 0 },
		{ id: 'b', label: 'Total / r', type: 'number', default: 6, min: 0 },
		{ id: 'tries', label: 'Trials (for “at least once”)', type: 'number', default: 10, min: 1, max: 100000 }
	],
	run: async ({ options }) => {
		const mode = String(options.mode);
		const a = nf(options.a, 'a', 1), b = nf(options.b, 'b', 6);
		const fact = (n: number): bigint => { let r = 1n; for (let i = 2n; i <= BigInt(n); i++) r *= i; return r; };
		if (mode === 'event') {
			if (b <= 0) throw new Error('Total outcomes must be at least 1.');
			const p = a / b;
			const lines = [`P(event) = ${a} / ${b} = ${p.toFixed(6)}`, `Percent: ${(p * 100).toFixed(4)}%`, `Odds for : against = ${a} : ${(b - a).toFixed(4).replace(/\.?0+$/, '')}`, `Complement (not happening) = ${(1 - p).toFixed(6)} (${((1 - p) * 100).toFixed(2)}%)`];
			return { text: lines.join('\n'), stats: [{ label: 'Probability', value: p.toFixed(4) }, { label: 'Percent', value: `${(p * 100).toFixed(2)}%` }, { label: 'Odds', value: `${a} : ${b - a}` }] };
		}
		if (mode === 'ncr' || mode === 'npr') {
			if (a < 0 || b < 0 || !Number.isInteger(a) || !Number.isInteger(b)) throw new Error('n and r must be whole numbers.');
			if (mode === 'ncr' && b > a) throw new Error('r can’t be bigger than n for nCr.');
			if (mode === 'ncr') { const v = fact(Math.round(a)) / (fact(Math.round(b)) * fact(Math.round(a - b))); return { text: `nCr = C(${a}, ${b}) = ${v}\n\n(number of ways to choose ${b} from ${a} when order doesn’t matter)`, stats: [{ label: 'nCr', value: v.toLocaleString() }, { label: 'n', value: String(a) }, { label: 'r', value: String(b) }] }; }
			const v = fact(Math.round(a)) / fact(Math.round(a - b));
			return { text: `nPr = P(${a}, ${b}) = ${v}\n\n(number of ordered arrangements of ${b} items chosen from ${a})`, stats: [{ label: 'nPr', value: v.toLocaleString() }, { label: 'n', value: String(a) }, { label: 'r', value: String(b) }] };
		}
		// at least once
		if (b <= 0 || a < 0 || a > b) throw new Error('For “at least once”, favourable must be between 0 and total.');
		const p = a / b; const tries = Math.max(1, Math.round(nf(options.tries, 'tries', 10)));
		const none = Math.pow(1 - p, tries);
		const atLeast = 1 - none;
		return { text: `p = ${a}/${b} = ${p.toFixed(4)}\nIn ${tries} tries:\n  P(at least once)  = ${(atLeast * 100).toFixed(4)}%\n  P(never)          = ${(none * 100).toFixed(4)}%\n  Expected hits     = ${(p * tries).toFixed(3)}\n\nFormula: 1 − (1 − p)^n`, stats: [{ label: 'At least once', value: `${(atLeast * 100).toFixed(2)}%` }, { label: 'Expected hits', value: (p * tries).toFixed(2) }, { label: 'Trials', value: String(tries) }] };
	}
});

export const diceRoller = t2({
	slug: 'dice-roller', name: 'Dice Roller & Probability Helper', cat: 'utility',
	tag: 'Roll 3d6, 2d20+5 — real dice notation with totals, individual rolls and a fair distribution check.',
	kw: ['dice roller', 'roll d20', '3d6 dice', 'random dice online', 'd&d dice roller'],
	input: { mode: 'text', optional: true, bare: true, label: '' },
	rel: ['probability-calculator', 'random-data', 'password-generator', 'uuid-generator'],
	options: [
		{ id: 'dice', label: 'Dice notation (e.g. 3d6 or 2d20+5)', type: 'text', default: '3d6', placeholder: '3d6+2' },
		{ id: 'times', label: 'How many rolls', type: 'number', default: 5, min: 1, max: 50 }
	],
	run: async ({ options }) => {
		const m = String(options.dice || '1d6').trim().toLowerCase().match(/^(\d{1,3})d(\d{1,4})([+-]\d{1,4})?$/);
		if (!m) throw new Error('Use dice notation like 3d6 or 2d20+5.');
		const n = Math.max(1, Math.min(100, +m[1])), sides = Math.max(2, Math.min(1000, +m[2])), mod = m[3] ? +m[3] : 0;
		const times = Math.max(1, Math.min(50, Math.round(nf(options.times, 'times', 5))));
		const rnd = (upper: number) => { const a = new Uint32Array(1); crypto.getRandomValues(a); return Math.floor((a[0] / 4294967296) * upper) + 1; };
		const rows: string[] = []; const totals: number[] = [];
		for (let t = 0; t < times; t++) {
			const rolls = Array.from({ length: n }, () => rnd(sides));
			const sum = rolls.reduce((s, x) => s + x, 0) + mod;
			totals.push(sum);
			rows.push(`Roll ${t + 1}: [${rolls.join(', ')}]${mod ? ` ${mod > 0 ? '+' : '−'} ${Math.abs(mod)}` : ''} = ${sum}`);
		}
		const avg = totals.reduce((s, x) => s + x, 0) / totals.length;
		const expected = (n * (sides + 1)) / 2 + mod;
		rows.push('', `Expected average for ${n}d${sides}${mod ? (mod > 0 ? '+' : '') + mod : ''}: ${expected.toFixed(2)} · your average: ${avg.toFixed(2)}`);
		rows.push(`Range: ${n + mod} – ${n * sides + mod}`);
		return { text: rows.join('\n'), stats: [{ label: 'Notation', value: `${n}d${sides}${mod ? (mod > 0 ? '+' : '') + mod : ''}` }, { label: 'Best roll', value: String(Math.max(...totals)) }, { label: 'Average', value: avg.toFixed(1) }] };
	}
});

export const binaryTranslator = t2({
	slug: 'binary-translator', name: 'Binary & Text Translator', cat: 'converter',
	tag: 'Type text and see binary (and hex/octal) — or paste binary and read the text back.',
	kw: ['binary translator', 'text to binary', 'binary to text', 'binary decoder'],
	input: { mode: 'text', label: 'Text or binary (0s and 1s)', placeholder: 'Poke' },
	rel: ['binary-converter', 'text-to-hex', 'base64-encode', 'morsecode'],
	options: [
		{ id: 'mode', label: 'Direction', type: 'select', default: 'auto', options: [{ value: 'auto', label: 'Auto-detect' }, { value: 'toBinary', label: 'Text → binary' }, { value: 'toText', label: 'Binary → text' }] },
		{ id: 'bytes', label: 'Bits per character', type: 'select', default: '8', options: [{ value: '8', label: '8-bit (UTF-8 bytes)' }, { value: '7', label: '7-bit (ASCII)' }] }
	],
	run: async ({ text, options }) => {
		const s = text.trim();
		if (!s) throw new Error('Type some text or paste binary.');
		const looksBinary = /^[01\s]+$/.test(s) && s.replace(/\s/g, '').length >= 8 && s.replace(/\s/g, '').length % 4 === 0;
		const dir = options.mode === 'auto' ? (looksBinary ? 'toText' : 'toBinary') : String(options.mode);
		if (dir === 'toBinary') {
			const bits = options.bytes === '7' ? 7 : 8;
			const bytes = new TextEncoder().encode(s);
			const bin = [...bytes].map((b) => b.toString(2).padStart(8, '0')).join(' ');
			const hex = [...bytes].map((b) => b.toString(16).padStart(2, '0')).join(' ');
			const oct = [...bytes].map((b) => b.toString(8).padStart(3, '0')).join(' ');
			return { text: `Binary (8-bit):  ${bin}\nHex:    ${hex}\nOctal:  ${oct}\nDecimal: ${bytes.join(' ')}\n\n${s.length} characters · ${bytes.length} bytes${bits === 7 ? ' (7-bit ASCII view)' : ''}`, stats: [{ label: 'Characters', value: String(s.length) }, { label: 'Bytes', value: String(bytes.length) }, { label: 'Bits', value: String(bytes.length * 8) }] };
		}
		const clean = s.replace(/[^01]/g, '');
		const width = options.bytes === '7' ? 7 : 8;
		const words = s.trim().split(/\s+/);
		let bytes: number[] = [];
		if (words.every((w) => w.length === width)) bytes = words.map((w) => parseInt(w, 2));
		else { if (clean.length % width !== 0) throw new Error(`Binary length (${clean.length}) isn’t a multiple of ${width} bits.`); for (let i = 0; i < clean.length; i += width) bytes.push(parseInt(clean.slice(i, i + width), 2)); }
		let out: string;
		try { out = new TextDecoder().decode(new Uint8Array(bytes)); } catch { out = bytes.map((b) => String.fromCharCode(b)).join(''); }
		return { text: out, stats: [{ label: 'Characters', value: String(out.length) }, { label: 'Bytes', value: String(bytes.length) }, { label: 'Bits per char', value: String(width) }] };
	}
});

export const downloadTime = t2({
	slug: 'download-time-calculator', name: 'Download / Upload Time Calculator', cat: 'calculator',
	tag: 'How long will a file take on your connection? Pick the file size and speed.',
	kw: ['download time calculator', 'upload time calculator', 'how long to download', 'transfer time'],
	input: BARE2, rel: ['unit-converter', 'file-size-calculator', 'bytes-converter', 'currency-converter-live'],
	options: [
		{ id: 'size', label: 'File size', type: 'number', default: 2, min: 0.001, step: 0.001 },
		{ id: 'sizeUnit', label: 'Size unit', type: 'select', default: 'GB', options: ['GB', 'MB', 'TB', 'KB'].map((v) => ({ value: v, label: v })) },
		{ id: 'speed', label: 'Connection speed', type: 'number', default: 100, min: 0.01, step: 0.01 },
		{ id: 'speedUnit', label: 'Speed unit', type: 'select', default: 'Mbps', options: [{ value: 'Mbps', label: 'Mbps (megabits/sec — most ISPs)' }, { value: 'MBps', label: 'MB/s (megabytes/sec)' }] },
		{ id: 'overhead', label: 'Protocol overhead (%)', type: 'number', default: 7, min: 0, max: 50 }
	],
	run: async ({ options }) => {
		const size = nf(options.size, 'size', 2), speed = nf(options.speed, 'speed', 100);
		if (speed <= 0) throw new Error('Speed must be greater than 0.');
		const toBits: Record<string, number> = { KB: 8e3, MB: 8e6, GB: 8e9, TB: 8e12 };
		const totalBits = size * (toBits[String(options.sizeUnit)] ?? 8e9) * (1 + nf(options.overhead, 'overhead', 7) / 100);
		const bitsPerSec = options.speedUnit === 'MBps' ? speed * 8e6 : speed * 1e6;
		const secs = totalBits / bitsPerSec;
		const fmt = (s: number) => s < 60 ? `${s.toFixed(s < 10 ? 2 : 1)} seconds` : s < 3600 ? `${Math.floor(s / 60)} min ${Math.round(s % 60)} s` : s < 86400 ? `${Math.floor(s / 3600)} h ${Math.round((s % 3600) / 60)} min` : `${(s / 86400).toFixed(2)} days`;
		const rows: [string, string][] = [['File size', `${size} ${options.sizeUnit}`], ['Speed', `${speed} ${options.speedUnit}${options.speedUnit === 'Mbps' ? ` (= ${(speed / 8).toFixed(2)} MB/s)` : ''}`], ['Time', fmt(secs)], ['Exact', `${secs.toFixed(2)} seconds`], ['Incl. overhead', `${options.overhead}%`]];
		return { text: rows.map(([k, v]) => `${k.padEnd(16)} ${v}`).join('\n'), stats: [{ label: 'Time', value: fmt(secs) }, { label: 'Effective speed', value: options.speedUnit === 'Mbps' ? `${(speed / 8).toFixed(1)} MB/s` : `${speed} MB/s` }, { label: 'Size', value: `${size} ${options.sizeUnit}` }], note: 'ISP speeds are in megabits (Mbps) — divide by 8 for megabytes per second. Real speeds are usually ~80–90% of advertised, so Poke adds a 7% overhead by default.' };
	}
});

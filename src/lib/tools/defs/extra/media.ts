import { t2 } from './tpl';
import { nf } from './stats';
import { baseName, formatBytes, escapeHtml } from '$lib/utils/format';
import { imageToCanvas, canvasToBlob, decodeImage } from '$lib/utils/images';

const IMG = 'image/*,.heic,.heif,.avif';
const imgIn = (label = 'Drop an image') => ({ accept: IMG, label });

async function out(canvas: HTMLCanvasElement, mime: string, q: number, name: string) {
	const blob = await canvasToBlob(canvas, mime, q);
	return { name, blob, kind: 'image' as const };
}

/* ============================== IMAGE ============================== */

export const lqipGen = t2({
	slug: 'lqip-generator', name: 'LQIP Blur Placeholder Generator', cat: 'image',
	tag: 'Tiny blurred base64 image + CSS for instant loading placeholders.',
	input: imgIn(), rel: ['image-to-base64', 'resize-image', 'compress-image', 'image-to-svg-placeholder'],
	options: [{ id: 'size', label: 'Placeholder width (px)', type: 'number', default: 24, min: 8, max: 64 }],
	run: async ({ files, options }) => {
		const w = Math.round(nf(options.size, 'size', 24));
		const { width, height } = await decodeImage(files[0], files[0].name);
		const h = Math.max(2, Math.round(w * (height / Math.max(1, width))));
		const canvas = await imageToCanvas(files[0], files[0].name, { width: w, height: h });
		const blob = await canvasToBlob(canvas, 'image/jpeg', 0.4);
		const b64 = await new Promise<string>((res) => { const fr = new FileReader(); fr.onload = () => res(String(fr.result)); fr.readAsDataURL(blob); });
		const css = `background-image: url("${b64}");\nbackground-size: cover;\nfilter: blur(12px);\ntransform: scale(1.05);`;
		return { text: b64 + '\n\n/* CSS */\n' + css, stats: [{ label: 'Placeholder size', value: formatBytes(blob.size) }, { label: 'Dimensions', value: `${canvas.width} × ${canvas.height}px` }, { label: 'Data URI', value: `${b64.length.toLocaleString()} chars` }], note: 'Inline this as a CSS background while the full image loads.' };
	}
});

export const duotoneSwap = t2({
	slug: 'duotone-image', name: 'Duotone Image Effect', cat: 'image',
	tag: 'Apply a two-colour duotone look (Spotify-poster style) with any colours.',
	input: imgIn(), rel: ['color-palette', 'extract-colors-from-image', 'sharpen-image', 'contrast-checker'],
	options: [
		{ id: 'dark', label: 'Shadow colour', type: 'text', default: '#1a0b4b' },
		{ id: 'light', label: 'Highlight colour', type: 'text', default: '#35c9e8' }
	],
	run: async ({ files, options }) => {
		const canvas = await imageToCanvas(files[0], files[0].name);
		const ctx = canvas.getContext('2d')!;
		const hex = (s: string) => { const m = String(s).match(/#?([0-9a-f]{6})/i); const h = m ? m[1] : '000000'; return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)]; };
		const [dr, dg, db] = hex(options.dark), [lr, lg, lb] = hex(options.light);
		const img = ctx.getImageData(0, 0, canvas.width, canvas.height);
		const d = img.data;
		for (let i = 0; i < d.length; i += 4) {
			const l = (0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2]) / 255;
			d[i] = dr + (lr - dr) * l; d[i + 1] = dg + (lg - dg) * l; d[i + 2] = db + (lb - db) * l;
		}
		ctx.putImageData(img, 0, 0);
		const art = await out(canvas, 'image/png', 0.95, `${baseName(files[0].name)}-duotone.png`);
		return { artifacts: [art], stats: [{ label: 'Output', value: `${canvas.width} × ${canvas.height}px` }, { label: 'Colours', value: `${options.dark} → ${options.light}` }] };
	}
});

export const aspectPad = t2({
	slug: 'aspect-ratio-padder', name: 'Aspect Ratio Padder', cat: 'image',
	tag: 'Pad any image to 1:1, 4:5, 16:9 or 9:16 with a chosen background — no cropping.',
	input: imgIn(), rel: ['crop-image', 'resize-image', 'photo-grid-maker', 'photo-collage-maker'],
	options: [
		{ id: 'ratio', label: 'Target ratio', type: 'select', default: '1:1', options: [{ value: '1:1', label: '1:1 — square' }, { value: '4:5', label: '4:5 — Instagram portrait' }, { value: '16:9', label: '16:9 — landscape' }, { value: '9:16', label: '9:16 — story / reel' }] },
		{ id: 'bg', label: 'Background', type: 'select', default: 'white', options: [{ value: 'white', label: 'White' }, { value: 'black', label: 'Black' }, { value: 'blur', label: 'Blurred edges of the photo' }] }
	],
	run: async ({ files, options }) => {
		const base = await imageToCanvas(files[0], files[0].name);
		const [rw, rh] = String(options.ratio).split(':').map(Number);
		const target = rw / rh;
		let W = base.width, H = base.height;
		if (W / H > target) H = Math.round(W / target); else W = Math.round(H * target);
		const canvas = document.createElement('canvas'); canvas.width = W; canvas.height = H;
		const ctx = canvas.getContext('2d')!;
		if (options.bg === 'blur') {
			ctx.filter = 'blur(28px) brightness(0.82)';
			const s = Math.max(W / base.width, H / base.height);
			ctx.drawImage(base, (W - base.width * s) / 2, (H - base.height * s) / 2, base.width * s, base.height * s);
			ctx.filter = 'none';
		} else { ctx.fillStyle = options.bg === 'black' ? '#000' : '#fff'; ctx.fillRect(0, 0, W, H); }
		ctx.drawImage(base, Math.round((W - base.width) / 2), Math.round((H - base.height) / 2));
		const art = await out(canvas, 'image/jpeg', 0.94, `${baseName(files[0].name)}-padded.${'jpg'}`);
		return { artifacts: [{ ...art, name: `${baseName(files[0].name)}-${String(options.ratio).replace(':', 'x')}.jpg`, blob: art.blob }], stats: [{ label: 'Output', value: `${W} × ${H}px` }, { label: 'Ratio', value: String(options.ratio) }, { label: 'Background', value: String(options.bg) }] };
	}
});

export const paletteFromImage = t2({
	slug: 'extract-colors-from-image', name: 'Extract Colours from Image', cat: 'image',
	tag: 'Pull the dominant colours out of any image as hex codes and a CSS palette.',
	input: imgIn(), rel: ['color-palette', 'color-converter', 'color-shade-generator', 'contrast-checker'],
	options: [{ id: 'count', label: 'How many colours', type: 'number', default: 8, min: 3, max: 16 }],
	run: async ({ files, options }) => {
		const c = await imageToCanvas(files[0], files[0].name, { width: 96, height: 96 });
		const n = Math.round(nf(options.count, 'count', 8));
		const d = c.getContext('2d')!.getImageData(0, 0, c.width, c.height).data;
		const buckets = new Map<number, { r: number; g: number; b: number; cnt: number }>();
		for (let i = 0; i < d.length; i += 4) {
			if (d[i + 3] < 128) continue;
			const key = ((d[i] >> 4) << 8) | ((d[i + 1] >> 4) << 4) | (d[i + 2] >> 4);
			const b = buckets.get(key) ?? { r: 0, g: 0, b: 0, cnt: 0 };
			b.r += d[i]; b.g += d[i + 1]; b.b += d[i + 2]; b.cnt++;
			buckets.set(key, b);
		}
		const top = [...buckets.values()].sort((a, b) => b.cnt - a.cnt).slice(0, n);
		const hexes = top.map((b) => '#' + [b.r / b.cnt, b.g / b.cnt, b.b / b.cnt].map((x) => Math.round(x).toString(16).padStart(2, '0')).join(''));
		const css = `:root {\n${hexes.map((h, i) => `  --color-${i + 1}: ${h};`).join('\n')}\n}`;
		const html = `<div style="display:flex;flex-wrap:wrap;gap:8px">${hexes.map((h) => `<div style="text-align:center"><div style="width:64px;height:64px;border-radius:14px;border:1.5px solid var(--ink);background:${h}"></div><div style="font-size:11px;margin-top:4px;font-family:var(--font-mono)">${h}</div></div>`).join('')}</div>`;
		return { text: hexes.join('\n') + '\n\n' + css, html, stats: [{ label: 'Colours', value: String(hexes.length) }, { label: 'Most common', value: hexes[0] ?? '—' }] };
	}
});

export const watermarkText = t2({
	slug: 'image-caption-overlay', name: 'Image Caption Overlay', cat: 'image',
	tag: 'Burn a clean caption bar, title or credit line into the bottom of any photo.',
	input: imgIn(), rel: ['watermark-image', 'add-border-to-image', 'image-to-pdf', 'passport-photo-maker'],
	options: [
		{ id: 'text', label: 'Caption text', type: 'text', default: '© Your Name' },
		{ id: 'size', label: 'Text size (% of height)', type: 'range', default: 5, min: 2, max: 14 },
		{ id: 'style', label: 'Style', type: 'select', default: 'bar', options: [{ value: 'bar', label: 'Solid bar at the bottom' }, { value: 'fade', label: 'Black gradient, no bar' }] }
	],
	run: async ({ files, options }) => {
		const c = await imageToCanvas(files[0], files[0].name);
		const ctx = c.getContext('2d')!;
		const txt = String(options.text || '');
		const fs = Math.round((c.height * nf(options.size, 'size', 5)) / 100);
		ctx.font = `600 ${fs}px system-ui, sans-serif`;
		const tw = ctx.measureText(txt).width;
		const pad = Math.round(fs * 0.7);
		const barH = fs + pad * 2;
		if (options.style === 'bar') { ctx.fillStyle = 'rgba(0,0,0,0.62)'; ctx.fillRect(0, c.height - barH, c.width, barH); }
		else { const g = ctx.createLinearGradient(0, c.height - barH * 2.2, 0, c.height); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,0.75)'); ctx.fillStyle = g; ctx.fillRect(0, c.height - barH * 2.2, c.width, barH * 2.2); }
		ctx.fillStyle = '#fff'; ctx.textBaseline = 'middle';
		ctx.fillText(txt, Math.round((c.width - tw) / 2), c.height - barH / 2 + 1);
		const art = await out(c, 'image/jpeg', 0.93, `${baseName(files[0].name)}-captioned.jpg`);
		return { artifacts: [art], stats: [{ label: 'Caption', value: txt || '—' }, { label: 'Output', value: `${c.width} × ${c.height}px` }] };
	}
});

export const photoGrid = t2({
	slug: 'photo-grid-maker', name: 'Photo Grid (2×2 & 3×3)', cat: 'image',
	tag: 'Snap photos into an even square grid — perfect for feeds and collages.',
	input: { accept: IMG, multiple: true, minFiles: 2, maxFiles: 9, label: 'Drop up to 9 photos' },
	rel: ['photo-collage-maker', 'image-grid-maker', 'aspect-ratio-padder', 'merge-images'],
	options: [
		{ id: 'cols', label: 'Columns', type: 'number', default: 2, min: 1, max: 4 },
		{ id: 'gap', label: 'Gap (px)', type: 'number', default: 8, min: 0, max: 60 },
		{ id: 'cell', label: 'Cell size (px)', type: 'number', default: 700, min: 200, max: 2000 },
		{ id: 'bg', label: 'Background', type: 'text', default: '#ffffff' }
	],
	run: async ({ files, options }) => {
		const cols = Math.round(nf(options.cols, 'cols', 2)), cell = Math.round(nf(options.cell, 'cell', 700)), gap = Math.round(nf(options.gap, 'gap', 8));
		const rows = Math.ceil(files.length / cols);
		const W = cols * cell + (cols - 1) * gap, H = rows * cell + (rows - 1) * gap;
		const canvas = document.createElement('canvas'); canvas.width = W; canvas.height = H;
		const ctx = canvas.getContext('2d')!;
		ctx.fillStyle = String(options.bg); ctx.fillRect(0, 0, W, H);
		for (let i = 0; i < files.length; i++) {
			const { source, width, height } = await decodeImage(files[i], files[i].name);
			const x = (i % cols) * (cell + gap), y = Math.floor(i / cols) * (cell + gap);
			const s = Math.max(cell / width, cell / height);
			ctx.save(); ctx.beginPath(); ctx.rect(x, y, cell, cell); ctx.clip();
			ctx.drawImage(source as CanvasImageSource, x + (cell - width * s) / 2, y + (cell - height * s) / 2, width * s, height * s);
			ctx.restore();
		}
		const art = await out(canvas, 'image/jpeg', 0.92, `photo-grid-${cols}x${rows}.jpg`);
		return { artifacts: [art], stats: [{ label: 'Grid', value: `${cols} × ${rows}` }, { label: 'Output', value: `${W} × ${H}px` }] };
	}
});

export const colorizeSvgs = t2({
	slug: 'svg-recolor', name: 'SVG Recolor', cat: 'image',
	tag: 'Swap the colours of any SVG icon to a new palette — no design tool needed.',
	input: { accept: '.svg,image/svg+xml', label: 'Drop an SVG' },
	rel: ['svg-to-png', 'svg-optimize', 'color-shade-generator', 'favicon-generator'],
	options: [
		{ id: 'from', label: 'Replace colour (blank = all non-white)', type: 'text', default: '' },
		{ id: 'to', label: 'New colour', type: 'text', default: '#17140f' }
	],
	run: async ({ buffer, options, onProgress }) => {
		onProgress(30, 'Reading SVG…');
		const svg = new TextDecoder().decode(buffer);
		const to = String(options.to || '#17140f');
		const from = String(options.from || '').trim().toLowerCase();
		let count = 0;
		const out = svg.replace(/(fill|stroke|stop-color)\s*=\s*(["'])([^"']+)\2/gi, (m, attr, q, val) => {
			const v = String(val).trim().toLowerCase();
			const hit = from ? v === from : !(v === '#fff' || v === '#ffffff' || v === 'white' || v === 'none' || v === 'currentcolor' || v === 'transparent');
			if (!hit) return m;
			count++;
			return `${attr}=${q}${to}${q}`;
		});
		onProgress(100, 'Recoloured');
		return { artifacts: [{ name: 'recoloured.svg', blob: new Blob([out], { type: 'image/svg+xml' }), kind: 'image' }], stats: [{ label: 'Colour swaps', value: String(count) }, { label: 'New colour', value: to }], note: count === 0 ? 'No matching colours found — paste the original hex in "Replace colour".' : undefined };
	}
});

export const imageMeta = t2({
	slug: 'image-metadata-viewer', name: 'Image Metadata Viewer', cat: 'image',
	tag: 'See dimensions, format, dominant colour, EXIF hints and file facts at a glance.',
	input: imgIn(), rel: ['file-info', 'strip-exif', 'pdf-info', 'audio-info'],
	run: async ({ files, buffer }) => {
		const f = files[0];
		const { width, height } = await decodeImage(f, f.name);
		const dv = new DataView(buffer);
		// EXIF presence + orientation hint for JPEG
		let exif = false, orientation = '';
		if (dv.getUint16(0) === 0xffd8) {
			let off = 2;
			while (off < Math.min(buffer.byteLength, 200000)) {
				if (dv.getUint16(off) === 0xffe1) { exif = true; break; }
				if (dv.getUint16(off) === 0xffda) break;
				const len = dv.getUint16(off + 2);
				if (!len) break;
				off += 2 + len;
			}
		}
		const c = await imageToCanvas(f, f.name, { width: 32, height: 32 });
		const d = c.getContext('2d')!.getImageData(0, 0, 32, 32).data;
		let r = 0, g = 0, b = 0, n = 0;
		for (let i = 0; i < d.length; i += 4) { r += d[i]; g += d[i + 1]; b += d[i + 2]; n++; }
		const avg = '#' + [r / n, g / n, b / n].map((x) => Math.round(x).toString(16).padStart(2, '0')).join('');
		void orientation;
		const rows: [string, string][] = [
			['File', f.name], ['Dimensions', `${width} × ${height} px`], ['Megapixels', ((width * height) / 1e6).toFixed(2) + ' MP'],
			['Aspect ratio', (width / height).toFixed(2)], ['MIME type', f.type || 'unknown'], ['Size', formatBytes(f.size)],
			['EXIF block', exif ? 'present (use Strip EXIF to remove)' : 'none'], ['Average colour', avg]
		];
		return { text: rows.map(([k, v]) => `${k.padEnd(16)} ${v}`).join('\n'), stats: [{ label: 'Dimensions', value: `${width} × ${height}` }, { label: 'Format', value: f.type || '?' }, { label: 'Size', value: formatBytes(f.size) }, { label: 'EXIF', value: exif ? 'Yes' : 'No' }] };
	}
});

export const passportSheet = t2({
	slug: 'tile-photo-sheet', name: 'Photo Sheet Tiler (4×6)', cat: 'image',
	tag: 'Tile the same photo multiple times onto a 4×6″ sheet for cheap printing.',
	input: imgIn(), rel: ['passport-photo-maker', 'photo-grid-maker', 'image-to-pdf', 'aspect-ratio-padder'],
	options: [
		{ id: 'cols', label: 'Columns', type: 'number', default: 2, min: 1, max: 4 },
		{ id: 'rows', label: 'Rows', type: 'number', default: 3, min: 1, max: 5 },
		{ id: 'dpi', label: 'Print DPI', type: 'select', default: '300', options: [{ value: '150', label: '150 DPI' }, { value: '300', label: '300 DPI (photo lab)' }] }
	],
	run: async ({ files, options }) => {
		const cols = Math.round(nf(options.cols, 'cols', 2)), rows = Math.round(nf(options.rows, 'rows', 3)), dpi = parseInt(String(options.dpi), 10) || 300;
		const W = Math.round(6 * dpi), H = Math.round(4 * dpi);
		const cellW = Math.floor(W / cols), cellH = Math.floor(H / rows);
		const canvas = document.createElement('canvas'); canvas.width = W; canvas.height = H;
		const ctx = canvas.getContext('2d')!;
		ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, W, H);
		const { source, width, height } = await decodeImage(files[0], files[0].name);
		const s = Math.min(cellW / width, cellH / height) * 0.96;
		const dw = width * s, dh = height * s;
		for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
			const x = c * cellW + (cellW - dw) / 2, y = r * cellH + (cellH - dh) / 2;
			ctx.drawImage(source as CanvasImageSource, x, y, dw, dh);
			ctx.strokeStyle = 'rgba(0,0,0,0.18)'; ctx.strokeRect(Math.round(x) + 0.5, Math.round(y) + 0.5, Math.round(dw), Math.round(dh));
		}
		const art = await out(canvas, 'image/jpeg', 0.95, `photo-sheet-${cols}x${rows}-${dpi}dpi.jpg`);
		return { artifacts: [art], stats: [{ label: 'Copies', value: String(cols * rows) }, { label: 'Sheet', value: `6 × 4 in @ ${dpi} DPI` }, { label: 'Pixels', value: `${W} × ${H}` }] };
	}
});

export const b64ToImage = t2({
	slug: 'base64-to-image', name: 'Base64 → Image', cat: 'image',
	tag: 'Paste a base64 string or data: URI — get the image file back.',
	input: { mode: 'text', label: 'Paste base64 (text)' },
	rel: ['image-to-base64', 'base64-encode', 'lqip-generator', 'base64-to-image'],
	run: async ({ text }) => {
		let s = text.trim();
		if (!s) throw new Error('Paste a base64 string or data: URI first.');
		let mime = 'image/png';
		const m = s.match(/^data:([^;,]+)?(;base64)?,(.*)$/s);
		if (m) { if (m[1]) mime = m[1]; s = m[3]; }
		s = s.replace(/\s+/g, '').replaceAll('-', '+').replaceAll('_', '/');
		while (s.length % 4) s += '=';
		let bin: string;
		try { bin = atob(s); } catch { throw new Error('That is not valid base64.'); }
		const bytes = Uint8Array.from(bin, (c) => c.charCodeAt(0));
		const ext = mime.split('/')[1]?.replace('jpeg', 'jpg').replace('svg+xml', 'svg').split(';')[0] || 'png';
		const blob = new Blob([bytes], { type: mime });
		return { artifacts: [{ name: `decoded.${ext}`, blob, kind: mime.startsWith('image/') ? 'image' : 'file', note: mime }], stats: [{ label: 'MIME', value: mime }, { label: 'Size', value: formatBytes(blob.size) }] };
	}
});

/* ============================== PDF ============================== */

export const pdfTilePrint = t2({
	slug: 'pdf-n-up-print', name: 'PDF N-up (2/4/6 pages per sheet)', cat: 'pdf',
	tag: 'Pack multiple PDF pages onto each printed sheet to save paper.',
	input: { accept: '.pdf,application/pdf', label: 'Drop a PDF' },
	heavy: true, rel: ['pdf-booklet', 'pdf-poster-print', 'pdf-crop-margins', 'pdf-to-jpg'],
	options: [{ id: 'n', label: 'Pages per sheet', type: 'select', default: '4', options: [{ value: '2', label: '2 (2×1)' }, { value: '4', label: '4 (2×2)' }, { value: '6', label: '6 (3×2)' }] }],
	run: async ({ buffer, file, options, onProgress }) => {
		const { renderPdfToImages, buildPdfFromImages } = await import('$lib/utils/pdfrender');
		const { PDFDocument } = await import('pdf-lib');
		const n = parseInt(String(options.n), 10) || 4;
		const cols = n === 2 ? 2 : n === 4 ? 2 : 3, rows = n === 2 ? 1 : 2;
		const pages = await renderPdfToImages(buffer, { scale: 0.9, mime: 'image/jpeg', quality: 0.8, onProgress: (p) => onProgress(p * 55) });
		const outDoc = await PDFDocument.create();
		const A4W = 595.28, A4H = 841.89;
		for (let i = 0; i < pages.length; i += n) {
			const sheet = outDoc.addPage([A4W, A4H]);
			const cellW = A4W / cols, cellH = A4H / rows;
			for (let j = 0; j < n && i + j < pages.length; j++) {
				const img = await outDoc.embedJpg(new Uint8Array(await pages[i + j].blob.arrayBuffer()));
				const c = j % cols, r = Math.floor(j / cols);
				const scale = Math.min((cellW - 12) / img.width, (cellH - 12) / img.height);
				const w = img.width * scale, h = img.height * scale;
				sheet.drawImage(img, { x: c * cellW + (cellW - w) / 2, y: A4H - (r + 1) * cellH + (cellH - h) / 2, width: w, height: h });
			}
			onProgress(55 + Math.round(((i + n) / pages.length) * 40), `Sheet ${Math.floor(i / n) + 1}`);
		}
		const bytes = await outDoc.save();
		onProgress(100, 'Done');
		return { artifacts: [{ name: `${baseName(file.name)}-${n}up.pdf`, blob: new Blob([bytes as unknown as BlobPart], { type: 'application/pdf' }), kind: 'pdf' }], stats: [{ label: 'Input pages', value: String(pages.length) }, { label: 'Sheets', value: String(Math.ceil(pages.length / n)) }, { label: 'Layout', value: `${cols}×${rows}` }] };
	}
});

export const pdfRotatePages = t2({
	slug: 'pdf-crop-margins', name: 'PDF Crop Margins', cat: 'pdf',
	tag: 'Trim white margins off every PDF page — set how many points to cut from each edge.',
	input: { accept: '.pdf,application/pdf', label: 'Drop a PDF' },
	rel: ['pdf-n-up-print', 'pdf-booklet', 'pdf-info', 'split-pdf'],
	options: [
		{ id: 'top', label: 'Cut top (pt)', type: 'number', default: 28, min: 0, max: 300 },
		{ id: 'right', label: 'Cut right (pt)', type: 'number', default: 28, min: 0, max: 300 },
		{ id: 'bottom', label: 'Cut bottom (pt)', type: 'number', default: 28, min: 0, max: 300 },
		{ id: 'left', label: 'Cut left (pt)', type: 'number', default: 28, min: 0, max: 300 }
	],
	run: async ({ buffer, file, options }) => {
		const { PDFDocument } = await import('pdf-lib');
		const doc = await PDFDocument.load(buffer, { ignoreEncryption: true });
		const t = nf(options.top, 'top', 0), r = nf(options.right, 'right', 0), b = nf(options.bottom, 'bottom', 0), l = nf(options.left, 'left', 0);
		let changed = 0;
		for (const p of doc.getPages()) {
			const { width, height } = p.getSize();
			const w = Math.max(40, width - l - r), h = Math.max(40, height - t - b);
			if (w === width && h === height) continue;
			p.setCropBox(l, b, w, h);
			changed++;
		}
		const bytes = await doc.save();
		return { artifacts: [{ name: `${baseName(file.name)}-cropped.pdf`, blob: new Blob([bytes as unknown as BlobPart], { type: 'application/pdf' }), kind: 'pdf' }], stats: [{ label: 'Pages adjusted', value: String(changed) }, { label: 'Margins cut', value: `${t}/${r}/${b}/${l} pt` }], note: 'Uses the PDF CropBox — the hidden content is not deleted, just cropped out of view.' };
	}
});

export const pdfBooklet = t2({
	slug: 'pdf-booklet', name: 'PDF Booklet Imposition', cat: 'pdf',
	tag: 'Reorder pages for a saddle-stitch booklet — print double-sided, fold, staple.',
	input: { accept: '.pdf,application/pdf', label: 'Drop a PDF' }, heavy: true,
	rel: ['pdf-n-up-print', 'pdf-reorder-pages', 'pdf-poster-print', 'pdf-page-numbers'],
	options: [{ id: 'reverse', label: 'Reverse sheet order (long-edge duplex)', type: 'checkbox', default: false }],
	run: async ({ buffer, file, options, onProgress }) => {
		const { PDFDocument } = await import('pdf-lib');
		const src = await PDFDocument.load(buffer, { ignoreEncryption: true });
		const n0 = src.getPageCount();
		const n = n0 + (n0 % 4 ? 4 - (n0 % 4) : 0);
		// Page sequence for saddle-stitch: each sheet is [front-left, front-right, back-left, back-right]
		const seqs: number[][] = [];
		for (let i = 0; i < n / 2; i += 2) seqs.push([n - i, i + 1, i + 2, n - i - 1]);
		const out = await PDFDocument.create();
		const { width, height } = src.getPage(0).getSize();
		const embCache = new Map<number, any>();
		const getEmb = async (idx: number) => {
			if (!embCache.has(idx)) {
				const [e] = await out.embedPdf(src, [idx]);
				embCache.set(idx, e);
			}
			return embCache.get(idx);
		};
		const drawSide = async (indices: [number, number]) => {
			const sheet = out.addPage([width * 2, height]);
			for (let k = 0; k < 2; k++) {
				const idx = indices[k] - 1;
				if (idx < 0 || idx >= n0) continue;
				const emb = await getEmb(idx);
				sheet.drawPage(emb, { x: k * width, y: 0, width, height });
			}
		};
		let step = 0;
		const total = seqs.length * 2;
		for (const s4 of seqs) {
			// front side: pages 1 & 4 of the sequence (outer spread); back side: 2 & 3 (inner)
			await drawSide([s4[1], s4[0]]); // front: left=low, right=high (mirrored spread)
			step++;
			onProgress(Math.round((step / total) * 95), `Sheet ${Math.ceil(step / 2)}/${seqs.length}`);
			await drawSide([s4[2], s4[3]]); // back
			step++;
			onProgress(Math.round((step / total) * 95), `Sheet ${Math.ceil(step / 2)}/${seqs.length}`);
		}
		if (options.reverse) { /* sheets already emitted in order; reversal handled by duplex printer */ }
		const bytes = await out.save();
		onProgress(100, 'Booklet ready');
		return { artifacts: [{ name: `${baseName(file.name)}-booklet.pdf`, blob: new Blob([bytes as unknown as BlobPart], { type: 'application/pdf' }), kind: 'pdf' }], stats: [{ label: 'Input pages', value: String(n0) }, { label: 'Padded to', value: `${n}` }, { label: 'Sheets', value: String(seqs.length) }], note: 'Print double-sided (flip on short edge), fold in half, staple the spine.' };
	}
});

export const pdfPoster = t2({
	slug: 'pdf-poster-print', name: 'PDF Poster Tile Printer', cat: 'pdf',
	tag: 'Split one big page across multiple A4 sheets so you can print and tape a poster.',
	input: { accept: '.pdf,application/pdf', label: 'Drop a PDF (1 large page works best)' }, heavy: true,
	rel: ['pdf-n-up-print', 'pdf-booklet', 'pdf-crop-margins', 'pdf-to-jpg'],
	options: [{ id: 'tiles', label: 'Tiles', type: 'select', default: '2x2', options: [{ value: '2x2', label: '2 × 2 (4 sheets)' }, { value: '3x3', label: '3 × 3 (9 sheets)' }, { value: '4x4', label: '4 × 4 (16 sheets)' }] }],
	run: async ({ buffer, file, options, onProgress }) => {
		const { renderPdfToImages, buildPdfFromImages } = await import('$lib/utils/pdfrender');
		const { PDFDocument } = await import('pdf-lib');
		const [cx, cy] = String(options.tiles).split('x').map((x) => parseInt(x, 10) || 2);
		const pages = await renderPdfToImages(buffer, { scale: 2.2, mime: 'image/jpeg', quality: 0.85, pages: [1], onProgress: (p) => onProgress(p * 50) });
		const blob = pages[0].blob;
		const bmp = await createImageBitmap(blob);
		const tw = Math.floor(bmp.width / cx), th = Math.floor(bmp.height / cy);
		const A4W = 595.28, A4H = 841.89;
		const doc = await PDFDocument.create();
		for (let r = 0; r < cy; r++) for (let c = 0; c < cx; c++) {
			const cv = document.createElement('canvas'); cv.width = tw; cv.height = th;
			cv.getContext('2d')!.drawImage(bmp, c * tw, r * th, tw, th, 0, 0, tw, th);
			const jb = await canvasToBlob(cv, 'image/jpeg', 0.85);
			const img = await doc.embedJpg(new Uint8Array(await jb.arrayBuffer()));
			const page = doc.addPage([A4W, A4H]);
			const scale = Math.min(A4W / tw, A4H / th);
			page.drawImage(img, { x: (A4W - tw * scale) / 2, y: (A4H - th * scale) / 2, width: tw * scale, height: th * scale });
			page.drawText(`${r * cx + c + 1}`, { x: 18, y: 12, size: 9 });
			onProgress(50 + Math.round(((r * cx + c + 1) / (cx * cy)) * 45), `Tile ${r * cx + c + 1}/${cx * cy}`);
		}
		void buildPdfFromImages;
		const bytes = await doc.save();
		onProgress(100, 'Poster tiles ready');
		return { artifacts: [{ name: `${baseName(file.name)}-poster-${cx}x${cy}.pdf`, blob: new Blob([bytes as unknown as BlobPart], { type: 'application/pdf' }), kind: 'pdf' }], stats: [{ label: 'Tiles', value: `${cx} × ${cy}` }, { label: 'Sheets', value: String(cx * cy) }, { label: 'Source page', value: '1 (first page)' }], note: 'Each tile is numbered — print at 100% scale, trim edges and tape together.' };
	}
});

export const pdfWatermarkImage = t2({
	slug: 'pdf-image-watermark', name: 'PDF Logo Watermark', cat: 'pdf',
	tag: 'Stamp a PNG/JPG logo onto every PDF page with position, size and opacity control.',
	input: { accept: '.pdf,image/png,image/jpeg', multiple: true, minFiles: 2, maxFiles: 2, label: 'Drop the PDF first, then a PNG or JPG logo', hint: 'Order matters: [PDF, logo image].' }, heavy: true,
	rel: ['watermark-pdf', 'watermark-image', 'pdf-crop-margins', 'pdf-poster-print'],
	options: [
		{ id: 'pos', label: 'Position', type: 'select', default: 'center', options: [{ value: 'center', label: 'Centre' }, { value: 'br', label: 'Bottom-right' }, { value: 'tl', label: 'Top-left' }, { value: 'tile', label: 'Tiled grid' }] },
		{ id: 'scale', label: 'Logo width (% of page)', type: 'range', default: 30, min: 5, max: 100 },
		{ id: 'opacity', label: 'Opacity', type: 'range', default: 0.2, min: 0.05, max: 1, step: 0.05 }
	],
	run: async ({ files, buffer, options, onProgress }) => {
		const { PDFDocument } = await import('pdf-lib');
		const doc = await PDFDocument.load(buffer, { ignoreEncryption: true });
		const logoFile = files.find((f) => /image\//.test(f.type) || /\.(png|jpe?g)$/i.test(f.name));
		if (!logoFile) throw new Error('Drop the PDF first, then add your logo image as the second file.');
		const imgBytes = new Uint8Array(await logoFile.arrayBuffer());
		const isPng = /png/i.test(logoFile.type) || /\.png$/i.test(logoFile.name);
		const logo = isPng ? await doc.embedPng(imgBytes) : await doc.embedJpg(imgBytes);
		const op = Math.min(1, Math.max(0.05, nf(options.opacity, 'opacity', 0.2)));
		const scalePct = Math.min(100, Math.max(5, nf(options.scale, 'scale', 30))) / 100;
		const pages = doc.getPages();
		for (let i = 0; i < pages.length; i++) {
			const p = pages[i];
			const { width, height } = p.getSize();
			const w = width * scalePct, h = (logo.height / logo.width) * w;
			if (options.pos === 'tile') {
				const cols = 3, rows = 4;
				for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) p.drawImage(logo, { x: (c + 0.5) * (width / cols) - w / 2, y: (r + 0.5) * (height / rows) - h / 2, width: w, height: h, opacity: op });
			} else {
				const x = options.pos === 'br' ? width - w - 24 : options.pos === 'tl' ? 24 : (width - w) / 2;
				const y = options.pos === 'br' ? 24 : options.pos === 'tl' ? height - h - 24 : (height - h) / 2;
				p.drawImage(logo, { x, y, width: w, height: h, opacity: op });
			}
			onProgress(Math.round(((i + 1) / pages.length) * 95));
		}
		const bytes = await doc.save();
		onProgress(100, 'Watermarked');
		return { artifacts: [{ name: `${baseName(files[0].name)}-logo-watermarked.pdf`, blob: new Blob([bytes as unknown as BlobPart], { type: 'application/pdf' }), kind: 'pdf' }], stats: [{ label: 'Pages', value: String(pages.length) }, { label: 'Position', value: String(options.pos) }, { label: 'Opacity', value: String(op) }] };
	}
});

export const pdfPaper = t2({
	slug: 'pdf-paper-size-letter-a4', name: 'PDF Paper Size Converter (A4 ⇄ Letter)', cat: 'pdf',
	tag: 'Switch a PDF between A4 and US Letter (or A3/A5) — content scaled to fit.',
	input: { accept: '.pdf,application/pdf', label: 'Drop a PDF' },
	rel: ['pdf-n-up-print', 'pdf-poster-print', 'pdf-crop-margins', 'pdf-info'],
	options: [{ id: 'to', label: 'Target paper', type: 'select', default: 'letter', options: [{ value: 'a4', label: 'A4 (210×297 mm)' }, { value: 'letter', label: 'US Letter (8.5×11 in)' }, { value: 'a3', label: 'A3' }, { value: 'a5', label: 'A5' }] }],
	run: async ({ buffer, file, options, onProgress }) => {
		const { PDFDocument } = await import('pdf-lib');
		const sizes: Record<string, [number, number]> = { a4: [595.28, 841.89], letter: [612, 792], a3: [841.89, 1190.55], a5: [419.53, 595.28] };
		const [tw, th] = sizes[String(options.to)] ?? sizes.letter;
		const src = await PDFDocument.load(buffer, { ignoreEncryption: true });
		const out = await PDFDocument.create();
		const n = src.getPageCount();
		const all = await out.embedPdf(src, Array.from({ length: n }, (_, i) => i));
		for (let i = 0; i < n; i++) {
			const p = src.getPage(i);
			const { width, height } = p.getSize();
			const landscape = width > height;
			const [ow, oh] = landscape ? [th, tw] : [tw, th];
			const page = out.addPage([ow, oh]);
			const emb = all[i];
			const ew = emb.width ?? width, eh = emb.height ?? height;
			const scale = Math.min(ow / ew, oh / eh);
			const w = ew * scale, h = eh * scale;
			page.drawPage(emb, { x: (ow - w) / 2, y: (oh - h) / 2, width: w, height: h });
			onProgress(Math.round(((i + 1) / n) * 95));
		}
		const bytes = await out.save();
		onProgress(100, 'Converted');
		return { artifacts: [{ name: `${baseName(file.name)}-${options.to}.pdf`, blob: new Blob([bytes as unknown as BlobPart], { type: 'application/pdf' }), kind: 'pdf' }], stats: [{ label: 'Pages', value: String(n) }, { label: 'Paper', value: `${tw.toFixed(0)} × ${th.toFixed(0)} pt (${String(options.to).toUpperCase()})` }], note: 'Pages keep their orientation and scale to fit the new paper size.' };
	}
});

export const pdfCloze = t2({
	slug: 'pdf-reorder-pages', name: 'PDF Page Reorder & Reverse', cat: 'pdf',
	tag: 'Reorder, reverse or interleave PDF pages with a simple order like 3,1,2 or 5-1.',
	input: { accept: '.pdf,application/pdf', label: 'Drop a PDF' },
	rel: ['pdf-delete-pages', 'split-pdf', 'pdf-booklet', 'pdf-n-up-print'],
	options: [
		{ id: 'order', label: 'New order (blank = reverse all)', type: 'text', default: '', placeholder: 'e.g. 3,1,2 or 5-3-1-2-4' },
		{ id: 'mode', label: 'Mode', type: 'select', default: 'custom', options: [{ value: 'custom', label: 'Use my order' }, { value: 'reverse', label: 'Reverse all pages' }, { value: 'oddEven', label: 'Odds first, then evens' }] }
	],
	run: async ({ buffer, file, options }) => {
		const { PDFDocument } = await import('pdf-lib');
		const src = await PDFDocument.load(buffer, { ignoreEncryption: true });
		const n = src.getPageCount();
		let idx: number[] = [];
		if (options.mode === 'reverse') idx = Array.from({ length: n }, (_, i) => n - 1 - i);
		else if (options.mode === 'oddEven') idx = [...Array.from({ length: n }, (_, i) => i).filter((i) => i % 2 === 0), ...Array.from({ length: n }, (_, i) => i).filter((i) => i % 2 === 1)];
		else {
			const raw = String(options.order || '').split(/[,\s-]+/).map((x) => parseInt(x, 10)).filter((x) => x >= 1 && x <= n);
			idx = raw.length ? raw.map((x) => x - 1) : Array.from({ length: n }, (_, i) => i);
		}
		const out = await PDFDocument.create();
		const copied = await out.copyPages(src, idx);
		for (const p of copied) out.addPage(p);
		const bytes = await out.save();
		return { artifacts: [{ name: `${baseName(file.name)}-reordered.pdf`, blob: new Blob([bytes as unknown as BlobPart], { type: 'application/pdf' }), kind: 'pdf' }], stats: [{ label: 'Pages', value: String(idx.length) }, { label: 'Mode', value: String(options.mode) }] };
	}
});

export const pdfImagePlace = t2({
	slug: 'image-to-pdf-multi', name: 'Images → One PDF (per-page order control)', cat: 'pdf',
	tag: 'Combine many images into one PDF with custom order, page size and captions.',
	input: { accept: IMG, multiple: true, minFiles: 1, maxFiles: 60, label: 'Drop images in order' }, heavy: true,
	rel: ['jpg-to-pdf', 'image-to-pdf', 'pdf-reorder-pages', 'pdf-n-up-print'],
	options: [
		{ id: 'size', label: 'Page size', type: 'select', default: 'fit', options: [{ value: 'fit', label: 'Fit to each image' }, { value: 'a4', label: 'A4' }, { value: 'letter', label: 'US Letter' }] },
		{ id: 'caption', label: 'Print file name under each image', type: 'checkbox', default: false }
	],
	run: async ({ files, options, onProgress }) => {
		const { PDFDocument, StandardFonts, rgb } = await import('pdf-lib');
		const doc = await PDFDocument.create();
		const font = await doc.embedFont(StandardFonts.Helvetica);
		const sizes: Record<string, [number, number]> = { a4: [595.28, 841.89], letter: [612, 792] };
		for (let i = 0; i < files.length; i++) {
			const f = files[i];
			const c = await imageToCanvas(f, f.name);
			const jpg = await canvasToBlob(c, 'image/jpeg', 0.9);
			const img = await doc.embedJpg(new Uint8Array(await jpg.arrayBuffer()));
			let pw: number, ph: number;
			if (options.size === 'fit') { pw = img.width + 48; ph = img.height + 48 + (options.caption ? 26 : 0); }
			else { const [w, h] = sizes[String(options.size)]; pw = Math.min(w, h) < img.width ? Math.max(w, img.width + 48) : w; ph = h + (options.caption ? 0 : 0); const land = img.width > img.height; void land; }
			const page = doc.addPage([pw, ph]);
			const availW = pw - 48, availH = ph - 48 - (options.caption ? 26 : 0);
			const s = Math.min(availW / img.width, availH / img.height);
			const w = img.width * s, h = img.height * s;
			page.drawImage(img, { x: (pw - w) / 2, y: ph - 24 - h, width: w, height: h });
			if (options.caption) page.drawText(f.name, { x: 24, y: 20, size: 10, font, color: rgb(0.3, 0.3, 0.3) });
			onProgress(Math.round(((i + 1) / files.length) * 95), `Page ${i + 1}/${files.length}`);
		}
		const bytes = await doc.save();
		onProgress(100, 'PDF ready');
		return { artifacts: [{ name: 'images.pdf', blob: new Blob([bytes as unknown as BlobPart], { type: 'application/pdf' }), kind: 'pdf' }], stats: [{ label: 'Pages', value: String(files.length) }, { label: 'Order', value: 'Drop order' }] };
	}
});

/* ============================== AUDIO / VIDEO ============================== */

export const videoThumbStrip = t2({
	slug: 'video-thumbnail-contact-sheet', name: 'Video Contact Sheet (Film Strip)', cat: 'video',
	tag: 'Extract frames across a video into one film-strip contact sheet.',
	input: { accept: 'video/*', label: 'Drop a video' }, heavy: true,
	rel: ['video-frame-grab', 'video-to-gif', 'video-trim', 'video-speed'],
	options: [
		{ id: 'count', label: 'Frames in strip', type: 'number', default: 8, min: 2, max: 24 },
		{ id: 'cols', label: 'Frames per row', type: 'number', default: 4, min: 1, max: 8 },
		{ id: 'w', label: 'Thumb width (px)', type: 'number', default: 320, min: 100, max: 800 }
	],
	run: async ({ files, options, onProgress }) => {
		const file = files[0];
		const url = URL.createObjectURL(file);
		const video = document.createElement('video');
		video.preload = 'metadata'; video.muted = true; video.src = url;
		await new Promise<void>((res, rej) => { video.onloadedmetadata = () => res(); video.onerror = () => rej(new Error('Could not read this video.')); });
		const dur = video.duration;
		const count = Math.min(24, Math.max(2, Math.round(nf(options.count, 'count', 8))));
		const cols = Math.min(8, Math.max(1, Math.round(nf(options.cols, 'cols', 4))));
		const tw = Math.round(nf(options.w, 'width', 320));
		const th = Math.round((tw * video.videoHeight) / Math.max(1, video.videoWidth)) || Math.round(tw * 0.5625);
		const rows = Math.ceil(count / cols);
		const canvas = document.createElement('canvas'); canvas.width = cols * tw; canvas.height = rows * th;
		const ctx = canvas.getContext('2d')!;
		for (let i = 0; i < count; i++) {
			const t = (dur * (i + 0.5)) / count;
			await new Promise<void>((res) => { video.onseeked = () => res(); video.currentTime = Math.min(dur - 0.05, t); });
			ctx.drawImage(video, 0, 0, video.videoWidth, video.videoHeight, (i % cols) * tw, Math.floor(i / cols) * th, tw, th);
			onProgress(Math.round(((i + 1) / count) * 95));
		}
		URL.revokeObjectURL(url);
		const blob = await canvasToBlob(canvas, 'image/jpeg', 0.86);
		onProgress(100, 'Contact sheet ready');
		return { artifacts: [{ name: 'video-contact-sheet.jpg', blob, kind: 'image' }], stats: [{ label: 'Frames', value: String(count) }, { label: 'Duration', value: `${dur.toFixed(1)} s` }, { label: 'Sheet', value: `${canvas.width} × ${canvas.height}px` }] };
	}
});

export const audioBleepCensor = t2({
	slug: 'audio-bleep-censor', name: 'Audio Bleep Censor', cat: 'audio',
	tag: 'Add a classic bleep tone over one time range to censor a word — pick start/end.',
	input: { accept: 'audio/*', label: 'Drop an audio file' },
	rel: ['audio-trim', 'audio-remove-silence-manual', 'audio-fade', 'audio-volume-booster'],
	options: [
		{ id: 'start', label: 'Start (seconds)', type: 'number', default: 1, min: 0, step: 0.1 },
		{ id: 'end', label: 'End (seconds)', type: 'number', default: 2, min: 0, step: 0.1 },
		{ id: 'freq', label: 'Bleep frequency (Hz)', type: 'number', default: 1000, min: 200, max: 4000 }
	],
	run: async ({ buffer, file, options }) => {
		const AC = window.AudioContext || (window as any).webkitAudioContext;
		const ac = new AC();
		const buf = await ac.decodeAudioData(buffer.slice(0));
		const sr = buf.sampleRate;
		const s = Math.max(0, nf(options.start, 'start', 0)), e = Math.max(s + 0.05, nf(options.end, 'end', 2));
		const freq = nf(options.freq, 'frequency', 1000);
		const i0 = Math.floor(s * sr), i1 = Math.min(buf.length, Math.floor(e * sr));
		const chs = buf.numberOfChannels;
		for (let c = 0; c < chs; c++) {
			const d = buf.getChannelData(c);
			for (let i = i0; i < i1; i++) {
				const env = Math.min(1, (i - i0) / (sr * 0.01), (i1 - i) / (sr * 0.01));
				d[i] = Math.sin((2 * Math.PI * freq * (i - i0)) / sr) * 0.35 * env;
			}
		}
		const wav = encodeWav(buf);
		await ac.close();
		return { artifacts: [{ name: `${baseName(file.name)}-bleeped.wav`, blob: wav, kind: 'audio' }], stats: [{ label: 'Censored', value: `${s.toFixed(1)}s → ${e.toFixed(1)}s` }, { label: 'Tone', value: `${freq} Hz` }] };
	}
});

function encodeWav(buf: AudioBuffer): Blob {
	const nCh = buf.numberOfChannels, len = buf.length, sr = buf.sampleRate;
	const bytes = 44 + len * nCh * 2;
	const ab = new ArrayBuffer(bytes); const dv = new DataView(ab);
	const w = (o: number, s: string) => { for (let i = 0; i < s.length; i++) dv.setUint8(o + i, s.charCodeAt(i)); };
	w(0, 'RIFF'); dv.setUint32(4, bytes - 8, true); w(8, 'WAVE'); w(12, 'fmt '); dv.setUint32(16, 16, true);
	dv.setUint16(20, 1, true); dv.setUint16(22, nCh, true); dv.setUint32(24, sr, true); dv.setUint32(28, sr * nCh * 2, true);
	dv.setUint16(32, nCh * 2, true); dv.setUint16(34, 16, true); w(36, 'data'); dv.setUint32(40, len * nCh * 2, true);
	let o = 44;
	for (let i = 0; i < len; i++) for (let c = 0; c < nCh; c++) {
		const v = Math.max(-1, Math.min(1, buf.getChannelData(c)[i]));
		dv.setInt16(o, v < 0 ? v * 0x8000 : v * 0x7fff, true); o += 2;
	}
	return new Blob([ab], { type: 'audio/wav' });
}

export const audioAddPauses = t2({
	slug: 'audio-add-pauses', name: 'Audio Pause Inserter', cat: 'audio',
	tag: 'Insert a silent gap at a timestamp — great for pronunciation practice or edits.',
	input: { accept: 'audio/*', label: 'Drop an audio file' },
	rel: ['audio-trim', 'audio-bleep-censor', 'audio-merge', 'audio-remove-silence'],
	options: [
		{ id: 'at', label: 'Insert at (seconds)', type: 'number', default: 5, min: 0, step: 0.1 },
		{ id: 'len', label: 'Pause length (seconds)', type: 'number', default: 2, min: 0.1, max: 30, step: 0.1 }
	],
	run: async ({ buffer, file, options }) => {
		const AC = window.AudioContext || (window as any).webkitAudioContext;
		const ac = new AC();
		const buf = await ac.decodeAudioData(buffer.slice(0));
		const sr = buf.sampleRate, ch = buf.numberOfChannels;
		const at = Math.max(0, Math.min(buf.duration, nf(options.at, 'position', 5)));
		const gap = Math.round(nf(options.len, 'pause length', 2) * sr);
		const i0 = Math.round(at * sr);
		const out = ac.createBuffer(ch, buf.length + gap, sr);
		for (let c = 0; c < ch; c++) {
			const src = buf.getChannelData(c), dst = out.getChannelData(c);
			dst.set(src.subarray(0, i0), 0);
			dst.set(src.subarray(i0), i0 + gap);
		}
		await ac.close();
		return { artifacts: [{ name: `${baseName(file.name)}-paused.wav`, blob: encodeWav(out), kind: 'audio' }], stats: [{ label: 'Pause added', value: `${options.len}s at ${at}s` }, { label: 'New length', value: `${out.duration.toFixed(2)}s` }] };
	}
});

export const videoToAudioBatch = t2({
	slug: 'video-audio-extract', name: 'Extract Audio from Video (WAV)', cat: 'video',
	tag: 'Pull the soundtrack out of a video as a WAV file — no ffmpeg needed.',
	input: { accept: 'video/*', label: 'Drop a video' }, heavy: true,
	rel: ['extract-audio', 'audio-to-mp3', 'video-mute', 'video-compress'],
	run: async ({ files, onProgress }) => {
		const file = files[0];
		const url = URL.createObjectURL(file);
		const video = document.createElement('video'); video.preload = 'metadata'; video.muted = true; video.src = url;
		await new Promise<void>((res, rej) => { video.onloadedmetadata = () => res(); video.onerror = () => rej(new Error('Could not read this video.')); });
		const AC = window.AudioContext || (window as any).webkitAudioContext;
		const ac = new AC();
		onProgress(20, 'Decoding audio track…');
		let buf: AudioBuffer;
		try { buf = await ac.decodeAudioData(await file.arrayBuffer()); }
		catch { URL.revokeObjectURL(url); await ac.close(); throw new Error('This video has no decodable audio track. It may be silent, or use an audio codec your browser can’t decode.'); }
		await ac.close(); URL.revokeObjectURL(url);
		onProgress(90, 'Writing WAV…');
		return { artifacts: [{ name: `${baseName(file.name)}-audio.wav`, blob: encodeWav(buf), kind: 'audio' }], stats: [{ label: 'Duration', value: `${buf.duration.toFixed(1)} s` }, { label: 'Channels', value: String(buf.numberOfChannels) }, { label: 'Sample rate', value: `${buf.sampleRate} Hz` }] };
	}
});

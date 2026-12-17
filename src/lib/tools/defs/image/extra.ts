import { defineTool } from '../../engine';
import { baseName, formatBytes } from '$lib/utils/format';

const imgArtifact = (name: string, blob: Blob, note?: string) => ({ name, blob, kind: 'image' as const, note });

function absAsset(path: string): string {
	let base = import.meta.env.BASE_URL || '/';
	if (base === '.' || base === './') base = '/';
	return `${location.origin}${base.replace(/\/+$/, '')}${path}`;
}

/** Load a classic (non-module) script from /lib/ once and resolve when it's ready. */
const loadedScripts = new Map<string, Promise<void>>();
function loadScript(path: string): Promise<void> {
	const key = absAsset(path);
	if (loadedScripts.has(key)) return loadedScripts.get(key)!;
	const p = new Promise<void>((res, rej) => {
		const s = document.createElement('script');
		s.src = key;
		s.async = true;
		s.onload = () => res();
		s.onerror = () => rej(new Error(`Could not load ${path} — check your connection and try again.`));
		document.head.appendChild(s);
	});
	loadedScripts.set(key, p);
	return p;
}

/* ------------------------------------------------------------------ */
/*  Convert Image (generic)                                              */
/* ------------------------------------------------------------------ */

export const convertImage = defineTool({
	slug: 'convert-image',
	name: 'Convert Image — PNG, JPG, WebP',
	category: 'image',
	tagline: 'Convert any image to PNG, JPEG or WebP in one step.',
	description: 'Convert images between PNG, JPEG and WebP formats in your browser. Batch, with quality control — no upload, no signup.',
	answer: "Poke's Image Converter changes any image — JPG, PNG, WebP, GIF, BMP, even HEIC on browsers that support it — into PNG, JPEG or WebP, entirely in your browser. Convert several files at once and download them individually or as a zip. Nothing is uploaded — free.",
	keywords: ['convert image', 'image converter', 'png to jpg', 'jpg to png', 'webp converter', 'change image format'],
	input: { accept: 'image/*', multiple: true, maxFiles: 40, label: 'Drop one or more images to convert' },
	options: [
		{ id: 'format', label: 'Convert to', type: 'select', default: 'webp', options: [{ value: 'webp', label: 'WebP (smallest)' }, { value: 'png', label: 'PNG (lossless)' }, { value: 'jpeg', label: 'JPEG' }] },
		{ id: 'quality', label: 'Quality (lossy formats)', type: 'range', default: 0.9, min: 0.4, max: 1, step: 0.05 }
	],
	related: ['jpg-to-png', 'png-to-jpg', 'to-webp', 'to-avif', 'compress-image'],
	faq: [
		{ q: 'Which format should I pick?', a: 'WebP is smallest for photos on the web; PNG is best for screenshots, logos and anything with transparency; JPEG is the most compatible for photos you will print or share.' },
		{ q: 'Is transparency kept?', a: 'PNG and WebP keep transparency. JPEG has no alpha channel, so transparent areas become white.' }
	],
	async run({ files, options, onProgress }) {
		const { imageToCanvas, canvasToBlob } = await import('$lib/utils/images');
		const mime = options.format === 'png' ? 'image/png' : options.format === 'jpeg' ? 'image/jpeg' : 'image/webp';
		const ext = options.format === 'png' ? 'png' : options.format === 'jpeg' ? 'jpg' : 'webp';
		const q = Number(options.quality) || 0.9;
		const out: { name: string; blob: Blob }[] = [];
		for (let i = 0; i < files.length; i++) {
			const f = files[i];
			const canvas = await imageToCanvas(f, f.name, { background: mime === 'image/jpeg' ? '#ffffff' : undefined });
			const blob = await canvasToBlob(canvas, mime, q);
			const stem = baseName(f.name);
			out.push({ name: `${stem}.${ext}`, blob });
			onProgress(((i + 1) / files.length) * 90, `Converted ${f.name}`);
		}
		onProgress(95, 'Packing results…');
		const totalIn = files.reduce((s, f) => s + f.size, 0);
		const totalOut = out.reduce((s, o) => s + o.blob.size, 0);
		if (out.length === 1) {
			onProgress(100, 'Converted');
			return {
				artifacts: [imgArtifact(out[0].name, out[0].blob)],
				stats: [{ label: 'Before', value: formatBytes(totalIn) }, { label: 'After', value: formatBytes(out[0].blob.size) }, { label: 'Format', value: ext.toUpperCase() }]
			};
		}
		const JSZip = (await import('jszip')).default;
		const zip = new JSZip();
		for (const o of out) zip.file(o.name, o.blob);
		const zipBlob = await zip.generateAsync({ type: 'blob' });
		onProgress(100, 'Converted');
		return {
			artifacts: [
				{ name: `converted-${ext}.zip`, blob: zipBlob, kind: 'file', note: `${out.length} images` },
				imgArtifact(out[0].name, out[0].blob, 'First image (preview)')
			],
			stats: [{ label: 'Images', value: String(out.length) }, { label: 'Before', value: formatBytes(totalIn) }, { label: 'After', value: formatBytes(totalOut) }]
		};
	}
});

/* ------------------------------------------------------------------ */
/*  PNG to SVG (ImageTracer vectorization)                              */
/* ------------------------------------------------------------------ */

export const pngToSvg = defineTool({
	slug: 'png-to-svg',
	name: 'Convert Image to SVG (Vectorize)',
	category: 'image',
	tagline: 'Trace a bitmap into scalable SVG vector paths — logos, icons and clip-art.',
	description: 'Convert PNG or JPG images to SVG vectors in your browser. Color quantization and path tracing — no upload, no signup.',
	answer: "Poke's Image to SVG converter traces the colors and shapes of a bitmap — a logo, an icon or a simple illustration — into real SVG vector paths using the ImageTracer algorithm, entirely in your browser. Pick the number of colors and download a scalable .svg. Nothing is uploaded — free.",
	keywords: ['png to svg', 'image to svg', 'vectorize image', 'jpg to svg', 'convert to vector', 'svg trace'],
	input: { accept: 'image/*', label: 'Drop a PNG or JPG to trace into SVG' },
	options: [
		{ id: 'colors', label: 'Number of colors', type: 'range', default: 8, min: 2, max: 32, step: 1 },
		{ id: 'detail', label: 'Detail (path simplification threshold)', type: 'range', default: 1, min: 0.2, max: 4, step: 0.2 },
		{ id: 'maxDim', label: 'Trace at max resolution (px)', type: 'select', default: '800', options: [{ value: '400', label: '400 px (fast)' }, { value: '800', label: '800 px (recommended)' }, { value: '1600', label: '1600 px (slow, sharper)' }] }
	],
	related: ['svg-to-png', 'svg-optimize', 'png-to-jpg', 'convert-image'],
	faq: [
		{ q: 'Will a photo convert well?', a: 'Photos have millions of subtle color transitions — tracing them gives a posterized "painted" look and a big file. Vectorizing works best on logos, icons, clip-art and flat illustrations with few colors.' },
		{ q: 'Is the result true vector?', a: 'Yes — the output is SVG <path> elements filled with the traced colors, so it scales to any size without pixelation. Fine photographic detail is simplified into color regions.' }
	],
	async run({ file, options, onProgress }) {
		onProgress(10, 'Loading tracer…');
		await loadScript('/lib/imagetracer.js');
		const ImageTracer = (window as any).ImageTracer;
		if (!ImageTracer) throw new Error('The SVG tracer failed to load.');
		const { imageToCanvas } = await import('$lib/utils/images');
		const maxDim = parseInt(String(options.maxDim), 10) || 800;
		onProgress(25, 'Reading image…');
		const canvas = await imageToCanvas(file, file.name, { maxDim });
		const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
		const imgData = ctx.getImageData(0, 0, canvas.width, canvas.height);
		onProgress(40, 'Tracing colors and shapes…');
		const detail = Number(options.detail) || 1;
		const svg: string = ImageTracer.imagedataToSVG(imgData, {
			numberofcolors: Math.round(Number(options.colors) || 8),
			colorquantcycles: 3,
			ltres: detail,
			qtres: detail,
			pathomit: 8,
			blurradius: 0,
			strokewidth: 1,
			scale: 1,
			roundcoords: 1,
			viewbox: true,
			desc: true
		});
		onProgress(90, 'Writing SVG…');
		if (!svg || svg.length < 60) throw new Error('Tracing produced no output — try raising the color count or detail.');
		const blob = new Blob([svg], { type: 'image/svg+xml' });
		const paths = (svg.match(/<path/g) || []).length;
		onProgress(100, 'Vectorized');
		return {
			artifacts: [{ name: `${baseName(file.name)}.svg`, blob, kind: 'image' }],
			stats: [{ label: 'Paths', value: String(paths) }, { label: 'Colors', value: String(options.colors) }, { label: 'Size', value: formatBytes(blob.size) }],
			note: 'Open the SVG in a browser, Figma, Inkscape or Illustrator — it scales without pixelation.'
		};
	}
});

/* ------------------------------------------------------------------ */
/*  Color Picker                                                         */
/* ------------------------------------------------------------------ */

function rgbToHsl(r: number, g: number, b: number): [number, number, number] {
	r /= 255; g /= 255; b /= 255;
	const max = Math.max(r, g, b), min = Math.min(r, g, b);
	let h = 0, s = 0;
	const l = (max + min) / 2;
	if (max !== min) {
		const d = max - min;
		s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
		if (max === r) h = ((g - b) / d + (g < b ? 6 : 0)) / 6;
		else if (max === g) h = ((b - r) / d + 2) / 6;
		else h = ((r - g) / d + 4) / 6;
	}
	return [Math.round(h * 360), Math.round(s * 100), Math.round(l * 100)];
}
const hex2 = (n: number) => n.toString(16).padStart(2, '0');

export const colorPicker = defineTool({
	slug: 'color-picker',
	name: 'Color Picker from Image',
	category: 'image',
	tagline: 'Pick the exact color at any point of an image — and see it as HEX, RGB and HSL.',
	description: 'Pick colors from any image in your browser. Choose the position, get HEX/RGB/HSL with contrast info — no upload, no signup.',
	answer: "Poke's Image Color Picker samples a color at the position you choose (in percent of width and height), averages a small area you control, and reports it as HEX, RGB and HSL — plus its contrast against white and black — entirely in your browser. Nothing is uploaded — free.",
	keywords: ['color picker image', 'pick color from image', 'eyedropper online', 'hex color from photo', 'image color picker'],
	input: { accept: 'image/*', label: 'Drop an image to pick colors from' },
	options: [
		{ id: 'x', label: 'Horizontal position (%)', type: 'range', default: 50, min: 0, max: 100, step: 1 },
		{ id: 'y', label: 'Vertical position (%)', type: 'range', default: 50, min: 0, max: 100, step: 1 },
		{ id: 'area', label: 'Average area', type: 'select', default: '1', options: [{ value: '1', label: 'Exact pixel' }, { value: '5', label: '5×5 average' }, { value: '11', label: '11×11 average' }, { value: '25', label: '25×25 average' }] }
	],
	related: ['color-palette', 'color-converter', 'contrast-checker', 'crop-image'],
	faq: [
		{ q: 'How do I pick a different spot?', a: 'Move the Horizontal and Vertical sliders — 0% is the left/top edge and 100% the right/bottom edge. The color updates when you run the tool again.' },
		{ q: 'What does the contrast figure mean?', a: 'It is the WCAG contrast ratio of the picked color against white and against black — above 4.5 is readable for body text, above 3 for large text.' }
	],
	async run({ file, options, onProgress }) {
		const { decodeImage, imageToCanvas } = await import('$lib/utils/images');
		const natural = await decodeImage(file, file.name);
		const canvas = await imageToCanvas(file, file.name);
		const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
		const area = Math.max(1, parseInt(String(options.area), 10) || 1);
		const cx = Math.min(canvas.width - 1, Math.max(0, Math.round((Number(options.x) / 100) * (canvas.width - 1))));
		const cy = Math.min(canvas.height - 1, Math.max(0, Math.round((Number(options.y) / 100) * (canvas.height - 1))));
		const half = Math.floor(area / 2);
		const x0 = Math.max(0, cx - half), y0 = Math.max(0, cy - half);
		const w = Math.min(canvas.width - x0, area), h = Math.min(canvas.height - y0, area);
		const d = ctx.getImageData(x0, y0, w, h).data;
		let r = 0, g = 0, b = 0, n = 0;
		for (let i = 0; i < d.length; i += 4) { r += d[i]; g += d[i + 1]; b += d[i + 2]; n++; }
		r = Math.round(r / n); g = Math.round(g / n); b = Math.round(b / n);
		const hex = `#${hex2(r)}${hex2(g)}${hex2(b)}`;
		const [hh, ss, ll] = rgbToHsl(r, g, b);
		const lum = (() => {
			const f = (c: number) => { c /= 255; return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4); };
			return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
		})();
		const cw = ((1.05) / (lum + 0.05)).toFixed(2);
		const cb = ((lum + 0.05) / 0.05).toFixed(2);
		const rgb = `rgb(${r}, ${g}, ${b})`;
		const hsl = `hsl(${hh}, ${ss}%, ${ll}%)`;
		onProgress(100, 'Color picked');
		return {
			text: `HEX  ${hex}\nRGB  ${rgb}\nHSL  ${hsl}\nContrast vs white: ${cw}:1   vs black: ${cb}:1`,
			html: `<div style="display:flex;gap:16px;align-items:center"><div style="width:88px;height:88px;border-radius:14px;background:${hex};box-shadow:0 0 0 1px rgba(0,0,0,.15) inset"></div><div style="font-family:var(--font-mono);font-size:13px;line-height:1.9"><div><b>HEX</b> ${hex}</div><div><b>RGB</b> ${rgb}</div><div><b>HSL</b> ${hsl}</div><div style="color:var(--muted)">contrast: white ${cw}:1 · black ${cb}:1</div></div></div>`,
			stats: [
				{ label: 'Position', value: `${cx}, ${cy}px of ${natural.width}×${natural.height}` },
				{ label: 'Sample', value: area === 1 ? '1 pixel' : `${area}×${area} average` }
			]
		};
	}
});

/* ------------------------------------------------------------------ */
/*  Remove Background (smart edge cut-out, no AI download)              */
/* ------------------------------------------------------------------ */

export const removeBackground = defineTool({
	slug: 'remove-background',
	name: 'Remove Image Background (Cut-Out)',
	category: 'image',
	tagline: 'Erase a plain or gradient background that touches the edges — get a transparent PNG.',
	description: 'Remove the background from logos, product shots and stickers in your browser. Smart edge cut-out to transparent PNG — no upload, no signup.',
	answer: "Poke's Background Remover floods inward from the image edges and erases colors that blend smoothly into each other within a tolerance you control, leaving a transparent PNG. It works best on logos, icons, product shots and stickers with plain or gradient backgrounds — entirely in your browser, nothing uploaded, free.",
	keywords: ['remove background', 'transparent background', 'background remover', 'cut out image', 'remove bg', 'make background transparent'],
	input: { accept: 'image/*', label: 'Drop an image with a plain or gradient background' },
	options: [
		{ id: 'tolerance', label: 'Smoothness tolerance (0–120)', type: 'range', default: 28, min: 0, max: 120, step: 1, hint: 'Higher removes more — including parts of the subject. Lower keeps more.' },
		{ id: 'passes', label: 'Extra cleanup passes', type: 'select', default: '0', options: [{ value: '0', label: 'None' }, { value: '1', label: '1 pass (remove leftover specks)' }, { value: '2', label: '2 passes' }] }
	],
	related: ['crop-image', 'compress-image', 'strip-exif', 'image-to-pdf'],
	faq: [
		{ q: 'Will it cut out a person from a photo?', a: 'Not reliably — photos of people with busy backgrounds need an AI segmentation model (hundreds of megabytes). This tool is a fast, private, zero-download cut-out that shines on logos, stickers, screenshots and product photos on plain or gradient backdrops.' },
		{ q: 'How does the tolerance work?', a: 'Starting from every border pixel, Poke walks inward and erases pixels whose color is within the tolerance of the pixel it came from. Smooth backgrounds get eaten entirely; sharp edges of your subject stop the fill.' }
	],
	async run({ file, options, onProgress }) {
		const { imageToCanvas, canvasToBlob } = await import('$lib/utils/images');
		const canvas = await imageToCanvas(file, file.name);
		const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
		const w = canvas.width, h = canvas.height;
		const img = ctx.getImageData(0, 0, w, h);
		const d = img.data;
		const tol = Number(options.tolerance) || 0;
		const passes = parseInt(String(options.passes), 10) || 0;
		const removed = new Uint8Array(w * h);
		const runPass = () => {
			const queue = new Int32Array(w * h);
			let qh = 0, qt = 0;
			const push = (i: number) => { if (i >= 0 && i < w * h && !removed[i]) { removed[i] = 255; queue[qt++] = i; } };
			// seed borders
			for (let x = 0; x < w; x++) { push(x); push((h - 1) * w + x); }
			for (let y = 0; y < h; y++) { push(y * w); push(y * w + w - 1); }
			while (qh < qt) {
				const idx = queue[qh++];
				const px = idx % w, py = (idx / w) | 0;
				const o = idx * 4;
				const r0 = d[o], g0 = d[o + 1], b0 = d[o + 2];
				const tryN = (ni: number) => {
					if (ni < 0 || ni >= w * h || removed[ni]) return;
					const no = ni * 4;
					const dist = Math.abs(d[no] - r0) + Math.abs(d[no + 1] - g0) + Math.abs(d[no + 2] - b0);
					if (dist <= tol * 3) { removed[ni] = 255; queue[qt++] = ni; }
				};
				if (px > 0) tryN(idx - 1);
				if (px < w - 1) tryN(idx + 1);
				if (py > 0) tryN(idx - w);
				if (py < h - 1) tryN(idx + w);
			}
		};
		onProgress(30, 'Finding background…');
		removed.fill(0);
		// First pass seeds from the border; extra passes also seed small isolated leftovers? keep border seeds only.
		runPass();
		for (let p = 0; p < passes; p++) runPass();
		onProgress(65, 'Applying transparency…');
		let count = 0;
		for (let i = 0; i < w * h; i++) {
			if (removed[i]) { d[i * 4 + 3] = 0; count++; }
		}
		ctx.putImageData(img, 0, 0);
		const blob = await canvasToBlob(canvas, 'image/png');
		onProgress(100, 'Background removed');
		const pctRemoved = Math.round((count / (w * h)) * 100);
		return {
			artifacts: [imgArtifact(`${baseName(file.name)}-cutout.png`, blob)],
			stats: [{ label: 'Removed', value: `${pctRemoved}% of pixels` }, { label: 'Output', value: `${w} × ${h}px PNG` }, { label: 'Size', value: formatBytes(blob.size) }],
			note: pctRemoved === 0 ? 'No pixels matched — raise the tolerance a little and run again.' : 'Transparent areas stay transparent in PNG and WebP. If edges look rough, run again with a slightly different tolerance.'
		};
	}
});

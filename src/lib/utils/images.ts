/**
 * Image helpers: decode anything the browser can decode (plus HEIC via heic2any),
 * convert through canvas, and embed into pdf-lib documents.
 */

const HEIC_EXT = /\.(heic|heif)$/i;

export function looksLikeHeic(file: File): boolean {
	return HEIC_EXT.test(file.name) || file.type === 'image/heic' || file.type === 'image/heif';
}

/** Decode a File/blob to an ImageBitmap-ish source usable by canvas drawImage. */
export async function decodeImage(file: Blob, name = ''): Promise<{ source: CanvasImageSource; width: number; height: number }> {
	const isHeic = name ? looksLikeHeic(new File([], name)) : false;
	let blob: Blob = file;
	if (isHeic || file.type === 'image/heic' || file.type === 'image/heif') {
		try {
			const heic2any = (await import('heic2any')).default as any;
			blob = await heic2any({ blob: file, toType: 'image/jpeg', quality: 0.92 });
		} catch (e) {
			// Some browsers (Safari) decode HEIC natively — try direct.
		}
	}
	try {
		if (typeof createImageBitmap === 'function' && blob.type !== 'image/svg+xml') {
			const bmp = await createImageBitmap(blob);
			return { source: bmp, width: bmp.width, height: bmp.height };
		}
	} catch {
		// fall through to <img>
	}
	const url = URL.createObjectURL(blob);
	try {
		const img = await new Promise<HTMLImageElement>((resolve, reject) => {
			const el = new Image();
			el.onload = () => resolve(el);
			el.onerror = () => reject(new Error('Could not load image'));
			el.src = url;
		});
		const w = img.naturalWidth || img.width || 300;
		const h = img.naturalHeight || img.height || 150;
		return { source: img, width: w, height: h };
	} finally {
		setTimeout(() => URL.revokeObjectURL(url), 30_000);
	}
}

export interface CanvasOpts {
	/** Max width or height in px (keeps aspect ratio). */
	maxDim?: number;
	/** Exact target width (height scales). */
	width?: number;
	/** Exact target height (width scales). */
	height?: number;
	rotate?: 0 | 90 | 180 | 270;
	flipH?: boolean;
	flipV?: boolean;
	/** Background fill (e.g. '#fff'); leave undefined for transparency where supported. */
	background?: string;
	/** Crop in fractions 0..1 of source. */
	crop?: { x: number; y: number; w: number; h: number };
}

/** Draw an image through transformations onto a canvas. */
export async function imageToCanvas(file: Blob, name: string, opts: CanvasOpts = {}): Promise<HTMLCanvasElement> {
	const { source, width: sw, height: sh } = await decodeImage(file, name);
	const crop = opts.crop ?? { x: 0, y: 0, w: 1, h: 1 };
	const cx = Math.round(crop.x * sw), cy = Math.round(crop.y * sh);
	const cw = Math.max(1, Math.round(crop.w * sw)), ch = Math.max(1, Math.round(crop.h * sh));

	let scale = 1;
	if (opts.width) scale = opts.width / cw;
	else if (opts.height) scale = opts.height / ch;
	if (opts.maxDim) scale = Math.min(1, opts.maxDim / Math.max(cw, ch));
	const outW = Math.max(1, Math.round(cw * scale));
	const outH = Math.max(1, Math.round(ch * scale));

	const rot = opts.rotate ?? 0;
	const rotated = rot === 90 || rot === 270;
	const canvas = document.createElement('canvas');
	canvas.width = rotated ? outH : outW;
	canvas.height = rotated ? outW : outH;
	const ctx = canvas.getContext('2d')!;
	if (opts.background) {
		ctx.fillStyle = opts.background;
		ctx.fillRect(0, 0, canvas.width, canvas.height);
	}
	ctx.imageSmoothingEnabled = true;
	ctx.imageSmoothingQuality = 'high';
	ctx.save();
	ctx.translate(canvas.width / 2, canvas.height / 2);
	ctx.rotate((rot * Math.PI) / 180);
	ctx.scale(opts.flipH ? -1 : 1, opts.flipV ? -1 : 1);
	ctx.drawImage(source as CanvasImageSource, cx, cy, cw, ch, -outW / 2, -outH / 2, outW, outH);
	ctx.restore();
	if ('close' in source && typeof (source as ImageBitmap).close === 'function') {
		try { (source as ImageBitmap).close(); } catch {}
	}
	return canvas;
}

export function canvasToBlob(canvas: HTMLCanvasElement, mime: string, quality = 0.9): Promise<Blob> {
	return new Promise((resolve, reject) => {
		canvas.toBlob(
			(b) => {
				if (b) resolve(b);
				else reject(new Error(`Your browser cannot encode ${mime}. Try a different format.`));
			},
			mime,
			quality
		);
	});
}

/** Embed any image file into a pdf-lib document (JPG/PNG embedded directly, others transcoded). */
export async function toDrawableImage(doc: any, file: File): Promise<any> {
	const name = file.name.toLowerCase();
	const isJpg = /\.(jpe?g)$/.test(name) || file.type === 'image/jpeg';
	const isPng = /\.png$/.test(name) || file.type === 'image/png';
	if (isJpg) {
		try { return await doc.embedJpg(new Uint8Array(await file.arrayBuffer())); } catch { /* transcode below */ }
	}
	if (isPng) {
		try { return await doc.embedPng(new Uint8Array(await file.arrayBuffer())); } catch { /* transcode below */ }
	}
	const canvas = await imageToCanvas(file, file.name, { background: '#ffffff' });
	const blob = await canvasToBlob(canvas, 'image/jpeg', 0.92);
	return doc.embedJpg(new Uint8Array(await blob.arrayBuffer()));
}

/** Compute simple average-color palette from a canvas (k-means-lite). */
export function extractPalette(canvas: HTMLCanvasElement, count = 6): string[] {
	const ctx = canvas.getContext('2d')!;
	const { width, height } = canvas;
	const data = ctx.getImageData(0, 0, width, height).data;
	const buckets = new Map<number, { r: number; g: number; b: number; n: number }>();
	const step = Math.max(1, Math.floor(Math.sqrt((width * height) / 20000)));
	for (let y = 0; y < height; y += step) {
		for (let x = 0; x < width; x += step) {
			const i = (y * width + x) * 4;
			const a = data[i + 3];
			if (a < 128) continue;
			// quantize to 5 bits per channel
			const r = data[i] >> 3, g = data[i + 1] >> 3, b = data[i + 2] >> 3;
			const key = (r << 10) | (g << 5) | b;
			const cur = buckets.get(key);
			if (cur) { cur.r += data[i]; cur.g += data[i + 1]; cur.b += data[i + 2]; cur.n++; }
			else buckets.set(key, { r: data[i], g: data[i + 1], b: data[i + 2], n: 1 });
		}
	}
	const entries = [...buckets.values()].sort((a, b) => b.n - a.n);
	// Merge near-duplicates greedily
	const picked: { r: number; g: number; b: number; n: number }[] = [];
	for (const e of entries) {
		const c = { r: e.r / e.n, g: e.g / e.n, b: e.b / e.n };
		const dup = picked.some((p) => Math.abs(p.r / p.n - c.r) + Math.abs(p.g / p.n - c.g) + Math.abs(p.b / p.n - c.b) < 60);
		if (!dup) picked.push(e);
		if (picked.length >= count) break;
	}
	const hex = (n: number) => Math.round(n).toString(16).padStart(2, '0');
	return picked.map((p) => `#${hex(p.r / p.n)}${hex(p.g / p.n)}${hex(p.b / p.n)}`);
}

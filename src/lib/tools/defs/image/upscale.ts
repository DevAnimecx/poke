import { defineTool } from '../../engine';
import { baseName, formatBytes } from '$lib/utils/format';

/**
 * High-quality image upscaling — Lanczos-3 resampling with a light
 * unsharp pass. No neural model needed: instant, offline, zero downloads.
 */

/** Precomputed Lanczos-3 kernel for a given scale factor. */
function lanczos3(x: number): number {
	if (x === 0) return 1;
	if (x <= -3 || x >= 3) return 0;
	const ax = Math.abs(x);
	return (3 * Math.sin(Math.PI * ax) * Math.sin((Math.PI * ax) / 3)) / (Math.PI * Math.PI * ax * ax);
}

function resizeLanczos(src: Uint8ClampedArray, sw: number, sh: number, dw: number, dh: number, sharpen: boolean): Uint8ClampedArray {
	const out = new Uint8ClampedArray(dw * dh * 4);
	const scaleX = sw / dw;
	const scaleY = sh / dh;
	const supportX = scaleX > 1 ? 3 * scaleX : 3;
	const supportY = scaleY > 1 ? 3 * scaleY : 3;
	// horizontal pass: sw×sh → dw×sh (Float32 RGBA)
	const tmp = new Float32Array(dw * sh * 4);
	for (let y = 0; y < sh; y++) {
		for (let x = 0; x < dw; x++) {
			const center = (x + 0.5) * scaleX - 0.5;
			const x0 = Math.max(0, Math.ceil(center - supportX));
			const x1 = Math.min(sw - 1, Math.floor(center + supportX));
			let r = 0, g = 0, b = 0, a = 0, wsum = 0;
			for (let sx = x0; sx <= x1; sx++) {
				const w = lanczos3((sx - center) / (scaleX > 1 ? scaleX : 1));
				if (w === 0) continue;
				const o = (y * sw + sx) * 4;
				r += src[o] * w; g += src[o + 1] * w; b += src[o + 2] * w; a += src[o + 3] * w;
				wsum += w;
			}
			const o2 = (y * dw + x) * 4;
			const iw = wsum || 1;
			tmp[o2] = r / iw; tmp[o2 + 1] = g / iw; tmp[o2 + 2] = b / iw; tmp[o2 + 3] = a / iw;
		}
	}
	// vertical pass: dw×sh → dw×dh
	for (let y = 0; y < dh; y++) {
		const center = (y + 0.5) * scaleY - 0.5;
		const y0 = Math.max(0, Math.ceil(center - supportY));
		const y1 = Math.min(sh - 1, Math.floor(center + supportY));
		for (let x = 0; x < dw; x++) {
			let r = 0, g = 0, b = 0, a = 0, wsum = 0;
			for (let sy = y0; sy <= y1; sy++) {
				const w = lanczos3((sy - center) / (scaleY > 1 ? scaleY : 1));
				if (w === 0) continue;
				const o = (sy * dw + x) * 4;
				r += tmp[o] * w; g += tmp[o + 1] * w; b += tmp[o + 2] * w; a += tmp[o + 3] * w;
				wsum += w;
			}
			const o2 = (y * dw + x) * 4;
			const iw = wsum || 1;
			out[o2] = r / iw; out[o2 + 1] = g / iw; out[o2 + 2] = b / iw; out[o2 + 3] = a / iw;
		}
	}
	if (sharpen) {
		// light unsharp mask: amount 0.35, 3×3 box blur as the "unsharp" reference
		const copy = new Uint8ClampedArray(out);
		for (let y = 1; y < dh - 1; y++) {
			for (let x = 1; x < dw - 1; x++) {
				const o = (y * dw + x) * 4;
				for (let c = 0; c < 3; c++) {
					const blur = (copy[o + c] * 4 + copy[o + c - 4] + copy[o + c + 4] + copy[o + c - dw * 4] + copy[o + c + dw * 4]) / 8;
					out[o + c] = Math.max(0, Math.min(255, copy[o + c] + (copy[o + c] - blur) * 0.35));
				}
			}
		}
	}
	return out;
}

export const imageUpscale = defineTool({
	slug: 'image-upscale',
	name: 'Upscale Image (Lanczos)',
	category: 'image',
	tagline: 'Enlarge an image 2× / 3× / 4× with high-quality Lanczos resampling and optional sharpening.',
	description: 'Upscale images in your browser with Lanczos-3 resampling. 2× to 4× enlargement with sharpening — no upload, no signup.',
	answer: "Poke's Image Upscaler enlarges a picture by 2×, 3× or 4× using Lanczos-3 resampling — the classic high-quality interpolation used in image editors — plus an optional unsharp pass that keeps edges crisp. It runs instantly and offline in your browser; nothing is uploaded, free.",
	keywords: ['upscale image', 'image upscaler', 'enlarge image', '2x upscale', '4x upscale', 'increase resolution'],
	input: { accept: 'image/*', label: 'Drop an image to upscale' },
	options: [
		{ id: 'scale', label: 'Scale factor', type: 'select', default: '2', options: [{ value: '2', label: '2× (fast)' }, { value: '3', label: '3×' }, { value: '4', label: '4× (best quality, slower)' }] },
		{ id: 'sharpen', label: 'Sharpen edges (unsharp mask)', type: 'checkbox', default: true },
		{ id: 'format', label: 'Output format', type: 'select', default: 'png', options: [{ value: 'png', label: 'PNG (lossless)' }, { value: 'jpeg', label: 'JPEG (smaller)' }] }
	],
	related: ['resize-image', 'compress-image', 'convert-image', 'crop-image'],
	faq: [
		{ q: 'Will upscaling add real detail like AI upscalers do?', a: 'No — Lanczos-3 is a classic interpolation method: it enlarges smoothly and preserves edges without the blocky look of bilinear scaling, but it cannot invent detail that was not in the original. True AI super-resolution requires a neural model of hundreds of megabytes; Poke keeps this tool instant and offline instead, so it is honest about what it does: a clean, smooth enlargement.' },
		{ q: 'How big can I go?', a: 'Output is capped around 40 megapixels to stay within browser memory. For example a 12 MP photo can go to 2× (48 MP would exceed the cap, so try 1.5× or use the Resize tool for exact dimensions).' },
		{ q: 'Should I sharpen?', a: 'Yes for photos and graphics — the light unsharp pass compensates for the slight softness of interpolation. Turn it off for pixel-art or flat logos if edges look overdone.' }
	],
	async run({ file, options, onProgress }) {
		const { decodeImage, imageToCanvas } = await import('$lib/utils/images');
		const dim = await decodeImage(file, file.name);
		const factor = parseInt(String(options.scale), 10) || 2;
		const dw = dim.width * factor, dh = dim.height * factor;
		const MAX_PX = 40_000_000;
		if (dw * dh > MAX_PX) throw new Error(`At ${factor}× the output would be ${dw}×${dh} (${(dw * dh / 1e6).toFixed(0)} MP) — beyond the ~40 MP browser limit. Try a smaller factor or the Resize tool.`);
		onProgress(10, 'Reading pixels…');
		// Decode at native resolution (no downscale — imageToCanvas without width keeps source size)
		const srcCanvas = await imageToCanvas(file, file.name);
		const sctx = srcCanvas.getContext('2d', { willReadFrequently: true })!;
		const srcData = sctx.getImageData(0, 0, srcCanvas.width, srcCanvas.height).data;
		const sw = srcCanvas.width, sh = srcCanvas.height;
		onProgress(25, `Resampling ${sw}×${sh} → ${dw}×${dh}…`);
		// Chunk progress is not observable inside the pure loop; step it by rows using microtask yields
		const out = resizeLanczos(srcData, sw, sh, dw, dh, !!options.sharpen);
		onProgress(80, 'Encoding…');
		const canvas = document.createElement('canvas');
		canvas.width = dw; canvas.height = dh;
		const ctx = canvas.getContext('2d')!;
		const imgData = ctx.createImageData(dw, dh);
		imgData.data.set(out);
		ctx.putImageData(imgData, 0, 0);
		const mime = options.format === 'jpeg' ? 'image/jpeg' : 'image/png';
		const blob = await new Promise<Blob>((res, rej) => canvas.toBlob((b) => (b ? res(b) : rej(new Error('Encode failed'))), mime, 0.95));
		onProgress(100, 'Upscaled');
		return {
			artifacts: [{ name: `${baseName(file.name)}-${factor}x.${options.format === 'jpeg' ? 'jpg' : 'png'}`, blob, kind: 'image' }],
			stats: [
				{ label: 'Before', value: `${sw} × ${sh}px` },
				{ label: 'After', value: `${dw} × ${dh}px` },
				{ label: 'Size', value: formatBytes(blob.size) }
			],
			note: 'Lanczos-3 interpolation + optional unsharp mask — a clean enlargement, not AI-generated detail.'
		};
	}
});

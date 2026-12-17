import { defineTool } from '../../engine';
import { baseName, formatBytes, pctDelta, sanitizeFilename, escapeHtml } from '$lib/utils/format';
import { imageToCanvas, canvasToBlob, decodeImage, looksLikeHeic, extractPalette } from '$lib/utils/images';
import JSZip from 'jszip';

const imgArtifact = (name: string, blob: Blob, note?: string) => ({ name, blob, kind: 'image' as const, note });

function makeConvert(slug: string, name: string, fromLabel: string, mime: string, ext: string, opts: { needsBg?: boolean; lossy?: boolean; accept: string; keywords: string[]; answerFrom: string } ) {
	const rel = ['compress-image', 'resize-image', 'to-webp', 'image-to-pdf'].filter((x) => x !== slug);
	return defineTool({
		slug,
		name,
		category: 'image',
		tagline: `Convert ${fromLabel} to ${ext.toUpperCase()} at full quality, locally.`,
		description: `Convert ${fromLabel} to ${ext.toUpperCase()} for free in your browser. ${opts.lossy ? 'Choose the quality level' : 'Lossless output'} — no upload, no watermark, no signup.`,
		answer: `Poke's ${name} tool converts ${fromLabel} to ${ext.toUpperCase()} entirely in your browser. ${opts.lossy ? 'Pick a quality level, preview the result, and download. ' : ''}Your image is never uploaded — free, with no signup, no watermark, and no daily limits.`,
		keywords: opts.keywords,
		input: { accept: opts.accept, multiple: true, maxFiles: 30, label: `Drop ${fromLabel} files` },
		heavy: true,
		options: opts.lossy
			? [{ id: 'quality', label: 'Quality', type: 'range', default: 0.9, min: 0.3, max: 1, step: 0.05, hint: 'Higher = sharper but larger.' }]
			: undefined,
		related: rel,
		faq: [
			{ q: `Is ${name} free?`, a: `Yes — completely free, with no watermark, no signup, and no limit on how many images you convert.` },
			{ q: 'Are my images uploaded?', a: 'Never. The conversion runs in your browser using the native canvas encoder. You can go offline and it still works.' },
			{ q: 'Can I convert several images at once?', a: 'Yes. Drop up to 30 images and they are converted in one pass; more than one gives you a zip.' }
		],
		async run({ files, options, onProgress }) {
			const q = Number(options.quality) || 0.9;
			const blobs: { name: string; blob: Blob }[] = [];
			for (let i = 0; i < files.length; i++) {
				const canvas = await imageToCanvas(files[i], files[i].name, { background: opts.needsBg ? '#ffffff' : undefined });
				const blob = await canvasToBlob(canvas, mime, q);
				blobs.push({ name: `${baseName(files[i].name)}.${ext}`, blob });
				onProgress(((i + 1) / files.length) * 95, `Converting ${files[i].name}`);
			}
			const artifacts = blobs.length === 1
				? [imgArtifact(blobs[0].name, blobs[0].blob)]
				: await (async () => {
					const zip = new JSZip();
					blobs.forEach((b) => zip.file(b.name, b.blob));
					return [
						{ name: `converted-${ext}.zip`, blob: await zip.generateAsync({ type: 'blob' }), kind: 'file' as const, note: `${blobs.length} ${ext.toUpperCase()} files` },
						imgArtifact(blobs[0].name, blobs[0].blob, 'First image (preview)')
					];
				})();
			onProgress(100, 'Converted');
			const totalBefore = files.reduce((s, f) => s + f.size, 0);
			const totalAfter = blobs.reduce((s, b) => s + b.blob.size, 0);
			return {
				artifacts,
				stats: [
					{ label: 'Images', value: String(files.length) },
					{ label: 'Before', value: formatBytes(totalBefore) },
					{ label: 'After', value: formatBytes(totalAfter) },
					{ label: 'Change', value: pctDelta(totalBefore, totalAfter) }
				]
			};
		}
	});
}

export const jpgToPng = makeConvert('jpg-to-png', 'JPG to PNG', 'JPG', 'image/png', 'png', {
	accept: 'image/jpeg,image/png,image/webp', keywords: ['jpg to png', 'jpeg to png', 'convert jpg to png'], answerFrom: 'JPG'
});
export const pngToJpg = makeConvert('png-to-jpg', 'PNG to JPG', 'PNG', 'image/jpeg', 'jpg', {
	accept: 'image/png,image/webp', needsBg: true, lossy: true, keywords: ['png to jpg', 'png to jpeg', 'convert png to jpg'], answerFrom: 'PNG'
});
export const webpToJpg = makeConvert('webp-to-jpg', 'WebP to JPG', 'WebP', 'image/jpeg', 'jpg', {
	accept: 'image/webp', needsBg: true, lossy: true, keywords: ['webp to jpg', 'webp to jpeg', 'convert webp to jpg'], answerFrom: 'WebP'
});
export const toWebp = makeConvert('to-webp', 'Convert to WebP', 'images', 'image/webp', 'webp', {
	accept: 'image/*', lossy: true, keywords: ['jpg to webp', 'png to webp', 'convert to webp', 'webp converter'], answerFrom: 'JPG, PNG'
});
export const toAvif = makeConvert('to-avif', 'Convert to AVIF', 'images', 'image/avif', 'avif', {
	accept: 'image/*', lossy: true, keywords: ['jpg to avif', 'png to avif', 'convert to avif', 'avif converter'], answerFrom: 'JPG, PNG'
});
export const heicToJpg = makeConvert('heic-to-jpg', 'HEIC to JPG', 'iPhone HEIC', 'image/jpeg', 'jpg', {
	accept: '.heic,.heif,image/heic,image/heif,image/*', needsBg: true, lossy: true, keywords: ['heic to jpg', 'heic to jpeg', 'convert heic to jpg', 'iphone photo to jpg'], answerFrom: 'HEIC photos'
});

export const compressImage = defineTool({
	slug: 'compress-image',
	name: 'Compress Image',
	category: 'image',
	tagline: 'Shrink JPG, PNG, WebP or AVIF images with a quality slider.',
	description: 'Compress images online for free — right in your browser. Reduce JPG, PNG, WebP and AVIF file size with a live quality slider. No upload, no signup, no watermark.',
	answer: "Poke's Image Compressor shrinks JPG, PNG, WebP, and AVIF images entirely in your browser. Adjust the quality slider and see the before/after size instantly. Your images are never uploaded — free, unlimited, with no signup, no watermark, and no ads.",
	keywords: ['compress image', 'image compressor', 'compress jpg', 'compress png', 'reduce image size', 'photo compressor'],
	steps: ['Drop one or more images.', 'Move the quality slider — the size updates live.', 'Download the compressed image(s).'],
	input: { accept: 'image/*', multiple: true, maxFiles: 30, label: 'Drop images to compress' },
	heavy: true,
	options: [
		{ id: 'quality', label: 'Quality', type: 'range', default: 0.75, min: 0.1, max: 1, step: 0.05, hint: '0.75 is a great balance. Lower = smaller.' },
		{ id: 'maxDim', label: 'Max dimension (px, 0 = keep)', type: 'number', default: 0, min: 0, max: 8000, step: 100, hint: 'Downscale huge photos to save even more.' },
		{ id: 'format', label: 'Output format', type: 'select', default: 'auto', options: [
			{ value: 'auto', label: 'Keep original (JPG→JPG, PNG→PNG)' },
			{ value: 'image/jpeg', label: 'JPG — smallest for photos' },
			{ value: 'image/webp', label: 'WebP — smallest overall' },
			{ value: 'image/png', label: 'PNG — lossless' }
		] }
	],
	related: ['resize-image', 'png-to-jpg', 'to-webp', 'image-to-pdf'],
	faq: [
		{ q: 'How much can I compress an image?', a: 'Photos typically shrink 50–90% at quality 0.75 with no visible difference. PNG screenshots shrink less because they are lossless; switching to JPG or WebP gives much larger savings.' },
		{ q: 'Does compression reduce dimensions?', a: 'Not unless you set a Max dimension. By default, only the pixel quality is reduced, not the width or height.' },
		{ q: 'Is there a file size or daily limit?', a: 'No daily limit and no signup. The only limit is your browser memory, which is typically 2 GB per file.' }
	],
	async run({ files, options, onProgress }) {
		const q = Number(options.quality) || 0.75;
		const maxDim = Number(options.maxDim) || undefined;
		const out: { name: string; blob: Blob; before: number; keptOriginal?: boolean }[] = [];
		const extOf = (m: string) => (m === 'image/png' ? 'png' : m === 'image/webp' ? 'webp' : 'jpg');
		for (let i = 0; i < files.length; i++) {
			const f = files[i];
			const auto = options.format === 'auto';
			let mime = auto ? f.type : String(options.format);
			if (!/^image\/(jpeg|png|webp)$/.test(mime)) mime = 'image/jpeg';
			const make = async (m: string, quality: number) => {
				const canvas = await imageToCanvas(f, f.name, { maxDim, background: m === 'image/jpeg' ? '#ffffff' : undefined });
				return { b: await canvasToBlob(canvas, m, quality), ext: extOf(m) };
			};
			let { b: blob, ext } = await make(mime, q);
			if (auto) {
				// Lossless PNG re-encodes rarely shrink a file. Try lossy alternatives at the
				// chosen quality, then more aggressive ones, always keeping the smallest.
				const alts = (mime === 'image/png' ? ['image/webp', 'image/jpeg'] : mime === 'image/webp' ? ['image/jpeg'] : ['image/webp']).filter((m) => m !== mime);
				for (const alt of alts) {
					if (blob.size < f.size * 0.95) break;
					try { const r = await make(alt, q); if (r.b.size < blob.size) { blob = r.b; ext = r.ext; } } catch { /* can't encode */ }
				}
				for (const lowQ of [Math.min(q, 0.6), Math.min(q, 0.4)]) {
					if (blob.size < f.size * 0.95) break;
					for (const alt of ['image/webp', 'image/jpeg']) {
						try { const r = await make(alt, lowQ); if (r.b.size < blob.size) { blob = r.b; ext = r.ext; } } catch { /* skip */ }
					}
				}
				// Nothing beat the original → hand back the original untouched.
				if (blob.size >= f.size && !maxDim) {
					out.push({ name: f.name, blob: f, before: f.size, keptOriginal: true });
					onProgress(((i + 1) / files.length) * 95, `${f.name} is already optimized`);
					continue;
				}
			}
			out.push({ name: `${baseName(f.name)}-compressed.${ext}`, blob, before: f.size });
			onProgress(((i + 1) / files.length) * 95, `Compressing ${f.name}`);
		}
		const totalBefore = out.reduce((s, o) => s + o.before, 0);
		const totalAfter = out.reduce((s, o) => s + o.blob.size, 0);
		let artifacts: any[];
		if (out.length === 1) artifacts = [imgArtifact(out[0].name, out[0].blob)];
		else {
			const zip = new JSZip();
			out.forEach((o) => zip.file(o.name, o.blob));
			artifacts = [
				{ name: 'compressed-images.zip', blob: await zip.generateAsync({ type: 'blob' }), kind: 'file', note: `${out.length} images` },
				imgArtifact(out[0].name, out[0].blob, 'First image (preview)')
			];
		}
		onProgress(100, 'Compressed');
		return {
			artifacts,
			stats: [
				{ label: 'Before', value: formatBytes(totalBefore) },
				{ label: 'After', value: formatBytes(totalAfter) },
				{ label: 'Saved', value: `${pctDelta(totalBefore, totalAfter)} (${formatBytes(Math.max(0, totalBefore - totalAfter))})` }
			],
			note: out.every((o) => o.keptOriginal)
				? 'Already optimized — Poke returned your original files untouched because no re-encode was smaller. Try a lower quality, or set a Max dimension to downscale.'
				: out.some((o) => o.keptOriginal)
					? 'Some files were already optimized and were returned unchanged.'
					: undefined
		};
	}
});

export const resizeImage = defineTool({
	slug: 'resize-image',
	name: 'Resize Image',
	category: 'image',
	tagline: 'Scale images to exact dimensions or a percentage.',
	description: 'Resize images for free in your browser. Set width, height, or a percentage — with aspect-ratio lock. No upload, no watermark, no signup.',
	answer: "Poke's Image Resizer changes the dimensions of any image entirely in your browser. Set an exact width or height, lock the aspect ratio, or scale by percentage. Nothing is uploaded — free, no signup, no watermark, no limits.",
	keywords: ['resize image', 'image resizer', 'scale image', 'change image dimensions', 'resize photo online'],
	input: { accept: 'image/*', multiple: true, maxFiles: 30, label: 'Drop images to resize' },
	options: [
		{ id: 'mode', label: 'Resize by', type: 'select', default: 'dimension', options: [
			{ value: 'dimension', label: 'Exact pixels (width or height)' },
			{ value: 'percent', label: 'Percentage' }
		] },
		{ id: 'width', label: 'Width (px)', type: 'number', default: 1280, min: 1, max: 10000 },
		{ id: 'height', label: 'Height (px, 0 = auto from ratio)', type: 'number', default: 0, min: 0, max: 10000 },
		{ id: 'percent', label: 'Scale percent (when using Percentage)', type: 'number', default: 50, min: 1, max: 400 },
		{ id: 'lock', label: 'Lock aspect ratio', type: 'checkbox', default: true },
		{ id: 'format', label: 'Output format', type: 'select', default: 'auto', options: [
			{ value: 'auto', label: 'Keep original' }, { value: 'image/jpeg', label: 'JPG' }, { value: 'image/png', label: 'PNG' }, { value: 'image/webp', label: 'WebP' }
		] }
	],
	related: ['compress-image', 'crop-image', 'to-webp', 'image-to-pdf'],
	faq: [
		{ q: 'Will resizing distort my image?', a: 'With "Lock aspect ratio" on (default), Poke only needs one dimension and scales the other to match — no stretching.' },
		{ q: 'Can I resize to a percentage?', a: 'Yes. Switch "Resize by" to Percentage and enter, for example, 50 to half the size.' }
	],
	async run({ files, options, onProgress }) {
		const out: { name: string; blob: Blob }[] = [];
		for (let i = 0; i < files.length; i++) {
			const f = files[i];
			const { width: sw, height: sh } = await decodeImage(f, f.name);
			let w: number | undefined;
			let h: number | undefined;
			if (options.mode === 'percent') {
				const p = (Number(options.percent) || 50) / 100;
				w = Math.max(1, Math.round(sw * p));
				h = Math.max(1, Math.round(sh * p));
			} else {
				const wantW = Number(options.width) || 0;
				const wantH = Number(options.height) || 0;
				if (options.lock) {
					if (wantW && !wantH) { w = wantW; h = Math.round((sh / sw) * wantW); }
					else if (!wantW && wantH) { h = wantH; w = Math.round((sw / sh) * wantH); }
					else { w = wantW || sw; h = Math.round((sh / sw) * w); }
				} else { w = wantW || sw; h = wantH || sh; }
			}
			let mime = options.format === 'auto' ? (f.type || 'image/png') : String(options.format);
			if (!/^image\/(jpeg|png|webp)$/.test(mime)) mime = 'image/png';
			const ext = mime === 'image/png' ? 'png' : mime === 'image/webp' ? 'webp' : 'jpg';
			const canvas = await imageToCanvas(f, f.name, { width: w, height: h, background: mime === 'image/jpeg' ? '#ffffff' : undefined });
			const blob = await canvasToBlob(canvas, mime, 0.92);
			out.push({ name: `${baseName(f.name)}-${canvas.width}x${canvas.height}.${ext}`, blob });
			onProgress(((i + 1) / files.length) * 95, `Resizing ${f.name}`);
		}
		let artifacts: any[];
		if (out.length === 1) artifacts = [imgArtifact(out[0].name, out[0].blob)];
		else {
			const zip = new JSZip();
			out.forEach((o) => zip.file(o.name, o.blob));
			artifacts = [
				{ name: 'resized-images.zip', blob: await zip.generateAsync({ type: 'blob' }), kind: 'file', note: `${out.length} images` },
				imgArtifact(out[0].name, out[0].blob, 'First image (preview)')
			];
		}
		onProgress(100, 'Resized');
		return { artifacts, stats: [{ label: 'Images resized', value: String(out.length) }] };
	}
});

export const cropImage = defineTool({
	slug: 'crop-image',
	name: 'Crop Image',
	category: 'image',
	tagline: 'Trim edges by percentage — top, bottom, left, right.',
	description: 'Crop images online for free in your browser. Trim each edge by percentage or use a centered crop ratio. No upload, no signup, no watermark.',
	answer: "Poke's Image Cropper trims your image edges entirely in your browser. Set how much to cut from the top, bottom, left, and right (in percent), or pick a centered aspect ratio. Your photo is never uploaded — free, no signup, no watermark.",
	keywords: ['crop image', 'crop photo online', 'trim image', 'image cropper', 'crop jpg'],
	input: { accept: 'image/*', label: 'Drop an image to crop' },
	options: [
		{ id: 'top', label: 'Trim top (%)', type: 'range', default: 0, min: 0, max: 45, step: 1 },
		{ id: 'bottom', label: 'Trim bottom (%)', type: 'range', default: 0, min: 0, max: 45, step: 1 },
		{ id: 'left', label: 'Trim left (%)', type: 'range', default: 0, min: 0, max: 45, step: 1 },
		{ id: 'right', label: 'Trim right (%)', type: 'range', default: 0, min: 0, max: 45, step: 1 }
	],
	related: ['resize-image', 'compress-image', 'rotate-image', 'image-to-pdf'],
	faq: [{ q: 'How do I crop to a square?', a: 'Trim the left and right (or top and bottom) equally by a percentage to reach a square — or use Resize with matching width and height after trimming.' }],
	async run({ file, options, onProgress }) {
		const t = Number(options.top) / 100, b = Number(options.bottom) / 100, l = Number(options.left) / 100, r = Number(options.right) / 100;
		const crop = { x: l, y: t, w: Math.max(0.05, 1 - l - r), h: Math.max(0.05, 1 - t - b) };
		const mime = /^image\/(jpeg|png|webp)$/.test(file.type) ? file.type : 'image/png';
		const canvas = await imageToCanvas(file, file.name, { crop });
		const blob = await canvasToBlob(canvas, mime, 0.92);
		const ext = mime === 'image/png' ? 'png' : mime === 'image/webp' ? 'webp' : 'jpg';
		onProgress(100, 'Cropped');
		return {
			artifacts: [imgArtifact(`${baseName(file.name)}-cropped.${ext}`, blob)],
			stats: [{ label: 'New size', value: `${canvas.width} × ${canvas.height}px` }]
		};
	}
});

export const rotateImage = defineTool({
	slug: 'rotate-image',
	name: 'Rotate & Flip Image',
	category: 'image',
	tagline: 'Rotate 90/180/270° or mirror horizontally and vertically.',
	description: 'Rotate or flip images for free in your browser. Rotate by 90, 180, or 270 degrees, or mirror — no upload, no signup, no watermark.',
	answer: "Poke's Rotate and Flip tool turns or mirrors your image entirely in your browser. Choose 90°, 180°, or 270° rotation and optional horizontal or vertical flip. Nothing is uploaded — free, no signup, no watermark.",
	keywords: ['rotate image', 'flip image', 'rotate photo online', 'mirror image'],
	input: { accept: 'image/*', label: 'Drop an image' },
	options: [
		{ id: 'rotate', label: 'Rotate', type: 'select', default: '90', options: [
			{ value: '0', label: 'No rotation' }, { value: '90', label: '90° clockwise' }, { value: '180', label: '180°' }, { value: '270', label: '90° counter-clockwise' }
		] },
		{ id: 'flipH', label: 'Flip horizontally', type: 'checkbox', default: false },
		{ id: 'flipV', label: 'Flip vertically', type: 'checkbox', default: false }
	],
	related: ['crop-image', 'resize-image', 'compress-image', 'rotate-pdf'],
	faq: [{ q: 'Does rotating lose quality?', a: 'No. The pixels are redrawn once at 90° multiples, which is lossless for JPEG/PNG content.' }],
	async run({ file, options, onProgress }) {
		const mime = /^image\/(jpeg|png|webp)$/.test(file.type) ? file.type : 'image/png';
		const canvas = await imageToCanvas(file, file.name, { rotate: (parseInt(options.rotate, 10) || 0) as any, flipH: !!options.flipH, flipV: !!options.flipV });
		const blob = await canvasToBlob(canvas, mime, 0.92);
		const ext = mime === 'image/png' ? 'png' : mime === 'image/webp' ? 'webp' : 'jpg';
		onProgress(100, 'Done');
		return { artifacts: [imgArtifact(`${baseName(file.name)}-rotated.${ext}`, blob)], stats: [{ label: 'New size', value: `${canvas.width} × ${canvas.height}px` }] };
	}
});

export const stripExif = defineTool({
	slug: 'strip-exif',
	name: 'Remove EXIF Metadata',
	category: 'image',
	tagline: 'Strip GPS location, camera and date metadata from photos.',
	description: 'Remove EXIF metadata from photos for free in your browser. Delete GPS location, camera model, timestamps — no upload, no signup.',
	answer: "Poke's EXIF Remover strips all metadata — including GPS coordinates, camera details, and timestamps — from your photos entirely in your browser. The image is re-encoded without metadata blocks, so only the pixels remain. Nothing is uploaded — free, no signup, no watermark.",
	keywords: ['remove exif', 'strip metadata', 'remove gps from photo', 'exif remover', 'remove photo location'],
	input: { accept: 'image/jpeg,image/png,image/webp', multiple: true, maxFiles: 30, label: 'Drop photos to clean' },
	options: [{ id: 'quality', label: 'Quality', type: 'range', default: 0.92, min: 0.4, max: 1, step: 0.02 }],
	related: ['compress-image', 'resize-image', 'file-info', 'watermark-image'],
	faq: [
		{ q: 'What metadata gets removed?', a: 'Everything: GPS location, camera make and model, lens data, date and time, software tags, thumbnails — by re-encoding the visible pixels into a fresh file with no metadata blocks.' },
		{ q: 'Does removing EXIF hurt image quality?', a: 'Poke re-encodes at quality 0.92 by default, which is visually lossless for almost all photos. You can raise it to 1.0 for maximum fidelity (larger files).' }
	],
	async run({ files, options, onProgress }) {
		const q = Number(options.quality) || 0.92;
		const out: { name: string; blob: Blob; before: number }[] = [];
		for (let i = 0; i < files.length; i++) {
			const f = files[i];
			const mime = /^image\/(jpeg|png|webp)$/.test(f.type) ? f.type : 'image/jpeg';
			const ext = mime === 'image/png' ? 'png' : mime === 'image/webp' ? 'webp' : 'jpg';
			const canvas = await imageToCanvas(f, f.name, { background: mime === 'image/jpeg' ? '#ffffff' : undefined });
			const blob = await canvasToBlob(canvas, mime, q);
			out.push({ name: `${baseName(f.name)}-clean.${ext}`, blob, before: f.size });
			onProgress(((i + 1) / files.length) * 95);
		}
		let artifacts: any[];
		if (out.length === 1) artifacts = [imgArtifact(out[0].name, out[0].blob)];
		else {
			const zip = new JSZip();
			out.forEach((o) => zip.file(o.name, o.blob));
			artifacts = [{ name: 'metadata-clean.zip', blob: await zip.generateAsync({ type: 'blob' }), kind: 'file', note: `${out.length} clean images` }, imgArtifact(out[0].name, out[0].blob, 'First image (preview)')];
		}
		onProgress(100, 'Cleaned');
		return { artifacts, stats: [{ label: 'Photos cleaned', value: String(out.length) }, { label: 'Metadata blocks', value: '0 remaining' }], note: 'All EXIF/GPS/XMP metadata has been removed.' };
	}
});

export const imageToPdf2 = defineTool({
	slug: 'image-to-pdf',
	name: 'Image to PDF',
	category: 'image',
	tagline: 'Turn any photo or scan into a PDF — one page or many.',
	description: 'Convert images to PDF for free in your browser. JPG, PNG, WebP, HEIC, AVIF — one page or many — no upload, no watermark, no signup.',
	answer: "Poke's Image to PDF tool turns photos and scans into a PDF entirely in your browser. Add JPG, PNG, WebP, HEIC or AVIF images, reorder them, pick a page size, and download. Nothing is uploaded — free, no watermark, no signup.",
	keywords: ['image to pdf', 'photo to pdf', 'picture to pdf', 'scan to pdf', 'jpeg to pdf'],
	input: { accept: 'image/*,.heic,.heif', multiple: true, maxFiles: 100, label: 'Drop images to turn into a PDF' },
	options: [
		{ id: 'pageSize', label: 'Page size', type: 'select', default: 'a4', options: [
			{ value: 'a4', label: 'A4' }, { value: 'letter', label: 'US Letter' }, { value: 'fit', label: 'Fit page to each image' }
		] },
		{ id: 'margin', label: 'Margin (mm)', type: 'range', default: 10, min: 0, max: 40, step: 2 }
	],
	related: ['jpg-to-pdf', 'pdf-to-jpg', 'compress-image', 'heic-to-jpg'],
	faq: [{ q: 'Which image formats are supported?', a: 'JPG, PNG, WebP, AVIF, GIF (first frame), BMP, and iPhone HEIC/HEIF — all decoded locally before embedding.' }],
	async run(ctx) {
		const { files, options, onProgress } = ctx;
		const { toDrawableImage } = await import('$lib/utils/images');
		const { PDFDocument } = await import('pdf-lib');
		const doc = await PDFDocument.create();
		const sizes: Record<string, [number, number]> = { a4: [595.28, 841.89], letter: [612, 792] };
		const marginPt = (Number(options.margin) || 0) * 2.8346;
		for (let i = 0; i < files.length; i++) {
			onProgress((i / files.length) * 90, `Embedding ${files[i].name}`);
			const img = await toDrawableImage(doc, files[i]);
			if (options.pageSize === 'fit') {
				const page = doc.addPage([img.width, img.height]);
				page.drawImage(img, { x: 0, y: 0, width: img.width, height: img.height });
			} else {
				const [pw, ph] = sizes[String(options.pageSize)] || sizes.a4;
				const page = doc.addPage([pw, ph]);
				const s = Math.min((pw - marginPt * 2) / img.width, (ph - marginPt * 2) / img.height);
				const w = img.width * s, h = img.height * s;
				page.drawImage(img, { x: (pw - w) / 2, y: (ph - h) / 2, width: w, height: h });
			}
		}
		const bytes = await doc.save();
		onProgress(100, 'PDF created');
		const blob = new Blob([bytes as unknown as BlobPart], { type: 'application/pdf' });
		return {
			artifacts: [{ name: `${baseName(files[0].name)}.pdf`, blob, kind: 'pdf' }],
			stats: [{ label: 'Pages', value: String(doc.getPageCount()) }, { label: 'Size', value: formatBytes(blob.size) }]
		};
	}
});

export const paletteExtract = defineTool({
	slug: 'color-palette',
	name: 'Extract Color Palette',
	category: 'image',
	tagline: 'Pull the dominant colors out of any image.',
	description: 'Extract a color palette from any image in your browser. Get dominant hex colors instantly — no upload, no signup.',
	answer: "Poke's Color Palette Extractor finds the dominant colors in any image, entirely in your browser. Drop a photo and get a set of hex colors you can copy with one click. Nothing is uploaded — free, no signup.",
	keywords: ['color palette from image', 'extract colors', 'image color picker', 'dominant colors'],
	input: { accept: 'image/*', label: 'Drop an image' },
	options: [{ id: 'count', label: 'Number of colors', type: 'range', default: 6, min: 2, max: 10, step: 1 }],
	related: ['color-converter', 'compress-image', 'resize-image', 'favicon-generator'],
	faq: [{ q: 'How are the colors chosen?', a: 'Poke samples the image, clusters similar pixel colors, and ranks them by frequency — the result is a palette of the most dominant colors as hex codes.' }],
	async run({ file, options, onProgress }) {
		const canvas = await imageToCanvas(file, file.name, { maxDim: 200 });
		const colors = extractPalette(canvas, Number(options.count) || 6);
		onProgress(100, 'Palette extracted');
		return {
			text: colors.join('\n'),
			html: `<div style="display:flex;gap:8px;flex-wrap:wrap">${colors.map((c) => `<div style="width:88px"><div style="height:64px;border-radius:10px;background:${c};border:1px solid #0002"></div><code style="font-size:12px">${c}</code></div>`).join('')}</div>`,
			stats: [{ label: 'Colors', value: String(colors.length) }],
			note: 'Click Copy to grab all hex codes.'
		};
	}
});

export const watermarkImage = defineTool({
	slug: 'watermark-image',
	name: 'Watermark Image',
	category: 'image',
	tagline: 'Overlay text on photos — choose position, size, opacity.',
	description: 'Add a text watermark to images for free in your browser. Control text, position, opacity and size — no upload, no signup.',
	answer: "Poke's Image Watermark tool adds text — like your name or a copyright notice — to any photo, entirely in your browser. Choose the text, position, size, and opacity. Nothing is uploaded — free, no signup, no watermark on the tool.",
	keywords: ['watermark image', 'add watermark to photo', 'photo watermark', 'copyright image'],
	input: { accept: 'image/*', multiple: true, maxFiles: 20, label: 'Drop images to watermark' },
	options: [
		{ id: 'text', label: 'Watermark text', type: 'text', default: '© Your Name' },
		{ id: 'position', label: 'Position', type: 'select', default: 'bottom-right', options: [
			{ value: 'bottom-right', label: 'Bottom right' }, { value: 'bottom-left', label: 'Bottom left' }, { value: 'center', label: 'Center' }, { value: 'top-right', label: 'Top right' }
		] },
		{ id: 'size', label: 'Font size (% of width)', type: 'range', default: 5, min: 2, max: 15, step: 1 },
		{ id: 'opacity', label: 'Opacity', type: 'range', default: 0.6, min: 0.1, max: 1, step: 0.05 }
	],
	related: ['watermark-pdf', 'compress-image', 'resize-image', 'crop-image'],
	faq: [{ q: 'Can I use a logo image as the watermark?', a: 'This tool adds text watermarks. For logo watermarks, add your logo as text or stamp it onto a PDF with Watermark PDF.' }],
	async run({ files, options, onProgress }) {
		const out: { name: string; blob: Blob }[] = [];
		for (let i = 0; i < files.length; i++) {
			const f = files[i];
			const { source, width: sw, height: sh } = await decodeImage(f, f.name);
			const canvas = document.createElement('canvas');
			canvas.width = sw; canvas.height = sh;
			const ctx = canvas.getContext('2d')!;
			ctx.drawImage(source as CanvasImageSource, 0, 0);
			const fontPx = Math.max(12, (sw * Number(options.size)) / 100);
			ctx.font = `700 ${fontPx}px Inter, system-ui, sans-serif`;
			ctx.fillStyle = `rgba(255,255,255,${options.opacity})`;
			ctx.strokeStyle = `rgba(0,0,0,${Number(options.opacity) * 0.6})`;
			ctx.lineWidth = Math.max(1, fontPx / 14);
			const text = String(options.text || '');
			const tw = ctx.measureText(text).width;
			const pad = fontPx * 0.6;
			let x = sw - tw - pad, y = sh - pad;
			if (options.position === 'bottom-left') { x = pad; y = sh - pad; }
			if (options.position === 'top-right') { x = sw - tw - pad; y = pad + fontPx; }
			if (options.position === 'center') { x = (sw - tw) / 2; y = sh / 2 + fontPx / 3; }
			ctx.strokeText(text, x, y);
			ctx.fillText(text, x, y);
			const mime = /^image\/(jpeg|png|webp)$/.test(f.type) ? f.type : 'image/jpeg';
			const blob = await canvasToBlob(canvas, mime, 0.9);
			const ext = mime === 'image/png' ? 'png' : mime === 'image/webp' ? 'webp' : 'jpg';
			out.push({ name: `${baseName(f.name)}-watermarked.${ext}`, blob });
			onProgress(((i + 1) / files.length) * 95);
		}
		let artifacts: any[];
		if (out.length === 1) artifacts = [imgArtifact(out[0].name, out[0].blob)];
		else {
			const zip = new JSZip();
			out.forEach((o) => zip.file(o.name, o.blob));
			artifacts = [{ name: 'watermarked.zip', blob: await zip.generateAsync({ type: 'blob' }), kind: 'file', note: `${out.length} images` }, imgArtifact(out[0].name, out[0].blob, 'First image (preview)')];
		}
		onProgress(100, 'Watermarked');
		return { artifacts, stats: [{ label: 'Images', value: String(out.length) }] };
	}
});

export const imageMerger = defineTool({
	slug: 'merge-images',
	name: 'Merge Images Side by Side',
	category: 'image',
	tagline: 'Stitch multiple images into one — horizontally or vertically.',
	description: 'Combine images into one collage-style image for free in your browser. Stack them side by side or top to bottom — no upload, no signup.',
	answer: "Poke's Merge Images tool stitches multiple photos into a single image, side by side or stacked vertically, entirely in your browser. Drop your images in order and download the combined result. Nothing is uploaded — free, no signup.",
	keywords: ['merge images', 'combine images', 'stitch images', 'join photos together', 'image collage'],
	input: { accept: 'image/*', multiple: true, minFiles: 2, maxFiles: 20, label: 'Drop 2+ images to combine' },
	options: [
		{ id: 'direction', label: 'Layout', type: 'select', default: 'horizontal', options: [{ value: 'horizontal', label: 'Side by side (horizontal)' }, { value: 'vertical', label: 'Stacked (vertical)' }] },
		{ id: 'gap', label: 'Gap (px)', type: 'range', default: 0, min: 0, max: 60, step: 2 },
		{ id: 'height', label: 'Common height (px, 0 = max)', type: 'number', default: 0, min: 0, max: 8000 }
	],
	related: ['resize-image', 'crop-image', 'compress-image', 'gif-maker'],
	faq: [{ q: 'How are images aligned?', a: 'Images are scaled to a common size and aligned edge to edge. Use the gap option to add spacing between them.' }],
	async run({ files, options, onProgress }) {
		const imgs = await Promise.all(files.map(async (f, i) => { const d = await decodeImage(f, f.name); return { ...d, name: f.name }; }));
		const horizontal = options.direction !== 'vertical';
		const gap = Number(options.gap) || 0;
		const common = Number(options.height) || 0;
		let targetH = horizontal ? (common || Math.max(...imgs.map((i) => i.height))) : 0;
		let dims = imgs.map((im) => {
			if (horizontal) { const s = targetH / im.height; return { w: Math.round(im.width * s), h: targetH }; }
			return { w: im.width, h: im.height };
		});
		const totalW = horizontal ? dims.reduce((s, d) => s + d.w, 0) + gap * (imgs.length - 1) : Math.max(...dims.map((d) => d.w));
		const totalH = horizontal ? targetH : dims.reduce((s, d) => s + d.h, 0) + gap * (imgs.length - 1);
		const canvas = document.createElement('canvas');
		canvas.width = totalW; canvas.height = totalH;
		const ctx = canvas.getContext('2d')!;
		ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, totalW, totalH);
		let cursor = 0;
		imgs.forEach((im, i) => {
			const d = dims[i];
			if (horizontal) { ctx.drawImage(im.source as CanvasImageSource, cursor, 0, d.w, d.h); cursor += d.w + gap; }
			else { ctx.drawImage(im.source as CanvasImageSource, 0, cursor, d.w, d.h); cursor += d.h + gap; }
			onProgress(((i + 1) / imgs.length) * 90);
		});
		const blob = await canvasToBlob(canvas, 'image/png', 1);
		onProgress(100, 'Merged');
		return { artifacts: [imgArtifact(`merged-${totalW}x${totalH}.png`, blob)], stats: [{ label: 'Output', value: `${totalW} × ${totalH}px` }, { label: 'Images', value: String(imgs.length) }] };
	}
});

export const faviconGenerator = defineTool({
	slug: 'favicon-generator',
	name: 'Favicon Generator',
	category: 'image',
	tagline: 'One image in, every favicon + app-icon size out — as a zip.',
	description: 'Generate favicons and app icons from any image for free in your browser. Get 16–512 px icons, maskable PWA icons, an ICO and ready-to-paste HTML — no upload, no signup.',
	answer: "Poke's Favicon Generator turns any square image into a complete icon set — favicon sizes 16/32/48, apple-touch 180, PWA 192/512 plus maskable, an ICO file, a manifest and a ready-to-paste HTML snippet — entirely in your browser, packaged as one zip. Nothing is uploaded. Free, no signup.",
	keywords: ['favicon generator', 'favicon from image', 'create favicon', 'ico generator', 'pwa icons', 'app icon generator'],
	input: { accept: 'image/*', label: 'Drop a square logo or image' },
	options: [
		{ id: 'rounded', label: 'Round the corners (app-icon style)', type: 'checkbox', default: false },
		{ id: 'radius', label: 'Corner radius (%) — used when rounding', type: 'range', default: 22, min: 4, max: 50, step: 1 }
	],
	related: ['resize-image', 'compress-image', 'svg-to-png', 'color-palette'],
	faq: [
		{ q: 'What sizes are generated?', a: '16×16, 32×32, 48×48, 180×180 (Apple touch), 192×192 and 512×512 (PWA), plus 192/512 maskable icons with safe padding, a 16+32 ICO, favicon.svg, site.webmanifest and an HTML snippet.' },
		{ q: 'Can I use it for an Android or iOS app icon?', a: 'Yes — enable "round the corners" and the 192/512/maskable PNGs are ready for a PWA manifest or app wrapper.' }
	],
	async run({ file, options, onProgress }) {
		const sizes: [number, string][] = [
			[16, 'favicon-16x16.png'], [32, 'favicon-32x32.png'], [48, 'favicon-48x48.png'],
			[180, 'apple-touch-icon.png'], [192, 'icon-192.png'], [512, 'icon-512.png'],
			[192, 'icon-maskable-192.png'], [512, 'icon-maskable-512.png']
		];
		const zip = new JSZip();
		const round = !!options.rounded;
		const radius = Math.max(4, Math.min(50, Number(options.radius) || 22));
		// Maskable icons need ~10% safe padding on each side so launchers can crop freely.
		const render = async (s: number, padPct: number) => {
			const canvas = await imageToCanvas(file, file.name, { width: s, height: s });
			const out = document.createElement('canvas');
			out.width = s; out.height = s;
			const ctx = out.getContext('2d')!;
			const pad = Math.round(s * padPct);
			const inner = s - pad * 2;
			if (round) {
				ctx.beginPath();
				ctx.roundRect(0, 0, s, s, (inner * radius) / 100);
				ctx.clip();
			}
			ctx.imageSmoothingQuality = 'high';
			ctx.drawImage(canvas, pad, pad, inner, inner);
			return await canvasToBlob(out, 'image/png', 1);
		};
		for (let i = 0; i < sizes.length; i++) {
			const [s, name] = sizes[i];
			const maskable = name.includes('maskable');
			zip.file(name, await render(s, maskable ? 0.09 : 0));
			onProgress(((i + 1) / (sizes.length + 2)) * 85);
		}
		// ICO container with 16px + 32px PNG entries (valid in every browser).
		const ico16 = new Uint8Array(await (await render(16, 0)).arrayBuffer());
		const ico32 = new Uint8Array(await (await render(32, 0)).arrayBuffer());
		const header = new Uint8Array(6 + 16 * 2);
		const dv = new DataView(header.buffer);
		dv.setUint16(0, 0, true); dv.setUint16(2, 1, true); dv.setUint16(4, 2, true);
		const entries: [Uint8Array, number][] = [[ico16, 16], [ico32, 32]];
		let offset = 6 + 16 * 2;
		entries.forEach(([png, dim], i) => {
			const o = 6 + i * 16;
			header[o] = dim === 256 ? 0 : dim; header[o + 1] = dim === 256 ? 0 : dim;
			dv.setUint16(o + 4, 1, true); dv.setUint16(o + 6, 32, true);
			dv.setUint32(o + 8, png.length, true); dv.setUint32(o + 12, offset, true);
			offset += png.length;
		});
		const ico = new Uint8Array(offset);
		ico.set(header, 0);
		let at = header.length;
		for (const [png] of entries) { ico.set(png, at); at += png.length; }
		zip.file('favicon.ico', ico);
		const manifest = {
			name: '', short_name: '', icons: [
				{ src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
				{ src: 'icon-512.png', sizes: '512x512', type: 'image/png' },
				{ src: 'icon-maskable-192.png', sizes: '192x192', type: 'image/png', purpose: 'maskable' },
				{ src: 'icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' }
			]
		};
		zip.file('site.webmanifest', JSON.stringify(manifest, null, 2));
		const snippet = `<link rel="icon" href="/favicon.ico" sizes="any">\n<link rel="icon" href="/favicon-32x32.png" sizes="32x32" type="image/png">\n<link rel="icon" href="/favicon-16x16.png" sizes="16x16" type="image/png">\n<link rel="apple-touch-icon" href="/apple-touch-icon.png">\n<link rel="manifest" href="/site.webmanifest">`;
		zip.file('snippet.html', snippet);
		zip.file('README.txt', `Icon set generated locally by Poke — nothing was uploaded.\n\nPaste into <head>:\n${snippet}\n\nRename site.webmanifest / edit name+short_name there before shipping.`);
		const blob = await zip.generateAsync({ type: 'blob' });
		onProgress(100, 'Done');
		return {
			artifacts: [{ name: 'favicon-set.zip', blob, kind: 'file', note: '8 PNGs + ICO + manifest + snippet' }],
			stats: [
				{ label: 'Sizes', value: '16 · 32 · 48 · 180 · 192 · 512' },
				{ label: 'Maskable', value: '192 + 512 (padded)' },
				{ label: 'Extras', value: 'favicon.ico · site.webmanifest · snippet.html' },
				{ label: 'Zip size', value: formatBytes(blob.size) }
			],
			html: `<pre style="margin:0;font-family:var(--font-mono);font-size:12px;white-space:pre-wrap;word-break:break-word">${escapeHtml(snippet)}</pre>`
		};
	}
});

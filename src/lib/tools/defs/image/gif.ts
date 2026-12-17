import { defineTool } from '../../engine';
import { formatBytes } from '$lib/utils/format';
import { decodeImage } from '$lib/utils/images';

export const gifMaker = defineTool({
	slug: 'gif-maker',
	name: 'GIF Maker from Images',
	category: 'image',
	tagline: 'Turn a set of images into an animated GIF slideshow.',
	description: 'Make an animated GIF from images for free in your browser. Choose frame delay and size — no upload, no watermark, no signup.',
	answer: "Poke's GIF Maker turns a handful of images into an animated GIF, entirely in your browser — pick the frame delay, output width, and order, then download. Nothing is uploaded — free, no watermark.",
	keywords: ['gif maker', 'images to gif', 'create gif from photos', 'animated gif maker', 'photo slideshow gif'],
	input: { accept: 'image/*', multiple: true, minFiles: 2, maxFiles: 50, label: 'Drop 2+ images in the order you want them to play' },
	options: [
		{ id: 'delay', label: 'Frame delay (ms)', type: 'range', default: 500, min: 50, max: 3000, step: 50 },
		{ id: 'width', label: 'Output width (px)', type: 'select', default: '480', options: [{ value: '320', label: '320 px' }, { value: '480', label: '480 px' }, { value: '640', label: '640 px' }] },
		{ id: 'loop', label: 'Loop forever', type: 'checkbox', default: true }
	],
	related: ['video-to-gif', 'merge-images', 'resize-image', 'compress-image'],
	faq: [{ q: 'How many images can I use?', a: 'Up to 50. More images at a larger width means a bigger GIF — 10–20 frames at 480 px is the sweet spot.' }],
	async run({ files, options, onProgress }) {
		const targetW = parseInt(String(options.width), 10) || 480;
		const delay = Number(options.delay) || 500;
		const gifenc: any = await import('gifenc');
		const gif = gifenc.GIFEncoder();
		let outW = targetW, outH = 0;
		// First pass: compute common height from first image aspect
		const first = await decodeImage(files[0], files[0].name);
		outH = Math.max(2, Math.round((first.height / first.width) * outW / 2) * 2);
		const canvas = document.createElement('canvas');
		canvas.width = outW; canvas.height = outH;
		const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
		for (let i = 0; i < files.length; i++) {
			const { source } = await decodeImage(files[i], files[i].name);
			ctx.fillStyle = '#ffffff';
			ctx.fillRect(0, 0, outW, outH);
			ctx.drawImage(source as CanvasImageSource, 0, 0, outW, outH);
			const data = ctx.getImageData(0, 0, outW, outH).data;
			const palette = gifenc.quantize(data, 256, { format: 'rgb444' });
			const index = gifenc.applyPalette(data, palette, { format: 'rgb444' });
			gif.writeFrame(index, outW, outH, { palette, delay, repeat: options.loop ? 0 : -1 });
			onProgress(((i + 1) / files.length) * 92, `Frame ${i + 1} of ${files.length}`);
		}
		gif.finish();
		const bytes: Uint8Array = gif.bytes();
		const blob = new Blob([bytes as BlobPart], { type: 'image/gif' });
		onProgress(100, 'GIF created');
		return { artifacts: [{ name: 'animation.gif', blob, kind: 'image' }], stats: [{ label: 'Frames', value: String(files.length) }, { label: 'Size', value: `${outW} × ${outH}px` }, { label: 'File size', value: formatBytes(blob.size) }] };
	}
});

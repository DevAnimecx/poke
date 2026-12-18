import { q, num, fmt, round } from '../../quick';
import { baseName, formatBytes } from '$lib/utils/format';
import { decodeImage, imageToCanvas, canvasToBlob } from '$lib/utils/images';

const IMG_ACCEPT = 'image/*,.heic,.heif,.avif';

async function canvasOut(canvas: HTMLCanvasElement, mime: string, quality: number, name: string, kind: 'image' = 'image') {
	const blob = await canvasToBlob(canvas, mime, quality);
	return { name, blob, kind };
}

export const collageMaker = q({
	slug: 'photo-collage-maker',
	name: 'Photo Collage Maker',
	cat: 'image',
	tag: 'Combine photos into a grid collage with spacing, background colour and rounded corners.',
	input: { accept: IMG_ACCEPT, multiple: true, minFiles: 2, maxFiles: 25, label: 'Drop 2–25 photos' },
	options: [
		{ id: 'cols', label: 'Columns', type: 'number', default: 3, min: 1, max: 8 },
		{ id: 'gap', label: 'Gap between photos (px)', type: 'number', default: 12, min: 0, max: 100 },
		{ id: 'pad', label: 'Outer padding (px)', type: 'number', default: 16, min: 0, max: 200 },
		{ id: 'cell', label: 'Cell size (px, square cells)', type: 'number', default: 600, min: 100, max: 2000 },
		{ id: 'bg', label: 'Background colour', type: 'text', default: '#ffffff' },
		{ id: 'radius', label: 'Corner radius (px)', type: 'number', default: 16, min: 0, max: 200 },
		{ id: 'fit', label: 'Photo fit', type: 'select', default: 'cover', options: [{ value: 'cover', label: 'Cover (crop to fill)' }, { value: 'contain', label: 'Contain (letterbox)' }] }
	],
	keywords: ['photo collage maker', 'collage generator', 'grid photo', 'combine photos'],
	related: ['merge-images', 'image-grid-maker', 'gif-maker', 'image-sprite'],
	run: async ({ files, options, onProgress }) => {
		const cols = Math.max(1, Math.round(num(options.cols, 'cols', 3)));
		const gap = num(options.gap, 'gap', 12), pad = num(options.pad, 'pad', 16);
		const cell = num(options.cell, 'cell', 600), radius = num(options.radius, 'radius', 16);
		const rows = Math.ceil(files.length / cols);
		const W = pad * 2 + cols * cell + (cols - 1) * gap;
		const H = pad * 2 + rows * cell + (rows - 1) * gap;
		if (W > 8000 || H > 8000) throw new Error('Collage would exceed 8000px — reduce cell size or columns.');
		const canvas = document.createElement('canvas');
		canvas.width = W; canvas.height = H;
		const ctx = canvas.getContext('2d')!;
		ctx.fillStyle = String(options.bg || '#ffffff');
		ctx.fillRect(0, 0, W, H);
		for (let i = 0; i < files.length; i++) {
			const { source, width, height } = await decodeImage(files[i], files[i].name);
			const cx = pad + (i % cols) * (cell + gap), cy = pad + Math.floor(i / cols) * (cell + gap);
			ctx.save();
			ctx.beginPath();
			ctx.roundRect(cx, cy, cell, cell, radius);
			ctx.clip();
			if (options.fit === 'contain') { ctx.fillStyle = '#f1f5f9'; ctx.fillRect(cx, cy, cell, cell); }
			const s = options.fit === 'contain' ? Math.min(cell / width, cell / height) : Math.max(cell / width, cell / height);
			const dw = width * s, dh = height * s;
			ctx.drawImage(source as CanvasImageSource, cx + (cell - dw) / 2, cy + (cell - dh) / 2, dw, dh);
			ctx.restore();
			onProgress(((i + 1) / files.length) * 90, `Photo ${i + 1}/${files.length}`);
		}
		const art = await canvasOut(canvas, 'image/png', 0.92, 'collage.png');
		return { artifacts: [art], stats: [{ label: 'Photos', value: String(files.length) }, { label: 'Grid', value: `${cols} × ${rows}` }, { label: 'Output', value: `${W} × ${H}px` }, { label: 'Size', value: formatBytes(art.blob.size) }] };
	}
});

export const passportPhoto = q({
	slug: 'passport-photo-maker',
	name: 'Passport / ID Photo Maker',
	cat: 'image',
	tag: 'Crop a photo to standard passport sizes with white background padding — print-ready.',
	input: { accept: IMG_ACCEPT, label: 'Drop a passport-style photo (head & shoulders, facing camera)' },
	options: [
		{ id: 'size', label: 'Photo size', type: 'select', default: 'india', options: [
			{ value: 'india', label: 'India / most countries 35 × 45 mm' }, { value: 'us', label: 'US 2 × 2 in (51 × 51 mm)' }, { value: 'eu', label: 'EU / Schengen 35 × 45 mm' }, { value: 'uk', label: 'UK 35 × 45 mm' }, { value: 'china', label: 'China 33 × 48 mm' }, { value: 'japan', label: 'Japan 35 × 45 mm' }
		] },
		{ id: 'dpi', label: 'Print resolution (DPI)', type: 'select', default: '300', options: [{ value: '300', label: '300 DPI (standard)' }, { value: '600', label: '600 DPI (high)' }] },
		{ id: 'sheet', label: 'Also output a printable 4×6 sheet with copies', type: 'checkbox', default: true }
	],
	keywords: ['passport photo maker', 'id photo size', 'passport size photo online'],
	related: ['crop-image', 'resize-image', 'photo-collage-maker', 'image-to-pdf'],
	run: async ({ files, options, onProgress }) => {
		const dims: Record<string, [number, number]> = { india: [35, 45], us: [51, 51], eu: [35, 45], uk: [35, 45], china: [33, 48], japan: [35, 45] };
		const [wmm, hmm] = dims[String(options.size)] ?? dims.india;
		const dpi = num(options.dpi, 'dpi', 300);
		const W = Math.round((wmm / 25.4) * dpi), H = Math.round((hmm / 25.4) * dpi);
		const { source, width, height } = await decodeImage(files[0], files[0].name);
		onProgress(40, 'Cropping to spec…');
		const canvas = document.createElement('canvas');
		canvas.width = W; canvas.height = H;
		const ctx = canvas.getContext('2d')!;
		ctx.fillStyle = '#ffffff';
		ctx.fillRect(0, 0, W, H);
		// centre crop
		const s = Math.max(W / width, H / height);
		const sw = W / s, sh = H / s;
		ctx.drawImage(source as CanvasImageSource, (width - sw) / 2, (height - sh) / 2, sw, sh, 0, 0, W, H);
		const main = await canvasOut(canvas, 'image/jpeg', 0.94, `passport-${wmm}x${hmm}mm.jpg`);
		const artifacts = [main];
		if (options.sheet) {
			const SD = 300, SW = 4 * SD, SH = 6 * SD;
			const sheet = document.createElement('canvas');
			sheet.width = SW; sheet.height = SH;
			const sc = sheet.getContext('2d')!;
			sc.fillStyle = '#ffffff'; sc.fillRect(0, 0, SW, SH);
			const cols = Math.floor(SW / W), rows = Math.floor(SH / H);
			for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) sc.drawImage(canvas, c * W, r * H);
			artifacts.push(await canvasOut(sheet, 'image/jpeg', 0.94, 'passport-print-sheet-4x6.jpg'));
		}
		return {
			artifacts,
			stats: [{ label: 'Size', value: `${wmm} × ${hmm} mm` }, { label: 'Pixels', value: `${W} × ${H}px` }, { label: 'DPI', value: String(dpi) }, { label: 'Sheet copies', value: options.sheet ? `${Math.floor(1200 / W) * Math.floor(1800 / H)} per 4×6` : '—' }]
		};
	}
});

export const imageBlur = q({
	slug: 'blur-image',
	name: 'Blur Image (Gaussian)',
	cat: 'image',
	tag: 'Blur a whole photo or just the background — adjustable strength.',
	input: { accept: IMG_ACCEPT, label: 'Drop an image' },
	options: [
		{ id: 'radius', label: 'Blur radius (px)', type: 'range', default: 12, min: 1, max: 80, step: 1 },
		{ id: 'mode', label: 'Blur area', type: 'select', default: 'full', options: [{ value: 'full', label: 'Whole image' }, { value: 'edges', label: 'Edges only (vignette blur)' }, { value: 'keepcenter', label: 'Sharp centre band, blurred top/bottom' }] },
		{ id: 'format', label: 'Output', type: 'select', default: 'png', options: [{ value: 'png', label: 'PNG' }, { value: 'jpeg', label: 'JPG' }, { value: 'webp', label: 'WebP' }] }
	],
	keywords: ['blur image', 'blur photo online', 'gaussian blur image', 'censor photo'],
	related: ['pixelate-image', 'sharpen-image', 'compress-image', 'watermark-image'],
	run: async ({ files, options, onProgress }) => {
		onProgress(20, 'Loading image…');
		const canvas = await imageToCanvas(files[0], files[0].name);
		const ctx = canvas.getContext('2d')!;
		const r = num(options.radius, 'radius', 12);
		const W = canvas.width, H = canvas.height;
		if (options.mode === 'full') {
			// Draw into a padded canvas (edges extended) so the blur has real pixels to sample, then crop the centre.
			const pad = Math.ceil(r * 3);
			const tmp = document.createElement('canvas');
			tmp.width = W + pad * 2; tmp.height = H + pad * 2;
			const tc = tmp.getContext('2d')!;
			tc.drawImage(canvas, pad, pad);
			tc.drawImage(canvas, 0, 0, W, 1, pad, 0, W, pad);            // top edge stretch
			tc.drawImage(canvas, 0, H - 1, W, 1, pad, H + pad, W, pad);   // bottom edge stretch
			tc.drawImage(canvas, 0, 0, 1, H, 0, pad, pad, H);             // left edge stretch
			tc.drawImage(canvas, W - 1, 0, 1, H, W + pad, pad, pad, H);   // right edge stretch
			const out = document.createElement('canvas');
			out.width = W; out.height = H;
			const c2 = out.getContext('2d')!;
			c2.filter = `blur(${r}px)`;
			c2.drawImage(tmp, -pad, -pad);
			c2.filter = 'none';
			const art = await canvasOut(out, mimeOf(String(options.format)), 0.92, `${baseName(files[0].name)}-blurred.${extOf(String(options.format))}`);
			return { artifacts: [art], stats: [{ label: 'Blur radius', value: `${r}px` }, { label: 'Size', value: `${W} × ${H}px` }, { label: 'File size', value: formatBytes(art.blob.size) }, { label: 'Mode', value: 'Full image' }] };
		}
		// edges / keepcenter: blur copy and composite with gradient mask
		const blur = document.createElement('canvas'); blur.width = W; blur.height = H;
		const bc = blur.getContext('2d')!;
		bc.filter = `blur(${r}px)`;
		bc.drawImage(canvas, 0, 0);
		bc.filter = 'none';
		ctx.save();
		let grad: CanvasGradient;
		if (options.mode === 'keepcenter') {
			grad = ctx.createLinearGradient(0, 0, 0, H);
			grad.addColorStop(0, 'rgba(0,0,0,1)'); grad.addColorStop(0.25, 'rgba(0,0,0,0)'); grad.addColorStop(0.75, 'rgba(0,0,0,0)'); grad.addColorStop(1, 'rgba(0,0,0,1)');
			ctx.fillStyle = grad; ctx.globalCompositeOperation = 'source-over';
			// use gradient as alpha mask via offscreen
			const mask = document.createElement('canvas'); mask.width = W; mask.height = H;
			const mc = mask.getContext('2d')!;
			const mg = mc.createLinearGradient(0, 0, 0, H);
			mg.addColorStop(0, 'rgba(0,0,0,1)'); mg.addColorStop(0.22, 'rgba(0,0,0,0)'); mg.addColorStop(0.78, 'rgba(0,0,0,0)'); mg.addColorStop(1, 'rgba(0,0,0,1)');
			mc.fillStyle = mg; mc.fillRect(0, 0, W, H);
			mc.globalCompositeOperation = 'source-in';
			mc.drawImage(blur, 0, 0);
			ctx.restore();
			ctx.drawImage(mask, 0, 0);
		} else {
			const rg = ctx.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.28, W / 2, H / 2, Math.max(W, H) * 0.62);
			rg.addColorStop(0, 'rgba(0,0,0,0)'); rg.addColorStop(1, 'rgba(0,0,0,1)');
			const mask = document.createElement('canvas'); mask.width = W; mask.height = H;
			const mc = mask.getContext('2d')!;
			mc.fillStyle = rg; mc.fillRect(0, 0, W, H);
			mc.globalCompositeOperation = 'source-in';
			mc.drawImage(blur, 0, 0);
			ctx.restore();
			ctx.drawImage(mask, 0, 0);
		}
		const art = await canvasOut(canvas, mimeOf(String(options.format)), 0.92, `${baseName(files[0].name)}-blurred.${extOf(String(options.format))}`);
		return { artifacts: [art], stats: [{ label: 'Blur radius', value: `${r}px` }, { label: 'Size', value: `${W} × ${H}px` }, { label: 'File size', value: formatBytes(art.blob.size) }, { label: 'Mode', value: String(options.mode) }] };
	}
});

function mimeOf(f: string) { return f === 'jpeg' ? 'image/jpeg' : f === 'webp' ? 'image/webp' : 'image/png'; }
function extOf(f: string) { return f === 'jpeg' ? 'jpg' : f; }

export const pixelateImage = q({
	slug: 'pixelate-image',
	name: 'Pixelate Image / Mosaic Censor',
	cat: 'image',
	tag: 'Censor faces, names or licence plates with a clean pixel-mosaic effect.',
	input: { accept: IMG_ACCEPT, label: 'Drop an image to pixelate' },
	options: [
		{ id: 'block', label: 'Pixel block size (px)', type: 'range', default: 16, min: 4, max: 80, step: 2 },
		{ id: 'region', label: 'Region to pixelate', type: 'select', default: 'full', options: [{ value: 'full', label: 'Whole image' }, { value: 'center', label: 'Centre square (faces)' }, { value: 'top', label: 'Top strip (names/headers)' }, { value: 'bottom', label: 'Bottom strip' }] },
		{ id: 'format', label: 'Output', type: 'select', default: 'png', options: [{ value: 'png', label: 'PNG' }, { value: 'jpeg', label: 'JPG' }, { value: 'webp', label: 'WebP' }] }
	],
	keywords: ['pixelate image', 'censor photo', 'mosaic blur', 'blur face online'],
	related: ['blur-image', 'sharpen-image', 'compress-image'],
	run: async ({ files, options }) => {
		const canvas = await imageToCanvas(files[0], files[0].name);
		const ctx = canvas.getContext('2d')!;
		const block = num(options.block, 'block', 16);
		const W = canvas.width, H = canvas.height;
		const region = String(options.region);
		let rx = 0, ry = 0, rw = W, rh = H;
		if (region === 'center') { const s = Math.min(W, H) * 0.5; rx = (W - s) / 2; ry = (H - s) / 2; rw = s; rh = s; }
		else if (region === 'top') { rh = H * 0.25; }
		else if (region === 'bottom') { ry = H * 0.75; rh = H * 0.25; }
		const sw = Math.max(1, Math.round(rw)), sh = Math.max(1, Math.round(rh));
		const small = document.createElement('canvas');
		small.width = Math.max(1, Math.round(sw / block));
		small.height = Math.max(1, Math.round(sh / block));
		const sc = small.getContext('2d')!;
		sc.drawImage(canvas, rx, ry, sw, sh, 0, 0, small.width, small.height);
		ctx.imageSmoothingEnabled = false;
		ctx.drawImage(small, 0, 0, small.width, small.height, rx, ry, sw, sh);
		const art = await canvasOut(canvas, mimeOf(String(options.format)), 0.92, `${baseName(files[0].name)}-pixelated.${extOf(String(options.format))}`);
		return { artifacts: [art], stats: [{ label: 'Block size', value: `${block}px` }, { label: 'Region', value: region }, { label: 'Output', value: `${W} × ${H}px` }, { label: 'Size', value: formatBytes(art.blob.size) }] };
	}
});

export const sharpenImage = q({
	slug: 'sharpen-image',
	name: 'Sharpen Image',
	cat: 'image',
	tag: 'Unsharp-mask sharpening to rescue soft or slightly blurry photos.',
	input: { accept: IMG_ACCEPT, label: 'Drop an image to sharpen' },
	options: [
		{ id: 'amount', label: 'Sharpening amount (%)', type: 'range', default: 80, min: 10, max: 250, step: 10 },
		{ id: 'radius', label: 'Radius (px)', type: 'range', default: 2, min: 1, max: 8, step: 1 },
		{ id: 'format', label: 'Output', type: 'select', default: 'jpeg', options: [{ value: 'jpeg', label: 'JPG' }, { value: 'png', label: 'PNG' }, { value: 'webp', label: 'WebP' }] }
	],
	keywords: ['sharpen image', 'unsharp mask', 'make photo clearer'],
	related: ['blur-image', 'image-upscale', 'compress-image', 'resize-image'],
	run: async ({ files, options }) => {
		const canvas = await imageToCanvas(files[0], files[0].name);
		const W = canvas.width, H = canvas.height;
		const amount = num(options.amount, 'amount', 80) / 100;
		const radius = num(options.radius, 'radius', 2);
		const ctx = canvas.getContext('2d')!;
		const src = ctx.getImageData(0, 0, W, H);
		// blurred copy
		const blurC = document.createElement('canvas'); blurC.width = W; blurC.height = H;
		const bc = blurC.getContext('2d')!;
		bc.filter = `blur(${radius}px)`;
		bc.drawImage(canvas, 0, 0);
		bc.filter = 'none';
		const blurD = bc.getImageData(0, 0, W, H);
		const out = ctx.createImageData(W, H);
		for (let i = 0; i < src.data.length; i += 4) {
			for (let k = 0; k < 3; k++) {
				const o = src.data[i + k], b = blurD.data[i + k];
				out.data[i + k] = Math.max(0, Math.min(255, o + amount * (o - b)));
			}
			out.data[i + 3] = src.data[i + 3];
		}
		ctx.putImageData(out, 0, 0);
		const art = await canvasOut(canvas, mimeOf(String(options.format)), 0.93, `${baseName(files[0].name)}-sharpened.${extOf(String(options.format))}`);
		return { artifacts: [art], stats: [{ label: 'Amount', value: `${Math.round(amount * 100)}%` }, { label: 'Radius', value: `${radius}px` }, { label: 'Output', value: `${W} × ${H}px` }, { label: 'Size', value: formatBytes(art.blob.size) }] };
	}
});

export const circleCrop = q({
	slug: 'circle-crop-image',
	name: 'Circle Crop Image (Round Profile Picture)',
	cat: 'image',
	tag: 'Crop any photo into a perfect circle PNG with transparency — for avatars.',
	input: { accept: IMG_ACCEPT, label: 'Drop an image' },
	options: [
		{ id: 'size', label: 'Output size (px)', type: 'select', default: '512', options: [{ value: '256', label: '256 × 256' }, { value: '512', label: '512 × 512' }, { value: '1024', label: '1024 × 1024' }] },
		{ id: 'border', label: 'Border width (px)', type: 'number', default: 0, min: 0, max: 60 },
		{ id: 'borderColor', label: 'Border colour', type: 'text', default: '#ffffff' },
		{ id: 'bg', label: 'Background', type: 'select', default: 'transparent', options: [{ value: 'transparent', label: 'Transparent' }, { value: 'white', label: 'White' }, { value: 'black', label: 'Black' }] }
	],
	keywords: ['circle crop', 'round profile picture', 'circular crop image', 'avatar maker'],
	related: ['crop-image', 'favicon-generator', 'resize-image', 'watermark-image'],
	run: async ({ files, options }) => {
		const { source, width, height } = await decodeImage(files[0], files[0].name);
		const S = num(options.size, 'size', 512);
		const bw = num(options.border, 'border', 0);
		const canvas = document.createElement('canvas');
		canvas.width = S; canvas.height = S;
		const ctx = canvas.getContext('2d')!;
		if (options.bg !== 'transparent') { ctx.fillStyle = options.bg === 'white' ? '#ffffff' : '#000000'; ctx.fillRect(0, 0, S, S); }
		const side = Math.min(width, height);
		ctx.save();
		ctx.beginPath();
		ctx.arc(S / 2, S / 2, S / 2, 0, Math.PI * 2);
		ctx.clip();
		ctx.drawImage(source as CanvasImageSource, (width - side) / 2, (height - side) / 2, side, side, 0, 0, S, S);
		ctx.restore();
		if (bw > 0) {
			ctx.strokeStyle = String(options.borderColor || '#ffffff');
			ctx.lineWidth = bw;
			ctx.beginPath();
			ctx.arc(S / 2, S / 2, S / 2 - bw / 2, 0, Math.PI * 2);
			ctx.stroke();
		}
		const art = await canvasOut(canvas, 'image/png', 0.95, `${baseName(files[0].name)}-circle.png`);
		return { artifacts: [art], stats: [{ label: 'Output', value: `${S} × ${S}px` }, { label: 'Border', value: `${bw}px` }, { label: 'Background', value: String(options.bg) }, { label: 'Size', value: formatBytes(art.blob.size) }] };
	}
});

export const roundedCorners = q({
	slug: 'rounded-corners-image',
	name: 'Rounded Corners Image',
	cat: 'image',
	tag: 'Round the corners of any image with transparent edges — pick radius and padding.',
	input: { accept: IMG_ACCEPT, label: 'Drop an image' },
	options: [
		{ id: 'radius', label: 'Corner radius (% of shorter side)', type: 'range', default: 12, min: 1, max: 50, step: 1 },
		{ id: 'format', label: 'Output', type: 'select', default: 'png', options: [{ value: 'png', label: 'PNG (transparency)' }, { value: 'webp', label: 'WebP (transparency)' }] }
	],
	keywords: ['rounded corners image', 'round image corners png', 'rounded photo'],
	related: ['circle-crop-image', 'blur-image', 'add-border-to-image', 'resize-image'],
	run: async ({ files, options }) => {
		const canvas = await imageToCanvas(files[0], files[0].name);
		const W = canvas.width, H = canvas.height;
		const out = document.createElement('canvas'); out.width = W; out.height = H;
		const ctx = out.getContext('2d')!;
		const r = (Math.min(W, H) * num(options.radius, 'radius', 12)) / 100;
		ctx.beginPath();
		ctx.roundRect(0, 0, W, H, r);
		ctx.clip();
		ctx.drawImage(canvas, 0, 0);
		const art = await canvasOut(out, options.format === 'webp' ? 'image/webp' : 'image/png', 0.95, `${baseName(files[0].name)}-rounded.${options.format === 'webp' ? 'webp' : 'png'}`);
		return { artifacts: [art], stats: [{ label: 'Radius', value: `${round(r, 0)}px` }, { label: 'Output', value: `${W} × ${H}px` }, { label: 'Transparency', value: 'Yes' }, { label: 'Size', value: formatBytes(art.blob.size) }] };
	}
});

export const borderImage = q({
	slug: 'add-border-to-image',
	name: 'Add Border / Frame to Image',
	cat: 'image',
	tag: 'Add a clean border or polaroid-style frame with adjustable colour and width.',
	input: { accept: IMG_ACCEPT, label: 'Drop an image' },
	options: [
		{ id: 'width', label: 'Border width (% of image)', type: 'range', default: 4, min: 1, max: 30, step: 1 },
		{ id: 'color', label: 'Border colour', type: 'text', default: '#ffffff' },
		{ id: 'style', label: 'Style', type: 'select', default: 'plain', options: [{ value: 'plain', label: 'Plain frame' }, { value: 'polaroid', label: 'Polaroid (thick bottom)' }, { value: 'rounded', label: 'Rounded frame' }] },
		{ id: 'format', label: 'Output', type: 'select', default: 'jpeg', options: [{ value: 'jpeg', label: 'JPG' }, { value: 'png', label: 'PNG' }] }
	],
	keywords: ['add border to photo', 'photo frame online', 'polaroid frame', 'picture border'],
	related: ['rounded-corners-image', 'watermark-image', 'photo-collage-maker', 'resize-image'],
	run: async ({ files, options }) => {
		const canvas = await imageToCanvas(files[0], files[0].name);
		const W0 = canvas.width, H0 = canvas.height;
		const bw = Math.round((Math.min(W0, H0) * num(options.width, 'width', 4)) / 100);
		const bottom = String(options.style) === 'polaroid' ? bw * 4 : bw;
		const W = W0 + bw * 2, H = H0 + bw + bottom;
		const out = document.createElement('canvas'); out.width = W; out.height = H;
		const ctx = out.getContext('2d')!;
		ctx.fillStyle = String(options.color || '#ffffff');
		ctx.fillRect(0, 0, W, H);
		if (options.style === 'rounded') {
			ctx.save();
			ctx.beginPath();
			ctx.roundRect(bw, bw, W0, H0, Math.min(W0, H0) * 0.04);
			ctx.clip();
			ctx.drawImage(canvas, bw, bw);
			ctx.restore();
		} else ctx.drawImage(canvas, bw, bw);
		const art = await canvasOut(out, mimeOf(String(options.format)), 0.93, `${baseName(files[0].name)}-framed.${extOf(String(options.format))}`);
		return { artifacts: [art], stats: [{ label: 'Border', value: `${bw}px` }, { label: 'Output', value: `${W} × ${H}px` }, { label: 'Style', value: String(options.style) }, { label: 'Size', value: formatBytes(art.blob.size) }] };
	}
});

export const rotateFlip = q({
	slug: 'flip-image',
	name: 'Flip & Mirror Image',
	cat: 'image',
	tag: 'Mirror horizontally or vertically — with optional 90° rotation in any direction.',
	input: { accept: IMG_ACCEPT, label: 'Drop an image' },
	options: [
		{ id: 'flip', label: 'Flip', type: 'select', default: 'h', options: [{ value: 'h', label: 'Horizontal (mirror)' }, { value: 'v', label: 'Vertical' }, { value: 'both', label: 'Both (180° turn)' }, { value: 'none', label: 'No flip' }] },
		{ id: 'rotate', label: 'Rotate', type: 'select', default: '0', options: [{ value: '0', label: '0°' }, { value: '90', label: '90° clockwise' }, { value: '180', label: '180°' }, { value: '270', label: '270° (90° counter-clockwise)' }] },
		{ id: 'format', label: 'Output', type: 'select', default: 'jpeg', options: [{ value: 'jpeg', label: 'JPG' }, { value: 'png', label: 'PNG (keeps transparency)' }, { value: 'webp', label: 'WebP' }] }
	],
	keywords: ['flip image', 'mirror image', 'horizontal flip photo', 'rotate photo 90'],
	related: ['rotate-image', 'crop-image', 'resize-image', 'compress-image'],
	run: async ({ files, options }) => {
		const canvas = await imageToCanvas(files[0], files[0].name);
		const W = canvas.width, H = canvas.height;
		const rot = num(options.rotate, 'rotate', 0);
		const out = document.createElement('canvas');
		const swap = rot === 90 || rot === 270;
		out.width = swap ? H : W; out.height = swap ? W : H;
		const ctx = out.getContext('2d')!;
		ctx.translate(out.width / 2, out.height / 2);
		ctx.rotate((rot * Math.PI) / 180);
		if (options.flip === 'h' || options.flip === 'both') ctx.scale(-1, 1);
		if (options.flip === 'v' || options.flip === 'both') ctx.scale(1, -1);
		ctx.drawImage(canvas, -W / 2, -H / 2);
		const art = await canvasOut(out, mimeOf(String(options.format)), 0.93, `${baseName(files[0].name)}-flipped.${extOf(String(options.format))}`);
		return { artifacts: [art], stats: [{ label: 'Flip', value: String(options.flip) }, { label: 'Rotation', value: `${rot}°` }, { label: 'Output', value: `${out.width} × ${out.height}px` }, { label: 'Size', value: formatBytes(art.blob.size) }] };
	}
});

export const imageToBase64 = q({
	slug: 'image-to-base64',
	name: 'Image to Base64 / Data URI',
	cat: 'image',
	tag: 'Convert an image to a Base64 data URI for CSS, HTML or JSON — and back.',
	input: { accept: IMG_ACCEPT, label: 'Drop an image to encode' },
	keywords: ['image to base64', 'image data uri', 'base64 image encoder'],
	related: ['base64-encode', 'image-to-svg-placeholder', 'to-webp', 'favicon-generator'],
	run: async ({ buffer, files }) => {
		const f = files[0];
		const bytes = new Uint8Array(buffer);
		let bin = '';
		const chunk = 0x8000;
		for (let i = 0; i < bytes.length; i += chunk) bin += String.fromCharCode(...bytes.subarray(i, i + chunk));
		const b64 = btoa(bin);
		const mime = f.type || 'image/png';
		const uri = `data:${mime};base64,${b64}`;
		const css = `background-image: url("${uri}");`;
		const html = `<img src="${uri}" alt="" />`;
		return {
			text: `${uri}\n\nCSS:\n${css}\n\nHTML:\n${html}`,
			stats: [{ label: 'Original size', value: formatBytes(f.size) }, { label: 'Base64 size', value: formatBytes(b64.length) }, { label: 'MIME', value: mime }, { label: 'Overhead', value: `+${round(((b64.length / f.size) - 1) * 100, 0)}%` }]
		};
	}
});

export const imagePlaceholder = q({
	slug: 'image-to-svg-placeholder',
	name: 'Image to Tiny SVG Placeholder (LQIP)',
	cat: 'image',
	tag: 'Generate a blurred, tiny SVG placeholder for progressive image loading.',
	input: { accept: IMG_ACCEPT, label: 'Drop an image' },
	options: [
		{ id: 'pixels', label: 'Placeholder resolution', type: 'select', default: '16', options: [{ value: '8', label: '8 px (tiniest)' }, { value: '16', label: '16 px' }, { value: '24', label: '24 px' }] },
		{ id: 'blur', label: 'CSS blur on the <img>', type: 'number', default: 12, min: 0, max: 40 }
	],
	keywords: ['lqip', 'svg placeholder image', 'blurred placeholder', 'image placeholder generator'],
	related: ['image-to-base64', 'compress-image', 'favicon-generator', 'image-optimizer'],
	run: async ({ files, options }) => {
		const { source, width, height } = await decodeImage(files[0], files[0].name);
		const n = num(options.pixels, 'pixels', 16);
		const rw = Math.round((width / height) >= 1 ? n : n * (width / height));
		const rh = Math.round((width / height) >= 1 ? n / (width / height) : n);
		const small = document.createElement('canvas');
		small.width = Math.max(2, rw); small.height = Math.max(2, rh);
		const sc = small.getContext('2d')!;
		sc.drawImage(source as CanvasImageSource, 0, 0, small.width, small.height);
		const data = sc.getImageData(0, 0, small.width, small.height).data;
		let rects = '';
		for (let y = 0; y < small.height; y++) for (let x = 0; x < small.width; x++) {
			const i = (y * small.width + x) * 4;
			rects += `<rect x="${x}" y="${y}" width="1" height="1" fill="rgb(${data[i]},${data[i + 1]},${data[i + 2]})"/>`;
		}
		const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${small.width} ${small.height}" preserveAspectRatio="none">${rects}</svg>`;
		const uri = `data:image/svg+xml,${encodeURIComponent(svg)}`;
		return {
			artifacts: [{ name: 'placeholder.svg', blob: new Blob([svg], { type: 'image/svg+xml' }), kind: 'file', note: `${svg.length} bytes` }],
			text: `Inline data URI (${uri.length} chars):\n${uri}\n\nUsage:\n<img src="${uri}" width="${width}" height="${height}" style="filter:blur(${options.blur}px);transform:scale(1.05)" />\n\nSwap src with the full image when it loads.`,
			html: `<div style="width:200px;height:${Math.round(200 * height / width)}px;overflow:hidden;border-radius:12px"><img src="${uri}" style="width:100%;height:100%;display:block;filter:blur(${options.blur}px);transform:scale(1.1)" alt="Blurred placeholder preview" /></div>`,
			stats: [{ label: 'SVG size', value: `${(svg.length / 1024).toFixed(1)} KB` }, { label: 'Grid', value: `${small.width} × ${small.height}` }, { label: 'Data URI', value: `${(uri.length / 1024).toFixed(1)} KB` }, { label: 'Original', value: `${width} × ${height}` }]
		};
	}
});

export const imageGrid = q({
	slug: 'image-grid-maker',
	name: 'Image Grid Maker (Split into Tiles)',
	cat: 'image',
	tag: 'Slice an image into a grid of tiles for Instagram, puzzles or map tiles.',
	input: { accept: IMG_ACCEPT, label: 'Drop a square or large image' },
	options: [
		{ id: 'n', label: 'Grid (rows × cols)', type: 'select', default: '3', options: [{ value: '2', label: '2 × 2' }, { value: '3', label: '3 × 3 (Instagram grid)' }, { value: '4', label: '4 × 4' }, { value: '5', label: '5 × 5' }] },
		{ id: 'format', label: 'Tile format', type: 'select', default: 'jpeg', options: [{ value: 'jpeg', label: 'JPG' }, { value: 'png', label: 'PNG' }] }
	],
	keywords: ['image grid splitter', 'instagram grid maker', 'split image into tiles', 'image tile generator'],
	related: ['photo-collage-maker', 'crop-image', 'image-sprite', 'resize-image'],
	run: async ({ files, options, onProgress }) => {
		const canvas = await imageToCanvas(files[0], files[0].name);
		const n = num(options.n, 'n', 3);
		const tw = Math.floor(canvas.width / n), th = Math.floor(canvas.height / n);
		const artifacts: { name: string; blob: Blob; kind: 'image' }[] = [];
		const tile = document.createElement('canvas');
		tile.width = tw; tile.height = th;
		const tc = tile.getContext('2d')!;
		for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) {
			tc.drawImage(canvas, c * tw, r * th, tw, th, 0, 0, tw, th);
			const blob = await canvasToBlob(tile, mimeOf(String(options.format)), 0.92);
			artifacts.push({ name: `tile-r${r + 1}c${c + 1}.${extOf(String(options.format))}`, blob, kind: 'image' });
			onProgress(((r * n + c + 1) / (n * n)) * 95, `Tile ${r + 1},${c + 1}`);
		}
		return { artifacts, stats: [{ label: 'Tiles', value: `${n * n}` }, { label: 'Tile size', value: `${tw} × ${th}px` }, { label: 'Grid', value: `${n} × ${n}` }, { label: 'Total size', value: formatBytes(artifacts.reduce((s, a) => s + a.blob.size, 0)) }] };
	}
});

export const watermarkBatch = q({
	slug: 'batch-watermark-images',
	name: 'Batch Watermark Images',
	cat: 'image',
	tag: 'Stamp the same text watermark on many photos at once — position, opacity, size.',
	input: { accept: IMG_ACCEPT, multiple: true, minFiles: 2, maxFiles: 50, label: 'Drop multiple images' },
	options: [
		{ id: 'text', label: 'Watermark text', type: 'text', default: '© Your Name' },
		{ id: 'pos', label: 'Position', type: 'select', default: 'br', options: [{ value: 'br', label: 'Bottom right' }, { value: 'bl', label: 'Bottom left' }, { value: 'c', label: 'Centre (diagonal)' }, { value: 'tr', label: 'Top right' }, { value: 'tile', label: 'Tiled across the image' }] },
		{ id: 'opacity', label: 'Opacity (%)', type: 'range', default: 40, min: 5, max: 100, step: 5 },
		{ id: 'size', label: 'Text size (% of width)', type: 'range', default: 5, min: 2, max: 15, step: 1 },
		{ id: 'color', label: 'Colour', type: 'text', default: '#ffffff' },
		{ id: 'quality', label: 'JPEG quality', type: 'range', default: 88, min: 50, max: 100, step: 1 }
	],
	keywords: ['batch watermark', 'watermark multiple photos', 'add watermark to images'],
	related: ['watermark-image', 'image-grid-maker', 'compress-image', 'resize-image'],
	run: async ({ files, options, onProgress }) => {
		const artifacts: { name: string; blob: Blob; kind: 'image' }[] = [];
		const used = new Set<string>();
		for (let i = 0; i < files.length; i++) {
			const canvas = await imageToCanvas(files[i], files[i].name);
			const ctx = canvas.getContext('2d')!;
			const W = canvas.width, H = canvas.height;
			const fs = Math.max(12, (W * num(options.size, 'size', 5)) / 100);
			ctx.font = `700 ${fs}px Inter, Arial, sans-serif`;
			ctx.fillStyle = String(options.color || '#ffffff');
			ctx.globalAlpha = num(options.opacity, 'opacity', 40) / 100;
			ctx.shadowColor = 'rgba(0,0,0,0.35)'; ctx.shadowBlur = fs * 0.15;
			const text = String(options.text || '');
			const tw = ctx.measureText(text).width;
			const pad = fs;
			if (options.pos === 'tile') {
				ctx.translate(W / 2, H / 2); ctx.rotate(-Math.PI / 6); ctx.translate(-W / 2, -H / 2);
				const stepX = tw + fs * 3, stepY = fs * 4;
				for (let y = -H; y < H * 2; y += stepY) for (let x = -W; x < W * 2; x += stepX) ctx.fillText(text, x, y);
				ctx.setTransform(1, 0, 0, 1, 0, 0);
			} else if (options.pos === 'c') {
				ctx.translate(W / 2, H / 2); ctx.rotate(-Math.PI / 8);
				ctx.fillText(text, -tw / 2, 0);
				ctx.setTransform(1, 0, 0, 1, 0, 0);
			} else {
				const x = options.pos === 'bl' ? pad : options.pos === 'tr' ? W - tw - pad : W - tw - pad;
				const y = options.pos === 'tr' ? pad + fs : H - pad;
				ctx.fillText(text, x, y);
			}
			const blob = await canvasToBlob(canvas, 'image/jpeg', num(options.quality, 'quality', 88) / 100);
			// Two sources with the same base name (photo.png + photo.jpg) must not collide.
			let name = `${baseName(files[i].name)}-wm.jpg`;
			if (used.has(name)) name = `${baseName(files[i].name)}-${i + 1}-wm.jpg`;
			used.add(name);
			artifacts.push({ name, blob, kind: 'image' });
			onProgress(((i + 1) / files.length) * 95, `Watermarking ${i + 1}/${files.length}`);
		}
		return { artifacts, stats: [{ label: 'Images', value: String(files.length) }, { label: 'Watermark', value: String(options.text).slice(0, 30) }, { label: 'Position', value: String(options.pos) }, { label: 'Total size', value: formatBytes(artifacts.reduce((s, a) => s + a.blob.size, 0)) }] };
	}
});

export const gifFrameGrabber = q({
	slug: 'gif-speed-changer',
	name: 'GIF Speed & Reverse Changer',
	cat: 'image',
	tag: 'Speed up, slow down or reverse an animated GIF frame by frame.',
	input: { accept: 'image/gif', label: 'Drop an animated GIF' },
	options: [
		{ id: 'speed', label: 'Speed multiplier', type: 'select', default: '1', options: [{ value: '0.25', label: '0.25× (4× slower)' }, { value: '0.5', label: '0.5× slower' }, { value: '1', label: '1× original' }, { value: '2', label: '2× faster' }, { value: '4', label: '4× faster' }] },
		{ id: 'reverse', label: 'Reverse frames', type: 'checkbox', default: false }
	],
	keywords: ['gif speed changer', 'reverse gif', 'slow down gif', 'fast gif'],
	related: ['gif-maker', 'video-to-gif', 'video-speed', 'image-upscale'],
	run: async ({ files, options, onProgress }) => {
		const buf = new Uint8Array(await files[0].arrayBuffer());
		// Parse GIF: split frames by image descriptors and graphic control extensions
		const dv = new DataView(buf.buffer);
		if (String.fromCharCode(buf[0], buf[1], buf[2]) !== 'GIF') throw new Error('Not a GIF file.');
		const W = dv.getUint16(6, true), H = dv.getUint16(8, true);
		let pos = 13;
		const packed = buf[10];
		if (packed & 0x80) pos += 3 * (1 << ((packed & 7) + 1));
		const delays: number[] = []; const frames: Uint8Array[] = []; let curDelay = 10;
		const skipSubBlocks = (p: number) => { while (buf[p]) p += 1 + buf[p]; return p + 1; };
		while (pos < buf.length) {
			const b = buf[pos];
			if (b === 0x21) {
				const label = buf[pos + 1];
				if (label === 0xf9) { curDelay = dv.getUint16(pos + 4, true) || 10; pos = skipSubBlocks(pos + 3 + 4); }
				else pos = skipSubBlocks(pos + 2);
			} else if (b === 0x2c) {
				const start = pos;
				const lp = buf[pos + 9];
				let p = pos + 10;
				if (lp & 0x80) p += 3 * (1 << ((lp & 7) + 1));
				p += 1; // LZW min code size
				p = skipSubBlocks(p);
				frames.push(buf.slice(start, p));
				delays.push(curDelay);
				pos = p;
			} else if (b === 0x3b) break;
			else pos++;
		}
		if (frames.length < 2) throw new Error('This GIF is not animated (1 frame).');
		onProgress(40, `Found ${frames.length} frames — rebuilding…`);
		// Re-encode by drawing onto canvas is complex; instead rebuild with gifenc via decode via ImageBitmap frames isn't trivial for disposal methods.
		// Practical approach: re-encode each frame's LZW data as-is into a new GIF with adjusted delays and (optional) reversed order.
		const speed = num(options.speed, 'speed', 1);
		const order = options.reverse ? [...Array(frames.length).keys()].reverse() : [...Array(frames.length).keys()];
		// Build a minimal GIF writer for raw frame blocks with global palette copied from source? gifenc needs pixels; simpler: write our own raw GIF re-assembly.
		const out: number[] = [];
		const push = (...a: number[]) => out.push(...a);
		// header + logical screen using source's GCT
		push(...buf.slice(0, 13));
		const gctSize = packed & 0x80 ? 3 * (1 << ((packed & 7) + 1)) : 0;
		push(...buf.slice(13, 13 + gctSize));
		// NETSCAPE loop extension
		push(0x21, 0xff, 0x0b, ...'NETSCAPE2.0'.split('').map((c) => c.charCodeAt(0)), 0x03, 0x01, 0x00, 0x00, 0x00);
		for (const i of order) {
			const d = Math.max(2, Math.round(delays[i] / speed));
			push(0x21, 0xf9, 0x04, 0x04, d & 0xff, d >> 8, 0x00, 0x00);
			push(...frames[i]);
		}
		push(0x3b);
		const blob = new Blob([new Uint8Array(out)], { type: 'image/gif' });
		void W; void H;
		onProgress(95, 'GIF rebuilt');
		return {
			artifacts: [{ name: `${files[0].name.replace(/\.gif$/i, '')}-${options.speed}x${options.reverse ? '-reversed' : ''}.gif`, blob, kind: 'image' }],
			stats: [{ label: 'Frames', value: String(frames.length) }, { label: 'Speed', value: `${speed}×` }, { label: 'Reversed', value: options.reverse ? 'Yes' : 'No' }, { label: 'Size', value: formatBytes(blob.size) }]
		};
	}
});

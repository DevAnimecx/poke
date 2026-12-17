import { defineTool } from '../../engine';
import { baseName, formatBytes } from '$lib/utils/format';

/**
 * Extract every embedded raster image from a PDF.
 *
 * Handles the common encodings:
 *  - DCTDecode (JPEG)      → bytes are a complete JPEG file already
 *  - JPXDecode (JPEG 2000) → not decodable in most browsers; reported, skipped
 *  - FlateDecode raw pixels (DeviceRGB/DeviceGray/DeviceCMYK, 8-bit) → packed to PNG via canvas
 *  - CCITTFaxDecode / JBIG2 → reported, skipped
 */
export const pdfExtractImages = defineTool({
	slug: 'pdf-extract-images',
	name: 'Extract Images from PDF',
	category: 'pdf',
	tagline: 'Pull every embedded photo and graphic out of a PDF as separate image files.',
	description: 'Extract images from a PDF in your browser. JPEGs come out untouched; other formats are converted to PNG — no upload, no signup.',
	answer: "Poke's PDF Image Extractor walks every page of a PDF, finds the embedded raster images, saves JPEG images exactly as stored, and repaints other common formats as PNG — then gives you the images individually or as a zip. Nothing is uploaded — free.",
	keywords: ['extract images from pdf', 'pdf to images', 'pdf image extractor', 'save images from pdf', 'pull images out of pdf'],
	input: { accept: '.pdf,application/pdf', label: 'Drop a PDF to extract its images' },
	options: [
		{ id: 'minSize', label: 'Ignore images smaller than (px, either side)', type: 'number', default: 32, min: 0, max: 2000, step: 8, hint: 'Skips tiny icons, bullets and spacer images.' },
		{ id: 'dedupe', label: 'Skip duplicate images (same bytes)', type: 'checkbox', default: true }
	],
	related: ['pdf-to-jpg', 'pdf-info', 'image-to-pdf', 'compress-pdf'],
	faq: [
		{ q: 'Why do some images come out as PNG?', a: 'JPEG images (DCTDecode) are copied byte-for-byte. Raw pixel data (FlateDecode) is packed into a PNG so it opens anywhere. JPEG 2000 and JBIG2 scans cannot be decoded by web browsers and are skipped with a note.' },
		{ q: 'Will the extracted images be the original quality?', a: 'For JPEGs — yes, exactly as stored in the PDF. For raw/flate images they are the original pixels, losslessly packed as PNG.' }
	],
	async run({ buffer, file, options, onProgress }) {
		const { PDFDocument, PDFName, PDFRawStream, PDFDict, PDFArray } = await import('@cantoo/pdf-lib');
		const doc = await PDFDocument.load(buffer, { ignoreEncryption: true, updateMetadata: false });
		const minSide = Number(options.minSize) || 0;
		const seen = new Set<string>();
		const found: { name: string; blob: Blob }[] = [];
		let skippedJpx = 0, skippedOther = 0, pages = doc.getPageCount();
		const ctxDoc = doc.context;
		const names = new Set<string>();
		const uniqueName = (stem: string, ext: string) => {
			let n = stem, k = 1;
			while (names.has(`${n}.${ext}`)) n = `${stem}-${++k}`;
			names.add(`${n}.${ext}`);
			return `${n}.${ext}`;
		};
		const hashBytes = (b: Uint8Array) => {
			let h = 2166136261;
			for (let i = 0; i < b.length; i += Math.max(1, Math.floor(b.length / 4096))) { h ^= b[i]; h = Math.imul(h, 16777619); }
			return `${b.length}:${h >>> 0}`;
		};

		for (let p = 0; p < pages; p++) {
			onProgress((p / pages) * 70, `Scanning page ${p + 1} of ${pages}…`);
			const page = doc.getPage(p);
			const res = page.node.Resources();
			if (!res) continue;
			const xobjects: any = res.lookup(PDFName.of('XObject'), PDFDict);
			if (!xobjects) continue;
			const entries = xobjects.entries();
			for (const [, ref] of entries) {
				let stream: any;
				try { stream = ctxDoc.lookup(ref) as any; } catch { continue; }
				if (!(stream instanceof PDFRawStream)) continue;
				const subtype = stream.dict.get(PDFName.of('Subtype'))?.toString();
				if (subtype !== '/Image') continue; // skip Forms and others
				const width = Number(stream.dict.get(PDFName.of('Width'))?.toString() ?? 0);
				const height = Number(stream.dict.get(PDFName.of('Height'))?.toString() ?? 0);
				if (!width || !height) continue;
				if (minSide && (width < minSide || height < minSide)) continue;
				const filterRaw = stream.dict.get(PDFName.of('Filter'));
				let filter = '';
				if (filterRaw instanceof PDFArray) filter = filterRaw.asArray().map((f: any) => f.toString()).join(',');
				else if (filterRaw) filter = filterRaw.toString();
				const bytes: Uint8Array = stream.contents;
				if (!bytes?.length) continue;
				const key = hashBytes(bytes);
				if (options.dedupe && seen.has(key)) continue;
				seen.add(key);

				if (filter.includes('DCTDecode')) {
					// complete JPEG
					const name = uniqueName(`image-p${p + 1}-${width}x${height}`, 'jpg');
					found.push({ name, blob: new Blob([bytes as unknown as BlobPart], { type: 'image/jpeg' }) });
					onProgress(70 + ((p + 1) / pages) * 15);
					continue;
				}
				if (filter.includes('JPXDecode') || filter.includes('CCITTFaxDecode') || filter.includes('JBIG2Decode')) { skippedJpx++; continue; }
				// Try to decode raw pixels via pdf-lib's stream decoder (handles Flate + predictors)
				try {
					const { decodePDFRawStream } = await import('@cantoo/pdf-lib');
					const colorSpaceRaw = stream.dict.get(PDFName.of('ColorSpace'))?.toString() ?? '/DeviceRGB';
					const bpc = Number(stream.dict.get(PDFName.of('BitsPerComponent'))?.toString() ?? 8);
					if (bpc !== 8) { skippedOther++; continue; }
					if (colorSpaceRaw.includes('CMYK')) { skippedOther++; continue; }
					const decoded: Uint8Array = (decodePDFRawStream as any)(stream).decode();
					const channels = colorSpaceRaw.includes('Gray') ? 1 : 3;
					const need = width * height * channels;
					if (decoded.length < need) { skippedOther++; continue; }
					const canvas = document.createElement('canvas');
					canvas.width = width; canvas.height = height;
					const ctx = canvas.getContext('2d')!;
					const img = ctx.createImageData(width, height);
					const dd = img.data;
					for (let i = 0; i < width * height; i++) {
						if (channels === 1) {
							dd[i * 4] = dd[i * 4 + 1] = dd[i * 4 + 2] = decoded[i];
						} else {
							dd[i * 4] = decoded[i * 3]; dd[i * 4 + 1] = decoded[i * 3 + 1]; dd[i * 4 + 2] = decoded[i * 3 + 2];
						}
						dd[i * 4 + 3] = 255;
					}
					ctx.putImageData(img, 0, 0);
					const blob = await new Promise<Blob>((res, rej) => canvas.toBlob((b) => (b ? res(b) : rej(new Error('PNG encode failed'))), 'image/png'));
					const name = uniqueName(`image-p${p + 1}-${width}x${height}`, 'png');
					found.push({ name, blob });
				} catch { skippedOther++; }
				onProgress(70 + ((p + 1) / pages) * 15);
			}
		}
		if (!found.length) {
			if (skippedJpx || skippedOther) throw new Error(`This PDF contains ${skippedJpx + skippedOther} image(s), but all use encodings web browsers cannot decode (JPEG 2000, JBIG2, CMYK or >8-bit). Try pdf-to-jpg to render the pages instead.`);
			throw new Error('No embedded images were found in this PDF. It may be a text-only or vector-only document — try pdf-to-jpg to render pages as images instead.');
		}
		onProgress(88, 'Packing results…');
		const totalBytes = found.reduce((s, f) => s + f.blob.size, 0);
		const stats = [
			{ label: 'Images', value: String(found.length) },
			{ label: 'Pages', value: String(pages) },
			{ label: 'Total size', value: formatBytes(totalBytes) }
		];
		if (skippedJpx + skippedOther) stats.push({ label: 'Skipped', value: `${skippedJpx + skippedOther} (JPEG 2000 / JBIG2 / CMYK)` });
		if (found.length === 1) {
			onProgress(100, 'Extracted');
			return { artifacts: [{ name: found[0].name, blob: found[0].blob, kind: 'image' }], stats, note: 'One image found — saved as-is.' };
		}
		const JSZip = (await import('jszip')).default;
		const zip = new JSZip();
		for (const f of found) zip.file(f.name, f.blob);
		const zipBlob = await zip.generateAsync({ type: 'blob' });
		onProgress(100, 'Extracted');
		return {
			artifacts: [
				{ name: `${baseName(file.name)}-images.zip`, blob: zipBlob, kind: 'file', note: `${found.length} images` },
				{ name: found[0].name, blob: found[0].blob, kind: 'image', note: 'First image (preview)' }
			],
			stats,
			note: skippedJpx + skippedOther ? `${skippedJpx + skippedOther} image(s) in legacy encodings were skipped.` : undefined
		};
	}
});

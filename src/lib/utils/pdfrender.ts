/**
 * PDF rendering helpers built on pdf.js (same-origin worker, no CDN),
 * plus a pdf-lib helper to rebuild a PDF from page images.
 */
import { PDFDocument } from 'pdf-lib';

let pdfjsPromise: Promise<typeof import('pdfjs-dist')> | null = null;

export async function getPdfJs() {
	if (!pdfjsPromise) {
		pdfjsPromise = (async () => {
			// The legacy build bundles its own polyfills (e.g. Map.getOrInsertComputed),
			// so it runs in any modern-but-not-bleeding-edge browser. Imported lazily so
			// the ~1 MB library is only fetched by PDF tools.
			const pdfjs: any = await import('pdfjs-dist/legacy/build/pdf.mjs');
			const workerUrl = (await import('pdfjs-dist/legacy/build/pdf.worker.min.mjs?url')).default;
			pdfjs.GlobalWorkerOptions.workerSrc = workerUrl;
			return pdfjs;
		})();
	}
	return pdfjsPromise;
}

export async function openPdf(buffer: ArrayBuffer) {
	const pdfjs = await getPdfJs();
	// pdf.js detaches the buffer it receives; clone so callers can reuse it.
	const doc = await pdfjs.getDocument({ data: new Uint8Array(buffer.slice(0)) }).promise;
	return doc;
}

export interface RenderedPage {
	blob: Blob;
	width: number;
	height: number;
	pageNumber: number;
}

export interface RenderOpts {
	scale?: number;
	mime?: string;
	quality?: number; // 0..1 for jpeg/webp
	/** 1-based page numbers; defaults to all pages. */
	pages?: number[];
	/** Max output width in pixels (downscales if needed). */
	maxWidth?: number;
	onProgress?: (pct: number) => void;
}

/** Render PDF pages to image blobs via canvas. */
export async function renderPdfToImages(buffer: ArrayBuffer, opts: RenderOpts = {}): Promise<RenderedPage[]> {
	const { scale = 2, mime = 'image/png', quality = 0.9, maxWidth, onProgress } = opts;
	const doc = await openPdf(buffer);
	const pageNums = opts.pages ?? Array.from({ length: doc.numPages }, (_, i) => i + 1);
	const out: RenderedPage[] = [];

	for (let i = 0; i < pageNums.length; i++) {
		const page = await doc.getPage(pageNums[i]);
		const base = page.getViewport({ scale: 1 });
		let s = scale;
		if (maxWidth && base.width * s > maxWidth) s = maxWidth / base.width;
		const viewport = page.getViewport({ scale: s });
		const canvas = document.createElement('canvas');
		canvas.width = Math.max(1, Math.floor(viewport.width));
		canvas.height = Math.max(1, Math.floor(viewport.height));
		const ctx = canvas.getContext('2d')!;
		ctx.fillStyle = '#ffffff';
		ctx.fillRect(0, 0, canvas.width, canvas.height);
		await page.render({ canvasContext: ctx, viewport, canvas } as any).promise;
		const blob = await new Promise<Blob>((resolve, reject) => {
			canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('Canvas encoding failed'))), mime, quality);
		});
		out.push({ blob, width: canvas.width, height: canvas.height, pageNumber: pageNums[i] });
		page.cleanup();
		onProgress?.(((i + 1) / pageNums.length) * 100);
	}
	await doc.destroy();
	return out;
}

/** Build a PDF from page images (JPEG/PNG blobs), fitting each image to its own page. */
export async function buildPdfFromImages(pages: { blob: Blob; width?: number; height?: number }[]): Promise<Uint8Array> {
	const doc = await PDFDocument.create();
	for (const p of pages) {
		const bytes = new Uint8Array(await p.blob.arrayBuffer());
		const isPng = p.blob.type.includes('png');
		let img;
		try {
			img = isPng ? await doc.embedPng(bytes) : await doc.embedJpg(bytes);
		} catch {
			// Fallback: re-encode via canvas to JPEG
			img = await doc.embedPng(bytes);
		}
		const w = img.width;
		const h = img.height;
		const page = doc.addPage([w, h]);
		page.drawImage(img, { x: 0, y: 0, width: w, height: h });
	}
	return doc.save();
}

/** Extract all text from a PDF (with form-feed between pages). */
export async function extractPdfText(buffer: ArrayBuffer, onProgress?: (pct: number) => void): Promise<{ text: string; pages: string[] }> {
	const doc = await openPdf(buffer);
	const pages: string[] = [];
	for (let i = 1; i <= doc.numPages; i++) {
		const page = await doc.getPage(i);
		const content = await page.getTextContent();
		// Reconstruct lines using item transforms
		let lastY: number | null = null;
		let line = '';
		const lines: string[] = [];
		for (const item of content.items as any[]) {
			if (!('str' in item)) continue;
			const y = item.transform?.[5] ?? 0;
			if (lastY !== null && Math.abs(y - lastY) > 2) {
				lines.push(line.trimEnd());
				line = '';
			}
			line += item.str;
			if (item.hasEOL) {
				lines.push(line.trimEnd());
				line = '';
				lastY = null;
				continue;
			}
			lastY = y;
		}
		if (line.trim()) lines.push(line.trimEnd());
		pages.push(lines.join('\n'));
		onProgress?.((i / doc.numPages) * 100);
	}
	await doc.destroy();
	return { text: pages.join('\n\n'), pages };
}

/** Render one page of a PDF to a canvas (for previews). */
export async function renderPageToCanvas(doc: any, pageNumber: number, targetWidth: number): Promise<HTMLCanvasElement> {
	const page = await doc.getPage(pageNumber);
	const base = page.getViewport({ scale: 1 });
	const scale = targetWidth / base.width;
	const viewport = page.getViewport({ scale });
	const canvas = document.createElement('canvas');
	canvas.width = Math.floor(viewport.width);
	canvas.height = Math.floor(viewport.height);
	const ctx = canvas.getContext('2d')!;
	ctx.fillStyle = '#ffffff';
	ctx.fillRect(0, 0, canvas.width, canvas.height);
	await page.render({ canvasContext: ctx, viewport, canvas } as any).promise;
	return canvas;
}

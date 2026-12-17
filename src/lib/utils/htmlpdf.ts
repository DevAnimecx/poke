/**
 * HTML → PDF.
 * Primary path: rasterize the HTML via an SVG <foreignObject> drawn to canvas
 * (fully local, no external resources), slice into pages, wrap in a PDF.
 * Fallback path: open a print window so the browser's own "Save as PDF" is used.
 */

const PAGE_CSS: Record<string, { w: number; h: number }> = {
	a4: { w: 794, h: 1123 }, // css px at 96dpi
	letter: { w: 816, h: 1056 }
};
const PAGE_PT: Record<string, [number, number]> = { a4: [595.28, 841.89], letter: [612, 792] };

function fullDocument(html: string): string {
	if (/<html[\s>]/i.test(html)) return html;
	return `<!doctype html><html><head><meta charset="utf-8"><style>body{font-family:system-ui,-apple-system,sans-serif;line-height:1.55;color:#171717;margin:0;padding:8px}</style></head><body>${html}</body></html>`;
}

async function rasterize(html: string, pageKey: string, scale = 2): Promise<HTMLCanvasElement> {
	const page = PAGE_CSS[pageKey] || PAGE_CSS.a4;
	const doc = new DOMParser().parseFromString(fullDocument(html), 'text/html');
	// Collect CSS
	const styles = [...doc.querySelectorAll('style')].map((s) => s.textContent || '').join('\n');
	doc.querySelectorAll('style,script,link,meta,title').forEach((n) => n.remove());
	const bodyHtml = doc.body ? doc.body.innerHTML : '';
	const bodyStyle = doc.body?.getAttribute('style') || '';

	// Build XHTML for foreignObject (must be well-formed XML)
	const host = document.createElement('div');
	host.setAttribute('style', 'position:fixed;left:-99999px;top:0;width:0;height:0;overflow:hidden;visibility:hidden');
	document.body.appendChild(host);
	host.innerHTML = `<style>${styles}</style><div id="pokeroot" style="${bodyStyle.replaceAll('"', '&quot;')};width:${page.w}px;box-sizing:border-box;padding:24px;background:#fff;color:#171717;font-family:system-ui,-apple-system,sans-serif">${bodyHtml}</div>`;
	// Measure
	await new Promise((r) => setTimeout(r, 30));
	const root = host.querySelector('#pokeroot') as HTMLElement;
	const height = Math.max(page.h, root.scrollHeight + 24);
	const xhtml = new XMLSerializer().serializeToString(root);
	host.remove();

	const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${page.w}" height="${height}"><foreignObject x="0" y="0" width="${page.w}" height="${height}"><div xmlns="http://www.w3.org/1999/xhtml">${xhtml}</div></foreignObject></svg>`;
	const url = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
	const img = await new Promise<HTMLImageElement>((resolve, reject) => {
		const el = new Image();
		el.onload = () => resolve(el);
		el.onerror = () => reject(new Error('HTML rasterization failed'));
		el.src = url;
	});
	const canvas = document.createElement('canvas');
	canvas.width = Math.round(page.w * scale);
	canvas.height = Math.round(height * scale);
	const ctx = canvas.getContext('2d')!;
	ctx.fillStyle = '#ffffff';
	ctx.fillRect(0, 0, canvas.width, canvas.height);
	ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
	return canvas;
}

export interface HtmlPdfResult {
	blob?: Blob;
	printed?: boolean;
}

export async function htmlToPdfBlob(html: string, pageKey = 'a4'): Promise<Blob> {
	const { PDFDocument } = await import('pdf-lib');
	const page = PAGE_CSS[pageKey] || PAGE_CSS.a4;
	const [pw, ph] = PAGE_PT[pageKey] || PAGE_PT.a4;
	let canvas: HTMLCanvasElement;
	try {
		canvas = await rasterize(html, pageKey, 2);
	} catch {
		// Fallback: print window (browser-native Save as PDF)
		openPrintWindow(html);
		return new Blob([], { type: 'application/pdf' });
	}
	// Verify it's not blank (some browsers fail silently on foreignObject)
	const probe = canvas.getContext('2d')!.getImageData(0, 0, Math.min(canvas.width, 50), Math.min(canvas.height, 50)).data;
	const allWhite = probe.every((v, i) => i % 4 === 3 || v > 250);
	if (allWhite && canvas.height > 400) {
		// check a center strip too before giving up
		const mid = canvas.getContext('2d')!.getImageData(Math.floor(canvas.width / 2) - 25, Math.floor(canvas.height / 2), 50, 50).data;
		if (mid.every((v, i) => i % 4 === 3 || v > 250)) {
			openPrintWindow(html);
			return new Blob([], { type: 'application/pdf' });
		}
	}

	const pdf = await PDFDocument.create();
	const pageCount = Math.ceil(canvas.height / (page.h * 2));
	for (let i = 0; i < pageCount; i++) {
		const sliceH = Math.min(page.h * 2, canvas.height - i * page.h * 2);
		const slice = document.createElement('canvas');
		slice.width = canvas.width;
		slice.height = sliceH;
		const sctx = slice.getContext('2d')!;
		sctx.fillStyle = '#fff';
		sctx.fillRect(0, 0, slice.width, slice.height);
		sctx.drawImage(canvas, 0, -i * page.h * 2);
		const jpg = await new Promise<Blob>((res) => slice.toBlob((b) => res(b!), 'image/jpeg', 0.92));
		const img = await pdf.embedJpg(new Uint8Array(await jpg.arrayBuffer()));
		const p = pdf.addPage([pw, ph]);
		const drawH = (sliceH / (page.h * 2)) * ph;
		p.drawImage(img, { x: 0, y: ph - drawH, width: pw, height: drawH });
	}
	const bytes = await pdf.save();
	return new Blob([bytes as unknown as BlobPart], { type: 'application/pdf' });
}

export function openPrintWindow(html: string): boolean {
	try {
		const w = window.open('', '_blank', 'width=900,height=700');
		if (!w) return false;
		w.document.write(fullDocument(html));
		w.document.close();
		setTimeout(() => { try { w.focus(); w.print(); } catch {} }, 400);
		return true;
	} catch {
		return false;
	}
}

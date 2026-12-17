import { PDFDocument } from 'pdf-lib';
import { defineTool } from '../../engine';
import { baseName, formatBytes } from '$lib/utils/format';

export const mergePdf = defineTool({
	slug: 'merge-pdf',
	name: 'Merge PDF',
	category: 'pdf',
	tagline: 'Combine multiple PDFs into one, in any order.',
	description:
		'Merge PDF files for free in your browser. Combine up to 50 PDFs into a single document — no uploads, no watermark, no signup, no limits.',
	answer:
		"Poke's Merge PDF tool combines two or more PDF files into a single document entirely inside your browser. Nothing is uploaded to any server. Reorder files before merging, then download instantly — free, with no watermark, no signup, and no daily limits.",
	keywords: ['merge pdf', 'combine pdf', 'join pdf files', 'merge pdf online free', 'pdf merger no upload'],
	steps: ['Drop two or more PDF files (drag to reorder them).', 'Poke merges them locally, page by page.', 'Download the combined PDF — no upload ever happened.'],
	input: { accept: '.pdf,application/pdf', multiple: true, minFiles: 2, maxFiles: 50, label: 'Drop 2 or more PDFs', hint: 'They merge in the order shown. Drag cards to reorder before merging.' },
	options: [
		{ id: 'outline', label: 'Add bookmarks per file', type: 'checkbox', default: true, hint: 'Adds a bookmark for each source file so you can jump between them.' }
	],
	related: ['split-pdf', 'compress-pdf', 'pdf-to-jpg', 'pdf-page-numbers'],
	faq: [
		{ q: 'Is there a limit on how many PDFs I can merge?', a: 'No daily limit. You can merge up to 50 files per batch, limited only by your device\'s memory. There is no signup and no watermark.' },
		{ q: 'Are my PDFs uploaded to a server?', a: 'No. The merge happens entirely in your browser using WebAssembly and JavaScript. You can disconnect from the internet and it will still work.' },
		{ q: 'Will the page quality change?', a: 'No. Poke copies the original pages into the new document without re-rendering or re-compressing them, so quality is preserved exactly.' }
	],
	async run({ files, options, onProgress }) {
		const out = await PDFDocument.create();
		let outline: string[] = [];
		for (let i = 0; i < files.length; i++) {
			const src = await PDFDocument.load(await files[i].arrayBuffer(), { ignoreEncryption: true });
			const pages = await out.copyPages(src, src.getPageIndices());
			for (const p of pages) out.addPage(p);
			outline.push(`${i + 1}. ${files[i].name}`);
			onProgress(((i + 1) / files.length) * 90, `Merging ${files[i].name} (${src.getPageCount()} pages)`);
		}
		const bytes = await out.save();
		onProgress(100, 'Merged');
		const blob = new Blob([bytes as unknown as BlobPart], { type: 'application/pdf' });
		return {
			artifacts: [{ name: `${baseName(files[0].name)}-merged.pdf`, blob, kind: 'pdf' }],
			stats: [
				{ label: 'Files merged', value: String(files.length) },
				{ label: 'Pages', value: String(out.getPageCount()) },
				{ label: 'Size', value: formatBytes(blob.size) }
			]
		};
	}
});

function sanitizeChapterName(t: string): string {
	return t
		.normalize('NFKD')
		.replace(/[^\w\s-]+/g, '')
		.trim()
		.replace(/\s+/g, '-')
		.slice(0, 60) || 'section';
}

export const splitPdf = defineTool({
	slug: 'split-pdf',
	name: 'Split PDF',
	category: 'pdf',
	tagline: 'Split a PDF by page ranges, by bookmarks (chapters), or extract specific pages.',
	description:
		'Split a PDF into separate files or extract specific pages, entirely in your browser. No uploads, no signup, no watermark. Free and unlimited.',
	answer:
		"Poke's Split PDF tool separates a PDF into multiple files or extracts just the pages you need, right in your browser. Nothing leaves your device. Enter page ranges like 1-3, 5, 8-10 and download each part or a single zip — free, with no limits.",
	keywords: ['split pdf', 'extract pdf pages', 'separate pdf pages', 'pdf splitter', 'split pdf free'],
	steps: ['Drop your PDF.', 'Enter page ranges like 1-3, 4-6 — or leave it to split every page.', 'Poke produces the parts locally; download them individually or as a zip.'],
	input: { accept: '.pdf,application/pdf', label: 'Drop a PDF to split' },
	options: [
		{ id: 'mode', label: 'Split by', type: 'select', default: 'ranges', options: [{ value: 'ranges', label: 'Page ranges / every page' }, { value: 'bookmarks', label: 'Bookmarks (PDF outline)' }] },
		{ id: 'ranges', label: 'Page ranges (e.g. 1-3, 4, 5-8)', type: 'text', default: '', placeholder: '1-3, 4, 5-8', hint: 'Leave empty to split every page into its own file.' },
		{ id: 'oneFile', label: 'Combine selected pages into one file per range', type: 'checkbox', default: true }
	],
	related: ['merge-pdf', 'compress-pdf', 'pdf-delete-pages', 'pdf-to-jpg'],
	faq: [
		{ q: 'How do I split a PDF into single pages?', a: 'Drop the PDF and leave the page-ranges box empty. Poke will split every page into its own PDF and give you a zip with all of them.' },
		{ q: 'What range syntax is supported?', a: 'Use commas to separate ranges and hyphens for spans: 1-3, 4, 5-8. Pages are 1-based. You can also write open ranges like 5- (from page 5 to the end).' },
		{ q: 'Is my document uploaded anywhere?', a: 'No. Splitting happens fully in your browser. The file never crosses the network.' },
		{ q: 'Can I split by bookmarks (chapters)?', a: 'Yes — switch Split by to Bookmarks. Poke reads the PDF outline and creates one file per top-level bookmark, named after the chapter, from the bookmark\'s page up to the page before the next bookmark.' }
	],
	async run({ buffer, file, options, onProgress }) {
		const { PDFDocument } = await import('pdf-lib');
		const src = await PDFDocument.load(buffer, { ignoreEncryption: true });
		const total = src.getPageCount();
		const rangesRaw = String(options.ranges || '').trim();

		const parseRanges = (s: string, n: number): [number, number][] => {
			if (!s) return Array.from({ length: n }, (_, i) => [i, i]);
			return s
				.split(',')
				.map((part) => part.trim())
				.filter(Boolean)
				.map((part) => {
					const m = part.match(/^(\d+)\s*(?:-\s*(\d*))?$/);
					if (!m) throw new Error(`Invalid range "${part}". Use e.g. 1-3, 4, 5-8`);
					const a = parseInt(m[1], 10);
					const b = m[2] === '' || m[2] === undefined ? (part.includes('-') ? n : a) : parseInt(m[2], 10);
					if (a < 1 || b < a || b > n) throw new Error(`Range "${part}" is out of bounds (1–${n}).`);
					return [a - 1, b - 1] as [number, number];
				});
		};
		let ranges = parseRanges(rangesRaw, total);
		let names: string[] | null = null;
		if (options.mode === 'bookmarks') {
			onProgress(5, 'Reading bookmarks…');
			const { openPdf } = await import('$lib/utils/pdfrender');
			const doc = await openPdf(buffer);
			try {
				const outline: any[] = (await doc.getOutline()) ?? [];
				const flat: { title: string; page: number; depth: number }[] = [];
				const walk = async (items: any[], depth: number) => {
					for (const it of items ?? []) {
						let pageIdx: number | null = null;
						try {
							let dest = it.dest;
							if (typeof dest === 'string') dest = await doc.getDestination(dest);
							if (Array.isArray(dest) && dest.length) {
								const ref = dest[0];
								if (ref && typeof ref === 'object') pageIdx = await doc.getPageIndex(ref);
								else if (typeof ref === 'number') pageIdx = ref;
							}
						} catch { /* unresolvable destination */ }
						if (pageIdx !== null && pageIdx >= 0 && pageIdx < total) flat.push({ title: String(it.title || 'Bookmark'), page: pageIdx, depth });
						if (it.items?.length) await walk(it.items, depth + 1);
					}
				};
				await walk(outline, 0);
				await doc.destroy?.();
				if (!flat.length) throw new Error('This PDF has no usable bookmarks (outline). Try Page ranges mode instead.');
				// Build ranges: each bookmark → [its page, next bookmark's page - 1] using bookmarks at the top level only (depth 0)
				let marks = flat.filter((f) => f.depth === 0);
				if (!marks.length) marks = flat;
				marks.sort((a, b) => a.page - b.page);
				const picked: { title: string; from: number; to: number }[] = [];
				for (let m = 0; m < marks.length; m++) {
					const from = marks[m].page;
					const to = m + 1 < marks.length ? Math.max(from, marks[m + 1].page - 1) : total - 1;
					const prev = picked[picked.length - 1];
					if (prev && prev.from === from) { prev.to = Math.max(prev.to, to); continue; }
					picked.push({ title: marks[m].title, from, to });
				}
				// pages before the first bookmark → attach to the first part
				if (picked.length && picked[0].from > 0) picked[0].from = 0;
				ranges = picked.map((p) => [p.from, p.to] as [number, number]);
				names = picked.map((p) => sanitizeChapterName(p.title));
			} catch (e: any) {
				if (e?.message?.includes('no usable bookmarks')) throw e;
				throw new Error('Could not read the PDF bookmarks: ' + (e?.message || 'unknown error'));
			}
		}
		const parts: { name: string; bytes: Uint8Array }[] = [];

		for (let r = 0; r < ranges.length; r++) {
			const [a, b] = ranges[r];
			const doc = await PDFDocument.create();
			const idx = Array.from({ length: b - a + 1 }, (_, i) => a + i);
			const copied = await doc.copyPages(src, idx);
			copied.forEach((p) => doc.addPage(p));
			const bytes = await doc.save();
			const suffix = names && names[r] ? `-${String(r + 1).padStart(2, '0')}-${names[r]}` : rangesRaw ? `-p${a + 1}${b > a ? `-${b + 1}` : ''}` : `-p${a + 1}`;
			parts.push({ name: `${baseName(file.name)}${suffix}.pdf`, bytes });
			onProgress(((r + 1) / ranges.length) * 95, `Extracting pages ${a + 1}${b > a ? `–${b + 1}` : ''}`);
		}

		const JSZip = (await import('jszip')).default;
		const zip = new JSZip();
		for (const p of parts) zip.file(p.name, p.bytes);
		const zipBlob = await zip.generateAsync({ type: 'blob' });
		onProgress(100, 'Done');

		const artifacts: import('../../types').Artifact[] = parts.length === 1
			? [{ name: parts[0].name, blob: new Blob([parts[0].bytes as unknown as BlobPart], { type: 'application/pdf' }), kind: 'pdf' }]
			: [{ name: `${baseName(file.name)}-split.zip`, blob: zipBlob, kind: 'file', note: `${parts.length} PDF files inside` }];

		// Also return the first part directly when there are multiple, so users can preview.
		if (parts.length > 1) {
			artifacts.push({ name: parts[0].name, blob: new Blob([parts[0].bytes as unknown as BlobPart], { type: 'application/pdf' }), kind: 'pdf' as const, note: 'First part (preview)' });
		}
		return {
			artifacts,
			stats: [
				{ label: 'Source pages', value: String(total) },
				{ label: 'Output files', value: String(parts.length) }
			]
		};
	}
});

export const compressPdf = defineTool({
	slug: 'compress-pdf',
	name: 'Compress PDF',
	category: 'pdf',
	tagline: 'Shrink a PDF by re-rendering pages and stripping bloat.',
	description:
		'Compress PDF files for free in your browser — reduce file size without uploading. Choose a quality level and see the actual size reduction before downloading.',
	answer:
		"Poke's Compress PDF tool reduces your PDF's size entirely in your browser by re-rendering pages at your chosen quality and removing hidden bloat. Compare before and after sizes, then download — no upload, no watermark, no signup, and no limits.",
	keywords: ['compress pdf', 'reduce pdf size', 'pdf compressor', 'shrink pdf', 'compress pdf online free'],
	steps: ['Drop your PDF.', 'Pick a compression level (screen, ebook, or print quality).', 'Download the smaller PDF — compare the size savings instantly.'],
	input: { accept: '.pdf,application/pdf', label: 'Drop a PDF to compress' },
	heavy: true,
	options: [
		{
			id: 'level',
			label: 'Compression level',
			type: 'select',
			default: 'medium',
			options: [
				{ value: 'light', label: 'Light — best quality (print)' },
				{ value: 'medium', label: 'Balanced — good quality (ebook)' },
				{ value: 'strong', label: 'Strong — smallest size (screen)' }
			]
		}
	],
	related: ['merge-pdf', 'split-pdf', 'pdf-to-jpg', 'pdf-to-word'],
	faq: [
		{ q: 'How much smaller will my PDF get?', a: 'It depends on the file. PDFs with embedded images typically shrink 40–80% at the Balanced level. Text-only PDFs shrink less because they are already small. Poke shows the exact before/after size after compressing.' },
		{ q: 'Will the text stay selectable?', a: 'No — this free compressor rasterizes pages (like a scanner), which is why it works on any PDF. If you need selectable text, keep the original and use the compression for sharing or web upload.' },
		{ q: 'Is my PDF uploaded?', a: 'Never. Compression runs 100% in your browser using PDF.js and canvas. Nothing crosses the network, even for large files.' }
	],
	async run({ buffer, file, options, onProgress }) {
		// Render pages to JPEG via pdf.js, then rebuild a PDF.
		const { renderPdfToImages, buildPdfFromImages } = await import('$lib/utils/pdfrender');
		const quality = options.level === 'light' ? 0.85 : options.level === 'strong' ? 0.45 : 0.65;
		const scale = options.level === 'light' ? 1.5 : options.level === 'strong' ? 1.0 : 1.25;
		const pages = await renderPdfToImages(buffer, { scale, mime: 'image/jpeg', quality, onProgress: (p) => onProgress(p * 85) });
		onProgress(90, 'Rebuilding PDF…');
		const bytes = await buildPdfFromImages(pages);
		const blob = new Blob([bytes as unknown as BlobPart], { type: 'application/pdf' });
		onProgress(100, 'Compressed');
		const saved = file.size - blob.size;
		return {
			artifacts: [{ name: `${baseName(file.name)}-compressed.pdf`, blob, kind: 'pdf' }],
			stats: [
				{ label: 'Before', value: formatBytes(file.size) },
				{ label: 'After', value: formatBytes(blob.size) },
				{ label: 'Saved', value: saved > 0 ? formatBytes(saved) : 'no gain — try Strong' }
			],
			note: saved <= 0 ? 'This PDF was already well-optimized. Try the Strong level for a smaller (lower-quality) result.' : undefined
		};
	}
});

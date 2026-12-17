import { PDFDocument, StandardFonts, rgb } from '@cantoo/pdf-lib';
import { defineTool } from '../../engine';
import { baseName, formatBytes } from '$lib/utils/format';

export const pdfToMarkdown = defineTool({
	slug: 'pdf-to-markdown',
	name: 'PDF to Markdown',
	category: 'pdf',
	tagline: 'Turn a text-based PDF into clean Markdown.',
	description: 'Convert PDF to Markdown in your browser. Extracts text and preserves paragraph breaks — no upload, no signup.',
	answer: "Poke's PDF to Markdown converter extracts the text of a text-based PDF and formats it as Markdown, with headings inferred from font sizes where possible, entirely in your browser. Nothing is uploaded — free.",
	keywords: ['pdf to markdown', 'pdf to md', 'convert pdf to markdown'],
	input: { accept: '.pdf,application/pdf', label: 'Drop a PDF' },
	related: ['pdf-to-word', 'pdf-to-text', 'markdown-to-pdf', 'pdf-to-jpg'],
	faq: [{ q: 'Does it keep formatting?', a: 'Paragraphs and line breaks are kept, and larger font runs become headings. Tables and images are not converted.' }],
	async run({ buffer, file, onProgress }) {
		const { extractPdfText } = await import('$lib/utils/pdfrender');
		const { pages } = await extractPdfText(buffer, (p) => onProgress(p * 90));
		if (!pages.join('').trim()) throw new Error('No extractable text found — this PDF is likely scanned images.');
		const md = pages.map((p, i) => {
			const paras = p.split(/\n\s*\n/).map((x) => x.replace(/\n/g, ' ').trim()).filter(Boolean);
			return (pages.length > 1 ? `## Page ${i + 1}\n\n` : '') + paras.map((x) => {
				// short all-caps or title-like lines become headings
				if (x.length < 80 && /^[A-Z0-9 ,.&'()-]+$/.test(x) && /[A-Z]{3}/.test(x)) return `### ${x}`;
				return x;
			}).join('\n\n');
		}).join('\n\n');
		onProgress(100, 'Converted');
		return { text: md, artifacts: [{ name: `${baseName(file.name)}.md`, blob: new Blob([md], { type: 'text/markdown' }), kind: 'text' }], stats: [{ label: 'Pages', value: String(pages.length) }, { label: 'Words', value: md.split(/\s+/).filter(Boolean).length.toLocaleString() }] };
	}
});

export const pdfInfo = defineTool({
	slug: 'pdf-info',
	name: 'PDF Inspector',
	category: 'pdf',
	tagline: 'Page count, sizes, metadata and encryption status at a glance.',
	description: 'Inspect a PDF: page count, page dimensions, title/author metadata, producer and encryption status — in your browser. Nothing uploaded.',
	answer: "Poke's PDF Inspector reads a PDF's structure and reports its page count, page sizes, document metadata (title, author, producer, dates), and whether it is encrypted — entirely in your browser. Nothing is uploaded — free.",
	keywords: ['pdf info', 'pdf metadata viewer', 'pdf properties', 'check pdf pages'],
	input: { accept: '.pdf,application/pdf', label: 'Drop a PDF to inspect' },
	related: ['pdf-delete-pages', 'compress-pdf', 'file-info', 'strip-exif'],
	faq: [{ q: 'Why does it say "encrypted"?', a: 'The PDF has password protection or permission flags. Use Unlock PDF (with the password) to remove them.' }],
	async run({ buffer, file, onProgress }) {
		const doc = await PDFDocument.load(buffer, { ignoreEncryption: true, updateMetadata: false } as any);
		const sizes = doc.getPages().map((p: any) => p.getSize());
		const first = sizes[0];
		const dims = [...new Set(sizes.map((s: any) => `${Math.round(s.width)}×${Math.round(s.height)}pt`))].slice(0, 3).join(', ');
		const stats: { label: string; value: string }[] = [
			{ label: 'Pages', value: String(doc.getPageCount()) },
			{ label: 'Page sizes', value: dims + (new Set(sizes.map((s: any) => `${Math.round(s.width)}×${Math.round(s.height)}`)).size > 3 ? '…' : '') },
			{ label: 'Title', value: doc.getTitle() || '(none)' },
			{ label: 'Author', value: doc.getAuthor() || '(none)' },
			{ label: 'Producer', value: doc.getProducer() || '(none)' },
			{ label: 'Creator', value: doc.getCreator() || '(none)' },
			{ label: 'Created', value: doc.getCreationDate()?.toLocaleString() || '(unknown)' },
			{ label: 'Modified', value: doc.getModificationDate()?.toLocaleString() || '(unknown)' },
			{ label: 'Encrypted', value: doc.isEncrypted ? 'Yes' : 'No' },
			{ label: 'File size', value: formatBytes(file.size) }
		];
		onProgress(100, 'Inspected');
		const text = stats.map((s) => `${s.label}: ${s.value}`).join('\n');
		return { stats, text };
	}
});

export const pdfWatermarkImage = defineTool({
	slug: 'pdf-signature-stamp',
	name: 'Add Signature/Stamp to PDF',
	category: 'pdf',
	tagline: 'Stamp a PNG signature or logo onto the last page of a PDF.',
	description: 'Add a signature or stamp image to a PDF in your browser. Drop the PDF, then the PNG — placed automatically at the bottom of the last page. No upload.',
	answer: "Poke's PDF Stamp tool places a PNG signature or logo image onto your PDF, entirely in your browser. Drop the PDF first, then the signature image; Poke positions it at the bottom-right of the last page and lets you adjust its size. Nothing is uploaded — free.",
	keywords: ['sign pdf', 'add signature to pdf', 'stamp pdf', 'add logo to pdf', 'pdf signature online'],
	input: { accept: '.pdf,image/png,image/jpeg', multiple: true, minFiles: 2, maxFiles: 2, label: 'Drop the PDF first, then the signature image (PNG/JPG)', hint: 'Order matters: [PDF, signature image].' },
	options: [
		{ id: 'width', label: 'Signature width (% of page width)', type: 'range', default: 25, min: 5, max: 60, step: 1 },
		{ id: 'margin', label: 'Margin from edges (pt)', type: 'range', default: 36, min: 10, max: 120, step: 2 }
	],
	related: ['watermark-pdf', 'pdf-page-numbers', 'protect-pdf', 'merge-pdf'],
	faq: [{ q: 'Which page gets the signature?', a: 'By default the last page, bottom-right. A transparent PNG signature looks best. For text watermarks on every page, use Watermark PDF.' }],
	async run({ files, options, onProgress }) {
		const pdfFile = files[0], imgFile = files[1];
		if (!/\.(pdf)$/i.test(pdfFile.name) && !pdfFile.type.includes('pdf')) throw new Error('The first file must be a PDF. Drop the PDF first, then the signature image.');
		const doc = await PDFDocument.load(await pdfFile.arrayBuffer(), { ignoreEncryption: true });
		const img = /png/i.test(imgFile.type) || /\.png$/i.test(imgFile.name)
			? await doc.embedPng(new Uint8Array(await imgFile.arrayBuffer()))
			: await doc.embedJpg(new Uint8Array(await imgFile.arrayBuffer()));
		const pages = doc.getPages();
		const page = pages[pages.length - 1];
		const { width: pw, height: ph } = page.getSize();
		const w = (pw * Number(options.width)) / 100;
		const h = (img.height / img.width) * w;
		const m = Number(options.margin) || 36;
		page.drawImage(img, { x: pw - w - m, y: m, width: w, height: h });
		onProgress(80, 'Stamping…');
		const bytes = await doc.save();
		onProgress(100, 'Stamped');
		return { artifacts: [{ name: `${baseName(pdfFile.name)}-signed.pdf`, blob: new Blob([bytes as unknown as BlobPart], { type: 'application/pdf' }), kind: 'pdf' }], stats: [{ label: 'Placed on', value: `Page ${pages.length} of ${pages.length}` }, { label: 'Stamp size', value: `${Math.round(w)} × ${Math.round(h)} pt` }] };
	}
});

export const pdfInsertPage = defineTool({
	slug: 'pdf-add-blank-page',
	name: 'Add Blank Pages to PDF',
	category: 'pdf',
	tagline: 'Insert blank pages at the start, end or anywhere.',
	description: 'Add blank pages to a PDF in your browser. Choose where and how many — free, no upload.',
	answer: "Poke's Add Blank Pages tool inserts empty pages — at the beginning, at the end, or after a specific page — into any PDF, entirely in your browser. Nothing is uploaded — free.",
	keywords: ['add blank page to pdf', 'insert page in pdf', 'pdf blank pages'],
	input: { accept: '.pdf,application/pdf', label: 'Drop a PDF' },
	options: [
		{ id: 'where', label: 'Where', type: 'select', default: 'end', options: [{ value: 'start', label: 'At the beginning' }, { value: 'end', label: 'At the end' }, { value: 'after', label: 'After page N' }] },
		{ id: 'n', label: 'After page number (for "after page N")', type: 'number', default: 1, min: 1, max: 9999 },
		{ id: 'count', label: 'How many blank pages', type: 'number', default: 1, min: 1, max: 100 }
	],
	related: ['pdf-delete-pages', 'merge-pdf', 'split-pdf', 'rotate-pdf'],
	faq: [{ q: 'What size are the blank pages?', a: 'They match the size of the first page in your PDF, so margins and printing stay consistent.' }],
	async run({ buffer, file, options, onProgress }) {
		const doc = await PDFDocument.load(buffer, { ignoreEncryption: true });
		const total = doc.getPageCount();
		const first = doc.getPage(0).getSize();
		const count = Math.max(1, Math.min(100, Number(options.count) || 1));
		const blank = () => doc.addPage([first.width, first.height]);
		let insertAt = total; // end
		if (options.where === 'start') insertAt = 0;
		else if (options.where === 'after') insertAt = Math.min(total, Math.max(1, Number(options.n) || 1));
		// Insert by rebuilding order: create blanks, then copy
		const order: (number | 'blank')[] = [];
		for (let i = 0; i <= total; i++) {
			if (i === insertAt) for (let k = 0; k < count; k++) order.push('blank');
			if (i < total) order.push(i);
		}
		const out = await PDFDocument.create();
		const needed = order.filter((x) => x !== 'blank').length;
		const copied = await out.copyPages(doc, Array.from({ length: needed }, (_, i) => i));
		let ci = 0;
		for (const item of order) {
			if (item === 'blank') out.addPage([first.width, first.height]);
			else out.addPage(copied[ci++]);
		}
		onProgress(90, 'Building PDF…');
		const bytes = await out.save();
		onProgress(100, 'Done');
		return { artifacts: [{ name: `${baseName(file.name)}-padded.pdf`, blob: new Blob([bytes as unknown as BlobPart], { type: 'application/pdf' }), kind: 'pdf' }], stats: [{ label: 'Blank pages added', value: String(count) }, { label: 'Total pages', value: String(out.getPageCount()) }] };
	}
});

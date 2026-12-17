import { PDFDocument, StandardFonts, degrees, rgb } from '@cantoo/pdf-lib';
import JSZip from 'jszip';
import { defineTool } from '../../engine';
import { baseName, formatBytes, sanitizeFilename } from '$lib/utils/format';
import { renderPdfToImages, buildPdfFromImages, extractPdfText } from '$lib/utils/pdfrender';

function parsePageList(s: string, total: number): number[] {
	// returns 0-based indices; empty → all
	const str = s.trim();
	if (!str) return Array.from({ length: total }, (_, i) => i);
	const set = new Set<number>();
	for (const part of str.split(',')) {
		const p = part.trim();
		if (!p) continue;
		const m = p.match(/^(\d+)\s*-\s*(\d+)?$/);
		if (m) {
			const a = parseInt(m[1], 10);
			const b = m[2] ? parseInt(m[2], 10) : total;
			for (let i = a; i <= b && i <= total; i++) if (i >= 1) set.add(i - 1);
		} else {
			const n = parseInt(p, 10);
			if (n >= 1 && n <= total) set.add(n - 1);
		}
	}
	return [...set].sort((a, b) => a - b);
}

export const rotatePdf = defineTool({
	slug: 'rotate-pdf',
	name: 'Rotate PDF',
	category: 'pdf',
	tagline: 'Rotate all or selected pages by 90°, 180° or 270°.',
	description: 'Rotate PDF pages for free in your browser. Turn all pages or just specific ones — no upload, no signup, no watermark.',
	answer: "Poke's Rotate PDF tool turns pages in your PDF by 90, 180, or 270 degrees entirely in your browser. Rotate every page or just specific ones. Your file never leaves your device — free, no signup, no watermark, no limits.",
	keywords: ['rotate pdf', 'turn pdf pages', 'rotate pdf online', 'fix sideways pdf'],
	input: { accept: '.pdf,application/pdf', label: 'Drop a PDF to rotate' },
	options: [
		{ id: 'angle', label: 'Rotate by', type: 'select', default: '90', options: [
			{ value: '90', label: '90° clockwise' },
			{ value: '180', label: '180°' },
			{ value: '270', label: '90° counter-clockwise (270°)' }
		] },
		{ id: 'pages', label: 'Pages (blank = all)', type: 'text', default: '', placeholder: 'e.g. 1, 3-5' }
	],
	related: ['merge-pdf', 'split-pdf', 'pdf-to-jpg', 'compress-pdf'],
	faq: [
		{ q: 'How do I rotate only some pages?', a: 'Enter the page numbers in the Pages box, like "1, 3-5". Leave it blank to rotate every page.' },
		{ q: 'Does rotating reduce quality?', a: 'No. Poke changes the page rotation metadata rather than re-rendering, so there is zero quality loss.' }
	],
	async run({ buffer, file, options, onProgress }) {
		const doc = await PDFDocument.load(buffer, { ignoreEncryption: true });
		const total = doc.getPageCount();
		const idx = parsePageList(String(options.pages || ''), total);
		const angle = parseInt(options.angle, 10) || 90;
		onProgress(30, 'Rotating pages…');
		for (const i of idx) {
			const page = doc.getPage(i);
			const current = page.getRotation().angle;
			page.setRotation(degrees(((current + angle) % 360 + 360) % 360));
		}
		const bytes = await doc.save();
		onProgress(100, 'Rotated');
		return {
			artifacts: [{ name: `${baseName(file.name)}-rotated.pdf`, blob: new Blob([bytes as unknown as BlobPart], { type: 'application/pdf' }), kind: 'pdf' }],
			stats: [{ label: 'Pages rotated', value: `${idx.length} of ${total}` }, { label: 'Angle', value: `${angle}°` }]
		};
	}
});

export const watermarkPdf = defineTool({
	slug: 'watermark-pdf',
	name: 'Watermark PDF',
	category: 'pdf',
	tagline: 'Stamp text across every page, diagonal or centered.',
	description: 'Add a text watermark to any PDF for free, locally in your browser. Control text, size, opacity and position. No upload, no signup.',
	answer: "Poke's Watermark PDF tool stamps text — like DRAFT or CONFIDENTIAL — across every page of your PDF, entirely in your browser. Choose size, opacity, color and diagonal or horizontal placement. Nothing is uploaded. Free, with no signup and no watermark on the tool itself.",
	keywords: ['watermark pdf', 'add watermark to pdf', 'stamp pdf', 'confidential watermark pdf'],
	input: { accept: '.pdf,application/pdf', label: 'Drop a PDF to watermark' },
	options: [
		{ id: 'text', label: 'Watermark text', type: 'text', default: 'DRAFT', placeholder: 'DRAFT' },
		{ id: 'size', label: 'Font size', type: 'range', default: 60, min: 10, max: 200, step: 2 },
		{ id: 'opacity', label: 'Opacity', type: 'range', default: 0.15, min: 0.05, max: 1, step: 0.05 },
		{ id: 'diagonal', label: 'Diagonal across page', type: 'checkbox', default: true },
		{ id: 'color', label: 'Color', type: 'select', default: 'gray', options: [
			{ value: 'gray', label: 'Gray' }, { value: 'red', label: 'Red' }, { value: 'blue', label: 'Blue' }, { value: 'black', label: 'Black' }
		] }
	],
	related: ['pdf-page-numbers', 'protect-pdf', 'merge-pdf', 'compress-pdf'],
	faq: [
		{ q: 'Can I watermark all pages at once?', a: 'Yes. The watermark is applied to every page in one pass, with your chosen text, size, opacity, and angle.' },
		{ q: 'Can someone remove the watermark?', a: 'The watermark is drawn into the page content, so casual editing cannot remove it, but it is not cryptographic protection. For that, use Protect PDF with a password.' }
	],
	async run({ buffer, file, options, onProgress }) {
		const doc = await PDFDocument.load(buffer, { ignoreEncryption: true });
		const font = await doc.embedFont(StandardFonts.HelveticaBold);
		const text = String(options.text || 'DRAFT');
		const size = Number(options.size) || 60;
		const opacity = Number(options.opacity) || 0.15;
		const colorMap: Record<string, [number, number, number]> = { gray: [0.4, 0.4, 0.4], red: [0.85, 0.15, 0.15], blue: [0.15, 0.3, 0.85], black: [0, 0, 0] };
		const c = colorMap[String(options.color)] || colorMap.gray;
		const pages = doc.getPages();
		const tw = font.widthOfTextAtSize(text, size);
		for (let i = 0; i < pages.length; i++) {
			const page = pages[i];
			const { width, height } = page.getSize();
			if (options.diagonal) {
				const rad = Math.atan2(height, width);
				const diag = Math.sqrt(width * width + height * height);
				const x = diag / 2 - tw / 2;
				const y = 0;
				page.drawText(text, { x, y, size, font, color: rgb(...c), opacity, rotate: degrees(Math.atan2(height, width) * (180 / Math.PI)) });
			} else {
				page.drawText(text, { x: (width - tw) / 2, y: height / 2 - size / 2, size, font, color: rgb(...c), opacity });
			}
			onProgress(((i + 1) / pages.length) * 95);
		}
		const bytes = await doc.save();
		onProgress(100, 'Watermarked');
		return {
			artifacts: [{ name: `${baseName(file.name)}-watermarked.pdf`, blob: new Blob([bytes as unknown as BlobPart], { type: 'application/pdf' }), kind: 'pdf' }],
			stats: [{ label: 'Pages stamped', value: String(pages.length) }, { label: 'Text', value: text }]
		};
	}
});

export const pdfToJpg = defineTool({
	slug: 'pdf-to-jpg',
	name: 'PDF to JPG',
	category: 'pdf',
	tagline: 'Convert each PDF page into a high-quality JPG image.',
	description: 'Convert PDF to JPG for free in your browser. Each page becomes a sharp JPG image — no upload, no watermark, no signup, no limits.',
	answer: "Poke's PDF to JPG converter turns every page of your PDF into a high-quality JPG image, entirely in your browser. Choose resolution and quality, preview the pages, and download individual images or a zip. Nothing is uploaded — free, no signup, no watermark.",
	keywords: ['pdf to jpg', 'pdf to image', 'pdf to jpeg', 'convert pdf to jpg', 'pdf to jpg no upload'],
	steps: ['Drop your PDF.', 'Pick the image quality and resolution.', 'Download every page as JPG (individually or in a zip).'],
	input: { accept: '.pdf,application/pdf', label: 'Drop a PDF to convert' },
	heavy: true,
	options: [
		{ id: 'quality', label: 'JPG quality', type: 'select', default: 'high', options: [
			{ value: 'high', label: 'High (0.92) — larger files' },
			{ value: 'medium', label: 'Medium (0.8)' },
			{ value: 'low', label: 'Low (0.6) — smallest files' }
		] },
		{ id: 'dpi', label: 'Resolution', type: 'select', default: '2', options: [
			{ value: '1', label: '72 DPI — screen' },
			{ value: '2', label: '150 DPI — default' },
			{ value: '3', label: '220 DPI — sharp print' },
			{ value: '4', label: '300 DPI — max' }
		] }
	],
	related: ['jpg-to-pdf', 'compress-pdf', 'split-pdf', 'pdf-to-word'],
	faq: [
		{ q: 'How many pages can I convert at once?', a: 'There is no fixed limit — it depends on your device memory. A 100-page PDF converts fine on most computers and modern phones.' },
		{ q: 'Can I get all pages in one file?', a: 'Poke gives you a zip with one JPG per page. If you need a single image, use the JPG-to-PDF or Merge tools to recombine them.' },
		{ q: 'Are my PDF pages uploaded?', a: 'No. Rendering happens in your browser using PDF.js. Nothing crosses the network.' }
	],
	async run({ buffer, file, options, onProgress }) {
		const q = options.quality === 'high' ? 0.92 : options.quality === 'low' ? 0.6 : 0.8;
		const scale = Number(options.dpi) || 2;
		const pages = await renderPdfToImages(buffer, { scale, mime: 'image/jpeg', quality: q, onProgress: (p) => onProgress(p * 85) });
		onProgress(88, 'Packaging…');
		const zip = new JSZip();
		const base = baseName(file.name);
		const artifacts: { name: string; blob: Blob; kind: 'image' | 'file'; note?: string }[] = [];
		for (const p of pages) {
			zip.file(`${base}-page-${String(p.pageNumber).padStart(3, '0')}.jpg`, p.blob);
		}
		if (pages.length === 1) {
			artifacts.push({ name: `${base}-page-1.jpg`, blob: pages[0].blob, kind: 'image' });
		} else {
			artifacts.push({ name: `${base}-pages.zip`, blob: await zip.generateAsync({ type: 'blob' }), kind: 'file', note: `${pages.length} JPG pages` });
			artifacts.push({ name: `${base}-page-1.jpg`, blob: pages[0].blob, kind: 'image', note: 'Page 1 (preview)' });
		}
		onProgress(100, 'Converted');
		const total = pages.reduce((s, p) => s + p.blob.size, 0);
		return {
			artifacts,
			stats: [{ label: 'Pages converted', value: String(pages.length) }, { label: 'Image size', value: `${pages[0].width} × ${pages[0].height}px` }, { label: 'Total', value: formatBytes(total) }]
		};
	}
});

export const jpgToPdf = defineTool({
	slug: 'jpg-to-pdf',
	name: 'JPG to PDF',
	category: 'pdf',
	tagline: 'Combine JPG, PNG, WebP or HEIC images into one PDF.',
	description: 'Convert JPG to PDF for free in your browser. Combine multiple images into one PDF in any order — no upload, no watermark, no signup.',
	answer: "Poke's JPG to PDF converter combines one or many images — JPG, PNG, WebP, AVIF or HEIC — into a single PDF, entirely in your browser. Drag to reorder, choose page size, and download instantly. Nothing is uploaded. Free, with no watermark and no signup.",
	keywords: ['jpg to pdf', 'png to pdf', 'image to pdf', 'convert images to pdf', 'jpeg to pdf'],
	steps: ['Drop one or more images (JPG, PNG, WebP, HEIC).', 'Drag to reorder; optionally pick A4 or fit-to-image.', 'Download the PDF.'],
	input: { accept: 'image/*,.heic,.heif', multiple: true, minFiles: 1, maxFiles: 100, label: 'Drop images to combine into a PDF' },
	options: [
		{ id: 'pageSize', label: 'Page size', type: 'select', default: 'fit', options: [
			{ value: 'fit', label: 'Fit page to each image' },
			{ value: 'a4', label: 'A4 (with margins)' },
			{ value: 'letter', label: 'US Letter (with margins)' }
		] },
		{ id: 'margin', label: 'Margin (mm)', type: 'range', default: 10, min: 0, max: 40, step: 2 }
	],
	related: ['pdf-to-jpg', 'merge-pdf', 'compress-pdf', 'heic-to-jpg'],
	faq: [
		{ q: 'Can I combine many photos into one PDF?', a: 'Yes. Drop up to 100 images at once; they become one PDF in the order shown. Drag the cards to reorder before converting.' },
		{ q: 'Does it work with iPhone HEIC photos?', a: 'Yes. HEIC images are decoded locally in your browser before being added to the PDF.' },
		{ q: 'Is there a watermark?', a: 'Never. The PDF contains only your images.' }
	],
	async run({ files, options, onProgress }) {
		const { toDrawableImage } = await import('$lib/utils/images');
		const doc = await PDFDocument.create();
		const sizes: Record<string, [number, number]> = { a4: [595.28, 841.89], letter: [612, 792] };
		const marginPt = (Number(options.margin) || 0) * 2.8346;
		const pageSize = String(options.pageSize || 'fit');

		for (let i = 0; i < files.length; i++) {
			onProgress((i / files.length) * 90, `Embedding ${files[i].name}`);
			const img = await toDrawableImage(doc, files[i]);
			const iw = img.width, ih = img.height;
			if (pageSize === 'fit') {
				const page = doc.addPage([iw, ih]);
				page.drawImage(img, { x: 0, y: 0, width: iw, height: ih });
			} else {
				const [pw, ph] = sizes[pageSize];
				const page = doc.addPage([pw, ph]);
				const availW = pw - marginPt * 2, availH = ph - marginPt * 2;
				const s = Math.min(availW / iw, availH / ih);
				const w = iw * s, h = ih * s;
				page.drawImage(img, { x: (pw - w) / 2, y: (ph - h) / 2, width: w, height: h });
			}
		}
		const bytes = await doc.save();
		onProgress(100, 'PDF created');
		const blob = new Blob([bytes as unknown as BlobPart], { type: 'application/pdf' });
		return {
			artifacts: [{ name: `${baseName(files[0].name)}-images.pdf`, blob, kind: 'pdf' }],
			stats: [{ label: 'Images', value: String(files.length) }, { label: 'Pages', value: String(doc.getPageCount()) }, { label: 'Size', value: formatBytes(blob.size) }]
		};
	}
});

export const pdfToWord = defineTool({
	slug: 'pdf-to-word',
	name: 'PDF to Word',
	category: 'pdf',
	tagline: 'Extract text from a PDF into an editable Word document.',
	description: 'Convert PDF to Word (.docx) for free in your browser. Extracts the text of each page into an editable document — no upload, no signup, no watermark.',
	answer: "Poke's PDF to Word converter extracts the text from your PDF and builds an editable .docx file, entirely in your browser. It works best on text-based PDFs (not scanned images). Nothing is uploaded. Free, no signup, no watermark.",
	keywords: ['pdf to word', 'pdf to docx', 'convert pdf to word', 'pdf to editable word'],
	input: { accept: '.pdf,application/pdf', label: 'Drop a PDF to convert' },
	options: [
		{ id: 'pageBreaks', label: 'Keep page breaks', type: 'checkbox', default: true },
		{ id: 'heading', label: 'First line of each page as heading', type: 'checkbox', default: false }
	],
	related: ['pdf-to-jpg', 'compress-pdf', 'word-to-pdf', 'pdf-to-text'],
	faq: [
		{ q: 'Will the formatting be preserved exactly?', a: 'Poke extracts the text content and page structure into a clean editable document. Complex layouts, columns, and images are not reproduced — for pixel-perfect results you would need paid OCR/layout engines. For most text documents it works well.' },
		{ q: 'What about scanned PDFs?', a: 'Scanned pages are images, so there is no text to extract. This tool tells you when a PDF has little or no extractable text.' },
		{ q: 'Is my PDF uploaded?', a: 'No. Extraction and document generation happen in your browser.' }
	],
	async run({ buffer, file, options, onProgress }) {
		onProgress(10, 'Extracting text…');
		const { pages } = await extractPdfText(buffer, (p) => onProgress(10 + p * 0.5));
		const nonEmpty = pages.filter((p) => p.trim()).length;
		if (nonEmpty === 0) {
			throw new Error('This PDF has no extractable text — it is likely scanned images. Try the PDF to JPG tool or an OCR tool instead.');
		}
		const { Document, Packer, Paragraph, HeadingLevel, TextRun } = await import('docx');
		const children: any[] = [];
		pages.forEach((text, i) => {
			const lines = text.split('\n').map((l) => l.trimEnd());
			let first = true;
			for (const line of lines) {
				if (!line.trim()) { continue; }
				if (options.heading && first) {
					children.push(new Paragraph({ text: line, heading: HeadingLevel.HEADING_1 }));
					first = false;
				} else {
					children.push(new Paragraph({ children: [new TextRun({ text: line, size: 22 })] }));
					first = false;
				}
			}
			if (options.pageBreaks && i < pages.length - 1) children.push(new Paragraph({ pageBreakBefore: true, children: [] }));
		});
		onProgress(80, 'Building Word document…');
		const doc = new Document({ sections: [{ children }] });
		const blob = await Packer.toBlob(doc);
		onProgress(100, 'Converted');
		return {
			artifacts: [{ name: `${baseName(file.name)}.docx`, blob, kind: 'file' }],
			stats: [{ label: 'Pages', value: String(pages.length) }, { label: 'Words', value: String(pages.join(' ').split(/\s+/).filter(Boolean).length) }],
			note: 'Text is extracted in reading order. Images and complex layout are not carried over.'
		};
	}
});

export const pdfPageNumbers = defineTool({
	slug: 'pdf-page-numbers',
	name: 'Add Page Numbers to PDF',
	category: 'pdf',
	tagline: 'Stamp page numbers on every page — position and format your way.',
	description: 'Add page numbers to a PDF for free in your browser. Choose position, format and start number. No upload, no signup.',
	answer: "Poke's Add Page Numbers tool stamps page numbers onto every page of your PDF, right in your browser. Pick bottom or top placement, left, center or right, and a format like 1, 1 of N, or Page 1. Nothing is uploaded. Free, unlimited.",
	keywords: ['add page numbers to pdf', 'pdf page numbers', 'number pdf pages', 'paginate pdf'],
	input: { accept: '.pdf,application/pdf', label: 'Drop a PDF to number' },
	options: [
		{ id: 'position', label: 'Position', type: 'select', default: 'bottom-center', options: [
			{ value: 'bottom-center', label: 'Bottom center' }, { value: 'bottom-right', label: 'Bottom right' }, { value: 'bottom-left', label: 'Bottom left' },
			{ value: 'top-center', label: 'Top center' }, { value: 'top-right', label: 'Top right' }, { value: 'top-left', label: 'Top left' }
		] },
		{ id: 'format', label: 'Format', type: 'select', default: 'n', options: [
			{ value: 'n', label: '1' }, { value: 'n-of-total', label: '1 of N' }, { value: 'page-n', label: 'Page 1' }, { value: 'page-n-of-total', label: 'Page 1 of N' }
		] },
		{ id: 'start', label: 'Start numbering at', type: 'number', default: 1, min: 1, max: 9999 }
	],
	related: ['watermark-pdf', 'merge-pdf', 'compress-pdf', 'rotate-pdf'],
	faq: [
		{ q: 'Can I start numbering from page 2?', a: 'Yes. Set "Start numbering at" to adjust the first number, or split the PDF first to remove a cover page.' }
	],
	async run({ buffer, file, options, onProgress }) {
		const doc = await PDFDocument.load(buffer, { ignoreEncryption: true });
		const font = await doc.embedFont(StandardFonts.Helvetica);
		const pages = doc.getPages();
		const total = pages.length;
		const start = Number(options.start) || 1;
		const size = 11;
		for (let i = 0; i < total; i++) {
			const n = start + i;
			const label = options.format === 'n-of-total' ? `${n} of ${total}` : options.format === 'page-n' ? `Page ${n}` : options.format === 'page-n-of-total' ? `Page ${n} of ${total}` : `${n}`;
			const page = pages[i];
			const { width, height } = page.getSize();
			const tw = font.widthOfTextAtSize(label, size);
			const pos = String(options.position);
			const margin = 18;
			let x = (width - tw) / 2;
			if (pos.endsWith('left')) x = margin;
			if (pos.endsWith('right')) x = width - tw - margin;
			const y = pos.startsWith('top') ? height - margin - size : margin;
			page.drawText(label, { x, y, size, font, color: rgb(0.35, 0.35, 0.35) });
			onProgress(((i + 1) / total) * 95);
		}
		const bytes = await doc.save();
		onProgress(100, 'Numbered');
		return {
			artifacts: [{ name: `${baseName(file.name)}-numbered.pdf`, blob: new Blob([bytes as unknown as BlobPart], { type: 'application/pdf' }), kind: 'pdf' }],
			stats: [{ label: 'Pages numbered', value: String(total) }]
		};
	}
});

export const protectPdf = defineTool({
	slug: 'protect-pdf',
	name: 'Protect PDF with Password',
	category: 'pdf',
	tagline: 'Encrypt a PDF with AES-256 so only password holders can open it.',
	description: 'Password-protect a PDF for free with real AES-256 encryption, entirely in your browser. No upload — your password never leaves your device.',
	answer: "Poke's Protect PDF tool encrypts your PDF with AES-256 using a password you choose, entirely in your browser. The encrypted file requires the password to open. Neither your document nor your password ever leaves your device. Free, no signup, no limits.",
	keywords: ['protect pdf', 'password protect pdf', 'encrypt pdf', 'pdf password', 'lock pdf'],
	input: { accept: '.pdf,application/pdf', label: 'Drop a PDF to encrypt' },
	options: [
		{ id: 'password', label: 'Password', type: 'text', default: '', placeholder: 'Choose a strong password' },
		{ id: 'algorithm', label: 'Encryption', type: 'select', default: 'AES-256', options: [
			{ value: 'AES-256', label: 'AES-256 (strongest, modern readers)' },
			{ value: 'AES-128', label: 'AES-128 (compatible)' }
		] }
	],
	related: ['unlock-pdf', 'watermark-pdf', 'compress-pdf', 'merge-pdf'],
	faq: [
		{ q: 'What encryption does Poke use?', a: 'AES-256 (the modern PDF 2.0 standard) by default, or AES-128 for older readers. The password never leaves your browser.' },
		{ q: 'Can I recover the password if I forget it?', a: 'No — there is no backdoor and no server involved. If you lose the password, the file cannot be opened. Store it safely.' },
		{ q: 'Is the password sent anywhere?', a: 'No. Encryption is performed locally. You can turn off your network and it still works.' }
	],
	async run({ buffer, file, options, onProgress }) {
		const password = String(options.password || '');
		if (password.length < 4) throw new Error('Please enter a password of at least 4 characters.');
		onProgress(30, 'Encrypting…');
		const doc = await PDFDocument.load(buffer, { ignoreEncryption: true });
		doc.encrypt({ userPassword: password, ownerPassword: password + '#poke', algorithm: options.algorithm === 'AES-128' ? 'AES-128' : 'AES-256' } as any);
		const bytes = await doc.save();
		onProgress(100, 'Encrypted');
		return {
			artifacts: [{ name: `${baseName(file.name)}-protected.pdf`, blob: new Blob([bytes as unknown as BlobPart], { type: 'application/pdf' }), kind: 'pdf' }],
			stats: [{ label: 'Encryption', value: String(options.algorithm) }, { label: 'Size', value: formatBytes(bytes.length) }],
			note: 'Remember your password — it cannot be recovered. The file will ask for it when opened.'
		};
	}
});

export const unlockPdf = defineTool({
	slug: 'unlock-pdf',
	name: 'Unlock PDF',
	category: 'pdf',
	tagline: 'Remove password protection from a PDF you have the password for.',
	description: 'Remove a password from a PDF you own, in your browser. Enter the password once and get an unprotected copy. No upload, no signup.',
	answer: "Poke's Unlock PDF tool removes password protection from a PDF when you know the password. It decrypts and re-creates the document entirely in your browser, so the password and file never leave your device. Free, no signup, no watermark.",
	keywords: ['unlock pdf', 'remove pdf password', 'decrypt pdf', 'pdf password remover'],
	input: { accept: '.pdf,application/pdf', label: 'Drop a password-protected PDF' },
	options: [{ id: 'password', label: 'Current password', type: 'text', default: '', placeholder: 'The PDF\'s open password' }],
	related: ['protect-pdf', 'merge-pdf', 'compress-pdf', 'split-pdf'],
	faq: [
		{ q: 'Can Poke crack or bypass a password I do not know?', a: 'No. Poke requires the correct password — it removes protection from documents you are authorized to open. It does not brute-force or bypass passwords.' },
		{ q: 'How does unlocking work?', a: 'Poke opens the PDF with your password and copies its pages into a new, unencrypted document. The result opens anywhere without a password.' }
	],
	async run({ buffer, file, options, onProgress }) {
		const password = String(options.password || '');
		if (!password) throw new Error('Enter the current password for this PDF.');
		onProgress(20, 'Decrypting…');
		let src;
		try {
			src = await PDFDocument.load(buffer, { password } as any);
		} catch {
			throw new Error('Incorrect password — could not decrypt this PDF. Check the password and try again.');
		}
		const out = await PDFDocument.create();
		const copied = await out.copyPages(src, src.getPageIndices());
		copied.forEach((p) => out.addPage(p));
		onProgress(80, 'Re-building…');
		const bytes = await out.save();
		onProgress(100, 'Unlocked');
		return {
			artifacts: [{ name: `${baseName(file.name)}-unlocked.pdf`, blob: new Blob([bytes as unknown as BlobPart], { type: 'application/pdf' }), kind: 'pdf' }],
			stats: [{ label: 'Pages', value: String(out.getPageCount()) }, { label: 'Size', value: formatBytes(bytes.length) }]
		};
	}
});

export const pdfDeletePages = defineTool({
	slug: 'pdf-delete-pages',
	name: 'Delete PDF Pages',
	category: 'pdf',
	tagline: 'Remove unwanted pages from a PDF and keep the rest.',
	description: 'Delete pages from a PDF for free in your browser. Specify which pages to remove and download the cleaned PDF — no upload, no signup.',
	answer: "Poke's Delete PDF Pages tool removes the pages you choose from a PDF, entirely in your browser. Enter pages like 2, 5-7 and get a clean copy without them. Your file never leaves your device. Free, no signup, no watermark.",
	keywords: ['delete pdf pages', 'remove pages from pdf', 'pdf page remover'],
	input: { accept: '.pdf,application/pdf', label: 'Drop a PDF' },
	options: [{ id: 'pages', label: 'Pages to delete (e.g. 2, 5-7)', type: 'text', default: '', placeholder: '2, 5-7' }],
	related: ['split-pdf', 'merge-pdf', 'rotate-pdf', 'compress-pdf'],
	faq: [{ q: 'Which pages can I delete?', a: 'Any page or range. Enter numbers and spans separated by commas, like "1, 4-6". The rest of the document is kept intact.' }],
	async run({ buffer, file, options, onProgress }) {
		if (!String(options.pages || '').trim()) throw new Error('Enter the pages you want to delete, e.g. 2, 5-7');
		const src = await PDFDocument.load(buffer, { ignoreEncryption: true });
		const total = src.getPageCount();
		const del = new Set(parsePageList(String(options.pages), total));
		const keep = Array.from({ length: total }, (_, i) => i).filter((i) => !del.has(i));
		if (keep.length === 0) throw new Error('You asked to delete every page. Leave at least one page.');
		onProgress(40, 'Removing pages…');
		const out = await PDFDocument.create();
		const copied = await out.copyPages(src, keep);
		copied.forEach((p) => out.addPage(p));
		const bytes = await out.save();
		onProgress(100, 'Done');
		return {
			artifacts: [{ name: `${baseName(file.name)}-edited.pdf`, blob: new Blob([bytes as unknown as BlobPart], { type: 'application/pdf' }), kind: 'pdf' }],
			stats: [{ label: 'Pages removed', value: String(total - keep.length) }, { label: 'Pages remaining', value: String(keep.length) }]
		};
	}
});

export const pdfToText = defineTool({
	slug: 'pdf-to-text',
	name: 'PDF to Text',
	category: 'pdf',
	tagline: 'Extract all selectable text from a PDF into plain text.',
	description: 'Extract text from a PDF for free in your browser. Get clean, copyable plain text from any text-based PDF — no upload, no signup.',
	answer: "Poke's PDF to Text tool extracts the selectable text from every page of your PDF, entirely in your browser. Copy it or download a .txt file. Nothing is uploaded — free, no signup, and no limits.",
	keywords: ['pdf to text', 'extract text from pdf', 'pdf text extractor', 'copy text from pdf'],
	input: { accept: '.pdf,application/pdf', label: 'Drop a PDF to extract text from' },
	related: ['pdf-to-word', 'pdf-to-jpg', 'pdf-to-markdown', 'compress-pdf'],
	faq: [{ q: 'Why is my output blank?', a: 'Scanned PDFs contain page images, not text. This tool tells you when a PDF has no extractable text; you would need OCR for scanned pages.' }],
	async run({ buffer, options, onProgress }) {
		const { pages } = await extractPdfText(buffer, (p) => onProgress(p * 0.95));
		const text = pages.map((p, i) => (pages.length > 1 ? `── Page ${i + 1} ──\n${p}` : p)).join('\n\n');
		if (!text.trim()) throw new Error('No extractable text found — this PDF is likely scanned images. Try PDF to JPG instead.');
		onProgress(100, 'Extracted');
		return {
			text,
			artifacts: [{ name: 'extracted-text.txt', blob: new Blob([text], { type: 'text/plain' }), kind: 'text' }],
			stats: [{ label: 'Pages', value: String(pages.length) }, { label: 'Characters', value: text.length.toLocaleString() }, { label: 'Words', value: text.split(/\s+/).filter(Boolean).length.toLocaleString() }]
		};
	}
});

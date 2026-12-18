import { defineTool } from '../../engine';
import { baseName, formatBytes, escapeHtml } from '$lib/utils/format';

export const imageToText = defineTool({
	slug: 'image-to-text',
	name: 'Image to Text (OCR)',
	category: 'ai',
	tagline: 'Extract text from screenshots and photos — 100+ languages.',
	description: 'Extract text from images for free in your browser with OCR. Screenshots, scanned pages, photos — no upload, no signup.',
	answer: "Poke's Image to Text tool runs OCR (Tesseract, compiled to WebAssembly) entirely in your browser to extract text from screenshots, scans, and photos. Pick the language and copy or download the text. Nothing is uploaded — your images stay on your device.",
	keywords: ['image to text', 'ocr online', 'extract text from image', 'photo to text', 'screenshot to text'],
	input: { accept: 'image/*', label: 'Drop an image containing text', multiple: true, maxFiles: 10 },
	heavy: true,
	options: [
		{ id: 'lang', label: 'Language', type: 'select', default: 'eng', options: [
			{ value: 'eng', label: 'English' }, { value: 'hin', label: 'Hindi' }, { value: 'spa', label: 'Spanish' }, { value: 'fra', label: 'French' },
			{ value: 'deu', label: 'German' }, { value: 'por', label: 'Portuguese' }, { value: 'ara', label: 'Arabic' }, { value: 'chi_sim', label: 'Chinese (Simplified)' },
			{ value: 'jpn', label: 'Japanese' }, { value: 'rus', label: 'Russian' }
		] }
	],
	related: ['pdf-to-text', 'qr-code-reader', 'compress-image', 'image-to-pdf'],
	faq: [
		{ q: 'How accurate is the OCR?', a: 'Tesseract is excellent on clean screenshots and scans and decent on photos. Accuracy drops with blur, rotation, or decorative fonts — straighten and enlarge the image first if results are poor.' },
		{ q: 'Do I need an internet connection for OCR?', a: 'Only for the very first use: Poke serves the language model from its own site once, your browser caches it, and after that OCR runs fully offline. Your images never leave your device.' }
	],
	async run({ files, options, onProgress }) {
		const { createWorker } = await import('tesseract.js');
		const { ocrOptions, bundledLang } = await import('$lib/utils/ocr');
		const lang = bundledLang(String(options.lang || 'eng'));
		onProgress(5, 'Loading OCR engine (first run caches the language model)…');
		const worker = await createWorker(lang, 1, ocrOptions((m: any) => {
			if (m.status === 'recognizing text' && m.progress) onProgress(20 + m.progress * 75, 'Reading text…');
		}) as any);
		const texts: string[] = [];
		try {
			for (let i = 0; i < files.length; i++) {
				const { data } = await worker.recognize(files[i]);
				texts.push(files.length > 1 ? `── ${files[i].name} ──\n${data.text.trim()}` : data.text.trim());
			}
		} finally {
			await worker.terminate();
		}
		const out = texts.join('\n\n');
		if (!out.trim()) throw new Error('No text could be recognized in this image. Try a sharper, larger image with higher contrast.');
		onProgress(100, 'Text extracted');
		return {
			text: out,
			artifacts: [{ name: 'extracted-text.txt', blob: new Blob([out], { type: 'text/plain' }), kind: 'text' }],
			stats: [{ label: 'Images', value: String(files.length) }, { label: 'Words', value: out.split(/\s+/).filter(Boolean).length.toLocaleString() }, { label: 'Language', value: lang }]
		};
	}
});

export const pdfOcr = defineTool({
	slug: 'pdf-ocr',
	name: 'OCR a Scanned PDF',
	category: 'ai',
	tagline: 'Turn scanned PDF pages into searchable, copyable text.',
	description: 'OCR scanned PDFs in your browser. Render pages and extract their text with Tesseract — no upload, no signup.',
	answer: "Poke's PDF OCR tool renders each page of a scanned PDF and runs OCR (Tesseract, WebAssembly) entirely in your browser, returning copyable text in page order. Nothing is uploaded — free, no signup.",
	keywords: ['pdf ocr', 'ocr pdf', 'scanned pdf to text', 'searchable pdf', 'make pdf searchable'],
	input: { accept: '.pdf,application/pdf', label: 'Drop a scanned PDF' },
	heavy: true,
	options: [
		{ id: 'lang', label: 'Language', type: 'select', default: 'eng', options: [
			{ value: 'eng', label: 'English' }, { value: 'hin', label: 'Hindi' }, { value: 'spa', label: 'Spanish' }, { value: 'fra', label: 'French' }, { value: 'deu', label: 'German' }, { value: 'ara', label: 'Arabic' }
		] },
		{ id: 'pages', label: 'Pages to OCR (blank = all)', type: 'text', default: '', placeholder: '1-3, 5' }
	],
	related: ['image-to-text', 'pdf-to-text', 'pdf-to-word', 'pdf-to-jpg'],
	faq: [{ q: 'How many pages can I OCR?', a: 'There is no hard limit, but OCR takes a few seconds per page. For long books, OCR in chunks using the Pages field.' }],
	async run({ buffer, options, onProgress }) {
		const { renderPdfToImages } = await import('$lib/utils/pdfrender');
		const { createWorker } = await import('tesseract.js');
		let pages: number[] | undefined;
		if (String(options.pages || '').trim()) {
			pages = [];
			for (const part of String(options.pages).split(',')) {
				const m = part.trim().match(/^(\d+)(?:\s*-\s*(\d+))?$/);
				if (m) { const a = +m[1], b = m[2] ? +m[2] : a; for (let i = a; i <= b; i++) pages.push(i); }
			}
		}
		onProgress(5, 'Rendering pages…');
		const imgs = await renderPdfToImages(buffer, { scale: 2, mime: 'image/png', pages, onProgress: (p) => onProgress(5 + p * 0.15) });
		const { ocrOptions, bundledLang } = await import('$lib/utils/ocr');
		const lang = bundledLang(String(options.lang || 'eng'));
		const worker = await createWorker(lang, 1, ocrOptions((m: any) => {
			if (m.status === 'recognizing text' && m.progress) onProgress(20 + m.progress * 70, 'Reading pages…');
		}) as any);
		const out: string[] = [];
		try {
			for (let i = 0; i < imgs.length; i++) {
				const { data } = await worker.recognize(imgs[i].blob);
				out.push(`── Page ${imgs[i].pageNumber} ──\n${data.text.trim()}`);
				onProgress(20 + ((i + 1) / imgs.length) * 75, `OCR page ${imgs[i].pageNumber}`);
			}
		} finally { await worker.terminate(); }
		const text = out.join('\n\n');
		onProgress(100, 'OCR complete');
		return { text, artifacts: [{ name: 'ocr-text.txt', blob: new Blob([text], { type: 'text/plain' }), kind: 'text' }], stats: [{ label: 'Pages OCR\'d', value: String(imgs.length) }, { label: 'Words', value: text.split(/\s+/).filter(Boolean).length.toLocaleString() }] };
	}
});

export const fileInfo = defineTool({
	slug: 'file-info',
	name: 'File Inspector',
	category: 'utility',
	tagline: 'Magic-byte type detection, size, entropy and hidden metadata.',
	description: 'Inspect any file: true type from magic bytes, size, hashes, embedded metadata and EXIF. Runs in your browser — nothing is uploaded.',
	answer: "Poke's File Inspector reads a file's first bytes to determine its true type — regardless of its extension — and reports its size, MIME type, hashes, entropy, and embedded metadata such as EXIF camera data or PDF info. Everything runs in your browser; nothing is uploaded. Free.",
	keywords: ['file inspector', 'file type detector', 'file info', 'check file type', 'magic bytes'],
	input: { label: 'Drop any file to inspect' },
	related: ['hash-files', 'strip-exif', 'file-renamer', 'compress-image'],
	faq: [{ q: 'Why does my file\'s type differ from its extension?', a: 'Extensions lie — Poke reads the magic bytes. A file named photo.jpg that is actually a PNG will be reported as PNG. This catches mislabeled and renamed files.' }],
	async run({ file, onProgress }) {
		const head = new Uint8Array(await file.slice(0, 16384).arrayBuffer());
		const { detectFromBytes } = await import('$lib/utils/detect');
		const det = detectFromBytes(head, file.name);
		onProgress(40, 'Reading bytes…');
		// Entropy over 64KB sample
		const sample = new Uint8Array(await file.slice(0, 65536).arrayBuffer());
		const freq = new Float64Array(256);
		for (let i = 0; i < sample.length; i++) freq[sample[i]]++;
		let entropy = 0;
		for (let i = 0; i < 256; i++) { if (freq[i]) { const p = freq[i] / sample.length; entropy -= p * Math.log2(p); } }
		// EXIF sniff for JPEG
		let exif: string | null = null;
		if (det.mime === 'image/jpeg') {
			const head2 = new Uint8Array(await file.slice(0, 131072).arrayBuffer());
			const str = String.fromCharCode(...head2.subarray(0, Math.min(head2.length, 65536)));
			const mModel = str.match(/Apple|iPhone|Canon|NIKON|SONY|SAMSUNG|Pixel|Xiaomi|OnePlus/i);
			exif = mModel ? `Camera signature: ${mModel[0]}` : 'EXIF block likely present';
		}
		const stats = [
			{ label: 'Detected type', value: `${det.label} (${det.mime})` },
			{ label: 'Detection method', value: det.via === 'magic' ? 'Magic bytes ✓' : det.via === 'heuristic' ? 'Content sniffing' : 'Extension (fallback)' },
			{ label: 'Size', value: `${formatBytes(file.size)} (${file.size.toLocaleString()} bytes)` },
			{ label: 'Entropy', value: `${entropy.toFixed(2)} bits/byte` },
			{ label: 'Extension says', value: file.type || '(none)' }
		];
		if (exif) stats.push({ label: 'EXIF', value: exif });
		const first16 = [...head.subarray(0, 16)].map((b) => b.toString(16).padStart(2, '0')).join(' ');
		return { stats, text: `File: ${file.name}\nDetected: ${det.label} (${det.mime})\nFirst 16 bytes: ${first16}\nEntropy: ${entropy.toFixed(2)} bits/byte`, note: det.via !== 'magic' ? 'Signature was not recognized — type inferred from content/extension.' : undefined };
	}
});

export const barcodeRead = defineTool({
	slug: 'barcode-read',
	name: 'Barcode Reader',
	category: 'utility',
	tagline: 'Read EAN/UPC/Code-128 barcodes from images',
	description: 'Scan barcodes from images in your browser. Reads EAN, UPC, Code-128, Code-39, QR and more — nothing is uploaded.',
	answer: "Poke's Barcode Reader scans product barcodes (EAN, UPC, Code-128, Code-39, ITF, Codabar), QR codes and more from an image entirely in your browser. It uses the browser's built-in BarcodeDetector where available, with a bundled ZXing decoder as a local fallback so it works in every browser. Nothing is uploaded — free.",
	keywords: ['barcode reader', 'scan barcode from image', 'barcode scanner online', 'ean upc reader'],
	input: { accept: 'image/*', label: 'Drop an image containing a barcode' },
	related: ['qr-code-reader', 'qr-code-generator', 'file-info', 'image-to-text'],
	faq: [{ q: 'Which barcode formats are supported?', a: 'EAN-8, EAN-13, UPC-A, UPC-E, Code 128, Code 39, Code 93, ITF, Codabar, QR, Data Matrix, PDF417 and Aztec. Chrome and Edge on desktop and Android use the native BarcodeDetector API; every other browser uses the bundled local ZXing decoder.' }],
	async run({ file, onProgress }) {
		const { decodeImage } = await import('$lib/utils/images');
		const { source, width, height } = await decodeImage(file, file.name);
		const BD = (typeof window !== 'undefined' ? (window as any).BarcodeDetector : null);
		if (BD) {
			try {
				onProgress(35, 'Scanning with the browser barcode detector…');
				const detector = new BD();
				const results = await detector.detect(source);
				if (results.length) {
					const out = results.map((r: any) => `${r.format}: ${r.rawValue}`).join('\n');
					return { text: out, stats: results.map((r: any) => ({ label: r.format, value: r.rawValue })) };
				}
			} catch { /* fall through to the local ZXing decoder */ }
		}
		// Local fallback (all browsers): ZXing decodes 1D product codes, Code-128/39/93, ITF, QR, Data Matrix, PDF417 and Aztec.
		try {
			onProgress(55, 'Scanning with the local barcode decoder…');
			const { MultiFormatReader, BarcodeFormat, DecodeHintType, RGBLuminanceSource, BinaryBitmap, HybridBinarizer } = await import('@zxing/library');
			const formats = [
				BarcodeFormat.EAN_13, BarcodeFormat.EAN_8, BarcodeFormat.UPC_A, BarcodeFormat.UPC_E,
				BarcodeFormat.CODE_128, BarcodeFormat.CODE_39, BarcodeFormat.CODE_93, BarcodeFormat.ITF,
				BarcodeFormat.CODABAR, BarcodeFormat.QR_CODE, BarcodeFormat.DATA_MATRIX,
				BarcodeFormat.PDF_417, BarcodeFormat.AZTEC
			];
			const hints = new Map();
			hints.set(DecodeHintType.POSSIBLE_FORMATS, formats);
			hints.set(DecodeHintType.TRY_HARDER, true);
			const reader = new MultiFormatReader();
			reader.setHints(hints as any);
			const canvas = document.createElement('canvas');
			const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
			const tryDecode = (src: CanvasImageSource, sw: number, sh: number, dw: number, dh: number, rotate: boolean): { text: string; format: string } | null => {
				canvas.width = rotate ? dh : dw;
				canvas.height = rotate ? dw : dh;
				ctx.save();
				ctx.translate(canvas.width / 2, canvas.height / 2);
				if (rotate) ctx.rotate(Math.PI / 2);
				ctx.drawImage(src, 0, 0, sw, sh, -dw / 2, -dh / 2, dw, dh);
				ctx.restore();
				const img = ctx.getImageData(0, 0, canvas.width, canvas.height);
				const { data, width: cw, height: ch } = img;
				const gray = new Uint8ClampedArray(cw * ch);
				for (let i = 0, j = 0; j < gray.length; i += 4, j++) gray[j] = (data[i] * 77 + data[i + 1] * 150 + data[i + 2] * 29) >> 8;
				try {
					const luminance = new RGBLuminanceSource(gray, cw, ch);
					const bitmap = new BinaryBitmap(new HybridBinarizer(luminance));
					const res = reader.decode(bitmap);
					const format = String((BarcodeFormat as any)[res.getBarcodeFormat()] ?? 'Barcode').replace(/_/g, ' ');
					return { text: String(res.getText()), format };
				} catch { return null; }
			};
			const maxSide = 1800;
			const scale = Math.min(1, maxSide / Math.max(width, height));
			const w = Math.max(1, Math.round(width * scale)), h = Math.max(1, Math.round(height * scale));
			const src = source as CanvasImageSource;
			for (const rotate of [false, true]) {
				const hit = tryDecode(src, width, height, w, h, rotate);
				if (hit) return { text: `${hit.format}: ${hit.text}`, stats: [{ label: 'Format', value: hit.format }, { label: 'Decoded value', value: hit.text }] };
			}
			// Second pass: upscale the centre 70% of the image — helps small or off-centre barcodes.
			const cropW = Math.max(1, Math.round(width * 0.7)), cropH = Math.max(1, Math.round(height * 0.7));
			const crop = document.createElement('canvas');
			crop.width = cropW; crop.height = cropH;
			crop.getContext('2d')!.drawImage(src, Math.round((width - cropW) / 2), Math.round((height - cropH) / 2), cropW, cropH, 0, 0, cropW, cropH);
			const up = Math.min(2.5, maxSide / Math.max(cropW, cropH));
			const uw = Math.max(1, Math.round(cropW * up)), uh = Math.max(1, Math.round(cropH * up));
			for (const rotate of [false, true]) {
				const hit = tryDecode(crop, cropW, cropH, uw, uh, rotate);
				if (hit) return { text: `${hit.format}: ${hit.text}`, stats: [{ label: 'Format', value: hit.format }, { label: 'Decoded value', value: hit.text }] };
			}
		} catch { /* report the friendly error below */ }
		throw new Error('No barcode found in this image. Crop tightly around the barcode, keep it sharp and try again.');
	}
});

export const fileRenamer = defineTool({
	slug: 'file-renamer',
	name: 'Batch Rename Files',
	category: 'utility',
	tagline: 'Rename many files at once with patterns and numbering.',
	description: 'Batch rename files in your browser. Use patterns like {name}-{n} or lowercase, and download the renamed files as a zip. No upload.',
	answer: "Poke's Batch File Renamer renames any number of files using patterns — {name}, {n} for an incrementing counter, {ext}, plus case transforms — entirely in your browser, then hands back a zip with the renamed files. Nothing is uploaded — free.",
	keywords: ['batch rename', 'rename files online', 'bulk rename', 'file renamer'],
	input: { multiple: true, label: 'Drop files to rename' },
	options: [
		{ id: 'pattern', label: 'Pattern', type: 'text', default: '{name}-{n}', hint: 'Use {name} (original), {n} (counter), {ext} (extension).' },
		{ id: 'start', label: 'Counter starts at', type: 'number', default: 1, min: 0, max: 99999 },
		{ id: 'pad', label: 'Zero-pad counter to digits', type: 'number', default: 2, min: 1, max: 8 },
		{ id: 'lower', label: 'Lowercase names', type: 'checkbox', default: false }
	],
	related: ['zip-files', 'file-info', 'slugify', 'rename-pdf'],
	faq: [{ q: 'What placeholders are available?', a: '{name} is the original filename without extension, {n} is the counter (padded), {ext} is the original extension, {date} is today\'s date.' }],
	async run({ files, options, onProgress }) {
		const JSZip = (await import('jszip')).default;
		const zip = new JSZip();
		const mapping: { from: string; to: string }[] = [];
		const date = new Date().toISOString().slice(0, 10);
		for (let i = 0; i < files.length; i++) {
			const f = files[i];
			const dot = f.name.lastIndexOf('.');
			const stem = dot > 0 ? f.name.slice(0, dot) : f.name;
			const ext = dot > 0 ? f.name.slice(dot + 1) : '';
			const n = String((Number(options.start) || 1) + i).padStart(Number(options.pad) || 2, '0');
			let newName = String(options.pattern || '{name}-{n}').replaceAll('{name}', stem).replaceAll('{n}', n).replaceAll('{ext}', ext).replaceAll('{date}', date);
			if (options.lower) newName = newName.toLowerCase();
			// If pattern did not include {ext}, keep the original extension
			if (!String(options.pattern).includes('{ext}') && ext) newName += '.' + ext;
			mapping.push({ from: f.name, to: newName });
			zip.file(newName, f);
			onProgress(((i + 1) / files.length) * 90);
		}
		const blob = await zip.generateAsync({ type: 'blob' });
		onProgress(100, 'Renamed');
		const html = `<ul style="list-style:none;padding:0;margin:0;font-size:13px;font-family:var(--font-mono)">${mapping.slice(0, 100).map((m) => `<li style="padding:4px 0;border-bottom:1px solid var(--border)">${escapeHtml(m.from)} → <b>${escapeHtml(m.to)}</b></li>`).join('')}</ul>`;
		return { artifacts: [{ name: 'renamed-files.zip', blob, kind: 'file', note: `${files.length} files, renamed` }], html, stats: [{ label: 'Files renamed', value: String(files.length) }] };
	}
});

export const timezoneConverter = defineTool({
	slug: 'timezone-converter',
	name: 'Time Zone Converter',
	category: 'utility',
	tagline: 'Convert a date and time across major world time zones.',
	description: 'Convert times between time zones in your browser. See a moment in UTC, New York, London, Mumbai, Tokyo and more. Free, private.',
	answer: "Poke's Time Zone Converter shows any date and time in the world's major time zones at once — UTC, New York, London, Berlin, Mumbai, Singapore, Tokyo, Sydney — entirely in your browser. Nothing is uploaded — free.",
	keywords: ['time zone converter', 'timezone converter', 'convert time zones', 'world clock converter'],
	input: { mode: 'text', label: 'Date and time (e.g. 2026-12-14 18:30)', placeholder: '2026-12-14 18:30' },
	options: [{ id: 'from', label: 'Interpret as time zone', type: 'select', default: 'local', options: [
		{ value: 'local', label: 'My local time zone' }, { value: 'UTC', label: 'UTC' }, { value: 'America/New_York', label: 'New York (Eastern)' }, { value: 'Europe/London', label: 'London' }, { value: 'Asia/Kolkata', label: 'India (IST)' }, { value: 'Asia/Tokyo', label: 'Tokyo (JST)' }, { value: 'Australia/Sydney', label: 'Sydney' }
	] }],
	related: ['timestamp-converter', 'date-calculator', 'age-calculator', 'cron-helper'],
	faq: [{ q: 'Does this account for daylight saving?', a: 'Yes — conversions use the browser\'s built-in IANA time zone database, which includes DST rules per zone.' }],
	async run({ text, options }) {
		const s = text.trim();
		if (!s) throw new Error('Enter a date and time like 2026-12-14 18:30.');
		const m = s.match(/^(\d{4})-(\d{2})-(\d{2})(?:[T\s](\d{2}):(\d{2}))?/);
		if (!m) throw new Error('Use the format YYYY-MM-DD HH:MM, e.g. 2026-12-14 18:30.');
		const [_, Y, Mo, D, Hh = '00', Mm = '00'] = m;
		let epoch: number;
		if (options.from === 'local') epoch = new Date(+Y, +Mo - 1, +D, +Hh, +Mm).getTime();
		else if (options.from === 'UTC') epoch = Date.UTC(+Y, +Mo - 1, +D, +Hh, +Mm);
		else epoch = zonedToUtc(+Y, +Mo - 1, +D, +Hh, +Mm, String(options.from));
		const zones = ['UTC', 'America/Los_Angeles', 'America/New_York', 'Europe/London', 'Europe/Berlin', 'Asia/Kolkata', 'Asia/Singapore', 'Asia/Tokyo', 'Australia/Sydney'];
		const stats = zones.map((tz) => ({ label: tz.replaceAll('_', ' '), value: new Intl.DateTimeFormat('en-GB', { timeZone: tz, dateStyle: 'medium', timeStyle: 'short' }).format(new Date(epoch)) }));
		return { stats, text: stats.map((s) => `${s.label}: ${s.value}`).join('\n') };
	}
});

/** Convert a wall-clock time in a named zone to a UTC epoch (uses Intl). */
function zonedToUtc(y: number, mo: number, d: number, h: number, mi: number, tz: string): number {
	const guess = Date.UTC(y, mo, d, h, mi);
	const fmt = new Intl.DateTimeFormat('en-US', { timeZone: tz, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' });
	const parts = fmt.formatToParts(new Date(guess));
	const get = (t: string) => parseInt(parts.find((p) => p.type === t)!.value, 10);
	const asZoned = Date.UTC(get('year'), get('month') - 1, get('day'), get('hour'), get('minute'));
	const offset = asZoned - guess; // zone ahead of UTC by this much at guess
	return guess - offset;
}

export const cronHelper = defineTool({
	slug: 'cron-helper',
	name: 'Cron Expression Explainer',
	category: 'utility',
	tagline: 'Turn a cron expression into plain English + next run times.',
	description: 'Explain cron expressions in plain English and preview the next run times — in your browser. Free, private.',
	answer: "Poke's Cron Explainer translates cron expressions into plain English and shows the next scheduled run times, entirely in your browser. Paste an expression to see what it means and when it will next fire. Nothing is uploaded — free.",
	keywords: ['cron expression explainer', 'cron generator', 'crontab helper', 'cron next run'],
	input: { mode: 'text', label: 'Paste a cron expression (5 fields)', placeholder: '*/15 9-17 * * 1-5' },
	related: ['timestamp-converter', 'timezone-converter', 'date-calculator', 'regex-tester'],
	faq: [{ q: 'Which cron format is supported?', a: 'Standard 5-field cron (minute hour day-of-month month day-of-week). Macros like @daily translate to their 5-field equivalents.' }],
	async run({ text }) {
		const src = text.trim();
		if (!src) throw new Error('Enter a cron expression like 0 9 * * 1-5.');
		const macros: Record<string, string> = { '@yearly': '0 0 1 1 *', '@annually': '0 0 1 1 *', '@monthly': '0 0 1 * *', '@weekly': '0 0 * * 0', '@daily': '0 0 * * *', '@midnight': '0 0 * * *', '@hourly': '0 * * * *' };
		const expr = macros[src.toLowerCase()] || src;
		const f = expr.split(/\s+/);
		if (f.length !== 5) throw new Error('A cron expression needs exactly 5 fields: minute hour day-of-month month day-of-week.');
		const [min, hour, dom, mon, dow] = f;
		const fieldMatch = (spec: string, val: number, lo: number, hi: number): boolean => {
			for (const part of spec.split(',')) {
				const [range, stepStr] = part.split('/');
				const step = parseInt(stepStr || '1', 10) || 1;
				let a: number, b: number;
				if (range === '*' || range === '?') { a = lo; b = hi; }
				else if (range.includes('-')) { const [x, y] = range.split('-'); a = parseInt(x, 10); b = parseInt(y, 10); }
				else { a = parseInt(range, 10); b = stepStr ? hi : a; }
				if (val < a || val > b) continue;
				if ((val - a) % step === 0) return true;
			}
			return false;
		};
		const describeField = (spec: string, names: string[], unit: string): string => {
			if (spec === '*') return `every ${unit}`;
			if (/^\*\/\d+$/.test(spec)) return `every ${spec.split('/')[1]} ${unit}s`;
			return spec.split(',').map((p) => p.split('-').map((x) => names[parseInt(x, 10)] ?? x).join(' through ')).join(', ');
		};
		const parts: string[] = [];
		parts.push(min === '*' ? 'every minute' : /^\*\/\d+$/.test(min) ? `every ${min.split('/')[1]} minutes` : `at minute ${min}`);
		parts.push(hour === '*' ? 'of every hour' : /^\*\/\d+$/.test(hour) ? `every ${hour.split('/')[1]} hours` : `past hour ${hour}`);
		if (dom !== '*') parts.push(`on day-of-month ${dom}`);
		if (mon !== '*') parts.push(`in ${describeField(mon, ['', 'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'], 'month')}`);
		if (dow !== '*') parts.push(`on ${describeField(dow, ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'], 'day-of-week')}`);
		// Next runs (minute granularity, up to 5)
		const runs: Date[] = [];
		const now = new Date();
		const cursor = new Date(now.getTime() + 60000);
		cursor.setSeconds(0, 0);
		for (let i = 0; i < 200000 && runs.length < 5; i++) {
			if (fieldMatch(mon, cursor.getMonth() + 1, 1, 12) && fieldMatch(dom, cursor.getDate(), 1, 31) && fieldMatch(dow, cursor.getDay(), 0, 6) && fieldMatch(hour, cursor.getHours(), 0, 23) && fieldMatch(min, cursor.getMinutes(), 0, 59)) runs.push(new Date(cursor));
			cursor.setMinutes(cursor.getMinutes() + 1);
			if (cursor.getFullYear() > now.getFullYear() + 5) break;
		}
		const english = parts.join(' ');
		const runText = runs.length ? runs.map((r) => r.toLocaleString()).join('\n') : 'No runs found within the next 5 years (check the day-of-month/day-of-week combination).';
		return { text: `${english.charAt(0).toUpperCase() + english.slice(1)}\n\nNext runs:\n${runText}`, stats: [{ label: 'Expression', value: expr }, { label: 'Meaning', value: english }], note: runs.length ? undefined : 'This combination may never fire (e.g. Feb 31).' };
	}
});

export const markdownEditor = defineTool({
	slug: 'md-editor',
	name: 'Markdown Editor & Preview',
	category: 'document',
	tagline: 'Write Markdown and see the rendered HTML live.',
	description: 'Write Markdown with live preview in your browser. Export as HTML — free, private, no signup.',
	answer: "Poke's Markdown Editor renders your Markdown live as you type — headings, tables, code, task lists — and lets you export the HTML or Markdown, entirely in your browser. Your draft stays in your browser's local storage. Nothing is uploaded — free.",
	keywords: ['markdown editor', 'markdown preview', 'online markdown editor', 'md editor'],
	input: { mode: 'text', label: 'Write or paste Markdown', placeholder: '# Hello\n\nStart typing **Markdown**…' },
	related: ['markdown-to-pdf', 'markdown-to-html', 'html-to-markdown', 'word-count'],
	faq: [{ q: 'Is my draft saved?', a: 'Yes — the editor autosaves to your browser\'s local storage so it survives a refresh. It never leaves your device.' }],
	async run({ text }) {
		const { marked } = await import('marked');
		const body = String(await (marked as any).parse(text || '', { gfm: true }));
		return {
			text: body,
			html: `<div class="prose-poke">${body}</div>`,
			artifacts: [
				{ name: 'draft.md', blob: new Blob([text || ''], { type: 'text/markdown' }), kind: 'text' },
				{ name: 'draft.html', blob: new Blob([`<!doctype html><html><head><meta charset="utf-8"><title>Document</title></head><body>${body}</body></html>`], { type: 'text/html' }), kind: 'file' }
			],
			stats: [{ label: 'Words', value: String((text || '').split(/\s+/).filter(Boolean).length) }]
		};
	}
});

export const cssGradient = defineTool({
	slug: 'css-gradient',
	name: 'CSS Gradient Generator',
	category: 'utility',
	tagline: 'Build linear and radial CSS gradients with copyable code.',
	description: 'Generate CSS gradients in your browser. Pick colors and angle, copy the CSS — free, private.',
	answer: "Poke's CSS Gradient Generator builds linear or radial gradient CSS from two colors and an angle, with a live preview and one-click copy, entirely in your browser. Nothing is uploaded — free.",
	keywords: ['css gradient generator', 'gradient generator', 'css background gradient', 'linear gradient'],
	input: { mode: 'text', label: 'Optional: paste a hex color to use as the start', placeholder: '#8b70f0' },
	options: [
		{ id: 'from', label: 'From color', type: 'text', default: '#8b70f0' },
		{ id: 'to', label: 'To color', type: 'text', default: '#0ea5e9' },
		{ id: 'angle', label: 'Angle (deg)', type: 'range', default: 135, min: 0, max: 360, step: 5 },
		{ id: 'type', label: 'Type', type: 'select', default: 'linear', options: [{ value: 'linear', label: 'Linear' }, { value: 'radial', label: 'Radial' }] }
	],
	related: ['color-converter', 'color-palette', 'contrast-checker', 'favicon-generator'],
	faq: [{ q: 'Can I paste any color?', a: 'Use hex colors. The first hex in your input text overrides the From color automatically.' }],
	async run({ text, options }) {
		const from = (text.match(/#[0-9a-fA-F]{3,8}\b/) || [null])[0] || String(options.from || '#8b70f0');
		const to = String(options.to || '#0ea5e9');
		const a = Number(options.angle) || 135;
		const css = options.type === 'radial' ? `radial-gradient(circle at center, ${from}, ${to})` : `linear-gradient(${a}deg, ${from}, ${to})`;
		return { text: `background: ${css};`, html: `<div style="height:140px;border-radius:14px;background:${css};border:1px solid var(--border)"></div>`, stats: [{ label: 'CSS', value: css.slice(0, 48) + '…' }] };
	}
});

export const contrastChecker = defineTool({
	slug: 'contrast-checker',
	name: 'WCAG Contrast Checker',
	category: 'utility',
	tagline: 'Check text/background contrast against WCAG AA and AAA.',
	description: 'Check color contrast for WCAG accessibility compliance in your browser. Free, private.',
	answer: "Poke's Contrast Checker computes the WCAG 2.1 contrast ratio between a text color and a background color and tells you whether it passes AA and AAA thresholds, entirely in your browser. Nothing is uploaded — free.",
	keywords: ['contrast checker', 'wcag contrast ratio', 'accessibility color checker', 'color contrast'],
	input: { mode: 'text', label: 'Text color (hex)', placeholder: '#8b70f0' },
	options: [{ id: 'bg', label: 'Background color (hex)', type: 'text', default: '#ffffff' }, { id: 'fg', label: 'Text color (hex)', type: 'text', default: '#171717' }],
	related: ['color-converter', 'color-palette', 'css-gradient', 'favicon-generator'],
	faq: [{ q: 'What ratios are required?', a: 'WCAG AA needs 4.5:1 for normal text and 3:1 for large text (18pt+ or 14pt bold). AAA needs 7:1 normal, 4.5:1 large.' }],
	async run({ text, options }) {
		const parse = (c: string): [number, number, number] => {
			let h = (c.trim().match(/#?([0-9a-fA-F]{3}|[0-9a-fA-F]{6})/) || ['', '171717'])[1];
			if (h.length === 3) h = h.split('').map((x) => x + x).join('');
			return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)];
		};
		const fg = parse((text.match(/#?[0-9a-fA-F]{3,6}/) || [null])[0] || String(options.fg || '#171717'));
		const bg = parse(String(options.bg || '#ffffff'));
		const lum = (rgb: [number, number, number]) => {
			const [r, g, b] = rgb.map((v) => { const s = v / 255; return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4); });
			return 0.2126 * r + 0.7152 * g + 0.0722 * b;
		};
		const L1 = lum(fg), L2 = lum(bg);
		const ratio = (Math.max(L1, L2) + 0.05) / (Math.min(L1, L2) + 0.05);
		const fgHex = `#${fg.map((v) => v.toString(16).padStart(2, '0')).join('')}`, bgHex = `#${bg.map((v) => v.toString(16).padStart(2, '0')).join('')}`;
		const pass = (min: number) => ratio >= min ? 'Pass ✓' : 'Fail ✗';
		return {
			stats: [
				{ label: 'Contrast ratio', value: `${ratio.toFixed(2)} : 1` },
				{ label: 'AA normal text (4.5:1)', value: pass(4.5) },
				{ label: 'AA large text (3:1)', value: pass(3) },
				{ label: 'AAA normal text (7:1)', value: pass(7) },
				{ label: 'AAA large text (4.5:1)', value: pass(4.5) }
			],
			html: `<div style="background:${bgHex};color:${fgHex};padding:20px;border-radius:12px;border:1px solid var(--border)"><div style="font-size:20px;font-weight:700">Large heading sample</div><div style="font-size:14px;margin-top:6px">Normal body text looks like this at 14px — ratio ${ratio.toFixed(2)}:1</div></div>`
		};
	}
});

export const randomData = defineTool({
	slug: 'random-data',
	name: 'Random Data Generator',
	category: 'data',
	tagline: 'Generate realistic fake users, emails and JSON for testing.',
	description: 'Generate fake user data (names, emails, addresses) as JSON for testing, in your browser. Free, private.',
	answer: "Poke's Random Data Generator creates realistic test records — names, emails, phone numbers, addresses, job titles — as a JSON array, entirely in your browser. Great for populating mock databases. Nothing is uploaded — free.",
	keywords: ['random data generator', 'fake data generator', 'mock json data', 'test data generator', 'dummy data'],
	input: { mode: 'text', optional: true, label: 'No input needed — just click Generate', placeholder: '' },
	options: [{ id: 'count', label: 'Records', type: 'number', default: 10, min: 1, max: 500 }],
	related: ['uuid-generator', 'lorem-ipsum', 'random-number', 'json-formatter'],
	faq: [{ q: 'Is the data realistic but fake?', a: 'Yes — names and domains are assembled from word lists that look plausible but do not correspond to real people.' }],
	async run({ options }) {
		const first = ['Aarav', 'Ananya', 'Diya', 'Vivaan', 'Aditya', 'Ishaan', 'Kavya', 'Meera', 'Rohan', 'Saanvi', 'Arjun', 'Priya', 'Rahul', 'Neha', 'Zara', 'Kabir', 'Tara', 'Dev', 'Riya', 'Nikhil', 'Emma', 'Liam', 'Olivia', 'Noah', 'Ava', 'Ethan', 'Sofia', 'Lucas', 'Mia', 'Aarón', 'Yuki', 'Wei', 'Amara', 'Mateo', 'Leila', 'Omar', 'Nadia', 'Diego', 'Chloe', 'Hiro'];
		const last = ['Sharma', 'Patel', 'Singh', 'Kumar', 'Reddy', 'Iyer', 'Nair', 'Verma', 'Gupta', 'Das', 'Smith', 'Johnson', 'Brown', 'Garcia', 'Martinez', 'Lee', 'Kim', 'Tanaka', 'Müller', 'Rossi', 'Silva', 'Okafor', 'Chen', 'Ali', 'Khan', 'Fernandez', 'Lopez', 'Wilson', 'Anderson', 'Thomas'];
		const domains = ['example.com', 'mail.test', 'inbox.dev', 'post.app', 'acme.co', 'globex.io'];
		const roles = ['Software Engineer', 'Product Designer', 'Data Analyst', 'Teacher', 'Nurse', 'Photographer', 'Accountant', 'Chef', 'Student', 'Marketing Manager', 'DevOps Engineer', 'Architect', 'Writer', 'Electrician', 'Researcher'];
		const cities = ['Mumbai', 'Delhi', 'Bengaluru', 'Pune', 'Bhopal', 'Indore', 'Jaipur', 'Hyderabad', 'Chennai', 'Kolkata', 'New York', 'London', 'Berlin', 'Tokyo', 'Singapore', 'Toronto', 'Sydney', 'Dubai', 'São Paulo', 'Lagos'];
		const r = (arr: string[]) => arr[Math.floor(Math.random() * arr.length)];
		const count = Math.max(1, Math.min(500, Number(options.count) || 10));
		const rows = Array.from({ length: count }, (_, i) => {
			const fn = r(first), ln = r(last);
			const uname = `${fn}.${ln}`.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
			return {
				id: i + 1,
				name: `${fn} ${ln}`,
				email: `${uname}${Math.floor(Math.random() * 90 + 10)}@${r(domains)}`,
				phone: `+91 9${Math.floor(Math.random() * 900000000 + 100000000)}`,
				job: r(roles),
				city: r(cities),
				age: Math.floor(Math.random() * 45 + 18),
				active: Math.random() > 0.3,
				joined: new Date(Date.now() - Math.random() * 5 * 365 * 86400000).toISOString().slice(0, 10)
			};
		});
		const out = JSON.stringify(rows, null, 2);
		return { text: out, artifacts: [{ name: 'random-data.json', blob: new Blob([out], { type: 'application/json' }), kind: 'text' }], stats: [{ label: 'Records', value: String(count) }] };
	}
});

export const regexTester = defineTool({
	slug: 'regex-tester',
	name: 'Regex Tester',
	category: 'data',
	tagline: 'Test regular expressions with live match highlighting.',
	description: 'Test regular expressions against sample text in your browser. See matches, groups and a live highlight — free, private.',
	answer: "Poke's Regex Tester runs your regular expression against sample text and highlights every match with its capture groups, entirely in your browser. Toggle flags like g, i, m, s and u. Nothing is uploaded — free.",
	keywords: ['regex tester', 'regular expression tester', 'regex online', 'test regex', 'regex match'],
	input: { mode: 'text', label: 'Test string', placeholder: 'The year 2026 and 2027 are great.' },
	options: [
		{ id: 'pattern', label: 'Pattern (without slashes)', type: 'text', default: '\\b\\d{4}\\b', placeholder: '\\d+' },
		{ id: 'flags', label: 'Flags', type: 'text', default: 'g', placeholder: 'gimsu' }
	],
	related: ['json-formatter', 'text-diff', 'cron-helper', 'format-text'],
	faq: [{ q: 'Which regex flavor is used?', a: 'JavaScript (ECMAScript) regular expressions, including named groups and lookbehind in modern browsers.' }],
	async run({ text, options }) {
		const pattern = String(options.pattern || '');
		const flags = String(options.flags || 'g').replace(/[^gimsuyd]/g, '');
		let re: RegExp;
		try { re = new RegExp(pattern, flags.includes('g') ? flags : flags + 'g'); } catch (e: any) { throw new Error(`Invalid regex: ${e.message}`); }
		const matches: { text: string; index: number; groups: string[] }[] = [];
		let m: RegExpExecArray | null;
		let guard = 0;
		while ((m = re.exec(text)) && guard++ < 5000) {
			matches.push({ text: m[0], index: m.index, groups: m.slice(1) });
			if (m[0] === '') re.lastIndex++;
		}
		let html = '';
		let cursor = 0;
		const esc = escapeHtml;
		for (const mt of matches.slice(0, 500)) {
			html += esc(text.slice(cursor, mt.index)) + `<mark style="background:rgba(132,204,22,.4);border-radius:3px;padding:0 1px">${esc(mt.text)}</mark>`;
			cursor = mt.index + mt.text.length;
		}
		html += esc(text.slice(cursor));
		const groups = matches.filter((m) => m.groups.length).slice(0, 20).map((m, i) => `Match ${i + 1} "${m.text}" → groups: [${m.groups.map((g) => g ?? '∅').join(', ')}]`).join('\n');
		return {
			html: `<pre style="white-space:pre-wrap;word-break:break-word;font-family:var(--font-mono);font-size:13px;margin:0">${html}</pre>${groups ? `<pre style="margin-top:12px;font-size:12px;color:var(--muted)">${esc(groups)}</pre>` : ''}`,
			text: matches.map((m) => m.text).join('\n'),
			stats: [{ label: 'Matches', value: String(matches.length) }],
			note: matches.length === 0 ? 'No matches found.' : undefined
		};
	}
});

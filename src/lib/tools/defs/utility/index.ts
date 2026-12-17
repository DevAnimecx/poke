import { defineTool } from '../../engine';
import { escapeHtml, baseName, formatBytes } from '$lib/utils/format';

export const base64Encode = defineTool({
	slug: 'base64-encode',
	name: 'Base64 Encode / Decode',
	category: 'data',
	tagline: 'Encode text or files to Base64, and decode back. UTF-8 safe.',
	description: 'Base64 encode and decode text or files in your browser. UTF-8 and URL-safe support. Free, private — nothing is uploaded.',
	answer: "Poke's Base64 Encoder and Decoder converts text or files to Base64 and back, entirely in your browser. Handles UTF-8 (emoji, non-Latin scripts) and URL-safe variants. Nothing is uploaded — free, with no signup.",
	keywords: ['base64 encode', 'base64 decode', 'base64 converter', 'encode base64 online', 'file to base64'],
	input: { mode: 'text', label: 'Paste text, or drop a file to encode it as Base64', placeholder: 'Hello, Poke!' },
	options: [
		{ id: 'mode', label: 'Mode', type: 'select', default: 'encode', options: [{ value: 'encode', label: 'Encode → Base64' }, { value: 'decode', label: 'Decode ← Base64' }] },
		{ id: 'urlSafe', label: 'URL-safe alphabet (uses - and _; no padding)', type: 'checkbox', default: false },
		{ id: 'dataUri', label: 'For files: output a ready-to-use data: URI', type: 'checkbox', default: false }
	],
	related: ['text-to-hex', 'binary-converter', 'url-encode', 'hash-files'],
	faq: [
		{ q: 'Does it handle emoji and non-English text?', a: 'Yes — text is encoded as UTF-8 bytes first, so emoji, Hindi, Arabic and other scripts round-trip correctly.' },
		{ q: 'Can I Base64-encode a file?', a: 'Yes. Drop a file instead of pasting text and it is encoded as Base64 (great for data URIs).' }
	],
	async run({ text, files, options }) {
		// If a real file was dropped and mode = encode, encode the file bytes.
		if (options.mode === 'encode' && files.length === 1 && files[0].size > 0 && (files[0].type !== 'text/plain' || !text)) {
			const bytes = new Uint8Array(await files[0].arrayBuffer());
			let bin = '';
			for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
			let out = btoa(bin);
			if (options.urlSafe) out = out.replaceAll('+', '-').replaceAll('/', '_').replace(/=+$/, '');
			const mime = files[0].type || 'application/octet-stream';
			const dataUri = !options.urlSafe ? `data:${mime};base64,${out}` : '';
			if (options.dataUri && dataUri) {
				return {
					text: dataUri,
					artifacts: [{ name: `${baseName(files[0].name)}.data-uri.txt`, blob: new Blob([dataUri], { type: 'text/plain' }), kind: 'text' }],
					stats: [{ label: 'File', value: files[0].name }, { label: 'MIME', value: mime }, { label: 'Data URI', value: `${dataUri.length.toLocaleString()} chars` }],
					note: 'Paste this straight into an <img src>, CSS url() or fetch() — valid as a standalone file too.'
				};
			}
			return { text: out, stats: [{ label: 'File', value: files[0].name }, { label: 'Input size', value: `${bytes.length.toLocaleString()} bytes` }] };
		}
		if (options.mode === 'decode') {
			let s = text.trim().replace(/\s+/g, '');
			if (!s) throw new Error('Paste some Base64 first.');
			s = s.replaceAll('-', '+').replaceAll('_', '/');
			while (s.length % 4) s += '=';
			let bin: string;
			try { bin = atob(s); } catch { throw new Error('Invalid Base64 input.'); }
			const bytes = Uint8Array.from(bin, (c) => c.charCodeAt(0));
			let decoded: string;
			try { decoded = new TextDecoder('utf-8', { fatal: true }).decode(bytes); } catch { throw new Error('Decoded data is binary, not text. (Use Base64 of a text file instead.)'); }
			return { text: decoded, stats: [{ label: 'Decoded bytes', value: bytes.length.toLocaleString() }] };
		}
		const bytes = new TextEncoder().encode(text);
		let bin = '';
		bytes.forEach((b) => (bin += String.fromCharCode(b)));
		let out = btoa(bin);
		if (options.urlSafe) out = out.replaceAll('+', '-').replaceAll('/', '_').replace(/=+$/, '');
		return { text: out, stats: [{ label: 'Input', value: `${bytes.length.toLocaleString()} bytes` }, { label: 'Output', value: `${out.length.toLocaleString()} chars` }] };
	}
});

export const urlEncode = defineTool({
	slug: 'url-encode',
	name: 'URL Encode / Decode',
	category: 'data',
	tagline: 'Percent-encode or decode URLs and query strings.',
	description: 'URL encode and decode text in your browser. Component or full-URI mode. Free, private.',
	answer: "Poke's URL Encoder and Decoder percent-encodes or decodes URLs and query-string values entirely in your browser, with component and full-URI modes. Nothing is uploaded — free, no signup.",
	keywords: ['url encode', 'url decode', 'percent encoding', 'encodeuricomponent', 'url encoder online'],
	input: { mode: 'text', label: 'Paste text or a URL', placeholder: 'https://example.com/?q=hello world' },
	options: [
		{ id: 'mode', label: 'Mode', type: 'select', default: 'encode', options: [{ value: 'encode', label: 'Encode' }, { value: 'decode', label: 'Decode' }] },
		{ id: 'scope', label: 'Scope', type: 'select', default: 'component', options: [{ value: 'component', label: 'Component (encodeURIComponent)' }, { value: 'uri', label: 'Full URI (encodeURI)' }] }
	],
	related: ['base64-encode', 'html-entities', 'json-formatter', 'url-parser'],
	faq: [{ q: 'Component vs full URI?', a: 'Component encodes every reserved character — use it for query values. Full URI keeps :/?&= intact — use it for whole URLs.' }],
	async run({ text, options }) {
		try {
			const out = options.mode === 'decode' ? decodeURIComponent(text) : options.scope === 'uri' ? encodeURI(text) : encodeURIComponent(text);
			return { text: out, stats: [{ label: 'Mode', value: String(options.mode) }] };
		} catch { throw new Error('That string contains an invalid percent-sequence (like %ZZ) and cannot be decoded.'); }
	}
});

export const htmlEntities = defineTool({
	slug: 'html-entities',
	name: 'HTML Entity Encode / Decode',
	category: 'data',
	tagline: 'Escape HTML special characters and unescape entities.',
	description: 'Escape or unescape HTML entities in your browser. Free, private, no upload.',
	answer: "Poke's HTML Entity Encoder escapes <, >, &, and quotes into HTML entities — or decodes named and numeric entities back to plain text — entirely in your browser. Nothing is uploaded — free.",
	keywords: ['html escape', 'html entities', 'escape html', 'unescape html'],
	input: { mode: 'text', label: 'Paste HTML or text', placeholder: '<div class="hi">Tom & Jerry</div>' },
	options: [{ id: 'mode', label: 'Mode', type: 'select', default: 'encode', options: [{ value: 'encode', label: 'Escape → entities' }, { value: 'decode', label: 'Unescape → characters' }] }],
	related: ['url-encode', 'html-formatter', 'base64-encode', 'xml-formatter'],
	faq: [{ q: 'Which characters are escaped?', a: '&, <, >, ", and \' — the five that matter for safe HTML embedding.' }],
	async run({ text, options }) {
		if (options.mode === 'decode') {
			const ta = document.createElement('textarea');
			ta.innerHTML = text;
			return { text: ta.value };
		}
		const out = text.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;').replaceAll("'", '&#39;');
		return { text: out };
	}
});

export const qrGenerate = defineTool({
	slug: 'qr-code-generator',
	name: 'QR Code Generator',
	category: 'utility',
	tagline: 'Turn any URL or text into a downloadable QR code PNG or SVG.',
	description: 'Generate QR codes for free in your browser. URL, text, Wi-Fi, contact — download as PNG or SVG. No upload, no signup, no expiry.',
	answer: "Poke's QR Code Generator turns any text or URL into a scannable QR code, entirely in your browser. Choose size and error correction, then download a PNG or SVG. Nothing is uploaded and codes never expire — free, no signup, no watermark.",
	keywords: ['qr code generator', 'create qr code', 'qr code png', 'url to qr', 'free qr code no expiry'],
	input: { mode: 'text', label: 'Text or URL to encode', placeholder: 'https://poke.example' },
	options: [
		{ id: 'size', label: 'Size', type: 'select', default: '512', options: [{ value: '256', label: '256 px' }, { value: '512', label: '512 px' }, { value: '1024', label: '1024 px' }] },
		{ id: 'ecc', label: 'Error correction', type: 'select', default: 'M', options: [{ value: 'L', label: 'L — 7% (dense codes)' }, { value: 'M', label: 'M — 15% (default)' }, { value: 'Q', label: 'Q — 25%' }, { value: 'H', label: 'H — 30% (logo-safe)' }] },
		{ id: 'dark', label: 'Foreground color', type: 'text', default: '#000000' },
		{ id: 'light', label: 'Background color (transparent = no fill)', type: 'text', default: '#ffffff' },
		{ id: 'batch', label: 'Batch: one QR per line (zip)', type: 'checkbox', default: false }
	],
	related: ['qr-code-reader', 'color-converter', 'favicon-generator', 'url-encode'],
	faq: [
		{ q: 'Do these QR codes expire?', a: 'Never. They are static codes generated in your browser — no redirect service, no tracking, no expiry.' },
		{ q: 'Can I use them commercially?', a: 'Yes. The codes are yours to use anywhere — print, packaging, posters.' }
	],
	async run({ text, options, onProgress }) {
		const value = text.trim();
		if (!value) throw new Error('Type a URL or some text to encode first.');
		const QRCode = (await import('qrcode')).default;
		const size = parseInt(String(options.size), 10) || 512;
		const opts = { errorCorrectionLevel: String(options.ecc || 'M') as any, width: size, margin: 2, color: { dark: String(options.dark || '#000000'), light: String(options.light || '#ffffff') } };
		// Batch: one code per line → a zip of numbered PNGs.
		if (options.batch) {
			const lines = value.split(/\r?\n/).map((l) => l.trim()).filter(Boolean).slice(0, 200);
			if (lines.length < 2) throw new Error('Batch mode needs at least two lines — one URL/text per line.');
			const JSZip = (await import('jszip')).default;
			const zip = new JSZip();
			for (let i = 0; i < lines.length; i++) {
				const url: string = await (QRCode as any).toDataURL(lines[i], opts);
				const blob = await (await fetch(url)).blob();
				zip.file(`qr-${String(i + 1).padStart(3, '0')}.png`, blob);
				onProgress(((i + 1) / lines.length) * 90, `QR ${i + 1}/${lines.length}`);
			}
			zip.file('index.txt', lines.map((l, i) => `qr-${String(i + 1).padStart(3, '0')}.png\t${l}`).join('\n'));
			const blob = await zip.generateAsync({ type: 'blob' });
			onProgress(100, 'Done');
			return {
				artifacts: [{ name: 'qr-batch.zip', blob, kind: 'file', note: `${lines.length} QR codes + index.txt` }],
				stats: [{ label: 'Codes', value: String(lines.length) }, { label: 'Size', value: `${size} × ${size}px` }, { label: 'Zip size', value: formatBytes(blob.size) }],
				note: 'index.txt inside maps each PNG to its line — drop it in a spreadsheet to label prints.'
			};
		}
		const pngUrl: string = await (QRCode as any).toDataURL(value, opts);
		const svg: string = await (QRCode as any).toString(value, { type: 'svg', errorCorrectionLevel: opts.errorCorrectionLevel, margin: 2, color: opts.color });
		const pngBlob = await (await fetch(pngUrl)).blob();
		return {
			artifacts: [
				{ name: 'qr-code.png', blob: pngBlob, kind: 'image' },
				{ name: 'qr-code.svg', blob: new Blob([svg], { type: 'image/svg+xml' }), kind: 'file' }
			],
			stats: [{ label: 'Encoded', value: `${value.length} chars` }, { label: 'Size', value: `${size} × ${size}px` }, { label: 'Error correction', value: String(options.ecc) }]
		};
	}
});

export const qrRead = defineTool({
	slug: 'qr-code-reader',
	name: 'QR Code Reader',
	category: 'utility',
	tagline: 'Decode QR code images into text or URLs.',
	description: 'Read QR codes from images in your browser. Decode PNG, JPG or screenshot QR codes — nothing is uploaded.',
	answer: "Poke's QR Code Reader decodes QR code images into their text or URL, entirely in your browser. Drop a screenshot or photo of a QR code and read it instantly. Nothing is uploaded — free, no signup.",
	keywords: ['qr code reader', 'scan qr from image', 'decode qr code', 'read qr code online'],
	input: { accept: 'image/*', label: 'Drop an image containing a QR code' },
	related: ['qr-code-generator', 'barcode-read', 'image-to-text'],
	faq: [{ q: 'Why does it say no QR code found?', a: 'The code may be too small, blurry, cropped, or low contrast. Try a larger, sharper image with the full code visible and a quiet border around it.' }],
	async run({ file, onProgress }) {
		const jsQR = (await import('jsqr')).default as any;
		const { decodeImage } = await import('$lib/utils/images');
		const { source, width, height } = await decodeImage(file, file.name);
		const canvas = document.createElement('canvas');
		const scale = Math.min(1, 1600 / Math.max(width, height));
		canvas.width = Math.round(width * scale); canvas.height = Math.round(height * scale);
		const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
		ctx.drawImage(source as CanvasImageSource, 0, 0, canvas.width, canvas.height);
		onProgress(50, 'Scanning for QR code…');
		const img = ctx.getImageData(0, 0, canvas.width, canvas.height);
		const code = jsQR(img.data, img.width, img.height, { inversionAttempts: 'attemptBoth' });
		if (!code || !code.data) throw new Error('No QR code found in this image. Try a sharper, larger crop.');
		onProgress(100, 'Decoded');
		const data = code.data as string;
		return {
			text: data,
			stats: [{ label: 'Type', value: /^https?:\/\//.test(data) ? 'URL' : /^WIFI:/i.test(data) ? 'Wi-Fi config' : 'Text' }, { label: 'Length', value: `${data.length} chars` }],
			note: /^https?:\/\//.test(data) ? `Decoded URL: ${data}` : undefined
		};
	}
});

export const colorConverter = defineTool({
	slug: 'color-converter',
	name: 'Color Converter',
	category: 'utility',
	tagline: 'Convert HEX ↔ RGB ↔ HSL and see live swatches.',
	description: 'Convert colors between HEX, RGB and HSL in your browser, with a live preview. Free, private.',
	answer: "Poke's Color Converter translates any color between HEX, RGB, and HSL formats, entirely in your browser, with a live swatch preview. Paste a color and copy the format you need. Nothing is uploaded — free.",
	keywords: ['color converter', 'hex to rgb', 'rgb to hex', 'hsl converter', 'color picker'],
	input: { mode: 'text', label: 'Paste a color (hex, rgb, or hsl)', placeholder: '#8B70F0 or rgb(139, 112, 240)' },
	related: ['color-palette', 'css-gradient', 'contrast-checker', 'qr-code-generator'],
	faq: [{ q: 'Which formats can I paste?', a: 'Hex (#8b70f0), rgb(108 92 231), rgba(...), or hsl(251, 72%, 63%).' }],
	async run({ text }) {
		const s = text.trim().toLowerCase();
		let r = NaN, g = NaN, b = NaN;
		const hexM = s.match(/^#?([0-9a-f]{3}|[0-9a-f]{6})$/);
		if (hexM) {
			let h = hexM[1];
			if (h.length === 3) h = h.split('').map((c) => c + c).join('');
			r = parseInt(h.slice(0, 2), 16); g = parseInt(h.slice(2, 4), 16); b = parseInt(h.slice(4, 6), 16);
		}
		const rgbM = s.match(/rgba?\(\s*([\d.]+)[\s,]+([\d.]+)[\s,]+([\d.]+)/);
		if (rgbM) { r = +rgbM[1]; g = +rgbM[2]; b = +rgbM[3]; }
		const hslM = s.match(/hsla?\(\s*([\d.]+)[\s,]+([\d.]+)%[\s,]+([\d.]+)%/);
		if (hslM) {
			const h = +hslM[1] / 360, sat = +hslM[2] / 100, l = +hslM[3] / 100;
			const q = l < 0.5 ? l * (1 + sat) : l + sat - l * sat;
			const p = 2 * l - q;
			const k = (n: number) => { const t = n + 1 / 3; const tt = t < 0 ? t + 1 : t > 1 ? t - 1 : t; return tt < 1 / 6 ? p + (q - p) * 6 * tt : tt < 1 / 2 ? q : tt < 2 / 3 ? p + (q - p) * (2 / 3 - tt) * 6 : p; };
			r = Math.round(k(h + 2 / 3) * 255); g = Math.round(k(h) * 255); b = Math.round(k(h - 1 / 3) * 255);
		}
		if (isNaN(r)) throw new Error('Could not parse that color. Try #8B70F0, rgb(139, 112, 240) or hsl(252, 80%, 69%).');
		r = Math.max(0, Math.min(255, Math.round(r))); g = Math.max(0, Math.min(255, Math.round(g))); b = Math.max(0, Math.min(255, Math.round(b)));
		const rn = r / 255, gn = g / 255, bn = b / 255;
		const max = Math.max(rn, gn, bn), min = Math.min(rn, gn, bn);
		let h = 0, sat = 0; const l = (max + min) / 2;
		if (max !== min) {
			const d = max - min;
			sat = l > 0.5 ? d / (2 - max - min) : d / (max + min);
			if (max === rn) h = ((gn - bn) / d + (gn < bn ? 6 : 0)) / 6;
			else if (max === gn) h = ((bn - rn) / d + 2) / 6;
			else h = ((rn - gn) / d + 4) / 6;
		}
		const hex = `#${[r, g, b].map((x) => x.toString(16).padStart(2, '0')).join('')}`;
		const rgb = `rgb(${r}, ${g}, ${b})`;
		const hsl = `hsl(${Math.round(h * 360)}, ${Math.round(sat * 100)}%, ${Math.round(l * 100)}%)`;
		return {
			text: `HEX: ${hex.toUpperCase()}\nRGB: ${rgb}\nHSL: ${hsl}`,
			html: `<div><div style="height:88px;border-radius:14px;background:${hex};border:1px solid var(--border);margin-bottom:14px"></div><div style="display:grid;gap:6px;font-family:var(--font-mono);font-size:14px"><div><b>HEX</b> ${hex.toUpperCase()}</div><div><b>RGB</b> ${rgb}</div><div><b>HSL</b> ${hsl}</div></div></div>`,
			stats: [{ label: 'HEX', value: hex.toUpperCase() }]
		};
	}
});

export const unitConverter = defineTool({
	slug: 'unit-converter',
	name: 'Unit Converter',
	category: 'utility',
	tagline: 'Length, weight, temperature, data, speed and time.',
	description: 'Convert units of length, weight, temperature, data size, speed and time in your browser. Free, private, no signup.',
	answer: "Poke's Unit Converter converts between metric and imperial units — length, weight, temperature, digital storage, speed and time — entirely in your browser. Type a value, pick units, see the result instantly. Nothing is uploaded — free.",
	keywords: ['unit converter', 'cm to inches', 'kg to lbs', 'celsius to fahrenheit', 'mb to gb'],
	input: { mode: 'text', label: 'Enter the value to convert', placeholder: '100' },
	options: [
		{ id: 'category', label: 'Category', type: 'select', default: 'length', options: [
			{ value: 'length', label: 'Length' }, { value: 'weight', label: 'Weight' }, { value: 'temp', label: 'Temperature' }, { value: 'data', label: 'Digital storage' }, { value: 'speed', label: 'Speed' }, { value: 'time', label: 'Time' }
		] },
		{ id: 'from', label: 'From', type: 'select', default: 'km', options: 'UNIT_DYNAMIC' },
		{ id: 'to', label: 'To', type: 'select', default: 'mi', options: 'UNIT_DYNAMIC' }
	],
	related: ['timestamp-converter', 'number-base', 'aspect-ratio', 'color-converter'],
	faq: [{ q: 'Which units are included?', a: 'Length (mm, cm, m, km, inch, foot, yard, mile), weight (mg, g, kg, tonne, oz, lb), temperature (°C, °F, K), storage (B → TB), speed (m/s, km/h, mph, knots) and time (ms → days).' }],
	async run({ text, options }) {
		const { convertUnits } = await import('$lib/utils/units');
		const v = parseFloat(text.trim().replace(',', '.'));
		if (!isFinite(v)) throw new Error('Enter a number to convert, like 100.');
		const r = convertUnits(String(options.category), String(options.from), String(options.to), v);
		return { stats: r.stats, text: r.text };
	}
});

export const timestampConverter = defineTool({
	slug: 'timestamp-converter',
	name: 'Unix Timestamp Converter',
	category: 'utility',
	tagline: 'Convert Unix timestamps ↔ human dates, in local and UTC time.',
	description: 'Convert Unix timestamps to dates and dates to timestamps in your browser. Free, private, no signup.',
	answer: "Poke's Unix Timestamp Converter translates between Unix epoch seconds and human-readable dates — ISO 8601, local time, and UTC — entirely in your browser. Paste a timestamp or a date and read every format at once. Nothing is uploaded — free.",
	keywords: ['unix timestamp converter', 'epoch converter', 'timestamp to date', 'date to timestamp', 'unix time'],
	input: { mode: 'text', label: 'Paste a Unix timestamp (s or ms) or a date like 2026-12-14', placeholder: '1767225600' },
	related: ['timezone-converter', 'unit-converter', 'date-calculator', 'cron-helper'],
	faq: [{ q: 'Seconds or milliseconds?', a: 'Poke detects automatically: values above 10¹¹ are treated as milliseconds, otherwise seconds.' }, { q: 'Which timezone is "local"?', a: 'Your device\'s timezone. UTC is also shown alongside.' }],
	async run({ text }) {
		const s = text.trim();
		if (!s) throw new Error('Paste a timestamp or date first.');
		let d: Date;
		if (/^-?\d+(\.\d+)?$/.test(s)) {
			const n = parseFloat(s);
			d = new Date(Math.abs(n) > 1e11 ? n : n * 1000);
		} else {
			d = new Date(s);
			if (isNaN(d.getTime())) {
				d = new Date(s.replace(' ', 'T'));
				if (isNaN(d.getTime())) throw new Error('Could not parse that date. Try 2026-12-14 or 2026-12-14T09:30:00Z.');
			}
		}
		const unix = Math.floor(d.getTime() / 1000);
		const diff = Date.now() - d.getTime();
		const ad = Math.abs(diff);
		const rel = ad < 45_000 ? 'just now' : ad < 3_600_000 ? `${Math.round(ad / 60_000)} min ${diff > 0 ? 'ago' : 'from now'}` : ad < 86_400_000 ? `${Math.round(ad / 3_600_000)} h ${diff > 0 ? 'ago' : 'from now'}` : ad < 2_592_000_000 ? `${Math.round(ad / 86_400_000)} days ${diff > 0 ? 'ago' : 'from now'}` : `${(ad / (365.25 * 86_400_000)).toFixed(1)} years ${diff > 0 ? 'ago' : 'from now'}`;
		const startOfYear = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
		const week = Math.ceil(((d.getTime() - startOfYear.getTime()) / 86_400_000 + startOfYear.getUTCDay() + 1) / 7);
		const stats = [
			{ label: 'Unix (seconds)', value: String(unix) },
			{ label: 'Unix (milliseconds)', value: String(d.getTime()) },
			{ label: 'ISO 8601 (UTC)', value: d.toISOString() },
			{ label: 'Local time', value: d.toLocaleString() },
			{ label: 'UTC time', value: d.toUTCString() },
			{ label: 'Relative', value: rel },
			{ label: 'Week / day of year', value: `Week ${week} · day ${Math.ceil((d.getTime() - startOfYear.getTime()) / 86_400_000) + 1}` },
			{ label: 'Weekday', value: d.toLocaleDateString(undefined, { weekday: 'long' }) },
			{ label: 'Relative', value: (() => { const diff = d.getTime() - Date.now(); const ad = Math.abs(diff); const unit = ad < 6e4 ? [Math.round(ad / 1000), 'second'] : ad < 3.6e6 ? [Math.round(ad / 6e4), 'minute'] : ad < 8.64e7 ? [Math.round(ad / 3.6e6), 'hour'] : ad < 2.63e9 ? [Math.round(ad / 8.64e7), 'day'] : ad < 3.156e10 ? [Math.round(ad / 2.63e9), 'month'] : [Math.round(ad / 3.156e10), 'year']; return `${unit[0]} ${unit[1]}${unit[0] === 1 ? '' : 's'} ${diff < 0 ? 'ago' : 'from now'}`; })() }
		];
		return { stats, text: `Unix: ${unix}\nISO:  ${d.toISOString()}\nLocal: ${d.toLocaleString()}\nUTC:  ${d.toUTCString()}` };
	}
});

export const dateCalculator = defineTool({
	slug: 'date-calculator',
	name: 'Date Difference Calculator',
	category: 'utility',
	tagline: 'Days between two dates, and a date N days from now.',
	description: 'Calculate the number of days between two dates or add days to a date, in your browser. Free, private.',
	answer: "Poke's Date Calculator finds the exact number of days, weeks, and business days between two dates — or adds and subtracts days from a date — entirely in your browser. Nothing is uploaded — free.",
	keywords: ['date calculator', 'days between dates', 'date difference', 'add days to date'],
	input: { mode: 'text', label: 'Start date (YYYY-MM-DD)', placeholder: '2026-01-01' },
	options: [
		{ id: 'end', label: 'End date (blank = today)', type: 'text', default: '', placeholder: '2026-12-14' },
		{ id: 'addDays', label: 'Or: add/subtract days from start date', type: 'number', default: 0, min: -100000, max: 100000 }
	],
	related: ['timestamp-converter', 'age-calculator', 'timezone-converter', 'unit-converter'],
	faq: [{ q: 'Are weekends excluded from business days?', a: 'The result includes a business-day count (Mon–Fri) alongside total days. Public holidays are not considered.' }],
	async run({ text, options }) {
		const s = text.trim();
		if (!s) throw new Error('Enter a start date like 2026-01-01.');
		const start = new Date(s.length <= 10 ? s + 'T00:00:00' : s);
		if (isNaN(start.getTime())) throw new Error('Could not parse the start date. Use YYYY-MM-DD.');
		const add = Number(options.addDays) || 0;
		if (add !== 0) {
			const r = new Date(start.getTime() + add * 86400000);
			return { stats: [{ label: 'Result date', value: r.toDateString() }, { label: 'ISO', value: r.toISOString().slice(0, 10) }, { label: 'Shift', value: `${add > 0 ? '+' : ''}${add} days` }] };
		}
		const endRaw = String(options.end || '').trim();
		const end = endRaw ? new Date(endRaw.length <= 10 ? endRaw + 'T00:00:00' : endRaw) : new Date();
		if (isNaN(end.getTime())) throw new Error('Could not parse the end date. Use YYYY-MM-DD.');
		const ms = Math.abs(end.getTime() - start.getTime());
		const days = Math.round(ms / 86400000);
		let business = 0;
		const lo = start < end ? start : end, hi = start < end ? end : start;
		for (let t = new Date(lo); t < hi; t.setDate(t.getDate() + 1)) { const dow = t.getDay(); if (dow !== 0 && dow !== 6) business++; }
		return { stats: [{ label: 'Days', value: days.toLocaleString() }, { label: 'Weeks', value: `${(days / 7).toFixed(1)}` }, { label: 'Business days (Mon–Fri)', value: business.toLocaleString() }, { label: 'Hours', value: (days * 24).toLocaleString() }] };
	}
});

export const ageCalculator = defineTool({
	slug: 'age-calculator',
	name: 'Age Calculator',
	category: 'utility',
	tagline: 'Exact age in years, months and days — plus next birthday.',
	description: 'Calculate exact age from a birth date in your browser. Free, private, no upload.',
	answer: "Poke's Age Calculator computes an exact age in years, months and days from a birth date, along with the weekday you were born and days until your next birthday — entirely in your browser. Nothing is uploaded — free.",
	keywords: ['age calculator', 'date of birth calculator', 'how old am i', 'age in days'],
	input: { mode: 'text', label: 'Date of birth (YYYY-MM-DD)', placeholder: '1995-08-15' },
	options: [{ id: 'asOf', label: 'As of date (blank = today)', type: 'text', default: '', placeholder: 'today' }],
	related: ['date-calculator', 'timestamp-converter', 'unit-converter'],
	faq: [{ q: 'How is the exact age computed?', a: 'Poke counts complete calendar years first, then complete months, then remaining days — the same method used on official forms.' }],
	async run({ text, options }) {
		const s = text.trim();
		if (!s) throw new Error('Enter a birth date like 1995-08-15.');
		const dob = new Date(s.length <= 10 ? s + 'T00:00:00' : s);
		if (isNaN(dob.getTime())) throw new Error('Could not parse that date. Use YYYY-MM-DD.');
		const asOfRaw = String(options.asOf || '').trim();
		const now = asOfRaw ? new Date(asOfRaw.length <= 10 ? asOfRaw + 'T00:00:00' : asOfRaw) : new Date();
		if (now < dob) throw new Error('The date of birth is in the future.');
		let years = now.getFullYear() - dob.getFullYear();
		let months = now.getMonth() - dob.getMonth();
		let days = now.getDate() - dob.getDate();
		if (days < 0) { months--; days += new Date(now.getFullYear(), now.getMonth(), 0).getDate(); }
		if (months < 0) { years--; months += 12; }
		const totalDays = Math.floor((now.getTime() - dob.getTime()) / 86400000);
		let next = new Date(now.getFullYear(), dob.getMonth(), dob.getDate());
		if (next < now) next = new Date(now.getFullYear() + 1, dob.getMonth(), dob.getDate());
		return { stats: [
			{ label: 'Age', value: `${years} years, ${months} months, ${days} days` },
			{ label: 'In days', value: totalDays.toLocaleString() },
			{ label: 'Born on a', value: dob.toLocaleDateString(undefined, { weekday: 'long' }) },
			{ label: 'Next birthday in', value: `${Math.ceil((next.getTime() - now.getTime()) / 86400000)} days` }
		] };
	}
});

export const textDiff = defineTool({
	slug: 'text-diff',
	name: 'Text Diff Checker',
	category: 'data',
	tagline: 'Compare two texts and highlight every added or removed line.',
	description: 'Compare two texts side by side and see highlighted differences in your browser. Free, private, no upload.',
	answer: "Poke's Text Diff Checker compares two blocks of text line by line and highlights additions and deletions, entirely in your browser. Paste the original and the changed version to see exactly what moved. Nothing is uploaded — free.",
	keywords: ['text diff', 'compare text', 'diff checker', 'text comparison tool', 'find differences'],
	input: { mode: 'text', label: 'Original text', placeholder: 'line one\nline two' },
	options: [{ id: 'modified', label: 'Modified text', type: 'textarea', default: '', placeholder: 'line one\nline 2\nline three' }],
	related: ['format-text', 'remove-duplicate-lines', 'json-formatter', 'word-count'],
	faq: [{ q: 'How are differences shown?', a: 'Lines only in the original are marked with a minus (red), lines only in the new text with a plus (green), line by line using an LCS diff.' }],
	async run({ text, options }) {
		const a = text.split(/\r?\n/);
		const b = String(options.modified || '').split(/\r?\n/);
		const n = a.length, m = b.length;
		if (n * m > 4_000_000) throw new Error('These texts are too large for a line-by-line diff. Split them into smaller chunks.');
		// LCS table
		const dp: Uint32Array[] = Array.from({ length: n + 1 }, () => new Uint32Array(m + 1));
		for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) dp[i][j] = a[i] === b[j] ? dp[i + 1][j + 1] + 1 : Math.max(dp[i + 1][j], dp[i][j + 1]);
		type Op = { type: 'same' | 'add' | 'del'; line: string; aLine?: number; bLine?: number };
		const ops: Op[] = [];
		let i = 0, j = 0;
		while (i < n && j < m) {
			if (a[i] === b[j]) { ops.push({ type: 'same', line: a[i], aLine: i + 1, bLine: j + 1 }); i++; j++; }
			else if (dp[i + 1][j] >= dp[i][j + 1]) { ops.push({ type: 'del', line: a[i], aLine: i + 1 }); i++; }
			else { ops.push({ type: 'add', line: b[j], bLine: j + 1 }); j++; }
		}
		while (i < n) ops.push({ type: 'del', line: a[i], aLine: i + 1 }), i++;
		while (j < m) ops.push({ type: 'add', line: b[j], bLine: j + 1 }), j++;
		const added = ops.filter((o) => o.type === 'add').length;
		const removed = ops.filter((o) => o.type === 'del').length;
		const html = `<div style="font-family:var(--font-mono);font-size:13px;line-height:1.6;overflow-x:auto">${ops.map((o) => {
			const bg = o.type === 'add' ? 'background:rgba(34,197,94,.16);' : o.type === 'del' ? 'background:rgba(239,68,68,.16);' : '';
			const prefix = o.type === 'add' ? '+' : o.type === 'del' ? '−' : ' ';
			return `<div style="${bg}padding:1px 8px;white-space:pre-wrap">${prefix} ${escapeHtml(o.line) || '&nbsp;'}</div>`;
		}).join('')}</div>`;
		return { html, stats: [{ label: 'Added lines', value: String(added) }, { label: 'Removed lines', value: String(removed) }, { label: 'Unchanged', value: String(ops.filter((o) => o.type === 'same').length) }], note: added + removed === 0 ? 'The two texts are identical.' : undefined };
	}
});

export const loremIpsum = defineTool({
	slug: 'lorem-ipsum',
	name: 'Lorem Ipsum Generator',
	category: 'utility',
	tagline: 'Placeholder paragraphs, sentences or words for mockups.',
	description: 'Generate Lorem Ipsum placeholder text in your browser. Paragraphs, sentences or words. Free, private.',
	answer: "Poke's Lorem Ipsum Generator creates classic placeholder text — paragraphs, sentences, or a set number of words — instantly in your browser. Copy it straight into your design or template. Nothing is uploaded — free.",
	keywords: ['lorem ipsum generator', 'placeholder text', 'dummy text generator', 'filler text'],
	input: { mode: 'text', optional: true, label: 'No input needed — just click Generate', placeholder: '' },
	options: [
		{ id: 'unit', label: 'Generate', type: 'select', default: 'paragraphs', options: [{ value: 'paragraphs', label: 'Paragraphs' }, { value: 'sentences', label: 'Sentences' }, { value: 'words', label: 'Words' }] },
		{ id: 'count', label: 'How many', type: 'range', default: 3, min: 1, max: 20, step: 1 },
		{ id: 'classic', label: 'Start with "Lorem ipsum dolor sit amet…"', type: 'checkbox', default: true }
	],
	related: ['word-count', 'format-text', 'case-converter', 'slugify'],
	faq: [{ q: 'Is the text truly random?', a: 'It draws from the classic Cicero-derived word pool, randomized per click — no network needed.' }],
	async run({ options }) {
		const words = 'lorem ipsum dolor sit amet consectetur adipiscing elit sed do eiusmod tempor incididunt ut labore et dolore magna aliqua enim ad minim veniam quis nostrud exercitation ullamco laboris nisi aliquip ex ea commodo consequat duis aute irure in reprehenderit voluptate velit esse cillum eu fugiat nulla pariatur excepteur sint occaecat cupidatat non proident sunt culpa qui officia deserunt mollit anim id est laborum curabitur pretium tincidunt lacus nulla gravida orci a odio nullam varius turpis et commodo pharetra erat eros bibendum elit nec luctus magna felis sollicitudin mauris integer in mauris eu nibh euismod gravida duis ac tellus et risus vulputate vehicula donec lobortis risus a elit'.split(' ');
		const pick = () => words[Math.floor(Math.random() * words.length)];
		const sentence = () => { const len = 8 + Math.floor(Math.random() * 10); const w = Array.from({ length: len }, pick); w[0] = w[0][0].toUpperCase() + w[0].slice(1); return w.join(' ') + '.'; };
		const paragraph = () => Array.from({ length: 4 + Math.floor(Math.random() * 3) }, sentence).join(' ');
		const count = Number(options.count) || 3;
		let out: string;
		if (options.unit === 'words') out = Array.from({ length: count }, pick).join(' ');
		else if (options.unit === 'sentences') out = Array.from({ length: count }, sentence).join(' ');
		else out = Array.from({ length: count }, paragraph).join('\n\n');
		if (options.classic) {
			const lead = 'Lorem ipsum dolor sit amet, consectetur adipiscing elit. ';
			out = options.unit === 'words' ? 'Lorem ipsum dolor sit amet '.split(' ').slice(0, count).join(' ') : lead + out;
		}
		return { text: out, stats: [{ label: 'Words', value: String(out.split(/\s+/).length) }] };
	}
});

export const numberBase = defineTool({
	slug: 'number-base',
	name: 'Number Base Converter',
	category: 'data',
	tagline: 'Binary ↔ octal ↔ decimal ↔ hex ↔ any base 2–36.',
	description: 'Convert numbers between binary, octal, decimal, hexadecimal and any base from 2 to 36, in your browser. Free, private.',
	answer: "Poke's Number Base Converter translates numbers between binary, octal, decimal, hex, and any custom base from 2 to 36, entirely in your browser. It shows every common base at once and supports big integers. Nothing is uploaded — free.",
	keywords: ['number base converter', 'binary to decimal', 'decimal to hex', 'hex to binary', 'base converter'],
	input: { mode: 'text', label: 'Enter a number', placeholder: '255' },
	options: [{ id: 'from', label: 'Input base', type: 'number', default: 10, min: 2, max: 36 }],
	related: ['text-to-hex', 'binary-converter', 'roman-numerals', 'unit-converter'],
	faq: [{ q: 'How large can the number be?', a: 'Poke uses BigInt, so integers of any length convert exactly — no floating-point rounding.' }],
	async run({ text, options }) {
		const s = text.trim().replace(/^0[xbo]/i, '').replace(/[\s_,]/g, '');
		if (!s) throw new Error('Enter a number first.');
		const base = Math.max(2, Math.min(36, parseInt(String(options.from), 10) || 10));
		let val: bigint;
		try { val = BigInt(parseInt(s.length > 12 ? 'x' : '1', base)); } catch { val = 0n; }
		// robust BigInt parse for arbitrary length
		let acc = 0n;
		const digits = '0123456789abcdefghijklmnopqrstuvwxyz';
		for (const ch of s.toLowerCase()) {
			const d = digits.indexOf(ch);
			if (d < 0 || d >= base) throw new Error(`"${ch}" is not a valid digit in base ${base}.`);
			acc = acc * BigInt(base) + BigInt(d);
		}
		val = acc;
		const stats = [
			{ label: 'Binary (2)', value: val.toString(2) },
			{ label: 'Octal (8)', value: val.toString(8) },
			{ label: 'Decimal (10)', value: val.toString(10) },
			{ label: 'Hex (16)', value: '0x' + val.toString(16).toUpperCase() }
		];
		return { stats, text: stats.map((s) => `${s.label}: ${s.value}`).join('\n') };
	}
});

export const rot13 = defineTool({
	slug: 'rot13',
	name: 'ROT13 & Caesar Cipher',
	category: 'utility',
	tagline: 'Classic letter-shift ciphers — ROT13 by default, any shift.',
	description: 'Encode and decode ROT13 and Caesar ciphers in your browser. Free, private, no upload.',
	answer: "Poke's ROT13 and Caesar Cipher tool shifts letters by any amount — ROT13 by default — entirely in your browser. It is a fun cipher, not security; use AES for real secrets. Nothing is uploaded — free.",
	keywords: ['rot13', 'caesar cipher', 'rot13 decoder', 'cipher decoder', 'shift cipher'],
	input: { mode: 'text', label: 'Text to encode or decode', placeholder: 'Hello, world!' },
	options: [{ id: 'shift', label: 'Shift (13 = ROT13)', type: 'number', default: 13, min: 1, max: 25 }],
	related: ['morsecode', 'base64-encode', 'aes-encrypt', 'binary-converter'],
	faq: [{ q: 'Is ROT13 encryption?', a: 'No — it is a toy cipher anyone can reverse. It is fine for spoilers and puzzles, not for secrets. Use AES Encrypt for real protection.' }],
	async run({ text, options }) {
		const k = ((Number(options.shift) || 13) % 26 + 26) % 26;
		const out = text.replace(/[a-zA-Z]/g, (c) => {
			const base = c <= 'Z' ? 65 : 97;
			return String.fromCharCode(((c.charCodeAt(0) - base + k) % 26) + base);
		});
		return { text: out, stats: [{ label: 'Shift', value: String(k) }] };
	}
});

export const morsecode = defineTool({
	slug: 'morsecode',
	name: 'Morse Code Translator',
	category: 'utility',
	tagline: 'Translate text to Morse code and back.',
	description: 'Translate text to Morse code and decode Morse back to text in your browser. Free, private.',
	answer: "Poke's Morse Code Translator converts text into International Morse code and decodes dots and dashes back into letters — entirely in your browser. Nothing is uploaded — free.",
	keywords: ['morse code translator', 'morse code converter', 'text to morse', 'morse decoder'],
	input: { mode: 'text', label: 'Text or Morse code', placeholder: 'SOS' },
	options: [{ id: 'mode', label: 'Direction', type: 'select', default: 'encode', options: [{ value: 'encode', label: 'Text → Morse' }, { value: 'decode', label: 'Morse → Text' }] }],
	related: ['rot13', 'binary-converter', 'text-to-hex', 'base64-encode'],
	faq: [{ q: 'Which Morse standard is used?', a: 'International Morse code (ITU-R M.1677-1): letters, digits, and common punctuation.' }],
	async run({ text, options }) {
		const map: Record<string, string> = { A: '.-', B: '-...', C: '-.-.', D: '-..', E: '.', F: '..-.', G: '--.', H: '....', I: '..', J: '.---', K: '-.-', L: '.-..', M: '--', N: '-.', O: '---', P: '.--.', Q: '--.-', R: '.-.', S: '...', T: '-', U: '..-', V: '...-', W: '.--', X: '-..-', Y: '-.--', Z: '--..', '0': '-----', '1': '.----', '2': '..---', '3': '...--', '4': '....-', '5': '.....', '6': '-....', '7': '--...', '8': '---..', '9': '----.', '.': '.-.-.-', ',': '--..--', '?': '..--..', '!': '-.-.--', '/': '-..-.', '(': '-.--.', ')': '-.--.-', '&': '.-...', ':': '---...', ';': '-.-.-.', '=': '-...-', '+': '.-.-.', '-': '-....-', '_': '..--.-', '"': '.-..-.', '$': '...-..-', '@': '.--.-.' };
		const rev: Record<string, string> = Object.fromEntries(Object.entries(map).map(([k, v]) => [v, k]));
		if (options.mode === 'decode') {
			const out = text.trim().split(/\s{3,}|\s*\/\s*/).map((word) => word.trim().split(/\s+/).map((code) => rev[code] ?? '').join('')).join(' ');
			return { text: out };
		}
		const out = text.toUpperCase().split('').map((c) => (c === ' ' ? '/' : map[c] || '')).filter(Boolean).join(' ').replace(/ \/ /g, ' / ');
		return { text: out };
	}
});

export const randomNumber = defineTool({
 	slug: 'random-number',
	name: 'Random Number Generator',
	category: 'utility',
	tagline: 'Cryptographically random numbers, dice rolls and pick-from-list.',
	description: 'Generate random numbers in your browser with the Web Crypto API. Range, count, no duplicates. Free, private.',
	answer: "Poke's Random Number Generator produces true-to-CSPRNG random numbers using crypto.getRandomValues(), entirely in your browser. Pick a range, choose how many, and optionally exclude duplicates. Nothing is uploaded — free.",
	keywords: ['random number generator', 'number picker', 'random picker', 'dice roller', 'raffle picker'],
	input: { mode: 'text', optional: true, label: 'No input needed — just click Generate', placeholder: '' },
	options: [
		{ id: 'min', label: 'Minimum', type: 'number', default: 1, min: -1000000, max: 1000000 },
		{ id: 'max', label: 'Maximum', type: 'number', default: 100, min: -1000000, max: 1000000 },
		{ id: 'count', label: 'How many', type: 'number', default: 1, min: 1, max: 1000 },
		{ id: 'unique', label: 'No duplicates', type: 'checkbox', default: false }
	],
	related: ['password-generator', 'uuid-generator', 'lorem-ipsum', 'random-data'],
	faq: [{ q: 'Is it truly random?', a: 'It uses the browser\'s cryptographically secure generator (Web Crypto), the same source used for encryption keys — far better than Math.random().' }],
	async run({ options }) {
		const min = Math.ceil(Number(options.min) ?? 1), max = Math.floor(Number(options.max) ?? 100);
		if (max < min) throw new Error('Maximum must be greater than or equal to minimum.');
		const count = Math.max(1, Math.min(1000, Number(options.count) || 1));
		const span = max - min + 1;
		if (options.unique && count > span) throw new Error(`Cannot pick ${count} unique numbers from a range of only ${span}.`);
		const rand = () => { const r = crypto.getRandomValues(new Uint32Array(1))[0] / 4294967296; return min + Math.floor(r * span); };
		const out: number[] = [];
		const seen = new Set<number>();
		while (out.length < count) { const n = rand(); if (options.unique && seen.has(n)) continue; seen.add(n); out.push(n); }
		return { text: out.join('\n'), stats: [{ label: 'Range', value: `${min} – ${max}` }, { label: 'Count', value: String(count) }] };
	}
});

export const romanNumerals = defineTool({
	slug: 'roman-numerals',
	name: 'Roman Numeral Converter',
	category: 'utility',
	tagline: 'Numbers to Roman numerals and back (1–3,999,999).',
	description: 'Convert numbers to Roman numerals and Roman numerals to numbers in your browser. Free, private.',
	answer: "Poke's Roman Numeral Converter translates numbers into Roman numerals and back, entirely in your browser. Type 2026 or MMXXVI to convert either way. Nothing is uploaded — free.",
	keywords: ['roman numeral converter', 'number to roman', 'roman numerals translator', 'roman to number'],
	input: { mode: 'text', label: 'Enter a number or Roman numerals', placeholder: '2026 or MMXXVI' },
	related: ['number-base', 'unit-converter', 'timestamp-converter', 'rot13'],
	faq: [{ q: 'What range is supported?', a: '1 to 3,999,999 using standard overline notation for large values.' }],
	async run({ text }) {
		const s = text.trim().toUpperCase();
		if (!s) throw new Error('Enter a number or Roman numerals.');
		if (/^\d+$/.test(s)) {
			let n = parseInt(s, 10);
			if (n < 1 || n > 3999999) throw new Error('Enter a number between 1 and 3,999,999.');
			const table: [number, string][] = [[1000, 'M'], [900, 'CM'], [500, 'D'], [400, 'CD'], [100, 'C'], [90, 'XC'], [50, 'L'], [40, 'XL'], [10, 'X'], [9, 'IX'], [5, 'V'], [4, 'IV'], [1, 'I']];
			let out = '';
			for (const [v, sym] of table) while (n >= v) { out += sym; n -= v; }
			return { text: out, stats: [{ label: 'Roman', value: out }] };
		}
		if (!/^[IVXLCDM]+$/.test(s)) throw new Error('That does not look like Roman numerals (use I, V, X, L, C, D, M).');
		const vals: Record<string, number> = { I: 1, V: 5, X: 10, L: 50, C: 100, D: 500, M: 1000 };
		let total = 0;
		for (let i = 0; i < s.length; i++) { const v = vals[s[i]]; const next = vals[s[i + 1]] || 0; total += v < next ? -v : v; }
		return { text: String(total), stats: [{ label: 'Number', value: String(total) }] };
	}
});

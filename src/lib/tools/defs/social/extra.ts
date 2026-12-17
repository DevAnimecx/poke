import { defineTool } from '../../engine';

/* ------------------------------------------------------------------ */
/*  Link Shortener (is.gd — the only third-party call, clearly labelled) */
/* ------------------------------------------------------------------ */

export const linkShortener = defineTool({
	slug: 'link-shortener',
	name: 'Shorten a Link',
	category: 'social',
	tagline: 'Turn a long URL into a short is.gd link — with optional custom alias.',
	description: 'Shorten long URLs for social posts and messages. Uses the free is.gd API — nothing stored by Poke, no signup.',
	answer: "Poke's Link Shortener turns a long URL into a short is.gd link (with an optional custom alias). The request goes directly from your browser to is.gd — Poke does not proxy or store it. Note: this is one of the few Poke tools that needs the network and contacts a third-party service, because shortening requires a domain to host the redirect.",
	keywords: ['link shortener', 'shorten url', 'short url generator', 'tiny url', 'url shortener free'],
	input: { mode: 'text', label: 'Paste the long URL', placeholder: 'https://example.com/very/long/path?with=params&and=more' },
	options: [
		{ id: 'alias', label: 'Custom alias (optional)', type: 'text', default: '', placeholder: 'my-link', hint: '3–30 characters: letters, numbers, dashes or underscores. Leave blank for a random code.' }
	],
	related: ['qr-code-generator', 'url-parser', 'url-encode', 'og-image-generator'],
	faq: [
		{ q: 'Does this contact the internet?', a: 'Yes — shortening needs a live service to host the redirect, so your browser sends the URL directly to is.gd (a free, long-running public shortener with a simple API). Nothing passes through Poke\'s servers (Poke has none) and the link is not stored anywhere else.' },
		{ q: 'Which URLs are allowed?', a: 'Any public http/https URL. is.gd rejects links to private or illegal content per its terms, and custom aliases that are already taken or reserved.' },
		{ q: 'Do the links expire?', a: 'is.gd links do not expire, and it offers a simple statistics page you can reach by adding a minus sign to the short URL.' }
	],
	async run({ text, options }) {
		const raw = text.trim();
		if (!raw) throw new Error('Paste the URL you want to shorten first.');
		let url = raw;
		if (!/^https?:\/\//i.test(url)) url = 'https://' + url;
		try { new URL(url); } catch { throw new Error('That is not a valid URL.'); }
		const alias = String(options.alias || '').trim();
		if (alias && !/^[A-Za-z0-9_-]{3,30}$/.test(alias)) throw new Error('Custom alias must be 3–30 characters: letters, numbers, dashes or underscores.');
		const params = new URLSearchParams({ format: 'json', url });
		if (alias) params.set('shorturl', alias);
		let res: Response;
		try {
			res = await fetch(`https://is.gd/create.php?${params.toString()}`, { mode: 'cors', cache: 'no-store' });
		} catch {
			throw new Error('Could not reach is.gd — check your connection (this tool needs the internet).');
		}
		const data: any = await res.json().catch(() => ({}));
		if (data.shorturl) {
			const short = String(data.shorturl);
			return {
				text: short,
				html: `<div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap"><a href="${short}" target="_blank" rel="noopener nofollow" style="font-family:var(--font-mono);font-size:16px;font-weight:700;color:#15803d;word-break:break-all">${short}</a><span class="chip">click to copy above</span></div><div style="margin-top:8px;font-size:12px;color:var(--muted);word-break:break-all">→ ${url}</div>`,
				stats: [{ label: 'Long URL', value: url.length > 44 ? url.slice(0, 44) + '…' : url }, { label: 'Short URL', value: short.replace(/^https?:\/\//, '') }, { label: 'Saved', value: `${Math.max(0, url.length - short.length)} chars` }],
				note: 'Created via is.gd directly from your browser — Poke did not proxy or store anything.'
			};
		}
		// Error cases: is.gd returns {errorcode, errormessage}
		const msg = String(data.errormessage || data.error || 'is.gd refused the request.');
		if (/already|exists/i.test(msg) && alias) throw new Error(`The alias "${alias}" is already taken — try another.`);
		throw new Error(msg);
	}
});

/* ------------------------------------------------------------------ */
/*  Screenshot to Code (OCR-based HTML scaffold)                         */
/* ------------------------------------------------------------------ */

export const screenshotToCode = defineTool({
	slug: 'screenshot-to-code',
	name: 'Screenshot to HTML (OCR)',
	category: 'social',
	tagline: 'Turn a screenshot of text into an editable HTML document — OCR layout to structured code.',
	description: 'Convert a screenshot into HTML in your browser. OCR reads the text and lays it out as structured HTML/CSS you can edit — no upload, no signup.',
	answer: "Poke's Screenshot to HTML tool runs OCR (Tesseract, in your browser) on your screenshot, groups the recognized words into visual blocks by their position, and emits a clean, editable HTML document with the text placed in a responsive layout approximating the original. It is an honest scaffold — not a pixel-perfect reconstruction — and runs 100% locally with no uploads.",
	keywords: ['screenshot to code', 'screenshot to html', 'image to html', 'screenshot to code ai', 'convert screenshot to code'],
	input: { accept: 'image/*', label: 'Drop a screenshot (UI, form, document…)' },
	options: [
		{ id: 'lang', label: 'OCR language', type: 'select', default: 'eng', options: [{ value: 'eng', label: 'English' }, { value: 'hin', label: 'Hindi' }, { value: 'spa', label: 'Spanish' }, { value: 'fra', label: 'French' }, { value: 'deu', label: 'German' }] },
		{ id: 'dark', label: 'Output a dark-theme stylesheet', type: 'checkbox', default: false },
		{ id: 'layout', label: 'Layout mode', type: 'select', default: 'blocks', options: [{ value: 'blocks', label: 'Positioned blocks (closest to the screenshot)' }, { value: 'flow', label: 'Flowing text (cleanest HTML)' }] }
	],
	heavy: true,
	related: ['image-to-text', 'og-image-generator', 'html-to-pdf', 'twitter-card-preview'],
	faq: [
		{ q: 'Is this like an AI screenshot-to-code tool?', a: 'No. Full AI "screenshot to React" needs a vision language model — gigabytes of downloads and heavy GPU. Poke instead reads the text via OCR, maps its visual layout, and outputs honest, editable HTML/CSS with the exact text in roughly the right positions. Colors and images are not reconstructed.' },
		{ q: 'What kind of screenshots work best?', a: 'Clear screenshots with crisp text: forms, documents, menus, error dialogs, articles. Photographs of screens with glare or perspective distortion OCR poorly — crop/straighten them first.' },
		{ q: 'Is my screenshot uploaded?', a: 'No. OCR runs in your browser using Tesseract; the HTML is generated locally.' }
	],
	async run({ file, options, onProgress }) {
		const { createWorker } = await import('tesseract.js');
		const { ocrOptions, bundledLang } = await import('$lib/utils/ocr');
		const lang = bundledLang(String(options.lang || 'eng'));
		onProgress(6, 'Loading OCR engine (first run caches the language model)…');
		const worker = await createWorker(lang, 1, ocrOptions((m: any) => { if (m.status === 'recognizing text' && m.progress) onProgress(15 + m.progress * 45, 'Reading text…'); }) as any);
		let words: { text: string; x0: number; y0: number; x1: number; y1: number }[] = [];
		let imgW = 0, imgH = 0;
		try {
			const { decodeImage } = await import('$lib/utils/images');
			const dim = await decodeImage(file, file.name);
			imgW = dim.width; imgH = dim.height;
			const { data } = await worker.recognize(file, {}, { blocks: true, text: true } as any);
			// Flatten blocks → paragraphs → lines → words
			for (const b of (data.blocks ?? [])) {
				for (const p of (b.paragraphs ?? [])) {
					for (const l of (p.lines ?? [])) {
						for (const w of (l.words ?? [])) {
							if (w.text?.trim()) words.push({ text: w.text.trim(), x0: w.bbox.x0, y0: w.bbox.y0, x1: w.bbox.x1, y1: w.bbox.y1 });
						}
					}
				}
			}
		} finally {
			await worker.terminate();
		}
		if (!words.length) throw new Error('No text was found in this screenshot — try a sharper, larger image with more contrast.');
		onProgress(70, 'Building HTML…');
		const esc = (s: string) => s.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
		// Group words into lines by vertical overlap
		type Line = { y: number; x0: number; x1: number; words: typeof words };
		const lines: Line[] = [];
		for (const w of [...words].sort((a, b) => (a.y0 + a.y1) / 2 - (b.y0 + b.y1) / 2)) {
			const cy = (w.y0 + w.y1) / 2;
			const h = w.y1 - w.y0;
			const found = lines.find((l) => Math.abs(l.y - cy) < Math.max(4, h * 0.55));
			if (found) { found.words.push(w); found.x0 = Math.min(found.x0, w.x0); found.x1 = Math.max(found.x1, w.x1); }
			else lines.push({ y: cy, x0: w.x0, x1: w.x1, words: [w] });
		}
		for (const l of lines) l.words.sort((a, b) => a.x0 - b.x0);
		lines.sort((a, b) => a.y - b.y);
		const dark = !!options.dark;
		const fg = dark ? '#e7e5e4' : '#1c1917';
		const bg = dark ? '#1c1917' : '#ffffff';
		const muted = dark ? '#a8a29e' : '#57534e';
		let bodyHtml: string;
		if (options.layout === 'flow') {
			// flow: merge consecutive lines into paragraphs
			const paras: string[] = [];
			let cur: string[] = [];
			let lastY = -1e9;
			for (const l of lines) {
				const text = l.words.map((w) => w.text).join(' ');
				const gap = l.y - lastY;
				if (cur.length && gap > 34) { paras.push(cur.join(' ')); cur = []; }
				cur.push(text);
				lastY = l.y;
			}
			if (cur.length) paras.push(cur.join(' '));
			bodyHtml = paras.map((p) => `<p>${esc(p)}</p>`).join('\n').replace(/<p>·\s*/g, '<p>• ');
		} else {
			// positioned blocks in percent coordinates
			const blocks = lines.map((l) => {
				const left = (l.x0 / Math.max(1, imgW)) * 100;
				const top = (l.y / Math.max(1, imgH)) * 100;
				const text = l.words.map((w) => w.text).join(' ');
				const size = Math.max(0.6, Math.min(2.4, (l.words[0].y1 - l.words[0].y0) / Math.max(1, imgH) * 55));
				return `<div class="t" style="left:${left.toFixed(2)}%;top:${top.toFixed(2)}%;font-size:${size.toFixed(2)}vw">${esc(text)}</div>`;
			});
			bodyHtml = `<div class="canvas" style="aspect-ratio:${imgW} / ${imgH}">\n${blocks.join('\n')}\n</div>`;
		}
		const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Screenshot → HTML — ${esc(file.name)}</title>
<style>
  :root { color-scheme: ${dark ? 'dark' : 'light'}; }
  body { margin: 0; background: ${bg}; color: ${fg}; font-family: system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif; }
  main { max-width: 72rem; margin: 0 auto; padding: 2rem 1.25rem; }
  p { font-size: 1.05rem; line-height: 1.65; margin: 0 0 1rem; }
  .canvas { position: relative; width: 100%; background: ${bg}; border: 1px solid ${dark ? '#292524' : '#e7e5e4'}; border-radius: .75rem; overflow: hidden; }
  .canvas .t { position: absolute; transform: translateY(-50%); white-space: nowrap; line-height: 1.15; }
  footer { margin-top: 1.5rem; font-size: .75rem; color: ${muted}; }
</style>
</head>
<body>
<main>
${bodyHtml}
<footer>Generated locally by Poke — ${words.length} words read by OCR${options.layout === 'blocks' ? ' · positioned layout, edit freely' : ' · flowing text layout'}.</footer>
</main>
</body>
</html>
`;
		onProgress(100, 'HTML generated');
		const wordCount = words.length;
		return {
			html: `<div style="font-size:13px;color:var(--muted);margin-bottom:8px">${wordCount} words read · ${lines.length} lines · ${options.layout === 'blocks' ? 'positioned blocks' : 'flowing text'} layout</div><pre style="margin:0;font-family:var(--font-mono);font-size:12px;line-height:1.5;white-space:pre-wrap;max-height:340px;overflow:auto">${esc(html.slice(0, 2500))}${html.length > 2500 ? '\n…' : ''}</pre>`,
			artifacts: [{ name: `${file.name.replace(/\.[^.]+$/, '')}.html`, blob: new Blob([html], { type: 'text/html' }), kind: 'text' }],
			stats: [{ label: 'Words', value: String(wordCount) }, { label: 'Lines', value: String(lines.length) }, { label: 'HTML size', value: `${(html.length / 1024).toFixed(1)} KB` }],
			note: 'OCR-based scaffold: text and rough positions only — recolor, restyle and replace with real markup as needed.'
		};
	}
});

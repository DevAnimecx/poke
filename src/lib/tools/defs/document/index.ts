import { defineTool } from '../../engine';
import { baseName, formatBytes, escapeHtml } from '$lib/utils/format';

/** Build a styled, paginated PDF from headings/paragraphs using pdf-lib. */
export async function textBlocksToPdf(blocks: { type: 'h1' | 'h2' | 'h3' | 'p' | 'li' | 'code'; text: string }[], opts: { title?: string; pageSize?: [number, number] } = {}): Promise<Uint8Array> {
	const { PDFDocument, StandardFonts, rgb } = await import('@cantoo/pdf-lib');
	const doc = await PDFDocument.create();
	const font = await doc.embedFont(StandardFonts.Helvetica);
	const bold = await doc.embedFont(StandardFonts.HelveticaBold);
	const mono = await doc.embedFont(StandardFonts.Courier);
	const [pw, ph] = opts.pageSize || [595.28, 841.89];
	const margin = 56;
	const maxW = pw - margin * 2;
	let page = doc.addPage([pw, ph]);
	let y = ph - margin;

	const wrap = (text: string, f: any, size: number, width: number): string[] => {
		const words = text.replace(/\s+/g, ' ').trim().split(' ');
		const lines: string[] = [];
		let line = '';
		for (const w of words) {
			const test = line ? line + ' ' + w : w;
			if (f.widthOfTextAtSize(test, size) > width && line) { lines.push(line); line = w; }
			else line = test;
		}
		if (line) lines.push(line);
		return lines;
	};
	const sanitize = (s: string) => s.replace(/[\u2018\u2019]/g, "'").replace(/[\u201C\u201D]/g, '"').replace(/\u2014/g, '—').replace(/[^\x00-\xFF]/g, '?');

	for (const b of blocks) {
		const styles: Record<string, { size: number; font: any; gap: number; color: [number, number, number]; indent?: number }> = {
			h1: { size: 22, font: bold, gap: 12, color: [0.08, 0.08, 0.08] },
			h2: { size: 16, font: bold, gap: 10, color: [0.1, 0.1, 0.1] },
			h3: { size: 13, font: bold, gap: 8, color: [0.15, 0.15, 0.15] },
			p: { size: 11, font, gap: 8, color: [0.15, 0.15, 0.15] },
			li: { size: 11, font, gap: 4, color: [0.15, 0.15, 0.15], indent: 14 },
			code: { size: 9, font: mono, gap: 4, color: [0.2, 0.2, 0.2] }
		};
		const st = styles[b.type];
		if (!st) continue;
		const text = sanitize(b.text);
		const lines = wrap(text, st.font, st.size, maxW - (st.indent || 0));
		const lineH = st.size * 1.38;
		if (y - lineH - st.gap < margin) { page = doc.addPage([pw, ph]); y = ph - margin; }
		y -= st.gap;
		for (const line of lines) {
			if (y - lineH < margin) { page = doc.addPage([pw, ph]); y = ph - margin; }
			page.drawText((b.type === 'li' ? '•  ' : '') + line, { x: margin + (st.indent || 0), y: y - st.size, size: st.size, font: st.font, color: rgb(...st.color) });
			y -= lineH;
		}
	}
	return doc.save();
}

export const docxToPdf = defineTool({
	slug: 'docx-to-pdf',
	name: 'Word to PDF',
	category: 'document',
	tagline: 'Convert DOCX to a cleanly typeset PDF, locally.',
	description: 'Convert Word documents (.docx) to PDF for free in your browser. Headings, paragraphs and lists become a clean PDF — no upload, no signup.',
	answer: "Poke's Word to PDF converter reads your .docx file and typesets a clean PDF entirely in your browser. Headings, paragraphs, and lists are preserved with proper pagination. Nothing is uploaded — free, no signup, no watermark.",
	keywords: ['word to pdf', 'docx to pdf', 'convert word to pdf', 'doc to pdf', 'word document to pdf'],
	input: { accept: '.docx,application/vnd.openxmlformats-officedocument.wordprocessingml.document', label: 'Drop a .docx file' },
	options: [{ id: 'pageSize', label: 'Page size', type: 'select', default: 'a4', options: [{ value: 'a4', label: 'A4' }, { value: 'letter', label: 'US Letter' }] }],
	related: ['pdf-to-word', 'docx-to-markdown', 'markdown-to-pdf', 'html-to-pdf'],
	faq: [
		{ q: 'Does it keep images and tables?', a: 'Poke extracts headings, paragraphs and list items in order and typesets them into a clean, readable PDF. Embedded images and complex tables are not carried over. Legacy .doc files are not supported — save as .docx first.' },
		{ q: 'Is my document uploaded?', a: 'No. The .docx is unzipped and parsed in your browser; the PDF is generated locally.' }
	],
	async run({ file, options, onProgress }) {
		const JSZip = (await import('jszip')).default;
		const zip = await JSZip.loadAsync(await file.arrayBuffer());
		const docXml = await zip.file('word/document.xml')?.async('string');
		if (!docXml) throw new Error('This does not look like a valid .docx file.');
		onProgress(30, 'Reading document…');
		const xml = new DOMParser().parseFromString(docXml, 'application/xml');
		const paras = [...xml.getElementsByTagName('w:p')];
		const blocks: { type: 'h1' | 'h2' | 'h3' | 'p' | 'li'; text: string }[] = [];
		for (const p of paras) {
			const texts = [...p.getElementsByTagName('w:t')].map((t) => t.textContent || '').join('');
			if (!texts.trim()) continue;
			const style = p.getElementsByTagName('w:pStyle')[0]?.getAttribute('w:val') || '';
			const isList = p.getElementsByTagName('w:numPr').length > 0;
			let type: 'h1' | 'h2' | 'h3' | 'p' | 'li' = 'p';
			if (/heading\s*1|title/i.test(style)) type = 'h1';
			else if (/heading\s*2/i.test(style)) type = 'h2';
			else if (/heading\s*3/i.test(style)) type = 'h3';
			else if (isList) type = 'li';
			blocks.push({ type, text: texts });
		}
		if (!blocks.length) throw new Error('No readable text found in this .docx file.');
		onProgress(60, 'Typesetting PDF…');
		const bytes = await textBlocksToPdf(blocks, { pageSize: options.pageSize === 'letter' ? [612, 792] : undefined });
		onProgress(100, 'Converted');
		const blob = new Blob([bytes as unknown as BlobPart], { type: 'application/pdf' });
		return {
			artifacts: [{ name: `${baseName(file.name)}.pdf`, blob, kind: 'pdf' }],
			stats: [{ label: 'Paragraphs', value: String(blocks.length) }, { label: 'Size', value: formatBytes(blob.size) }],
			note: 'Text, headings and lists are preserved. Images and tables are not included.'
		};
	}
});

export const docxToMarkdown = defineTool({
	slug: 'docx-to-markdown',
	name: 'Word to Markdown',
	category: 'document',
	tagline: 'Convert DOCX into clean Markdown with headings and lists.',
	description: 'Convert Word documents to Markdown in your browser. Headings, bold, italics and lists preserved. No upload, no signup.',
	answer: "Poke's Word to Markdown converter turns a .docx into clean Markdown entirely in your browser — headings become # levels, lists become bullets, and emphasis is kept. Nothing is uploaded — free, no signup.",
	keywords: ['docx to markdown', 'word to markdown', 'doc to md', 'convert docx to md'],
	input: { accept: '.docx', label: 'Drop a .docx file' },
	related: ['docx-to-pdf', 'markdown-to-pdf', 'pdf-to-word', 'markdown-to-html'],
	faq: [{ q: 'What formatting is preserved?', a: 'Heading levels, bold, italics, and bullet/numbered lists. Tables and images are skipped.' }],
	async run({ file, onProgress }) {
		const JSZip = (await import('jszip')).default;
		const zip = await JSZip.loadAsync(await file.arrayBuffer());
		const docXml = await zip.file('word/document.xml')?.async('string');
		if (!docXml) throw new Error('This does not look like a valid .docx file.');
		onProgress(30, 'Parsing document…');
		const xml = new DOMParser().parseFromString(docXml, 'application/xml');
		const paras = [...xml.getElementsByTagName('w:p')];
		const out: string[] = [];
		for (const p of paras) {
			const runs = [...p.getElementsByTagName('w:r')];
			let text = '';
			for (const r of runs) {
				const t = [...r.getElementsByTagName('w:t')].map((x) => x.textContent || '').join('');
				if (!t) continue;
				const rPr = r.getElementsByTagName('w:rPr')[0];
				const isBold = rPr && rPr.getElementsByTagName('w:b').length > 0;
				const isItalic = rPr && rPr.getElementsByTagName('w:i').length > 0;
				let s = t;
				if (isBold && !isItalic) s = `**${s}**`;
				else if (isItalic && !isBold) s = `*${s}*`;
				else if (isBold && isItalic) s = `***${s}***`;
				text += s;
			}
			if (!text.trim()) continue;
			const style = p.getElementsByTagName('w:pStyle')[0]?.getAttribute('w:val') || '';
			const isList = p.getElementsByTagName('w:numPr').length > 0;
			if (/heading\s*1|title/i.test(style)) out.push(`# ${text}`);
			else if (/heading\s*2/i.test(style)) out.push(`## ${text}`);
			else if (/heading\s*3/i.test(style)) out.push(`### ${text}`);
			else if (isList) out.push(`- ${text}`);
			else out.push(text);
		}
		const md = out.join('\n\n') + '\n';
		onProgress(100, 'Converted');
		return { text: md, artifacts: [{ name: `${baseName(file.name)}.md`, blob: new Blob([md], { type: 'text/markdown' }), kind: 'text' }], stats: [{ label: 'Blocks', value: String(out.length) }] };
	}
});

export const markdownToPdf = defineTool({
	slug: 'markdown-to-pdf',
	name: 'Markdown to PDF',
	category: 'document',
	tagline: 'Typeset Markdown into a clean, paginated PDF.',
	description: 'Convert Markdown to PDF for free in your browser. Headings, lists, code and blockquotes become a typeset PDF — no upload, no signup.',
	answer: "Poke's Markdown to PDF converter typesets your Markdown — headings, paragraphs, lists, code blocks, and blockquotes — into a clean, paginated PDF entirely in your browser. Nothing is uploaded — free, no signup, no watermark.",
	keywords: ['markdown to pdf', 'md to pdf', 'convert markdown to pdf', 'markdown pdf converter'],
	input: { mode: 'text', label: 'Drop a .md file or paste Markdown', placeholder: '# My Document\n\nHello **world**!' },
	options: [{ id: 'pageSize', label: 'Page size', type: 'select', default: 'a4', options: [{ value: 'a4', label: 'A4' }, { value: 'letter', label: 'US Letter' }] }],
	related: ['markdown-to-html', 'html-to-pdf', 'docx-to-pdf', 'md-editor'],
	faq: [
		{ q: 'Which Markdown features are supported?', a: 'ATX headings (#, ##, ###), paragraphs, bullet and numbered lists, fenced code blocks, and blockquotes. Inline links render as plain text with the URL in parentheses.' },
		{ q: 'Is my Markdown uploaded?', a: 'No. Parsing and PDF generation happen entirely in your browser.' }
	],
	async run({ text, options, onProgress }) {
		const src = text.trim();
		if (!src) throw new Error('Paste some Markdown or drop a .md file first.');
		const blocks: { type: 'h1' | 'h2' | 'h3' | 'p' | 'li' | 'code'; text: string }[] = [];
		const lines = src.split(/\r?\n/);
		let inCode = false; let codeBuf: string[] = [];
		for (const raw of lines) {
			if (/^```/.test(raw.trim())) { if (inCode) { blocks.push({ type: 'code', text: codeBuf.join('\n') }); codeBuf = []; } inCode = !inCode; continue; }
			if (inCode) { codeBuf.push(raw); continue; }
			const line = raw.trim();
			if (!line) continue;
			const clean = (s: string) => s.replace(/\*\*\*(.+?)\*\*\*/g, '$1').replace(/\*\*(.+?)\*\*/g, '$1').replace(/\*(.+?)\*/g, '$1').replace(/`(.+?)`/g, '$1').replace(/\[(.+?)\]\((.+?)\)/g, '$1 ($2)').replace(/!\[(.*?)\]\(.+?\)/g, '$1');
			if (/^#\s/.test(line)) blocks.push({ type: 'h1', text: clean(line.replace(/^#\s+/, '')) });
			else if (/^##\s/.test(line)) blocks.push({ type: 'h2', text: clean(line.replace(/^##\s+/, '')) });
			else if (/^###+/.test(line)) blocks.push({ type: 'h3', text: clean(line.replace(/^#+\s*/, '')) });
			else if (/^[-*+]\s/.test(line)) blocks.push({ type: 'li', text: clean(line.replace(/^[-*+]\s+/, '')) });
			else if (/^\d+\.\s/.test(line)) blocks.push({ type: 'li', text: clean(line.replace(/^\d+\.\s+/, '')) });
			else if (/^>\s?/.test(line)) blocks.push({ type: 'p', text: '“' + clean(line.replace(/^>\s?/, '')) + '”' });
			else if (/^-{3,}$|^\*{3,}$/.test(line)) blocks.push({ type: 'p', text: ' — ' });
			else blocks.push({ type: 'p', text: clean(line) });
		}
		if (inCode && codeBuf.length) blocks.push({ type: 'code', text: codeBuf.join('\n') });
		onProgress(50, 'Typesetting PDF…');
		const bytes = await textBlocksToPdf(blocks, { pageSize: options.pageSize === 'letter' ? [612, 792] : undefined });
		onProgress(100, 'PDF created');
		const blob = new Blob([bytes as unknown as BlobPart], { type: 'application/pdf' });
		return { artifacts: [{ name: 'document.pdf', blob, kind: 'pdf' }], stats: [{ label: 'Blocks', value: String(blocks.length) }, { label: 'Size', value: formatBytes(blob.size) }] };
	}
});

export const markdownToHtml = defineTool({
	slug: 'markdown-to-html',
	name: 'Markdown to HTML',
	category: 'document',
	tagline: 'Convert Markdown into clean, styled HTML.',
	description: 'Convert Markdown to HTML in your browser. Get a complete, styled page or a bare fragment — free, no upload, no signup.',
	answer: "Poke's Markdown to HTML converter renders your Markdown into clean HTML entirely in your browser, using GitHub-flavored rules. Choose a full styled page or a bare fragment. Nothing is uploaded — free.",
	keywords: ['markdown to html', 'md to html', 'convert markdown to html', 'markdown converter'],
	input: { mode: 'text', label: 'Drop a .md file or paste Markdown', placeholder: '# Hello\n\nSome **bold** text.' },
	options: [{ id: 'full', label: 'Full HTML page (with styles)', type: 'checkbox', default: true }],
	related: ['markdown-to-pdf', 'html-to-markdown', 'html-formatter', 'md-editor'],
	faq: [{ q: 'Is the output safe to embed?', a: 'Poke renders standard Markdown. Raw HTML inside your Markdown is passed through, so only render Markdown from sources you trust.' }],
	async run({ text, options }) {
		const src = text.trim();
		if (!src) throw new Error('Paste some Markdown first.');
		const { marked } = await import('marked');
		const body = await (marked as any).parse(src, { gfm: true, breaks: false });
		let out = String(body);
		if (options.full) {
			out = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>Document</title>
<style>
  body{font-family:system-ui,-apple-system,sans-serif;line-height:1.65;max-width:760px;margin:2rem auto;padding:0 1.25rem;color:#171717}
  h1,h2,h3{line-height:1.25;letter-spacing:-.01em;margin:1.6em 0 .5em}
  h1{font-size:2rem}h2{font-size:1.5rem}h3{font-size:1.2rem}
  code{background:#f2f2f2;padding:.15em .4em;border-radius:5px;font-size:.9em}
  pre{background:#f6f6f6;padding:1rem;border-radius:10px;overflow:auto}
  pre code{background:none;padding:0}
  blockquote{border-left:3px solid #8b70f0;margin:1em 0;padding:.1em 1em;color:#555}
  table{border-collapse:collapse;width:100%}th,td{border:1px solid #ddd;padding:.5rem .75rem;text-align:left}
  img{max-width:100%}
</style>
</head>
<body>
${out}
</body>
</html>`;
		}
		return { text: out, artifacts: [{ name: 'document.html', blob: new Blob([out], { type: 'text/html' }), kind: 'text' }], stats: [{ label: 'Size', value: formatBytes(out.length) }] };
	}
});

export const htmlToMarkdown = defineTool({
	slug: 'html-to-markdown',
	name: 'HTML to Markdown',
	category: 'document',
	tagline: 'Turn web pages and HTML into clean Markdown.',
	description: 'Convert HTML to Markdown in your browser. Paste or drop HTML and get clean Markdown — free, no upload, no signup.',
	answer: "Poke's HTML to Markdown converter transforms web pages into clean Markdown — headings, links, lists, code blocks and emphasis — entirely in your browser. Nothing is uploaded — free, no signup.",
	keywords: ['html to markdown', 'convert html to markdown', 'html markdown converter', 'webpage to markdown'],
	input: { mode: 'text', label: 'Drop an .html file or paste HTML', placeholder: '<h1>Hello</h1><p>Some <b>bold</b> text.</p>' },
	related: ['markdown-to-html', 'html-formatter', 'html-to-text', 'markdown-to-pdf'],
	faq: [{ q: 'Which elements are converted?', a: 'Headings, paragraphs, links, images, bold/italic, lists, blockquotes, code blocks, and tables — via the Turndown library.' }],
	async run({ text }) {
		const src = text.trim();
		if (!src) throw new Error('Paste some HTML first.');
		const TurndownService = (await import('turndown')).default as any;
		const td = new TurndownService({ headingStyle: 'atx', codeBlockStyle: 'fenced', bulletListMarker: '-' });
		const md = td.turndown(src);
		return { text: md, artifacts: [{ name: 'document.md', blob: new Blob([md], { type: 'text/markdown' }), kind: 'text' }], stats: [{ label: 'Words', value: String(md.split(/\s+/).filter(Boolean).length) }] };
	}
});

export const htmlToText = defineTool({
	slug: 'html-to-text',
	name: 'HTML to Plain Text',
	category: 'document',
	tagline: 'Strip all tags and get clean, readable text.',
	description: 'Convert HTML to plain text in your browser. Remove tags, scripts and styles — free, no upload, no signup.',
	answer: "Poke's HTML to Text tool strips all tags, scripts, and styles from HTML and returns clean reading text, entirely in your browser. Nothing is uploaded — free.",
	keywords: ['html to text', 'strip html tags', 'html to plain text', 'remove html'],
	input: { mode: 'text', label: 'Drop an .html file or paste HTML' },
	related: ['html-to-markdown', 'html-formatter', 'word-count', 'format-text'],
	faq: [{ q: 'Are scripts and styles removed?', a: 'Yes — script and style blocks are dropped entirely, and block elements become line breaks so the text reads naturally.' }],
	async run({ text }) {
		const doc = new DOMParser().parseFromString(text, 'text/html');
		doc.querySelectorAll('script,style,noscript,template').forEach((n) => n.remove());
		doc.querySelectorAll('br').forEach((n) => n.replaceWith('\n'));
		doc.querySelectorAll('p,div,section,article,li,h1,h2,h3,h4,h5,h6,tr,blockquote,pre').forEach((n) => n.append('\n'));
		const out = (doc.body.textContent || '').replace(/[ \t]+/g, ' ').replace(/\n\s*\n+/g, '\n\n').trim();
		return { text: out, stats: [{ label: 'Characters', value: out.length.toLocaleString() }] };
	}
});

export const htmlToPdf = defineTool({
	slug: 'html-to-pdf',
	name: 'HTML to PDF',
	category: 'document',
	tagline: 'Print any HTML page — with its styles — to a PDF.',
	description: 'Convert HTML to PDF for free in your browser. Full CSS styling supported, rendered locally with print-quality output — no upload, no signup.',
	answer: "Poke's HTML to PDF converter renders your HTML — including embedded CSS — into a PDF entirely in your browser, using the same rendering engine as your browser's print dialog. Nothing is uploaded — free, no signup, no watermark.",
	keywords: ['html to pdf', 'convert html to pdf', 'webpage to pdf', 'html pdf converter'],
	input: { mode: 'text', label: 'Paste HTML (inline CSS is honored)', placeholder: '<h1 style="color:#333">Invoice</h1><p>Total: ₹500</p>' },
	options: [
		{ id: 'pageSize', label: 'Page size', type: 'select', default: 'a4', options: [{ value: 'a4', label: 'A4' }, { value: 'letter', label: 'US Letter' }] },
		{ id: 'inlineCss', label: 'Fetch and inline linked stylesheets (needs connection)', type: 'checkbox', default: true }
	],
	related: ['markdown-to-pdf', 'docx-to-pdf', 'html-to-markdown', 'text-to-pdf'],
	faq: [
		{ q: 'Does it support CSS?', a: 'Yes. Your HTML is rendered with its inline and <style> CSS into a hidden frame and then converted to PDF. Linked <link rel=stylesheet> files are fetched and inlined automatically when you are online; offline they are skipped and the page still renders.' },
		{ q: 'How is the PDF generated?', a: 'Via your browser\'s native print-to-PDF rendering — which means fonts, gradients and layout look exactly like a print preview.' }
	],
	async run({ text, options, onProgress }) {
		let src = text.trim();
		if (!src) throw new Error('Paste some HTML first.');
		let inlined = 0, skipped = 0;
		// Smart enhancement: pull linked stylesheets local so the PDF keeps its look.
		if (options.inlineCss !== false && /<link[^>]+rel=["']?stylesheet/i.test(src) && navigator.onLine !== false) {
			onProgress(10, 'Fetching linked stylesheets…');
			const links = [...src.matchAll(/<link\b[^>]*>/gi)].map((m) => m[0]);
			for (const tag of links) {
				const href = (tag.match(/href=["']([^"']+)["']/i) || [])[1];
				if (!href || href.startsWith('data:')) continue;
				try {
					const abs = new URL(href, location.origin).href;
					const res = await Promise.race([
						fetch(abs, { mode: 'cors' }),
						new Promise<Response>((_, rej) => setTimeout(() => rej(new Error('timeout')), 6000))
					]);
					if (!res.ok) { skipped++; continue; }
					const css = await res.text();
					src = src.replace(tag, `<style data-poke-inlined>${css.replace(/<\/style/gi, '<\\/style')}</style>`);
					inlined++;
				} catch { skipped++; }
			}
		}
		onProgress(30, 'Rendering HTML…');
		const { htmlToPdfBlob } = await import('$lib/utils/htmlpdf');
		const blob = await htmlToPdfBlob(src, String(options.pageSize || 'a4'));
		onProgress(100, 'PDF created');
		return {
			artifacts: [{ name: 'page.pdf', blob, kind: 'pdf' }],
			stats: [
				{ label: 'Size', value: formatBytes(blob.size) },
				...(inlined || skipped ? [{ label: 'Stylesheets', value: `${inlined} inlined${skipped ? ` · ${skipped} skipped` : ''}` }] : [])
			],
			note: skipped ? `${skipped} stylesheet${skipped > 1 ? 's' : ''} could not be fetched (CORS or offline) — the page still rendered.` : undefined
		};
	}
});

export const textToPdf = defineTool({
	slug: 'text-to-pdf',
	name: 'Text to PDF',
	category: 'document',
	tagline: 'Turn plain text into a straightforward, readable PDF.',
	description: 'Convert plain text to PDF in your browser. Clean monospace or body font, proper pagination — free, no upload, no signup.',
	answer: "Poke's Text to PDF tool typesets plain text into a clean, paginated PDF entirely in your browser. Choose the font size and page size, and long lines wrap properly. Nothing is uploaded — free.",
	keywords: ['text to pdf', 'txt to pdf', 'convert text to pdf', 'plain text pdf'],
	input: { mode: 'text', label: 'Drop a .txt file or paste text' },
	options: [
		{ id: 'fontSize', label: 'Font size', type: 'range', default: 11, min: 8, max: 18, step: 1 },
		{ id: 'pageSize', label: 'Page size', type: 'select', default: 'a4', options: [{ value: 'a4', label: 'A4' }, { value: 'letter', label: 'US Letter' }] }
	],
	related: ['markdown-to-pdf', 'html-to-pdf', 'docx-to-pdf', 'word-count'],
	faq: [{ q: 'Does it handle long text?', a: 'Yes — text wraps to the page width and flows across as many pages as needed.' }],
	async run({ text, options, onProgress }) {
		const src = text;
		if (!src.trim()) throw new Error('Paste or drop some text first.');
		onProgress(40, 'Typesetting…');
		const blocks: { type: 'p'; text: string }[] = src.split(/\r?\n/).map((l) => ({ type: 'p' as const, text: l || ' ' }));
		const bytes = await textBlocksToPdf(blocks, { pageSize: options.pageSize === 'letter' ? [612, 792] : undefined });
		onProgress(100, 'PDF created');
		return { artifacts: [{ name: 'text.pdf', blob: new Blob([bytes as unknown as BlobPart], { type: 'application/pdf' }), kind: 'pdf' }], stats: [{ label: 'Lines', value: String(blocks.length) }] };
	}
});

export const epubToText = defineTool({
	slug: 'epub-to-text',
	name: 'EPUB to Text',
	category: 'ebook',
	tagline: 'Extract the readable text of any EPUB ebook.',
	description: 'Convert EPUB ebooks to plain text in your browser. Extract chapters in reading order — free, no upload, no signup.',
	answer: "Poke's EPUB to Text tool unpacks an .epub ebook and extracts its chapters in reading order as clean plain text, entirely in your browser. Nothing is uploaded — free, no signup.",
	keywords: ['epub to text', 'epub to txt', 'extract text from epub', 'convert epub to txt'],
	input: { accept: '.epub,application/epub+zip', label: 'Drop an .epub file' },
	related: ['epub-to-markdown', 'pdf-to-text', 'html-to-text', 'word-count'],
	faq: [{ q: 'Are chapters in the right order?', a: 'Yes — Poke follows the EPUB spine (the book\'s declared reading order) rather than file names.' }],
	async run({ file, onProgress }) {
		const JSZip = (await import('jszip')).default;
		const zip = await JSZip.loadAsync(await file.arrayBuffer());
		onProgress(15, 'Unpacking EPUB…');
		const container = await zip.file('META-INF/container.xml')?.async('string');
		let opfPath = '';
		if (container) {
			const cx = new DOMParser().parseFromString(container, 'application/xml');
			opfPath = cx.getElementsByTagName('rootfile')[0]?.getAttribute('full-path') || '';
		}
		if (!opfPath) opfPath = Object.keys(zip.files).find((n) => n.endsWith('.opf')) || '';
		const opf = opfPath ? await zip.file(opfPath)?.async('string') : null;
		if (!opf) throw new Error('Could not find the EPUB package file — is this a valid EPUB?');
		const opfDir = opfPath.includes('/') ? opfPath.slice(0, opfPath.lastIndexOf('/') + 1) : '';
		const ox = new DOMParser().parseFromString(opf, 'application/xml');
		const manifest: Record<string, string> = {};
		for (const item of [...ox.getElementsByTagName('item')]) manifest[item.getAttribute('id') || ''] = item.getAttribute('href') || '';
		const spine = [...ox.getElementsByTagName('itemref')].map((r) => manifest[r.getAttribute('idref') || '']).filter(Boolean);
		const chapters: string[] = [];
		for (let i = 0; i < spine.length; i++) {
			const path = decodeURIComponent(opfDir + spine[i]);
			const html = await zip.file(path)?.async('string');
			if (!html) continue;
			const doc = new DOMParser().parseFromString(html, 'text/html');
			doc.querySelectorAll('script,style').forEach((n) => n.remove());
			const txt = (doc.body?.textContent || '').replace(/[ \t]+/g, ' ').replace(/\n\s*\n+/g, '\n\n').trim();
			if (txt) chapters.push(txt);
			onProgress(15 + ((i + 1) / spine.length) * 80, `Reading chapter ${i + 1} of ${spine.length}`);
		}
		const out = chapters.join('\n\n');
		if (!out.trim()) throw new Error('No readable text found in this EPUB.');
		onProgress(100, 'Extracted');
		return { text: out, artifacts: [{ name: `${baseName(file.name)}.txt`, blob: new Blob([out], { type: 'text/plain' }), kind: 'text' }], stats: [{ label: 'Chapters', value: String(chapters.length) }, { label: 'Words', value: out.split(/\s+/).filter(Boolean).length.toLocaleString() }] };
	}
});

export const epubToMarkdown = defineTool({
	slug: 'epub-to-markdown',
	name: 'EPUB to Markdown',
	category: 'ebook',
	tagline: 'Convert EPUB chapters into Markdown with headings.',
	description: 'Convert EPUB ebooks to Markdown in your browser. Chapters become headings with clean converted text — free, no upload.',
	answer: "Poke's EPUB to Markdown converter reads an .epub in spine order and converts each chapter to Markdown — headings, emphasis, and paragraph structure included — entirely in your browser. Nothing is uploaded — free.",
	keywords: ['epub to markdown', 'epub to md', 'convert epub to markdown'],
	input: { accept: '.epub,application/epub+zip', label: 'Drop an .epub file' },
	related: ['epub-to-text', 'html-to-markdown', 'markdown-to-pdf', 'epub-to-html'],
	faq: [{ q: 'How are chapters separated?', a: 'Each spine item becomes a section with a generated heading from its first heading or title.' }],
	async run({ file, onProgress }) {
		const JSZip = (await import('jszip')).default;
		const TurndownService = (await import('turndown')).default as any;
		const td = new TurndownService({ headingStyle: 'atx', codeBlockStyle: 'fenced' });
		const zip = await JSZip.loadAsync(await file.arrayBuffer());
		const container = await zip.file('META-INF/container.xml')?.async('string');
		let opfPath = '';
		if (container) {
			const cx = new DOMParser().parseFromString(container, 'application/xml');
			opfPath = cx.getElementsByTagName('rootfile')[0]?.getAttribute('full-path') || '';
		}
		if (!opfPath) opfPath = Object.keys(zip.files).find((n) => n.endsWith('.opf')) || '';
		const opf = opfPath ? await zip.file(opfPath)?.async('string') : null;
		if (!opf) throw new Error('Could not find the EPUB package file — is this a valid EPUB?');
		const opfDir = opfPath.includes('/') ? opfPath.slice(0, opfPath.lastIndexOf('/') + 1) : '';
		const ox = new DOMParser().parseFromString(opf, 'application/xml');
		const manifest: Record<string, string> = {};
		for (const item of [...ox.getElementsByTagName('item')]) manifest[item.getAttribute('id') || ''] = item.getAttribute('href') || '';
		const spine = [...ox.getElementsByTagName('itemref')].map((r) => manifest[r.getAttribute('idref') || '']).filter(Boolean);
		const parts: string[] = [];
		for (let i = 0; i < spine.length; i++) {
			const path = decodeURIComponent(opfDir + spine[i]);
			const html = await zip.file(path)?.async('string');
			if (!html) continue;
			const doc = new DOMParser().parseFromString(html, 'text/html');
			const md = td.turndown(doc.body?.innerHTML || '').trim();
			if (md) parts.push(md);
			onProgress(15 + ((i + 1) / spine.length) * 80);
		}
		const out = parts.join('\n\n---\n\n');
		if (!out.trim()) throw new Error('No readable content found in this EPUB.');
		onProgress(100, 'Converted');
		return { text: out, artifacts: [{ name: `${baseName(file.name)}.md`, blob: new Blob([out], { type: 'text/markdown' }), kind: 'text' }], stats: [{ label: 'Chapters', value: String(parts.length) }] };
	}
});

export const epubToHtml = defineTool({
	slug: 'epub-to-html',
	name: 'EPUB to HTML',
	category: 'ebook',
	tagline: 'Bundle all EPUB chapters into one clean HTML page.',
	description: 'Convert EPUB to a single readable HTML page in your browser. Chapters in order — free, no upload, no signup.',
	answer: "Poke's EPUB to HTML converter merges an ebook's chapters, in reading order, into a single clean, styled HTML page you can save or print — entirely in your browser. Nothing is uploaded — free.",
	keywords: ['epub to html', 'convert epub to html', 'epub html converter'],
	input: { accept: '.epub,application/epub+zip', label: 'Drop an .epub file' },
	related: ['epub-to-text', 'epub-to-markdown', 'html-to-pdf', 'epub-to-pdf'],
	faq: [{ q: 'Are images included?', a: 'The text and structure are included; embedded images are skipped for a compact single-file output.' }],
	async run({ file, onProgress }) {
		const JSZip = (await import('jszip')).default;
		const zip = await JSZip.loadAsync(await file.arrayBuffer());
		const container = await zip.file('META-INF/container.xml')?.async('string');
		let opfPath = '';
		if (container) {
			const cx = new DOMParser().parseFromString(container, 'application/xml');
			opfPath = cx.getElementsByTagName('rootfile')[0]?.getAttribute('full-path') || '';
		}
		if (!opfPath) opfPath = Object.keys(zip.files).find((n) => n.endsWith('.opf')) || '';
		const opf = opfPath ? await zip.file(opfPath)?.async('string') : null;
		if (!opf) throw new Error('Could not find the EPUB package file — is this a valid EPUB?');
		const opfDir = opfPath.includes('/') ? opfPath.slice(0, opfPath.lastIndexOf('/') + 1) : '';
		const ox = new DOMParser().parseFromString(opf, 'application/xml');
		const manifest: Record<string, string> = {};
		for (const item of [...ox.getElementsByTagName('item')]) manifest[item.getAttribute('id') || ''] = item.getAttribute('href') || '';
		const spine = [...ox.getElementsByTagName('itemref')].map((r) => manifest[r.getAttribute('idref') || '']).filter(Boolean);
		const bodies: string[] = [];
		for (let i = 0; i < spine.length; i++) {
			const path = decodeURIComponent(opfDir + spine[i]);
			const html = await zip.file(path)?.async('string');
			if (!html) continue;
			const doc = new DOMParser().parseFromString(html, 'text/html');
			doc.querySelectorAll('script,style,img,svg').forEach((n) => n.remove());
			bodies.push(`<section>${doc.body?.innerHTML || ''}</section>`);
			onProgress(15 + ((i + 1) / spine.length) * 80);
		}
		const title = ox.getElementsByTagName('dc:title')[0]?.textContent || baseName(file.name);
		const out = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${escapeHtml(title)}</title><style>body{font-family:Georgia,serif;line-height:1.7;max-width:720px;margin:0 auto;padding:2rem 1.25rem;color:#1a1a1a}section{margin-bottom:3rem}h1,h2,h3{font-family:system-ui,sans-serif;line-height:1.25}</style></head><body><h1>${escapeHtml(title)}</h1>${bodies.join('\n')}</body></html>`;
		onProgress(100, 'Converted');
		return { artifacts: [{ name: `${baseName(file.name)}.html`, blob: new Blob([out], { type: 'text/html' }), kind: 'file' }], stats: [{ label: 'Chapters', value: String(bodies.length) }, { label: 'Size', value: formatBytes(out.length) }] };
	}
});

export const epubToPdf = defineTool({
	slug: 'epub-to-pdf',
	name: 'EPUB to PDF',
	category: 'ebook',
	tagline: 'Typeset an EPUB ebook into a clean PDF.',
	description: 'Convert EPUB to PDF in your browser. Chapters become a clean, paginated PDF — free, no upload, no signup.',
	answer: "Poke's EPUB to PDF converter reads your ebook chapter by chapter and typesets it into a clean, paginated PDF entirely in your browser. Headings and paragraphs are preserved in reading order. Nothing is uploaded — free.",
	keywords: ['epub to pdf', 'convert epub to pdf', 'ebook to pdf'],
	input: { accept: '.epub,application/epub+zip', label: 'Drop an .epub file' },
	related: ['epub-to-text', 'epub-to-html', 'markdown-to-pdf', 'text-to-pdf'],
	faq: [{ q: 'Are images from the ebook included?', a: 'No — text content, headings, and reading order are typeset into the PDF; embedded images are skipped to keep the result clean and compact.' }],
	async run({ file, options, onProgress }) {
		const JSZip = (await import('jszip')).default;
		const zip = await JSZip.loadAsync(await file.arrayBuffer());
		const container = await zip.file('META-INF/container.xml')?.async('string');
		let opfPath = '';
		if (container) {
			const cx = new DOMParser().parseFromString(container, 'application/xml');
			opfPath = cx.getElementsByTagName('rootfile')[0]?.getAttribute('full-path') || '';
		}
		if (!opfPath) opfPath = Object.keys(zip.files).find((n) => n.endsWith('.opf')) || '';
		const opf = opfPath ? await zip.file(opfPath)?.async('string') : null;
		if (!opf) throw new Error('Could not find the EPUB package file — is this a valid EPUB?');
		const opfDir = opfPath.includes('/') ? opfPath.slice(0, opfPath.lastIndexOf('/') + 1) : '';
		const ox = new DOMParser().parseFromString(opf, 'application/xml');
		const manifest: Record<string, string> = {};
		for (const item of [...ox.getElementsByTagName('item')]) manifest[item.getAttribute('id') || ''] = item.getAttribute('href') || '';
		const spine = [...ox.getElementsByTagName('itemref')].map((r) => manifest[r.getAttribute('idref') || '']).filter(Boolean);
		const title = ox.getElementsByTagName('dc:title')[0]?.textContent || baseName(file.name);
		const blocks: { type: 'h1' | 'h2' | 'h3' | 'p' | 'li'; text: string }[] = [{ type: 'h1', text: title }];
		for (let i = 0; i < spine.length; i++) {
			const path = decodeURIComponent(opfDir + spine[i]);
			const html = await zip.file(path)?.async('string');
			if (!html) continue;
			const doc = new DOMParser().parseFromString(html, 'text/html');
			doc.querySelectorAll('script,style').forEach((n) => n.remove());
			const walk = (el: Element) => {
				for (const node of [...el.children]) {
					const tag = node.tagName.toLowerCase();
					const txt = (node.textContent || '').replace(/\s+/g, ' ').trim();
					if (tag === 'h1') blocks.push({ type: 'h1', text: txt });
					else if (tag === 'h2') blocks.push({ type: 'h2', text: txt });
					else if (/^h[3-6]$/.test(tag)) blocks.push({ type: 'h3', text: txt });
					else if (tag === 'p' && txt) blocks.push({ type: 'p', text: txt });
					else if (tag === 'li' && txt) blocks.push({ type: 'li', text: txt });
					else if (tag === 'div' || tag === 'section' || tag === 'article') walk(node);
				}
			};
			if (doc.body) walk(doc.body);
			onProgress(10 + ((i + 1) / spine.length) * 60);
		}
		onProgress(75, 'Typesetting PDF…');
		const { textBlocksToPdf: makePdf } = await import('$lib/tools/defs/document/index');
		const bytes = await makePdf(blocks);
		onProgress(100, 'PDF created');
		return { artifacts: [{ name: `${baseName(file.name)}.pdf`, blob: new Blob([bytes as unknown as BlobPart], { type: 'application/pdf' }), kind: 'pdf' }], stats: [{ label: 'Chapters', value: String(spine.length) }] };
	}
});

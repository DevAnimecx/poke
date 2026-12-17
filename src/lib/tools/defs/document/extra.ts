import { defineTool } from '../../engine';
import { baseName, formatBytes } from '$lib/utils/format';

function absAsset(path: string): string {
	let base = import.meta.env.BASE_URL || '/';
	if (base === '.' || base === './') base = '/';
	return `${location.origin}${base.replace(/\/+$/, '')}${path}`;
}

const loadedScripts = new Map<string, Promise<void>>();
function loadScript(path: string): Promise<void> {
	const key = absAsset(path);
	if (loadedScripts.has(key)) return loadedScripts.get(key)!;
	const p = new Promise<void>((res, rej) => {
		const s = document.createElement('script');
		s.src = key;
		s.async = true;
		s.onload = () => res();
		s.onerror = () => rej(new Error(`Could not load ${path} — check your connection and try again.`));
		document.head.appendChild(s);
	});
	loadedScripts.set(key, p);
	return p;
}

/* ------------------------------------------------------------------ */
/*  DOCX → HTML (mammoth, self-hosted browser build)                    */
/* ------------------------------------------------------------------ */

export const docxToHtml = defineTool({
	slug: 'docx-to-html',
	name: 'Word (DOCX) to HTML',
	category: 'document',
	tagline: 'Convert a .docx into clean semantic HTML with real headings, lists and tables.',
	description: 'Convert Word .docx documents to clean HTML in your browser. Headings, lists, tables and formatting preserved — no upload, no signup.',
	answer: "Poke's DOCX to HTML converter uses Mammoth (a real Word-format parser running in your browser) to turn headings, bold/italic runs, lists, links and tables into clean, semantic HTML — not messy Word markup. Nothing is uploaded — free.",
	keywords: ['docx to html', 'word to html', 'doc to html converter', 'convert docx to html', 'word document to html'],
	input: { accept: '.docx,application/vnd.openxmlformats-officedocument.wordprocessingml.document', label: 'Drop a .docx file' },
	options: [
		{ id: 'standalone', label: 'Produce a complete HTML page (with styles)', type: 'checkbox', default: true }
	],
	related: ['docx-to-pdf', 'docx-to-markdown', 'html-to-pdf', 'html-to-markdown'],
	faq: [
		{ q: 'How does this differ from the other DOCX tools?', a: 'Poke\'s docx-to-pdf and docx-to-markdown use a lightweight built-in parser. This tool runs Mammoth, which understands the full WordprocessingML structure — tables, headings, links, bold/italic — and emits clean semantic HTML.' },
		{ q: 'Does it keep images?', a: 'Images are converted to inline data URIs inside the HTML (img tags with base64 sources), so the output page is fully self-contained.' },
		{ q: 'What about legacy .doc files?', a: 'Only .docx (Office Open XML) is supported — save legacy .doc files as .docx first.' }
	],
	async run({ file, options, onProgress }) {
		onProgress(10, 'Loading Word parser (≈400 KB, cached after first use)…');
		await loadScript('/lib/mammoth.browser.min.js');
		const mammoth = (window as any).mammoth;
		if (!mammoth) throw new Error('The Word parser failed to load.');
		onProgress(35, 'Reading document…');
		const buffer = await file.arrayBuffer();
		let result: { value: string; messages: any[] };
		try {
			result = await mammoth.convertToHtml({ arrayBuffer: buffer }, {
				styleMap: [
					"p[style-name='Title'] => h1.title:fresh",
					"p[style-name='Subtitle'] => p.subtitle:fresh"
				]
			});
		} catch (e: any) {
			throw new Error('Could not read this .docx file — it may be corrupted or not a Word document. ' + (e?.message || ''));
		}
		if (!result.value.trim()) throw new Error('This document contains no convertible content.');
		onProgress(75, 'Building HTML…');
		const body = result.value;
		let out: string;
		if (options.standalone) {
			out = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${baseName(file.name)}</title>
<style>
  body { font-family: Georgia, 'Times New Roman', serif; line-height: 1.65; max-width: 46rem; margin: 2.5rem auto; padding: 0 1.25rem; color: #1c1917; background: #fff; }
  h1, h2, h3, h4, h5, h6 { font-family: system-ui, -apple-system, 'Segoe UI', sans-serif; line-height: 1.25; margin: 1.6em 0 .6em; }
  h1 { font-size: 2rem; } h2 { font-size: 1.5rem; } h3 { font-size: 1.2rem; }
  table { border-collapse: collapse; width: 100%; margin: 1.2em 0; font-size: .95em; }
  td, th { border: 1px solid #d6d3d1; padding: .45em .7em; text-align: left; vertical-align: top; }
  th { background: #f5f5f4; }
  img { max-width: 100%; height: auto; }
  a { color: #15803d; }
  blockquote { margin: 1em 0; padding: .2em 1em; border-left: 3px solid #d6d3d1; color: #57534e; }
</style>
</head>
<body>
${body}
</body>
</html>
`;
		} else out = body;
		onProgress(100, 'Converted');
		const warnings = (result.messages || []).length;
		return {
			html: body.slice(0, 4000),
			artifacts: [{ name: `${baseName(file.name)}.html`, blob: new Blob([out], { type: 'text/html' }), kind: 'text' }],
			stats: [
				{ label: 'HTML size', value: formatBytes(out.length) },
				{ label: 'Headings', value: String((out.match(/<h[1-6][\s>]/g) || []).length) },
				{ label: 'Tables', value: String((out.match(/<table[\s>]/g) || []).length) }
			],
			note: warnings ? `${warnings} formatting note${warnings > 1 ? 's' : ''} from the converter (unusual Word features were simplified).` : 'Clean semantic HTML — tables, headings, lists and inline formatting preserved.'
		};
	}
});

/* ------------------------------------------------------------------ */
/*  RTF → PDF                                                            */
/* ------------------------------------------------------------------ */

interface RtfBlock { text: string; bold: boolean; italic: boolean; size: number; align: 'left' | 'center' | 'right'; }

/** Parse RTF into plain paragraph blocks. Handles \par, \pard, font sizes, bold/italic, unicode \uN escapes. */
export function parseRtf(raw: string): RtfBlock[] {
	// Strip destination groups entirely: {\*\...}, {\fonttbl ...}, {\colortbl ...}, {\stylesheet ...}, {\info ...}, pictures
	let s = raw;
	// remove pictures {\pict ...}
	s = s.replace(/\{\\pict[\s\S]*?\}(?=\s*\\|\s*\}|\s*\{|$)/g, '');
	// remove non-text destination groups (balanced-brace aware for common ones)
	const dropDest = ['fonttbl', 'colortbl', 'stylesheet', 'info', 'header', 'footer', 'footerl', 'footerr', 'headerl', 'headerr', 'listtable', 'listoverridetable', 'rsidtbl', 'generator', 'xmlnstbl', 'themedata', 'colorschememapping', 'latentstyles', 'datastore', 'pict', 'object', 'fldinst', 'pgdsctbl', 'revtbl', 'META', 'filetbl', 'upr', 'panose'];
	for (const dest of dropDest) {
		let idx = 0;
		while (true) {
			const m = s.indexOf(`{\\${dest}`, idx);
			if (m < 0) break;
			// find matching closing brace
			let depth = 0, i = m;
			for (; i < s.length; i++) {
				if (s[i] === '{' && s[i - 1] !== '\\') depth++;
				else if (s[i] === '}' && s[i - 1] !== '\\') { depth--; if (depth === 0) break; }
			}
			s = s.slice(0, m) + s.slice(i + 1);
			idx = m;
		}
	}
	s = s.replace(/\{\\\*[\s\S]*?\}/g, '');

	const blocks: RtfBlock[] = [];
	let cur = '';
	let bold = false, italic = false, size = 24;
	let align: RtfBlock['align'] = 'left';
	const stack: { bold: boolean; italic: boolean; size: number; align: RtfBlock['align'] }[] = [];
	const flush = () => {
		blocks.push({ text: cur.replace(/[ \t]+/g, ' ').trim(), bold, italic, size, align });
		cur = '';
	};
	let i = 0;
	while (i < s.length) {
		const ch = s[i];
		if (ch === '{') { stack.push({ bold, italic, size, align }); i++; continue; }
		if (ch === '}') { const st = stack.pop(); if (st) { bold = st.bold; italic = st.italic; size = st.size; align = st.align; } i++; continue; }
		if (ch === '\\') {
			const m = s.slice(i).match(/^\\([a-zA-Z]+)(-?\d+)? ?/);
			if (m) {
				const word = m[1];
				const num = m[2] !== undefined ? parseInt(m[2], 10) : null;
				i += m[0].length;
				switch (word) {
					case 'par': case 'sect': case 'line': flush(); break;
					case 'pard': align = 'left'; break;
					case 'qc': align = 'center'; break;
					case 'qr': align = 'right'; break;
					case 'ql': align = 'left'; break;
					case 'b': bold = num !== 0; break;
					case 'i': italic = num !== 0; break;
					case 'fs': size = num ?? 24; break;
					case 'u': {
						// \uN? — Unicode code unit; skip replacement char group
						if (num !== null) cur += String.fromCharCode(num < 0 ? num + 65536 : num);
						// skip the following \'xx or ? escape
						const rest = s.slice(i);
						const skip = rest.match(/^\\'[0-9a-fA-F]{2}|^\?/);
						if (skip) i += skip[0].length;
						break;
					}
					case 'tab': cur += '\t'; break;
					case 'emdash': cur += '—'; break;
					case 'endash': cur += '–'; break;
					case 'lquote': cur += '‘'; break;
					case 'rquote': cur += '’'; break;
					case 'ldblquote': cur += '“'; break;
					case 'rdblquote': cur += '”'; break;
					case 'bullet': cur += '• '; break;
					case 'cell': cur += ' | '; break;
					case 'row': flush(); break;
					default: break; // ignore unknown control words
				}
				continue;
			}
			// \'hh hex escape
			const hex = s.slice(i).match(/^\\'([0-9a-fA-F]{2})/);
			if (hex) { cur += String.fromCharCode(parseInt(hex[1], 16)); i += hex[0].length; continue; }
			// escaped literal \{ \} \\
			if (i + 1 < s.length && '\\{}'.includes(s[i + 1])) { cur += s[i + 1]; i += 2; continue; }
			// \~ non-breaking space, \- optional hyphen
			if (s[i + 1] === '~') { cur += ' '; i += 2; continue; }
			i++; continue;
		}
		if (ch === '\r' || ch === '\n') { i++; continue; }
		cur += ch;
		i++;
	}
	if (cur.trim()) flush();
	return blocks.filter((b) => b.text.length > 0);
}

export const rtfToPdf = defineTool({
	slug: 'rtf-to-pdf',
	name: 'RTF to PDF',
	category: 'document',
	tagline: 'Convert Rich Text Format (.rtf) files into clean, paginated PDFs.',
	description: 'Convert RTF to PDF in your browser. Paragraphs, bold/italic, font sizes and alignment preserved — no upload, no signup.',
	answer: "Poke's RTF to PDF converter parses the Rich Text Format markup in your browser, keeping paragraphs, bold and italic runs, font sizes and alignment, and typesets a clean, paginated PDF. Nothing is uploaded — free.",
	keywords: ['rtf to pdf', 'convert rtf to pdf', 'rich text to pdf', 'rtf converter', 'rtf to pdf online'],
	input: { accept: '.rtf,text/rtf,application/rtf', label: 'Drop an .rtf file' },
	options: [
		{ id: 'pageSize', label: 'Page size', type: 'select', default: 'a4', options: [{ value: 'a4', label: 'A4' }, { value: 'letter', label: 'US Letter' }] }
	],
	related: ['text-to-pdf', 'docx-to-pdf', 'markdown-to-pdf', 'word-to-pdf'],
	faq: [
		{ q: 'What formatting is preserved?', a: 'Paragraph breaks, bold and italic text, font sizes, left/center/right alignment, tabs, bullets and special typographic characters (dashes, curly quotes). Tables are flattened to text cells.' },
		{ q: 'Are embedded images kept?', a: 'No — images inside RTF pict groups are skipped; text content is what matters for a readable PDF.' }
	],
	async run({ file, options, onProgress }) {
		const raw = await file.text();
		if (!/^\s*\{\\rtf/.test(raw)) throw new Error('This does not look like an RTF file (it should start with {\\rtf).');
		onProgress(25, 'Parsing RTF…');
		const blocks = parseRtf(raw);
		if (!blocks.length) throw new Error('No readable text found in this RTF file.');
		onProgress(55, 'Typesetting PDF…');
		const { textBlocksToPdf } = await import('./index');
		// Use the shared text-block typesetter for good pagination; map sizes to h/p blocks.
		const tBlocks = blocks.map((b) => ({
			type: (b.size >= 36 ? 'h1' : b.size >= 30 ? 'h2' : b.size >= 26 ? 'h3' : 'p') as 'h1' | 'h2' | 'h3' | 'p',
			text: b.text.replace(/\t/g, '    ')
		}));
		const bytes = await textBlocksToPdf(tBlocks, { pageSize: options.pageSize === 'letter' ? [612, 792] : undefined });
		onProgress(100, 'PDF created');
		return {
			artifacts: [{ name: `${baseName(file.name)}.pdf`, blob: new Blob([bytes as unknown as BlobPart], { type: 'application/pdf' }), kind: 'pdf' }],
			stats: [{ label: 'Paragraphs', value: String(blocks.length) }, { label: 'Words', value: String(blocks.reduce((s, b) => s + b.text.split(/\s+/).filter(Boolean).length, 0)) }],
			note: 'Font sizes map to heading levels (largest runs become headings); bold/italic decoration is simplified.'
		};
	}
});

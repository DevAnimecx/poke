import { defineTool } from '../../engine';
import { baseName, formatBytes } from '$lib/utils/format';

/* ------------------------------------------------------------------ */
/*  EPUB helpers                                                        */
/* ------------------------------------------------------------------ */

interface EpubData {
	title: string;
	author: string;
	chapters: { title: string; html: string; text: string }[];
	htmlFiles: { name: string; content: string }[];
	files: Record<string, Uint8Array>; // path → bytes (for repacking)
	opfPath: string;
}

async function readEpub(file: File | Blob): Promise<EpubData> {
	const JSZip = (await import('jszip')).default;
	const zip = await JSZip.loadAsync(await file.arrayBuffer());
	const files: Record<string, Uint8Array> = {};
	const names: string[] = [];
	for (const [name, entry] of Object.entries(zip.files)) {
		if ((entry as any).dir) continue;
		files[name] = await entry.async('uint8array');
		names.push(name);
	}
	const container = zip.file('META-INF/container.xml');
	const containerXml = container ? await container.async('string') : '';
	let opfPath = '';
	if (containerXml) {
		const doc = new DOMParser().parseFromString(containerXml, 'application/xml');
		opfPath = doc.getElementsByTagName('rootfile')[0]?.getAttribute('full-path') || '';
	}
	if (!opfPath) opfPath = names.find((n) => n.endsWith('.opf')) || '';
	const opfText = opfPath ? await zip.file(opfPath)?.async('string') : '';
	if (!opfText) throw new Error('Could not find the EPUB package file (.opf) — is this a valid EPUB?');
	const opfDir = opfPath.includes('/') ? opfPath.slice(0, opfPath.lastIndexOf('/') + 1) : '';
	const ox = new DOMParser().parseFromString(opfText, 'application/xml');
	const manifest: Record<string, string> = {};
	for (const item of [...ox.getElementsByTagName('item')]) manifest[item.getAttribute('id') || ''] = item.getAttribute('href') || '';
	const spine = [...ox.getElementsByTagName('itemref')].map((r) => manifest[r.getAttribute('idref') || '']).filter(Boolean);
	const title = ox.getElementsByTagName('dc:title')[0]?.textContent?.trim() || baseName(typeof file === 'object' && 'name' in file ? (file as File).name : 'book');
	const author = ox.getElementsByTagName('dc:creator')[0]?.textContent?.trim() || '';
	const chapters: { title: string; html: string; text: string }[] = [];
	const htmlFiles: { name: string; content: string }[] = [];
	for (const href of spine) {
		const path = decodeURIComponent(opfDir + href);
		const entry = zip.file(path);
		if (!entry) continue;
		const content = await entry.async('string');
		htmlFiles.push({ name: path, content });
		const doc = new DOMParser().parseFromString(content, 'text/html');
		doc.querySelectorAll('script,style').forEach((n) => n.remove());
		const h = doc.querySelector('h1,h2,h3');
		const chapterTitle = h?.textContent?.trim() || '';
		const bodyHtml = doc.body ? doc.body.innerHTML : content;
		const text = (doc.body?.textContent || '').replace(/[ \t]+/g, ' ').replace(/\n{3,}/g, '\n\n').trim();
		chapters.push({ title: chapterTitle, html: bodyHtml, text });
	}
	return { title, author, chapters, htmlFiles, files, opfPath };
}

function htmlToText(html: string): string {
	const doc = new DOMParser().parseFromString(html, 'text/html');
	doc.querySelectorAll('script,style').forEach((n) => n.remove());
	// preserve paragraph breaks
	doc.querySelectorAll('p,div,br,li,h1,h2,h3,h4,h5,h6,tr').forEach((n) => n.append('\n'));
	return (doc.body?.textContent || '').replace(/[ \t]+/g, ' ').replace(/\n{3,}/g, '\n\n').trim();
}

/* ------------------------------------------------------------------ */
/*  EPUB → MOBI (PalmDOC / MOBI 6 writer)                              */
/* ------------------------------------------------------------------ */

function ascii(s: string): number[] { return [...s].map((c) => c.charCodeAt(0) & 255); }
const utf8 = (s: string) => new TextEncoder().encode(s);

/** Compress a text record with PalmDOC LZ77 (type 2). Uses only literals + C1 back-references. */
export function palmdocCompress(input: Uint8Array): Uint8Array {
	const out: number[] = [];
	let i = 0;
	while (i < input.length) {
		const b = input[i];
		let bestLen = 0;
		let bestDist = 0;
		const maxLen = Math.min(10, input.length - i);
		const maxBack = Math.min(i, 2047);
		if (maxLen >= 3 && maxBack > 0) {
			for (let d = 1; d <= maxBack; d++) {
				let len = 0;
				while (len < maxLen && input[i - d + len] === input[i + len]) len++;
				if (len > bestLen) {
					bestLen = len;
					bestDist = d;
					if (len === maxLen) break;
				}
			}
		}
		if (bestLen >= 3) {
			const pair = 0x8000 | ((bestDist & 0x7ff) << 3) | (bestLen - 3);
			out.push((pair >> 8) & 0xff, pair & 0xff);
			i += bestLen;
		} else if (b >= 0x09 && b <= 0x7f) {
			out.push(b);
			i++;
		} else {
			out.push(1, b); // C0 escape: copy 1 literal byte
			i++;
		}
	}
	return new Uint8Array(out);
}

export interface MobiBuildInput {
	title: string;
	author?: string;
	/** Simple HTML markup: <p>, <h1>…<h6>, <b>, <i>, <br/> */
	html: string;
}

/** Minimal FLIS record (fixed 36-byte pattern recognised by Kindle tools). */
const FLIS_RECORD = new Uint8Array([
	0x46, 0x4c, 0x49, 0x53, 0x00, 0x00, 0x00, 0x08, 0x00, 0x00, 0x00, 0x41, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00,
	0x00, 0x00, 0xff, 0xff, 0xff, 0xff, 0x00, 0x01, 0x00, 0x03, 0x00, 0x00, 0x00, 0x01, 0x00, 0x00, 0x00, 0x00
]);

/** Build a MOBI 6 (PalmDOC-compressed) ebook from simple HTML text. */
export function buildMobi(input: MobiBuildInput): Uint8Array {
	const TEXT_REC = 4096;
	const textBytes = utf8(input.html);
	// --- split text into records, PalmDOC-compress each
	const rawChunks: Uint8Array[] = [];
	for (let off = 0; off < Math.max(1, textBytes.length); off += TEXT_REC) {
		rawChunks.push(textBytes.subarray(off, Math.min(textBytes.length, off + TEXT_REC)));
	}
	const compChunks = rawChunks.map((c) => palmdocCompress(c));
	const useCompression = compChunks.every((c, idx) => c.length < rawChunks[idx].length);
	const textRecords: Uint8Array[] = useCompression ? compChunks : rawChunks.map((c) => c.slice());
	const nText = textRecords.length;

	// --- EXTH entries (types per MobileRead spec)
	const exthEntries: { type: number; data: Uint8Array }[] = [];
	if (input.author) exthEntries.push({ type: 100, data: utf8(input.author) });
	exthEntries.push({ type: 503, data: utf8(input.title) }); // updated title
	exthEntries.push({ type: 524, data: new Uint8Array(ascii('en')) }); // language
	const exthRawLen = 12 + exthEntries.reduce((s, e) => s + 8 + e.data.length, 0);
	const exthLen = (exthRawLen + 3) & ~3; // padded to 4-byte boundary

	const titleBytes = utf8(input.title).slice(0, 255);
	const TITLE_OFFSET = 16 + 232 + exthLen; // record-0 relative

	// --- record 0
	const rec0Len = TITLE_OFFSET + titleBytes.length + ((4 - (titleBytes.length % 4)) % 4);
	const rec0 = new Uint8Array(rec0Len);
	const dv = new DataView(rec0.buffer);
	const w16 = (o: number, v: number) => dv.setUint16(o, v, false);
	const w32 = (o: number, v: number) => dv.setUint32(o, v >>> 0, false);

	// PalmDOC header
	w16(0x00, useCompression ? 2 : 1); // compression
	w16(0x02, 0);
	w32(0x04, textBytes.length); // uncompressed text length
	w16(0x08, nText);
	w16(0x0a, TEXT_REC);
	w32(0x0c, 0); // current reading position

	// MOBI header (starts at 0x10)
	rec0.set(ascii('MOBI'), 0x10);
	w32(0x14, 232); // header length
	w32(0x18, 2); // type: book
	w32(0x1c, 65001); // codepage UTF-8
	w32(0x20, (Math.random() * 0xffffffff) >>> 0); // unique id
	w32(0x24, 6); // file version (MOBI 6)
	for (let o = 0x28; o <= 0x4c; o += 4) w32(o, 0xffffffff); // index pointers: none
	w32(0x50, nText + 1); // first non-book record (record after text)
	w32(0x54, TITLE_OFFSET); // full title offset (record-0 relative)
	w32(0x58, titleBytes.length);
	w32(0x5c, 1033); // language (en-US)
	w32(0x60, 0); // dictionary in language
	w32(0x64, 0); // dictionary out language
	w32(0x68, 6); // min version
	w32(0x6c, nText + 1); // first resource record
	w32(0x80, 0x50); // EXTH flags: EXTH present
	w32(0xa8, 0xffffffff); // DRM offset: none
	w32(0xac, 0); // DRM count
	w32(0xb0, 0); // DRM size
	w32(0xb4, 0); // DRM flags
	w16(0xc0, 1); // first content record
	w16(0xc2, nText); // last content record
	w32(0xc8, 0xffffffff); // FCIS offset: none
	w32(0xcc, 0); // FCIS count
	w32(0xd0, nText + 1); // FLIS offset (record after text records)
	w32(0xd4, 1); // FLIS count
	w32(0xf2, 0); // trailing-entry flags: none (2 bytes at 0xf2)
	w32(0xf4, 0xffffffff); // NCX index: none

	// EXTH block at 0x10 + 232
	const exthStart = 16 + 232;
	rec0.set(ascii('EXTH'), exthStart);
	dv.setUint32(exthStart + 4, exthLen, false);
	dv.setUint32(exthStart + 8, exthEntries.length, false);
	let eo = exthStart + 12;
	for (const e of exthEntries) {
		dv.setUint32(eo, e.type, false); // EXTH record type first…
		dv.setUint32(eo + 4, 8 + e.data.length, false); // …then record length
		rec0.set(e.data, eo + 8);
		eo += 8 + e.data.length;
	}
	// title
	rec0.set(titleBytes, TITLE_OFFSET);

	// --- assemble records
	const allRecords: Uint8Array[] = [rec0, ...textRecords, FLIS_RECORD];

	// --- PDB header
	const recListStart = 78;
	const dataStart = recListStart + allRecords.length * 8 + 2;
	const total = dataStart + allRecords.reduce((s, r) => s + r.length, 0);
	const out = new Uint8Array(total);
	const odv = new DataView(out.buffer);
	const pdbName = ascii(input.title.replace(/[^\x20-\x7e]/g, '?').slice(0, 31).padEnd(32, '\0'));
	out.set(new Uint8Array(pdbName.slice(0, 32)), 0);
	const macTime = (Math.floor(Date.now() / 1000) + 2082844800) >>> 0;
	odv.setUint32(36, macTime, false); // creation date
	odv.setUint32(40, macTime, false); // modification date
	out.set(ascii('BOOK'), 60);
	out.set(ascii('MOBI'), 64);
	odv.setUint16(76, allRecords.length, false);
	let off = dataStart;
	for (let i = 0; i < allRecords.length; i++) {
		const p = recListStart + i * 8;
		odv.setUint32(p, off, false);
		off += allRecords[i].length;
	}
	let w = dataStart;
	for (const r of allRecords) {
		out.set(r, w);
		w += r.length;
	}
	return out;
}

export const epubToMobi = defineTool({
	slug: 'epub-to-mobi',
	name: 'EPUB to MOBI',
	category: 'ebook',
	tagline: 'Convert an EPUB into a Kindle-compatible MOBI file (PalmDOC) in your browser.',
	description: 'Convert EPUB to MOBI in your browser. Kindle-compatible output — no upload, no signup.',
	answer: "Poke's EPUB to MOBI converter reads your ebook chapter by chapter and writes a MOBI 6 (PalmDOC) file that Kindle devices and the Kindle desktop app can open — entirely in your browser. Text is preserved in reading order; nothing is uploaded, free.",
	keywords: ['epub to mobi', 'convert epub to mobi', 'kindle converter', 'epub to kindle', 'mobi converter'],
	input: { accept: '.epub,application/epub+zip', label: 'Drop an .epub file' },
	options: [{ id: 'author', label: 'Author (optional, overrides the book\'s metadata)', type: 'text', default: '', placeholder: 'Leave blank to use the EPUB\'s author' }],
	related: ['mobi-to-epub', 'epub-to-pdf', 'epub-to-html', 'ebook-font-change'],
	faq: [
		{ q: 'Will images and formatting be kept?', a: 'Poke converts the book\'s text chapter by chapter with simple paragraph breaks — formatting, images and tables are not carried into the MOBI. The result is a clean, reflowable text edition that reads well on Kindle.' },
		{ q: 'What Kindle generations does it work with?', a: 'MOBI 6 (PalmDOC) is supported by every Kindle device and app. Newer Kindles can also use EPUB directly; send this file via USB or Send to Kindle.' }
	],
	async run({ file, options, onProgress }) {
		onProgress(15, 'Reading EPUB…');
		const epub = await readEpub(file);
		onProgress(40, 'Building text…');
		const esc = (s: string) => s.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
		const htmlParts: string[] = [];
		htmlParts.push(`<p><b>${esc(epub.title)}</b><br/>${epub.author ? esc(epub.author) : ''}</p>`);
		for (const ch of epub.chapters) {
			if (ch.title) htmlParts.push(`<h2>${esc(ch.title)}</h2>`);
			// chapter text: split into paragraphs
			htmlParts.push(...ch.text.split(/\n{1,}/).map((l) => l.trim()).filter(Boolean).map((l) => `<p>${esc(l)}</p>`));
		}
		const html = htmlParts.join('\n') + '\n';
		onProgress(70, 'Writing MOBI…');
		const mobi = buildMobi({ title: epub.title, author: String(options.author || '') || epub.author, html });
		onProgress(100, 'Converted');
		return {
			artifacts: [{ name: `${baseName(file.name)}.mobi`, blob: new Blob([mobi as unknown as BlobPart], { type: 'application/x-mobipocket-ebook' }), kind: 'file' }],
			stats: [{ label: 'Chapters', value: String(epub.chapters.length) }, { label: 'Text', value: `${html.length.toLocaleString()} chars` }, { label: 'Size', value: formatBytes(mobi.length) }],
			note: 'MOBI 6 edition — paragraphs and chapter headings in reading order; images and CSS are not carried over.'
		};
	}
});

/* ------------------------------------------------------------------ */
/*  MOBI → EPUB (parse PalmDOC/MOBI text, repack as EPUB 3)            */
/* ------------------------------------------------------------------ */

export function parseMobiText(buf: ArrayBuffer): { title: string; text: string; records: number } {
	const dv = new DataView(buf);
	const numRecords = dv.getUint16(76, false);
	if (numRecords < 2) throw new Error('Not a MOBI/PalmDOC file (too few records).');
	const recOffset = (i: number) => dv.getUint32(78 + i * 8, false);
	// record 0: PalmDOC header at 0
	const r0 = recOffset(0);
	const compression = dv.getUint16(r0, false);
	const textLength = dv.getUint32(r0 + 4, false);
	const textRecords = dv.getUint16(r0 + 8, false);
	const recordSize = dv.getUint16(r0 + 10, false) || 4096;
	// MOBI header at r0+16: check magic
	const mobiMagic = String.fromCharCode(dv.getUint8(r0 + 16), dv.getUint8(r0 + 17), dv.getUint8(r0 + 18), dv.getUint8(r0 + 19));
	let nameOffset = -1, nameLen = 0;
	if (mobiMagic === 'MOBI') {
		// Title offset/length live at record-0-relative 0x54/0x58 (not MOBI-chunk relative).
		nameOffset = dv.getUint32(r0 + 0x54, false) + r0;
		nameLen = dv.getUint32(r0 + 0x58, false);
	} else if (mobiMagic === 'TEXt') {
		// PalmDOC plain text: name in PDB header
		nameOffset = 0; nameLen = 32;
	}
	let title = 'Untitled';
	if (nameOffset > 0 && nameLen > 0 && nameOffset + nameLen <= buf.byteLength) {
		const tb = new Uint8Array(buf, nameOffset, nameLen);
		title = new TextDecoder().decode(tb).replace(/\0/g, '').trim() || 'Untitled';
	} else {
		title = new TextDecoder().decode(new Uint8Array(buf, 0, 32)).replace(/\0/g, '').trim() || 'Untitled';
	}
	// Decompress text records
	const chunks: Uint8Array[] = [];
	const total = Math.min(textRecords, numRecords - 1);
	for (let i = 0; i < total; i++) {
		const start = recOffset(i + 1);
		// The record-offset list only holds indices 0..numRecords-1, so the next record exists
		// only when i + 2 < numRecords; otherwise the record runs to the end of the file.
		// (Using <= read padding as an offset and emptied the text for PalmDOC files whose
		// last record is the text record.)
		const end = i + 2 < numRecords ? recOffset(i + 2) : buf.byteLength;
		const rec = new Uint8Array(buf, start, Math.max(0, end - start));
		if (compression === 2) chunks.push(palmdocDecompress(rec, recordSize));
		else if (compression === 1) chunks.push(rec);
		else throw new Error(`Unsupported MOBI compression type ${compression} (HUFF/CDIC not supported in the browser build).`);
	}
	// concatenate and trim to textLength
	const joined = new Uint8Array(chunks.reduce((s, c) => s + c.length, 0));
	let w = 0;
	for (const c of chunks) { joined.set(c, w); w += c.length; }
	const rawText = joined.subarray(0, Math.min(joined.length, textLength || joined.length));
	let text = new TextDecoder('utf-8', { fatal: false }).decode(rawText);
	// Handle trailing-entries byte count (extra data flags) — approximate: strip trailing nulls/garbage
	text = text.replace(/\0+$/g, '');
	// MOBI text uses HTML-ish markup — keep it for conversion but also produce plain text with paragraph breaks
	return { title, text, records: total };
}

function palmdocDecompress(input: Uint8Array, maxLen: number): Uint8Array {
	const out: number[] = [];
	let i = 0;
	while (i < input.length && out.length < maxLen) {
		const c = input[i++];
		if (c >= 1 && c <= 8) {
			for (let k = 0; k < c && i < input.length; k++) out.push(input[i++]);
		} else if (c < 0x80) {
			out.push(c);
		} else if (c >= 0xc0) {
			out.push(0x20, c ^ 0x80);
		} else {
			if (i >= input.length) break;
			const c2 = input[i++];
			const pair = ((c << 8) | c2);
			const dist = (pair >> 3) & 0x7ff;
			const len = (pair & 7) + 3;
			if (dist === 0) break;
			for (let k = 0; k < len; k++) out.push(out[out.length - dist]);
		}
	}
	return new Uint8Array(out.slice(0, maxLen));
}

function mobiMarkupToHtml(text: string): string {
	// MOBI text often contains <p>, <br>, <b> etc. already; sanitize unknown tags.
	const cleaned = text
		.replace(/<mbp:pagebreak[^>]*>/gi, '<hr />')
		.replace(/<[^>]+>/g, (m) => (/^<\/?(p|br|b|i|u|em|strong|h[1-6]|div|span|hr|blockquote|ul|ol|li|a)\b/i.test(m) ? m : ''));
	// If there are no <p> tags at all, wrap plain-text lines as paragraphs.
	if (!/<p\b/i.test(cleaned)) {
		const sep = /\n\s*\n/.test(cleaned) ? /\n\s*\n+/ : /\n+/;
		return cleaned.split(sep).map((p) => `<p>${escapeHtmlMin(p.trim())}</p>`).join('\n');
	}
	return cleaned;
}
function escapeHtmlMin(s: string) { return s.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;'); }

async function makeEpub(opts: { title: string; author: string; chapters: { title: string; html: string }[] }): Promise<Blob> {
	const JSZip = (await import('jszip')).default;
	const zip = new JSZip();
	const uid = 'urn:uuid:' + (crypto.randomUUID ? crypto.randomUUID() : 'poke-' + Date.now());
	zip.file('mimetype', 'application/epub+zip', { compression: 'STORE' });
	zip.file('META-INF/container.xml', `<?xml version="1.0" encoding="UTF-8"?>\n<container version="1.0" xmlns="urn:oasis:names:tc:opendocument:xmlns:container"><rootfiles><rootfile full-path="OEBPS/content.opf" media-type="application/oebps-package+xml"/></rootfiles></container>`);
	const manifestItems: string[] = [];
	const spineItems: string[] = [];
	const navItems: string[] = [];
	opts.chapters.forEach((ch, i) => {
		const name = `chapter-${String(i + 1).padStart(3, '0')}.xhtml`;
		manifestItems.push(`<item id="ch${i + 1}" href="${name}" media-type="application/xhtml+xml"/>`);
		spineItems.push(`<itemref idref="ch${i + 1}"/>`);
		navItems.push(`<li><a href="${name}">${escapeXml(ch.title || `Chapter ${i + 1}`)}</a></li>`);
		const xhtml = `<?xml version="1.0" encoding="utf-8"?>\n<!DOCTYPE html>\n<html xmlns="http://www.w3.org/1999/xhtml" lang="en" xml:lang="en"><head><meta charset="utf-8"/><title>${escapeXml(ch.title || opts.title)}</title><link rel="stylesheet" type="text/css" href="style.css"/></head><body>${ch.title ? `<h1>${escapeXml(ch.title)}</h1>` : ''}${ch.html}</body></html>`;
		zip.file(`OEBPS/${name}`, xhtml);
	});
	zip.file('OEBPS/style.css', `body{font-family:Georgia,'Times New Roman',serif;line-height:1.6;margin:5% 7%;}h1{font-size:1.6em;margin:1.2em 0 .6em}p{margin:0 0 .9em}hr{border:0;border-top:1px solid #ccc;margin:2em 0}`);
	manifestItems.push(`<item id="css" href="style.css" media-type="text/css"/><item id="nav" href="nav.xhtml" media-type="application/xhtml+xml" properties="nav"/><item id="ncx" href="toc.ncx" media-type="application/x-dtbncx+xml"/>`);
	zip.file('OEBPS/nav.xhtml', `<?xml version="1.0" encoding="utf-8"?>\n<html xmlns="http://www.w3.org/1999/xhtml" xmlns:epub="http://www.idpf.org/2007/ops" lang="en"><head><meta charset="utf-8"/><title>Contents</title></head><body><nav epub:type="toc" id="toc"><h1>Contents</h1><ol>${navItems.join('')}</ol></nav></body></html>`);
	zip.file('OEBPS/toc.ncx', `<?xml version="1.0" encoding="utf-8"?>\n<ncx xmlns="http://www.daisy.org/z3986/2005/ncx/" version="2005-1"><head><meta name="dtb:uid" content="${uid}"/><meta name="dtb:depth" content="1"/><meta name="dtb:totalPageCount" content="0"/><meta name="dtb:maxPageNumber" content="0"/></head><docTitle><text>${escapeXml(opts.title)}</text></docTitle><navMap>${opts.chapters.map((c, i) => `<navPoint id="np${i + 1}" playOrder="${i + 1}"><navLabel><text>${escapeXml(c.title || `Chapter ${i + 1}`)}</text></navLabel><content src="chapter-${String(i + 1).padStart(3, '0')}.xhtml"/></navPoint>`).join('')}</navMap></ncx>`);
	zip.file('OEBPS/content.opf', `<?xml version="1.0" encoding="utf-8"?>\n<package xmlns="http://www.idpf.org/2007/opf" unique-identifier="bookid" version="3.0"><metadata xmlns:dc="http://purl.org/dc/elements/1.1/"><dc:identifier id="bookid">${uid}</dc:identifier><dc:title>${escapeXml(opts.title)}</dc:title>${opts.author ? `<dc:creator>${escapeXml(opts.author)}</dc:creator>` : ''}<dc:language>en</dc:language><meta property="dcterms:modified">${new Date().toISOString().replace(/\.\d+Z$/, 'Z')}</meta></metadata><manifest>${manifestItems.join('')}</manifest><spine toc="ncx">${spineItems.join('')}</spine></package>`);
	return await zip.generateAsync({ type: 'blob', mimeType: 'application/epub+zip' });
}
function escapeXml(s: string) { return s.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;'); }

export const mobiToEpub = defineTool({
	slug: 'mobi-to-epub',
	name: 'MOBI to EPUB',
	category: 'ebook',
	tagline: 'Convert a Kindle MOBI/PalmDOC file into a modern EPUB 3 ebook.',
	description: 'Convert MOBI to EPUB in your browser. Unpack Kindle files into an open EPUB — no upload, no signup.',
	answer: "Poke's MOBI to EPUB converter decompresses the PalmDOC text inside a MOBI file, splits it into chapters, and repacks a valid EPUB 3 ebook with a table of contents — entirely in your browser. Nothing is uploaded — free.",
	keywords: ['mobi to epub', 'convert mobi to epub', 'kindle to epub', 'mobi converter', 'palmdoc'],
	input: { accept: '.mobi,.prc,.azw,.azw3,.pdb,application/x-mobipocket-ebook', label: 'Drop a .mobi (or PalmDOC) file' },
	related: ['epub-to-mobi', 'epub-to-pdf', 'epub-to-html', 'ebook-font-change'],
	faq: [
		{ q: 'Which MOBI variants are supported?', a: 'Unencrypted MOBI 6 / PalmDOC files (compression type 1 or 2). DRM-protected Kindle books (AZW with DRM) and the newer KF8 (AZW3) container are not supported.' },
		{ q: 'How are chapters detected?', a: 'Poke splits on MOBI page-break markers and headings; if none exist the whole text becomes one chapter with a table of contents entry.' }
	],
	async run({ file, onProgress }) {
		onProgress(15, 'Reading MOBI…');
		const parsed = parseMobiText(await file.arrayBuffer());
		onProgress(45, 'Building chapters…');
		const html = mobiMarkupToHtml(parsed.text);
		// split on <hr/> pagebreaks or h1/h2 headings
		let chapters: { title: string; html: string }[] = [];
		const pageSplits = html.split(/<hr\s*\/?>/i).map((s) => s.trim()).filter(Boolean);
		if (pageSplits.length > 1) {
			chapters = pageSplits.map((s, i) => {
				const m = s.match(/<h[1-3][^>]*>(.*?)<\/h[1-3]>/i);
				return { title: (m && m[1].replace(/<[^>]+>/g, '').trim()) || `Chapter ${i + 1}`, html: s };
			});
		} else {
			const parts = html.split(/(?=<h1[^>]*>)/i).map((s) => s.trim()).filter(Boolean);
			chapters = parts.length > 1 ? parts.map((s, i) => ({ title: (s.match(/<h1[^>]*>(.*?)<\/h1>/i)?.[1] || `Chapter ${i + 1}`).replace(/<[^>]+>/g, '').trim(), html: s })) : [{ title: parsed.title, html }];
		}
		onProgress(70, 'Packing EPUB…');
		const blob = await makeEpub({ title: parsed.title, author: '', chapters });
		onProgress(100, 'Converted');
		return {
			artifacts: [{ name: `${baseName(file.name)}.epub`, blob, kind: 'file' }],
			stats: [{ label: 'Title', value: parsed.title.slice(0, 40) }, { label: 'Chapters', value: String(chapters.length) }, { label: 'Size', value: formatBytes(blob.size) }],
			note: 'Rebuilt as EPUB 3 with a navigation table of contents.'
		};
	}
});

/* ------------------------------------------------------------------ */
/*  Ebook font change (rewrites the EPUB CSS)                            */
/* ------------------------------------------------------------------ */

export const ebookFontChange = defineTool({
	slug: 'ebook-font-change',
	name: 'Change Ebook Font',
	category: 'ebook',
	tagline: 'Swap an EPUB\'s typeface for a serif, sans-serif, monospace or any font stack you choose.',
	description: 'Change the font of an EPUB ebook in your browser. Pick a family and size, download the modified EPUB — no upload, no signup.',
	answer: "Poke's Ebook Font Changer rewrites an EPUB's stylesheet to use the font family and size you pick — reader default, serif, sans-serif, monospace, dyslexia-friendly or any custom CSS stack — and repacks a valid ebook. Nothing is uploaded — free.",
	keywords: ['epub font change', 'change ebook font', 'epub font size', 'edit epub css', 'kindle font change'],
	input: { accept: '.epub,application/epub+zip', label: 'Drop an .epub file' },
	options: [
		{ id: 'font', label: 'Font family', type: 'select', default: 'georgia', options: [{ value: 'reader', label: 'Reader default (remove overrides)' }, { value: 'georgia', label: 'Serif — Georgia / Times' }, { value: 'system', label: 'Sans-serif — system UI' }, { value: 'verdana', label: 'Verdana (clear on screen)' }, { value: 'mono', label: 'Monospace' }, { value: 'custom', label: 'Custom (type below)' }] },
		{ id: 'custom', label: 'Custom font stack (if "Custom")', type: 'text', default: '', placeholder: '"Atkinson Hyperlegible", sans-serif' },
		{ id: 'size', label: 'Base font size (%)', type: 'number', default: 100, min: 70, max: 200, step: 5 },
		{ id: 'lineHeight', label: 'Line height', type: 'range', default: 1.6, min: 1.1, max: 2.2, step: 0.05 }
	],
	related: ['epub-to-pdf', 'epub-to-html', 'font-preview', 'mobi-to-epub'],
	faq: [
		{ q: 'Will the reader app ignore my change?', a: 'Many readers let the user override fonts; Poke injects its CSS at the END of every stylesheet with !important rules, which most EPUB 3 readers honour.' },
		{ q: 'Is the content changed?', a: 'No — only the CSS is appended. Text, chapters, images and metadata remain identical.' }
	],
	async run({ file, options, onProgress }) {
		const JSZip = (await import('jszip')).default;
		const zip = await JSZip.loadAsync(await file.arrayBuffer());
		onProgress(30, 'Reading styles…');
		const stack = options.font === 'reader' ? null : options.font === 'georgia' ? "Georgia, 'Times New Roman', serif" : options.font === 'system' ? "-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif" : options.font === 'verdana' ? "Verdana, Geneva, sans-serif" : options.font === 'mono' ? "ui-monospace, Consolas, 'Courier New', monospace" : String(options.custom || '').trim() || 'inherit';
		const sizePct = Math.min(200, Math.max(70, Number(options.size) || 100));
		const lh = Number(options.lineHeight) || 1.6;
		let css: string;
		if (!stack) {
			css = `body, body * { font-family: inherit !important; font-size: ${sizePct}% !important; line-height: ${lh} !important; }`;
		} else {
			css = `body { font-family: ${stack} !important; font-size: ${sizePct}% !important; line-height: ${lh} !important; }\np, li, div, blockquote { font-family: ${stack} !important; line-height: ${lh} !important; }`;
		}
		// Try to append to existing css file(s); otherwise add one and link it from content docs.
		const cssFiles = Object.keys(zip.files).filter((n) => /\.css$/i.test(n));
		if (cssFiles.length) {
			for (const f of cssFiles) {
				const prev = await zip.file(f)!.async('string');
				zip.file(f, prev + '\n\n/* Poke: font override */\n' + css + '\n');
			}
		} else {
			const xhtmls = Object.keys(zip.files).filter((n) => /\.(xhtml|html|htm)$/i.test(n));
			const dir = xhtmls[0]?.includes('/') ? xhtmls[0].slice(0, xhtmls[0].lastIndexOf('/') + 1) : '';
			zip.file(`${dir}poke-font.css`, css);
			for (const f of xhtmls) {
				const prev = await zip.file(f)!.async('string');
				const link = `<link rel="stylesheet" type="text/css" href="${dir}poke-font.css"/>`;
				const injected = prev.includes('</head>') ? prev.replace('</head>', `${link}</head>`) : prev + link;
				zip.file(f, injected);
			}
		}
		onProgress(75, 'Repacking EPUB…');
		// Ensure mimetype is stored uncompressed & first (JSZip keeps insertion order; mimetype is first in valid EPUBs)
		const blob = await zip.generateAsync({ type: 'blob', mimeType: 'application/epub+zip' });
		onProgress(100, 'Font changed');
		return {
			artifacts: [{ name: `${baseName(file.name)}-font.epub`, blob, kind: 'file' }],
			stats: [{ label: 'Font', value: options.font === 'reader' ? 'Reader default' : (stack || '').slice(0, 36) }, { label: 'Size', value: `${sizePct}%` }, { label: 'Line height', value: lh.toFixed(2) }],
			note: 'The new CSS is appended to every stylesheet with !important — open the book in your reader to see it.'
		};
	}
});

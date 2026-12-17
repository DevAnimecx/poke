/**
 * File-type detection by magic bytes (first bytes), never trusting extensions.
 * Returns a MIME type, category, and a human label.
 */

export type FileCategory = 'pdf' | 'image' | 'video' | 'audio' | 'document' | 'data' | 'archive' | 'ebook' | 'font' | 'unknown' | 'text';

export interface DetectedType {
	mime: string;
	ext: string;
	label: string;
	category: FileCategory;
	/** How confident: 'magic' (signature match) | 'heuristic' (text sniffing) | 'fallback' (extension) */
	via: 'magic' | 'heuristic' | 'fallback';
}

function ascii(b: Uint8Array, start: number, len: number): string {
	let s = '';
	for (let i = start; i < start + len && i < b.length; i++) s += String.fromCharCode(b[i]);
	return s;
}
function hex(b: Uint8Array, start: number, len: number): string {
	let s = '';
	for (let i = start; i < start + len && i < b.length; i++) s += b[i].toString(16).padStart(2, '0');
	return s;
}
function starts(b: Uint8Array, bytes: number[], offset = 0): boolean {
	if (b.length < offset + bytes.length) return false;
	for (let i = 0; i < bytes.length; i++) if (b[offset + i] !== bytes[i]) return false;
	return true;
}
const mk = (mime: string, ext: string, label: string, category: FileCategory): DetectedType => ({ mime, ext, label, category, via: 'magic' });

/** Detect from the first 16–64 bytes of a file. `head` should be at least 4100 bytes for best results. */
export function detectFromBytes(head: Uint8Array, filename?: string): DetectedType {
	const h = head;

	// ---- Documents ----
	if (starts(h, [0x25, 0x50, 0x44, 0x46])) return mk('application/pdf', 'pdf', 'PDF document', 'pdf'); // %PDF
	if (starts(h, [0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1])) {
		// OLE2 compound file: could be doc/xls/ppt/msi
		const name = (filename || '').toLowerCase();
		if (name.endsWith('.xls')) return mk('application/vnd.ms-excel', 'xls', 'Excel workbook (legacy)', 'data');
		if (name.endsWith('.ppt')) return mk('application/vnd.ms-powerpoint', 'ppt', 'PowerPoint (legacy)', 'document');
		if (name.endsWith('.msg')) return mk('application/vnd.ms-outlook', 'msg', 'Outlook message', 'document');
		return mk('application/msword', 'doc', 'Word document (legacy)', 'document');
	}
	if (starts(h, [0x50, 0x4b, 0x03, 0x04])) {
		// ZIP container: sniff the local file names in the first bytes
		const s = ascii(h, 0, Math.min(h.length, 4096));
		if (s.includes('word/document.xml')) return mk('application/vnd.openxmlformats-officedocument.wordprocessingml.document', 'docx', 'Word document', 'document');
		if (s.includes('xl/workbook.xml')) return mk('application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', 'xlsx', 'Excel workbook', 'data');
		if (s.includes('ppt/presentation.xml')) return mk('application/vnd.openxmlformats-officedocument.presentationml.presentation', 'pptx', 'PowerPoint presentation', 'document');
		if (s.includes('mimetypeapplication/epub')) return mk('application/epub+zip', 'epub', 'EPUB ebook', 'ebook');
		if (s.includes('META-INF/MANIFEST.MF')) return mk('application/java-archive', 'jar', 'JAR archive', 'archive');
		if (s.includes('AndroidManifest.xml')) return mk('application/vnd.android.package-archive', 'apk', 'Android package', 'archive');
		return mk('application/zip', 'zip', 'ZIP archive', 'archive');
	}
	if (starts(h, [0x52, 0x61, 0x72, 0x21, 0x1a, 0x07]) && (h[6] === 0x00 || h[6] === 0x01)) {
		return mk('application/vnd.rar', 'rar', 'RAR archive', 'archive');
	}
	if (starts(h, [0x37, 0x7a, 0xbc, 0xaf, 0x27, 0x1c])) return mk('application/x-7z-compressed', '7z', '7-Zip archive', 'archive');
	if (starts(h, [0x1f, 0x8b])) return mk('application/gzip', 'gz', 'Gzip archive', 'archive');
	if (starts(h, [0x42, 0x5a, 0x68])) return mk('application/x-bzip2', 'bz2', 'Bzip2 archive', 'archive');
	if (starts(h, [0xfd, 0x37, 0x7a, 0x58, 0x5a, 0x00])) return mk('application/x-xz', 'xz', 'XZ archive', 'archive');
	if (starts(h, [0x75, 0x73, 0x74, 0x61, 0x72])) return mk('application/x-tar', 'tar', 'TAR archive', 'archive');

	// ---- Images ----
	if (starts(h, [0xff, 0xd8, 0xff])) return mk('image/jpeg', 'jpg', 'JPEG image', 'image');
	if (starts(h, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) return mk('image/png', 'png', 'PNG image', 'image');
	if (ascii(h, 0, 4) === 'GIF8') return mk('image/gif', 'gif', 'GIF image', 'image');
	if (ascii(h, 0, 4) === 'RIFF' && ascii(h, 8, 4) === 'WEBP') return mk('image/webp', 'webp', 'WebP image', 'image');
	if (ascii(h, 0, 2) === 'BM') return mk('image/bmp', 'bmp', 'BMP image', 'image');
	if (starts(h, [0x00, 0x00, 0x01, 0x00])) return mk('image/x-icon', 'ico', 'Icon file', 'image');
	if (starts(h, [0x49, 0x49, 0x2a, 0x00]) || starts(h, [0x4d, 0x4d, 0x00, 0x2a])) return mk('image/tiff', 'tiff', 'TIFF image', 'image');
	// ISOBMFF (ftyp): HEIC / AVIF / MP4 / MOV
	if (ascii(h, 4, 4) === 'ftyp') {
		const brand = ascii(h, 8, 4);
		if (['heic', 'heix', 'hevc', 'hevx', 'mif1', 'msf1'].includes(brand)) return mk('image/heic', 'heic', 'HEIC image (iPhone)', 'image');
		if (brand === 'avif' || brand === 'avis') return mk('image/avif', 'avif', 'AVIF image', 'image');
		if (brand === 'qt  ') return mk('video/quicktime', 'mov', 'QuickTime video', 'video');
		if (brand.startsWith('M4A')) return mk('audio/mp4', 'm4a', 'M4A audio', 'audio');
		if (brand === 'M4V ') return mk('video/x-m4v', 'm4v', 'M4V video', 'video');
		if (brand === '3gp4' || brand === '3gp5' || brand === '3g2a') return mk('video/3gpp', '3gp', '3GP video', 'video');
		return mk('video/mp4', 'mp4', 'MP4 video', 'video');
	}

	// ---- Video ----
	if (starts(h, [0x1a, 0x45, 0xdf, 0xa3])) return mk('video/webm', 'webm', 'WebM / Matroska video', 'video');
	if (ascii(h, 0, 4) === 'RIFF' && ascii(h, 8, 4) === 'AVI ') return mk('video/x-msvideo', 'avi', 'AVI video', 'video');
	if (ascii(h, 0, 4) === 'FLV\x01' || ascii(h, 0, 3) === 'FLV') return mk('video/x-flv', 'flv', 'Flash video', 'video');
	if (starts(h, [0x30, 0x26, 0xb2, 0x75, 0x8e, 0x66, 0xcf, 0x11])) return mk('video/x-ms-wmv', 'wmv', 'WMV video', 'video');
	if (ascii(h, 0, 4) === '.RMF') return mk('application/vnd.rn-realmedia', 'rm', 'RealMedia video', 'video');
	if (ascii(h, 0, 4) === 'OggS') {
		// Ogg could be audio (vorbis/opus) or video (theora)
		const s = ascii(h, 0, Math.min(h.length, 200));
		if (s.includes('theora')) return mk('video/ogg', 'ogv', 'Ogg video', 'video');
		return mk('audio/ogg', 'ogg', 'Ogg audio', 'audio');
	}
	if (ascii(h, 0, 4) === 'RIFF' && ascii(h, 8, 4) === 'WAVE') return mk('audio/wav', 'wav', 'WAV audio', 'audio');
	if (starts(h, [0x49, 0x44, 0x33]) || starts(h, [0xff, 0xfb]) || starts(h, [0xff, 0xf3]) || starts(h, [0xff, 0xf2]) || starts(h, [0xff, 0xfa]) || starts(h, [0xff, 0xf0])) {
		return mk('audio/mpeg', 'mp3', 'MP3 audio', 'audio');
	}
	if (ascii(h, 0, 4) === 'fLaC') return mk('audio/flac', 'flac', 'FLAC audio', 'audio');
	if (starts(h, [0xff, 0xf1]) || starts(h, [0xff, 0xf9])) return mk('audio/aac', 'aac', 'AAC audio', 'audio');
	if (ascii(h, 0, 4) === 'MAC ') return mk('audio/x-ape', 'ape', 'Monkey\'s Audio', 'audio');
	if (ascii(h, 0, 4) === 'wOFF') return mk('font/woff', 'woff', 'WOFF font', 'font');
	if (ascii(h, 0, 4) === 'wOF2') return mk('font/woff2', 'woff2', 'WOFF2 font', 'font');
	if (starts(h, [0x00, 0x01, 0x00, 0x00]) || ascii(h, 0, 4) === 'true' || ascii(h, 0, 4) === 'OTTO') {
		return mk('font/ttf', 'ttf', 'TrueType/OpenType font', 'font');
	}
	if (ascii(h, 0, 4) === '%!PS') return mk('application/postscript', 'ps', 'PostScript', 'document');
	// MOBI / AZW
	if (h.length > 68 && ascii(h, 60, 8) === 'BOOKMOBI') return mk('application/x-mobipocket-ebook', 'mobi', 'MOBI ebook', 'ebook');
	if (starts(h, [0x50, 0x4b, 0x03, 0x04]) && filename?.toLowerCase().endsWith('.epub')) return mk('application/epub+zip', 'epub', 'EPUB ebook', 'ebook');

	// ---- Text-ish (heuristics on content) ----
	const sniffLen = Math.min(h.length, 512);
	let nulls = 0;
	for (let i = 0; i < sniffLen; i++) if (h[i] === 0) nulls++;
	const looksBinary = nulls > 2;
	if (!looksBinary) {
		let text = '';
		for (let i = 0; i < sniffLen; i++) text += String.fromCharCode(h[i]);
		const trimmed = text.trimStart().toLowerCase();
		if (trimmed.startsWith('<!doctype html') || trimmed.startsWith('<html')) return { mime: 'text/html', ext: 'html', label: 'HTML document', category: 'data', via: 'heuristic' };
		if (trimmed.startsWith('<?xml')) return { mime: 'application/xml', ext: 'xml', label: 'XML document', category: 'data', via: 'heuristic' };
		if (trimmed.startsWith('{') || trimmed.startsWith('[')) return { mime: 'application/json', ext: 'json', label: 'JSON data', category: 'data', via: 'heuristic' };
		if (trimmed.startsWith('---') && trimmed.includes(':')) return { mime: 'text/yaml', ext: 'yaml', label: 'YAML data', category: 'data', via: 'heuristic' };
		if (trimmed.startsWith('%svg') || (trimmed.startsWith('<svg'))) return { mime: 'image/svg+xml', ext: 'svg', label: 'SVG image', category: 'image', via: 'heuristic' };
		// RTF
		if (trimmed.startsWith('{\\rtf')) return { mime: 'application/rtf', ext: 'rtf', label: 'RTF document', category: 'document', via: 'heuristic' };
		// Markdown heading?
		if (/^#{1,3}\s+\S/m.test(text.slice(0, 200))) return { mime: 'text/markdown', ext: 'md', label: 'Markdown document', category: 'document', via: 'heuristic' };
		return { mime: 'text/plain', ext: 'txt', label: 'Plain text', category: 'text', via: 'heuristic' };
	}

	// ---- Fallback: extension (least trusted) ----
	const ext = (filename || '').split('.').pop()?.toLowerCase() || '';
	const byExt: Record<string, DetectedType> = {
		pdf: mk('application/pdf', 'pdf', 'PDF document', 'pdf'),
		png: mk('image/png', 'png', 'PNG image', 'image'),
		jpg: mk('image/jpeg', 'jpg', 'JPEG image', 'image'),
		jpeg: mk('image/jpeg', 'jpg', 'JPEG image', 'image'),
		webp: mk('image/webp', 'webp', 'WebP image', 'image'),
		zip: mk('application/zip', 'zip', 'ZIP archive', 'archive'),
		mp3: mk('audio/mpeg', 'mp3', 'MP3 audio', 'audio'),
		mp4: mk('video/mp4', 'mp4', 'MP4 video', 'video')
	};
	if (byExt[ext]) return { ...byExt[ext], via: 'fallback' };
	return { mime: 'application/octet-stream', ext: ext || 'bin', label: 'Unknown file', category: 'unknown', via: 'fallback' };
}

/** Detect from a File: reads a 4100-byte head plus (for zip-based sniffing) up to 16 KB. */
export async function detectFile(file: File): Promise<DetectedType> {
	try {
		const size = Math.min(file.size, 16384);
		const buf = await file.slice(0, size).arrayBuffer();
		return detectFromBytes(new Uint8Array(buf), file.name);
	} catch {
		return detectFromBytes(new Uint8Array(0), file.name);
	}
}

/** Map category → the preferred tool slugs to surface first after a drop. */
export const SUGGESTED_TOOLS: Record<string, string[]> = {
	pdf: ['pdf-to-jpg', 'compress-pdf', 'merge-pdf', 'split-pdf', 'pdf-to-word', 'rotate-pdf', 'watermark-pdf', 'protect-pdf'],
	image: ['compress-image', 'jpg-to-png', 'png-to-jpg', 'resize-image', 'crop-image', 'strip-exif', 'image-to-pdf', 'webp-to-jpg', 'heic-to-jpg'],
	video: ['video-to-gif', 'video-to-webm', 'video-frame-grab', 'video-compress', 'video-merge', 'video-trim'],
	audio: ['audio-to-mp3', 'wav-to-mp3', 'audio-trim', 'audio-speed', 'audio-compress'],
	document: ['docx-to-pdf', 'pdf-to-word', 'markdown-to-pdf', 'html-to-pdf', 'docx-to-markdown', 'word-count'],
	data: ['json-formatter', 'csv-to-json', 'json-to-csv', 'csv-to-markdown', 'yaml-to-json', 'xml-formatter', 'sort-lines'],
	archive: ['unzip', 'zip-files', 'zip-password', 'archive-password-remove', 'create-tar'],
	text: ['text-to-pdf', 'format-text', 'sort-lines', 'text-to-hex', 'url-encode', 'word-count', 'case-converter'],
	ebook: ['epub-to-text'],
	font: ['font-preview'],
	unknown: ['file-info', 'hash-files', 'base64-encode']
};

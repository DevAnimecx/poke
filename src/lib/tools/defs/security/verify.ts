import { defineTool } from '../../engine';
import { formatBytes } from '$lib/utils/format';
import { md5 } from './index';

async function digestHex(algo: 'MD5' | 'SHA-1' | 'SHA-256' | 'SHA-512', data: ArrayBuffer): Promise<string> {
	if (algo === 'MD5') return md5(new Uint8Array(data));
	const buf = await crypto.subtle.digest(algo, data);
	return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

/* ------------------------------------------------------------------ */
/*  Checksum verifier                                                    */
/* ------------------------------------------------------------------ */

export const checksumVerify = defineTool({
	slug: 'checksum-verify',
	name: 'Verify File Checksum',
	category: 'security',
	tagline: 'Drop a file and paste its published MD5 / SHA-1 / SHA-256 / SHA-512 — get an instant match verdict.',
	description: 'Verify a downloaded file against its published checksum in your browser. MD5, SHA-1, SHA-256, SHA-512 — no upload, no signup.',
	answer: "Poke's Checksum Verifier hashes your file locally (MD5, SHA-1, SHA-256 or SHA-512), compares the result with the checksum you paste, and tells you in plain words whether the file is intact — entirely in your browser. Nothing is uploaded — free.",
	keywords: ['verify checksum', 'checksum checker', 'verify sha256', 'md5 check online', 'file integrity check'],
	input: { label: 'Drop the file you downloaded' },
	options: [
		{ id: 'expected', label: 'Expected checksum (paste it here)', type: 'textarea', default: '', placeholder: 'e.g. 9f86d081884c7d659a2feaa0c55ad015a3bf4f1b2b0b822cd15d6c15b0f00a08', hint: 'Paste the checksum published on the download page — Poke tries every supported algorithm.' }
	],
	related: ['hash-files', 'hash-text', 'hmac-generate', 'file-info'],
	faq: [
		{ q: 'Which algorithms can it check?', a: 'MD5, SHA-1, SHA-256 and SHA-512. Poke computes all four and compares your pasted value against each, so you do not need to pick the algorithm — the length of the checksum usually tells it anyway.' },
		{ q: 'What does a mismatch mean?', a: 'The downloaded file differs from what the publisher hashed — it may be corrupted in transit, incomplete, or tampered with. Download it again before using it.' }
	],
	async run({ file, options, onProgress }) {
		const expectedRaw = String(options.expected || '').trim();
		if (!expectedRaw) throw new Error('Paste the checksum you want to verify first.');
		// normalise: lowercase hex; allow "SHA256(file) = abc…", spaces, colons, uppercase.
		const cleaned = expectedRaw.toLowerCase().replace(/^[a-z0-9-]+\([^)]*\)\s*=?\s*/i, '').replace(/[^0-9a-f]/g, '');
		if (![32, 40, 64, 128].includes(cleaned.length)) {
			throw new Error(`That does not look like a checksum — hex checksums are 32 (MD5), 40 (SHA-1), 64 (SHA-256) or 128 (SHA-512) characters; got ${cleaned.length}.`);
		}
		onProgress(20, 'Hashing file…');
		const buf = await file.arrayBuffer();
		const algo: 'MD5' | 'SHA-1' | 'SHA-256' | 'SHA-512' = cleaned.length === 32 ? 'MD5' : cleaned.length === 40 ? 'SHA-1' : cleaned.length === 64 ? 'SHA-256' : 'SHA-512';
		const actual = await digestHex(algo, buf.slice(0));
		onProgress(90, 'Comparing…');
		const match = actual === cleaned;
		const ok = `<div style="display:flex;align-items:center;gap:10px;font-weight:700;font-size:15px;color:${match ? '#15803d' : '#b91c1c'}"><span style="display:inline-grid;place-items:center;width:22px;height:22px;border-radius:50%;background:${match ? '#dcfce7' : '#fee2e2'}">${match ? '✓' : '✕'}</span>${match ? 'Checksum MATCHES — the file is intact' : 'Checksum does NOT match — do not trust this file'}</div><div style="font-family:var(--font-mono);font-size:12px;margin-top:10px;word-break:break-all"><div><b>${algo}</b> expected: ${cleaned}</div><div><b>${algo}</b> actual&nbsp;&nbsp;: ${actual}</div></div>`;
		onProgress(100, 'Verified');
		return {
			text: `${match ? 'MATCH' : 'MISMATCH'} (${algo})\nexpected: ${cleaned}\nactual:   ${actual}`,
			html: ok,
			stats: [{ label: 'File', value: `${file.name} · ${formatBytes(file.size)}` }, { label: 'Algorithm', value: algo }, { label: 'Verdict', value: match ? '✓ Match' : '✕ Mismatch' }],
			note: match ? undefined : 'Re-download the file — it may be corrupted or incomplete. If the checksum still mismatches, treat the file as untrusted.'
		};
	}
});

/* ------------------------------------------------------------------ */
/*  Steganography extractor (matches the hiding tool's algorithm)        */
/* ------------------------------------------------------------------ */

export const stegExtract = defineTool({
	slug: 'steg-extract',
	name: 'Extract Hidden Message from Image',
	category: 'security',
	tagline: 'Recover a text message hidden in a PNG with LSB steganography.',
	description: 'Extract a hidden LSB-steganography text message from a PNG image in your browser. Free, private, no upload.',
	answer: "Poke's Steganography Extractor reads the least-significant bits of a PNG image's pixels and decodes the hidden text message written by Poke's Hide Text in an Image tool (or any LSB tool using the same red/blue channel scheme). Nothing is uploaded — free.",
	keywords: ['extract hidden message', 'steganography decoder', 'lsb extract', 'hidden text in image', 'decode steganography'],
	input: { accept: 'image/png', label: 'Drop the PNG that contains the hidden message' },
	related: ['steganography', 'strip-exif', 'hash-files', 'aes-decrypt-file'],
	faq: [
		{ q: 'What if nothing is found?', a: 'The image is either not encoded with this scheme, or it was re-saved as JPEG after hiding — JPEG compression destroys the least-significant bits. Always use the original PNG.' },
		{ q: 'How does it know the message length?', a: 'The first 32 hidden bits store the message length in bytes; the rest are the message itself, written one bit per pixel into the red and blue channels.' }
	],
	async run({ file, onProgress }) {
		const { decodeImage } = await import('$lib/utils/images');
		onProgress(20, 'Reading pixels…');
		const src = await decodeImage(file, file.name);
		const w = src.width, h = src.height;
		const canvas = document.createElement('canvas');
		canvas.width = w; canvas.height = h;
		const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
		ctx.drawImage(src.source as CanvasImageSource, 0, 0);
		const data = ctx.getImageData(0, 0, w, h).data;
		onProgress(50, 'Decoding bits…');
		const bits: number[] = [];
		for (let p = 0; p < data.length; p += 4) { bits.push(data[p] & 1); bits.push(data[p + 2] & 1); }
		const lenBits = bits.slice(0, 32).join('');
		const len = parseInt(lenBits, 2);
		if (!isFinite(len) || len <= 0 || len * 8 > bits.length - 32) {
			throw new Error('No hidden message found in this image (or it was re-compressed as JPEG after hiding).');
		}
		const msgBits = bits.slice(32, 32 + len * 8);
		const bytes = new Uint8Array(len);
		for (let i = 0; i < len; i++) { let b = 0; for (let j = 0; j < 8; j++) b = (b << 1) | msgBits[i * 8 + j]; bytes[i] = b; }
		let text: string;
		try { text = new TextDecoder('utf-8', { fatal: true }).decode(bytes); }
		catch { throw new Error('Hidden data found but it is not valid UTF-8 text — it may have been written by another steganography tool.'); }
		onProgress(100, 'Message extracted');
		return {
			text,
			artifacts: [{ name: 'hidden-message.txt', blob: new Blob([text], { type: 'text/plain' }), kind: 'text' }],
			stats: [{ label: 'Hidden bytes', value: String(bytes.length) }, { label: 'Capacity used', value: `${((32 + len * 8) / bits.length * 100).toFixed(2)}%` }],
			note: 'Message recovered with Poke\'s LSB scheme (R+B channels, 32-bit length prefix).'
		};
	}
});

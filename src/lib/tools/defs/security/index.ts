import { defineTool } from '../../engine';

async function digest(algo: 'MD5' | 'SHA-1' | 'SHA-256' | 'SHA-512', data: ArrayBuffer): Promise<string> {
	if (algo === 'MD5' || algo === 'SHA-1') {
		// WebCrypto has no MD5; SHA-1 is available but not for all uses. Implement MD5 locally.
		if (algo === 'MD5') return md5(new Uint8Array(data));
	}
	const buf = await crypto.subtle.digest(algo, data);
	return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

/** Compact MD5 implementation (RFC 1321). */
export function md5(bytes: Uint8Array): string {
	const s = [7, 12, 17, 22, 7, 12, 17, 22, 7, 12, 17, 22, 7, 12, 17, 22, 5, 9, 14, 20, 5, 9, 14, 20, 5, 9, 14, 20, 5, 9, 14, 20, 4, 11, 16, 23, 4, 11, 16, 23, 4, 11, 16, 23, 4, 11, 16, 23, 6, 10, 15, 21, 6, 10, 15, 21, 6, 10, 15, 21, 6, 10, 15, 21];
	const K = new Uint32Array(64);
	for (let i = 0; i < 64; i++) K[i] = Math.floor(Math.abs(Math.sin(i + 1)) * 4294967296);
	const l = bytes.length;
	const withPad = new Uint8Array((((l + 8) >> 6) + 1) << 6);
	withPad.set(bytes);
	withPad[l] = 0x80;
	const bitLen = l * 8;
	const dv = new DataView(withPad.buffer);
	dv.setUint32(withPad.length - 8, bitLen >>> 0, true);
	dv.setUint32(withPad.length - 4, Math.floor(bitLen / 4294967296), true);
	let a0 = 0x67452301, b0 = 0xefcdab89, c0 = 0x98badcfe, d0 = 0x10325476;
	for (let chunk = 0; chunk < withPad.length; chunk += 64) {
		const M = new Uint32Array(16);
		for (let i = 0; i < 16; i++) M[i] = dv.getUint32(chunk + i * 4, true);
		let A = a0, B = b0, C = c0, D = d0;
		for (let i = 0; i < 64; i++) {
			let F: number, g: number;
			if (i < 16) { F = (B & C) | (~B & D); g = i; }
			else if (i < 32) { F = (D & B) | (~D & C); g = (5 * i + 1) % 16; }
			else if (i < 48) { F = B ^ C ^ D; g = (3 * i + 5) % 16; }
			else { F = C ^ (B | ~D); g = (7 * i) % 16; }
			const tmp = D; D = C; C = B;
			B = (B + ((A + F + K[i] + M[g]) | 0)) | 0;
			const rot = s[i];
			B = ((B << rot) | (B >>> (32 - rot)));
			A = tmp;
		}
		a0 = (a0 + A) | 0; b0 = (b0 + B) | 0; c0 = (c0 + C) | 0; d0 = (d0 + D) | 0;
	}
	const out = new Uint8Array(16);
	const odv = new DataView(out.buffer);
	odv.setUint32(0, a0, true); odv.setUint32(4, b0, true); odv.setUint32(8, c0, true); odv.setUint32(12, d0, true);
	return [...out].map((b) => b.toString(16).padStart(2, '0')).join('');
}

export const hashFiles = defineTool({
	slug: 'hash-files',
	name: 'File Hash Checker',
	category: 'security',
	tagline: 'MD5, SHA-1, SHA-256 and SHA-512 checksums for any file.',
	description: 'Compute MD5, SHA-1, SHA-256 and SHA-512 hashes of any file in your browser — verify downloads privately, no upload.',
	answer: "Poke's File Hash Checker computes MD5, SHA-1, SHA-256, and SHA-512 checksums of any file entirely in your browser. Verify a download matches its published hash without uploading the file anywhere. Free, no signup, no limits.",
	keywords: ['md5 hash', 'sha256 checksum', 'file hash generator', 'checksum calculator', 'verify sha256'],
	input: { label: 'Drop any file to hash', multiple: false },
	heavy: true,
	options: [
		{ id: 'expected', label: 'Verify against a published hash (optional)', type: 'text', default: '', placeholder: 'Paste MD5 / SHA-1 / SHA-256 / SHA-512 here', hint: 'Case-insensitive — Poke detects which algorithm it matches and tells you if the file is identical.' }
	],
	related: ['hash-text', 'hmac-generate', 'base64-encode', 'file-info'],
	faq: [
		{ q: 'Is the file uploaded to compute its hash?', a: 'No. Hashing happens locally with the Web Crypto API (and a built-in MD5 implementation). Large files never leave your device.' },
		{ q: 'Which algorithms are supported?', a: 'MD5, SHA-1, SHA-256 and SHA-512. SHA-256 is the standard choice for verifying downloads.' }
	],
	async run({ files, options, onProgress }) {
		const results: { name: string; md5: string; sha1: string; sha256: string; sha512: string; size: number }[] = [];
		const expected = String(options?.expected || '').trim().toLowerCase().replace(/\s+/g, '');
		for (let i = 0; i < files.length; i++) {
			const f = files[i];
			const buf = await f.arrayBuffer();
			onProgress(((i + 0.2) / files.length) * 100, `Hashing ${f.name}`);
			const [md5h, sha1, sha256, sha512] = await Promise.all([digest('MD5', buf.slice(0)), digest('SHA-1', buf.slice(0)), digest('SHA-256', buf.slice(0)), digest('SHA-512', buf.slice(0))]);
			results.push({ name: f.name, md5: md5h, sha1, sha256, sha512, size: f.size });
			onProgress(((i + 1) / files.length) * 100, `Hashed ${f.name}`);
		}
		// Verification: auto-detect which algorithm the pasted hash belongs to.
		let verifyLine = '';
		let verifyStat: { label: string; value: string } | null = null;
		if (expected && /^[a-f0-9]+$/.test(expected)) {
			const algo = expected.length === 32 ? 'md5' : expected.length === 40 ? 'sha1' : expected.length === 64 ? 'sha256' : expected.length === 128 ? 'sha512' : '';
			if (algo) {
				const hits = results.map((r) => ({ name: r.name, ok: (r as any)[algo] === expected }));
				const allOk = hits.every((h) => h.ok);
				verifyLine = `\n\n── Verification (${algo.toUpperCase()}) ──\n` + hits.map((h) => `${h.ok ? '✓ MATCH' : '✗ DIFFERENT'} — ${h.name}`).join('\n');
				verifyStat = { label: 'Verify', value: allOk ? `✓ matches ${algo.toUpperCase()}` : `✗ not a ${algo.toUpperCase()} match` };
			} else {
				verifyLine = '\n\nVerification skipped: expected hash length (' + expected.length + ') is not MD5/SHA-1/SHA-256/SHA-512.';
			}
		}
		const text = results.map((r) => `${r.name}\n  MD5     ${r.md5}\n  SHA-1   ${r.sha1}\n  SHA-256 ${r.sha256}\n  SHA-512 ${r.sha512}`).join('\n\n') + verifyLine;
		return {
			text,
			html: results.map((r) => `<div style="margin-bottom:16px"><div style="font-weight:600;margin-bottom:6px">${r.name}</div>${(['md5', 'sha1', 'sha256', 'sha512'] as const).map((k) => `<div style="display:flex;gap:8px;font-family:var(--font-mono);font-size:12px;padding:4px 0;word-break:break-all"><span style="min-width:70px;color:var(--muted)">${k.toUpperCase()}</span><code>${r[k]}</code></div>`).join('')}</div>`).join(''),
			stats: [...(results.length === 1 ? [{ label: 'SHA-256', value: results[0].sha256.slice(0, 24) + '…' }] : [{ label: 'Files', value: String(results.length) }]), ...(verifyStat ? [verifyStat] : [])]
		};
	}
});

export const hashText = defineTool({
	slug: 'hash-text',
	name: 'Hash Text',
	category: 'security',
	tagline: 'Generate MD5 / SHA-256 / SHA-512 of any string.',
	description: 'Generate MD5, SHA-1, SHA-256 and SHA-512 hashes of text in your browser. Free, private, no upload.',
	answer: "Poke's Text Hasher generates MD5, SHA-1, SHA-256, and SHA-512 digests of any text string entirely in your browser. Nothing is sent anywhere. Free, no signup.",
	keywords: ['hash text', 'sha256 string', 'md5 generator online', 'text checksum', 'sha512'],
	input: { mode: 'text', label: 'Type or paste text to hash', placeholder: 'hello world' },
	related: ['hash-files', 'hmac-generate', 'base64-encode', 'uuid-generator'],
	faq: [{ q: 'Which encodings are supported?', a: 'Text is hashed as UTF-8, matching what most languages and APIs do by default.' }],
	async run({ text }) {
		const bytes = new TextEncoder().encode(text);
		const buf = bytes.buffer.slice(0) as ArrayBuffer;
		const [m, s1, s256, s512] = await Promise.all([digest('MD5', buf.slice(0)), digest('SHA-1', buf.slice(0)), digest('SHA-256', buf.slice(0)), digest('SHA-512', buf.slice(0))]);
		const out = `MD5:     ${m}\nSHA-1:   ${s1}\nSHA-256: ${s256}\nSHA-512: ${s512}`;
		return { text: out, stats: [{ label: 'Input', value: `${bytes.length} bytes` }] };
	}
});

export const hmacGenerate = defineTool({
	slug: 'hmac-generate',
	name: 'HMAC Generator',
	category: 'security',
	tagline: 'HMAC-SHA256 / SHA-512 / SHA-1 signatures with a secret key.',
	description: 'Generate HMAC signatures (SHA-256, SHA-512, SHA-1) from a message and secret key in your browser. Free, private.',
	answer: "Poke's HMAC Generator computes keyed-hash message authentication codes (SHA-1, SHA-256, or SHA-512) from your message and secret key, entirely in your browser. Useful for verifying webhook signatures and API requests. Nothing is uploaded — free.",
	keywords: ['hmac generator', 'hmac sha256', 'webhook signature', 'hmac calculator'],
	input: { mode: 'text', label: 'Message to sign', placeholder: 'payload to sign' },
	options: [
		{ id: 'key', label: 'Secret key', type: 'text', default: '', placeholder: 'your secret key' },
		{ id: 'algo', label: 'Algorithm', type: 'select', default: 'SHA-256', options: [{ value: 'SHA-256', label: 'HMAC-SHA256' }, { value: 'SHA-512', label: 'HMAC-SHA512' }, { value: 'SHA-1', label: 'HMAC-SHA1' }] },
		{ id: 'encoding', label: 'Output', type: 'select', default: 'hex', options: [{ value: 'hex', label: 'Hex' }, { value: 'base64', label: 'Base64' }] }
	],
	related: ['hash-text', 'hash-files', 'jwt-decode', 'aes-encrypt'],
	faq: [{ q: 'What can HMAC be used for?', a: 'Verifying that a message or webhook came from someone who knows the shared secret key, without sending the key itself.' }],
	async run({ text, options }) {
		const key = String(options.key || '');
		if (!key) throw new Error('Enter a secret key first.');
		const enc = new TextEncoder();
		const cryptoKey = await crypto.subtle.importKey('raw', enc.encode(key), { name: 'HMAC', hash: String(options.algo) }, false, ['sign']);
		const sig = await crypto.subtle.sign('HMAC', cryptoKey, enc.encode(text));
		const bytes = new Uint8Array(sig);
		let out: string;
		if (options.encoding === 'base64') {
			let bin = ''; bytes.forEach((b) => (bin += String.fromCharCode(b)));
			out = btoa(bin);
		} else out = [...bytes].map((b) => b.toString(16).padStart(2, '0')).join('');
		return { text: out, stats: [{ label: 'Algorithm', value: `HMAC-${options.algo}` }] };
	}
});

export const aesEncrypt = defineTool({
	slug: 'aes-encrypt',
	name: 'AES Encrypt / Decrypt Text',
	category: 'security',
	tagline: 'Password-based AES-256-GCM encryption in your browser.',
	description: 'Encrypt and decrypt text with AES-256-GCM using a password, entirely in your browser. Free, private — your secret never leaves your device.',
	answer: "Poke's AES tool encrypts text with AES-256-GCM using a password you choose, entirely in your browser. It derives a key with PBKDF2 and outputs a self-contained Base64 blob you can decrypt later with the same password. Nothing is uploaded — free, no signup.",
	keywords: ['aes encrypt online', 'encrypt text with password', 'aes 256 encryption', 'decrypt aes', 'encrypt message'],
	input: { mode: 'text', label: 'Text to encrypt (or the Base64 blob to decrypt)', placeholder: 'secret message' },
	options: [
		{ id: 'mode', label: 'Mode', type: 'select', default: 'encrypt', options: [{ value: 'encrypt', label: 'Encrypt' }, { value: 'decrypt', label: 'Decrypt' }] },
		{ id: 'password', label: 'Password', type: 'text', default: '', placeholder: 'choose a strong passphrase' }
	],
	related: ['protect-pdf', 'hash-text', 'hmac-generate', 'password-generator'],
	faq: [
		{ q: 'How is the key derived?', a: 'PBKDF2 with SHA-256 and 250,000 iterations, with a random 16-byte salt per message.' },
		{ q: 'Can Poke decrypt my message later?', a: 'Only if you give it the same password — there is no escrow, no server, no recovery. The ciphertext is self-contained (salt + IV + ciphertext, Base64-encoded).' }
	],
	async run({ text, options }) {
		const password = String(options.password || '');
		if (password.length < 4) throw new Error('Enter a password of at least 4 characters.');
		const enc = new TextEncoder();
		const derive = async (salt: Uint8Array) => {
			const base = await crypto.subtle.importKey('raw', enc.encode(password), 'PBKDF2', false, ['deriveKey']);
			return crypto.subtle.deriveKey({ name: 'PBKDF2', salt: salt as unknown as BufferSource, iterations: 250000, hash: 'SHA-256' }, base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
		};
		const b64 = (bytes: Uint8Array) => { let bin = ''; bytes.forEach((b) => (bin += String.fromCharCode(b))); return btoa(bin); };
		const unb64 = (s: string) => { const bin = atob(s.trim()); const out = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i); return out; };
		if (options.mode === 'decrypt') {
			let raw: Uint8Array;
			try { raw = unb64(text.replace(/\s+/g, '')); } catch { throw new Error('This is not a valid encrypted blob (expected Base64).'); }
			if (raw.length < 16 + 12 + 16) throw new Error('Encrypted blob is too short or corrupted.');
			const salt = raw.slice(0, 16), iv = raw.slice(16, 28), data = raw.slice(28);
			const key = await derive(salt);
			try {
				const plain = await crypto.subtle.decrypt({ name: 'AES-GCM', iv }, key, data);
				return { text: new TextDecoder().decode(plain), note: 'Decrypted successfully.' };
			} catch { throw new Error('Decryption failed — wrong password or corrupted data.'); }
		}
		const salt = crypto.getRandomValues(new Uint8Array(16));
		const iv = crypto.getRandomValues(new Uint8Array(12));
		const key = await derive(salt);
		const ct = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, enc.encode(text)));
		const blob = new Uint8Array(salt.length + iv.length + ct.length);
		blob.set(salt); blob.set(iv, 16); blob.set(ct, 28);
		return { text: b64(blob), stats: [{ label: 'Algorithm', value: 'AES-256-GCM' }, { label: 'KDF', value: 'PBKDF2 · 250k' }], note: 'Send the encrypted blob and share the password separately. Decrypt with the Decrypt mode.' };
	}
});

export const passwordGenerator = defineTool({
	slug: 'password-generator',
	name: 'Password Generator',
	category: 'security',
	tagline: 'Strong random passwords and passphrases via Web Crypto.',
	description: 'Generate strong, random passwords in your browser using the Web Crypto API. Choose length and character sets. Nothing is transmitted.',
	answer: "Poke's Password Generator creates cryptographically strong random passwords using your browser's secure random generator. Choose length, symbols, numbers and capitalization — or generate a memorable passphrase. Nothing is sent anywhere, ever.",
	keywords: ['password generator', 'strong password', 'random password', 'passphrase generator', 'secure password'],
	input: { mode: 'text', optional: true, label: 'Click Generate — no input needed', placeholder: '(nothing to type — just click Generate)' },
	options: [
		{ id: 'length', label: 'Length', type: 'range', default: 20, min: 8, max: 64, step: 1 },
		{ id: 'upper', label: 'Uppercase (A-Z)', type: 'checkbox', default: true },
		{ id: 'digits', label: 'Numbers (0-9)', type: 'checkbox', default: true },
		{ id: 'symbols', label: 'Symbols (!@#$…)', type: 'checkbox', default: true },
		{ id: 'passphrase', label: 'Passphrase mode (words)', type: 'checkbox', default: false },
		{ id: 'count', label: 'How many to generate', type: 'number', default: 1, min: 1, max: 20 },
		{ id: 'noAmbiguous', label: 'Avoid look-alikes (0/O, 1/l/I)', type: 'checkbox', default: false }
	],
	related: ['uuid-generator', 'aes-encrypt', 'hash-text', 'password-strength'],
	faq: [{ q: 'Is this actually random?', a: 'Yes — it uses crypto.getRandomValues(), the same CSPRNG your browser uses for TLS. Nothing is seeded or sent anywhere.' }],
	async run({ options }) {
		const rand = (max: number) => crypto.getRandomValues(new Uint32Array(1))[0] % max;
		const count = Math.max(1, Math.min(20, Number(options.count) || 1));
		// Crack-time estimate at 10 billion offline guesses/second (a fast GPU) — honest and sobering.
		const crack = (bits: number) => {
			const secs = Math.pow(2, bits - 1) / 1e10;
			if (secs < 1) return 'instantly';
			const units: [number, string][] = [[60, 'seconds'], [60, 'minutes'], [24, 'hours'], [365, 'days'], [100, 'centuries']];
			let v = secs, label = 'seconds';
			for (const [div, name] of units) { if (v < div) { label = name; break; } v /= div; label = name; }
			return `${v >= 100 ? v.toExponential(0) : v.toFixed(v < 10 ? 1 : 0)} ${label}`;
		};
		const strength = (bits: number) => (bits >= 100 ? 'Very strong' : bits >= 75 ? 'Strong' : bits >= 55 ? 'Good' : bits >= 40 ? 'Weak' : 'Very weak');
		const lines: string[] = [];
		let lastBits = 0;
		for (let k = 0; k < count; k++) {
			if (options.passphrase) {
				const words = 'amber anchor apple arrow atlas beacon bishop blanket breeze bronze cabin candle canyon cedar cipher clover cobalt comet copper coral crimson crystal delta desert ember falcon feather flint forest fossil garden gentle glacier granite harbor hazel heron hollow indigo island jasper journey jungle kernel lantern legacy legend linen lotus lunar mango marble meadow melody mint mirror nectar noble north oasis ocean onyx opal orbit orchid otter pearl pebble pepper pine planet plum pocket prism pulse quartz quiet raven reef ridge river saffron sage sapphire shadow shell signal silver solar spark spruce star summit sunset timber topaz trail tulip valley velvet violet walnut willow winter zephyr'.split(' ');
				const n = Math.max(3, Math.min(8, Math.round((Number(options.length) || 20) / 4)));
				const picked = Array.from({ length: n }, () => words[rand(words.length)]);
				const suffix = options.digits ? String(crypto.getRandomValues(new Uint32Array(1))[0] % 100).padStart(2, '0') : '';
				lastBits = Math.round(n * Math.log2(words.length) + (suffix ? 6.6 : 0));
				lines.push(picked.join('-') + suffix);
			} else {
				let chars = 'abcdefghijklmnopqrstuvwxyz';
				if (options.upper) chars += 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
				if (options.digits) chars += '0123456789';
				if (options.symbols) chars += '!@#$%^&*()-_=+[]{};:,.?';
				if (options.noAmbiguous) chars = chars.replace(/[0O1lI|]/g, '');
				const len = Math.max(8, Math.min(64, Number(options.length) || 20));
				let out = '';
				const arr = crypto.getRandomValues(new Uint32Array(len));
				for (let i = 0; i < len; i++) out += chars[arr[i] % chars.length];
				lastBits = Math.round(len * Math.log2(chars.length));
				lines.push(out);
			}
		}
		const ent = count > 1 ? (options.passphrase ? '~' + lastBits : '~' + lastBits) : `~${lastBits}`;
		return {
			text: lines.join('\n'),
			stats: [
				{ label: 'Length', value: options.passphrase ? `${lines[0].length} chars` : String(lines[0].length) },
				{ label: 'Entropy', value: `${ent} bits` },
				{ label: 'Strength', value: strength(lastBits) },
				{ label: 'Offline crack time', value: crack(lastBits) }
			],
			note: lastBits >= 80 ? 'Very strong — good for anything.' : lastBits >= 60 ? 'Strong for most uses — add length for more safety.' : 'Consider a longer password.'
		};
	}
});

export const uuidGenerator = defineTool({
	slug: 'uuid-generator',
	name: 'UUID Generator',
	category: 'security',
	tagline: 'Generate random v4 UUIDs (bulk, one per line).',
	description: 'Generate UUID v4 values in your browser. Bulk-generate up to 1000 — free, private, no upload.',
	answer: "Poke's UUID Generator creates random version-4 UUIDs using the Web Crypto API, entirely in your browser. Generate one or up to 1,000 at once and copy them. Nothing is uploaded — free.",
	keywords: ['uuid generator', 'guid generator', 'uuid v4', 'random uuid', 'bulk uuid'],
	input: { mode: 'text', optional: true, label: 'Click Generate — no input needed', placeholder: '(nothing to type — just click Generate)' },
	options: [{ id: 'count', label: 'How many', type: 'number', default: 5, min: 1, max: 1000 }],
	related: ['password-generator', 'hash-text', 'aes-encrypt', 'random-number'],
	faq: [{ q: 'Which UUID version?', a: 'Version 4 (random), generated with crypto.randomUUID() or getRandomValues with the standard version/variant bits set.' }],
	async run({ options }) {
		const n = Math.max(1, Math.min(1000, Number(options.count) || 1));
		const out: string[] = [];
		for (let i = 0; i < n; i++) out.push(crypto.randomUUID());
		return { text: out.join('\n'), stats: [{ label: 'UUIDs', value: String(n) }, { label: 'Version', value: 'v4 (random)' }] };
	}
});

export const passwordStrength = defineTool({
	slug: 'password-strength',
	name: 'Password Strength Checker',
	category: 'security',
	tagline: 'Estimate entropy and crack time — entirely offline.',
	description: 'Check how strong a password is in your browser. See entropy, estimated crack time and weaknesses. Nothing leaves your device.',
	answer: "Poke's Password Strength Checker estimates a password's entropy and offline crack time entirely in your browser. It flags common words, sequences and short length. Your password is never transmitted — this runs offline, and you can verify it.",
	keywords: ['password strength', 'how strong is my password', 'password entropy checker'],
	input: { mode: 'text', label: 'Type the password (never leaves this tab)', placeholder: 'correct horse battery staple' },
	related: ['password-generator', 'hash-text', 'uuid-generator'],
	faq: [{ q: 'Is it safe to type my password here?', a: 'The check runs entirely in your browser with no network requests. You can disconnect, or check the network tab to verify. Even so, best practice is to test a similar password rather than your exact real one.' }],
	async run({ text }) {
		if (!text) throw new Error('Type a password to check.');
		const setSize = (text.match(/[a-z]/) ? 26 : 0) + (text.match(/[A-Z]/) ? 26 : 0) + (text.match(/[0-9]/) ? 10 : 0) + (text.match(/[^a-zA-Z0-9]/) ? 33 : 0);
		const guesses = Math.pow(Math.max(setSize, 1), text.length);
		const perSec = 1e10; // offline attack, fast GPU
		const secs = guesses / perSec;
		const fmtTime = (s: number) => s < 1 ? 'instant' : s < 60 ? `${Math.round(s)} seconds` : s < 3600 ? `${Math.round(s / 60)} minutes` : s < 86400 ? `${Math.round(s / 3600)} hours` : s < 86400 * 365 ? `${Math.round(s / 86400)} days` : s < 86400 * 365 * 1e3 ? `${Math.round(s / (86400 * 365))} years` : s < 86400 * 365 * 1e9 ? `${(s / (86400 * 365)).toExponential(1)} years` : 'practically forever';
		const entropy = Math.round(text.length * Math.log2(Math.max(setSize, 1)));
		const issues: string[] = [];
		if (text.length < 12) issues.push('shorter than 12 characters');
		if (/^[a-z]+$/.test(text)) issues.push('lowercase only');
		if (/^\d+$/.test(text)) issues.push('digits only');
		if (/(.)\1{2,}/.test(text)) issues.push('repeated characters');
		if (/1234|abcd|qwer|password|letmein|admin/i.test(text)) issues.push('common pattern or word');
		const verdict = entropy < 35 ? 'Weak' : entropy < 60 ? 'Fair' : entropy < 80 ? 'Strong' : 'Very strong';
		return { stats: [{ label: 'Verdict', value: verdict }, { label: 'Entropy', value: `~${entropy} bits` }, { label: 'Offline crack time', value: fmtTime(secs) }, { label: 'Length', value: `${text.length} chars` }], note: issues.length ? `Weaknesses: ${issues.join(', ')}.` : 'No obvious weaknesses found.' };
	}
});

import { defineTool } from '../../engine';
import { baseName, formatBytes } from '$lib/utils/format';

export const aesFileEncrypt = defineTool({
	slug: 'aes-encrypt-file',
	name: 'Encrypt a File (AES-256)',
	category: 'security',
	tagline: 'Password-encrypt any file into a self-contained .pokeaes blob.',
	description: 'Encrypt any file with AES-256-GCM and a password, in your browser. No upload — your file and password never leave your device.',
	answer: "Poke's File Encryptor locks any file with AES-256-GCM and a password you choose, entirely in your browser. The output is a self-contained encrypted blob that only the same password can open — nothing is uploaded, no key escrow, no recovery.",
	keywords: ['encrypt file', 'aes 256 file encryption', 'password protect file', 'lock file online', 'encrypt with password'],
	input: { label: 'Drop any file to encrypt' },
	options: [{ id: 'password', label: 'Password', type: 'text', default: '', placeholder: 'choose a strong password' }],
	related: ['aes-decrypt-file', 'aes-encrypt', 'protect-pdf', 'zip-password'],
	faq: [
		{ q: 'How does decryption work?', a: 'Use the "Decrypt a File" tool with the same password. The file starts with the magic "POKEAES1" header, then salt, IV, ciphertext — all local.' },
		{ q: 'What if I lose the password?', a: 'The file is unrecoverable. There is no backdoor, no server copy, no reset.' }
	],
	async run({ file, options, onProgress }) {
		const password = String(options.password || '');
		if (password.length < 4) throw new Error('Enter a password of at least 4 characters.');
		onProgress(15, 'Deriving key…');
		const enc = new TextEncoder();
		const salt = crypto.getRandomValues(new Uint8Array(16));
		const iv = crypto.getRandomValues(new Uint8Array(12));
		const base = await crypto.subtle.importKey('raw', enc.encode(password), 'PBKDF2', false, ['deriveKey']);
		const key = await crypto.subtle.deriveKey({ name: 'PBKDF2', salt, iterations: 250000, hash: 'SHA-256' }, base, { name: 'AES-GCM', length: 256 }, false, ['encrypt']);
		onProgress(40, 'Encrypting…');
		const plain = await file.arrayBuffer();
		const ct = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, plain));
		const header = enc.encode('POKEAES1');
		const out = new Uint8Array(header.length + 16 + 12 + ct.length);
		out.set(header, 0); out.set(salt, header.length); out.set(iv, header.length + 16); out.set(ct, header.length + 28);
		onProgress(100, 'Encrypted');
		return { artifacts: [{ name: `${file.name}.pokeaes`, blob: new Blob([out as BlobPart], { type: 'application/octet-stream' }), kind: 'file' }], stats: [{ label: 'Algorithm', value: 'AES-256-GCM' }, { label: 'Size', value: formatBytes(out.length) }], note: 'Decrypt with the "Decrypt a File" tool using the same password.' };
	}
});

export const aesFileDecrypt = defineTool({
	slug: 'aes-decrypt-file',
	name: 'Decrypt a File (AES-256)',
	category: 'security',
	tagline: 'Open a file encrypted by Poke\'s Encrypt tool.',
	description: 'Decrypt a .pokeaes file with its password, in your browser. No upload.',
	answer: "Poke's File Decryptor opens files encrypted by Poke's AES-256-GCM Encrypt tool, entirely in your browser. Enter the password to recover the original file bytes. Nothing is uploaded — free.",
	keywords: ['decrypt file', 'aes decrypt file', 'unlock encrypted file', 'pokeaes'],
	input: { accept: '.pokeaes', label: 'Drop a .pokeaes encrypted file' },
	options: [{ id: 'password', label: 'Password', type: 'text', default: '', placeholder: 'the password used to encrypt' }],
	related: ['aes-encrypt-file', 'aes-encrypt', 'unlock-pdf', 'archive-password-remove'],
	faq: [{ q: 'Can I decrypt files encrypted by other tools?', a: 'This tool reads the .pokeaes format produced by Poke\'s Encrypt tool. For ZIP, use "Remove ZIP Password"; for PDF, use "Unlock PDF".' }],
	async run({ file, options, onProgress }) {
		const password = String(options.password || '');
		if (!password) throw new Error('Enter the password used to encrypt this file.');
		const bytes = new Uint8Array(await file.arrayBuffer());
		const magic = new TextDecoder().decode(bytes.subarray(0, 8));
		if (magic !== 'POKEAES1') throw new Error('This is not a .pokeaes file (missing POKEAES1 header).');
		const salt = bytes.subarray(8, 24), iv = bytes.subarray(24, 36), ct = bytes.subarray(36);
		const enc = new TextEncoder();
		const base = await crypto.subtle.importKey('raw', enc.encode(password), 'PBKDF2', false, ['deriveKey']);
		const key = await crypto.subtle.deriveKey({ name: 'PBKDF2', salt, iterations: 250000, hash: 'SHA-256' }, base, { name: 'AES-GCM', length: 256 }, false, ['decrypt']);
		onProgress(50, 'Decrypting…');
		let plain: ArrayBuffer;
		try { plain = await crypto.subtle.decrypt({ name: 'AES-GCM', iv }, key, ct); }
		catch { throw new Error('Wrong password — or the encrypted file is corrupted.'); }
		onProgress(100, 'Decrypted');
		const name = file.name.replace(/\.pokeaes$/i, '') || 'decrypted-file';
		return { artifacts: [{ name, blob: new Blob([plain]), kind: 'file' }], stats: [{ label: 'Restored size', value: formatBytes(plain.byteLength) }], note: 'Password correct — original file restored.' };
	}
});

export const rsaKeygen = defineTool({
	slug: 'rsa-keygen',
	name: 'RSA Key Pair Generator',
	category: 'security',
	tagline: 'Generate 2048/4096-bit RSA keys (PEM) in your browser.',
	description: 'Generate RSA public/private key pairs locally with the Web Crypto API, exportable as PEM for use with OpenSSL, SSH-style tools and JWTs. Nothing is uploaded.',
	answer: "Poke's RSA Key Generator creates a new RSA key pair (2048 or 4096 bits) using the Web Crypto API, entirely in your browser, and exports both keys in standard PEM format. The private key never leaves your device — there is no upload and no logging. Free.",
	keywords: ['rsa key generator', 'generate rsa key pair', 'pem key generator', 'public private key generator', 'openssl keygen online'],
	input: { mode: 'text', optional: true, label: 'No input needed — just click Generate', placeholder: '' },
	options: [{ id: 'bits', label: 'Key size', type: 'select', default: '2048', options: [{ value: '2048', label: '2048-bit (standard)' }, { value: '3072', label: '3072-bit' }, { value: '4096', label: '4096-bit (strongest, slower)' }] }, { id: 'format', label: 'Private key format', type: 'select', default: 'pkcs8', options: [{ value: 'pkcs8', label: 'PKCS#8 (BEGIN PRIVATE KEY)' }, { value: 'pkcs1', label: 'PKCS#1 (BEGIN RSA PRIVATE KEY — for OpenSSL)' }] }],
	related: ['password-generator', 'aes-encrypt', 'hash-text', 'hmac-generate'],
	faq: [
		{ q: 'Is this safe for production keys?', a: 'The key is generated by your browser\'s CSPRNG and never transmitted. For high-value production keys, generating on an air-gapped machine or HSM is still best practice — but this is far safer than a server-side generator, because nothing leaves your device.' },
		{ q: 'Can I use the PEM with OpenSSL?', a: 'Yes — both PKCS#8 (unencrypted "BEGIN PRIVATE KEY") and PKCS#1 ("BEGIN RSA PRIVATE KEY") are accepted by OpenSSL, Node, and most libraries.' }
	],
	async run({ options, onProgress }) {
		const bits = parseInt(String(options.bits), 10) || 2048;
		onProgress(20, `Generating ${bits}-bit key — this can take a few seconds…`);
		const pair = await crypto.subtle.generateKey({ name: 'RSASSA-PKCS1-v1_5', modulusLength: bits, publicExponent: new Uint8Array([1, 0, 1]), hash: 'SHA-256' }, true, ['sign', 'verify']);
		onProgress(80, 'Exporting PEM…');
		const b64 = (buf: ArrayBuffer) => { let bin = ''; new Uint8Array(buf).forEach((b) => (bin += String.fromCharCode(b))); const s = btoa(bin); return s.match(/.{1,64}/g)!.join('\n'); };
		const pubDer = await crypto.subtle.exportKey('spki', pair.publicKey);
		const privPkcs8 = await crypto.subtle.exportKey('pkcs8', pair.privateKey);
		const pubPem = `-----BEGIN PUBLIC KEY-----\n${b64(pubDer)}\n-----END PUBLIC KEY-----`;
		// WebCrypto only exports PKCS#8. PKCS#1 (RSAPrivateKey, what OpenSSL `rsa` expects) is
		// exactly the OCTET STRING payload nested inside the PKCS#8 envelope, so unwrap the DER:
		// SEQUENCE { INTEGER 0, SEQUENCE { OID rsaEncryption, NULL }, OCTET STRING <pkcs1> }
		const unwrapPkcs1 = (pkcs8: ArrayBuffer): Uint8Array => {
			const d = new Uint8Array(pkcs8);
			let i = 0;
			const readLen = () => {
				let l = d[i++];
				if (l & 0x80) { let n = l & 0x7f; l = 0; while (n--) l = (l << 8) | d[i++]; }
				return l;
			};
			i++; // outer SEQUENCE tag
			readLen();
			i += 3; // INTEGER 0 (tag 02, len 01, value 00)
			i++; // AlgorithmIdentifier SEQUENCE tag
			const algLen = readLen();
			i += algLen; // rsaEncryption OID + NULL
			if (d[i++] !== 0x04) throw new Error('Unexpected PKCS#8 layout');
			const len = readLen();
			return d.slice(i, i + len);
		};
		const privDer = options.format === 'pkcs1' ? unwrapPkcs1(privPkcs8) : new Uint8Array(privPkcs8);
		const privPem = options.format === 'pkcs1'
			? `-----BEGIN RSA PRIVATE KEY-----\n${b64(privDer.buffer as ArrayBuffer)}\n-----END RSA PRIVATE KEY-----`
			: `-----BEGIN PRIVATE KEY-----\n${b64(privDer.buffer as ArrayBuffer)}\n-----END PRIVATE KEY-----`;
		const out = `# RSA ${bits}-bit key pair — generated locally by Poke. KEEP THE PRIVATE KEY SECRET.\n\n${pubPem}\n\n${privPem}\n`;
		onProgress(100, 'Key pair generated');
		return { text: out, artifacts: [{ name: `rsa-${bits}-public.pem`, blob: new Blob([pubPem + '\n'], { type: 'application/x-pem-file' }), kind: 'text' }, { name: `rsa-${bits}-private.pem`, blob: new Blob([privPem + '\n'], { type: 'application/x-pem-file' }), kind: 'text' }], stats: [{ label: 'Key size', value: `${bits}-bit` }, { label: 'Algorithm', value: 'RSASSA-PKCS1-v1_5 · SHA-256' }], note: 'The private key was generated in this tab only and exists nowhere else. Save it before closing.' };
	}
});

export const jwtDecode = defineTool({
	slug: 'jwt-decode',
	name: 'JWT Decoder',
	category: 'security',
	tagline: 'Inspect JWT header and payload claims — decoded locally.',
	description: 'Decode JSON Web Tokens in your browser. See the header, payload, expiry and claims — nothing is uploaded.',
	answer: "Poke's JWT Decoder splits a JSON Web Token into its header and payload claims and decodes them as JSON, entirely in your browser — no signature verification, no upload. It also flags whether the token is expired. Free, private.",
	keywords: ['jwt decoder', 'decode json web token', 'jwt inspector', 'jwt payload', 'jwt debugger'],
	input: { mode: 'text', label: 'Paste a JWT (three dot-separated parts)', placeholder: 'eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxMjMifQ.signature' },
	related: ['base64-encode', 'hash-text', 'hmac-generate', 'aes-encrypt'],
	faq: [{ q: 'Does this verify the signature?', a: 'No — verification needs the secret or public key, which you should never paste into a website. Poke only decodes the claims. You can verify the signature yourself using HMAC or RSA tools.' }, { q: 'Is my token sent anywhere?', a: 'No. Decoding is local Base64URL parsing in your browser.' }],
	async run({ text }) {
		const token = text.trim().replace(/^Bearer\s+/i, '');
		const parts = token.split('.');
		if (parts.length !== 3) throw new Error('A JWT has three dot-separated parts: header.payload.signature');
		const dec = (s: string) => {
			const padded = s.replaceAll('-', '+').replaceAll('_', '/') + '==='.slice((s.length + 3) % 4);
			return JSON.parse(decodeURIComponent(escape(atob(padded)))) as any;
		};
		let header: any, payload: any;
		try { header = dec(parts[0]); payload = dec(parts[1]); } catch { throw new Error('Could not decode this token — the header or payload is not valid Base64URL JSON.'); }
		const now = Math.floor(Date.now() / 1000);
		const stats: { label: string; value: string }[] = [{ label: 'Algorithm', value: String(header.alg ?? '?') }, { label: 'Type', value: String(header.typ ?? 'JWT') }];
		if (payload.exp) stats.push({ label: 'Expires', value: `${new Date(payload.exp * 1000).toLocaleString()} ${payload.exp < now ? '(EXPIRED)' : '(valid)'}` });
		if (payload.iat) stats.push({ label: 'Issued at', value: new Date(payload.iat * 1000).toLocaleString() });
		if (payload.sub) stats.push({ label: 'Subject', value: String(payload.sub) });
		return {
			text: `Header:\n${JSON.stringify(header, null, 2)}\n\nPayload:\n${JSON.stringify(payload, null, 2)}`,
			html: `<div style="display:grid;gap:12px"><div><div class="muted" style="font-size:12px;font-weight:600;margin-bottom:4px">HEADER</div><pre style="margin:0">${JSON.stringify(header, null, 2).replace(/</g, '&lt;')}</pre></div><div><div class="muted" style="font-size:12px;font-weight:600;margin-bottom:4px">PAYLOAD</div><pre style="margin:0">${JSON.stringify(payload, null, 2).replace(/</g, '&lt;')}</pre></div></div>`,
			stats,
			note: payload.exp && payload.exp < now ? '⚠ This token has expired.' : 'Decoded locally. Signature is not verified.'
		};
	}
});

export const shamirSplit = defineTool({
	slug: 'file-split-rejoin',
	name: 'Split File into Parts / Rejoin',
	category: 'utility',
	tagline: 'Split a big file into smaller chunks, or rejoin parts.',
	description: 'Split any file into smaller parts for email or upload limits — or rejoin parts — entirely in your browser. No upload.',
	answer: "Poke's File Splitter breaks a large file into equal-size parts (e.g. for email attachment limits) and can rejoin them back into the original, entirely in your browser. Nothing is uploaded — free.",
	keywords: ['split file', 'file splitter online', 'join file parts', 'split large file', 'file rejoin'],
	input: { label: 'Drop a file to split — or drop .part files to rejoin', multiple: true },
	options: [
		{ id: 'mode', label: 'Mode', type: 'select', default: 'split', options: [{ value: 'split', label: 'Split into parts' }, { value: 'join', label: 'Rejoin parts' }] },
		{ id: 'size', label: 'Part size (MB)', type: 'number', default: 10, min: 0.1, max: 2000, step: 0.1 }
	],
	related: ['zip-files', 'create-tar', 'split-pdf', 'file-renamer'],
	faq: [{ q: 'How do I rejoin later?', a: 'Drop all the .part files back here (select them together) with Mode = Rejoin. Poke sorts them by part number and stitches them back in order.' }],
	async run({ files, options, onProgress }) {
		if (options.mode === 'join') {
			const parts = [...files].filter((f) => /\.part\d+$/i.test(f.name)).sort((a, b) => parseInt(a.name.match(/\.part(\d+)$/i)![1], 10) - parseInt(b.name.match(/\.part(\d+)$/i)![1], 10));
			if (parts.length < 2) throw new Error('Select all .part files together (named like photo.jpg.part1, photo.jpg.part2…) to rejoin them.');
			const out: BlobPart[] = [];
			for (let i = 0; i < parts.length; i++) { out.push(await parts[i].arrayBuffer()); onProgress(((i + 1) / parts.length) * 95); }
			const blob = new Blob(out);
			const base = parts[0].name.replace(/\.part\d+$/i, '');
			onProgress(100, 'Rejoined');
			return { artifacts: [{ name: base, blob, kind: 'file' }], stats: [{ label: 'Parts joined', value: String(parts.length) }, { label: 'Size', value: formatBytes(blob.size) }] };
		}
		const file = files[0];
		const MIN_CHUNK = 1024;
		const chunkSize = Math.max(MIN_CHUNK, (Number(options.size) || 10) * 1024 * 1024);
		const n = Math.ceil(file.size / chunkSize);
		if (n <= 1) {
			if (file.size <= MIN_CHUNK) throw new Error(`This file (${formatBytes(file.size)}) is too small to split — each part must be at least 1 KB.`);
			throw new Error(`This file (${formatBytes(file.size)}) fits in a single part at ${options.size} MB. Lower the part size below ${formatBytes(file.size)} to split it.`);
		}
		const JSZip = (await import('jszip')).default;
		const zip = new JSZip();
		for (let i = 0; i < n; i++) {
			const slice = file.slice(i * chunkSize, Math.min(file.size, (i + 1) * chunkSize));
			zip.file(`${file.name}.part${String(i + 1).padStart(3, '0')}`, slice);
			onProgress(((i + 1) / n) * 85);
		}
		const blob = await zip.generateAsync({ type: 'blob' });
		onProgress(100, 'Split');
		return { artifacts: [{ name: `${file.name}-parts.zip`, blob, kind: 'file', note: `${n} parts × ${options.size} MB` }], stats: [{ label: 'Parts', value: String(n) }, { label: 'Part size', value: `${options.size} MB` }], note: 'Unzip to get the .part files. Rejoin them later with this same tool in Rejoin mode.' };
	}
});

export const steganography = defineTool({
	slug: 'steganography',
	name: 'Hide Text in an Image',
	category: 'security',
	tagline: 'Embed a secret message in the pixels of a PNG (LSB steganography).',
	description: 'Hide a text message inside a PNG image using LSB steganography, in your browser. Free, private, no upload.',
	answer: "Poke's Steganography tool hides a text message in the least-significant bits of a PNG image's pixels, entirely in your browser — the image looks identical, but the message is recoverable with the same tool. Nothing is uploaded — free.",
	keywords: ['steganography online', 'hide text in image', 'lsb steganography', 'secret message in picture'],
	input: { accept: 'image/png', label: 'Drop a PNG image (lossless)' },
	options: [
		{ id: 'mode', label: 'Mode', type: 'select', default: 'hide', options: [{ value: 'hide', label: 'Hide message in image' }, { value: 'extract', label: 'Extract message from image' }] },
		{ id: 'message', label: 'Message to hide', type: 'textarea', default: '' }
	],
	related: ['aes-encrypt', 'strip-exif', 'png-to-jpg', 'aes-encrypt-file'],
	faq: [
		{ q: 'How much text can I hide?', a: 'About 3 bits per pixel channel ÷ 8 → roughly one character per 3 pixels. A 1000×1000 PNG holds about 125 KB of text.' },
		{ q: 'Why PNG only?', a: 'JPEG re-compresses pixels and destroys LSB data. PNG is lossless, so the hidden bits survive. Never re-save the output as JPEG.' }
	],
	async run({ file, options, onProgress }) {
		const { decodeImage } = await import('$lib/utils/images');
		const src = await decodeImage(file, file.name);
		const w = src.width, h = src.height;
		const canvas = document.createElement('canvas');
		canvas.width = w; canvas.height = h;
		const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
		ctx.drawImage(src.source as CanvasImageSource, 0, 0);
		const img = ctx.getImageData(0, 0, w, h);
		const data = img.data;
		if (options.mode === 'extract') {
			// Read LSBs in the same order they were written: R then B for each pixel.
			const bits: number[] = [];
			for (let p = 0; p < data.length; p += 4) { bits.push(data[p] & 1); bits.push(data[p + 2] & 1); }
			const lenBits = bits.slice(0, 32).join('');
			const len = parseInt(lenBits, 2);
			if (!isFinite(len) || len <= 0 || len * 8 > bits.length - 32) throw new Error('No hidden message found in this image (or it was re-compressed as JPEG after hiding).');
			const msgBits = bits.slice(32, 32 + len * 8);
			const bytes = new Uint8Array(len);
			for (let i = 0; i < len; i++) { let b = 0; for (let j = 0; j < 8; j++) b = (b << 1) | msgBits[i * 8 + j]; bytes[i] = b; }
			const text = new TextDecoder().decode(bytes);
			onProgress(100, 'Message extracted');
			return { text, stats: [{ label: 'Hidden bytes', value: String(bytes.length) }] };
		}
		const message = String(options.message || '');
		if (!message) throw new Error('Type the message you want to hide first.');
		const msgBytes = new TextEncoder().encode(message);
		const header = msgBytes.length.toString(2).padStart(32, '0');
		const payload = [...msgBytes].map((b) => b.toString(2).padStart(8, '0')).join('');
		const bitString = header + payload;
		// Capacity: one bit per pixel-pair (use R and B only to reduce visibility) → we use every pixel's R,B channels = 2 bits per pixel
		const capacityBits = Math.floor(data.length / 4) * 2;
		if (bitString.length > capacityBits) throw new Error(`Message is too long for this image. Max ≈ ${Math.floor(capacityBits / 8)} characters at ${w}×${h}.`);
		let bi = 0;
		for (let p = 0; p < data.length && bi < bitString.length; p += 4) {
			const bit = bitString.charCodeAt(bi++) - 48;
			data[p] = (data[p] & 0xfe) | bit;
			if (bi < bitString.length) {
				const bit2 = bitString.charCodeAt(bi++) - 48;
				data[p + 2] = (data[p + 2] & 0xfe) | bit2;
			}
			if (bi % 4096 < 2) onProgress((bi / bitString.length) * 90);
		}
		ctx.putImageData(img, 0, 0);
		const blob = await new Promise<Blob>((res, rej) => canvas.toBlob((b) => (b ? res(b) : rej(new Error('PNG encode failed'))), 'image/png'));
		onProgress(100, 'Message hidden');
		return { artifacts: [{ name: `${baseName(file.name)}-secret.png`, blob, kind: 'image' }], stats: [{ label: 'Message length', value: `${message.length} chars` }, { label: 'Capacity used', value: `${Math.round((bitString.length / capacityBits) * 100)}%` }], note: 'The image looks unchanged. Extract the message with this tool in Extract mode — and never re-save as JPEG.' };
	}
});

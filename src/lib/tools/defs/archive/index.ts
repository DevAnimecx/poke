import { defineTool } from '../../engine';
import { formatBytes, baseName } from '$lib/utils/format';

async function zipjs() {
	return await import('@zip.js/zip.js');
}

export const zipFiles = defineTool({
	slug: 'zip-files',
	name: 'Create ZIP Archive',
	category: 'archive',
	tagline: 'Compress any files or folders into a .zip archive.',
	description: 'Create ZIP archives for free in your browser. Compress files and folders locally — no upload, no signup, no size caps beyond your RAM.',
	answer: "Poke's ZIP creator compresses your files and folders into a standard .zip archive entirely in your browser. Drop files, keep the folder structure, and download — nothing is uploaded. Free, no signup, no watermark.",
	keywords: ['create zip', 'zip files online', 'compress to zip', 'make zip file', 'zip maker'],
	input: { multiple: true, label: 'Drop files or folders to zip', hint: 'Folders keep their structure.' },
	options: [
		{ id: 'name', label: 'Archive name', type: 'text', default: 'archive', placeholder: 'archive' },
		{ id: 'level', label: 'Compression level', type: 'select', default: '6', options: [
			{ value: '0', label: 'Store (no compression, fastest)' }, { value: '1', label: 'Fast' }, { value: '6', label: 'Balanced (default)' }, { value: '9', label: 'Maximum (slowest)' }
		] }
	],
	related: ['zip-password', 'unzip', 'create-tar', 'extract-gzip'],
	faq: [
		{ q: 'Is there a file size limit?', a: 'No artificial limit — only your browser\'s available memory, typically up to ~2 GB. Very large archives may be slower.' },
		{ q: 'Are my files uploaded to zip them?', a: 'No. Compression happens in your browser. You can disconnect from the network first.' }
	],
	async run({ files, options, onProgress }) {
		const { BlobWriter, BlobReader, ZipWriter } = await zipjs();
		const writer = new BlobWriter('application/zip');
		const zip = new ZipWriter(writer, { level: parseInt(String(options.level), 10) || 6 });
		const used = new Set<string>();
		for (let i = 0; i < files.length; i++) {
			const f = files[i];
			let name = (f as any).webkitRelativePath || f.name;
			if (!name || used.has(name)) name = `${baseName(name || 'file')}-${i + 1}`;
			used.add(name);
			await zip.add(name, new BlobReader(f));
			onProgress(((i + 1) / files.length) * 95, `Adding ${name}`);
		}
		const tZip = performance.now();
		const blob = await zip.close();
		const ms = Math.max(1, performance.now() - tZip);
		onProgress(100, 'Zipped');
		const nm = (String(options.name || 'archive').replace(/\.zip$/i, '') || 'archive') + '.zip';
		const total = files.reduce((s, f) => s + f.size, 0);
		const ratio = total ? Math.max(0, Math.round((1 - blob.size / total) * 100)) : 0;
		return {
			artifacts: [{ name: nm, blob, kind: 'file' }],
			stats: [
				{ label: 'Files', value: String(files.length) },
				{ label: 'Original', value: formatBytes(total) },
				{ label: 'ZIP', value: formatBytes(blob.size) },
				{ label: 'Saved', value: ratio > 0 ? `${ratio}% smaller` : 'already compressed' },
				{ label: 'Time', value: ms < 1000 ? `${Math.round(ms)} ms` : `${(ms / 1000).toFixed(1)} s` }
			]
		};
	}
});

export const zipPassword = defineTool({
	slug: 'zip-password',
	name: 'Create Password-Protected ZIP',
	category: 'archive',
	tagline: 'Encrypt a ZIP archive with a password (AES-256).',
	description: 'Create a password-protected ZIP with AES encryption in your browser. No upload — your files and password never leave your device.',
	answer: "Poke's Password-Protected ZIP tool creates an encrypted .zip archive with AES-256, entirely in your browser. Your files and password never touch a server. Free, no signup — and it works with 7-Zip, WinRAR, and macOS Archive Utility.",
	keywords: ['password protect zip', 'encrypted zip', 'zip with password', 'secure zip file', 'aes zip'],
	input: { multiple: true, label: 'Drop files to encrypt into a ZIP' },
	options: [
		{ id: 'password', label: 'Password', type: 'text', default: '', placeholder: 'choose a strong password' },
		{ id: 'name', label: 'Archive name', type: 'text', default: 'secure-archive' },
		{ id: 'aes', label: 'Encryption strength', type: 'select', default: 'strong', options: [{ value: 'strong', label: 'AES-256 (recommended)' }, { value: 'standard', label: 'ZipCrypto (legacy compatibility)' }] }
	],
	related: ['zip-files', 'unzip', 'archive-password-remove', 'aes-encrypt'],
	faq: [
		{ q: 'Will the password-protected ZIP open in Windows or macOS?', a: 'Yes. AES-256 ZIPs open in 7-Zip, WinRAR, Windows 11 Explorer, macOS Archive Utility, and most Linux tools. For very old software, pick ZipCrypto.' },
		{ q: 'Is the password sent anywhere?', a: 'No. Encryption happens locally. There is no recovery if you forget it — store it safely.' }
	],
	async run({ files, options, onProgress }) {
		const password = String(options.password || '');
		if (password.length < 4) throw new Error('Enter a password of at least 4 characters.');
		const { BlobWriter, BlobReader, ZipWriter } = await zipjs();
		const writer = new BlobWriter('application/zip');
		const zip = new ZipWriter(writer, { password, encryptionStrength: options.aes === 'standard' ? 1 : 3 } as any);
		for (let i = 0; i < files.length; i++) {
			await zip.add(files[i].name, new BlobReader(files[i]));
			onProgress(((i + 1) / files.length) * 95, `Encrypting ${files[i].name}`);
		}
		const blob = await zip.close();
		onProgress(100, 'Encrypted');
		return {
			artifacts: [{ name: (String(options.name || 'secure-archive').replace(/\.zip$/i, '')) + '.zip', blob, kind: 'file' }],
			stats: [{ label: 'Files', value: String(files.length) }, { label: 'Encryption', value: options.aes === 'standard' ? 'ZipCrypto' : 'AES-256' }, { label: 'Size', value: formatBytes(blob.size) }],
			note: 'Remember the password — AES archives cannot be recovered without it.'
		};
	}
});

export const unzip = defineTool({
	slug: 'unzip',
	name: 'Extract ZIP Archive',
	category: 'archive',
	tagline: 'Unzip files, browse the contents and download them.',
	description: 'Extract ZIP files for free in your browser. Supports password-protected and AES-encrypted ZIPs. No upload, no signup.',
	answer: "Poke's ZIP Extractor opens .zip archives entirely in your browser — including AES-encrypted ones. Preview every file inside, then download individually or grab the whole contents as a zip. Nothing is uploaded — free, no signup.",
	keywords: ['unzip', 'extract zip', 'open zip file', 'unzip online', 'zip extractor'],
	input: { accept: '.zip,application/zip', label: 'Drop a .zip archive' },
	options: [{ id: 'password', label: 'Password (if encrypted)', type: 'text', default: '', placeholder: 'leave blank if not encrypted' }],
	related: ['zip-files', 'zip-password', 'extract-tar', 'extract-gzip'],
	faq: [
		{ q: 'Does it support encrypted ZIPs?', a: 'Yes — both legacy ZipCrypto and AES-encrypted archives. Enter the password and Poke decrypts locally.' },
		{ q: 'Can I extract a single file?', a: 'Yes. Poke lists every file in the archive with a download link, plus a "download all" option.' }
	],
	async run({ buffer, file, options, onProgress }) {
		const { BlobReader, BlobWriter, ZipReader } = await zipjs();
		const reader = new ZipReader(new BlobReader(file), { password: String(options.password || '') || undefined } as any);
		let entries: any[];
		try { entries = await reader.getEntries(); }
		catch (e: any) { throw new Error(/password|encrypted/i.test(e?.message || '') ? 'This ZIP is encrypted — enter the correct password.' : 'Could not read this ZIP file. It may be corrupted.'); }
		const filesOut: { name: string; blob: Blob }[] = [];
		let i = 0;
		for (const entry of entries) {
			if (entry.directory) continue;
			i++;
			try {
				const data: Blob = await entry.getData(new BlobWriter(), { password: String(options.password || '') || undefined } as any);
				filesOut.push({ name: entry.filename, blob: data });
			} catch (e: any) {
				throw new Error(`Could not decrypt "${entry.filename}" — the password may be wrong.`);
			}
			onProgress((i / Math.max(1, entries.filter((e: any) => !e.directory).length)) * 85, `Extracting ${entry.filename}`);
		}
		const totalSize = filesOut.reduce((s, f) => s + f.blob.size, 0);
		const artifacts: any[] = [];
		if (filesOut.length === 1) artifacts.push({ name: filesOut[0].name.split('/').pop() || filesOut[0].name, blob: filesOut[0].blob, kind: /\.(png|jpe?g|webp|gif|svg)$/i.test(filesOut[0].name) ? 'image' : /\.pdf$/i.test(filesOut[0].name) ? 'pdf' : 'file' });
		else {
			// Provide a re-zip of contents + individual files list via html
			const { BlobWriter, BlobReader, ZipWriter } = await zipjs();
			const w = new ZipWriter(new BlobWriter('application/zip'));
			for (const f of filesOut) await w.add(f.name, new BlobReader(f.blob));
			const zipBlob = await w.close();
			artifacts.push({ name: `${baseName(file.name)}-extracted.zip`, blob: zipBlob as Blob, kind: 'file', note: `${filesOut.length} files` });
		}
		onProgress(100, 'Extracted');
		const list = filesOut.slice(0, 200).map((f) => `<li style="display:flex;justify-content:space-between;gap:12px;padding:6px 0;border-bottom:1px solid var(--border)"><span style="word-break:break-all">${f.name.replace(/</g, '&lt;')}</span><span class="muted">${formatBytes(f.blob.size)}</span></li>`).join('');
		return {
			artifacts,
			html: `<ul style="list-style:none;padding:0;margin:0;font-size:13px">${list}</ul>${filesOut.length > 200 ? `<p class="muted">…and ${filesOut.length - 200} more</p>` : ''}`,
			stats: [{ label: 'Files', value: String(filesOut.length) }, { label: 'Extracted size', value: formatBytes(totalSize) }]
		};
	}
});

export const archivePasswordRemove = defineTool({
	slug: 'archive-password-remove',
	name: 'Remove ZIP Password',
	category: 'archive',
	tagline: 'Decrypt a ZIP you have the password for into a plain ZIP.',
	description: 'Remove the password from a ZIP archive when you know it, in your browser. No upload, no signup.',
	answer: "Poke's Remove ZIP Password tool decrypts an encrypted .zip (with the password you provide) and repackages its contents into a new, unencrypted archive — entirely in your browser. Your files never leave your device. Free, no signup.",
	keywords: ['remove zip password', 'decrypt zip', 'zip password remover', 'unprotect zip file'],
	input: { accept: '.zip,application/zip', label: 'Drop an encrypted ZIP' },
	options: [{ id: 'password', label: 'Current password', type: 'text', default: '', placeholder: 'the ZIP\'s password' }],
	related: ['unzip', 'zip-password', 'zip-files', 'unlock-pdf'],
	faq: [{ q: 'Can Poke crack a ZIP password I do not know?', a: 'No. It only removes protection when you supply the correct password — for archives you own or are authorized to open.' }],
	async run({ file, options, onProgress }) {
		const password = String(options.password || '');
		if (!password) throw new Error('Enter the ZIP\'s current password.');
		const { BlobReader, BlobWriter, ZipReader, ZipWriter } = await zipjs();
		const reader = new ZipReader(new BlobReader(file), { password });
		let entries: any[];
		try { entries = await reader.getEntries(); } catch { throw new Error('Could not open this ZIP — check the password.'); }
		const w = new ZipWriter(new BlobWriter('application/zip'));
		let n = 0;
		const plain = entries.filter((e) => !e.directory);
		for (const entry of plain) {
			let data: Blob;
			try { data = await entry.getData(new BlobWriter(), { password }); }
			catch { throw new Error(`Wrong password — could not decrypt "${entry.filename}".`); }
			await w.add(entry.filename, new BlobReader(data));
			n++;
			onProgress((n / Math.max(1, plain.length)) * 90);
		}
		const blob: Blob = await w.close();
		onProgress(100, 'Decrypted');
		return { artifacts: [{ name: `${baseName(file.name)}-unlocked.zip`, blob, kind: 'file' }], stats: [{ label: 'Files', value: String(n) }, { label: 'Encryption removed', value: 'Yes' }] };
	}
});

export const createTar = defineTool({
	slug: 'create-tar',
	name: 'Create TAR Archive',
	category: 'archive',
	tagline: 'Bundle files into an uncompressed .tar (or .tar.gz).',
	description: 'Create a TAR or TAR.GZ archive in your browser. Free, private — no upload, no signup.',
	answer: "Poke's TAR creator bundles your files into a standard .tar or compressed .tar.gz archive, entirely in your browser — a faithful implementation of the POSIX ustar format. Nothing is uploaded — free.",
	keywords: ['create tar', 'tar.gz online', 'make tar file', 'tar archive creator'],
	input: { multiple: true, label: 'Drop files to bundle into a TAR' },
	options: [
		{ id: 'name', label: 'Archive name', type: 'text', default: 'archive' },
		{ id: 'gzip', label: 'Gzip-compress the TAR (.tar.gz)', type: 'checkbox', default: true }
	],
	related: ['extract-tar', 'zip-files', 'extract-gzip', 'unzip'],
	faq: [{ q: 'What TAR format is used?', a: 'POSIX ustar — readable by GNU tar, BSD tar, and Windows 10+ built-in tar.' }],
	async run({ files, options, onProgress }) {
		const tarParts: Uint8Array[] = [];
		const enc = new TextEncoder();
		for (let idx = 0; idx < files.length; idx++) {
			const f = files[idx];
			const data = new Uint8Array(await f.arrayBuffer());
			const header = new Uint8Array(512);
			const nameBytes = enc.encode(f.name.slice(0, 100));
			header.set(nameBytes, 0);
			const writeOctal = (off: number, len: number, val: number) => { header.set(enc.encode(val.toString(8).padStart(len - 1, '0') + '\0'), off); };
			writeOctal(100, 8, 0o644);
			writeOctal(108, 8, 0);
			writeOctal(116, 8, 0);
			writeOctal(124, 12, data.length);
			writeOctal(136, 12, Math.floor(Date.now() / 1000));
			header.set(enc.encode('        '), 148); // checksum placeholder
			header[156] = 0x30; // '0' regular file
			header.set(enc.encode('ustar\0'), 257);
			header.set(enc.encode('00'), 263);
			let sum = 0;
			for (let i = 0; i < 512; i++) sum += header[i];
			header.set(enc.encode(sum.toString(8).padStart(6, '0') + '\0 '), 148);
			tarParts.push(header, data);
			const pad = (512 - (data.length % 512)) % 512;
			if (pad) tarParts.push(new Uint8Array(pad));
			onProgress(((idx + 1) / files.length) * 80);
		}
		tarParts.push(new Uint8Array(1024)); // end-of-archive
		let tarBlob: Blob = new Blob(tarParts as BlobPart[], { type: 'application/x-tar' });
		const base = String(options.name || 'archive').replace(/\.(tar|gz)$/gi, '');
		if (options.gzip) {
			const cs = new CompressionStream('gzip');
			const zipped = await new Response(tarBlob.stream().pipeThrough(cs)).blob();
			onProgress(100, 'Created');
			return { artifacts: [{ name: `${base}.tar.gz`, blob: zipped, kind: 'file' }], stats: [{ label: 'Files', value: String(files.length) }, { label: 'Size', value: formatBytes(zipped.size) }] };
		}
		onProgress(100, 'Created');
		return { artifacts: [{ name: `${base}.tar`, blob: tarBlob, kind: 'file' }], stats: [{ label: 'Files', value: String(files.length) }, { label: 'Size', value: formatBytes(tarBlob.size) }] };
	}
});

export const extractTar = defineTool({
	slug: 'extract-tar',
	name: 'Extract TAR / TAR.GZ',
	category: 'archive',
	tagline: 'Open .tar and .tar.gz archives and download the files.',
	description: 'Extract TAR and TAR.GZ archives in your browser. Free, private — no upload, no signup.',
	answer: "Poke's TAR Extractor opens .tar and .tar.gz archives entirely in your browser, lists the files inside, and lets you download them all as a zip. Nothing is uploaded — free, no signup.",
	keywords: ['extract tar', 'unzip tar.gz', 'open tar file', 'tar extractor online'],
	input: { accept: '.tar,.tgz,.gz,application/x-tar,application/gzip', label: 'Drop a .tar or .tar.gz file' },
	related: ['create-tar', 'unzip', 'extract-gzip'],
	faq: [{ q: 'Is .tar.xz or .tar.bz2 supported?', a: 'No — Poke only decompresses gzip (browsers ship a built-in gzip decoder). Convert .tar.xz to .tar.gz first with a desktop tool.' }],
	async run({ buffer, file, onProgress }) {
		let tarBytes = new Uint8Array(buffer);
		const isGz = tarBytes[0] === 0x1f && tarBytes[1] === 0x8b;
		if (isGz) {
			onProgress(10, 'Decompressing gzip…');
			tarBytes = new Uint8Array(await new Response(new Blob([tarBytes as BlobPart]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());
		}
		const entries: { name: string; data: Uint8Array }[] = [];
		let off = 0;
		const dec = new TextDecoder();
		while (off + 512 <= tarBytes.length) {
			const header = tarBytes.subarray(off, off + 512);
			if (header.every((b) => b === 0)) break;
			const name = dec.decode(header.subarray(0, 100)).replace(/\0.*$/, '');
			const sizeStr = dec.decode(header.subarray(124, 136)).replace(/\0.*$/, '').trim();
			const size = parseInt(sizeStr || '0', 8) || 0;
			const type = header[156];
			const dataStart = off + 512;
			if (type === 0 || type === 48) entries.push({ name, data: tarBytes.slice(dataStart, dataStart + size) });
			off = dataStart + size + ((512 - (size % 512)) % 512);
			onProgress(20 + (off / tarBytes.length) * 60);
		}
		if (!entries.length) throw new Error('No files found in this TAR archive.');
		const { BlobWriter, BlobReader, ZipWriter } = await zipjs();
		const w = new ZipWriter(new BlobWriter('application/zip'));
		for (const e of entries) await w.add(e.name, new BlobReader(new Blob([e.data as BlobPart])));
		const blob: Blob = await w.close();
		onProgress(100, 'Extracted');
		return { artifacts: [{ name: `${baseName(file.name).replace(/\.tar$/, '')}-extracted.zip`, blob, kind: 'file', note: `${entries.length} files` }], stats: [{ label: 'Files', value: String(entries.length) }, { label: 'Total size', value: formatBytes(entries.reduce((s, e) => s + e.data.length, 0)) }] };
	}
});

export const extractGzip = defineTool({
	slug: 'extract-gzip',
	name: 'Decompress .gz / Compress to .gz',
	category: 'archive',
	tagline: 'Gzip-compress a file, or decompress a .gz back to the original.',
	description: 'Compress files to gzip (.gz) or decompress .gz files in your browser. Free, private — no upload.',
	answer: "Poke's Gzip tool compresses any file into a .gz archive — or decompresses a .gz back to the original — entirely in your browser using the native Compression Streams API. Nothing is uploaded — free.",
	keywords: ['gzip compress', 'gz decompress', 'gunzip online', 'gzip file', 'compress gz'],
	input: { label: 'Drop a file to gzip — or a .gz file to decompress' },
	related: ['create-tar', 'extract-tar', 'zip-files', 'unzip'],
	faq: [{ q: 'How do I know whether it will compress or decompress?', a: 'Poke checks the first bytes: .gz files start with the gzip magic number (1f 8b) and are decompressed; anything else is compressed.' }],
	async run({ buffer, file, onProgress }) {
		const bytes = new Uint8Array(buffer);
		const isGz = bytes[0] === 0x1f && bytes[1] === 0x8b;
		if (isGz) {
			onProgress(30, 'Decompressing…');
			const out = await new Response(new Blob([bytes as BlobPart]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
			onProgress(100, 'Decompressed');
			const name = file.name.replace(/\.gz$/i, '') || 'decompressed';
			return { artifacts: [{ name, blob: new Blob([out]), kind: 'file' }], stats: [{ label: 'Before', value: formatBytes(file.size) }, { label: 'After', value: formatBytes(out.byteLength) }] };
		}
		onProgress(30, 'Compressing…');
		const out = await new Response(new Blob([bytes as BlobPart]).stream().pipeThrough(new CompressionStream('gzip'))).blob();
		onProgress(100, 'Compressed');
		return { artifacts: [{ name: `${file.name}.gz`, blob: out, kind: 'file' }], stats: [{ label: 'Before', value: formatBytes(file.size) }, { label: 'After', value: formatBytes(out.size) }] };
	}
});

/* ------------------------------------------------------------------ */
/*  7-Zip (7z-wasm, self-hosted)                                        */
/* ------------------------------------------------------------------ */

function absAsset(path: string): string {
	let base = import.meta.env.BASE_URL || '/';
	if (base === '.' || base === './') base = '/';
	return `${location.origin}${base.replace(/\/+$/, '')}${path}`;
}

async function load7z(): Promise<any> {
	// The 7z-wasm ES module + its .wasm live in /7z/ (copied from node_modules at build time).
	const mod: any = await import(/* @vite-ignore */ absAsset('/7z/7zz.es6.js'));
	const SevenZip = mod.default;
	// Silence its own console output so the Tools runner logs stay clean.
	const origLog = console.log, origError = console.error, origWarn = console.warn;
	console.log = () => {}; console.error = () => {}; console.warn = () => {};
	try {
		const sz = await SevenZip({ locateFile: (p: string) => (p.endsWith('.wasm') ? absAsset('/7z/7zz.wasm') : p) });
		return sz;
	} finally {
		console.log = origLog; console.error = origError; console.warn = origWarn;
	}
}

export const create7z = defineTool({
	slug: 'create-7z',
	name: 'Create 7Z Archive',
	category: 'archive',
	tagline: 'Compress files into a .7z archive — with optional AES-256 password and header encryption.',
	description: 'Create 7-Zip (.7z) archives in your browser. Highest compression ratio and optional password — no upload, no signup.',
	answer: "Poke's 7Z Creator packs your files into a genuine .7z archive using the 7-Zip engine compiled to WebAssembly, entirely in your browser — with optional AES-256 password encryption that also hides the file names. Nothing is uploaded — free.",
	keywords: ['create 7z', '7z compressor', 'make 7z file', '7zip online', '7z with password', '7z archive'],
	input: { multiple: true, label: 'Drop files to compress into a .7z archive' },
	options: [
		{ id: 'name', label: 'Archive name', type: 'text', default: 'archive' },
		{ id: 'password', label: 'Password (optional)', type: 'text', default: '', placeholder: 'Leave blank for no password' },
		{ id: 'level', label: 'Compression level', type: 'select', default: '5', options: [{ value: '1', label: 'Fastest (level 1)' }, { value: '5', label: 'Normal (level 5)' }, { value: '9', label: 'Maximum (level 9, slowest)' }] }
	],
	related: ['extract-7z', 'zip-files', 'zip-password', 'create-tar'],
	faq: [
		{ q: 'Is the password really secure?', a: 'With a password set, Poke uses 7-Zip\'s AES-256 encryption with header encryption (-mhe=on), so even file names are unreadable without the password. Use a long passphrase.' },
		{ q: 'Can any app open the result?', a: 'Yes — 7-Zip, WinRAR, macOS Archive Utility (without password header encryption), The Unarchiver, and 7-zip CLI. This is a standard .7z file.' }
	],
	async run({ files, options, onProgress }) {
		onProgress(8, 'Loading 7-Zip engine (≈1.6 MB, cached after first use)…');
		const sz = await load7z();
		const FS = sz.FS;
		// Write files to the virtual filesystem under /work
		FS.mkdir('/work');
		const names: string[] = [];
		for (let i = 0; i < files.length; i++) {
			const f = files[i];
			let name = (f as any).webkitRelativePath || f.name;
			name = name.replaceAll('\\', '/').replace(/^\/+/, '');
			if (names.includes(name)) name = `${i + 1}-${baseName(name).replace(/\.[^.]+$/, '')}.${name.split('.').pop() || 'bin'}`;
			names.push(name);
			const bytes = new Uint8Array(await f.arrayBuffer());
			const parts = name.split('/');
			let dir = '/work';
			for (let d = 0; d < parts.length - 1; d++) {
				dir += '/' + parts[d];
				try { FS.mkdir(dir); } catch {}
			}
			FS.writeFile(`${dir}/${parts[parts.length - 1]}`, bytes);
			onProgress(8 + ((i + 1) / files.length) * 35, `Staging ${f.name}`);
		}
		const archive = '/out.7z';
		const args = ['a', '-t7z', `-mx=${parseInt(String(options.level), 10) || 5}`, '-y'];
		const pw = String(options.password || '');
		if (pw) args.push(`-p${pw}`, '-mhe=on');
		args.push(archive, ...names);
		onProgress(45, 'Compressing…');
		try { sz.callMain(args); } catch (e: any) {
			const msg = String(e?.message || e);
			if (/exit/i.test(msg)) { /* emscripten throws on exit; ignore if the archive exists */ } else throw new Error('7-Zip failed: ' + msg);
		}
		const data: Uint8Array = FS.readFile(archive);
		if (!data || data.length < 32) throw new Error('7-Zip produced no output — the files may be too large for browser memory.');
		onProgress(100, 'Archive created');
		const blob = new Blob([data as unknown as BlobPart], { type: 'application/x-7z-compressed' });
		const totalIn = files.reduce((s, f) => s + f.size, 0);
		return {
			artifacts: [{ name: `${String(options.name || 'archive')}.7z`, blob, kind: 'file' }],
			stats: [{ label: 'Before', value: formatBytes(totalIn) }, { label: 'After', value: formatBytes(blob.size) }, { label: 'Files', value: String(files.length) }, { label: 'Encrypted', value: pw ? 'AES-256' : 'No' }],
			note: pw ? 'Header encryption is on (file names are hidden too). Do not lose the password — 7z cannot be recovered.' : undefined
		};
	}
});

export const extract7z = defineTool({
	slug: 'extract-7z',
	name: 'Extract 7Z Archive',
	category: 'archive',
	tagline: 'List and extract .7z files in your browser — with password support.',
	description: 'Extract 7-Zip (.7z) archives in your browser. Password-protected archives supported — no upload, no signup.',
	answer: "Poke's 7Z Extractor opens .7z archives with the real 7-Zip engine compiled to WebAssembly, lists every file inside, and lets you download the contents — individually or as a zip. Password-protected archives work too. Nothing is uploaded — free.",
	keywords: ['extract 7z', 'unzip 7z', 'open 7z file', '7z extractor online', '7z password'],
	input: { accept: '.7z,application/x-7z-compressed', label: 'Drop a .7z archive' },
	options: [{ id: 'password', label: 'Password (if encrypted)', type: 'text', default: '', placeholder: 'Leave blank if none' }],
	related: ['create-7z', 'unzip', 'extract-tar', 'archive-password-remove'],
	faq: [
		{ q: 'How do I download the files?', a: 'Poke shows the file list and offers a single zip of everything extracted (new archives are zip-format since browsers download zips natively). Single-file archives download as the file itself.' },
		{ q: 'Wrong password?', a: '7-Zip prints "Wrong password?" and Poke reports it — check the password and try again. Encrypted headers (-mhe) mean even the listing needs the password.' }
	],
	async run({ file, options, onProgress }) {
		onProgress(8, 'Loading 7-Zip engine (≈1.6 MB, cached after first use)…');
		const sz = await load7z();
		const FS = sz.FS;
		try { FS.mkdir('/in'); } catch {}
		try { FS.mkdir('/out'); } catch {}
		FS.writeFile('/in/archive.7z', new Uint8Array(await file.arrayBuffer()));
		const pw = String(options.password || '');
		const args = ['x', '/in/archive.7z', '-o/out', '-y'];
		if (pw) args.push(`-p${pw}`);
		onProgress(40, 'Extracting…');
		let log = '';
		try {
			const origLog = console.log, origError = console.error, origWarn = console.warn;
			const capture = (...a: any[]) => { log += a.map(String).join(' ') + '\n'; };
			console.log = capture; console.error = capture; console.warn = capture;
			try { sz.callMain(args); } finally { console.log = origLog; console.error = origError; console.warn = origWarn; }
		} catch (e: any) {
			const msg = String(e?.message || e);
			if (!/exit/i.test(msg)) throw new Error('7-Zip failed: ' + msg);
		}
		if (/Wrong password/i.test(log)) throw new Error('Wrong password — this archive is encrypted and the password did not match.');
		if (/Can not open encrypted archive|Enter password/i.test(log) && !pw) throw new Error('This archive is encrypted. Enter the password and try again.');
		// walk /out
		const walk = (dir: string, prefix = ''): { path: string; size: number }[] => {
			const out: { path: string; size: number }[] = [];
			for (const name of FS.readdir(dir)) {
				if (name === '.' || name === '..') continue;
				const full = `${dir}/${name}`;
				const st = FS.stat(full);
				if (FS.isDir(st.mode)) out.push(...walk(full, `${prefix}${name}/`));
				else out.push({ path: `${prefix}${name}`, size: st.size });
			}
			return out;
		};
		const entries = walk('/out').filter((e) => !e.path.endsWith('/'));
		if (!entries.length) throw new Error('No files were extracted. ' + (/Wrong password|password/i.test(log) ? 'The archive may be encrypted — supply the password.' : 'The archive may be empty or corrupted.'));
		onProgress(80, `Packing ${entries.length} files…`);
		if (entries.length === 1) {
			const e = entries[0];
			const data: Uint8Array = FS.readFile('/out/' + e.path);
			onProgress(100, 'Extracted');
			return {
				artifacts: [{ name: e.path.split('/').pop() || 'file', blob: new Blob([data as unknown as BlobPart]), kind: 'file' }],
				stats: [{ label: 'Files', value: '1' }, { label: 'Size', value: formatBytes(data.length) }]
			};
		}
		// multiple files → zip
		const { BlobWriter, BlobReader, ZipWriter } = await zipjs();
		const zip = new ZipWriter(new BlobWriter('application/zip'));
		for (const e of entries) {
			const data: Uint8Array = FS.readFile('/out/' + e.path);
			await zip.add(e.path, new BlobReader(new Blob([data as unknown as BlobPart])));
		}
		const zipBlob = await zip.close();
		onProgress(100, 'Extracted');
		const list = entries.slice(0, 50).map((e) => e.path).join('\n') + (entries.length > 50 ? `\n…and ${entries.length - 50} more` : '');
		return {
			text: list,
			artifacts: [{ name: `${baseName(file.name)}-extracted.zip`, blob: zipBlob, kind: 'file', note: `${entries.length} files` }],
			stats: [{ label: 'Files', value: String(entries.length) }, { label: 'Total', value: formatBytes(entries.reduce((s, e) => s + e.size, 0)) }]
		};
	}
});

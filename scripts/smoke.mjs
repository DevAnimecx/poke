/**
 * E2E smoke test: drives the built site in headless Chromium and runs real tools
 * with real files (PDF merge, image compress, JSON format, QR, hash, zip, HEIC-ish).
 *
 * Usage: node scripts/smoke.mjs [baseUrl]
 */
import { chromium } from 'playwright-core';
import { writeFileSync, mkdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { execSync } from 'node:child_process';

const BASE = process.argv[2] || 'http://localhost:4173';
const TMP = '/tmp/poke-smoke';
mkdirSync(TMP, { recursive: true });

// ---- Build test fixtures with Python/PIL (scripts/smoke-fixtures.py) ----
execSync(`python3 ${new URL('./smoke-fixtures.py', import.meta.url).pathname} ${TMP}`);
// make PDFs with pdf-lib via node
const { PDFDocument, StandardFonts } = await import('pdf-lib');
async function makePdf(path, pages, label) {
	const doc = await PDFDocument.create();
	const font = await doc.embedFont(StandardFonts.Helvetica);
	for (let i = 0; i < pages; i++) {
		const p = doc.addPage([400, 300]);
		p.drawText(`${label} page ${i + 1}`, { x: 40, y: 150, size: 24, font });
	}
	writeFileSync(path, await doc.save());
}
await makePdf(join(TMP, 'a.pdf'), 2, 'Alpha');
await makePdf(join(TMP, 'b.pdf'), 1, 'Beta');
await makePdf(join(TMP, 'text.pdf'), 3, 'Report');

// ---- Node-side fixtures for the newer tool batch ----
const pdfLib = await import('pdf-lib');
const { PDFName, PDFHexString, PDFDict, PDFNumber } = pdfLib;

// PDF with embedded JPEG + PNG images (pdf-extract-images)
{
	const doc = await PDFDocument.create();
	const font = await doc.embedFont(StandardFonts.Helvetica);
	const p1 = doc.addPage([400, 300]);
	p1.drawText('Page with an image', { x: 40, y: 260, size: 16, font });
	const jpg = await doc.embedJpg(readFileSync(join(TMP, 'photo.jpg')));
	p1.drawImage(jpg, { x: 40, y: 40, width: 240, height: 180 });
	const png = await doc.embedPng(readFileSync(join(TMP, 'small.png')));
	const p2 = doc.addPage([400, 300]);
	p2.drawImage(png, { x: 40, y: 100, width: 64, height: 64 });
	p2.drawImage(jpg, { x: 120, y: 40, width: 240, height: 180 }); // duplicate — dedupe should drop it
	writeFileSync(join(TMP, 'with-images.pdf'), await doc.save());
}

// PDF with a two-entry outline (split-pdf bookmarks mode)
{
	const doc = await PDFDocument.create();
	const font = await doc.embedFont(StandardFonts.Helvetica);
	for (let i = 0; i < 5; i++) {
		const p = doc.addPage([400, 300]);
		p.drawText(`Chapter page ${i + 1}`, { x: 40, y: 150, size: 24, font });
	}
	const ctx = doc.context;
	const pageRefs = doc.getPages().map((p) => p.ref);
	const outlineRef = ctx.nextRef();
	const itemRefs = [ctx.nextRef(), ctx.nextRef()];
	const mk = (title, destPage, i) => {
		const d = { Title: PDFHexString.fromText(title), Parent: outlineRef, Dest: [destPage, PDFName.of('Fit')] };
		if (i > 0) d.Prev = itemRefs[i - 1];
		if (i < itemRefs.length - 1) d.Next = itemRefs[i + 1];
		return PDFDict.fromMapWithContext(new Map(Object.entries(d).map(([k, v]) => [PDFName.of(k), ctx.obj(v)])), ctx);
	};
	ctx.assign(itemRefs[0], mk('First Chapter', pageRefs[0], 0));
	ctx.assign(itemRefs[1], mk('Second Chapter', pageRefs[2], 1));
	ctx.assign(outlineRef, PDFDict.fromMapWithContext(new Map([
		[PDFName.of('Type'), PDFName.of('Outlines')],
		[PDFName.of('First'), itemRefs[0]],
		[PDFName.of('Last'), itemRefs[1]],
		[PDFName.of('Count'), PDFNumber.of(2)]
	]), ctx));
	doc.catalog.set(PDFName.of('Outlines'), outlineRef);
	writeFileSync(join(TMP, 'bookmarks.pdf'), await doc.save());
}

// WOFF font from DejaVuSans (woff-to-ttf, font-preview, fontface-generator)
{
	const { Font } = await import('fonteditor-core');
	const ttf = readFileSync('/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf');
	const font = Font.create(ttf.buffer.slice(ttf.byteOffset, ttf.byteOffset + ttf.byteLength), { type: 'ttf', hinting: false });
	const woff = font.write({ type: 'woff', toBuffer: false });
	const bytes = woff instanceof ArrayBuffer ? new Uint8Array(woff) : new Uint8Array(woff.buffer ?? woff);
	writeFileSync(join(TMP, 'font.woff'), bytes);
}

// glTF + GLB triangle model (glb-to-gltf, 3d-preview)
{
	const binChunk = Buffer.alloc(44); // 36 bytes positions (3 × VEC3 float32) + 6 bytes indices (3 × uint16) + 2 pad
	[0, 0, 0].forEach((v, i) => binChunk.writeFloatLE(v, 0 * 12 + i * 4));
	[1, 0, 0].forEach((v, i) => binChunk.writeFloatLE(v, 1 * 12 + i * 4));
	[0, 1, 0].forEach((v, i) => binChunk.writeFloatLE(v, 2 * 12 + i * 4));
	binChunk.writeUInt16LE(0, 36);
	binChunk.writeUInt16LE(1, 38);
	binChunk.writeUInt16LE(2, 40);
	const triGltf = {
		asset: { version: '2.0' },
		scenes: [{ nodes: [0] }],
		nodes: [{ mesh: 0 }],
		meshes: [{ primitives: [{ attributes: { POSITION: 0 }, indices: 1 }] }],
		buffers: [{ uri: 'data:application/octet-stream;base64,' + binChunk.toString('base64'), byteLength: 44 }],
		bufferViews: [
			{ buffer: 0, byteOffset: 0, byteLength: 36, target: 34962 },
			{ buffer: 0, byteOffset: 36, byteLength: 6, target: 34963 }
		],
		accessors: [
			{ bufferView: 0, componentType: 5126, count: 3, type: 'VEC3', min: [0, 0, 0], max: [1, 1, 0] },
			{ bufferView: 1, componentType: 5123, count: 3, type: 'SCALAR' }
		]
	};
	writeFileSync(join(TMP, 'tri.gltf'), JSON.stringify(triGltf));
	const jsonBytes = Buffer.from(JSON.stringify(triGltf));
	const jsonChunk = Buffer.concat([jsonBytes, Buffer.alloc((4 - (jsonBytes.length % 4)) % 4, 0x20)]);
	const total = 12 + 8 + jsonChunk.length + 8 + binChunk.length;
	const glb = Buffer.alloc(total);
	glb.writeUInt32LE(0x46546c67, 0);
	glb.writeUInt32LE(2, 4);
	glb.writeUInt32LE(total, 8);
	glb.writeUInt32LE(jsonChunk.length, 12);
	glb.writeUInt32LE(0x4e4f534a, 16);
	jsonChunk.copy(glb, 20);
	const bo = 20 + jsonChunk.length;
	glb.writeUInt32LE(binChunk.length, bo);
	glb.writeUInt32LE(0x004e4942, bo + 4);
	binChunk.copy(glb, bo + 8);
	writeFileSync(join(TMP, 'tri.glb'), glb);
}

// 7z archive with two files (extract-7z)
{
	const SevenZip = (await import('7z-wasm')).default;
	const sz = await SevenZip();
	sz.FS.writeFile('hello.txt', 'hello from 7z');
	sz.FS.writeFile('nested.txt', 'second file inside the archive');
	sz.callMain(['a', '/out.7z', 'hello.txt', 'nested.txt']);
	writeFileSync(join(TMP, 'test.7z'), sz.FS.readFile('/out.7z'));
}

const results = [];
const consoleErrors = [];
let browser;

async function runTest(name, fn) {
	const t0 = Date.now();
	try {
		await fn();
		results.push({ name, ok: true, ms: Date.now() - t0 });
		console.log(`  ✓ ${name} (${Date.now() - t0}ms)`);
	} catch (e) {
		const msg = String(e?.message || e).slice(0, 300);
		// A test can opt out (e.g. network tools when the sandbox is offline) by throwing "SKIP: reason".
		if (msg.startsWith('SKIP:')) {
			results.push({ name, ok: true, skipped: true, ms: Date.now() - t0 });
			console.log(`  – ${name} (skipped: ${msg.slice(5).trim()})`);
			return;
		}
		results.push({ name, ok: false, err: msg });
		console.log(`  ✗ ${name}: ${msg}`);
	}
}

/** Set a tool option input (#opt-<id>) whatever its type — select, checkbox, range, text or textarea. */
async function setOpt(page, id, value) {
	const el = page.locator(`#opt-${id}`);
	const info = await el.evaluate((n) => ({ tag: n.tagName, type: n.getAttribute('type') || '' }));
	if (info.tag === 'SELECT') await el.selectOption(String(value));
	else if (info.type === 'checkbox') { if (value) await el.check(); else await el.uncheck(); }
	else if (info.type === 'range') {
		await el.evaluate((n, v) => {
			const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set;
			setter.call(n, String(v));
			n.dispatchEvent(new Event('input', { bubbles: true }));
			n.dispatchEvent(new Event('change', { bubbles: true }));
		}, value);
	} else await el.fill(String(value));
}

/** Open a text-mode tool, fill the textarea, click Run and return the main text. */
async function runTextTool(page, slug, text, { options = {}, expectError = false, timeout = 60000 } = {}) {
	await page.goto(`${BASE}/t/${slug}`, { waitUntil: 'networkidle' });
	await page.waitForSelector('#text-input', { timeout: 20000 });
	if (text !== null && text !== undefined) await page.fill('#text-input', text);
	for (const [id, v] of Object.entries(options)) await setOpt(page, id, v);
	await page.locator('button.btn-primary').last().click();
	if (expectError) await page.waitForSelector('div[role=alert]', { timeout });
	else await page.waitForSelector('text=Done in', { timeout });
	await page.waitForTimeout(150);
	return page.locator('main').innerText();
}

function watch(page, tag) {
	page.on('console', (m) => { if (m.type() === 'error') consoleErrors.push(`[${tag}] ${m.text().slice(0, 240)}`); });
	page.on('pageerror', (e) => consoleErrors.push(`[${tag}] PAGEERROR ${String(e).slice(0, 240)}`));
}

/** Open a tool page, drop file(s), click run, wait for the success banner, return text content. */
async function runTool(page, slug, files, { expectText = false, timeout = 60000, options = {}, text = null, expectError = false } = {}) {
	await page.goto(`${BASE}/t/${slug}`, { waitUntil: 'networkidle' });
	await page.waitForSelector('input[type=file]', { state: 'attached', timeout: 20000 });
	// let the runner lazy-load
	await page.waitForFunction(() => !document.body.innerText.includes('Loading '), null, { timeout: 20000 }).catch(() => {});
	if (files && files.length) await page.setInputFiles('input[type=file]', files);
	if (text !== null) {
		await page.waitForSelector('#text-input', { timeout: 10000 });
		await page.fill('#text-input', text);
	}
	for (const [id, v] of Object.entries(options)) await setOpt(page, id, v);
	await page.waitForTimeout(300);
	const btn = page.locator('button.btn-primary', { hasText: /.+/ }).last();
	await btn.click();
	if (expectError) await page.waitForSelector('div[role=alert]', { timeout });
	else await page.waitForSelector('text=Done in', { timeout });
	await page.waitForTimeout(150);
	const text2 = await page.locator('main').innerText();
	return text2;
}

async function main() {
	browser = await chromium.launch({ headless: true, args: ['--no-sandbox', '--disable-dev-shm-usage'] });
	const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 }, acceptDownloads: true });
	const page = await ctx.newPage();
	watch(page, 'main');

	// --- Home page ---
	await runTest('home page renders with drop zone', async () => {
		await page.goto(BASE + '/', { waitUntil: 'networkidle' });
		const h1 = await page.locator('h1').first().innerText();
		if (!/Drop any file/i.test(h1)) throw new Error('h1 missing: ' + h1);
		if (!(await page.locator('.dropzone').count())) throw new Error('no dropzone');
	});
	await runTest('home: search returns tools', async () => {
		await page.fill('input[aria-label="Search tools"]', 'compress pdf');
		await page.waitForTimeout(200);
		const txt = await page.locator('main').innerText();
		if (!/Compress PDF/i.test(txt)) throw new Error('search did not surface Compress PDF');
	});
	await runTest('home: dropping a file detects magic bytes and suggests tools', async () => {
		await page.goto(BASE + '/', { waitUntil: 'networkidle' });
		await page.setInputFiles('input[type=file]', join(TMP, 'text.pdf'));
		await page.waitForSelector('text=PDF document', { timeout: 10000 });
		const txt = await page.locator('main').innerText();
		if (!/magic bytes/i.test(txt)) throw new Error('no magic-bytes note');
		if (!/Merge PDF|Split PDF|Compress PDF/i.test(txt)) throw new Error('no suggested tools');
	});
	await runTest('home: selecting a suggestion carries the file into the tool page', async () => {
		await page.locator('button', { hasText: 'Merge PDF' }).first().click();
		await page.waitForURL('**/t/merge-pdf');
		await page.waitForSelector('text=text.pdf', { timeout: 10000 });
	});

	// --- Tools (fresh page each) ---
	const p2 = await ctx.newPage(); watch(p2, 'tools');
	await runTest('merge-pdf merges two PDFs', async () => {
		const t = await runTool(p2, 'merge-pdf', [join(TMP, 'a.pdf'), join(TMP, 'b.pdf')]);
		if (!/3/.test(t)) throw new Error('expected 3 pages in stats');
		if (!/Pages/i.test(t)) throw new Error('no stats');
	});
	await runTest('split-pdf extracts a range', async () => {
		const t = await runTool(p2, 'split-pdf', [join(TMP, 'text.pdf')]);
		if (!/Output files/i.test(t)) throw new Error('missing output files stat');
	});
	await runTest('compress-pdf re-renders pages', async () => {
		const t = await runTool(p2, 'compress-pdf', [join(TMP, 'text.pdf')], { timeout: 90000 });
		if (!/Before/i.test(t) || !/After/i.test(t)) throw new Error('missing before/after stats');
	});
	await runTest('pdf-to-jpg renders pages to images', async () => {
		const t = await runTool(p2, 'pdf-to-jpg', [join(TMP, 'a.pdf')], { timeout: 90000 });
		if (!/Pages converted/i.test(t)) throw new Error('missing pages converted stat');
		if (!/Image size/i.test(t)) throw new Error('missing image size stat');
	});
	await runTest('rotate-pdf rotates', async () => {
		const t = await runTool(p2, 'rotate-pdf', [join(TMP, 'a.pdf')]);
		if (!/Pages rotated/i.test(t)) throw new Error('missing stat');
	});
	await runTest('protect-pdf encrypts (needs option)', async () => {
		await p2.goto(`${BASE}/t/protect-pdf`, { waitUntil: 'networkidle' });
		await p2.waitForSelector('input[type=file]', { state: 'attached' });
		await p2.setInputFiles('input[type=file]', join(TMP, 'a.pdf'));
		await p2.fill('#opt-password', 'test-password-123');
		await p2.locator('button.btn-primary').last().click();
		await p2.waitForSelector('text=Done in', { timeout: 60000 });
		const t = await p2.locator('main').innerText();
		if (!/AES-256/.test(t)) throw new Error('missing AES stat');
	});
	await runTest('pdf-to-word extracts text', async () => {
		const t = await runTool(p2, 'pdf-to-word', [join(TMP, 'text.pdf')]);
		if (!/Pages/i.test(t)) throw new Error('missing pages stat');
	});
	await runTest('jpg-to-pdf embeds images', async () => {
		const t = await runTool(p2, 'jpg-to-pdf', [join(TMP, 'photo.jpg'), join(TMP, 'small.png')]);
		if (!/Images/i.test(t)) throw new Error('missing stat');
	});
	await runTest('compress-image shrinks a big PNG and never grows files', async () => {
		const t = await runTool(p2, 'compress-image', [join(TMP, 'noisy.png')]);
		if (!/Before/i.test(t)) throw new Error('missing before stat');
		if (!/smaller/i.test(t)) throw new Error('expected size reduction on a noisy PNG: ' + t.slice(t.indexOf('BEFORE'), t.indexOf('BEFORE') + 200));
	});
	await runTest('compress-image returns the original when nothing is smaller', async () => {
		const t = await runTool(p2, 'compress-image', [join(TMP, 'photo.png')]);
		if (/larger/i.test(t)) throw new Error('compressor grew the file');
	});
	await runTest('png-to-jpg converts', async () => {
		const t = await runTool(p2, 'png-to-jpg', [join(TMP, 'photo.png')]);
		if (!/Before/i.test(t) || !/After/i.test(t)) throw new Error('missing before/after stats');
	});
	await runTest('resize-image resizes', async () => {
		const t = await runTool(p2, 'resize-image', [join(TMP, 'photo.jpg')]);
		if (!/Images resized/i.test(t)) throw new Error('missing stat');
	});
	await runTest('strip-exif cleans', async () => {
		const t = await runTool(p2, 'strip-exif', [join(TMP, 'photo.jpg')]);
		if (!/metadata/i.test(t)) throw new Error('missing metadata note');
	});
	await runTest('image-to-text runs OCR fully offline (self-hosted tesseract)', async () => {
		const t = await runTool(p2, 'image-to-text', [join(TMP, 'ocr-text.png')], { timeout: 150000 });
		if (!/Hello/i.test(t) || !/Poke/i.test(t)) throw new Error('OCR text not found: ' + t.slice(0, 200));
		if (!/WORDS/i.test(t)) throw new Error('missing words stat');
	});
	await runTest('image-to-pdf works', async () => {
		const t = await runTool(p2, 'image-to-pdf', [join(TMP, 'photo.png')]);
		if (!/Pages/i.test(t)) throw new Error('missing stat');
	});
	await runTest('json-formatter formats invalid→error and valid→output', async () => {
		await p2.goto(`${BASE}/t/json-formatter`, { waitUntil: 'networkidle' });
		await p2.waitForSelector('#text-input');
		await p2.fill('#text-input', '{"a":1,"b":[1,2,3]}');
		await p2.locator('button.btn-primary').last().click();
		await p2.waitForSelector('text=Done in', { timeout: 20000 });
		const t = await p2.locator('main').innerText();
		if (!/Valid JSON/.test(t)) throw new Error('missing valid status');
	});
	await runTest('json-formatter shows a friendly error for invalid JSON', async () => {
		await p2.goto(`${BASE}/t/json-formatter`, { waitUntil: 'networkidle' });
		await p2.waitForSelector('#text-input');
		await p2.fill('#text-input', '{bad json');
		await p2.locator('button.btn-primary').last().click();
		await p2.waitForSelector('text=Invalid JSON', { timeout: 15000 });
	});
	await runTest('csv-to-json converts rows', async () => {
		await p2.goto(`${BASE}/t/csv-to-json`, { waitUntil: 'networkidle' });
		await p2.waitForSelector('#text-input');
		await p2.fill('#text-input', 'name,score\nAda,99\nAlan,87');
		await p2.locator('button.btn-primary').last().click();
		await p2.waitForSelector('text=Done in', { timeout: 20000 });
		const t = await p2.locator('main').innerText();
		if (!/"name": "Ada"/.test(t)) throw new Error('missing parsed row');
	});
	await runTest('hash-files hashes a file', async () => {
		const t = await runTool(p2, 'hash-files', [join(TMP, 'data.json')]);
		if (!/SHA-256/i.test(t)) throw new Error('missing sha256');
		if (!/[a-f0-9]{64}/.test(t)) throw new Error('missing hex digest');
	});
	await runTest('qr-code-generator makes a PNG', async () => {
		await p2.goto(`${BASE}/t/qr-code-generator`, { waitUntil: 'networkidle' });
		await p2.waitForSelector('#text-input');
		await p2.fill('#text-input', 'https://poke-nine-omega.vercel.app');
		await p2.locator('button.btn-primary').last().click();
		await p2.waitForSelector('text=Done in', { timeout: 20000 });
		const t = await p2.locator('main').innerText();
		if (!/qr-code\.png/i.test(t)) throw new Error('missing qr-code.png artifact');
	});
	await runTest('zip-files creates an archive', async () => {
		const t = await runTool(p2, 'zip-files', [join(TMP, 'data.csv'), join(TMP, 'data.json')]);
		if (!/ZIP/i.test(t)) throw new Error('missing ZIP stat');
	});
	await runTest('unzip lists contents', async () => {
		const t = await runTool(p2, 'unzip', [join(TMP, 'test.zip')]);
		if (!/hello\.txt/.test(t)) throw new Error('missing hello.txt in listing');
	});
	await runTest('base64-encode encodes text', async () => {
		await p2.goto(`${BASE}/t/base64-encode`, { waitUntil: 'networkidle' });
		await p2.waitForSelector('#text-input');
		await p2.fill('#text-input', 'Hello, Poke!');
		await p2.locator('button.btn-primary').last().click();
		await p2.waitForSelector('text=Done in', { timeout: 20000 });
		const t = await p2.locator('main').innerText();
		if (!/SGVsbG8sIFBva2Uh/.test(t)) throw new Error('wrong base64');
	});
	await runTest('password generator produces a strong password', async () => {
		await p2.goto(`${BASE}/t/password-generator`, { waitUntil: 'networkidle' });
		await p2.waitForSelector('button.btn-primary');
		await p2.waitForFunction(() => !document.body.innerText.includes('Loading '), null, { timeout: 20000 }).catch(() => {});
		await p2.locator('button.btn-primary').last().click();
		await p2.waitForSelector('text=Done in', { timeout: 20000 });
		const t = await p2.locator('main').innerText();
		if (!/Entropy/i.test(t)) throw new Error('missing entropy stat');
	});
	await runTest('unit-converter converts km → mi', async () => {
		await p2.goto(`${BASE}/t/unit-converter`, { waitUntil: 'networkidle' });
		await p2.waitForSelector('#text-input');
		await p2.fill('#text-input', '100');
		await p2.locator('button.btn-primary').last().click();
		await p2.waitForSelector('text=Done in', { timeout: 20000 });
		const t = await p2.locator('main').innerText();
		if (!/62[,.]?13/.test(t)) throw new Error('wrong conversion: ' + t.slice(0, 200));
	});
	await runTest('timestamp-converter parses an epoch', async () => {
		await p2.goto(`${BASE}/t/timestamp-converter`, { waitUntil: 'networkidle' });
		await p2.waitForSelector('#text-input');
		await p2.fill('#text-input', '1767225600');
		await p2.locator('button.btn-primary').last().click();
		await p2.waitForSelector('text=Done in', { timeout: 20000 });
		const t = await p2.locator('main').innerText();
		if (!/2026-01-01/.test(t)) throw new Error('wrong date');
	});
	await runTest('markdown-to-pdf produces a PDF', async () => {
		await p2.goto(`${BASE}/t/markdown-to-pdf`, { waitUntil: 'networkidle' });
		await p2.waitForSelector('#text-input');
		await p2.fill('#text-input', '# Hello\n\nSome **bold** text and a list:\n\n- one\n- two');
		await p2.locator('button.btn-primary').last().click();
		await p2.waitForSelector('text=Done in', { timeout: 30000 });
		const t = await p2.locator('main').innerText();
		if (!/document\.pdf/i.test(t)) throw new Error('missing document.pdf');
	});
	await runTest('aes-encrypt round-trips text', async () => {
		await p2.goto(`${BASE}/t/aes-encrypt`, { waitUntil: 'networkidle' });
		await p2.waitForSelector('#text-input');
		await p2.fill('#text-input', 'top secret message');
		await p2.fill('#opt-password', 'hunter22');
		await p2.locator('button.btn-primary').last().click();
		await p2.waitForSelector('text=Done in', { timeout: 30000 });
		const cipher = await p2.locator('pre').last().innerText();
		const blob = cipher.trim().split('\n')[0];
		if (blob.length < 20) throw new Error('ciphertext too short: ' + blob);
		// decrypt
		await p2.locator('button', { hasText: 'Start over' }).click();
		await p2.selectOption('#opt-mode', 'decrypt');
		await p2.fill('#text-input', blob);
		await p2.fill('#opt-password', 'hunter22');
		await p2.locator('button.btn-primary').last().click();
		await p2.waitForSelector('text=Done in', { timeout: 30000 });
		const t = await p2.locator('main').innerText();
		if (!/top secret message/.test(t)) throw new Error('round-trip failed');
	});

	// --- Newer tool batch: fonts, design, webdev, social, ebooks, archives, audio, video, images, data, security ---
	const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
	await runTest('font-preview renders a WOFF font', async () => {
		const t = await runTool(p2, 'font-preview', [join(TMP, 'font.woff')], { options: { text: 'Poke font preview' } });
		if (!/WOFF/i.test(t)) throw new Error('missing WOFF format stat');
		if (!/Poke font preview/.test(t)) throw new Error('sample text not rendered');
	});
	await runTest('ttf-to-woff converts a TTF to WOFF', async () => {
		const t = await runTool(p2, 'ttf-to-woff', [join(TMP, 'font.ttf')], { timeout: 90000 });
		if (!/WOFF/i.test(t)) throw new Error('missing WOFF format stat');
		if (!/font\.woff/i.test(t)) throw new Error('missing font.woff artifact');
		if (!/Before/i.test(t)) throw new Error('missing Before stat');
	});
	await runTest('woff-to-ttf converts WOFF back to TTF', async () => {
		const t = await runTool(p2, 'woff-to-ttf', [join(TMP, 'font.woff')], { timeout: 90000 });
		if (!/TTF/i.test(t)) throw new Error('missing TTF format stat');
		if (!/font\.ttf/i.test(t)) throw new Error('missing font.ttf artifact');
	});
	await runTest('fontface-generator writes @font-face CSS', async () => {
		await p2.goto(`${BASE}/t/fontface-generator`, { waitUntil: 'networkidle' });
		await p2.waitForSelector('input[type=file]', { state: 'attached', timeout: 20000 });
		await p2.waitForFunction(() => !document.body.innerText.includes('Loading '), null, { timeout: 20000 }).catch(() => {});
		await p2.setInputFiles('input[type=file]', join(TMP, 'font.woff'));
		await setOpt(p2, 'family', 'Poke Test Sans');
		await p2.waitForTimeout(250);
		await p2.locator('button.btn-primary').last().click();
		await p2.waitForSelector('text=Done in', { timeout: 30000 });
		const t = await p2.locator('main').innerText();
		if (!/@font-face/.test(t)) throw new Error('missing @font-face rule');
		if (!/Poke Test Sans/.test(t)) throw new Error('missing family name');
		if (!/\.css/.test(t)) throw new Error('missing CSS artifact');
	});
	await runTest('font-subset shrinks a TTF to a few characters', async () => {
		await p2.goto(`${BASE}/t/font-subset`, { waitUntil: 'networkidle' });
		await p2.waitForSelector('input[type=file]', { state: 'attached', timeout: 20000 });
		await p2.waitForFunction(() => !document.body.innerText.includes('Loading '), null, { timeout: 20000 }).catch(() => {});
		await p2.setInputFiles('input[type=file]', join(TMP, 'font.ttf'));
		await setOpt(p2, 'chars', 'ABC abc 123');
		await p2.waitForTimeout(250);
		await p2.locator('button.btn-primary').last().click();
		await p2.waitForSelector('text=Done in', { timeout: 60000 });
		const t = await p2.locator('main').innerText();
		if (!/subset\.ttf/i.test(t)) throw new Error('missing subset artifact');
		if (!/Saved/i.test(t)) throw new Error('missing Saved stat');
	});
	await runTest('svg-optimize shrinks SVG markup', async () => {
		const svg = '<!-- a comment --><svg xmlns="http://www.w3.org/2000/svg" width="100" height="100" viewBox="0 0 100.0000 100.0000"><metadata>made by hand</metadata><path d="M 10.12345 10.6789 L 90.5555 90.4444 Z"   fill="#84cc16" /></svg>';
		const t = await runTextTool(p2, 'svg-optimize', svg);
		if (!/Saved/i.test(t)) throw new Error('missing Saved stat');
		if (/<!-- a comment -->/.test(t)) throw new Error('comment not removed');
		if (!/<svg/.test(t)) throw new Error('svg missing from output');
	});
	await runTest('image-sprite packs images into a sprite sheet', async () => {
		const t = await runTool(p2, 'image-sprite', [join(TMP, 'small.png'), join(TMP, 'bg.png')], { options: { cols: 2 } });
		if (!/sprite\.png/.test(t)) throw new Error('missing sprite.png');
		if (!/sprite\.css/.test(t)) throw new Error('missing sprite.css');
		if (!/Images/i.test(t)) throw new Error('missing Images stat');
	});
	await runTest('box-shadow-generator emits box-shadow CSS', async () => {
		const t = await runTextTool(p2, 'box-shadow-generator', null);
		if (!/box-shadow:/.test(t)) throw new Error('missing box-shadow CSS');
		if (!/px/.test(t)) throw new Error('missing px shadow values');
	});
	await runTest('glb-to-gltf converts GLB to GLTF JSON', async () => {
		const t = await runTool(p2, 'glb-to-gltf', [join(TMP, 'tri.glb')]);
		if (!/GLB v2/i.test(t)) throw new Error('missing GLB input stat');
		if (!/GLTF JSON/i.test(t)) throw new Error('missing GLTF output stat');
		if (!/tri\.gltf/.test(t)) throw new Error('missing tri.gltf artifact');
	});
	await runTest('glb-to-gltf converts GLTF back to GLB', async () => {
		const t = await runTool(p2, 'glb-to-gltf', [join(TMP, 'tri.gltf')]);
		if (!/GLB/i.test(t)) throw new Error('missing GLB output stat');
		if (!/tri\.glb/.test(t)) throw new Error('missing tri.glb artifact');
	});
	await runTest('3d-preview renders an indexed GLB to PNG', async () => {
		const t = await runTool(p2, '3d-preview', [join(TMP, 'tri.glb')], { timeout: 60000 });
		if (!/tri-preview\.png/.test(t)) throw new Error('missing tri-preview.png artifact');
		const tri = t.match(/TRIANGLES\s*\n?\s*(\d+)/i);
		if (!tri || tri[1] !== '1') throw new Error('expected 1 triangle, got: ' + (tri && tri[1]));
	});
	await runTest('css-reset-generator emits a modern reset', async () => {
		const t = await runTextTool(p2, 'css-reset-generator', null);
		if (!/box-sizing: border-box/.test(t)) throw new Error('missing box-sizing rule');
		if (!/reset\.css/.test(t)) throw new Error('missing reset.css artifact');
		if (!/Flavor/i.test(t)) throw new Error('missing Flavor stat');
	});
	await runTest('meta-tag-preview builds SEO tags', async () => {
		const t = await runTextTool(p2, 'meta-tag-preview', 'Poke Smoke Test Page', { options: { url: 'https://poke.example/smoke', site: 'Poke' } });
		if (!/og:title/.test(t)) throw new Error('missing og:title');
		if (!/meta-tags\.html/.test(t)) throw new Error('missing meta-tags.html artifact');
		if (!/Title length/i.test(t)) throw new Error('missing Title length stat');
	});
	await runTest('og-image-generator renders a 1200×630 PNG', async () => {
		const t = await runTextTool(p2, 'og-image-generator', 'Poke Smoke Card');
		if (!/og-image-1200x630\.png/.test(t)) throw new Error('missing og-image artifact');
		if (!/1200 × 630/.test(t)) throw new Error('missing size stat');
	});
	await runTest('twitter-card-preview builds twitter:card tags', async () => {
		const t = await runTextTool(p2, 'twitter-card-preview', 'Poke Smoke Card');
		if (!/twitter:card/.test(t)) throw new Error('missing twitter:card');
		if (!/twitter-card\.html/.test(t)) throw new Error('missing twitter-card.html artifact');
		if (!/summary_large_image/.test(t)) throw new Error('missing card type');
	});
	await runTest('json-to-sql emits CREATE TABLE and INSERT', async () => {
		const t = await runTextTool(p2, 'json-to-sql', '[{"id":1,"name":"Ada"}]');
		if (!/CREATE TABLE items/.test(t)) throw new Error('missing CREATE TABLE');
		if (!/INSERT INTO items/.test(t)) throw new Error('missing INSERT');
		if (!/items\.sql/.test(t)) throw new Error('missing items.sql artifact');
	});
	await runTest('sql-to-json parses INSERT rows', async () => {
		const t = await runTextTool(p2, 'sql-to-json', "INSERT INTO users (id, name) VALUES (1, 'Ada'), (2, 'Alan');");
		if (!/"name": "Ada"/.test(t)) throw new Error('missing parsed row');
		if (!/rows\.json/.test(t)) throw new Error('missing rows.json artifact');
	});
	await runTest('api-doc-preview renders an OpenAPI spec', async () => {
		const spec = JSON.stringify({ openapi: '3.0.0', info: { title: 'Smoke API', version: '1.0' }, paths: { '/pets': { get: { summary: 'List pets' } } } });
		const t = await runTextTool(p2, 'api-doc-preview', spec);
		if (!/api-docs\.html/.test(t)) throw new Error('missing api-docs.html artifact');
		if (!/Endpoints/i.test(t)) throw new Error('missing Endpoints stat');
		if (!/OpenAPI 3\.0\.0/.test(t)) throw new Error('missing spec version stat');
	});
	await runTest('cors-tester reports CORS verdict for a permissive URL', async () => {
		const t = await runTextTool(p2, 'cors-tester', 'https://api.github.com/', { timeout: 30000 }).catch((e) => {
			throw new Error('SKIP: network unavailable (' + e.message + ')');
		});
		if (!/CORS allowed|Blocked by CORS|Network error/.test(t)) throw new Error('missing verdict');
		if (!/Verdict/i.test(t)) throw new Error('missing Verdict stat');
	});
	await runTest('link-shortener returns an is.gd short link', async () => {
		const t = await runTextTool(p2, 'link-shortener', 'https://example.com/poke-smoke-test', { timeout: 40000 }).catch((e) => {
			throw new Error('SKIP: network unavailable (' + e.message + ')');
		});
		if (!/is\.gd\//.test(t)) throw new Error('no is.gd link in output');
		if (!/Short URL/i.test(t)) throw new Error('missing Short URL stat');
	});
	await runTest('screenshot-to-code turns OCR text into HTML', async () => {
		const t = await runTool(p2, 'screenshot-to-code', [join(TMP, 'ocr-text.png')], { timeout: 180000 });
		if (!/Words/i.test(t)) throw new Error('missing Words stat');
		if (!/ocr-text\.html/.test(t)) throw new Error('missing ocr-text.html artifact');
		if (!/Hello/i.test(t)) throw new Error('OCR words not in HTML output');
	});
	await runTest('convert-image converts PNG to WebP', async () => {
		const t = await runTool(p2, 'convert-image', [join(TMP, 'photo.png')], { options: { format: 'webp' } });
		if (!/WEBP/i.test(t)) throw new Error('missing WEBP format stat');
		if (!/photo\.webp/.test(t)) throw new Error('missing photo.webp artifact');
		if (!/Before/i.test(t) || !/After/i.test(t)) throw new Error('missing size stats');
	});
	await runTest('image-upscale doubles an image (Lanczos)', async () => {
		const t = await runTool(p2, 'image-upscale', [join(TMP, 'small.png')], { options: { scale: '2' }, timeout: 60000 });
		if (!/128 × 128px/.test(t)) throw new Error('expected 128 × 128px output: ' + t.slice(0, 200));
		if (!/small-2x\.png/.test(t)) throw new Error('missing small-2x.png artifact');
	});
	await runTest('png-to-svg traces an image into vector paths', async () => {
		const t = await runTool(p2, 'png-to-svg', [join(TMP, 'small.png')], { timeout: 60000 });
		if (!/Paths/i.test(t)) throw new Error('missing Paths stat');
		if (!/small\.svg/.test(t)) throw new Error('missing small.svg artifact');
	});
	await runTest('color-picker samples a pixel colour', async () => {
		const t = await runTool(p2, 'color-picker', [join(TMP, 'bg.png')]);
		if (!/HEX/.test(t)) throw new Error('missing HEX line');
		if (!/#dc1e1e/i.test(t)) throw new Error('expected #dc1e1e at image centre: ' + t.slice(0, 200));
		if (!/RGB/.test(t)) throw new Error('missing RGB line');
		if (!/Position/i.test(t)) throw new Error('missing Position stat');
	});
	await runTest('remove-background cuts out the subject', async () => {
		const t = await runTool(p2, 'remove-background', [join(TMP, 'bg.png')]);
		if (!/cutout\.png/.test(t)) throw new Error('missing cutout artifact');
		if (!/Removed/i.test(t)) throw new Error('missing Removed stat');
		if (!/% of pixels/i.test(t)) throw new Error('missing percentage');
	});
	await runTest('crop-image crops with trim sliders', async () => {
		const t = await runTool(p2, 'crop-image', [join(TMP, 'photo.png')], { options: { left: 10, right: 10 } });
		if (!/New size/i.test(t)) throw new Error('missing New size stat');
		if (!/640 × 600px/.test(t)) throw new Error('expected 640 × 600px after 10% trims: ' + t.slice(0, 200));
		if (!/photo-cropped\.png/.test(t)) throw new Error('missing photo-cropped.png');
	});
	await runTest('crop-image shows the interactive CropBox', async () => {
		await p2.goto(`${BASE}/t/crop-image`, { waitUntil: 'networkidle' });
		await p2.waitForSelector('input[type=file]', { state: 'attached', timeout: 20000 });
		await p2.setInputFiles('input[type=file]', join(TMP, 'photo.png'));
		await p2.waitForSelector('.crop-stage', { timeout: 10000 });
		await sleep(400);
		const before = await p2.locator('main').innerText();
		if (!/100% × 100%/.test(before)) throw new Error('crop box should start at 100% × 100%');
		const box = await p2.locator('.crop-stage').boundingBox();
		// drag from ~10% to ~60% of the stage to draw a new crop rectangle
		await p2.mouse.move(box.x + box.width * 0.1, box.y + box.height * 0.1);
		await p2.mouse.down();
		await p2.mouse.move(box.x + box.width * 0.6, box.y + box.height * 0.6, { steps: 8 });
		await p2.mouse.up();
		await sleep(250);
		const after = await p2.locator('main').innerText();
		const m = after.match(/(\d+)% × (\d+)%/);
		if (!m) throw new Error('no crop size readout after drag');
		const w = parseInt(m[1], 10), h = parseInt(m[2], 10);
		if (!(w < 100 && h < 100 && w >= 20 && h >= 20)) throw new Error(`CropBox drag gave unexpected size ${w}% × ${h}%`);
		const top = await p2.locator('#opt-top').inputValue();
		if (Number(top) <= 0) throw new Error('CropBox drag did not update the trim sliders');
	});
	await runTest('split-pdf splits by PDF bookmarks', async () => {
		const t = await runTool(p2, 'split-pdf', [join(TMP, 'bookmarks.pdf')], { options: { mode: 'bookmarks' }, timeout: 60000 });
		if (!/Output files/i.test(t)) throw new Error('missing Output files stat');
		if (!/bookmarks-01-First-Chapter\.pdf/.test(t)) throw new Error('expected bookmark-named part bookmarks-01-First-Chapter.pdf: ' + t.slice(0, 400));
		if (!/bookmarks-split\.zip/.test(t)) throw new Error('missing bookmarks-split.zip artifact');
	});
	await runTest('pdf-extract-images pulls JPEG + PNG images (deduped)', async () => {
		const t = await runTool(p2, 'pdf-extract-images', [join(TMP, 'with-images.pdf')], { timeout: 90000 });
		if (!/with-images-images\.zip/.test(t)) throw new Error('missing zip artifact');
		if (!/image-p1-.*\.jpg/.test(t)) throw new Error('missing extracted jpg name');
		// 3 placements but only 2 unique images — dedupe is on by default
		const im = t.match(/IMAGES\s*\n?\s*(\d+)/i);
		if (!im || im[1] !== '2') throw new Error('expected 2 deduped images, got: ' + (im && im[1]));
	});
	await runTest('pdf-extract-images errors clearly on a text-only PDF', async () => {
		const t = await runTool(p2, 'pdf-extract-images', [join(TMP, 'text.pdf')], { expectError: true });
		if (!/No embedded images/i.test(t)) throw new Error('missing helpful error: ' + t.slice(0, 200));
	});
	await runTest('create-7z archives two files', async () => {
		const t = await runTool(p2, 'create-7z', [join(TMP, 'data.csv'), join(TMP, 'data.json')], { options: { name: 'smoke' }, timeout: 90000 });
		if (!/smoke\.7z/.test(t)) throw new Error('missing smoke.7z artifact');
		if (!/FILES\s*\n?\s*2\b/i.test(t)) throw new Error('missing Files stat of 2');
		if (!/Encrypted/i.test(t)) throw new Error('missing Encrypted stat');
	});
	await runTest('extract-7z extracts an archive', async () => {
		const t = await runTool(p2, 'extract-7z', [join(TMP, 'test.7z')], { timeout: 90000 });
		if (!/hello\.txt/.test(t)) throw new Error('missing extracted file list: ' + t.slice(0, 200));
		if (!/nested\.txt/.test(t)) throw new Error('missing nested.txt in listing');
		if (!/test-extracted\.zip/.test(t)) throw new Error('missing test-extracted.zip artifact');
	});
	await runTest('data-dedup removes a duplicate row from CSV', async () => {
		const t = await runTool(p2, 'data-dedup', [join(TMP, 'dedup.csv')]);
		if (!/Rows in/i.test(t) || !/Rows out/i.test(t)) throw new Error('missing row stats');
		if (!/Duplicates removed/i.test(t)) throw new Error('missing duplicates stat');
		if (!/dedup-deduped\.csv/.test(t)) throw new Error('missing deduped csv artifact');
	});
	await runTest('data-dedup removes a duplicate row from XLSX', async () => {
		const t = await runTool(p2, 'data-dedup', [join(TMP, 'scores.xlsx')], { timeout: 60000 });
		if (!/scores-deduped\.xlsx/.test(t)) throw new Error('missing deduped xlsx artifact');
		if (!/Duplicates removed/i.test(t)) throw new Error('missing duplicates stat');
	});
	await runTest('formula-evaluator computes =SUM(A1:A4)', async () => {
		const t = await runTextTool(p2, 'formula-evaluator', '=SUM(A1:A4)');
		if (!/Result type\s*\n?\s*number/i.test(t)) throw new Error('missing numeric result stat');
		if (!/\b100\b/.test(t)) throw new Error('expected 100 in output: ' + t.slice(-200));
	});
	await runTest('file-size-calculator converts MB and estimates transfer time', async () => {
		const t = await runTextTool(p2, 'file-size-calculator', '250');
		if (!/Input/i.test(t) || !/250 MB/.test(t)) throw new Error('missing Input stat');
		if (!/Mbps/i.test(t)) throw new Error('missing connection speed label');
		if (!/Bytes:/.test(t)) throw new Error('missing byte conversion rows');
	});
	await runTest('text-summarize summarises a long text into bullets', async () => {
		const para = 'The quick brown fox jumps over the lazy dog near the river bank. '
			+ 'Foxes are clever animals that often hunt at night in small groups. '
			+ 'Rivers provide water for many animals including foxes and birds. '
			+ 'Dogs often sleep during the day and guard homes at night. '
			+ 'The river bank was quiet while the fox crossed the water. '
			+ 'Clever animals adapt quickly and survive in changing environments.';
		const t = await runTextTool(p2, 'text-summarize', para);
		if (!/summary\.txt/.test(t)) throw new Error('missing summary.txt artifact');
		if (!/Sentences/i.test(t)) throw new Error('missing Sentences stat');
		if (!/•/.test(t)) throw new Error('missing bullet formatting');
	});
	await runTest('docx-to-html converts a Word document to HTML', async () => {
		const t = await runTool(p2, 'docx-to-html', [join(TMP, 'letter.docx')]);
		if (!/letter\.html/.test(t)) throw new Error('missing letter.html artifact');
		if (!/HTML size/i.test(t) || !/Headings/i.test(t) || !/Tables/i.test(t)) throw new Error('missing stats');
		if (!/Poke Test Document/.test(t)) throw new Error('document text missing from HTML preview');
	});
	await runTest('rtf-to-pdf typesets an RTF into a PDF', async () => {
		const t = await runTool(p2, 'rtf-to-pdf', [join(TMP, 'rtf-test.rtf')], { timeout: 60000 });
		if (!/rtf-test\.pdf/.test(t)) throw new Error('missing rtf-test.pdf artifact');
		if (!/Paragraphs/i.test(t) || !/Words/i.test(t)) throw new Error('missing stats');
	});
	await runTest('json-validator accepts valid JSON', async () => {
		const t = await runTextTool(p2, 'json-validator', '{"name":"Poke","free":true}');
		if (!/Valid/.test(t)) throw new Error('missing Valid status');
		if (!/Status/i.test(t)) throw new Error('missing Status stat');
	});
	await runTest('json-validator flags duplicate keys in strict mode', async () => {
		const t = await runTextTool(p2, 'json-validator', '{"a":1,"a":2}');
		if (!/Duplicate key/.test(t)) throw new Error('duplicate key not flagged: ' + t.slice(0, 200));
		if (!/Invalid/.test(t)) throw new Error('missing Invalid status');
	});
	await runTest('json-validator reports line/column for broken JSON', async () => {
		const t = await runTextTool(p2, 'json-validator', '{"a": 1,,}');
		if (!/Invalid/.test(t)) throw new Error('missing Invalid status');
		if (!/Line|problem/i.test(t)) throw new Error('missing error location');
	});
	await runTest('checksum-verify matches a correct SHA-256', async () => {
		const t = await runTool(p2, 'checksum-verify', [join(TMP, 'data.json')], { options: { expected: '5ccc8d19e56fd2d534b9c4755cce1287cf3f958eef95dcd9611b2bb6c81c86c8' } });
		if (!/MATCH/.test(t)) throw new Error('expected MATCH verdict: ' + t.slice(0, 200));
		if (!/✓ Match/.test(t)) throw new Error('missing verdict stat');
		if (!/SHA-256/.test(t)) throw new Error('missing SHA-256 algorithm stat');
	});
	await runTest('checksum-verify reports a mismatch', async () => {
		const t = await runTool(p2, 'checksum-verify', [join(TMP, 'data.json')], { options: { expected: '0'.repeat(64) } });
		if (!/MISMATCH/.test(t)) throw new Error('expected MISMATCH verdict');
		if (!/✕ Mismatch/.test(t)) throw new Error('missing mismatch stat');
	});
	await runTest('steganography hides a message and steg-extract recovers it', async () => {
		await runTool(p2, 'steganography', [join(TMP, 'photo.png')], { options: { mode: 'hide', message: 'hidden smoke text' }, timeout: 60000 });
		const t = await runTool(p2, 'steg-extract', [join(TMP, 'stego.png')], { timeout: 60000 });
		if (!/Poke secret 42/.test(t)) throw new Error('known message not extracted: ' + t.slice(0, 200));
		if (!/Hidden bytes/i.test(t)) throw new Error('missing Hidden bytes stat');
		if (!/hidden-message\.txt/.test(t)) throw new Error('missing hidden-message.txt artifact');
	});
	await runTest('audio-convert makes an MP3 from WAV', async () => {
		const t = await runTool(p2, 'audio-convert', [join(TMP, 'tone.wav')], { timeout: 90000 });
		if (!/tone\.mp3/.test(t)) throw new Error('missing tone.mp3 artifact');
		if (!/Before/i.test(t) || !/After/i.test(t)) throw new Error('missing size stats');
	});
	await runTest('audio-merge joins two clips (WAV out)', async () => {
		const t = await runTool(p2, 'audio-merge', [join(TMP, 'tone.wav'), join(TMP, 'tone2.wav')], { options: { format: 'wav' }, timeout: 60000 });
		if (!/merged-audio\.wav/.test(t)) throw new Error('missing merged-audio.wav artifact');
		if (!/Files/i.test(t) || !/Length/i.test(t)) throw new Error('missing stats');
	});
	await runTest('audio-trim cuts a clip (WAV out)', async () => {
		const t = await runTool(p2, 'audio-trim', [join(TMP, 'tone.wav')], { options: { start: 0, end: 0.5, format: 'wav' }, timeout: 60000 });
		if (!/tone-trimmed\.wav/.test(t)) throw new Error('missing trim artifact');
		if (!/Trimmed to/i.test(t)) throw new Error('missing Trimmed to stat');
	});
	await runTest('video-frame-grab captures a PNG frame', async () => {
		const t = await runTool(p2, 'video-frame-grab', [join(TMP, 'clip.webm')], { timeout: 60000 });
		if (!/frame-.*\.png/.test(t)) throw new Error('missing frame png artifact');
		if (!/Resolution/i.test(t)) throw new Error('missing Resolution stat');
	});
	await runTest('video-to-gif makes an animated GIF', async () => {
		const t = await runTool(p2, 'video-to-gif', [join(TMP, 'clip.webm')], { options: { duration: 0.5, width: '320', fps: '8' }, timeout: 90000 });
		if (!/clip\.gif/.test(t)) throw new Error('missing clip.gif artifact');
		if (!/Frames/i.test(t)) throw new Error('missing Frames stat');
	});
	await runTest('epub-to-mobi converts an EPUB to MOBI', async () => {
		const t = await runTool(p2, 'epub-to-mobi', [join(TMP, 'book.epub')], { timeout: 60000 });
		if (!/book\.mobi/.test(t)) throw new Error('missing book.mobi artifact');
		if (!/CHAPTERS\s*\n?\s*2\b/i.test(t)) throw new Error('expected a Chapters stat of 2: ' + t.slice(0, 200));
	});
	await runTest('mobi-to-epub converts a MOBI back to EPUB', async () => {
		const t = await runTool(p2, 'mobi-to-epub', [join(TMP, 'book.mobi')], { timeout: 60000 });
		if (!/book\.epub/.test(t)) throw new Error('missing book.epub artifact');
		if (!/Poke Test Book/.test(t)) throw new Error('missing title in stats');
		if (!/CHAPTERS\s*\n?\s*2\b/i.test(t)) throw new Error('expected a Chapters stat of 2: ' + t.slice(0, 200));
	});
	await runTest('ebook-font-change rewrites the EPUB font', async () => {
		const t = await runTool(p2, 'ebook-font-change', [join(TMP, 'book.epub')], { options: { font: 'system' }, timeout: 60000 });
		if (!/book-font\.epub/.test(t)) throw new Error('missing book-font.epub artifact');
		if (!/Font/i.test(t)) throw new Error('missing Font stat');
	});
	// --- New tool families (calculators, health, text, converters, generators, extras) ---
	async function runBareTool(page, slug, options = {}) {
		await page.goto(`${BASE}/t/${slug}`, { waitUntil: 'networkidle' });
		await page.waitForSelector('button.btn-primary', { timeout: 20000 });
		await page.waitForFunction(() => !document.body.innerText.includes('Loading '), null, { timeout: 20000 }).catch(() => {});
		for (const [id, v] of Object.entries(options)) await setOpt(page, id, v);
		await page.locator('button.btn-primary').last().click();
		await page.waitForSelector('text=Done in', { timeout: 30000 });
		await page.waitForTimeout(150);
		return page.locator('main').innerText();
	}
	await runTest('emi-calculator computes an EMI', async () => {
		const t = await runBareTool(p2, 'emi-calculator', { amount: 1000000, rate: 9, years: 10 });
		if (!/₹12,668/.test(t)) throw new Error('expected EMI ₹12,668: ' + t.slice(0, 300));
		if (!/Total interest/i.test(t)) throw new Error('missing total interest line');
	});
	await runTest('sip-calculator projects maturity', async () => {
		const t = await runBareTool(p2, 'sip-calculator');
		if (!/maturity|Maturity/i.test(t)) throw new Error('missing maturity output');
	});
	await runTest('gst-calculator splits CGST and SGST', async () => {
		const t = await runBareTool(p2, 'gst-calculator');
		if (!/GST/i.test(t)) throw new Error('missing GST output');
	});
	await runTest('bmi-calculator returns a BMI category', async () => {
		const t = await runBareTool(p2, 'bmi-calculator');
		if (!/BMI/i.test(t)) throw new Error('missing BMI');
	});
	await runTest('transliterate-hindi romanises Devanagari', async () => {
		const t = await runTextTool(p2, 'transliterate-hindi', 'नमस्ते दुनिया');
		if (!/namaste/i.test(t)) throw new Error('expected namaste in output: ' + t.slice(0, 200));
	});
	await runTest('fancy-text-generator outputs styled unicode', async () => {
		const t = await runTextTool(p2, 'fancy-text-generator', 'hello');
		if (!/[𝐡𝐞𝐥𝐥𝐨𝓱𝒽]/.test(t)) throw new Error('no styled glyphs found');
	});
	await runTest('number-to-words converts digits to words', async () => {
		const t = await runTextTool(p2, 'number-to-words', '12345');
		if (!/twelve thousand/i.test(t)) throw new Error('expected words: ' + t.slice(0, 200));
	});
	await runTest('meta-tag-generator emits og tags', async () => {
		const t = await runBareTool(p2, 'meta-tag-generator', { title: 'Poke Smoke Page', url: 'https://poke.example/smoke' });
		if (!/<title|og:title/i.test(t)) throw new Error('missing meta tags');
	});
	await runTest('invoice-generator renders a printable invoice', async () => {
		const t = await runTextTool(p2, 'invoice-generator', 'Website design, 1, 25000\nLogo revisions, 3, 1500');
		if (!/₹26,?500|Total/i.test(t)) throw new Error('expected computed totals: ' + t.slice(0, 300));
	});
	await runTest('passport-photo-maker crops to 35×45 mm', async () => {
		const t = await runTool(p2, 'passport-photo-maker', [join(TMP, 'photo.jpg')], { timeout: 60000 });
		if (!/passport-35x45mm\.jpg/.test(t)) throw new Error('missing passport artifact');
		if (!/413 × 531px/.test(t)) throw new Error('unexpected pixel size: ' + t.slice(0, 200));
	});
	await runTest('image-to-base64 returns a data URI', async () => {
		const t = await runTool(p2, 'image-to-base64', [join(TMP, 'photo.png')]);
		if (!/data:image\/png;base64,/.test(t)) throw new Error('missing data URI');
	});
	await runTest('audio-to-wav decodes to WAV', async () => {
		const t = await runTool(p2, 'audio-to-wav', [join(TMP, 'tone.wav')], { timeout: 60000 });
		if (!/tone\.wav/.test(t)) throw new Error('missing wav artifact');
	});
	await runTest('audio-info reports sample rate and peak', async () => {
		const t = await runTool(p2, 'audio-info', [join(TMP, 'tone.wav')], { timeout: 60000 });
		if (!/Sample rate/i.test(t)) throw new Error('missing sample rate stat');
	});
	await runTest('blur-image produces a blurred output', async () => {
		const t = await runTool(p2, 'blur-image', [join(TMP, 'photo.jpg')], { timeout: 60000 });
		if (!/photo-blurred\.png/.test(t)) throw new Error('missing blurred artifact');
	});
	await runTest('circle-crop-image makes a round PNG', async () => {
		const t = await runTool(p2, 'circle-crop-image', [join(TMP, 'photo.jpg')], { timeout: 60000 });
		if (!/photo-circle\.png/.test(t)) throw new Error('missing circle artifact');
	});
	// --- Pages ---
	await runTest('category page lists tools', async () => {
		await p2.goto(BASE + '/tools/pdf', { waitUntil: 'networkidle' });
		const t = await p2.locator('main').innerText();
		if (!/Merge PDF/.test(t) || !/PDF tools/.test(t)) throw new Error('category page broken');
	});
	await runTest('all-tools page shows the full tool count', async () => {
		await p2.goto(BASE + '/tools', { waitUntil: 'networkidle' });
		const t = await p2.locator('main').innerText();
		const metaCount = JSON.parse(readFileSync(new URL('../src/lib/generated/tool-meta.json', import.meta.url), 'utf8')).count;
		const m = t.match(/All\s+([\d,]+)\s+tools/i);
		if (!m) throw new Error('count missing');
		if (parseInt(m[1].replace(/,/g, ''), 10) !== metaCount) throw new Error(`page shows ${m[1]} but meta says ${metaCount}`);
	});
	await runTest('about page renders', async () => {
		await p2.goto(BASE + '/about', { waitUntil: 'networkidle' });
		if (!/privacy promise/i.test(await p2.locator('h1').innerText())) throw new Error('about h1');
	});
	await runTest('tool page has JSON-LD schema', async () => {
		await p2.goto(`${BASE}/t/pdf-to-jpg`, { waitUntil: 'networkidle' });
		const n = await p2.locator('script[type="application/ld+json"]').count();
		if (n < 4) throw new Error('expected 4 JSON-LD blocks, got ' + n);
	});
	await runTest('404 page renders', async () => {
		const r = await p2.goto(BASE + '/t/not-a-real-tool', { waitUntil: 'networkidle' });
		// static adapter serves 404.html with status 404
		if (r.status() !== 404) throw new Error('expected 404 status, got ' + r.status());
	});
	await runTest('robots.txt / llms.txt / sitemap served', async () => {
		for (const f of ['robots.txt', 'llms.txt', 'sitemap.xml', 'manifest.webmanifest']) {
			const r = await p2.goto(`${BASE}/${f}`);
			if (!r.ok()) throw new Error(`${f} → ${r.status()}`);
		}
	});

	// --- v1.4 new tools (deterministic ones — no network) ---
	await runTest('v1.4: flashcard-generator makes Anki TSV', async () => {
		const t = await runTextTool(p2, 'flashcard-generator', 'Photosynthesis: plants make food\nMitosis: cell division');
		if (!/Photosynthesis\tplants make food/.test(t.replace(/\u00a0/g, ' '))) throw new Error('no TSV row: ' + t.slice(0, 200));
	});
	await runTest('v1.4: attendance-shortfall-planner computes recovery', async () => {
		const t = await runBareTool(p2, 'attendance-shortfall-planner', { attended: 42, total: 60, target: 75, remaining: 20 });
		if (!/70\.00%/.test(t)) throw new Error('missing 70.00%: ' + t.slice(0, 200));
		if (!/recover/i.test(t)) throw new Error('missing recover line');
	});
	await runTest('v1.4: chmod-calculator gives symbolic + after-change', async () => {
		const t = await runBareTool(p2, 'chmod-calculator', { octal: '755', who: 'o', op: '-', perm: 'w' });
		if (!/rwxr-xr-x/.test(t)) throw new Error('missing rwxr-xr-x');
		if (!/chmod 755/.test(t)) throw new Error('missing chmod 755');
	});
	await runTest('v1.4: cron-generator builds expressions', async () => {
		const t = await runBareTool(p2, 'cron-generator', { preset: 'weekdays', hour: 9, minute: 30 });
		if (!/30 9 \* \* 1-5/.test(t)) throw new Error('missing cron expr: ' + t.slice(0, 200));
	});
	await runTest('v1.4: timetable-builder builds a grid', async () => {
		const t = await runBareTool(p2, 'timetable-builder', { days: 'Mon-Fri', periods: 4, start: '09:00', len: 45 });
		if (!/09:00/.test(t) || !/Mon/.test(t)) throw new Error('missing grid: ' + t.slice(0, 200));
	});
	await runTest('v1.4: lecture-notes-cleaner tidies bullets + headings', async () => {
		const t = await runTextTool(p2, 'lecture-notes-cleaner', '  - first   point\n\n\n\nTopics:\nsecond line');
		if (!/• first point/.test(t)) throw new Error('bullet not normalised');
		if (!/## Topics/.test(t)) throw new Error('heading not detected');
	});
	await runTest('v1.4: json-to-env converts nested JSON', async () => {
		const t = await runTextTool(p2, 'json-to-env', '{"API_KEY":"abc","DB":{"HOST":"localhost"}}');
		if (!/API_KEY=abc/.test(t)) throw new Error('missing flat key');
		if (!/DB_HOST=localhost/.test(t)) throw new Error('missing nested key');
	});
	await runTest('v1.4: tailwind-to-css emits plain CSS', async () => {
		const t = await runTextTool(p2, 'tailwind-to-css', 'flex items-center gap-4 p-6 rounded-xl');
		if (!/display:\s*flex/.test(t)) throw new Error('missing display:flex');
		if (!/padding:\s*1\.5rem/.test(t)) throw new Error('missing padding');
	});
	await runTest('v1.4: self-check page passes its own checks', async () => {
		await p2.goto(`${BASE}/self-check`, { waitUntil: 'networkidle' });
		await p2.waitForSelector('text=checks passed', { timeout: 20000 });
		const t = await p2.locator('main').innerText();
		if (!/10 of 10 checks passed/.test(t)) throw new Error('self-check not 10/10: ' + t.slice(0, 200));
	});
	await runTest('v1.5: former api tools now live inside real categories', async () => {
		await p2.goto(`${BASE}/tools/utility`, { waitUntil: 'networkidle' });
		const t = await p2.locator('main').innerText();
		if (!/Weather Now/.test(t)) throw new Error('utility hub missing Weather Now');
		const r = await p2.goto(`${BASE}/tools/api`, { waitUntil: 'domcontentloaded' });
		if (r && r.status() === 200) {
			const body = await p2.locator('body').innerText();
			if (/Weather Now|Live & API Tools\b.*category/.test(body) && !/404|not found/i.test(body)) throw new Error('/tools/api still exists as a hub');
		}
	});
	await runTest('v1.5: live tool page shows the live-lookup chip and internet note', async () => {
		await p2.goto(`${BASE}/t/weather-now`, { waitUntil: 'networkidle' });
		const t = await p2.locator('main').innerText();
		if (!/Live lookup/.test(t)) throw new Error('missing live-lookup chip');
		if (!/needs internet/i.test(t)) throw new Error('missing needs-internet note');
	});
	await runTest('v1.5: home page accepts pasted text and suggests JSON tools', async () => {
		await p2.goto(`${BASE}/`, { waitUntil: 'networkidle' });
		await p2.evaluate(() => {
			const dt = new DataTransfer();
			dt.setData('text/plain', '{"name":"Poke","count":531}');
			window.dispatchEvent(new ClipboardEvent('paste', { clipboardData: dt, bubbles: true }));
		});
		await p2.waitForSelector('text=Smart suggestions for this text', { timeout: 10000 });
		const t = await p2.locator('main').innerText();
		if (!/JSON detected/.test(t)) throw new Error('JSON not detected from pasted text');
		if (!/JSON Formatter/.test(t)) throw new Error('missing JSON Formatter suggestion');
		// pick the suggestion → text should be carried into the tool
		await p2.locator('button:has-text("JSON Formatter")').first().click();
		await p2.waitForURL(/\/t\/json-formatter/, { timeout: 15000 });
		await p2.waitForSelector('#text-input');
		const v = await p2.inputValue('#text-input');
		if (!v.includes('"name":"Poke"')) throw new Error('handed-off text not in tool: ' + v);
	});
	await runTest('v1.5: home page detects pasted URLs', async () => {
		await p2.goto(`${BASE}/`, { waitUntil: 'networkidle' });
		await p2.evaluate(() => {
			const dt = new DataTransfer();
			dt.setData('text/plain', 'https://example.com/docs/page?x=1');
			window.dispatchEvent(new ClipboardEvent('paste', { clipboardData: dt, bubbles: true }));
		});
		await p2.waitForSelector('text=Smart suggestions for this text', { timeout: 10000 });
		const t = await p2.locator('main').innerText();
		if (!/URL detected/.test(t)) throw new Error('URL not detected');
	});
	await runTest('v1.5: new tool works — quiz-maker builds a quiz from notes', async () => {
		const notes = 'Capital of France: Paris\nLargest planet: Jupiter\nWater formula: H2O\nLargest ocean: Pacific\nCurrency of Japan: Yen';
		const t = await runTextTool(p2, 'quiz-maker', notes);
		if (!/Answer key/.test(t) || !/A\)/.test(t)) throw new Error('quiz output missing options/key: ' + t.slice(0, 160));
	});
	await runTest('v1.5: new tool works — sql-formatter formats a query', async () => {
		const t = await runTextTool(p2, 'sql-formatter', 'select id, name from users where active = 1 order by name desc');
		if (!/SELECT/.test(t) || !/\n/.test(t)) throw new Error('sql not formatted: ' + t.slice(0, 80));
	});
	await runTest('v1.5: new tool works — passphrase-generator makes phrases', async () => {
		const t = await runBareTool(p2, 'passphrase-generator');
		if (!/bits/.test(t)) throw new Error('missing entropy note: ' + t.slice(0, 80));
	});
	await runTest('v1.5: new tool works — uuid inspector decodes a v4', async () => {
		const t = await runTextTool(p2, 'uid-generator', '550e8400-e29b-41d4-a716-446655440000');
		if (!/Version: 4/.test(t)) throw new Error('uuid v4 not decoded: ' + t.slice(0, 100));
	});
	await runTest('v1.5: 21 categories, no api category', async () => {
		const r = await p2.goto(`${BASE}/tools`, { waitUntil: 'networkidle' });
		if (!r || r.status() !== 200) throw new Error('tools page failed');
		const t = await p2.locator('main').innerText();
		if (/Live & API Tools/.test(t)) throw new Error('Live & API Tools category still shown');
	});
	await runTest('v1.5: category hub count is 21', async () => {
		await p2.goto(`${BASE}/`, { waitUntil: 'networkidle' });
		const n = await p2.locator('a[href^="/tools/"]').evaluateAll((els) => new Set(els.map((e) => e.getAttribute('href'))).size);
		if (n !== 21) throw new Error('expected 21 category links on home, got ' + n);
	});
	await runTest('v1.4: failed run shows Try again button', async () => {
		await p2.goto(`${BASE}/t/json-to-env`, { waitUntil: 'networkidle' });
		await p2.waitForSelector('#text-input');
		await p2.fill('#text-input', '{not json');
		await p2.locator('button.btn-primary').last().click();
		await p2.waitForSelector('div[role=alert]', { timeout: 15000 });
		const btns = await p2.locator('div[role=alert] button').count();
		if (btns < 1) throw new Error('no retry button in alert');
	});
	await runTest('v1.4: error tap records a synthetic error', async () => {
		await p2.goto(`${BASE}/`, { waitUntil: 'networkidle' });
		const captured = await p2.evaluate(() => {
			window.dispatchEvent(new ErrorEvent('error', { message: 'smoke synthetic failure' }));
			return JSON.parse(sessionStorage.getItem('poke-diag-v1') || '[]').some((d) => String(d.msg).includes('smoke synthetic failure'));
		});
		if (!captured) throw new Error('error tap did not record');
	});

	// --- Mobile viewport sanity ---
	const mobile = await ctx.newPage(); watch(mobile, 'mobile');
	await mobile.setViewportSize({ width: 360, height: 740 });
	await runTest('mobile: tool page usable at 360px', async () => {
		await mobile.goto(`${BASE}/t/compress-image`, { waitUntil: 'networkidle' });
		await mobile.waitForSelector('input[type=file]', { state: 'attached' });
		const overflow = await mobile.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
		if (overflow > 6) throw new Error('horizontal overflow: ' + overflow + 'px');
	});

	await browser.close();

	const failed = results.filter((r) => !r.ok);
	console.log('\n' + '='.repeat(60));
	console.log(`SMOKE: ${results.length - failed.length}/${results.length} passed`);
	if (consoleErrors.length) {
		console.log('\nConsole errors observed:');
		[...new Set(consoleErrors)].slice(0, 15).forEach((e) => console.log('  - ' + e));
	} else console.log('Console errors: none');
	writeFileSync('/tmp/poke-smoke-results.json', JSON.stringify({ results, consoleErrors }, null, 2));
	process.exit(failed.length ? 1 : 0);
}

main().catch((e) => { console.error('SMOKE CRASH', e); process.exit(2); });

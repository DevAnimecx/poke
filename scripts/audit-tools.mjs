/**
 * Full-surface audit: drives every one of the 531 tools in the built site with
 * headless Chromium and a real file/text input, then reports which tools
 * produced a result, errored, or timed out.
 *
 * Usage:
 *   npm run build && npm run preview        # in one terminal
 *   node scripts/audit-tools.mjs           # in another
 *
 * Env:
 *   BASE=http://localhost:4173             preview URL
 *   WORKERS=4                              parallel browser contexts
 *   CHROME_PATH=/path/to/chrome            override browser binary
 *   POKE_AUDIT_TMP=<dir>                   fixture/output directory
 *
 * Fixtures: compact binary samples live in scripts/audit-fixtures/; PDFs, WAVs,
 * WOFF and big.bin are synthesised locally on first run. Output is written to
 * <POKE_AUDIT_TMP>/audit-results.json.
 */
import { createRequire } from 'node:module';
import { readFileSync, writeFileSync, existsSync, mkdirSync, copyFileSync, readdirSync, statSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright-core');
const ROOT = fileURLToPath(new URL('..', import.meta.url));
const BASE = process.env.BASE || 'http://localhost:4173';
const WORK = process.env.POKE_AUDIT_TMP || join(tmpdir(), 'poke-audit');
const FIX = join(WORK, 'fix');
const DL = join(FIX, 'dl');
const OUT = join(WORK, 'audit-results.json');
const WORKERS = Number(process.env.WORKERS || 4);
const META = JSON.parse(readFileSync(join(ROOT, 'src/lib/generated/tool-meta.json'), 'utf8'));

function findChrome() {
	if (process.env.CHROME_PATH) return process.env.CHROME_PATH;
	const candidates = [
		'C:/Program Files/Google/Chrome/Application/chrome.exe',
		'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe',
		'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
		'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
		'/usr/bin/google-chrome',
		'/usr/bin/google-chrome-stable',
		'/usr/bin/chromium',
		'/usr/bin/chromium-browser'
	];
	const hit = candidates.find((c) => existsSync(c));
	if (!hit) throw new Error('No Chrome/Chromium found. Set CHROME_PATH to your browser binary.');
	return hit;
}

// ---------- fixture synthesis ----------
const TEXT_FIXTURES = {
	'valid.json': JSON.stringify({ name: 'Poke', count: 531, tags: ['fast', 'local'], items: [{ id: 1, price: 12.5 }, { id: 2, price: 7 }], active: true }, null, 2),
	'array.json': JSON.stringify([{ name: 'Ada', score: 99 }, { name: 'Alan', score: 87 }]),
	'sample.csv': 'name,score,team\nAda,99,Math\nAlan,87,Science\nGrace,92,Math\n',
	'notes.txt': 'Hello from Poke.\nThis is a small test file for local tools.\nPoke never uploads your files.\n',
	'sample.md': '# Poke\n\nHello **world**! This is a test document with a [link](https://example.com).\n\n- One item\n- Two items\n',
	'sample.html': '<!doctype html><html><head><title>Poke</title></head><body><h1>Hello</h1><p>Some <b>bold</b> text and a <a href="https://example.com">link</a>.</p></body></html>',
	'sample.css': ':root { --brand: #8b70f0; --radius: 12px; }\nbody { margin: 0; font-family: Inter, sans-serif; }\n.card .title:hover { color: var(--brand); }\n',
	'sample.js': "function hi(name) {\n  // greet\n  return `Hello, ${name}!`;\n}\nconsole.log(hi('Poke'));\n",
	'sample.xml': '<?xml version="1.0"?><book id="1"><title>Poke</title><author>Ada</author></book>',
	'sample.yaml': 'name: poke\nfeatures:\n  - local\n  - fast\nenabled: true\n',
	'sample.svg': '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120" width="120" height="120"><rect width="120" height="120" rx="20" fill="#8b70f0"/><circle cx="60" cy="60" r="28" fill="#35c9e8"/></svg>',
	'sample.obj': 'v 0 0 0\nv 1 0 0\nv 0 1 0\nf 1 2 3\n',
	'sample.stl': 'solid tri\nfacet normal 0 0 1\nouter loop\nvertex 0 0 0\nvertex 1 0 0\nvertex 0 1 0\nendloop\nendfacet\nendsolid tri\n',
	'sample.ics': 'BEGIN:VCALENDAR\r\nVERSION:2.0\r\nBEGIN:VEVENT\r\nUID:1\r\nDTSTART:20261214T100000Z\r\nDTEND:20261214T110000Z\r\nSUMMARY:Poke Test\r\nEND:VEVENT\r\nEND:VCALENDAR\r\n',
	'rtf-test.rtf': '{\\rtf1\\ansi\\deff0 {\\fonttbl {\\f0 Helvetica;}}\\f0\\fs24 Hello RTF world.\\par Second paragraph here.}',
	'sample.srt': '1\n00:00:01,000 --> 00:00:03,000\nHello from Poke subtitles.\n',
	'subs.srt': '1\n00:00:00,500 --> 00:00:02,000\nHello from Poke.\n',
	'subs-lf.srt': '1\n00:00:00,500 --> 00:00:02,000\nHello from Poke.\n',
	'contacts.csv': 'name,phone,email\nAda Lovelace,555-0100,ada@example.com\nAlan Turing,555-0101,alan@example.com\n'
};
TEXT_FIXTURES['sample.srt'] = TEXT_FIXTURES['subs.srt'];

function makeWav(freq, secs, rate = 22050) {
	const n = Math.floor(rate * secs);
	const buf = Buffer.alloc(44 + n * 2);
	buf.write('RIFF', 0);
	buf.writeUInt32LE(36 + n * 2, 4);
	buf.write('WAVEfmt ', 8);
	buf.writeUInt32LE(16, 16);
	buf.writeUInt16LE(1, 20);
	buf.writeUInt16LE(1, 22);
	buf.writeUInt32LE(rate, 24);
	buf.writeUInt32LE(rate * 2, 28);
	buf.writeUInt16LE(2, 32);
	buf.writeUInt16LE(16, 34);
	buf.write('data', 36);
	buf.writeUInt32LE(n * 2, 40);
	for (let i = 0; i < n; i++) buf.writeInt16LE(Math.round(12000 * Math.sin((2 * Math.PI * freq * i) / rate)), 44 + i * 2);
	return buf;
}

async function ensureFixtures() {
	mkdirSync(DL, { recursive: true });
	const src = join(ROOT, 'scripts/audit-fixtures');
	for (const name of readdirSync(src)) {
		const dst = join(FIX, name);
		if (!existsSync(dst)) copyFileSync(join(src, name), dst);
	}
	for (const [name, content] of Object.entries(TEXT_FIXTURES)) {
		const dst = join(FIX, name);
		if (!existsSync(dst)) writeFileSync(dst, content);
	}
	if (!existsSync(join(FIX, 'tone.wav'))) writeFileSync(join(FIX, 'tone.wav'), makeWav(440, 1.0));
	if (!existsSync(join(FIX, 'tone2.wav'))) writeFileSync(join(FIX, 'tone2.wav'), makeWav(660, 0.5));
	if (!existsSync(join(FIX, 'big.bin'))) {
		const b = Buffer.alloc(300 * 1024);
		for (let i = 0; i < b.length; i++) b[i] = (i * 31 + (i >> 3)) & 255;
		writeFileSync(join(FIX, 'big.bin'), b);
	}
	// PDFs via pdf-lib
	if (!existsSync(join(FIX, 'a.pdf')) || !existsSync(join(FIX, 'b.pdf')) || !existsSync(join(FIX, 'text.pdf'))) {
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
		await makePdf(join(FIX, 'a.pdf'), 2, 'Alpha');
		await makePdf(join(FIX, 'b.pdf'), 1, 'Beta');
		await makePdf(join(FIX, 'text.pdf'), 3, 'Report');
	}
	// PDF with embedded JPEG + PNG (pdf-extract-images)
	if (!existsSync(join(FIX, 'with-images.pdf'))) {
		const { PDFDocument, StandardFonts } = await import('pdf-lib');
		const doc = await PDFDocument.create();
		const font = await doc.embedFont(StandardFonts.Helvetica);
		const p1 = doc.addPage([400, 300]);
		p1.drawText('Page with an image', { x: 40, y: 260, size: 16, font });
		const jpg = await doc.embedJpg(new Uint8Array(readFileSync(join(FIX, 'photo.jpg'))));
		p1.drawImage(jpg, { x: 40, y: 40, width: 240, height: 180 });
		const png = await doc.embedPng(new Uint8Array(readFileSync(join(FIX, 'small.png'))));
		const p2 = doc.addPage([400, 300]);
		p2.drawImage(png, { x: 40, y: 100, width: 64, height: 64 });
		p2.drawImage(jpg, { x: 120, y: 40, width: 240, height: 180 });
		writeFileSync(join(FIX, 'with-images.pdf'), await doc.save());
	}
	// WOFF from the bundled subset TTF
	if (!existsSync(join(FIX, 'font.woff'))) {
		const { Font } = await import('fonteditor-core');
		const ttf = readFileSync(join(FIX, 'font.ttf'));
		const font = Font.create(ttf.buffer.slice(ttf.byteOffset, ttf.byteOffset + ttf.byteLength), { type: 'ttf', hinting: false });
		const woff = font.write({ type: 'woff', toBuffer: false });
		const bytes = woff instanceof ArrayBuffer ? new Uint8Array(woff) : new Uint8Array(woff.buffer ?? woff);
		writeFileSync(join(FIX, 'font.woff'), bytes);
	}
}

await ensureFixtures();
const p = (name) => {
	const f = join(FIX, name);
	if (!existsSync(f)) throw new Error('missing fixture ' + name);
	return f;
};

// ---------- per-tool inputs ----------
const longText = ('Poke is a private file toolkit that runs entirely inside your browser. ' + 'Every PDF, image, video and document tool works on your own device, so your files are never uploaded to a server. ').repeat(6);
const openapi = JSON.stringify({ openapi: '3.0.0', info: { title: 'Poke API', version: '1.0.0', description: 'Test spec' }, paths: { '/tools': { get: { summary: 'List tools', responses: { 200: { description: 'ok' } } } } } });
const pngB64 = readFileSync(p('tiny.b64'), 'utf8').trim();

const EXTRA = {
	'qr-code-generator': { text: 'https://usepoke.vercel.app', saveAs: 'qr.png' },
	'zip-password': { files: [p('notes.txt'), p('valid.json')], opts: { password: 'Poke-test-pass-123' }, saveAs: 'secure.zip' },
	'aes-encrypt-file': { files: [p('notes.txt')], opts: { password: 'Poke-test-pass-123' }, saveAs: 'secret.pokeaes' },
	'steganography': { files: [p('photo.png')], opts: { mode: 'hide', message: 'Hello from Poke' }, saveAs: 'stego.png' },
	'protect-pdf': { files: [p('a.pdf')], opts: { password: 'Poke-Strong-Pass-123' }, saveAs: 'protected.pdf' },
	'unlock-pdf': { files: [DL + '/protected.pdf'], opts: { password: 'Poke-Strong-Pass-123' } },
	'archive-password-remove': { files: [DL + '/secure.zip'], opts: { password: 'Poke-test-pass-123' } },
	'pdf-delete-pages': { files: [p('a.pdf')], opts: { pages: '1' } },
	'extract-audio': { files: [p('av.mp4')], opts: { format: 'mp3' } },
	'video-audio-extract': { files: [p('av.webm')] },
	'video-merge': { files: [p('av.webm'), p('av2.webm')] },
	'video-subtitles': { files: [p('clip.webm'), p('subs-lf.srt')] },
	'qr-code-reader': { files: [DL + '/qr.png'] },
	'barcode-read': { files: [DL + '/qr.png'] },
	'roman-numerals': { text: 'XIV' },
	'word-to-pdf': { files: [p('letter.docx')] },
	'text-compare': { text: 'Hello\nWorld', opts: { modified: 'Hello\nPoke' } },
	'hmac-generate': { text: 'payload to sign', opts: { key: 'super-secret-key' } },
	'aes-encrypt': { text: 'secret message', opts: { password: 'Poke-Strong-Pass-123' } },
	'aes-decrypt-file': { files: [DL + '/secret.pokeaes'], opts: { password: 'Poke-test-pass-123' } },
	'file-split-rejoin': { files: [p('big.bin')], opts: { mode: 'split', size: '0.1' } },
	'svg-optimize': { text: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120" width="120" height="120"><!-- note --><rect width="120.000" height="120" rx="20.5" fill="#8b70f0"/><circle cx="60" cy="60" r="28.25" fill="#35c9e8"/></svg>' },
	'api-doc-preview': { text: openapi },
	'steg-extract': { files: [DL + '/stego.png'] },
	'text-summarize': { text: longText },
	'pdf-extract-images': { files: [p('with-images.pdf')] },
	'screenshot-to-code': { files: [p('ocr-text.png')] },
	'average-calculator': { text: '12, 15, 15, 18, 22, 25' },
	'fancy-text-generator': { text: 'Hello Poke' },
	'bold-text-generator': { text: 'Hello Poke' },
	'italic-text-generator': { text: 'Hello Poke' },
	'small-text-generator': { text: 'Hello Poke' },
	'mirror-text-generator': { text: 'Hello Poke' },
	'zalgo-text-generator': { text: 'Hello Poke' },
	'wide-text-generator': { text: 'Hello Poke' },
	'cursed-text-generator': { text: 'Hello Poke' },
	'keyword-density-checker': { text: longText },
	'find-replace': { text: 'Hello Poke world', opts: { find: 'Poke', replace: 'Friend' } },
	'profanity-filter': { text: 'This is a damn good test', opts: { words: 'damn, hell' } },
	'military-time-converter': { text: '14:30' },
	'timesheet-calculator': { text: '09:00, 17:30\n09:00, 18:00' },
	'any-base-converter': { text: '255' },
	'slogan-generator': { text: 'Poke, a private file toolkit that works in your browser' },
	'domain-name-generator': { text: 'poke' },
	'social-profile-qr-generator': { text: '@usepoke' },
	'batch-watermark-images': { files: [p('photo.png'), p('photo.jpg')] },
	'assertion-generator': { text: 'Social media shortens attention spans.' },
	'citation-generator': { text: 'https://example.com', opts: { type: 'web', style: 'apa', title: 'Example Domain', author: 'Example Author', year: '2026', url: 'https://example.com' } },
	'study-plan-generator': { text: 'algebra, geometry, calculus' },
	'formula-sheet': { text: 'quadratic' },
	'resume-bullet-generator': { text: 'managed a team of five developers and shipped a payment feature' },
	'tailwind-to-css': { text: 'flex p-4 text-lg rounded-xl bg-[#fff]' },
	'base64-to-image': { text: pngB64 },
	'pdf-image-watermark': { files: [p('a.pdf'), p('photo.png')] },
	'weather-now': { text: 'London' },
	'weather-forecast-7-day': { text: 'London' },
	'air-quality-check': { text: 'London' },
	'crypto-price-check': { text: 'bitcoin' },
	'dns-lookup': { text: 'example.com' },
	'ip-geolocation': { text: '8.8.8.8' },
	'time-in-city': { text: 'Tokyo' },
	'whois-lookup': { text: 'example.com' },
	'http-status-checker': { text: 'https://api.github.com' },
	'synonym-finder': { text: 'happy' },
	'sha-hash-live': { text: 'Hello Poke' },
	'flashcard-generator': { text: 'mitochondria: powerhouse of the cell\nDNA: genetic material' },
	'exam-countdown': { text: '', opts: { date: '2027-03-15' } },
	'timetable-to-ics': { text: 'Mon, 09:00-10:00, Physics, Room 12\nTue, 11:00-12:30, Maths lab', opts: { from: '2026-12-21', weeks: '4' } },
	'json-diff': { text: '{"a":1}\n---\n{"a":2}' },
	'scientific-notation': { text: '0.000042' },
	'password-entropy': { text: 'Tr0ub4dor&3-CorrectHorse!' },
	'highlight-text': { text: 'The quick brown fox jumps over the lazy dog', opts: { words: 'fox, dog' } },
	'bill-splitter': { text: 'Asha, 1200, 1\nRavi, 0, 1\nMeera, 300, 2' },
	'anagram-checker': { text: 'listen\nsilent' },
	'character-diff': { text: 'Hello Poke world\n---\nHello Poke word' },
	'time-duration-addition': { text: '1:45\n2:30\n0:45' },
	'slug-collision-checker': { text: 'My First Post\nmy-first-post\nMy First Post!' },
	'quiz-maker': { text: 'Capital of France: Paris\nLargest planet: Jupiter\nWater formula: H2O' },
	'weighted-grade-calculator': { text: 'Quizzes, 88, 20\nMidterm, 74, 30\nFinal, 81, 50' },
	'ssl-certificate-checker': { text: 'example.com' },
	'currency-converter-live': { text: '100', opts: { from: 'USD', to: 'EUR' } },
	'wikipedia-summary': { text: 'Photosynthesis' },
	'dictionary-lookup': { text: 'serendipity' }
};

// ---------- prelude: generate chained inputs with downloads enabled ----------
if (!existsSync(DL + '/qr.png') || !existsSync(DL + '/secure.zip') || !existsSync(DL + '/secret.pokeaes') || !existsSync(DL + '/stego.png') || !existsSync(DL + '/protected.pdf')) {
	const b = await chromium.launch({ headless: true, executablePath: findChrome() });
	const c = await b.newContext({ viewport: { width: 1280, height: 900 }, acceptDownloads: true });
	const pg = await c.newPage();
	for (const slug of ['qr-code-generator', 'zip-password', 'aes-encrypt-file', 'steganography', 'protect-pdf']) {
		const o = EXTRA[slug];
		await pg.goto(`${BASE}/t/${slug}`, { waitUntil: 'domcontentloaded', timeout: 25000 });
		await pg.waitForFunction(() => { const m = document.querySelector('main'); return m && !!m.querySelector('button.btn-primary') && !/Loading /.test(m.innerText.slice(0, 40)); }, null, { timeout: 25000 });
		if (o.text && (await pg.locator('#text-input').count())) await pg.locator('#text-input').fill(o.text);
		if (o.files) await pg.locator('main input[type=file]').first().setInputFiles(o.files);
		for (const [k, v] of Object.entries(o.opts || {})) {
			const el = pg.locator('#opt-' + k).first();
			const tag = await el.evaluate((e) => e.tagName + ':' + (e.type || ''));
			if (tag.startsWith('SELECT')) await el.selectOption(String(v)); else await el.fill(String(v));
		}
		let dl = null;
		const onDl = (d) => { if (!dl) dl = d; };
		pg.on('download', onDl);
		await pg.locator('main button.btn-primary').first().click();
		await pg.waitForFunction(() => { const m = document.querySelector('main'); if (!m) return false; const t = m.innerText || ''; return /Done in /.test(t) || !!m.querySelector('[role=alert]'); }, null, { timeout: 60000 }).catch(() => {});
		await pg.waitForTimeout(500);
		if (!dl) {
			const db = pg.locator('main button[aria-label^="Download"]').first();
			if (await db.count()) { await db.click().catch(() => {}); await pg.waitForTimeout(900); }
		}
		pg.off('download', onDl);
		if (dl) { await dl.saveAs(DL + '/' + o.saveAs); console.log('prelude', slug, '->', o.saveAs); }
		else console.log('prelude FAILED for', slug);
	}
	await b.close();
}

// ---------- input selection ----------
function filesFor(t) {
	const o = EXTRA[t.slug];
	if (o?.files) return o.files;
	const i = t.input || {};
	const a = i.accept || '';
	const multi = !!i.multiple;
	const n = Math.max(i.minFiles || 1, multi ? 2 : 1);
	if (t.slug === 'pdf-signature-stamp') return [p('a.pdf'), p('photo.png')];
	if (t.slug === 'audio-playlist-duration') return [p('tone.wav'), p('tone2.wav')];
	let list;
	if (!a) list = [p('notes.txt'), p('valid.json'), p('sample.csv')];
	else if (a === '.pdf,application/pdf') list = [p('a.pdf'), p('b.pdf')];
	else if (a.includes('.pdf') && a.includes('image/png')) list = [p('a.pdf'), p('photo.png')];
	else if (a.includes('.svg')) list = [p('sample.svg')];
	else if (a.startsWith('image/gif')) list = [p('sample.gif')];
	else if (a.startsWith('image/webp')) list = [p('photo.webp')];
	else if (a.includes('image/')) list = [p('photo.png'), p('photo.jpg')];
	else if (a.includes('video/')) list = [p('clip.webm'), p('clip2.webm')];
	else if (a.includes('audio/')) list = [p('tone.wav'), p('tone2.wav')];
	else if (a.includes('epub')) list = [p('book.epub')];
	else if (a.includes('xlsx')) list = [p('scores.xlsx')];
	else if (a.includes('.csv,.xlsx') || a.includes('text/csv')) list = [p('sample.csv')];
	else if (a.includes('application/zip') || a === '.zip') list = [p('test.zip')];
	else if (a.includes('.tar') || a.includes('gzip') || a === '.tgz') list = [p('sample.tar.gz')];
	else if (a.includes('7z')) list = [p('test.7z')];
	else if (a.includes('docx')) list = [p('letter.docx')];
	else if (a.includes('ttf')) list = [a.includes('woff') ? p('font.woff') : p('font.ttf')];
	else if (a.includes('glb')) list = [p('tri.glb')];
	else if (a.includes('rtf')) list = [p('rtf-test.rtf')];
	else if (a.includes('mobi')) list = [p('book.mobi')];
	else list = [p('notes.txt'), p('valid.json')];
	const out = [];
	for (let k = 0; k < n; k++) out.push(list[k % list.length]);
	return out;
}

function textFor(t) {
	const o = EXTRA[t.slug];
	if (o && o.text !== undefined) return o.text;
	const ph = (t.input?.placeholder || '').trim();
	const slug = t.slug;
	if (/html-to-text|text-to-pdf|html-entities|html-/.test(slug)) return readFileSync(p('sample.html'), 'utf8');
	if (/regex/.test(slug)) return 'Hello Poke 123';
	if (/markdown|md-|to-md/.test(slug)) return readFileSync(p('sample.md'), 'utf8');
	if (/^json-to-/.test(slug)) return readFileSync(p('valid.json'), 'utf8');
	if (/^csv-to-/.test(slug)) return readFileSync(p('sample.csv'), 'utf8');
	if (/^xml-to-/.test(slug)) return readFileSync(p('sample.xml'), 'utf8');
	if (/yaml|yml/.test(slug)) return readFileSync(p('sample.yaml'), 'utf8');
	if (/json/.test(slug) && !/to-/.test(slug)) return readFileSync(p('valid.json'), 'utf8');
	if (/json/.test(slug)) return ph || readFileSync(p('valid.json'), 'utf8');
	if (/csv/.test(slug)) return ph || readFileSync(p('sample.csv'), 'utf8');
	if (/xml/.test(slug) && !/to-/.test(slug)) return readFileSync(p('sample.xml'), 'utf8');
	if (/css/.test(slug) && !/generator/.test(slug)) return readFileSync(p('sample.css'), 'utf8');
	if (/js|javascript/.test(slug)) return readFileSync(p('sample.js'), 'utf8');
	if (/sql/.test(slug)) return 'SELECT id, name FROM users WHERE active = 1 ORDER BY name;';
	if (/cron/.test(slug)) return '*/15 9-17 * * 1-5';
	if (/srt|vtt|subtitle/.test(slug)) return readFileSync(p('subs.srt'), 'utf8');
	if (/color|hex|rgb|hsl/.test(slug)) return '#8b70f0';
	if (/date|time|age|days-between/.test(slug) && /calculator/.test(slug)) return '2026-01-01';
	if (/base64/.test(slug)) return 'Hello from Poke!';
	if (/url/.test(slug)) return 'https://usepoke.vercel.app/tools?q=pdf&lang=en';
	if (ph && !ph.startsWith('(') && !/^(e\.g\.|Type |Paste |Drop |Enter |Start typing)/i.test(ph) && !ph.includes('…')) return ph;
	if (/lorem|random|uuid|ulid|nanoid|password|rsa|key|token|hash|checksum|generator/.test(slug)) return '';
	return 'Hello from Poke. This is a small test of the tool with 123 numbers.\nSecond line of text.';
}

// ---------- run all tools in parallel ----------
const slugs = META.tools.map((t) => t.slug);
const bySlug = new Map(META.tools.map((t) => [t.slug, t]));
const results = new Array(slugs.length);
let next = 0, done = 0;
const browser = await chromium.launch({ headless: true, executablePath: findChrome() });

async function worker() {
	const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 }, acceptDownloads: false });
	const page = await ctx.newPage();
	const errs = [];
	page.on('pageerror', (e) => errs.push('pageerror: ' + String(e.message || e).slice(0, 240)));
	page.on('console', (m) => { if (m.type() === 'error') { const s = m.text(); if (!/favicon|net::ERR_ABORTED|CORS policy|ERR_FAILED|ERR_REQ/.test(s)) errs.push('console: ' + s.slice(0, 240)); } });
	while (true) {
		const idx = next++;
		if (idx >= slugs.length) break;
		const slug = slugs[idx];
		const t = bySlug.get(slug);
		const o = EXTRA[slug];
		errs.length = 0;
		const rec = { slug, name: t.name, mode: t.input?.mode || 'file', ms: 0 };
		const t0 = Date.now();
		try {
			await page.goto(`${BASE}/t/${slug}`, { waitUntil: 'domcontentloaded', timeout: 25000 });
			await page.waitForFunction(() => { const m = document.querySelector('main'); if (!m) return false; if (/Loading /.test(m.innerText || '')) return false; return !!m.querySelector('button.btn-primary'); }, null, { timeout: 25000 });
			const isText = t.input?.mode === 'text';
			const bare = !!t.input?.bare;
			if (isText) {
				const hasTa = (await page.locator('#text-input').count()) > 0;
				if (hasTa && !bare) {
					const val = textFor(t);
					if (val) await page.locator('#text-input').fill(val);
				} else if (hasTa && bare && o?.text) {
					await page.locator('#text-input').fill(o.text).catch(() => {});
				}
			} else {
				const fs = filesFor(t);
				for (const f of fs) if (!existsSync(f)) throw new Error('missing override file ' + f);
				await page.locator('main input[type=file]').first().setInputFiles(fs);
				await page.waitForFunction(() => !document.querySelector('main button.btn-primary')?.disabled, null, { timeout: 8000 }).catch(() => {});
			}
			if (o?.opts) {
				for (const [k, v] of Object.entries(o.opts)) {
					const el = page.locator('#opt-' + k).first();
					if (!(await el.count())) continue;
					const tag = await el.evaluate((e) => e.tagName + ':' + (e.type || ''));
					if (tag.startsWith('SELECT')) await el.selectOption(String(v));
					else if (tag.includes('checkbox')) { if (v) await el.check(); else await el.uncheck(); }
					else if (tag.includes('range')) await el.evaluate((e, val) => { e.value = String(val); e.dispatchEvent(new Event('input', { bubbles: true })); e.dispatchEvent(new Event('change', { bubbles: true })); }, v);
					else await el.fill(String(v));
				}
			} else {
				if (slug === 'rename-pdf') await page.locator('#opt-name').fill('renamed.pdf').catch(() => {});
				if (slug === 'checksum-verify' || slug === 'hash-files') {
					const { createHash } = await import('node:crypto');
					const sha256 = createHash('sha256').update(readFileSync(p('notes.txt'))).digest('hex');
					await page.locator('#opt-expected').fill(sha256).catch(() => {});
				}
			}
			await page.waitForTimeout(80);
			const btn = page.locator('main button.btn-primary').first();
			if (await btn.isDisabled()) {
				rec.result = 'disabled';
				rec.error = 'run button disabled: ' + (await page.locator('main').innerText()).replace(/\s+/g, ' ').slice(0, 240);
			} else {
				await btn.click();
				await page.waitForFunction(() => { const m = document.querySelector('main'); if (!m) return false; const txt = m.innerText || ''; if (/Done in /.test(txt)) return true; if (m.querySelector('[role=alert]')) return true; return false; }, null, { timeout: 60000 }).catch(() => {});
				const info = await page.evaluate(() => {
					const m = document.querySelector('main');
					const txt = (m?.innerText || '').replace(/\s+/g, ' ');
					const alert = m?.querySelector('[role=alert]')?.innerText?.replace(/\s+/g, ' ') || '';
					const done = /Done in /.test(txt);
					const i = txt.indexOf('Done in ');
					return { done, alert, snippet: done ? txt.slice(Math.max(0, i - 20), i + 140) : '' };
				});
				if (info.done) { rec.result = 'ok'; rec.snippet = info.snippet; }
				else if (info.alert) { rec.result = 'error'; rec.error = info.alert.slice(0, 400); }
				else { rec.result = 'timeout'; rec.error = 'no result after 60s'; }
			}
			if (errs.length) rec.errs = errs.slice(0, 3);
		} catch (e) {
			rec.result = 'crash';
			rec.error = String(e.message || e).slice(0, 300).replace(/\s+/g, ' ');
			if (errs.length) rec.errs = errs.slice(0, 3);
		}
		rec.ms = Date.now() - t0;
		results[idx] = rec;
		done++;
		if (done % 25 === 0) {
			writeFileSync(OUT, JSON.stringify(results.filter(Boolean), null, 1));
			console.log(`[${done}/${slugs.length}] not-ok so far: ${results.filter((r) => r && r.result !== 'ok').length}`);
		}
	}
	await ctx.close();
}

await Promise.all(Array.from({ length: WORKERS }, () => worker()));
await browser.close();
const all = results.filter(Boolean);
writeFileSync(OUT, JSON.stringify(all, null, 1));
const counts = {};
for (const r of all) counts[r.result] = (counts[r.result] || 0) + 1;
console.log('DONE', JSON.stringify(counts), '→', OUT);
for (const b of all.filter((r) => r.result !== 'ok')) console.log('-', b.slug, '::', b.result, '::', (b.error || '').slice(0, 220));

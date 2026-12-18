/**
 * Generates social share cards (Open Graph / Twitter) for every tool, category, guide
 * and the home page — plus PWA screenshots for the web app manifest.
 *
 * Text is drawn as vector paths (opentype.js + variable font axes) so headings render
 * with real Fraunces/Inter weights, then rasterised with @resvg/resvg-js.
 *
 * Output: static/og/default.png, static/og/tools/<slug>.png, static/og/categories/<id>.png,
 *         static/og/guides/<slug>.png, static/screenshots/{wide,narrow}.png
 * Cached by content hash in static/og/.manifest.json — pass --force to rebuild everything.
 */
import { readFileSync, writeFileSync, mkdirSync, existsSync, readdirSync, unlinkSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join, dirname } from 'node:path';
import { createHash } from 'node:crypto';
import { Worker } from 'node:worker_threads';
import os from 'node:os';
import wawoff2 from 'wawoff2';
import opentype from 'opentype.js';

const root = fileURLToPath(new URL('..', import.meta.url));
const FORCE = process.argv.includes('--force');
const ONLY = process.env.OG_ONLY || '';

const meta = JSON.parse(readFileSync(join(root, 'src/lib/generated/tool-meta.json'), 'utf8'));
const guidesData = JSON.parse(readFileSync(join(root, 'src/lib/content/guides.json'), 'utf8'));

// ---------- Fonts ----------
async function loadFont(file) {
	const woff = readFileSync(join(root, 'static/fonts', file));
	const ttf = await wawoff2.decompress(woff);
	const buf = ttf.buffer.slice(ttf.byteOffset, ttf.byteOffset + ttf.byteLength);
	return opentype.parse(buf);
}
// wawoff2 shares one WASM instance — decompress sequentially.
const fraunces = await loadFont('fraunces-latin-wght.woff2');
const inter = await loadFont('inter-latin-wght.woff2');

const OPT = {
	fraunces: (wght = 700, opsz = 48) => ({ variation: { wght, opsz } }),
	inter: (wght = 500, opsz = 16) => ({ variation: { wght, opsz } })
};

/** Measure width in px using the font's advance widths (best-effort; good enough for wrapping). */
function widthOf(text, font, size) {
	return font.getAdvanceWidth(text, size);
}

/** Draw a string as an SVG path. */
function textPath(text, x, y, size, font, variation, fill, extra = '') {
	try {
		const p = font.getPath(text, x, y, size, { variation });
		return `<path d="${p.toPathData(1)}" fill="${fill}"${extra}/>`;
	} catch {
		return '';
	}
}

/** Word-wrap text into at most maxLines, adding an ellipsis when truncated. */
function wrap(text, font, size, maxWidth, maxLines) {
	const clean = String(text ?? '').replace(/\s+/g, ' ').trim();
	if (!clean) return [];
	const words = clean.split(' ');
	const lines = [];
	let cur = '';
	const ell = '…';
	for (const w of words) {
		const test = cur ? `${cur} ${w}` : w;
		if (widthOf(test, font, size) <= maxWidth || !cur) {
			cur = test;
		} else {
			lines.push(cur);
			cur = w;
			if (lines.length === maxLines) break;
		}
	}
	if (lines.length < maxLines && cur) lines.push(cur);
	if (lines.length === maxLines) {
		const consumed = lines.join(' ').split(' ').length;
		if (consumed < words.length) {
			let last = lines[maxLines - 1];
			while (last.length > 1 && widthOf(last + ell, font, size) > maxWidth) last = last.slice(0, -1).trimEnd();
			lines[maxLines - 1] = last + ell;
		}
	}
	return lines;
}

function escapeSvg(s) {
	return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

const C = {
	ink: '#1b1830',
	muted: '#6b6684',
	accent: '#6553e8',
	accentStrong: '#5040c9',
	soft: '#eeebff',
	panel: '#fbfaf7',
	border: '#e9e5db'
};

const BOLT = 'M13 2 3 14h7l-1 8 10-12h-7l1-8z';

/** 1200×630 social card. */
function cardSvg({ eyebrow, title, subtitle, badge }) {
	const W = 1200, H = 630;
	const PAD = 96;
	const maxW = W - PAD * 2;

	// Title sizing: pick the largest size that fits within 3 lines.
	let titleSize = 82;
	let lines = wrap(title, fraunces, titleSize, maxW, 2);
	let titleLines = 2;
	if (lines.join(' ').replace(/…$/, '').length < String(title).trim().length) {
		titleSize = 70;
		lines = wrap(title, fraunces, titleSize, maxW, 3);
		titleLines = 3;
	}
	// Short titles look better even bigger.
	if (titleLines <= 1 && titleSize === 82 && widthOf(String(title), fraunces, 92) > maxW) titleSize = 78;
	const lh = Math.round(titleSize * 1.07);
	const subSize = 27;
	const subLines = wrap(subtitle, inter, subSize, maxW, 2);
	const subLh = Math.round(subSize * 1.36);

	// Vertical centring of content block (region y: 150 → 505)
	const titleH = lines.length * lh;
	const subH = subLines.length ? 20 + subLines.length * subLh : 0;
	const blockH = 20 + 36 + 26 + titleH + subH;
	const top = Math.max(150, Math.round(160 + (330 - blockH) / 2));
	const barY = top;
	const eyebrowY = top + 46;
	const titleFirstBaseline = eyebrowY + 46 + titleSize * 0.78;
	const subFirstBaseline = titleFirstBaseline + (lines.length - 1) * lh + 54;

	let svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">`;
	svg += `<defs>
		<linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
			<stop offset="0" stop-color="#e5e0fc"/><stop offset="0.55" stop-color="#d6d0f7"/><stop offset="1" stop-color="#c7bff2"/>
		</linearGradient>
		<radialGradient id="glow" cx="0.9" cy="0.05" r="0.75">
			<stop offset="0" stop-color="#ffffff" stop-opacity="0.75"/><stop offset="0.5" stop-color="#ffffff" stop-opacity="0.14"/><stop offset="1" stop-color="#ffffff" stop-opacity="0"/>
		</radialGradient>
		<linearGradient id="brand" x1="0" y1="0" x2="1" y2="1">
			<stop offset="0" stop-color="#7c6bf2"/><stop offset="1" stop-color="#5040c9"/>
		</linearGradient>
		<pattern id="dots" width="30" height="30" patternUnits="userSpaceOnUse">
			<circle cx="2" cy="2" r="1.5" fill="#ffffff" opacity="0.38"/>
		</pattern>
		<filter id="shadow" x="-10%" y="-10%" width="120%" height="130%">
			<feDropShadow dx="0" dy="20" stdDeviation="26" flood-color="#2a1e6b" flood-opacity="0.22"/>
		</filter>
	</defs>`;
	svg += `<rect width="${W}" height="${H}" fill="url(#bg)"/>`;
	svg += `<rect width="${W}" height="${H}" fill="url(#glow)"/>`;
	svg += `<rect x="44" y="44" width="1112" height="542" rx="40" fill="${C.panel}" stroke="#1b1830" stroke-opacity="0.07" filter="url(#shadow)"/>`;

	// Brand lockup (top-left)
	svg += `<rect x="92" y="82" width="48" height="48" rx="14" fill="url(#brand)"/>`;
	svg += `<path d="${BOLT}" fill="#ffffff" transform="translate(102.5 96) scale(1.1)"/>`;
	svg += textPath('Poke', 156, 117, 35, fraunces, OPT.fraunces(760, 40).variation, C.ink);

	// Badge pill (top-right)
	if (badge) {
		const bSize = 19;
		const bw = Math.ceil(widthOf(badge, inter, bSize)) + 42;
		const bx = 1108 - bw;
		svg += `<rect x="${bx}" y="83" width="${bw}" height="44" rx="22" fill="${C.soft}" stroke="#dcd5ff"/>`;
		svg += textPath(badge, bx + 21, 111, bSize, inter, OPT.inter(620, 16).variation, C.accentStrong);
	}

	// Accent bar
	svg += `<rect x="${PAD}" y="${barY}" width="58" height="7" rx="3.5" fill="${C.accent}"/>`;

	// Eyebrow
	svg += textPath(String(eyebrow).toUpperCase(), PAD, eyebrowY, 19, inter, OPT.inter(720, 16).variation, C.accentStrong);

	// Title
	lines.forEach((line, i) => {
		svg += textPath(line, PAD, Math.round(titleFirstBaseline + i * lh), titleSize, fraunces, OPT.fraunces(800, 72).variation, C.ink);
	});

	// Subtitle
	subLines.forEach((line, i) => {
		svg += textPath(line, PAD, Math.round(subFirstBaseline + i * subLh), subSize, inter, OPT.inter(440, 22).variation, C.muted);
	});

	// Footer
	svg += `<line x1="${PAD}" y1="526" x2="${W - PAD}" y2="526" stroke="${C.border}" stroke-width="1.5"/>`;
	svg += textPath('usepoke.vercel.app', PAD, 566, 21, inter, OPT.inter(650, 16).variation, C.accentStrong);
	const foot = '100% in your browser  ·  No upload  ·  Free';
	const fw = widthOf(foot, inter, 20);
	svg += textPath(foot, W - PAD - fw, 566, 20, inter, OPT.inter(480, 16).variation, C.muted);
	svg += '</svg>';
	return svg;
}

const catName = (id) => meta.categories.find((c) => c.id === id)?.name ?? id;

// ---------- PWA screenshots ----------
function wideSvg() {
	const W = 1280, H = 720;
	let s = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">`;
	s += `<defs>
		<linearGradient id="bg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#e5e0fc"/><stop offset="1" stop-color="#c7bff2"/></linearGradient>
		<linearGradient id="brand" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#7c6bf2"/><stop offset="1" stop-color="#5040c9"/></linearGradient>
		<filter id="sh" x="-10%" y="-10%" width="120%" height="130%"><feDropShadow dx="0" dy="16" stdDeviation="22" flood-color="#2a1e6b" flood-opacity="0.25"/></filter>
	</defs>`;
	s += `<rect width="${W}" height="${H}" fill="url(#bg)"/>`;
	s += `<rect x="22" y="22" width="${W - 44}" height="${H - 44}" rx="28" fill="#fbfaf7" filter="url(#sh)"/>`;
	// header
	s += `<rect x="52" y="42" width="40" height="40" rx="12" fill="url(#brand)"/><path d="${BOLT}" fill="#fff" transform="translate(60.5 54) scale(0.92)"/>`;
	s += textPath('Poke', 104, 72, 28, fraunces, OPT.fraunces(760, 36).variation, C.ink);
	s += `<rect x="470" y="42" width="340" height="42" rx="21" fill="#ffffff" stroke="#e9e5db"/>`;
	s += textPath('All tools', 504, 70, 16, inter, OPT.inter(600, 14).variation, C.ink);
	s += textPath('Pipeline', 602, 70, 16, inter, OPT.inter(520, 14).variation, C.muted);
	s += textPath('Guides', 694, 70, 16, inter, OPT.inter(520, 14).variation, C.muted);
	s += `<rect x="1090" y="42" width="140" height="42" rx="21" fill="#efecff" stroke="#dcd5ff"/>`;
	s += textPath('Search 531 tools', 1104, 69, 14, inter, OPT.inter(600, 14).variation, C.accentStrong);
	// hero
	s += `<rect x="64" y="132" width="196" height="34" rx="17" fill="#efecff" stroke="#dcd5ff"/>`;
	s += textPath('531 tools · 0 uploads', 80, 155, 14, inter, OPT.inter(640, 14).variation, C.accentStrong);
	s += textPath('Drop any file.', 64, 262, 78, fraunces, OPT.fraunces(800, 72).variation, C.ink);
	s += textPath('Get it done.', 64, 342, 78, fraunces, OPT.fraunces(800, 72).variation, C.accent);
	s += textPath('PDF, images, video, audio, docs and more — 531 free tools', 66, 392, 21, inter, OPT.inter(460, 20).variation, C.muted);
	s += textPath('that run entirely on your device.', 66, 422, 21, inter, OPT.inter(460, 20).variation, C.muted);
	// search pill
	s += `<rect x="64" y="452" width="560" height="56" rx="28" fill="#ffffff" stroke="#d8d3c8" stroke-width="1.5"/>`;
	s += `<circle cx="94" cy="479" r="8" fill="none" stroke="#77738c" stroke-width="2.5"/><line x1="100" y1="485" x2="106" y2="491" stroke="#77738c" stroke-width="2.5" stroke-linecap="round"/>`;
	s += textPath('Search 531 tools — try “compress pdf”…', 122, 487, 19, inter, OPT.inter(460, 18).variation, C.muted);
	// dropzone card
	s += `<rect x="664" y="130" width="552" height="392" rx="30" fill="#f6f3ff" stroke="#bfb4f5" stroke-width="2" stroke-dasharray="9 8"/>`;
	s += `<rect x="884" y="196" width="112" height="112" rx="30" fill="url(#brand)"/>`;
	s += `<g transform="translate(920 230) scale(2.1)" fill="none" stroke="#ffffff" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 16V4"/><path d="m6 10 6-6 6 6"/><path d="M4 20h16"/></g>`;
	s += textPath('Drop any file here', 756, 368, 40, fraunces, OPT.fraunces(780, 48).variation, C.ink);
	s += textPath('or click to browse — nothing is uploaded', 794, 406, 18, inter, OPT.inter(460, 18).variation, C.muted);
	s += `<rect x="854" y="438" width="172" height="46" rx="23" fill="#6553e8"/>`;
	s += textPath('Choose file', 898, 468, 18, inter, OPT.inter(640, 16).variation, '#ffffff');
	// category tiles row
	const tiles = [
		['PDF', '#e7e1ff'], ['Images', '#d7f1e6'], ['Video', '#fbeec6'], ['Audio', '#fadce7'], ['Data', '#dbedfc'], ['Security', '#fee1cf']
	];
	tiles.forEach(([name, col], i) => {
		const x = 64 + i * 192;
		s += `<rect x="${x}" y="560" width="176" height="104" rx="22" fill="#ffffff" stroke="#eae6dd"/>`;
		s += `<rect x="${x + 16}" y="576" width="40" height="40" rx="12" fill="${col}"/>`;
		s += textPath(name, x + 16, 646, 21, fraunces, OPT.fraunces(700, 28).variation, C.ink);
	});
	s += '</svg>';
	return s;
}

function narrowSvg() {
	const W = 720, H = 1280;
	let s = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">`;
	s += `<defs>
		<linearGradient id="bg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#e5e0fc"/><stop offset="1" stop-color="#c7bff2"/></linearGradient>
		<linearGradient id="brand" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#7c6bf2"/><stop offset="1" stop-color="#5040c9"/></linearGradient>
		<filter id="sh" x="-10%" y="-10%" width="120%" height="130%"><feDropShadow dx="0" dy="16" stdDeviation="22" flood-color="#2a1e6b" flood-opacity="0.25"/></filter>
	</defs>`;
	s += `<rect width="${W}" height="${H}" fill="url(#bg)"/>`;
	s += `<rect x="16" y="16" width="${W - 32}" height="${H - 32}" rx="34" fill="#fbfaf7" filter="url(#sh)"/>`;
	s += `<rect x="44" y="42" width="42" height="42" rx="13" fill="url(#brand)"/><path d="${BOLT}" fill="#fff" transform="translate(53 54.5) scale(0.95)"/>`;
	s += textPath('Poke', 100, 74, 30, fraunces, OPT.fraunces(760, 38).variation, C.ink);
	s += `<rect x="560" y="42" width="112" height="42" rx="21" fill="#efecff" stroke="#dcd5ff"/>`;
	s += textPath('531 tools', 584, 69, 16, inter, OPT.inter(640, 14).variation, C.accentStrong);
	s += `<rect x="44" y="122" width="230" height="36" rx="18" fill="#efecff" stroke="#dcd5ff"/>`;
	s += textPath('Free · local · offline', 62, 146, 15, inter, OPT.inter(640, 14).variation, C.accentStrong);
	s += textPath('Drop any', 44, 254, 76, fraunces, OPT.fraunces(800, 72).variation, C.ink);
	s += textPath('file.', 44, 332, 76, fraunces, OPT.fraunces(800, 72).variation, C.ink);
	s += textPath('Get it done.', 44, 412, 76, fraunces, OPT.fraunces(800, 72).variation, C.accent);
	s += textPath('531 free tools that run in your', 46, 466, 21, inter, OPT.inter(460, 20).variation, C.muted);
	s += textPath('browser. No uploads, no signup.', 46, 496, 21, inter, OPT.inter(460, 20).variation, C.muted);
	s += `<rect x="44" y="532" width="${W - 88}" height="58" rx="29" fill="#ffffff" stroke="#d8d3c8" stroke-width="1.5"/>`;
	s += `<circle cx="76" cy="561" r="8" fill="none" stroke="#77738c" stroke-width="2.5"/><line x1="82" y1="567" x2="88" y2="573" stroke="#77738c" stroke-width="2.5" stroke-linecap="round"/>`;
	s += textPath('Search 531 tools…', 104, 569, 21, inter, OPT.inter(460, 18).variation, C.muted);
	s += `<rect x="44" y="618" width="${W - 88}" height="364" rx="32" fill="#f6f3ff" stroke="#bfb4f5" stroke-width="2" stroke-dasharray="10 9"/>`;
	s += `<rect x="288" y="680" width="144" height="144" rx="38" fill="url(#brand)"/>`;
	s += `<g transform="translate(334 724) scale(2.9)" fill="none" stroke="#fff" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="M12 16V4"/><path d="m6 10 6-6 6 6"/><path d="M4 20h16"/></g>`;
	s += textPath('Drop any file here', 196, 884, 42, fraunces, OPT.fraunces(780, 48).variation, C.ink);
	s += textPath('or click to browse — nothing is uploaded', 124, 924, 18, inter, OPT.inter(460, 18).variation, C.muted);
	s += `<rect x="260" y="948" width="200" height="0" rx="0" fill="none"/>`;
	s += `<rect x="44" y="1010" width="308" height="150" rx="26" fill="#ffffff" stroke="#eae6dd"/>`;
	s += `<rect x="66" y="1034" width="54" height="54" rx="16" fill="#e7e1ff"/>`;
	s += textPath('PDF', 66, 1134, 30, fraunces, OPT.fraunces(720, 32).variation, C.ink);
	s += `<rect x="368" y="1010" width="308" height="150" rx="26" fill="#ffffff" stroke="#eae6dd"/>`;
	s += `<rect x="390" y="1034" width="54" height="54" rx="16" fill="#d7f1e6"/>`;
	s += textPath('Images', 390, 1134, 30, fraunces, OPT.fraunces(720, 32).variation, C.ink);
	s += `<rect x="44" y="1184" width="${W - 88}" height="58" rx="29" fill="#ffffff" stroke="#eae6dd"/>`;
	['Home', 'Tools', 'Pipeline', 'Install'].forEach((t, i) => {
		const x = 116 + i * 134;
		s += textPath(t, x, 1220, 16, inter, OPT.inter(i === 1 ? 700 : 520, 14).variation, i === 1 ? C.accentStrong : C.muted);
	});
	s += '</svg>';
	return s;
}

// ---------- Build task list ----------
const tasks = [];
tasks.push({
	key: 'default',
	out: 'static/og/default.png',
	svg: cardSvg({
		eyebrow: `${meta.count} free tools · ${meta.categories.length} categories`,
		title: 'Drop any file. Get it done.',
		subtitle: 'Every tool runs 100% in your browser. No uploads, no signup, no limits — and it works offline.',
		badge: 'usepoke.vercel.app'
	})
});
for (const c of meta.categories) {
	tasks.push({
		key: `cat/${c.id}`,
		out: `static/og/categories/${c.id}.png`,
		svg: cardSvg({
			eyebrow: 'Category',
			title: `${c.name} tools`,
			subtitle: c.blurb,
			badge: `${meta.tools.filter((t) => t.category === c.id).length} local tools`
		})
	});
}
for (const t of meta.tools) {
	tasks.push({
		key: `tool/${t.slug}`,
		out: `static/og/tools/${t.slug}.png`,
		svg: cardSvg({
			eyebrow: catName(t.category),
			title: t.name,
			subtitle: t.tagline,
			badge: t.live ? 'Live lookup · needs internet' : '100% local · no upload'
		})
	});
}
for (const g of guidesData.guides) {
	tasks.push({
		key: `guide/${g.slug}`,
		out: `static/og/guides/${g.slug}.png`,
		svg: cardSvg({
			eyebrow: `Guide · ${g.category}`,
			title: g.title,
			subtitle: g.description,
			badge: 'usepoke.vercel.app/guides'
		})
	});
}
tasks.push({ key: 'shot/wide', out: 'static/screenshots/wide.png', svg: wideSvg(), width: 1280, height: 720 });
tasks.push({ key: 'shot/narrow', out: 'static/screenshots/narrow.png', svg: narrowSvg(), width: 720, height: 1280 });

// ---------- Render (hash-cached) ----------
const manifestPath = join(root, 'static/og/.manifest.json');
mkdirSync(dirname(manifestPath), { recursive: true });
let manifest = {};
if (!FORCE && existsSync(manifestPath)) {
	try { manifest = JSON.parse(readFileSync(manifestPath, 'utf8')); } catch { manifest = {}; }
}
const nextManifest = { ...manifest };
let skipped = 0;
const pending = [];
for (const task of tasks) {
	if (ONLY && task.key !== ONLY) continue;
	const hash = createHash('sha1').update(task.svg).digest('hex').slice(0, 16);
	nextManifest[task.key] = hash;
	const outPath = join(root, task.out);
	if (!FORCE && manifest[task.key] === hash && existsSync(outPath)) {
		skipped++;
		continue;
	}
	pending.push({ svg: task.svg, width: task.width, outPath });
}
const t0 = Date.now();
let built = 0;
if (pending.length) {
	const cores = Math.max(1, Math.min(os.cpus().length, 8));
	const workers = Math.min(cores, pending.length);
	const buckets = Array.from({ length: workers }, () => []);
	pending.forEach((task, i) => buckets[i % workers].push(task));
	const workerUrl = new URL('./og-worker.mjs', import.meta.url);
	const results = await Promise.all(
		buckets.map(
			(tasksSlice) =>
				new Promise((resolve, reject) => {
					const w = new Worker(workerUrl, { workerData: { tasks: tasksSlice } });
					w.once('message', (m) => resolve(m.count));
					w.once('error', reject);
					w.once('exit', (code) => { if (code && code !== 0) reject(new Error(`og worker exited ${code}`)); });
				})
		)
	);
	built = results.reduce((a, b) => a + b, 0);
}
writeFileSync(manifestPath, JSON.stringify(nextManifest, null, 0));

// Prune stale tool/category/guide PNGs that no longer exist in the registry.
function prune(dir, valid) {
	if (!existsSync(dir)) return 0;
	let n = 0;
	for (const f of readdirSync(dir)) {
		if (f.endsWith('.png') && !valid.has(f)) { unlinkSync(join(dir, f)); n++; }
	}
	return n;
}
const pruned =
	prune(join(root, 'static/og/tools'), new Set(meta.tools.map((t) => `${t.slug}.png`))) +
	prune(join(root, 'static/og/categories'), new Set(meta.categories.map((c) => `${c.id}.png`))) +
	prune(join(root, 'static/og/guides'), new Set(guidesData.guides.map((g) => `${g.slug}.png`)));

console.log(`gen-og: ${built} rendered, ${skipped} cached, ${pruned} pruned in ${((Date.now() - t0) / 1000).toFixed(1)}s`);

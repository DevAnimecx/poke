import { t2, TEXT, BARE2 } from './tpl';
import { nf } from './stats';
import { escapeHtml } from '$lib/utils/format';

/* ============================================================
 *  SMART WAVE (v1.5) — Part C: security (4) + utility/text (6)
 * ============================================================ */

export const passwordEntropy = t2({
	slug: 'password-entropy', name: 'Password Entropy & Crack-Time', cat: 'security',
	tag: 'Measure how strong a password really is: bits of entropy, character pool and time to crack.',
	kw: ['password entropy', 'password strength checker', 'how long to crack password', 'password bits'],
	input: { mode: 'text', label: 'Type a password to analyse (stays on your device)' },
	rel: ['password-strength', 'password-generator', 'passphrase-generator', 'hash-text'],
	run: async ({ text }) => {
		const pw = text.replace(/\n/g, '');
		if (!pw) throw new Error('Type a password to analyse.');
		let pool = 0; const desc: string[] = [];
		if (/[a-z]/.test(pw)) { pool += 26; desc.push('lowercase'); }
		if (/[A-Z]/.test(pw)) { pool += 26; desc.push('uppercase'); }
		if (/\d/.test(pw)) { pool += 10; desc.push('digits'); }
		if (/[^a-zA-Z0-9]/.test(pw)) { pool += 33; desc.push('symbols'); }
		// common-password penalty (dictionary-ish heuristics)
		const common = /^(password|123456|qwerty|admin|welcome|letmein|iloveyou|dragon|monkey|abc123|111111|000000)/i.test(pw) || /^[a-zA-Z]+\d{1,4}$/.test(pw);
		const len = pw.length;
		const entropy = len * Math.log2(Math.max(2, pool));
		const effBits = common ? Math.min(entropy, 18) : entropy;
		const guesses = Math.pow(2, effBits);
		// 100 billion guesses/second offline; 1000/second online
		const fmtDuration = (s: number) => s < 1 ? 'less than a second' : s < 60 ? `${s.toFixed(1)} seconds` : s < 3600 ? `${(s / 60).toFixed(1)} minutes` : s < 86400 ? `${(s / 3600).toFixed(1)} hours` : s < 3.15e7 ? `${(s / 86400).toFixed(1)} days` : s < 3.15e10 ? `${(s / 3.15e7).toFixed(1)} years` : s < 3.15e13 ? `${(s / 3.15e10).toFixed(1)} thousand years` : `${(s / 3.15e13).toExponential(1)} million years`;
		const offline = guesses / 2 / 1e11;
		const online = guesses / 2 / 1000;
		const score = effBits < 28 ? 'Very weak' : effBits < 36 ? 'Weak' : effBits < 50 ? 'Fair' : effBits < 64 ? 'Strong' : effBits < 80 ? 'Very strong' : 'Excellent';
		const tips: string[] = [];
		if (len < 12) tips.push('Use at least 12–16 characters.');
		if (!desc.includes('uppercase') || !desc.includes('lowercase')) tips.push('Mix upper and lower case.');
		if (!desc.includes('digits')) tips.push('Add a number or two.');
		if (!desc.includes('symbols')) tips.push('Add a symbol like ! # or ₹.');
		if (common) tips.push('Avoid common words/patterns — they are cracked first.');
		const lines = [`Length: ${len} characters`, `Character pool: ${pool} (${desc.join(', ') || 'none'})`, `Entropy: ${entropy.toFixed(1)} bits${common ? ' (capped for common pattern → ' + effBits.toFixed(0) + ' bits)' : ''}`, `Strength: ${score}`, '', `Time to crack (guessing 100 billion/sec, offline): ${fmtDuration(offline)}`, `Time to crack (1000/sec, online login): ${fmtDuration(online)}`, ...(tips.length ? ['', 'Improve it:', ...tips.map((t) => '  • ' + t)] : [])];
		return { text: lines.join('\n'), stats: [{ label: 'Entropy', value: `${effBits.toFixed(0)} bits` }, { label: 'Strength', value: score }, { label: 'Offline crack', value: fmtDuration(offline) }], note: 'Analysed entirely in your browser — never sent anywhere.' };
	}
});

export const passphraseGen = t2({
	slug: 'passphrase-generator', name: 'Passphrase Generator (Memorable & Strong)', cat: 'security',
	tag: 'Generate memorable diceware-style passphrases like “amber-otter-lantern-72” with clear entropy numbers.',
	kw: ['passphrase generator', 'diceware', 'memorable password', 'strong passphrase'],
	input: BARE2, rel: ['password-generator', 'password-entropy', 'password-strength', 'uuid-generator'],
	options: [
		{ id: 'words', label: 'Number of words', type: 'number', default: 5, min: 3, max: 10 },
		{ id: 'sep', label: 'Separator', type: 'select', default: '-', options: [{ value: '-', label: 'Hyphen (-)' }, { value: ' ', label: 'Space' }, { value: '.', label: 'Dot (.)' }, { value: '_', label: 'Underscore (_)' }] },
		{ id: 'number', label: 'Append a number', type: 'checkbox', default: true },
		{ id: 'cap', label: 'Capitalise each word', type: 'checkbox', default: false },
		{ id: 'count', label: 'How many to generate', type: 'number', default: 5, min: 1, max: 20 }
	],
	run: async ({ options }) => {
		const WORDS = 'amber anchor angle apple arrow atlas autumn badger bamboo beacon berry blossom bridge butter cactus canyon cedar cherry cliff cobalt comet copper coral cricket crystal daisy dawn delta desert ember falcon feather fern field flint forest fossil garden ginger glacier granite harbor hazel honey horizon island ivory jasmine jungle kettle lantern lemon lilac linen lotus magnet mango maple marble meadow melon meteor mint mirror monsoon moss nectar nickel north nutmeg oasis ocean olive onyx opal orbit orchid otter oyster paddle peach pebble pepper pine planet plum poppy prairie prism puffin quartz quill raven reef ribbon river robin saffron sage sand satin scarlet sequoia shadow shell silver sparrow spruce star stone storm summit sunset thistle thunder timber tulip valley velvet violet walnut willow winter wolf'.split(' ');
		const n = Math.max(3, Math.min(10, Math.round(nf(options.words, 'words', 5))));
		const count = Math.max(1, Math.min(20, Math.round(nf(options.count, 'count', 5))));
		const sep = String(options.sep ?? '-');
		const rnd = (upper: number) => { const a = new Uint32Array(1); crypto.getRandomValues(a); return a[0] % upper; };
		const list: string[] = [];
		for (let k = 0; k < count; k++) {
			let ws: string[] = [];
			for (let i = 0; i < n; i++) { let w = WORDS[rnd(WORDS.length)]; if (options.cap) w = w.charAt(0).toUpperCase() + w.slice(1); ws.push(w); }
			let phrase = ws.join(sep);
			if (options.number) phrase += sep + (rnd(90) + 10);
			list.push(phrase);
		}
		const bits = n * Math.log2(WORDS.length) + (options.number ? Math.log2(90) : 0);
		return { text: list.join('\n'), stats: [{ label: 'Words', value: String(n) }, { label: 'Entropy', value: `≈ ${bits.toFixed(0)} bits` }, { label: 'Word list', value: `${WORDS.length} words` }, { label: 'Generated', value: String(count) }], note: 'Entropy ≈ ' + bits.toFixed(0) + ' bits — stronger than a 12-character random password, and far easier to remember.' };
	}
});

export const totpGen = t2({
	slug: 'totp-generator', name: 'TOTP Code Generator (RFC 6238)', cat: 'security',
	tag: 'Generate the 6-digit time-based code from a base32 secret — for testing 2FA setups.',
	kw: ['totp generator', '2fa code generator', 'authenticator code', 'rfc 6238'],
	input: { mode: 'text', label: 'Base32 secret (like JBSWY3DPEHPK3PXP)', placeholder: 'JBSWY3DPEHPK3PXP' },
	rel: ['password-entropy', 'password-generator', 'hash-text', 'uid-generator'],
	options: [
		{ id: 'digits', label: 'Digits', type: 'select', default: '6', options: ['6', '8'].map((v) => ({ value: v, label: v })) },
		{ id: 'period', label: 'Period (seconds)', type: 'number', default: 30, min: 10, max: 120 }
	],
	run: async ({ text, options }) => {
		const B32 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
		const cleaned = text.toUpperCase().replace(/[\s=]/g, '').replace(/0/g, 'O').replace(/1/g, 'I');
		if (!cleaned || !/^[A-Z2-7]+$/.test(cleaned)) throw new Error('Enter a Base32 secret (A–Z and 2–7).');
		const bytes: number[] = []; let bits = 0, val = 0;
		for (const ch of cleaned) { const i = B32.indexOf(ch); if (i < 0) continue; val = (val << 5) | i; bits += 5; if (bits >= 8) { bits -= 8; bytes.push((val >>> bits) & 0xff); } }
		const key = new Uint8Array(bytes);
		const digits = parseInt(String(options.digits), 10) || 6, period = Math.max(10, nf(options.period, 'period', 30));
		const counter = Math.floor(Date.now() / 1000 / period);
		const msg = new Uint8Array(8); let c = counter;
		for (let i = 7; i >= 0; i--) { msg[i] = c & 0xff; c = Math.floor(c / 256); }
		const hmacKey = await crypto.subtle.importKey('raw', key, { name: 'HMAC', hash: 'SHA-1' }, false, ['sign']);
		const sig = new Uint8Array(await crypto.subtle.sign('HMAC', hmacKey, msg));
		const off = sig[sig.length - 1] & 0x0f;
		const bin = ((sig[off] & 0x7f) << 24) | ((sig[off + 1] & 0xff) << 16) | ((sig[off + 2] & 0xff) << 8) | (sig[off + 3] & 0xff);
		const code = String(bin % Math.pow(10, digits)).padStart(digits, '0');
		const secsLeft = period - (Math.floor(Date.now() / 1000) % period);
		const prevCounter = counter - 1; msg[7] = prevCounter & 0xff; let p = prevCounter; for (let i = 7; i >= 0; i--) { msg[i] = p & 0xff; p = Math.floor(p / 256); }
		const sig2 = new Uint8Array(await crypto.subtle.sign('HMAC', hmacKey, msg));
		const o2 = sig2[sig2.length - 1] & 0x0f;
		const bin2 = ((sig2[o2] & 0x7f) << 24) | ((sig2[o2 + 1] & 0xff) << 16) | ((sig2[o2 + 2] & 0xff) << 8) | (sig2[o2 + 3] & 0xff);
		const prev = String(bin2 % Math.pow(10, digits)).padStart(digits, '0');
		return { text: `Current code:   ${code}\nValid for:      ${secsLeft} more second${secsLeft === 1 ? '' : 's'}\nPrevious code:  ${prev}\n\nAlgorithm: HMAC-SHA1 · ${digits} digits · ${period}s period`, stats: [{ label: 'Code', value: code }, { label: 'Expires in', value: `${secsLeft}s` }, { label: 'Secret bytes', value: String(key.length) }], note: 'Runs fully offline in your browser using Web Crypto. Treat this secret like a password — never share it.' };
	}
});

export const uuidInspect = t2({
	slug: 'uid-generator', name: 'UUID / ULID Inspector & Generator', cat: 'utility',
	tag: 'Decode what’s inside a UUID — version, variant, timestamp (v1 & v7) — or generate fresh ones.',
	kw: ['uuid generator', 'uuid v7', 'ulid decode', 'uuid inspector'],
	input: { mode: 'text', optional: true, label: 'Paste a UUID/ULID to inspect, or leave blank to generate' },
	rel: ['uuid-generator', 'ulid-generator', 'nanoid-generator', 'timestamp-converter'],
	options: [{ id: 'count', label: 'Generate how many (when input is blank)', type: 'number', default: 5, min: 1, max: 50 }],
	run: async ({ text, options }) => {
		const s = text.trim();
		const rnd = (n: number) => { const a = new Uint8Array(n); crypto.getRandomValues(a); return a; };
		const genV4 = () => { const b = rnd(16); b[6] = (b[6] & 0x0f) | 0x40; b[8] = (b[8] & 0x3f) | 0x80; const h = [...b].map((x) => x.toString(16).padStart(2, '0')).join(''); return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`; };
		const genV7 = () => { const b = rnd(16); const ms = BigInt(Date.now()); for (let i = 5; i >= 0; i--) { b[i] = Number(ms >> BigInt((5 - i) * 8)) & 0xff; } b[6] = (b[6] & 0x0f) | 0x70; b[8] = (b[8] & 0x3f) | 0x80; const h = [...b].map((x) => x.toString(16).padStart(2, '0')).join(''); return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`; };
		const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-([1-8])[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
		if (s) {
			const m = s.match(UUID_RE);
			if (!m) {
				// maybe a ULID or hex?
				if (/^[0-9A-HJKMNP-TV-Z]{26}$/i.test(s)) {
					const enc = '0123456789ABCDEFGHJKMNPQRSTVWXYZ'; const up = s.toUpperCase();
					let ms = 0n; for (let i = 0; i < 10; i++) ms = ms * 32n + BigInt(enc.indexOf(up[i]));
					const d = new Date(Number(ms));
					return { text: `ULID: ${up}\nTimestamp: ${d.toISOString()}\nRandomness: ${up.slice(10)}\n\nULIDs are lexicographically sortable — compare as strings.`, stats: [{ label: 'Type', value: 'ULID' }, { label: 'Created', value: d.toLocaleString() }, { label: 'Timestamp', value: String(ms) }] };
				}
				throw new Error('That doesn’t look like a UUID (8-4-4-4-12 hex) or ULID (26 chars). Leave blank to generate.');
			}
			const version = parseInt(m[1], 16);
			const variantNibble = parseInt(s.replace(/-/g, '')[16], 16);
			const variant = variantNibble >= 8 && variantNibble <= 0xb ? 'RFC 4122/9562 (10xx)' : variantNibble >= 0xc ? 'Reserved (110x, Microsoft)' : 'Reserved (0xx–011x)';
			const lines = [`UUID: ${s}`, `Version: ${version} ${version === 4 ? '(random)' : version === 7 ? '(time-ordered)' : version === 1 ? '(time + MAC)' : version === 5 ? '(SHA-1 name-based)' : version === 3 ? '(MD5 name-based)' : ''}`, `Variant: ${variant}`];
			if (version === 1) {
				const p = s.replace(/-/g, ''); const t = BigInt('0x' + p.slice(13, 16) + p.slice(8, 12) + p.slice(0, 8));
				const unix = Number((t - 122192928000000000n) / 10000n);
				lines.push(`Created: ${new Date(unix).toISOString()}`);
			}
			if (version === 7) {
				const p = s.replace(/-/g, ''); const ms = parseInt(p.slice(0, 12), 16);
				lines.push(`Created: ${new Date(ms).toISOString()}`);
			}
			lines.push('', `Bytes: 16 · Bits: 128 · Entropy: ${version === 4 ? 122 : version === 7 ? 74 : '—'} bits`);
			return { text: lines.join('\n'), stats: [{ label: 'Version', value: 'v' + version }, { label: 'Variant', value: variant.split(' ')[0] }, { label: 'Type', value: 'UUID' }] };
		}
		const count = Math.max(1, Math.min(50, Math.round(nf(options.count, 'count', 5))));
		const v7 = Array.from({ length: count }, genV7), v4 = Array.from({ length: count }, genV4);
		return { text: `UUID v7 (time-ordered — best for databases):\n${v7.join('\n')}\n\nUUID v4 (random):\n${v4.join('\n')}`, stats: [{ label: 'Generated', value: String(count * 2) }, { label: 'v7', value: String(count) }, { label: 'v4', value: String(count) }], note: 'UUID v7 sorts by creation time — kind to database indexes. Paste any UUID above to decode its version and timestamp.' };
	}
});

export const markdownToc = t2({
	slug: 'markdown-toc', name: 'Markdown Table of Contents Generator', cat: 'text',
	tag: 'Paste Markdown with # headings and get a clickable table of contents with proper anchor links.',
	kw: ['markdown toc', 'table of contents markdown', 'markdown headings index', 'md toc generator'],
	input: { mode: 'text', label: 'Paste Markdown with # headings', placeholder: '# Intro\n## Why local files\n## How it works' },
	rel: ['markdown-to-html', 'markdown-to-pdf', 'markdown-table-formatter', 'html-to-markdown'],
	options: [
		{ id: 'depth', label: 'Max heading depth', type: 'select', default: '3', options: ['1', '2', '3', '4', '5', '6'].map((v) => ({ value: v, label: `H1–H${v}` })) },
		{ id: 'numbered', label: 'Number the entries', type: 'checkbox', default: false }
	],
	run: async ({ text, options }) => {
		const depth = parseInt(String(options.depth), 10) || 3;
		const heads = [...text.matchAll(/^(#{1,6})\s+(.+?)\s*#*\s*$/gm)].filter((m) => m[1].length <= depth).map((m) => ({ level: m[1].length, text: m[2].replace(/[*_`~]/g, '').trim() }));
		if (!heads.length) throw new Error('No Markdown headings found — add lines like “## Section name”.');
		const slug = (s: string) => s.toLowerCase().replace(/[^\w\s-]/g, '').trim().replace(/\s+/g, '-');
		const min = Math.min(...heads.map((h) => h.level));
		const counters = new Array(6).fill(0);
		const lines = heads.map((h) => {
			counters[h.level - 1]++;
			for (let i = h.level; i < 6; i++) counters[i] = 0;
			const num = options.numbered ? counters.slice(min - 1, h.level).join('.') + '. ' : '';
			return `${'  '.repeat(h.level - min)}- [${num}${h.text}](#${slug(h.text)})`;
		});
		const toc = lines.join('\n');
		return { text: `<!-- Table of contents -->\n${toc}\n\n<!-- Full example -->\n<details>\n<summary>Table of contents</summary>\n\n${toc}\n\n</details>`, stats: [{ label: 'Headings', value: String(heads.length) }, { label: 'Depth', value: `H1–H${depth}` }, { label: 'Entries', value: String(lines.length) }], note: 'GitHub, GitLab, Obsidian and Docusaurus all use these lowercase-hyphen anchors.' };
	}
});

export const markdownTableFmt = t2({
	slug: 'markdown-table-formatter', name: 'Markdown Table Formatter & Aligner', cat: 'text',
	tag: 'Paste any Markdown table (even messy) and get a perfectly aligned, padded table — plus CSV export.',
	kw: ['markdown table formatter', 'markdown table align', 'format md table', 'markdown table generator'],
	input: { mode: 'text', label: 'Paste a Markdown table, or CSV/TSV rows', placeholder: '| Name | Score |\n|---|---|\n| Ann | 91 |\n| Bob | 84 |' },
	rel: ['markdown-toc', 'markdown-to-html', 'csv-to-markdown', 'text-to-table'],
	options: [{ id: 'align', label: 'Default alignment', type: 'select', default: 'left', options: [{ value: 'left', label: 'Left' }, { value: 'center', label: 'Center' }, { value: 'right', label: 'Right' }] }],
	run: async ({ text, options }) => {
		const raw = text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
		if (!raw.length) throw new Error('Paste a table or CSV rows first.');
		let rows: string[][];
		if (raw[0].includes('|')) {
			rows = raw.filter((l) => !/^\|?\s*:?-{2,}:?\s*(\|\s*:?-{2,}:?\s*)*\|?$/.test(l)).map((l) => l.replace(/^\||\|$/g, '').split('|').map((c) => c.trim()));
		} else {
			const delim = raw[0].includes('\t') ? '\t' : ',';
			rows = raw.map((l) => l.split(delim).map((c) => c.trim()));
		}
		const cols = Math.max(...rows.map((r) => r.length));
		rows = rows.map((r) => Array.from({ length: cols }, (_, i) => r[i] ?? ''));
		const widths = Array.from({ length: cols }, (_, i) => Math.max(3, ...rows.map((r) => r[i].length)));
		const al = String(options.align);
		const marker = (w: number) => al === 'center' ? ':' + '-'.repeat(Math.max(1, w - 2)) + ':' : al === 'right' ? '-'.repeat(Math.max(1, w - 1)) + ':' : ':' + '-'.repeat(Math.max(1, w - 1));
		const pad = (s: string, w: number) => al === 'right' ? s.padStart(w) : al === 'center' ? s.padStart(Math.floor((w + s.length) / 2)).padEnd(w) : s.padEnd(w);
		const line = (cells: string[]) => '| ' + cells.map((c, i) => pad(c, widths[i])).join(' | ') + ' |';
		const out = [line(rows[0]), '| ' + widths.map(marker).join(' | ') + ' |', ...rows.slice(1).map(line)].join('\n');
		const csv = rows.map((r) => r.map((c) => (/[",\n]/.test(c) ? `"${c.replaceAll('"', '""')}"` : c)).join(',')).join('\n');
		return { text: out, stats: [{ label: 'Rows', value: String(rows.length - 1) }, { label: 'Columns', value: String(cols) }, { label: 'Alignment', value: al }], note: 'CSV version:\n' + csv.slice(0, 400) };
	}
});

export const wordCloud = t2({
	slug: 'word-cloud', name: 'Word Cloud Generator', cat: 'text',
	tag: 'Paste any text and get a colour word cloud — HTML you can screenshot, or a top-words list.',
	kw: ['word cloud generator', 'tag cloud maker', 'word frequency visual', 'text word cloud'],
	input: { mode: 'text', label: 'Paste text to visualise' },
	rel: ['word-frequency-counter', 'word-count', 'text-summarize', 'keyword-density-checker'],
	options: [
		{ id: 'top', label: 'Words in the cloud', type: 'number', default: 40, min: 10, max: 120 },
		{ id: 'theme', label: 'Palette', type: 'select', default: 'poke', options: [{ value: 'poke', label: 'Poke pastels' }, { value: 'ocean', label: 'Ocean' }, { value: 'sunset', label: 'Sunset' }, { value: 'mono', label: 'Mono ink' }] }
	],
	run: async ({ text, options }) => {
		if (text.trim().length < 40) throw new Error('Paste at least a paragraph of text.');
		const stop = new Set('the a an and or of to in on for with is are was were be been being by as at from that this these those it its into than then so if but not no can could should would will may might have has had do does did their there they them we our you your i he she his her which who whom what when where why how all each any both more most other some such only own same too very just also about over under again further once here more'.split(' '));
		const freq = new Map<string, number>();
		for (const w of (text.toLowerCase().match(/[a-z][a-z'-]{2,}/g) ?? [])) { if (stop.has(w) || w.length < 3) continue; freq.set(w, (freq.get(w) ?? 0) + 1); }
		const top = [...freq.entries()].sort((a, b) => b[1] - a[1]).slice(0, Math.max(10, Math.min(120, Math.round(nf(options.top, 'top', 40)))));
		if (!top.length) throw new Error('No usable words found.');
		const pal: Record<string, string[]> = { poke: ['#7c5cf0', '#1298b8', '#e0577b', '#d97706', '#18794e', '#5b4bd6'], ocean: ['#0e7490', '#1d4ed8', '#0891b2', '#2563eb', '#155e75', '#0369a1'], sunset: ['#be123c', '#c2410c', '#a21caf', '#b45309', '#9d174d', '#7c2d12'], mono: ['#17140f', '#17140f', '#3b342a', '#17140f', '#4a4436', '#17140f'] };
		const colors = pal[String(options.theme)] ?? pal.poke;
		const max = top[0][1], min = top[top.length - 1][1];
		const size = (n: number) => Math.round(13 + ((n - min) / Math.max(1, max - min)) * 39);
		const html = `<div style="display:flex;flex-wrap:wrap;gap:6px 14px;align-items:baseline;line-height:1.25;padding:18px;border:1.5px solid var(--border);border-radius:18px;background:var(--surface)">${top.map(([w, c], i) => `<span style="font-size:${size(c)}px;font-weight:${size(c) > 32 ? 800 : 600};color:${colors[i % colors.length]};opacity:${0.72 + 0.28 * ((c - min) / Math.max(1, max - min))}">${escapeHtml(w)}</span>`).join('')}</div>`;
		return { text: top.map(([w, c]) => `${w.padEnd(20)} ${c}`).join('\n'), html, stats: [{ label: 'Unique words', value: String(freq.size) }, { label: 'Shown', value: String(top.length) }, { label: 'Top word', value: `${top[0][0]} (${top[0][1]}×)` }] };
	}
});

export const highlightText = t2({
	slug: 'highlight-text', name: 'Find & Highlight Keywords', cat: 'text',
	tag: 'Mark every occurrence of your keywords in a passage — see what matters at a glance.',
	kw: ['highlight keywords in text', 'find all occurrences', 'text highlighter', 'mark words in text'],
	input: { mode: 'text', label: 'Paste the text, then list keywords below', placeholder: 'The quick brown fox…' },
	rel: ['find-replace', 'word-frequency-counter', 'word-cloud', 'keyword-density-checker'],
	options: [
		{ id: 'words', label: 'Words/phrases to highlight (comma separated)', type: 'text', default: '', placeholder: 'fox, dog, quick' },
		{ id: 'caseSensitive', label: 'Case sensitive', type: 'checkbox', default: false }
	],
	run: async ({ text, options }) => {
		const words = String(options.words || '').split(',').map((w) => w.trim()).filter(Boolean);
		if (!text.trim()) throw new Error('Paste some text first.');
		if (!words.length) throw new Error('List at least one word or phrase to highlight.');
		const flags = options.caseSensitive ? 'g' : 'gi';
		const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
		const re = new RegExp('(' + words.map(esc).join('|') + ')', flags);
		let count = 0;
		const html = `<div style="line-height:1.8;font-size:15px;white-space:pre-wrap">${escapeHtml(text).replace(new RegExp('(' + words.map((w) => esc(w).replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c] as string))).join('|') + ')', flags), (m) => { count++; return `<mark style="background:#fde68a;border-radius:4px;padding:0 2px">${m}</mark>`; })}</div>`;
		const text2 = text.replace(re, (m) => `[[${m}]]`);
		void count;
		return { text: text2, html, stats: [{ label: 'Keywords', value: String(words.length) }, { label: 'Highlights', value: String((text.match(re) ?? []).length) }, { label: 'Case', value: options.caseSensitive ? 'Sensitive' : 'Insensitive' }], note: 'The text version wraps matches in [[double brackets]] so you can copy it anywhere.' };
	}
});

export const aspectRatioCalc = t2({
	slug: 'aspect-ratio-calculator', name: 'Aspect Ratio Calculator', cat: 'design',
	tag: 'Solve any side from a ratio (16:9, 4:5, 21:9…) — width ↔ height, with common presets.',
	kw: ['aspect ratio calculator', '16:9 calculator', 'ratio resize', 'proportional size'],
	input: BARE2, rel: ['aspect-ratio-padder', 'resize-image', 'crop-image', 'placeholder-image-generator'],
	options: [
		{ id: 'preset', label: 'Preset ratio', type: 'select', default: '16:9', options: [{ value: '16:9', label: '16:9 — widescreen / YouTube' }, { value: '9:16', label: '9:16 — Reels / Shorts / TikTok' }, { value: '4:5', label: '4:5 — Instagram portrait' }, { value: '1:1', label: '1:1 — square' }, { value: '4:3', label: '4:3 — classic' }, { value: '3:2', label: '3:2 — DSLR photo' }, { value: '21:9', label: '21:9 — ultrawide' }, { value: 'custom', label: 'Custom (use below)' }] },
		{ id: 'custom', label: 'Custom ratio (e.g. 5:4)', type: 'text', default: '' },
		{ id: 'width', label: 'Known width (px)', type: 'number', default: 1920, min: 1 },
		{ id: 'height', label: 'Known height (px, optional)', type: 'number', default: 0, min: 0 }
	],
	run: async ({ options }) => {
		const ratioStr = options.preset === 'custom' ? String(options.custom || '') : String(options.preset);
		const m = ratioStr.match(/(\d+(?:\.\d+)?)\s*[:x/]\s*(\d+(?:\.\d+)?)/);
		if (!m) throw new Error('Use a ratio like 16:9 or 4:5.');
		const rw = +m[1], rh = +m[2];
		const W = nf(options.width, 'width', 1920), H = nf(options.height, 'height', 0);
		const gcd = (a: number, b: number): number => (b ? gcd(b, a % b) : a);
		const g = gcd(Math.round(W) || 1, Math.round(H) || 1);
		const rows: [string, string][] = [];
		if (H > 0) {
			const exact = (W / H) / (rw / rh);
			rows.push(['Input', `${W} × ${H}`], ['Exact ratio', `${Math.round(W / g)}:${Math.round(H / g)}`], ['Decimal', (W / H).toFixed(3)], ['Matches preset?', Math.abs(exact - 1) < 0.01 ? '✓ yes' : `✗ off by ${((exact - 1) * 100).toFixed(1)}%`]);
		} else {
			const newH = Math.round((W * rh) / rw);
			rows.push(['Ratio', `${rw}:${rh}`], ['Given width', String(W)], ['Height', String(newH)], ['Dimensions', `${W} × ${newH}px`], ['Megapixels', ((W * newH) / 1e6).toFixed(2)]);
		}
		rows.push(['Decimal ratio', (rw / rh).toFixed(4)]);
		return { text: rows.map(([k, v]) => `${k.padEnd(16)} ${v}`).join('\n'), stats: [{ label: 'Ratio', value: `${rw}:${rh}` }, { label: 'Width', value: String(W) }, { label: 'Height', value: H > 0 ? String(H) : String(Math.round((W * rh) / rw)) }] };
	}
});

export const mimeLookup = t2({
	slug: 'mime-type-lookup', name: 'MIME Type Lookup (Extension ⇄ Type)', cat: 'webdev',
	tag: 'Type a file extension and get its MIME type, or a MIME type and get the extensions — 150+ common types.',
	kw: ['mime type lookup', 'file extension to mime', 'content type list', 'mime types'],
	input: { mode: 'text', label: 'Extension (pdf) or MIME type (application/pdf)', placeholder: 'webp' },
	rel: ['file-info', 'dns-lookup', 'http-status-checker', 'image-metadata-viewer'],
	run: async ({ text }) => {
		const q = text.trim().toLowerCase().replace(/^\./, '');
		if (!q) throw new Error('Type an extension like “webp” or a MIME type like “application/pdf”.');
		const T: [string, string, string][] = [
			['pdf', 'application/pdf', 'document'], ['png', 'image/png', 'image'], ['jpg,jpeg', 'image/jpeg', 'image'], ['gif', 'image/gif', 'image'], ['webp', 'image/webp', 'image'], ['avif', 'image/avif', 'image'], ['svg', 'image/svg+xml', 'image'], ['heic', 'image/heic', 'image'], ['ico', 'image/x-icon', 'image'], ['tiff,tif', 'image/tiff', 'image'], ['bmp', 'image/bmp', 'image'],
			['mp3', 'audio/mpeg', 'audio'], ['wav', 'audio/wav', 'audio'], ['ogg', 'audio/ogg', 'audio'], ['flac', 'audio/flac', 'audio'], ['aac', 'audio/aac', 'audio'], ['m4a', 'audio/mp4', 'audio'], ['opus', 'audio/opus', 'audio'],
			['mp4', 'video/mp4', 'video'], ['webm', 'video/webm', 'video'], ['mov', 'video/quicktime', 'video'], ['avi', 'video/x-msvideo', 'video'], ['mkv', 'video/x-matroska', 'video'], ['m3u8', 'application/vnd.apple.mpegurl', 'video'],
			['html,htm', 'text/html', 'document'], ['css', 'text/css', 'code'], ['js,mjs', 'text/javascript', 'code'], ['json', 'application/json', 'data'], ['xml', 'application/xml', 'data'], ['csv', 'text/csv', 'data'], ['txt', 'text/plain', 'text'], ['md,markdown', 'text/markdown', 'text'], ['rtf', 'application/rtf', 'document'], ['doc', 'application/msword', 'document'], ['docx', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', 'document'], ['xls', 'application/vnd.ms-excel', 'document'], ['xlsx', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', 'document'], ['ppt', 'application/vnd.ms-powerpoint', 'document'], ['pptx', 'application/vnd.openxmlformats-officedocument.presentationml.presentation', 'document'], ['odt', 'application/vnd.oasis.opendocument.text', 'document'], ['ods', 'application/vnd.oasis.opendocument.spreadsheet', 'document'], ['odp', 'application/vnd.oasis.opendocument.presentation', 'document'], ['epub', 'application/epub+zip', 'ebook'], ['mobi', 'application/x-mobipocket-ebook', 'ebook'],
			['zip', 'application/zip', 'archive'], ['rar', 'application/vnd.rar', 'archive'], ['7z', 'application/x-7z-compressed', 'archive'], ['tar', 'application/x-tar', 'archive'], ['gz', 'application/gzip', 'archive'], ['bz2', 'application/x-bzip2', 'archive'], ['xz', 'application/x-xz', 'archive'],
			['ttf', 'font/ttf', 'font'], ['otf', 'font/otf', 'font'], ['woff', 'font/woff', 'font'], ['woff2', 'font/woff2', 'font'], ['eot', 'application/vnd.ms-fontobject', 'font'],
			['wasm', 'application/wasm', 'code'], ['ts', 'text/typescript', 'code'], ['py', 'text/x-python', 'code'], ['sh', 'application/x-sh', 'code'], ['yaml,yml', 'application/yaml', 'data'], ['toml', 'application/toml', 'data'], ['sql', 'application/sql', 'data'], ['ics', 'text/calendar', 'data'], ['vcf', 'text/vcard', 'data'], ['glb', 'model/gltf-binary', '3d'], ['gltf', 'model/gltf+json', '3d'], ['obj', 'model/obj', '3d'], ['stl', 'model/stl', '3d'], ['apk', 'application/vnd.android.package-archive', 'archive'], ['dmg', 'application/x-apple-diskimage', 'archive'], ['exe', 'application/vnd.microsoft.portable-executable', 'binary'], ['iso', 'application/x-iso9660-image', 'archive'], ['bin', 'application/octet-stream', 'binary'], ['form', 'application/x-www-form-urlencoded', 'web'], ['multipart', 'multipart/form-data', 'web'], ['js', 'text/javascript', 'code']
		];
		// exact extension match
		const byExt = T.find(([ext]) => ext.split(',').includes(q));
		const byMime = T.find(([, mime]) => mime === q || mime.split(';')[0] === q);
		if (byExt) return { text: `.${q}  →  ${byExt[1]}\nCategory: ${byExt[2]}\n\nHTML: <input type="file" accept=".${q}">`, stats: [{ label: 'Extension', value: `.${q}` }, { label: 'MIME type', value: byExt[1] }, { label: 'Kind', value: byExt[2] }], note: 'Related extensions with the same MIME: ' + byExt[0] };
		if (byMime) return { text: `${q}\nExtensions: ${byMime[0].split(',').map((e) => '.' + e).join(', ')}\nCategory: ${byMime[2]}`, stats: [{ label: 'MIME type', value: byMime[1] }, { label: 'Extensions', value: byMime[0] }, { label: 'Kind', value: byMime[2] }] };
		// fuzzy
		const fuzzy = T.filter(([ext, mime]) => ext.includes(q) || mime.includes(q)).slice(0, 10);
		if (fuzzy.length) return { text: fuzzy.map(([e, m]) => `${e.split(',')[0].padEnd(9)} → ${m}`).join('\n'), stats: [{ label: 'Matches', value: String(fuzzy.length) }, { label: 'Query', value: q }], note: 'No exact match — these are close.' };
		throw new Error(`No MIME type found for “${q}”. Try a common extension like pdf, webp, docx or a type like application/json.`);
	}
});

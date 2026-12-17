import { q, num, fmt, round } from '../../quick';

const T = (label = 'Your text', placeholder = 'Paste or type text here…') => ({ mode: 'text' as const, label, placeholder });

/* ---------------- Fancy Unicode alphabets ---------------- */

const RANGES: Record<string, (s: string) => string> = {
		bold: (s) => s.replace(/[a-zA-Z0-9]/g, (c) => {
			if (c >= '0' && c <= '9') return String.fromCodePoint(0x1d7ce + parseInt(c, 10));
			const b = c >= 'a' ? 0x1d41a : 0x1d400;
			return String.fromCodePoint(b + (c.toLowerCase().charCodeAt(0) - 97));
		}),
		italic: (s) => s.replace(/[a-zA-Z]/g, (c) => {
			const b = c >= 'a' ? 0x1d44e : 0x1d434;
			const low = c.toLowerCase();
			if (low === 'h') return c >= 'a' ? 'ℎ' : '𝐻';
			return String.fromCodePoint(b + (low.charCodeAt(0) - 97));
		}),
		boldItalic: (s) => s.replace(/[a-zA-Z0-9]/g, (c) => {
			if (c >= '0' && c <= '9') return String.fromCodePoint(0x1d7ce + parseInt(c, 10));
			const b = c >= 'a' ? 0x1d482 : 0x1d468;
			return String.fromCodePoint(b + (c.toLowerCase().charCodeAt(0) - 97));
		}),
		script: (s) => s.replace(/[a-zA-Z]/g, (c) => {
			const b = c >= 'a' ? 0x1d4b6 : 0x1d49c;
			const low = c.toLowerCase();
			const special: Record<string, string> = { e: 'ℯ', g: 'ℊ', o: 'ℴ' };
			if (c >= 'a' && special[low]) return special[low];
			return String.fromCodePoint(b + (low.charCodeAt(0) - 97));
		}),
		fraktur: (s) => s.replace(/[a-zA-Z]/g, (c) => {
			const low = c.toLowerCase();
			const specialUp: Record<string, string> = { c: 'ℭ', h: 'ℌ', i: 'ℑ', r: 'ℜ', z: 'ℨ' };
			if (c < 'a' && specialUp[low]) return specialUp[low];
			const b = c >= 'a' ? 0x1d51e : 0x1d504;
			return String.fromCodePoint(b + (low.charCodeAt(0) - 97));
		}),
		doubleStruck: (s) => s.replace(/[a-zA-Z0-9]/g, (c) => {
			if (c >= '0' && c <= '9') return String.fromCodePoint(0x1d7d8 + parseInt(c, 10));
			const low = c.toLowerCase();
			const specialUp: Record<string, string> = { c: 'ℂ', h: 'ℍ', n: 'ℕ', p: 'ℙ', q: 'ℚ', r: 'ℝ', z: 'ℤ' };
			if (c < 'a' && specialUp[low]) return specialUp[low];
			const b = c >= 'a' ? 0x1d552 : 0x1d538;
			return String.fromCodePoint(b + (low.charCodeAt(0) - 97));
		}),
		monospace: (s) => s.replace(/[a-zA-Z0-9]/g, (c) => {
			if (c >= '0' && c <= '9') return String.fromCodePoint(0x1d7f6 + parseInt(c, 10));
			const b = c >= 'a' ? 0x1d68a : 0x1d670;
			return String.fromCodePoint(b + (c.toLowerCase().charCodeAt(0) - 97));
		}),
		sansSerifBold: (s) => s.replace(/[a-zA-Z0-9]/g, (c) => {
			if (c >= '0' && c <= '9') return String.fromCodePoint(0x1d7ec + parseInt(c, 10));
			const b = c >= 'a' ? 0x1d5ee : 0x1d5d4;
			return String.fromCodePoint(b + (c.toLowerCase().charCodeAt(0) - 97));
		}),
		sansSerif: (s) => s.replace(/[a-zA-Z0-9]/g, (c) => {
			if (c >= '0' && c <= '9') return String.fromCodePoint(0x1d7e2 + parseInt(c, 10));
			const b = c >= 'a' ? 0x1d5ba : 0x1d5a0;
			return String.fromCodePoint(b + (c.toLowerCase().charCodeAt(0) - 97));
		}),
		circled: (s) => s.replace(/[a-zA-Z0-9]/g, (c) => {
			const low = c.toLowerCase();
			if (low >= 'a' && low <= 'z') {
				const out = low === 'q' ? 'ⓠ' : String.fromCodePoint(0x24d0 + (low.charCodeAt(0) - 97));
				return c < 'a' ? (low === 'q' ? 'Ⓠ' : String.fromCodePoint(0x24b6 + (low.charCodeAt(0) - 97))) : out;
			}
			return String.fromCodePoint(0x2460 - 1 + parseInt(c, 10));
		}),
		squared: (s) => s.replace(/[a-zA-Z]/g, (c) => {
			const low = c.toLowerCase();
			return c < 'a' ? String.fromCodePoint(0x1f130 + (low.charCodeAt(0) - 97)) : String.fromCodePoint(0x1f130 + (low.charCodeAt(0) - 97));
		}),
		fullwidth: (s) => s.replace(/[!-~]/g, (c) => String.fromCodePoint(c.charCodeAt(0) + 0xfee0)).replace(/ /g, '　'),
		smallcaps: (s) => {
			const sc: Record<string, string> = { a: 'ᴀ', b: 'ʙ', c: 'ᴄ', d: 'ᴅ', e: 'ᴇ', f: 'ꜰ', g: 'ɢ', h: 'ʜ', i: 'ɪ', j: 'ᴊ', k: 'ᴋ', l: 'ʟ', m: 'ᴍ', n: 'ɴ', o: 'ᴏ', p: 'ᴘ', q: 'ǫ', r: 'ʀ', s: 'ꜱ', t: 'ᴛ', u: 'ᴜ', v: 'ᴠ', w: 'ᴡ', x: 'x', y: 'ʏ', z: 'ᴢ' };
			return s.replace(/[a-zA-Z]/g, (c) => sc[c.toLowerCase()] ?? c);
		},
		upsideDown: (s) => {
			const flip: Record<string, string> = { a: 'ɐ', b: 'q', c: 'ɔ', d: 'p', e: 'ǝ', f: 'ɟ', g: 'ƃ', h: 'ɥ', i: 'ᴉ', j: 'ɾ', k: 'ʞ', l: 'l', m: 'ɯ', n: 'u', o: 'o', p: 'd', q: 'b', r: 'ɹ', s: 's', t: 'ʇ', u: 'n', v: 'ʌ', w: 'ʍ', x: 'x', y: 'ʎ', z: 'z' };
			return [...s.toLowerCase()].reverse().map((c) => flip[c] ?? c).join('');
		},
		strikethrough: (s) => [...s].map((c) => (c === ' ' ? c : c + '\u0336')).join(''),
		underline: (s) => [...s].map((c) => (c === ' ' ? c : c + '\u0332')).join(''),
		slash: (s) => [...s].map((c) => (c === ' ' ? c : c + '\u0338')).join(''),
		wide: (s) => [...s].map((c) => (c === ' ' ? ' ' : c + '\u2009')).join('')
};

const STYLES: [string, string][] = [
	['bold', '𝗕𝗼𝗹𝗱'], ['italic', '𝐼𝑡𝑎𝑙𝑖𝑐'], ['boldItalic', '𝑩𝒐𝒍𝒅 𝑰𝒕𝒂𝒍𝒊𝒄'], ['script', '𝒮𝒸𝓇𝒾𝓅𝓉'], ['fraktur', '𝔉𝔯𝔞𝔨𝔱𝔲𝔯'],
	['doubleStruck', '𝔻𝕠𝕦𝕓𝕝𝕖-𝕤𝕥𝕣𝕦𝕔𝕜'], ['monospace', '𝙼𝚘𝚗𝚘𝚜𝚙𝚊𝚌𝚎'], ['sansSerifBold', '𝗦𝗮𝗻𝘀 𝗕𝗼𝗹𝗱'], ['sansSerif', '𝖲𝖺𝗇𝗌'],
	['circled', 'Ⓒⓘⓡⓒⓛⓔⓓ'], ['squared', '🅂🅀🅄🄰🅁🄴🄳'], ['fullwidth', 'Ｆｕｌｌｗｉｄｔｈ'], ['smallcaps', 'Sᴍᴀʟʟ ᴄᴀᴘs'], ['upsideDown', 'uʍop ǝpᴉsdn'],
	['strikethrough', 'Strikethrough'], ['underline', 'Underline'], ['slash', 'Slashed'], ['wide', 'W i d e']
];

export const fancyTextGenerator = q({
	slug: 'fancy-text-generator',
	name: 'Fancy Text Generator (18 Styles)',
	cat: 'text',
	tag: 'Turn plain text into 18 Unicode styles — copy-pasteable into bios and chats.',
	input: T('Your text', 'Type something to style…'),
	keywords: ['fancy text generator', 'cool text', 'unicode text', 'stylish font'],
	related: ['cursed-text-generator', 'unicode-text-converter', 'zalgo-text-generator', 'small-text-generator'],
	run: async ({ text }) => {
		const t = text || 'Hello';
		const all = STYLES.map(([key, name]) => `${name.replace(/[^\x20-\x7e\u2010-\u2026]/g, (m) => m)}
${RANGES[key](t)}`).join('\n\n');
		const html = `<div style="display:grid;gap:10px">${STYLES.map(([key, name]) => `<div style="display:flex;gap:12px;align-items:baseline;flex-wrap:wrap"><span style="min-width:130px;font-size:12px;color:var(--muted)">${name}</span><span style="font-size:17px">${RANGES[key](t).replaceAll('&', '&amp;').replaceAll('<', '&lt;')}</span></div>`).join('')}</div>`;
		return { text: all, html, stats: [{ label: 'Styles', value: '18' }, { label: 'Input chars', value: String(t.length) }] };
	}
});

export const toBoldText = q({
	slug: 'bold-text-generator',
	name: 'Bold Text Generator',
	cat: 'text',
	tag: 'Make 𝗯𝗼𝗹𝗱 Unicode text that survives copy-paste in bios and captions.',
	input: T('Your text', 'Type text…'),
	keywords: ['bold text generator', 'bold letters', 'unicode bold'],
	related: ['fancy-text-generator', 'italic-text-generator', 'small-text-generator'],
	run: async ({ text }) => {
		const out = RANGES.bold(text || 'Bold text');
		return { text: out, stats: [{ label: 'Characters', value: String(out.length) }] };
	}
});

export const italicText = q({
	slug: 'italic-text-generator',
	name: 'Italic & Cursive Text Generator',
	cat: 'text',
	tag: '𝐼𝑡𝑎𝑙𝑖𝑐 and 𝒻𝒶𝓃𝒸𝓎 cursive Unicode text in one click.',
	input: T('Your text', 'Type text…'),
	keywords: ['italic text', 'cursive text generator', 'fancy cursive'],
	related: ['fancy-text-generator', 'bold-text-generator', 'small-text-generator', 'upside-down-text'],
	run: async ({ text }) => {
		const t = text || 'Italic text';
		const it = RANGES.italic(t), bi = RANGES.boldItalic(t), sc = RANGES.script(t);
		return { text: `Italic:\n${it}\n\nBold italic:\n${bi}\n\nCursive / script:\n${sc}`, stats: [{ label: 'Styles', value: '3' }] };
	}
});

export const smallText = q({
	slug: 'small-text-generator',
	name: 'Small Text Generator (Subscript, Superscript, Small Caps)',
	cat: 'text',
	tag: 'Tiny text styles: ˢᵘᵇˢᶜʀⁱᵖᵗ, ˢᵘᵖᵉʳˢᶜʳⁱᵖᵗ and Sᴍᴀʟʟ ᴄᴀᴘs.',
	input: T('Your text', 'Type text…'),
	keywords: ['small text generator', 'subscript text', 'superscript text', 'small caps'],
	related: ['fancy-text-generator', 'bold-text-generator', 'upside-down-text', 'zalgo-text-generator'],
	run: async ({ text }) => {
		const t = text || 'small text';
		const sup: Record<string, string> = { a: 'ᵃ', b: 'ᵇ', c: 'ᶜ', d: 'ᵈ', e: 'ᵉ', f: 'ᶠ', g: 'ᵍ', h: 'ʰ', i: 'ⁱ', j: 'ʲ', k: 'ᵏ', l: 'ˡ', m: 'ᵐ', n: 'ⁿ', o: 'ᵒ', p: 'ᵖ', q: 'ᑫ', r: 'ʳ', s: 'ˢ', t: 'ᵗ', u: 'ᵘ', v: 'ᵛ', w: 'ʷ', x: 'ˣ', y: 'ʸ', z: 'ᶻ', 0: '⁰', 1: '¹', 2: '²', 3: '³', 4: '⁴', 5: '⁵', 6: '⁶', 7: '⁷', 8: '⁸', 9: '⁹', '+': '⁺', '-': '⁻', '=': '⁼', '(': '⁽', ')': '⁾' };
		const sub: Record<string, string> = { a: 'ₐ', e: 'ₑ', h: 'ₕ', i: 'ᵢ', j: 'ⱼ', k: 'ₖ', l: 'ₗ', m: 'ₘ', n: 'ₙ', o: 'ₒ', p: 'ₚ', r: 'ᵣ', s: 'ₛ', t: 'ₜ', u: 'ᵤ', v: 'ᵥ', x: 'ₓ', 0: '₀', 1: '₁', 2: '₂', 3: '₃', 4: '₄', 5: '₅', 6: '₆', 7: '₇', 8: '₈', 9: '₉', '+': '₊', '-': '₋', '=': '₌', '(': '₍', ')': '₎' };
		const up = [...t.toLowerCase()].map((c) => sup[c] ?? c).join('');
		const low = [...t.toLowerCase()].map((c) => sub[c] ?? c).join('');
		return { text: `Subscript:\n${low}\n\nSuperscript:\n${up}\n\nSmall caps:\n${RANGES.smallcaps(t)}\n\nCircled:\n${RANGES.circled(t)}`, stats: [{ label: 'Styles', value: '4' }] };
	}
});

export const upsideDown = q({
	slug: 'upside-down-text',
	name: 'Upside-Down Text Generator',
	cat: 'text',
	tag: 'Flip your text 180° and reverse it — ¡sǝᴉʇlɐ uʍop ǝpᴉsd∩.',
	input: T('Your text', 'Type text to flip…'),
	keywords: ['upside down text', 'flip text', 'mirror text'],
	related: ['mirror-text-generator', 'fancy-text-generator', 'zalgo-text-generator'],
	run: async ({ text }) => {
		const out = RANGES.upsideDown(text || 'upside down');
		return { text: out, stats: [{ label: 'Characters', value: String(out.length) }] };
	}
});

export const mirrorText = q({
	slug: 'mirror-text-generator',
	name: 'Mirror / Reverse Text Generator',
	cat: 'text',
	tag: 'Reverse the character order, or mirror it with Unicode lookalikes.',
	input: T('Your text', 'Type text…'),
	options: [{ id: 'mode', label: 'Mode', type: 'select', default: 'mirror', options: [{ value: 'mirror', label: 'Mirror (flipped letters)' }, { value: 'reverse', label: 'Reverse characters' }, { value: 'word', label: 'Reverse word order' }] }],
	keywords: ['mirror text', 'reverse text', 'backwards text generator'],
	related: ['upside-down-text', 'fancy-text-generator', 'zalgo-text-generator'],
	run: async ({ text, options }) => {
		const t = text || 'mirror';
		const mirrorMap: Record<string, string> = { a: 'ɒ', b: 'd', c: 'ɔ', d: 'b', e: 'ɘ', f: 'ꟻ', g: 'ǫ', h: 'ʜ', i: 'i', j: 'ꞁ', k: 'ʞ', l: 'l', m: 'm', n: 'n', o: 'o', p: 'q', q: 'p', r: 'ɿ', s: 'ƨ', t: 'ƚ', u: 'u', v: 'v', w: 'w', x: 'x', y: 'ʏ', z: 'z' };
		let out: string;
		if (String(options.mode) === 'reverse') out = [...t].reverse().join('');
		else if (String(options.mode) === 'word') out = t.split(/\s+/).reverse().join(' ');
		else out = [...t.toLowerCase()].reverse().map((c) => mirrorMap[c] ?? c).join('');
		return { text: out, stats: [{ label: 'Mode', value: String(options.mode) }, { label: 'Characters', value: String(out.length) }] };
	}
});

export const zalgo = q({
	slug: 'zalgo-text-generator',
	name: 'Zalgo / Glitch Text Generator',
	cat: 'text',
	tag: 'Add creepy stacked diacritics above and below your text. Control the chaos level.',
	input: T('Your text', 'Type text to glitch…'),
	options: [{ id: 'level', label: 'Intensity', type: 'range', default: 4, min: 1, max: 10, step: 1 }],
	keywords: ['zalgo text', 'glitch text generator', 'creepy text'],
	related: ['fancy-text-generator', 'upside-down-text', 'cursed-text-generator', 'wide-text-generator'],
	run: async ({ text, options }) => {
		const lvl = Math.max(1, Math.min(10, num(options.level, 'level', 4)));
		const above = ['\u0300', '\u0301', '\u0302', '\u0303', '\u0304', '\u0306', '\u0307', '\u0308', '\u0309', '\u030a', '\u030b', '\u030c', '\u0312', '\u0313', '\u0314', '\u033d', '\u0342', '\u0343'];
		const below = ['\u0316', '\u0317', '\u0318', '\u0319', '\u031c', '\u031d', '\u031e', '\u031f', '\u0320', '\u0324', '\u0325', '\u0326', '\u0329', '\u032a', '\u032b', '\u0330', '\u0339', '\u033a'];
		const mid = ['\u0334', '\u0335', '\u0336', '\u0337', '\u0338'];
		let seed = 42;
		const rnd = () => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x7fffffff; };
		const out = [...(text || 'zalgo')].map((c) => {
			if (c === ' ' || c === '\n') return c;
			let s = c;
			const n = Math.round(lvl * 1.5);
			for (let i = 0; i < n; i++) {
				const pool = rnd() < 0.4 ? (rnd() < 0.5 ? above : below) : mid;
				s += pool[Math.floor(rnd() * pool.length)];
			}
			return s;
		}).join('');
		return { text: out, stats: [{ label: 'Intensity', value: `${lvl}/10` }, { label: 'Characters', value: String(out.length) }] };
	}
});

export const wideText = q({
	slug: 'wide-text-generator',
	name: 'Wide / Vaporwave Text Generator',
	cat: 'text',
	tag: 'S p a c e d - o u t and ｆｕｌｌｗｉｄｔｈ aesthetic text.',
	input: T('Your text', 'Type text…'),
	keywords: ['wide text', 'aesthetic text', 'vaporwave text'],
	related: ['fancy-text-generator', 'small-text-generator', 'upside-down-text', 'zalgo-text-generator'],
	run: async ({ text }) => {
		const t = text || 'aesthetic';
		const wide = [...t].join(' ');
		const fw = RANGES.fullwidth(t);
		return { text: `Spaced:\n${wide}\n\nFull-width (vaporwave):\n${fw}\n\nSquared:\n${RANGES.squared(t)}`, stats: [{ label: 'Styles', value: '3' }] };
	}
});

export const cursedText = q({
	slug: 'cursed-text-generator',
	name: 'Cursed Text Generator',
	cat: 'text',
	tag: 'Combines flipped, glitched and struck-through styles for maximum cursed energy.',
	input: T('Your text', 'Type text…'),
	keywords: ['cursed text', 'weird text generator', 'chaos text'],
	related: ['zalgo-text-generator', 'upside-down-text', 'fancy-text-generator', 'wide-text-generator'],
	run: async ({ text }) => {
		const t = text || 'cursed';
		const a = RANGES.strikethrough(RANGES.bold(t));
		const b = RANGES.upsideDown(RANGES.slash(t));
		const c = RANGES.fraktur(t) + ' ༄';
		const d = [...RANGES.fullwidth(t)].join('\u0334');
		return { text: `${a}\n\n${b}\n\n${c}\n\n${d}`, stats: [{ label: 'Variants', value: '4' }] };
	}
});

export const unicodeText = q({
	slug: 'unicode-text-converter',
	name: 'Unicode Text Converter',
	cat: 'text',
	tag: 'Escaped Unicode (\\uXXXX), HTML entities, code points and back to text.',
	input: T('Your text', 'Paste text or \\uXXXX escapes…'),
	options: [{ id: 'mode', label: 'Convert to', type: 'select', default: 'esc', options: [
		{ value: 'esc', label: 'Unicode escapes (\\uXXXX)' }, { value: 'codepoints', label: 'Code points (U+XXXX)' }, { value: 'html', label: 'HTML entities' }, { value: 'decode', label: 'Decode escapes back to text' }
	] }],
	keywords: ['unicode converter', 'unicode escape', 'code point lookup'],
	related: ['fancy-text-generator', 'html-entities', 'text-to-hex', 'binary-converter'],
	run: async ({ text, options }) => {
		if (!text.trim()) throw new Error('Paste some text first.');
		let out: string;
		switch (options.mode) {
			case 'codepoints': out = [...text].map((c) => 'U+' + c.codePointAt(0)!.toString(16).toUpperCase().padStart(4, '0')).join(' '); break;
			case 'html': out = [...text].map((c) => `&#${c.codePointAt(0)};`).join(''); break;
			case 'decode': out = text.replace(/\\u\{?([0-9a-fA-F]{1,6})\}?/g, (_, h) => String.fromCodePoint(parseInt(h, 16))).replace(/U\+([0-9a-fA-F]{4,6})/g, (_, h) => String.fromCodePoint(parseInt(h, 16))).replace(/&#x([0-9a-fA-F]+);/g, (_, h) => String.fromCodePoint(parseInt(h, 16))).replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(Number(d))); break;
			default: out = [...text].map((c) => { const cp = c.codePointAt(0)!; if (cp > 0xffff) { const v = cp - 0x10000; return '\\u' + (0xd800 + (v >> 10)).toString(16).toUpperCase() + '\\u' + (0xdc00 + (v & 0x3ff)).toString(16).toUpperCase(); } return cp < 128 ? c : '\\u' + cp.toString(16).toUpperCase().padStart(4, '0'); }).join('');
		}
		return { text: out, stats: [{ label: 'Characters', value: String([...text].length) }, { label: 'Mode', value: String(options.mode) }] };
	}
});

/* ---------------- Writing tools ---------------- */

export const characterCounter = q({
	slug: 'character-counter',
	name: 'Character Counter with Social Limits',
	cat: 'text',
	tag: 'Live counts for X, Instagram, meta description, SMS and more — with remaining room.',
	input: T('Your text', 'Paste text to count…'),
	keywords: ['character counter', 'twitter character count', 'letter count'],
	related: ['word-count', 'reading-time-calculator', 'keyword-density-checker'],
	run: async ({ text }) => {
		const chars = [...text].length;
		const noSpaces = text.replace(/\s/g, '').length;
		const words = text.trim() ? text.trim().split(/\s+/).length : 0;
		const limits: [string, number][] = [['X / Twitter', 280], ['SMS', 160], ['Meta description (recommended)', 160], ['Google title (pixels ≈)', 60], ['Instagram caption', 2200], ['YouTube title', 100], ['LinkedIn post', 3000]];
		const lines = limits.map(([n, max]) => `${n}: ${chars}/${max} — ${chars <= max ? `${max - chars} left` : `${chars - max} over`}`);
		return { text: `${chars} characters (${noSpaces} without spaces) · ${words} words\n\n${lines.join('\n')}`, stats: limits.slice(0, 4).map(([n, max]) => ({ label: n, value: `${chars}/${max}` })) };
	}
});

export const readingTime = q({
	slug: 'reading-time-calculator',
	name: 'Reading & Speaking Time Calculator',
	cat: 'text',
	tag: 'How long your text takes to read silently, read aloud or present on slides.',
	input: T('Your text', 'Paste your article, script or speech…'),
	options: [
		{ id: 'wpm', label: 'Reading speed (words/min)', type: 'number', default: 238, min: 50, max: 600 },
		{ id: 'speak', label: 'Speaking speed (words/min)', type: 'number', default: 130, min: 50, max: 300 }
	],
	keywords: ['reading time calculator', 'speech time', 'how long to read'],
	related: ['word-count', 'character-counter', 'keyword-density-checker', 'text-to-speech'],
	run: async ({ text, options }) => {
		const words = text.trim() ? text.trim().split(/\s+/).length : 0;
		if (!words) throw new Error('Paste some text first.');
		const wpm = num(options.wpm, 'reading speed', 238), spm = num(options.speak, 'speaking speed', 130);
		const read = words / wpm, speak = words / spm, slides = words / 100;
		const m = (min: number) => min < 1 ? `${Math.round(min * 60)} sec` : `${Math.floor(min)} min ${Math.round((min % 1) * 60)} sec`;
		return {
			text: `${words} words\n\nSilent reading: ${m(read)} (at ${wpm} wpm)\nRead aloud / speech: ${m(speak)} (at ${spm} wpm)\nPresentation slides (≈100 words each): ${Math.ceil(slides)} slides\nPodcast segment (≈150 wpm natural): ${m(words / 150)}`,
			stats: [
				{ label: 'Words', value: String(words) },
				{ label: 'Reading time', value: m(read) },
				{ label: 'Speaking time', value: m(speak) },
				{ label: 'Slides', value: String(Math.ceil(slides)) }
			]
		};
	}
});

export const keywordDensity = q({
	slug: 'keyword-density-checker',
	name: 'Keyword Density Checker',
	cat: 'text',
	tag: 'Top keywords and 2-word phrases with density % — for SEO editing.',
	input: T('Your text', 'Paste your page or article…'),
	options: [{ id: 'n', label: 'Show top', type: 'select', default: '15', options: [{ value: '10', label: '10' }, { value: '15', label: '15' }, { value: '25', label: '25' }, { value: '50', label: '50' }] }],
	keywords: ['keyword density checker', 'seo keyword tool', 'word frequency'],
	related: ['word-count', 'reading-time-calculator', 'character-counter', 'case-converter'],
	run: async ({ text, options }) => {
		const words = text.toLowerCase().match(/[a-z0-9\u0900-\u097f']+/g) ?? [];
		if (words.length < 5) throw new Error('Paste at least a paragraph of text.');
		const stop = new Set('the a an and or but if then than that this these those of to in on at for with by from as is are was were be been being it its it\'s i you he she we they them their our your my me not no so do does did have has had will would can could should may might just about into over under again more most other some such only own same too very s t can will'.split(' '));
		const count = (arr: string[]) => { const m = new Map<string, number>(); for (const w of arr) m.set(w, (m.get(w) ?? 0) + 1); return m; };
		const single = [...count(words).entries()].sort((a, b) => b[1] - a[1]);
		const bigrams = words.slice(0, -1).map((w, i) => `${w} ${words[i + 1]}`);
		const bi = [...count(bigrams).entries()].sort((a, b) => b[1] - a[1]);
		const top = Math.max(1, Math.min(50, num(options.n, 'n', 15)));
		const meaningful = single.filter(([w]) => w.length > 2 && !stop.has(w)).slice(0, top);
		const lines = meaningful.map(([w, c]) => `${w}: ${c}× (${((c / words.length) * 100).toFixed(2)}%)`);
		const biLines = bi.filter(([w]) => !w.split(' ').every((x) => stop.has(x)) && w.length > 6).slice(0, Math.min(10, top)).map(([w, c]) => `${w}: ${c}× (${((c / words.length) * 100).toFixed(2)}%)`);
		return {
			text: `Words: ${words.length}\n\nTop keywords:\n${lines.join('\n')}\n\nTop 2-word phrases:\n${biLines.join('\n')}\n\nAim for the main keyword at 0.5–2.5% density — anything higher reads as stuffing.`,
			stats: [
				{ label: 'Words', value: String(words.length) },
				{ label: 'Top keyword', value: `${meaningful[0]?.[0]} (${((meaningful[0]?.[1] ?? 0) / words.length * 100).toFixed(1)}%)` },
				{ label: 'Unique words', value: String(count(words).size) },
				{ label: 'Lexical variety', value: `${((count(words).size / words.length) * 100).toFixed(0)}%` }
			]
		};
	}
});

export const readabilityScore = q({
	slug: 'readability-checker',
	name: 'Readability Checker (Flesch & Grade Level)',
	cat: 'text',
	tag: 'Flesch Reading Ease, Flesch-Kincaid grade and Gunning Fog of your text.',
	input: T('Your text', 'Paste English text to score…'),
	keywords: ['readability checker', 'flesch kincaid', 'reading level'],
	related: ['word-count', 'reading-time-calculator', 'keyword-density-checker', 'character-counter'],
	run: async ({ text }) => {
		const clean = text.trim();
		if (clean.length < 20) throw new Error('Paste a sentence or two of English text.');
		const sentences = clean.split(/[.!?]+/).filter((s) => s.trim().length).length || 1;
		const words = clean.match(/[A-Za-z]+/g) ?? [];
		const syll = (w: string) => {
			w = w.toLowerCase().replace(/[^a-z]/g, '');
			if (w.length <= 3) return 1;
			w = w.replace(/(?:[^laeiouy]es|ed|[^laeiouy]e)$/, '').replace(/^y/, '');
			const m = w.match(/[aeiouy]{1,2}/g);
			return Math.max(1, m ? m.length : 1);
		};
		const totalSyll = words.reduce((s, w) => s + syll(w), 0);
		const wps = words.length / sentences, spw = totalSyll / (words.length || 1);
		const flesch = 206.835 - 1.015 * wps - 84.6 * spw;
		const fk = 0.39 * wps + 11.8 * spw - 15.59;
		const complex = words.filter((w) => syll(w) >= 3).length;
		const fog = 0.4 * (wps + 100 * complex / (words.length || 1));
		const label = flesch >= 90 ? 'Very easy — 5th grade' : flesch >= 80 ? 'Easy — 6th grade' : flesch >= 70 ? 'Fairly easy — 7th grade' : flesch >= 60 ? 'Standard — 8–9th grade' : flesch >= 50 ? 'Fairly difficult — 10–12th grade' : flesch >= 30 ? 'Difficult — college' : 'Very difficult — graduate';
		return {
			text: `${words.length} words · ${sentences} sentences · ${totalSyll} syllables\n\nFlesch Reading Ease: ${flesch.toFixed(1)} — ${label}\nFlesch-Kincaid Grade: ${fk.toFixed(1)}\nGunning Fog: ${fog.toFixed(1)}\nAvg sentence length: ${wps.toFixed(1)} words · syllables/word: ${spw.toFixed(2)}\n\nWeb copy reads best at grade 7–8 (Flesch 60+).`,
			stats: [
				{ label: 'Flesch', value: flesch.toFixed(1) },
				{ label: 'Grade level', value: fk.toFixed(1) },
				{ label: 'Gunning Fog', value: fog.toFixed(1) },
				{ label: 'Avg words/sentence', value: wps.toFixed(1) }
			]
		};
	}
});

export const wordFrequency = q({
	slug: 'word-frequency-counter',
	name: 'Word Frequency Counter',
	cat: 'text',
	tag: 'Every word ranked by how often it appears, with counts and percentages.',
	input: T('Your text', 'Paste text…'),
	options: [{ id: 'case', label: 'Case', type: 'select', default: 'lower', options: [{ value: 'lower', label: 'Ignore case' }, { value: 'keep', label: 'Case-sensitive' }] }],
	keywords: ['word frequency', 'word counter alphabetical', 'count repeated words'],
	related: ['keyword-density-checker', 'word-count', 'character-counter', 'sort-lines'],
	run: async ({ text, options }) => {
		const raw = String(options.case) === 'lower' ? text.toLowerCase() : text;
		const words = raw.match(/[\p{L}\p{N}']+/gu) ?? [];
		if (!words.length) throw new Error('Paste some text first.');
		const m = new Map<string, number>();
		for (const w of words) m.set(w, (m.get(w) ?? 0) + 1);
		const sorted = [...m.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
		return {
			text: `${words.length} words · ${m.size} unique\n\n${sorted.map(([w, c]) => `${String(c).padStart(4)}  ${w}`).join('\n')}`,
			stats: [{ label: 'Words', value: String(words.length) }, { label: 'Unique', value: String(m.size) }, { label: 'Most common', value: sorted[0]?.[0] ?? '—' }, { label: 'Top count', value: String(sorted[0]?.[1] ?? 0) }]
		};
	}
});

export const removeLineBreaks = q({
	slug: 'remove-line-breaks',
	name: 'Remove Line Breaks',
	cat: 'text',
	tag: 'Join lines into paragraphs — keep or collapse blank lines.',
	input: T('Your text', 'Paste multi-line text…'),
	options: [{ id: 'mode', label: 'Mode', type: 'select', default: 'all', options: [
		{ value: 'all', label: 'All line breaks → spaces' }, { value: 'para', label: 'Remove breaks inside paragraphs only' }, { value: 'nbsp', label: 'Join with no space (for CJK)' }
	] }],
	keywords: ['remove line breaks', 'join lines', 'strip newlines'],
	related: ['format-text', 'find-replace', 'remove-whitespace', 'sort-lines'],
	run: async ({ text, options }) => {
		if (!text.trim()) throw new Error('Paste some text first.');
		let out: string;
		if (String(options.mode) === 'para') out = text.split(/\n{2,}/).map((p) => p.replace(/\s*\n\s*/g, ' ').trim()).join('\n\n');
		else if (String(options.mode) === 'nbsp') out = text.replace(/\s*\n\s*/g, '');
		else out = text.replace(/\s*\n+\s*/g, ' ').trim();
		return { text: out, stats: [{ label: 'Removed breaks', value: String(Math.max(0, (text.match(/\n/g) ?? []).length - (out.match(/\n/g) ?? []).length)) }, { label: 'Length', value: `${out.length} chars` }] };
	}
});

export const removeWhitespace = q({
	slug: 'remove-whitespace',
	name: 'Remove Extra Spaces & Whitespace',
	cat: 'text',
	tag: 'Strip leading/trailing spaces, collapse doubles, kill tabs and invisible characters.',
	input: T('Your text', 'Paste text with messy spacing…'),
	options: [
		{ id: 'tabs', label: 'Convert tabs to spaces', type: 'checkbox', default: true },
		{ id: 'invisible', label: 'Remove zero-width & non-breaking spaces', type: 'checkbox', default: true },
		{ id: 'blank', label: 'Remove blank lines', type: 'checkbox', default: false }
	],
	keywords: ['remove extra spaces', 'trim whitespace', 'clean spacing'],
	related: ['format-text', 'remove-line-breaks', 'find-replace', 'text-cleaner'],
	run: async ({ text, options }) => {
		if (!text.trim()) throw new Error('Paste some text first.');
		let out = text.replace(/\r\n?/g, '\n');
		if (options.tabs) out = out.replace(/\t/g, ' ');
		if (String(options.invisible) !== 'false') out = out.normalize('NFKC');
		if (options.invisible) out = out.replace(/[\u200b-\u200f\u2028\u2029\ufeff\u00a0]/g, ' ');
		out = out.split('\n').map((l) => l.replace(/ {2,}/g, ' ').trim()).join('\n');
		if (options.blank) out = out.split('\n').filter((l) => l.trim()).join('\n');
		return { text: out, stats: [{ label: 'Before', value: `${text.length} chars` }, { label: 'After', value: `${out.length} chars` }, { label: 'Saved', value: `${text.length - out.length}` }, { label: 'Lines', value: String(out.split('\n').length) }] };
	}
});

export const findReplace = q({
	slug: 'find-replace',
	name: 'Find & Replace (Regex or Plain)',
	cat: 'text',
	tag: 'Bulk find and replace with regex, case-sensitivity and capture groups.',
	input: T('Your text', 'Paste text…'),
	options: [
		{ id: 'find', label: 'Find', type: 'text', default: '', placeholder: 'Text or regex pattern' },
		{ id: 'replace', label: 'Replace with', type: 'text', default: '', placeholder: 'Replacement ($1 for groups)' },
		{ id: 'regex', label: 'Regular expression', type: 'checkbox', default: false },
		{ id: 'ci', label: 'Ignore case', type: 'checkbox', default: true },
		{ id: 'global', label: 'Replace all occurrences', type: 'checkbox', default: true }
	],
	keywords: ['find and replace', 'bulk replace', 'regex replace'],
	related: ['regex-tester', 'remove-whitespace', 'format-text', 'text-diff'],
	run: async ({ text, options }) => {
		if (!text) throw new Error('Paste text first.');
		const find = String(options.find ?? '');
		if (!find) throw new Error('Type what to find.');
		let re: RegExp;
		try { re = new RegExp(options.regex ? find : find.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), (options.global ? 'g' : '') + (options.ci ? 'i' : '')); }
		catch (e) { throw new Error('Invalid pattern: ' + (e as Error).message); }
		let count = 0;
		const out = text.replace(re, (...args) => { count++; const r = String(options.replace ?? ''); return typeof args[args.length - 1] === 'object' ? r : r.replace(/\$(\d)/g, (_, d) => args[Number(d)] ?? ''); });
		return { text: out, stats: [{ label: 'Replacements', value: String(count) }, { label: 'Before', value: `${text.length} chars` }, { label: 'After', value: `${out.length} chars` }, { label: 'Mode', value: options.regex ? 'Regex' : 'Plain' }] };
	}
});

export const textCleaner = q({
	slug: 'text-cleaner',
	name: 'Text Cleaner (Bulk Copy-Paste Cleanup)',
	cat: 'text',
	tag: 'One pass to fix quotes, dashes, spacing, invisible junk and smart punctuation.',
	input: T('Your text', 'Paste messy text from Word, PDF or the web…'),
	options: [
		{ id: 'quotes', label: 'Normalise smart quotes & dashes', type: 'checkbox', default: true },
		{ id: 'invisible', label: 'Remove invisible characters', type: 'checkbox', default: true },
		{ id: 'spaces', label: 'Collapse repeated spaces', type: 'checkbox', default: true },
		{ id: 'lines', label: 'Trim each line', type: 'checkbox', default: true },
		{ id: 'lower', label: 'Make lowercase', type: 'checkbox', default: false }
	],
	keywords: ['text cleaner', 'clean pasted text', 'remove formatting garbage'],
	related: ['format-text', 'remove-whitespace', 'remove-line-breaks', 'case-converter'],
	run: async ({ text, options }) => {
		if (!text.trim()) throw new Error('Paste some text first.');
		let out = text.replace(/\r\n?/g, '\n');
		if (options.quotes) out = out.replace(/[\u2018\u2019\u201a\u201b]/g, "'").replace(/[\u201c\u201d\u201e\u201f]/g, '"').replace(/[\u2013\u2014]/g, '-').replace(/\u2026/g, '...').replace(/[\u00a0\u2007\u202f]/g, ' ');
		if (options.invisible) out = out.replace(/[\u200b-\u200f\u202a-\u202e\u2060\ufeff]/g, '');
		if (options.spaces) out = out.replace(/[ \t]{2,}/g, ' ');
		if (options.lines) out = out.split('\n').map((l) => l.trim()).join('\n');
		if (options.lower) out = out.toLowerCase();
		return { text: out, stats: [{ label: 'Chars before', value: String(text.length) }, { label: 'Chars after', value: String(out.length) }, { label: 'Cleaned', value: `${Math.max(0, text.length - out.length)} chars` }, { label: 'Lines', value: String(out.split('\n').length) }] };
	}
});

export const textRepeater = q({
	slug: 'text-repeater',
	name: 'Text Repeater',
	cat: 'text',
	tag: 'Repeat any text N times with an optional separator.',
	input: T('Text to repeat', 'e.g. hello'),
	options: [
		{ id: 'times', label: 'Times', type: 'number', default: 10, min: 1, max: 10000 },
		{ id: 'sep', label: 'Separator', type: 'select', default: 'newline', options: [{ value: 'newline', label: 'New line' }, { value: 'space', label: 'Space' }, { value: 'none', label: 'Nothing' }, { value: 'comma', label: 'Comma' }] }
	],
	keywords: ['text repeater', 'repeat text', 'string repeater'],
	related: ['lorem-ipsum', 'text-cleaner', 'find-replace', 'word-count'],
	run: async ({ text, options }) => {
		const t = text || '';
		if (!t) throw new Error('Type the text to repeat.');
		const n = Math.max(1, Math.min(10000, Math.round(num(options.times, 'times', 10))));
		const sep = options.sep === 'space' ? ' ' : options.sep === 'comma' ? ',' : options.sep === 'none' ? '' : '\n';
		let out = '';
		for (let i = 0; i < n; i++) out += (i ? sep : '') + t;
		if (out.length > 400000) throw new Error('Result would be too large — reduce the count.');
		return { text: out, stats: [{ label: 'Repeats', value: String(n) }, { label: 'Length', value: `${out.length} chars` }, { label: 'Lines', value: String(n) }, { label: 'Separator', value: String(options.sep) }] };
	}
});

export const titleCase = q({
	slug: 'title-case-converter',
	name: 'Title Case Converter (AP / Chicago Style)',
	cat: 'text',
	tag: 'Proper headline capitalization that keeps small words lowercase — and APA/mixed options.',
	input: T('Headline or sentence', 'the quick brown fox jumps over the lazy dog'),
	options: [{ id: 'style', label: 'Style', type: 'select', default: 'ap', options: [
		{ value: 'ap', label: 'AP / Chicago headline' }, { value: 'sentence', label: 'Sentence case' }, { value: 'start', label: 'Capitalize every word' }, { value: 'alt', label: 'aLtErNaTiNg case' }
	] }],
	keywords: ['title case converter', 'headline capitalization', 'capitalize title'],
	related: ['case-converter', 'slugify', 'text-cleaner', 'format-text'],
	run: async ({ text, options }) => {
		if (!text.trim()) throw new Error('Type a headline first.');
		const small = new Set('a an and as at but by en for if in of on or the to v v. via vs vs.'.split(' '));
		let out: string;
		switch (options.style) {
			case 'sentence': out = text.toLowerCase().replace(/(^\s*\w|[.!?]\s+\w)/g, (c) => c.toUpperCase()); break;
			case 'start': out = text.replace(/\w\S*/g, (w) => w[0].toUpperCase() + w.slice(1).toLowerCase()); break;
			case 'alt': out = [...text].map((c, i) => (i % 2 ? c.toUpperCase() : c.toLowerCase())).join(''); break;
			default: {
				const words = text.toLowerCase().split(/(\s+)/);
				const parts = words.filter((w) => w.trim());
				out = words.map((w) => {
					if (!w.trim()) return w;
					const bare = w.replace(/[^a-z.']/g, '');
					const isFirst = parts.indexOf(w) === 0;
					const isLast = parts.indexOf(w) === parts.length - 1;
					if (!isFirst && !isLast && small.has(bare)) return w;
					if (/^[a-z]/.test(w)) { /* capitalise after colon too */ }
					return w.replace(/^[^a-z]*[a-z]/, (m) => m.toUpperCase());
				}).join('');
				out = out.replace(/(:\s+)([a-z])/g, (_, s, c) => s + c.toUpperCase());
			}
		}
		return { text: out, stats: [{ label: 'Words', value: String(text.trim().split(/\s+/).length) }, { label: 'Style', value: String(options.style).toUpperCase() }] };
	}
});

export const findAnagram = q({
	slug: 'anagram-checker',
	name: 'Anagram Checker',
	cat: 'text',
	tag: 'Check in a click whether two words or phrases are anagrams.',
	input: T('Two words — one per line', 'listen\nsilent'),
	keywords: ['anagram checker', 'are these anagrams', 'anagram solver'],
	related: ['palindrome-checker', 'word-frequency-counter', 'letter-counter', 'word-count'],
	run: async ({ text }) => {
		const parts = text.split(/\n+/).map((s) => s.trim()).filter(Boolean);
		if (parts.length < 2) throw new Error('Put two words or phrases on separate lines.');
		const norm = (s: string) => s.toLowerCase().replace(/[^a-z\u0900-\u097f\s]/g, '').replace(/\s+/g, '').split('').sort().join('');
		const a = norm(parts[0]), b = norm(parts[1]);
		const yes = a === b && a.length > 0;
		return {
			text: `"${parts[0]}" vs "${parts[1]}"\n\n${yes ? '✔ Yes — these are anagrams.' : '✘ Not anagrams.'}\nLetters sorted:\n  ${a}\n  ${b}`,
			stats: [{ label: 'Anagram?', value: yes ? 'Yes' : 'No' }, { label: 'Letters', value: String(a.length) }, { label: 'Match', value: yes ? '100%' : '—' }, { label: 'Words compared', value: '2' }]
		};
	}
});

export const palindromeChecker = q({
	slug: 'palindrome-checker',
	name: 'Palindrome Checker',
	cat: 'text',
	tag: 'Is it a palindrome? Ignores case, spaces and punctuation. Works line by line.',
	input: T('Word, phrase or number', 'Never odd or even'),
	keywords: ['palindrome checker', 'is it a palindrome', 'palindrome test'],
	related: ['anagram-checker', 'mirror-text-generator', 'word-count'],
	run: async ({ text }) => {
		const lines = text.split(/\n+/).map((s) => s.trim()).filter(Boolean);
		if (!lines.length) throw new Error('Type a word or phrase first.');
		const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9\u0900-\u097f]/g, '');
		const rows = lines.map((l) => { const n = norm(l); return [l, n === [...n].reverse().join('') && n.length > 0 ? 'Yes' : 'No', String(n.length)]; });
		return {
			text: rows.map(([l, y]) => `${l} → ${y ? '✔ palindrome' : '✘ not a palindrome'}`).join('\n'),
			html: `<table style="font-size:13px">${rows.map((r) => `<tr><td style="padding:4px 12px 4px 0">${r[0]}</td><td style="padding:4px 12px 4px 0;font-weight:700">${r[1]}</td></tr>`).join('')}</table>`,
			stats: [{ label: 'Palindrome', value: rows[0][1] }, { label: 'Lines checked', value: String(lines.length) }, { label: 'Letters', value: rows[0][2] }, { label: 'Longest', value: `${Math.max(...rows.map((r) => r[2].length))} chars` }]
		};
	}
});

export const letterCounter = q({
	slug: 'letter-counter',
	name: 'Letter Frequency Counter',
	cat: 'text',
	tag: 'Count every letter A–Z with frequency bars — useful for word games.',
	input: T('Your text', 'Paste text to count letters…'),
	keywords: ['letter counter', 'letter frequency', 'alphabet count'],
	related: ['word-frequency-counter', 'anagram-checker', 'character-counter', 'word-count'],
	run: async ({ text }) => {
		const letters = text.toLowerCase().match(/[a-z]/g) ?? [];
		if (!letters.length) throw new Error('Paste some text with letters.');
		const counts = new Array(26).fill(0);
		for (const c of letters) counts[c.charCodeAt(0) - 97]++;
		const max = Math.max(...counts);
		const rows = counts.map((n, i) => [String.fromCharCode(65 + i), n]).filter(([, n]) => (n as number) > 0) as [string, number][];
		const text2 = rows.map(([l, n]) => `${l}: ${n} (${'█'.repeat(Math.round((n / max) * 20))} ${((n / letters.length) * 100).toFixed(1)}%)`).join('\n');
		return {
			text: `${letters.length} letters · ${new Set(letters).size} distinct\n\n${text2}\n\nMissing letters: ${counts.map((n, i) => n ? '' : String.fromCharCode(65 + i)).join('') || 'none'}`,
			stats: [{ label: 'Letters', value: String(letters.length) }, { label: 'Distinct', value: String(new Set(letters).size) }, { label: 'Most common', value: String.fromCharCode(65 + counts.indexOf(max)) }, { label: 'Vowels', value: `${((letters.filter((c) => 'aeiou'.includes(c)).length / letters.length) * 100).toFixed(1)}%` }]
		};
	}
});

export const vowelConsonant = q({
	slug: 'vowel-consonant-counter',
	name: 'Vowel & Consonant Counter',
	cat: 'text',
	tag: 'Counts vowels, consonants, digits and syllables at a glance.',
	input: T('Your text', 'Paste text…'),
	keywords: ['vowel counter', 'consonant count', 'syllable counter'],
	related: ['letter-counter', 'readability-checker', 'word-count'],
	run: async ({ text }) => {
		const letters = text.toLowerCase().match(/[a-z]/g) ?? [];
		if (!letters.length) throw new Error('Paste some text first.');
		const v = letters.filter((c) => 'aeiou'.includes(c)).length;
		const c = letters.length - v;
		const digits = (text.match(/\d/g) ?? []).length;
		const syl = (text.toLowerCase().match(/[aeiouy]{1,2}/g) ?? []).length;
		return {
			text: `Vowels: ${v}\nConsonants: ${c}\nDigits: ${digits}\nApprox. syllables: ${syl}\nVowel ratio: ${((v / letters.length) * 100).toFixed(1)}% (English averages ~38%)`,
			stats: [{ label: 'Vowels', value: String(v) }, { label: 'Consonants', value: String(c) }, { label: 'Digits', value: String(digits) }, { label: 'Syllables ≈', value: String(syl) }]
		};
	}
});

export const textStats = q({
	slug: 'text-statistics',
	name: 'Text Statistics Dashboard',
	cat: 'text',
	tag: 'Words, sentences, paragraphs, longest word, avg sentence length and more.',
	input: T('Your text', 'Paste any text…'),
	keywords: ['text statistics', 'text analyzer', 'writing stats'],
	related: ['word-count', 'readability-checker', 'character-counter', 'reading-time-calculator'],
	run: async ({ text }) => {
		const t = text.trim();
		if (!t) throw new Error('Paste some text first.');
		const words = t.match(/[\p{L}\p{N}']+/gu) ?? [];
		const sentences = t.split(/[.!?]+/).filter((s) => s.trim()).length || 1;
		const paras = t.split(/\n{2,}/).filter((p) => p.trim()).length || 1;
		const longest = words.reduce((a, b) => (b.length > a.length ? b : a), '');
		const unique = new Set(words.map((w) => w.toLowerCase())).size;
		const avgWord = words.length ? words.reduce((s, w) => s + w.length, 0) / words.length : 0;
		const lines = t.split('\n').length;
		return {
			text: `Words: ${words.length}\nCharacters: ${[...t].length} (${t.replace(/\s/g, '').length} without spaces)\nSentences: ${sentences}\nParagraphs: ${paras}\nLines: ${lines}\nUnique words: ${unique} (${((unique / (words.length || 1)) * 100).toFixed(0)}% variety)\nAvg word length: ${avgWord.toFixed(1)} chars\nAvg sentence length: ${(words.length / sentences).toFixed(1)} words\nLongest word: ${longest} (${longest.length})`,
			stats: [
				{ label: 'Words', value: String(words.length) },
				{ label: 'Sentences', value: String(sentences) },
				{ label: 'Paragraphs', value: String(paras) },
				{ label: 'Avg sentence', value: `${(words.length / sentences).toFixed(1)} words` }
			]
		};
	}
});

export const censoredWord = q({
	slug: 'profanity-filter',
	name: 'Profanity Filter (Censor Text)',
	cat: 'text',
	tag: 'Replace a word list with asterisks or symbols — customise your own list.',
	input: T('Your text', 'Paste text to censor…'),
	options: [
		{ id: 'words', label: 'Words to censor (comma separated)', type: 'text', default: '' },
		{ id: 'mask', label: 'Mask character', type: 'text', default: '*' },
		{ id: 'style', label: 'Style', type: 'select', default: 'full', options: [{ value: 'full', label: 'Replace whole word (***)' }, { value: 'first', label: 'Keep first letter (s***)' }, { value: 'pct', label: 'Keep 30% (se**)' }] },
		{ id: 'ci', label: 'Case-insensitive', type: 'checkbox', default: true }
	],
	keywords: ['profanity filter', 'censor text', 'mask words', 'bad word filter'],
	related: ['find-replace', 'text-cleaner', 'case-converter', 'remove-whitespace'],
	run: async ({ text, options }) => {
		if (!text) throw new Error('Paste the text you want to filter.');
		const list = String(options.words || '').split(/[,\n]/).map((w) => w.trim()).filter(Boolean);
		if (!list.length) throw new Error('Enter words to censor, comma separated (e.g. badword1, badword2).');
		const mask = String(options.mask || '*')[0] ?? '*';
		let hits = 0;
		let out = text;
		for (const w of list) {
			const re = new RegExp(`\\b${w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, options.ci ? 'gi' : 'g');
			out = out.replace(re, (m) => {
				hits++;
				const keep = options.style === 'first' ? 1 : options.style === 'pct' ? Math.ceil(m.length * 0.3) : 0;
				return m.slice(0, keep) + mask.repeat(Math.max(1, m.length - keep));
			});
		}
		return { text: out, stats: [{ label: 'Words censored', value: String(hits) }, { label: 'Word list', value: String(list.length) }, { label: 'Mask', value: mask }, { label: 'Style', value: String(options.style) }] };
	}
});

export const sentenceSplitter = q({
	slug: 'sentence-splitter',
	name: 'Sentence Splitter',
	cat: 'text',
	tag: 'Split a paragraph into one sentence per line for editing or subtitles.',
	input: T('Your text', 'Paste a paragraph…'),
	options: [{ id: 'num', label: 'Number sentences', type: 'checkbox', default: false }],
	keywords: ['sentence splitter', 'split sentences', 'sentence per line'],
	related: ['remove-line-breaks', 'word-count', 'text-to-list', 'format-text'],
	run: async ({ text, options }) => {
		if (!text.trim()) throw new Error('Paste some text first.');
		const sents = text.replace(/\s+/g, ' ').match(/[^.!?…]+[.!?…]+["')\]]*|[^.!?…]+$/g) ?? [text];
		const out = sents.map((s) => s.trim()).filter(Boolean).map((s, i) => (options.num ? `${i + 1}. ${s}` : s)).join('\n');
		return { text: out, stats: [{ label: 'Sentences', value: String(sents.length) }, { label: 'Avg length', value: `${Math.round((text.length / Math.max(1, sents.length)) * 10) / 10} chars` }, { label: 'Longest', value: `${Math.max(...sents.map((s) => s.trim().length))} chars` }, { label: 'Numbered', value: options.num ? 'Yes' : 'No' }] };
	}
});

export const textToList = q({
	slug: 'text-to-list',
	name: 'Text to List (Bullets, Numbers, Checkboxes)',
	cat: 'text',
	tag: 'Turn lines into bullet lists, numbered lists, checkboxes or HTML list items.',
	input: T('One item per line', 'Apples\nBananas\nCherries'),
	options: [{ id: 'style', label: 'List style', type: 'select', default: 'dash', options: [
		{ value: 'dash', label: '- Markdown dash' }, { value: 'star', label: '* Markdown star' }, { value: 'num', label: '1. Numbered' }, { value: 'check', label: '- [ ] Checklist' }, { value: 'checkdone', label: '- [x] Checked' }, { value: 'bullet', label: '• Bullet' }, { value: 'html', label: '<ul><li> HTML' }
	] }],
	keywords: ['text to list', 'bulleted list maker', 'checklist generator'],
	related: ['sort-lines', 'csv-to-markdown', 'text-to-table', 'remove-duplicate-lines'],
	run: async ({ text, options }) => {
		const lines = text.split(/\n+/).map((l) => l.replace(/^\s*([-*•]|\d+[.)])\s*/, '').trim()).filter(Boolean);
		if (!lines.length) throw new Error('Type one item per line.');
		const st = String(options.style);
		const out = st === 'html' ? `<ul>\n${lines.map((l) => `  <li>${l.replaceAll('&', '&amp;').replaceAll('<', '&lt;')}</li>`).join('\n')}\n</ul>` : lines.map((l, i) => st === 'num' ? `${i + 1}. ${l}` : st === 'check' ? `- [ ] ${l}` : st === 'checkdone' ? `- [x] ${l}` : st === 'star' ? `* ${l}` : st === 'bullet' ? `• ${l}` : `- ${l}`).join('\n');
		return { text: out, stats: [{ label: 'Items', value: String(lines.length) }, { label: 'Style', value: st }, { label: 'Longest item', value: `${Math.max(...lines.map((l) => l.length))} chars` }, { label: 'Words', value: String(lines.join(' ').split(/\s+/).length) }] };
	}
});

export const acronymGenerator = q({
	slug: 'acronym-generator',
	name: 'Acronym Generator',
	cat: 'text',
	tag: 'Build an acronym from the first letters of a phrase — and expand initials back into phrase ideas.',
	input: T('Phrase to abbreviate', 'Portable Network Graphics'),
	options: [
		{ id: 'mode', label: 'Mode', type: 'select', default: 'make', options: [{ value: 'make', label: 'Phrase → acronym' }, { value: 'dots', label: 'Phrase → A.B.C. dotted' }, { value: 'firstlast', label: 'First + last letters' }] },
		{ id: 'skip', label: 'Skip small words (a, an, of, the, and…)', type: 'checkbox', default: true }
	],
	keywords: ['acronym generator', 'abbreviation maker', 'initialism'],
	related: ['backronym-generator', 'text-statistics', 'word-count'],
	run: async ({ text, options }) => {
		const skip = new Set('a an the of and or for in on at to by with from as &'.split(' '));
		const words = text.split(/\s+/).filter((w) => w && !/[^\p{L}\p{N}]/u.test(w.slice(0, 1)));
		if (!words.length) throw new Error('Type a phrase to abbreviate.');
		const used = options.skip ? words.filter((w) => !skip.has(w.toLowerCase())) : words;
		let out: string;
		if (String(options.mode) === 'dots') out = used.map((w) => w[0].toUpperCase()).join('.') + '.';
		else if (String(options.mode) === 'firstlast') out = used.map((w) => w[0].toUpperCase() + (w.length > 1 ? w[w.length - 1].toLowerCase() : '')).join('');
		else out = used.map((w) => w[0].toUpperCase()).join('');
		return { text: `${text} → ${out}\n\nGives ${out.length} letters from ${used.length} words${options.skip ? ` (skipped ${words.length - used.length} small words)` : ''}.`, stats: [{ label: 'Acronym', value: out }, { label: 'Letters', value: String(out.length) }, { label: 'Words used', value: String(used.length) }, { label: 'Mode', value: String(options.mode) }] };
	}
});

export const backronym = q({
	slug: 'backronym-generator',
	name: 'Backronym Generator',
	cat: 'text',
	tag: 'Turn any word into a phrase where each letter starts a word — pick from curated word banks.',
	input: T('Short word (2–6 letters)', 'FAST'),
	options: [{ id: 'theme', label: 'Theme', type: 'select', default: 'tech', options: [
		{ value: 'tech', label: 'Tech & startup' }, { value: 'fun', label: 'Fun & silly' }, { value: 'biz', label: 'Business' }, { value: 'fitness', label: 'Fitness' }
	] }],
	keywords: ['backronym generator', 'acronym maker from word', 'initialism generator'],
	related: ['acronym-generator', 'word-frequency-counter', 'random-data'],
	run: async ({ text, options }) => {
		const word = (text || 'CODE').replace(/[^a-zA-Z]/g, '').toUpperCase().slice(0, 8);
		if (!word) throw new Error('Type a short word, e.g. FAST.');
		const banks: Record<string, Record<string, string[]>> = {
			tech: { default: ['Automated', 'Blockchain', 'Cloud', 'Digital', 'Engine', 'Framework', 'Gateway', 'Hybrid', 'Interface', 'Kernel', 'Layer', 'Module', 'Neural', 'Open', 'Platform', 'Query', 'Runtime', 'Secure', 'Token', 'Unified', 'Vector', 'Web', 'XML', 'Zero'] },
			fun: { default: ['Awesome', 'Bananas', 'Chaotic', 'Dancing', 'Epic', 'Fuzzy', 'Giggly', 'Happy', 'Icy', 'Jumpy', 'Kooky', 'Lucky', 'Magic', 'Nifty', 'Ooey', 'Puffy', 'Quirky', 'Silly', 'Tiny', 'Ultra', 'Wobbly', 'Yummy', 'Zany'] },
			biz: { default: ['Agile', 'Bold', 'Customer', 'Data', 'Efficient', 'Focused', 'Growth', 'High', 'Innovative', 'Joint', 'Key', 'Lean', 'Market', 'New', 'Operational', 'Profit', 'Quality', 'Revenue', 'Scale', 'Trust', 'Unit', 'Value', 'World'] },
			fitness: { default: ['Active', 'Balanced', 'Core', 'Daily', 'Endurance', 'Flexible', 'Gains', 'Healthy', 'Intense', 'Joint', 'Kinetic', 'Lean', 'Mobility', 'Nutrition', 'Optimal', 'Power', 'Quick', 'Recovery', 'Strength', 'Training', 'Upper', 'Vital', 'Wellness', 'Zone'] }
		};
		const bank = banks[String(options.theme)]?.default ?? banks.tech.default;
		const used = new Set<string>();
		const picks = [...word].map((ch, i) => {
			const opts = bank.filter((w) => w[0].toUpperCase() === ch && !used.has(w));
			const pick = opts.length ? opts[i % opts.length] : `${ch}${'x'.repeat(1)}`;
			used.add(pick);
			return pick;
		});
		return { text: `${word} — ${picks.join(' ')}\n\nEach letter mapped to a theme word (${options.theme}). Re-run with another theme for fresh combinations.`, stats: [{ label: 'Letters', value: String(word.length) }, { label: 'Theme', value: String(options.theme) }, { label: 'Phrase words', value: String(picks.length) }, { label: 'Word', value: word }] };
	}
});

export const extractEmails = q({
	slug: 'extract-emails',
	name: 'Email & URL Extractor',
	cat: 'text',
	tag: 'Pull every email address, URL or phone number out of a wall of text.',
	input: T('Paste text to scan…', 'Contact ravi@example.com or visit https://poke-nine-omega.vercel.app …'),
	options: [{ id: 'what', label: 'Extract', type: 'select', default: 'email', options: [{ value: 'email', label: 'Email addresses' }, { value: 'url', label: 'URLs / links' }, { value: 'phone', label: 'Phone numbers' }, { value: 'all', label: 'All of the above' }] }, { id: 'unique', label: 'Unique only', type: 'checkbox', default: true }],
	keywords: ['extract emails from text', 'email extractor', 'extract links'],
	related: ['extract-numbers', 'regex-tester', 'url-parser', 'text-to-list'],
	run: async ({ text, options }) => {
		if (!text.trim()) throw new Error('Paste some text first.');
		const emailRe = /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g;
		const urlRe = /https?:\/\/[^\s<>"')\]]+/g;
		const phoneRe = /(?:\+?\d{1,3}[\s.-]?)?(?:\(?\d{2,5}\)?[\s.-]?)?\d{3,5}[\s.-]?\d{4}/g;
		const emails = text.match(emailRe) ?? [];
		const urls = text.match(urlRe) ?? [];
		const phones = (text.match(phoneRe) ?? []).filter((p) => p.replace(/\D/g, '').length >= 8);
		const pick = (arr: string[]) => options.unique ? [...new Set(arr)] : arr;
		const what = String(options.what);
		let out = '';
		if (what === 'email' || what === 'all') out += `Emails (${pick(emails).length}):\n${pick(emails).join('\n') || '(none found)'}\n`;
		if (what === 'url' || what === 'all') out += `\nURLs (${pick(urls).length}):\n${pick(urls).join('\n') || '(none found)'}\n`;
		if (what === 'phone' || what === 'all') out += `\nPhone numbers (${pick(phones).length}):\n${pick(phones).join('\n') || '(none found)'}\n`;
		return {
			text: out.trim(),
			stats: [
				{ label: 'Emails', value: String(pick(emails).length) },
				{ label: 'URLs', value: String(pick(urls).length) },
				{ label: 'Phones', value: String(pick(phones).length) },
				{ label: 'Unique only', value: options.unique ? 'Yes' : 'No' }
			]
		};
	}
});

export const extractNumbers = q({
	slug: 'extract-numbers',
	name: 'Extract Numbers from Text',
	cat: 'text',
	tag: 'Pull all integers and decimals out of any text, with sum and average.',
	input: T('Paste text containing numbers…', 'Invoice 4521: 12 items, ₹3,499.50 each'),
	options: [
		{ id: 'mode', label: 'Output', type: 'select', default: 'lines', options: [{ value: 'lines', label: 'One per line' }, { value: 'comma', label: 'Comma separated' }, { value: 'sum', label: 'Sum only' }] },
		{ id: 'decimals', label: 'Include decimals', type: 'checkbox', default: true },
		{ id: 'stripcommas', label: 'Treat 3,499 as 3499', type: 'checkbox', default: true }
	],
	keywords: ['extract numbers from text', 'number extractor', 'sum numbers in text'],
	related: ['extract-emails', 'average-calculator', 'regex-tester', 'number-base'],
	run: async ({ text, options }) => {
		let t = text;
		if (options.stripcommas) t = t.replace(/(\d),(?=\d{3}\b)/g, '$1');
		const re = options.decimals ? /-?\d+(?:\.\d+)?/g : /-?\d+/g;
		const nums = (t.match(re) ?? []).map(Number).filter(isFinite);
		if (!nums.length) throw new Error('No numbers found in the text.');
		const sum = nums.reduce((s, n) => s + n, 0);
		const out = options.mode === 'sum' ? String(sum) : options.mode === 'comma' ? nums.join(', ') : nums.join('\n');
		return { text: out, stats: [{ label: 'Numbers', value: String(nums.length) }, { label: 'Sum', value: fmt(sum, 2) }, { label: 'Average', value: fmt(sum / nums.length, 2) }, { label: 'Min / Max', value: `${Math.min(...nums)} / ${Math.max(...nums)}` }] };
	}
});

export const lowercaseUrls = q({
	slug: 'url-case-fixer',
	name: 'URL Case & Slug Normaliser',
	cat: 'text',
	tag: 'Fix messy pasted URLs: lowercase, strip tracking parameters, clean up slashes.',
	input: T('Paste a link or several', 'HTTPS://Example.com/Some/Page/?utm_source=x&b=2'),
	options: [
		{ id: 'host', label: 'Lowercase hostname only', type: 'checkbox', default: true },
		{ id: 'tracking', label: 'Remove tracking params (utm_*, fbclid, gclid…)', type: 'checkbox', default: true },
		{ id: 'slash', label: 'Remove trailing slash', type: 'checkbox', default: true }
	],
	keywords: ['clean url', 'remove utm parameters', 'url normalizer'],
	related: ['url-parser', 'url-encode', 'link-shortener', 'extract-emails'],
	run: async ({ text, options }) => {
		const lines = text.split(/\s+/).filter((l) => /^https?:\/\//i.test(l));
		if (!lines.length) throw new Error('Paste at least one URL starting with http(s)://');
		const trackers = /^(utm_[a-z]+|fbclid|gclid|igshid|mc_cid|mc_eid|ref_src|si)$/i;
		const out = lines.map((l) => {
			try {
				const u = new URL(l);
				if (options.tracking) for (const k of [...u.searchParams.keys()]) if (trackers.test(k)) u.searchParams.delete(k);
				const host = options.host ? u.hostname.toLowerCase() : u.hostname;
				let s = `${u.protocol}//${host}${u.port ? ':' + u.port : ''}${u.pathname}${u.search}${u.hash}`;
				if (options.slash) s = s.replace(/\/(\?|$)/, '$1');
				return s;
			} catch { return l; }
		});
		return { text: out.join('\n'), stats: [{ label: 'URLs cleaned', value: String(lines.length) }, { label: 'Params removed', value: options.tracking ? 'Yes' : 'No' }, { label: 'Lowercase host', value: options.host ? 'Yes' : 'No' }, { label: 'Trailing slash', value: options.slash ? 'Removed' : 'Kept' }] };
	}
});

export const textDiffAdvanced = q({
	slug: 'character-diff',
	name: 'Character-Level Text Diff',
	cat: 'text',
	tag: 'See exactly which characters changed between two strings, with counts.',
	input: T('Two texts to compare (separated by a line with ---)', 'Old text here\n---\nNew text here'),
	options: [{ id: 'mode', label: 'Direction', type: 'select', default: 'chars', options: [{ value: 'chars', label: 'Character level' }, { value: 'words', label: 'Word level' }] }],
	keywords: ['character diff', 'compare text', 'string difference'],
	related: ['text-diff', 'text-compare', 'find-replace', 'text-cleaner'],
	run: async ({ text, options }) => {
		const split = text.split(/\n-{3,}\n/);
		if (split.length < 2) throw new Error('Separate the two versions with a line containing ---');
		const [a, b] = split;
		const tokenise = (s: string) => String(options.mode) === 'words' ? s.match(/\S+|\s+/g) ?? [] : [...s];
		const A = tokenise(a), B = tokenise(b);
		const m = A.length, n = B.length;
		if (m * n > 4_000_000) throw new Error('Texts too large for a character-level diff — try word mode or shorter text.');
		const dp = Array.from({ length: m + 1 }, () => new Uint32Array(n + 1));
		for (let i = m - 1; i >= 0; i--) for (let j = n - 1; j >= 0; j--) dp[i][j] = A[i] === B[j] ? dp[i + 1][j + 1] + 1 : Math.max(dp[i + 1][j], dp[i][j + 1]);
		const out: string[] = [];
		let adds = 0, dels = 0, same = 0;
		let i = 0, j = 0;
		while (i < m && j < n) {
			if (A[i] === B[j]) { out.push(A[i]); same++; i++; j++; }
			else if (dp[i + 1][j] >= dp[i][j + 1]) { out.push(`[-${A[i]}-]`); dels++; i++; }
			else { out.push(`{+${B[j]}+}`); adds++; j++; }
		}
		while (i < m) { out.push(`[-${A[i++]}-]`); dels++; }
		while (j < n) { out.push(`{+${B[j++]}+}`); adds++; }
		return {
			text: out.join('') + `\n\n+${adds} added · −${dels} removed · ${same} unchanged (${String(options.mode)})`,
			stats: [{ label: 'Added', value: `+${adds}` }, { label: 'Removed', value: `−${dels}` }, { label: 'Unchanged', value: String(same) }, { label: 'Similarity', value: `${((same / Math.max(1, Math.max(m, n))) * 100).toFixed(1)}%` }]
		};
	}
});

export const loremWords = q({
	slug: 'lorem-ipsum-sentences',
	name: 'Lorem Ipsum Sentence & Word Generator',
	cat: 'text',
	tag: 'Generate lorem by exact word count or sentence count — start with the classic phrase or not.',
	input: { mode: 'text', optional: true, bare: true, label: '' },
	options: [
		{ id: 'unit', label: 'Count by', type: 'select', default: 'sentences', options: [{ value: 'sentences', label: 'Sentences' }, { value: 'words', label: 'Words' }, { value: 'paragraphs', label: 'Paragraphs' }] },
		{ id: 'count', label: 'How many', type: 'number', default: 5, min: 1, max: 200 },
		{ id: 'classic', label: 'Start with “Lorem ipsum dolor sit amet…”', type: 'checkbox', default: true }
	],
	keywords: ['lorem ipsum sentences', 'placeholder words', 'dummy text'],
	related: ['lorem-ipsum', 'text-repeater', 'random-data', 'password-generator'],
	run: async ({ options }) => {
		const words = 'lorem ipsum dolor sit amet consectetur adipiscing elit sed do eiusmod tempor incididunt ut labore et dolore magna aliqua enim ad minim veniam quis nostrud exercitation ullamco laboris nisi aliquip ex ea commodo consequat duis aute irure in reprehenderit voluptate velit esse cillum fugiat nulla pariatur excepteur sint occaecat cupidatat non proident sunt culpa qui officia deserunt mollit anim id est laborum'.split(' ');
		let seed = 12345;
		const rnd = () => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x7fffffff; };
		const w = () => words[Math.floor(rnd() * words.length)];
		const sentence = () => { const len = 8 + Math.floor(rnd() * 12); const ws = Array.from({ length: len }, w); ws[0] = ws[0][0].toUpperCase() + ws[0].slice(1); return ws.join(' ') + '.'; };
		const unit = String(options.unit);
		const count = Math.max(1, Math.min(200, Math.round(num(options.count, 'count', 5))));
		let out = '';
		if (unit === 'words') out = (options.classic ? 'Lorem ipsum dolor sit amet ' : '') + Array.from({ length: count }, w).join(' ');
		else if (unit === 'paragraphs') out = Array.from({ length: count }, () => Array.from({ length: 4 }, sentence).join(' ')).join('\n\n');
		else out = (options.classic ? 'Lorem ipsum dolor sit amet, consectetur adipiscing elit. ' : '') + Array.from({ length: count }, sentence).join(' ');
		return { text: out, stats: [{ label: 'Unit', value: unit }, { label: 'Count', value: String(count) }, { label: 'Words', value: String(out.split(/\s+/).filter(Boolean).length) }, { label: 'Characters', value: String(out.length) }] };
	}
});

export const bilingualSlug = q({
	slug: 'transliterate-hindi',
	name: 'Hindi → English Transliteration (Roman)',
	cat: 'text',
	tag: 'Type or paste Devanagari and get a readable Roman (Hinglish) transliteration.',
	input: T('Devanagari text', 'नमस्ते दुनिया'),
	keywords: ['hindi to english typing', 'transliterate hindi', 'devanagari roman'],
	related: ['slugify', 'case-converter', 'text-cleaner', 'unicode-text-converter'],
	run: async ({ text }) => {
		if (!text.trim()) throw new Error('Type or paste Devanagari text first.');
		const cons: Record<string, string> = { क: 'k', ख: 'kh', ग: 'g', घ: 'gh', ङ: 'ng', च: 'ch', छ: 'chh', ज: 'j', झ: 'jh', ञ: 'ny', ट: 't', ठ: 'th', ड: 'd', ढ: 'dh', ण: 'n', त: 't', थ: 'th', द: 'd', ध: 'dh', न: 'n', प: 'p', फ: 'ph', ब: 'b', भ: 'bh', म: 'm', य: 'y', र: 'r', ल: 'l', व: 'v', श: 'sh', ष: 'sh', स: 's', ह: 'h', ळ: 'l', क़: 'q', ख़: 'kh', ग़: 'gh', ज़: 'z', ड़: 'r', ढ़: 'rh', फ़: 'f' };
		const vow: Record<string, string> = { अ: 'a', आ: 'aa', इ: 'i', ई: 'ee', उ: 'u', ऊ: 'oo', ऋ: 'ri', ए: 'e', ऐ: 'ai', ओ: 'o', औ: 'au', 'ऑ': 'o', 'ऍ': 'e' };
		const matra: Record<string, string> = { 'ा': 'aa', 'ि': 'i', 'ी': 'ee', 'ु': 'u', 'ू': 'oo', 'ृ': 'ri', 'े': 'e', 'ै': 'ai', 'ो': 'o', 'ौ': 'au', 'ॉ': 'o', 'ॅ': 'e', 'ं': 'n', 'ँ': 'n', 'ः': 'h', '्': '' };
		let out = '';
		const chars = [...text];
		for (let i = 0; i < chars.length; i++) {
			const c = chars[i];
			const next = chars[i + 1] ?? '';
			if (cons[c]) {
				out += cons[c];
				if (!matra[next] && next !== '्') out += 'a';
			} else if (vow[c]) out += vow[c];
			else if (c in matra) out += matra[c];
			else if (c === '।') out += '.';
			else out += c;
		}
		return { text: out, stats: [{ label: 'Devanagari chars', value: String([...text].length) }, { label: 'Output length', value: String(out.length) }, { label: 'Words', value: String(out.split(/\s+/).filter(Boolean).length) }, { label: 'Script detected', value: /[\u0900-\u097f]/.test(text) ? 'Devanagari' : 'Other' }] };
	}
});

export const nameFormatter = q({
	slug: 'name-case-formatter',
	name: 'Name Formatter (Print Names Properly)',
	cat: 'text',
	tag: 'Fix ALL-CAPS or all-lowercase customer names: MCDONALD → McDonald, van der Berg kept right.',
	input: T('One name per line', 'JOHN MCDONALD\nvan der BERG\nmary-jane o\'connor'),
	options: [
		{ id: 'style', label: 'Format', type: 'select', default: 'proper', options: [{ value: 'proper', label: 'Proper Case (Mc, O\', hyphen aware)' }, { value: 'title', label: 'Title Case' }, { value: 'initial', label: 'First L. (J. McDonald)' }, { value: 'sortkey', label: 'Last, First' }] },
		{ id: 'unique', label: 'Remove duplicates', type: 'checkbox', default: false },
		{ id: 'sort', label: 'Sort A–Z', type: 'checkbox', default: false }
	],
	keywords: ['name formatter', 'capitalize names', 'proper case names'],
	related: ['title-case-converter', 'case-converter', 'sort-lines', 'remove-duplicate-lines'],
	run: async ({ text, options }) => {
		let lines = text.split(/\n+/).map((l) => l.trim()).filter(Boolean);
		if (!lines.length) throw new Error('Type one name per line.');
		const prefixes = new Set(['van', 'von', 'de', 'del', 'della', 'der', 'den', 'da', 'di', 'la', 'le', 'bin', 'ibn', 'al', 'el']);
		const proper = (name: string) => name.toLowerCase().split(/\s+/).map((w, idx) => {
			if (idx > 0 && prefixes.has(w)) return w;
			return w.split('-').map((part) => {
				if (part.startsWith("'")) return "'" + part.slice(1).charAt(0).toUpperCase() + part.slice(1);
				if (part.startsWith('mc') && part.length > 2) return 'Mc' + part[2].toUpperCase() + part.slice(3);
				if (part.startsWith('mac') && part.length > 3 && !/^mac[aeiou]/.test(part)) return 'Mac' + part[3].toUpperCase() + part.slice(4);
				return part.charAt(0).toUpperCase() + part.slice(1);
			}).join('-');
		}).join(' ');
		let out = lines.map((l) => {
			const st = String(options.style);
			if (st === 'title') return l.toLowerCase().replace(/\b\w/g, (c) => c.toUpperCase());
			if (st === 'initial') { const p = proper(l).split(' '); return p.length > 1 ? `${p[0].charAt(0).toUpperCase()}. ${p.slice(1).join(' ')}` : p[0]; }
			if (st === 'sortkey') { const p = proper(l).split(' '); return p.length > 1 ? `${p[p.length - 1]}, ${p.slice(0, -1).join(' ')}` : p[0]; }
			return proper(l);
		});
		if (options.unique) out = [...new Set(out)];
		if (options.sort) out.sort((a, b) => a.localeCompare(b));
		return { text: out.join('\n'), stats: [{ label: 'Names', value: String(out.length) }, { label: 'Style', value: String(options.style) }, { label: 'Duplicates removed', value: options.unique ? 'Yes' : 'No' }, { label: 'Sorted', value: options.sort ? 'Yes' : 'No' }] };
	}
});

import { q, BARE, num, fmt, round, esc, tableHtml } from '../../quick';

/* ---------------- Random source ---------------- */
function rand(seed?: number) {
	let s = seed ?? Math.floor(Math.random() * 0xffffffff);
	return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 0x100000000; };
}

const WORDS_ADJ = ['swift', 'silent', 'cosmic', 'amber', 'vivid', 'lunar', 'iron', 'gentle', 'noble', 'rapid', 'hidden', 'frost', 'golden', 'tidy', 'clever', 'brave', 'calm', 'wild', 'bright', 'humble', 'misty', 'sunny', 'crisp', 'breezy'];
const WORDS_NOUN = ['falcon', 'river', 'pixel', 'tiger', 'comet', 'maple', 'harbor', 'ember', 'orchid', 'canyon', 'meadow', 'breeze', 'quartz', 'otter', 'panda', 'koala', 'lotus', 'cedar', 'glacier', 'sparrow', 'dolphin', 'willow', 'nebula', 'fjord'];

export const usernameGen = q({
	slug: 'username-generator',
	name: 'Username Generator',
	cat: 'generator',
	tag: 'Aesthetic, readable usernames from word lists — pick your style and length.',
	input: { mode: 'text', optional: true, label: 'Seed word (optional)', placeholder: 'e.g. ravi, cricket, art' },
	options: [
		{ id: 'style', label: 'Style', type: 'select', default: 'adjnoun', options: [
			{ value: 'adjnoun', label: 'Adjective + Noun (swiftfalcon)' }, { value: 'nounnum', label: 'Noun + number (falcon42)' }, { value: 'underscore', label: 'Word_word (swift_falcon)' }, { value: 'leetspeak', label: 'Leetspeak (p1x3l)' }, { value: 'prefix', label: 'the_real_word' }, { value: 'seed', label: 'Around my seed word' }
		] },
		{ id: 'count', label: 'How many', type: 'number', default: 12, min: 1, max: 100 }
	],
	keywords: ['username generator', 'gamer tag generator', 'cool usernames', 'handle generator'],
	related: ['password-generator', 'gamertag-generator', 'random-data', 'fake-name-generator'],
	run: async ({ text, options }) => {
		const r = rand();
		const pick = <T,>(a: T[]) => a[Math.floor(r() * a.length)];
		const seed = text.trim().toLowerCase().replace(/[^a-z0-9]/g, '');
		const n = Math.max(1, Math.min(100, Math.round(num(options.count, 'count', 12))));
		const leet = (s: string) => s.replace(/a/g, '4').replace(/e/g, '3').replace(/i/g, '1').replace(/o/g, '0').replace(/s/g, '5').replace(/t/g, '7');
		const out: string[] = [];
		for (let i = 0; i < n; i++) {
			const a = pick(WORDS_ADJ), no = pick(WORDS_NOUN), n1 = Math.floor(r() * 900) + 10;
			let u = '';
			switch (String(options.style)) {
				case 'nounnum': u = `${no}${n1}`; break;
				case 'underscore': u = `${a}_${no}`; break;
				case 'leetspeak': u = leet(`${pick(WORDS_ADJ)}${pick(WORDS_NOUN)}`); break;
				case 'prefix': u = `the_real_${no}`; break;
				case 'seed': u = seed ? `${seed}${pick(['', '_', '.'])}${pick([no, `${a}${n1}`, `${n1}`])}` : `${a}${no}`; break;
				default: u = `${a}${no}`;
			}
			out.push(u);
		}
		return { text: out.join('\n'), stats: [{ label: 'Generated', value: String(out.length) }, { label: 'Style', value: String(options.style) }, { label: 'Avg length', value: `${Math.round(out.join('').length / out.length)} chars` }, { label: 'Unique', value: String(new Set(out).size) }] };
	}
});

export const gamertag = q({
	slug: 'gamertag-generator',
	name: 'Gamer Tag Generator',
	cat: 'generator',
	tag: 'Tough, edgy gamer tags mixing words, Roman numerals and symbols.',
	input: { mode: 'text', optional: true, label: 'Keyword (optional)', placeholder: 'e.g. sniper, wolf' },
	options: [{ id: 'vibe', label: 'Vibe', type: 'select', default: 'dark', options: [{ value: 'dark', label: 'Dark & edgy' }, { value: 'pro', label: 'Pro / esports' }, { value: 'funny', label: 'Funny' }] }, { id: 'count', label: 'How many', type: 'number', default: 10, min: 1, max: 50 }],
	keywords: ['gamer tag generator', 'gamertag ideas', 'clan tag', 'esports name'],
	related: ['username-generator', 'fake-name-generator', 'random-data', 'password-generator'],
	run: async ({ text, options }) => {
		const r = rand();
		const pick = <T,>(a: T[]) => a[Math.floor(r() * a.length)];
		const banks: Record<string, { pre: string[]; core: string[]; suf: string[] }> = {
			dark: { pre: ['Shadow', 'Dark', 'Night', 'Blood', 'Ghost', 'Void', 'Rogue', 'Frost', 'Iron', 'Silent'], core: ['Reaper', 'Slayer', 'Wolf', 'Hunter', 'Blade', 'Phantom', 'Demon', 'Knight', 'Wraith', 'Venom'], suf: ['X', 'Zz', '666', 'xX', 'TV', 'HD', 'PRO'] },
			pro: { pre: ['TSM', 'FaZe', 'OpTic', 'Team', 'Pro', 'Elite', 'Apex', 'Titan'], core: ['Ace', 'Clutch', 'Frag', 'Snipe', 'Rush', 'Flash', 'Aim', 'Strike'], suf: ['GG', 'MVP', '99', '07', 'ONE', 'God'] },
			funny: { pre: ['Salty', 'Noob', 'Laggy', 'Tiny', 'Sneaky', 'Crispy', 'Grumpy', 'Sleepy'], core: ['Potato', 'Pancake', 'Noodle', 'Pickle', 'Waffle', 'Muffin', 'Burrito', 'Toaster'], suf: ['Boi', 'Guy', 'Lord', 'Master', 'Jr', '420'] }
		};
		const bank = banks[String(options.vibe)] ?? banks.dark;
		const kw = text.trim().replace(/\s+/g, '');
		const seps = ['', 'x', '_', ' ', '.', '-'];
		const n = Math.max(1, Math.min(50, Math.round(num(options.count, 'count', 10))));
		const out: string[] = [];
		for (let i = 0; i < n; i++) {
			const core = kw || pick(bank.core);
			const style = r();
			if (style < 0.35) out.push(`${pick(bank.pre)}${pick(seps)}${core}`);
			else if (style < 0.7) out.push(`xX${core}${pick(seps)}${pick(bank.suf)}Xx`);
			else out.push(`${core}${pick(seps)}${pick(bank.suf)}`);
		}
		return { text: out.join('\n'), stats: [{ label: 'Tags', value: String(out.length) }, { label: 'Vibe', value: String(options.vibe) }, { label: 'Keyword', value: kw || '—' }, { label: 'Shortest', value: `${Math.min(...out.map((t) => t.length))} chars` }] };
	}
});

export const fakeName = q({
	slug: 'fake-name-generator',
	name: 'Fake Name Generator (Global & Indian)',
	cat: 'generator',
	tag: 'Realistic placeholder names — Indian, Western or mixed — with username suggestions.',
	input: { mode: 'text', optional: true, bare: true, label: '' },
	options: [
		{ id: 'region', label: 'Region', type: 'select', default: 'indian', options: [{ value: 'indian', label: 'Indian' }, { value: 'western', label: 'Western' }, { value: 'mixed', label: 'Mixed' }] },
		{ id: 'gender', label: 'Gender', type: 'select', default: 'any', options: [{ value: 'any', label: 'Any' }, { value: 'male', label: 'Male' }, { value: 'female', label: 'Female' }] },
		{ id: 'count', label: 'How many', type: 'number', default: 10, min: 1, max: 100 }
	],
	keywords: ['fake name generator', 'random name generator', 'indian name generator', 'dummy names'],
	related: ['random-data', 'username-generator', 'fake-company-name-generator'],
	run: async ({ options }) => {
		const r = rand();
		const pick = <T,>(a: T[]) => a[Math.floor(r() * a.length)];
		const indM = ['Aarav', 'Vivaan', 'Aditya', 'Vihaan', 'Arjun', 'Reyansh', 'Sai', 'Krishna', 'Ishaan', 'Rohan', 'Kabir', 'Aryan', 'Dev', 'Rahul', 'Amit', 'Rajesh', 'Vikram', 'Sanjay', 'Karan', 'Nikhil', 'Manish', 'Ravi', 'Suresh', 'Pranav'];
		const indF = ['Ananya', 'Diya', 'Aadhya', 'Saanvi', 'Aaradhya', 'Pari', 'Anika', 'Navya', 'Myra', 'Sara', 'Ira', 'Aanya', 'Priya', 'Pooja', 'Neha', 'Kavya', 'Shreya', 'Anjali', 'Meera', 'Divya', 'Sneha', 'Ritu', 'Nisha', 'Lakshmi'];
		const indL = ['Sharma', 'Verma', 'Patel', 'Reddy', 'Nair', 'Iyer', 'Gupta', 'Singh', 'Kumar', 'Joshi', 'Mehta', 'Chauhan', 'Rathore', 'Yadav', 'Mishra', 'Kapoor', 'Malhotra', 'Bansal', 'Agarwal', 'Deshmukh', 'Kulkarni', 'Rao', 'Pillai', 'Chopra'];
		const wM = ['James', 'John', 'Robert', 'Michael', 'William', 'David', 'Richard', 'Joseph', 'Thomas', 'Daniel', 'Matthew', 'Andrew', 'Ryan', 'Ethan', 'Noah', 'Liam', 'Lucas', 'Henry'];
		const wF = ['Mary', 'Patricia', 'Jennifer', 'Linda', 'Elizabeth', 'Barbara', 'Susan', 'Jessica', 'Sarah', 'Karen', 'Emily', 'Emma', 'Olivia', 'Sophia', 'Ava', 'Mia', 'Chloe', 'Grace'];
		const wL = ['Smith', 'Johnson', 'Williams', 'Brown', 'Jones', 'Garcia', 'Miller', 'Davis', 'Wilson', 'Anderson', 'Taylor', 'Thomas', 'Moore', 'Martin', 'Jackson', 'Thompson', 'White', 'Harris'];
		const n = Math.max(1, Math.min(100, Math.round(num(options.count, 'count', 10))));
		const rows: [string, string, string][] = [];
		for (let i = 0; i < n; i++) {
			const region = String(options.region) === 'mixed' ? (r() < 0.5 ? 'indian' : 'western') : String(options.region);
			const female = options.gender === 'female' ? true : options.gender === 'male' ? false : r() < 0.5;
			const first = region === 'indian' ? pick(female ? indF : indM) : pick(female ? wF : wM);
			const last = region === 'indian' ? pick(indL) : pick(wL);
			rows.push([first, last, `${first.toLowerCase()}.${last.toLowerCase()}@example.com`]);
		}
		return {
			text: rows.map((r2) => `${r2[0]} ${r2[1]} — ${r2[2]}`).join('\n'),
			html: tableHtml(['First name', 'Last name', 'Sample email'], rows),
			stats: [{ label: 'Names', value: String(n) }, { label: 'Region', value: String(options.region) }, { label: 'Gender', value: String(options.gender) }, { label: 'Emails', value: String(n) }]
		};
	}
});

export const fakeCompany = q({
	slug: 'fake-company-name-generator',
	name: 'Company / Startup Name Generator',
	cat: 'generator',
	tag: 'Startup, tech or Indian business names with matching domain and tagline ideas.',
	input: { mode: 'text', optional: true, label: 'Keyword (optional)', placeholder: 'e.g. cloud, chai, fin' },
	options: [{ id: 'style', label: 'Style', type: 'select', default: 'startup', options: [{ value: 'startup', label: 'Modern startup (merged words)' }, { value: 'suffix', label: 'Classic suffix (… Labs, … Solutions)' }, { value: 'indian', label: 'Indian business (… Traders, … Enterprises)' }, { value: 'latin', label: 'Latin-flavoured' }] }, { id: 'count', label: 'How many', type: 'number', default: 10, min: 1, max: 50 }],
	keywords: ['company name generator', 'startup names', 'business name ideas', 'brand name generator'],
	related: ['fake-name-generator', 'username-generator', 'domain-name-generator', 'slogan-generator'],
	run: async ({ text, options }) => {
		const r = rand();
		const pick = <T,>(a: T[]) => a[Math.floor(r() * a.length)];
		const pre = ['Nova', 'Lumen', 'Apex', 'Zepto', 'Quanta', 'Vega', 'Pixel', 'Orbit', 'Flux', 'Kinet', 'Sage', 'Echo', 'Aura', 'Nimbus', 'Verve', 'Helix', 'Prism', 'Terra', 'Pulse', 'Cloud'];
		const mid = ['ly', 'ify', 'io', 'hq', 'base', 'flow', 'labs', 'works', 'mind', 'byte', 'sphere', 'loom', 'nook', 'path', 'wave', 'stack'];
		const suf = ['Labs', 'Technologies', 'Solutions', 'Systems', 'Ventures', 'Digital', 'Softwares', 'Analytics', 'Studio', 'Works'];
		const ind = ['Traders', 'Enterprises', 'Industries', 'Agencies', 'Stores', 'Brothers', '& Sons', 'Associates', 'Distributors', 'Textiles'];
		const kw = text.trim().replace(/[^a-zA-Z]/g, '');
		const n = Math.max(1, Math.min(50, Math.round(num(options.count, 'count', 10))));
		const out: string[] = [];
		for (let i = 0; i < n; i++) {
			const base = kw ? kw.charAt(0).toUpperCase() + kw.slice(1).toLowerCase() : pick(pre);
			const st = String(options.style);
			let name: string;
			if (st === 'suffix') name = `${base} ${pick(suf)}`;
			else if (st === 'indian') name = `${base} ${pick(ind)}`;
			else if (st === 'latin') name = `${base}${pick(['ora', 'ia', 'um', 'is', 'us', 'ex', 'on'])} ${pick(['Co', 'Group', 'Labs'])}`;
			else name = `${base}${pick(mid)}`;
			const domain = name.toLowerCase().replace(/[^a-z0-9]/g, '') + pick(['.com', '.io', '.in', '.app', '.co']);
			out.push(`${name}  ·  ${domain}`);
		}
		return { text: out.join('\n'), stats: [{ label: 'Ideas', value: String(out.length) }, { label: 'Style', value: String(options.style) }, { label: 'Keyword', value: kw || '—' }, { label: 'Domains', value: String(out.length) }] };
	}
});

export const sloganGen = q({
	slug: 'slogan-generator',
	name: 'Slogan / Tagline Generator',
	cat: 'generator',
	tag: 'Tagline formulas from your product keyword — perfect for brainstorming.',
	input: { mode: 'text', label: 'Brand or product keyword', placeholder: 'coffee, fitness app, chai…' },
	options: [{ id: 'tone', label: 'Tone', type: 'select', default: 'bold', options: [{ value: 'bold', label: 'Bold' }, { value: 'friendly', label: 'Friendly' }, { value: 'premium', label: 'Premium' }, { value: 'funny', label: 'Funny' }] }],
	keywords: ['slogan generator', 'tagline ideas', 'advertising slogan maker'],
	related: ['fake-company-name-generator', 'brand-name-generator', 'username-generator'],
	run: async ({ text, options }) => {
		const w = (text || 'brand').trim().split(/\s+/)[0].replace(/[^a-zA-Z]/g, '') || 'brand';
		const W = w.charAt(0).toUpperCase() + w.slice(1);
		const sets: Record<string, string[]> = {
			bold: [`${W}. Done right.`, `Think ${W}. Think bigger.`, `${W}: built for the bold.`, `No excuses. Just ${W}.`, `${W} — because average isn't enough.`, `Own your ${w} moment.`, `Where ${w} meets ambition.`],
			friendly: [`${W} makes life easier.`, `Say hello to happier ${w}.`, `${W}: your everyday friend.`, `Life's better with ${W}.`, `Less stress, more ${w}.`, `${W} — made with care.`],
			premium: [`${W} — crafted, not made.`, `The art of ${w}.`, `${W}. Quiet luxury.`, `Elevate your ${w}.`, `Simply ${W}. Simply better.`, `${W}: refined to the last detail.`],
			funny: [`${W}: 100% ${w}, 0% fancy words.`, `We put the '${w}' in awkwardly good.`, `${W} — now with 20% more ${w}.`, `Your mom will love ${W}.`, `${W}: better than a nap. Almost.`]
		};
		const list = sets[String(options.tone)] ?? sets.bold;
		return { text: list.join('\n'), stats: [{ label: 'Slogans', value: String(list.length) }, { label: 'Keyword', value: W }, { label: 'Tone', value: String(options.tone) }, { label: 'Words', value: String(list.length) }] };
	}
});

export const brandName = q({
	slug: 'brand-name-generator',
	name: 'Brand Name Generator (Short & Brandable)',
	cat: 'generator',
	tag: 'Short, pronounceable brand names built from syllables around your keyword.',
	input: { mode: 'text', optional: true, label: 'Keyword (optional)', placeholder: 'e.g. fit, zara, eco' },
	options: [{ id: 'len', label: 'Length', type: 'select', default: 'short', options: [{ value: 'short', label: '4–6 letters' }, { value: 'mid', label: '6–8 letters' }, { value: 'any', label: 'Any' }] }, { id: 'count', label: 'How many', type: 'number', default: 15, min: 1, max: 50 }],
	keywords: ['brand name generator', 'brandable names', 'short business names'],
	related: ['fake-company-name-generator', 'domain-name-generator', 'username-generator', 'slogan-generator'],
	run: async ({ text, options }) => {
		const r = rand();
		const pick = <T,>(a: T[]) => a[Math.floor(r() * a.length)];
		const starts = ['Ze', 'Lu', 'Ka', 'Mi', 'No', 'Va', 'Ai', 'Or', 'Sy', 'Pri', 'Evo', 'Neo', 'Fye', 'Quo', 'Tru', 'Blo', 'Dri', 'Sna'];
		const ends = ['va', 'ra', 'lo', 'mi', 'ta', 'na', 'ka', 'sa', 'do', 'vo', 'xi', 'zy', 'po', 'ri', 'ne', 'ly', 'fy', 'zo'];
		const kw = text.trim().toLowerCase().replace(/[^a-z]/g, '');
		const minLen = options.len === 'short' ? 4 : options.len === 'mid' ? 6 : 3;
		const maxLen = options.len === 'short' ? 6 : options.len === 'mid' ? 8 : 10;
		const n = Math.max(1, Math.min(50, Math.round(num(options.count, 'count', 15))));
		const out = new Set<string>();
		let guard = 0;
		while (out.size < n && guard++ < 600) {
			let name: string;
			if (kw && r() < 0.55) {
				const cut = kw.slice(0, Math.max(2, Math.floor(r() * (kw.length - 1)) + 2));
				name = cut + pick(ends);
			} else name = pick(starts) + pick(ends);
			name = name.charAt(0).toUpperCase() + name.slice(1);
			if (name.length >= minLen && name.length <= maxLen) out.add(name);
		}
		const list = [...out];
		return { text: list.map((x) => `${x}  ·  ${x.toLowerCase()}.com`).join('\n'), stats: [{ label: 'Names', value: String(list.length) }, { label: 'Length', value: String(options.len) }, { label: 'Shortest', value: `${Math.min(...list.map((x) => x.length))} chars` }, { label: 'Keyword', value: kw || '—' }] };
	}
});

export const domainGen = q({
	slug: 'domain-name-generator',
	name: 'Domain Name Ideas Generator',
	cat: 'generator',
	tag: 'Domain name variations with common TLDs — check them at a registrar (links included).',
	input: { mode: 'text', label: 'Keyword or brand', placeholder: 'e.g. chai, pixel, learn' },
	options: [
		{ id: 'tlds', label: 'TLDs', type: 'select', default: 'com,in', options: [{ value: 'com', label: '.com only' }, { value: 'com,in', label: '.com + .in' }, { value: 'all', label: 'All popular (.com .in .co .io .app .dev .ai .xyz)' }] },
		{ id: 'prefix', label: 'Add prefixes (get, my, the)', type: 'checkbox', default: true },
		{ id: 'suffix', label: 'Add suffixes (hq, x, lab)', type: 'checkbox', default: true }
	],
	keywords: ['domain name generator', 'domain ideas', 'website name generator'],
	related: ['brand-name-generator', 'fake-company-name-generator', 'username-generator', 'slugify'],
	run: async ({ text, options }) => {
		const kw = text.trim().toLowerCase().replace(/[^a-z0-9]/g, '');
		if (!kw) throw new Error('Type a keyword or brand name first.');
		const tlds = options.tlds === 'all' ? ['com', 'in', 'co', 'io', 'app', 'dev', 'ai', 'xyz'] : String(options.tlds).split(',');
		const bases = new Set<string>([kw]);
		if (options.prefix) ['get', 'my', 'the', 'go', 'try', 'use'].forEach((p) => bases.add(p + kw));
		if (options.suffix) ['hq', 'app', 'hub', 'lab', 'ly', 'ify', 'x', 'pro', 'now', '20', 'store'].forEach((s) => bases.add(kw + s));
		bases.add(kw + 'hq'); bases.add(kw + 'app');
		const out: string[] = [];
		for (const b of bases) for (const t of tlds) out.push(`${b}.${t}`);
		return {
			text: out.join('\n'),
			stats: [{ label: 'Domains', value: String(out.length) }, { label: 'Base variations', value: String(bases.size) }, { label: 'TLDs', value: tlds.join(', ') }, { label: 'Keyword', value: kw }]
		};
	}
});

export const wifiQr = q({
	slug: 'wifi-qr-code-generator',
	name: 'Wi-Fi QR Code Generator',
	cat: 'generator',
	tag: 'A scannable QR that joins your Wi-Fi automatically — no app needed by guests.',
	input: { mode: 'text', label: 'Wi-Fi network name (SSID)', placeholder: 'MyHomeWiFi' },
	options: [
		{ id: 'password', label: 'Password', type: 'text', default: '' },
		{ id: 'security', label: 'Security', type: 'select', default: 'WPA', options: [{ value: 'WPA', label: 'WPA / WPA2 / WPA3' }, { value: 'WEP', label: 'WEP' }, { value: 'nopass', label: 'Open (no password)' }] },
		{ id: 'hidden', label: 'Hidden network', type: 'checkbox', default: false },
		{ id: 'size', label: 'Image size (px)', type: 'select', default: '512', options: [{ value: '256', label: '256' }, { value: '512', label: '512' }, { value: '1024', label: '1024' }] }
	],
	keywords: ['wifi qr code', 'wifi qr generator', 'share wifi qr'],
	related: ['qr-code-generator', 'qr-code-reader', 'vcard-qr-code-generator'],
	run: async ({ text, options }) => {
		const ssid = text.trim();
		if (!ssid) throw new Error('Enter the Wi-Fi network name (SSID).');
		const escWifi = (s: string) => s.replace(/([\\;,:"])/g, '\\$1');
		const sec = String(options.security);
		const payload = `WIFI:T:${sec};S:${escWifi(ssid)};${sec === 'nopass' ? '' : `P:${escWifi(String(options.password || ''))};`}${options.hidden ? 'H:true;' : ''};`;
		const QRCode = (await import('qrcode')).default as any;
		const size = num(options.size, 'size', 512);
		const pngUrl: string = await QRCode.toDataURL(payload, { width: size, margin: 2, errorCorrectionLevel: 'M' });
		const svg: string = await QRCode.toString(payload, { type: 'svg', margin: 2 });
		const png = await (await fetch(pngUrl)).blob();
		return {
			artifacts: [
				{ name: `wifi-${ssid.replace(/[^a-z0-9]+/gi, '-').slice(0, 30) || 'network'}.png`, blob: png, kind: 'image', note: `${size}×${size} PNG` },
				{ name: 'wifi-qr.svg', blob: new Blob([svg], { type: 'image/svg+xml' }), kind: 'file', note: 'Vector SVG' }
			],
			text: `Wi-Fi QR payload: ${payload}\n\nPrint it or show it on screen: guests scan with their camera and join automatically.`,
			stats: [{ label: 'Network', value: ssid }, { label: 'Security', value: sec }, { label: 'Hidden', value: options.hidden ? 'Yes' : 'No' }, { label: 'Payload', value: `${payload.length} chars` }]
		};
	}
});

export const vcardQR = q({
	slug: 'vcard-qr-code-generator',
	name: 'vCard (Contact) QR Code Generator',
	cat: 'generator',
	tag: 'Scan to save your contact details — name, phone, email, company and website.',
	input: BARE,
	keywords: ['vcard qr code', 'contact qr code', 'digital business card qr'],
	related: ['qr-code-generator', 'wifi-qr-code-generator', 'qr-code-reader', 'social-profile-qr-generator'],
	options: [
		{ id: 'name', label: 'Full name', type: 'text', default: 'Asha Sharma' },
		{ id: 'phone', label: 'Phone', type: 'text', default: '+91 98765 43210' },
		{ id: 'email', label: 'Email', type: 'text', default: 'asha@example.com' },
		{ id: 'company', label: 'Company', type: 'text', default: 'Poke Labs' },
		{ id: 'title', label: 'Job title', type: 'text', default: 'Founder' },
		{ id: 'site', label: 'Website', type: 'text', default: 'https://poke-nine-omega.vercel.app' },
		{ id: 'size', label: 'Size (px)', type: 'select', default: '512', options: [{ value: '256', label: '256' }, { value: '512', label: '512' }, { value: '1024', label: '1024' }] }
	],
	run: async ({ options }) => {
		const g = (k: string) => String(options[k] ?? '').replace(/([\\;,])/g, '\\$1');
		if (!String(options.name || '').trim()) throw new Error('Enter at least a name.');
		const payload = `BEGIN:VCARD\nVERSION:3.0\nFN:${g('name')}\nN:${g('name').split(' ').reverse().join(';')};;;\nORG:${g('company')}\nTITLE:${g('title')}\nTEL;TYPE=CELL:${g('phone')}\nEMAIL:${g('email')}\nURL:${g('site')}\nEND:VCARD`;
		const QRCode = (await import('qrcode')).default as any;
		const size = num(options.size, 'size', 512);
		const pngUrl: string = await QRCode.toDataURL(payload, { width: size, margin: 2, errorCorrectionLevel: 'M' });
		const png = await (await fetch(pngUrl)).blob();
		const vcf = new Blob([`BEGIN:VCARD\nVERSION:3.0\nFN:${String(options.name)}\nTEL:${String(options.phone)}\nEMAIL:${String(options.email)}\nORG:${String(options.company)}\nTITLE:${String(options.title)}\nURL:${String(options.site)}\nEND:VCARD`], { type: 'text/vcard' });
		return {
			artifacts: [
				{ name: 'contact-qr.png', blob: png, kind: 'image', note: `${size}×${size} PNG` },
				{ name: 'contact.vcf', blob: vcf, kind: 'file', note: 'vCard file' }
			],
			stats: [{ label: 'Name', value: String(options.name) }, { label: 'Phone', value: String(options.phone) }, { label: 'Payload', value: `${payload.length} chars` }, { label: 'Format', value: 'vCard 3.0' }]
		};
	}
});

export const socialQR = q({
	slug: 'social-profile-qr-generator',
	name: 'Social Profile QR Code Generator',
	cat: 'generator',
	tag: 'QR codes for Instagram, WhatsApp, YouTube, LinkedIn, X, UPI payments and more.',
	input: { mode: 'text', label: 'Your handle, number or link', placeholder: 'e.g. @yourhandle or 9876543210' },
	options: [
		{ id: 'platform', label: 'Platform', type: 'select', default: 'whatsapp', options: [
			{ value: 'whatsapp', label: 'WhatsApp chat (number)' }, { value: 'instagram', label: 'Instagram profile' }, { value: 'youtube', label: 'YouTube channel' }, { value: 'linkedin', label: 'LinkedIn profile' },
			{ value: 'x', label: 'X / Twitter' }, { value: 'facebook', label: 'Facebook page' }, { value: 'telegram', label: 'Telegram' }, { value: 'upi', label: 'UPI payment (pa=id&pn=name)' }, { value: 'url', label: 'Just the URL I typed' }
		] },
		{ id: 'color', label: 'Dark colour', type: 'text', default: '#1e1b4b' },
		{ id: 'size', label: 'Size (px)', type: 'select', default: '512', options: [{ value: '256', label: '256' }, { value: '512', label: '512' }, { value: '1024', label: '1024' }] }
	],
	keywords: ['instagram qr code', 'whatsapp qr code', 'upi qr code generator', 'social qr code'],
	related: ['qr-code-generator', 'wifi-qr-code-generator', 'vcard-qr-code-generator', 'qr-code-reader'],
	run: async ({ text, options }) => {
		const h = text.trim().replace(/^@/, '');
		if (!h) throw new Error('Type your handle, phone number or link.');
		let url: string;
		switch (String(options.platform)) {
			case 'whatsapp': url = `https://wa.me/${h.replace(/\D/g, '')}`; break;
			case 'instagram': url = `https://instagram.com/${h}`; break;
			case 'youtube': url = /^https?:/.test(h) ? h : `https://youtube.com/@${h}`; break;
			case 'linkedin': url = /^https?:/.test(h) ? h : `https://linkedin.com/in/${h}`; break;
			case 'x': url = `https://x.com/${h}`; break;
			case 'facebook': url = /^https?:/.test(h) ? h : `https://facebook.com/${h}`; break;
			case 'telegram': url = `https://t.me/${h}`; break;
			case 'upi': url = `upi://pay?${h.includes('pa=') ? h : `pa=${h}`}`; break;
			default: url = h;
		}
		const QRCode = (await import('qrcode')).default as any;
		const size = num(options.size, 'size', 512);
		const pngUrl: string = await QRCode.toDataURL(url, { width: size, margin: 2, errorCorrectionLevel: 'M', color: { dark: String(options.color || '#1e1b4b'), light: '#ffffff' } });
		const png = await (await fetch(pngUrl)).blob();
		return {
			artifacts: [{ name: `${String(options.platform)}-qr.png`, blob: png, kind: 'image', note: `${size}×${size} PNG` }],
			text: `Encoded: ${url}`,
			stats: [{ label: 'Platform', value: String(options.platform) }, { label: 'URL', value: url.slice(0, 60) }, { label: 'Size', value: `${size}px` }, { label: 'Payload', value: `${url.length} chars` }]
		};
	}
});

export const emailSig = q({
	slug: 'email-signature-generator',
	name: 'Email Signature Generator (HTML)',
	cat: 'generator',
	tag: 'A clean, table-based HTML email signature that works in Gmail and Outlook.',
	input: BARE,
	keywords: ['email signature generator', 'html signature', 'gmail signature'],
	related: ['vcard-qr-code-generator', 'invoice-generator', 'vcf-contact-generator', 'username-generator'],
	options: [
		{ id: 'name', label: 'Name', type: 'text', default: 'Asha Sharma' },
		{ id: 'title', label: 'Job title', type: 'text', default: 'Product Designer' },
		{ id: 'company', label: 'Company', type: 'text', default: 'Poke Labs' },
		{ id: 'email', label: 'Email', type: 'text', default: 'asha@example.com' },
		{ id: 'phone', label: 'Phone', type: 'text', default: '+91 98765 43210' },
		{ id: 'site', label: 'Website', type: 'text', default: 'poke-nine-omega.vercel.app' },
		{ id: 'color', label: 'Accent colour', type: 'text', default: '#8b70f0' }
	],
	run: async ({ options }) => {
		const c = String(options.color || '#8b70f0');
		const html = `<table cellpadding="0" cellspacing="0" border="0" style="font-family:Arial,Helvetica,sans-serif;font-size:13px;color:#1e293b;line-height:1.5">
  <tr>
    <td style="padding-right:16px;border-right:3px solid ${c};vertical-align:top">
      <div style="font-size:17px;font-weight:700;color:#0f172a">${esc(String(options.name))}</div>
      <div style="color:#475569">${esc(String(options.title))} · ${esc(String(options.company))}</div>
    </td>
    <td style="padding-left:16px;vertical-align:top">
      <div>📧 <a href="mailto:${esc(String(options.email))}" style="color:${c};text-decoration:none">${esc(String(options.email))}</a></div>
      <div>📱 ${esc(String(options.phone))}</div>
      <div>🌐 <a href="https://${esc(String(options.site).replace(/^https?:\/\//, ''))}" style="color:${c};text-decoration:none">${esc(String(options.site))}</a></div>
    </td>
  </tr>
</table>`;
		return {
			artifacts: [{ name: 'email-signature.html', blob: new Blob([html], { type: 'text/html' }), kind: 'file', note: 'Paste into Gmail signature settings' }],
			html: `<div style="border:1px solid var(--border);border-radius:14px;padding:18px;background:#fff">${html}</div>`,
			text: html,
			stats: [{ label: 'Name', value: String(options.name) }, { label: 'Accent', value: c }, { label: 'Width', value: '≈ 520px' }, { label: 'Compatibility', value: 'Table-based' }]
		};
	}
});

export const invoiceGen = q({
	slug: 'invoice-generator',
	name: 'Invoice Generator (PDF-ready HTML)',
	cat: 'generator',
	tag: 'Create a clean, printable invoice with line items, GST and totals — no signup.',
	input: { mode: 'text', label: 'Line items — one per line: description, qty, rate', placeholder: 'Website design, 1, 25000\nLogo revisions, 3, 1500\nHosting (1 year), 1, 4800' },
	options: [
		{ id: 'from', label: 'From (your business)', type: 'text', default: 'Poke Studio\nIndore, MP, India' },
		{ id: 'to', label: 'Bill to', type: 'text', default: 'Client Name\nClient Address' },
		{ id: 'invno', label: 'Invoice number', type: 'text', default: 'INV-2026-001' },
		{ id: 'date', label: 'Invoice date', type: 'text', default: new Date().toISOString().slice(0, 10) },
		{ id: 'duedate', label: 'Due date', type: 'text', default: '' },
		{ id: 'currency', label: 'Currency symbol', type: 'text', default: '₹' },
		{ id: 'gst', label: 'GST %', type: 'number', default: 18, min: 0, max: 40 },
		{ id: 'notes', label: 'Notes / payment terms', type: 'text', default: 'Payment due within 15 days. Thank you!' }
	],
	keywords: ['invoice generator', 'free invoice maker', 'gst invoice', 'bill generator'],
	related: ['receipt-generator', 'quotation-generator', 'rent-receipt-generator', 'gst-calculator'],
	run: async ({ text, options }) => {
		const items = text.split(/\n+/).map((l) => l.split(/[,\t;]/).map((s) => s.trim())).filter((p) => p[0]).map((p) => ({ desc: p[0], qty: Number(p[1]) || 1, rate: Number((p[2] || '0').replace(/[₹$,]/g, '')) || 0 }));
		if (!items.length) throw new Error('Add at least one line item: description, qty, rate');
		const cur = esc(String(options.currency || '₹'));
		const gst = num(options.gst, 'GST', 0);
		const sub = items.reduce((s, i) => s + i.qty * i.rate, 0);
		const tax = (sub * gst) / 100;
		const total = sub + tax;
		const rows = items.map((i, n) => `<tr><td style="padding:8px 6px;border-bottom:1px solid #e5e7eb">${n + 1}</td><td style="padding:8px 6px;border-bottom:1px solid #e5e7eb">${esc(i.desc)}</td><td style="padding:8px 6px;border-bottom:1px solid #e5e7eb;text-align:right">${i.qty}</td><td style="padding:8px 6px;border-bottom:1px solid #e5e7eb;text-align:right">${cur}${fmt(i.rate, 2)}</td><td style="padding:8px 6px;border-bottom:1px solid #e5e7eb;text-align:right">${cur}${fmt(i.qty * i.rate, 2)}</td></tr>`).join('');
		const html = `<!doctype html><html><head><meta charset="utf-8"><title>Invoice ${esc(String(options.invno))}</title><style>@page{margin:18mm}body{font-family:Inter,Arial,sans-serif;color:#0f172a;margin:0;padding:32px;max-width:820px}table{width:100%;border-collapse:collapse}.muted{color:#64748b;font-size:12px}.totals td{padding:4px 6px;text-align:right}</style></head><body>
<div style="display:flex;justify-content:space-between;align-items:flex-start;margin-bottom:28px">
<div><div style="font-size:28px;font-weight:800;letter-spacing:-.02em">INVOICE</div><div class="muted">${esc(String(options.invno))}</div></div>
<div style="text-align:right" class="muted"><div><strong>Date:</strong> ${esc(String(options.date))}</div>${options.duedate ? `<div><strong>Due:</strong> ${esc(String(options.duedate))}</div>` : ''}</div>
</div>
<div style="display:flex;gap:40px;margin-bottom:24px">
<div><div class="muted" style="text-transform:uppercase;font-weight:700">From</div><div style="white-space:pre-line;font-weight:600">${esc(String(options.from))}</div></div>
<div><div class="muted" style="text-transform:uppercase;font-weight:700">Bill to</div><div style="white-space:pre-line;font-weight:600">${esc(String(options.to))}</div></div>
</div>
<table><thead><tr style="text-align:left;color:#64748b;font-size:12px"><th style="padding:8px 6px">#</th><th>Description</th><th style="text-align:right">Qty</th><th style="text-align:right">Rate</th><th style="text-align:right">Amount</th></tr></thead><tbody>${rows}</tbody></table>
<table class="totals" style="margin-top:14px;margin-left:auto;width:280px">
<tr><td class="muted">Subtotal</td><td><strong>${cur}${fmt(sub, 2)}</strong></td></tr>
${gst ? `<tr><td class="muted">GST @ ${gst}%</td><td><strong>${cur}${fmt(tax, 2)}</strong></td></tr>` : ''}
<tr><td style="font-size:16px;font-weight:800;border-top:2px solid #0f172a">Total</td><td style="font-size:16px;font-weight:800;border-top:2px solid #0f172a">${cur}${fmt(total, 2)}</td></tr>
</table>
<p class="muted" style="margin-top:28px">${esc(String(options.notes || ''))}</p>
</body></html>`;
		return {
			artifacts: [{ name: `invoice-${String(options.invno || '001').replace(/[^a-z0-9-]+/gi, '')}.html`, blob: new Blob([html], { type: 'text/html' }), kind: 'file', note: 'Open in any browser → Print → Save as PDF' }],
			html: `<div style="background:#fff;color:#0f172a;border-radius:12px;padding:20px;font-size:13px"><div style="font-size:22px;font-weight:800">INVOICE ${esc(String(options.invno))}</div><div style="color:#64748b;margin:6px 0 12px">${esc(String(options.to).split('\n')[0])} · ${items.length} items</div>${tableHtml(['Item', 'Qty', 'Rate', 'Amount'], items.map((i) => [esc(i.desc), i.qty, `${cur}${fmt(i.rate, 0)}`, `${cur}${fmt(i.qty * i.rate, 0)}`]))}<div style="text-align:right;margin-top:10px;font-weight:700">Total ${cur}${fmt(total, 2)}${gst ? ` (incl. ${gst}% GST)` : ''}</div></div>`,
			stats: [{ label: 'Items', value: String(items.length) }, { label: 'Subtotal', value: `${cur}${fmt(sub, 2)}` }, { label: 'Total', value: `${cur}${fmt(total, 2)}` }, { label: 'GST', value: `${gst}%` }]
		};
	}
});

export const rentReceipt = q({
	slug: 'rent-receipt-generator',
	name: 'Rent Receipt Generator (HRA Proof)',
	cat: 'generator',
	tag: 'Generate a monthly rent receipt with landlord details — printable for HRA claims.',
	input: BARE,
	keywords: ['rent receipt generator', 'hra receipt', 'rent receipt format'],
	related: ['invoice-generator', 'salary-hike-calculator', 'income-tax-calculator', 'receipt-generator'],
	options: [
		{ id: 'tenant', label: 'Tenant name', type: 'text', default: 'Ravi Sharma' },
		{ id: 'landlord', label: 'Landlord name', type: 'text', default: 'Suresh Patel' },
		{ id: 'address', label: 'Rented property address', type: 'text', default: '12, MG Road, Indore, MP 452001' },
		{ id: 'rent', label: 'Monthly rent (₹)', type: 'number', default: 15000, min: 0 },
		{ id: 'month', label: 'Month & year', type: 'text', default: 'December 2026' },
		{ id: 'mode', label: 'Payment mode', type: 'select', default: 'bank', options: [{ value: 'bank', label: 'Bank transfer' }, { value: 'upi', label: 'UPI' }, { value: 'cash', label: 'Cash' }] },
		{ id: 'pan', label: 'Landlord PAN (if rent > ₹1L/yr)', type: 'text', default: '' }
	],
	run: async ({ options }) => {
		const html = `<!doctype html><html><head><meta charset="utf-8"><title>Rent Receipt</title><style>body{font-family:Georgia,serif;max-width:640px;margin:24px auto;padding:28px;border:2px solid #111;color:#111}table{width:100%;border-collapse:collapse;margin-top:14px}td{padding:8px 6px;border-bottom:1px solid #ccc}.title{font-size:22px;font-weight:700;text-align:center;letter-spacing:.08em}@media print{body{border:none;margin:0}}</style></head><body>
<div class="title">RENT RECEIPT</div>
<table>
<tr><td style="width:40%"><strong>Receipt No.</strong></td><td>RR-${esc(String(options.month).replace(/\s+/g, '-'))}-01</td></tr>
<tr><td><strong>Received from</strong></td><td>${esc(String(options.tenant))} (Tenant)</td></tr>
<tr><td><strong>Paid to</strong></td><td>${esc(String(options.landlord))} (Landlord)${options.pan ? `<br>PAN: ${esc(String(options.pan))}` : ''}</td></tr>
<tr><td><strong>Property</strong></td><td>${esc(String(options.address))}</td></tr>
<tr><td><strong>Period</strong></td><td>${esc(String(options.month))}</td></tr>
<tr><td><strong>Amount</strong></td><td>₹${fmt(num(options.rent, 'rent', 0), 0)} (Rupees ${fmt(num(options.rent, 'rent', 0), 0)} only)</td></tr>
<tr><td><strong>Payment mode</strong></td><td>${String(options.mode) === 'bank' ? 'Bank transfer' : String(options.mode) === 'upi' ? 'UPI' : 'Cash'}</td></tr>
<tr><td><strong>Date</strong></td><td>${new Date().toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' })}</td></tr>
</table>
<div style="margin-top:44px;display:flex;justify-content:space-between"><div>Tenant signature: ____________</div><div>Landlord signature: ____________</div></div>
</body></html>`;
		return {
			artifacts: [{ name: `rent-receipt-${String(options.month).replace(/\s+/g, '-').toLowerCase()}.html`, blob: new Blob([html], { type: 'text/html' }), kind: 'file', note: 'Open → Print → Save as PDF' }],
			stats: [{ label: 'Rent', value: `₹${fmt(num(options.rent, 'rent', 0), 0)}` }, { label: 'Month', value: String(options.month) }, { label: 'Tenant', value: String(options.tenant) }, { label: 'Landlord', value: String(options.landlord) }]
		};
	}
});

export const receiptGen = q({
	slug: 'receipt-generator',
	name: 'Payment Receipt Generator',
	cat: 'generator',
	tag: 'A simple printable receipt for any payment received — party, amount, purpose.',
	input: BARE,
	keywords: ['receipt generator', 'payment receipt format', 'cash receipt'],
	related: ['invoice-generator', 'rent-receipt-generator', 'quotation-generator', 'currency-in-words'],
	options: [
		{ id: 'from', label: 'Received by', type: 'text', default: 'Poke Studio' },
		{ id: 'from2', label: 'Received from', type: 'text', default: 'Asha Sharma' },
		{ id: 'amount', label: 'Amount (₹)', type: 'number', default: 5000, min: 0 },
		{ id: 'purpose', label: 'Purpose', type: 'text', default: 'Advance payment for logo design' },
		{ id: 'mode', label: 'Mode', type: 'select', default: 'upi', options: [{ value: 'upi', label: 'UPI' }, { value: 'bank', label: 'Bank transfer' }, { value: 'cash', label: 'Cash' }, { value: 'card', label: 'Card' }] },
		{ id: 'ref', label: 'Reference / txn no.', type: 'text', default: '' }
	],
	run: async ({ options }) => {
		const amt = num(options.amount, 'amount', 0);
		const html = `<!doctype html><html><head><meta charset="utf-8"><title>Receipt</title><style>body{font-family:Arial,sans-serif;max-width:560px;margin:24px auto;padding:28px;border:1px dashed #555;color:#111}table{width:100%;border-collapse:collapse;margin-top:12px}td{padding:7px 4px;border-bottom:1px solid #ddd}.title{font-size:20px;font-weight:700;text-align:center;letter-spacing:.1em}</style></head><body>
<div class="title">PAYMENT RECEIPT</div>
<table>
<tr><td style="width:40%"><strong>Receipt no.</strong></td><td>RC-${Date.now().toString().slice(-6)}</td></tr>
<tr><td><strong>Received by</strong></td><td>${esc(String(options.from))}</td></tr>
<tr><td><strong>Received from</strong></td><td>${esc(String(options.from2))}</td></tr>
<tr><td><strong>Amount</strong></td><td>₹${fmt(amt, 2)}</td></tr>
<tr><td><strong>Purpose</strong></td><td>${esc(String(options.purpose))}</td></tr>
<tr><td><strong>Mode</strong></td><td>${esc(String(options.mode).toUpperCase())}${options.ref ? ` · Ref ${esc(String(options.ref))}` : ''}</td></tr>
<tr><td><strong>Date</strong></td><td>${new Date().toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' })}</td></tr>
</table>
<div style="margin-top:36px;text-align:right">Authorised signature: ____________</div>
</body></html>`;
		return {
			artifacts: [{ name: 'receipt.html', blob: new Blob([html], { type: 'text/html' }), kind: 'file', note: 'Print or save as PDF' }],
			stats: [{ label: 'Amount', value: `₹${fmt(amt, 2)}` }, { label: 'Mode', value: String(options.mode).toUpperCase() }, { label: 'From', value: String(options.from2) }, { label: 'Purpose', value: String(options.purpose).slice(0, 40) }]
		};
	}
});

export const quotationGen = q({
	slug: 'quotation-generator',
	name: 'Quotation / Estimate Generator',
	cat: 'generator',
	tag: 'Printable price quote with validity date, line items, tax and terms.',
	input: { mode: 'text', label: 'Items — one per line: description, qty, rate', placeholder: 'Mobile app UI, 12, 3500\nConsultation, 4, 2500' },
	options: [
		{ id: 'from', label: 'From', type: 'text', default: 'Poke Studio' },
		{ id: 'to', label: 'Quoted to', type: 'text', default: 'Client Name' },
		{ id: 'quoteNo', label: 'Quote number', type: 'text', default: 'QT-2026-001' },
		{ id: 'valid', label: 'Valid until', type: 'text', default: '' },
		{ id: 'gst', label: 'Tax %', type: 'number', default: 18, min: 0, max: 40 },
		{ id: 'terms', label: 'Terms', type: 'text', default: '50% advance to start, balance on delivery. Quote valid for 30 days.' }
	],
	keywords: ['quotation generator', 'estimate maker', 'price quote format'],
	related: ['invoice-generator', 'receipt-generator', 'rent-receipt-generator', 'purchase-order-generator'],
	run: async ({ text, options }) => {
		const items = text.split(/\n+/).map((l) => l.split(/[,\t;]/).map((s) => s.trim())).filter((p) => p[0]).map((p) => ({ desc: p[0], qty: Number(p[1]) || 1, rate: Number((p[2] || '0').replace(/[₹$,]/g, '')) || 0 }));
		if (!items.length) throw new Error('Add at least one line: description, qty, rate');
		const sub = items.reduce((s, i) => s + i.qty * i.rate, 0);
		const gst = num(options.gst, 'gst', 0);
		const total = sub * (1 + gst / 100);
		const html = `<!doctype html><html><head><meta charset="utf-8"><title>Quotation</title><style>@page{margin:18mm}body{font-family:Arial,sans-serif;padding:30px;max-width:800px;color:#111;margin:auto}table{width:100%;border-collapse:collapse}th,td{padding:8px 6px;border-bottom:1px solid #ddd;text-align:left}.r{text-align:right}</style></head><body>
<h1 style="margin:0;font-size:26px">QUOTATION</h1><p style="color:#555">${esc(String(options.quoteNo))}</p>
<p><strong>From:</strong> ${esc(String(options.from))}<br><strong>To:</strong> ${esc(String(options.to))}${options.valid ? `<br><strong>Valid until:</strong> ${esc(String(options.valid))}` : ''}</p>
<table><thead><tr><th>#</th><th>Description</th><th class="r">Qty</th><th class="r">Rate</th><th class="r">Amount</th></tr></thead><tbody>
${items.map((i, n) => `<tr><td>${n + 1}</td><td>${esc(i.desc)}</td><td class="r">${i.qty}</td><td class="r">₹${fmt(i.rate, 2)}</td><td class="r">₹${fmt(i.qty * i.rate, 2)}</td></tr>`).join('')}
</tbody></table>
<p style="text-align:right;font-size:16px"><strong>Subtotal ₹${fmt(sub, 2)}${gst ? ` · Tax ${gst}% ₹${fmt(sub * gst / 100, 2)}` : ''} · Total ₹${fmt(total, 2)}</strong></p>
<p style="color:#555;font-size:13px">${esc(String(options.terms))}</p></body></html>`;
		return {
			artifacts: [{ name: `quotation-${String(options.quoteNo).replace(/[^a-z0-9-]+/gi, '')}.html`, blob: new Blob([html], { type: 'text/html' }), kind: 'file', note: 'Print → Save as PDF' }],
			stats: [{ label: 'Items', value: String(items.length) }, { label: 'Subtotal', value: `₹${fmt(sub, 2)}` }, { label: 'Total', value: `₹${fmt(total, 2)}` }, { label: 'Tax', value: `${gst}%` }]
		};
	}
});

export const purchaseOrder = q({
	slug: 'purchase-order-generator',
	name: 'Purchase Order (PO) Generator',
	cat: 'generator',
	tag: 'Printable purchase order with PO number, vendor, items, delivery terms.',
	input: { mode: 'text', label: 'Items — one per line: item, qty, unit price', placeholder: 'A4 paper ream, 20, 280\nInk cartridge, 4, 1800' },
	options: [
		{ id: 'buyer', label: 'Buyer (your company)', type: 'text', default: 'Poke Labs Pvt Ltd' },
		{ id: 'vendor', label: 'Vendor', type: 'text', default: 'Sharma Stationers' },
		{ id: 'po', label: 'PO number', type: 'text', default: 'PO-2026-001' },
		{ id: 'deliver', label: 'Delivery by', type: 'text', default: '' },
		{ id: 'terms', label: 'Payment terms', type: 'text', default: 'Net 30 days' },
		{ id: 'gst', label: 'GST %', type: 'number', default: 18, min: 0, max: 40 }
	],
	keywords: ['purchase order generator', 'po format', 'po generator'],
	related: ['invoice-generator', 'quotation-generator', 'receipt-generator', 'rent-receipt-generator'],
	run: async ({ text, options }) => {
		const items = text.split(/\n+/).map((l) => l.split(/[,\t;]/).map((s) => s.trim())).filter((p) => p[0]).map((p) => ({ desc: p[0], qty: Number(p[1]) || 1, rate: Number((p[2] || '0').replace(/[₹$,]/g, '')) || 0 }));
		if (!items.length) throw new Error('Add items like: A4 paper ream, 20, 280');
		const sub = items.reduce((s, i) => s + i.qty * i.rate, 0);
		const gst = num(options.gst, 'gst', 0);
		const total = sub * (1 + gst / 100);
		const html = `<!doctype html><html><head><meta charset="utf-8"><title>Purchase Order</title><style>@page{margin:18mm}body{font-family:Arial,sans-serif;padding:30px;max-width:800px;margin:auto;color:#111}table{width:100%;border-collapse:collapse}th,td{padding:8px 6px;border-bottom:1px solid #ddd;text-align:left}.r{text-align:right}</style></head><body>
<h1 style="margin:0;font-size:26px">PURCHASE ORDER</h1><p style="color:#555">${esc(String(options.po))}</p>
<p><strong>Buyer:</strong> ${esc(String(options.buyer))}<br><strong>Vendor:</strong> ${esc(String(options.vendor))}${options.deliver ? `<br><strong>Deliver by:</strong> ${esc(String(options.deliver))}` : ''}<br><strong>Terms:</strong> ${esc(String(options.terms))}</p>
<table><thead><tr><th>#</th><th>Item</th><th class="r">Qty</th><th class="r">Unit price</th><th class="r">Amount</th></tr></thead><tbody>
${items.map((i, n) => `<tr><td>${n + 1}</td><td>${esc(i.desc)}</td><td class="r">${i.qty}</td><td class="r">₹${fmt(i.rate, 2)}</td><td class="r">₹${fmt(i.qty * i.rate, 2)}</td></tr>`).join('')}
</tbody></table>
<p style="text-align:right;font-size:16px"><strong>Total ₹${fmt(total, 2)}${gst ? ` (incl. ${gst}% GST)` : ''}</strong></p>
<p style="margin-top:40px">Authorised signatory: ____________</p></body></html>`;
		return {
			artifacts: [{ name: `po-${String(options.po).replace(/[^a-z0-9-]+/gi, '')}.html`, blob: new Blob([html], { type: 'text/html' }), kind: 'file' }],
			stats: [{ label: 'Items', value: String(items.length) }, { label: 'Total', value: `₹${fmt(total, 2)}` }, { label: 'PO', value: String(options.po) }, { label: 'GST', value: `${gst}%` }]
		};
	}
});

export const vcfGen = q({
	slug: 'vcf-contact-generator',
	name: 'vCard (.vcf) Contact File Generator',
	cat: 'generator',
	tag: 'Build a contacts .vcf file to import into any phone — up to hundreds of contacts.',
	input: { mode: 'text', label: 'Contacts — one per line: name, phone, email', placeholder: 'Asha Sharma, 9876543210, asha@example.com\nRavi Patel, 9123456780, ravi@example.com' },
	keywords: ['vcf generator', 'vcard file', 'contacts file generator'],
	related: ['vcard-qr-code-generator', 'email-signature-generator', 'csv-to-vcf-converter', 'fake-name-generator'],
	run: async ({ text }) => {
		const rows = text.split(/\n+/).map((l) => l.split(/[,\t;]/).map((s) => s.trim())).filter((p) => p[0]).map((p) => ({ name: p[0], phone: p[1] || '', email: p[2] || '' }));
		if (!rows.length) throw new Error('Add lines like: Asha Sharma, 9876543210, asha@example.com');
		const vcf = rows.map((r, i) => { const parts = r.name.split(/\s+/); const last = parts.length > 1 ? parts.pop() : ''; return `BEGIN:VCARD\nVERSION:3.0\nN:${last};${parts.join(' ')};;;\nFN:${r.name}\n${r.phone ? `TEL;TYPE=CELL:${r.phone}\n` : ''}${r.email ? `EMAIL:${r.email}\n` : ''}UID:poke-${i + 1}-${Date.now()}\nEND:VCARD`; }).join('\n');
		return {
			artifacts: [{ name: 'contacts.vcf', blob: new Blob([vcf], { type: 'text/vcard' }), kind: 'file', note: `${rows.length} contacts` }],
			text: vcf,
			stats: [{ label: 'Contacts', value: String(rows.length) }, { label: 'Format', value: 'vCard 3.0' }, { label: 'With phone', value: String(rows.filter((r) => r.phone).length) }, { label: 'With email', value: String(rows.filter((r) => r.email).length) }]
		};
	}
});

export const csvToVcf = q({
	slug: 'csv-to-vcf-converter',
	name: 'CSV / Excel to vCard (.vcf) Converter',
	cat: 'generator',
	tag: 'Turn a spreadsheet of contacts into a phone-importable vCard file.',
	input: { accept: '.csv,.xlsx,.xls,text/csv', label: 'Drop a CSV or Excel file with contact columns' },
	keywords: ['csv to vcf', 'excel to vcard', 'contacts converter'],
	related: ['vcf-contact-generator', 'csv-to-json', 'xlsx-to-csv', 'vcard-qr-code-generator'],
	run: async ({ files }) => {
		const f = files[0];
		const { parseCsv } = await import('../data/index');
		let headers: string[], rows: string[][];
		if (/\.xlsx?$/i.test(f.name)) {
			const XLSX = await import('xlsx');
			const wb = XLSX.read(await f.arrayBuffer(), { type: 'array' });
			const aoa = XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]], { header: 1, raw: false }) as any[][];
			headers = (aoa[0] ?? []).map((h) => String(h));
			rows = aoa.slice(1).map((r) => r.map((c: any) => String(c ?? '')));
		} else {
			const parsed = parseCsv(await f.text());
			headers = parsed.headers; rows = parsed.rows;
		}
		const find = (...names: string[]) => headers.findIndex((h) => names.some((n) => h.toLowerCase().includes(n)));
		const iName = find('name', 'full', 'contact', 'first');
		const iFirst = find('first');
		const iLast = find('last', 'surname');
		const iPhone = find('phone', 'mobile', 'tel', 'number');
		const iEmail = find('email', 'mail');
		if (iName < 0 && iFirst < 0) throw new Error('No name column found. Include a column named Name or First/Last.');
		const out = rows.filter((r) => r.some((c) => c)).map((r, n) => {
			const name = iName >= 0 ? r[iName] : `${r[iFirst] ?? ''} ${iLast >= 0 ? r[iLast] ?? '' : ''}`.trim();
			const phone = iPhone >= 0 ? r[iPhone] : '';
			const email = iEmail >= 0 ? r[iEmail] : '';
			return `BEGIN:VCARD\nVERSION:3.0\nFN:${name}\nN:${iLast >= 0 ? r[iLast] ?? '' : name.split(' ').slice(1).join(' ')};${iFirst >= 0 ? r[iFirst] ?? '' : name.split(' ')[0]};;;\n${phone ? `TEL;TYPE=CELL:${phone}\n` : ''}${email ? `EMAIL:${email}\n` : ''}UID:poke-csv-${n + 1}-${Date.now()}\nEND:VCARD`;
		}).join('\n');
		return {
			artifacts: [{ name: 'contacts.vcf', blob: new Blob([out], { type: 'text/vcard' }), kind: 'file', note: `${rows.length} rows` }],
			stats: [{ label: 'Contacts', value: String(rows.length) }, { label: 'Name column', value: iName >= 0 ? headers[iName] : `${headers[iFirst]} ${iLast >= 0 ? headers[iLast] : ''}` }, { label: 'Phone column', value: iPhone >= 0 ? headers[iPhone] : '—' }, { label: 'Email column', value: iEmail >= 0 ? headers[iEmail] : '—' }]
		};
	}
});

export const colorScheme = q({
	slug: 'color-scheme-generator',
	name: 'Color Scheme Generator (Palettes from a Base)',
	cat: 'generator',
	tag: 'Complementary, analogous, triadic, split and monochromatic palettes with HEX codes.',
	input: { mode: 'text', label: 'Base colour (HEX)', placeholder: '#8b70f0' },
	options: [
		{ id: 'scheme', label: 'Harmony', type: 'select', default: 'analogous', options: [{ value: 'complementary', label: 'Complementary' }, { value: 'analogous', label: 'Analogous' }, { value: 'triadic', label: 'Triadic' }, { value: 'split', label: 'Split-complementary' }, { value: 'mono', label: 'Monochromatic (5 steps)' }, { value: 'tetradic', label: 'Tetradic' }] }
	],
	keywords: ['color scheme generator', 'color palette generator', 'complementary colors', 'hex palette'],
	related: ['color-palette', 'hex-to-rgb-converter', 'css-gradient', 'contrast-checker'],
	run: async ({ text, options }) => {
		const m = text.trim().match(/^#?([0-9a-f]{6}|[0-9a-f]{3})$/i);
		if (!m) throw new Error('Enter a base colour like #8b70f0.');
		const h = m[1].length === 3 ? m[1].split('').map((c) => c + c).join('') : m[1];
		const r = parseInt(h.slice(0, 2), 16) / 255, g = parseInt(h.slice(2, 4), 16) / 255, b = parseInt(h.slice(4, 6), 16) / 255;
		const mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn, l = (mx + mn) / 2;
		const s = d === 0 ? 0 : d / (1 - Math.abs(2 * l - 1));
		let hh = 0;
		if (d !== 0) { hh = mx === r ? ((g - b) / d + (g < b ? 6 : 0)) : mx === g ? (b - r) / d + 2 : (r - g) / d + 4; hh *= 60; }
		const toHex = (h2: number, s2: number, l2: number) => {
			const c = (1 - Math.abs(2 * l2 - 1)) * s2;
			const x = c * (1 - Math.abs(((h2 / 60) % 2) - 1));
			const m2 = l2 - c / 2;
			const [r2, g2, b2] = h2 < 60 ? [c, x, 0] : h2 < 120 ? [x, c, 0] : h2 < 180 ? [0, c, x] : h2 < 240 ? [0, x, c] : h2 < 300 ? [x, 0, c] : [c, 0, x];
			return '#' + [r2 + m2, g2 + m2, b2 + m2].map((v) => Math.round(v * 255).toString(16).padStart(2, '0')).join('').toUpperCase();
		};
		const rot = (deg: number) => (hh + deg + 360) % 360;
		const schemes: Record<string, string[]> = {
			complementary: [toHex(hh, s, l), toHex(rot(180), s, l), toHex(hh, s, Math.min(1, l + 0.18)), toHex(rot(180), s, Math.max(0, l - 0.18)), toHex(hh, Math.max(0, s - 0.3), Math.min(1, l + 0.1))],
			analogous: [toHex(rot(-30), s, l), toHex(hh, s, l), toHex(rot(30), s, l), toHex(rot(-15), s, Math.min(1, l + 0.15)), toHex(rot(15), s, Math.max(0, l - 0.15))],
			triadic: [toHex(hh, s, l), toHex(rot(120), s, l), toHex(rot(240), s, l), toHex(hh, s, Math.min(1, l + 0.2)), toHex(hh, s, Math.max(0.05, l - 0.2))],
			split: [toHex(hh, s, l), toHex(rot(150), s, l), toHex(rot(210), s, l), toHex(hh, s, Math.min(1, l + 0.2)), toHex(rot(150), s, Math.max(0.05, l - 0.2))],
			mono: [0.08, 0.22, 0.38, 0.55, 0.75].map((l2) => toHex(hh, s, l2)),
			tetradic: [toHex(hh, s, l), toHex(rot(90), s, l), toHex(rot(180), s, l), toHex(rot(270), s, l), toHex(hh, s, Math.min(1, l + 0.2))]
		};
		const pal = schemes[String(options.scheme)] ?? schemes.analogous;
		const cssVars = pal.map((c, i) => `  --color-${i + 1}: ${c};`).join('\n');
		const sw = pal.map((c) => `<div style="flex:1;min-width:70px"><div style="height:70px;border-radius:12px;background:${c};border:1px solid var(--border)"></div><div style="font-family:var(--font-mono);font-size:11px;text-align:center;margin-top:4px">${c}</div></div>`).join('');
		return {
			text: `${String(options.scheme)} palette from #${h.toUpperCase()}\n\n${pal.join('\n')}\n\nCSS variables:\n:root {\n${cssVars}\n}`,
			html: `<div style="display:flex;gap:8px;flex-wrap:wrap">${sw}</div>`,
			stats: [{ label: 'Harmony', value: String(options.scheme) }, { label: 'Colours', value: String(pal.length) }, { label: 'Base', value: `#${h.toUpperCase()}` }, { label: 'Format', value: 'HEX + CSS vars' }]
		};
	}
});

export const gradientTextGen = q({
	slug: 'gradient-text-generator',
	name: 'Gradient Text CSS Generator',
	cat: 'generator',
	tag: 'Copy-paste CSS for text with a gradient fill and live preview.',
	input: { mode: 'text', label: 'Your text', placeholder: 'Gradient Text' },
	options: [
		{ id: 'c1', label: 'From colour', type: 'text', default: '#8b70f0' },
		{ id: 'c2', label: 'To colour', type: 'text', default: '#00cec9' },
		{ id: 'angle', label: 'Angle (deg)', type: 'range', default: 90, min: 0, max: 360, step: 5 },
		{ id: 'size', label: 'Font size (px)', type: 'number', default: 56, min: 12, max: 200 }
	],
	keywords: ['gradient text css', 'css gradient text', 'text gradient generator'],
	related: ['css-gradient', 'text-shadow-generator', 'color-scheme-generator', 'box-shadow-generator'],
	run: async ({ text, options }) => {
		const t = text.trim() || 'Gradient Text';
		const c1 = String(options.c1 || '#8b70f0'), c2 = String(options.c2 || '#00cec9');
		const css = `.gradient-text {\n  background: linear-gradient(${options.angle}deg, ${c1}, ${c2});\n  -webkit-background-clip: text;\n  background-clip: text;\n  color: transparent;\n  -webkit-text-fill-color: transparent;\n}`;
		const html = `<div style="padding:18px;border-radius:14px;background:var(--surface);text-align:center;overflow:hidden"><div style="font-size:${Math.min(80, num(options.size, 'size', 56))}px;font-weight:800;letter-spacing:-.02em;background:linear-gradient(${options.angle}deg,${c1},${c2});-webkit-background-clip:text;background-clip:text;color:transparent;-webkit-text-fill-color:transparent;line-height:1.1">${esc(t)}</div></div>`;
		return { text: `<div class="gradient-text">${t}</div>\n\n${css}`, html, stats: [{ label: 'From', value: c1 }, { label: 'To', value: c2 }, { label: 'Angle', value: `${options.angle}°` }, { label: 'Font size', value: `${options.size}px` }] };
	}
});

export const textShadowGen = q({
	slug: 'text-shadow-generator',
	name: 'Text Shadow CSS Generator',
	cat: 'generator',
	tag: 'Design layered text shadows with offset, blur, colour and live preview CSS.',
	input: { mode: 'text', label: 'Preview text', placeholder: 'Your headline' },
	options: [
		{ id: 'x', label: 'Offset X (px)', type: 'range', default: 2, min: -20, max: 20, step: 1 },
		{ id: 'y', label: 'Offset Y (px)', type: 'range', default: 4, min: -20, max: 20, step: 1 },
		{ id: 'blur', label: 'Blur (px)', type: 'range', default: 8, min: 0, max: 40, step: 1 },
		{ id: 'color', label: 'Shadow colour (with alpha)', type: 'text', default: 'rgba(0, 0, 0, 0.35)' },
		{ id: 'layers', label: 'Stack layers for a 3D effect', type: 'select', default: '1', options: [{ value: '1', label: 'Single shadow' }, { value: '3', label: '3-layer retro' }, { value: '5', label: '5-layer 3D block' }] }
	],
	keywords: ['text shadow generator', 'css text shadow', 'text glow css'],
	related: ['gradient-text-generator', 'box-shadow-generator', 'css-gradient', 'text-stroke-generator'],
	run: async ({ text, options }) => {
		const t = text.trim() || 'Text Shadow';
		const x = num(options.x, 'x', 0), y = num(options.y, 'y', 0), b = num(options.blur, 'blur', 0);
		const col = String(options.color || 'rgba(0,0,0,0.35)');
		const n = num(options.layers, 'layers', 1);
		const shadows = Array.from({ length: n }, (_, i) => `${x * (i + 1)}px ${y * (i + 1)}px ${b}px ${col}`).join(', ');
		const html = `<div style="padding:20px;border-radius:14px;background:var(--surface);text-align:center"><div style="font-size:44px;font-weight:800;color:var(--text);text-shadow:${shadows}">${esc(t)}</div></div>`;
		return { text: `text-shadow: ${shadows};`, html, stats: [{ label: 'Shadows', value: String(n) }, { label: 'Offset', value: `${x}px, ${y}px` }, { label: 'Blur', value: `${b}px` }, { label: 'Colour', value: col.slice(0, 24) }] };
	}
});

export const textStrokeGen = q({
	slug: 'text-stroke-generator',
	name: 'Text Outline / Stroke CSS Generator',
	cat: 'generator',
	tag: 'Outlined headline text with -webkit-text-stroke or layered shadow fallback.',
	input: { mode: 'text', label: 'Preview text', placeholder: 'OUTLINE' },
	options: [
		{ id: 'width', label: 'Stroke width (px)', type: 'range', default: 2, min: 0.5, max: 8, step: 0.5 },
		{ id: 'stroke', label: 'Stroke colour', type: 'text', default: '#8b70f0' },
		{ id: 'fill', label: 'Fill colour', type: 'text', default: 'transparent' }
	],
	keywords: ['text stroke css', 'outline text css', 'text border generator'],
	related: ['text-shadow-generator', 'gradient-text-generator', 'box-shadow-generator', 'css-gradient'],
	run: async ({ text, options }) => {
		const t = text.trim() || 'OUTLINE';
		const w = num(options.width, 'width', 2);
		const stroke = String(options.stroke || '#8b70f0');
		const fill = String(options.fill || 'transparent');
		const css = `.outline-text {\n  -webkit-text-stroke: ${w}px ${stroke};\n  color: ${fill};\n  paint-order: stroke fill;\n}`;
		const html = `<div style="padding:20px;border-radius:14px;background:var(--surface);text-align:center"><div style="font-size:52px;font-weight:900;letter-spacing:.04em;-webkit-text-stroke:${w}px ${stroke};color:${fill}">${esc(t)}</div></div>`;
		return { text: css, html, stats: [{ label: 'Stroke', value: `${w}px` }, { label: 'Colour', value: stroke }, { label: 'Fill', value: fill }, { label: 'Prefix', value: '-webkit-text-stroke' }] };
	}
});

export const metaGen = q({
	slug: 'meta-tag-generator',
	name: 'Meta Tags Generator (SEO + Social)',
	cat: 'generator',
	tag: 'Full head block: title, description, canonical, Open Graph, Twitter cards, robots.',
	input: BARE,
	keywords: ['meta tag generator', 'seo meta tags', 'open graph generator'],
	related: ['meta-tag-preview', 'robots-txt-generator', 'sitemap-generator', 'og-image-generator'],
	options: [
		{ id: 'title', label: 'Page title (50–60 chars ideal)', type: 'text', default: 'Poke — Free file tools that never upload' },
		{ id: 'desc', label: 'Description (150–160 chars)', type: 'textarea', default: 'Convert, compress and edit files right in your browser. Free, no signup, nothing uploaded.' },
		{ id: 'url', label: 'Canonical URL', type: 'text', default: 'https://example.com/' },
		{ id: 'image', label: 'Social image URL (1200×630)', type: 'text', default: 'https://example.com/og.png' },
		{ id: 'site', label: 'Site name', type: 'text', default: 'Poke' },
		{ id: 'tw', label: 'Twitter/X handle', type: 'text', default: '@pokeapp' },
		{ id: 'robots', label: 'Robots', type: 'select', default: 'index,follow', options: [{ value: 'index,follow', label: 'index, follow' }, { value: 'noindex,nofollow', label: 'noindex, nofollow' }] }
	],
	run: async ({ options }) => {
		const t = esc(String(options.title)), d = esc(String(options.desc)), u = esc(String(options.url));
		const tags = [
			`<title>${t}</title>`,
			`<meta name="description" content="${d}" />`,
			`<link rel="canonical" href="${u}" />`,
			`<meta name="robots" content="${esc(String(options.robots))}" />`,
			'',
			'<!-- Open Graph -->',
			`<meta property="og:type" content="website" />`,
			`<meta property="og:title" content="${t}" />`,
			`<meta property="og:description" content="${d}" />`,
			`<meta property="og:url" content="${u}" />`,
			`<meta property="og:image" content="${esc(String(options.image))}" />`,
			`<meta property="og:site_name" content="${esc(String(options.site))}" />`,
			'',
			'<!-- Twitter -->',
			`<meta name="twitter:card" content="summary_large_image" />`,
			`<meta name="twitter:site" content="${esc(String(options.tw))}" />`,
			`<meta name="twitter:title" content="${t}" />`,
			`<meta name="twitter:description" content="${d}" />`,
			`<meta name="twitter:image" content="${esc(String(options.image))}" />`
		].join('\n');
		return {
			text: tags,
			stats: [{ label: 'Title length', value: `${String(options.title).length} chars` }, { label: 'Description', value: `${String(options.desc).length} chars` }, { label: 'Tags', value: '17' }, { label: 'Robots', value: String(options.robots) }]
		};
	}
});

export const robotsGen = q({
	slug: 'robots-txt-generator',
	name: 'robots.txt Generator',
	cat: 'generator',
	tag: 'Allow or block crawlers, add sitemaps and crawl-delay in valid robots.txt syntax.',
	input: BARE,
	keywords: ['robots.txt generator', 'robots txt', 'block ai crawlers robots'],
	related: ['sitemap-generator', 'meta-tag-generator', 'meta-tag-preview', 'link-shortener'],
	options: [
		{ id: 'mode', label: 'Preset', type: 'select', default: 'allow', options: [{ value: 'allow', label: 'Allow everything' }, { value: 'block-ai', label: 'Block AI crawlers (GPTBot, CCBot, …)' }, { value: 'block-all', label: 'Block all crawlers (staging)' }, { value: 'custom', label: 'Custom' }] },
		{ id: 'disallow', label: 'Disallow paths (one per line)', type: 'textarea', default: '/admin\n/private' },
		{ id: 'sitemap', label: 'Sitemap URL', type: 'text', default: 'https://example.com/sitemap.xml' }
	],
	run: async ({ options }) => {
		let out = '';
		if (options.mode === 'block-all') out = 'User-agent: *\nDisallow: /\n';
		else if (options.mode === 'block-ai') out = ['GPTBot', 'ChatGPT-User', 'CCBot', 'Google-Extended', 'anthropic-ai', 'ClaudeBot', 'Bytespider', 'PetalBot', 'Amazonbot', 'Applebot-Extended', 'meta-externalagent'].map((b) => `User-agent: ${b}\nDisallow: /\n`).join('\n') + '\nUser-agent: *\nAllow: /\n' + String(options.disallow || '').split(/\n+/).filter(Boolean).map((p) => `Disallow: ${p.trim()}\n`).join('');
		else {
			out = 'User-agent: *\n' + (options.mode === 'custom' ? String(options.disallow || '').split(/\n+/).filter(Boolean).map((p) => `Disallow: ${p.trim()}\n`).join('') : 'Allow: /\n');
		}
		if (options.sitemap) out += `\nSitemap: ${String(options.sitemap).trim()}\n`;
		out = `# robots.txt generated by Poke\n\n${out}`;
		return {
			artifacts: [{ name: 'robots.txt', blob: new Blob([out], { type: 'text/plain' }), kind: 'file' }],
			text: out,
			stats: [{ label: 'Preset', value: String(options.mode) }, { label: 'Lines', value: String(out.split('\n').length) }, { label: 'Sitemap', value: options.sitemap ? 'Included' : 'None' }, { label: 'AI blocked', value: options.mode === 'block-ai' ? 'Yes' : 'No' }]
		};
	}
});

export const sitemapGen = q({
	slug: 'sitemap-generator',
	name: 'XML Sitemap Generator',
	cat: 'generator',
	tag: 'Turn a list of URLs into a valid sitemap.xml with priority, changefreq and lastmod.',
	input: { mode: 'text', label: 'URLs — one per line', placeholder: 'https://example.com/\nhttps://example.com/about\nhttps://example.com/blog/post-1' },
	options: [
		{ id: 'freq', label: 'Change frequency', type: 'select', default: 'weekly', options: ['always', 'hourly', 'daily', 'weekly', 'monthly', 'yearly', 'never'].map((f) => ({ value: f, label: f })) },
		{ id: 'prio', label: 'Priority', type: 'select', default: '0.8', options: ['1.0', '0.9', '0.8', '0.6', '0.5', '0.3'].map((p) => ({ value: p, label: p })) },
		{ id: 'lastmod', label: 'Last modified (YYYY-MM-DD)', type: 'text', default: new Date().toISOString().slice(0, 10) }
	],
	keywords: ['sitemap generator', 'xml sitemap', 'seo sitemap'],
	related: ['robots-txt-generator', 'meta-tag-generator', 'slugify'],
	run: async ({ text, options }) => {
		const urls = text.split(/\s+/).map((s) => s.trim()).filter((s) => /^https?:\/\//i.test(s));
		if (!urls.length) throw new Error('Add at least one URL starting with http:// or https://');
		const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.map((u) => `  <url>\n    <loc>${esc(u)}</loc>\n    <lastmod>${esc(String(options.lastmod))}</lastmod>\n    <changefreq>${String(options.freq)}</changefreq>\n    <priority>${String(options.prio)}</priority>\n  </url>`).join('\n')}\n</urlset>\n`;
		return {
			artifacts: [{ name: 'sitemap.xml', blob: new Blob([xml], { type: 'application/xml' }), kind: 'file', note: `${urls.length} URLs` }],
			text: xml,
			stats: [{ label: 'URLs', value: String(urls.length) }, { label: 'Changefreq', value: String(options.freq) }, { label: 'Priority', value: String(options.prio) }, { label: 'Size', value: `${(xml.length / 1024).toFixed(1)} KB` }]
		};
	}
});

export const manifestGen = q({
	slug: 'web-manifest-generator',
	name: 'PWA Web Manifest Generator',
	cat: 'generator',
	tag: 'Generate manifest.json for your installable PWA — name, colours, icons, display.',
	input: BARE,
	keywords: ['web manifest generator', 'pwa manifest', 'manifest.json generator'],
	related: ['meta-tag-generator', 'favicon-generator', 'robots-txt-generator', 'sitemap-generator'],
	options: [
		{ id: 'name', label: 'App name', type: 'text', default: 'My App' },
		{ id: 'short', label: 'Short name (≤12 chars)', type: 'text', default: 'MyApp' },
		{ id: 'desc', label: 'Description', type: 'text', default: 'What the app does in one line.' },
		{ id: 'start', label: 'Start URL', type: 'text', default: '/' },
		{ id: 'theme', label: 'Theme colour', type: 'text', default: '#8b70f0' },
		{ id: 'bg', label: 'Background colour', type: 'text', default: '#ffffff' },
		{ id: 'display', label: 'Display mode', type: 'select', default: 'standalone', options: ['standalone', 'fullscreen', 'minimal-ui', 'browser'].map((d) => ({ value: d, label: d })) }
	],
	run: async ({ options }) => {
		const manifest = { name: String(options.name), short_name: String(options.short), description: String(options.desc), start_url: String(options.start), display: String(options.display), theme_color: String(options.theme), background_color: String(options.bg), icons: [{ src: '/icon-192.png', sizes: '192x192', type: 'image/png' }, { src: '/icon-512.png', sizes: '512x512', type: 'image/png' }, { src: '/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' }] };
		const json = JSON.stringify(manifest, null, 2);
		return {
			artifacts: [{ name: 'manifest.webmanifest', blob: new Blob([json], { type: 'application/manifest+json' }), kind: 'file' }],
			text: `${json}\n\nAdd to your HTML head:\n<link rel="manifest" href="/manifest.webmanifest" />\n<meta name="theme-color" content="${String(options.theme)}" />`,
			stats: [{ label: 'Name', value: String(options.name) }, { label: 'Display', value: String(options.display) }, { label: 'Theme', value: String(options.theme) }, { label: 'Icons', value: '3' }]
		};
	}
});

export const htaccessGen = q({
	slug: 'htaccess-generator',
	name: '.htaccess Redirect & Rules Generator',
	cat: 'generator',
	tag: 'HTTPS redirect, www canonical, custom error pages, gzip and cache headers.',
	input: BARE,
	keywords: ['htaccess generator', 'apache redirect', 'force https htaccess'],
	related: ['nginx-config-generator', 'meta-tag-generator', 'robots-txt-generator'],
	options: [
		{ id: 'https', label: 'Force HTTPS', type: 'checkbox', default: true },
		{ id: 'www', label: 'Canonical domain', type: 'select', default: 'nonwww', options: [{ value: 'nonwww', label: 'Force non-www (example.com)' }, { value: 'www', label: 'Force www (www.example.com)' }, { value: 'none', label: 'Leave as-is' }] },
		{ id: 'gzip', label: 'Enable gzip compression', type: 'checkbox', default: true },
		{ id: 'cache', label: 'Add cache headers (static assets)', type: 'checkbox', default: true },
		{ id: 'domain', label: 'Your domain', type: 'text', default: 'example.com' }
	],
	run: async ({ options }) => {
		const d = String(options.domain || 'example.com').replace(/^https?:\/\//, '').replace(/\/$/, '');
		const parts: string[] = ['# .htaccess generated by Poke', 'Options -Indexes', 'ErrorDocument 404 /404.html'];
		if (options.https) parts.push(`\n<IfModule mod_rewrite.c>\n  RewriteEngine On\n  RewriteCond %{HTTPS} !=on\n  RewriteRule ^ https://%{HTTP_HOST}%{REQUEST_URI} [L,R=301]`);
		if (options.www !== 'none') {
			const target = options.www === 'www' ? `www.${d}` : d;
			const pattern = options.www === 'www' ? `^${d.replace(/\./g, '\\.')}$` : `^www\\.${d.replace(/\./g, '\\.')}$`;
			if (options.https) parts.push(`  RewriteCond %{HTTP_HOST} ${pattern} [NC]\n  RewriteRule ^ https://${target}%{REQUEST_URI} [L,R=301]\n</IfModule>`);
			else parts.push(`\n<IfModule mod_rewrite.c>\n  RewriteEngine On\n  RewriteCond %{HTTP_HOST} ${pattern} [NC]\n  RewriteRule ^ https://${target}%{REQUEST_URI} [L,R=301]\n</IfModule>`);
		} else if (options.https) parts.push('</IfModule>');
		if (options.gzip) parts.push('\n<IfModule mod_deflate.c>\n  AddOutputFilterByType DEFLATE text/html text/css text/javascript application/javascript application/json image/svg+xml\n</IfModule>');
		if (options.cache) parts.push('\n<IfModule mod_expires.c>\n  ExpiresActive On\n  ExpiresByType image/jpeg "access plus 1 year"\n  ExpiresByType image/png "access plus 1 year"\n  ExpiresByType text/css "access plus 1 month"\n  ExpiresByType application/javascript "access plus 1 month"\n  ExpiresByType font/woff2 "access plus 1 year"\n</IfModule>');
		const out = parts.join('\n') + '\n';
		return {
			artifacts: [{ name: '.htaccess', blob: new Blob([out], { type: 'text/plain' }), kind: 'file' }],
			text: out,
			stats: [{ label: 'HTTPS redirect', value: options.https ? 'Yes' : 'No' }, { label: 'Canonical', value: String(options.www) }, { label: 'Gzip', value: options.gzip ? 'Yes' : 'No' }, { label: 'Line count', value: String(out.split('\n').length) }]
		};
	}
});

export const nginxGen = q({
	slug: 'nginx-config-generator',
	name: 'Nginx Server Block Generator',
	cat: 'generator',
	tag: 'A production-ready nginx site config with HTTPS, SPA fallback, gzip and caching.',
	input: BARE,
	keywords: ['nginx config generator', 'nginx server block', 'nginx spa config'],
	related: ['htaccess-generator', 'robots-txt-generator', 'meta-tag-generator', 'cors-tester'],
	options: [
		{ id: 'domain', label: 'Domain', type: 'text', default: 'example.com' },
		{ id: 'root', label: 'Web root', type: 'text', default: '/var/www/app' },
		{ id: 'mode', label: 'App type', type: 'select', default: 'spa', options: [{ value: 'spa', label: 'SPA (fallback to index.html)' }, { value: 'static', label: 'Static site' }, { value: 'proxy', label: 'Reverse proxy to Node' }] },
		{ id: 'port', label: 'Proxy port (for reverse proxy)', type: 'number', default: 3000, min: 1, max: 65535 },
		{ id: 'ssl', label: 'Include HTTPS block (certbot paths)', type: 'checkbox', default: true }
	],
	run: async ({ options }) => {
		const d = String(options.domain || 'example.com').replace(/^https?:\/\//, '').replace(/\/$/, '');
		const root = String(options.root || '/var/www/app');
		const mode = String(options.mode);
		const loc = mode === 'spa'
			? `    location / {\n        try_files $uri $uri/ /index.html;\n    }`
			: mode === 'proxy'
				? `    location / {\n        proxy_pass http://127.0.0.1:${num(options.port, 'port', 3000)};\n        proxy_http_version 1.1;\n        proxy_set_header Upgrade $http_upgrade;\n        proxy_set_header Connection "upgrade";\n        proxy_set_header Host $host;\n        proxy_set_header X-Real-IP $remote_addr;\n        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;\n        proxy_set_header X-Forwarded-Proto $scheme;\n    }`
				: `    location / {\n        try_files $uri $uri/ =404;\n    }`;
		const common = `    gzip on;\n    gzip_types text/css application/javascript application/json image/svg+xml;\n    gzip_min_length 1024;\n\n    location ~* \\.(js|css|png|jpg|jpeg|gif|svg|woff2?)$ {\n        expires 30d;\n        add_header Cache-Control "public, immutable";\n    }\n\n${loc}`;
		const http = `server {\n    listen 80;\n    listen [::]:80;\n    server_name ${d};\n${options.ssl ? `    return 301 https://$host$request_uri;\n}` : `    root ${root};\n    index index.html;\n\n${common}\n}`}`;
		const ssl = options.ssl ? `\n\nserver {\n    listen 443 ssl http2;\n    listen [::]:443 ssl http2;\n    server_name ${d};\n\n    ssl_certificate /etc/letsencrypt/live/${d}/fullchain.pem;\n    ssl_certificate_key /etc/letsencrypt/live/${d}/privkey.pem;\n\n    root ${root};\n    index index.html;\n\n${common}\n}` : '';
		const out = http + ssl + '\n';
		return {
			artifacts: [{ name: `${d}.conf`, blob: new Blob([out], { type: 'text/plain' }), kind: 'file', note: 'Drop into /etc/nginx/sites-available/' }],
			text: out,
			stats: [{ label: 'Domain', value: d }, { label: 'Mode', value: mode }, { label: 'HTTPS', value: options.ssl ? 'Included' : 'HTTP only' }, { label: 'Lines', value: String(out.split('\n').length) }]
		};
	}
});

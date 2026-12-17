import { q, BARE, num, fmt, round, tableHtml } from '../../quick';

/* ---------------- Checksums ---------------- */

const CRC32_TABLE = (() => {
	const t = new Uint32Array(256);
	for (let i = 0; i < 256; i++) { let c = i; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[i] = c >>> 0; }
	return t;
})();
export function crc32(bytes: Uint8Array, init = 0xffffffff, xorout = 0xffffffff): number {
	let crc = init;
	for (let i = 0; i < bytes.length; i++) crc = CRC32_TABLE[(crc ^ bytes[i]) & 0xff] ^ (crc >>> 8);
	return (crc ^ xorout) >>> 0;
}
function adler32(bytes: Uint8Array): number {
	let a = 1, b = 0;
	for (let i = 0; i < bytes.length; i++) { a = (a + bytes[i]) % 65521; b = (b + a) % 65521; }
	return ((b << 16) | a) >>> 0;
}
function crc16(bytes: Uint8Array, poly: number, init: number, refin: boolean): number {
	let crc = init;
	for (let i = 0; i < bytes.length; i++) {
		let byte = bytes[i];
		if (refin) byte = ((byte & 0x0f) << 4) | (byte >> 4), byte = ((byte & 0x33) << 2) | ((byte & 0xcc) >> 2), byte = ((byte & 0x55) << 1) | ((byte & 0xaa) >> 1);
		crc ^= byte << 8;
		for (let k = 0; k < 8; k++) crc = crc & 0x8000 ? ((crc << 1) ^ poly) & 0xffff : (crc << 1) & 0xffff;
	}
	if (refin) { let r = 0; for (let i = 0; i < 16; i++) if (crc & (1 << i)) r |= 1 << (15 - i); crc = r; }
	return crc & 0xffff;
}

const hex32 = (n: number) => '0x' + n.toString(16).toUpperCase().padStart(8, '0');
const hex16 = (n: number) => '0x' + n.toString(16).toUpperCase().padStart(4, '0');

export const crc32Calc = q({
	slug: 'crc32-calculator',
	name: 'CRC32 Checksum Calculator',
	cat: 'converter',
	tag: 'Compute CRC32 for text or any file — hex, signed and unsigned forms.',
	input: { mode: 'text', optional: true, label: 'Text to checksum (or drop a file)', placeholder: 'hello world' },
	keywords: ['crc32 calculator', 'crc32 checksum', 'checksum generator'],
	related: ['crc16-calculator', 'adler32-calculator', 'hash-text', 'hash-files'],
	run: async ({ text, files, buffer }) => {
		const data = files[0] && files[0].size ? new Uint8Array(buffer) : new TextEncoder().encode(text || '');
		if (!data.length) throw new Error('Type some text or drop a file.');
		const c = crc32(data);
		return {
			text: `CRC32: ${hex32(c)}\nDecimal: ${c}\nSigned: ${c | 0}\nBase64: ${btoa(String.fromCharCode((c >>> 24) & 255, (c >>> 16) & 255, (c >>> 8) & 255, c & 255))}\nBytes hashed: ${data.length}`,
			stats: [{ label: 'CRC32 hex', value: hex32(c) }, { label: 'Decimal', value: String(c) }, { label: 'Bytes', value: String(data.length) }, { label: 'Polynomial', value: '0xEDB88320' }]
		};
	}
});

export const crc16Calc = q({
	slug: 'crc16-calculator',
	name: 'CRC16 Checksum Calculator',
	cat: 'converter',
	tag: 'CRC-16 variants: CCITT-FALSE, XMODEM, KERMIT and Modbus (ARC).',
	input: { mode: 'text', optional: true, label: 'Text to checksum (or drop a file)', placeholder: 'hello' },
	options: [{ id: 'variant', label: 'Variant', type: 'select', default: 'ccitt', options: [
		{ value: 'ccitt', label: 'CRC-16/CCITT-FALSE (poly 0x1021, init 0xFFFF)' },
		{ value: 'xmodem', label: 'CRC-16/XMODEM (poly 0x1021, init 0x0000)' },
		{ value: 'kermit', label: 'CRC-16/KERMIT (reflected, init 0x0000)' },
		{ value: 'modbus', label: 'CRC-16/MODBUS (reflected, init 0xFFFF)' },
		{ value: 'arc', label: 'CRC-16/ARC (reflected, init 0x0000)' }
	] }],
	keywords: ['crc16 calculator', 'crc16 ccitt', 'modbus crc16'],
	related: ['crc32-calculator', 'adler32-calculator', 'hash-text', 'checksum-verify'],
	run: async ({ text, files, buffer, options }) => {
		const data = files[0] && files[0].size ? new Uint8Array(buffer) : new TextEncoder().encode(text || '');
		if (!data.length) throw new Error('Type some text or drop a file.');
		const v = String(options.variant);
		const cfg: Record<string, [number, number, boolean]> = { ccitt: [0x1021, 0xffff, false], xmodem: [0x1021, 0, false], kermit: [0x1021, 0, true], modbus: [0xa001, 0xffff, true], arc: [0xa001, 0, true] };
		const [poly, init, refin] = cfg[v] ?? cfg.ccitt;
		let c: number;
		if (v === 'kermit') {
			// reflected algorithm for KERMIT uses poly 0x8408
			let crc = init; for (let i = 0; i < data.length; i++) { crc ^= data[i]; for (let k = 0; k < 8; k++) crc = crc & 1 ? (crc >>> 1) ^ 0x8408 : crc >>> 1; } c = crc & 0xffff;
		} else if (v === 'modbus' || v === 'arc') {
			let crc = init; for (let i = 0; i < data.length; i++) { crc ^= data[i]; for (let k = 0; k < 8; k++) crc = crc & 1 ? (crc >>> 1) ^ 0xa001 : crc >>> 1; } c = crc & 0xffff;
		} else c = crc16(data, poly, init, refin);
		return {
			text: `${v.toUpperCase()} CRC16: ${hex16(c)} (${c})\nLow byte first (little-endian wire order): ${(c & 0xff).toString(16).toUpperCase().padStart(2, '0')} ${(c >>> 8).toString(16).toUpperCase().padStart(2, '0')}\nBytes hashed: ${data.length}`,
			stats: [{ label: 'CRC16', value: hex16(c) }, { label: 'Decimal', value: String(c) }, { label: 'Variant', value: v.toUpperCase() }, { label: 'Bytes', value: String(data.length) }]
		};
	}
});

export const adler32Calc = q({
	slug: 'adler32-calculator',
	name: 'Adler-32 Checksum Calculator',
	cat: 'converter',
	tag: 'Fast Adler-32 checksum used by zlib — for text or files.',
	input: { mode: 'text', optional: true, label: 'Text to checksum (or drop a file)', placeholder: 'hello world' },
	keywords: ['adler32', 'adler 32 checksum', 'zlib checksum'],
	related: ['crc32-calculator', 'crc16-calculator', 'hash-text', 'checksum-verify'],
	run: async ({ text, files, buffer }) => {
		const data = files[0] && files[0].size ? new Uint8Array(buffer) : new TextEncoder().encode(text || '');
		if (!data.length) throw new Error('Type some text or drop a file.');
		const a = adler32(data);
		return { text: `Adler-32: ${hex32(a)}\nDecimal: ${a}\nBytes: ${data.length}`, stats: [{ label: 'Adler-32', value: hex32(a) }, { label: 'Decimal', value: String(a) }, { label: 'Bytes', value: String(data.length) }, { label: 'Base', value: '65521' }] };
	}
});

/* ---------------- Units & measures ---------------- */

export const bytesConverter = q({
	slug: 'bytes-converter',
	name: 'Bytes Converter (KB, MB, GB, TB — Binary & Decimal)',
	cat: 'converter',
	tag: 'Convert any digital size between binary (KiB) and decimal (KB) units.',
	input: BARE,
	keywords: ['bytes converter', 'kb to mb', 'gb to tb', 'convert bytes'],
	options: [
		{ id: 'value', label: 'Value', type: 'number', default: 2.5 },
		{ id: 'from', label: 'From unit', type: 'select', default: 'GB', options: [
			{ value: 'B', label: 'Bytes (B)' }, { value: 'KB', label: 'Kilobytes (KB, 1000)' }, { value: 'KiB', label: 'Kibibytes (KiB, 1024)' }, { value: 'MB', label: 'Megabytes (MB, 1000²)' }, { value: 'MiB', label: 'Mebibytes (MiB, 1024²)' }, { value: 'GB', label: 'Gigabytes (GB, 1000³)' }, { value: 'GiB', label: 'Gibibytes (GiB, 1024³)' }, { value: 'TB', label: 'Terabytes (TB, 1000⁴)' }, { value: 'TiB', label: 'Tebibytes (TiB, 1024⁴)' }, { value: 'PB', label: 'Petabytes (PB, 1000⁵)' }
		] }
	],
	related: ['file-size-calculator', 'unit-converter', 'data-transfer-time-calculator', 'px-to-inches-converter'],
	run: async ({ options }) => {
		const factors: Record<string, number> = { B: 1, KB: 1e3, KiB: 1024, MB: 1e6, MiB: 1024 ** 2, GB: 1e9, GiB: 1024 ** 3, TB: 1e12, TiB: 1024 ** 4, PB: 1e15 };
		const v = num(options.value, 'value');
		const bytes = v * (factors[String(options.from)] ?? 1);
		const rows: [string, string][] = Object.entries(factors).map(([u, f]) => [u, fmt(bytes / f, 6).replace(/\.?0+$/, '')]);
		return {
			text: `${fmt(v, 4)} ${options.from} = ${fmt(bytes, 0)} bytes\n\n${rows.map(([u, x]) => `${u.padEnd(4)} ${x}`).join('\n')}\n\nNote: KB/MB/GB are decimal (1000-based, used on drive labels and networks); KiB/MiB/GiB are binary (1024-based, used by Windows). That's why a "1 TB" drive shows as 931 GB.`,
			html: tableHtml(['Unit', 'Value'], rows),
			stats: [{ label: 'Bytes', value: fmt(bytes, 0) }, { label: 'MB (decimal)', value: fmt(bytes / 1e6, 3) }, { label: 'MiB (binary)', value: fmt(bytes / 1024 ** 2, 3) }, { label: 'GB', value: fmt(bytes / 1e9, 5) }]
		};
	}
});

export const dataTransferTime = q({
	slug: 'data-transfer-time-calculator',
	name: 'Download / Upload Time Calculator',
	cat: 'converter',
	tag: 'How long a file takes at a given speed — or what speed you need for a deadline.',
	input: BARE,
	keywords: ['download time calculator', 'upload time', 'transfer time'],
	options: [
		{ id: 'size', label: 'File size', type: 'number', default: 5, min: 0 },
		{ id: 'unit', label: 'Size unit', type: 'select', default: 'GB', options: [{ value: 'MB', label: 'MB' }, { value: 'GB', label: 'GB' }, { value: 'TB', label: 'TB' }] },
		{ id: 'speed', label: 'Connection speed', type: 'number', default: 100, min: 0.01 },
		{ id: 'speedUnit', label: 'Speed unit', type: 'select', default: 'Mbps', options: [{ value: 'Mbps', label: 'Mbps (megabits/s — ISP style)' }, { value: 'MBps', label: 'MB/s (megabytes/s)' }] }
	],
	related: ['bytes-converter', 'file-size-calculator', 'unit-converter', 'video-compress'],
	run: async ({ options }) => {
		const size = num(options.size, 'file size');
		const bytes = size * (options.unit === 'TB' ? 1e12 : options.unit === 'GB' ? 1e9 : 1e6);
		const mbps = String(options.speedUnit) === 'MBps' ? num(options.speed, 'speed') * 8 : num(options.speed, 'speed');
		const secs = (bytes * 8) / (mbps * 1e6);
		const h = Math.floor(secs / 3600), m = Math.floor((secs % 3600) / 60), s = Math.round(secs % 60);
		return {
			text: `${size} ${options.unit} at ${options.speed} ${options.speedUnit} (${round(mbps, 1)} Mbps)\n\nTransfer time: ${h ? h + ' h ' : ''}${m} min ${s} s\nThat's ${round(bytes / secs / 1e6, 2)} MB/s of effective data\n\nEfficiency note: real-world Wi-Fi/TCP overhead typically adds 10–20%.`,
			stats: [{ label: 'Time', value: `${h ? h + 'h ' : ''}${m}m ${s}s` }, { label: 'Bitrate', value: `${round(mbps, 1)} Mbps` }, { label: 'Size', value: `${size} ${options.unit}` }, { label: 'MB/s', value: `${round(bytes / secs / 1e6, 2)}` }]
		};
	}
});

export const numberToWords = q({
	slug: 'number-to-words',
	name: 'Number to Words Converter (Indian & International)',
	cat: 'converter',
	tag: 'Convert any number to words — lakh/crore (Indian) or million/billion format.',
	input: { mode: 'text', label: 'Enter a number', placeholder: '1234567' },
	options: [{ id: 'system', label: 'System', type: 'select', default: 'indian', options: [{ value: 'indian', label: 'Indian — lakh, crore' }, { value: 'intl', label: 'International — million, billion' }] }],
	keywords: ['number to words', 'amount in words', 'number to words converter'],
	related: ['currency-in-words', 'roman-numerals', 'number-base'],
	run: async ({ text, options }) => {
		const raw = text.trim().replace(/[, ]/g, '');
		if (!/^-?\d+(\.\d+)?$/.test(raw)) throw new Error('Enter a plain number like 1234567 or 1234.50');
		const [intPart, decPart] = raw.replace('-', '').split('.');
		if (intPart.length > 15) throw new Error('Number too large (max 15 digits).');
		const ones = ['', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen'];
		const tens = ['', '', 'twenty', 'thirty', 'forty', 'fifty', 'sixty', 'seventy', 'eighty', 'ninety'];
		const two = (n: number): string => n < 20 ? ones[n] : tens[Math.floor(n / 10)] + (n % 10 ? '-' + ones[n % 10] : '');
		const three = (n: number): string => n >= 100 ? `${ones[Math.floor(n / 100)]} hundred${n % 100 ? ' ' + two(n % 100) : ''}` : two(n);
		const indian = (n: string): string => {
			let s = n.replace(/^0+/, '') || '0';
			if (s === '0') return 'zero';
			const last3 = Number(s.slice(-3));
			let rest = s.slice(0, -3);
			const parts: string[] = [];
			if (last3) parts.unshift(three(last3));
			const groups: [number, string][] = [[2, 'thousand'], [2, 'lakh'], [2, 'crore']];
			for (const [len, name] of groups) {
				if (!rest) break;
				const g = Number(rest.slice(-len));
				rest = rest.slice(0, -len);
				if (g) parts.unshift(`${two(g)} ${name}`);
			}
			if (rest) parts.unshift(`${indian(rest)} crore`); // > 99 crore
			return parts.join(' ');
		};
		const intl = (n: string): string => {
			let s = n.replace(/^0+/, '') || '0';
			if (s === '0') return 'zero';
			const groups: string[] = [];
			const names = ['', 'thousand', 'million', 'billion', 'trillion'];
			let i = 0;
			while (s.length) { const g = Number(s.slice(-3)); s = s.slice(0, -3); if (g) groups.unshift(`${three(g)}${names[i] ? ' ' + names[i] : ''}`); i++; }
			return groups.join(' ');
		};
		const word = String(options.system) === 'intl' ? intl(intPart) : indian(intPart);
		let out = word;
		if (decPart) {
			const d = Number(decPart.slice(0, 2).padEnd(2, '0'));
			out += ` point ${ones[Number(decPart[0])] ?? ''}${decPart[1] ? ' ' + (ones[Number(decPart[1])] ?? '') : ''} (${d}/100)`;
		}
		out = out.charAt(0).toUpperCase() + out.slice(1);
		if (raw.startsWith('-')) out = 'minus ' + out.charAt(0).toLowerCase() + out.slice(1);
		return { text: out, stats: [{ label: 'System', value: String(options.system) }, { label: 'Digits', value: String(intPart.length) }, { label: 'Words', value: String(out.split(/\s+/).length) }, { label: 'Value', value: fmt(Number(raw), 2) }] };
	}
});

export const currencyInWords = q({
	slug: 'currency-in-words',
	name: 'Currency Amount in Words (Cheque / Invoice)',
	cat: 'converter',
	tag: 'Rupees / Dollars / Euros in words with paise/cents — ready for cheques and invoices.',
	input: { mode: 'text', label: 'Amount', placeholder: '25500.75' },
	options: [{ id: 'currency', label: 'Currency', type: 'select', default: 'INR', options: [
		{ value: 'INR', label: 'INR — Rupees & Paise' }, { value: 'USD', label: 'USD — Dollars & Cents' }, { value: 'EUR', label: 'EUR — Euros & Cents' }, { value: 'GBP', label: 'GBP — Pounds & Pence' }, { value: 'AED', label: 'AED — Dirhams & Fils' }
	] }],
	keywords: ['amount in words', 'rupees in words', 'cheque amount in words', 'convert amount to words'],
	related: ['number-to-words', 'invoice-generator', 'rent-receipt-generator', 'gst-calculator'],
	run: async ({ text, options }) => {
		const raw = text.trim().replace(/[₹$€£,]|rs\.?|inr/gi, '').trim();
		if (!/^\d+(\.\d{1,2})?$/.test(raw)) throw new Error('Enter an amount like 25500 or 25500.75');
		const [ip, dp] = raw.split('.');
		const dec = Number((dp ?? '').padEnd(2, '0').slice(0, 2));
		const ones = ['', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen'];
		const tens = ['', '', 'twenty', 'thirty', 'forty', 'fifty', 'sixty', 'seventy', 'eighty', 'ninety'];
		const two = (n: number): string => n < 20 ? ones[n] : tens[Math.floor(n / 10)] + (n % 10 ? ' ' + ones[n % 10] : '');
		const three = (n: number): string => n >= 100 ? `${ones[Math.floor(n / 100)]} hundred${n % 100 ? ' ' + two(n % 100) : ''}` : two(n);
		const indian = (n: string): string => {
			let s = n.replace(/^0+/, '') || '0';
			const last3 = Number(s.slice(-3));
			let rest = s.slice(0, -3);
			const parts: string[] = [];
			if (last3) parts.unshift(three(last3));
			for (const [len, name] of [[2, 'thousand'], [2, 'lakh'], [2, 'crore']] as [number, string][]) {
				if (!rest) break;
				const g = Number(rest.slice(-len));
				rest = rest.slice(0, -len);
				if (g) parts.unshift(`${two(g)} ${name}`);
			}
			if (rest) parts.unshift(`${indian(rest)} crore`);
			return parts.join(' ') || 'zero';
		};
		const cur = ({ INR: ['Rupees', 'Paise', 'Only'], USD: ['Dollars', 'Cents', 'Only'], EUR: ['Euros', 'Cents', 'Only'], GBP: ['Pounds', 'Pence', 'Only'], AED: ['Dirhams', 'Fils', 'Only'] } as Record<string, string[]>)[String(options.currency)] ?? ['Rupees', 'Paise', 'Only'];
		let words = `${cur[0]} ${indian(ip)}`;
		if (dec) words += ` and ${cur[1]} ${two(dec)}`;
		words += ` ${cur[2]}`;
		const out = words.charAt(0).toUpperCase() + words.slice(1);
		return { text: out, stats: [{ label: 'Amount', value: `${cur[0].slice(0, 3).toUpperCase()} ${fmt(Number(raw), 2)}` }, { label: 'Currency', value: String(options.currency) }, { label: 'Words', value: String(out.split(/\s+/).length) }, { label: 'Decimals', value: dec ? `${cur[1]} ${dec}` : 'None' }] };
	}
});

export const temperatureConverter = q({
	slug: 'temperature-converter',
	name: 'Temperature Converter (C, F, K, R)',
	cat: 'converter',
	tag: 'Celsius, Fahrenheit, Kelvin and Rankine in one shot — plus fever-check bands.',
	input: BARE,
	keywords: ['temperature converter', 'celsius to fahrenheit', 'fahrenheit to celsius', 'kelvin converter'],
	options: [
		{ id: 'value', label: 'Temperature', type: 'number', default: 37 },
		{ id: 'from', label: 'Unit', type: 'select', default: 'C', options: [{ value: 'C', label: 'Celsius (°C)' }, { value: 'F', label: 'Fahrenheit (°F)' }, { value: 'K', label: 'Kelvin (K)' }, { value: 'R', label: 'Rankine (°R)' }] }
	],
	related: ['unit-converter', 'oven-temperature-converter', 'bytes-converter', 'cooking-measurement-converter'],
	run: async ({ options }) => {
		const v = num(options.value, 'temperature');
		const c = options.from === 'F' ? (v - 32) * 5 / 9 : options.from === 'K' ? v - 273.15 : options.from === 'R' ? (v - 491.67) * 5 / 9 : v;
		const f = c * 9 / 5 + 32, k = c + 273.15, r = c * 9 / 5 + 491.67;
		const feel = c >= 40 ? 'Dangerously hot' : c >= 35 ? 'Very hot' : c >= 28 ? 'Hot' : c >= 20 ? 'Warm / comfortable' : c >= 10 ? 'Cool' : c >= 0 ? 'Cold' : c >= -10 ? 'Freezing' : 'Extreme cold';
		const fever = c >= 39 ? 'High fever' : c >= 38 ? 'Fever' : c >= 37.5 ? 'Low-grade fever' : c >= 36 ? 'Normal body temp' : 'Below normal';
		return {
			text: `${fmt(v, 2)} ${options.from} =\n  ${round(c, 2)} °C\n  ${round(f, 2)} °F\n  ${round(k, 2)} K\n  ${round(r, 2)} °R\n\nFeeling: ${feel}${c >= 30 && c <= 43 ? ' · Body: ' + fever : ''}`,
			stats: [{ label: 'Celsius', value: `${round(c, 2)} °C` }, { label: 'Fahrenheit', value: `${round(f, 2)} °F` }, { label: 'Kelvin', value: `${round(k, 2)} K` }, { label: 'Rankine', value: `${round(r, 2)} °R` }]
		};
	}
});

export const ovenConverter = q({
	slug: 'oven-temperature-converter',
	name: 'Oven Temperature & Gas Mark Converter',
	cat: 'converter',
	tag: 'Convert oven settings between °C, °F and UK/EU gas marks.',
	input: BARE,
	keywords: ['oven temperature converter', 'gas mark to celsius', 'fan oven conversion'],
	options: [{ id: 'value', label: 'Temperature (or gas mark number)', type: 'number', default: 180 }, { id: 'from', label: 'Unit', type: 'select', default: 'C', options: [{ value: 'C', label: '°C (conventional)' }, { value: 'F', label: '°F' }, { value: 'G', label: 'Gas mark' }, { value: 'FAN', label: '°C fan oven' }] }],
	related: ['temperature-converter', 'cooking-measurement-converter', 'unit-converter'],
	run: async ({ options }) => {
		const v = num(options.value, 'value');
		const from = String(options.from);
		let c = from === 'F' ? (v - 32) * 5 / 9 : from === 'G' ? { 0.25: 110, 0.5: 125, 1: 140, 2: 150, 3: 160, 4: 180, 5: 190, 6: 200, 7: 220, 8: 230, 9: 240 }[v] ?? 180 : from === 'FAN' ? v + 20 : v;
		const f = c * 9 / 5 + 32;
		const gmap: [number, string][] = [[110, '¼'], [125, '½'], [140, '1'], [150, '2'], [160, '3'], [180, '4'], [190, '5'], [200, '6'], [220, '7'], [230, '8'], [240, '9']];
		const gm = gmap.reduce((best, cur) => Math.abs(cur[0] - c) < Math.abs(best[0] - c) ? cur : best, [180, '4'] as [number, string]);
		return {
			text: `${v}${from === 'G' ? ' gas mark' : from === 'F' ? '°F' : '°C'} =\n  ${round(c, 0)} °C conventional\n  ${round(c - 20, 0)} °C fan\n  ${round(f, 0)} °F\n  Gas mark ${gm[1]}\n\nCommon: 160°C/GM3 · 180°C/GM4 · 200°C/GM6 · 220°C/GM7. Fan ovens run ~20°C cooler than the dial says.`,
			stats: [{ label: '°C', value: `${round(c, 0)}` }, { label: '°F', value: `${round(f, 0)}` }, { label: 'Gas mark', value: gm[1] }, { label: 'Fan °C', value: `${round(c - 20, 0)}` }]
		};
	}
});

export const cookingConverter = q({
	slug: 'cooking-measurement-converter',
	name: 'Cooking Measurement Converter (Cups ↔ Grams)',
	cat: 'converter',
	tag: 'Cups, spoons, ml and grams for flour, sugar, rice, butter and 20 more ingredients.',
	input: BARE,
	keywords: ['cups to grams', 'cooking converter', 'tbsp to ml', 'baking measurements'],
	options: [
		{ id: 'ingredient', label: 'Ingredient', type: 'select', default: 'flour', options: [
			{ value: 'flour', label: 'Wheat flour (1 cup = 120 g)' }, { value: 'sugar', label: 'Granulated sugar (200 g)' }, { value: 'brown', label: 'Brown sugar, packed (220 g)' },
			{ value: 'rice', label: 'Uncooked rice (185 g)' }, { value: 'butter', label: 'Butter (227 g)' }, { value: 'milk', label: 'Milk (245 g)' },
			{ value: 'water', label: 'Water (237 g)' }, { value: 'oil', label: 'Oil (218 g)' }, { value: 'honey', label: 'Honey (340 g)' },
			{ value: 'yogurt', label: 'Yogurt (245 g)' }, { value: 'oats', label: 'Rolled oats (90 g)' }, { value: 'almonds', label: 'Almonds whole (143 g)' },
			{ value: 'cashew', label: 'Cashews (137 g)' }, { value: 'lentils', label: 'Lentils / dal (192 g)' }, { value: 'cocoa', label: 'Cocoa powder (85 g)' },
			{ value: 'salt', label: 'Salt (288 g)' }, { value: 'ghee', label: 'Ghee (218 g)' }, { value: 'cream', label: 'Heavy cream (238 g)' }
		] },
		{ id: 'amount', label: 'Amount', type: 'number', default: 1, min: 0 },
		{ id: 'unit', label: 'Unit', type: 'select', default: 'cup', options: [
			{ value: 'cup', label: 'Cups (US, 240 ml)' }, { value: 'tbsp', label: 'Tablespoons (15 ml)' }, { value: 'tsp', label: 'Teaspoons (5 ml)' },
			{ value: 'ml', label: 'Millilitres' }, { value: 'g', label: 'Grams' }, { value: 'oz', label: 'Ounces (weight)' }, { value: 'lb', label: 'Pounds' }
		] }
	],
	related: ['oven-temperature-converter', 'temperature-converter', 'unit-converter'],
	run: async ({ options }) => {
		const cupG: Record<string, number> = { flour: 120, sugar: 200, brown: 220, rice: 185, butter: 227, milk: 245, water: 237, oil: 218, honey: 340, yogurt: 245, oats: 90, almonds: 143, cashew: 137, lentils: 192, cocoa: 85, salt: 288, ghee: 218, cream: 238 };
		const g = cupG[String(options.ingredient)] ?? 120;
		const amt = num(options.amount, 'amount');
		const unit = String(options.unit);
		let grams: number;
		switch (unit) {
			case 'cup': grams = amt * g; break;
			case 'tbsp': grams = (amt * g) / 16; break;
			case 'tsp': grams = (amt * g) / 48; break;
			case 'ml': grams = amt * (g / 237); break;
			case 'oz': grams = amt * 28.3495; break;
			case 'lb': grams = amt * 453.592; break;
			default: grams = amt;
		}
		return {
			text: `${amt} ${unit} ${String(options.ingredient)} = ${round(grams, 1)} g\n= ${round(grams / g, 3)} cups · ${round((grams / g) * 16, 1)} tbsp · ${round((grams / g) * 48, 1)} tsp\n= ${round(grams / (g / 237), 0)} ml (volume for this density)\n\nUS cup = 237 ml · tbsp = 15 ml · tsp = 5 ml · fl oz = 29.57 ml. Volume measures of powders depend on how loosely they are packed — weigh when accuracy matters.`,
			stats: [{ label: 'Grams', value: `${round(grams, 1)} g` }, { label: 'Cups', value: `${round(grams / g, 2)}` }, { label: 'Tablespoons', value: `${round((grams / g) * 16, 1)}` }, { label: 'Ounces', value: `${round(grams / 28.3495, 2)} oz` }]
		};
	}
});

export const fuelEconomy = q({
	slug: 'fuel-economy-converter',
	name: 'Fuel Economy Converter (mpg ↔ L/100km ↔ km/l)',
	cat: 'converter',
	tag: 'Switch between mpg (US & UK), litres per 100 km and km per litre.',
	input: BARE,
	keywords: ['mpg to l/100km', 'fuel economy converter', 'km per litre to mpg'],
	options: [
		{ id: 'value', label: 'Value', type: 'number', default: 15 },
		{ id: 'from', label: 'Unit', type: 'select', default: 'kmpl', options: [{ value: 'kmpl', label: 'km per litre' }, { value: 'l100', label: 'L/100 km' }, { value: 'mpgus', label: 'mpg (US)' }, { value: 'mpguk', label: 'mpg (UK / imperial)' }] }
	],
	related: ['mileage-calculator', 'fuel-cost-calculator', 'unit-converter', 'ev-charging-cost-calculator'],
	run: async ({ options }) => {
		const v = num(options.value, 'value');
		let kmpl: number;
		switch (options.from) {
			case 'l100': kmpl = 100 / v; break;
			case 'mpgus': kmpl = v * 0.425144; break;
			case 'mpguk': kmpl = v * 0.354006; break;
			default: kmpl = v;
		}
		const l100 = 100 / kmpl, mpgus = kmpl / 0.425144, mpguk = kmpl / 0.354006;
		return {
			text: `${v} ${options.from} =\n  ${round(kmpl, 2)} km/l\n  ${round(l100, 2)} L/100 km\n  ${round(mpgus, 2)} mpg (US)\n  ${round(mpguk, 2)} mpg (UK)\n\n1 US gallon = 3.785 L · 1 imperial gallon = 4.546 L · 1 mile = 1.609 km.`,
			stats: [{ label: 'km/l', value: String(round(kmpl, 2)) }, { label: 'L/100 km', value: String(round(l100, 2)) }, { label: 'mpg (US)', value: String(round(mpgus, 2)) }, { label: 'mpg (UK)', value: String(round(mpguk, 2)) }]
		};
	}
});

export const shoeSize = q({
	slug: 'shoe-size-converter',
	name: 'Shoe Size Converter (US, UK, EU, India, CM)',
	cat: 'converter',
	tag: 'Convert shoe sizes across US, UK, Europe, India and foot length in cm.',
	input: BARE,
	keywords: ['shoe size converter', 'us to eu shoe size', 'shoe size chart'],
	options: [
		{ id: 'gender', label: 'Category', type: 'select', default: 'men', options: [{ value: 'men', label: 'Men' }, { value: 'women', label: 'Women' }, { value: 'kids', label: 'Kids' }] },
		{ id: 'size', label: 'Size (US)', type: 'number', default: 9, min: 1, max: 16, step: 0.5 }
	],
	related: ['ring-size-converter', 'clothing-size-converter', 'unit-converter', 'feet-inches-converter'],
	run: async ({ options }) => {
		const g = String(options.gender);
		const us = num(options.size, 'size');
		const eu = g === 'men' ? us * 1.27 + 33.5 : g === 'women' ? us * 1.27 + 31.5 : us * 1.27 + 21.5;
		const uk = g === 'men' ? us - 1 : g === 'women' ? us - 2 : us * 0.5 + 1;
		const cm = g === 'men' ? 25 + (us - 7) * 0.847 : g === 'women' ? 22.5 + (us - 6) * 0.847 : 13 + (us - 8) * 0.847;
		return {
			text: `US ${us} (${g})\n  UK ≈ ${round(uk, 1)}\n  EU ≈ ${round(eu, 0)}\n  India/IN ≈ ${round(uk, 1)} (follows UK for most brands)\n  Foot length ≈ ${round(cm, 1)} cm\n\nBrands vary — measure your foot heel-to-toe in the evening and compare with each brand's own chart.`,
			stats: [{ label: 'US', value: String(us) }, { label: 'UK', value: String(round(uk, 1)) }, { label: 'EU', value: String(round(eu, 0)) }, { label: 'Foot', value: `${round(cm, 1)} cm` }]
		};
	}
});

export const ringSize = q({
	slug: 'ring-size-converter',
	name: 'Ring Size Converter (US, UK, EU, India)',
	cat: 'converter',
	tag: 'Convert ring sizes between US, UK, EU and Indian sizing, or from millimetres.',
	input: BARE,
	keywords: ['ring size converter', 'ring size chart', 'us to indian ring size'],
	options: [
		{ id: 'mode', label: 'Measure by', type: 'select', default: 'us', options: [{ value: 'us', label: 'US size' }, { value: 'mm', label: 'Inner diameter (mm)' }, { value: 'circ', label: 'Inner circumference (mm)' }] },
		{ id: 'value', label: 'Value', type: 'number', default: 7, step: 0.1, min: 1 }
	],
	related: ['shoe-size-converter', 'clothing-size-converter', 'unit-converter', 'px-to-inches-converter'],
	run: async ({ options }) => {
		const v = num(options.value, 'value');
		let dia: number;
		if (options.mode === 'us') dia = 11.63 + (v - 1) * 0.8128; // diameter mm per US size (approx linear)
		else if (options.mode === 'circ') dia = v / Math.PI;
		else dia = v;
		const us = 1 + (dia - 11.63) / 0.8128;
		const ukLetters = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I', 'J', 'K', 'L', 'M', 'N', 'O', 'P', 'Q', 'R', 'S', 'T', 'U', 'V', 'W', 'X', 'Y', 'Z'];
		const uk = ukLetters[Math.max(0, Math.min(25, Math.round((dia - 11.5) / 0.8128)))];
		const euCirc = dia * Math.PI;
		const india = Math.round((euCirc - 40) * 2.54);
		return {
			text: `Inner diameter ${round(dia, 2)} mm · circumference ${round(euCirc, 2)} mm\n\nUS ≈ ${round(us, 1)}\nUK ≈ ${uk}\nEU ≈ ${round(euCirc - 40, 0)} (circumference − 40)\nIndia ≈ ${india}\n\nMeasure with a strip of paper around the finger base (knuckle included) at the end of the day, snug — rings should slide over the knuckle.`,
			stats: [{ label: 'US', value: String(round(us, 1)) }, { label: 'UK', value: uk }, { label: 'EU', value: String(round(euCirc - 40, 0)) }, { label: 'Diameter', value: `${round(dia, 2)} mm` }]
		};
	}
});

export const clothingSize = q({
	slug: 'clothing-size-converter',
	name: 'Clothing Size Converter (US ↔ EU ↔ UK ↔ India)',
	cat: 'converter',
	tag: 'Convert between US, UK, EU letter sizes for tops and dresses.',
	input: BARE,
	keywords: ['clothing size converter', 'us to uk size', 'eu to us clothes size'],
	options: [
		{ id: 'gender', label: 'Category', type: 'select', default: 'women', options: [{ value: 'women', label: 'Women' }, { value: 'men', label: 'Men' }] },
		{ id: 'us', label: 'US size', type: 'select', default: '8', options: [{ value: '0', label: '0 / XS' }, { value: '2', label: '2 / XS' }, { value: '4', label: '4 / S' }, { value: '6', label: '6 / S' }, { value: '8', label: '8 / M' }, { value: '10', label: '10 / M' }, { value: '12', label: '12 / L' }, { value: '14', label: '14 / L' }, { value: '16', label: '16 / XL' }, { value: '18', label: '18 / XXL' }, { value: '20', label: '20 / 3XL' }] }
	],
	related: ['shoe-size-converter', 'ring-size-converter', 'bmi-calculator', 'unit-converter'],
	run: async ({ options }) => {
		const us = Number(options.us);
		if (String(options.gender) === 'men') {
			const chest = 34 + us * 2;
			return {
				text: `US men's ${us === 2 ? 'XS' : us === 4 ? 'S' : us === 6 ? 'M' : 'L'} (US ${us})\n  UK ≈ same as US\n  EU ≈ ${us + 4}\n  Chest ≈ ${chest} in / ${round(chest * 2.54, 0)} cm\n  India ≈ US/UK numbering`,
				stats: [{ label: 'US', value: String(us) }, { label: 'EU', value: String(us + 4) }, { label: 'Chest', value: `${chest} in` }, { label: 'India', value: `US ${us}` }]
			};
		}
		const uk = us - 4, eu = us + 32, inSize = us + 2;
		const letter = us <= 2 ? 'XS' : us <= 6 ? 'S' : us <= 10 ? 'M' : us <= 14 ? 'L' : us <= 18 ? 'XL' : 'XXL';
		return {
			text: `US women's ${us} (${letter})\n  UK ≈ ${uk}\n  EU ≈ ${eu}\n  India ≈ UK numbering (${uk}) — also see sizes ${inSize}\n  Bust guide: XS <32" · S 32–34" · M 35–37" · L 38–40" · XL 41–43"`,
			stats: [{ label: 'US', value: String(us) }, { label: 'UK', value: String(uk) }, { label: 'EU', value: String(eu) }, { label: 'Letter', value: letter }]
		};
	}
});

export const paperSize = q({
	slug: 'paper-size-chart',
	name: 'Paper Size Chart & Converter (A4, Letter, …)',
	cat: 'converter',
	tag: 'Dimensions of A0–A10, Letter, Legal and Tabloid in mm, cm, inches and pixels per DPI.',
	input: BARE,
	keywords: ['a4 size in pixels', 'paper size chart', 'a4 size inches', 'letter size'],
	options: [
		{ id: 'size', label: 'Paper size', type: 'select', default: 'A4', options: ['A0', 'A1', 'A2', 'A3', 'A4', 'A5', 'A6', 'A7', 'A8', 'A9', 'A10', 'B4', 'B5', 'Letter', 'Legal', 'Tabloid', 'Executive'].map((s) => ({ value: s, label: s })) },
		{ id: 'dpi', label: 'Resolution (DPI)', type: 'select', default: '300', options: [{ value: '72', label: '72 (web)' }, { value: '150', label: '150 (draft)' }, { value: '300', label: '300 (print)' }, { value: '600', label: '600 (high)' }] }
	],
	related: ['aspect-ratio', 'px-to-inches-converter', 'px-to-rem-converter', 'image-to-pdf'],
	run: async ({ options }) => {
		const dims: Record<string, [number, number]> = { A0: [841, 1189], A1: [594, 841], A2: [420, 594], A3: [297, 420], A4: [210, 297], A5: [148, 210], A6: [105, 148], A7: [74, 105], A8: [52, 74], A9: [37, 52], A10: [26, 37], B4: [250, 353], B5: [176, 250], Letter: [215.9, 279.4], Legal: [215.9, 355.6], Tabloid: [279.4, 431.8], Executive: [184, 267] };
		const [w, h] = dims[String(options.size)] ?? dims.A4;
		const dpi = num(options.dpi, 'dpi', 300);
		const inW = w / 25.4, inH = h / 25.4;
		return {
			text: `${options.size}: ${w} × ${h} mm · ${round(w / 10, 1)} × ${round(h / 10, 1)} cm · ${round(inW, 2)} × ${round(inH, 2)} in\nAt ${dpi} DPI: ${Math.round(inW * dpi)} × ${Math.round(inH * dpi)} px\nLandscape: swap width and height.\n\nA-series ratio is 1:√2 — each size is half the previous one.`,
			stats: [{ label: 'mm', value: `${w} × ${h}` }, { label: 'inches', value: `${round(inW, 2)} × ${round(inH, 2)}` }, { label: 'Pixels', value: `${Math.round(inW * dpi)} × ${Math.round(inH * dpi)}` }, { label: 'DPI', value: String(dpi) }]
		};
	}
});

export const pxToInches = q({
	slug: 'px-to-inches-converter',
	name: 'Pixels ↔ Inches / cm Converter (any DPI)',
	cat: 'converter',
	tag: 'Convert pixels to inches, cm and mm at print DPI — and back.',
	input: BARE,
	keywords: ['px to inches', 'pixels to cm', 'image print size calculator'],
	options: [
		{ id: 'mode', label: 'Convert', type: 'select', default: 'px2in', options: [{ value: 'px2in', label: 'Pixels → inches / cm' }, { value: 'in2px', label: 'Inches → pixels' }, { value: 'cm2px', label: 'cm → pixels' }] },
		{ id: 'value', label: 'Value', type: 'number', default: 3000 },
		{ id: 'dpi', label: 'DPI', type: 'number', default: 300, min: 1, max: 2400 }
	],
	related: ['paper-size-chart', 'px-to-rem-converter', 'aspect-ratio', 'resize-image'],
	run: async ({ options }) => {
		const v = num(options.value, 'value');
		const dpi = num(options.dpi, 'DPI', 300);
		if (String(options.mode) === 'px2in') {
			const inch = v / dpi;
			return { text: `${v} px at ${dpi} DPI = ${round(inch, 3)} inches = ${round(inch * 2.54, 2)} cm = ${round(inch * 25.4, 1)} mm`, stats: [{ label: 'Inches', value: String(round(inch, 3)) }, { label: 'cm', value: String(round(inch * 2.54, 2)) }, { label: 'mm', value: String(round(inch * 25.4, 1)) }, { label: 'DPI', value: String(dpi) }] };
		}
		const inch = String(options.mode) === 'cm2px' ? v / 2.54 : v;
		const px = inch * dpi;
		return { text: `${v} ${String(options.mode) === 'cm2px' ? 'cm' : 'in'} at ${dpi} DPI = ${Math.round(px)} px`, stats: [{ label: 'Pixels', value: String(Math.round(px)) }, { label: 'Inches', value: String(round(inch, 3)) }, { label: 'cm', value: String(round(inch * 2.54, 2)) }, { label: 'DPI', value: String(dpi) }] };
	}
});

export const pxToRem = q({
	slug: 'px-to-rem-converter',
	name: 'PX ↔ REM ↔ EM Converter',
	cat: 'converter',
	tag: 'Convert CSS px to rem/em values with a custom root font size — plus a quick table.',
	input: BARE,
	keywords: ['px to rem', 'rem to px', 'em converter css'],
	options: [
		{ id: 'value', label: 'Value in px', type: 'number', default: 16 },
		{ id: 'root', label: 'Root font size (px)', type: 'number', default: 16, min: 8, max: 32 },
		{ id: 'line', label: 'Line-height of parent (px, for em)', type: 'number', default: 16, min: 8, max: 48 }
	],
	related: ['px-to-inches-converter', 'rem-to-px-table', 'aspect-ratio', 'paper-size-chart'],
	run: async ({ options }) => {
		const v = num(options.value, 'value');
		const root = num(options.root, 'root', 16);
		const line = num(options.line, 'line-height', 16);
		const rows = [8, 10, 12, 14, 16, 18, 20, 24, 28, 32, 36, 48, 64].map((p) => `${String(p).padStart(3)}px = ${round(p / root, 4)}rem`);
		return {
			text: `${v}px\n  = ${round(v / root, 4)}rem (root ${root}px)\n  = ${round(v / line, 4)}em (parent ${line}px)\n\nCommon conversions:\n${rows.join('\n')}`,
			stats: [{ label: 'rem', value: String(round(v / root, 4)) }, { label: 'em', value: String(round(v / line, 4)) }, { label: 'px', value: String(v) }, { label: 'Root', value: `${root}px` }]
		};
	}
});

export const remTable = q({
	slug: 'rem-to-px-table',
	name: 'REM to PX Conversion Table',
	cat: 'converter',
	tag: 'A full rem → px chart for 12/14/16/18px roots, plus reverse px → rem.',
	input: BARE,
	keywords: ['rem to px table', 'rem px chart', 'css unit table'],
	options: [{ id: 'root', label: 'Root font size (px)', type: 'select', default: '16', options: [{ value: '14', label: '14px' }, { value: '16', label: '16px (browser default)' }, { value: '18', label: '18px' }, { value: '20', label: '20px' }] }],
	related: ['px-to-rem-converter', 'px-to-inches-converter', 'aspect-ratio', 'paper-size-chart'],
	run: async ({ options }) => {
		const root = num(options.root, 'root', 16);
		const rows: [string, string][] = [];
		for (let r = 0.25; r <= 8; r += 0.25) rows.push([`${round(r, 2)}rem`, `${round(r * root, 2)}px`]);
		return {
			text: `REM → PX at ${root}px root\n\n${rows.map(([a, b]) => `${a.padEnd(7)} ${b}`).join('\n')}`,
			html: tableHtml(['rem', 'px'], rows.filter((_, i) => i % 2 === 0)),
			stats: [{ label: '1rem', value: `${root}px` }, { label: '0.5rem', value: `${root / 2}px` }, { label: '1.5rem', value: `${root * 1.5}px` }, { label: '2rem', value: `${root * 2}px` }]
		};
	}
});

export const feetInches = q({
	slug: 'feet-inches-converter',
	name: 'Feet & Inches Converter (Height)',
	cat: 'converter',
	tag: 'Convert height between cm, feet-inches, inches and metres.',
	input: BARE,
	keywords: ['cm to feet inches', 'height converter', 'feet to cm'],
	options: [
		{ id: 'mode', label: 'Convert from', type: 'select', default: 'cm', options: [{ value: 'cm', label: 'Centimetres' }, { value: 'ftin', label: 'Feet + inches' }, { value: 'in', label: 'Total inches' }, { value: 'm', label: 'Metres' }] },
		{ id: 'value', label: 'Value', type: 'number', default: 170, step: 0.1 },
		{ id: 'feet', label: 'Feet (for feet + inches mode)', type: 'number', default: 5, min: 0, max: 8 },
		{ id: 'inches', label: 'Inches (for feet + inches mode)', type: 'number', default: 7, min: 0, max: 11.99, step: 0.1 }
	],
	related: ['unit-converter', 'bmi-calculator', 'px-to-inches-converter', 'shoe-size-converter'],
	run: async ({ options }) => {
		let cm: number;
		if (options.mode === 'ftin') cm = (num(options.feet, 'feet', 0) * 12 + num(options.inches, 'inches', 0)) * 2.54;
		else if (options.mode === 'in') cm = num(options.value, 'value') * 2.54;
		else if (options.mode === 'm') cm = num(options.value, 'value') * 100;
		else cm = num(options.value, 'value');
		const totalIn = cm / 2.54;
		const ft = Math.floor(totalIn / 12);
		const inch = round(totalIn - ft * 12, 1);
		return {
			text: `${round(cm, 1)} cm = ${ft}′ ${inch}″ = ${round(totalIn, 1)} inches = ${round(cm / 100, 3)} m\n\nCommon heights: 5′0″ = 152 cm · 5′6″ = 168 cm · 5′9″ = 175 cm · 6′0″ = 183 cm · 6′4″ = 193 cm`,
			stats: [{ label: 'cm', value: `${round(cm, 1)}` }, { label: 'Feet & inches', value: `${ft}′ ${inch}″` }, { label: 'Inches', value: `${round(totalIn, 1)}` }, { label: 'Metres', value: `${round(cm / 100, 3)} m` }]
		};
	}
});

export const windSpeed = q({
	slug: 'wind-speed-beaufort-converter',
	name: 'Wind Speed Converter & Beaufort Scale',
	cat: 'converter',
	tag: 'km/h ↔ mph ↔ knots ↔ m/s with the Beaufort force and what it feels like.',
	input: BARE,
	keywords: ['knots to kmh', 'wind speed converter', 'beaufort scale'],
	options: [
		{ id: 'value', label: 'Wind speed', type: 'number', default: 25, min: 0 },
		{ id: 'from', label: 'Unit', type: 'select', default: 'kmh', options: [{ value: 'kmh', label: 'km/h' }, { value: 'mph', label: 'mph' }, { value: 'kt', label: 'knots' }, { value: 'ms', label: 'm/s' }] }
	],
	related: ['unit-converter', 'fuel-economy-converter', 'temperature-converter', 'bytes-converter'],
	run: async ({ options }) => {
		const v = num(options.value, 'speed', 0);
		const kmh = options.from === 'mph' ? v * 1.60934 : options.from === 'kt' ? v * 1.852 : options.from === 'ms' ? v * 3.6 : v;
		const beaufort = ([...[[1, '0 Calm — smoke rises straight'], [6, '1 Light air — smoke drifts'], [12, '2 Light breeze — leaves rustle'], [20, '3 Gentle breeze — flags move'], [29, '4 Moderate breeze — dust, small waves'], [39, '5 Fresh breeze — small trees sway'], [50, '6 Strong breeze — umbrellas break'], [62, '7 Near gale — whole trees move'], [75, '8 Gale — twigs break'], [89, '9 Strong gale — tiles blow off'], [103, '10 Storm — trees uprooted'], [118, '11 Violent storm — widespread damage'], [999, '12 Hurricane — devastation']]] as [number, string][]).find(([max]) => kmh < max)![1];
		return {
			text: `${v} ${options.from} =\n  ${round(kmh, 1)} km/h\n  ${round(kmh / 1.60934, 1)} mph\n  ${round(kmh / 1.852, 1)} knots\n  ${round(kmh / 3.6, 2)} m/s\n\nBeaufort: ${beaufort}`,
			stats: [{ label: 'km/h', value: String(round(kmh, 1)) }, { label: 'mph', value: String(round(kmh / 1.60934, 1)) }, { label: 'knots', value: String(round(kmh / 1.852, 1)) }, { label: 'Beaufort', value: beaufort.split(' ')[0] + ' ' + beaufort.split(' ')[1] }]
		};
	}
});

export const energyConverter = q({
	slug: 'energy-unit-converter',
	name: 'Energy Unit Converter (kWh, J, cal, BTU)',
	cat: 'converter',
	tag: 'Convert between joules, calories, kilocalories, watt-hours, kWh, BTU and more.',
	input: BARE,
	keywords: ['kwh converter', 'joules to calories', 'btu converter', 'energy converter'],
	options: [
		{ id: 'value', label: 'Value', type: 'number', default: 1 },
		{ id: 'from', label: 'From', type: 'select', default: 'kwh', options: [{ value: 'kwh', label: 'Kilowatt-hours (kWh)' }, { value: 'j', label: 'Joules (J)' }, { value: 'kj', label: 'Kilojoules (kJ)' }, { value: 'cal', label: 'Calories (cal)' }, { value: 'kcal', label: 'Kilocalories (kcal / food Cal)' }, { value: 'wh', label: 'Watt-hours (Wh)' }, { value: 'btu', label: 'BTU' }, { value: 'therm', label: 'Therms' }, { value: 'toe', label: 'Tonnes of TNT' }] }
	],
	related: ['power-unit-converter', 'pressure-converter', 'unit-converter', 'temperature-converter'],
	run: async ({ options }) => {
		const j: Record<string, number> = { kwh: 3.6e6, j: 1, kj: 1e3, cal: 4.184, kcal: 4184, wh: 3600, btu: 1055.06, therm: 1.05506e8, toe: 4.184e9 };
		const v = num(options.value, 'value');
		const joules = v * (j[String(options.from)] ?? 1);
		const rows = Object.entries(j).map(([u, f]) => [u, fmt(joules / f, 6).replace(/\.?0+$/, '')] as [string, string]);
		return {
			text: `${fmt(v, 4)} ${options.from} = ${fmt(joules, 4)} J\n\n${rows.map(([u, x]) => `${u.padEnd(6)} ${x}`).join('\n')}`,
			html: tableHtml(['Unit', 'Value'], rows),
			stats: [{ label: 'Joules', value: fmt(joules, 2) }, { label: 'kWh', value: fmt(joules / 3.6e6, 6) }, { label: 'kcal', value: fmt(joules / 4184, 4) }, { label: 'BTU', value: fmt(joules / 1055.06, 4) }]
		};
	}
});

export const pressureConverter = q({
	slug: 'pressure-converter',
	name: 'Pressure Converter (bar, psi, kPa, atm, mmHg)',
	cat: 'converter',
	tag: 'Convert tyre, weather and engineering pressures between 8 common units.',
	input: BARE,
	keywords: ['psi to bar', 'kpa to psi', 'pressure converter', 'tyre pressure converter'],
	options: [
		{ id: 'value', label: 'Value', type: 'number', default: 32, step: 0.01 },
		{ id: 'from', label: 'From', type: 'select', default: 'psi', options: [{ value: 'psi', label: 'PSI (lb/in²)' }, { value: 'bar', label: 'Bar' }, { value: 'kpa', label: 'Kilopascal (kPa)' }, { value: 'mpa', label: 'Megapascal (MPa)' }, { value: 'atm', label: 'Atmosphere (atm)' }, { value: 'mmhg', label: 'mmHg / Torr' }, { value: 'inhg', label: 'inHg' }, { value: 'kgcm', label: 'kg/cm²' }] }
	],
	related: ['energy-unit-converter', 'power-unit-converter', 'unit-converter', 'temperature-converter'],
	run: async ({ options }) => {
		const pa: Record<string, number> = { psi: 6894.757, bar: 1e5, kpa: 1e3, mpa: 1e6, atm: 101325, mmhg: 133.322, inhg: 3386.39, kgcm: 98066.5 };
		const v = num(options.value, 'value');
		const p = v * (pa[String(options.from)] ?? 1);
		const rows = Object.entries(pa).map(([u, f]) => [u, fmt(p / f, 4).replace(/\.?0+$/, '')] as [string, string]);
		return {
			text: `${fmt(v, 2)} ${options.from} =\n\n${rows.map(([u, x]) => `${u.padEnd(6)} ${x}`).join('\n')}\n\nTyre tip: 32 psi ≈ 2.2 bar ≈ 220 kPa. Sea-level air = 1 atm = 101.325 kPa = 14.7 psi.`,
			html: tableHtml(['Unit', 'Value'], rows),
			stats: [{ label: 'PSI', value: fmt(p / 6894.757, 2) }, { label: 'Bar', value: fmt(p / 1e5, 3) }, { label: 'kPa', value: fmt(p / 1e3, 2) }, { label: 'Atm', value: fmt(p / 101325, 4) }]
		};
	}
});

export const powerConverter = q({
	slug: 'power-unit-converter',
	name: 'Power Converter (W, kW, HP, BTU/h, PS)',
	cat: 'converter',
	tag: 'Convert watts, kilowatts, horsepower (mechanical, metric, electric) and BTU/h.',
	input: BARE,
	keywords: ['hp to kw', 'watts to horsepower', 'power converter', 'kw to bhp'],
	options: [
		{ id: 'value', label: 'Value', type: 'number', default: 100, step: 0.01 },
		{ id: 'from', label: 'From', type: 'select', default: 'kw', options: [{ value: 'w', label: 'Watts (W)' }, { value: 'kw', label: 'Kilowatts (kW)' }, { value: 'hp', label: 'Horsepower — mechanical (hp)' }, { value: 'ps', label: 'Horsepower — metric (PS)' }, { value: 'bhp', label: 'Boiler horsepower' }, { value: 'btuh', label: 'BTU per hour' }, { value: 'ton', label: 'Refrigeration ton' }] }
	],
	related: ['energy-unit-converter', 'pressure-converter', 'unit-converter', 'ev-charging-cost-calculator'],
	run: async ({ options }) => {
		const w: Record<string, number> = { w: 1, kw: 1000, hp: 745.6999, ps: 735.4988, bhp: 9810.657, btuh: 0.293071, ton: 3516.85 };
		const v = num(options.value, 'value');
		const watts = v * (w[String(options.from)] ?? 1);
		const rows = Object.entries(w).map(([u, f]) => [u, fmt(watts / f, 4).replace(/\.?0+$/, '')] as [string, string]);
		return {
			text: `${fmt(v, 2)} ${options.from} =\n\n${rows.map(([u, x]) => `${u.padEnd(5)} ${x}`).join('\n')}\n\nCar reference: 100 kW = 134 hp (mechanical) = 136 PS. Air-conditioner: 1 ton = 3.52 kW cooling.`,
			html: tableHtml(['Unit', 'Value'], rows),
			stats: [{ label: 'Watts', value: fmt(watts, 1) }, { label: 'kW', value: fmt(watts / 1000, 3) }, { label: 'hp', value: fmt(watts / 745.6999, 2) }, { label: 'PS', value: fmt(watts / 735.4988, 2) }]
		};
	}
});

export const hexToRgb = q({
	slug: 'hex-to-rgb-converter',
	name: 'HEX ↔ RGB ↔ HSL Color Converter',
	cat: 'converter',
	tag: 'Type any HEX, RGB or HSL colour and get all formats at once with a preview.',
	input: { mode: 'text', label: 'Colour', placeholder: '#8b70f0 or rgb(108, 92, 231) or hsl(255, 74%, 63%)' },
	keywords: ['hex to rgb', 'rgb to hex', 'hsl converter', 'colour converter'],
	related: ['color-converter', 'cmyk-converter', 'color-scheme-generator', 'contrast-checker'],
	run: async ({ text }) => {
		const t = text.trim().toLowerCase();
		let r = 0, g = 0, b = 0;
		const hx = t.match(/^#?([0-9a-f]{3}|[0-9a-f]{6}|[0-9a-f]{8})$/);
		if (hx) {
			const h = hx[1].length === 3 ? hx[1].split('').map((c) => c + c).join('') : hx[1].slice(0, 6);
			r = parseInt(h.slice(0, 2), 16); g = parseInt(h.slice(2, 4), 16); b = parseInt(h.slice(4, 6), 16);
		} else if ((t.match(/rgba?\(([^)]+)\)/) ?? [])[1]) {
			const p = t.match(/rgba?\(([^)]+)\)/)![1].split(/[, \/]+/).map(Number);
			r = p[0] || 0; g = p[1] || 0; b = p[2] || 0;
		} else if ((t.match(/hsla?\(([^)]+)\)/) ?? [])[1]) {
			const p = t.match(/hsla?\(([^)]+)\)/)![1].replace(/%/g, '').split(/[, \/]+/).map(Number);
			const hh = ((p[0] % 360) + 360) % 360 / 360, s = p[1] / 100, l = p[2] / 100;
			const hue = (p2: number, q2: number, tt: number) => { if (tt < 0) tt += 1; if (tt > 1) tt -= 1; return tt < 1 / 6 ? p2 + (q2 - p2) * 6 * tt : tt < 1 / 2 ? q2 : tt < 2 / 3 ? p2 + (q2 - p2) * (2 / 3 - tt) * 6 : p2; };
			if (s === 0) { r = g = b = l * 255; } else { const q2 = l < 0.5 ? l * (1 + s) : l + s - l * s, p2 = 2 * l - q2; r = hue(p2, q2, hh + 1 / 3) * 255; g = hue(p2, q2, hh) * 255; b = hue(p2, q2, hh - 1 / 3) * 255; }
		} else throw new Error('Enter a colour like #8b70f0, rgb(108 92 231) or hsl(255 74% 63%).');
		r = Math.round(Math.max(0, Math.min(255, r))); g = Math.round(Math.max(0, Math.min(255, g))); b = Math.round(Math.max(0, Math.min(255, b)));
		const hex = '#' + [r, g, b].map((x) => x.toString(16).padStart(2, '0')).join('').toUpperCase();
		const mx = Math.max(r, g, b) / 255, mn = Math.min(r, g, b) / 255;
		const l = (mx + mn) / 2, d = mx - mn;
		const s = d === 0 ? 0 : d / (1 - Math.abs(2 * l - 1));
		let h = 0;
		if (d !== 0) { const rr = r / 255, gg = g / 255, bb = b / 255; h = mx === rr ? ((gg - bb) / d + (gg < bb ? 6 : 0)) : mx === gg ? (bb - rr) / d + 2 : (rr - gg) / d + 4; h *= 60; }
		return {
			text: `HEX: ${hex}\nRGB: rgb(${r}, ${g}, ${b})\nHSL: hsl(${Math.round(h)}, ${Math.round(s * 100)}%, ${Math.round(l * 100)}%)\nCSS rgba: rgba(${r}, ${g}, ${b}, 1)\nRelative luminance: ${(0.2126 * (r / 255) ** 2.2 + 0.7152 * (g / 255) ** 2.2 + 0.0722 * (b / 255) ** 2.2).toFixed(4)}`,
			html: `<div style="display:flex;gap:14px;align-items:center"><div style="width:88px;height:88px;border-radius:16px;background:${hex};border:1px solid var(--border)"></div><div style="font-family:var(--font-mono);font-size:13px">${hex}<br>rgb(${r}, ${g}, ${b})<br>hsl(${Math.round(h)} ${Math.round(s * 100)}% ${Math.round(l * 100)}%)</div></div>`,
			stats: [{ label: 'HEX', value: hex }, { label: 'RGB', value: `${r}, ${g}, ${b}` }, { label: 'HSL', value: `${Math.round(h)}, ${Math.round(s * 100)}%, ${Math.round(l * 100)}%` }, { label: 'Luminance', value: (0.2126 * (r / 255) ** 2.2 + 0.7152 * (g / 255) ** 2.2 + 0.0722 * (b / 255) ** 2.2).toFixed(3) }]
		};
	}
});

export const cmykConverter = q({
	slug: 'cmyk-converter',
	name: 'RGB ↔ CMYK Converter (Print Colours)',
	cat: 'converter',
	tag: 'Convert screen RGB/HEX colours to approximate CMYK print values and back.',
	input: { mode: 'text', label: 'RGB/HEX (e.g. #ff6600) or CMYK like 0,60,100,0', placeholder: '#ff6600' },
	keywords: ['cmyk converter', 'rgb to cmyk', 'cmyk to rgb', 'print color'],
	related: ['hex-to-rgb-converter', 'color-converter', 'color-scheme-generator', 'color-picker'],
	run: async ({ text }) => {
		const t = text.trim();
		const cmykMatch = t.match(/^([\d.]+)[,\s]+([\d.]+)[,\s]+([\d.]+)[,\s]+([\d.]+)$/);
		if (cmykMatch && !t.startsWith('#')) {
			const [c, m, y, k] = cmykMatch.slice(1).map(Number);
			const r = Math.round(255 * (1 - Math.min(1, c / 100)) * (1 - k / 100));
			const g = Math.round(255 * (1 - Math.min(1, m / 100)) * (1 - k / 100));
			const b = Math.round(255 * (1 - Math.min(1, y / 100)) * (1 - k / 100));
			const hex = '#' + [r, g, b].map((x) => x.toString(16).padStart(2, '0')).join('').toUpperCase();
			return {
				text: `CMYK ${c}, ${m}, ${y}, ${k}\n\nRGB: ${r}, ${g}, ${b}\nHEX: ${hex}`,
				html: `<div style="width:80px;height:80px;border-radius:16px;background:${hex};border:1px solid var(--border)"></div>`,
				stats: [{ label: 'RGB', value: `${r}, ${g}, ${b}` }, { label: 'HEX', value: hex }, { label: 'C', value: `${c}%` }, { label: 'K', value: `${k}%` }]
			};
		}
		const hx = t.match(/^#?([0-9a-f]{3}|[0-9a-f]{6})$/i);
		let r: number, g: number, b: number;
		if (hx) { const h = hx[1].length === 3 ? hx[1].split('').map((x) => x + x).join('') : hx[1]; r = parseInt(h.slice(0, 2), 16); g = parseInt(h.slice(2, 4), 16); b = parseInt(h.slice(4, 6), 16); }
		else {
			const m = t.match(/rgba?\(([^)]+)\)/);
			if (!m) throw new Error('Enter a HEX like #ff6600 or CMYK like 0,60,100,0.');
			[r, g, b] = m[1].split(/[, ]+/).map(Number);
		}
		const c = 1 - r / 255, m2 = 1 - g / 255, y = 1 - b / 255;
		const k = Math.min(c, m2, y);
		const kk = k === 1 ? 1 : k;
		const C = Math.round(((c - kk) / (1 - kk)) * 100), M = Math.round(((m2 - kk) / (1 - kk)) * 100), Y = Math.round(((y - kk) / (1 - kk)) * 100), K = Math.round(kk * 100);
		return {
			text: `RGB ${r}, ${g}, ${b}\nCMYK: ${C}, ${M}, ${Y}, ${K}\n\nSimple formula: K = 1 − max(R,G,B)/255; C = (1 − R/255 − K)/(1 − K) etc. Real print profiles (FOGRA/GRACoL) shift values for ink on paper — always get a proof for brand colours.`,
			stats: [{ label: 'C', value: `${C}%` }, { label: 'M', value: `${M}%` }, { label: 'Y', value: `${Y}%` }, { label: 'K', value: `${K}%` }]
		};
	}
});

export const decimalFraction = q({
	slug: 'decimal-to-fraction-converter',
	name: 'Decimal ↔ Fraction Converter',
	cat: 'converter',
	tag: 'Turn 0.375 into 3/8, or 2 5/8 into its decimal — with simplified form.',
	input: { mode: 'text', label: 'Decimal (0.625) or fraction (5/8) or mixed (2 1/2)', placeholder: '0.625' },
	keywords: ['decimal to fraction', 'fraction to decimal', 'mixed number converter'],
	related: ['fraction-calculator', 'percentage-calculator', 'ratio-calculator'],
	run: async ({ text }) => {
		const t = text.trim().replace(/[″"]/g, '');
		const gcd = (a: number, b: number): number => (b ? gcd(b, a % b) : Math.abs(a));
		let num2 = 0, den = 1;
		const mixed = t.match(/^(-?\d+)\s+(\d+)\s*\/\s*(\d+)$/);
		const frac = t.match(/^(-?\d+(?:\.\d+)?)\s*\/\s*(\d+(?:\.\d+)?)$/);
		if (mixed) { num2 = Number(mixed[1]) * Number(mixed[3]) + Math.sign(Number(mixed[1]) || 1) * Number(mixed[2]); den = Number(mixed[3]); }
		else if (frac) {
			const n = Number(frac[1]), d = Number(frac[2]);
			if (!d) throw new Error('Denominator cannot be zero.');
			const scale = Math.pow(10, Math.max((frac[1].split('.')[1] ?? '').length, (frac[2].split('.')[1] ?? '').length));
			num2 = Math.round(n * scale); den = Math.round(d * scale);
		} else {
			const v = Number(t);
			if (!isFinite(v)) throw new Error('Enter a decimal like 0.625, a fraction like 5/8, or a mixed number like 2 1/2.');
			const dec = (t.split('.')[1] ?? '').length;
			den = Math.pow(10, Math.min(10, dec));
			num2 = Math.round(v * den);
		}
		const sgn = Math.sign(num2) || 1;
		const an = Math.abs(num2);
		const g = gcd(an, den) || 1;
		const sn = an / g, sd = den / g;
		const whole = Math.floor(sn / sd), rem = sn % sd;
		const decimal = num2 / den;
		return {
			text: `${t} →\n  Decimal: ${round(decimal, 8)}\n  Simplified fraction: ${sgn < 0 ? '−' : ''}${sn}/${sd}\n  Mixed number: ${sgn < 0 ? '−' : ''}${whole ? whole + (rem ? ` ${rem}/${sd}` : '') : (rem ? `${rem}/${sd}` : '0')}\n  Percentage: ${round(decimal * 100, 4)}%\n  Simplified by dividing by GCD ${g}`,
			stats: [{ label: 'Fraction', value: `${sgn < 0 ? '−' : ''}${sn}/${sd}` }, { label: 'Decimal', value: String(round(decimal, 6)) }, { label: 'Percent', value: `${round(decimal * 100, 2)}%` }, { label: 'Mixed', value: whole ? `${sgn < 0 ? '−' : ''}${whole}${rem ? ` ${rem}/${sd}` : ''}` : `${rem}/${sd}` }]
		};
	}
});

export const fractionCalc = q({
	slug: 'fraction-calculator',
	name: 'Fraction Calculator (Add, Subtract, Multiply, Divide)',
	cat: 'converter',
	tag: 'Do fraction arithmetic and get a simplified answer plus decimal and mixed form.',
	input: { mode: 'text', label: 'Two fractions with an operator, e.g. 2/3 + 1/4', placeholder: '2/3 + 1/4' },
	keywords: ['fraction calculator', 'add fractions', 'divide fractions', 'fraction arithmetic'],
	related: ['decimal-to-fraction-converter', 'percentage-calculator', 'ratio-calculator', 'average-calculator'],
	run: async ({ text }) => {
		const m = text.trim().match(/^(-?\d+)\s*\/\s*(\d+)\s*([+\-*/×÷])\s*(-?\d+)\s*\/\s*(\d+)$/);
		if (!m) throw new Error('Format: a/b + c/d — e.g. 2/3 + 1/4 (operators + − * /).');
		const [a, b, op, c, d] = [Number(m[1]), Number(m[2]), m[3] === '×' ? '*' : m[3] === '÷' ? '/' : m[3], Number(m[4]), Number(m[5])];
		if (!b || !d) throw new Error('Denominators cannot be zero.');
		let n = 0, den = 1;
		if (op === '+') { n = a * d + c * b; den = b * d; }
		else if (op === '-') { n = a * d - c * b; den = b * d; }
		else if (op === '*') { n = a * c; den = b * d; }
		else { if (!c) throw new Error('Cannot divide by zero.'); n = a * d; den = b * c; }
		if (den < 0) { n = -n; den = -den; }
		const gcd = (x: number, y: number): number => (y ? gcd(y, x % y) : Math.abs(x));
		const g = gcd(n, den) || 1;
		const sn = n / g, sd = den / g;
		const whole = Math.trunc(sn / sd), rem = Math.abs(sn % sd);
		return {
			text: `${a}/${b} ${op} ${c}/${d} = ${sn}/${sd}${whole && rem ? ` = ${whole} ${rem}/${sd}` : ''} = ${round(sn / sd, 6)}\n\nSteps: common denominator ${Math.abs(b * d)}, then ${op === '+' ? 'add' : op === '-' ? 'subtract' : op === '*' ? 'multiply numerators' : 'flip and multiply'}; simplify by ${g}.`,
			stats: [{ label: 'Answer', value: `${sn}/${sd}` }, { label: 'Decimal', value: String(round(sn / sd, 6)) }, { label: 'Mixed', value: whole && rem ? `${whole} ${rem}/${sd}` : `${sn}/${sd}` }, { label: 'Simplified by', value: String(g) }]
		};
	}
});

export const romanDate = q({
	slug: 'roman-numeral-date',
	name: 'Date to Roman Numerals & Back',
	cat: 'converter',
	tag: 'Write a date in Roman numerals (MMXXVI.XII.14) — perfect for tattoos and wedding invitations.',
	input: { mode: 'text', label: 'Date (YYYY-MM-DD) or Roman like MMXXVI-12-14', placeholder: '2026-12-14' },
	keywords: ['roman numeral date', 'date in roman numerals', 'roman birthday'],
	related: ['roman-numerals', 'number-to-words', 'days-between-dates', 'age-calculator'],
	run: async ({ text }) => {
		const toRoman = (n: number): string => {
			if (n <= 0 || n > 3999) return String(n);
			const map: [number, string][] = [[1000, 'M'], [900, 'CM'], [500, 'D'], [400, 'CD'], [100, 'C'], [90, 'XC'], [50, 'L'], [40, 'XL'], [10, 'X'], [9, 'IX'], [5, 'V'], [4, 'IV'], [1, 'I']];
			let out = '';
			for (const [v, s] of map) while (n >= v) { out += s; n -= v; }
			return out;
		};
		const t = text.trim();
		const dm = t.match(/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})$/);
		if (dm) {
			const [y, mo, d] = [Number(dm[1]), Number(dm[2]), Number(dm[3])];
			if (mo < 1 || mo > 12 || d < 1 || d > 31) throw new Error('Month must be 1–12 and day 1–31.');
			const out = `${toRoman(y)}·${toRoman(mo)}·${toRoman(d)}`;
			return {
				text: `${t} → ${out}\nSeparators: ${toRoman(y)}-${toRoman(mo)}-${toRoman(d)} · ${toRoman(y)}/${toRoman(mo)}/${toRoman(d)}\n\nYear ${y} = ${toRoman(y)} · Month ${mo} = ${toRoman(mo)} · Day ${d} = ${toRoman(d)}`,
				stats: [{ label: 'Roman date', value: out }, { label: 'Year', value: toRoman(y) }, { label: 'Month', value: toRoman(mo) }, { label: 'Day', value: toRoman(d) }]
			};
		}
		const parts = t.toUpperCase().split(/[-/.· ]+/);
		if (parts.length !== 3) throw new Error('Enter a date like 2026-12-14 or Roman MMXXVI·XII·XIV.');
		const fromRoman = (s: string): number => {
			const vals: Record<string, number> = { I: 1, V: 5, X: 10, L: 50, C: 100, D: 500, M: 1000 };
			let total = 0;
			for (let i = 0; i < s.length; i++) { const cur = vals[s[i]] ?? 0, nx = vals[s[i + 1]] ?? 0; total += cur < nx ? -cur : cur; }
			return total;
		};
		const [y, mo, d] = parts.map(fromRoman);
		return {
			text: `${t} → ${y}-${String(mo).padStart(2, '0')}-${String(d).padStart(2, '0')}\nYear ${y} · Month ${mo} · Day ${d}`,
			stats: [{ label: 'Year', value: String(y) }, { label: 'Month', value: String(mo) }, { label: 'Day', value: String(d) }, { label: 'ISO date', value: `${y}-${String(mo).padStart(2, '0')}-${String(d).padStart(2, '0')}` }]
		};
	}
});

export const militaryTime = q({
	slug: 'military-time-converter',
	name: '24-Hour ↔ 12-Hour Time Converter',
	cat: 'converter',
	tag: 'Convert between 24-hour (military) time and 12-hour AM/PM — with spoken form.',
	input: { mode: 'text', label: 'Time', placeholder: '14:30 or 2:30 PM' },
	keywords: ['military time converter', '24 hour to 12 hour', 'am pm converter'],
	related: ['timezone-converter', 'timestamp-converter', 'sleep-calculator', 'seconds-to-hhmmss'],
	run: async ({ text }) => {
		const t = text.trim().toLowerCase();
		const m24 = t.match(/^(\d{1,2})[:.h]?(\d{2})?\s*(am|pm)?$/);
		if (!m24) throw new Error('Enter a time like 14:30, 2:30 PM, 2300 or 9am.');
		let h = Number(m24[1]), mi = Number(m24[2] ?? 0);
		const ap = m24[3];
		if (mi > 59 || h > 24) throw new Error('Hours must be 0–24 and minutes 0–59.');
		if (ap === 'pm' && h < 12) h += 12;
		if (ap === 'am' && h === 12) h = 0;
		if (h === 24) h = 0;
		const h12 = h % 12 === 0 ? 12 : h % 12;
		const suffix = h < 12 ? 'AM' : 'PM';
		const spoken = `${h12} ${['oh', 'oh', 'oh', 'oh', 'oh', 'oh', 'oh', 'oh', 'oh', 'oh', ''][Math.floor(mi / 10) > 1 ? 1 : 0]} ${mi === 0 ? "hundred hours" : `${mi < 10 ? 'oh ' + mi : mi}`}`.replace(/\s+/g, ' ');
		return {
			text: `24-hour: ${String(h).padStart(2, '0')}:${String(mi).padStart(2, '0')}${h === 0 && mi === 0 ? ' (midnight)' : ''}\n12-hour: ${h12}:${String(mi).padStart(2, '0')} ${suffix}\nMilitary spoken: ${h === 0 ? 'zero hundred' : spoken}${h === 0 ? ' hours' : ''}\nMinutes since midnight: ${h * 60 + mi}`,
			stats: [{ label: '24-hour', value: `${String(h).padStart(2, '0')}:${String(mi).padStart(2, '0')}` }, { label: '12-hour', value: `${h12}:${String(mi).padStart(2, '0')} ${suffix}` }, { label: 'Since midnight', value: `${h * 60 + mi} min` }, { label: 'Period', value: h < 12 ? 'AM' : 'PM' }]
		};
	}
});

export const hms = q({
	slug: 'seconds-to-hhmmss',
	name: 'Seconds ↔ HH:MM:SS ↔ Hours Converter',
	cat: 'converter',
	tag: 'Convert seconds to hours:minutes:seconds, decimal hours to minutes, minutes to seconds.',
	input: BARE,
	keywords: ['seconds to hours', 'hh:mm:ss converter', 'decimal hours to minutes', 'timesheet converter'],
	options: [
		{ id: 'mode', label: 'Convert', type: 'select', default: 's2hms', options: [{ value: 's2hms', label: 'Seconds → HH:MM:SS' }, { value: 'hms2s', label: 'HH:MM:SS → seconds' }, { value: 'dec2hms', label: 'Decimal hours → HH:MM:SS' }, { value: 'min2hms', label: 'Minutes → HH:MM:SS' }] },
		{ id: 'value', label: 'Value', type: 'number', default: 5400 },
		{ id: 'h', label: 'Hours (HH:MM:SS mode)', type: 'number', default: 1, min: 0 },
		{ id: 'm', label: 'Minutes (HH:MM:SS mode)', type: 'number', default: 30, min: 0, max: 59 },
		{ id: 's', label: 'Seconds (HH:MM:SS mode)', type: 'number', default: 0, min: 0, max: 59 }
	],
	related: ['military-time-converter', 'timestamp-converter', 'time-duration-addition', 'timezone-converter'],
	run: async ({ options }) => {
		const pad = (n: number) => String(Math.floor(n)).padStart(2, '0');
		const fmtHms = (sec: number) => `${Math.floor(sec / 3600)}:${pad((sec % 3600) / 60)}:${pad(sec % 60)}`;
		let sec: number;
		if (options.mode === 'hms2s') sec = num(options.h, 'hours', 0) * 3600 + num(options.m, 'minutes', 0) * 60 + num(options.s, 'seconds', 0);
		else if (options.mode === 'dec2hms') sec = num(options.value, 'value') * 3600;
		else if (options.mode === 'min2hms') sec = num(options.value, 'value') * 60;
		else sec = num(options.value, 'value');
		const out = fmtHms(sec);
		return {
			text: `${out}\n= ${round(sec, 3)} seconds\n= ${round(sec / 60, 4)} minutes\n= ${round(sec / 3600, 5)} decimal hours\n= ${round(sec / 86400, 6)} days\n\nTimesheet tip: 7 h 45 m = 7.75 decimal hours. ${fmtHms(sec)} → multiply hours by rate.`,
			stats: [{ label: 'HH:MM:SS', value: out }, { label: 'Seconds', value: String(round(sec, 2)) }, { label: 'Decimal hours', value: String(round(sec / 3600, 4)) }, { label: 'Minutes', value: String(round(sec / 60, 2)) }]
		};
	}
});

export const timeDurationAdd = q({
	slug: 'time-duration-addition',
	name: 'Add / Subtract Time Durations',
	cat: 'converter',
	tag: 'Total up a timesheet — add HH:MM and MM:SS entries, optionally subtract.',
	input: { mode: 'text', label: 'One duration per line (e.g. 1:45 or 90m)', placeholder: '1:45\n2:30\n0:45' },
	options: [{ id: 'mode', label: 'Mode', type: 'select', default: 'add', options: [{ value: 'add', label: 'Add all durations' }, { value: 'sub', label: 'Subtract each after the first from the first' }] }],
	related: ['seconds-to-hhmmss', 'military-time-converter', 'timesheet-calculator', 'timestamp-converter'],
	run: async ({ text, options }) => {
		const lines = text.split(/\n+/).map((l) => l.trim()).filter(Boolean);
		if (!lines.length) throw new Error('Add durations like 1:45 (h:mm) or 90m.');
		const secs = lines.map((l) => {
			if (/^\d+(\.\d+)?\s*h$/i.test(l)) return parseFloat(l) * 3600;
			if (/^\d+(\.\d+)?\s*m(in)?$/i.test(l)) return parseFloat(l) * 60;
			if (/^\d+(\.\d+)?\s*s(ec)?$/i.test(l)) return parseFloat(l);
			const p = l.split(':').map(Number);
			if (p.length === 3) return p[0] * 3600 + p[1] * 60 + p[2];
			if (p.length === 2) return p[0] * 3600 + p[1] * 60;
			const n = Number(l);
			if (!isFinite(n)) throw new Error(`Can't read "${l}" — use H:MM, HH:MM:SS, 90m, 1.5h or 45s.`);
			return n;
		});
		const total = options.mode === 'sub' ? secs[0] - secs.slice(1).reduce((s, x) => s + x, 0) : secs.reduce((s, x) => s + x, 0);
		const neg = total < 0;
		const a = Math.abs(Math.round(total));
		const out = `${Math.floor(a / 3600)}:${String(Math.floor((a % 3600) / 60)).padStart(2, '0')}:${String(a % 60).padStart(2, '0')}`;
		return {
			text: `${lines.length} entries · ${String(options.mode) === 'sub' ? 'subtraction' : 'sum'} = ${neg ? '−' : ''}${out}\n= ${round(total / 3600, 3)} decimal hours\n= ${Math.round(total / 60)} minutes\n\nEntries: ${lines.join(' + ')}`,
			stats: [{ label: 'Total', value: `${neg ? '−' : ''}${out}` }, { label: 'Decimal hours', value: String(round(total / 3600, 3)) }, { label: 'Minutes', value: String(Math.round(total / 60)) }, { label: 'Entries', value: String(lines.length) }]
		};
	}
});

export const timesheetCalc = q({
	slug: 'timesheet-calculator',
	name: 'Timesheet & Overtime Pay Calculator',
	cat: 'converter',
	tag: 'Hours worked from in/out times, minus breaks, with overtime and pay.',
	input: { mode: 'text', label: 'One day per line: in, out (e.g. 09:00, 18:00)', placeholder: '09:00, 18:00\n09:30, 17:00' },
	options: [
		{ id: 'break', label: 'Unpaid break per day (minutes)', type: 'number', default: 30, min: 0, max: 240 },
		{ id: 'rate', label: 'Hourly rate (₹)', type: 'number', default: 500, min: 0 },
		{ id: 'ot', label: 'Overtime after (hours/day)', type: 'number', default: 8, min: 1, max: 16 },
		{ id: 'otmult', label: 'Overtime multiplier', type: 'number', default: 1.5, min: 1, max: 3, step: 0.25 }
	],
	related: ['time-duration-addition', 'seconds-to-hhmmss', 'take-home-salary-calculator', 'military-time-converter'],
	run: async ({ text, options }) => {
		const toMin = (s: string) => { const m = s.trim().match(/^(\d{1,2})[:.](\d{2})\s*(am|pm)?$/i); if (!m) return NaN; let h = Number(m[1]); const ap = (m[3] || '').toLowerCase(); if (ap === 'pm' && h < 12) h += 12; if (ap === 'am' && h === 12) h = 0; return h * 60 + Number(m[2]); };
		const days = text.split(/\n+/).map((l) => l.split(/[-,|]/).map((p) => toMin(p))).filter((p) => p.length >= 2 && isFinite(p[0]) && isFinite(p[1]));
		if (!days.length) throw new Error('Add lines like: 09:00, 18:00');
		const brk = num(options.break, 'break', 30);
		const rate = num(options.rate, 'rate', 0);
		const otAfter = num(options.ot, 'overtime threshold', 8) * 60;
		const otMult = num(options.otmult, 'multiplier', 1.5);
		let totalMin = 0, otMin = 0;
		const rows: string[] = [];
		for (const [a, b] of days) {
			let mins = b - a; if (mins < 0) mins += 1440;
			let work = Math.max(0, mins - brk);
			const ot = Math.max(0, work - otAfter);
			totalMin += work; otMin += ot;
			work = Math.round(work);
			rows.push(`${Math.floor(work / 60)}h ${work % 60}m${ot ? ` (incl. ${round(ot / 60, 2)}h OT)` : ''}`);
		}
		const regular = totalMin - otMin;
		const pay = (regular / 60) * rate + (otMin / 60) * rate * otMult;
		return {
			text: `${days.length} days · break ${brk} min/day\n\n${rows.map((r, i) => `Day ${i + 1}: ${r}`).join('\n')}\n\nTotal: ${Math.floor(totalMin / 60)}h ${Math.round(totalMin % 60)}m (${round(totalMin / 60, 2)} decimal hours)\nRegular: ${round(regular / 60, 2)}h · Overtime: ${round(otMin / 60, 2)}h ×${otMult}\nPay: ₹${fmt(pay, 0)} at ₹${fmt(rate, 0)}/h`,
			stats: [{ label: 'Total hours', value: `${round(totalMin / 60, 2)} h` }, { label: 'Overtime', value: `${round(otMin / 60, 2)} h` }, { label: 'Gross pay', value: `₹${fmt(pay, 0)}` }, { label: 'Days', value: String(days.length) }]
		};
	}
});

export const dmsConverter = q({
	slug: 'dms-converter',
	name: 'Decimal Degrees ↔ DMS (Latitude/Longitude)',
	cat: 'converter',
	tag: 'Convert GPS coordinates between decimal degrees and degrees-minutes-seconds.',
	input: { mode: 'text', label: 'Coordinates — e.g. 23.2599, 77.4126 or 23°15\'36"N 77°24\'45"E', placeholder: '23.2599, 77.4126' },
	keywords: ['dms converter', 'degrees minutes seconds', 'gps coordinates converter'],
	related: ['unit-converter', 'any-base-converter', 'timezone-converter', 'seconds-to-hhmmss'],
	run: async ({ text }) => {
		const dms = text.match(/(\d+)\s*°\s*(\d+)?\s*['′]?\s*([\d.]+)?\s*["″]?\s*([NSEW])/gi);
		if (dms && dms.length >= 2) {
			const vals = dms.map((s) => { const m = s.match(/(\d+)\s*°\s*(\d+)?\s*['′]?\s*([\d.]+)?\s*["″]?\s*([NSEW])/i)!; const dd = Number(m[1]) + Number(m[2] || 0) / 60 + Number(m[3] || 0) / 3600; return /[SW]/i.test(m[4]) ? -dd : dd; });
			return {
				text: `DMS → decimal: ${vals[0].toFixed(6)}, ${vals[1].toFixed(6)}\nGoogle Maps: https://maps.google.com/?q=${vals[0].toFixed(6)},${vals[1].toFixed(6)}\n\nRemember: latitude N/S first (±90), longitude E/W second (±180).`,
				stats: [{ label: 'Latitude', value: vals[0].toFixed(6) }, { label: 'Longitude', value: vals[1].toFixed(6) }, { label: 'Format', value: 'Decimal' }, { label: 'Sign', value: vals[0] >= 0 ? 'N' : 'S' }]
			};
		}
		const parts = text.split(/[,\s]+/).map(Number).filter((n) => isFinite(n));
		if (parts.length < 2) throw new Error('Enter coordinates like 23.2599, 77.4126 or 23°15\'36"N 77°24\'45"E.');
		const conv = (v: number, pos: string, neg: string) => {
			const a = Math.abs(v);
			const d = Math.floor(a);
			const mFull = (a - d) * 60;
			const m = Math.floor(mFull);
			const s = ((mFull - m) * 60).toFixed(2);
			return `${d}°${m}'${s}"${v >= 0 ? pos : neg}`;
		};
		const lat = conv(parts[0], 'N', 'S'), lon = conv(parts[1], 'E', 'W');
		return {
			text: `${parts[0].toFixed(6)}, ${parts[1].toFixed(6)}\n→ DMS: ${lat} ${lon}\n→ DDM: ${Math.abs(parts[0]).toFixed(4)}°${parts[0] >= 0 ? 'N' : 'S'}, ${Math.abs(parts[1]).toFixed(4)}°${parts[1] >= 0 ? 'E' : 'W'}\n→ Google Maps: https://maps.google.com/?q=${parts[0]},${parts[1]}`,
			stats: [{ label: 'Latitude DMS', value: lat }, { label: 'Longitude DMS', value: lon }, { label: 'Decimal', value: `${parts[0].toFixed(4)}, ${parts[1].toFixed(4)}` }, { label: 'Format', value: 'DMS' }]
		};
	}
});

export const baseConverterExtended = q({
	slug: 'any-base-converter',
	name: 'Any Base Converter (Binary, Octal, Hex, Base 36…)',
	cat: 'converter',
	tag: 'Convert numbers between any two bases from 2 to 36 — big integers supported.',
	input: { mode: 'text', label: 'Number to convert', placeholder: '255 or FF or 11111111' },
	options: [
		{ id: 'from', label: 'From base (2–36)', type: 'number', default: 10, min: 2, max: 36 },
		{ id: 'to', label: 'To base (2–36)', type: 'number', default: 16, min: 2, max: 36 }
	],
	keywords: ['base converter', 'base 36', 'hex to binary', 'arbitrary base conversion'],
	related: ['number-base', 'binary-converter', 'text-to-hex', 'bytes-converter'],
	run: async ({ text, options }) => {
		const digits = '0123456789abcdefghijklmnopqrstuvwxyz';
		const from = Math.round(num(options.from, 'from base', 10)), to = Math.round(num(options.to, 'to base', 16));
		if (from < 2 || from > 36 || to < 2 || to > 36) throw new Error('Bases must be between 2 and 36.');
		const s = text.trim().toLowerCase().replace(/^0x/, from === 16 ? '' : '0x').replace(/^0b/, from === 2 ? '' : '0b');
		if (!s) throw new Error('Type a number to convert.');
		let big = 0n;
		const fb = BigInt(from);
		for (const ch of s) {
			const d = digits.indexOf(ch);
			if (d < 0 || d >= from) throw new Error(`"${ch}" is not a valid digit in base ${from}.`);
			big = big * fb + BigInt(d);
		}
		const tb = BigInt(to);
		let out = '';
		let n = big;
		if (n === 0n) out = '0';
		while (n > 0n) { out = digits[Number(n % tb)] + out; n = n / tb; }
		return {
			text: `Binary:   ${big.toString(2)}\nOctal:    ${big.toString(8)}\nDecimal:  ${big.toString(10)}\nHex:      ${big.toString(16).toUpperCase()}\nBase ${to}: ${out.toUpperCase()}\n\n${s.toUpperCase()} (base ${from}) = ${out.toUpperCase()} (base ${to}) = ${big.toString(10)} decimal`,
			stats: [{ label: 'Result', value: out.toUpperCase() }, { label: 'Decimal', value: big.toString(10) }, { label: 'Hex', value: big.toString(16).toUpperCase() }, { label: 'Binary', value: big.toString(2).slice(0, 24) + (big.toString(2).length > 24 ? '…' : '') }]
		};
	}
});

export const webColorNames = q({
	slug: 'color-name-finder',
	name: 'CSS Color Name Finder',
	cat: 'converter',
	tag: 'Find the closest CSS named colour to any HEX — and see all named matches.',
	input: { mode: 'text', label: 'HEX colour', placeholder: '#8b70f0' },
	keywords: ['css color names', 'color name finder', 'named colors'],
	related: ['hex-to-rgb-converter', 'color-converter', 'color-scheme-generator', 'cmyk-converter'],
	run: async ({ text }) => {
		const m = text.trim().match(/^#?([0-9a-f]{6}|[0-9a-f]{3})$/i);
		if (!m) throw new Error('Enter a HEX colour like #8b70f0.');
		const h = m[1].length === 3 ? m[1].split('').map((c) => c + c).join('') : m[1];
		const r = parseInt(h.slice(0, 2), 16), g = parseInt(h.slice(2, 4), 16), b = parseInt(h.slice(4, 6), 16);
		const names: Record<string, string> = { black: '#000000', white: '#ffffff', red: '#ff0000', green: '#008000', lime: '#00ff00', blue: '#0000ff', yellow: '#ffff00', cyan: '#00ffff', aqua: '#00ffff', magenta: '#ff00ff', fuchsia: '#ff00ff', gray: '#808080', grey: '#808080', silver: '#c0c0c0', maroon: '#800000', olive: '#808000', purple: '#800080', teal: '#008080', navy: '#000080', orange: '#ffa500', pink: '#ffc0cb', hotpink: '#ff69b4', deeppink: '#ff1493', violet: '#ee82ee', indigo: '#4b0082', blueviolet: '#8a2be2', slateblue: '#6a5acd', mediumpurple: '#9370db', rebeccapurple: '#663399', coral: '#ff7f50', tomato: '#ff6347', orangeRed: '#ff4500', gold: '#ffd700', khaki: '#f0e68c', beige: '#f5f5dc', ivory: '#fffff0', lavender: '#e6e6fa', plum: '#dda0dd', orchid: '#da70d6', salmon: '#fa8072', lightcoral: '#f08080', crimson: '#dc143c', firebrick: '#b22222', brown: '#a52a2a', sienna: '#a0522d', chocolate: '#d2691e', peru: '#cd853f', sandybrown: '#f4a460', tan: '#d2b48c', wheat: '#f5deb3', forestgreen: '#228b22', seagreen: '#2e8b57', mediumseagreen: '#3cb371', darkgreen: '#006400', limegreen: '#32cd32', yellowgreen: '#9acd32', springgreen: '#00ff7f', turquoise: '#40e0d0', darkcyan: '#008b8b', steelblue: '#4682b4', royalblue: '#4169e1', dodgerblue: '#1e90ff', deepskyblue: '#00bfff', skyblue: '#87ceeb', lightblue: '#add8e6', powderblue: '#b0e0e6', midnightblue: '#191970', darkslateblue: '#483d8b', slateGray: '#708090', lightgray: '#d3d3d3', darkgray: '#a9a9a9', dimgray: '#696969', gainsboro: '#dcdcdc', whitesmoke: '#f5f5f5', snow: '#fffafa', ghostwhite: '#f8f8ff', aliceblue: '#f0f8ff', seashell: '#fff5ee', linen: '#faf0e6', oldlace: '#fdf5e6', cornsilk: '#fff8dc', moccasin: '#ffe4b5', peachpuff: '#ffdab9', lightpink: '#ffb6c1', mistyrose: '#ffe4e1', thistle: '#d8bfd8', mediumvioletred: '#c71585', darkmagenta: '#8b008b', darkviolet: '#9400d3', mediumorchid: '#ba55d3', darkorchid: '#9932cc', chartreuse: '#7fff00', greenyellow: '#adff2f', teal2: '#008080', aquamarine: '#7fffd4', palegreen: '#98fb98', lightgreen: '#90ee90', darkolivegreen: '#556b2f', olivedrab: '#6b8e23', darkorange: '#ff8c00', darkgoldenrod: '#b8860b' };
		const hexOf = (n: string) => { const c = names[n]; const hx = c.slice(1); return [parseInt(hx.slice(0, 2), 16), parseInt(hx.slice(2, 4), 16), parseInt(hx.slice(4, 6), 16)]; };
		const scored = Object.keys(names).filter((n) => !/\d/.test(n)).map((n) => { const [nr, ng, nb] = hexOf(n); return { n, d: Math.sqrt((nr - r) ** 2 + (ng - g) ** 2 + (nb - b) ** 2), hex: names[n] }; }).sort((a, b) => a.d - b.d);
		return {
			text: `Your colour: #${h.toUpperCase()} (${r}, ${g}, ${b})\nClosest CSS named colours:\n${scored.slice(0, 8).map((s, i) => `${i + 1}. ${s.n} — ${s.hex} (Δ ${Math.round(s.d)})`).join('\n')}`,
			html: `<div style="display:flex;gap:8px;flex-wrap:wrap">${[`#${h}`, ...scored.slice(0, 5).map((s) => s.hex)].map((c, i) => `<div style="text-align:center"><div style="width:64px;height:44px;border-radius:10px;background:${c};border:1px solid var(--border)"></div><div style="font-size:11px;margin-top:4px">${i === 0 ? 'Yours' : scored[i - 1].n}</div></div>`).join('')}</div>`,
			stats: [{ label: 'Closest name', value: scored[0].n }, { label: 'Named colour', value: scored[0].hex }, { label: 'Distance', value: String(Math.round(scored[0].d)) }, { label: 'Your hex', value: `#${h.toUpperCase()}` }]
		};
	}
});

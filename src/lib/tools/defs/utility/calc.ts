import { defineTool } from '../../engine';
import { formatBytes } from '$lib/utils/format';

/* ------------------------------------------------------------------ */
/*  File size / transfer time calculator                                 */
/* ------------------------------------------------------------------ */

const UNITS: { id: string; label: string; bytes: number }[] = [
	{ id: 'B', label: 'Bytes (B)', bytes: 1 },
	{ id: 'KB', label: 'Kilobytes (KB = 1024 B)', bytes: 1024 },
	{ id: 'MB', label: 'Megabytes (MB = 1024² B)', bytes: 1024 ** 2 },
	{ id: 'GB', label: 'Gigabytes (GB = 1024³ B)', bytes: 1024 ** 3 },
	{ id: 'TB', label: 'Terabytes (TB = 1024⁴ B)', bytes: 1024 ** 4 }
];
const SPEEDS: { id: string; label: string; mbps: number }[] = [
	{ id: '1', label: '1 Mbps — slow mobile', mbps: 1 },
	{ id: '5', label: '5 Mbps — basic broadband', mbps: 5 },
	{ id: '25', label: '25 Mbps — average home', mbps: 25 },
	{ id: '100', label: '100 Mbps — fast fibre', mbps: 100 },
	{ id: '500', label: '500 Mbps — gigabit', mbps: 500 },
	{ id: '1000', label: '1 Gbps — gigabit+', mbps: 1000 }
];

function humanTime(seconds: number): string {
	if (seconds < 1) return `${Math.round(seconds * 1000)} ms`;
	if (seconds < 60) return `${seconds.toFixed(1)} s`;
	if (seconds < 3600) return `${Math.floor(seconds / 60)} min ${Math.round(seconds % 60)} s`;
	return `${(seconds / 3600).toFixed(1)} h`;
}

export const fileSizeCalculator = defineTool({
	slug: 'file-size-calculator',
	name: 'File Size & Transfer Time Calculator',
	category: 'utility',
	tagline: 'Convert between B / KB / MB / GB and see how long an upload or download takes.',
	description: 'Convert file sizes and estimate upload/download times for different connection speeds in your browser. Free, no signup.',
	answer: "Poke's File Size Calculator converts a size between bytes, KB, MB, GB and TB (binary units) and shows exactly how long it takes to transfer at common connection speeds — useful for upload limits and download estimates. Runs entirely in your browser, free.",
	keywords: ['file size calculator', 'mb to gb', 'upload time calculator', 'download time', 'file size converter'],
	input: { mode: 'text', optional: true, label: 'File size (number, e.g. 250)', placeholder: '250' },
	options: [
		{ id: 'unit', label: 'Unit', type: 'select', default: 'MB', options: UNITS.map((u) => ({ value: u.id, label: u.label })) },
		{ id: 'speed', label: 'Connection', type: 'select', default: '25', options: SPEEDS.map((s) => ({ value: s.id, label: s.label })) }
	],
	related: ['unit-converter', 'file-info', 'timezone-converter', 'random-number'],
	faq: [
		{ q: 'Why does my 100 MB file show as 95.4 MB?', a: 'Poke uses binary units (1 KB = 1024 bytes), the same way Windows reports sizes. Drive makers use decimal units (1 KB = 1000 bytes), which is why the same file shows smaller on a computer.' },
		{ q: 'Does the transfer estimate include overhead?', a: 'It is a pure throughput estimate — real-world speed also depends on Wi-Fi, server load and TCP overhead, so treat it as a lower bound.' }
	],
	async run({ text, options }) {
		const raw = text.trim().replace(/,/g, '');
		if (!raw) throw new Error('Type a file size first, e.g. 250 (with unit MB).');
		const n = Number(raw);
		if (!isFinite(n) || n < 0) throw new Error('Enter a positive number, e.g. 1.5 or 250.');
		const unit = UNITS.find((u) => u.id === options.unit) ?? UNITS[2];
		const bytes = n * unit.bytes;
		const speed = SPEEDS.find((s) => s.id === String(options.speed)) ?? SPEEDS[3];
		const mbps = speed.mbps;
		// Mbps is megabits/sec → bytes/sec = mbps * 1e6 / 8
		const seconds = (bytes * 8) / (mbps * 1e6);
		const rows: [string, string][] = [
			['Bytes', `${Math.round(bytes).toLocaleString()} B`],
			['KB (÷1024)', formatBytes(bytes)],
			['MB', `${(bytes / 1024 ** 2).toFixed(4)} MB`],
			['GB', `${(bytes / 1024 ** 3).toFixed(6)} GB`],
			['MB (decimal, drive label)', `${(bytes / 1e6).toFixed(4)} MB`]
		];
		const tbl = rows.map(([k, v]) => `<tr><td style="padding:6px 14px 6px 0;color:var(--muted)">${k}</td><td style="font-family:var(--font-mono)">${v}</td></tr>`).join('');
		const times = SPEEDS.map((s) => `<tr><td style="padding:6px 14px 6px 0;color:var(--muted)">${s.label}</td><td style="font-family:var(--font-mono)">${humanTime((bytes * 8) / (s.mbps * 1e6))}</td></tr>`).join('');
		return {
			text: rows.map(([k, v]) => `${k}: ${v}`).join('\n') + `\n\nAt ${speed.label}: ${humanTime(seconds)}`,
			html: `<table style="border-collapse:collapse;font-size:13px">${tbl}</table><h4 style="margin:14px 0 6px;font-size:13px;font-weight:700">Transfer time</h4><table style="border-collapse:collapse;font-size:13px">${times}</table>`,
			stats: [{ label: 'Input', value: `${n} ${unit.id}` }, { label: `At ${speed.label}`, value: humanTime(seconds) }]
		};
	}
});

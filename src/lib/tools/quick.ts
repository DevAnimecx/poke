import { defineTool } from './engine';
import type { CategoryId, FaqItem, OptionDef, ToolContext, ToolDef, ToolOutput } from './types';

export interface Quick {
	slug: string;
	name: string;
	cat: CategoryId;
	/** Short tagline shown on cards. */
	tag: string;
	keywords?: string[];
	related?: string[];
	input?: ToolDef['input'];
	options?: OptionDef[];
	faq?: FaqItem[];
	heavy?: boolean;
	desc?: string;
	answer?: string;
	run: (ctx: ToolContext) => Promise<ToolOutput>;
}

/**
 * Compact tool factory: fills in the SEO description/answer boilerplate so a
 * small tool definition stays focused on what it actually does.
 */
export function q(s: Quick): ToolDef {
	const description =
		s.desc ?? `${s.name} — ${s.tag} Free, private and instant: it runs 100% in your browser with no uploads and no signup.`;
	const answer =
		s.answer ??
		`${s.name}: ${s.tag} Everything runs locally in your browser — your data is never uploaded, there is no signup, and it works offline. Free, instant results.`;
	return defineTool({
		slug: s.slug,
		name: s.name,
		category: s.cat,
		tagline: s.tag,
		description,
		answer,
		keywords: s.keywords ?? [s.name.toLowerCase()],
		input: s.input ?? { mode: 'text', optional: true, label: 'Your input' },
		options: s.options,
		faq: s.faq,
		related: s.related,
		heavy: s.heavy,
		run: s.run
	});
}

/** Option-only (no textarea, no dropzone) calculator input. */
export const BARE: ToolDef['input'] = { mode: 'text', optional: true, bare: true, label: '' };

/** Parse a numeric option / text value, with a helpful error. */
export function num(v: unknown, label: string, fallback?: number): number {
	if (v === '' || v === null || v === undefined) {
		if (fallback !== undefined) return fallback;
		throw new Error(`Enter ${label}.`);
	}
	const n = typeof v === 'number' ? v : Number(String(v).replace(/[, ]/g, ''));
	if (!isFinite(n)) {
		if (fallback !== undefined) return fallback;
		throw new Error(`${label} must be a number.`);
	}
	return n;
}

/** Format a money/number value with fixed decimals and thousands separators. */
export function fmt(n: number, decimals = 2): string {
	if (!isFinite(n)) return '—';
	return n.toLocaleString('en-IN', { minimumFractionDigits: decimals, maximumFractionDigits: decimals });
}

/** Round to N decimals. */
export function round(n: number, d = 2): number {
	const f = 10 ** d;
	return Math.round(n * f) / f;
}

/** Escape text for safe HTML embedding. */
export function esc(s: string): string {
	return String(s)
		.replaceAll('&', '&amp;')
		.replaceAll('<', '&lt;')
		.replaceAll('>', '&gt;')
		.replaceAll('"', '&quot;')
		.replaceAll("'", '&#39;');
}

/** Build a simple HTML table from rows (already-escaped values). */
export function tableHtml(headers: string[], rows: (string | number)[][]): string {
	const th = headers.map((h) => `<th style="text-align:left;padding:6px 12px 6px 0;color:var(--muted);font-weight:600">${h}</th>`).join('');
	const tr = rows
		.map((r) => `<tr>${r.map((c) => `<td style="padding:5px 12px 5px 0;border-top:1px solid var(--border)">${c}</td>`).join('')}</tr>`)
		.join('');
	return `<table style="border-collapse:collapse;width:100%;font-size:13px"><thead><tr>${th}</tr></thead><tbody>${tr}</tbody></table>`;
}

import { defineTool } from '../../engine';
import type { CategoryId, OptionDef, ToolContext, ToolDef, ToolOutput } from '../../types';

/**
 * Ultra-compact factory for the v2.4 tool wave. Keeps each tool to ~6 lines:
 * SEO description/answer/faq boilerplate is filled in automatically (gen-meta
 * also derives an FAQ for tools without one).
 */
export interface T2 {
	slug: string;
	name: string;
	cat: CategoryId;
	tag: string;
	kw?: string[];
	rel?: string[];
	input?: ToolDef['input'];
	options?: OptionDef[];
	heavy?: boolean;
	/** Served live from a free public API (not a local computation). */
	live?: boolean;
	/** Extra per-tool "smart" phrasing used on listing cards. */
	run: (ctx: ToolContext) => Promise<ToolOutput>;
}

export function t2(s: T2): ToolDef {
	const slugSpaced = s.slug.replaceAll('-', ' ');
	return defineTool({
		slug: s.slug,
		name: s.name,
		category: s.cat,
		tagline: s.tag,
		description: `${s.name} — ${s.tag} Free, private and instant: it runs 100% in your browser with no uploads and no signup.`.slice(0, 168),
		answer: `${s.name}: ${s.tag} It runs locally in your browser — no upload, no signup, works offline and stays free.`,
		keywords: s.kw ?? [slugSpaced, `${slugSpaced} online`, `free ${slugSpaced}`],
		input: s.input ?? { mode: 'text', label: 'Your input' },
		options: s.options,
		related: s.rel,
		heavy: s.heavy,
		live: s.live,
		run: s.run
	});
}

export const TEXT: ToolDef['input'] = { mode: 'text', label: 'Your text' };
export const TEXT_OPT: ToolDef['input'] = { mode: 'text', optional: true, label: 'Your input' };
export const BARE2: ToolDef['input'] = { mode: 'text', optional: true, bare: true, label: '' };
export const FILE: ToolDef['input'] = { label: 'Drop your file' };

/** sha256 hex via Web Crypto. */
export async function sha256Hex(s: string): Promise<string> {
	const d = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s));
	return [...new Uint8Array(d)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

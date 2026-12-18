import data from '$lib/generated/tool-index.json';

/** Lightweight tool record available everywhere (cards, search, navigation). */
export interface ToolIndexEntry {
	slug: string;
	name: string;
	category: string;
	tagline: string;
	keywords: string[];
	related: string[];
	heavy: boolean;
	/** True when the tool calls a free public API (weather, DNS, Wikipedia…). */
	live?: boolean;
}

/** Full per-tool metadata, loaded only on that tool's page. */
export interface ToolMeta extends ToolIndexEntry {
	description: string;
	answer: string;
	seoTitle: string;
	seoDescription: string;
	faq: { q: string; a: string }[];
	steps: string[] | null;
	input: { mode?: 'file' | 'text'; optional?: boolean; bare?: boolean; single?: boolean; label?: string; hint?: string; accept?: string; multiple?: boolean; minFiles?: number; maxFiles?: number; placeholder?: string };
	options: { id: string; label: string; type: string; default: any; options?: { value: string; label: string }[] | 'UNIT_DYNAMIC'; placeholder?: string; suffix?: string; min?: number; max?: number; step?: number | string; hint?: string }[];
}

export interface CategoryMeta {
	id: string;
	name: string;
	blurb: string;
	icon: string;
	intro?: string;
	faqs?: { q: string; a: string }[];
}

export const META: { count: number; categories: CategoryMeta[]; tools: ToolIndexEntry[] } = data as any;
export const TOOLS: ToolIndexEntry[] = META.tools;
export const CATS: CategoryMeta[] = META.categories;

const bySlug = new Map(TOOLS.map((t) => [t.slug, t]));
export function metaOf(slug: string): ToolIndexEntry | undefined {
	return bySlug.get(slug);
}
export function catOf(id: string): CategoryMeta {
	return CATS.find((c) => c.id === id) ?? { id, name: id, blurb: '', icon: 'tool' };
}
export function toolsIn(cat: string): ToolIndexEntry[] {
	return TOOLS.filter((t) => t.category === cat);
}
export interface SearchHit { tool: ToolIndexEntry; score: number }

/**
 * Smart synonyms: everyday words → words that appear in tool names/keywords.
 * Lets "make pdf smaller" find Compress PDF and "pic to icon" find Favicon Generator.
 */
const SYNONYMS: Record<string, string[]> = {
	shrink: ['compress', 'reduce'], smaller: ['compress', 'resize'], reduce: ['compress'], compress: ['shrink'],
	pic: ['image', 'photo'], pics: ['image', 'photo'], picture: ['image', 'photo'], pictures: ['image', 'photo'], photo: ['image'],
	picturephone: ['image'], screenshot: ['image', 'screen'], snap: ['image'],
	pdf: ['pdf'], doc: ['document', 'word'], docs: ['document', 'word'], document: ['docx', 'pdf', 'word'],
	excel: ['xlsx', 'spreadsheet', 'sheet'], spreadsheet: ['xlsx', 'csv', 'sheet'], sheet: ['xlsx', 'csv'],
	slides: ['pptx', 'presentation'], presentation: ['pptx'],
	song: ['audio', 'mp3'], music: ['audio', 'mp3'], sound: ['audio'], voice: ['audio', 'mic', 'record'], mic: ['audio', 'record'],
	video: ['mp4', 'webm', 'gif'], movie: ['video', 'mp4'], clip: ['video'],
	zip: ['archive', 'compress'], unzip: ['archive', 'extract'], archive: ['zip', '7z', 'tar'],
	password: ['protect', 'encrypt', 'hash'], secret: ['encrypt', 'cipher'], lock: ['protect', 'password', 'encrypt'],
	qr: ['qr', 'barcode'], barcode: ['qr'],
	merge: ['combine', 'join'], combine: ['merge', 'join'], join: ['merge'],
	cut: ['trim', 'split', 'crop'], crop: ['cut', 'trim'], trim: ['cut', 'trim'],
	rotate: ['turn', 'flip'], flip: ['mirror', 'rotate'],
	convert: ['converter', 'to'], change: ['convert', 'converter'],
	calc: ['calculator'], calculate: ['calculator'], math: ['calculator'], money: ['calculator', 'loan', 'tax', 'gst'], loan: ['emi', 'loan'], emi: ['loan', 'emi'],
	tax: ['gst', 'income'], salary: ['salary', 'take-home', 'ctc'], gst: ['tax', 'gst'],
	count: ['counter', 'count'], words: ['word', 'count'], characters: ['character', 'counter'], letters: ['letter', 'count'],
	text: ['text', 'string'], fix: ['cleaner', 'formatter', 'fixer'], clean: ['cleaner', 'strip', 'remove'],
	code: ['json', 'html', 'css', 'js', 'base64', 'sql'], json: ['json'], base64: ['base64', 'encode'],
	random: ['generator', 'random'], generate: ['generator'], make: ['generator', 'create'], create: ['generator', 'make'],
	read: ['extract', 'ocr', 'to-text'], scan: ['ocr'], ocr: ['image-to-text', 'text'],
	audio: ['mp3', 'wav', 'audio'], volume: ['volume', 'loud'], loud: ['volume', 'booster'], loudness: ['normalize', 'volume'],
	markdown: ['md', 'markdown'], md: ['markdown'], csv: ['csv'], yaml: ['yaml'], xml: ['xml'],
	heic: ['heic', 'iphone'], iphone: ['heic'], avif: ['avif'], webp: ['webp'],
	watermark: ['watermark'], sign: ['sign', 'signature'], signature: ['signature', 'esign'],
	colour: ['color'], colour2: ['color']
};

/** Levenshtein distance capped at 2 — enough to forgive a single typo or transposition. */
function editDistance(a: string, b: string): number {
	if (Math.abs(a.length - b.length) > 2) return 3;
	const m = a.length, n = b.length;
	if (!m) return n; if (!n) return m;
	let prev = Array.from({ length: n + 1 }, (_, i) => i);
	for (let i = 1; i <= m; i++) {
		const cur = [i];
		for (let j = 1; j <= n; j++) {
			cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
		}
		prev = cur;
	}
	return prev[n];
}

/** Does any word in `hay` fuzzy-match `term` (edit distance ≤ 1–2 for longer terms)? */
function fuzzyHit(hayWords: string[], term: string): boolean {
	if (term.length < 4) return false;
	const max = term.length >= 7 ? 2 : 1;
	for (const w of hayWords) {
		if (Math.abs(w.length - term.length) <= max && w[0] === term[0] && editDistance(w, term) <= max) return true;
	}
	return false;
}

/**
 * Smart, fast client-side search over name, tagline, keywords and category.
 * Understands synonyms ("shrink pdf" → Compress PDF), handles small typos
 * ("compreess" → Compress PDF) and weighs exact/prefix name hits highest.
 */
export function searchTools(q: string, limit = 30): ToolIndexEntry[] {
	const query = q.trim().toLowerCase();
	if (!query) return [];
	const STOP = new Set(['a', 'an', 'the', 'my', 'me', 'i', 'to', 'in', 'of', 'for', 'with', 'and', 'or', 'how', 'can', 'do', 'get', 'make', 'make', 'created', 'create', 'want', 'need', 'online', 'free', 'best', 'tool', 'tools']);
	const rawTermsAll = query.split(/\s+/).filter(Boolean);
	// Drop pure filler words, but never drop everything ("to" alone is a real query only if it matches).
	const rawTerms = rawTermsAll.length > 1 ? rawTermsAll.filter((t) => !STOP.has(t)) : rawTermsAll;
	const terms = (rawTerms.length ? rawTerms : rawTermsAll).map((t) => [t, ...(SYNONYMS[t] ?? []).filter((s) => s !== t)]);
	const scored: SearchHit[] = [];
	for (const t of TOOLS) {
		const name = t.name.toLowerCase();
		const slug = t.slug.toLowerCase();
		const cat = t.category.toLowerCase();
		const all = `${name} ${slug} ${t.tagline} ${cat} ${t.keywords.join(' ')}`.toLowerCase();
		const words = all.split(/[^a-z0-9]+/).filter(Boolean);
		let score = 0;
		let matchedAll = true;
		for (let i = 0; i < terms.length; i++) {
			const alternatives = terms[i];
			const raw = alternatives[0];
			let best = 0;
			for (const term of alternatives) {
				if (term === raw) {
					// primary term: strict substring or fuzzy
					if (all.includes(term)) {
						let s = 1;
						if (name === term) s = 60;
						else if (name.startsWith(term)) s = 34;
						else if (name.includes(term)) s = 22;
						if (t.keywords.some((k) => k.toLowerCase() === term)) s += 14;
						else if (t.keywords.some((k) => k.toLowerCase().includes(term))) s += 9;
						if (slug.includes(term)) s += 6;
						if (cat.includes(term)) s += 3;
						best = Math.max(best, s);
					} else if (fuzzyHit(words, term)) {
						best = Math.max(best, 12);
					}
				} else if (all.includes(term)) {
					// synonym: weaker signal, only when the literal term missed
					best = Math.max(best, 7 + (name.includes(term) ? 4 : 0));
				}
			}
			if (best === 0) { matchedAll = false; break; }
			score += best;
		}
		if (matchedAll && score > 0) scored.push({ tool: t, score });
	}
	return scored.sort((a, b) => b.score - a.score || a.tool.name.localeCompare(b.tool.name)).slice(0, limit).map((s) => s.tool);
}

/** Natural-language helper for the command palette: what does this query look like the user wants? */
export function smartSuggest(q: string): { tools: ToolIndexEntry[]; retyped?: string } {
	const query = q.trim().toLowerCase();
	if (!query) return { tools: [] };
	// "png to jpg", "mp4 → mp3", "x->y" → try the canonical slug first
	const arrow = query.replace(/→|->|\bto\b|\bin\b/gi, ' ').replace(/\s+/g, '-').replace(/[^a-z0-9-]/g, '');
	const exact = bySlug.get(arrow) ?? bySlug.get(arrow.replace(/-$/, ''));
	if (exact) return { tools: [exact, ...searchTools(q, 10).filter((t) => t.slug !== exact.slug)] };
	const hits = searchTools(q, 24);
	if (hits.length === 1) return { tools: hits };
	// If the literal search found nothing, retry once without trailing punctuation / plural
	if (hits.length === 0) {
		const cleaned = query.replace(/[^a-z0-9\s]/g, ' ').replace(/\s+/g, ' ').trim();
		const h2 = searchTools(cleaned, 24);
		if (h2.length) return { tools: h2, retyped: cleaned };
		return { tools: [] };
	}
	return { tools: hits };
}

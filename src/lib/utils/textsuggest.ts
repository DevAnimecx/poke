/**
 * Content-aware tool suggestions for text pasted on the home page.
 * Looks at the *shape* of the text (JSON? CSV? URL? code? prose?) and returns
 * the text-mode tools that actually fit — most useful first.
 */
import { TOOLS, type ToolIndexEntry } from '$lib/meta';

export interface TextKind {
	id: string;
	label: string;
	icon: string;
	tools: string[];
}

const pick = (slugs: string[]): ToolIndexEntry[] =>
	slugs.map((s) => TOOLS.find((t) => t.slug === s)).filter((t): t is ToolIndexEntry => Boolean(t));

/** Classify pasted text and rank the best-fitting tools for it. */
export function suggestForText(raw: string): { kind: TextKind; tools: ToolIndexEntry[] } {
	const text = raw.trim();
	const firstLine = text.split(/\r?\n/)[0] ?? '';
	const lines = text.split(/\r?\n/).filter(Boolean);
	const len = text.length;

	// JSON
	if (/^[[{]/.test(text)) {
		try { JSON.parse(text); return { kind: { id: 'json', label: 'JSON detected', icon: 'code', tools: [] }, tools: pick(['json-formatter', 'json-to-yaml', 'json-to-csv', 'json-to-typescript', 'json-validator', 'json-to-env']) }; } catch { /* not valid json, keep going */ }
	}
	// JWT
	if (/^eyJ[\w-]+\.[\w-]+\.[\w-]+$/.test(text)) {
		return { kind: { id: 'jwt', label: 'JWT token detected', icon: 'key', tools: [] }, tools: pick(['jwt-decode', 'base64-encode', 'json-formatter', 'hash-text']) };
	}
	// data: URI / base64
	if (/^data:[\w/+.-]+;base64,/i.test(text)) {
		return { kind: { id: 'datauri', label: 'Data URI detected', icon: 'code', tools: [] }, tools: pick(['base64-to-image', 'base64-encode', 'image-to-base64', 'url-encode']) };
	}
	if (/^[A-Za-z0-9+/]{40,}={0,2}$/.test(text.replace(/\s+/g, ''))) {
		return { kind: { id: 'b64', label: 'Looks like Base64', icon: 'code', tools: [] }, tools: pick(['base64-to-image', 'base64-encode', 'text-to-hex', 'hash-text']) };
	}
	// URLs
	if (/^https?:\/\/\S+$/i.test(text)) {
		return { kind: { id: 'url', label: 'URL detected', icon: 'share', tools: [] }, tools: pick(['url-parser', 'url-encode', 'qr-code-generator', 'http-status-checker', 'dns-lookup', 'wikipedia-summary']) };
	}
	// HTML
	if (/^\s*<(!doctype|html|div|p|span|a|table|ul|h[1-6])\b/i.test(text)) {
		return { kind: { id: 'html', label: 'HTML detected', icon: 'code', tools: [] }, tools: pick(['html-to-markdown', 'html-formatter', 'html-to-text', 'html-entities', 'minify-html-inline']) };
	}
	// CSS
	if (/[.#]?[\w-]+\s*\{[^}]*:[^}]*;/.test(text) && !text.startsWith('{')) {
		return { kind: { id: 'css', label: 'CSS detected', icon: 'design', tools: [] }, tools: pick(['minify-css', 'css-variables-extractor', 'css-specificity-calculator', 'tailwind-to-css', 'css-gradient']) };
	}
	// CSV / TSV
	if (lines.length >= 2 && lines.slice(0, 4).every((l) => l.includes(',') || l.includes('\t')) && lines.length < 5000 && !/[{};]/.test(firstLine)) {
		const delim = firstLine.includes('\t') ? 'tab' : 'comma';
		return { kind: { id: 'csv', label: `Table data detected (${delim}-separated, ${lines.length} rows)`, icon: 'table', tools: [] }, tools: pick(['csv-to-json', 'csv-to-markdown', 'csv-to-html', 'text-to-table', 'csv-to-xlsx', 'csv-join-concat']) };
	}
	// Markdown
	if (/^(#{1,6}\s|\s*[-*+]\s|\s*\d+\.\s|>\s|```)/m.test(text)) {
		return { kind: { id: 'markdown', label: 'Markdown detected', icon: 'document', tools: [] }, tools: pick(['markdown-to-html', 'markdown-to-pdf', 'markdown-toc', 'markdown-table-formatter', 'word-count', 'html-to-markdown']) };
	}
	// code-ish
	if (/\b(function|const|let|var|def |class |import |return |SELECT |INSERT )/m.test(text) || text.includes('=>') || text.startsWith('#!')) {
		return { kind: { id: 'code', label: 'Code detected', icon: 'terminal', tools: [] }, tools: pick(['text-to-hex', 'base64-encode', 'word-count', 'remove-duplicate-lines', 'sort-lines', 'hash-text']) };
	}
	// emails
	if (lines.length && lines.every((l) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(l.trim()))) {
		return { kind: { id: 'emails', label: `${lines.length} email address${lines.length === 1 ? '' : 'es'} detected`, icon: 'share', tools: [] }, tools: pick(['extract-emails', 'sort-lines', 'remove-duplicate-lines', 'text-to-list']) };
	}
	// hex colours
	if (/^#?([0-9a-f]{3}|[0-9a-f]{6})$/i.test(text)) {
		return { kind: { id: 'color', label: 'Colour value detected', icon: 'palette', tools: [] }, tools: pick(['color-converter', 'color-shade-generator', 'contrast-checker', 'color-palette', 'color-name-finder']) };
	}
	// number(s)
	if (/^[-+]?\d[\d,.\s]*$/.test(text) && lines.length <= 50) {
		return { kind: { id: 'number', label: 'Numbers detected', icon: 'calculator', tools: [] }, tools: pick(['percentage-calculator', 'average-calculator', 'number-to-words', 'unit-converter', 'number-base', 'text-statistics']) };
	}
	// long prose
	if (len > 400) {
		return { kind: { id: 'prose', label: 'Long text detected', icon: 'document', tools: [] }, tools: pick(['word-count', 'text-summarize', 'reading-level-checker', 'paraphrase-tool', 'case-converter', 'find-replace', 'lecture-notes-cleaner']) };
	}
	return { kind: { id: 'text', label: 'Text detected', icon: 'document', tools: [] }, tools: pick(['word-count', 'case-converter', 'text-to-pdf', 'sort-lines', 'remove-duplicate-lines', 'find-replace', 'text-to-list', 'format-text']) };
}

/** A tiny label for the detected kind (used as a chip). */
export function textSummary(raw: string): string {
	const t = raw.trim();
	if (!t) return '';
	const words = (t.match(/\S+/g) ?? []).length;
	const lines = t.split(/\r?\n/).length;
	return `${t.length.toLocaleString()} chars · ${words.toLocaleString()} words · ${lines} line${lines === 1 ? '' : 's'}`;
}

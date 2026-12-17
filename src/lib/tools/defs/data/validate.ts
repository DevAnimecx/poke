import { defineTool } from '../../engine';

/* ------------------------------------------------------------------ */
/*  JSON Validator / Linter                                              */
/* ------------------------------------------------------------------ */

export const jsonValidator = defineTool({
	slug: 'json-validator',
	name: 'JSON Validator',
	category: 'data',
	tagline: 'Check JSON for syntax errors with the exact line, column and a pointer to what went wrong.',
	description: 'Validate JSON in your browser. Line/column error messages, duplicate-key and trailing-comma hints — no upload, no signup.',
	answer: "Poke's JSON Validator checks your JSON for syntax errors and tells you the exact line and column where parsing fails, plus common-mistake hints (trailing commas, single quotes, smart quotes, duplicate keys) — entirely in your browser. Nothing is uploaded — free.",
	keywords: ['json validator', 'validate json', 'json syntax checker', 'json linter', 'check json online'],
	input: { mode: 'text', label: 'Paste JSON to validate', placeholder: '{"name": "Poke", "free": true}' },
	options: [{ id: 'strict', label: 'Flag duplicate keys and trailing commas as errors', type: 'checkbox', default: true }],
	related: ['json-formatter', 'validate-json-schema', 'json-to-csv', 'json-to-yaml'],
	faq: [
		{ q: 'What makes JSON invalid?', a: 'The most common causes are a trailing comma before a } or ], single-quoted strings, unquoted keys, comments, smart quotes (“ ”) from a word processor, or a missing comma between items.' },
		{ q: 'Does it check JSON Lines?', a: 'No — the tool validates a single JSON document. For JSON Lines, validate each line separately (or wrap the lines in [ ] with commas).' }
	],
	async run({ text, options }) {
		const src = text.trim();
		if (!src) throw new Error('Paste some JSON first.');
		const errs: { line: number; col: number; msg: string }[] = [];
		const posOf = (idx: number) => {
			let line = 1, col = 1;
			for (let i = 0; i < idx && i < src.length; i++) { if (src[i] === '\n') { line++; col = 1; } else col++; }
			return { line, col };
		};
		let parsed: any;
		let valid = true;
		try {
			parsed = JSON.parse(src);
		} catch (e: any) {
			valid = false;
			const m = String(e?.message || e).match(/position (\d+)/);
			const m2 = String(e?.message || '').match(/line (\d+) column (\d+)/);
			let line = 1, col = 1;
			if (m2) { line = parseInt(m2[1], 10); col = parseInt(m2[2], 10); }
			else if (m) { const p = posOf(parseInt(m[1], 10)); line = p.line; col = p.col; }
			errs.push({ line, col, msg: String(e?.message || 'Invalid JSON').replace(/ in JSON at position \d+.*$/, '') });
		}
		// Suspicious patterns regardless of parse result
		if (options.strict) {
			const smart = [...src.matchAll(/[“”‘’]/g)];
			if (smart.length) errs.push({ ...posOf(smart[0].index!), msg: 'Smart/curly quotes found — JSON requires straight double quotes " .' });
			if (!valid) {
				const trailing = src.match(/,\s*[}\]]/);
				if (trailing) errs.push({ ...posOf(trailing.index!), msg: 'Trailing comma before a closing bracket — remove it.' });
				const single = src.match(/'\s*:/) || src.match(/:\s*'/);
				if (single) errs.push({ ...posOf(single.index!), msg: 'Single-quoted string found — JSON strings must use double quotes.' });
				const unquoted = src.match(/[{,]\s*[A-Za-z_$][\w$]*\s*:/);
				if (unquoted) errs.push({ ...posOf(unquoted.index! + 1), msg: 'Unquoted key found — wrap keys in double quotes.' });
			}
		}
		// duplicate keys (only meaningful if parsed)
		if (valid && options.strict) {
			const dupes: string[] = [];
			const walk = (v: any, path: string) => {
				if (Array.isArray(v)) { v.forEach((x, i) => walk(x, `${path}[${i}]`)); return; }
				if (v && typeof v === 'object') {
					// JSON.parse lost duplicates; detect lexically instead below
					for (const [k, val] of Object.entries(v)) walk(val, path ? `${path}.${k}` : k);
				}
			};
			walk(parsed, '');
			// lexical duplicate detection at each object level (simple heuristic scan)
			const re = /"((?:[^"\\]|\\.)*)"\s*:/g;
			let m: RegExpExecArray | null;
			const perDepth: Map<number, Set<string>> = new Map();
			let depth = 0, inStr = false, esc = false, lastKeyDepth = -1;
			let i = 0;
			const scan = (ch: string) => { if (inStr) { if (esc) esc = false; else if (ch === '\\') esc = true; else if (ch === '"') inStr = false; } else if (ch === '"') inStr = true; else if (ch === '{' || ch === '[') { depth++; perDepth.set(depth, new Set()); } else if (ch === '}' || ch === ']') { perDepth.delete(depth); depth--; } };
			re.lastIndex = 0;
			while ((m = re.exec(src))) {
				// compute depth up to m.index by scanning from previous position
				for (; i <= m.index; i++) scan(src[i]);
				const set = perDepth.get(depth);
				if (set) {
					if (set.has(m[1])) dupes.push(m[1]);
					else set.add(m[1]);
				}
			}
			for (const d of [...new Set(dupes)].slice(0, 5)) errs.push({ line: 0, col: 0, msg: `Duplicate key "${d}" — the last value silently wins in most parsers.` });
		}
		const ok = errs.length === 0;
		const summary = ok
			? `Valid JSON ✓\nTop-level type: ${Array.isArray(parsed) ? 'array' : parsed === null ? 'null' : typeof parsed}\nSize: ${[...src].length.toLocaleString()} chars · ${src.split('\n').length} lines`
			: `Invalid JSON — ${errs.length} problem${errs.length > 1 ? 's' : ''} found:\n` + errs.map((e) => `• ${e.line ? `Line ${e.line}, col ${e.col}: ` : ''}${e.msg}`).join('\n');
		const stats = ok
			? [{ label: 'Status', value: 'Valid ✓' }, { label: 'Type', value: Array.isArray(parsed) ? 'array' : parsed === null ? 'null' : typeof parsed }, { label: 'Keys', value: String(countKeys(parsed)) }, { label: 'Depth', value: String(depthOf(parsed)) }]
			: [{ label: 'Status', value: 'Invalid ✕' }, { label: 'Problems', value: String(errs.length) }];
		const html = ok
			? `<div style="color:#15803d;font-weight:700;display:flex;gap:8px;align-items:center">✓ Valid JSON — type: ${Array.isArray(parsed) ? 'array' : parsed === null ? 'null' : typeof parsed}</div>`
			: `<div style="color:#b91c1c;font-weight:700">✕ Invalid JSON</div><ul style="margin:8px 0 0 18px;font-size:13px">${errs.map((e) => `<li style="margin-bottom:4px">${e.line ? `<b>Line ${e.line}, col ${e.col}:</b> ` : ''}${escapeHtmlLite(e.msg)}</li>`).join('')}</ul>`;
		return { text: summary, html, stats, note: ok ? (options.strict ? 'No duplicate keys or suspicious patterns found.' : undefined) : 'Fix the first error above and validate again — later errors are often consequences of the first one.' };
	}
});

function escapeHtmlLite(s: string) { return s.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;'); }
function countKeys(v: any): number {
	if (Array.isArray(v)) return v.reduce((s, x) => s + countKeys(x), 0);
	if (v && typeof v === 'object') return Object.entries(v).reduce((s, [, val]) => s + 1 + countKeys(val), 0);
	return 0;
}
function depthOf(v: any): number {
	if (Array.isArray(v)) return 1 + Math.max(0, ...v.map(depthOf));
	if (v && typeof v === 'object') return 1 + Math.max(0, ...Object.values(v).map(depthOf));
	return 0;
}

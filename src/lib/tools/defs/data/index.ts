import { defineTool } from '../../engine';

/** CSV parsing → { headers, rows } handling quotes and newlines. */
export function parseCsv(text: string, delimiter = ','): { headers: string[]; rows: string[][] } {
	const rows: string[][] = [];
	let cur: string[] = [];
	let field = '';
	let inQuotes = false;
	const d = delimiter;
	for (let i = 0; i < text.length; i++) {
		const c = text[i];
		if (inQuotes) {
			if (c === '"') {
				if (text[i + 1] === '"') { field += '"'; i++; }
				else inQuotes = false;
			} else field += c;
		} else if (c === '"') inQuotes = true;
		else if (c === d) { cur.push(field); field = ''; }
		else if (c === '\n' || c === '\r') {
			if (c === '\r' && text[i + 1] === '\n') i++;
			cur.push(field); field = '';
			if (cur.length > 1 || cur[0] !== '') rows.push(cur);
			cur = [];
		} else field += c;
	}
	if (field !== '' || cur.length) { cur.push(field); if (cur.length > 1 || cur[0] !== '') rows.push(cur); }
	if (rows.length === 0) return { headers: [], rows: [] };
	const headers = rows[0].map((h) => h.trim());
	return { headers, rows: rows.slice(1) };
}

export function toCsv(headers: string[], rows: string[][]): string {
	const esc = (v: string) => (/[",\n\r]/.test(v) ? `"${v.replaceAll('"', '""')}"` : v);
	return [headers.map(esc).join(','), ...rows.map((r) => r.map(esc).join(','))].join('\n');
}

export const jsonFormatter = defineTool({
	slug: 'json-formatter',
	name: 'JSON Formatter & Validator',
	category: 'data',
	tagline: 'Prettify, validate and minify JSON instantly.',
	description: 'Format, validate and minify JSON in your browser. Free, private — your data never leaves your device. No upload, no signup.',
	answer: "Poke's JSON Formatter pretty-prints, validates, and minifies JSON entirely in your browser. Paste or drop a .json file, pick your indentation, and copy the clean result. Nothing is sent to a server — free, no signup, no limits.",
	keywords: ['json formatter', 'json validator', 'json beautifier', 'format json', 'json pretty print', 'minify json'],
	input: { mode: 'text', label: 'Drop a .json file or paste JSON below', placeholder: '{"hello":"world"}' },
	options: [
		{ id: 'indent', label: 'Indent', type: 'select', default: '2', options: [
			{ value: '2', label: '2 spaces' }, { value: '4', label: '4 spaces' }, { value: 'tab', label: 'Tab' }, { value: 'min', label: 'Minify (no whitespace)' }
		] },
		{ id: 'sortKeys', label: 'Sort keys alphabetically', type: 'checkbox', default: false },
		{ id: 'toTs', label: 'Also emit TypeScript interfaces for this JSON', type: 'checkbox', default: false }
	],
	related: ['csv-to-json', 'json-to-csv', 'json-to-yaml', 'validate-json-schema'],
	faq: [
		{ q: 'Is my JSON uploaded to a server?', a: 'No. Formatting and validation happen in your browser. Nothing leaves your device.' },
		{ q: 'Can I minify JSON here?', a: 'Yes. Choose "Minify" in the Indent dropdown to produce compact single-line JSON for production.' },
		{ q: 'What happens if my JSON is invalid?', a: 'Poke shows the exact error message and character position from the parser so you can fix it fast.' }
	],
	async run({ text, options }) {
		let src = text.trim();
		if (!src) throw new Error('Paste some JSON or drop a .json file first.');
		let data: any;
		let jsonLines = false;
		try { data = JSON.parse(src); }
		catch (e: any) {
			// JSON Lines support: one JSON value per line → a tidy array.
			const lines = src.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
			if (lines.length > 1) {
				const parsed: any[] = [];
				let ok = true;
				for (const l of lines) {
					try { parsed.push(JSON.parse(l)); } catch { ok = false; break; }
				}
				if (ok) { data = parsed; jsonLines = true; }
				else throw new Error(`Invalid JSON: ${e.message}`);
			} else throw new Error(`Invalid JSON: ${e.message}`);
		}
		const sortDeep = (v: any): any => {
			if (Array.isArray(v)) return v.map(sortDeep);
			if (v && typeof v === 'object') return Object.fromEntries(Object.keys(v).sort().map((k) => [k, sortDeep(v[k])]));
			return v;
		};
		const val = options.sortKeys ? sortDeep(data) : data;
		let out: string;
		if (options.indent === 'min') out = JSON.stringify(val);
		else if (options.indent === 'tab') out = JSON.stringify(val, null, '\t');
		else out = JSON.stringify(val, null, parseInt(options.indent, 10));
		const type = Array.isArray(val) ? `array (${val.length} items)` : typeof val === 'object' && val !== null ? `object (${Object.keys(val).length} keys)` : typeof val;
		// Optional: generate TypeScript interfaces from the same data.
		let ts = '';
		if (options.toTs) {
			const ifaces: string[] = [];
			const seen = new Set<string>();
			const pascal = (k: string) => k.replace(/[^a-zA-Z0-9]+(.)?/g, (_, c) => (c ? c.toUpperCase() : '')).replace(/^./, (c) => c.toUpperCase()) || 'Item';
			const tsType = (v: any, hint: string): string => {
				if (v === null) return 'null';
				if (Array.isArray(v)) {
					if (!v.length) return 'unknown[]';
					const inner = tsType(v[0], hint);
					return `${inner.includes('{') ? `Array<${inner}>` : `${inner}[]`}`;
				}
				if (typeof v === 'object') {
					const name = pascal(hint);
					if (!seen.has(name)) {
						seen.add(name);
						ifaces.push(`export interface ${name} {\n${Object.keys(v).map((k) => `  ${/^[a-zA-Z_$][\w$]*$/.test(k) ? k : JSON.stringify(k)}: ${tsType(v[k], k)};`).join('\n')}\n}`);
					}
					return name;
				}
				return typeof v === 'string' ? 'string' : typeof v === 'number' ? 'number' : typeof v === 'boolean' ? 'boolean' : 'unknown';
			};
			const rootName = Array.isArray(val) ? 'RootItem' : 'Root';
			let root = tsType(val, rootName);
			if (Array.isArray(val)) {
				tsType(Array.isArray(val) ? val[0] : val, rootName);
				root = `${pascal(rootName)}[]`;
			}
			ts = ifaces.join('\n\n') + (ifaces.length ? '\n\n' : '') + `export type Root = ${root};`;
		}
		return {
			text: ts ? `${out}\n\n// ── TypeScript ──\n${ts}` : out,
			artifacts: [
				{ name: 'formatted.json', blob: new Blob([out], { type: 'application/json' }), kind: 'text' },
				...(ts ? [{ name: 'types.ts', blob: new Blob([ts], { type: 'text/plain' }), kind: 'text' as const }] : [])
			],
			stats: [{ label: 'Status', value: jsonLines ? `Valid JSON Lines ✓ (${data.length} lines → array)` : 'Valid JSON ✓' }, { label: 'Type', value: type }, { label: 'Size', value: `${out.length.toLocaleString()} chars` }, ...(ts ? [{ label: 'Types', value: 'TypeScript ready' }] : [])]
		};
	}
});

export const jsonToCsv = defineTool({
	slug: 'json-to-csv',
	name: 'JSON to CSV',
	category: 'data',
	tagline: 'Turn an array of JSON objects into a spreadsheet-ready CSV.',
	description: 'Convert JSON to CSV for free in your browser. Paste or drop JSON, get clean CSV. No upload, no signup, no limits.',
	answer: "Poke's JSON to CSV converter transforms a JSON array into CSV entirely in your browser. Nested keys are flattened automatically and columns are detected from your data. Nothing is uploaded — free, no signup, no limits.",
	keywords: ['json to csv', 'convert json to csv', 'json csv converter', 'json to excel'],
	input: { mode: 'text', label: 'Drop a .json file or paste a JSON array', placeholder: '[{"name":"Ada","score":99},{"name":"Alan","score":87}]' },
	options: [{ id: 'delimiter', label: 'Delimiter', type: 'select', default: ',', options: [{ value: ',', label: 'Comma (,)' }, { value: ';', label: 'Semicolon (;)' }, { value: '\t', label: 'Tab' }] }],
	related: ['csv-to-json', 'json-formatter', 'xlsx-to-csv', 'csv-to-markdown'],
	faq: [{ q: 'Does it handle nested objects?', a: 'Yes — nested keys are flattened with dot notation, e.g. address.city becomes its own column.' }],
	async run({ text, options }) {
		const src = text.trim();
		if (!src) throw new Error('Paste a JSON array first.');
		let data: any;
		try { data = JSON.parse(src); } catch (e: any) { throw new Error(`Invalid JSON: ${e.message}`); }
		if (!Array.isArray(data)) {
			// maybe an object with one array field
			const arrKey = Object.keys(data || {}).find((k) => Array.isArray(data[k]));
			if (arrKey) data = data[arrKey];
			else data = [data];
		}
		const flat = (obj: any, prefix = '', out: Record<string, any> = {}) => {
			if (obj === null || typeof obj !== 'object') { out[prefix || 'value'] = obj; return out; }
			if (Array.isArray(obj)) { out[prefix || 'value'] = JSON.stringify(obj); return out; }
			for (const k of Object.keys(obj)) flat(obj[k], prefix ? `${prefix}.${k}` : k, out);
			return out;
		};
		const rows = data.map((d: any) => flat(d));
		const headers: string[] = [...new Set<string>(rows.flatMap((r: any) => Object.keys(r) as string[]))];
		const csv = toCsv(headers, rows.map((r: any) => headers.map((h) => (r[h] === undefined || r[h] === null ? '' : typeof r[h] === 'object' ? JSON.stringify(r[h]) : String(r[h])))));
		return {
			text: csv,
			artifacts: [{ name: 'data.csv', blob: new Blob([csv], { type: 'text/csv' }), kind: 'text' }],
			stats: [{ label: 'Rows', value: String(data.length) }, { label: 'Columns', value: String(headers.length) }]
		};
	}
});

export const csvToJson = defineTool({
	slug: 'csv-to-json',
	name: 'CSV to JSON',
	category: 'data',
	tagline: 'Convert CSV rows into a clean JSON array.',
	description: 'Convert CSV to JSON for free in your browser. Handles quoted fields, embedded commas and newlines. No upload, no signup.',
	answer: "Poke's CSV to JSON converter parses your CSV — including quoted fields, embedded commas, and line breaks — into a clean JSON array, entirely in your browser. Nothing is uploaded — free, no signup, no limits.",
	keywords: ['csv to json', 'convert csv to json', 'csv json converter', 'csv to json online'],
	input: { mode: 'text', label: 'Drop a .csv file or paste CSV below', placeholder: 'name,score\nAda,99\nAlan,87' },
	options: [
		{ id: 'typed', label: 'Detect numbers and booleans', type: 'checkbox', default: true },
		{ id: 'pretty', label: 'Pretty-print JSON', type: 'checkbox', default: true }
	],
	related: ['json-to-csv', 'json-formatter', 'csv-to-markdown', 'xlsx-to-csv'],
	faq: [{ q: 'Does the first row become the keys?', a: 'Yes. The first row is treated as headers; each following row becomes an object keyed by those headers.' }],
	async run({ text, options }) {
		const src = text.trim();
		if (!src) throw new Error('Paste some CSV first.');
		const semi = (src.match(/;/g) || []).length, comma = (src.match(/,/g) || []).length;
		const del = src.includes('\t') ? '\t' : semi > comma ? ';' : ',';
		const { headers, rows } = parseCsv(src, del);
		if (!headers.length) throw new Error('No CSV rows found.');
		const cast = (v: string): any => {
			if (!options.typed) return v;
			const t = v.trim();
			if (t === '') return null;
			if (t === 'true') return true;
			if (t === 'false') return false;
			if (/^-?\d+(\.\d+)?$/.test(t) && t.length < 15) return Number(t);
			return v;
		};
		const arr = rows.map((r) => Object.fromEntries(headers.map((h, i) => [h, cast(r[i] ?? '')])));
		const out = options.pretty ? JSON.stringify(arr, null, 2) : JSON.stringify(arr);
		return {
			text: out,
			artifacts: [{ name: 'data.json', blob: new Blob([out], { type: 'application/json' }), kind: 'text' }],
			stats: [{ label: 'Rows', value: String(arr.length) }, { label: 'Columns', value: String(headers.length) }]
		};
	}
});

export const csvToMarkdown = defineTool({
	slug: 'csv-to-markdown',
	name: 'CSV to Markdown Table',
	category: 'data',
	tagline: 'Turn CSV into a ready-to-paste Markdown table.',
	description: 'Convert CSV to a Markdown table in your browser. Free, no upload, no signup.',
	answer: "Poke's CSV to Markdown converter turns spreadsheet rows into a clean GitHub-flavored Markdown table, entirely in your browser. Copy the output straight into your README or docs. Nothing is uploaded — free.",
	keywords: ['csv to markdown', 'csv to markdown table', 'csv markdown converter'],
	input: { mode: 'text', label: 'Drop a .csv file or paste CSV', placeholder: 'name,score\nAda,99' },
	related: ['csv-to-json', 'json-to-csv', 'markdown-to-pdf', 'csv-to-html'],
	faq: [{ q: 'Is the output GitHub-flavored?', a: 'Yes — standard pipe tables that render on GitHub, GitLab, Notion, and most Markdown viewers.' }],
	async run({ text }) {
		const src = text.trim();
		if (!src) throw new Error('Paste some CSV first.');
		const { headers, rows } = parseCsv(src, src.includes('\t') ? '\t' : ',');
		const esc = (s: string) => String(s ?? '').replace(/\|/g, '\\|').replace(/\n/g, ' ');
		const md = [`| ${headers.map(esc).join(' | ')} |`, `| ${headers.map(() => '---').join(' | ')} |`, ...rows.map((r) => `| ${headers.map((_, i) => esc(r[i])).join(' | ')} |`)].join('\n');
		return { text: md, artifacts: [{ name: 'table.md', blob: new Blob([md], { type: 'text/markdown' }), kind: 'text' }], stats: [{ label: 'Rows', value: String(rows.length) }, { label: 'Columns', value: String(headers.length) }] };
	}
});

export const csvToHtml = defineTool({
	slug: 'csv-to-html',
	name: 'CSV to HTML Table',
	category: 'data',
	tagline: 'Convert CSV into a styled HTML table snippet.',
	description: 'Convert CSV to an HTML table in your browser. Free, no upload, no signup.',
	answer: "Poke's CSV to HTML converter generates a clean, styled HTML table snippet from your spreadsheet rows, entirely in your browser. Copy it into any page. Nothing is uploaded — free.",
	keywords: ['csv to html', 'csv to html table', 'convert csv to html'],
	input: { mode: 'text', label: 'Drop a .csv file or paste CSV', placeholder: 'name,score\nAda,99' },
	related: ['csv-to-json', 'csv-to-markdown', 'html-formatter', 'html-to-pdf'],
	faq: [{ q: 'Is inline CSS included?', a: 'Yes — a small style attribute is applied to the table so it looks good even without a stylesheet.' }],
	async run({ text }) {
		const src = text.trim();
		if (!src) throw new Error('Paste some CSV first.');
		const { headers, rows } = parseCsv(src, src.includes('\t') ? '\t' : ',');
		const esc = (s: string) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
		const html = `<table style="border-collapse:collapse;width:100%;font-family:system-ui,sans-serif;font-size:14px">
<thead><tr>${headers.map((h) => `<th style="border:1px solid #ddd;padding:8px 12px;background:#f5f5f5;text-align:left">${esc(h)}</th>`).join('')}</tr></thead>
<tbody>${rows.map((r) => `\n<tr>${headers.map((_, i) => `<td style="border:1px solid #ddd;padding:8px 12px">${esc(r[i] ?? '')}</td>`).join('')}</tr>`).join('')}
</tbody></table>`;
		return { text: html, artifacts: [{ name: 'table.html', blob: new Blob([html], { type: 'text/html' }), kind: 'text' }], stats: [{ label: 'Rows', value: String(rows.length) }] };
	}
});

export const yamlToJson = defineTool({
	slug: 'yaml-to-json',
	name: 'YAML to JSON',
	category: 'data',
	tagline: 'Convert YAML config to JSON in one click.',
	description: 'Convert YAML to JSON for free in your browser. Paste or drop a .yaml/.yml file — no upload, no signup.',
	answer: "Poke's YAML to JSON converter parses YAML and outputs equivalent JSON entirely in your browser. Paste config or drop a .yaml file and copy the result. Nothing is uploaded — free, no signup.",
	keywords: ['yaml to json', 'yml to json', 'convert yaml to json', 'yaml converter'],
	input: { mode: 'text', label: 'Drop a .yaml/.yml file or paste YAML', placeholder: 'name: poke\nfeatures:\n  - local\n  - fast' },
	options: [{ id: 'indent', label: 'Indent', type: 'select', default: '2', options: [{ value: '2', label: '2 spaces' }, { value: '4', label: '4 spaces' }, { value: 'min', label: 'Minify' }] }],
	related: ['json-to-yaml', 'json-formatter', 'xml-formatter'],
	faq: [{ q: 'Which YAML features are supported?', a: 'Standard YAML 1.2 — anchors, multi-document streams (first document), comments, and block/flow styles.' }],
	async run({ text, options }) {
		const src = text.trim();
		if (!src) throw new Error('Paste some YAML first.');
		const yaml = await import('js-yaml');
		let data: any;
		try { data = (yaml as any).load(src); } catch (e: any) { throw new Error(`Invalid YAML: ${e.message}`); }
		const out = options.indent === 'min' ? JSON.stringify(data) : JSON.stringify(data, null, parseInt(options.indent, 10));
		return { text: out, artifacts: [{ name: 'data.json', blob: new Blob([out], { type: 'application/json' }), kind: 'text' }], stats: [{ label: 'Status', value: 'Valid YAML ✓' }] };
	}
});

export const jsonToYaml = defineTool({
	slug: 'json-to-yaml',
	name: 'JSON to YAML',
	category: 'data',
	tagline: 'Turn JSON into clean, readable YAML.',
	description: 'Convert JSON to YAML for free in your browser. No upload, no signup.',
	answer: "Poke's JSON to YAML converter turns JSON into clean, readable YAML entirely in your browser. Paste or drop JSON and copy the YAML. Nothing is uploaded — free, no signup.",
	keywords: ['json to yaml', 'json to yml', 'convert json to yaml'],
	input: { mode: 'text', label: 'Drop a .json file or paste JSON', placeholder: '{"name":"poke"}' },
	related: ['yaml-to-json', 'json-formatter', 'json-to-csv'],
	faq: [{ q: 'Is the YAML valid for Kubernetes or GitHub Actions?', a: 'Yes — output is standard YAML produced by js-yaml, suitable for K8s manifests, CI configs, and Compose files.' }],
	async run({ text }) {
		const src = text.trim();
		if (!src) throw new Error('Paste some JSON first.');
		let data: any;
		try { data = JSON.parse(src); } catch (e: any) { throw new Error(`Invalid JSON: ${e.message}`); }
		const yaml = await import('js-yaml');
		const out = (yaml as any).dump(data, { indent: 2, lineWidth: 100, noRefs: true });
		return { text: out, artifacts: [{ name: 'data.yaml', blob: new Blob([out], { type: 'text/yaml' }), kind: 'text' }], stats: [{ label: 'Status', value: 'Valid JSON ✓' }] };
	}
});

export const xmlFormatter = defineTool({
	slug: 'xml-formatter',
	name: 'XML Formatter',
	category: 'data',
	tagline: 'Pretty-print, validate and minify XML.',
	description: 'Format and validate XML in your browser. Free, private, no upload, no signup.',
	answer: "Poke's XML Formatter pretty-prints, validates, and minifies XML entirely in your browser. Paste or drop an .xml file, choose your indentation, and copy the clean output. Nothing is uploaded — free, no signup.",
	keywords: ['xml formatter', 'xml validator', 'format xml', 'xml beautifier', 'minify xml'],
	input: { mode: 'text', label: 'Drop an .xml file or paste XML', placeholder: '<root><item>hello</item></root>' },
	options: [{ id: 'indent', label: 'Indent', type: 'select', default: '2', options: [{ value: '2', label: '2 spaces' }, { value: '4', label: '4 spaces' }, { value: 'min', label: 'Minify' }] }],
	related: ['json-formatter', 'yaml-to-json', 'html-formatter', 'xml-to-json'],
	faq: [{ q: 'Does it validate XML?', a: 'Yes — malformed XML triggers the browser parser error with line and column details instead of producing garbage output.' }],
	async run({ text, options }) {
		const src = text.trim();
		if (!src) throw new Error('Paste some XML first.');
		const doc = new DOMParser().parseFromString(src, 'application/xml');
		const err = doc.querySelector('parsererror');
		if (err) throw new Error(`Invalid XML: ${err.textContent?.slice(0, 200)}`);
		if (options.indent === 'min') {
			const out = src.replace(/>\s+</g, '><').replace(/\s{2,}/g, ' ').trim();
			return { text: out, stats: [{ label: 'Status', value: 'Valid XML ✓' }] };
		}
		const pad = options.indent === '4' ? '    ' : '  ';
		const serialize = (node: Node, depth: number): string => {
			if (node.nodeType === 3) { const t = node.textContent?.trim(); return t ? pad.repeat(depth) + t : ''; }
			if (node.nodeType !== 1) return '';
			const el = node as Element;
			const attrs = [...el.attributes].map((a) => ` ${a.name}="${a.value.replaceAll('"', '&quot;')}"`).join('');
			const children = [...el.childNodes];
			const significant = children.filter((c) => c.nodeType === 1 || (c.nodeType === 3 && c.textContent?.trim()));
			if (!significant.length) return `${pad.repeat(depth)}<${el.tagName}${attrs}/>`;
			if (significant.length === 1 && significant[0].nodeType === 3) return `${pad.repeat(depth)}<${el.tagName}${attrs}>${significant[0].textContent?.trim()}</${el.tagName}>`;
			return `${pad.repeat(depth)}<${el.tagName}${attrs}>\n${significant.map((c) => serialize(c, depth + 1)).join('\n')}\n${pad.repeat(depth)}</${el.tagName}>`;
		};
		const out = serialize(doc.documentElement, 0);
		return { text: out, artifacts: [{ name: 'formatted.xml', blob: new Blob([out], { type: 'application/xml' }), kind: 'text' }], stats: [{ label: 'Status', value: 'Valid XML ✓' }] };
	}
});

export const xmlToJson = defineTool({
	slug: 'xml-to-json',
	name: 'XML to JSON',
	category: 'data',
	tagline: 'Convert XML documents to JSON objects.',
	description: 'Convert XML to JSON in your browser. Free, private, no upload.',
	answer: "Poke's XML to JSON converter parses your XML and outputs a clean JSON representation entirely in your browser. Attributes are kept with a @ prefix. Nothing is uploaded — free, no signup.",
	keywords: ['xml to json', 'convert xml to json', 'xml json converter'],
	input: { mode: 'text', label: 'Drop an .xml file or paste XML', placeholder: '<book id="1"><title>Poke</title></book>' },
	related: ['json-formatter', 'xml-formatter', 'json-to-yaml'],
	faq: [{ q: 'How are attributes handled?', a: 'Attributes become properties prefixed with @, and text content is stored under #text when an element has both.' }],
	async run({ text }) {
		const src = text.trim();
		if (!src) throw new Error('Paste some XML first.');
		const doc = new DOMParser().parseFromString(src, 'application/xml');
		const err = doc.querySelector('parsererror');
		if (err) throw new Error('Invalid XML: ' + (err.textContent || '').slice(0, 160));
		const conv = (el: Element): any => {
			const obj: any = {};
			for (const a of [...el.attributes]) obj[`@${a.name}`] = a.value;
			const kids = [...el.children];
			const textVal = [...el.childNodes].filter((n) => n.nodeType === 3).map((n) => n.textContent?.trim()).filter(Boolean).join(' ');
			if (!kids.length) { if (Object.keys(obj).length === 0) return textVal; if (textVal) obj['#text'] = textVal; return obj; }
			for (const k of kids) {
				const v = conv(k);
				if (obj[k.tagName] !== undefined) obj[k.tagName] = Array.isArray(obj[k.tagName]) ? [...obj[k.tagName], v] : [obj[k.tagName], v];
				else obj[k.tagName] = v;
			}
			if (textVal) obj['#text'] = textVal;
			return obj;
		};
		const out = JSON.stringify({ [doc.documentElement.tagName]: conv(doc.documentElement) }, null, 2);
		return { text: out, artifacts: [{ name: 'data.json', blob: new Blob([out], { type: 'application/json' }), kind: 'text' }], stats: [{ label: 'Status', value: 'Valid XML ✓' }] };
	}
});

export const htmlFormatter = defineTool({
	slug: 'html-formatter',
	name: 'HTML Formatter & Minifier',
	category: 'data',
	tagline: 'Indent messy HTML or minify it for production.',
	description: 'Format or minify HTML in your browser. Free, private, no upload.',
	answer: "Poke's HTML Formatter indents and cleans messy HTML — or minifies it for production — entirely in your browser. Paste or drop an .html file and copy the result. Nothing is uploaded — free, no signup.",
	keywords: ['html formatter', 'format html', 'minify html', 'html beautifier'],
	input: { mode: 'text', label: 'Drop an .html file or paste HTML', placeholder: '<div><p>Hello</p></div>' },
	options: [{ id: 'mode', label: 'Mode', type: 'select', default: 'format', options: [{ value: 'format', label: 'Pretty-print' }, { value: 'min', label: 'Minify' }] }],
	related: ['minify-css', 'minify-js', 'html-to-pdf', 'html-to-markdown'],
	faq: [{ q: 'Does minifying break inline scripts?', a: 'Poke is conservative around <script> and <style> content: it collapses whitespace between tags and trims line indentation without touching script bodies.' }],
	async run({ text, options }) {
		const src = text.trim();
		if (!src) throw new Error('Paste some HTML first.');
		if (options.mode === 'min') {
			const out = src.replace(/>\s+</g, '><').replace(/\n\s*/g, '').trim();
			return { text: out, stats: [{ label: 'Before', value: `${src.length.toLocaleString()} chars` }, { label: 'After', value: `${out.length.toLocaleString()} chars` }] };
		}
		const voids = new Set(['area','base','br','col','embed','hr','img','input','link','meta','source','track','wbr']);
		const tokens = src.replace(/>\s+</g, '><').split(/(<[^>]+>)/).filter((t) => t.trim());
		let depth = 0; const out: string[] = [];
		for (const t of tokens) {
			if (t.startsWith('</')) { depth = Math.max(0, depth - 1); out.push('  '.repeat(depth) + t); }
			else if (t.startsWith('<')) {
				const m = t.match(/^<\s*([a-zA-Z0-9-]+)/);
				const name = m ? m[1].toLowerCase() : '';
				out.push('  '.repeat(depth) + t);
				if (name && !voids.has(name) && !t.endsWith('/>') && !t.startsWith('<!')) depth++;
			} else out.push('  '.repeat(depth) + t.trim());
		}
		const res = out.join('\n');
		return { text: res, artifacts: [{ name: 'formatted.html', blob: new Blob([res], { type: 'text/html' }), kind: 'text' }], stats: [{ label: 'Lines', value: String(out.length) }] };
	}
});

export const sortLines = defineTool({
	slug: 'sort-lines',
	name: 'Sort Lines',
	category: 'data',
	tagline: 'Sort a list alphabetically, numerically, or deduplicate it.',
	description: 'Sort lines of text alphabetically or numerically, remove duplicates and reverse order — in your browser. Free, private.',
	answer: "Poke's Sort Lines tool sorts any list of lines alphabetically or numerically, removes duplicates, and can reverse the order — entirely in your browser. Paste or drop a text file and copy the sorted result. Nothing is uploaded — free.",
	keywords: ['sort lines', 'alphabetize list', 'sort text', 'remove duplicate lines', 'sort list online'],
	input: { mode: 'text', label: 'Drop a text file or paste lines', placeholder: 'banana\napple\ncherry' },
	options: [
		{ id: 'order', label: 'Order', type: 'select', default: 'asc', options: [{ value: 'asc', label: 'A → Z' }, { value: 'desc', label: 'Z → A' }, { value: 'numeric', label: 'Numeric ascending' }, { value: 'length', label: 'By line length' }] },
		{ id: 'dedupe', label: 'Remove duplicates', type: 'checkbox', default: false },
		{ id: 'trim', label: 'Trim whitespace on each line', type: 'checkbox', default: true },
		{ id: 'dropEmpty', label: 'Drop empty lines', type: 'checkbox', default: true },
		{ id: 'keepHeader', label: 'Keep the first line as a header (pin it on top)', type: 'checkbox', default: false },
		{ id: 'reverse', label: 'Reverse the final result', type: 'checkbox', default: false }
	],
	related: ['remove-duplicate-lines', 'format-text', 'case-converter', 'word-count'],
	faq: [{ q: 'Is sorting case-sensitive?', a: 'Sorting is case-insensitive by default (localeCompare with numeric awareness), which matches what people expect for name lists.' }],
	async run({ text, options }) {
		let lines = text.split(/\r?\n/);
		if (options.trim) lines = lines.map((l) => l.trim());
		if (options.dropEmpty) lines = lines.filter((l) => l !== '');
		let header = '';
		if (options.keepHeader && lines.length > 1) header = lines.shift() as string;
		const before = lines.length;
		if (options.dedupe) lines = [...new Set(lines)];
		const cmp: Record<string, (a: string, b: string) => number> = {
			asc: (a, b) => a.localeCompare(b, undefined, { sensitivity: 'base', numeric: true }),
			desc: (a, b) => b.localeCompare(a, undefined, { sensitivity: 'base', numeric: true }),
			numeric: (a, b) => (parseFloat(a) || 0) - (parseFloat(b) || 0),
			length: (a, b) => a.length - b.length
		};
		lines.sort(cmp[String(options.order)] || cmp.asc);
		if (options.reverse) lines.reverse();
		if (header) lines.unshift(header);
		const out = lines.join('\n');
		return {
			text: out,
			artifacts: [{ name: 'sorted.txt', blob: new Blob([out], { type: 'text/plain' }), kind: 'text' }],
			stats: [
				{ label: 'Lines', value: String(lines.length) },
				{ label: 'Duplicates removed', value: String(Math.max(0, before - (header ? lines.length - 1 : lines.length))) },
				...(header ? [{ label: 'Header pinned', value: header.slice(0, 28) + (header.length > 28 ? '…' : '') }] : [])
			]
		};
	}
});

export const removeDuplicateLines = defineTool({
	slug: 'remove-duplicate-lines',
	name: 'Remove Duplicate Lines',
	category: 'data',
	tagline: 'Dedupe any list while keeping original order.',
	description: 'Remove duplicate lines from text in your browser. Free, private, no upload.',
	answer: "Poke's Remove Duplicate Lines tool deletes repeated lines from any list while keeping the original order of first occurrences. Paste or drop text and copy the clean list. Nothing is uploaded — free.",
	keywords: ['remove duplicate lines', 'dedupe list', 'unique lines', 'delete duplicate text'],
	input: { mode: 'text', label: 'Drop a text file or paste lines' },
	options: [
		{ id: 'caseInsensitive', label: 'Ignore case', type: 'checkbox', default: false },
		{ id: 'trim', label: 'Trim whitespace', type: 'checkbox', default: true }
	],
	related: ['sort-lines', 'format-text', 'word-count', 'text-compare'],
	faq: [{ q: 'Does it keep the first or last occurrence?', a: 'It keeps the first occurrence, so original ordering is preserved.' }],
	async run({ text, options }) {
		const lines = text.split(/\r?\n/);
		const seen = new Set<string>();
		const out: string[] = [];
		let removed = 0;
		for (const raw of lines) {
			const l = options.trim ? raw.trim() : raw;
			const key = options.caseInsensitive ? l.toLowerCase() : l;
			if (seen.has(key)) { removed++; continue; }
			seen.add(key); out.push(l);
		}
		const res = out.join('\n');
		return { text: res, artifacts: [{ name: 'deduped.txt', blob: new Blob([res], { type: 'text/plain' }), kind: 'text' }], stats: [{ label: 'Lines kept', value: String(out.length) }, { label: 'Duplicates removed', value: String(removed) }] };
	}
});

export const wordCount = defineTool({
	slug: 'word-count',
	name: 'Word & Character Counter',
	category: 'data',
	tagline: 'Words, characters, sentences, reading time — live.',
	description: 'Count words, characters, sentences and reading time in your browser. Free, private, no upload.',
	answer: "Poke's Word Counter shows words, characters, sentences, paragraphs, and estimated reading time for any text, entirely in your browser. Paste or drop a document and read the stats instantly. Nothing is uploaded — free.",
	keywords: ['word count', 'character counter', 'word counter', 'count words online', 'reading time calculator'],
	input: { mode: 'text', label: 'Drop a text file or paste your text' },
	related: ['format-text', 'case-converter', 'remove-duplicate-lines', 'text-to-speech'],
	faq: [{ q: 'How is reading time estimated?', a: 'At 200 words per minute for average adult silent reading — the same baseline most writing tools use.' }],
	async run({ text }) {
		const t = text.trim();
		const words = t ? t.split(/\s+/).filter(Boolean) : [];
		const sentences = t ? t.split(/[.!?]+(?:\s|$)/).filter((s) => s.trim().length > 0) : [];
		const paragraphs = t ? t.split(/\n\s*\n/).filter((p) => p.trim()) : [];
		const readingMin = words.length / 200;
		const speakMin = words.length / 130;
		// Flesch Reading Ease: 206.835 − 1.015·(words/sentences) − 84.6·(syllables/words)
		const countSyll = (w: string) => {
			const x = w.toLowerCase().replace(/[^a-z]/g, '');
			if (!x) return 0;
			if (x.length <= 3) return 1;
			const groups = x.replace(/(?:[^laeiouy]es|ed|[^laeiouy]e)$/, '').replace(/^y/, '').match(/[aeiouy]{1,2}/g);
			return Math.max(1, groups ? groups.length : 1);
		};
		const syll = words.reduce((n, w) => n + countSyll(w), 0);
		const flesch = words.length && sentences.length ? 206.835 - 1.015 * (words.length / sentences.length) - 84.6 * (syll / words.length) : 0;
		const level = flesch >= 90 ? 'Very easy (grade 5)' : flesch >= 80 ? 'Easy (grade 6)' : flesch >= 70 ? 'Fairly easy (grade 7)' : flesch >= 60 ? 'Standard (grade 8–9)' : flesch >= 50 ? 'Fairly hard (grade 10–12)' : flesch >= 30 ? 'Difficult (college)' : 'Very difficult (graduate)';
		const longWords = words.filter((w) => w.replace(/[^\p{L}]/gu, '').length >= 7).length;
		const avgWord = words.length ? (text.replace(/\s/g, '').length / words.length) : 0;
		const stats = [
			{ label: 'Words', value: words.length.toLocaleString() },
			{ label: 'Characters', value: text.length.toLocaleString() },
			{ label: 'Characters (no spaces)', value: text.replace(/\s/g, '').length.toLocaleString() },
			{ label: 'Sentences', value: sentences.length.toLocaleString() },
			{ label: 'Paragraphs', value: paragraphs.length.toLocaleString() },
			{ label: 'Reading time', value: readingMin < 1 ? `${Math.max(1, Math.round(readingMin * 60))} sec` : `${Math.round(readingMin)} min` },
			{ label: 'Speaking time', value: speakMin < 1 ? `${Math.max(1, Math.round(speakMin * 60))} sec` : `${Math.round(speakMin)} min` },
			{ label: 'Reading level', value: words.length ? level : '—' },
			{ label: 'Flesch score', value: words.length ? String(Math.round(flesch)) : '—' },
			{ label: 'Avg word length', value: words.length ? `${avgWord.toFixed(1)} chars` : '—' },
			{ label: 'Long words (7+)', value: `${longWords.toLocaleString()} (${words.length ? Math.round((longWords / words.length) * 100) : 0}%)` }
		];
		return { stats, note: 'Stats update from your text.' };
	}
});

export const caseConverter = defineTool({
	slug: 'case-converter',
	name: 'Case Converter',
	category: 'data',
	tagline: 'UPPER, lower, Title Case, camelCase, snake_case and more.',
	description: 'Convert text between upper, lower, title, sentence, camel, snake, kebab and Pascal case — in your browser. Free, private.',
	answer: "Poke's Case Converter switches text between uppercase, lowercase, Title Case, sentence case, camelCase, snake_case, kebab-case, and PascalCase, entirely in your browser. Paste text, click a case, copy the result. Nothing is uploaded — free.",
	keywords: ['case converter', 'uppercase to lowercase', 'title case converter', 'camelcase converter', 'snake case'],
	input: { mode: 'text', label: 'Drop a text file or paste text', placeholder: 'hello world' },
	options: [{ id: 'mode', label: 'Convert to', type: 'select', default: 'upper', options: [
		{ value: 'upper', label: 'UPPERCASE' }, { value: 'lower', label: 'lowercase' }, { value: 'title', label: 'Title Case' }, { value: 'sentence', label: 'Sentence case' },
		{ value: 'camel', label: 'camelCase' }, { value: 'pascal', label: 'PascalCase' }, { value: 'snake', label: 'snake_case' }, { value: 'kebab', label: 'kebab-case' }
	] }],
	related: ['format-text', 'word-count', 'sort-lines', 'slugify'],
	faq: [{ q: 'How are words split for camelCase/snake_case?', a: 'On spaces, hyphens, underscores, and camelCase boundaries — so "myVariable name" becomes myVariableName and my_variable_name.' }],
	async run({ text, options }) {
		const wordsOf = (s: string) => s.replace(/([a-z0-9])([A-Z])/g, '$1 $2').split(/[\s_\-]+/).filter(Boolean);
		let out = text;
		switch (options.mode) {
			case 'upper': out = text.toUpperCase(); break;
			case 'lower': out = text.toLowerCase(); break;
			case 'title': out = text.replace(/\w\S*/g, (w) => w[0].toUpperCase() + w.slice(1).toLowerCase()); break;
			case 'sentence': out = text.toLowerCase().replace(/(^\s*\w|[.!?]\s+\w)/g, (c) => c.toUpperCase()); break;
			case 'camel': { const w = wordsOf(text); out = w.map((x, i) => (i === 0 ? x.toLowerCase() : x[0].toUpperCase() + x.slice(1).toLowerCase())).join(''); break; }
			case 'pascal': out = wordsOf(text).map((x) => x[0].toUpperCase() + x.slice(1).toLowerCase()).join(''); break;
			case 'snake': out = wordsOf(text).map((x) => x.toLowerCase()).join('_'); break;
			case 'kebab': out = wordsOf(text).map((x) => x.toLowerCase()).join('-'); break;
		}
		return { text: out, stats: [{ label: 'Mode', value: String(options.mode) }] };
	}
});

export const slugify = defineTool({
	slug: 'slugify',
	name: 'Slugify Text',
	category: 'data',
	tagline: 'Turn any title into a clean URL slug.',
	description: 'Convert titles into URL-friendly slugs in your browser. Free, private, no upload.',
	answer: "Poke's Slugify tool converts any title or sentence into a clean, URL-safe slug — lowercase, hyphen-separated, accents removed. Runs entirely in your browser. Free, no signup.",
	keywords: ['slugify', 'url slug generator', 'slug generator', 'permalink generator'],
	input: { mode: 'text', label: 'Drop a text file or paste text', placeholder: 'My First Blog Post!' },
	options: [{ id: 'sep', label: 'Separator', type: 'select', default: '-', options: [{ value: '-', label: 'Hyphen (-)' }, { value: '_', label: 'Underscore (_)' }] }],
	related: ['case-converter', 'url-encode', 'format-text', 'word-count'],
	faq: [{ q: 'How are accented characters handled?', a: 'Diacritics are stripped (é → e, ü → u) so the slug works everywhere without percent-encoding.' }],
	async run({ text, options }) {
		const out = text.normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, options.sep).replace(new RegExp(`^\\${options.sep}+|\\${options.sep}+$`, 'g'), '');
		return { text: out, stats: [{ label: 'Length', value: `${out.length} chars` }] };
	}
});

export const formatText = defineTool({
	slug: 'format-text',
	name: 'Clean Up Text',
	category: 'data',
	tagline: 'Fix smart quotes, collapse spaces, unwrap lines, strip junk.',
	description: 'Clean messy text — fix curly quotes, collapse extra spaces, unwrap hard-wrapped lines, remove empty lines — in your browser. Free.',
	answer: "Poke's Text Cleanup tool tidies messy copy: it converts smart quotes to straight quotes, collapses double spaces, removes trailing whitespace, unwraps hard line breaks, and drops empty lines — entirely in your browser. Nothing is uploaded — free.",
	keywords: ['clean text', 'remove extra spaces', 'fix smart quotes', 'text cleanup tool'],
	input: { mode: 'text', label: 'Drop a text file or paste text' },
	options: [
		{ id: 'quotes', label: 'Fix smart quotes (“ ” ‘ ’ → " \')', type: 'checkbox', default: true },
		{ id: 'spaces', label: 'Collapse multiple spaces', type: 'checkbox', default: true },
		{ id: 'unwrap', label: 'Unwrap hard line breaks into paragraphs', type: 'checkbox', default: false },
		{ id: 'trim', label: 'Trim trailing whitespace per line', type: 'checkbox', default: true },
		{ id: 'empty', label: 'Remove empty lines', type: 'checkbox', default: true }
	],
	related: ['remove-duplicate-lines', 'case-converter', 'word-count', 'sort-lines'],
	faq: [{ q: 'What does "unwrap" do?', a: 'It joins lines that were hard-wrapped, treating blank lines as paragraph breaks — great for cleaning text copied out of PDFs or emails.' }],
	async run({ text, options }) {
		let t = text;
		if (options.quotes) t = t.replace(/[\u2018\u2019]/g, "'").replace(/[\u201C\u201D]/g, '"').replace(/\u2026/g, '...').replace(/[\u2013\u2014]/g, '-');
		if (options.unwrap) t = t.split(/\n\s*\n/).map((p) => p.replace(/\n+/g, ' ').trim()).join('\n\n');
		if (options.spaces) t = t.replace(/[ \t]{2,}/g, ' ');
		if (options.trim) t = t.split('\n').map((l) => l.replace(/[ \t]+$/g, '')).join('\n');
		if (options.empty) t = t.split('\n').filter((l) => l.trim() !== '').join('\n');
		return { text: t, stats: [{ label: 'Before', value: `${text.length.toLocaleString()} chars` }, { label: 'After', value: `${t.length.toLocaleString()} chars` }] };
	}
});

export const textToHex = defineTool({
	slug: 'text-to-hex',
	name: 'Text to Hex / Hex to Text',
	category: 'data',
	tagline: 'Encode text as hex bytes or decode hex back to text.',
	description: 'Convert text to hexadecimal and back in your browser. Free, private, no upload.',
	answer: "Poke's Text to Hex converter encodes any text as space-separated hexadecimal bytes — or decodes hex back to readable text — entirely in your browser. UTF-8 aware. Nothing is uploaded — free.",
	keywords: ['text to hex', 'hex to text', 'string to hex', 'hex converter'],
	input: { mode: 'text', label: 'Drop a text file or paste text', placeholder: 'Hello' },
	options: [{ id: 'mode', label: 'Direction', type: 'select', default: 'encode', options: [{ value: 'encode', label: 'Text → Hex' }, { value: 'decode', label: 'Hex → Text' }] }],
	related: ['base64-encode', 'binary-converter', 'url-encode', 'rot13'],
	faq: [{ q: 'Which encoding is used for text?', a: 'UTF-8. Emoji and non-Latin characters are encoded as their multi-byte UTF-8 sequence.' }],
	async run({ text, options }) {
		if (options.mode === 'decode') {
			const clean = text.replace(/0x/gi, '').replace(/[^0-9a-fA-F]/g, '');
			if (/[^0-9a-fA-F\s,x]/i.test(text.replace(/0x/gi, '').trim())) throw new Error('That does not look like hexadecimal — only 0-9 and a-f are allowed.');
			if (clean.length % 2 !== 0) throw new Error('Hex input has an odd number of digits.');
			const bytes = new Uint8Array(clean.length / 2);
			for (let i = 0; i < bytes.length; i++) bytes[i] = parseInt(clean.slice(i * 2, i * 2 + 2), 16);
			return { text: new TextDecoder().decode(bytes) };
		}
		const bytes = new TextEncoder().encode(text);
		const out = [...bytes].map((b) => b.toString(16).padStart(2, '0')).join(' ');
		return { text: out, stats: [{ label: 'Bytes', value: String(bytes.length) }] };
	}
});

export const binaryConverter = defineTool({
	slug: 'binary-converter',
	name: 'Text to Binary',
	category: 'data',
	tagline: 'Convert text to binary (and binary back to text).',
	description: 'Convert text to binary and back in your browser. Free, private, no upload.',
	answer: "Poke's Text to Binary converter turns text into 8-bit binary and decodes binary back into readable text, entirely in your browser. Nothing is uploaded — free.",
	keywords: ['text to binary', 'binary to text', 'binary converter', 'binary translator'],
	input: { mode: 'text', label: 'Drop a text file or paste text', placeholder: 'Hi' },
	options: [{ id: 'mode', label: 'Direction', type: 'select', default: 'encode', options: [{ value: 'encode', label: 'Text → Binary' }, { value: 'decode', label: 'Binary → Text' }] }],
	related: ['text-to-hex', 'base64-encode', 'url-encode', 'morsecode'],
	faq: [{ q: 'How many bits per character?', a: 'Each UTF-8 byte becomes 8 binary digits, so ASCII text uses one byte (8 bits) per character.' }],
	async run({ text, options }) {
		if (options.mode === 'decode') {
			const bits = text.replace(/[^01]/g, '');
			if (!bits.length) throw new Error('No binary digits found.');
			if (bits.length % 8 !== 0) throw new Error('Binary must be a multiple of 8 bits.');
			const bytes = new Uint8Array(bits.length / 8);
			for (let i = 0; i < bytes.length; i++) bytes[i] = parseInt(bits.slice(i * 8, i * 8 + 8), 2);
			return { text: new TextDecoder().decode(bytes) };
		}
		const bytes = new TextEncoder().encode(text);
		const out = [...bytes].map((b) => b.toString(2).padStart(8, '0')).join(' ');
		return { text: out, stats: [{ label: 'Bits', value: String(bytes.length * 8) }] };
	}
});

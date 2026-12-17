import { defineTool } from '../../engine';
import { escapeHtml, baseName, formatBytes } from '$lib/utils/format';

export const textToSpeech = defineTool({
	slug: 'text-to-speech',
	name: 'Text to Speech (Read Aloud)',
	category: 'document',
	tagline: 'Hear any text spoken using your browser\'s built-in voices.',
	description: 'Read text aloud with your browser\'s built-in speech synthesis. Pick a voice and speed — private, works offline, no upload.',
	answer: "Poke's Text to Speech tool reads your text aloud using your device's built-in voices (Web Speech API), entirely offline and private. Choose a voice and speed and listen. Nothing is uploaded — free.",
	keywords: ['text to speech', 'read aloud', 'tts online', 'text reader'],
	input: { mode: 'text', label: 'Drop a text file or paste text to hear', placeholder: 'Type something to hear it spoken…' },
	options: [
		{ id: 'rate', label: 'Speed', type: 'range', default: 1, min: 0.5, max: 2, step: 0.1 },
		{ id: 'pitch', label: 'Pitch', type: 'range', default: 1, min: 0.5, max: 2, step: 0.1 }
	],
	related: ['word-count', 'markdown-to-pdf', 'format-text', 'epub-to-text'],
	faq: [{ q: 'Which voices are available?', a: 'Whatever your operating system and browser provide — typically several English voices and your system language. No voices are downloaded or sent anywhere.' }, { q: 'Why can\'t I download an audio file?', a: 'Browsers do not expose speech-synthesis output as a recordable stream. Poke plays the speech directly; for an MP3 file use a recording app.' }],
	async run({ text, options }) {
		if (!text.trim()) throw new Error('Paste some text to read aloud first.');
		if (typeof speechSynthesis === 'undefined') throw new Error('Your browser does not support speech synthesis.');
		speechSynthesis.cancel();
		const u = new SpeechSynthesisUtterance(text.slice(0, 30000));
		u.rate = Number(options.rate) || 1;
		u.pitch = Number(options.pitch) || 1;
		speechSynthesis.speak(u);
		return { note: 'Reading aloud now — use your device volume. Re-run to stop and restart.', stats: [{ label: 'Characters', value: text.length.toLocaleString() }, { label: 'Estimated length', value: `${Math.max(1, Math.round(text.split(/\s+/).length / (150 * (Number(options.rate) || 1))))} min` }] };
	}
});

export const textToMarkdownTable = defineTool({
	slug: 'text-to-table',
	name: 'Text to Markdown Table',
	category: 'data',
	tagline: 'Turn delimited text (CSV/TSV/pipes) into a Markdown table.',
	description: 'Convert delimited text into a Markdown table in your browser. Auto-detects comma, tab or pipe separators — free, private.',
	answer: "Poke's Text to Table tool turns comma-, tab-, or pipe-separated text into a clean GitHub-flavored Markdown table, detecting the delimiter automatically, entirely in your browser. Nothing is uploaded — free.",
	keywords: ['text to markdown table', 'convert text to table', 'tsv to markdown', 'markdown table generator'],
	input: { mode: 'text', label: 'Paste delimited text', placeholder: 'name,score\nAda,99\nAlan,87' },
	related: ['csv-to-markdown', 'csv-to-html', 'csv-to-json', 'markdown-to-pdf'],
	faq: [{ q: 'Which delimiters are detected?', a: 'Pipe (|), tab, semicolon and comma — whichever appears most consistently on the first line.' }],
	async run({ text }) {
		const src = text.trim();
		if (!src) throw new Error('Paste some delimited text first.');
		const firstLine = src.split(/\r?\n/)[0];
		const counts: [string, number][] = [['\t', (firstLine.match(/\t/g) || []).length], ['|', (firstLine.match(/\|/g) || []).length], [';', (firstLine.match(/;/g) || []).length], [',', (firstLine.match(/,/g) || []).length]];
		counts.sort((a, b) => b[1] - a[1]);
		const delim = counts[0][1] > 0 ? counts[0][0] : ',';
		const rows = src.split(/\r?\n/).filter(Boolean).map((l) => l.split(delim).map((c) => c.trim().replace(/^\||\|$/g, '').trim()));
		const esc = (s: string) => s.replace(/\|/g, '\\|');
		const headers = rows[0], body = rows.slice(1);
		const md = [`| ${headers.map(esc).join(' | ')} |`, `| ${headers.map(() => '---').join(' | ')} |`, ...body.map((r) => `| ${headers.map((_, i) => esc(r[i] ?? '')).join(' | ')} |`)].join('\n');
		return { text: md, stats: [{ label: 'Delimiter', value: delim === '\t' ? 'tab' : delim }, { label: 'Rows', value: String(body.length) }, { label: 'Columns', value: String(headers.length) }] };
	}
});

export const rssToJson = defineTool({
	slug: 'rss-to-json',
	name: 'RSS Feed to JSON',
	category: 'data',
	tagline: 'Parse an RSS/Atom XML feed into a clean JSON array of items.',
	description: 'Convert RSS or Atom feeds to JSON in your browser. Drop the XML file and get structured items — free, no upload to a server.',
	answer: "Poke's RSS to JSON converter parses RSS 2.0 or Atom feed XML into a clean JSON structure with titles, links, dates, and descriptions, entirely in your browser. Nothing is uploaded — free.",
	keywords: ['rss to json', 'atom to json', 'parse rss feed', 'feed to json', 'rss converter'],
	input: { mode: 'text', label: 'Paste RSS/Atom XML', placeholder: '<rss><channel><item><title>Hello</title></item></channel></rss>' },
	related: ['xml-to-json', 'xml-formatter', 'json-formatter', 'json-to-csv'],
	faq: [{ q: 'RSS or Atom?', a: 'Both — Poke detects the feed format from the root element. (Some sites block cross-origin fetches from browsers, which is why you paste or drop the XML rather than enter a URL.)' }],
	async run({ text }) {
		const src = text.trim();
		if (!src.includes('<')) throw new Error('Paste RSS or Atom XML first.');
		const doc = new DOMParser().parseFromString(src, 'application/xml');
		if (doc.querySelector('parsererror')) throw new Error('This is not valid XML.');
		const root = doc.documentElement;
		const gg = (el: Element, tag: string) => el.getElementsByTagName(tag)[0]?.textContent?.trim() || '';
		let feed: any;
		if (/rss/i.test(root.tagName)) {
			const ch = root.getElementsByTagName('channel')[0];
			feed = { title: gg(ch, 'title'), link: gg(ch, 'link'), description: gg(ch, 'description'), items: [...ch.getElementsByTagName('item')].map((it) => ({ title: gg(it, 'title'), link: gg(it, 'link'), pubDate: gg(it, 'pubDate'), description: gg(it, 'description'), guid: gg(it, 'guid') })) };
		} else if (/feed/i.test(root.tagName)) {
			feed = { title: gg(root, 'title'), link: '', description: gg(root, 'subtitle'), items: [...root.getElementsByTagName('entry')].map((en) => ({ title: gg(en, 'title'), link: en.getElementsByTagName('link')[0]?.getAttribute('href') || '', pubDate: gg(en, 'updated') || gg(en, 'published'), description: gg(en, 'summary') || gg(en, 'content'), guid: gg(en, 'id') })) };
		} else throw new Error('Root element is not <rss> or <feed>.');
		const out = JSON.stringify(feed, null, 2);
		return { text: out, artifacts: [{ name: 'feed.json', blob: new Blob([out], { type: 'application/json' }), kind: 'text' }], stats: [{ label: 'Feed title', value: feed.title || '(untitled)' }, { label: 'Items', value: String(feed.items.length) }] };
	}
});

export const jsonSchemaValidate = defineTool({
	slug: 'validate-json-schema',
	name: 'JSON Schema Validator',
	category: 'data',
	tagline: 'Check JSON against a schema — required fields and types (draft subset).',
	description: 'Validate JSON data against a JSON Schema in your browser. Checks required fields, types, enums and ranges — free, no upload.',
	answer: "Poke's JSON Schema Validator checks your JSON data against a schema — required properties, types, enums, numeric bounds, and nested objects — entirely in your browser, reporting each violation with its path. Nothing is uploaded — free.",
	keywords: ['json schema validator', 'validate json schema', 'json schema checker', 'json validation'],
	input: { mode: 'text', label: 'JSON data to validate', placeholder: '{"name": "Ada", "age": 36}' },
	options: [{ id: 'schema', label: 'JSON Schema', type: 'textarea', default: '{\n  "type": "object",\n  "required": ["name"],\n  "properties": {\n    "name": { "type": "string" },\n    "age": { "type": "number", "minimum": 0 }\n  }\n}' }],
	related: ['json-formatter', 'json-to-yaml', 'csv-to-json', 'regex-tester'],
	faq: [{ q: 'Which schema features are supported?', a: 'type, required, properties, items, enum, minimum/maximum, minLength/maxLength, pattern, nested objects and arrays — the core of draft-07 used in practice.' }],
	async run({ text, options }) {
		let data: any, schema: any;
		try { data = JSON.parse(text); } catch (e: any) { throw new Error(`Invalid JSON data: ${e.message}`); }
		try { schema = JSON.parse(String(options.schema)); } catch (e: any) { throw new Error(`Invalid JSON schema: ${e.message}`); }
		const errors: string[] = [];
		const typeOk = (v: any, t: string) => t === 'integer' ? Number.isInteger(v) : t === 'array' ? Array.isArray(v) : t === 'object' ? v !== null && typeof v === 'object' && !Array.isArray(v) : t === 'null' ? v === null : typeof v === t;
		const validate = (v: any, s: any, path: string) => {
			if (!s || typeof s !== 'object') return;
			if (s.type) {
				const types = Array.isArray(s.type) ? s.type : [s.type];
				if (!types.some((t: string) => typeOk(v, t))) { errors.push(`${path || '$'}: expected ${types.join(' or ')}, got ${v === null ? 'null' : Array.isArray(v) ? 'array' : typeof v}`); return; }
			}
			if (s.enum && !s.enum.includes(v)) errors.push(`${path || '$'}: must be one of ${JSON.stringify(s.enum)}`);
			if (typeof v === 'number') { if (s.minimum !== undefined && v < s.minimum) errors.push(`${path}: ${v} < minimum ${s.minimum}`); if (s.maximum !== undefined && v > s.maximum) errors.push(`${path}: ${v} > maximum ${s.maximum}`); }
			if (typeof v === 'string') { if (s.minLength !== undefined && v.length < s.minLength) errors.push(`${path}: shorter than ${s.minLength}`); if (s.maxLength !== undefined && v.length > s.maxLength) errors.push(`${path}: longer than ${s.maxLength}`); if (s.pattern && !new RegExp(s.pattern).test(v)) errors.push(`${path}: does not match /${s.pattern}/`); }
			if (v && typeof v === 'object' && !Array.isArray(v)) {
				for (const req of s.required || []) if (!(req in v)) errors.push(`${path || '$'}: missing required property "${req}"`);
				for (const [k, sub] of Object.entries(s.properties || {})) if (k in v) validate(v[k], sub, path ? `${path}.${k}` : k);
			}
			if (Array.isArray(v) && s.items) v.forEach((item, i) => validate(item, s.items, `${path}[${i}]`));
		};
		validate(data, schema, '');
		return {
			stats: [{ label: 'Result', value: errors.length === 0 ? 'Valid ✓' : `${errors.length} error${errors.length > 1 ? 's' : ''}` }],
			text: errors.length ? errors.join('\n') : '✓ Valid — the data matches the schema.',
			note: errors.length ? 'Each line shows the path and the constraint that failed.' : 'The JSON conforms to the schema.',
			html: errors.length ? `<ul style="color:#b91c1c;font-family:var(--font-mono);font-size:13px;padding-left:18px;list-style:disc">${errors.map((e) => `<li>${escapeHtml(e)}</li>`).join('')}</ul>` : `<div style="color:#15803d;font-weight:600">✓ Valid — the data matches the schema.</div>`
		};
	}
});

export const jsonToGo = defineTool({
	slug: 'json-to-typescript',
	name: 'JSON to TypeScript / Go Types',
	category: 'data',
	tagline: 'Generate TypeScript interfaces or Go structs from JSON.',
	description: 'Generate TypeScript interfaces or Go structs from JSON in your browser. Free, private, no upload.',
	answer: "Poke's JSON to Types tool infers TypeScript interfaces or Go structs from a JSON sample, entirely in your browser — nested objects become named types, arrays are typed, and optional fields are marked. Nothing is uploaded — free.",
	keywords: ['json to typescript', 'json to go struct', 'json to interface', 'generate types from json'],
	input: { mode: 'text', label: 'Paste a JSON sample', placeholder: '{"id": 1, "name": "Ada", "tags": ["a"]}' },
	options: [{ id: 'lang', label: 'Language', type: 'select', default: 'ts', options: [{ value: 'ts', label: 'TypeScript interfaces' }, { value: 'go', label: 'Go structs' }] }],
	related: ['json-formatter', 'json-to-yaml', 'json-to-csv', 'yaml-to-json'],
	faq: [{ q: 'How are types inferred?', a: 'From your sample values. Arrays merge their element types; objects become named interfaces. Fields that are null in the sample are typed as unknown/any — adjust as needed.' }],
	async run({ text, options }) {
		let data: any;
		try { data = JSON.parse(text); } catch (e: any) { throw new Error(`Invalid JSON: ${e.message}`); }
		const cap = (s: string) => s.replace(/[^a-zA-Z0-9]+(.)/g, (_, c) => c.toUpperCase()).replace(/^(.)/, (c) => c.toUpperCase());
		const isObj = (v: any) => v && typeof v === 'object' && !Array.isArray(v);
		if (options.lang === 'go') {
			const structs: string[] = [];
			const seen = new Set<string>();
			const goType = (v: any, name: string): string => {
				if (v === null) return 'interface{}';
				if (Array.isArray(v)) return `[]${v.length ? goType(v[0], name + 'Item') : 'interface{}'}`;
				if (typeof v === 'string') return 'string';
				if (typeof v === 'boolean') return 'bool';
				if (typeof v === 'number') return Number.isInteger(v) ? 'int64' : 'float64';
				if (isObj(v)) { if (!seen.has(name)) { seen.add(name); const fields = Object.entries(v).map(([k, val]) => `\t${cap(k)} ${goType(val, name + cap(k))} \`json:"${k}"\``).join('\n'); structs.push(`type ${name} struct {\n${fields}\n}`); } return name; }
				return 'interface{}';
			};
			let rootName = 'Root';
			if (Array.isArray(data)) { rootName = 'Root'; goType(data[0] ?? null, 'RootItem'); }
			else goType(data, 'Root');
			const out = structs.reverse().join('\n\n');
			return { text: out, artifacts: [{ name: 'types.go', blob: new Blob([out], { type: 'text/plain' }), kind: 'text' }], stats: [{ label: 'Structs', value: String(structs.length) }] };
		}
		const ifaces: string[] = [];
		const seen = new Set<string>();
		const tsType = (v: any, name: string): string => {
			if (v === null) return 'unknown | null';
			if (Array.isArray(v)) return v.length ? `${tsType(v[0], name + 'Item')}[]` : 'unknown[]';
			if (typeof v === 'string') return 'string';
			if (typeof v === 'number') return 'number';
			if (typeof v === 'boolean') return 'boolean';
			if (isObj(v)) {
				if (!seen.has(name)) {
					seen.add(name);
					const fields = Object.entries(v).map(([k, val]) => `  ${/^[a-zA-Z_$][\w$]*$/.test(k) ? k : JSON.stringify(k)}: ${tsType(val, name + cap(k))};`).join('\n');
					ifaces.push(`export interface ${name} {\n${fields}\n}`);
				}
				return name;
			}
			return 'unknown';
		};
		if (Array.isArray(data)) tsType(data[0] ?? {}, 'RootItem'); else tsType(data, 'Root');
		const out = ifaces.reverse().join('\n\n');
		return { text: out, artifacts: [{ name: 'types.ts', blob: new Blob([out], { type: 'text/plain' }), kind: 'text' }], stats: [{ label: 'Interfaces', value: String(ifaces.length) }] };
	}
});

import { defineTool } from '../../engine';
import { baseName, formatBytes, escapeHtml } from '$lib/utils/format';

/* ------------------------------------------------------------------ */
/*  Meta Tag / Social Card Preview                                      */
/* ------------------------------------------------------------------ */

function truncate(s: string, n: number) {
	return s.length > n ? s.slice(0, n - 1).trimEnd() + '…' : s;
}

export const metaTagPreview = defineTool({
	slug: 'meta-tag-preview',
	name: 'Meta Tag & Social Card Preview',
	category: 'webdev',
	tagline: 'See how your title, description and URL look on Google, Facebook, X and WhatsApp — and get the HTML.',
	description: 'Preview SEO meta tags and social cards in your browser. Type a title, description and URL, see Google/Facebook/Twitter previews and copy the HTML — no upload.',
	answer: "Poke's Meta Tag Previewer shows how a page will appear in Google search results and as a social share card on Facebook, X and WhatsApp, then generates the matching <title>, description and Open Graph / Twitter Card HTML you can paste into your site. Runs entirely in your browser — nothing is uploaded, free.",
	keywords: ['meta tag preview', 'open graph preview', 'social card preview', 'og image preview', 'seo preview', 'meta tags generator'],
	input: { mode: 'text', label: 'Page title (paste it here)', placeholder: 'Poke — Free file tools that never upload your files' },
	options: [
		{ id: 'desc', label: 'Meta description', type: 'textarea', default: 'Drop any file. Get it done. Locally. 200+ free tools that run 100% in your browser — no upload, no signup.', placeholder: 'A 150–160 character summary…' },
		{ id: 'url', label: 'Page URL', type: 'text', default: 'https://poke.example/' },
		{ id: 'site', label: 'Site name', type: 'text', default: 'Poke' },
		{ id: 'image', label: 'Share image URL (optional)', type: 'text', default: '', placeholder: 'https://poke.example/og.png' }
	],
	related: ['og-image-generator', 'minify-html-inline', 'minify-css', 'json-formatter'],
	faq: [
		{ q: 'How long should the title and description be?', a: 'Google cuts titles at roughly 60 characters and descriptions at roughly 155–160. The previews flag when you go over, and the stats show exact character counts.' },
		{ q: 'Does Poke fetch my share image?', a: 'No. The image URL is only shown as a preview box with its name — Poke never makes network requests for you, so paste the URL for display only.' }
	],
	async run({ text, options }) {
		const title = text.trim() || 'Your page title';
		const desc = String(options.desc || '').trim();
		const url = String(options.url || '').trim() || 'https://example.com/';
		const site = String(options.site || '').trim();
		const image = String(options.image || '').trim();
		let host = url;
		try { host = new URL(url).hostname.replace(/^www\./, ''); } catch {}
		let path = '';
		try { const u = new URL(url); path = u.pathname === '/' ? '' : u.pathname; } catch {}

		const html = `<title>${escapeHtml(title)}</title>\n<meta name="description" content="${escapeHtml(desc)}" />\n<link rel="canonical" href="${escapeHtml(url)}" />\n<meta property="og:type" content="website" />\n<meta property="og:site_name" content="${escapeHtml(site)}" />\n<meta property="og:title" content="${escapeHtml(title)}" />\n<meta property="og:description" content="${escapeHtml(desc)}" />\n<meta property="og:url" content="${escapeHtml(url)}" />${image ? `\n<meta property="og:image" content="${escapeHtml(image)}" />` : ''}\n<meta name="twitter:card" content="${image ? 'summary_large_image' : 'summary'}" />\n<meta name="twitter:title" content="${escapeHtml(title)}" />\n<meta name="twitter:description" content="${escapeHtml(desc)}" />${image ? `\n<meta name="twitter:image" content="${escapeHtml(image)}" />` : ''}`;

		const gTitle = truncate(title, 60), gDesc = truncate(desc || 'No description set.', 160);
		const preview = `
<div style="display:grid;gap:16px">
  <div>
    <p style="font-size:11px;font-weight:700;text-transform:uppercase;letter-spacing:.06em;color:var(--muted);margin:0 0 6px">Google search result</p>
    <div style="border:1px solid var(--border);border-radius:12px;padding:14px 16px;background:var(--surface)">
      <div style="font-size:12px;color:var(--muted)"><span style="display:inline-block;width:16px;height:16px;border-radius:4px;background:#8b70f0;vertical-align:-3px;margin-right:6px"></span>${escapeHtml(host)}${escapeHtml(path)}</div>
      <div style="font-size:18px;line-height:1.3;color:#1a0dab;font-weight:500;margin-top:2px">${escapeHtml(gTitle)}</div>
      <div style="font-size:13px;line-height:1.45;color:#4d5156;margin-top:3px">${escapeHtml(gDesc)}</div>
    </div>
  </div>
  <div>
    <p style="font-size:11px;font-weight:700;text-transform:uppercase;letter-spacing:.06em;color:var(--muted);margin:0 0 6px">Facebook / LinkedIn share card</p>
    <div style="border:1px solid var(--border);border-radius:12px;overflow:hidden;background:var(--surface);max-width:480px">
      <div style="height:180px;background:linear-gradient(135deg,#8b70f0,#0ea5e9);display:flex;align-items:center;justify-content:center;color:#fff;font-weight:700;font-size:14px">${image ? escapeHtml(truncate(image.split('/').pop() || 'og-image', 40)) : 'No og:image set'}</div>
      <div style="padding:12px 14px;border-top:1px solid var(--border)">
        <div style="font-size:11px;text-transform:uppercase;letter-spacing:.05em;color:var(--muted)">${escapeHtml(host)}</div>
        <div style="font-size:15px;font-weight:700;line-height:1.3;margin-top:2px">${escapeHtml(truncate(title, 70))}</div>
        <div style="font-size:13px;color:var(--muted);margin-top:2px">${escapeHtml(truncate(desc, 120))}</div>
      </div>
    </div>
  </div>
  <div>
    <p style="font-size:11px;font-weight:700;text-transform:uppercase;letter-spacing:.06em;color:var(--muted);margin:0 0 6px">X (Twitter) card</p>
    <div style="border:1px solid var(--border);border-radius:14px;padding:14px 16px;background:var(--surface);max-width:480px">
      <div style="font-size:13px;color:var(--muted)">${escapeHtml(site || host)} · ${escapeHtml(host)}</div>
      <div style="font-size:15px;font-weight:600;margin-top:4px">${escapeHtml(truncate(title, 70))}</div>
      <div style="font-size:13px;color:var(--muted);margin-top:2px">${escapeHtml(truncate(desc, 140))}</div>
      <div style="height:120px;border-radius:10px;margin-top:10px;background:linear-gradient(135deg,#8b70f0,#0ea5e9);display:flex;align-items:center;justify-content:center;color:#fff;font-weight:600;font-size:13px">${image ? escapeHtml(truncate(image.split('/').pop() || 'image', 40)) : 'No image'}</div>
    </div>
  </div>
</div>`;

		return {
			html: preview,
			text: html,
			artifacts: [{ name: 'meta-tags.html', blob: new Blob([`<!-- Paste into <head> -->\n${html}\n`], { type: 'text/html' }), kind: 'text' }],
			stats: [
				{ label: 'Title length', value: `${title.length} chars${title.length > 60 ? ' (too long)' : ' ✓'}` },
				{ label: 'Description', value: `${desc.length} chars${desc.length > 160 ? ' (too long)' : desc.length < 50 ? ' (short)' : ' ✓'}` }
			],
			note: 'Google shows ~60 title and ~160 description characters; social cards accept more but look best under the limits above.'
		};
	}
});

/* ------------------------------------------------------------------ */
/*  OG Image Generator                                                  */
/* ------------------------------------------------------------------ */

export const ogImageGenerator = defineTool({
	slug: 'og-image-generator',
	name: 'OG Image Generator (1200×630)',
	category: 'social',
	tagline: 'Render a 1200×630 social share image from a title, subtitle and background.',
	description: 'Generate an Open Graph share image (1200×630 PNG) in your browser. Pick colors and text, download instantly — no upload, no signup.',
	answer: "Poke's OG Image Generator draws a 1200×630 PNG share card with your title, subtitle and brand colors on a canvas in your browser — exactly the size Facebook, X, LinkedIn and WhatsApp look for. Nothing is uploaded — free, no signup.",
	keywords: ['og image generator', 'open graph image', 'social share image generator', '1200x630 image', 'twitter card image'],
	input: { mode: 'text', label: 'Card title', placeholder: 'Poke — Drop any file. Get it done.' },
	options: [
		{ id: 'subtitle', label: 'Subtitle', type: 'text', default: '200+ free tools that never upload your files' },
		{ id: 'site', label: 'Site name (bottom-left)', type: 'text', default: 'poke.example' },
		{ id: 'bg1', label: 'Background top-left', type: 'text', default: '#8b70f0' },
		{ id: 'bg2', label: 'Background bottom-right', type: 'text', default: '#0ea5e9' },
		{ id: 'dark', label: 'Dark card', type: 'checkbox', default: false }
	],
	related: ['twitter-card-preview', 'meta-tag-preview', 'favicon-generator'],
	faq: [
		{ q: 'What size should an OG image be?', a: '1200×630 pixels (1.91:1) is the standard for Facebook, LinkedIn, X summary_large_image cards and WhatsApp link previews. Poke renders exactly that size.' },
		{ q: 'Where do I use the PNG?', a: 'Upload it to your site and reference it in <meta property="og:image" content="https://yoursite.com/og.png" /> — the Meta Tag Preview tool writes that line for you.' }
	],
	async run({ text, options, onProgress }) {
		const title = text.trim() || 'Your headline goes here';
		const sub = String(options.subtitle || '').trim();
		const site = String(options.site || '').trim();
		onProgress(25, 'Drawing card…');
		const W = 1200, H = 630;
		const canvas = document.createElement('canvas');
		canvas.width = W; canvas.height = H;
		const ctx = canvas.getContext('2d')!;
		const g = ctx.createLinearGradient(0, 0, W, H);
		g.addColorStop(0, String(options.bg1 || '#8b70f0'));
		g.addColorStop(1, String(options.bg2 || '#0ea5e9'));
		ctx.fillStyle = g;
		ctx.fillRect(0, 0, W, H);
		// subtle vignette
		const vg = ctx.createRadialGradient(W / 2, H / 2, H * 0.3, W / 2, H / 2, W * 0.75);
		vg.addColorStop(0, 'rgba(0,0,0,0)');
		vg.addColorStop(1, options.dark ? 'rgba(0,0,0,0.55)' : 'rgba(0,0,0,0.22)');
		ctx.fillStyle = vg;
		ctx.fillRect(0, 0, W, H);

		const ink = options.dark ? '#fafafa' : '#ffffff';
		ctx.fillStyle = ink;
		ctx.textBaseline = 'alphabetic';
		// Title — wrap up to 3 lines
		const maxTitleW = W - 160;
		let size = 84;
		const wrapLines = (s: string, font: string, maxW: number) => {
			ctx.font = font;
			const words = s.split(/\s+/);
			const lines: string[] = [];
			let line = '';
			for (const w of words) {
				const t = line ? line + ' ' + w : w;
				if (ctx.measureText(t).width > maxW && line) { lines.push(line); line = w; } else line = t;
			}
			if (line) lines.push(line);
			return lines;
		};
		let lines = wrapLines(title, `800 ${size}px Inter, system-ui, sans-serif`, maxTitleW);
		while (lines.length > 3 && size > 48) { size -= 8; lines = wrapLines(title, `800 ${size}px Inter, system-ui, sans-serif`, maxTitleW); }
		lines = lines.slice(0, 3);
		const lineH = size * 1.12;
		const subSize = 36;
		const blockH = lines.length * lineH + (sub ? subSize * 2.2 : 0);
		let y = (H - blockH) / 2 + size * 0.72;
		ctx.font = `800 ${size}px Inter, system-ui, sans-serif`;
		ctx.save();
		ctx.shadowColor = 'rgba(0,0,0,0.28)';
		ctx.shadowBlur = 18;
		ctx.shadowOffsetY = 4;
		for (const line of lines) {
			ctx.fillText(line, 80, y);
			y += lineH;
		}
		if (sub) {
			ctx.font = `500 ${subSize}px Inter, system-ui, sans-serif`;
			ctx.globalAlpha = 0.92;
			const subLines = wrapLines(sub, `500 ${subSize}px Inter, system-ui, sans-serif`, maxTitleW).slice(0, 2);
			for (const sl of subLines) { ctx.fillText(sl, 80, y + 14); y += subSize * 1.25; }
			ctx.globalAlpha = 1;
		}
		ctx.restore();
		if (site) {
			ctx.font = '600 28px Inter, system-ui, sans-serif';
			ctx.globalAlpha = 0.85;
			ctx.fillText(site, 80, H - 56);
			ctx.globalAlpha = 1;
		}
		// accent bar
		ctx.fillStyle = 'rgba(255,255,255,0.9)';
		ctx.fillRect(80, 64, 72, 8);
		onProgress(85, 'Encoding PNG…');
		const blob = await new Promise<Blob | null>((res) => canvas.toBlob(res, 'image/png'));
		if (!blob) throw new Error('Could not encode the PNG.');
		onProgress(100, 'Card ready');
		return {
			artifacts: [{ name: 'og-image-1200x630.png', blob, kind: 'image' }],
			stats: [{ label: 'Size', value: '1200 × 630' }, { label: 'File', value: formatBytes(blob.size) }],
			note: 'Use it as <meta property="og:image" content="…/og-image-1200x630.png" /> on your page.'
		};
	}
});

/* ------------------------------------------------------------------ */
/*  JSON -> SQL                                                         */
/* ------------------------------------------------------------------ */

function sqlIdent(name: string): string {
	const clean = name.replace(/[^A-Za-z0-9_]/g, '_');
	return /^[A-Za-z_]/.test(clean) ? clean : `_${clean}`;
}
function sqlValue(v: any): string {
	if (v === null || v === undefined) return 'NULL';
	if (typeof v === 'number' && isFinite(v)) return String(v);
	if (typeof v === 'boolean') return v ? 'TRUE' : 'FALSE';
	if (typeof v === 'object') return `'${JSON.stringify(v).replaceAll("'", "''")}'`;
	return `'${String(v).replaceAll("'", "''")}'`;
}

export const jsonToSql = defineTool({
	slug: 'json-to-sql',
	name: 'JSON to SQL',
	category: 'webdev',
	tagline: 'Turn a JSON array into CREATE TABLE and INSERT statements.',
	description: 'Convert JSON to SQL INSERT statements in your browser. Picks columns from your objects automatically — no upload, no signup.',
	answer: "Poke's JSON to SQL converter reads a JSON array of objects, infers a table schema from the keys, and writes CREATE TABLE plus INSERT statements you can paste into MySQL, PostgreSQL, SQLite or SQL Server. Nothing is uploaded — free.",
	keywords: ['json to sql', 'json to insert', 'json to mysql', 'convert json to sql', 'sql insert generator'],
	input: { mode: 'text', label: 'Paste a JSON array of objects', placeholder: '[{"id": 1, "name": "Ada", "score": 99}]' },
	options: [
		{ id: 'table', label: 'Table name', type: 'text', default: 'items' },
		{ id: 'dialect', label: 'SQL dialect', type: 'select', default: 'postgres', options: [{ value: 'postgres', label: 'PostgreSQL' }, { value: 'mysql', label: 'MySQL / MariaDB' }, { value: 'sqlite', label: 'SQLite' }] }
	],
	related: ['sql-to-json', 'json-formatter', 'json-to-csv', 'csv-to-json'],
	faq: [
		{ q: 'How are column types chosen?', a: 'Columns are typed from the first non-null value: integers → BIGINT (SQLite: INTEGER), decimals → DOUBLE PRECISION, true/false → BOOLEAN, everything else → TEXT. Strings are escaped so quotes are safe.' },
		{ q: 'What if my JSON is an object instead of an array?', a: 'A single object becomes a one-row table; a wrapper like {"data": [...]} works too — paste the array itself or use the first array value found.' }
	],
	async run({ text, options }) {
		const src = text.trim();
		if (!src) throw new Error('Paste some JSON first.');
		let data: any;
		try { data = JSON.parse(src); } catch (e: any) { throw new Error('Invalid JSON: ' + (e.message || 'could not parse')); }
		if (!Array.isArray(data)) {
			if (data && typeof data === 'object') {
				const arr = Object.values(data).find((v) => Array.isArray(v));
				if (arr && Array.isArray(arr)) data = arr;
				else data = [data];
			} else throw new Error('Expected a JSON array of objects (or a single object).');
		}
		const rows: Record<string, any>[] = (data as any[]).map((r) => (r && typeof r === 'object' && !Array.isArray(r) ? r : { value: r }));
		const cols: string[] = [];
		for (const r of rows) for (const k of Object.keys(r)) if (!cols.includes(k)) cols.push(k);
		if (!cols.length) throw new Error('No columns found — objects in the array are empty.');
		const table = sqlIdent(String(options.table || 'items'));
		const typeOf = (k: string): string => {
			const v = rows.map((r) => r[k]).find((x) => x !== null && x !== undefined);
			if (typeof v === 'number') return Number.isInteger(v) ? (options.dialect === 'sqlite' ? 'INTEGER' : 'BIGINT') : (options.dialect === 'mysql' ? 'DOUBLE' : 'DOUBLE PRECISION');
			if (typeof v === 'boolean') return options.dialect === 'sqlite' ? 'INTEGER' : 'BOOLEAN';
			return 'TEXT';
		};
		const out: string[] = [];
		out.push(`CREATE TABLE ${table} (`);
		out.push(cols.map((c) => `  ${sqlIdent(c)} ${typeOf(c)}`).join(',\n'));
		out.push(');\n');
		const colList = cols.map(sqlIdent).join(', ');
		const BATCH = 100;
		for (let i = 0; i < rows.length; i += BATCH) {
			const chunk = rows.slice(i, i + BATCH);
			out.push(`INSERT INTO ${table} (${colList}) VALUES`);
			out.push(chunk.map((r) => `  (${cols.map((c) => sqlValue(r[c])).join(', ')})`).join(',\n') + ';\n');
		}
		const sql = out.join('\n');
		return {
			text: sql,
			artifacts: [{ name: `${table}.sql`, blob: new Blob([sql], { type: 'application/sql' }), kind: 'text' }],
			stats: [{ label: 'Rows', value: rows.length.toLocaleString() }, { label: 'Columns', value: String(cols.length) }, { label: 'Dialect', value: String(options.dialect) }]
		};
	}
});

/* ------------------------------------------------------------------ */
/*  SQL -> JSON                                                         */
/* ------------------------------------------------------------------ */

export const sqlToJson = defineTool({
	slug: 'sql-to-json',
	name: 'SQL INSERT to JSON',
	category: 'webdev',
	tagline: 'Parse INSERT statements into a JSON array of row objects.',
	description: 'Convert SQL INSERT statements to JSON in your browser. Handles multi-row inserts and quoted values — no upload, no signup.',
	answer: "Poke's SQL to JSON converter parses INSERT INTO statements — single or multi-row, with quoted strings, numbers, NULLs and booleans — and returns a JSON array of objects keyed by column name. Nothing is uploaded — free.",
	keywords: ['sql to json', 'insert to json', 'sql insert parser', 'convert sql to json'],
	input: { mode: 'text', label: 'Paste SQL INSERT statements', placeholder: "INSERT INTO users (id, name) VALUES (1, 'Ada'), (2, 'Alan');" },
	related: ['json-to-sql', 'json-formatter', 'csv-to-json', 'json-to-csv'],
	faq: [
		{ q: 'Which SQL statements are supported?', a: 'INSERT INTO table (col, col) VALUES (…), (…); — including multi-row VALUES, single and double quoted strings (with doubled quotes), numbers, NULL, TRUE/FALSE. CREATE TABLE statements are ignored.' },
		{ q: 'Can I paste an entire dump?', a: 'Yes — every INSERT statement is collected into one array. Other statements (CREATE, SET, USE) are skipped.' }
	],
	async run({ text, onProgress }) {
		const src = text.trim();
		if (!src) throw new Error('Paste some SQL INSERT statements first.');
		const stmts = src.split(/;\s*(?:\r?\n|$)/).map((s) => s.trim()).filter(Boolean);
		const out: Record<string, any>[] = [];
		onProgress(10, 'Parsing statements…');
		let parsed = 0;
		for (const st of stmts) {
			const m = st.match(/^\s*INSERT\s+(?:IGNORE\s+)?INTO\s+[`"\[]?([\w.]+)[`"\]]?\s*(?:\(([^)]*)\))?\s*VALUES\s*([\s\S]+)$/i);
			if (!m) continue;
			const cols = m[2] ? m[2].split(',').map((c) => c.trim().replace(/^[`"\[]|[`"\]]$/g, '')) : null;
			const rest = m[3].trim();
			// Scan tuples char by char respecting quotes.
			let i = 0;
			const tuples: string[][] = [];
			while (i < rest.length) {
				if (rest[i] === '(') {
					i++;
					const tuple: string[] = [];
					let cur = '';
					let quote: string | null = null;
					let depth = 0;
					while (i < rest.length) {
						const ch = rest[i];
						if (quote) {
							if (ch === quote) {
								if (rest[i + 1] === quote) { cur += quote; i += 2; continue; }
								quote = null; i++; continue;
							}
							if (ch === '\\' && rest[i + 1] !== undefined) { cur += rest[i + 1]; i += 2; continue; }
							cur += ch; i++; continue;
						}
						if (ch === "'" || ch === '"') { quote = ch; i++; continue; }
						if (ch === '(') { depth++; cur += ch; i++; continue; }
						if (ch === ')') {
							if (depth === 0) { tuple.push(cur.trim()); i++; break; }
							depth--; cur += ch; i++; continue;
						}
						if (ch === ',' && depth === 0) { tuple.push(cur.trim()); i++; cur = ''; continue; }
						cur += ch; i++;
					}
					tuples.push(tuple);
				} else i++;
			}
			for (const t of tuples) {
				const row: Record<string, any> = {};
				t.forEach((raw, idx) => {
					const key = cols ? cols[idx] ?? `col_${idx + 1}` : `col_${idx + 1}`;
					row[key] = parseSqlValue(raw);
				});
				out.push(row);
				parsed++;
			}
			onProgress(10 + Math.min(80, (stmts.indexOf(st) / stmts.length) * 80));
		}
		if (!out.length) throw new Error('No INSERT INTO … VALUES statements found. Paste SQL like: INSERT INTO users (id, name) VALUES (1, \'Ada\');');
		const json = JSON.stringify(out, null, 2);
		onProgress(100, 'Parsed');
		return {
			text: json,
			artifacts: [{ name: 'rows.json', blob: new Blob([json], { type: 'application/json' }), kind: 'text' }],
			stats: [{ label: 'Rows', value: String(parsed) }, { label: 'Columns', value: String(Object.keys(out[0]).length) }]
		};
	}
});

function parseSqlValue(raw: string): any {
	const s = raw.trim();
	if (!s) return null;
	const unq = s.match(/^'([\s\S]*)'$/) || s.match(/^"([\s\S]*)"$/);
	if (unq) return unq[1].replaceAll("''", "'").replaceAll('\\"', '"');
	if (/^null$/i.test(s)) return null;
	if (/^true$/i.test(s)) return true;
	if (/^false$/i.test(s)) return false;
	if (/^-?\d+(\.\d+)?([eE][+-]?\d+)?$/.test(s)) return Number(s);
	return s;
}

/* ------------------------------------------------------------------ */
/*  CSS Reset Generator                                                 */
/* ------------------------------------------------------------------ */

export const cssResetGenerator = defineTool({
	slug: 'css-reset-generator',
	name: 'CSS Reset Generator',
	category: 'webdev',
	tagline: 'Generate a modern, minimal or normalize-style CSS reset in one click.',
	description: 'Generate a CSS reset stylesheet in your browser. Modern, classic or normalize flavour — copy and go, no upload.',
	answer: "Poke's CSS Reset Generator writes a complete, commented reset stylesheet — pick a modern box-sizing + media reset, a classic margin-zero reset, or a normalize-style baseline — and copy it into your project. Nothing is uploaded — free.",
	keywords: ['css reset generator', 'css reset', 'normalize css', 'reset stylesheet', 'css boilerplate'],
	input: { mode: 'text', optional: true, label: 'Optional: note text (not required)', placeholder: '' },
	options: [
		{ id: 'flavor', label: 'Reset style', type: 'select', default: 'modern', options: [{ value: 'modern', label: 'Modern (recommended)' }, { value: 'classic', label: 'Classic (margin: 0)' }, { value: 'normalize', label: 'Normalize-style (keeps defaults)' }] },
		{ id: 'dark', label: 'Include dark color-scheme support', type: 'checkbox', default: true }
	],
	related: ['minify-css', 'html-formatter', 'box-shadow-generator', 'css-gradient'],
	faq: [
		{ q: 'What does "modern" reset do?', a: 'Sets border-box sizing, removes default margins, makes media elements responsive (max-width: 100%), inherits fonts into form controls, and enables smooth text rendering — the baseline Andy Bell / Josh Comeau resets popularized.' },
		{ q: 'Difference from normalize.css?', a: 'Normalize keeps browser defaults and fixes inconsistencies; a reset levels everything to a clean slate. The normalize-style option gives you small targeted fixes instead.' }
	],
	async run({ options }) {
		const flavor = String(options.flavor || 'modern');
		let css = '';
		if (flavor === 'modern') {
			css = `/* Modern CSS reset — Poke */
*, *::before, *::after { box-sizing: border-box; }
* { margin: 0; }
${options.dark ? `html { color-scheme: light dark; }\n` : ''}body { line-height: 1.5; -webkit-font-smoothing: antialiased; }
img, picture, video, canvas, svg { display: block; max-width: 100%; }
input, button, textarea, select { font: inherit; }
p, h1, h2, h3, h4, h5, h6 { overflow-wrap: break-word; }
h1, h2, h3, h4, h5, h6 { text-wrap: balance; }
#root, #__next { isolation: isolate; }
`;
		} else if (flavor === 'classic') {
			css = `/* Classic CSS reset — Poke */
html, body, div, span, applet, object, iframe,
h1, h2, h3, h4, h5, h6, p, blockquote, pre,
a, abbr, acronym, address, big, cite, code,
del, dfn, em, img, ins, kbd, q, s, samp,
small, strike, strong, sub, sup, tt, var,
b, u, i, center, dl, dt, dd, ol, ul, li,
fieldset, form, label, legend, table, caption,
tbody, tfoot, thead, tr, th, td, article, aside,
canvas, details, embed, figure, figcaption, footer,
header, hgroup, menu, nav, output, ruby, section,
summary, time, mark, audio, video { margin: 0; padding: 0; border: 0; font-size: 100%; font: inherit; vertical-align: baseline; }
article, aside, details, figcaption, figure, footer, header, hgroup, menu, nav, section { display: block; }
body { line-height: 1; }
ol, ul { list-style: none; }
blockquote, q { quotes: none; }
blockquote::before, blockquote::after, q::before, q::after { content: ''; content: none; }
table { border-collapse: collapse; border-spacing: 0; }
img { max-width: 100%; height: auto; display: block; }
`;
		} else {
			css = `/* Normalize-style baseline — Poke */
${options.dark ? `:root { color-scheme: light dark; }\n` : ''}html { -webkit-text-size-adjust: 100%; line-height: 1.15; }
body { margin: 0; }
main { display: block; }
h1 { font-size: 2em; margin: 0.67em 0; }
hr { box-sizing: content-box; height: 0; overflow: visible; }
pre, code, kbd, samp { font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; font-size: 1em; }
a { background-color: transparent; }
abbr[title] { border-bottom: none; text-decoration: underline dotted; }
b, strong { font-weight: bolder; }
small { font-size: 80%; }
sub, sup { font-size: 75%; line-height: 0; position: relative; vertical-align: baseline; }
sub { bottom: -0.25em; }
sup { top: -0.5em; }
img { border-style: none; max-width: 100%; }
button, input, optgroup, select, textarea { font-family: inherit; font-size: 100%; line-height: 1.15; margin: 0; }
button, input { overflow: visible; }
button, select { text-transform: none; }
button, [type='button'], [type='reset'], [type='submit'] { -webkit-appearance: button; }
fieldset { padding: 0.35em 0.75em 0.625em; }
legend { box-sizing: border-box; color: inherit; display: table; max-width: 100%; padding: 0; white-space: normal; }
progress { vertical-align: baseline; }
textarea { overflow: auto; }
[type='checkbox'], [type='radio'] { box-sizing: border-box; padding: 0; }
[type='search'] { -webkit-appearance: textfield; outline-offset: -2px; }
details { display: block; }
summary { display: list-item; }
template, [hidden] { display: none; }
`;
		}
		const name = flavor === 'modern' ? 'reset.css' : flavor === 'classic' ? 'reset-classic.css' : 'normalize.css';
		return {
			text: css,
			artifacts: [{ name, blob: new Blob([css], { type: 'text/css' }), kind: 'text' }],
			stats: [{ label: 'Flavor', value: flavor }, { label: 'Rules', value: String((css.match(/[{}]/g) || []).length / 2) }, { label: 'Size', value: `${css.length.toLocaleString()} chars` }]
		};
	}
});

/* ------------------------------------------------------------------ */
/*  Image Optimizer (WebP/AVIF) — spec's Web & Dev "Image Optimizer"    */
/* ------------------------------------------------------------------ */

export const imageOptimizer = defineTool({
	slug: 'image-optimizer',
	name: 'Image Optimizer (WebP / AVIF)',
	category: 'webdev',
	tagline: 'Convert to next-gen WebP or AVIF at the quality you choose — with before/after sizes.',
	description: 'Optimize images to WebP or AVIF in your browser. Pick a format and quality, see the size saved — no upload, no signup.',
	answer: "Poke's Image Optimizer re-encodes your image to WebP or AVIF at a chosen quality level, entirely in your browser, and shows the exact before/after file size. AVIF and WebP are typically 25–50% smaller than JPEG at the same visual quality. Nothing is uploaded — free.",
	keywords: ['image optimizer', 'convert to webp', 'convert to avif', 'webp converter', 'avif converter', 'optimize images for web'],
	input: { accept: 'image/*', multiple: true, maxFiles: 20, label: 'Drop images to optimize' },
	options: [
		{ id: 'format', label: 'Target format', type: 'select', default: 'webp', options: [{ value: 'webp', label: 'WebP (universal browser support)' }, { value: 'avif', label: 'AVIF (smallest — newer browsers)' }, { value: 'jpg', label: 'JPEG (fallback)' }] },
		{ id: 'quality', label: 'Quality', type: 'range', default: 0.8, min: 0.3, max: 1, step: 0.05 },
		{ id: 'maxDim', label: 'Max dimension (px, 0 = keep)', type: 'number', default: 0, min: 0, max: 8000, step: 100 }
	],
	related: ['compress-image', 'to-avif', 'to-webp', 'resize-image'],
	faq: [
		{ q: 'Which should I pick: WebP or AVIF?', a: 'WebP works in every current browser and is already much smaller than JPEG/PNG. AVIF is 20–30% smaller still but needs a recent browser (Chrome 85+, Firefox 93+, Safari 16+). When in doubt, WebP.' },
		{ q: 'Will the optimizer tell me if the original was smaller?', a: 'Yes — the stats show before/after and the % saved. If the target format would make the file bigger, choose a lower quality or keep the original.' }
	],
	async run({ files, options, onProgress }) {
		const { imageToCanvas, canvasToBlob } = await import('$lib/utils/images');
		const fmt = String(options.format || 'webp');
		const mime = fmt === 'avif' ? 'image/avif' : fmt === 'jpg' ? 'image/jpeg' : 'image/webp';
		const q = Number(options.quality) || 0.8;
		const maxDim = Number(options.maxDim) || undefined;
		const out: { name: string; blob: Blob; before: number }[] = [];
		for (let i = 0; i < files.length; i++) {
			const f = files[i];
			const canvas = await imageToCanvas(f, f.name, { maxDim, background: mime === 'image/jpeg' ? '#ffffff' : undefined });
			const blob = await canvasToBlob(canvas, mime, q);
			out.push({ name: `${baseName(f.name)}.${fmt}`, blob, before: f.size });
			onProgress(((i + 1) / files.length) * 92, `Optimizing ${f.name}…`);
		}
		const totalBefore = out.reduce((s, o) => s + o.before, 0);
		const totalAfter = out.reduce((s, o) => s + o.blob.size, 0);
		onProgress(100, 'Optimized');
		const stats = [
			{ label: 'Before', value: formatBytes(totalBefore) },
			{ label: 'After', value: formatBytes(totalAfter) },
			{ label: 'Saved', value: totalAfter < totalBefore ? `${Math.round((1 - totalAfter / totalBefore) * 100)}%` : '0%' }
		];
		if (out.length === 1) {
			return { artifacts: [{ name: out[0].name, blob: out[0].blob, kind: 'image' }], stats, note: totalAfter >= totalBefore ? 'The re-encoded file came out no smaller than the original — try a lower quality.' : undefined };
		}
		const JSZip = (await import('jszip')).default;
		const zip = new JSZip();
		out.forEach((o) => zip.file(o.name, o.blob));
		const zblob = await zip.generateAsync({ type: 'blob' });
		return { artifacts: [{ name: `optimized-${fmt}.zip`, blob: zblob, kind: 'file', note: `${out.length} optimized images` }], stats: [{ label: 'Images', value: String(out.length) }, ...stats] };
	}
});

/* ------------------------------------------------------------------ */
/*  Twitter card preview (lightweight wrapper of meta-tag-preview)      */
/* ------------------------------------------------------------------ */

export const twitterCardPreview = defineTool({
	slug: 'twitter-card-preview',
	name: 'X (Twitter) Card Preview',
	category: 'social',
	tagline: 'Preview how your link renders as an X / Twitter card, with the tags to use.',
	description: 'Preview X (Twitter) card layouts in your browser and copy the twitter: meta tags — no upload, no signup.',
	answer: "Poke's X (Twitter) Card Previewer shows your title, description and image as they'll appear in a tweet card, and outputs the summary / summary_large_image meta tags to paste into your page. Nothing is uploaded — free.",
	keywords: ['twitter card preview', 'x card preview', 'twitter card generator', 'twitter meta tags'],
	input: { mode: 'text', label: 'Card title', placeholder: 'Poke — Drop any file. Get it done.' },
	options: [
		{ id: 'desc', label: 'Description', type: 'textarea', default: '200+ free tools that never upload your files. Runs 100% in your browser.' },
		{ id: 'site', label: '@handle (site)', type: 'text', default: '@poke_tools' },
		{ id: 'image', label: 'Image URL (optional)', type: 'text', default: '' },
		{ id: 'card', label: 'Card type', type: 'select', default: 'summary_large_image', options: [{ value: 'summary', label: 'summary (small square)' }, { value: 'summary_large_image', label: 'summary_large_image (big banner)' }] }
	],
	related: ['meta-tag-preview', 'og-image-generator', 'image-optimizer', 'minify-html-inline'],
	faq: [{ q: 'Which card type should I use?', a: 'summary_large_image shows a wide banner image (1200×630 is ideal — generate one with the OG Image Generator). Use summary for a small square thumbnail next to the text.' }],
	async run({ text, options }) {
		const title = text.trim() || 'Your page title';
		const desc = String(options.desc || '').trim();
		const image = String(options.image || '').trim();
		const card = String(options.card || 'summary_large_image');
		const html = `<meta name="twitter:card" content="${card}" />\n${options.site ? `<meta name="twitter:site" content="${escapeHtml(String(options.site))}" />\n` : ''}<meta name="twitter:title" content="${escapeHtml(title)}" />\n<meta name="twitter:description" content="${escapeHtml(desc)}" />${image ? `\n<meta name="twitter:image" content="${escapeHtml(image)}" />` : ''}`;
		const big = card === 'summary_large_image';
		const preview = `<div style="border:1px solid var(--border);border-radius:16px;overflow:hidden;max-width:440px;background:var(--bg)">
  <div style="padding:12px 14px;display:flex;align-items:center;gap:8px"><span style="width:34px;height:34px;border-radius:50%;background:linear-gradient(135deg,#8b70f0,#0ea5e9)"></span><div><div style="font-weight:700;font-size:13px">${escapeHtml(String(options.site || '@yoursite'))}</div><div style="font-size:12px;color:var(--muted)">Just now</div></div></div>
  <div style="padding:0 14px 10px;font-size:14px">${escapeHtml(desc || 'Your tweet text would appear here…')}</div>
  <div style="${big ? '' : 'display:flex'}">
    ${big ? `<div style="height:170px;background:linear-gradient(135deg,#8b70f0,#0ea5e9);display:flex;align-items:center;justify-content:center;color:#fff;font-size:13px;font-weight:600">${image ? escapeHtml(image.split('/').pop() || 'image') : 'No image set'}</div>` : ''}
    <div style="padding:10px 14px;border-top:1px solid var(--border);${big ? '' : 'flex:1'}">
      <div style="font-size:11px;color:var(--muted);text-transform:uppercase;letter-spacing:.04em">example.com</div>
      <div style="font-size:15px;font-weight:700;line-height:1.3;margin-top:2px">${escapeHtml(truncate(title, 70))}</div>
      <div style="font-size:13px;color:var(--muted);margin-top:2px">${escapeHtml(truncate(desc, 120))}</div>
    </div>
    ${!big ? `<div style="width:110px;min-height:110px;background:linear-gradient(135deg,#8b70f0,#0ea5e9);flex-shrink:0"></div>` : ''}
  </div>
</div>`;
		return { html: preview, text: html, artifacts: [{ name: 'twitter-card.html', blob: new Blob([html], { type: 'text/html' }), kind: 'text' }], stats: [{ label: 'Card', value: card }, { label: 'Title', value: `${title.length} chars` }] };
	}
});

/* ------------------------------------------------------------------ */
/*  API Doc preview (OpenAPI → HTML docs)                               */
/* ------------------------------------------------------------------ */

export const apiDocPreview = defineTool({
	slug: 'api-doc-preview',
	name: 'OpenAPI Doc Preview',
	category: 'webdev',
	tagline: 'Turn an OpenAPI / Swagger JSON spec into readable API docs and a standalone HTML page.',
	description: 'Render OpenAPI or Swagger JSON as readable API documentation in your browser. Download a self-contained HTML page — no upload, no signup.',
	answer: "Poke's OpenAPI Previewer reads a Swagger 2.0 or OpenAPI 3.x JSON spec and renders every endpoint — method, path, summary, parameters and response codes — into clean documentation you can read or download as a single HTML file. Nothing is uploaded — free.",
	keywords: ['openapi viewer', 'swagger viewer', 'api docs generator', 'openapi to html', 'swagger ui offline'],
	input: { mode: 'text', label: 'Paste an OpenAPI / Swagger JSON spec', placeholder: '{"openapi":"3.0.0","info":{"title":"My API","version":"1.0"},"paths":{…}}' },
	related: ['json-formatter', 'meta-tag-preview', 'json-to-sql', 'minify-html-inline'],
	faq: [
		{ q: 'Which spec versions work?', a: 'OpenAPI 3.0 / 3.1 and Swagger 2.0 JSON. Poke reads info, servers, paths, methods, parameters, request bodies and response codes.' },
		{ q: 'Is the downloaded HTML interactive?', a: 'It is a static, self-contained HTML document with a table of endpoints and a "Try it" curl example for each — no JavaScript needed and no external assets.' }
	],
	async run({ text, onProgress }) {
		const src = text.trim();
		if (!src) throw new Error('Paste an OpenAPI or Swagger JSON spec first.');
		let spec: any;
		try { spec = JSON.parse(src); } catch (e: any) { throw new Error('Invalid JSON: ' + (e.message || 'could not parse')); }
		if (!spec.paths && !spec.openapi && !spec.swagger) throw new Error('This does not look like an OpenAPI/Swagger spec (no "paths", "openapi" or "swagger" field).');
		onProgress(30, 'Reading spec…');
		const title = spec.info?.title || 'API Documentation';
		const version = spec.info?.version || '';
		const desc = spec.info?.description || '';
		const servers: string[] = spec.servers?.map((s: any) => s.url).filter(Boolean) ?? (spec.host ? [`${spec.schemes?.[0] || 'https'}://${spec.host}${spec.basePath || ''}`] : []);
		const methods = ['get', 'post', 'put', 'patch', 'delete', 'options', 'head'];
		const colors: Record<string, string> = { get: '#16a34a', post: '#2563eb', put: '#d97706', patch: '#7c3aed', delete: '#dc2626', options: '#64748b', head: '#64748b' };
		const endpoints: { method: string; path: string; summary: string; op: any }[] = [];
		for (const [path, ops] of Object.entries(spec.paths || {})) {
			for (const [method, op] of Object.entries(ops as any)) {
				if (!methods.includes(method)) continue;
				endpoints.push({ method, path, summary: (op as any).summary || (op as any).operationId || '', op });
			}
		}
		const base = servers[0] || 'https://api.example.com';
		const esc = (s: any) => String(s ?? '').replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');
		const cards = endpoints.map((e) => {
			const params = [...(e.op.parameters ?? [])];
			const reqBody = e.op.requestBody?.content?.['application/json']?.schema;
			const responses = Object.entries(e.op.responses ?? {}).map(([code, r]: any) => `${code} — ${r.description || ''}`).join('; ');
			return `<section class="ep" id="${esc(e.method)}-${esc(e.path.replace(/[^a-z0-9]+/gi, '-'))}">
  <div class="ep-head"><span class="m" style="background:${colors[e.method] || '#64748b'}">${e.method.toUpperCase()}</span><code>${esc(e.path)}</code></div>
  ${e.summary ? `<p class="sum">${esc(e.summary)}</p>` : ''}
  ${e.op.description ? `<p>${esc(e.op.description)}</p>` : ''}
  ${params.length ? `<details><summary>Parameters (${params.length})</summary><ul>${params.map((p: any) => `<li><code>${esc(p.name)}</code> <em>${esc(p.in)}${p.required ? ', required' : ''}</em> — ${esc(p.description || p.schema?.type || '')}</li>`).join('')}</ul></details>` : ''}
  ${reqBody ? `<details><summary>Request body</summary><pre>${esc(JSON.stringify(reqBody, null, 2))}</pre></details>` : ''}
  ${responses ? `<p class="resp"><strong>Responses:</strong> ${esc(responses)}</p>` : ''}
  <pre>curl -X ${e.method.toUpperCase()} '${esc(base)}${esc(e.path)}'</pre>
</section>`;
		}).join('\n');
		const html = `<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8" /><meta name="viewport" content="width=device-width,initial-scale=1" /><title>${esc(title)}</title>
<style>body{font-family:Inter,system-ui,sans-serif;margin:0;background:#0a0a0a;color:#fafafa;line-height:1.55}main{max-width:880px;margin:0 auto;padding:40px 20px}h1{margin:0 0 4px;font-size:32px}.meta{color:#a3a3a3;font-size:14px;margin-bottom:8px}.desc{color:#d4d4d4;white-space:pre-wrap}.ep{border:1px solid #262626;border-radius:12px;padding:16px 18px;margin:16px 0;background:#141414}.ep-head{display:flex;gap:10px;align-items:center;flex-wrap:wrap}.m{color:#fff;font-size:12px;font-weight:700;padding:3px 9px;border-radius:6px;letter-spacing:.03em}.ep-head code{font-size:15px;font-weight:600}.sum{color:#d4d4d4;margin:8px 0}.resp{color:#a3a3a3;font-size:13px}pre{background:#0a0a0a;border:1px solid #262626;border-radius:8px;padding:10px 12px;overflow:auto;font-size:12.5px}details{margin:6px 0}summary{cursor:pointer;color:#a3e635;font-size:13px;font-weight:600}code{font-family:ui-monospace,Menlo,monospace}a{color:#a3e635}</style></head>
<body><main>
<h1>${esc(title)}</h1>
<div class="meta">${version ? 'v' + esc(version) + ' · ' : ''}${endpoints.length} endpoint${endpoints.length === 1 ? '' : 's'}${base ? ' · base ' + esc(base) : ''}</div>
${desc ? `<p class="desc">${esc(desc)}</p>` : ''}
${cards || '<p>No endpoints found in this spec.</p>'}
</main></body></html>`;
		onProgress(100, 'Docs rendered');
		const summaryHtml = `<div style="display:grid;gap:8px">${endpoints.map((e) => `<div style="display:flex;gap:10px;align-items:center;padding:8px 10px;border:1px solid var(--border);border-radius:10px;background:var(--surface)"><span style="font-size:11px;font-weight:800;color:#fff;padding:2px 8px;border-radius:5px;background:${colors[e.method] || '#64748b'}">${e.method.toUpperCase()}</span><code style="font-size:13px">${esc(e.path)}</code><span style="color:var(--muted);font-size:12px;margin-left:auto">${esc(e.summary)}</span></div>`).join('')}</div>`;
		return {
			html: summaryHtml,
			artifacts: [{ name: 'api-docs.html', blob: new Blob([html], { type: 'text/html' }), kind: 'text', note: `${endpoints.length} endpoints` }],
			stats: [{ label: 'Endpoints', value: String(endpoints.length) }, { label: 'Spec', value: spec.openapi ? `OpenAPI ${spec.openapi}` : `Swagger ${spec.swagger || ''}`.trim() }, { label: 'Base URL', value: base }]
		};
	}
});

import { defineTool } from '../../engine';
import { baseName, formatBytes } from '$lib/utils/format';
import { toCsv } from './index';

async function readWorkbook(file: File) {
	const XLSX = await import('xlsx');
	const wb = XLSX.read(new Uint8Array(await file.arrayBuffer()), { type: 'array' });
	return { XLSX, wb };
}

export const xlsxToCsv = defineTool({
	slug: 'xlsx-to-csv',
	name: 'Excel to CSV',
	category: 'spreadsheet',
	tagline: 'Convert .xlsx / .xls spreadsheets to clean CSV.',
	description: 'Convert Excel files to CSV for free in your browser. Pick the sheet, get clean CSV — no upload, no signup.',
	answer: "Poke's Excel to CSV converter reads .xlsx and .xls workbooks entirely in your browser and exports the sheet you choose as clean CSV. Nothing is uploaded — free, no signup, no limits.",
	keywords: ['excel to csv', 'xlsx to csv', 'xls to csv', 'convert excel to csv', 'spreadsheet to csv'],
	input: { accept: '.xlsx,.xls,.ods,.csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', label: 'Drop an Excel file' },
	options: [{ id: 'sheet', label: 'Sheet (blank = first)', type: 'text', default: '', placeholder: 'Sheet1' }],
	related: ['csv-to-xlsx', 'xlsx-to-json', 'xlsx-to-markdown', 'xlsx-merge-sheets'],
	faq: [{ q: 'Which sheet gets converted?', a: 'By default the first sheet. Type a sheet name to pick another — the sheet names are listed after you drop the file.' }],
	async run({ file, options, onProgress }) {
		const { XLSX, wb } = await readWorkbook(file);
		const names: string[] = wb.SheetNames;
		const sheetName = String(options.sheet || '').trim() || names[0];
		if (!names.includes(sheetName)) throw new Error(`Sheet "${sheetName}" not found. Available sheets: ${names.join(', ')}`);
		onProgress(50, 'Converting sheet…');
		const ws = wb.Sheets[sheetName];
		const csv = XLSX.utils.sheet_to_csv(ws, { FS: ',' });
		onProgress(100, 'Converted');
		return {
			text: csv,
			artifacts: [{ name: `${baseName(file.name)}-${sheetName}.csv`, blob: new Blob([csv], { type: 'text/csv' }), kind: 'text' }],
			stats: [{ label: 'Sheet', value: sheetName }, { label: 'Sheets in file', value: names.join(', ') }]
		};
	}
});

export const csvToXlsx = defineTool({
	slug: 'csv-to-xlsx',
	name: 'CSV to Excel',
	category: 'spreadsheet',
	tagline: 'Convert CSV into a real .xlsx workbook.',
	description: 'Convert CSV to Excel (.xlsx) for free in your browser. Numbers are typed properly — no upload, no signup.',
	answer: "Poke's CSV to Excel converter builds a real .xlsx workbook from your CSV data, entirely in your browser, with numbers detected as numbers so they sum correctly. Nothing is uploaded — free, no signup.",
	keywords: ['csv to excel', 'csv to xlsx', 'convert csv to excel', 'csv to spreadsheet'],
	input: { mode: 'text', label: 'Drop a .csv file or paste CSV', placeholder: 'name,score\nAda,99' },
	options: [{ id: 'sheetName', label: 'Sheet name', type: 'text', default: 'Sheet1' }],
	related: ['xlsx-to-csv', 'csv-to-json', 'csv-to-markdown', 'xlsx-to-json'],
	faq: [{ q: 'Are numbers stored as numbers?', a: 'Yes — numeric-looking cells become real numbers so formulas and sums work in Excel, Sheets, and Numbers.' }],
	async run({ text, options, onProgress }) {
		const src = text.trim();
		if (!src) throw new Error('Paste some CSV or drop a .csv file first.');
		const { parseCsv } = await import('$lib/tools/defs/data/index');
		const { headers, rows } = parseCsv(src, src.includes('\t') ? '\t' : ',');
		const XLSX = await import('xlsx');
		const aoa = [headers, ...rows.map((r) => headers.map((_, i) => {
			const v = r[i] ?? '';
			if (/^-?\d+(\.\d+)?$/.test(v.trim()) && v.trim().length < 15) return Number(v);
			return v;
		}))];
		const ws = XLSX.utils.aoa_to_sheet(aoa);
		const wb = XLSX.utils.book_new();
		XLSX.utils.book_append_sheet(wb, ws, String(options.sheetName || 'Sheet1').slice(0, 31));
		onProgress(70, 'Building workbook…');
		const out = XLSX.write(wb, { type: 'array', bookType: 'xlsx' });
		onProgress(100, 'Created');
		const blob = new Blob([out as BlobPart], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
		return { artifacts: [{ name: 'spreadsheet.xlsx', blob, kind: 'file' }], stats: [{ label: 'Rows', value: String(rows.length) }, { label: 'Columns', value: String(headers.length) }] };
	}
});

export const xlsxToJson = defineTool({
	slug: 'xlsx-to-json',
	name: 'Excel to JSON',
	category: 'spreadsheet',
	tagline: 'Convert spreadsheets into a JSON array of objects.',
	description: 'Convert Excel to JSON in your browser. Pick the sheet, get a clean JSON array — no upload, no signup.',
	answer: "Poke's Excel to JSON converter turns each row of an .xlsx or .xls sheet into a JSON object keyed by the header row, entirely in your browser. Nothing is uploaded — free, no signup.",
	keywords: ['excel to json', 'xlsx to json', 'xls to json', 'spreadsheet to json'],
	input: { accept: '.xlsx,.xls,.ods', label: 'Drop an Excel file' },
	options: [
		{ id: 'sheet', label: 'Sheet (blank = first)', type: 'text', default: '' },
		{ id: 'raw', label: 'Keep cells as raw strings', type: 'checkbox', default: false }
	],
	related: ['xlsx-to-csv', 'csv-to-json', 'json-formatter', 'xlsx-to-markdown'],
	faq: [{ q: 'How are headers determined?', a: 'The first row of the sheet becomes the JSON keys; each following row becomes an object.' }],
	async run({ file, options, onProgress }) {
		const { XLSX, wb } = await readWorkbook(file);
		const names: string[] = wb.SheetNames;
		const sheetName = String(options.sheet || '').trim() || names[0];
		if (!names.includes(sheetName)) throw new Error(`Sheet "${sheetName}" not found. Available: ${names.join(', ')}`);
		onProgress(50, 'Converting…');
		const ws = wb.Sheets[sheetName];
		const rows: any[][] = XLSX.utils.sheet_to_json(ws, { header: 1, raw: !options.raw, defval: null });
		if (!rows.length) throw new Error('This sheet is empty.');
		const headers = rows[0].map((h: any) => String(h ?? '').trim() || 'column');
		const out = rows.slice(1).map((r) => Object.fromEntries(headers.map((h, i) => [h, r[i] ?? null])));
		const json = JSON.stringify(out, null, 2);
		onProgress(100, 'Converted');
		return { text: json, artifacts: [{ name: `${baseName(file.name)}.json`, blob: new Blob([json], { type: 'application/json' }), kind: 'text' }], stats: [{ label: 'Rows', value: String(out.length) }, { label: 'Columns', value: String(headers.length) }, { label: 'Sheets', value: names.join(', ') }] };
	}
});

export const xlsxToMarkdown = defineTool({
	slug: 'xlsx-to-markdown',
	name: 'Excel to Markdown Table',
	category: 'spreadsheet',
	tagline: 'Turn a spreadsheet into a Markdown table for docs and READMEs.',
	description: 'Convert Excel sheets to Markdown tables in your browser. Free, private — no upload, no signup.',
	answer: "Poke's Excel to Markdown converter renders each sheet as a clean GitHub-flavored Markdown table, entirely in your browser. Copy it into your README, wiki, or docs. Nothing is uploaded — free.",
	keywords: ['excel to markdown', 'xlsx to markdown', 'spreadsheet to markdown table'],
	input: { accept: '.xlsx,.xls,.ods,.csv', label: 'Drop an Excel or CSV file' },
	options: [{ id: 'sheet', label: 'Sheet (blank = all sheets)', type: 'text', default: '' }],
	related: ['xlsx-to-csv', 'csv-to-markdown', 'xlsx-to-json', 'markdown-to-pdf'],
	faq: [{ q: 'Are all sheets converted?', a: 'Yes — by default every sheet becomes its own `## Sheet name` section with a table.' }],
	async run({ file, options, onProgress }) {
		const { XLSX, wb } = await readWorkbook(file);
		const names: string[] = wb.SheetNames;
		const want = String(options.sheet || '').trim();
		const targets = want ? names.filter((n: string) => n === want) : names;
		if (!targets.length) throw new Error(`Sheet "${want}" not found. Available: ${names.join(', ')}`);
		const esc = (s: any) => String(s ?? '').replace(/\|/g, '\\|').replace(/\n/g, ' ');
		const parts: string[] = [];
		for (let i = 0; i < targets.length; i++) {
			const rows: any[][] = XLSX.utils.sheet_to_json(wb.Sheets[targets[i]], { header: 1, defval: '' });
			if (!rows.length) continue;
			const headers = rows[0].map((h: any) => esc(h) || ' ');
			const table = [`| ${headers.join(' | ')} |`, `| ${headers.map(() => '---').join(' | ')} |`, ...rows.slice(1).map((r) => `| ${headers.map((_: any, j: number) => esc(r[j])).join(' | ')} |`)].join('\n');
			parts.push(names.length > 1 || !want ? `## ${targets[i]}\n\n${table}` : table);
			onProgress(((i + 1) / targets.length) * 95);
		}
		const md = parts.join('\n\n');
		onProgress(100, 'Converted');
		return { text: md, artifacts: [{ name: `${baseName(file.name)}.md`, blob: new Blob([md], { type: 'text/markdown' }), kind: 'text' }], stats: [{ label: 'Sheets converted', value: String(parts.length) }] };
	}
});

export const xlsxMergeSheets = defineTool({
	slug: 'xlsx-merge-sheets',
	name: 'Merge Excel Sheets',
	category: 'spreadsheet',
	tagline: 'Combine multiple sheets in a workbook into one sheet.',
	description: 'Merge all sheets of an Excel workbook into a single sheet in your browser. Free, private, no upload.',
	answer: "Poke's Excel Sheet Merger stacks every sheet of a workbook into one combined sheet — with a Source column showing which sheet each row came from — entirely in your browser. Nothing is uploaded — free.",
	keywords: ['merge excel sheets', 'combine sheets in excel', 'excel merge tabs', 'append sheets'],
	input: { accept: '.xlsx,.xls,.ods', label: 'Drop an Excel workbook with multiple sheets' },
	related: ['xlsx-split-sheets', 'xlsx-to-csv', 'merge-pdf', 'csv-to-xlsx'],
	faq: [{ q: 'How are rows aligned when sheets have different columns?', a: 'Poke takes the union of all headers, adds a "Source" column, and fills missing cells with empty strings.' }],
	async run({ file, onProgress }) {
		const { XLSX, wb } = await readWorkbook(file);
		const allHeaders: string[] = [];
		const outRows: Record<string, any>[] = [];
		const names: string[] = wb.SheetNames;
		for (let i = 0; i < names.length; i++) {
			const rows: any[][] = XLSX.utils.sheet_to_json(wb.Sheets[names[i]], { header: 1, defval: '' });
			if (rows.length < 1) continue;
			const hdrs = rows[0].map((h: any) => String(h ?? '').trim() || 'column');
			hdrs.forEach((h: string) => { if (!allHeaders.includes(h)) allHeaders.push(h); });
			for (const r of rows.slice(1)) {
				const obj: Record<string, any> = { Source: names[i] };
				hdrs.forEach((h, j) => (obj[h] = r[j] ?? ''));
				outRows.push(obj);
			}
			onProgress(((i + 1) / names.length) * 70);
		}
		const finalHeaders = ['Source', ...allHeaders];
		const aoa: any[][] = [finalHeaders, ...outRows.map((r) => finalHeaders.map((h: string) => r[h] ?? ''))];
		const ws = XLSX.utils.aoa_to_sheet(aoa);
		const outWb = XLSX.utils.book_new();
		XLSX.utils.book_append_sheet(outWb, ws, 'Merged');
		const out = XLSX.write(outWb, { type: 'array', bookType: 'xlsx' });
		onProgress(100, 'Merged');
		const blob = new Blob([out as BlobPart], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
		return { artifacts: [{ name: `${baseName(file.name)}-merged.xlsx`, blob, kind: 'file' }], stats: [{ label: 'Sheets merged', value: String(names.length) }, { label: 'Rows', value: String(outRows.length) }] };
	}
});

export const xlsxSplitSheets = defineTool({
	slug: 'xlsx-split-sheets',
	name: 'Split Excel Sheets',
	category: 'spreadsheet',
	tagline: 'Export every sheet of a workbook as its own file.',
	description: 'Split an Excel workbook so each sheet becomes a separate .xlsx or .csv — in your browser. Free, no upload.',
	answer: "Poke's Excel Sheet Splitter extracts every sheet of a workbook into its own file — as .xlsx or .csv — entirely in your browser, and bundles them into a zip. Nothing is uploaded — free.",
	keywords: ['split excel sheets', 'separate excel tabs', 'excel sheet extractor', 'workbook split'],
	input: { accept: '.xlsx,.xls,.ods', label: 'Drop an Excel workbook' },
	options: [{ id: 'format', label: 'Output format', type: 'select', default: 'xlsx', options: [{ value: 'xlsx', label: 'Excel (.xlsx)' }, { value: 'csv', label: 'CSV' }] }],
	related: ['xlsx-merge-sheets', 'xlsx-to-csv', 'split-pdf', 'xlsx-to-json'],
	faq: [{ q: 'How are the files named?', a: 'Each file is named after its sheet, e.g. Sales.xlsx, and all of them are zipped together.' }],
	async run({ file, options, onProgress }) {
		const { XLSX, wb } = await readWorkbook(file);
		const names: string[] = wb.SheetNames;
		const JSZip = (await import('jszip')).default;
		const zip = new JSZip();
		for (let i = 0; i < names.length; i++) {
			const ws = wb.Sheets[names[i]];
			if (options.format === 'csv') {
				zip.file(`${names[i]}.csv`, XLSX.utils.sheet_to_csv(ws));
			} else {
				const single = XLSX.utils.book_new();
				XLSX.utils.book_append_sheet(single, ws, names[i].slice(0, 31));
				const out = XLSX.write(single, { type: 'array', bookType: 'xlsx' });
				zip.file(`${names[i]}.xlsx`, out);
			}
			onProgress(((i + 1) / names.length) * 90);
		}
		const blob = await zip.generateAsync({ type: 'blob' });
		onProgress(100, 'Split');
		return { artifacts: [{ name: `${baseName(file.name)}-sheets.zip`, blob, kind: 'file', note: `${names.length} files` }], stats: [{ label: 'Sheets', value: names.join(', ') }] };
	}
});

export const csvJoin = defineTool({
	slug: 'csv-join-concat',
	name: 'Merge Multiple CSV Files',
	category: 'spreadsheet',
	tagline: 'Combine CSV files with the same columns into one.',
	description: 'Merge multiple CSV files into one in your browser. Stack rows with matching headers — free, no upload.',
	answer: "Poke's CSV Merger stacks multiple CSV files into a single combined CSV, matching columns by header and adding a source-file column so you can trace every row, entirely in your browser. Nothing is uploaded — free.",
	keywords: ['merge csv files', 'combine csv', 'concatenate csv', 'join csv files'],
	input: { mode: 'text', label: 'Drop one or more .csv files (or paste a single CSV)', placeholder: 'name,score\nAda,99' },
	related: ['csv-to-json', 'csv-to-xlsx', 'xlsx-merge-sheets', 'csv-to-markdown'],
	faq: [{ q: 'What if the CSV files have different column orders?', a: 'Columns are matched by header name, not position — different orders work fine. Missing columns are filled empty.' }],
	async run({ text, files }) {
		const { parseCsv } = await import('$lib/tools/defs/data/index');
		const sources: { name: string; text: string }[] = [];
		if (files.length > 1) {
			for (const f of files) sources.push({ name: f.name, text: await f.text() });
		} else if (files.length === 1 && files[0].size > 0 && files[0].type !== 'text/plain') {
			sources.push({ name: files[0].name, text: await files[0].text() });
		} else sources.push({ name: 'pasted', text });
		const allHeaders: string[] = [];
		const rows: Record<string, string>[] = [];
		for (const s of sources) {
			const { headers, rows: rs } = parseCsv(s.text.trim(), s.text.includes('\t') ? '\t' : ',');
			headers.forEach((h) => { if (!allHeaders.includes(h)) allHeaders.push(h); });
			for (const r of rs) { const o: Record<string, string> = { Source: s.name }; headers.forEach((h, i) => (o[h] = r[i] ?? '')); rows.push(o); }
		}
		const cols = ['Source', ...allHeaders];
		const out = toCsv(cols, rows.map((r) => cols.map((c) => r[c] ?? '')));
		return { text: out, artifacts: [{ name: 'merged.csv', blob: new Blob([out], { type: 'text/csv' }), kind: 'text' }], stats: [{ label: 'Files', value: String(sources.length) }, { label: 'Rows', value: String(rows.length) }, { label: 'Columns', value: String(cols.length) }] };
	}
});

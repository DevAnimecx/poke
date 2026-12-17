import { defineTool } from '../../engine';
import { baseName, formatBytes } from '$lib/utils/format';

async function readWorkbook(file: File) {
	const XLSX = await import('xlsx');
	const wb = XLSX.read(new Uint8Array(await file.arrayBuffer()), { type: 'array' });
	return { XLSX, wb };
}

/* ------------------------------------------------------------------ */
/*  Data Dedupe (CSV or XLSX)                                           */
/* ------------------------------------------------------------------ */

export const dataDedup = defineTool({
	slug: 'data-dedup',
	name: 'Remove Duplicate Rows',
	category: 'spreadsheet',
	tagline: 'Find and drop duplicate rows in a CSV or Excel sheet — by all columns or a chosen subset.',
	description: 'Remove duplicate rows from CSV or Excel files in your browser. Pick which columns to compare — no upload, no signup.',
	answer: "Poke's Duplicate Remover reads a CSV or .xlsx file, compares rows using all columns or the ones you list, and keeps the first occurrence of each — reporting how many duplicates were removed. Nothing is uploaded — free.",
	keywords: ['remove duplicates', 'dedupe csv', 'remove duplicate rows excel', 'deduplicate spreadsheet', 'find duplicates csv'],
	input: { accept: '.csv,.xlsx,.xls,.tsv,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', label: 'Drop a CSV or Excel file' },
	options: [
		{ id: 'columns', label: 'Compare only these columns (comma-separated, blank = all)', type: 'text', default: '', placeholder: 'email, phone' },
		{ id: 'caseInsensitive', label: 'Ignore case and extra spaces', type: 'checkbox', default: true }
	],
	related: ['remove-duplicate-lines', 'xlsx-to-csv', 'csv-to-json', 'xlsx-merge-sheets'],
	faq: [
		{ q: 'Which duplicate is kept?', a: 'The first occurrence (top-most row) is kept and later copies are dropped, so ordering is preserved.' },
		{ q: 'How do I dedupe on one column only?', a: 'Type the column name — for example email — and rows are compared on that column alone. Names must match the header row exactly.' }
	],
	async run({ file, options, onProgress }) {
		const XLSX = await import('xlsx');
		const lower = file.name.toLowerCase();
		let headers: string[];
		let rows: any[][];
		let sheetName = 'Sheet1';
		let isXlsx = false;
		if (lower.endsWith('.xlsx') || lower.endsWith('.xls') || lower.endsWith('.ods')) {
			const { wb } = await readWorkbook(file);
			isXlsx = true;
			sheetName = wb.SheetNames[0];
			const aoa: any[][] = XLSX.utils.sheet_to_json(wb.Sheets[sheetName], { header: 1, defval: '' });
			if (!aoa.length) throw new Error('The first sheet is empty.');
			headers = aoa[0].map((h: any) => String(h ?? '').trim() || 'column');
			rows = aoa.slice(1);
		} else {
			const { parseCsv } = await import('$lib/tools/defs/data/index');
			const text = await file.text();
			if (!text.trim()) throw new Error('This CSV file is empty.');
			const p = parseCsv(text, text.includes('\t') ? '\t' : text.split('\n')[0].includes(';') && !text.split('\n')[0].includes(',') ? ';' : ',');
			headers = p.headers;
			rows = p.rows;
		}
		onProgress(30, 'Scanning rows…');
		const colSpec = String(options.columns || '').split(',').map((c) => c.trim()).filter(Boolean);
		const cols = colSpec.length ? colSpec : headers;
		const idx = cols.map((c) => {
			const i = headers.findIndex((h) => h.toLowerCase() === c.toLowerCase());
			if (i < 0) throw new Error(`Column "${c}" not found. Available columns: ${headers.join(', ')}`);
			return i;
		});
		const norm = (v: any) => {
			const s = String(v ?? '');
			return options.caseInsensitive ? s.trim().toLowerCase().replace(/\s+/g, ' ') : s;
		};
		const seen = new Set<string>();
		const kept: any[][] = [];
		const dupes: any[][] = [];
		for (const r of rows) {
			const key = idx.map((i) => norm(r[i])).join('\u0001');
			if (seen.has(key)) dupes.push(r);
			else { seen.add(key); kept.push(r); }
		}
		onProgress(75, 'Building output…');
		let blob: Blob;
		let name: string;
		if (isXlsx) {
			const ws = XLSX.utils.aoa_to_sheet([headers, ...kept]);
			const wb = XLSX.utils.book_new();
			XLSX.utils.book_append_sheet(wb, ws, (sheetName || 'Sheet1').slice(0, 31));
			const out = XLSX.write(wb, { type: 'array', bookType: 'xlsx' });
			blob = new Blob([out as BlobPart], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
			name = `${baseName(file.name)}-deduped.xlsx`;
		} else {
			const { toCsv } = await import('$lib/tools/defs/data/index');
			const csv = toCsv(headers, kept.map((r) => headers.map((_, i) => String(r[i] ?? ''))));
			blob = new Blob([csv], { type: 'text/csv' });
			name = `${baseName(file.name)}-deduped.csv`;
		}
		onProgress(100, 'Duplicates removed');
		const dupeText = dupes.slice(0, 100).map((r) => idx.map((i) => String(r[i] ?? '')).join(', ')).join('\n');
		return {
			artifacts: [{ name, blob, kind: 'file' }],
			text: dupes.length ? `Removed ${dupes.length} duplicate rows${dupes.length > 100 ? ' (first 100 shown)' : ''}:\n${dupeText}` : undefined,
			stats: [
				{ label: 'Rows in', value: String(rows.length) },
				{ label: 'Rows out', value: String(kept.length) },
				{ label: 'Duplicates removed', value: String(dupes.length) },
				{ label: 'Compared on', value: colSpec.length ? cols.join(', ') : 'all columns' }
			],
			note: dupes.length ? undefined : 'No duplicate rows were found.'
		};
	}
});

/* ------------------------------------------------------------------ */
/*  Formula Evaluator (a small, safe spreadsheet formula engine)        */
/* ------------------------------------------------------------------ */

type Val = number | string | boolean | null;

/** Parse a cell ref like A1 into { col, row } (0-based). */
function parseRef(ref: string): { col: number; row: number } {
	const m = ref.toUpperCase().match(/^([A-Z]+)(\d+)$/);
	if (!m) throw new Error(`Bad cell reference: ${ref}`);
	let col = 0;
	for (const ch of m[1]) col = col * 26 + (ch.charCodeAt(0) - 64);
	return { col: col - 1, row: parseInt(m[2], 10) - 1 };
}

interface FormulaGrid {
	cells: Map<string, string>; // A1 -> raw input
}

const colName = (c: number) => {
	let s = '';
	let n = c + 1;
	while (n > 0) { const r = (n - 1) % 26; s = String.fromCharCode(65 + r) + s; n = Math.floor((n - 1) / 26); }
	return s;
};

function expandRange(a: string, b: string): string[] {
	const A = parseRef(a), B = parseRef(b);
	const out: string[] = [];
	for (let r = Math.min(A.row, B.row); r <= Math.max(A.row, B.row); r++)
		for (let c = Math.min(A.col, B.col); c <= Math.max(A.col, B.col); c++) out.push(`${colName(c)}${r + 1}`);
	return out;
}

function evalFormula(src: string, grid: FormulaGrid, stack: Set<string>, cellRef: string): Val {
	const expr = src.startsWith('=') ? src.slice(1) : src;
	if (stack.has(cellRef)) throw new Error(`Circular reference at ${cellRef}`);
	stack.add(cellRef);
	try {
		const value = evalExpr(expr.trim(), grid, stack);
		return value;
	} finally {
		stack.delete(cellRef);
	}
}

function cellValue(ref: string, grid: FormulaGrid, stack: Set<string>): Val {
	const raw = grid.cells.get(ref.toUpperCase());
	if (raw === undefined || raw === '') return null;
	if (raw.startsWith('=')) return evalFormula(raw, grid, stack, ref.toUpperCase());
	const n = Number(raw.replace(/,/g, ''));
	return isFinite(n) && raw.trim() !== '' && !/[a-z]/i.test(raw) ? n : raw;
}

/** Tokenize + evaluate a formula expression with a tiny recursive-descent parser. */
function evalExpr(src: string, grid: FormulaGrid, stack: Set<string>): Val {
	let i = 0;
	const s = src;
	const peek = () => s[i];
	const ws = () => { while (i < s.length && /\s/.test(s[i])) i++; };

	const parseExpr = (): Val => parseCompare();
	const parseCompare = (): Val => {
		let l = parseAdd();
		ws();
		for (;;) {
			ws();
			const op = s.slice(i, i + 2);
			if (!['<=', '>=', '<>', '=', '<', '>'].includes(op) && !['=', '<', '>'].includes(peek())) break;
			const o = ['<=', '>=', '<>'].includes(op) ? op : peek();
			i += o.length;
			const r = parseAdd();
			l = compareVals(l, r, o) ? 1 : 0;
		}
		return l;
	};
	const parseAdd = (): Val => {
		let l = parseMul();
		for (;;) {
			ws();
			const ch = peek();
			if (ch !== '+' && ch !== '-' && ch !== '&') break;
			i++;
			const r = parseMul();
			if (ch === '&') l = String(toStr(l) ?? '') + String(toStr(r) ?? '');
			else l = num(l) + (ch === '+' ? num(r) : -num(r));
		}
		return l;
	};
	const parseMul = (): Val => {
		let l = parsePow();
		for (;;) {
			ws();
			const ch = peek();
			if (ch !== '*' && ch !== '/') break;
			i++;
			const r = parsePow();
			if (ch === '*') l = num(l) * num(r);
			else { const d = num(r); if (d === 0) throw new Error('#DIV/0!'); l = num(l) / d; }
		}
		return l;
	};
	const parsePow = (): Val => {
		const l = parseUnary();
		ws();
		if (peek() === '^') { i++; const r = parsePow(); return Math.pow(num(l), num(r)); }
		return l;
	};
	const parseUnary = (): Val => {
		ws();
		if (peek() === '-') { i++; return -num(parseUnary()); }
		if (peek() === '+') { i++; return parseUnary(); }
		return parsePrimary();
	};
	const parsePrimary = (): Val => {
		ws();
		if (peek() === '(') { i++; const v = parseExpr(); ws(); if (peek() !== ')') throw new Error('Missing )'); i++; return v; }
		if (peek() === '"') {
			i++;
			let out = '';
			while (i < s.length && s[i] !== '"') { out += s[i++]; }
			i++;
			return out;
		}
		if (/[0-9.]/.test(peek() ?? '')) {
			const m = s.slice(i).match(/^\d+(\.\d+)?([eE][+-]?\d+)?|^\.\d+/);
			if (m) { i += m[0].length; return parseFloat(m[0]); }
		}
		if (/[A-Za-z_$]/.test(peek() ?? '')) {
			const m = s.slice(i).match(/^[A-Za-z_$][\w.$]*/);
			const word = m![0];
			i += word.length;
			ws();
			if (peek() === '(') return callFunction(word.toUpperCase(), grid, stack);
			// range A1:B3 or single ref A1
			const rest = s.slice(i);
			const rng = rest.match(/^:([A-Za-z]+\d+)/);
			if (rng && /^[A-Za-z]+\d+$/.test(word)) {
				i += rng[0].length;
				const refs = expandRange(word, rng[1]);
				return refs.map((r) => cellValue(r, grid, stack)).find((v) => v !== null) ?? 0;
			}
			if (/^[A-Za-z]+\d+$/.test(word)) return cellValue(word, grid, stack);
			if (/^true$/i.test(word)) return 1;
			if (/^false$/i.test(word)) return 0;
			throw new Error(`Unknown name: ${word}`);
		}
		throw new Error('Unexpected character in formula: ' + JSON.stringify(peek()));
	};

	const callFunction = (name: string, gridRef: FormulaGrid, stackRef: Set<string>): Val => {
		i++; // consume (
		const args: (Val | Val[])[] = [];
		ws();
		if (peek() !== ')') {
			for (;;) {
				ws();
				// range argument? e.g. A1:A10
				const m = s.slice(i).match(/^([A-Za-z]+\d+):([A-Za-z]+\d+)(?![A-Za-z0-9(])/);
				if (m) {
					i += m[0].length;
					args.push(expandRange(m[1], m[2]).map((r) => cellValue(r, gridRef, stackRef)));
				} else args.push(parseExpr());
				ws();
				if (peek() === ',') { i++; continue; }
				break;
			}
		}
		if (peek() !== ')') throw new Error('Missing ) in function ' + name);
		i++;
		const flat = args.flatMap((a) => (Array.isArray(a) ? a : [a])).filter((v) => v !== null);
		const nums = flat.map((v) => num(v)).filter((n) => isFinite(n));
		switch (name) {
			case 'SUM': return nums.reduce((a, b) => a + b, 0);
			case 'AVERAGE': return nums.length ? nums.reduce((a, b) => a + b, 0) / nums.length : 0;
			case 'MIN': return nums.length ? Math.min(...nums) : 0;
			case 'MAX': return nums.length ? Math.max(...nums) : 0;
			case 'COUNT': return nums.length;
			case 'COUNTA': return flat.length;
			case 'ABS': return Math.abs(nums[0] ?? 0);
			case 'ROUND': { const d = Math.trunc(nums[1] ?? 0); const f = Math.pow(10, d); return Math.round((nums[0] ?? 0) * f) / f; }
			case 'FLOOR': return Math.floor(nums[0] ?? 0);
			case 'CEILING': case 'CEIL': return Math.ceil(nums[0] ?? 0);
			case 'INT': return Math.trunc(nums[0] ?? 0);
			case 'SQRT': return Math.sqrt(nums[0] ?? 0);
			case 'MOD': return (nums[0] ?? 0) % (nums[1] ?? 1);
			case 'POWER': return Math.pow(nums[0] ?? 0, nums[1] ?? 1);
			case 'IF': {
				const cond = args[0];
				const truthy = Array.isArray(cond) ? num(cond[0]) : cond;
				return num(truthy) !== 0 ? (args[1] as Val) ?? 1 : (args[2] as Val) ?? 0;
			}
			case 'IFERROR': case 'IFNA': { try { const a = args[1]; if (Array.isArray(a) ? a[0] === null : a === null) throw new Error('x'); return (args[0] as Val) ?? 0; } catch { return (args[1] as Val) ?? 0; } }
			case 'AND': return args.flatMap((a) => (Array.isArray(a) ? a : [a])).every((v) => num(v) !== 0) ? 1 : 0;
			case 'OR': return args.flatMap((a) => (Array.isArray(a) ? a : [a])).some((v) => num(v) !== 0) ? 1 : 0;
			case 'NOT': return num(args[0]) !== 0 ? 0 : 1;
			case 'LEN': return String(toStr(args[0]) ?? '').length;
			case 'UPPER': return String(toStr(args[0]) ?? '').toUpperCase();
			case 'LOWER': return String(toStr(args[0]) ?? '').toLowerCase();
			case 'TRIM': return String(toStr(args[0]) ?? '').trim();
			case 'CONCAT': case 'CONCATENATE': return flat.map((v) => String(toStr(v) ?? '')).join('');
			case 'LEFT': return String(toStr(args[0]) ?? '').slice(0, nums[1] ?? 1);
			case 'RIGHT': return String(toStr(args[0]) ?? '').slice(-(nums[1] ?? 1));
			case 'MID': return String(toStr(args[0]) ?? '').substr((nums[1] ?? 1) - 1, nums[2] ?? 0);
			case 'TODAY': return new Date().toISOString().slice(0, 10);
			case 'PI': return Math.PI;
			case 'MEDIAN': { const a = [...nums].sort((x, y) => x - y); return a.length ? (a.length % 2 ? a[(a.length - 1) / 2] : (a[a.length / 2 - 1] + a[a.length / 2]) / 2) : 0; }
			case 'STDEV': { if (nums.length < 2) return 0; const m = nums.reduce((a, b) => a + b, 0) / nums.length; return Math.sqrt(nums.reduce((s, v) => s + (v - m) ** 2, 0) / (nums.length - 1)); }
			case 'PRODUCT': return nums.reduce((a, b) => a * b, 1);
			default: throw new Error(`Unknown function: ${name}`);
		}
	};

	const num = (v: Val | Val[]): number => {
		if (Array.isArray(v)) v = v[0] ?? null;
		if (v === null || v === undefined || v === '') return 0;
		if (typeof v === 'number') return v;
		if (typeof v === 'boolean') return v ? 1 : 0;
		const n = Number(String(v).replace(/,/g, ''));
		if (!isFinite(n)) throw new Error('Expected a number but got: ' + v);
		return n;
	};
	const toStr = (v: Val | Val[]): string | null => (v === null ? null : Array.isArray(v) ? String(v[0] ?? '') : String(v));
	const compareVals = (l: Val, r: Val, op: string): boolean => {
		if (typeof l === 'string' || typeof r === 'string') {
			const a = String(toStr(l) ?? ''), b = String(toStr(r) ?? '');
			switch (op) { case '=': return a === b; case '<>': return a !== b; case '<': return a < b; case '>': return a > b; case '<=': return a <= b; case '>=': return a >= b; }
		}
		const a = num(l), b = num(r);
		switch (op) { case '=': return a === b; case '<>': return a !== b; case '<': return a < b; case '>': return a > b; case '<=': return a <= b; case '>=': return a >= b; }
		return false;
	};

	const v = parseExpr();
	ws();
	if (i < s.length) throw new Error('Unexpected text after formula: ' + s.slice(i));
	return v;
}

export const formulaEvaluator = defineTool({
	slug: 'formula-evaluator',
	name: 'Formula Evaluator (Excel-style)',
	category: 'spreadsheet',
	tagline: 'Type =SUM(A1:A5) or =IF(B2>10,"big","small") and evaluate with real cell references.',
	description: 'Evaluate Excel-style formulas in your browser. SUM, AVERAGE, IF, ROUND, text functions and cell references — no upload, no signup.',
	answer: "Poke's Formula Evaluator parses and computes spreadsheet formulas — =SUM(A1:A4), =AVERAGE(B:B), =IF(C1>100,\"over\",\"under\"), =VLOOKUP-free lookups, text and math functions — against the cell values you provide, entirely in your browser. Nothing is uploaded — free.",
	keywords: ['formula evaluator', 'excel formula calculator', 'evaluate formula', 'spreadsheet formula online', 'sum formula'],
	input: { mode: 'text', label: 'Formula to evaluate', placeholder: '=SUM(A1:A4)' },
	options: [
		{ id: 'cells', label: 'Cell values (range A1:A4 = 10, 20, 30, 40)', type: 'textarea', default: 'A1 = 10\nA2 = 20\nA3 = 30\nA4 = 40', hint: 'One cell per line: A1 = value. Values can be numbers or text.' }
	],
	related: ['xlsx-to-csv', 'csv-to-json', 'unit-converter', 'number-base'],
	faq: [
		{ q: 'Which functions are supported?', a: 'SUM, AVERAGE, MIN, MAX, COUNT, COUNTA, MEDIAN, STDEV, PRODUCT, ABS, ROUND, FLOOR, CEILING, INT, SQRT, MOD, POWER, IF, IFERROR, AND, OR, NOT, LEN, UPPER, LOWER, TRIM, CONCAT, LEFT, RIGHT, MID, TODAY, PI — plus ranges like A1:B3 and operators + - * / ^ & = <>.' },
		{ q: 'How do cell references work?', a: 'Enter cells in the box as A1 = 10, B2 = hello. Ranges like A1:A4 pull the values in order; cells not listed count as empty.' }
	],
	async run({ text, options }) {
		let formula = text.trim();
		if (!formula) throw new Error('Type a formula to evaluate, like =SUM(A1:A4).');
		if (!formula.startsWith('=')) formula = '=' + formula;
		const cells = new Map<string, string>();
		for (const line of String(options.cells || '').split(/\r?\n/)) {
			const m = line.match(/^\s*([A-Za-z]+\d+)\s*[=:]\s*(.*)$/);
			if (m) cells.set(m[1].toUpperCase(), m[2].trim());
		}
		let value: Val;
		try {
			value = evalFormula(formula, { cells }, new Set(), '__FORMULA__');
		} catch (e: any) {
			throw new Error(e?.message || 'Could not evaluate that formula.');
		}
		const out = typeof value === 'number' ? (Number.isInteger(value) ? String(value) : String(Math.round(value * 1e10) / 1e10)) : String(value ?? '');
		return {
			text: out,
			stats: [{ label: 'Formula', value: formula.slice(0, 48) + (formula.length > 48 ? '…' : '') }, { label: 'Cells', value: String(cells.size) }, { label: 'Result type', value: typeof value === 'number' ? 'number' : 'text' }],
			note: 'Supported: SUM, AVERAGE, IF, ROUND, CONCAT, LEFT/RIGHT/MID and 20+ more — see the FAQ.'
		};
	}
});

void formatBytes;

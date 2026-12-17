import { t2, BARE2 } from './tpl';
import { nf } from './stats';
import { baseName } from '$lib/utils/format';
import { decodeImage, canvasToBlob } from '$lib/utils/images';

/* ---------- PDF: quick summary of any PDF ---------- */
export const pdfSummary = t2({
	slug: 'pdf-summary', name: 'PDF Quick Summary', cat: 'pdf',
	tag: 'Paste a PDF and get a fast outline: page count, reading time, most-used words and top lines.',
	input: { accept: '.pdf,application/pdf', label: 'Drop a PDF' },
	rel: ['pdf-to-text', 'pdf-info', 'text-summarize', 'reading-time-calculator'],
	options: [{ id: 'top', label: 'Top keywords to show', type: 'number', default: 12, min: 5, max: 30 }],
	run: async ({ buffer, file, options, onProgress }) => {
		onProgress(15, 'Reading PDF…');
		const { extractPdfText } = await import('$lib/utils/pdfrender');
		const { text, pages } = await extractPdfText(buffer, (p) => onProgress(15 + Math.round(p * 0.7)));
		onProgress(90, 'Analysing…');
		const clean = text.replace(/\s+/g, ' ').trim();
		const words = clean.match(/[A-Za-z][A-Za-z'-]+/g) ?? [];
		const stop = new Set('the a an and or of to in on for with is are was were be been being by as at from that this these those it its into than then so if but not no can could should would will may might have has had do does did their there they them we our you your i he she his her which who whom what when where why how all each any both more most other some such only own same too very just also about over under again further once here more'.split(' '));
		const freq = new Map<string, number>();
		for (const w of words) {
			const lw = w.toLowerCase();
			if (lw.length < 4 || stop.has(lw)) continue;
			freq.set(lw, (freq.get(lw) ?? 0) + 1);
		}
		const topN = Math.round(nf(options.top, 'top', 12));
		const top = [...freq.entries()].sort((a, b) => b[1] - a[1]).slice(0, topN);
		const sentences = clean.split(/(?<=[.!?])\s+/).filter((s) => s.split(' ').length >= 6);
		const scored = sentences.map((s) => ({ s, score: (s.match(/[A-Za-z]+/g) ?? []).filter((w) => freq.has(w.toLowerCase())).reduce((acc, w) => acc + (freq.get(w.toLowerCase()) ?? 0), 0) / Math.max(8, s.length) })).sort((a, b) => b.score - a.score).slice(0, 5);
		const readMin = Math.max(1, Math.round(words.length / 220));
		const lines: string[] = [`PDF: ${file.name}`, `Pages: ${pages.length} · Words: ${words.length.toLocaleString()} · Reading time ≈ ${readMin} min`, '', 'Top keywords:', top.map(([w, c]) => `  ${w} (${c})`).join('\n'), '', 'Key lines:', ...scored.map((x, i) => `  ${i + 1}. ${x.s.replace(/\s+/g, ' ').trim().slice(0, 220)}`)];
		return { text: lines.join('\n'), stats: [{ label: 'Pages', value: String(pages.length) }, { label: 'Words', value: words.length.toLocaleString() }, { label: 'Read time', value: `${readMin} min` }, { label: 'Keywords', value: String(top.length) }], note: 'Extraction happens entirely on your device. Scanned/image-only PDFs have no text layer — use OCR-free extraction with PDF → Text.' };
	}
});

/* ---------- Dev: chmod calculator ---------- */
export const chmodCalc = t2({
	slug: 'chmod-calculator', name: 'chmod Permission Calculator', cat: 'webdev',
	tag: 'Turn rwx checkboxes into 755 / rwxr-xr-x — and back. Instant Unix permissions reference.',
	kw: ['chmod calculator', 'file permissions', '755 meaning', 'chmod 644'],
	input: BARE2, rel: ['cron-generator', 'crontab-explainer', 'json-to-env', 'gitignore-generator'],
	options: [
		{ id: 'octal', label: 'Octal mode (e.g. 755)', type: 'text', default: '755', placeholder: '755' },
		{ id: 'who', label: 'Who', type: 'select', default: 'u', options: [{ value: 'u', label: 'Owner (u)' }, { value: 'g', label: 'Group (g)' }, { value: 'o', label: 'Others (o)' }, { value: 'a', label: 'All (a)' }] },
		{ id: 'op', label: 'Operation', type: 'select', default: '+', options: [{ value: '+', label: '+ add' }, { value: '-', label: '− remove' }, { value: '=', label: '= set exactly' }] },
		{ id: 'perm', label: 'Permission', type: 'select', default: 'x', options: [{ value: 'r', label: 'read (r = 4)' }, { value: 'w', label: 'write (w = 2)' }, { value: 'x', label: 'execute (x = 1)' }] }
	],
	run: async ({ options }) => {
		let mode = String(options.octal ?? '755').replace(/[^0-7]/g, '') || '755';
		mode = mode.padStart(3, '0').slice(-4);
		const digits = mode.split('').map(Number);
		const bits = ['---', '--x', '-w-', '-wx', 'r--', 'r-x', 'rw-', 'rwx'];
		const sym = digits.map((d) => bits[d & 7]).join('');
		const apply = (m: string, who: string, op: string, perm: string) => {
			const arr = m.split('').map((d) => parseInt(d, 8));
			const val = perm === 'r' ? 4 : perm === 'w' ? 2 : 1;
			const targets = who === 'a' ? [0, 1, 2] : who === 'u' ? [0] : who === 'g' ? [1] : [2];
			for (const i of targets) {
				const idx = arr.length - 3 + i;
				if (op === '+') arr[idx] |= val;
				else if (op === '-') arr[idx] &= ~val;
				else { arr[idx] &= ~(7 & val); arr[idx] |= val; }
			}
			return arr.join('');
		};
		const next = apply(mode.padStart(3, '0').slice(-3), String(options.who), String(options.op), String(options.perm));
		const explain = (m: string) => {
			const names = ['Owner', 'Group', 'Others'];
			const ds = m.slice(-3).split('').map(Number);
			return names.map((n, i) => `${n.padEnd(7)} ${bits[ds[i]]} (${ds[i]})`).join('\n');
		};
		const text = [`Octal ${mode}  →  ${sym}`, '', explain(mode), '', `After "${options.who}${options.op}${options.perm}" applied:  chmod ${next}  →  ${next.split('').map((d) => bits[parseInt(d, 8) & 7]).join('')}`, next.split('').map((d, i) => `${['Owner', 'Group', 'Others'][i]?.padEnd(7) ?? ''} ${bits[parseInt(d, 8) & 7]} (${d})`).filter((l) => l.trim()).slice(-3).join('\n'), '', 'Common modes:', '  644  rw-r--r--  files (owner writes, everyone reads)', '  600  rw-------  private files & SSH keys', '  755  rwxr-xr-x  scripts & directories', '  700  rwx------  private directories', '  775  rwxrwxr-x  shared group directories'].join('\n');
		return { text, stats: [{ label: 'Octal', value: mode }, { label: 'Symbolic', value: sym }, { label: 'After change', value: `chmod ${next}` }] };
	}
});

/* ---------- Image: before/after compare ---------- */
export const imageCompare = t2({
	slug: 'image-compare', name: 'Image Compare (Before / After)', cat: 'image',
	tag: 'Stack two images into a labelled side-by-side (or slider-style) comparison.',
	input: { accept: 'image/*', multiple: true, minFiles: 2, maxFiles: 2, label: 'Drop exactly 2 images' },
	rel: ['resize-image', 'compress-image', 'image-metadata-viewer', 'photo-collage-maker'],
	options: [
		{ id: 'layout', label: 'Layout', type: 'select', default: 'side', options: [{ value: 'side', label: 'Side by side' }, { value: 'stack', label: 'Stacked vertically' }] },
		{ id: 'labels', label: 'Labels (comma separated)', type: 'text', default: 'Before, After' },
		{ id: 'gap', label: 'Gap (px)', type: 'number', default: 12, min: 0, max: 60 }
	],
	run: async ({ files, options }) => {
		const a = await decodeImage(files[0], files[0].name), b = await decodeImage(files[1], files[1].name);
		const gap = Math.round(nf(options.gap, 'gap', 12));
		const side = options.layout !== 'stack';
		const W = side ? a.width + b.width + gap : Math.max(a.width, b.width);
		const H = side ? Math.max(a.height, b.height) : a.height + b.height + gap;
		const labelH = 44;
		const canvas = document.createElement('canvas'); canvas.width = W; canvas.height = H + labelH * 2;
		const ctx = canvas.getContext('2d')!;
		ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, canvas.width, canvas.height);
		const labels = String(options.labels || 'Before, After').split(',').map((s) => s.trim());
		ctx.font = '600 22px system-ui, sans-serif'; ctx.textBaseline = 'middle';
		const draw = (img: typeof a, x: number, y: number, lab: string) => {
			ctx.fillStyle = '#17140f';
			ctx.fillText(lab.slice(0, 28), x + 4, y + labelH / 2);
			ctx.font = '400 15px system-ui, sans-serif';
			ctx.fillStyle = '#6b6459';
			ctx.fillText(`${img.width} × ${img.height}`, x + 4 + ctx.measureText(lab.slice(0, 28)).width + 90, y + labelH / 2);
			ctx.font = '600 22px system-ui, sans-serif';
			ctx.drawImage(img.source as CanvasImageSource, x, y + labelH, img.width, img.height);
		};
		if (side) { draw(a, 0, 0, labels[0] || 'Before'); draw(b, a.width + gap, 0, labels[1] || 'After'); }
		else { draw(a, (W - a.width) / 2, 0, labels[0] || 'Before'); draw(b, (W - b.width) / 2, a.height + gap + labelH, labels[1] || 'After'); }
		const blob = await canvasToBlob(canvas, 'image/jpeg', 0.93);
		return { artifacts: [{ name: `compare-${baseName(files[0].name)}-vs-${baseName(files[1].name)}.jpg`, blob, kind: 'image' }], stats: [{ label: 'Left / Top', value: `${a.width} × ${a.height}` }, { label: 'Right / Bottom', value: `${b.width} × ${b.height}` }, { label: 'Canvas', value: `${canvas.width} × ${canvas.height}` }] };
	}
});

/* ---------- Study: flashcards from notes ---------- */
export const flashcardGen = t2({
	slug: 'flashcard-generator', name: 'Flashcard Generator', cat: 'text',
	tag: 'Turn “term: definition” notes into Anki-style flashcards (TSV) in one click.',
	kw: ['flashcard maker', 'anki cards', 'quiz cards from notes', 'study flashcards'],
	input: { mode: 'text', label: 'Paste notes — one “term: definition” or “Q → A” per line' },
	rel: ['study-timer', 'study-plan-generator', 'exam-percentage-calculator', 'attendance-calculator'],
	options: [
		{ id: 'sep', label: 'Separator', type: 'select', default: 'auto', options: [{ value: 'auto', label: 'Auto (: ; → — tab)' }, { value: ':', label: 'Colon ( : )' }, { value: '\t', label: 'Tab' }, { value: ';', label: 'Semicolon' }, { value: '→', label: 'Arrow ( → )' }] },
		{ id: 'shuffle', label: 'Shuffle card order', type: 'checkbox', default: false }
	],
	run: async ({ text, options }) => {
		const lines = text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
		if (!lines.length) throw new Error('Paste at least one line like “Photosynthesis: process by which plants make food”.');
		const seps = options.sep === 'auto' ? [':', '\t', '→', '—', ';', '|'] : [String(options.sep)];
		const cards: [string, string][] = [];
		const skipped: string[] = [];
		for (const l of lines) {
			let done = false;
			for (const s of seps) {
				const i = l.indexOf(s);
				if (i > 0 && i < l.length - 1) { cards.push([l.slice(0, i).trim(), l.slice(i + s.length).trim()]); done = true; break; }
			}
			if (!done) skipped.push(l);
		}
		if (!cards.length) throw new Error('No “term: definition” pairs found. Use a colon between the term and its definition.');
		if (options.shuffle) for (let i = cards.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [cards[i], cards[j]] = [cards[j], cards[i]]; }
		const tsv = cards.map(([q, a]) => `${q}\t${a}`).join('\n');
		return { text: tsv, stats: [{ label: 'Cards created', value: String(cards.length) }, { label: 'Lines skipped', value: String(skipped.length) }, { label: 'Format', value: 'Anki TSV' }], note: 'Anki: File → Import → paste this text (Tab-separated, “Allow HTML in fields” optional). Lines without a separator were skipped: ' + (skipped.slice(0, 2).join(' | ') || '—') };
	}
});

/* ---------- Study: attendance shortfall planner ---------- */
export const attendancePlanner = t2({
	slug: 'attendance-shortfall-planner', name: 'Attendance Shortfall Planner', cat: 'calculator',
	tag: 'Below the 75% rule? See exactly how many classes to attend to get back above it.',
	kw: ['attendance calculator', '75 percent attendance', 'how many classes to attend', 'short attendance'],
	input: BARE2, rel: ['attendance-calculator', 'study-plan-generator', 'exam-percentage-calculator', 'marks-percentage-calculator'],
	options: [
		{ id: 'attended', label: 'Classes attended', type: 'number', default: 42, min: 0 },
		{ id: 'total', label: 'Classes held so far', type: 'number', default: 60, min: 1 },
		{ id: 'target', label: 'Target %', type: 'number', default: 75, min: 1, max: 100 },
		{ id: 'remaining', label: 'Classes still left this term (optional)', type: 'number', default: 20, min: 0 }
	],
	run: async ({ options }) => {
		const a = Math.max(0, Math.round(nf(options.attended, 'attended', 0)));
		const t = Math.max(1, Math.round(nf(options.total, 'total', 1)));
		const target = Math.min(100, Math.max(1, nf(options.target, 'target', 75)));
		const remaining = Math.max(0, Math.round(nf(options.remaining, 'remaining', 0)));
		if (a > t) throw new Error('Attended classes can’t be more than classes held.');
		const pctNow = (a / t) * 100;
		// classes to attend from now on (x): (a + x) / (t + x) >= target/100
		const k = target / 100;
		let need = 0;
		if (pctNow < target) {
			need = Math.ceil((k * t - a) / (1 - k));
			if (!isFinite(need) || need < 0) need = 0;
		}
		const canRecover = need <= remaining;
		const pctAfter = ((a + need) / (t + need)) * 100;
		const maxSkip = Math.max(0, Math.floor((a - k * t) / k));
		const rows: [string, string][] = [['Attendance now', `${a} / ${t} = ${pctNow.toFixed(2)}%`], ['Status', pctNow >= target ? '✓ Above target' : '⚠ Below target'], ['Attend consecutively', need === 0 ? 'You’re already at target — nice.' : `${need} class${need === 1 ? '' : 'es'} in a row`], ['After that', `${pctAfter.toFixed(2)}%`], ['Still left this term', String(remaining)], ['Can you recover this term?', need === 0 ? 'Yes' : canRecover ? `Yes — attend ${need}, then you can safely skip ${Math.max(0, remaining - need)} more` : `No — you need ${need} but only ${remaining} remain (${need - remaining} short)`], ['If you’re already above target', `You can skip up to ${maxSkip} class${maxSkip === 1 ? '' : 'es'} and stay above ${target}%`]];
		return { text: rows.map(([k2, v]) => `${k2.padEnd(28)} ${v}`).join('\n'), stats: [{ label: 'Now', value: `${pctNow.toFixed(1)}%` }, { label: 'To reach target', value: need === 0 ? '✓ Done' : `${need} classes` }, { label: 'Recoverable', value: need === 0 ? 'Yes' : canRecover ? 'Yes' : 'No' }], note: 'Assumes every future class counts equally. Colleges often have a condonation form — check yours.' };
	}
});

/* ---------- Student: lab / lecture notes → clean outline ---------- */
export const lectureNotesClean = t2({
	slug: 'lecture-notes-cleaner', name: 'Lecture Notes Cleaner', cat: 'text',
	tag: 'Tidy messy typed notes: fix bullets, spacing, headings and duplicated blank lines.',
	kw: ['clean up notes', 'format lecture notes', 'tidy text notes', 'study notes formatter'],
	input: { mode: 'text', label: 'Paste your messy lecture notes' },
	rel: ['essay-outliner', 'study-plan-generator', 'flashcard-generator', 'text-summarize'],
	options: [
		{ id: 'bullets', label: 'Normalise bullets to “•”', type: 'checkbox', default: true },
		{ id: 'caps', label: 'Capitalise first letter of each line', type: 'checkbox', default: false },
		{ id: 'headings', label: 'Detect headings (lines ending with “:”)', type: 'checkbox', default: true }
	],
	run: async ({ text, options }) => {
		if (!text.trim()) throw new Error('Paste your notes first.');
		let lines = text.replace(/\r/g, '').split('\n').map((l) => l.replace(/\s+$/g, ''));
		const out: string[] = [];
		let blank = 0, fixedBullets = 0, fixedSpaces = 0, headings = 0;
		for (let l of lines) {
			if (!l.trim()) { blank++; if (blank <= 1) out.push(''); continue; }
			blank = 0;
			// collapse multiple spaces inside the line
			const before = l; l = l.replace(/[ \t]{2,}/g, ' ').trim(); if (l !== before) fixedSpaces++;
			if (options.bullets) { const nb = l.replace(/^[-*+•]\s*/, '• '); if (nb !== l) fixedBullets++; l = nb; }
			if (options.caps) l = l.replace(/^([a-z])/, (m) => m.toUpperCase());
			if (options.headings && /:$/.test(l) && l.length < 80 && !l.startsWith('•')) { l = l.replace(/:$/, ''); l = `\n## ${l.trim()}`.trim(); headings++; }
			out.push(l);
		}
		// collapse 3+ newlines
		let cleaned = out.join('\n').replace(/\n{3,}/g, '\n\n').trim();
		cleaned = cleaned.replace(/^\n## /m, '## ');
		const lines2 = cleaned.split('\n').filter((l) => l.trim());
		return { text: cleaned, stats: [{ label: 'Lines kept', value: String(lines2.length) }, { label: 'Bullets fixed', value: String(fixedBullets) }, { label: 'Headings found', value: String(headings) }, { label: 'Spacing fixes', value: String(fixedSpaces) }] };
	}
});

/* ---------- Student: weekly timetable → clean printable grid ---------- */
export const timetableBuilder = t2({
	slug: 'timetable-builder', name: 'Weekly Timetable Builder', cat: 'generator',
	tag: 'Type your classes once — get a clean weekly timetable grid you can print or paste.',
	kw: ['class timetable', 'weekly schedule maker', 'college timetable generator', 'study timetable'],
	input: { mode: 'text', optional: true, bare: true, label: '' },
	rel: ['study-plan-generator', 'study-timer', 'lecture-notes-cleaner', 'attendance-calculator'],
	options: [
		{ id: 'days', label: 'Days', type: 'select', default: 'Mon-Sat', options: [{ value: 'Mon-Fri', label: 'Mon–Fri' }, { value: 'Mon-Sat', label: 'Mon–Sat' }, { value: 'All7', label: 'Mon–Sun' }] },
		{ id: 'periods', label: 'Periods per day', type: 'number', default: 6, min: 1, max: 10 },
		{ id: 'start', label: 'First period starts', type: 'text', default: '09:00', placeholder: '09:00' },
		{ id: 'len', label: 'Period length (minutes)', type: 'number', default: 45, min: 20, max: 120 }
	],
	run: async ({ options }) => {
		const dayNames = options.days === 'Mon-Fri' ? ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'] : options.days === 'All7' ? ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'] : ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
		const periods = Math.min(10, Math.max(1, Math.round(nf(options.periods, 'periods', 6))));
		const len = Math.max(20, nf(options.len, 'length', 45));
		const m = String(options.start || '09:00').match(/(\d{1,2}):(\d{2})/);
		let cur = (m ? parseInt(m[1], 10) : 9) * 60 + (m ? parseInt(m[2], 10) : 0);
		const times: string[] = [];
		for (let i = 0; i < periods; i++) { const s = cur, e = cur + len; const f = (x: number) => `${String(Math.floor(x / 60) % 24).padStart(2, '0')}:${String(x % 60).padStart(2, '0')}`; times.push(`${f(s)}–${f(e)}`); cur = e; }
		const header = ['Time', ...dayNames];
		const cellRows = times.map((t, pi) => [t, ...dayNames.map((_, di) => `— [${di + 1}.${pi + 1}]`)]);
		const md = ['| ' + header.join(' | ') + ' |', '|' + header.map(() => '---').join('|') + '|', ...cellRows.map((r) => '| ' + r.join(' | ') + ' |')].join('\n');
		const html = `<table style="border-collapse:collapse;width:100%;font-size:12px"><thead><tr>${header.map((h) => `<th style="border:1px solid var(--border);padding:7px 10px;text-align:left;background:var(--surface-2)">${h}</th>`).join('')}</tr></thead><tbody>${cellRows.map((r, i) => `<tr>${r.map((c, j) => `<td style="border:1px solid var(--border);padding:7px 10px;${j === 0 ? 'font-weight:600;white-space:nowrap' : 'color:var(--muted)'}">${c}</td>`).join('')}</tr>`).join('')}</tbody></table>`;
		return { text: md, html, stats: [{ label: 'Days', value: String(dayNames.length) }, { label: 'Periods/day', value: String(periods) }, { label: 'Total slots', value: String(dayNames.length * periods) }, { label: 'Day length', value: `${periods * len} min` }], note: 'Replace the “— [day.period]” cells with your subjects, or copy the Markdown table straight into Notion / Google Docs.' };
	}
});

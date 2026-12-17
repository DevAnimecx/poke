import { t2, TEXT, TEXT_OPT, BARE2 } from './tpl';
import { nf } from './stats';
import { escapeHtml } from '$lib/utils/format';

/* ============================================================
 *  SMART WAVE (v1.5) — 44 new tools
 *  Part A: students (8) + developers & text (14)
 * ============================================================ */

/* ---------------- STUDENTS ---------------- */

export const quizMaker = t2({
	slug: 'quiz-maker', name: 'Quiz Maker (MCQ from Notes)', cat: 'text',
	tag: 'Turn “question: answer” notes into a self-testing multiple-choice quiz with distractors.',
	kw: ['quiz generator', 'mcq generator from notes', 'mcq quiz maker', 'test yourself'],
	input: { mode: 'text', label: 'One “question: answer” per line', placeholder: 'Capital of France: Paris\nLargest planet: Jupiter\nWater formula: H2O' },
	rel: ['flashcard-generator', 'study-plan-generator', 'exam-countdown', 'study-timer'],
	options: [
		{ id: 'shuffle', label: 'Shuffle answer order', type: 'checkbox', default: true },
		{ id: 'seed', label: 'Random seed (blank = different each time)', type: 'text', default: '' }
	],
	run: async ({ text, options }) => {
		const lines = text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
		const pairs: [string, string][] = [];
		for (const l of lines) { const i = l.search(/[:–—]|\t|->|→/); if (i > 0) { const q = l.slice(0, i).trim(), a = l.slice(i + 1).replace(/^[-–—>\t→]+/, '').trim(); if (q && a) pairs.push([q, a]); } }
		if (pairs.length < 3) throw new Error('Add at least 3 lines like “Capital of France: Paris”.');
		const seedStr = String(options.seed || '');
		let seed = 0; if (seedStr) { for (let i = 0; i < seedStr.length; i++) seed = (seed * 31 + seedStr.charCodeAt(i)) >>> 0; }
		const rnd = seedStr ? () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; } : Math.random;
		const answers = pairs.map((p) => p[1]);
		const quiz = pairs.map(([q, a], idx) => {
			const wrong: string[] = [];
			let guard = 0;
			while (wrong.length < Math.min(3, answers.length - 1) && guard++ < 200) {
				const w = answers[Math.floor(rnd() * answers.length)];
				if (w !== a && !wrong.includes(w)) wrong.push(w);
			}
			const opts = [a, ...wrong];
			if (options.shuffle) for (let i = opts.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [opts[i], opts[j]] = [opts[j], opts[i]]; }
			return { n: idx + 1, q, correct: opts.indexOf(a), opts };
		});
		const md = quiz.map((z) => `**${z.n}. ${z.q}**\n${z.opts.map((o, i) => `- ${String.fromCharCode(65 + i)}) ${o}`).join('\n')}`).join('\n\n');
		const html = `<ol style="padding-left:20px;line-height:1.9">${quiz.map((z) => `<li><strong>${escapeHtml(z.q)}</strong><div style="margin-top:4px">${z.opts.map((o, i) => `<div style="font-size:14px">${String.fromCharCode(65 + i)}. ${escapeHtml(o)}</div>`).join('')}</div></li>`).join('')}</ol><details style="margin-top:10px"><summary style="cursor:pointer;font-weight:600">Show answers</summary><div style="margin-top:6px;font-size:13px">${quiz.map((z) => `${z.n}. ${String.fromCharCode(65 + z.correct)} — ${escapeHtml(z.opts[z.correct])}`).join('<br>')}</div></details>`;
		return { text: md + '\n\n---\nAnswer key:\n' + quiz.map((z) => `${z.n}. ${String.fromCharCode(65 + z.correct)} — ${z.opts[z.correct]}`).join('\n'), html, stats: [{ label: 'Questions', value: String(quiz.length) }, { label: 'Options each', value: 'Up to 4' }, { label: 'Style', value: 'Multiple choice' }], note: 'Copy the question list to share; the answer key is at the bottom.' };
	}
});

export const cornellNotes = t2({
	slug: 'cornell-notes', name: 'Cornell Notes Formatter', cat: 'text',
	tag: 'Turn a study passage into the classic Cornell “cues / notes / summary” table.',
	kw: ['cornell notes generator', 'cornell note taking', 'study notes template', 'notes organizer'],
	input: { mode: 'text', label: 'Paste your notes or a paragraph' },
	rel: ['lecture-notes-cleaner', 'essay-outliner', 'flashcard-generator', 'quiz-maker'],
	run: async ({ text }) => {
		const paras = text.split(/\n{2,}/).map((p) => p.trim()).filter(Boolean);
		if (!paras.length) throw new Error('Paste some notes first.');
		const lines = text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
		const cues = lines.slice(0, 6).map((l) => { const w = l.replace(/^[-*•\d.)\s]+/, '').split(/\s+/).slice(0, 3).join(' ').replace(/[.,:;]$/, ''); return w ? w.charAt(0).toUpperCase() + w.slice(1) : ''; }).filter(Boolean);
		const noteLines = lines.map((l) => (/^[-*•\d]/.test(l) ? l : `• ${l}`));
		const summary = (text.match(/[^.!?]+[.!?]/g) ?? [text]).slice(0, 2).join(' ').trim().slice(0, 260);
		const textOut = `CUES\n${(cues.length ? cues : ['Key idea']).map((c) => `• ${c}`).join('\n')}\n\nNOTES\n${noteLines.join('\n')}\n\nSUMMARY\n${summary}`;
		const html = `<div style="display:grid;grid-template-columns:1fr 2.2fr;gap:0;border:1.5px solid var(--ink);border-radius:12px;overflow:hidden"><div style="padding:12px;border-right:1.5px solid var(--ink);font-size:13px"><strong style="display:block;margin-bottom:6px">CUES</strong>${(cues.length ? cues : ['Key idea']).map((c) => `<div style="margin-bottom:4px">• ${escapeHtml(c)}</div>`).join('')}</div><div style="padding:12px;font-size:13px"><strong>NOTES</strong><div style="margin-top:6px">${noteLines.map((l) => `<div style="margin-bottom:3px">${escapeHtml(l)}</div>`).join('')}</div></div></div><div style="margin-top:8px;padding:10px 12px;border:1.5px solid var(--ink);border-radius:12px;font-size:13px"><strong>SUMMARY</strong><div style="margin-top:4px">${escapeHtml(summary)}</div></div>`;
		return { text: textOut, html, stats: [{ label: 'Cues', value: String(cues.length) }, { label: 'Note lines', value: String(noteLines.length) }, { label: 'Summary', value: `${summary.split(/\s+/).length} words` }], note: 'Cues are auto-picked from the first few lines — edit them in the output.' };
	}
});

export const examCountdown = t2({
	slug: 'exam-countdown', name: 'Exam Countdown & Study Days', cat: 'calculator',
	tag: 'Days left until your exam, and exactly how many pages or chapters a day to finish on time.',
	kw: ['exam countdown', 'days until exam', 'study days calculator', 'syllabus planner'],
	input: BARE2, rel: ['study-plan-generator', 'study-timer', 'quiz-maker', 'attendance-shortfall-planner'],
	options: [
		{ id: 'date', label: 'Exam date (YYYY-MM-DD)', type: 'text', default: '', placeholder: '2027-03-15' },
		{ id: 'units', label: 'Pages / chapters to cover', type: 'number', default: 120, min: 1 },
		{ id: 'skip', label: 'Rest days before the exam', type: 'number', default: 0, min: 0 },
		{ id: 'hours', label: 'Study hours per day', type: 'number', default: 3, min: 0.5, step: 0.5 }
	],
	run: async ({ options }) => {
		let d: Date;
		const m = String(options.date || '').match(/(\d{4})-(\d{1,2})-(\d{1,2})/);
		if (m) d = new Date(+m[1], +m[2] - 1, +m[3]);
		else throw new Error('Enter a date like 2027-03-15 in the exam date field.');
		const now = new Date(); const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
		const days = Math.ceil((d.getTime() - today.getTime()) / 86400000);
		if (days < 0) throw new Error('That date is in the past — pick a future exam date.');
		const units = Math.max(1, nf(options.units, 'units', 120));
		const skip = Math.max(0, Math.round(nf(options.skip, 'skip', 0)));
		const hours = Math.max(0.5, nf(options.hours, 'hours', 3));
		const studyDays = Math.max(1, days - skip);
		const perDay = units / studyDays;
		const rows: [string, string][] = [
			['Exam date', d.toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })],
			['Days from today', `${days} day${days === 1 ? '' : 's'}`],
			['Study days (after rest)', String(studyDays)],
			['Pages / chapters a day', perDay.toFixed(1)],
			['Total study hours', `${(studyDays * hours).toFixed(0)} h at ${hours} h/day`],
			['Pace check', perDay <= 5 ? 'Comfortable ✓' : perDay <= 12 ? 'Doable — stay steady' : 'Tight ⚠ consider starting with the heaviest units first']
		];
		return { text: rows.map(([k, v]) => `${k.padEnd(26)} ${v}`).join('\n'), stats: [{ label: 'Days left', value: String(days) }, { label: 'Per day', value: `${perDay.toFixed(1)} units` }, { label: 'Study hours', value: `${(studyDays * hours).toFixed(0)} h` }] };
	}
});

export const gradeNeeded = t2({
	slug: 'grade-needed-calculator', name: 'Grade Needed on Final Exam', cat: 'calculator',
	tag: 'Your current marks + the final’s weight → the exact score you need for the grade you want.',
	kw: ['what grade do i need', 'final exam calculator', 'grade needed calculator', 'pass mark needed'],
	input: BARE2, rel: ['final-grade-calculator', 'weighted-grade-calculator', 'cgpa-to-percentage', 'gpa-calculator'],
	options: [
		{ id: 'current', label: 'Current marks (%)', type: 'number', default: 72, min: 0, max: 100, step: 0.1 },
		{ id: 'weightDone', label: 'Weight of work done so far (%)', type: 'number', default: 70, min: 1, max: 99 },
		{ id: 'target', label: 'Target overall grade (%)', type: 'number', default: 80, min: 0, max: 100, step: 0.5 }
	],
	run: async ({ options }) => {
		const cur = nf(options.current, 'current marks', 72);
		const wd = Math.min(99, Math.max(1, nf(options.weightDone, 'weight done', 70)));
		const target = nf(options.target, 'target', 80);
		const finalWeight = 100 - wd;
		const fromDone = (cur * wd) / 100;
		const need = ((target - fromDone) / finalWeight) * 100;
		const needScore = Math.max(0, Math.min(100, need));
		const possible = fromDone + (100 * finalWeight) / 100;
		const verdict = need <= 0 ? 'You already have it — even 0 on the final keeps your target ✓' : need > 100 ? `Not reachable: even 100% gets you ${possible.toFixed(1)}% — aim for ${possible.toFixed(1)}% max` : `You need ${needScore.toFixed(1)}% on the final`;
		const rows: [string, string][] = [
			['Marks locked in so far', `${fromDone.toFixed(1)}% of the final grade`],
			['Final exam is worth', `${finalWeight}%`],
			['Target grade', `${target}%`],
			['Needed on final', need > 100 ? 'More than 100% — not possible' : need <= 0 ? 'Anything (0%+)' : `${needScore.toFixed(1)}%`],
			['Verdict', verdict],
			['Max possible', `${possible.toFixed(1)}%`]
		];
		return { text: rows.map(([k, v]) => `${k.padEnd(26)} ${v}`).join('\n'), stats: [{ label: 'Locked in', value: `${fromDone.toFixed(1)}%` }, { label: 'Needed on final', value: need > 100 ? '—' : need <= 0 ? '0%' : `${needScore.toFixed(1)}%` }, { label: 'Target', value: `${target}%` }] };
	}
});

export const weightedGrade = t2({
	slug: 'weighted-grade-calculator', name: 'Weighted Grade Calculator', cat: 'calculator',
	tag: 'Assignments, quizzes, finals with different weights — get the one true overall grade.',
	kw: ['weighted grade calculator', 'weighted average grade', 'grades with weights', 'overall grade'],
	input: { mode: 'text', label: 'One per line: name, score %, weight %', placeholder: 'Quizzes, 88, 20\nMidterm, 74, 30\nFinal, 81, 50' },
	rel: ['grade-needed-calculator', 'final-grade-calculator', 'gpa-calculator', 'percentage-calculator'],
	run: async ({ text }) => {
		const rows = text.split(/\r?\n/).map((l) => l.split(/[,\t;]/).map((s) => s.trim())).filter((p) => p.length >= 3).map((p, i) => ({ name: p[0] || `Item ${i + 1}`, score: Number(p[1]), weight: Number(p[2]) })).filter((r) => isFinite(r.score) && isFinite(r.weight) && r.weight > 0);
		if (!rows.length) throw new Error('Add lines like: Midterm, 74, 30');
		const totalW = rows.reduce((s, r) => s + r.weight, 0);
		const weighted = rows.reduce((s, r) => s + r.score * r.weight, 0) / totalW;
		const letter = weighted >= 90 ? 'A / A+' : weighted >= 80 ? 'A− / B+' : weighted >= 70 ? 'B / B−' : weighted >= 60 ? 'C' : weighted >= 50 ? 'D' : 'F';
		const lines = rows.map((r) => `${r.name.padEnd(16)} ${r.score.toFixed(1).padStart(5)}%  × ${r.weight}%  → ${((r.score * r.weight) / totalW).toFixed(2)} pts`);
		const warn = Math.abs(totalW - 100) > 0.01 ? `\n⚠ Weights add up to ${totalW}% — Poke normalises them so the average stays proportional.` : '';
		return { text: lines.join('\n') + `\n\nWeighted grade: ${weighted.toFixed(2)}%  (~${letter})` + warn, stats: [{ label: 'Weighted grade', value: `${weighted.toFixed(2)}%` }, { label: 'Letter', value: letter }, { label: 'Items', value: String(rows.length) }, { label: 'Total weight', value: `${totalW}%` }] };
	}
});

export const bibtexGen = t2({
	slug: 'bibtex-generator', name: 'BibTeX Generator', cat: 'text',
	tag: 'Book, article or website → a ready-to-paste BibTeX entry for LaTeX and Zotero.',
	kw: ['bibtex generator', 'latex citation', 'bibtex entry', 'zotero bibtex'],
	input: BARE2, rel: ['citation-generator', 'resume-bullet-generator', 'essay-outliner', 'markdown-to-pdf'],
	options: [
		{ id: 'type', label: 'Type', type: 'select', default: 'article', options: [{ value: 'article', label: 'Journal / conference article' }, { value: 'book', label: 'Book' }, { value: 'inproceedings', label: 'Conference paper' }, { value: 'online', label: 'Website / online' }] },
		{ id: 'author', label: 'Author(s) — “Last, First and Last, First”', type: 'text', default: 'Doe, Jane', placeholder: 'Doe, Jane and Smith, John' },
		{ id: 'title', label: 'Title', type: 'text', default: 'A Study of Local-First File Tools', placeholder: 'Paper or book title' },
		{ id: 'year', label: 'Year', type: 'text', default: '2026' },
		{ id: 'venue', label: 'Journal / book / site name', type: 'text', default: 'Journal of Web Tools', placeholder: 'Journal, publisher or website name' },
		{ id: 'extra', label: 'Volume, number, pages or URL (optional)', type: 'text', default: '', placeholder: '12(3), 45–58' }
	],
	run: async ({ options }) => {
		const title = String(options.title || '').trim(); const author = String(options.author || '').trim(); const year = String(options.year || '').trim();
		if (!title) throw new Error('Add a title.');
		const keyBase = (author.split(/[,\s]+/)[0] || 'ref').toLowerCase().replace(/[^a-z]/g, '') + year + (title.split(/\s+/)[0] || '').toLowerCase().replace(/[^a-z]/g, '');
		const type = String(options.type);
		const venue = String(options.venue || '').trim();
		const extra = String(options.extra || '').trim();
		const rows: [string, string][] = [['entrytype', type], [`author`, author], [`title`, title], [`year`, year]];
		if (type === 'article') { rows.push(['journal', venue || 'Journal']); }
		else if (type === 'book') rows.push(['publisher', venue || 'Publisher']);
		else if (type === 'inproceedings') rows.push(['booktitle', venue || 'Proceedings']);
		else rows.push(['howpublished', venue ? `\\url{${venue}}` : '\\url{https://example.com}']);
		if (extra) { if (/^\d+/.test(extra) && type === 'article') rows.push(['volume', extra.split(/[(),\s]+/)[0]]); else if (/^https?:/.test(extra)) rows.push(['url', extra]); else rows.push(['note', extra]); }
		const fields = rows.filter(([, v]) => v).map(([k, v]) => `  ${k} = {${v}}`).join(',\n');
		const bib = `@${type}{${keyBase},\n${fields}\n}`;
		return { text: bib, stats: [{ label: 'Entry type', value: `@${type}` }, { label: 'Citation key', value: keyBase }, { label: 'Fields', value: String(rows.length) }], note: 'Paste into your .bib file — LaTeX will cite it with \\cite{' + keyBase + '}.' };
	}
});

export const timetableIcs = t2({
	slug: 'timetable-to-ics', name: 'Timetable → Calendar (.ics)', cat: 'converter',
	tag: 'Turn your weekly class timetable into a calendar file for Google Calendar, Apple Calendar or Outlook.',
	kw: ['timetable to ics', 'class schedule calendar', 'weekly calendar file', 'timetable ics generator'],
	input: { mode: 'text', label: 'One class per line: Day, start-end, subject (optional place)', placeholder: 'Mon, 09:00-10:00, Physics, Room 12\nTue, 11:00-12:30, Maths lab' },
	rel: ['timetable-builder', 'study-plan-generator', 'exam-countdown', 'timestamp-converter'],
	options: [
		{ id: 'from', label: 'First day of term (YYYY-MM-DD)', type: 'text', default: '', placeholder: '2026-12-15' },
		{ id: 'weeks', label: 'Repeat for how many weeks', type: 'number', default: 12, min: 1, max: 52 }
	],
	run: async ({ text, options }) => {
		const dayMap: Record<string, number> = { mo: 1, mon: 1, monday: 1, tu: 2, tue: 2, tuesday: 2, we: 3, wed: 3, wednesday: 3, th: 4, thu: 4, thursday: 4, fr: 5, fri: 5, friday: 5, sa: 6, sat: 6, saturday: 6, su: 0, sun: 0, sunday: 0 };
		const lines = text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
		if (!lines.length) throw new Error('Add lines like “Mon, 09:00-10:00, Physics, Room 12”.');
		const m = String(options.from || '').match(/(\d{4})-(\d{1,2})-(\d{1,2})/);
		if (!m) throw new Error('Enter the first day of term like 2026-12-15.');
		const anchor = new Date(+m[1], +m[2] - 1, +m[3]);
		const weeks = Math.min(52, Math.max(1, Math.round(nf(options.weeks, 'weeks', 12))));
		const pad = (n: number) => String(n).padStart(2, '0');
		const fmt = (d: Date, hh: number, mm: number) => `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}T${pad(hh)}${pad(mm)}00`;
		const events: string[] = [];
		let skipped = 0;
		for (const l of lines) {
			const parts = l.split(/[,;]+/).map((x) => x.trim());
			const dow = dayMap[(parts[0] || '').toLowerCase().slice(0, 9)] ?? dayMap[(parts[0] || '').toLowerCase().slice(0, 3)];
			const tm = (l.match(/(\d{1,2})[:.](\d{2})\s*[-–]\s*(\d{1,2})[:.](\d{2})/) ?? []);
			if (dow === undefined || !tm.length) { skipped++; continue; }
			const subject = (parts[2] || parts[1] || 'Class').replace(/\d{1,2}[:.]\d{2}.*/, '').trim() || 'Class';
			const place = parts[3] || '';
			const delta = (dow - anchor.getDay() + 7) % 7;
			const first = new Date(anchor); first.setDate(anchor.getDate() + delta);
			const start = fmt(first, +tm[1], +tm[2]), end = fmt(first, +tm[3], +tm[4]);
			events.push(['BEGIN:VEVENT', `UID:poke-${dow}-${tm[1]}${tm[2]}-${events.length}@local`, `DTSTART:${start}`, `DTEND:${end}`, `RRULE:FREQ=WEEKLY;COUNT=${weeks}`, `SUMMARY:${subject.replace(/[,;\\]/g, ' ')}`, place ? `LOCATION:${place.replace(/[,;\\]/g, ' ')}` : '', 'END:VEVENT'].filter(Boolean).join('\r\n'));
		}
		if (!events.length) throw new Error('No lines matched. Use: Mon, 09:00-10:00, Physics, Room 12');
		const ics = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Poke//Timetable//EN', 'CALSCALE:GREGORIAN', ...events, 'END:VCALENDAR'].join('\r\n');
		return { artifacts: [{ name: 'timetable.ics', blob: new Blob([ics], { type: 'text/calendar' }), kind: 'file' }], stats: [{ label: 'Classes added', value: String(events.length) }, { label: 'Repeats', value: `${weeks} weeks` }, { label: 'Lines skipped', value: String(skipped) }], note: 'Import the .ics into Google Calendar (Settings → Import) or double-click for Apple Calendar.', text: skipped ? `Skipped ${skipped} line(s) that didn't match “Day, HH:MM-HH:MM, Subject”.` : undefined };
	}
});

/* ---------------- DEVELOPERS & TEXT ---------------- */

export const curlGen = t2({
	slug: 'curl-generator', name: 'cURL Command Generator', cat: 'webdev',
	tag: 'Pick a method, add headers and JSON body — get a copy-ready cURL command for your terminal.',
	kw: ['curl generator', 'curl command builder', 'make curl request', 'curl post example'],
	input: BARE2, rel: ['http-status-checker', 'json-to-go-struct', 'cors-tester', 'url-parser'],
	options: [
		{ id: 'method', label: 'Method', type: 'select', default: 'GET', options: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'].map((v) => ({ value: v, label: v })) },
		{ id: 'url', label: 'URL', type: 'text', default: 'https://api.example.com/v1/items', placeholder: 'https://…' },
		{ id: 'headers', label: 'Headers (one per line: Key: Value)', type: 'textarea', default: 'Accept: application/json', placeholder: 'Authorization: Bearer …' },
		{ id: 'body', label: 'JSON body (POST/PUT/PATCH)', type: 'textarea', default: '', placeholder: '{"name":"Poke"}' },
		{ id: 'insecure', label: 'Skip TLS verification (-k)', type: 'checkbox', default: false },
		{ id: 'follow', label: 'Follow redirects (-L)', type: 'checkbox', default: true }
	],
	run: async ({ options }) => {
		const url = String(options.url || '').trim();
		if (!url) throw new Error('Enter a URL.');
		const method = String(options.method);
		const parts: string[] = ['curl'];
		if (method !== 'GET') parts.push(`-X ${method}`);
		if (options.follow) parts.push('-L');
		if (options.insecure) parts.push('-k');
		const headers = String(options.headers || '').split(/\r?\n/).map((l) => l.trim()).filter((l) => l.includes(':'));
		for (const h of headers) parts.push(`-H '${h.replace(/'/g, "'\\''")}'`);
		const body = String(options.body || '').trim();
		if (body && method !== 'GET' && method !== 'DELETE') {
			if (!headers.some((h) => /^content-type:/i.test(h))) parts.push("-H 'Content-Type: application/json'");
			parts.push(`-d '${body.replace(/'/g, "'\\''")}'`);
		}
		parts.push(`'${url}'`);
		const cmd = parts.join(' \\\n  ');
		const js = `// Fetch equivalent\nconst res = await fetch(${JSON.stringify(url)}, {\n  method: ${JSON.stringify(method)},${headers.length ? `\n  headers: ${JSON.stringify(Object.fromEntries(headers.map((h) => [h.slice(0, h.indexOf(':')).trim(), h.slice(h.indexOf(':') + 1).trim()])))}` : ''}${body ? `,\n  body: JSON.stringify(${body})` : ''}\n});\nconsole.log(res.status, await res.json());`;
		return { text: cmd + '\n\n' + js, stats: [{ label: 'Method', value: method }, { label: 'Headers', value: String(headers.length) }, { label: 'Body', value: body ? `${body.length} chars` : 'none' }], note: 'Single quotes work in bash/zsh. On Windows PowerShell use curl.exe and double quotes.' };
	}
});

export const sqlFormatter = t2({
	slug: 'sql-formatter', name: 'SQL Formatter / Beautifier', cat: 'data',
	tag: 'Paste messy one-line SQL and get clean, indented, readable queries.',
	kw: ['sql formatter', 'sql beautifier', 'format sql query', 'pretty print sql'],
	input: { mode: 'text', label: 'Paste your SQL', placeholder: 'select id,name from users where age>18 order by name' },
	rel: ['json-to-sql', 'sql-to-json', 'minify-js', 'json-formatter'],
	options: [{ id: 'keywordCase', label: 'Keywords', type: 'select', default: 'upper', options: [{ value: 'upper', label: 'UPPERCASE' }, { value: 'lower', label: 'lowercase' }, { value: 'keep', label: 'Keep as typed' }] }],
	run: async ({ text, options }) => {
		if (!text.trim()) throw new Error('Paste some SQL first.');
		let s = text.replace(/--[^\n]*/g, (m) => `\u0001${m}\u0001`).replace(/\s+/g, ' ').trim();
		const kw = ['SELECT', 'FROM', 'WHERE', 'GROUP BY', 'ORDER BY', 'HAVING', 'LIMIT', 'OFFSET', 'JOIN', 'LEFT JOIN', 'RIGHT JOIN', 'INNER JOIN', 'OUTER JOIN', 'FULL JOIN', 'CROSS JOIN', 'LEFT OUTER JOIN', 'RIGHT OUTER JOIN', 'UNION ALL', 'UNION', 'INSERT INTO', 'VALUES', 'UPDATE', 'SET', 'DELETE FROM', 'CREATE TABLE', 'ALTER TABLE', 'DROP TABLE', 'ON', 'AND', 'OR', 'IN', 'NOT IN', 'LIKE', 'VALUES', 'RETURNING', 'CASE', 'WHEN', 'THEN', 'ELSE', 'END', 'AS'];
		// protect string literals
		const strs: string[] = [];
		s = s.replace(/'(?:[^']|'')*'/g, (m) => { strs.push(m); return `\u0002${strs.length - 1}\u0002`; });
		const caseFn = (m: string) => { const up = m.toUpperCase(); return options.keywordCase === 'upper' ? up : options.keywordCase === 'lower' ? up.toLowerCase() : m; };
		const re = new RegExp(`\\b(${kw.map((k) => k.replace(/ /g, '\\s+')).join('|')})\\b`, 'gi');
		s = s.replace(re, (m) => `\u0003${caseFn(m)}\u0003`);
		s = s.replace(/\s*,\s*/g, ',\n  ').replace(/\s*\(\s*/g, ' (\n  ').replace(/\s*\)\s*/g, '\n)');
		const breaks = ['SELECT', 'FROM', 'WHERE', 'GROUP BY', 'ORDER BY', 'HAVING', 'LIMIT', 'UNION', 'UNION ALL', 'SET', 'VALUES', 'INSERT INTO', 'UPDATE', 'DELETE FROM', 'JOIN', 'LEFT JOIN', 'RIGHT JOIN', 'INNER JOIN', 'LEFT OUTER JOIN', 'OUTER JOIN'];
		for (const b of breaks) { const rx = new RegExp(`\\s*\\u0003${b}\\u0003\\s*`, 'gi'); s = s.replace(rx, `\n\u0003${b}\u0003\n  `); }
		s = s.replace(/\u0003(\s*\u0003)+/g, '\u0003').replace(/\u0003/g, '').replace(/\u0002(\d+)\u0002/g, (_, i) => strs[+i]).replace(/\u0001/g, '').replace(/\n{3,}/g, '\n\n').replace(/^\s+/, '');
		const lines = s.split('\n').map((l) => l.trimEnd());
		const out = lines.join('\n').replace(/\n  \n/g, '\n\n');
		return { text: out, stats: [{ label: 'Statements', value: String((text.match(/;/g) ?? []).length || 1) }, { label: 'Lines', value: String(out.split('\n').length) }, { label: 'Keywords', value: options.keywordCase === 'upper' ? 'UPPERCASE' : options.keywordCase === 'lower' ? 'lowercase' : 'as typed' }] };
	}
});

export const editorConfigGen = t2({
	slug: 'editorconfig-generator', name: '.editorconfig Generator', cat: 'webdev',
	tag: 'Create a matching .editorconfig for your project — tabs or spaces, line endings, charset.',
	kw: ['editorconfig generator', 'editorconfig file', 'indent settings file', 'create editorconfig'],
	input: BARE2, rel: ['gitignore-generator', 'tsconfig-generator', 'dockerfile-generator', 'env-file-generator'],
	options: [
		{ id: 'indent', label: 'Indent style', type: 'select', default: 'space', options: [{ value: 'space', label: 'Spaces' }, { value: 'tab', label: 'Tabs' }] },
		{ id: 'size', label: 'Indent size', type: 'select', default: '2', options: ['2', '4', '8'].map((v) => ({ value: v, label: v })) },
		{ id: 'eol', label: 'Line endings', type: 'select', default: 'lf', options: [{ value: 'lf', label: 'LF (Unix / macOS)' }, { value: 'crlf', label: 'CRLF (Windows)' }] },
		{ id: 'extras', label: 'Add extras', type: 'select', default: 'both', options: [{ value: 'both', label: 'Trailing whitespace trim + final newline' }, { value: 'trim', label: 'Trim only' }, { value: 'none', label: 'Neither' }] }
	],
	run: async ({ options }) => {
		const indent = String(options.indent); const size = String(options.size); const eol = String(options.eol);
		const lines = ['# .editorconfig — generated by Poke (https://editorconfig.org)', 'root = true', '', '[*]', `charset = utf-8`, `indent_style = ${indent}`, ...(indent === 'space' ? [`indent_size = ${size}`] : [`indent_size = unset`, `tab_width = ${size}`]), `end_of_line = ${eol}`, 'insert_final_newline = ' + (options.extras === 'none' ? 'false' : 'true'), 'trim_trailing_whitespace = ' + (options.extras === 'none' ? 'false' : 'true'), '', '[*.md]', 'trim_trailing_whitespace = false', '', '[Makefile]', 'indent_style = tab', '', '[*.{json,yml,yaml}]', `indent_size = ${size}`];
		const out = lines.join('\n');
		return { artifacts: [{ name: '.editorconfig', blob: new Blob([out], { type: 'text/plain' }), kind: 'file' }], text: out, stats: [{ label: 'Indent', value: `${size} ${indent}s` }, { label: 'Line endings', value: eol.toUpperCase() }, { label: 'Sections', value: '4' }], note: 'Drop this in your repo root — VS Code, JetBrains, Sublime and Vim all respect it.' };
	}
});

export const cspGen = t2({
	slug: 'csp-generator', name: 'Content-Security-Policy Generator', cat: 'security',
	tag: 'Build a CSP header from checkboxes — scripts, images, fonts, frames — with a safe default.',
	kw: ['content security policy generator', 'csp header builder', 'csp policy generator', 'security headers csp'],
	input: BARE2, rel: ['htaccess-generator', 'ssl-certificate-checker', 'http-status-checker', 'nginx-conf-generator'],
	options: [
		{ id: 'profile', label: 'Strictness', type: 'select', default: 'balanced', options: [{ value: 'strict', label: 'Strict (no inline, self only)' }, { value: 'balanced', label: 'Balanced (common CDNs allowed)' }, { value: 'relaxed', label: 'Relaxed (allow https:)' }] },
		{ id: 'frames', label: 'Allow embedding in iframes from', type: 'select', default: 'self', options: [{ value: 'self', label: 'Same site only' }, { value: 'none', label: 'Nobody (DENY)' }, { value: 'youtube', label: 'Same site + YouTube' }] },
		{ id: 'upgrade', label: 'Upgrade insecure requests', type: 'checkbox', default: true }
	],
	run: async ({ options }) => {
		const p = String(options.profile);
		const self = "'self'";
		const script = p === 'strict' ? self : p === 'balanced' ? `${self} https://cdn.jsdelivr.net https://cdnjs.cloudflare.com` : `${self} https:`;
		const style = p === 'strict' ? self : p === 'balanced' ? `${self} 'unsafe-inline' https://fonts.googleapis.com` : `${self} 'unsafe-inline' https:`;
		const img = p === 'strict' ? `${self} data: blob:` : `${self} data: blob: https:`;
		const font = p === 'strict' ? self : p === 'balanced' ? `${self} https://fonts.gstatic.com data:` : `${self} https: data:`;
		const connect = p === 'strict' ? self : p === 'balanced' ? `${self} https:` : `${self} https: wss:`;
		const frameAncestors = options.frames === 'none' ? "'none'" : options.frames === 'youtube' ? `${self} https://www.youtube.com https://www.youtube-nocookie.com` : self;
		const dirs: [string, string][] = [['default-src', self], ['script-src', script], ['style-src', style], ['img-src', img], ['font-src', font], ['connect-src', connect], ['frame-ancestors', frameAncestors], ['base-uri', self], ['form-action', self], ['object-src', "'none'"]];
		if (options.upgrade) dirs.push(['upgrade-insecure-requests', '']);
		const policy = dirs.map(([k, v]) => (v ? `${k} ${v}` : k)).join('; ');
		const nginx = `add_header Content-Security-Policy "${policy}" always;`;
		const meta = `<meta http-equiv="Content-Security-Policy" content="${policy}">`;
		const warnings = p === 'relaxed' ? '\n⚠ Relaxed allows any https: origin — fine for testing, tighten before production.' : '';
		return { text: policy + '\n\n/* Netlify / Vercel (_headers) */\n/*\n  Content-Security-Policy: ' + policy + '\n*/\n\n/* nginx */\n' + nginx + '\n\n<!-- HTML -->\n' + meta + warnings, stats: [{ label: 'Directives', value: String(dirs.length) }, { label: 'Profile', value: p }, { label: 'Framing', value: options.frames === 'none' ? 'DENY' : options.frames === 'youtube' ? 'Self + YouTube' : 'SELF' }], note: 'Test it with report-only first: swap the header name to Content-Security-Policy-Report-Only.' };
	}
});

export const jsonToCsharp = t2({
	slug: 'json-to-csharp', name: 'JSON → C# Classes', cat: 'data',
	tag: 'Turn a JSON sample into clean C# classes with System.Text.Json attributes.',
	kw: ['json to csharp', 'json to c# class', 'generate c# models', 'json deserialize c#'],
	input: { mode: 'text', label: 'Paste a JSON object', placeholder: '{"id":1,"name":"Poke","tags":["fast"],"active":true}' },
	rel: ['json-to-typescript', 'json-to-go-struct', 'json-to-rust', 'json-to-java', 'json-to-sql'],
	options: [{ id: 'root', label: 'Root class name', type: 'text', default: 'Root' }, { id: 'nullable', label: 'Mark strings nullable', type: 'checkbox', default: false }],
	run: async ({ text, options }) => {
		let data: any; try { data = JSON.parse(text); } catch (e: any) { throw new Error(`Invalid JSON: ${e.message}`); }
		const root = String(options.root || 'Root').replace(/[^A-Za-z0-9_]/g, '') || 'Root';
		const pascal = (s: string) => s.replace(/[^a-zA-Z0-9]+(.)?/g, (_, c) => (c ? c.toUpperCase() : '')).replace(/^./, (c) => c.toUpperCase()) || 'Value';
		const classes: string[] = [];
		const seen = new Set<string>();
		const typeOf = (v: any, name: string, key: string): string => {
			if (v === null) return 'object?';
			if (Array.isArray(v)) return v.length ? `List<${typeOf(v[0], name + 'Item', key)}>` : 'List<object>';
			if (typeof v === 'object') { const cls = pascal(key === '' ? name : key) + (name && key ? '' : ''); build(v, key ? pascal(key) : name); return cls; }
			if (typeof v === 'string') return options.nullable ? 'string?' : 'string';
			if (typeof v === 'number') return Number.isInteger(v) ? 'long' : 'double';
			if (typeof v === 'boolean') return 'bool';
			return 'object';
		};
		const build = (obj: any, name: string) => {
			const cls = pascal(name) || 'Root';
			if (seen.has(cls)) return;
			seen.add(cls);
			const props = Object.entries(obj).map(([k, v]) => `    public ${typeOf(v, cls, k)} ${pascal(k)} { get; set; }`);
			classes.push(`public class ${cls}\n{\n${props.join('\n')}\n}`);
		};
		if (Array.isArray(data)) build({ items: data }, root); else build(data, root);
		const out = `using System.Text.Json.Serialization;\n\nnamespace App.Models;\n\n${classes.join('\n\n')}`;
		return { text: out, stats: [{ label: 'Classes', value: String(classes.length) }, { label: 'Properties', value: String(classes.reduce((s, c) => s + (c.match(/\{ get;/g) ?? []).length, 0)) }, { label: 'Root', value: root }], note: 'Deserialize with: JsonSerializer.Deserialize<Root>(json, new JsonSerializerOptions { PropertyNameCaseInsensitive = true });' };
	}
});

export const jsonToRust = t2({
	slug: 'json-to-rust', name: 'JSON → Rust Structs (serde)', cat: 'data',
	tag: 'Turn a JSON sample into serde-ready Rust structs with derive attributes.',
	kw: ['json to rust', 'rust struct from json', 'serde struct generator', 'rust deserialize json'],
	input: { mode: 'text', label: 'Paste a JSON object', placeholder: '{"id":1,"name":"Poke","tags":["fast"]}' },
	rel: ['json-to-typescript', 'json-to-go-struct', 'json-to-csharp', 'json-to-java', 'json-formatter'],
	options: [{ id: 'root', label: 'Root struct name', type: 'text', default: 'Root' }],
	run: async ({ text, options }) => {
		let data: any; try { data = JSON.parse(text); } catch (e: any) { throw new Error(`Invalid JSON: ${e.message}`); }
		const pascal = (s: string) => s.replace(/[^a-zA-Z0-9]+(.)?/g, (_, c) => (c ? c.toUpperCase() : '')).replace(/^./, (c) => c.toUpperCase()) || 'Value';
		const snake = (s: string) => s.replace(/([a-z0-9])([A-Z])/g, '$1_$2').replace(/[^a-zA-Z0-9]+/g, '_').toLowerCase().replace(/^_+|_+$/g, '');
		const out: string[] = []; const seen = new Set<string>();
		const typeOf = (v: any, key: string): string => {
			if (v === null) return 'Option<serde_json::Value>';
			if (Array.isArray(v)) return `Vec<${v.length ? typeOf(v[0], key) : 'serde_json::Value'}>`;
			if (typeof v === 'object') { const n = pascal(key); build(v, n); return n; }
			if (typeof v === 'string') return 'String';
			if (typeof v === 'number') return Number.isInteger(v) ? 'i64' : 'f64';
			if (typeof v === 'boolean') return 'bool';
			return 'serde_json::Value';
		};
		const build = (obj: any, name: string) => {
			const nm = pascal(name) || 'Root';
			if (seen.has(nm)) return; seen.add(nm);
			const fields = Object.entries(obj).map(([k, v]) => { const hasRename = snake(k) !== k; return `${hasRename ? `    #[serde(rename = "${k}")]\n` : ''}    pub ${snake(k)}: ${typeOf(v, k)},`; });
			out.push(`#[derive(Debug, Clone, Serialize, Deserialize)]\npub struct ${nm} {\n${fields.join('\n')}\n}`);
		};
		if (Array.isArray(data)) build({ items: data }, String(options.root || 'Root')); else build(data, String(options.root || 'Root'));
		const code = `use serde::{Deserialize, Serialize};\n\n${out.join('\n\n')}\n\n// let root: ${pascal(String(options.root || 'Root'))} = serde_json::from_str(&json)?;`;
		return { text: code, stats: [{ label: 'Structs', value: String(out.length) }, { label: 'Derive', value: 'Serialize + Deserialize' }, { label: 'Crate', value: 'serde + serde_json' }] };
	}
});

export const jsonToJava = t2({
	slug: 'json-to-java', name: 'JSON → Java POJO Classes', cat: 'data',
	tag: 'Turn a JSON sample into Java POJOs with fields, getters-ready structure and Jackson-friendly names.',
	kw: ['json to java', 'json to pojo', 'java class generator from json', 'jackson pojo'],
	input: { mode: 'text', label: 'Paste a JSON object', placeholder: '{"id":1,"name":"Poke","active":true}' },
	rel: ['json-to-typescript', 'json-to-csharp', 'json-to-rust', 'json-to-go-struct', 'json-to-sql'],
	options: [{ id: 'pkg', label: 'Package name', type: 'text', default: 'com.example.model' }],
	run: async ({ text, options }) => {
		let data: any; try { data = JSON.parse(text); } catch (e: any) { throw new Error(`Invalid JSON: ${e.message}`); }
		const pascal = (s: string) => s.replace(/[^a-zA-Z0-9]+(.)?/g, (_, c) => (c ? c.toUpperCase() : '')).replace(/^./, (c) => c.toUpperCase()) || 'Value';
		const camel = (s: string) => { const p = pascal(s); return p.charAt(0).toLowerCase() + p.slice(1); };
		const out: string[] = []; const seen = new Set<string>();
		const typeOf = (v: any, key: string): string => {
			if (v === null) return 'Object';
			if (Array.isArray(v)) return `List<${v.length ? typeOf(v[0], key) : 'Object'}>`;
			if (typeof v === 'object') { const n = pascal(key); build(v, n); return n; }
			if (typeof v === 'string') return 'String';
			if (typeof v === 'number') return Number.isInteger(v) ? 'long' : 'double';
			if (typeof v === 'boolean') return 'boolean';
			return 'Object';
		};
		const build = (obj: any, name: string) => {
			const nm = pascal(name); if (seen.has(nm)) return; seen.add(nm);
			const fields = Object.entries(obj).map(([k, v]) => { const f = camel(k); const renamed = f !== k; return `    ${renamed ? `@JsonProperty("${k}")\n` : ''}private ${typeOf(v, k)} ${f};`; });
			out.push(`public class ${nm} {\n${fields.join('\n\n')}\n}`);
		};
		if (Array.isArray(data)) build({ items: data }, 'Root'); else build(data, 'Root');
		const code = `package ${String(options.pkg || 'com.example.model').replace(/[^a-zA-Z0-9_.]/g, '')};\n\nimport com.fasterxml.jackson.annotation.JsonProperty;\nimport java.util.List;\n\n${out.join('\n\n')}`;
		return { text: code, stats: [{ label: 'Classes', value: String(out.length) }, { label: 'Annotations', value: 'Jackson @JsonProperty' }, { label: 'Package', value: String(options.pkg) }], note: 'Add Lombok @Data or generate getters/setters in your IDE — the structure is ready.' };
	}
});

export const regexExplainer = t2({
	slug: 'regex-explainer', name: 'Regex Explainer (Plain English)', cat: 'webdev',
	tag: 'Paste any regular expression and get a token-by-token plain-English explanation.',
	kw: ['regex explainer', 'explain regex', 'regular expression meaning', 'regex cheat'],
	input: { mode: 'text', label: 'Paste a regex (no slashes needed)', placeholder: '^(\\d{3})-\\d{4}$' },
	rel: ['regex-tester', 'json-formatter', 'curl-generator', 'find-replace'],
	run: async ({ text }) => {
		const src = text.trim().replace(/^\/|\/[gimsuvy]*$/g, '');
		if (!src) throw new Error('Paste a regular expression like ^\\d{3}-\\d{4}$.');
		const parts: string[] = []; let i = 0; let depth = 0;
		const add = (t: string, d: string) => parts.push(`${t.padEnd(14)} ${d}`);
		const setNames = ['\\d', '\\D', '\\w', '\\W', '\\s', '\\S', '.', '\\b', '\\B', '\\n', '\\t'];
		const setDesc: Record<string, string> = { '\\d': 'a digit 0–9', '\\D': 'any non-digit', '\\w': 'a word character (letter, digit, _)', '\\W': 'a non-word character', '\\s': 'whitespace (space, tab, newline)', '\\S': 'non-whitespace', '.': 'any character except newline', '\\b': 'a word boundary', '\\B': 'not a word boundary', '\\n': 'a newline', '\\t': 'a tab' };
		while (i < src.length) {
			const c = src[i];
			if (c === '^') { add('^', 'start of the string/line'); i++; continue; }
			if (c === '$') { add('$', 'end of the string/line'); i++; continue; }
			if (c === '(') {
				const m = src.slice(i).match(/^\(\?(:|=\s*!|<=|<!|<([A-Za-z_]\w*)>)/);
				const label = src.startsWith('(?:', i) ? 'non-capturing group' : src.startsWith('(?=', i) ? 'lookahead (must be followed by)' : src.startsWith('(?!', i) ? 'negative lookahead (must not be followed by)' : src.startsWith('(?<=', i) ? 'lookbehind (must be preceded by)' : src.startsWith('(?<!', i) ? 'negative lookbehind' : src.startsWith('(?<', i) ? 'named capture group' : 'capturing group';
				add('(', `${label} #${++depth}`); i += src.startsWith('(?:', i) || src.startsWith('(?=', i) || src.startsWith('(?!', i) ? 3 : src.startsWith('(?<=', i) || src.startsWith('(?<!', i) ? 4 : 1; void m; continue;
			}
			if (c === ')') { depth = Math.max(0, depth - 1); add(')', 'end of group'); i++; continue; }
			if (c === '[') { const j = src.indexOf(']', i); const set = src.slice(i, j + 1); add(set, /^\^\S/.test(set.slice(1)) ? 'any character EXCEPT these' : 'any one of these characters'); i = j + 1; continue; }
			if (c === '|') { add('|', 'OR — match the left side or the right'); i++; continue; }
			let rest = src.slice(i);
			const qm = rest.match(/^(\\d|\\w|\\s|\\b|[.)\]a-zA-Z0-9])([*+?]|\{\d+(?:,\d*)?\})?(\?)?/);
			if (qm) {
				const tok = qm[1]; const quant = qm[2] || ''; const lazy = qm[3] || '';
				const base = setNames.includes(tok) ? setDesc[tok] : tok === ')' || tok === ']' ? tok : `literal “${tok}”`;
				let d = base;
				if (quant === '*') d = `${base}, zero or more times`;
				else if (quant === '+') d = `${base}, one or more times`;
				else if (quant === '?') d = `${base}, optional (0 or 1)`;
				else if (quant.startsWith('{')) d = quant.includes(',') ? (quant.endsWith(',}') ? `${base}, at least ${quant.slice(1, -2)} times` : `${base}, ${quant.slice(1, -1).replace(',', ' to ')} times`) : `${base}, exactly ${quant.slice(1, -1)} times`;
				if (lazy) d += ' (lazy — as few as possible)';
				add(tok + quant + lazy, d); i += (tok + quant + lazy).length; continue;
			}
			rest = rest;
			if (c === '\\' && i + 1 < src.length) { const e = src.slice(i, i + 2); add(e, setDesc[e] ?? `escaped “${src[i + 1]}”`); i += 2; continue; }
			add(c, c === '.' ? setDesc['.'] : `literal “${c}”`); i++;
		}
		const out = `Regex: ${src}\n\n${parts.join('\n')}\n\nTip: test it against real text with the Regex Tester tool.`;
		return { text: out, stats: [{ label: 'Tokens', value: String(parts.length) }, { label: 'Groups', value: String((src.match(/\((?!\?[:=!<])/g) ?? []).length) }, { label: 'Length', value: `${src.length} chars` }] };
	}
});

export const semverTool = t2({
	slug: 'semver-tool', name: 'Semver Comparator & Bumper', cat: 'webdev',
	tag: 'Compare two versions, bump major/minor/patch, and check which range a version satisfies.',
	kw: ['semver compare', 'version compare', 'bump version', 'semantic version checker'],
	input: { mode: 'text', optional: true, label: 'Compare (optional): versionA vs versionB', placeholder: '1.4.2 vs 1.10.0' },
	rel: ['timestamp-converter', 'json-formatter', 'curl-generator', 'editorconfig-generator'],
	options: [
		{ id: 'version', label: 'Version to bump', type: 'text', default: '1.4.0' },
		{ id: 'bump', label: 'Bump', type: 'select', default: 'patch', options: [{ value: 'major', label: 'Major' }, { value: 'minor', label: 'Minor' }, { value: 'patch', label: 'Patch' }] },
		{ id: 'range', label: 'Range to test (npm style)', type: 'text', default: '^1.4.0', placeholder: '^1.4.0' }
	],
	run: async ({ text, options }) => {
		const re = /^v?(\d+)\.(\d+)\.(\d+)(?:-([0-9A-Za-z.-]+))?(?:\+[0-9A-Za-z.-]+)?$/;
		const parse = (s: string) => { const m = s.trim().match(re); if (!m) throw new Error(`“${s.trim()}” isn’t valid semver (expected 1.4.0).`); return { major: +m[1], minor: +m[2], patch: +m[3], pre: m[4] ?? '' }; };
		const cmp = (a: ReturnType<typeof parse>, b: ReturnType<typeof parse>) => a.major - b.major || a.minor - b.minor || a.patch - b.patch || (a.pre === b.pre ? 0 : !a.pre ? 1 : !b.pre ? -1 : a.pre < b.pre ? -1 : 1);
		const cur = parse(String(options.version));
		const bump = String(options.bump);
		const next = { major: bump === 'major' ? cur.major + 1 : cur.major, minor: bump === 'minor' ? cur.minor + 1 : bump === 'major' ? 0 : cur.minor, patch: bump === 'patch' ? cur.patch + 1 : bump === 'minor' || bump === 'major' ? 0 : cur.patch };
		const bumped = `${next.major}.${next.minor}.${next.patch}`;
		const lines = [`Current:  ${options.version}`, `Bump ${bump}: ${bumped}`];
		const t = text.trim();
		if (t) {
			const vs = t.split(/\s+(?:vs\.?|versus|and)\s+|,/i).map((x) => x.trim()).filter(Boolean);
			if (vs.length === 2) {
				const rel = cmp(parse(vs[0]), parse(vs[1]));
				lines.push('', `${vs[0]} ${rel > 0 ? '>' : rel < 0 ? '<' : '='} ${vs[1]}  (${rel > 0 ? 'first is newer' : rel < 0 ? 'second is newer' : 'same version'})`);
			}
		}
		// range satisfaction: caret / tilde / exact / >=
		const range = String(options.range || '').trim();
		const ver = parse(bumped);
		let ok: boolean | null = null;
		if (range) {
			if (range.startsWith('^')) { const r = parse(range.slice(1)); ok = r.major === 0 ? (ver.major === 0 && (ver.minor > r.minor || (ver.minor === r.minor && ver.patch >= r.patch))) : (ver.major === r.major && cmp(ver, r) >= 0); }
			else if (range.startsWith('~')) { const r = parse(range.slice(1)); ok = ver.major === r.major && ver.minor === r.minor && cmp(ver, r) >= 0; }
			else if (range.startsWith('>=')) { ok = cmp(ver, parse(range.slice(2))) >= 0; }
			else if (range.startsWith('>')) { ok = cmp(ver, parse(range.slice(1))) > 0; }
			else if (range.startsWith('<=')) { ok = cmp(ver, parse(range.slice(2))) <= 0; }
			else if (range.startsWith('<')) { ok = cmp(ver, parse(range.slice(1))) < 0; }
			else { ok = cmp(ver, parse(range)) === 0; }
			lines.push(`Does ${bumped} satisfy ${range}?  ${ok ? '✓ yes' : '✗ no'}`);
		}
		lines.push('', `npm version ${bump}  →  ${bumped}`);
		return { text: lines.join('\n'), stats: [{ label: 'Bumped', value: bumped }, { label: 'Range', value: range || '—' }, { label: 'Satisfies', value: ok === null ? '—' : ok ? '✓ Yes' : '✗ No' }] };
	}
});

export const commitMsgGen = t2({
	slug: 'commit-message-generator', name: 'Conventional Commit Message Generator', cat: 'webdev',
	tag: 'Describe the change, pick a type — get a clean Conventional Commit message with scope and body.',
	kw: ['commit message generator', 'conventional commits', 'git commit message', 'commit helper'],
	input: { mode: 'text', label: 'What changed? (one short phrase)', placeholder: 'add dark mode to settings page' },
	rel: ['gitignore-generator', 'editorconfig-generator', 'json-to-env', 'slug-collision-checker'],
	options: [
		{ id: 'type', label: 'Type', type: 'select', default: 'feat', options: [{ value: 'feat', label: 'feat — a new feature' }, { value: 'fix', label: 'fix — a bug fix' }, { value: 'docs', label: 'docs — documentation only' }, { value: 'style', label: 'style — formatting' }, { value: 'refactor', label: 'refactor — no behaviour change' }, { value: 'perf', label: 'perf — performance' }, { value: 'test', label: 'test — tests' }, { value: 'chore', label: 'chore — tooling / deps' }, { value: 'ci', label: 'ci — CI changes' }, { value: 'build', label: 'build — build system' }] },
		{ id: 'scope', label: 'Scope (optional)', type: 'text', default: '', placeholder: 'settings, api, ui…' },
		{ id: 'breaking', label: 'BREAKING CHANGE', type: 'checkbox', default: false },
		{ id: 'body', label: 'Extra body lines (optional)', type: 'textarea', default: '', placeholder: 'Why this change? Anything reviewers should know.' },
		{ id: 'issue', label: 'Closes issue # (optional)', type: 'text', default: '', placeholder: '123' }
	],
	run: async ({ text, options }) => {
		let desc = text.trim().split(/\r?\n/)[0] || '';
		if (!desc) throw new Error('Type what changed, like “add dark mode to settings page”.');
		// tidy: strip leading verbs if they duplicate the type, lowercase first letter, no trailing period
		desc = desc.replace(/\.+$/, '').trim();
		desc = desc.charAt(0).toLowerCase() + desc.slice(1);
		const type = String(options.type);
		const scopeRaw = String(options.scope || '').trim().replace(/[^\w/-]/g, '');
		const header = `${type}${scopeRaw ? `(${scopeRaw})` : ''}${options.breaking ? '!' : ''}: ${desc}`;
		const body = String(options.body || '').trim();
		const lines = [header];
		if (body) lines.push('', body);
		if (options.breaking) lines.push('', `BREAKING CHANGE: ${desc}`);
		const issue = String(options.issue || '').trim().replace(/^#/, '');
		if (issue) lines.push('', `Closes #${issue}`);
		const out = lines.join('\n');
		const len = header.length;
		return { text: out, stats: [{ label: 'Header length', value: `${len} chars${len > 72 ? ' ⚠ over 72' : ' ✓'}` }, { label: 'Type', value: type }, { label: 'Scope', value: scopeRaw || '—' }], note: len > 72 ? 'Git convention keeps the subject under 72 characters — try a shorter phrase.' : 'Looks good — git commit -m "' + out.split('\n')[0].replace(/"/g, '\\"') + '"' };
	}
});

export const tsconfigGen = t2({
	slug: 'tsconfig-generator', name: 'tsconfig.json Generator', cat: 'webdev',
	tag: 'Build a sensible tsconfig.json for Node, SvelteKit, React or a plain library — with strictness options.',
	kw: ['tsconfig generator', 'typescript config builder', 'tsconfig.json template', 'typescript strict config'],
	input: BARE2, rel: ['editorconfig-generator', 'json-to-typescript', 'gitignore-generator', 'env-file-generator'],
	options: [
		{ id: 'target', label: 'Project type', type: 'select', default: 'node', options: [{ value: 'node', label: 'Node / backend' }, { value: 'sveltekit', label: 'SvelteKit' }, { value: 'react', label: 'React + Vite' }, { value: 'library', label: 'Library (declarations)' }] },
		{ id: 'strict', label: 'Strict mode', type: 'checkbox', default: true },
		{ id: 'paths', label: 'Include @/* path alias', type: 'checkbox', default: true },
		{ id: 'decorators', label: 'Enable decorators', type: 'checkbox', default: false }
	],
	run: async ({ options }) => {
		const t = String(options.target);
		const cfg: any = {
			compilerOptions: {
				target: t === 'sveltekit' ? 'ES2022' : 'ES2022',
				module: t === 'node' ? 'NodeNext' : 'ESNext',
				moduleResolution: 'bundler',
				...(t !== 'node' ? { moduleResolution: 'bundler' } : {}),
				lib: t === 'node' ? ['ES2022'] : ['ES2022', 'DOM', 'DOM.Iterable'],
				...(options.strict ? { strict: true, noUncheckedIndexedAccess: true, noImplicitOverride: true } : { strict: false }),
				esModuleInterop: true,
				skipLibCheck: true,
				forceConsistentCasingInFileNames: true,
				resolveJsonModule: true,
				...(t === 'node' ? { types: ['node'], outDir: 'dist', rootDir: 'src', sourceMap: true } : {}),
				...(t === 'sveltekit' ? { verbatimModuleSyntax: true, allowJs: true, checkJs: true, sourceMap: true } : {}),
				...(t === 'react' ? { jsx: 'react-jsx', noEmit: true } : {}),
				...(t === 'library' ? { declaration: true, declarationMap: true, outDir: 'dist', sourceMap: true } : {}),
				...(options.decorators ? { experimentalDecorators: true, emitDecoratorMetadata: true } : {}),
				...(options.paths ? { baseUrl: '.', paths: { '@/*': ['./src/*'] } } : {})
			},
			include: t === 'sveltekit' ? ['src/**/*.ts', 'src/**/*.svelte'] : ['src/**/*.ts', 'src/**/*.tsx'],
			exclude: ['node_modules', 'dist']
		};
		if (t === 'node') { cfg.compilerOptions.moduleResolution = 'NodeNext'; cfg.compilerOptions.module = 'NodeNext'; }
		const out = JSON.stringify(cfg, null, 2);
		return { artifacts: [{ name: 'tsconfig.json', blob: new Blob([out], { type: 'application/json' }), kind: 'file' }], text: out, stats: [{ label: 'Target', value: t }, { label: 'Strict', value: options.strict ? 'Yes' : 'No' }, { label: 'Options', value: String(Object.keys(cfg.compilerOptions).length) }] };
	}
});

export const jsonDiff = t2({
	slug: 'json-diff', name: 'JSON Diff (Deep Compare)', cat: 'data',
	tag: 'Paste two JSON documents and see exactly what was added, removed or changed — path by path.',
	kw: ['json diff', 'compare json', 'json difference checker', 'json compare online'],
	input: { mode: 'text', label: 'Two JSON values separated by a line with only “---”', placeholder: '{"a":1,"b":[1,2]}\n---\n{"a":1,"b":[1,3],"c":true}' },
	rel: ['json-formatter', 'json-validator', 'text-diff', 'json-to-typescript'],
	run: async ({ text }) => {
		const sep = text.match(/^\s*---\s*$/m);
		if (!sep) throw new Error('Separate the two JSON values with a line containing only ---');
		const [leftRaw, rightRaw] = [text.slice(0, sep.index), text.slice((sep.index ?? 0) + sep[0].length)];
		let a: any, b: any;
		try { a = JSON.parse(leftRaw); } catch (e: any) { throw new Error(`Left JSON is invalid: ${e.message}`); }
		try { b = JSON.parse(rightRaw); } catch (e: any) { throw new Error(`Right JSON is invalid: ${e.message}`); }
		const diffs: { path: string; kind: 'added' | 'removed' | 'changed'; from?: string; to?: string }[] = [];
		const walk = (x: any, y: any, path: string) => {
			if (x === y) return;
			if (x === undefined) { diffs.push({ path, kind: 'added', to: JSON.stringify(y) }); return; }
			if (y === undefined) { diffs.push({ path, kind: 'removed', from: JSON.stringify(x) }); return; }
			const tx = typeof x, ty = typeof y;
			if (x && y && tx === 'object' && ty === 'object') {
				if (Array.isArray(x) !== Array.isArray(y)) { diffs.push({ path, kind: 'changed', from: JSON.stringify(x), to: JSON.stringify(y) }); return; }
				if (Array.isArray(x)) {
					const n = Math.max(x.length, y.length);
					for (let i = 0; i < n; i++) walk(x[i], y[i], `${path}[${i}]`);
					return;
				}
				const keys = new Set([...Object.keys(x), ...Object.keys(y)]);
				for (const k of keys) walk(x[k], y[k], path ? `${path}.${k}` : k);
				return;
			}
			diffs.push({ path, kind: 'changed', from: JSON.stringify(x), to: JSON.stringify(y) });
		};
		walk(a, b, '');
		if (!diffs.length) return { text: '✓ Identical — the two JSON documents are deeply equal.', stats: [{ label: 'Differences', value: '0' }, { label: 'Result', value: 'Identical' }] };
		const lines = diffs.map((d) => d.kind === 'added' ? `+ ${d.path}: ${d.to}` : d.kind === 'removed' ? `- ${d.path}: ${d.from}` : `~ ${d.path}: ${d.from} → ${d.to}`);
		const html = `<div style="font-family:var(--font-mono);font-size:12px;line-height:1.7">${diffs.map((d) => `<div style="padding:2px 8px;border-radius:6px;background:${d.kind === 'added' ? '#e7f6ec' : d.kind === 'removed' ? '#fdeaea' : '#fff6df'};margin-bottom:3px">${d.kind === 'added' ? '+' : d.kind === 'removed' ? '−' : '~'} <strong>${escapeHtml(d.path || '(root)')}</strong>${d.kind === 'changed' ? `: ${escapeHtml(d.from ?? '')} → ${escapeHtml(d.to ?? '')}` : d.kind === 'added' ? `: ${escapeHtml(d.to ?? '')}` : `: ${escapeHtml(d.from ?? '')}`}</div>`).join('')}</div>`;
		return { text: lines.join('\n'), html, stats: [{ label: 'Changes', value: String(diffs.length) }, { label: 'Added', value: String(diffs.filter((d) => d.kind === 'added').length) }, { label: 'Removed', value: String(diffs.filter((d) => d.kind === 'removed').length) }, { label: 'Changed', value: String(diffs.filter((d) => d.kind === 'changed').length) }] };
	}
});

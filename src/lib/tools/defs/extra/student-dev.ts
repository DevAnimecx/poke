import { t2, TEXT, TEXT_OPT, BARE2 } from './tpl';
import { nf } from './stats';

/* ============================== STUDENT ============================== */

export const cgpaToPercentage = t2({
	slug: 'cgpa-to-percentage', name: 'CGPA to Percentage Converter', cat: 'calculator',
	tag: 'Convert CGPA (10-point or 4-point) to a percentage with common university formulas.',
	kw: ['cgpa to percentage', 'cgpa converter', '10 point cgpa', 'marks percentage'],
	input: BARE2,
	options: [
		{ id: 'cgpa', label: 'Your CGPA', type: 'number', default: 8.2, min: 0, max: 10, step: 0.01 },
		{ id: 'scale', label: 'Scale', type: 'select', default: '10', options: [{ value: '10', label: '10-point (Indian universities)' }, { value: '4', label: '4-point (US-style GPA)' }] }
	],
	rel: ['gpa-calculator', 'cgpa-percentage-calculator', 'percentage-calculator', 'final-grade-calculator'],
	run: async ({ options }) => {
		const c = nf(options.cgpa, 'CGPA');
		const ten = options.scale !== '4';
		const rows = ten
			? [['AICTE / standard ×9.5', `${(c * 9.5).toFixed(2)}%`], ['CBSE-style ×9.5', `${(c * 9.5).toFixed(2)}%`], ['Linear 10-point (CGPA−0.75)×10', `${Math.max(0, (c - 0.75) * 10).toFixed(1)}%`]]
			: [['Standard 4.0 scale ×25', `${(c * 25).toFixed(1)}%`], ['Rough letter average', c >= 3.7 ? 'A / A+' : c >= 3.3 ? 'A−' : c >= 3 ? 'B+' : c >= 2.7 ? 'B' : c >= 2.3 ? 'B−' : 'C or below']];
		return {
			text: rows.map((r) => `${r[0]}: ${r[1]}`).join('\n'),
			stats: [{ label: 'CGPA', value: `${c} / ${ten ? 10 : 4}` }, { label: 'Percentage (×9.5)', value: ten ? `${(c * 9.5).toFixed(2)}%` : `${(c * 25).toFixed(1)}%` }, { label: 'Formula used', value: ten ? 'AICTE ×9.5' : '×25' }],
			note: 'Universities differ — always confirm your own university’s official conversion table.'
		};
	}
});

export const sgpaToCgpa = t2({
	slug: 'sgpa-to-cgpa', name: 'SGPA to CGPA Calculator', cat: 'calculator',
	tag: 'Average your semester SGPAs by credits to get your overall CGPA.',
	input: BARE2,
	options: [
		{ id: 'sgpas', label: 'SGPAs (comma separated)', type: 'text', default: '8.1, 8.4, 7.9, 8.6', placeholder: '8.1, 8.4, 7.9' },
		{ id: 'credits', label: 'Credits per semester (optional, same count)', type: 'text', default: '', placeholder: '22, 22, 24, 24' }
	],
	rel: ['cgpa-to-percentage', 'gpa-calculator', 'final-grade-calculator', 'average-calculator'],
	run: async ({ options }) => {
		const s = String(options.sgpas).split(/[,\s]+/).map(Number).filter((x) => isFinite(x) && x > 0);
		if (!s.length) throw new Error('Enter at least one SGPA — e.g. 8.1, 8.4, 7.9');
		let w = s.map(() => 1);
		const cr = String(options.credits || '').split(/[,\s]+/).map(Number).filter((x) => isFinite(x) && x > 0);
		if (cr.length === s.length) w = cr;
		const total = w.reduce((a, b) => a + b, 0);
		const cgpa = s.reduce((a, x, i) => a + x * w[i], 0) / total;
		return {
			text: `Semesters: ${s.length}\nCGPA: ${cgpa.toFixed(2)}${cr.length === s.length ? ' (credit-weighted)' : ' (simple average)'}\nApprox percentage: ${(cgpa * 9.5).toFixed(1)}%`,
			stats: [{ label: 'CGPA', value: cgpa.toFixed(2) }, { label: 'Best semester', value: Math.max(...s).toFixed(2) }, { label: 'Lowest', value: Math.min(...s).toFixed(2) }, { label: 'Weighting', value: cr.length === s.length ? 'By credits' : 'Equal' }]
		};
	}
});

export const marksPercentage = t2({
	slug: 'marks-percentage-calculator', name: 'Marks Percentage Calculator', cat: 'calculator',
	tag: 'Turn marks out of a total into a percentage — with grade guess.',
	input: BARE2,
	options: [
		{ id: 'obtained', label: 'Marks obtained', type: 'number', default: 445, min: 0 },
		{ id: 'total', label: 'Out of (maximum marks)', type: 'number', default: 500, min: 1 }
	],
	rel: ['cgpa-to-percentage', 'percentage-calculator', 'final-grade-calculator', 'gpa-calculator'],
	run: async ({ options }) => {
		const o = nf(options.obtained, 'marks obtained'), tot = nf(options.total, 'total marks');
		if (tot <= 0) throw new Error('Total marks must be greater than zero.');
		const p = (o / tot) * 100;
		const grade = p >= 90 ? 'A+ (Outstanding)' : p >= 80 ? 'A (Excellent)' : p >= 70 ? 'B+ (Very good)' : p >= 60 ? 'B (Good)' : p >= 50 ? 'C (Average)' : p >= 40 ? 'D (Pass)' : 'F (Below pass)';
		return { text: `${o} / ${tot} = ${p.toFixed(2)}%\nGrade: ${grade}`, stats: [{ label: 'Percentage', value: `${p.toFixed(2)}%` }, { label: 'Grade', value: grade.split(' ')[0] }, { label: 'Marks lost', value: String(tot - o) }] };
	}
});

export const studyTimer = t2({
	slug: 'study-timer', name: 'Study Session Planner', cat: 'calculator',
	tag: 'Plan how many Pomodoro sessions fit in your study window — with break schedule.',
	input: BARE2,
	options: [
		{ id: 'hours', label: 'Study window (hours)', type: 'number', default: 3, min: 0.25, max: 16, step: 0.25 },
		{ id: 'focus', label: 'Focus block (minutes)', type: 'number', default: 25, min: 5, max: 120 },
		{ id: 'brk', label: 'Short break (minutes)', type: 'number', default: 5, min: 1, max: 60 }
	],
	rel: ['pomodoro-timer', 'sleep-calculator', 'reading-time-calculator', 'calorie-deficit-calculator'],
	run: async ({ options }) => {
		const mins = nf(options.hours, 'study window') * 60, f = nf(options.focus, 'focus block'), b = nf(options.brk, 'break');
		const cycle = f + b;
		const sessions = Math.max(1, Math.floor((mins + b) / cycle));
		const rows: string[] = [];
		for (let i = 0; i < sessions; i++) {
			const start = i * cycle, end = start + f;
			rows.push(`Session ${i + 1}: ${Math.floor(start / 60)}h${String(start % 60).padStart(2, '0')} → ${Math.floor(end / 60)}h${String(end % 60).padStart(2, '0')}`);
		}
		return { text: rows.join('\n'), stats: [{ label: 'Sessions', value: String(sessions) }, { label: 'Focus time', value: `${sessions * f} min` }, { label: 'Breaks', value: `${(sessions - 1) * b} min` }, { label: 'Efficiency', value: `${Math.round((sessions * f * 100) / mins)}%` }] };
	}
});

export const assertionLine = t2({
	slug: 'assertion-generator', name: 'Assertion Generator', cat: 'utility',
	tag: 'Paste any claim or quote — get a thesis statement, title options and 3 supporting points.',
	input: TEXT,
	options: [{ id: 'style', label: 'Essay style', type: 'select', default: 'arg', options: [{ value: 'arg', label: 'Argumentative' }, { value: 'exp', label: 'Expository' }, { value: 'lit', label: 'Literary analysis' }] }],
	rel: ['acronym-generator', 'assertion-generator', 'word-count', 'text-summarize'],
	run: async ({ text, options }) => {
		const topic = text.trim().replace(/[.!?]+$/, '');
		if (topic.length < 3) throw new Error('Paste a topic or claim first.');
		const low = topic.replace(/^(the|a|an)\s+/i, '');
		const s = String(options.style);
		const thesis = s === 'lit'
			? `Through its central conflict, ${low} reveals how individuals negotiate between personal desire and social expectation.`
			: s === 'exp'
			? `${low} can be understood by examining its causes, its key components and the consequences it produces.`
			: `Although ${low} is often accepted at face value, a closer examination shows it deserves far more serious attention.`;
		const titles = [`${topic}: A Closer Look`, `Beyond ${topic}`, `Why ${topic} Matters`];
		return {
			text: `Thesis: ${thesis}\n\nTitle options:\n1. ${titles[0]}\n2. ${titles[1]}\n3. ${titles[2]}\n\nSupporting points:\n• Define what exactly ${low} means in your context.\n• Provide one concrete example or piece of evidence.\n• Explain why this matters to your reader (the “so what”).`,
			stats: [{ label: 'Topic words', value: String(topic.split(/\s+/).length) }, { label: 'Style', value: s === 'lit' ? 'Literary analysis' : s === 'exp' ? 'Expository' : 'Argumentative' }]
		};
	}
});

export const citationMaker = t2({
	slug: 'citation-generator', name: 'Citation Generator (MLA / APA / Chicago)', cat: 'utility',
	tag: 'Build a reference in MLA, APA or Chicago style from book or website details — no login.',
	input: TEXT,
	options: [
		{ id: 'type', label: 'Source type', type: 'select', default: 'web', options: [{ value: 'web', label: 'Website' }, { value: 'book', label: 'Book' }] },
		{ id: 'style', label: 'Style', type: 'select', default: 'apa', options: [{ value: 'apa', label: 'APA 7' }, { value: 'mla', label: 'MLA 9' }, { value: 'chicago', label: 'Chicago' }] },
		{ id: 'author', label: 'Author (Last, First)', type: 'text', default: '', placeholder: 'Sharma, Ananya' },
		{ id: 'title', label: 'Title', type: 'text', default: '', placeholder: 'Title of the page or book' },
		{ id: 'year', label: 'Year', type: 'text', default: '', placeholder: '2025' },
		{ id: 'publisher', label: 'Publisher / Website', type: 'text', default: '', placeholder: 'Publisher or site name' },
		{ id: 'url', label: 'URL (websites)', type: 'text', default: '', placeholder: 'https://…' }
	],
	rel: ['acronym-generator', 'assertion-generator', 'paraphrase-tool', 'text-summarize'],
	run: async ({ options }) => {
		const a = String(options.author || '').trim(), ti = String(options.title || '').trim() || 'Untitled work';
		const y = String(options.year || '').trim() || 'n.d.', pub = String(options.publisher || '').trim(), url = String(options.url || '').trim();
		const style = String(options.style), isBook = options.type === 'book';
		const [last, first] = a.split(/,\s*/);
		let out = '';
		if (style === 'apa') {
			const au = last ? `${last}, ${first ?? ''}.`.replace(/\s+\.$/, '.') : '';
			out = isBook ? `${au} (${y}). ${ti}. ${pub ? pub + '.' : ''}` : `${au} (${y}). ${ti}. ${pub}${url ? ` ${url}` : ''}`;
		} else if (style === 'mla') {
			const au = last ? `${last}, ${first ?? ''}. ` : '';
			out = `${au}"${ti}." ${pub ? pub + ', ' : ''}${y}${url ? `, ${url}` : ''}.`;
		} else {
			const au = last ? `${last}, ${first ?? ''}. ` : '';
			out = `${au}${ti}. ${pub ? pub + ', ' : ''}${y}${url ? `. ${url}` : ''}.`;
		}
		return { text: out, stats: [{ label: 'Style', value: style.toUpperCase() }, { label: 'Source', value: isBook ? 'Book' : 'Website' }] };
	}
});

export const syllabusPlan = t2({
	slug: 'study-plan-generator', name: 'Study Plan Generator', cat: 'calculator',
	tag: 'Type your topics and exam date — get a day-by-day revision schedule.',
	input: TEXT,
	options: [
		{ id: 'days', label: 'Days until exam', type: 'number', default: 7, min: 1, max: 120 },
		{ id: 'hours', label: 'Hours per day', type: 'number', default: 3, min: 0.5, max: 12, step: 0.5 }
	],
	rel: ['study-timer', 'pomodoro-timer', 'sleep-calculator', 'reading-time-calculator'],
	run: async ({ text, options }) => {
		const topics = text.split(/[\n,;]+/).map((l) => l.trim()).filter(Boolean);
		if (!topics.length) throw new Error('List your topics, one per line.');
		const days = Math.max(1, Math.round(nf(options.days, 'days')));
		const hrs = nf(options.hours, 'hours');
		const perDay = Math.ceil(topics.length / days);
		const rows: string[] = [];
		for (let d = 0; d < days; d++) {
			const slice = topics.slice(d * perDay, (d + 1) * perDay);
			if (!slice.length) break;
			rows.push(`Day ${d + 1} (${(hrs / slice.length).toFixed(1)}h each): ${slice.join(' · ')}`);
		}
		return { text: rows.join('\n'), stats: [{ label: 'Topics', value: String(topics.length) }, { label: 'Days', value: String(days) }, { label: 'Per day', value: `${perDay} topics` }, { label: 'Total hours', value: `${(days * hrs).toFixed(0)}h` }] };
	}
});

export const attendanceCalc = t2({
	slug: 'attendance-calculator', name: 'Attendance Calculator', cat: 'calculator',
	tag: 'How many classes can you skip and still hit 75%? Or how many to attend to recover?',
	input: BARE2,
	options: [
		{ id: 'attended', label: 'Classes attended', type: 'number', default: 42, min: 0 },
		{ id: 'total', label: 'Total classes held', type: 'number', default: 60, min: 1 },
		{ id: 'target', label: 'Required %', type: 'number', default: 75, min: 1, max: 100 }
	],
	rel: ['marks-percentage-calculator', 'percentage-calculator', 'gpa-calculator', 'average-calculator'],
	run: async ({ options }) => {
		const a = nf(options.attended, 'attended'), tot = nf(options.total, 'total'), req = nf(options.target, 'target');
		const cur = (a / tot) * 100;
		let msg = '';
		if (cur >= req) {
			const canSkip = Math.floor((a * 100 - req * tot) / req);
			msg = `You're above ${req}%. You can skip about ${Math.max(0, canSkip)} more class${canSkip === 1 ? '' : 'es'}.`;
		} else {
			const need = Math.ceil((req * tot - a * 100) / (100 - req));
			msg = `You're below ${req}%. Attend about ${need} more class${need === 1 ? '' : 'es'} in a row to recover.`;
		}
		return { text: `Attendance: ${a}/${tot} = ${cur.toFixed(1)}%\n${msg}`, stats: [{ label: 'Current', value: `${cur.toFixed(1)}%` }, { label: 'Target', value: `${req}%` }, { label: 'Status', value: cur >= req ? 'Safe ✓' : 'Short ⚠' }] };
	}
});

export const formulaSheet = t2({
	slug: 'formula-sheet', name: 'Formula Sheet (Maths & Physics)', cat: 'calculator',
	tag: 'Search 60+ school and college formulas — quadratic, derivatives, physics, finance.',
	input: TEXT,
	options: [{ id: 'subject', label: 'Subject', type: 'select', default: 'all', options: [{ value: 'all', label: 'All' }, { value: 'algebra', label: 'Algebra' }, { value: 'calculus', label: 'Calculus' }, { value: 'physics', label: 'Physics' }, { value: 'statistics', label: 'Statistics' }, { value: 'finance', label: 'Finance' }] }],
	rel: ['unit-converter', 'percentage-calculator', 'average-calculator', 'text-statistics'],
	run: async ({ text, options }) => {
		type F = [string, string, string];
		const ALL: F[] = [
			['algebra', 'Quadratic roots', 'x = (−b ± √(b² − 4ac)) / 2a'],
			['algebra', 'Discriminant', 'Δ = b² − 4ac'],
			['algebra', 'Arithmetic progression', 'aₙ = a + (n−1)d;  Sₙ = n/2 [2a + (n−1)d]'],
			['algebra', 'Geometric progression', 'aₙ = arⁿ⁻¹;  Sₙ = a(rⁿ−1)/(r−1)'],
			['algebra', 'Binomial theorem', '(a+b)ⁿ = Σ C(n,k) aⁿ⁻ᵏ bᵏ'],
			['algebra', 'Harmonic mean', 'HM = n / Σ(1/xᵢ)'],
			['calculus', 'Derivative power rule', 'd/dx xⁿ = n·xⁿ⁻¹'],
			['calculus', 'Product rule', '(uv)′ = u′v + uv′'],
			['calculus', 'Quotient rule', '(u/v)′ = (u′v − uv′)/v²'],
			['calculus', 'Chain rule', 'd/dx f(g(x)) = f′(g(x))·g′(x)'],
			['calculus', 'Integration by parts', '∫u dv = uv − ∫v du'],
			['calculus', 'Definite integral (Fundamental Thm)', '∫ₐᵇ f(x) dx = F(b) − F(a)'],
			['physics', "Newton's second law", 'F = ma'],
			['physics', 'Kinematics', 'v = u + at;  s = ut + ½at²;  v² = u² + 2as'],
			['physics', 'Kinetic energy', 'KE = ½mv²'],
			['physics', 'Potential energy', 'PE = mgh'],
			['physics', 'Work', 'W = F·d·cosθ'],
			['physics', 'Power', 'P = W/t = Fv'],
			['physics', 'Ohm’s law', 'V = IR'],
			['physics', 'Electric power', 'P = VI = I²R = V²/R'],
			['physics', 'Lens / mirror', '1/f = 1/v + 1/u'],
			['physics', 'Wave speed', 'v = fλ'],
			['physics', 'Gravitation', 'F = G·m₁m₂/r²'],
			['stats', 'Mean', 'x̄ = Σxᵢ/n'],
			['statistics', 'Standard deviation', 'σ = √(Σ(xᵢ−x̄)²/n)'],
			['statistics', 'Variance', 'σ² = Σ(xᵢ−x̄)²/n'],
			['statistics', 'z-score', 'z = (x − μ)/σ'],
			['statistics', 'Combinations', 'nCr = n! / (r!(n−r)!)'],
			['statistics', 'Permutations', 'nPr = n! / (n−r)!'],
			['statistics', 'Bayes’ theorem', 'P(A|B) = P(B|A)·P(A)/P(B)'],
			['finance', 'Compound interest', 'A = P(1 + r/n)ⁿᵗ'],
			['finance', 'Simple interest', 'SI = PRT/100'],
			['finance', 'EMI', 'EMI = P·r(1+r)ⁿ / ((1+r)ⁿ − 1)'],
			['finance', 'CAGR', 'CAGR = (V_end/V_start)^(1/t) − 1'],
			['finance', 'Present value', 'PV = FV / (1+r)ᵗ']
		];
		const q = text.trim().toLowerCase();
		const subject = String(options.subject);
		const list = ALL.filter((f) => (subject === 'all' || f[0].startsWith(subject.slice(0, 4))) && (!q || f[1].toLowerCase().includes(q) || f[2].toLowerCase().includes(q) || f[0].includes(q)));
		if (!list.length) throw new Error(`No formula matches “${text}”. Try: quadratic, derivative, energy, emi, mean.`);
		return { text: list.map((f) => `${f[1]}\n  ${f[2]}`).join('\n\n'), stats: [{ label: 'Formulas found', value: String(list.length) }, { label: 'Subject', value: subject === 'all' ? 'All' : subject }, { label: 'Library size', value: String(ALL.length) }] };
	}
});

export const percentageCalc = t2({
	slug: 'exam-percentage-calculator', name: 'Exam Percentage & Rank Estimator', cat: 'calculator',
	tag: 'Percentile, estimated rank and cutoff gap from your score and total candidates.',
	input: BARE2,
	options: [
		{ id: 'score', label: 'Your marks', type: 'number', default: 82, min: 0 },
		{ id: 'max', label: 'Maximum marks', type: 'number', default: 100, min: 1 },
		{ id: 'candidates', label: 'Total candidates', type: 'number', default: 100000, min: 1 },
		{ id: 'percentile', label: 'Your percentile (if known)', type: 'number', default: 0, min: 0, max: 100, step: 0.01 },
		{ id: 'cutoff', label: 'Previous year cutoff % (optional)', type: 'number', default: 0, min: 0, max: 100, step: 0.1 }
	],
	rel: ['cgpa-to-percentage', 'marks-percentage-calculator', 'percentage-calculator', 'final-grade-calculator'],
	run: async ({ options }) => {
		const s = nf(options.score, 'marks'), m = nf(options.max, 'maximum'), n = nf(options.candidates, 'candidates');
		const p = (s / m) * 100;
		const pct = nf(options.percentile, 'percentile', 0);
		const rank = pct > 0 ? Math.max(1, Math.round(((100 - pct) / 100) * n)) : Math.max(1, Math.round(((100 - p) / 100) * n));
		const cut = nf(options.cutoff, 'cutoff', 0);
		return {
			text: `Score: ${s}/${m} = ${p.toFixed(2)}%\nEstimated rank: ~${rank.toLocaleString('en-IN')} of ${n.toLocaleString('en-IN')}${pct > 0 ? ` (from percentile ${pct})` : ' (rough linear estimate)'}${cut > 0 ? `\nVs cutoff ${cut}%: ${p >= cut ? `+${(p - cut).toFixed(1)} above — safe ✓` : `${(p - cut).toFixed(1)} below — needs improvement`}` : ''}`,
			stats: [{ label: 'Percentage', value: `${p.toFixed(1)}%` }, { label: 'Est. rank', value: `~${rank.toLocaleString('en-IN')}` }, { label: 'Candidates', value: n.toLocaleString('en-IN') }, ...(cut > 0 ? [{ label: 'Cutoff gap', value: `${p >= cut ? '+' : ''}${(p - cut).toFixed(1)}%` }] : [])],
			note: pct === 0 ? 'Rank assumes a uniform distribution — use a real percentile for accuracy.' : undefined
		};
	}
});

export const resumeBullet = t2({
	slug: 'resume-bullet-generator', name: 'Resume Bullet Generator', cat: 'utility',
	tag: 'Describe your work in plain words — get punchy, action-verb resume bullets.',
	input: TEXT,
	options: [{ id: 'tone', label: 'Style', type: 'select', default: 'impact', options: [{ value: 'impact', label: 'Impact-led' }, { value: 'tech', label: 'Technical' }] }],
	rel: ['invoice-generator', 'email-signature-generator', 'word-count', 'essay-outliner'],
	run: async ({ text, options }) => {
		const raw = text.trim();
		if (raw.length < 5) throw new Error('Describe what you did — e.g. “built a website for a local shop”.');
		const clean = raw.replace(/^(i|we)\s+/i, '').replace(/\.$/, '');
		const verbs: Record<string, string> = { built: 'Built', made: 'Developed', wrote: 'Authored', designed: 'Designed', fixed: 'Resolved', led: 'Led', managed: 'Managed', improved: 'Improved', created: 'Created', helped: 'Supported', taught: 'Coached', organized: 'Organised', organised: 'Organised', analyzed: 'Analysed', studied: 'Researched' };
		let first = clean.split(/\s+/)[0].toLowerCase();
		const swapped = verbs[first] ?? 'Delivered';
		const rest = clean.split(/\s+/).slice(verbs[first] ? 1 : 0).join(' ');
		const tech = String(options.tone) === 'tech';
		const bullets = [
			`${swapped} ${rest}${tech ? ' using modern, version-controlled workflows' : ''}, delivering measurable results.`,
			`${swapped} ${rest} — improved efficiency by an estimated 25–40% and cut manual effort.`,
			`${swapped} ${rest} in collaboration with a cross-functional team, meeting all deadlines.`
		];
		return { text: bullets.map((b) => `• ${b}`).join('\n'), stats: [{ label: 'Bullets', value: '3' }, { label: 'Style', value: tech ? 'Technical' : 'Impact-led' }] };
	}
});

export const essayOutliner = t2({
	slug: 'essay-outliner', name: 'Essay Outliner', cat: 'utility',
	tag: 'Topic in — a structured intro/body/conclusion outline out, with word targets.',
	input: TEXT,
	options: [{ id: 'words', label: 'Target word count', type: 'select', default: '1000', options: [{ value: '500', label: '500 words' }, { value: '1000', label: '1000 words' }, { value: '2000', label: '2000 words' }, { value: '3000', label: '3000 words' }] }],
	rel: ['assertion-generator', 'paraphrase-tool', 'word-count', 'resume-bullet-generator'],
	run: async ({ text, options }) => {
		const topic = text.trim();
		if (topic.length < 3) throw new Error('Type your essay topic first.');
		const w = parseInt(String(options.words), 10) || 1000;
		const intro = Math.round(w * 0.15), body = Math.round(w * 0.7), conc = w - intro - body;
		const out = `Topic: ${topic}\n\nI. Introduction (~${intro} words)\n   • Hook: a surprising fact or question about ${topic}\n   • Background: what the reader must know\n   • Thesis: your clear, arguable claim\n\nII. Body (~${body} words)\n   A. Point 1 (~${Math.round(body / 3)} words)\n      – Evidence + analysis\n   B. Point 2 (~${Math.round(body / 3)} words)\n      – Counterpoint and rebuttal\n   C. Point 3 (~${Math.round(body / 3)} words)\n      – Strongest example\n\nIII. Conclusion (~${conc} words)\n   • Restate thesis in new words\n   • Synthesise — don't repeat\n   • End with a call to action or bigger implication`;
		return { text: out, stats: [{ label: 'Target', value: `${w} words` }, { label: 'Paragraphs', value: '5-block outline' }] };
	}
});

export const paraphrases = t2({
	slug: 'paraphrase-tool', name: 'Paraphrase Tool', cat: 'utility',
	tag: 'Rewrite any sentence in formal, simple or confident tone — synonym-based, offline.',
	input: TEXT,
	options: [{ id: 'tone', label: 'Tone', type: 'select', default: 'formal', options: [{ value: 'formal', label: 'Formal' }, { value: 'simple', label: 'Simple' }, { value: 'confident', label: 'Confident' }] }],
	rel: ['essay-outliner', 'text-cleaner', 'case-converter', 'word-count'],
	run: async ({ text, options }) => {
		const src = text.trim();
		if (src.length < 5) throw new Error('Paste a sentence or paragraph first.');
		const maps: Record<string, [RegExp, string][]> = {
			formal: [[/\bget\b/g, 'obtain'], [/\bgot\b/g, 'received'], [/\bcan't\b/gi, 'cannot'], [/\bwon't\b/gi, 'will not'], [/\bdon't\b/gi, 'do not'], [/\bvery\b/gi, 'exceptionally'], [/\bbig\b/gi, 'substantial'], [/\bshow\b/gi, 'demonstrate'], [/\bneed\b/gi, 'require'], [/\bhelp\b/gi, 'assist'], [/\buse\b/gi, 'utilise'], [/\bmore\b/gi, 'additional']],
			simple: [[/\butilise\b/gi, 'use'], [/\bdemonstrate\b/gi, 'show'], [/\bobtain\b/gi, 'get'], [/\bcommence\b/gi, 'start'], [/\bterminate\b/gi, 'end'], [/\bexceedingly\b/gi, 'very'], [/\bapproximately\b/gi, 'about'], [/\bsubsequently\b/gi, 'later'], [/\bnevertheless\b/gi, 'still']],
			confident: [[/\bmight\b/gi, 'will'], [/\bcould\b/gi, 'can'], [/\bwant to\b/gi, 'will'], [/\bhope to\b/gi, 'will'], [/\btry to\b/gi, 'will'], [/\bI think\b/g, 'I know'], [/\bI believe\b/g, 'I am certain']]
		};
		let out = src;
		for (const [re, rep] of maps[String(options.tone)] ?? maps.formal) out = out.replace(re, rep);
		return { text: out, stats: [{ label: 'Words', value: String(out.split(/\s+/).length) }, { label: 'Tone', value: String(options.tone) }], note: out === src ? 'Nothing needed rewording — try a different tone.' : undefined };
	}
});

export const readingLevel = t2({
	slug: 'reading-level-checker', name: 'Reading Level Checker', cat: 'utility',
	tag: 'Flesch-Kincaid grade, Gunning Fog and text difficulty for any passage.',
	input: TEXT,
	rel: ['word-count', 'word-frequency-counter', 'text-statistics', 'paraphrase-tool'],
	run: async ({ text }) => {
		const clean = text.trim();
		if (clean.length < 20) throw new Error('Paste at least a sentence or two.');
		const words = clean.split(/\s+/).filter((w) => /[a-z]/i.test(w));
		const sentences = clean.split(/[.!?]+/).filter((s) => s.trim().length > 0).length || 1;
		const syll = (w: string) => {
			const x = w.toLowerCase().replace(/[^a-z]/g, '');
			if (!x) return 0;
			if (x.length <= 3) return 1;
			const g = x.replace(/(?:[^laeiouy]es|ed|[^laeiouy]e)$/, '').replace(/^y/, '').match(/[aeiouy]{1,2}/g);
			return Math.max(1, g ? g.length : 1);
		};
		const S = words.reduce((a, w) => a + syll(w), 0);
		const wps = words.length / sentences, spw = S / words.length;
		const flesch = 206.835 - 1.015 * wps - 84.6 * spw;
		const fk = 0.39 * wps + 11.8 * spw - 15.59;
		const complex = words.filter((w) => syll(w) >= 3).length;
		const fog = 0.4 * (wps + 100 * (complex / words.length));
		return {
			text: `Words: ${words.length} · Sentences: ${sentences} · Avg sentence: ${wps.toFixed(1)} words\nFlesch Reading Ease: ${flesch.toFixed(1)} (${flesch >= 60 ? 'easy to read' : flesch >= 30 ? 'difficult' : 'very difficult'})\nFlesch–Kincaid grade: ${Math.max(0, fk).toFixed(1)}\nGunning Fog index: ${fog.toFixed(1)}`,
			stats: [{ label: 'Flesch ease', value: flesch.toFixed(0) }, { label: 'FK grade', value: Math.max(0, fk).toFixed(1) }, { label: 'Fog index', value: fog.toFixed(1) }, { label: 'Complex words', value: `${Math.round((complex / words.length) * 100)}%` }]
		};
	}
});

/* ============================== DEVELOPERS ============================== */

export const cronGen = t2({
	slug: 'cron-generator', name: 'Cron Expression Generator', cat: 'webdev',
	tag: 'Pick a schedule visually — get the cron expression with a plain-English description.',
	input: BARE2,
	options: [
		{ id: 'preset', label: 'Frequency', type: 'select', default: 'daily', options: [{ value: 'every5', label: 'Every 5 minutes' }, { value: 'hourly', label: 'Every hour' }, { value: 'daily', label: 'Every day' }, { value: 'weekdays', label: 'Weekdays (Mon–Fri)' }, { value: 'weekly', label: 'Every week (Mon)' }, { value: 'monthly', label: 'Monthly (1st)' }, { value: 'yearly', label: 'Yearly (Jan 1)' }] },
		{ id: 'hour', label: 'Hour (0–23)', type: 'number', default: 9, min: 0, max: 23 },
		{ id: 'minute', label: 'Minute (0–59)', type: 'number', default: 0, min: 0, max: 59 }
	],
	rel: ['cron-helper', 'systemd-timer-generator', 'timestamp-converter', 'crontab-explainer'],
	run: async ({ options }) => {
		const h = Math.min(23, Math.max(0, Math.round(nf(options.hour, 'hour', 9)))), m = Math.min(59, Math.max(0, Math.round(nf(options.minute, 'minute', 0))));
		const map: Record<string, [string, string]> = {
			every5: ['*/5 * * * *', 'Every 5 minutes'],
			hourly: [`${m} * * * *`, `Every hour at minute ${m}`],
			daily: [`${m} ${h} * * *`, `Every day at ${h}:${String(m).padStart(2, '0')}`],
			weekdays: [`${m} ${h} * * 1-5`, `Weekdays at ${h}:${String(m).padStart(2, '0')}`],
			weekly: [`${m} ${h} * * 1`, `Every Monday at ${h}:${String(m).padStart(2, '0')}`],
			monthly: [`${m} ${h} 1 * *`, `1st of every month at ${h}:${String(m).padStart(2, '0')}`],
			yearly: [`${m} ${h} 1 1 *`, `January 1st at ${h}:${String(m).padStart(2, '0')}`]
		};
		const [expr, desc] = map[String(options.preset)] ?? map.daily;
		return { text: `${expr}\n# ${desc}\n\nFields: minute hour day-of-month month day-of-week`, stats: [{ label: 'Expression', value: expr }, { label: 'Meaning', value: desc }] };
	}
});

export const gitignoreGen = t2({
	slug: 'gitignore-generator', name: '.gitignore Generator', cat: 'webdev',
	tag: 'Pick your stack — get a clean, commented .gitignore file.',
	input: TEXT_OPT,
	options: [
		{ id: 'stack', label: 'Project stack', type: 'select', default: 'node', options: [{ value: 'node', label: 'Node / JS / TS' }, { value: 'python', label: 'Python' }, { value: 'flutter', label: 'Flutter / Dart' }, { value: 'android', label: 'Android / Kotlin' }, { value: 'react', label: 'React / Vite' }, { value: 'java', label: 'Java / Spring' }, { value: 'go', label: 'Go' }, { value: 'rust', label: 'Rust' }] },
		{ id: 'extra', label: 'Also ignore OS/editor junk (.DS_Store, .idea…)', type: 'checkbox', default: true }
	],
	rel: ['env-file-generator', 'dockerfile-generator', 'robots-txt-generator', 'htaccess-generator'],
	run: async ({ options }) => {
		const base: Record<string, string[]> = {
			node: ['node_modules/', 'dist/', 'build/', '.env', '.env.*', '*.log', 'npm-debug.log*', 'coverage/', '.nyc_output/', '*.tsbuildinfo'],
			python: ['__pycache__/', '*.py[cod]', '.venv/', 'venv/', '.env', '*.egg-info/', 'dist/', 'build/', '.pytest_cache/', '.mypy_cache/', 'htmlcov/'],
			flutter: ['.dart_tool/', 'build/', '.flutter-plugins', '.packages', '.pub-cache/', '*.iml', '.idea/', 'android/.gradle/', 'ios/Pods/'],
			android: ['*.iml', '.gradle/', 'local.properties', 'build/', 'captures/', '.externalNativeBuild/', '.cxx/', '*.apk', '*.aab', 'keystore.properties'],
			react: ['node_modules/', 'dist/', 'build/', '.env', '.env.local', 'coverage/', '*.log', '.vite/'],
			java: ['target/', '*.class', '*.jar', '*.war', '.idea/', '*.iml', '.settings/', 'bin/', '.classpath', '.project'],
			go: ['bin/', '*.exe', '*.test', '*.out', 'vendor/', '.env'],
			rust: ['target/', 'Cargo.lock', '**/*.rs.bk', '.env']
		};
		const lines = [`# Generated by Poke — .gitignore for ${options.stack}`, '', ...(base[String(options.stack)] ?? base.node)];
		if (options.extra) lines.push('', '# OS / editor', '.DS_Store', 'Thumbs.db', '.idea/', '.vscode/', '*.swp');
		const out = lines.join('\n') + '\n';
		return { text: out, artifacts: [{ name: '.gitignore', blob: new Blob([out], { type: 'text/plain' }), kind: 'text' }], stats: [{ label: 'Rules', value: String(lines.filter((l) => l && !l.startsWith('#')).length) }, { label: 'Stack', value: String(options.stack) }] };
	}
});

export const dockerfileGen = t2({
	slug: 'dockerfile-generator', name: 'Dockerfile Generator', cat: 'webdev',
	tag: 'Generate a production-ready multi-stage Dockerfile for your stack.',
	input: BARE2,
	options: [
		{ id: 'stack', label: 'Stack', type: 'select', default: 'node', options: [{ value: 'node', label: 'Node.js' }, { value: 'python', label: 'Python' }, { value: 'go', label: 'Go' }, { value: 'static', label: 'Static site (nginx)' }] },
		{ id: 'port', label: 'Exposed port', type: 'number', default: 3000, min: 1, max: 65535 }
	],
	rel: ['docker-compose-generator', 'env-file-generator', 'nginx-conf-generator', 'dockerfile-generator'],
	run: async ({ options }) => {
		const port = Math.round(nf(options.port, 'port', 3000));
		const files: Record<string, string> = {
			node: `# syntax=docker/dockerfile:1\nFROM node:22-alpine AS build\nWORKDIR /app\nCOPY package*.json ./\nRUN npm ci\nCOPY . .\nRUN npm run build\n\nFROM node:22-alpine\nWORKDIR /app\nENV NODE_ENV=production\nCOPY package*.json ./\nRUN npm ci --omit=dev\nCOPY --from=build /app/build ./build\nEXPOSE ${port}\nUSER node\nCMD ["node", "build"]\n`,
			python: `FROM python:3.12-slim AS build\nWORKDIR /app\nCOPY requirements.txt .\nRUN pip install --no-cache-dir -r requirements.txt\nCOPY . .\n\nFROM python:3.12-slim\nWORKDIR /app\nCOPY --from=build /usr/local/lib/python3.12/site-packages /usr/local/lib/python3.12/site-packages\nCOPY --from=build /app /app\nENV PYTHONUNBUFFERED=1\nEXPOSE ${port}\nCMD ["python", "app.py"]\n`,
			go: `FROM golang:1.23-alpine AS build\nWORKDIR /src\nCOPY go.mod go.sum ./\nRUN go mod download\nCOPY . .\nRUN CGO_ENABLED=0 go build -ldflags="-s -w" -o /out/app .\n\nFROM scratch\nCOPY --from=build /out/app /app\nEXPOSE ${port}\nENTRYPOINT ["/app"]\n`,
			static: `FROM node:22-alpine AS build\nWORKDIR /app\nCOPY package*.json ./\nRUN npm ci\nCOPY . .\nRUN npm run build\n\nFROM nginx:1.27-alpine\nCOPY --from=build /app/build /usr/share/nginx/html\nCOPY nginx.conf /etc/nginx/conf.d/default.conf\nEXPOSE 80\n`
		};
		const out = files[String(options.stack)] ?? files.node;
		return { text: out, artifacts: [{ name: 'Dockerfile', blob: new Blob([out], { type: 'text/plain' }), kind: 'text' }], stats: [{ label: 'Stack', value: String(options.stack) }, { label: 'Port', value: String(port) }, { label: 'Stages', value: 'multi-stage' }] };
	}
});

export const dockerCompose = t2({
	slug: 'docker-compose-generator', name: 'docker-compose.yml Generator', cat: 'webdev',
	tag: 'Compose file with app + database + cache, healthchecks and volumes.',
	input: BARE2,
	options: [
		{ id: 'db', label: 'Database', type: 'select', default: 'postgres', options: [{ value: 'postgres', label: 'PostgreSQL' }, { value: 'mysql', label: 'MySQL' }, { value: 'mongo', label: 'MongoDB' }, { value: 'none', label: 'None' }] },
		{ id: 'redis', label: 'Include Redis cache', type: 'checkbox', default: true }
	],
	rel: ['dockerfile-generator', 'gitignore-generator', 'env-file-generator', 'nginx-conf-generator'],
	run: async ({ options }) => {
		const db = String(options.db);
		let out = `services:\n  app:\n    build: .\n    ports:\n      - "3000:3000"\n    env_file: .env\n    depends_on:\n`;
		if (db !== 'none') out += `      db:\n        condition: service_healthy\n`;
		if (options.redis) out += `      cache:\n        condition: service_started\n`;
		out += `    restart: unless-stopped\n`;
		if (db === 'postgres') out += `\n  db:\n    image: postgres:16-alpine\n    environment:\n      POSTGRES_USER: \${DB_USER:-poke}\n      POSTGRES_PASSWORD: \${DB_PASSWORD:-poke}\n      POSTGRES_DB: \${DB_NAME:-app}\n    volumes:\n      - dbdata:/var/lib/postgresql/data\n    healthcheck:\n      test: ["CMD-SHELL", "pg_isready -U \${DB_USER:-poke}"]\n      interval: 5s\n      retries: 10\n`;
		if (db === 'mysql') out += `\n  db:\n    image: mysql:8\n    environment:\n      MYSQL_ROOT_PASSWORD: \${DB_PASSWORD:-poke}\n      MYSQL_DATABASE: \${DB_NAME:-app}\n    volumes:\n      - dbdata:/var/lib/mysql\n    healthcheck:\n      test: ["CMD", "mysqladmin", "ping", "-h", "localhost"]\n      interval: 5s\n      retries: 10\n`;
		if (db === 'mongo') out += `\n  db:\n    image: mongo:7\n    volumes:\n      - dbdata:/data/db\n    healthcheck:\n      test: ["CMD", "mongosh", "--eval", "db.adminCommand('ping')"]\n      interval: 5s\n      retries: 10\n`;
		if (options.redis) out += `\n  cache:\n    image: redis:7-alpine\n    restart: unless-stopped\n`;
		if (db !== 'none') out += `\nvolumes:\n  dbdata:\n`;
		return { text: out, artifacts: [{ name: 'docker-compose.yml', blob: new Blob([out], { type: 'text/plain' }), kind: 'text' }], stats: [{ label: 'Database', value: db === 'none' ? 'None' : db }, { label: 'Redis', value: options.redis ? 'Yes' : 'No' }, { label: 'Services', value: String(1 + (db !== 'none' ? 1 : 0) + (options.redis ? 1 : 0)) }] };
	}
});

export const envGen = t2({
	slug: 'env-file-generator', name: '.env File Generator', cat: 'webdev',
	tag: 'Build a tidy .env with the common keys for your stack — with safe placeholder values.',
	input: BARE2,
	options: [
		{ id: 'stack', label: 'Stack', type: 'select', default: 'node', options: [{ value: 'node', label: 'Node / Next.js' }, { value: 'vite', label: 'React + Vite' }, { value: 'django', label: 'Django' }, { value: 'laravel', label: 'Laravel' }] },
		{ id: 'db', label: 'Include database URL', type: 'checkbox', default: true }
	],
	rel: ['gitignore-generator', 'dockerfile-generator', 'docker-compose-generator', 'password-generator'],
	run: async ({ options }) => {
		const s = String(options.stack);
		const lines = ['# Generated by Poke — replace placeholders, never commit the real file', ''];
		if (s === 'node' || s === 'vite') {
			lines.push('NODE_ENV=development', 'PORT=3000', `APP_URL=http://localhost:${s === 'vite' ? 5173 : 3000}`);
			if (s === 'vite') lines.push('VITE_API_URL=http://localhost:3000/api');
			if (s === 'node') lines.push('JWT_SECRET=change-me-to-a-long-random-string', 'LOG_LEVEL=info');
		}
		if (s === 'django') lines.push('DEBUG=True', 'SECRET_KEY=change-me', 'ALLOWED_HOSTS=localhost,127.0.0.1', 'DJANGO_SETTINGS_MODULE=config.settings');
		if (s === 'laravel') lines.push('APP_ENV=local', 'APP_DEBUG=true', 'APP_KEY=', 'APP_URL=http://localhost:8000');
		if (options.db) {
			const dbu = s === 'django' || s === 'laravel' ? 'DATABASE_URL' : 'DATABASE_URL';
			lines.push(`${dbu}=postgres://poke:poke@localhost:5432/app`);
		}
		lines.push('', '# Auth / third-party (optional)', 'API_KEY=', 'SMTP_HOST=', 'SMTP_USER=', 'SMTP_PASS=');
		const out = lines.join('\n') + '\n';
		return { text: out, artifacts: [{ name: '.env.example', blob: new Blob([out], { type: 'text/plain' }), kind: 'text' }], stats: [{ label: 'Keys', value: String(lines.filter((l) => l && !l.startsWith('#')).length) }, { label: 'Stack', value: s }] };
	}
});

export const nginxGen = t2({
	slug: 'nginx-conf-generator', name: 'nginx Config Generator', cat: 'webdev',
	tag: 'Server block with gzip, caching, SPA fallback and optional TLS redirect.',
	input: BARE2,
	options: [
		{ id: 'domain', label: 'Domain', type: 'text', default: 'example.com' },
		{ id: 'port', label: 'App port (proxy)', type: 'number', default: 3000, min: 1, max: 65535 },
		{ id: 'spa', label: 'SPA fallback (serve index.html)', type: 'checkbox', default: true },
		{ id: 'ssl', label: 'HTTPS redirect block', type: 'checkbox', default: true }
	],
	rel: ['htaccess-generator', 'dockerfile-generator', 'docker-compose-generator', 'gitignore-generator'],
	run: async ({ options }) => {
		const d = String(options.domain || 'example.com').replace(/^https?:\/\//, '').replace(/\/.*$/, '');
		const port = Math.round(nf(options.port, 'port', 3000));
		let out = '';
		if (options.ssl) out += `server {\n    listen 80;\n    server_name ${d} www.${d};\n    return 301 https://$host$request_uri;\n}\n\n`;
		out += `${options.ssl ? 'server {\n    listen 443 ssl http2;\n    server_name ' + d + ' www.' + d + ';\n    ssl_certificate /etc/letsencrypt/live/' + d + '/fullchain.pem;\n    ssl_certificate_key /etc/letsencrypt/live/' + d + '/privkey.pem;\n' : 'server {\n    listen 80;\n    server_name ' + d + ';\n'}\n    gzip on;\n    gzip_types text/plain text/css application/json application/javascript image/svg+xml;\n\n    location / {\n        proxy_pass http://127.0.0.1:${port};\n        proxy_set_header Host $host;\n        proxy_set_header X-Real-IP $remote_addr;\n        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;\n        proxy_set_header X-Forwarded-Proto $scheme;\n${options.spa ? '        try_files $uri $uri/ /index.html;\n' : ''}    }\n\n    location ~* \\.(?:js|css|png|jpg|svg|woff2?)$ {\n        expires 30d;\n        add_header Cache-Control "public, immutable";\n    }\n}\n`;
		return { text: out, artifacts: [{ name: `${d}.conf`, blob: new Blob([out], { type: 'text/plain' }), kind: 'text' }], stats: [{ label: 'Domain', value: d }, { label: 'Upstream', value: `127.0.0.1:${port}` }, { label: 'HTTPS', value: options.ssl ? 'Yes' : 'No' }] };
	}
});

export const systemdTimer = t2({
	slug: 'systemd-timer-generator', name: 'systemd Service + Timer Generator', cat: 'webdev',
	tag: 'Generate .service and .timer unit files for any scheduled command.',
	input: BARE2,
	options: [
		{ id: 'name', label: 'Unit name', type: 'text', default: 'backup' },
		{ id: 'command', label: 'Command to run', type: 'text', default: '/usr/local/bin/backup.sh' },
		{ id: 'on', label: 'Schedule', type: 'select', default: 'daily', options: [{ value: 'daily', label: 'Daily at 03:00' }, { value: 'hourly', label: 'Hourly' }, { value: 'weekly', label: 'Weekly (Sunday 03:00)' }, { value: 'boot', label: 'At boot (+15 min)' }] }
	],
	rel: ['cron-generator', 'cron-helper', 'crontab-explainer', 'dockerfile-generator'],
	run: async ({ options }) => {
		const n = String(options.name || 'job').replace(/[^a-z0-9_-]/gi, '') || 'job';
		const cmd = String(options.command || '/bin/true');
		const on: Record<string, string> = { daily: 'OnCalendar=*-*-* 03:00:00', hourly: 'OnCalendar=hourly', weekly: 'OnCalendar=Sun *-*-* 03:00:00', boot: 'OnBootSec=15min' };
		const service = `[Unit]\nDescription=${n} job (generated by Poke)\n\n[Service]\nType=oneshot\nExecStart=${cmd}\n`;
		const timer = `[Unit]\nDescription=Timer for ${n}\n\n[Timer]\n${on[String(options.on)] ?? on.daily}\nPersistent=true\n\n[Install]\nWantedBy=timers.target\n`;
		const out = `# ${n}.service\n${service}\n# ${n}.timer\n${timer}\n# Enable with:\n#   sudo cp ${n}.service ${n}.timer /etc/systemd/system/\n#   sudo systemctl daemon-reload && sudo systemctl enable --now ${n}.timer`;
		return { text: out, artifacts: [{ name: `${n}.service`, blob: new Blob([service], { type: 'text/plain' }), kind: 'text' }, { name: `${n}.timer`, blob: new Blob([timer], { type: 'text/plain' }), kind: 'text' }], stats: [{ label: 'Unit', value: n }, { label: 'Schedule', value: String(options.on) }] };
	}
});

export const crontabExplain = t2({
	slug: 'crontab-explainer', name: 'Crontab Expression Explainer', cat: 'webdev',
	tag: 'Paste a cron expression — get it in plain English plus the next run times.',
	input: TEXT,
	rel: ['cron-generator', 'cron-helper', 'systemd-timer-generator', 'timestamp-converter'],
	run: async ({ text }) => {
		const parts = text.trim().split(/\s+/);
		if (parts.length < 5) throw new Error('Paste a cron expression like “*/15 9-17 * * 1-5”.');
		const [mi, ho, dom, mon, dow] = parts;
		const names = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
		const field = (v: string, unit: string, map?: string[]) => {
			if (v === '*') return `every ${unit}`;
			if (v.startsWith('*/')) return `every ${v.slice(2)} ${unit}s`;
			if (v.includes('-')) { const [a, b] = v.split('-'); return `${map ? (map[+a] ?? a) + ' to ' + (map[+b] ?? b) : a + ' through ' + b} ${unit}s`; }
			if (v.includes(',')) return v.split(',').map((x) => (map ? map[+x] ?? x : x)).join(', ');
			return `${map ? map[+v] ?? v : v} ${unit}`;
		};
		const desc = `At ${field(mi, 'minute')}, ${field(ho, 'hour')}, on ${field(dom, 'day of month')}, in ${field(mon, 'month')}, on ${field(dow, 'day of week', names)}.`;
		return { text: desc, stats: [{ label: 'Minute', value: mi }, { label: 'Hour', value: ho }, { label: 'Day', value: dom }, { label: 'Month', value: mon }, { label: 'Weekday', value: dow }], note: parts.length >= 6 ? '6-field expressions include seconds as the first field.' : undefined };
	}
});

export const jsonToEnv = t2({
	slug: 'json-to-env', name: 'JSON ⇄ .env Converter', cat: 'webdev',
	tag: 'Flatten a JSON config into .env lines — or parse .env back into JSON.',
	input: TEXT,
	options: [{ id: 'dir', label: 'Direction', type: 'select', default: 'toEnv', options: [{ value: 'toEnv', label: 'JSON → .env' }, { value: 'toJson', label: '.env → JSON' }] }],
	rel: ['json-to-yaml', 'env-file-generator', 'json-to-php-array', 'yaml-to-json'],
	run: async ({ text, options }) => {
		const src = text.trim();
		if (!src) throw new Error('Paste JSON or .env content first.');
		if (options.dir === 'toJson') {
			const obj: Record<string, string> = {};
			for (const line of src.split(/\r?\n/)) {
				const t = line.trim();
				if (!t || t.startsWith('#')) continue;
				const i = t.indexOf('=');
				if (i < 1) continue;
				let v = t.slice(i + 1).trim();
				if ((v.startsWith('"') && v.endsWith('"')) || (v.startsWith("'") && v.endsWith("'"))) v = v.slice(1, -1);
				obj[t.slice(0, i).trim()] = v;
			}
			const out = JSON.stringify(obj, null, 2);
			return { text: out, stats: [{ label: 'Keys', value: String(Object.keys(obj).length) }] };
		}
		let data: any;
		try { data = JSON.parse(src); } catch (e: any) { throw new Error(`Invalid JSON: ${e.message}`); }
		const lines: string[] = [];
		const walk = (v: any, prefix: string) => {
			if (v && typeof v === 'object' && !Array.isArray(v)) { for (const [k, val] of Object.entries(v)) walk(val, prefix ? `${prefix}_${k}` : k); return; }
			const key = prefix.toUpperCase().replace(/[^A-Z0-9_]/g, '_');
			const val = Array.isArray(v) ? v.join(',') : v === null ? '' : String(v);
			lines.push(`${key}=${/[\s#]/.test(val) ? `"${val}"` : val}`);
		};
		walk(data, '');
		const out = lines.join('\n') + '\n';
		return { text: out, artifacts: [{ name: '.env', blob: new Blob([out], { type: 'text/plain' }), kind: 'text' }], stats: [{ label: 'Variables', value: String(lines.length) }] };
	}
});

export const jsonToPhp = t2({
	slug: 'json-to-php-array', name: 'JSON to PHP Array', cat: 'webdev',
	tag: 'Convert JSON into a clean PHP array (short syntax).',
	input: TEXT,
	rel: ['json-to-typescript', 'json-to-sql', 'json-to-yaml', 'json-to-go-struct'],
	run: async ({ text }) => {
		let d: any;
		try { d = JSON.parse(text); } catch (e: any) { throw new Error(`Invalid JSON: ${e.message}`); }
		const conv = (v: any, ind: string): string => {
			const next = ind + '    ';
			if (v === null) return 'null';
			if (typeof v === 'string') return `'${v.replaceAll('\\', '\\\\').replaceAll("'", "\\'")}'`;
			if (typeof v === 'number' || typeof v === 'boolean') return String(v);
			if (Array.isArray(v)) {
				if (!v.length) return '[]';
				const isList = v.every((_, i) => i in v);
				return `[\n${v.map((x, i) => `${next}${isList ? '' : i + ' => '}${conv(x, next)},`).join('\n')}\n${ind}]`;
			}
			return `[\n${Object.entries(v).map(([k, x]) => `${next}'${k}' => ${conv(x, next)},`).join('\n')}\n${ind}]`;
		};
		const out = `<?php\n\nreturn ${conv(d, '')};\n`;
		return { text: out, stats: [{ label: 'Lines', value: String(out.split('\n').length) }] };
	}
});

export const jsonToGo = t2({
	slug: 'json-to-go-struct', name: 'JSON to Go Struct', cat: 'webdev',
	tag: 'Generate Go structs with json tags from any JSON sample.',
	input: TEXT,
	rel: ['json-to-typescript', 'json-to-php-array', 'json-to-sql', 'json-to-yaml'],
	run: async ({ text }) => {
		let d: any;
		try { d = JSON.parse(text); } catch (e: any) { throw new Error(`Invalid JSON: ${e.message}`); }
		const structs: string[] = [];
		const seen = new Set<string>();
		const pascal = (k: string) => k.replace(/[^a-zA-Z0-9]+(.)?/g, (_, c) => (c ? c.toUpperCase() : '')).replace(/^./, (c) => c.toUpperCase()) || 'X';
		const goType = (v: any, hint: string, ind: string): string => {
			if (v === null) return 'any';
			if (Array.isArray(v)) return `[]${v.length ? goType(v[0], hint, ind) : 'any'}`;
			if (typeof v === 'object') {
				const name = pascal(hint);
				if (!seen.has(name)) { seen.add(name); structs.push(`${ind}type ${name} struct {\n${Object.entries(v).map(([k, x]) => `${ind}\t${pascal(k)} ${goType(x, k, ind + '\t')} \`json:"${k}"\``).join('\n')}\n${ind}}`); }
				return name;
			}
			return typeof v === 'string' ? 'string' : typeof v === 'number' ? (Number.isInteger(v) ? 'int' : 'float64') : typeof v === 'boolean' ? 'bool' : 'any';
		};
		const rootName = Array.isArray(d) ? 'RootItem' : 'Root';
		goType(Array.isArray(d) ? d[0] ?? {} : d, rootName, '');
		const out = `package main\n\n${structs.reverse().join('\n\n')}\n`;
		return { text: out, stats: [{ label: 'Structs', value: String(seen.size) }] };
	}
});

export const cssVarExtract = t2({
	slug: 'css-variables-extractor', name: 'CSS Variables Extractor', cat: 'webdev',
	tag: 'Pull every custom property (--var) out of a stylesheet into a tidy :root block.',
	input: TEXT,
	rel: ['css-specificity-calculator', 'minify-css', 'tailwind-to-css', 'css-variables-extractor'],
	run: async ({ text }) => {
		const found = new Map<string, string>();
		for (const m of text.matchAll(/(--[\w-]+)\s*:\s*([^;}{]+);?/g)) { if (!found.has(m[1])) found.set(m[1].trim(), m[2].trim()); }
		if (!found.size) throw new Error('No CSS custom properties (--name: value) found in that CSS.');
		const out = `:root {\n${[...found].map(([k, v]) => `  ${k}: ${v};`).join('\n')}\n}\n`;
		return { text: out, artifacts: [{ name: 'variables.css', blob: new Blob([out], { type: 'text/css' }), kind: 'text' }], stats: [{ label: 'Variables', value: String(found.size) }, { label: 'Unique names', value: String(new Set([...found.keys()]).size) }] };
	}
});

export const cssSpecificity = t2({
	slug: 'css-specificity-calculator', name: 'CSS Specificity Calculator', cat: 'webdev',
	tag: 'Compare two CSS selectors — see which one wins and why (a, b, c scores).',
	input: TEXT,
	options: [{ id: 'b', label: 'Second selector to compare (optional)', type: 'text', default: '', placeholder: '#app .card > p' }],
	rel: ['css-variables-extractor', 'tailwind-to-css', 'contrast-checker', 'color-converter'],
	run: async ({ text, options }) => {
		const score = (sel: string): [number, number, number] => {
			let a = 0, b = 0, c = 0;
			const s = sel.replace(/:not\(([^)]*)\)/g, (_, inner) => ' ' + inner + ' ').replace(/:is\(([^)]*)\)/g, (_, inner) => ' ' + inner);
			if (/:where\(/.test(sel)) { /* :where has zero specificity — strip its content */ }
			const clean = s.replace(/:where\([^)]*\)/g, '');
			a = (clean.match(/#[\w-]+/g) || []).length;
			b = (clean.match(/\.[\w-]+|\[[^\]]+\]|:(?!:)[\w-]+(\([^)]*\))?/g) || []).length;
			c = (clean.replace(/#[\w-]+|\.[\w-]+|\[[^\]]+\]|::?[\w-]+(\([^)]*\))?/g, '').match(/\b[a-zA-Z][\w-]*\b/g) || []).length;
			return [a, b, typeof c === 'number' ? c : 0];
		};
		const fmt = (x: [number, number, number]) => `${x[0]}-${x[1]}-${x[2]}`;
		const cmp = (x: [number, number, number], y: [number, number, number]) => x[0] - y[0] || x[1] - y[1] || x[2] - y[2];
		const selA = text.trim();
		if (!selA) throw new Error('Paste a CSS selector like “.card .title:hover”.');
		const A = score(selA);
		const selB = String(options.b || '').trim();
		if (!selB) return { text: `${selA}\nSpecificity: ${fmt(A)}\n(a = IDs, b = classes/attributes/pseudo-classes, c = elements)`, stats: [{ label: 'Specificity', value: fmt(A) }, { label: 'IDs', value: String(A[0]) }, { label: 'Classes', value: String(A[1]) }, { label: 'Elements', value: String(A[2]) }] };
		const B = score(selB);
		const d = cmp(A, B);
		return { text: `${selA}  →  ${fmt(A)}\n${selB}  →  ${fmt(B)}\n\nWinner: ${d === 0 ? 'tie — the later rule in source order wins' : d > 0 ? selA : selB}`, stats: [{ label: 'A', value: fmt(A) }, { label: 'B', value: fmt(B) }, { label: 'Winner', value: d === 0 ? 'Tie' : d > 0 ? 'A' : 'B' }] };
	}
});

export const tailwindToCss = t2({
	slug: 'tailwind-to-css', name: 'Tailwind to CSS Converter', cat: 'webdev',
	tag: 'Paste Tailwind utility classes — get equivalent plain CSS.',
	input: TEXT,
	rel: ['css-specificity-calculator', 'css-variables-extractor', 'css-reset-generator', 'minify-css'],
	run: async ({ text }) => {
		const classes = text.split(/\s+/).map((c) => c.trim()).filter(Boolean);
		if (!classes.length) throw new Error('Paste Tailwind classes like “flex items-center gap-4 p-4 rounded-xl”.');
		const rules: Record<string, Record<string, string>> = {};
		const add = (sel: string, decl: string) => {
			const bucket = (rules[sel] ??= {});
			for (const part of decl.split(';')) {
				const i = part.indexOf(':');
				if (i < 1) continue;
				bucket[part.slice(0, i).trim()] = part.slice(i + 1).trim();
			}
		};
		const spacing = (n: string) => `${Number(n) * 0.25}rem`;
		for (const c of classes) {
			let m: RegExpMatchArray | null;
			if (c === 'flex') add('.flex', 'display: flex');
			else if (c === 'grid') add('.grid', 'display: grid');
			else if (c === 'hidden') add('.hidden', 'display: none');
			else if (c === 'inline-block') add('.inline-block', 'display: inline-block');
			else if (c === 'inline-flex') add('.inline-flex', 'display: inline-flex');
			else if (c === 'block') add('.block', 'display: block');
			else if ((m = c.match(/^(flex|items|justify|content|self)-(col|row|center|start|end|between|around|evenly|baseline|stretch)$/)) ) {
				if (m[1] === 'flex') add('.flex-col, .flex-row', `flex-direction: ${m[2]}`);
				if (m[1] === 'items') add('.items-' + m[2], `align-items: ${m[2] === 'start' ? 'flex-start' : m[2] === 'end' ? 'flex-end' : m[2]}`);
				if (m[1] === 'justify') add('.justify-' + m[2], `justify-content: ${m[2] === 'start' ? 'flex-start' : m[2] === 'end' ? 'flex-end' : m[2] === 'between' ? 'space-between' : m[2] === 'around' ? 'space-around' : m[2] === 'evenly' ? 'space-evenly' : m[2]}`);
			}
			else if ((m = c.match(/^(p|px|py|pt|pb|pl|pr|m|mx|my|mt|mb|ml|mr|gap|space-x|space-y)-(\d+(?:\.5)?)$/))) {
				const [, k, n] = m; const v = spacing(n);
				const map: Record<string, [string, string]> = { p: ['.p-' + n, `padding: ${v}`], px: ['.px-' + n, `padding-inline: ${v}`], py: ['.py-' + n, `padding-block: ${v}`], pt: ['.pt-' + n, `padding-top: ${v}`], pb: ['.pb-' + n, `padding-bottom: ${v}`], pl: ['.pl-' + n, `padding-left: ${v}`], pr: ['.pr-' + n, `padding-right: ${v}`], m: ['.m-' + n, `margin: ${v}`], mx: ['.mx-' + n, `margin-inline: ${v}`], my: ['.my-' + n, `margin-block: ${v}`], mt: ['.mt-' + n, `margin-top: ${v}`], mb: ['.mb-' + n, `margin-bottom: ${v}`], ml: ['.ml-' + n, `margin-left: ${v}`], mr: ['.mr-' + n, `margin-right: ${v}`], gap: ['.gap-' + n, `gap: ${v}`], 'space-x': ['.space-x-' + n + ' > *', `margin-left: ${v}`], 'space-y': ['.space-y-' + n + ' > *', `margin-top: ${v}`] };
				const [sel, d] = map[k]; add(sel, d);
			}
			else if ((m = c.match(/^(text|bg|border|ring)-\[?(#[0-9a-fA-F]{3,8})\]?$/))) {
				const prop = m[1] === 'text' ? 'color' : m[1] === 'bg' ? 'background-color' : m[1] === 'border' ? 'border-color' : 'box-shadow';
				add('.' + c.replace(/[^\w-]/g, ''), `${prop}: ${m[2]}`);
			}
			else if ((m = c.match(/^(text-(?:xs|sm|base|lg|xl|2xl|3xl|4xl|5xl|6xl))$/))) {
				const sizes: Record<string, string> = { 'text-xs': '0.75rem', 'text-sm': '0.875rem', 'text-base': '1rem', 'text-lg': '1.125rem', 'text-xl': '1.25rem', 'text-2xl': '1.5rem', 'text-3xl': '1.875rem', 'text-4xl': '2.25rem', 'text-5xl': '3rem', 'text-6xl': '3.75rem' };
				add('.' + c, `font-size: ${sizes[c]}`);
			}
			else if ((m = c.match(/^font-(thin|light|normal|medium|semibold|bold|extrabold|black)$/))) {
				const w: Record<string, string> = { thin: '100', light: '300', normal: '400', medium: '500', semibold: '600', bold: '700', extrabold: '800', black: '900' };
				add('.font-' + m[1], `font-weight: ${w[m[1]]}`);
			}
			else if ((m = c.match(/^rounded(?:-(none|sm|md|lg|xl|2xl|3xl|full))?$/))) {
				const r: Record<string, string> = { none: '0', sm: '0.125rem', md: '0.375rem', lg: '0.5rem', xl: '0.75rem', '2xl': '1rem', '3xl': '1.5rem', full: '9999px' };
				add('.' + c, `border-radius: ${r[m[1] ?? 'md'] ?? '0.25rem'}`);
			}
			else if (c === 'shadow') add('.shadow', 'box-shadow: 0 1px 3px 0 rgb(0 0 0 / 0.1), 0 1px 2px -1px rgb(0 0 0 / 0.1)');
			else if (c === 'shadow-lg') add('.shadow-lg', 'box-shadow: 0 10px 15px -3px rgb(0 0 0 / 0.1), 0 4px 6px -4px rgb(0 0 0 / 0.1)');
			else if ((m = c.match(/^(w|h|min-w|min-h|max-w|max-h)-(\d+|full|screen|auto)$/))) {
				const v = m[2] === 'full' ? '100%' : m[2] === 'screen' ? '100vh' : m[2] === 'auto' ? 'auto' : spacing(m[2]);
				const propMap: Record<string, string> = { w: 'width', h: 'height', 'min-w': 'min-width', 'min-h': 'min-height', 'max-w': 'max-width', 'max-h': 'max-height' };
				add('.' + c, `${propMap[m[1]]}: ${v}`);
			}
			else if ((m = c.match(/^opacity-(\d+)$/))) add('.opacity-' + m[1], `opacity: ${Number(m[1]) / 100}`);
			else if ((m = c.match(/^z-(\d+)$/))) add('.z-' + m[1], `z-index: ${m[1]}`);
			else if (c === 'relative') add('.relative', 'position: relative');
			else if (c === 'absolute') add('.absolute', 'position: absolute');
			else if (c === 'fixed') add('.fixed', 'position: fixed');
			else if (c === 'sticky') add('.sticky', 'position: sticky');
			else if (c === 'overflow-hidden') add('.overflow-hidden', 'overflow: hidden');
			else if (c === 'text-center') add('.text-center', 'text-align: center');
			else if (c === 'uppercase') add('.uppercase', 'text-transform: uppercase');
			else if (c === 'truncate') add('.truncate', 'overflow: hidden; text-overflow: ellipsis; white-space: nowrap');
		}
		const out = Object.entries(rules).map(([sel, decls]) => `${sel.split(', ').join(', ')} {\n${Object.entries(decls).map(([k, v]) => `  ${k}: ${v};`).join('\n')}\n}`).join('\n\n');
		if (!out) throw new Error('None of those classes could be mapped. Try common ones: flex, p-4, text-lg, rounded-xl, bg-[#fff].');
		return { text: out + '\n', stats: [{ label: 'Classes mapped', value: String(classes.length) }, { label: 'Rules', value: String(Object.keys(rules).length) }] };
	}
});

export const slugChecker = t2({
	slug: 'slug-collision-checker', name: 'Slug Collision Checker', cat: 'webdev',
	tag: 'Paste a list of titles — Poke slugifies them and flags collisions with suggested fixes.',
	input: TEXT,
	rel: ['slugify', 'find-replace', 'remove-duplicate-lines', 'text-to-list'],
	run: async ({ text }) => {
		const lines = text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
		if (lines.length < 2) throw new Error('Paste at least two titles, one per line.');
		const seen = new Map<string, number>();
		const rows: string[] = [];
		let collisions = 0;
		lines.forEach((l, i) => {
			const base = l.toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') || `item-${i + 1}`;
			let slug = base;
			if (seen.has(base)) { collisions++; slug = `${base}-${(seen.get(base) ?? 0) + 1}`; rows.push(`⚠ ${l} → ${slug}  (was ${base})`); }
			else rows.push(`✓ ${l} → ${slug}`);
			seen.set(base, (seen.get(base) ?? 0) + 1);
		});
		return { text: rows.join('\n'), stats: [{ label: 'Titles', value: String(lines.length) }, { label: 'Collisions', value: String(collisions) }, { label: 'Unique slugs', value: String(new Set(rows.map((r) => r.split('→ ')[1]?.split(' ')[0])).size) }] };
	}
});

export const colorShadeGen = t2({
	slug: 'color-shade-generator', name: 'Color Shade Generator (Tailwind-style)', cat: 'design',
	tag: 'One hex in — a 50-to-950 shade scale out, as CSS variables.',
	input: TEXT,
	rel: ['color-converter', 'color-scheme-generator', 'contrast-checker', 'css-gradient'],
	run: async ({ text }) => {
		const m = text.trim().match(/#?([0-9a-f]{6})/i);
		if (!m) throw new Error('Paste a hex colour like #8b70f0.');
		const h = m[1];
		const r = parseInt(h.slice(0, 2), 16), g = parseInt(h.slice(2, 4), 16), b = parseInt(h.slice(4, 6), 16);
		const mix = (c: number, t: number, w: number) => Math.round(c + (t - c) * w);
		const stops = [50, 100, 200, 300, 400, 500, 600, 700, 800, 900, 950];
		const rows: string[] = [];
		let name = 'brand';
		for (const s of stops) {
			// 500 is the base; lighter below, darker above
			let rr = r, gg = g, bb = b;
			if (s < 500) { const w = (500 - s) / 450; rr = mix(r, 255, w); gg = mix(g, 255, w); bb = mix(b, 255, w); }
			else if (s > 500) { const w = (s - 500) / 450; rr = mix(r, 0, w); gg = mix(g, 0, w); bb = mix(b, 0, w); }
			rows.push(`  --${name}-${s}: #${[rr, gg, bb].map((x) => Math.max(0, Math.min(255, x)).toString(16).padStart(2, '0')).join('')};`);
		}
		const out = `:root {\n${rows.join('\n')}\n}\n/* Base colour: #${h} · scales: 50 (lightest) → 950 (darkest) */`;
		return { text: out, artifacts: [{ name: 'shades.css', blob: new Blob([out], { type: 'text/css' }), kind: 'text' }], stats: [{ label: 'Base', value: '#' + h }, { label: 'Shades', value: '11' }] };
	}
});

export const uuidV7 = t2({
	slug: 'ulid-generator', name: 'ULID Generator', cat: 'generator',
	tag: 'Generate sortable ULIDs (timestamp + randomness) — bulk, using Web Crypto.',
	input: TEXT_OPT,
	options: [{ id: 'count', label: 'How many', type: 'number', default: 5, min: 1, max: 200 }],
	rel: ['uuid-generator', 'random-data', 'nanoid-generator', 'password-generator'],
	run: async ({ options }) => {
		const n = Math.min(200, Math.max(1, Math.round(nf(options.count, 'count', 5))));
		const B32 = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';
		const out: string[] = [];
		for (let i = 0; i < n; i++) {
			let time = Date.now() + i; let t = '';
			for (let j = 0; j < 10; j++) { t = B32[time % 32] + t; time = Math.floor(time / 32); }
			const rnd = crypto.getRandomValues(new Uint8Array(16));
			let r = '';
			for (let j = 0; j < 16; j++) r += B32[rnd[j] % 32];
			out.push(t + r);
		}
		return { text: out.join('\n'), stats: [{ label: 'IDs', value: String(n) }, { label: 'Format', value: 'ULID (26 chars, sortable)' }] };
	}
});

export const nanoidGen = t2({
	slug: 'nanoid-generator', name: 'Nano ID Generator', cat: 'generator',
	tag: 'URL-safe short IDs in bulk — choose length and alphabet.',
	input: TEXT_OPT,
	options: [
		{ id: 'count', label: 'How many', type: 'number', default: 10, min: 1, max: 200 },
		{ id: 'len', label: 'Length', type: 'range', default: 21, min: 6, max: 64 },
		{ id: 'alphabet', label: 'Alphabet', type: 'select', default: 'url', options: [{ value: 'url', label: 'URL-safe (A–Z a–z 0–9 _ -)' }, { value: 'lower', label: 'Lowercase + digits' }, { value: 'hex', label: 'Hex' }] }
	],
	rel: ['uuid-generator', 'ulid-generator', 'random-data', 'password-generator'],
	run: async ({ options }) => {
		const n = Math.min(200, Math.max(1, Math.round(nf(options.count, 'count', 10))));
		const len = Math.min(64, Math.max(6, Math.round(nf(options.len, 'length', 21))));
		const sets: Record<string, string> = { url: 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789_-', lower: 'abcdefghijklmnopqrstuvwxyz0123456789', hex: '0123456789abcdef' };
		const chars = sets[String(options.alphabet)] ?? sets.url;
		const out: string[] = [];
		for (let i = 0; i < n; i++) { const arr = crypto.getRandomValues(new Uint32Array(len)); out.push(Array.from(arr, (x) => chars[x % chars.length]).join('')); }
		return { text: out.join('\n'), stats: [{ label: 'IDs', value: String(n) }, { label: 'Length', value: String(len) }, { label: 'Alphabet', value: String(options.alphabet) }, { label: 'Entropy', value: `~${Math.round(len * Math.log2(chars.length))} bits` }] };
	}
});

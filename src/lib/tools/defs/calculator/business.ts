import { q, BARE, num, fmt, round, tableHtml } from '../../quick';

/* ============================== BUSINESS & EVERYDAY ============================== */

export const percentageCalculator = q({
	slug: 'percentage-calculator',
	name: 'Percentage Calculator',
	cat: 'calculator',
	tag: 'X% of Y, X is what % of Y, and percentage increase/decrease in one place.',
	input: BARE,
	keywords: ['percentage calculator', 'percent of a number', 'percentage increase'],
	options: [
		{ id: 'mode', label: 'Calculation', type: 'select', default: 'of', options: [
			{ value: 'of', label: 'What is X% of Y?' },
			{ value: 'is', label: 'X is what % of Y?' },
			{ value: 'change', label: 'Percentage change from X to Y' },
			{ value: 'add', label: 'Add X% to Y' },
			{ value: 'sub', label: 'Subtract X% from Y' }
		] },
		{ id: 'x', label: 'X', type: 'number', default: 15 },
		{ id: 'y', label: 'Y', type: 'number', default: 200 }
	],
	related: ['discount-calculator', 'percentage-increase-calculator', 'average-calculator', 'ratio-calculator'],
	run: async ({ options }) => {
		const x = num(options.x, 'X');
		const y = num(options.y, 'Y');
		let out = '', formula = '';
		switch (options.mode) {
			case 'is': out = `${fmt((x / y) * 100, 2)}%`; formula = `(${x} ÷ ${y}) × 100`; break;
			case 'change': out = `${fmt(((y - x) / Math.abs(x)) * 100, 2)}%`; formula = `((${y} − ${x}) ÷ ${x}) × 100`; break;
			case 'add': out = fmt(y * (1 + x / 100), 2); formula = `${y} × (1 + ${x}/100)`; break;
			case 'sub': out = fmt(y * (1 - x / 100), 2); formula = `${y} × (1 − ${x}/100)`; break;
			default: out = fmt((x / 100) * y, 2); formula = `${x}/100 × ${y}`;
		}
		return { text: `${formula} = ${out}`, stats: [{ label: 'Result', value: out }, { label: 'X', value: String(x) }, { label: 'Y', value: String(y) }, { label: 'Mode', value: String(options.mode) }] };
	}
});

export const discountCalculator = q({
	slug: 'discount-calculator',
	name: 'Discount Calculator',
	cat: 'calculator',
	tag: 'Sale price, amount saved and the effective discount after extra offers.',
	input: BARE,
	keywords: ['discount calculator', 'sale price calculator', 'percent off'],
	options: [
		{ id: 'price', label: 'Original price (₹)', type: 'number', default: 2499, min: 0 },
		{ id: 'discount', label: 'Discount (%)', type: 'number', default: 30, min: 0, max: 100, step: 0.5 },
		{ id: 'extra', label: 'Extra coupon (%)', type: 'number', default: 0, min: 0, max: 100, step: 0.5 },
		{ id: 'flat', label: 'Flat off after discount (₹)', type: 'number', default: 0, min: 0 },
		{ id: 'tax', label: 'Tax added at checkout (%)', type: 'number', default: 0, min: 0, max: 50, step: 0.5 }
	],
	related: ['percentage-calculator', 'profit-margin-calculator', 'tip-calculator', 'gst-calculator'],
	run: async ({ options }) => {
		const p = num(options.price, 'price', 0);
		const d1 = num(options.discount, 'discount', 0) / 100;
		const d2 = num(options.extra, 'extra %', 0) / 100;
		const flat = num(options.flat, 'flat off', 0);
		const tax = num(options.tax, 'tax', 0) / 100;
		const after1 = p * (1 - d1);
		const after2 = after1 * (1 - d2);
		const final = Math.max(0, after2 - flat);
		const withTax = final * (1 + tax);
		const saved = p - final;
		const eff = p ? (saved / p) * 100 : 0;
		return {
			text: `₹${fmt(p, 0)} − ${(d1 * 100).toFixed(1)}% = ₹${fmt(after1, 0)}${d2 ? ` − ${(d2 * 100).toFixed(1)}% coupon = ₹${fmt(after2, 0)}` : ''}${flat ? ` − ₹${fmt(flat, 0)} flat = ₹${fmt(final, 0)}` : ''}\n\nYou save ₹${fmt(saved, 0)} (effective ${eff.toFixed(1)}% off)\nFinal price: ₹${fmt(final, 0)}${tax ? ` · with ${(tax * 100).toFixed(1)}% tax: ₹${fmt(withTax, 0)}` : ''}`,
			stats: [
				{ label: 'Final price', value: `₹${fmt(tax ? withTax : final, 0)}` },
				{ label: 'You save', value: `₹${fmt(saved, 0)}` },
				{ label: 'Effective discount', value: `${eff.toFixed(1)}%` },
				{ label: 'Before discount', value: `₹${fmt(p, 0)}` }
			]
		};
	}
});

export const profitMargin = q({
	slug: 'profit-margin-calculator',
	name: 'Profit Margin Calculator',
	cat: 'calculator',
	tag: 'Margin, markup, profit and selling price from cost — or work backwards.',
	input: BARE,
	keywords: ['profit margin calculator', 'markup calculator', 'selling price calculator'],
	options: [
		{ id: 'mode', label: 'I know…', type: 'select', default: 'price', options: [{ value: 'price', label: 'Cost and selling price' }, { value: 'margin', label: 'Cost and desired margin %' }] },
		{ id: 'cost', label: 'Cost price (₹)', type: 'number', default: 800, min: 0 },
		{ id: 'price', label: 'Selling price (₹)', type: 'number', default: 1200, min: 0 },
		{ id: 'margin', label: 'Desired margin (%)', type: 'number', default: 30, min: 0, max: 99 }
	],
	related: ['discount-calculator', 'break-even-calculator', 'roi-calculator', 'gst-calculator'],
	run: async ({ options }) => {
		const cost = num(options.cost, 'cost', 0);
		let price = num(options.price, 'price', 0);
		if (String(options.mode) === 'margin') {
			const m = num(options.margin, 'margin', 30) / 100;
			price = cost / (1 - m);
		}
		const profit = price - cost;
		const margin = price ? (profit / price) * 100 : 0;
		const markup = cost ? (profit / cost) * 100 : 0;
		return {
			text: `Cost ₹${fmt(cost, 0)} → Selling price ₹${fmt(price, 0)}\n\nProfit: ₹${fmt(profit, 0)}\nMargin (profit ÷ price): ${margin.toFixed(1)}%\nMarkup (profit ÷ cost): ${markup.toFixed(1)}%\n\nRemember: a 50% markup is only a 33.3% margin. Use margin % for pricing, markup % for buying.`,
			stats: [
				{ label: 'Profit', value: `₹${fmt(profit, 0)}` },
				{ label: 'Margin', value: `${margin.toFixed(1)}%` },
				{ label: 'Markup', value: `${markup.toFixed(1)}%` },
				{ label: 'Selling price', value: `₹${fmt(price, 0)}` }
			]
		};
	}
});

export const breakEven = q({
	slug: 'break-even-calculator',
	name: 'Break-Even Calculator',
	cat: 'calculator',
	tag: 'Units and revenue needed to cover fixed costs.',
	input: BARE,
	keywords: ['break even calculator', 'break even point', 'contribution margin'],
	options: [
		{ id: 'fixed', label: 'Fixed costs (₹/month)', type: 'number', default: 100000, min: 0 },
		{ id: 'price', label: 'Selling price per unit (₹)', type: 'number', default: 500, min: 0.01 },
		{ id: 'variable', label: 'Variable cost per unit (₹)', type: 'number', default: 300, min: 0 }
	],
	related: ['profit-margin-calculator', 'roi-calculator', 'discount-calculator', 'compound-interest-calculator'],
	run: async ({ options }) => {
		const f = num(options.fixed, 'fixed costs');
		const p = num(options.price, 'price');
		const v = num(options.variable, 'variable cost');
		const cm = p - v;
		if (cm <= 0) throw new Error('Selling price must be higher than variable cost per unit.');
		const units = f / cm;
		return {
			text: `Contribution margin: ₹${fmt(p, 0)} − ₹${fmt(v, 0)} = ₹${fmt(cm, 0)}/unit\nBreak-even units: ₹${fmt(f, 0)} ÷ ₹${fmt(cm, 0)} = ${Math.ceil(units)} units/month\nBreak-even revenue: ₹${fmt(Math.ceil(units) * p, 0)}/month\n\nEvery unit beyond ${Math.ceil(units)} adds ₹${fmt(cm, 0)} profit. To make ₹${fmt(50000, 0)} profit: ${Math.ceil((f + 50000) / cm)} units.`,
			stats: [
				{ label: 'Break-even units', value: `${Math.ceil(units)} / month` },
				{ label: 'Break-even revenue', value: `₹${fmt(Math.ceil(units) * p, 0)}` },
				{ label: 'Per unit margin', value: `₹${fmt(cm, 0)}` },
				{ label: 'Margin %', value: `${((cm / p) * 100).toFixed(1)}%` }
			]
		};
	}
});

export const tipCalculator = q({
	slug: 'tip-calculator',
	name: 'Tip Calculator',
	cat: 'calculator',
	tag: 'Tip per person and total to pay — quick split with optional round-up.',
	input: BARE,
	keywords: ['tip calculator', 'gratuity calculator restaurant', 'split bill tip'],
	options: [
		{ id: 'bill', label: 'Bill amount (₹)', type: 'number', default: 1200, min: 0 },
		{ id: 'tip', label: 'Tip (%)', type: 'select', default: '10', options: [{ value: '0', label: '0%' }, { value: '5', label: '5%' }, { value: '10', label: '10%' }, { value: '15', label: '15%' }, { value: '20', label: '20%' }, { value: '25', label: '25%' }] },
		{ id: 'people', label: 'Split between', type: 'number', default: 4, min: 1, max: 100 }
	],
	related: ['bill-splitter', 'discount-calculator', 'percentage-calculator', 'gst-calculator'],
	run: async ({ options }) => {
		const b = num(options.bill, 'bill', 0);
		const t = num(options.tip, 'tip', 10) / 100;
		const people = Math.max(1, num(options.people, 'people', 1));
		const tip = b * t;
		const total = b + tip;
		return {
			text: `Bill ₹${fmt(b, 0)} + ${(t * 100).toFixed(0)}% tip ₹${fmt(tip, 0)} = ₹${fmt(total, 0)}\nPer person (${people}): ₹${fmt(total / people, 0)} (rounded up ₹${Math.ceil(total / people / 10) * 10})`,
			stats: [
				{ label: 'Tip', value: `₹${fmt(tip, 0)}` },
				{ label: 'Total', value: `₹${fmt(total, 0)}` },
				{ label: 'Per person', value: `₹${fmt(total / people, 0)}` },
				{ label: 'Tip %', value: `${(t * 100).toFixed(0)}%` }
			]
		};
	}
});

export const billSplitter = q({
	slug: 'bill-splitter',
	name: 'Bill Split Calculator (Uneven Shares)',
	cat: 'calculator',
	tag: 'Split a bill fairly when people ordered different amounts — like Settle Up.',
	input: { mode: 'text', label: 'One person per line: name, amount paid, share weight (default 1)', placeholder: 'Asha, 1200, 1\nRavi, 0, 1\nMeera, 300, 2' },
	keywords: ['bill splitter', 'split expenses', 'settle up calculator', 'who owes whom'],
	options: [{ id: 'tip', label: 'Tip / tax % added to total', type: 'number', default: 0, min: 0, max: 100, step: 0.5 }],
	related: ['tip-calculator', 'trip-budget-calculator', 'discount-calculator', 'percentage-calculator'],
	run: async ({ text, options }) => {
		const tip = num(options.tip, 'tip', 0) / 100;
		const people = text.split(/\n+/).map((l) => l.split(/[,\t]/).map((x) => x.trim())).filter((p) => p[0]).map((p) => ({ name: p[0], paid: Number(p[1]) || 0, weight: Math.max(0.01, Number(p[2]) || 1) }));
		if (people.length < 2) throw new Error('Add at least two people, e.g. "Asha, 1200, 1".');
		const total = people.reduce((s, p) => s + p.paid, 0) * (1 + tip);
		const wsum = people.reduce((s, p) => s + p.weight, 0);
		const bal = people.map((p) => ({ name: p.name, net: p.paid - (p.weight / wsum) * total, share: (p.weight / wsum) * total }));
		const debtors = bal.filter((b) => b.net < -0.01).sort((a, b) => a.net - b.net).map((d) => ({ ...d, owes: -d.net }));
		const creditors = bal.filter((b) => b.net > 0.01).sort((a, b) => b.net - a.net).map((c) => ({ ...c, due: c.net }));
		const transfers: string[] = [];
		let i = 0, j = 0;
		while (i < debtors.length && j < creditors.length) {
			const amt = Math.min(debtors[i].owes, creditors[j].due);
			transfers.push(`${debtors[i].name} → ${creditors[j].name}: ₹${fmt(amt, 0)}`);
			debtors[i].owes -= amt; creditors[j].due -= amt;
			if (debtors[i].owes < 0.01) i++;
			if (creditors[j].due < 0.01) j++;
		}
		return {
			text: `Total bill: ₹${fmt(total, 0)} across ${people.length} people (weights sum ${wsum})\n\nFair share:\n${bal.map((b) => `  ${b.name}: share ₹${fmt(b.share, 0)}, paid ₹${fmt(people.find((p) => p.name === b.name)!.paid, 0)} → ${b.net >= 0 ? `is owed ₹${fmt(b.net, 0)}` : `owes ₹${fmt(-b.net, 0)}`}`).join('\n')}\n\nWho pays whom:\n${transfers.length ? transfers.map((t) => '  ' + t).join('\n') : '  Everyone is settled.'}`,
			stats: [
				{ label: 'Total', value: `₹${fmt(total, 0)}` },
				{ label: 'People', value: `${people.length}` },
				{ label: 'Transfers needed', value: `${transfers.length}` },
				{ label: 'Tip/tax', value: `${(tip * 100).toFixed(1)}%` }
			]
		};
	}
});

export const averageCalculator = q({
	slug: 'average-calculator',
	name: 'Average / Mean / Median / Mode Calculator',
	cat: 'calculator',
	tag: 'Paste numbers and get mean, median, mode, range, variance and std-dev.',
	input: { mode: 'text', label: 'Numbers (comma, space or newline separated)', placeholder: '12, 15, 15, 18, 22, 25' },
	keywords: ['average calculator', 'mean median mode', 'standard deviation calculator'],
	related: ['percentage-calculator', 'cgpa-percentage-calculator', 'ratio-calculator', 'gpa-calculator'],
	run: async ({ text }) => {
		const nums = text.trim() ? text.trim().split(/[\s,;]+/).map(Number).filter((n) => Number.isFinite(n)) : [];
		if (!nums.length) throw new Error('Paste some numbers first, e.g. 12, 15, 18.');
		const n = nums.length;
		const sorted = [...nums].sort((a, b) => a - b);
		const sum = nums.reduce((s, x) => s + x, 0);
		const mean = sum / n;
		const median = n % 2 ? sorted[(n - 1) / 2] : (sorted[n / 2 - 1] + sorted[n / 2]) / 2;
		const counts = new Map<number, number>();
		for (const x of nums) counts.set(x, (counts.get(x) ?? 0) + 1);
		const maxC = Math.max(...counts.values());
		const modes = [...counts.entries()].filter(([, c]) => c === maxC).map(([v]) => v);
		const variance = nums.reduce((s, x) => s + (x - mean) ** 2, 0) / n;
		const sd = Math.sqrt(variance);
		return {
			text: `Count: ${n}\nSum: ${fmt(sum, 2)}\nMean: ${round(mean, 4)}\nMedian: ${round(median, 4)}\nMode: ${maxC > 1 ? modes.join(', ') : 'no repeats'}\nMin: ${sorted[0]} · Max: ${sorted[n - 1]} · Range: ${sorted[n - 1] - sorted[0]}\nVariance (population): ${round(variance, 4)}\nStd dev: ${round(sd, 4)}\nSample std dev (n−1): ${round(Math.sqrt(nums.reduce((s, x) => s + (x - mean) ** 2, 0) / Math.max(1, n - 1)), 4)}`,
			stats: [
				{ label: 'Mean', value: String(round(mean, 3)) },
				{ label: 'Median', value: String(round(median, 3)) },
				{ label: 'Mode', value: maxC > 1 ? modes.join(', ') : '—' },
				{ label: 'Std dev', value: String(round(sd, 3)) }
			]
		};
	}
});

export const ratioCalculator = q({
	slug: 'ratio-calculator',
	name: 'Ratio Calculator (Find the Missing Term)',
	cat: 'calculator',
	tag: 'Solve A:B = C:D for any missing value, or simplify any ratio.',
	input: BARE,
	keywords: ['ratio calculator', 'proportion calculator', 'solve ratio'],
	options: [
		{ id: 'a', label: 'A', type: 'number', default: 3 },
		{ id: 'b', label: 'B', type: 'number', default: 4 },
		{ id: 'c', label: 'C', type: 'number', default: 9 },
		{ id: 'd', label: 'D (leave 0 to solve for D)', type: 'number', default: 0 }
	],
	related: ['aspect-ratio', 'percentage-calculator', 'average-calculator', 'unit-converter'],
	run: async ({ options }) => {
		const a = num(options.a, 'A'), b = num(options.b, 'B'), c = num(options.c, 'C');
		let d = num(options.d, 'D', 0);
		const solved = d === 0 && b !== 0 && c !== 0;
		if (solved) d = (b * c) / a;
		const g = (x: number, y: number): number => (y ? g(y, x % y) : Math.abs(x));
		const div = g(g(a, b) || 1, 1);
		const ga = g(a, b);
		return {
			text: `${a} : ${b} = ${c} : ${d}${solved ? '  (solved for D = B×C÷A)' : ''}\nSimplified ${a}:${b} → ${round(a / ga, 2)} : ${round(b / ga, 2)}${solved ? `\nCross-check: ${a}×${d} = ${round(a * d, 3)} and ${b}×${c} = ${round(b * c, 3)}` : ''}`,
			stats: [
				{ label: 'D', value: String(round(d, 4)) },
				{ label: 'Ratio A:B', value: `${round(a / ga, 2)} : ${round(b / ga, 2)}` },
				{ label: 'A×D', value: String(round(a * d, 3)) },
				{ label: 'B×C', value: String(round(b * c, 3)) }
			]
		};
	}
});

export const gpaCalc = q({
	slug: 'gpa-calculator',
	name: 'GPA Calculator',
	cat: 'calculator',
	tag: 'Weighted GPA from course grades and credits (4.0 scale).',
	input: { mode: 'text', label: 'One course per line: grade, credits (A / A- / B+ / B / C … or points)', placeholder: 'A, 4\nB+, 3\nA-, 3\nB, 4' },
	keywords: ['gpa calculator', 'grade point average', 'college gpa'],
	related: ['cgpa-percentage-calculator', 'average-calculator', 'percentage-calculator', 'final-grade-calculator'],
	run: async ({ text }) => {
		const map: Record<string, number> = { 'A+': 4.0, A: 4.0, 'A-': 3.7, 'B+': 3.3, B: 3.0, 'B-': 2.7, 'C+': 2.3, C: 2.0, 'C-': 1.7, 'D+': 1.3, D: 1.0, F: 0 };
		const rows = text.split(/\n+/).map((l) => l.split(/[,\t]/).map((s) => s.trim())).filter((p) => p[0]).map((p) => {
			const pts = map[p[0].toUpperCase()] ?? Number(p[0]);
			return { grade: p[0], points: isFinite(pts) ? pts : 0, credits: Number(p[1]) || 3 };
		}).filter((r) => r.credits > 0);
		if (!rows.length) throw new Error('Add course lines like: A, 4');
		const credits = rows.reduce((s, r) => s + r.credits, 0);
		const gpa = rows.reduce((s, r) => s + r.points * r.credits, 0) / credits;
		return {
			text: `Courses: ${rows.length} · Credits: ${credits}\nWeighted GPA: ${gpa.toFixed(2)} / 4.00\n\n${rows.map((r) => `${r.grade} (${r.points} × ${r.credits})`).join('\n')}`,
			html: tableHtml(['Grade', 'Points', 'Credits', 'Quality points'], rows.map((r) => [r.grade, r.points, r.credits, round(r.points * r.credits, 1)])),
			stats: [
				{ label: 'GPA', value: `${gpa.toFixed(2)} / 4.0` },
				{ label: 'Credits', value: `${credits}` },
				{ label: 'Courses', value: `${rows.length}` },
				{ label: 'Quality points', value: `${round(gpa * credits, 1)}` }
			]
		};
	}
});

export const cgpaPercentage = q({
	slug: 'cgpa-percentage-calculator',
	name: 'CGPA to Percentage Converter',
	cat: 'calculator',
	tag: 'Convert CGPA to % with the CBSC 9.5 formula, AICTE or a custom multiplier.',
	input: BARE,
	keywords: ['cgpa to percentage', 'cgpa converter', 'percentage to cgpa'],
	options: [
		{ id: 'mode', label: 'Direction', type: 'select', default: 'cgpa', options: [{ value: 'cgpa', label: 'CGPA → Percentage' }, { value: 'pct', label: 'Percentage → CGPA' }] },
		{ id: 'cgpa', label: 'CGPA (out of 10)', type: 'number', default: 8.4, min: 0, max: 10, step: 0.01 },
		{ id: 'pct', label: 'Percentage (%)', type: 'number', default: 80, min: 0, max: 100, step: 0.1 },
		{ id: 'rule', label: 'University rule', type: 'select', default: 'cbse', options: [{ value: 'cbse', label: 'CBSE — CGPA × 9.5' }, { value: 'aicte', label: 'AICTE — (CGPA − 0.75) × 10' }, { value: 'ten', label: 'CGPA × 10' }, { value: 'vtuniv', label: 'VTU — (CGPA − 0.75) × 10' }, { value: 'custom', label: 'Custom multiplier' }] },
		{ id: 'custom', label: 'Custom multiplier', type: 'number', default: 9.5, min: 1, max: 12, step: 0.1 }
	],
	related: ['gpa-calculator', 'percentage-calculator', 'average-calculator', 'final-grade-calculator'],
	run: async ({ options }) => {
		const rule = String(options.rule);
		const g = num(options.cgpa, 'CGPA', 0);
		const pct = num(options.pct, 'percentage', 0);
		const mult = rule === 'custom' ? num(options.custom, 'multiplier', 9.5) : rule === 'cbse' ? 9.5 : rule === 'aicte' || rule === 'vtuniv' ? null : 10;
		const toPct = (c: number) => mult === null ? (c - 0.75) * 10 : c * mult;
		const toCgpa = (p: number) => mult === null ? p / 10 + 0.75 : p / mult;
		if (String(options.mode) === 'pct') {
			const c = toCgpa(pct);
			return {
				text: `${pct}% → CGPA ${c.toFixed(2)} (out of 10) using the ${rule} rule\nIndicative grade: ${c >= 9 ? 'A+/O' : c >= 8 ? 'A' : c >= 7 ? 'B+' : c >= 6 ? 'B' : c >= 5 ? 'C' : 'D'}`,
				stats: [
					{ label: 'CGPA', value: c.toFixed(2) },
					{ label: 'Percentage', value: `${pct}%` },
					{ label: 'Rule', value: rule.toUpperCase() },
					{ label: 'Grade', value: c >= 9 ? 'A+/O' : c >= 8 ? 'A' : c >= 7 ? 'B+' : c >= 6 ? 'B' : c >= 5 ? 'C' : 'D' }
				]
			};
		}
		const p = toPct(g);
		return {
			text: `CGPA ${g} → ${p.toFixed(2)}% using the ${rule.toUpperCase()} rule\nIndicative grade: ${g >= 9 ? 'A+/O' : g >= 8 ? 'A' : g >= 7 ? 'B+' : g >= 6 ? 'B' : g >= 5 ? 'C' : 'D'}\n\nFormulae: CBSE ×9.5 · AICTE/VTU (CGPA−0.75)×10 · others ×10 — check your university's official conversion chart for exact results.`,
			stats: [
				{ label: 'Percentage', value: `${p.toFixed(2)}%` },
				{ label: 'CGPA', value: String(g) },
				{ label: 'Rule', value: rule.toUpperCase() },
				{ label: 'Grade', value: g >= 9 ? 'A+/O' : g >= 8 ? 'A' : g >= 7 ? 'B+' : g >= 6 ? 'B' : g >= 5 ? 'C' : 'D' }
			]
		};
	}
});

export const finalGrade = q({
	slug: 'final-grade-calculator',
	name: 'Final Grade / Exam Score Calculator',
	cat: 'calculator',
	tag: 'What you need on the final to hit your target — and what counts already add up to.',
	input: { mode: 'text', label: 'One component per line: name, score %, weight %', placeholder: 'Quiz 1, 85, 10\nMidterm, 72, 30\nAssignments, 90, 20' },
	keywords: ['final grade calculator', 'exam score calculator', 'grade needed'],
	related: ['gpa-calculator', 'cgpa-percentage-calculator', 'average-calculator', 'percentage-calculator'],
	options: [{ id: 'target', label: 'Target overall %', type: 'number', default: 85, min: 0, max: 100, step: 0.5 }],
	run: async ({ text, options }) => {
		const target = num(options.target, 'target', 85);
		const rows = text.split(/\n+/).map((l) => l.split(/[,\t]/).map((s) => s.trim())).filter((p) => p.length >= 2).map((p) => ({ name: p[0] || 'Item', score: Number(p[1]) || 0, weight: Number(p[2]) || 0 }));
		if (!rows.length) throw new Error('Add lines like: Midterm, 72, 30');
		const weightDone = rows.reduce((s, r) => s + r.weight, 0);
		const earned = rows.reduce((s, r) => s + (r.score * r.weight) / 100, 0);
		const remain = Math.max(0, 100 - weightDone);
		const need = remain > 0 ? ((target - earned) / remain) * 100 : null;
		return {
			text: `Graded so far: ${earned.toFixed(2)}% of final grade from ${weightDone}% of weight\nCurrent average: ${weightDone ? ((earned / weightDone) * 100).toFixed(2) : '—'}%\nRemaining weight: ${remain}%\n\nTo reach ${target}% overall you need ${need === null ? '—' : need <= 0 ? 'anything — you already have it' : need > 100 ? `${need.toFixed(1)}% — not achievable with the remaining weight` : `${need.toFixed(1)}% on the remaining work`}.`,
			html: tableHtml(['Component', 'Score', 'Weight', 'Contribution'], rows.map((r) => [r.name, `${r.score}%`, `${r.weight}%`, round((r.score * r.weight) / 100, 2)])),
			stats: [
				{ label: 'Current total', value: `${earned.toFixed(2)} / 100` },
				{ label: 'Remaining weight', value: `${remain}%` },
				{ label: 'Needed on final', value: need === null ? '—' : need <= 0 ? '0%' : `${Math.max(0, need).toFixed(1)}%` },
				{ label: 'Target', value: `${target}%` }
			]
		};
	}
});

export const rentVsBuy = q({
	slug: 'rent-vs-buy-calculator',
	name: 'Rent vs Buy Calculator',
	cat: 'calculator',
	tag: 'Compare the monthly cost of renting with owning — with tax breaks and appreciation.',
	input: BARE,
	keywords: ['rent vs buy calculator', 'should i rent or buy', 'home buying calculator'],
	options: [
		{ id: 'price', label: 'Home price (₹)', type: 'number', default: 6000000, min: 100000 },
		{ id: 'down', label: 'Down payment (₹)', type: 'number', default: 1200000, min: 0 },
		{ id: 'rate', label: 'Home loan rate (%)', type: 'number', default: 8.5, min: 0, max: 20, step: 0.05 },
		{ id: 'years', label: 'Years you will stay', type: 'number', default: 10, min: 1, max: 40 },
		{ id: 'rent', label: 'Equivalent monthly rent (₹)', type: 'number', default: 22000, min: 0 },
		{ id: 'appreciation', label: 'Home appreciation (%/year)', type: 'number', default: 6, min: 0, max: 20, step: 0.5 },
		{ id: 'rentInc', label: 'Rent increase (%/year)', type: 'number', default: 5, min: 0, max: 30, step: 0.5 },
		{ id: 'invest', label: 'Return if you invest instead (%/year)', type: 'number', default: 11, min: 0, max: 30, step: 0.5 }
	],
	related: ['home-loan-emi-calculator', 'emi-calculator', 'inflation-calculator', 'loan-eligibility-calculator'],
	run: async ({ options }) => {
		const price = num(options.price, 'home price');
		const down = num(options.down, 'down payment', 0);
		const rate = num(options.rate, 'rate');
		const years = num(options.years, 'years', 10);
		const rent0 = num(options.rent, 'rent', 0);
		const appr = num(options.appreciation, 'appreciation', 6) / 100;
		const rentInc = num(options.rentInc, 'rent increase', 5) / 100;
		const investR = num(options.invest, 'investment return', 11) / 100;
		const loan = price - down;
		const r = rate / 100 / 12;
		const n = years * 12;
		const emi = r === 0 ? loan / n : (loan * r * Math.pow(1 + r, n)) / (Math.pow(1 + r, n) - 1);
		const ownershipCost = emi * n + down;
		const homeValue = price * Math.pow(1 + appr, years);
		const buyNet = ownershipCost - homeValue;
		let rent = rent0, rentPaid = 0, pot = down;
		for (let y = 0; y < years; y++) {
			for (let m = 0; m < 12; m++) { rentPaid += rent; pot *= 1 + investR / 12; }
			rent = rent * (1 + rentInc);
		}
		const rentNet = rentPaid - (pot - down);
		return {
			text: `Over ${years} years:\nBUY: EMI ₹${fmt(emi, 0)}/month → total outflow ₹${fmt(ownershipCost, 0)}; home worth ₹${fmt(homeValue, 0)} → net cost ₹${fmt(buyNet, 0)} (excl. maintenance/tax)\nRENT: start ₹${fmt(rent0, 0)}/month → rent paid ₹${fmt(rentPaid, 0)}; down payment invested grows to ₹${fmt(pot, 0)} → net cost ₹${fmt(rentNet, 0)}\n\n${buyNet < rentNet ? 'Buying' : 'Renting'} comes out ahead by ₹${fmt(Math.abs(rentNet - buyNet), 0)} over ${years} years.`,
			stats: [
				{ label: 'Buy net cost', value: `₹${fmt(buyNet, 0)}` },
				{ label: 'Rent net cost', value: `₹${fmt(rentNet, 0)}` },
				{ label: 'Advantage', value: buyNet < rentNet ? 'Buy' : 'Rent' },
				{ label: 'Monthly EMI', value: `₹${fmt(emi, 0)}` }
			]
		};
	}
});

export const ageInDays = q({
	slug: 'days-between-dates',
	name: 'Days Between Dates',
	cat: 'calculator',
	tag: 'Exact days, weeks, months and working days between any two dates.',
	input: BARE,
	keywords: ['days between dates', 'date difference calculator', 'how many days until'],
	options: [
		{ id: 'from', label: 'Start date', type: 'text', default: '2026-01-01', placeholder: 'YYYY-MM-DD' },
		{ id: 'to', label: 'End date', type: 'text', default: '2026-12-31', placeholder: 'YYYY-MM-DD' },
		{ id: 'includeEnd', label: 'Include end date', type: 'checkbox', default: false }
	],
	related: ['age-calculator', 'date-calculator', 'retirement-calculator', 'sleep-calculator'],
	run: async ({ options }) => {
		const a = new Date(String(options.from));
		const b = new Date(String(options.to));
		if (isNaN(a.getTime()) || isNaN(b.getTime())) throw new Error('Use dates like 2026-01-31 (YYYY-MM-DD).');
		const ms = b.getTime() - a.getTime();
		let days = Math.round(ms / 86400000) + (options.includeEnd ? 1 : 0);
		const sign = days < 0 ? -1 : 1;
		days = Math.abs(days);
		let work = 0;
		const start = new Date(Math.min(a.getTime(), b.getTime()));
		for (let i = 0; i < days; i++) { const dow = new Date(start.getTime() + i * 86400000).getDay(); if (dow !== 0 && dow !== 6) work++; }
		return {
			text: `${a.toDateString()} → ${b.toDateString()}\n\n${sign < 0 ? '−' : ''}${days} days\n${round(days / 7, 2)} weeks\n≈ ${round(days / 30.4375, 2)} months\n≈ ${round(days / 365.25, 2)} years\nWorking days (Mon–Fri): ${work}\nWeekend days: ${days - work}`,
			stats: [
				{ label: 'Days', value: `${sign < 0 ? '−' : ''}${days}` },
				{ label: 'Weeks', value: `${round(days / 7, 2)}` },
				{ label: 'Months', value: `${round(days / 30.4375, 2)}` },
				{ label: 'Working days', value: `${work}` }
			]
		};
	}
});

export const percentageChange = q({
	slug: 'percentage-increase-calculator',
	name: 'Percentage Increase / Decrease Calculator',
	cat: 'calculator',
	tag: 'Find the % change from an old value to a new value — increase or decrease.',
	input: BARE,
	keywords: ['percentage increase calculator', 'percent change', 'percentage decrease'],
	options: [
		{ id: 'old', label: 'Old / original value', type: 'number', default: 250 },
		{ id: 'new', label: 'New value', type: 'number', default: 300 }
	],
	related: ['percentage-calculator', 'discount-calculator', 'profit-margin-calculator', 'inflation-calculator'],
	run: async ({ options }) => {
		const o = num(options.old, 'old value');
		const n = num(options.new, 'new value');
		if (o === 0) throw new Error('Old value cannot be zero.');
		const ch = ((n - o) / Math.abs(o)) * 100;
		return {
			text: `${o} → ${n}: ${ch >= 0 ? '+' : ''}${ch.toFixed(2)}% ${ch >= 0 ? 'increase' : 'decrease'} (${ch >= 0 ? '+' : ''}${fmt(n - o, 2)})\nReverse check: going back from ${n} to ${o} is ${((o - n) / Math.abs(n) * 100).toFixed(2)}% — not the same percentage.`,
			stats: [
				{ label: 'Change', value: `${ch >= 0 ? '+' : ''}${ch.toFixed(2)}%` },
				{ label: 'Difference', value: `${n - o >= 0 ? '+' : ''}${fmt(n - o, 2)}` },
				{ label: 'Old', value: String(o) },
				{ label: 'New', value: String(n) }
			]
		};
	}
});

export const sleepCalculator = q({
	slug: 'sleep-calculator',
	name: 'Sleep Cycle Calculator',
	cat: 'calculator',
	tag: 'Best bedtimes (or wake-up times) based on 90-minute sleep cycles.',
	input: BARE,
	keywords: ['sleep calculator', 'what time to wake up', 'sleep cycle calculator'],
	options: [
		{ id: 'mode', label: 'I want to…', type: 'select', default: 'wake', options: [{ value: 'wake', label: 'Wake up at a set time (find bedtimes)' }, { value: 'sleep', label: 'Sleep now (find wake times)' }] },
		{ id: 'time', label: 'Wake-up time (HH:MM, 24h)', type: 'text', default: '06:30', placeholder: '06:30' },
		{ id: 'fall', label: 'Minutes to fall asleep', type: 'number', default: 15, min: 0, max: 60 }
	],
	related: ['age-calculator', 'date-calculator', 'days-between-dates', 'pomodoro-timer'],
	run: async ({ options }) => {
		const fall = num(options.fall, 'fall-asleep minutes', 15);
		const cycles = [6, 5, 4, 3];
		let lines: string[] = [];
		if (String(options.mode) === 'sleep') {
			const now = new Date();
			const base = now.getHours() * 60 + now.getMinutes() + fall;
			lines = cycles.map((c) => {
				const t = (base + c * 90) % 1440;
				return `${c} cycles (${(c * 1.5).toFixed(1)} h): wake at ${String(Math.floor(t / 60)).padStart(2, '0')}:${String(t % 60).padStart(2, '0')}`;
			});
			return { text: `If you fall asleep now (${fall} min):\n${lines.join('\n')}`, stats: [{ label: 'Now', value: `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}` }, { label: '4 cycles', value: lines[3].split('wake at ')[1] }, { label: '5 cycles', value: lines[1].split('wake at ')[1] }, { label: '6 cycles', value: lines[0].split('wake at ')[1] }] };
		}
		const m0 = String(options.time).match(/^(\d{1,2}):(\d{2})$/);
		if (!m0) throw new Error('Enter the wake-up time as HH:MM (24-hour), e.g. 06:30.');
		const wake = Number(m0[1]) * 60 + Number(m0[2]);
		lines = cycles.map((c) => {
			let t = wake - fall - c * 90;
			while (t < 0) t += 1440;
			return `${c} cycles (${(c * 1.5).toFixed(1)} h): go to bed at ${String(Math.floor(t / 60)).padStart(2, '0')}:${String(t % 60).padStart(2, '0')}`;
		});
		return {
			text: `To wake at ${String(options.time)} (allowing ${fall} min to fall asleep):\n${lines.join('\n')}\n\nMost adults need 5–6 cycles (7.5–9 hours).`,
			stats: [
				{ label: 'Wake at', value: String(options.time) },
				{ label: '6 cycles bedtime', value: lines[0].split('at ')[1] },
				{ label: '5 cycles bedtime', value: lines[1].split('at ')[1] },
				{ label: '4 cycles bedtime', value: lines[2].split('at ')[1] }
			]
		};
	}
});

export const pomodoro = q({
	slug: 'pomodoro-timer',
	name: 'Pomodoro Planner',
	cat: 'calculator',
	tag: 'Plan a focus session: task count, total time and finish clock for your tasks.',
	input: BARE,
	keywords: ['pomodoro calculator', 'focus session planner', 'deep work timer'],
	options: [
		{ id: 'tasks', label: 'Tasks / pomodoros', type: 'number', default: 4, min: 1, max: 30 },
		{ id: 'work', label: 'Work minutes per pomodoro', type: 'number', default: 25, min: 5, max: 90 },
		{ id: 'short', label: 'Short break (min)', type: 'number', default: 5, min: 1, max: 30 },
		{ id: 'long', label: 'Long break after 4 (min)', type: 'number', default: 15, min: 5, max: 60 },
		{ id: 'start', label: 'Start time (HH:MM)', type: 'text', default: '09:00', placeholder: '09:00' }
	],
	related: ['sleep-calculator', 'date-calculator', 'days-between-dates', 'word-count'],
	run: async ({ options }) => {
		const tasks = Math.round(num(options.tasks, 'tasks', 4));
		const work = num(options.work, 'work', 25);
		const short = num(options.short, 'short break', 5);
		const long = num(options.long, 'long break', 15);
		const m = String(options.start).match(/^(\d{1,2}):(\d{2})$/);
		let t = m ? Number(m[1]) * 60 + Number(m[2]) : 9 * 60;
		const fmtT = (x: number) => `${String(Math.floor((x % 1440) / 60)).padStart(2, '0')}:${String(x % 60).padStart(2, '0')}`;
		const lines: string[] = [];
		for (let i = 1; i <= tasks; i++) {
			lines.push(`${fmtT(t)}–${fmtT(t + work)}  Pomodoro ${i}`);
			t += work;
			if (i < tasks) {
				const brk = i % 4 === 0 ? long : short;
				lines.push(`${fmtT(t)}–${fmtT(t + brk)}  ${i % 4 === 0 ? 'Long' : 'Short'} break`);
				t += brk;
			}
		}
		const total = tasks * work + Math.floor((tasks - 1) / 4) * long + ((tasks - 1) % 4) * short;
		return {
			text: `${tasks} pomodoros × ${work} min · finish at ${fmtT(t)} (${Math.floor(total / 60)} h ${total % 60} m)\n\n${lines.join('\n')}`,
			stats: [
				{ label: 'Finish', value: fmtT(t) },
				{ label: 'Focus time', value: `${tasks * work} min` },
				{ label: 'Total', value: `${Math.floor(total / 60)}h ${total % 60}m` },
				{ label: 'Breaks', value: `${tasks - 1}` }
			]
		};
	}
});

export const mortgageAffordability = q({
	slug: 'affordability-calculator',
	name: 'How Much House Can I Afford?',
	cat: 'calculator',
	tag: 'Affordability from income, debts and the 28/36 rule.',
	input: BARE,
	keywords: ['how much house can i afford', 'affordability calculator', 'mortgage affordability'],
	options: [
		{ id: 'income', label: 'Gross monthly income (₹)', type: 'number', default: 150000, min: 0 },
		{ id: 'debts', label: 'Other monthly debts (₹)', type: 'number', default: 15000, min: 0 },
		{ id: 'down', label: 'Down payment available (₹)', type: 'number', default: 1500000, min: 0 },
		{ id: 'rate', label: 'Interest rate (%)', type: 'number', default: 8.5, min: 0, max: 20, step: 0.05 },
		{ id: 'years', label: 'Loan term (years)', type: 'number', default: 20, min: 1, max: 40 }
	],
	related: ['emi-calculator', 'loan-eligibility-calculator', 'rent-vs-buy-calculator', 'home-loan-emi-calculator'],
	run: async ({ options }) => {
		const inc = num(options.income, 'income');
		const debts = num(options.debts, 'debts', 0);
		const down = num(options.down, 'down payment', 0);
		const rate = num(options.rate, 'rate');
		const years = num(options.years, 'years', 20);
		const maxHousing28 = inc * 0.28;
		const maxHousing36 = Math.max(0, inc * 0.36 - debts);
		const maxEmi = Math.min(maxHousing28, maxHousing36);
		const r = rate / 100 / 12, n = years * 12;
		const loan = maxEmi * ((Math.pow(1 + r, n) - 1) / (r * Math.pow(1 + r, n)));
		const price = loan + down;
		return {
			text: `Income ₹${fmt(inc, 0)}/mo · debts ₹${fmt(debts, 0)}\n28% rule max housing payment: ₹${fmt(maxHousing28, 0)}\n36% rule (incl. debts): ₹${fmt(maxHousing36, 0)}\n→ Safe max EMI: ₹${fmt(maxEmi, 0)}\n\nAt ${rate}% for ${years} years: loan ₹${fmt(loan, 0)} + down payment ₹${fmt(down, 0)} = home budget ≈ ₹${fmt(price, 0)}`,
			stats: [
				{ label: 'Home budget', value: `₹${fmt(price, 0)}` },
				{ label: 'Max EMI', value: `₹${fmt(maxEmi, 0)}` },
				{ label: 'Loan', value: `₹${fmt(loan, 0)}` },
				{ label: 'Down payment', value: `₹${fmt(down, 0)}` }
			]
		};
	}
});

export const debtToIncome = q({
	slug: 'debt-to-income-ratio-calculator',
	name: 'Debt-to-Income Ratio Calculator',
	cat: 'calculator',
	tag: 'Your DTI ratio and what lenders think of it.',
	input: BARE,
	keywords: ['debt to income ratio', 'dti calculator', 'loan approval chances'],
	options: [
		{ id: 'income', label: 'Gross monthly income (₹)', type: 'number', default: 100000, min: 0 },
		{ id: 'debts', label: 'Total monthly debt payments (₹)', type: 'number', default: 35000, min: 0 }
	],
	related: ['loan-eligibility-calculator', 'credit-card-payoff-calculator', 'affordability-calculator', 'emi-calculator'],
	run: async ({ options }) => {
		const inc = num(options.income, 'income');
		const d = num(options.debts, 'debts', 0);
		if (inc <= 0) throw new Error('Income must be greater than zero.');
		const dti = (d / inc) * 100;
		const verdict = dti <= 20 ? 'Excellent — well within every lender\'s limit' : dti <= 36 ? 'Good — most lenders approve' : dti <= 43 ? 'Fair — borderline for many lenders' : dti <= 50 ? 'High — expect rejections or higher rates' : 'Very high — focus on paying down debt first';
		return {
			text: `DTI = ₹${fmt(d, 0)} ÷ ₹${fmt(inc, 0)} = ${dti.toFixed(1)}%\n\n${verdict}\n\nTo get under 36% DTI, debt payments must be ≤ ₹${fmt(inc * 0.36, 0)} (currently ₹${fmt(d, 0)}).`,
			stats: [
				{ label: 'DTI ratio', value: `${dti.toFixed(1)}%` },
				{ label: 'Verdict', value: dti <= 36 ? 'Healthy' : 'High' },
				{ label: 'Target debts', value: `≤ ₹${fmt(inc * 0.36, 0)}` },
				{ label: 'Monthly debt', value: `₹${fmt(d, 0)}` }
			]
		};
	}
});

export const splitWise = q({
	slug: 'group-expense-splitter',
	name: 'Group Expense Splitter (Multiple Bills)',
	cat: 'calculator',
	tag: 'Paste many group expenses and get the minimum set of who-owes-whom payments.',
	input: { mode: 'text', label: 'One expense per line: payer, amount, [people sharing]', placeholder: 'Asha, 1200\nRavi, 800, Asha Ravi Meera\nMeera, 400, Asha Meera' },
	keywords: ['split expenses group', 'settle up', 'who owes whom calculator'],
	related: ['bill-splitter', 'tip-calculator', 'trip-budget-calculator'],
	options: [{ id: 'members', label: 'All group members (space separated, optional)', type: 'text', default: '', placeholder: 'Asha Ravi Meera' }],
	run: async ({ text, options }) => {
		const lines = text.split(/\n+/).map((l) => l.split(/[|,]/).map((s) => s.trim())).filter((p) => p.length >= 2);
		if (!lines.length) throw new Error('Add expenses like: Asha, 1200 (or Asha, 1200, Asha Ravi Meera).');
		const members = new Set<string>(String(options.members || '').split(/\s+/).filter(Boolean));
		for (const [payer, , who] of lines) { members.add(payer); if (who) who.split(/\s+/).forEach((w: string) => w && members.add(w)); }
		const list = [...members];
		const paid = new Map<string, number>(list.map((m) => [m, 0]));
		for (const [payer, amt, who] of lines) {
			const a = Number(amt) || 0;
			paid.set(payer, (paid.get(payer) ?? 0) + a);
			const sharers = who ? who.split(/\s+/).filter(Boolean) : list;
			for (const s of sharers) paid.set(s, (paid.get(s) ?? 0) - a / sharers.length);
			for (const s of sharers) if (!members.has(s)) { members.add(s); if (!paid.has(s)) paid.set(s, -a / sharers.length); }
		}
		const debtors = [...paid.entries()].filter(([, v]) => v < -0.01).map(([name, v]) => ({ name, owes: -v })).sort((a, b) => b.owes - a.owes);
		const creditors = [...paid.entries()].filter(([, v]) => v > 0.01).map(([name, v]) => ({ name, due: v })).sort((a, b) => b.due - a.due);
		const transfers: string[] = [];
		let i = 0, j = 0;
		while (i < debtors.length && j < creditors.length) {
			const amt = Math.min(debtors[i].owes, creditors[j].due);
			transfers.push(`${debtors[i].name} pays ${creditors[j].name}: ₹${fmt(amt, 0)}`);
			debtors[i].owes -= amt; creditors[j].due -= amt;
			if (debtors[i].owes < 0.01) i++;
			if (creditors[j].due < 0.01) j++;
		}
		const total = lines.reduce((s, l) => s + (Number(l[1]) || 0), 0);
		return {
			text: `Group total: ₹${fmt(total, 0)} · ${lines.length} expenses · ${list.length} people\n\nNet balance:\n${[...paid.entries()].map(([n, v]) => `  ${n}: ${v >= 0 ? `is owed ₹${fmt(v, 0)}` : `owes ₹${fmt(-v, 0)}`}`).join('\n')}\n\nMinimum settlement (${transfers.length} payments):\n${transfers.length ? transfers.map((t) => '  ' + t).join('\n') : '  All settled.'}`,
			stats: [
				{ label: 'Total', value: `₹${fmt(total, 0)}` },
				{ label: 'People', value: `${list.length}` },
				{ label: 'Payments needed', value: `${transfers.length}` },
				{ label: 'Expenses', value: `${lines.length}` }
			]
		};
	}
});

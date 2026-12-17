import { q, BARE, num, fmt, round, tableHtml } from '../../quick';

/* ============================== TAX & SALARY (India FY 2025-26) ============================== */

/** New-regime slab tax for FY 2025-26 (AY 2026-27) with 87A rebate and marginal relief. */
function newRegimeTax(income: number) {
	const slabs: [number, number][] = [
		[400000, 0], [800000, 0.05], [1200000, 0.10], [1600000, 0.15], [2000000, 0.20], [2400000, 0.25], [Infinity, 0.30]
	];
	let tax = 0, prev = 0;
	const parts: { label: string; tax: number }[] = [];
	for (const [cap, rate] of slabs) {
		if (income > prev) {
			const amt = Math.min(income, cap) - prev;
			const t = amt * rate;
			tax += t;
			if (amt > 0) parts.push({ label: `${prev === 0 ? '0' : `₹${(prev / 100000).toFixed(1)}L`}–${cap === Infinity ? 'above' : `₹${(cap / 100000).toFixed(1)}L`} @ ${(rate * 100).toFixed(0)}%`, tax: t });
		}
		prev = cap;
		if (income <= cap) break;
	}
	// Rebate u/s 87A: up to ₹60,000 for income up to ₹12,00,000 (new regime)
	let rebate = 0;
	if (income <= 1200000) rebate = Math.min(tax, 60000);
	// Marginal relief just above ₹12L
	if (income > 1200000 && income < 1300000) {
		const excess = income - 1200000;
		if (tax > excess) rebate = tax - excess;
	}
	return { tax: Math.max(0, tax - rebate), gross: tax, rebate, parts };
}

function oldRegimeTax(income: number, age = 0) {
	const exempt = age >= 80 ? 500000 : age >= 60 ? 300000 : 250000;
	const slabs: [number, number][] = age >= 80
		? [[500000, 0], [1000000, 0.20], [Infinity, 0.30]]
		: age >= 60
			? [[300000, 0], [500000, 0.05], [1000000, 0.20], [Infinity, 0.30]]
			: [[250000, 0], [500000, 0.05], [1000000, 0.20], [Infinity, 0.30]];
	let tax = 0, prev = 0;
	for (const [cap, rate] of slabs) {
		if (income > prev) tax += (Math.min(income, cap) - prev) * rate;
		prev = cap;
		if (income <= cap) break;
	}
	const rebate = income <= 500000 ? Math.min(tax, 12500) : 0;
	return { tax: Math.max(0, tax - rebate), gross: tax, rebate, exempt };
}

const cess = (t: number) => t * 0.04;

export const incomeTaxCalculator = q({
	slug: 'income-tax-calculator',
	name: 'Income Tax Calculator (India, FY 2025-26)',
	cat: 'calculator',
	tag: 'Compare new vs old tax regime with slabs, 87A rebate, cess and take-home.',
	input: BARE,
	keywords: ['income tax calculator', 'new regime vs old regime', 'income tax india 2025-26', 'tax slab calculator'],
	options: [
		{ id: 'income', label: 'Gross annual income (₹)', type: 'number', default: 1200000, min: 0 },
		{ id: 'age', label: 'Age group (old regime exemption)', type: 'select', default: '0', options: [{ value: '0', label: 'Below 60' }, { value: '60', label: '60–79 (senior)' }, { value: '80', label: '80+ (super senior)' }] },
		{ id: 'ded80c', label: 'Old regime: 80C investments (₹, max 1.5L)', type: 'number', default: 150000, min: 0, max: 150000 },
		{ id: 'ded80d', label: 'Old regime: 80D health insurance (₹, max 25k)', type: 'number', default: 25000, min: 0, max: 100000 },
		{ id: 'hra', label: 'Old regime: HRA + other exemptions (₹)', type: 'number', default: 0, min: 0 },
		{ id: 'homeInterest', label: 'Old regime: home loan interest 24(b) (₹, max 2L)', type: 'number', default: 0, min: 0, max: 200000 }
	],
	related: ['take-home-salary-calculator', 'gst-calculator', 'tds-calculator', 'salary-hike-calculator'],
	run: async ({ options }) => {
		const income = num(options.income, 'gross income', 0);
		const age = num(options.age, 'age group', 0);
		// New regime: standard deduction ₹75,000 for salaried
		const newTaxable = Math.max(0, income - 75000);
		const n = newRegimeTax(newTaxable);
		const newTotal = n.tax + cess(n.tax);
		// Old regime: standard deduction ₹50,000 + chosen deductions
		const ded = 50000 + Math.min(150000, num(options.ded80c, '80C', 0)) + Math.min(100000, num(options.ded80d, '80D', 0)) + num(options.hra, 'HRA', 0) + Math.min(200000, num(options.homeInterest, 'home interest', 0));
		const oldTaxable = Math.max(0, income - ded);
		const o = oldRegimeTax(oldTaxable, age);
		const oldTotal = o.tax + cess(o.tax);
		const better = newTotal <= oldTotal ? 'New regime' : 'Old regime';
		const saved = Math.abs(oldTotal - newTotal);
		return {
			text: [
				`Gross income: ₹${fmt(income, 0)}`,
				'',
				`NEW REGIME (default)`,
				`  Standard deduction ₹75,000 → taxable ₹${fmt(newTaxable, 0)}`,
				`  Tax before rebate ₹${fmt(n.gross, 0)} − rebate ₹${fmt(n.rebate, 0)} = ₹${fmt(n.tax, 0)}`,
				`  + 4% cess ₹${fmt(cess(n.tax), 0)} → TOTAL ₹${fmt(newTotal, 0)}`,
				...n.parts.map((p) => `    ${p.label}: ₹${fmt(p.tax, 0)}`),
				'',
				`OLD REGIME`,
				`  Deductions ₹${fmt(ded, 0)} → taxable ₹${fmt(oldTaxable, 0)}`,
				`  Tax ₹${fmt(o.tax, 0)} (rebate ₹${fmt(o.rebate, 0)}) + 4% cess → TOTAL ₹${fmt(oldTotal, 0)}`,
				'',
				`${better} is better by ₹${fmt(saved, 0)}.`,
				`Take-home (new regime): ₹${fmt((income - newTotal) / 12, 0)}/month`
			].join('\n'),
			html: tableHtml(['Regime', 'Taxable income', 'Tax + cess', 'Effective rate'], [
				['New (FY 2025-26)', `₹${fmt(newTaxable, 0)}`, `₹${fmt(newTotal, 0)}`, `${income ? ((newTotal / income) * 100).toFixed(1) : 0}%`],
				['Old', `₹${fmt(oldTaxable, 0)}`, `₹${fmt(oldTotal, 0)}`, `${income ? ((oldTotal / income) * 100).toFixed(1) : 0}%`]
			]),
			stats: [
				{ label: 'New regime tax', value: `₹${fmt(newTotal, 0)}` },
				{ label: 'Old regime tax', value: `₹${fmt(oldTotal, 0)}` },
				{ label: 'Better option', value: `${better} (−₹${fmt(saved, 0)})` },
				{ label: 'Monthly take-home', value: `₹${fmt((income - Math.min(newTotal, oldTotal)) / 12, 0)}` }
			]
		};
	}
});

export const takeHomeSalary = q({
	slug: 'take-home-salary-calculator',
	name: 'Take-Home Salary (CTC → In-Hand) Calculator',
	cat: 'calculator',
	tag: 'Break a CTC into basic, HRA, PF, gratuity, tax and monthly in-hand.',
	input: BARE,
	keywords: ['take home salary calculator', 'ctc to in hand', 'salary slip calculator'],
	options: [
		{ id: 'ctc', label: 'Annual CTC (₹)', type: 'number', default: 1200000, min: 0 },
		{ id: 'basic', label: 'Basic as % of CTC', type: 'number', default: 40, min: 30, max: 60 },
		{ id: 'hra', label: 'HRA as % of basic', type: 'number', default: 50, min: 0, max: 60 },
		{ id: 'regime', label: 'Tax regime', type: 'select', default: 'new', options: [{ value: 'new', label: 'New regime' }, { value: 'old', label: 'Old regime' }] },
		{ id: 'ded', label: 'Old regime deductions 80C+80D (₹)', type: 'number', default: 150000, min: 0 },
		{ id: 'variable', label: 'Variable / bonus part of CTC (%)', type: 'number', default: 10, min: 0, max: 40 }
	],
	related: ['income-tax-calculator', 'salary-hike-calculator', 'in-hand-salary-comparison-calculator', 'gratuity-calculator'],
	run: async ({ options }) => {
		const ctc = num(options.ctc, 'CTC');
		const basicPct = num(options.basic, 'basic %', 40) / 100;
		const hraPct = num(options.hra, 'HRA %', 50) / 100;
		const regime = String(options.regime || 'new');
		const ded = num(options.ded, 'deductions', 0);
		const variablePct = num(options.variable, 'variable', 10) / 100;
		const variable = ctc * variablePct;
		const fixed = ctc - variable;
		const basic = fixed * basicPct;
		const hra = basic * hraPct;
		const pf = Math.min(basic, 180000) * 0.12 * 2; // employee + employer
		const gratuity = basic * 0.0481; // 4.81% of basic
		const grossFixed = fixed - pf / 2 - gratuity; // employer PF + gratuity carved out of fixed
		const taxable = regime === 'new' ? Math.max(0, grossFixed - 75000) : Math.max(0, grossFixed - 50000 - ded);
		const taxBefore = regime === 'new' ? newRegimeTax(taxable).tax : oldRegimeTax(taxable).tax;
		const tax = taxBefore + cess(taxBefore);
		const monthlyGross = grossFixed / 12;
		const monthlyPF = pf / 24;
		const monthlyTax = tax / 12;
		const inHand = monthlyGross - monthlyPF - monthlyTax;
		return {
			text: [
				`CTC ₹${fmt(ctc, 0)} = fixed ₹${fmt(fixed, 0)} + variable ${(variablePct * 100).toFixed(0)}% (₹${fmt(variable, 0)})`,
				`Basic: ₹${fmt(basic, 0)} · HRA: ₹${fmt(hra, 0)}`,
				`Employer PF contribution (inside CTC): ₹${fmt(pf / 2, 0)} · Gratuity: ₹${fmt(gratuity, 0)}`,
				`Gross salary: ₹${fmt(grossFixed, 0)}`,
				`Income tax (${regime} regime): ₹${fmt(tax, 0)} (taxable ₹${fmt(taxable, 0)})`,
				`Employee PF: ₹${fmt(pf / 2, 0)}`,
				'',
				`Monthly gross: ₹${fmt(monthlyGross, 0)}`,
				`Monthly deductions: PF ₹${fmt(monthlyPF, 0)} + TDS ₹${fmt(monthlyTax, 0)}`,
				`Estimated in-hand: ₹${fmt(inHand, 0)}/month (₹${fmt(inHand * 12, 0)}/year, excluding variable)`
			].join('\n'),
			stats: [
				{ label: 'In-hand / month', value: `₹${fmt(inHand, 0)}` },
				{ label: 'Annual in-hand', value: `₹${fmt(inHand * 12, 0)}` },
				{ label: 'Annual tax', value: `₹${fmt(tax, 0)}` },
				{ label: 'Variable / bonus', value: `₹${fmt(variable, 0)}` }
			]
		};
	}
});

export const inHandComparison = q({
	slug: 'in-hand-salary-comparison-calculator',
	name: 'In-Hand Salary Comparison Calculator',
	cat: 'calculator',
	tag: 'Compare two job offers by real monthly take-home, not just CTC.',
	input: BARE,
	keywords: ['compare salary offers', 'ctc comparison', 'job offer calculator'],
	options: [
		{ id: 'ctcA', label: 'Offer A — annual CTC (₹)', type: 'number', default: 1200000, min: 0 },
		{ id: 'ctcB', label: 'Offer B — annual CTC (₹)', type: 'number', default: 1400000, min: 0 },
		{ id: 'varA', label: 'Offer A variable %', type: 'number', default: 10, min: 0, max: 40 },
		{ id: 'varB', label: 'Offer B variable %', type: 'number', default: 20, min: 0, max: 40 },
		{ id: 'regime', label: 'Tax regime', type: 'select', default: 'new', options: [{ value: 'new', label: 'New' }, { value: 'old', label: 'Old' }] }
	],
	related: ['take-home-salary-calculator', 'income-tax-calculator', 'salary-hike-calculator', 'gratuity-calculator'],
	run: async ({ options }) => {
		const calc = (ctc: number, varPct: number) => {
			const fixed = ctc * (1 - varPct / 100);
			const basic = fixed * 0.4;
			const pf = Math.min(basic, 180000) * 0.12 * 2;
			const grat = basic * 0.0481;
			const gross = fixed - pf / 2 - grat;
			const taxable = String(options.regime) === 'old' ? Math.max(0, gross - 50000 - 150000) : Math.max(0, gross - 75000);
			const t0 = String(options.regime) === 'old' ? oldRegimeTax(taxable).tax : newRegimeTax(taxable).tax;
			const tax = t0 + cess(t0);
			return { fixed, inHand: (gross - pf / 2 / 12 * 12 / 12 - tax) / 12 - (pf / 24) };
		};
		const A = calc(num(options.ctcA, 'Offer A CTC'), num(options.varA, 'A variable', 0));
		const B = calc(num(options.ctcB, 'Offer B CTC'), num(options.varB, 'B variable', 0));
		const diff = B.inHand - A.inHand;
		return {
			text: `Offer A: CTC ₹${fmt(num(options.ctcA, 'A'), 0)} → in-hand ≈ ₹${fmt(A.inHand, 0)}/month\nOffer B: CTC ₹${fmt(num(options.ctcB, 'B'), 0)} → in-hand ≈ ₹${fmt(B.inHand, 0)}/month\n\n${diff >= 0 ? 'Offer B' : 'Offer A'} pays ${fmt(Math.abs(diff), 0)}/month more in hand (${fmt(Math.abs(diff) * 12, 0)}/year).`,
			stats: [
				{ label: 'Offer A in-hand', value: `₹${fmt(A.inHand, 0)}/mo` },
				{ label: 'Offer B in-hand', value: `₹${fmt(B.inHand, 0)}/mo` },
				{ label: 'Monthly difference', value: `${diff >= 0 ? '+' : '−'}₹${fmt(Math.abs(diff), 0)}` },
				{ label: 'Yearly difference', value: `${diff >= 0 ? '+' : '−'}₹${fmt(Math.abs(diff) * 12, 0)}` }
			]
		};
	}
});

export const salaryHike = q({
	slug: 'salary-hike-calculator',
	name: 'Salary Hike Calculator',
	cat: 'calculator',
	tag: 'New salary from a hike %, or the hike % between old and new salary.',
	input: BARE,
	keywords: ['salary hike calculator', 'appraisal percentage', 'increment calculator'],
	options: [
		{ id: 'current', label: 'Current annual salary (₹)', type: 'number', default: 800000, min: 0 },
		{ id: 'mode', label: 'What do you know?', type: 'select', default: 'pct', options: [{ value: 'pct', label: 'Hike percentage' }, { value: 'new', label: 'New salary offer' }] },
		{ id: 'hike', label: 'Hike (%)', type: 'number', default: 15, min: 0, max: 200, step: 0.5 },
		{ id: 'new', label: 'New annual salary (₹)', type: 'number', default: 950000, min: 0 }
	],
	related: ['take-home-salary-calculator', 'inflation-calculator', 'income-tax-calculator', 'in-hand-salary-comparison-calculator'],
	run: async ({ options }) => {
		const cur = num(options.current, 'current salary');
		if (String(options.mode) === 'new') {
			const nw = num(options.new, 'new salary');
			const pct = ((nw - cur) / (cur || 1)) * 100;
			return {
				text: `₹${fmt(cur, 0)} → ₹${fmt(nw, 0)}\n\nHike: ${pct.toFixed(2)}%\nIncrease: ₹${fmt(nw - cur, 0)}/year (₹${fmt((nw - cur) / 12, 0)}/month)`,
				stats: [
					{ label: 'Hike', value: `${pct.toFixed(2)}%` },
					{ label: 'New salary', value: `₹${fmt(nw, 0)}` },
					{ label: 'Increase / month', value: `₹${fmt((nw - cur) / 12, 0)}` },
					{ label: 'Increase / year', value: `₹${fmt(nw - cur, 0)}` }
				]
			};
		}
		const pct = num(options.hike, 'hike %', 0);
		const nw = cur * (1 + pct / 100);
		return {
			text: `₹${fmt(cur, 0)} + ${pct}% hike\n\nNew salary: ₹${fmt(nw, 0)}\nIncrease: ₹${fmt(nw - cur, 0)}/year · ₹${fmt((nw - cur) / 12, 0)}/month\nInflation check: at 6% inflation your real raise is ${(pct - 6).toFixed(1)}%.`,
			stats: [
				{ label: 'New salary', value: `₹${fmt(nw, 0)}` },
				{ label: 'Monthly increase', value: `₹${fmt((nw - cur) / 12, 0)}` },
				{ label: 'Hike', value: `${pct}%` },
				{ label: 'Real hike (6% infl.)', value: `${(pct - 6).toFixed(1)}%` }
			]
		};
	}
});

export const gratuityCalc = q({
	slug: 'gratuity-calculator',
	name: 'Gratuity Calculator (India)',
	cat: 'calculator',
	tag: 'Payment of Gratuity Act formula: 15/26 × last salary × years of service.',
	input: BARE,
	keywords: ['gratuity calculator', 'gratuity formula india', 'gratuity act'],
	options: [
		{ id: 'salary', label: 'Last drawn monthly salary — basic + DA (₹)', type: 'number', default: 50000, min: 0 },
		{ id: 'years', label: 'Years of service', type: 'number', default: 7, min: 0, max: 60, step: 0.5 },
		{ id: 'covered', label: 'Covered under Gratuity Act?', type: 'select', default: 'yes', options: [{ value: 'yes', label: 'Yes (15/26 formula)' }, { value: 'no', label: 'No (15/30 formula)' }] }
	],
	related: ['take-home-salary-calculator', 'notice-period-calculator', 'leave-encashment-calculator', 'income-tax-calculator'],
	run: async ({ options }) => {
		const sal = num(options.salary, 'salary');
		const yrs = num(options.years, 'years');
		// Round years to nearest integer if >6 months (Act rule)
		const full = Math.floor(yrs);
		const rounded = yrs - full >= 0.5 ? full + 1 : full;
		const factor = String(options.covered) === 'no' ? 15 / 30 : 15 / 26;
		const raw = sal * factor * rounded;
		const capped = Math.min(raw, 2000000);
		return {
			text: `Formula: 15/${String(options.covered) === 'no' ? '30' : '26'} × ₹${fmt(sal, 0)} × ${rounded} years\n= ₹${fmt(raw, 0)}\n${raw > 2000000 ? `Statutory cap applies → ₹${fmt(capped, 0)} (tax-exempt up to ₹20 lakh)` : 'Within the ₹20 lakh tax-exemption limit.'}\n\nNote: service is rounded to the nearest year (6+ months rounds up); ${yrs} years → ${rounded} counted.`,
			stats: [
				{ label: 'Gratuity', value: `₹${fmt(capped, 0)}` },
				{ label: 'Years counted', value: `${rounded}` },
				{ label: 'Formula', value: `15/${String(options.covered) === 'no' ? '30' : '26'} × salary × yrs` },
				{ label: 'Tax status', value: capped < 2000000 ? 'Exempt' : 'Above ₹20L cap' }
			]
		};
	}
});

export const noticePeriod = q({
	slug: 'notice-period-calculator',
	name: 'Notice Period Buyout Calculator',
	cat: 'calculator',
	tag: 'What it costs to buy out your notice period — or what you get for serving it.',
	input: BARE,
	keywords: ['notice period buyout', 'notice pay calculator', 'early release cost'],
	options: [
		{ id: 'salary', label: 'Monthly gross salary (₹)', type: 'number', default: 80000, min: 0 },
		{ id: 'total', label: 'Notice period (days)', type: 'number', default: 90, min: 0 },
		{ id: 'served', label: 'Days already served', type: 'number', default: 30, min: 0 },
		{ id: 'mode', label: 'Calendar', type: 'select', default: '30', options: [{ value: '30', label: '30-day month' }, { value: '26', label: 'Working days (26/month)' }] }
	],
	related: ['gratuity-calculator', 'leave-encashment-calculator', 'take-home-salary-calculator', 'salary-hike-calculator'],
	run: async ({ options }) => {
		const sal = num(options.salary, 'salary');
		const total = num(options.total, 'notice days');
		const served = num(options.served, 'served days', 0);
		const base = num(options.mode, 'calendar', 30);
		const left = Math.max(0, total - served);
		const perDay = sal / base;
		const buyout = left * perDay;
		const earned = served * perDay;
		return {
			text: `Notice: ${total} days · served ${served} → ${left} days remaining\nPer day: ₹${fmt(perDay, 0)} (${base}-day month)\n\nBuyout cost for ${left} days: ₹${fmt(buyout, 0)}\nEarned for ${served} days served: ₹${fmt(earned, 0)}\n${left === 0 ? 'Notice fully served — nothing to buy out.' : ''}`,
			stats: [
				{ label: 'Days remaining', value: `${left}` },
				{ label: 'Buyout cost', value: `₹${fmt(buyout, 0)}` },
				{ label: 'Per day', value: `₹${fmt(perDay, 0)}` },
				{ label: 'Earned so far', value: `₹${fmt(earned, 0)}` }
			]
		};
	}
});

export const leaveEncashment = q({
	slug: 'leave-encashment-calculator',
	name: 'Leave Encashment Calculator',
	cat: 'calculator',
	tag: 'Value of unused paid leave days at resignation or retirement.',
	input: BARE,
	keywords: ['leave encashment calculator', 'earned leave payout', 'leave cash value'],
	options: [
		{ id: 'salary', label: 'Monthly basic + DA (₹)', type: 'number', default: 50000, min: 0 },
		{ id: 'days', label: 'Unused leave days', type: 'number', default: 24, min: 0 },
		{ id: 'base', label: 'Days per month', type: 'select', default: '30', options: [{ value: '30', label: '30 days' }, { value: '26', label: '26 working days' }] }
	],
	related: ['gratuity-calculator', 'notice-period-calculator', 'take-home-salary-calculator', 'income-tax-calculator'],
	run: async ({ options }) => {
		const sal = num(options.salary, 'salary');
		const days = num(options.days, 'days', 0);
		const base = num(options.base, 'base', 30);
		const perDay = sal / base;
		const total = days * perDay;
		return {
			text: `${days} days × ₹${fmt(perDay, 0)}/day = ₹${fmt(total, 0)}\n(per-day = monthly basic ÷ ${base})\n\nNote: cash equivalent is taxable as salary; retirement encashment is exempt up to the ₹25 lakh lifetime limit for non-government employees (10 months' average salary, or leave-at-credit, whichever is lower).`,
			stats: [
				{ label: 'Encashment', value: `₹${fmt(total, 0)}` },
				{ label: 'Per day', value: `₹${fmt(perDay, 0)}` },
				{ label: 'Days', value: `${days}` },
				{ label: 'Base', value: `${base}/month` }
			]
		};
	}
});

export const gstCalculator = q({
	slug: 'gst-calculator',
	name: 'GST Calculator',
	cat: 'calculator',
	tag: 'Add or remove GST (5/12/18/28%) — get CGST, SGST and IGST splits.',
	input: BARE,
	keywords: ['gst calculator', 'gst inclusive', 'gst exclusive', 'cgst sgst'],
	options: [
		{ id: 'amount', label: 'Amount (₹)', type: 'number', default: 10000, min: 0 },
		{ id: 'rate', label: 'GST rate', type: 'select', default: '18', options: [{ value: '0.25', label: '0.25%' }, { value: '3', label: '3%' }, { value: '5', label: '5%' }, { value: '12', label: '12%' }, { value: '18', label: '18%' }, { value: '28', label: '28%' }] },
		{ id: 'mode', label: 'Amount is…', type: 'select', default: 'excl', options: [{ value: 'excl', label: 'Before GST (add GST)' }, { value: 'incl', label: 'Including GST (remove GST)' }] },
		{ id: 'inter', label: 'Supply type', type: 'select', default: 'intra', options: [{ value: 'intra', label: 'Intra-state (CGST + SGST)' }, { value: 'inter', label: 'Inter-state (IGST)' }] }
	],
	related: ['percentage-calculator', 'discount-calculator', 'income-tax-calculator', 'tds-calculator'],
	run: async ({ options }) => {
		const amt = num(options.amount, 'amount', 0);
		const rate = num(options.rate, 'rate', 18) / 100;
		const incl = String(options.mode) === 'incl';
		const base = incl ? amt / (1 + rate) : amt;
		const gst = incl ? amt - base : amt * rate;
		const total = base + gst;
		const intra = String(options.inter) !== 'inter';
		const split = intra ? `CGST @ ${(rate * 50).toFixed(2)}%: ₹${fmt(gst / 2, 0)} + SGST: ₹${fmt(gst / 2, 0)}` : `IGST @ ${(rate * 100).toFixed(2)}%: ₹${fmt(gst, 0)}`;
		return {
			text: `Taxable value: ₹${fmt(base, 0)}\nGST @ ${(rate * 100).toFixed(2)}%: ₹${fmt(gst, 0)}\nTotal invoice value: ₹${fmt(total, 0)}\n${split}`,
			stats: [
				{ label: incl ? 'Base (excl. GST)' : 'Total (incl. GST)', value: `₹${fmt(incl ? base : total, 0)}` },
				{ label: 'GST amount', value: `₹${fmt(gst, 0)}` },
				{ label: intra ? 'CGST + SGST' : 'IGST', value: `₹${fmt(intra ? gst / 2 : gst, 0)} each` },
				{ label: 'Rate', value: `${(rate * 100).toFixed(2)}%` }
			]
		};
	}
});

export const tdsCalculator = q({
	slug: 'tds-calculator',
	name: 'TDS Calculator',
	cat: 'calculator',
	tag: 'TDS to deduct under common sections — 194A, 194C, 194H, 194I, 194J, 194Q.',
	input: BARE,
	keywords: ['tds calculator', 'tds rate', '194j tds', '194c tds'],
	options: [
		{ id: 'amount', label: 'Payment amount (₹)', type: 'number', default: 100000, min: 0 },
		{ id: 'section', label: 'Section', type: 'select', default: '194J', options: [
			{ value: '194A', label: '194A — Interest other than securities (10%)' },
			{ value: '194C-ind', label: '194C — Contractor, individual/HUF (1%)' },
			{ value: '194C-oth', label: '194C — Contractor, company/firm (2%)' },
			{ value: '194H', label: '194H — Commission / brokerage (2%)' },
			{ value: '194I-rent', label: '194I — Rent of plant & machinery (2%)' },
			{ value: '194I-prop', label: '194I — Rent of land/building (10%)' },
			{ value: '194J-tech', label: '194J — Technical services (2%)' },
			{ value: '194J-prof', label: '194J — Professional services (10%)' },
			{ value: '194Q', label: '194Q — Purchase of goods (0.1%)' },
			{ value: '192A', label: '192A — Premature PF withdrawal (10%)' }
		] },
		{ id: 'pan', label: 'PAN available?', type: 'select', default: 'yes', options: [{ value: 'yes', label: 'Yes (normal rate)' }, { value: 'no', label: 'No (20% under 206AA)' }] }
	],
	related: ['gst-calculator', 'income-tax-calculator', 'salary-hike-calculator', 'advance-tax-calculator'],
	run: async ({ options }) => {
		const amt = num(options.amount, 'amount', 0);
		const rates: Record<string, number> = { '194A': 10, '194C-ind': 1, '194C-oth': 2, '194H': 2, '194I-rent': 2, '194I-prop': 10, '194J-tech': 2, '194J-prof': 10, '194Q': 0.1, '192A': 10 };
		const sec = String(options.section || '194J');
		let rate = rates[sec] ?? 10;
		let note = '';
		if (String(options.pan) === 'no' && sec !== '194Q') { rate = Math.max(rate, 20); note = ' No PAN → 20% under section 206AA (except 194Q where it is 5%).'; }
		if (String(options.pan) === 'no' && sec === '194Q') { rate = 5; note = ' No PAN → 5% under section 206AA for 194Q.'; }
		const tds = (amt * rate) / 100;
		return {
			text: `Payment ₹${fmt(amt, 0)} · section ${sec.split('-')[0]} @ ${rate}%\n\nTDS to deduct: ₹${fmt(tds, 0)}\nNet payable to payee: ₹${fmt(amt - tds, 0)}${note}`,
			stats: [
				{ label: 'TDS amount', value: `₹${fmt(tds, 0)}` },
				{ label: 'Rate applied', value: `${rate}%` },
				{ label: 'Net payable', value: `₹${fmt(amt - tds, 0)}` },
				{ label: 'Section', value: sec.split('-')[0] }
			]
		};
	}
});

export const advanceTax = q({
	slug: 'advance-tax-calculator',
	name: 'Advance Tax Installment Calculator',
	cat: 'calculator',
	tag: 'Split your estimated annual tax into the four advance-tax instalments.',
	input: BARE,
	keywords: ['advance tax calculator', 'advance tax instalments', 'quarterly tax payment'],
	options: [
		{ id: 'tax', label: 'Estimated total annual tax liability (₹)', type: 'number', default: 100000, min: 0 },
		{ id: 'tds', label: 'TDS already deducted (₹)', type: 'number', default: 20000, min: 0 }
	],
	related: ['income-tax-calculator', 'tds-calculator', 'gst-calculator', 'take-home-salary-calculator'],
	run: async ({ options }) => {
		const tax = num(options.tax, 'tax');
		const tds = num(options.tds, 'TDS', 0);
		const net = Math.max(0, tax - tds);
		const inst = [
			{ due: '15 Jun', pct: 15, cum: 15 },
			{ due: '15 Sep', pct: 30, cum: 45 },
			{ due: '15 Dec', pct: 30, cum: 75 },
			{ due: '15 Mar', pct: 25, cum: 100 }
		];
		const rows = inst.map((i) => ({ due: i.due, amount: Math.max(0, (net * i.cum) / 100 - (inst.filter((x) => x.cum < i.cum).reduce((s, x) => s + (net * x.pct) / 100, 0))) }));
		return {
			text: `Tax ₹${fmt(tax, 0)} − TDS ₹${fmt(tds, 0)} = ₹${fmt(net, 0)} payable in advance\n\n${rows.map((r, i) => `${inst[i].due}: ₹${fmt(r.amount, 0)}  (cumulative ${inst[i].cum}%)`).join('\n')}\n\nInterest u/s 234C applies if instalments are missed. No advance tax needed if net liability is under ₹10,000.`,
			html: tableHtml(['Due date', 'Instalment', 'Cumulative %'], rows.map((r, i) => [inst[i].due, `₹${fmt(r.amount, 0)}`, `${inst[i].cum}%`])),
			stats: [
				{ label: 'Net payable', value: `₹${fmt(net, 0)}` },
				{ label: '15 Jun', value: `₹${fmt(rows[0].amount, 0)}` },
				{ label: '15 Sep', value: `₹${fmt(rows[1].amount, 0)}` },
				{ label: '15 Dec / 15 Mar', value: `₹${fmt(rows[2].amount, 0)} / ₹${fmt(rows[3].amount, 0)}` }
			]
		};
	}
});

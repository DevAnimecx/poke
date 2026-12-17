import { q, BARE, num, fmt, round, tableHtml } from '../../quick';

/* ============================== INVESTING ============================== */

export const sipCalculator = q({
	slug: 'sip-calculator',
	name: 'SIP Calculator',
	cat: 'calculator',
	tag: 'Monthly SIP maturity with step-up — and the power of compounding you put in.',
	input: BARE,
	keywords: ['sip calculator', 'mutual fund sip', 'monthly investment calculator'],
	options: [
		{ id: 'monthly', label: 'Monthly investment (₹)', type: 'number', default: 10000, min: 100 },
		{ id: 'rate', label: 'Expected return (% per year)', type: 'number', default: 12, min: 0, max: 40, step: 0.5 },
		{ id: 'years', label: 'Duration (years)', type: 'number', default: 15, min: 1, max: 50 },
		{ id: 'stepup', label: 'Annual step-up (%)', type: 'number', default: 0, min: 0, max: 30, step: 1 }
	],
	related: ['lumpsum-calculator', 'swp-calculator', 'compound-interest-calculator', 'retirement-calculator'],
	run: async ({ options }) => {
		const monthly0 = num(options.monthly, 'monthly investment');
		const rate = num(options.rate, 'return', 12) / 100 / 12;
		const years = Math.round(num(options.years, 'duration'));
		const stepup = num(options.stepup, 'step-up', 0) / 100;
		let bal = 0, invested = 0, monthly = monthly0;
		const rows: { year: number; invested: number; value: number }[] = [];
		for (let y = 1; y <= years; y++) {
			for (let m = 0; m < 12; m++) { bal = (bal + monthly) * (1 + rate); invested += monthly; }
			rows.push({ year: y, invested, value: bal });
			monthly *= 1 + stepup;
		}
		const gain = bal - invested;
		return {
			text: `Monthly SIP ₹${fmt(monthly0, 0)} at ${round(rate * 1200, 2)}% for ${years} years${stepup ? ` with ${(stepup * 100).toFixed(0)}% annual step-up` : ''}\n\nTotal invested: ₹${fmt(invested, 0)}\nEstimated value: ₹${fmt(bal, 0)}\nWealth gained: ₹${fmt(gain, 0)} (${invested ? ((gain / invested) * 100).toFixed(0) : 0}%)\n\nYear  Invested       Value\n${rows.map((r) => `${String(r.year).padStart(4)}  ${fmt(r.invested, 0).padStart(12)}  ${fmt(r.value, 0).padStart(12)}`).join('\n')}`,
			html: tableHtml(['Year', 'Invested', 'Value'], rows.map((r) => [r.year, `₹${fmt(r.invested, 0)}`, `₹${fmt(r.value, 0)}`])),
			stats: [
				{ label: 'Invested', value: `₹${fmt(invested, 0)}` },
				{ label: 'Est. value', value: `₹${fmt(bal, 0)}` },
				{ label: 'Wealth gained', value: `₹${fmt(gain, 0)}` },
				{ label: 'Multiple', value: `${(bal / (invested || 1)).toFixed(2)}×` }
			]
		};
	}
});

export const lumpsumCalculator = q({
	slug: 'lumpsum-calculator',
	name: 'Lumpsum Investment Calculator',
	cat: 'calculator',
	tag: 'What a one-time investment grows to over time, with optional yearly additions.',
	input: BARE,
	keywords: ['lumpsum calculator', 'one time investment', 'future value calculator'],
	options: [
		{ id: 'amount', label: 'Initial investment (₹)', type: 'number', default: 100000, min: 100 },
		{ id: 'rate', label: 'Expected return (% per year)', type: 'number', default: 12, min: 0, max: 40, step: 0.5 },
		{ id: 'years', label: 'Years', type: 'number', default: 10, min: 1, max: 50 },
		{ id: 'annual', label: 'Extra invested each year (₹)', type: 'number', default: 0, min: 0 }
	],
	related: ['sip-calculator', 'compound-interest-calculator', 'cagr-calculator', 'inflation-calculator'],
	run: async ({ options }) => {
		const p = num(options.amount, 'initial investment');
		const r = num(options.rate, 'return', 12) / 100;
		const y = Math.round(num(options.years, 'years'));
		const add = num(options.annual, 'annual addition', 0);
		const rows: { year: number; value: number }[] = [];
		let v = p, invested = p;
		for (let i = 1; i <= y; i++) { v = v * (1 + r) + add; invested += add; rows.push({ year: i, value: v }); }
		return {
			text: `₹${fmt(p, 0)} at ${round(r * 100, 2)}% for ${y} years${add ? ` + ₹${fmt(add, 0)}/year` : ''}\n\nInvested: ₹${fmt(invested, 0)}\nEstimated value: ₹${fmt(v, 0)}\nGain: ₹${fmt(v - invested, 0)}\n\n${rows.map((x) => `Year ${String(x.year).padStart(2)}: ₹${fmt(x.value, 0)}`).join('\n')}`,
			stats: [
				{ label: 'Future value', value: `₹${fmt(v, 0)}` },
				{ label: 'Invested', value: `₹${fmt(invested, 0)}` },
				{ label: 'Gain', value: `₹${fmt(v - invested, 0)}` },
				{ label: 'Growth', value: `${(v / invested).toFixed(2)}×` }
			]
		};
	}
});

export const swpCalculator = q({
	slug: 'swp-calculator',
	name: 'SWP Calculator (Systematic Withdrawal Plan)',
	cat: 'calculator',
	tag: 'How long your corpus lasts when you withdraw a fixed amount every month.',
	input: BARE,
	keywords: ['swp calculator', 'systematic withdrawal plan', 'retirement withdrawal'],
	options: [
		{ id: 'corpus', label: 'Total corpus (₹)', type: 'number', default: 5000000, min: 1000 },
		{ id: 'withdraw', label: 'Monthly withdrawal (₹)', type: 'number', default: 25000, min: 100 },
		{ id: 'rate', label: 'Expected return (% per year)', type: 'number', default: 8, min: 0, max: 30, step: 0.5 }
	],
	related: ['sip-calculator', 'retirement-calculator', 'fire-calculator', 'inflation-calculator'],
	run: async ({ options }) => {
		let corpus = num(options.corpus, 'corpus');
		const w = num(options.withdraw, 'withdrawal');
		const r = num(options.rate, 'return', 8) / 100 / 12;
		let months = 0, withdrawn = 0;
		while (corpus > 0 && months < 1200) { corpus = corpus * (1 + r) - w; withdrawn += w; months++; if (corpus < 0) corpus = 0; }
		const years = Math.floor(months / 12), rem = months % 12;
		return {
			text: `Corpus ₹${fmt(num(options.corpus, 'corpus'), 0)} · withdraw ₹${fmt(w, 0)}/month · ${round(r * 1200, 2)}% return\n\nMoney lasts: ${years} years ${rem} months (${months} withdrawals)\nTotal withdrawn: ₹${fmt(withdrawn, 0)}\nFinal balance: ₹${fmt(corpus, 0)}${corpus === 0 && months < 1200 ? ' (corpus exhausted)' : ''}`,
			stats: [
				{ label: 'Lasts', value: `${years}y ${rem}m` },
				{ label: 'Total withdrawn', value: `₹${fmt(withdrawn, 0)}` },
				{ label: 'Withdrawals', value: `${months}` },
				{ label: 'End balance', value: `₹${fmt(corpus, 0)}` }
			]
		};
	}
});

export const compoundInterest = q({
	slug: 'compound-interest-calculator',
	name: 'Compound Interest Calculator',
	cat: 'calculator',
	tag: 'Principal, rate, years and compounding frequency — see the growth table.',
	input: BARE,
	keywords: ['compound interest calculator', 'compounding', 'interest calculator'],
	options: [
		{ id: 'principal', label: 'Principal (₹)', type: 'number', default: 100000, min: 0 },
		{ id: 'rate', label: 'Annual rate (%)', type: 'number', default: 8, min: 0, max: 100, step: 0.05 },
		{ id: 'years', label: 'Years', type: 'number', default: 10, min: 0, max: 60, step: 0.5 },
		{ id: 'freq', label: 'Compounding', type: 'select', default: '12', options: [
			{ value: '1', label: 'Yearly' }, { value: '2', label: 'Half-yearly' }, { value: '4', label: 'Quarterly' }, { value: '12', label: 'Monthly' }, { value: '365', label: 'Daily' }
		] }
	],
	related: ['simple-interest-calculator', 'sip-calculator', 'lumpsum-calculator', 'cagr-calculator'],
	run: async ({ options }) => {
		const p = num(options.principal, 'principal', 0);
		const r = num(options.rate, 'rate', 0) / 100;
		const t = num(options.years, 'years', 1);
		const n = num(options.freq, 'frequency', 12);
		const amount = p * Math.pow(1 + r / n, n * t);
		const simple = p * (1 + r * t);
		const rows = Array.from({ length: Math.min(10, Math.ceil(t)) }, (_, i) => {
			const yr = (i + 1) * Math.max(1, Math.round(t / Math.min(10, Math.ceil(t))));
			const a = p * Math.pow(1 + r / n, n * Math.min(yr, t));
			return [yr, `₹${fmt(a, 0)}`, `₹${fmt(a - p, 0)}`];
		});
		return {
			text: `P ₹${fmt(p, 0)} × (1 + ${round(r * 100, 2)}%/${n})^(${n}×${t})\n\nAmount: ₹${fmt(amount, 0)}\nInterest earned: ₹${fmt(amount - p, 0)}\nEffective annual rate: ${(((Math.pow(1 + r / n, n) - 1) * 100)).toFixed(3)}%\n\nFor comparison, simple interest would give ₹${fmt(simple, 0)} — compounding adds ₹${fmt(amount - simple, 0)}.`,
			html: tableHtml(['Year', 'Amount', 'Interest'], rows),
			stats: [
				{ label: 'Final amount', value: `₹${fmt(amount, 0)}` },
				{ label: 'Interest', value: `₹${fmt(amount - p, 0)}` },
				{ label: 'Effective APR', value: `${(((Math.pow(1 + r / n, n) - 1) * 100)).toFixed(2)}%` },
				{ label: 'Growth', value: `${(amount / (p || 1)).toFixed(2)}×` }
			]
		};
	}
});

export const simpleInterest = q({
	slug: 'simple-interest-calculator',
	name: 'Simple Interest Calculator',
	cat: 'calculator',
	tag: 'SI = P × R × T — total interest and amount due on a simple loan or deposit.',
	input: BARE,
	keywords: ['simple interest calculator', 'si calculator', 'interest on loan'],
	options: [
		{ id: 'principal', label: 'Principal (₹)', type: 'number', default: 100000, min: 0 },
		{ id: 'rate', label: 'Annual rate (%)', type: 'number', default: 8, min: 0, max: 100, step: 0.05 },
		{ id: 'years', label: 'Time (years)', type: 'number', default: 3, min: 0, max: 50, step: 0.25 }
	],
	related: ['compound-interest-calculator', 'emi-calculator', 'fd-calculator', 'rd-calculator'],
	run: async ({ options }) => {
		const p = num(options.principal, 'principal', 0);
		const r = num(options.rate, 'rate', 0) / 100;
		const t = num(options.years, 'time', 1);
		const si = p * r * t;
		return {
			text: `Simple interest = ${fmt(p, 0)} × ${round(r * 100, 2)}% × ${t} = ₹${fmt(si, 0)}\nTotal amount = ₹${fmt(p + si, 0)}\nPer year: ₹${fmt(p * r, 0)} · per month: ₹${fmt((p * r) / 12, 0)}`,
			stats: [
				{ label: 'Interest', value: `₹${fmt(si, 0)}` },
				{ label: 'Total amount', value: `₹${fmt(p + si, 0)}` },
				{ label: 'Per year', value: `₹${fmt(p * r, 0)}` },
				{ label: 'Per month', value: `₹${fmt((p * r) / 12, 0)}` }
			]
		};
	}
});

export const fdCalculator = q({
	slug: 'fd-calculator',
	name: 'FD Calculator (Fixed Deposit)',
	cat: 'calculator',
	tag: 'Fixed deposit maturity value with quarterly compounding and TDS note.',
	input: BARE,
	keywords: ['fd calculator', 'fixed deposit calculator', 'fd maturity amount'],
	options: [
		{ id: 'principal', label: 'Deposit amount (₹)', type: 'number', default: 100000, min: 100 },
		{ id: 'rate', label: 'Interest rate (%)', type: 'number', default: 7.25, min: 0, max: 20, step: 0.05 },
		{ id: 'years', label: 'Tenure (years)', type: 'number', default: 3, min: 0.25, max: 20, step: 0.25 },
		{ id: 'compound', label: 'Compounding', type: 'select', default: '4', options: [{ value: '4', label: 'Quarterly (most banks)' }, { value: '12', label: 'Monthly' }, { value: '2', label: 'Half-yearly' }, { value: '1', label: 'Yearly' }] },
		{ id: 'slab', label: 'Your income-tax slab (for TDS note)', type: 'select', default: '0', options: [{ value: '0', label: 'No TDS (form 15G/income below limit)' }, { value: '10', label: '10%' }, { value: '20', label: '20%' }, { value: '30', label: '30%' }] }
	],
	related: ['rd-calculator', 'ppf-calculator', 'compound-interest-calculator', 'nps-calculator'],
	run: async ({ options }) => {
		const p = num(options.principal, 'deposit');
		const r = num(options.rate, 'rate') / 100;
		const t = num(options.years, 'tenure');
		const n = num(options.compound, 'compounding', 4);
		const m = p * Math.pow(1 + r / n, n * t);
		const interest = m - p;
		const slab = num(options.slab, 'slab', 0) / 100;
		const tax = interest * slab;
		return {
			text: `Deposit ₹${fmt(p, 0)} at ${round(r * 100, 2)}% for ${t} years (${n === 4 ? 'quarterly' : n === 12 ? 'monthly' : n === 2 ? 'half-yearly' : 'yearly'} compounding)\n\nMaturity amount: ₹${fmt(m, 0)}\nInterest earned: ₹${fmt(interest, 0)}\n${slab ? `TDS/income tax @ ${(slab * 100).toFixed(0)}%: ₹${fmt(tax, 0)} → net interest ₹${fmt(interest - tax, 0)}` : 'No TDS assumed (income below taxable limit / 15G)'}`,
			stats: [
				{ label: 'Maturity', value: `₹${fmt(m, 0)}` },
				{ label: 'Interest', value: `₹${fmt(interest, 0)}` },
				{ label: 'Effective yield', value: `${((Math.pow(1 + r / n, n) - 1) * 100).toFixed(2)}%` },
				{ label: 'Tax on interest', value: slab ? `₹${fmt(tax, 0)}` : '—' }
			]
		};
	}
});

export const rdCalculator = q({
	slug: 'rd-calculator',
	name: 'RD Calculator (Recurring Deposit)',
	cat: 'calculator',
	tag: 'Monthly recurring deposit maturity with quarterly compounding.',
	input: BARE,
	keywords: ['rd calculator', 'recurring deposit calculator', 'rd maturity'],
	options: [
		{ id: 'monthly', label: 'Monthly deposit (₹)', type: 'number', default: 5000, min: 100 },
		{ id: 'rate', label: 'Interest rate (%)', type: 'number', default: 6.8, min: 0, max: 20, step: 0.05 },
		{ id: 'months', label: 'Tenure (months)', type: 'number', default: 36, min: 6, max: 120 }
	],
	related: ['fd-calculator', 'ppf-calculator', 'sip-calculator', 'compound-interest-calculator'],
	run: async ({ options }) => {
		const m = num(options.monthly, 'monthly deposit');
		const r = num(options.rate, 'rate') / 100;
		const months = Math.round(num(options.months, 'months'));
		// Standard RD formula with quarterly compounding
		const i = Math.pow(1 + r / 4, 4 / 12) - 1;
		const maturity = m * ((Math.pow(1 + i, months) - 1) / i) * (1 + i);
		const invested = m * months;
		return {
			text: `₹${fmt(m, 0)}/month for ${months} months at ${round(r * 100, 2)}%\n\nInvested: ₹${fmt(invested, 0)}\nMaturity: ₹${fmt(maturity, 0)}\nInterest: ₹${fmt(maturity - invested, 0)}`,
			stats: [
				{ label: 'Maturity', value: `₹${fmt(maturity, 0)}` },
				{ label: 'Invested', value: `₹${fmt(invested, 0)}` },
				{ label: 'Interest', value: `₹${fmt(maturity - invested, 0)}` },
				{ label: 'Monthly', value: `₹${fmt(m, 0)}` }
			]
		};
	}
});

export const ppfCalculator = q({
	slug: 'ppf-calculator',
	name: 'PPF Calculator',
	cat: 'calculator',
	tag: 'Public Provident Fund maturity — yearly balance for 15 years (extendable).',
	input: BARE,
	keywords: ['ppf calculator', 'public provident fund', 'ppf maturity'],
	options: [
		{ id: 'annual', label: 'Yearly deposit (₹, max ₹1.5 lakh)', type: 'number', default: 150000, min: 500, max: 150000 },
		{ id: 'rate', label: 'Interest rate (%)', type: 'number', default: 7.1, min: 1, max: 15, step: 0.05 },
		{ id: 'years', label: 'Years (min 15)', type: 'number', default: 15, min: 15, max: 50 }
	],
	related: ['nps-calculator', 'fd-calculator', 'rd-calculator', 'income-tax-calculator'],
	run: async ({ options }) => {
		const a = Math.min(150000, num(options.annual, 'annual deposit'));
		const r = num(options.rate, 'rate') / 100;
		const y = Math.round(num(options.years, 'years'));
		const rows: { year: number; bal: number }[] = [];
		let bal = 0, invested = 0;
		for (let i = 1; i <= y; i++) { bal = (bal + a) * (1 + r); invested += a; rows.push({ year: i, bal }); }
		return {
			text: `₹${fmt(a, 0)}/year at ${round(r * 100, 2)}% for ${y} years\n\nInvested: ₹${fmt(invested, 0)}\nMaturity: ₹${fmt(bal, 0)}\nTax-free interest: ₹${fmt(bal - invested, 0)}\n\n${rows.filter((x) => x.year % 5 === 0 || x.year === y).map((x) => `Year ${String(x.year).padStart(2)}: ₹${fmt(x.bal, 0)}`).join('\n')}`,
			stats: [
				{ label: 'Maturity (tax-free)', value: `₹${fmt(bal, 0)}` },
				{ label: 'Invested', value: `₹${fmt(invested, 0)}` },
				{ label: 'Interest', value: `₹${fmt(bal - invested, 0)}` },
				{ label: 'Tenure', value: `${y} years` }
			]
		};
	}
});

export const npsCalculator = q({
	slug: 'nps-calculator',
	name: 'NPS Calculator (National Pension System)',
	cat: 'calculator',
	tag: 'Pension corpus at 60, lump sum, annuity and monthly pension estimate.',
	input: BARE,
	keywords: ['nps calculator', 'national pension system', 'nps pension'],
	options: [
		{ id: 'monthly', label: 'Monthly contribution (₹)', type: 'number', default: 10000, min: 500 },
		{ id: 'age', label: 'Your age now', type: 'number', default: 30, min: 18, max: 59 },
		{ id: 'rate', label: 'Expected return (% per year)', type: 'number', default: 10, min: 1, max: 20, step: 0.5 },
		{ id: 'annuity', label: 'Annuity % at retirement', type: 'number', default: 40, min: 40, max: 100, step: 5 },
		{ id: 'annuityRate', label: 'Annuity return (% per year)', type: 'number', default: 6, min: 1, max: 12, step: 0.25 }
	],
	related: ['ppf-calculator', 'retirement-calculator', 'sip-calculator', 'fire-calculator'],
	run: async ({ options }) => {
		const m = num(options.monthly, 'contribution');
		const age = num(options.age, 'age');
		const r = num(options.rate, 'return', 10) / 100 / 12;
		const annPct = num(options.annuity, 'annuity', 40) / 100;
		const annRate = num(options.annuityRate, 'annuity rate', 6) / 100;
		const years = Math.max(1, 60 - age);
		const n = years * 12;
		const corpus = m * ((Math.pow(1 + r, n) - 1) / r) * (1 + r);
		const invested = m * n;
		const annuityCorpus = corpus * annPct;
		const lump = corpus - annuityCorpus;
		const pension = (annuityCorpus * annRate) / 12;
		return {
			text: `₹${fmt(m, 0)}/month for ${years} years (age ${age}→60) at ${round(r * 1200, 2)}%\n\nInvested: ₹${fmt(invested, 0)}\nCorpus at 60: ₹${fmt(corpus, 0)}\nLump sum (tax-free, ${((1 - annPct) * 100).toFixed(0)}%): ₹${fmt(lump, 0)}\nAnnuity purchase (${(annPct * 100).toFixed(0)}%): ₹${fmt(annuityCorpus, 0)}\nEstimated monthly pension: ₹${fmt(pension, 0)}`,
			stats: [
				{ label: 'Corpus at 60', value: `₹${fmt(corpus, 0)}` },
				{ label: 'Lump sum', value: `₹${fmt(lump, 0)}` },
				{ label: 'Monthly pension', value: `₹${fmt(pension, 0)}` },
				{ label: 'Invested', value: `₹${fmt(invested, 0)}` }
			]
		};
	}
});

export const retirementCalc = q({
	slug: 'retirement-calculator',
	name: 'Retirement Corpus Calculator',
	cat: 'calculator',
	tag: 'How much you need to retire — and the monthly SIP to get there.',
	input: BARE,
	keywords: ['retirement calculator', 'retirement corpus', 'how much to retire'],
	options: [
		{ id: 'age', label: 'Current age', type: 'number', default: 30, min: 15, max: 75 },
		{ id: 'retire', label: 'Retirement age', type: 'number', default: 60, min: 30, max: 90 },
		{ id: 'expenses', label: 'Monthly expenses today (₹)', type: 'number', default: 50000, min: 1 },
		{ id: 'inflation', label: 'Inflation (% per year)', type: 'number', default: 6, min: 0, max: 15, step: 0.5 },
		{ id: 'return', label: 'Return before retirement (% per year)', type: 'number', default: 11, min: 1, max: 25, step: 0.5 },
		{ id: 'post', label: 'Return after retirement (% per year)', type: 'number', default: 7, min: 1, max: 20, step: 0.5 },
		{ id: 'life', label: 'Life expectancy (age)', type: 'number', default: 85, min: 60, max: 110 },
		{ id: 'current', label: 'Savings you already have (₹)', type: 'number', default: 0, min: 0 }
	],
	related: ['fire-calculator', 'swp-calculator', 'sip-calculator', 'inflation-calculator'],
	run: async ({ options }) => {
		const age = num(options.age, 'age');
		const retAge = num(options.retire, 'retirement age');
		const exp = num(options.expenses, 'expenses');
		const infl = num(options.inflation, 'inflation', 6) / 100;
		const rPre = num(options.return, 'return', 11) / 100;
		const rPost = num(options.post, 'post-return', 7) / 100;
		const life = num(options.life, 'life expectancy', 85);
		const current = num(options.current, 'savings', 0);
		const yrsToRet = Math.max(1, retAge - age);
		const yrsRetired = Math.max(1, life - retAge);
		const monthlyAtRet = exp * Math.pow(1 + infl, yrsToRet);
		const annualAtRet = monthlyAtRet * 12;
		// Real-return based withdrawal over retirement years
		const realPost = (1 + rPost) / (1 + infl) - 1;
		const corpus = realPost === 0 ? annualAtRet * yrsRetired : annualAtRet * ((1 - Math.pow(1 + realPost, -yrsRetired)) / realPost);
		const grownCurrent = current * Math.pow(1 + rPre, yrsToRet);
		const need = Math.max(0, corpus - grownCurrent);
		const rM = rPre / 12, nM = yrsToRet * 12;
		const sip = need > 0 ? (need * rM) / (((Math.pow(1 + rM, nM) - 1)) * (1 + rM)) : 0;
		return {
			text: `Retire at ${retAge} (in ${yrsToRet} years), live to ${life}\nMonthly expenses today ₹${fmt(exp, 0)} → ₹${fmt(monthlyAtRet, 0)} at retirement (at ${(infl * 100).toFixed(1)}% inflation)\n\nCorpus needed at ${retAge}: ₹${fmt(corpus, 0)}\nExisting savings grow to: ₹${fmt(grownCurrent, 0)}\nShortfall: ₹${fmt(need, 0)}\nMonthly SIP needed at ${(rPre * 100).toFixed(0)}% return: ₹${fmt(sip, 0)}\n\n4% rule cross-check: ₹${fmt(annualAtRet * 25, 0)}`,
			stats: [
				{ label: 'Corpus needed', value: `₹${fmt(corpus, 0)}` },
				{ label: 'Monthly SIP', value: `₹${fmt(sip, 0)}` },
				{ label: 'Expenses at retirement', value: `₹${fmt(monthlyAtRet, 0)}/mo` },
				{ label: 'Years to retire', value: `${yrsToRet}` }
			]
		};
	}
});

export const fireCalc = q({
	slug: 'fire-calculator',
	name: 'FIRE Calculator (Financial Independence)',
	cat: 'calculator',
	tag: 'Your FI number, years to financial independence and lean/Fat FIRE targets.',
	input: BARE,
	keywords: ['fire calculator', 'financial independence', 'fi number', 'retire early calculator'],
	options: [
		{ id: 'expenses', label: 'Monthly expenses (₹)', type: 'number', default: 50000, min: 1 },
		{ id: 'savings', label: 'Current investments (₹)', type: 'number', default: 500000, min: 0 },
		{ id: 'monthly', label: 'Monthly investment (₹)', type: 'number', default: 30000, min: 0 },
		{ id: 'rate', label: 'Expected return (% per year)', type: 'number', default: 11, min: 1, max: 25, step: 0.5 },
		{ id: 'swr', label: 'Safe withdrawal rate (%)', type: 'number', default: 4, min: 2, max: 8, step: 0.25 }
	],
	related: ['retirement-calculator', 'swp-calculator', 'sip-calculator', 'inflation-calculator'],
	run: async ({ options }) => {
		const exp = num(options.expenses, 'expenses') * 12;
		const swr = num(options.swr, 'SWR', 4) / 100;
		const fi = exp / swr;
		let bal = num(options.savings, 'savings', 0);
		const monthly = num(options.monthly, 'monthly investment', 0);
		const r = num(options.rate, 'return', 11) / 100 / 12;
		let months = 0;
		while (bal < fi && months < 1200) { bal = bal * (1 + r) + monthly; months++; }
		return {
			text: `Annual expenses: ₹${fmt(exp, 0)}\nFIRE number at ${(swr * 100).toFixed(2)}% withdrawal rate: ₹${fmt(fi, 0)}\nLean FIRE (70%): ₹${fmt(fi * 0.7, 0)} · Fat FIRE (150%): ₹${fmt(fi * 1.5, 0)} · Coast FIRE (2/3): ₹${fmt(fi * 0.66, 0)}\n\nAt ₹${fmt(monthly, 0)}/month at ${(r * 1200).toFixed(1)}%: reaches FI in ${Math.floor(months / 12)} years ${months % 12} months (${months < 1200 ? 'projected' : 'not reached in 100 years'})`,
			stats: [
				{ label: 'FIRE number', value: `₹${fmt(fi, 0)}` },
				{ label: 'Years to FI', value: months < 1200 ? `${Math.floor(months / 12)}y ${months % 12}m` : '100+ yrs' },
				{ label: 'Lean FIRE', value: `₹${fmt(fi * 0.7, 0)}` },
				{ label: 'Fat FIRE', value: `₹${fmt(fi * 1.5, 0)}` }
			]
		};
	}
});

export const cagr = q({
	slug: 'cagr-calculator',
	name: 'CAGR Calculator',
	cat: 'calculator',
	tag: 'Compound annual growth rate from a start value, end value and years.',
	input: BARE,
	keywords: ['cagr calculator', 'compound annual growth rate', 'annualized return'],
	options: [
		{ id: 'start', label: 'Starting value (₹)', type: 'number', default: 100000, min: 0 },
		{ id: 'end', label: 'Ending value (₹)', type: 'number', default: 250000, min: 0 },
		{ id: 'years', label: 'Years', type: 'number', default: 5, min: 0.1, step: 0.1 }
	],
	related: ['roi-calculator', 'compound-interest-calculator', 'lumpsum-calculator', 'inflation-calculator'],
	run: async ({ options }) => {
		const s = num(options.start, 'starting value');
		const e = num(options.end, 'ending value');
		const y = num(options.years, 'years');
		if (s <= 0) throw new Error('Starting value must be greater than zero.');
		const c = (Math.pow(e / s, 1 / y) - 1) * 100;
		return {
			text: `₹${fmt(s, 0)} → ₹${fmt(e, 0)} in ${y} years\nCAGR = (${fmt(e, 0)}/${fmt(s, 0)})^(1/${y}) − 1 = ${c.toFixed(2)}%\nTotal growth: ${(((e / s) - 1) * 100).toFixed(1)}% · absolute gain ₹${fmt(e - s, 0)}`,
			stats: [
				{ label: 'CAGR', value: `${c.toFixed(2)}%` },
				{ label: 'Absolute return', value: `${(((e / s) - 1) * 100).toFixed(1)}%` },
				{ label: 'Gain', value: `₹${fmt(e - s, 0)}` },
				{ label: 'Multiple', value: `${(e / s).toFixed(2)}×` }
			]
		};
	}
});

export const roiCalc = q({
	slug: 'roi-calculator',
	name: 'ROI Calculator',
	cat: 'calculator',
	tag: 'Return on investment from cost and gain — plus annualised return.',
	input: BARE,
	keywords: ['roi calculator', 'return on investment', 'roi formula'],
	options: [
		{ id: 'cost', label: 'Total investment / cost (₹)', type: 'number', default: 100000, min: 0 },
		{ id: 'gain', label: 'Final value / return (₹)', type: 'number', default: 150000, min: 0 },
		{ id: 'years', label: 'Holding period (years)', type: 'number', default: 3, min: 0.1, step: 0.1 }
	],
	related: ['cagr-calculator', 'profit-margin-calculator', 'break-even-calculator', 'compound-interest-calculator'],
	run: async ({ options }) => {
		const c = num(options.cost, 'cost');
		const g = num(options.gain, 'final value');
		const y = num(options.years, 'years', 1);
		if (c <= 0) throw new Error('Cost must be greater than zero.');
		const roi = ((g - c) / c) * 100;
		const ann = (Math.pow(g / c, 1 / y) - 1) * 100;
		return {
			text: `Cost ₹${fmt(c, 0)} → Final value ₹${fmt(g, 0)}\n\nROI: ${roi.toFixed(2)}%  (net ${g >= c ? 'profit' : 'loss'} ₹${fmt(Math.abs(g - c), 0)})\nAnnualised ROI: ${ann.toFixed(2)}% per year over ${y} year${y === 1 ? '' : 's'}`,
			stats: [
				{ label: 'ROI', value: `${roi.toFixed(2)}%` },
				{ label: 'Net gain', value: `${g >= c ? '+' : '−'}₹${fmt(Math.abs(g - c), 0)}` },
				{ label: 'Annualised', value: `${ann.toFixed(2)}%` },
				{ label: 'Multiple', value: `${(g / c).toFixed(2)}×` }
			]
		};
	}
});

export const inflationCalc = q({
	slug: 'inflation-calculator',
	name: 'Inflation Calculator',
	cat: 'calculator',
	tag: 'What today\'s money will be worth in the future — and what it buys at a given inflation.',
	input: BARE,
	keywords: ['inflation calculator', 'value of money in future', 'purchasing power'],
	options: [
		{ id: 'amount', label: 'Amount today (₹)', type: 'number', default: 100000, min: 0 },
		{ id: 'rate', label: 'Average inflation (% per year)', type: 'number', default: 6, min: 0, max: 30, step: 0.25 },
		{ id: 'years', label: 'Years from now', type: 'number', default: 10, min: 0, max: 80 }
	],
	related: ['retirement-calculator', 'cagr-calculator', 'lumpsum-calculator', 'compound-interest-calculator'],
	run: async ({ options }) => {
		const a = num(options.amount, 'amount', 0);
		const r = num(options.rate, 'inflation', 6) / 100;
		const y = num(options.years, 'years', 10);
		const futureCost = a * Math.pow(1 + r, y);
		const worth = a / Math.pow(1 + r, y);
		return {
			text: `₹${fmt(a, 0)} at ${round(r * 100, 2)}% inflation for ${y} years\n\nSame basket of goods will cost: ₹${fmt(futureCost, 0)} (₹${fmt(futureCost - a, 0)} more)\nToday's ₹${fmt(a, 0)} will buy only ₹${fmt(worth, 0)} worth of today's goods in ${y} years.\nPurchasing power lost: ${((1 - worth / a) * 100).toFixed(1)}%`,
			stats: [
				{ label: 'Future cost', value: `₹${fmt(futureCost, 0)}` },
				{ label: `Value of ₹${fmt(a, 0)} in ${y}y`, value: `₹${fmt(worth, 0)}` },
				{ label: 'Purchasing power lost', value: `${((1 - worth / a) * 100).toFixed(1)}%` },
				{ label: 'Inflation', value: `${round(r * 100, 2)}%/yr` }
			]
		};
	}
});

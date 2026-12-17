import { q, BARE, num, fmt, round, tableHtml } from '../../quick';

/* ---------------- shared finance math ---------------- */

function monthly(r: number, months: number, principal: number): number {
	if (r === 0) return principal / months;
	const f = Math.pow(1 + r, months);
	return (principal * r * f) / (f - 1);
}

function schedule(principal: number, annualPct: number, months: number, extra = 0) {
	const r = annualPct / 100 / 12;
	const emi = monthly(r, months, principal);
	let bal = principal;
	const rows: { year: number; interest: number; principal: number; balance: number }[] = [];
	let totalInterest = 0;
	let year = 1, yi = 0, yp = 0, m = 0;
	while (bal > 0.5 && m < months * 3) {
		m++;
		const int = bal * r;
		let prin = emi + extra - int;
		if (prin <= 0) break;
		if (prin > bal) prin = bal;
		bal -= prin;
		totalInterest += int;
		yi += int; yp += prin;
		if (m % 12 === 0 || bal <= 0.5) {
			rows.push({ year, interest: yi, principal: yp, balance: bal });
			year++; yi = 0; yp = 0;
		}
	}
	return { emi, totalInterest, totalPayment: principal + totalInterest, months: m, rows };
}

/* ============================== LOANS ============================== */

export const emiCalculator = q({
	slug: 'emi-calculator',
	name: 'EMI Calculator',
	cat: 'calculator',
	tag: 'Monthly EMI for home, car or personal loans — with total interest and yearly schedule.',
	input: BARE,
	keywords: ['emi calculator', 'loan emi', 'home loan emi', 'car loan emi'],
	options: [
		{ id: 'amount', label: 'Loan amount (₹)', type: 'number', default: 1000000, min: 1000 },
		{ id: 'rate', label: 'Annual interest rate (%)', type: 'number', default: 9, min: 0, max: 40, step: 0.05 },
		{ id: 'years', label: 'Tenure (years)', type: 'number', default: 10, min: 0.25, max: 40, step: 0.5 },
		{ id: 'extra', label: 'Extra monthly prepayment (₹)', type: 'number', default: 0, min: 0 }
	],
	related: ['home-loan-emi-calculator', 'car-loan-emi-calculator', 'loan-prepayment-calculator', 'sip-calculator'],
	run: async ({ options }) => {
		const P = num(options.amount, 'loan amount');
		const rate = num(options.rate, 'interest rate', 0);
		const years = num(options.years, 'tenure');
		const extra = num(options.extra, 'extra payment', 0);
		if (P <= 0 || years <= 0) throw new Error('Loan amount and tenure must be positive.');
		const months = Math.round(years * 12);
		const s = schedule(P, rate, months, extra);
		return {
			text: [
				`Loan amount:    ₹${fmt(P, 0)}`,
				`Interest rate:  ${rate}% p.a.`,
				`Tenure:         ${months} months (${years} years)`,
				`Monthly EMI:    ₹${fmt(s.emi, 0)}${extra ? `  +  ₹${fmt(extra, 0)} extra = ₹${fmt(s.emi + extra, 0)}/month` : ''}`,
				`Total interest: ₹${fmt(s.totalInterest, 0)}`,
				`Total payment:  ₹${fmt(s.totalPayment, 0)}`,
				extra ? `Loan closes in ${s.months} months (${(s.months / 12).toFixed(1)} years) with prepayment` : '',
				'',
				'Year  Interest paid   Principal paid   Balance',
				...s.rows.map((r) => `${String(r.year).padStart(4)}  ${fmt(r.interest, 0).padStart(13)}  ${fmt(r.principal, 0).padStart(14)}  ${fmt(r.balance, 0).padStart(9)}`)
			].filter(Boolean).join('\n'),
			html: tableHtml(['Year', 'Interest', 'Principal', 'Balance'], s.rows.map((r) => [r.year, `₹${fmt(r.interest, 0)}`, `₹${fmt(r.principal, 0)}`, `₹${fmt(r.balance, 0)}`])),
			stats: [
				{ label: 'Monthly EMI', value: `₹${fmt(s.emi, 0)}` },
				{ label: 'Total interest', value: `₹${fmt(s.totalInterest, 0)}` },
				{ label: 'Total payment', value: `₹${fmt(s.totalPayment, 0)}` },
				{ label: 'Interest share', value: `${((s.totalInterest / P) * 100).toFixed(1)}% of principal` }
			]
		};
	}
});

export const homeLoanEmi = q({
	slug: 'home-loan-emi-calculator',
	name: 'Home Loan EMI Calculator',
	cat: 'calculator',
	tag: 'Plan your home loan EMI, total interest and how much a 0.25% rate cut saves.',
	input: BARE,
	keywords: ['home loan emi', 'housing loan calculator', 'mortgage calculator india'],
	options: [
		{ id: 'price', label: 'Property price (₹)', type: 'number', default: 6000000, min: 100000 },
		{ id: 'down', label: 'Down payment (₹)', type: 'number', default: 1200000, min: 0 },
		{ id: 'rate', label: 'Interest rate (%)', type: 'number', default: 8.5, min: 1, max: 25, step: 0.05 },
		{ id: 'years', label: 'Tenure (years)', type: 'number', default: 20, min: 1, max: 40 }
	],
	related: ['emi-calculator', 'loan-eligibility-calculator', 'loan-prepayment-calculator', 'rent-vs-buy-calculator'],
	run: async ({ options }) => {
		const price = num(options.price, 'property price');
		const down = num(options.down, 'down payment', 0);
		const rate = num(options.rate, 'interest rate');
		const years = num(options.years, 'tenure');
		const P = price - down;
		if (P <= 0) throw new Error('Down payment must be smaller than the property price.');
		const months = Math.round(years * 12);
		const s = schedule(P, rate, months);
		const s2 = schedule(P, Math.max(0, rate - 0.25), months);
		return {
			text: `Property price: ₹${fmt(price, 0)}\nDown payment:   ₹${fmt(down, 0)} (${((down / price) * 100).toFixed(1)}%)\nLoan amount:    ₹${fmt(P, 0)}\n\nEMI at ${rate}%:  ₹${fmt(s.emi, 0)} / month for ${months} months\nTotal interest: ₹${fmt(s.totalInterest, 0)}\nTotal payment:  ₹${fmt(s.totalPayment, 0)}\n\nIf the rate were ${round(Math.max(0, rate - 0.25), 2)}% (−0.25%): EMI ₹${fmt(s2.emi, 0)} — saves ₹${fmt(s.emi - s2.emi, 0)}/month, ₹${fmt(s.totalInterest - s2.totalInterest, 0)} over the loan.`,
			stats: [
				{ label: 'Loan amount', value: `₹${fmt(P, 0)}` },
				{ label: 'Monthly EMI', value: `₹${fmt(s.emi, 0)}` },
				{ label: 'Total interest', value: `₹${fmt(s.totalInterest, 0)}` },
				{ label: 'Total cost', value: `₹${fmt(s.totalPayment + down, 0)} incl. down payment` }
			]
		};
	}
});

export const carLoanEmi = q({
	slug: 'car-loan-emi-calculator',
	name: 'Car Loan EMI Calculator',
	cat: 'calculator',
	tag: 'Work out your car or bike loan EMI, down payment and total interest.',
	input: BARE,
	keywords: ['car loan emi', 'auto loan calculator', 'bike loan emi'],
	options: [
		{ id: 'price', label: 'On-road price (₹)', type: 'number', default: 1000000, min: 10000 },
		{ id: 'down', label: 'Down payment (₹)', type: 'number', default: 150000, min: 0 },
		{ id: 'rate', label: 'Interest rate (%)', type: 'number', default: 9.5, min: 0, max: 30, step: 0.05 },
		{ id: 'years', label: 'Tenure (years)', type: 'number', default: 5, min: 0.5, max: 10, step: 0.5 }
	],
	related: ['emi-calculator', 'loan-eligibility-calculator', 'car-lease-vs-buy-calculator', 'home-loan-emi-calculator'],
	run: async ({ options }) => {
		const price = num(options.price, 'price');
		const down = num(options.down, 'down payment', 0);
		const rate = num(options.rate, 'interest rate');
		const years = num(options.years, 'tenure');
		const P = price - down;
		if (P <= 0) throw new Error('Down payment must be smaller than the on-road price.');
		const s = schedule(P, rate, Math.round(years * 12));
		return {
			text: `On-road price: ₹${fmt(price, 0)}\nDown payment:  ₹${fmt(down, 0)} (${((down / price) * 100).toFixed(1)}%)\nLoan: ₹${fmt(P, 0)} @ ${rate}% for ${years} years\n\nEMI: ₹${fmt(s.emi, 0)} / month\nTotal interest: ₹${fmt(s.totalInterest, 0)}\nTotal outgo: ₹${fmt(s.totalPayment + down, 0)}`,
			stats: [
				{ label: 'Monthly EMI', value: `₹${fmt(s.emi, 0)}` },
				{ label: 'Total interest', value: `₹${fmt(s.totalInterest, 0)}` },
				{ label: 'Total outgo', value: `₹${fmt(s.totalPayment + down, 0)}` },
				{ label: 'Loan amount', value: `₹${fmt(P, 0)}` }
			]
		};
	}
});

export const personalLoanEmi = q({
	slug: 'personal-loan-emi-calculator',
	name: 'Personal Loan EMI Calculator',
	cat: 'calculator',
	tag: 'See the real cost of a personal loan — EMI, interest and APR-driven total.',
	input: BARE,
	keywords: ['personal loan emi', 'personal loan calculator', 'loan emi calculator'],
	options: [
		{ id: 'amount', label: 'Loan amount (₹)', type: 'number', default: 300000, min: 1000 },
		{ id: 'rate', label: 'Interest rate (%)', type: 'number', default: 12.5, min: 0, max: 45, step: 0.05 },
		{ id: 'months', label: 'Tenure (months)', type: 'number', default: 36, min: 1, max: 120 },
		{ id: 'fee', label: 'Processing fee (%)', type: 'number', default: 2, min: 0, max: 10, step: 0.01 }
	],
	related: ['emi-calculator', 'loan-eligibility-calculator', 'debt-payoff-calculator', 'credit-card-payoff-calculator'],
	run: async ({ options }) => {
		const P = num(options.amount, 'loan amount');
		const rate = num(options.rate, 'rate');
		const m = num(options.months, 'tenure');
		const fee = num(options.fee, 'fee', 0) / 100;
		const s = schedule(P, rate, m);
		const netProceeds = P * (1 - fee);
		const totalCost = s.totalPayment - netProceeds;
		const apr = (totalCost / netProceeds) * (12 / m) * 100;
		return {
			text: `Loan amount: ₹${fmt(P, 0)}\nRate: ${rate}% for ${m} months · processing fee ${(fee * 100).toFixed(2)}% (₹${fmt(P * fee, 0)})\n\nEMI: ₹${fmt(s.emi, 0)}/month\nTotal interest: ₹${fmt(s.totalInterest, 0)}\nYou receive: ₹${fmt(netProceeds, 0)} after fee\nTotal cost of borrowing: ₹${fmt(totalCost, 0)} (effective ~${apr.toFixed(1)}% APR)`,
			stats: [
				{ label: 'Monthly EMI', value: `₹${fmt(s.emi, 0)}` },
				{ label: 'Total interest', value: `₹${fmt(s.totalInterest, 0)}` },
				{ label: 'You receive', value: `₹${fmt(netProceeds, 0)}` },
				{ label: 'Effective cost', value: `₹${fmt(totalCost, 0)}` }
			]
		};
	}
});

export const loanPrepayment = q({
	slug: 'loan-prepayment-calculator',
	name: 'Loan Prepayment Calculator',
	cat: 'calculator',
	tag: 'How much time and interest a lump-sum or extra monthly payment saves you.',
	input: BARE,
	keywords: ['loan prepayment calculator', 'part payment calculator', 'prepay home loan'],
	options: [
		{ id: 'amount', label: 'Outstanding loan (₹)', type: 'number', default: 1500000, min: 1000 },
		{ id: 'rate', label: 'Interest rate (%)', type: 'number', default: 8.5, min: 0, max: 40, step: 0.05 },
		{ id: 'yearsLeft', label: 'Years remaining', type: 'number', default: 15, min: 0.5, max: 40, step: 0.5 },
		{ id: 'lump', label: 'One-time prepayment (₹)', type: 'number', default: 200000, min: 0 },
		{ id: 'extra', label: 'Extra monthly payment (₹)', type: 'number', default: 5000, min: 0 }
	],
	related: ['emi-calculator', 'home-loan-emi-calculator', 'loan-eligibility-calculator', 'debt-payoff-calculator'],
	run: async ({ options }) => {
		const P = num(options.amount, 'outstanding loan');
		const rate = num(options.rate, 'rate');
		const years = num(options.yearsLeft, 'years remaining', 15);
		const lump = num(options.lump, 'lump sum', 0);
		const extra = num(options.extra, 'extra monthly', 0);
		const months = Math.round(years * 12);
		const base = schedule(P, rate, months);
		const afterLump = Math.max(0, P - lump);
		const opt = schedule(afterLump, rate, months, extra);
		const monthsSaved = months - opt.months;
		const interestSaved = base.totalInterest - opt.totalInterest;
		return {
			text: `Original: EMI ₹${fmt(base.emi, 0)} · ${months} months · interest ₹${fmt(base.totalInterest, 0)}\nAfter prepaying ₹${fmt(lump, 0)} + ₹${fmt(extra, 0)}/month extra (keeping the same EMI):\n  Loan closes in ${opt.months} months (${(opt.months / 12).toFixed(1)} yrs)\n  Interest paid: ₹${fmt(opt.totalInterest, 0)}\n\nYou save ₹${fmt(interestSaved, 0)} in interest and ${Math.max(0, monthsSaved)} months (${(Math.max(0, monthsSaved) / 12).toFixed(1)} years).`,
			stats: [
				{ label: 'Interest saved', value: `₹${fmt(interestSaved, 0)}` },
				{ label: 'Time saved', value: `${Math.max(0, monthsSaved)} months` },
				{ label: 'New payoff', value: `${opt.months} months` },
				{ label: 'Base interest', value: `₹${fmt(base.totalInterest, 0)}` }
			]
		};
	}
});

export const loanEligibility = q({
	slug: 'loan-eligibility-calculator',
	name: 'Loan Eligibility Calculator',
	cat: 'calculator',
	tag: 'Estimate how much loan a lender will approve from your monthly income and FOIR.',
	input: BARE,
	keywords: ['loan eligibility calculator', 'how much loan can i get', 'foir calculator'],
	options: [
		{ id: 'income', label: 'Net monthly income (₹)', type: 'number', default: 100000, min: 1000 },
		{ id: 'obligations', label: 'Existing EMIs (₹/month)', type: 'number', default: 10000, min: 0 },
		{ id: 'rate', label: 'Expected interest rate (%)', type: 'number', default: 9, min: 0.5, max: 30, step: 0.05 },
		{ id: 'years', label: 'Tenure (years)', type: 'number', default: 20, min: 1, max: 40 },
		{ id: 'foir', label: 'FOIR — share of income lenders allow for EMIs', type: 'select', default: '50', options: [
			{ value: '40', label: '40% (conservative)' }, { value: '50', label: '50% (typical)' }, { value: '60', label: '60% (aggressive)' }
		] }
	],
	related: ['emi-calculator', 'home-loan-emi-calculator', 'personal-loan-emi-calculator', 'debt-to-income-ratio-calculator'],
	run: async ({ options }) => {
		const inc = num(options.income, 'income');
		const ob = num(options.obligations, 'existing EMIs', 0);
		const rate = num(options.rate, 'rate');
		const years = num(options.years, 'tenure');
		const foir = num(options.foir, 'FOIR', 50) / 100;
		const maxEmi = Math.max(0, inc * foir - ob);
		const r = rate / 100 / 12;
		const n = years * 12;
		const eligible = maxEmi * ((Math.pow(1 + r, n) - 1) / (r * Math.pow(1 + r, n)));
		return {
			text: `Income: ₹${fmt(inc, 0)}/month · Existing EMIs: ₹${fmt(ob, 0)}\nMax EMI at ${(foir * 100).toFixed(0)}% FOIR: ₹${fmt(maxEmi, 0)}\n\nEstimated eligible loan: ₹${fmt(eligible, 0)} at ${rate}% for ${years} years\n(EMI ₹${fmt(maxEmi, 0)}/month)`,
			stats: [
				{ label: 'Eligible loan', value: `₹${fmt(eligible, 0)}` },
				{ label: 'Max EMI', value: `₹${fmt(maxEmi, 0)}` },
				{ label: 'Rate & tenure', value: `${rate}% · ${years} yrs` },
				{ label: 'FOIR', value: `${(foir * 100).toFixed(0)}%` }
			]
		};
	}
});

export const creditCardPayoff = q({
	slug: 'credit-card-payoff-calculator',
	name: 'Credit Card Payoff Calculator',
	cat: 'calculator',
	tag: 'See how long a credit card balance takes to clear and what interest it costs.',
	input: BARE,
	keywords: ['credit card payoff', 'credit card interest calculator', 'debt payoff'],
	options: [
		{ id: 'balance', label: 'Card balance (₹)', type: 'number', default: 100000, min: 100 },
		{ id: 'rate', label: 'Annual interest rate (APR %)', type: 'number', default: 42, min: 0, max: 60, step: 0.5 },
		{ id: 'payment', label: 'Monthly payment (₹)', type: 'number', default: 5000, min: 100 }
	],
	related: ['credit-card-interest-calculator', 'debt-payoff-calculator', 'minimum-due-calculator', 'emi-calculator'],
	run: async ({ options }) => {
		const bal0 = num(options.balance, 'balance');
		const rate = num(options.rate, 'APR');
		const pay = num(options.payment, 'monthly payment');
		const r = rate / 100 / 12;
		if (pay <= bal0 * r) throw new Error(`Your payment (₹${fmt(pay, 0)}) doesn't even cover the monthly interest (₹${fmt(bal0 * r, 0)}). Increase it to make progress.`);
		let bal = bal0, months = 0, interest = 0;
		while (bal > 0.5 && months < 1200) { const i = bal * r; bal = bal + i - pay; interest += i; months++; if (bal < 0) bal = 0; }
		return {
			text: `Balance: ₹${fmt(bal0, 0)} at ${rate}% APR · Payment ₹${fmt(pay, 0)}/month\n\nTime to clear: ${months} months (${(months / 12).toFixed(1)} years)\nTotal interest: ₹${fmt(interest, 0)}\nTotal paid: ₹${fmt(bal0 + interest, 0)}\n\nTip: paying ₹${fmt(pay * 1.25, 0)}/month would clear it in about ${(() => { let b = bal0, m = 0; while (b > 0.5 && m < 1200) { b = b + b * r - pay * 1.25; m++; } return m; })()} months.`,
			stats: [
				{ label: 'Time to clear', value: `${months} months` },
				{ label: 'Total interest', value: `₹${fmt(interest, 0)}` },
				{ label: 'Total paid', value: `₹${fmt(bal0 + interest, 0)}` },
				{ label: 'Interest / balance', value: `${((interest / bal0) * 100).toFixed(0)}%` }
			]
		};
	}
});

export const creditCardInterest = q({
	slug: 'credit-card-interest-calculator',
	name: 'Credit Card Interest Calculator',
	cat: 'calculator',
	tag: 'Daily-interest cost of carrying a balance — and the cost of paying only the minimum.',
	input: BARE,
	keywords: ['credit card interest calculator', 'apr to monthly rate', 'card interest'],
	options: [
		{ id: 'balance', label: 'Balance carried (₹)', type: 'number', default: 50000, min: 0 },
		{ id: 'rate', label: 'APR (%)', type: 'number', default: 42, min: 0, max: 60, step: 0.5 },
		{ id: 'days', label: 'Days carried', type: 'number', default: 30, min: 1, max: 3650 }
	],
	related: ['credit-card-payoff-calculator', 'minimum-due-calculator', 'emi-calculator', 'compound-interest-calculator'],
	run: async ({ options }) => {
		const b = num(options.balance, 'balance');
		const apr = num(options.rate, 'APR');
		const days = num(options.days, 'days');
		const daily = apr / 100 / 365;
		const interest = b * daily * days;
		return {
			text: `Balance ₹${fmt(b, 0)} × ${apr}% APR × ${days} days\nDaily rate: ${(daily * 100).toFixed(4)}% (≈ ₹${fmt(b * daily, 2)}/day)\nMonthly rate: ${(apr / 12).toFixed(2)}%\n\nInterest for ${days} days: ₹${fmt(interest, 2)}`,
			stats: [
				{ label: 'Interest', value: `₹${fmt(interest, 2)}` },
				{ label: 'Per day', value: `₹${fmt(b * daily, 2)}` },
				{ label: 'Monthly equiv.', value: `₹${fmt(b * apr / 100 / 12, 2)}` },
				{ label: 'Daily rate', value: `${(daily * 100).toFixed(4)}%` }
			]
		};
	}
});

export const minimumDue = q({
	slug: 'minimum-due-calculator',
	name: 'Credit Card Minimum Due Calculator',
	cat: 'calculator',
	tag: 'What happens if you only ever pay the 5% minimum due — time and interest cost.',
	input: BARE,
	keywords: ['minimum due calculator', 'credit card minimum payment', 'minimum payment trap'],
	options: [
		{ id: 'balance', label: 'Statement balance (₹)', type: 'number', default: 50000, min: 100 },
		{ id: 'rate', label: 'APR (%)', type: 'number', default: 42, min: 0, max: 60, step: 0.5 },
		{ id: 'pct', label: 'Minimum due (% of balance)', type: 'number', default: 5, min: 1, max: 20, step: 0.5 },
		{ id: 'floor', label: 'Minimum floor (₹)', type: 'number', default: 200, min: 0 }
	],
	related: ['credit-card-payoff-calculator', 'credit-card-interest-calculator', 'debt-payoff-calculator', 'emi-calculator'],
	run: async ({ options }) => {
		let bal = num(options.balance, 'balance');
		const rate = num(options.rate, 'APR');
		const pct = num(options.pct, 'percent', 5) / 100;
		const floor = num(options.floor, 'floor', 200);
		const r = rate / 100 / 12;
		let months = 0, interest = 0;
		const firstDue = Math.max(floor, bal * pct);
		while (bal > 0.5 && months < 1200) {
			const due = Math.max(floor, bal * pct);
			const i = bal * r;
			const pay = Math.min(bal + i, Math.max(due, i + 1));
			bal = bal + i - pay;
			interest += i;
			months++;
			if (bal < 0) bal = 0;
		}
		return {
			text: `Balance ₹${fmt(num(options.balance, 'b'), 0)} · minimum due ${(pct * 100).toFixed(1)}% (₹${fmt(firstDue, 0)} this month)\n\nPaying only the minimum each month:\n  Clears in ${months} months (${(months / 12).toFixed(1)} years)\n  Interest paid: ₹${fmt(interest, 0)}\n  Total paid: ₹${fmt(num(options.balance, 'b') + interest, 0)}`,
			stats: [
				{ label: 'Months to clear', value: `${months}` },
				{ label: 'Interest cost', value: `₹${fmt(interest, 0)}` },
				{ label: 'First min. due', value: `₹${fmt(firstDue, 0)}` },
				{ label: 'Total paid', value: `₹${fmt(num(options.balance, 'b') + interest, 0)}` }
			]
		};
	}
});

export const debtPayoff = q({
	slug: 'debt-payoff-calculator',
	name: 'Debt Payoff Planner (Snowball vs Avalanche)',
	cat: 'calculator',
	tag: 'Compare snowball and avalanche payoff orders for multiple debts.',
	input: { mode: 'text', label: 'List your debts — one per line: name, balance, APR%, min payment', placeholder: 'Card A, 50000, 42, 2500\nCar loan, 300000, 9.5, 8000\nPersonal loan, 100000, 14, 4000' },
	keywords: ['debt payoff calculator', 'debt snowball', 'debt avalanche', 'debt planner'],
	options: [{ id: 'extra', label: 'Extra monthly budget (₹)', type: 'number', default: 5000, min: 0 }],
	related: ['credit-card-payoff-calculator', 'credit-card-interest-calculator', 'emi-calculator', 'minimum-due-calculator'],
	run: async ({ text, options }) => {
		const extraBudget = num(options.extra, 'extra budget', 0);
		const debts = text.split(/\n+/).map((l) => l.split(/[,\t]/).map((x) => x.trim())).filter((p) => p.length >= 3).map((p) => ({
			name: p[0] || 'Debt', bal: Number(p[1]) || 0, apr: Number(p[2]) || 0, min: Number(p[3] || Math.max(25, (Number(p[1]) || 0) * 0.02)) || 0
		})).filter((d) => d.bal > 0);
		if (!debts.length) throw new Error('Add at least one line like: Card A, 50000, 42, 2500');
		const runPlan = (order: 'snowball' | 'avalanche') => {
			const ds = debts.map((d) => ({ ...d }));
			let months = 0, totalInterest = 0, guard = 0;
			while (ds.some((d) => d.bal > 0.5) && guard++ < 1200) {
				months++;
				let pool = extraBudget;
				for (const d of ds) {
					if (d.bal <= 0) { pool += d.min; continue; }
					const i = d.bal * (d.apr / 100 / 12);
					totalInterest += i;
					d.bal += i;
					const pay = Math.min(d.bal, d.min);
					d.bal -= pay;
				}
				const active = ds.filter((d) => d.bal > 0.5).sort((a, b) => order === 'snowball' ? a.bal - b.bal : b.apr - a.apr);
				if (active[0]) {
					active[0].bal -= Math.min(active[0].bal, pool);
				}
			}
			return { months, totalInterest };
		};
		const s = runPlan('snowball'), a = runPlan('avalanche');
		const minTotal = debts.reduce((t, d) => t + d.min, 0);
		return {
			text: [
				`${debts.length} debts · minimums ₹${fmt(minTotal, 0)}/month + ₹${fmt(extraBudget, 0)} extra`,
				'',
				`Snowball (smallest balance first):   ${s.months} months · ₹${fmt(s.totalInterest, 0)} interest`,
				`Avalanche (highest APR first):      ${a.months} months · ₹${fmt(a.totalInterest, 0)} interest`,
				'',
				a.totalInterest <= s.totalInterest
					? `Avalanche saves ₹${fmt(s.totalInterest - a.totalInterest, 0)} in interest vs snowball.`
					: `Snowball is ahead by ₹${fmt(a.totalInterest - s.totalInterest, 0)} here.`,
				'',
				...debts.map((d) => `• ${d.name}: ₹${fmt(d.bal, 0)} @ ${d.apr}% · min ₹${fmt(d.min, 0)}`)
			].join('\n'),
			stats: [
				{ label: 'Snowball time', value: `${s.months} mo` },
				{ label: 'Avalanche time', value: `${a.months} mo` },
				{ label: 'Snowball interest', value: `₹${fmt(s.totalInterest, 0)}` },
				{ label: 'Avalanche interest', value: `₹${fmt(a.totalInterest, 0)}` }
			]
		};
	}
});

export const carLeaseVsBuy = q({
	slug: 'car-lease-vs-buy-calculator',
	name: 'Car Lease vs Buy Calculator',
	cat: 'calculator',
	tag: 'Estimate the monthly cost of leasing versus buying a car.',
	input: BARE,
	keywords: ['lease vs buy car', 'car lease calculator', 'auto lease vs loan'],
	options: [
		{ id: 'price', label: 'Car price (₹)', type: 'number', default: 1000000, min: 50000 },
		{ id: 'residual', label: 'Resale value after term (%)', type: 'number', default: 45, min: 0, max: 100 },
		{ id: 'lease', label: 'Lease monthly payment (₹)', type: 'number', default: 18000, min: 0 },
		{ id: 'years', label: 'Term (years)', type: 'number', default: 4, min: 1, max: 10 },
		{ id: 'rate', label: 'Loan interest rate if buying (%)', type: 'number', default: 9.5, min: 0, max: 30, step: 0.05 },
		{ id: 'down', label: 'Down payment if buying (₹)', type: 'number', default: 200000, min: 0 }
	],
	related: ['car-loan-emi-calculator', 'emi-calculator', 'car-depreciation-calculator', 'total-cost-of-ownership-calculator'],
	run: async ({ options }) => {
		const price = num(options.price, 'price');
		const resid = num(options.residual, 'residual', 45) / 100;
		const lease = num(options.lease, 'lease payment');
		const years = num(options.years, 'term');
		const rate = num(options.rate, 'rate');
		const down = num(options.down, 'down payment', 0);
		const months = Math.round(years * 12);
		const s = schedule(price - down, rate, months);
		const resale = price * resid;
		const buyCost = down + s.totalPayment - resale;
		const leaseCost = lease * months;
		return {
			text: `Lease: ₹${fmt(lease, 0)}/month × ${months} = ₹${fmt(leaseCost, 0)} (nothing owned at the end)\nBuy:   ₹${fmt(down, 0)} down + ₹${fmt(s.emi, 0)}/mo × ${months} = ₹${fmt(down + s.totalPayment, 0)}, minus ₹${fmt(resale, 0)} resale = net ₹${fmt(buyCost, 0)}\n\n${buyCost < leaseCost ? 'Buying' : 'Leasing'} is cheaper over ${years} years by ₹${fmt(Math.abs(leaseCost - buyCost), 0)}.`,
			stats: [
				{ label: 'Lease cost', value: `₹${fmt(leaseCost, 0)}` },
				{ label: 'Buy net cost', value: `₹${fmt(buyCost, 0)}` },
				{ label: 'Buy EMI', value: `₹${fmt(s.emi, 0)}/mo` },
				{ label: 'Resale value', value: `₹${fmt(resale, 0)}` }
			]
		};
	}
});

export const carDepreciation = q({
	slug: 'car-depreciation-calculator',
	name: 'Car Depreciation Calculator',
	cat: 'calculator',
	tag: 'See what your car is worth today and in future years at a chosen depreciation rate.',
	input: BARE,
	keywords: ['car depreciation calculator', 'car value after years', 'vehicle depreciation'],
	options: [
		{ id: 'price', label: 'Purchase price (₹)', type: 'number', default: 1000000, min: 10000 },
		{ id: 'rate', label: 'Depreciation per year (%)', type: 'number', default: 15, min: 1, max: 50, step: 0.5 },
		{ id: 'years', label: 'Age / years to project', type: 'number', default: 5, min: 0, max: 30 }
	],
	related: ['car-lease-vs-buy-calculator', 'car-loan-emi-calculator', 'total-cost-of-ownership-calculator', 'inflation-calculator'],
	run: async ({ options }) => {
		const p = num(options.price, 'price');
		const r = num(options.rate, 'rate', 15) / 100;
		const y = Math.round(num(options.years, 'years', 5));
		const rows = Array.from({ length: y + 1 }, (_, i) => ({ year: i, value: p * Math.pow(1 - r, i) }));
		const cur = rows[y].value;
		return {
			text: `Purchase price ₹${fmt(p, 0)} at ${(r * 100).toFixed(1)}% depreciation/year\n\n${rows.map((x) => `Year ${String(x.year).padStart(2)}: ₹${fmt(x.value, 0)}`).join('\n')}\n\nLost value: ₹${fmt(p - cur, 0)} (${(((p - cur) / p) * 100).toFixed(1)}%)`,
			stats: [
				{ label: `Value after ${y} yr`, value: `₹${fmt(cur, 0)}` },
				{ label: 'Value lost', value: `₹${fmt(p - cur, 0)}` },
				{ label: 'Retained', value: `${(((cur / p) * 100)).toFixed(1)}%` },
				{ label: 'Rate', value: `${(r * 100).toFixed(1)}%/yr` }
			]
		};
	}
});

export const totalCostOfOwnership = q({
	slug: 'total-cost-of-ownership-calculator',
	name: 'Total Cost of Ownership Calculator',
	cat: 'calculator',
	tag: 'Fuel, insurance, service, tyres and resale — the true yearly cost of a car.',
	input: BARE,
	keywords: ['total cost of ownership', 'car running cost calculator', 'cost per km'],
	options: [
		{ id: 'price', label: 'Car price (₹)', type: 'number', default: 1000000, min: 10000 },
		{ id: 'km', label: 'Kilometres per year', type: 'number', default: 12000, min: 0 },
		{ id: 'mileage', label: 'Mileage (km/l)', type: 'number', default: 15, min: 1, max: 60 },
		{ id: 'fuel', label: 'Fuel price (₹/litre)', type: 'number', default: 105, min: 1 },
		{ id: 'insurance', label: 'Insurance per year (₹)', type: 'number', default: 25000, min: 0 },
		{ id: 'service', label: 'Service + tyres per year (₹)', type: 'number', default: 15000, min: 0 },
		{ id: 'years', label: 'Holding period (years)', type: 'number', default: 5, min: 1, max: 20 },
		{ id: 'dep', label: 'Depreciation per year (%)', type: 'number', default: 15, min: 0, max: 50, step: 0.5 }
	],
	related: ['car-depreciation-calculator', 'car-lease-vs-buy-calculator', 'fuel-cost-calculator', 'car-loan-emi-calculator'],
	run: async ({ options }) => {
		const km = num(options.km, 'km per year', 0);
		const mileage = num(options.mileage, 'mileage', 15);
		const fuel = num(options.fuel, 'fuel price', 100);
		const ins = num(options.insurance, 'insurance', 0);
		const svc = num(options.service, 'service', 0);
		const years = num(options.years, 'years', 5);
		const dep = num(options.dep, 'depreciation', 15) / 100;
		const price = num(options.price, 'price');
		const fuelYr = (km / mileage) * fuel;
		const runYr = fuelYr + ins + svc;
		const totalRun = runYr * years;
		const valueAfter = price * Math.pow(1 - dep, years);
		const depreciation = price - valueAfter;
		const tco = depreciation + totalRun;
		return {
			text: `Running cost per year: fuel ₹${fmt(fuelYr, 0)} + insurance ₹${fmt(ins, 0)} + service ₹${fmt(svc, 0)} = ₹${fmt(runYr, 0)}\nPer km: ₹${km ? fmt(runYr / km, 2) : '—'}\n\nOver ${years} years:\n  Running costs: ₹${fmt(totalRun, 0)}\n  Depreciation:  ₹${fmt(depreciation, 0)} (resale ₹${fmt(valueAfter, 0)})\n  Total cost of ownership: ₹${fmt(tco, 0)} (₹${fmt(tco / (years * 12), 0)}/month)`,
			stats: [
				{ label: 'Cost per km', value: km ? `₹${fmt(runYr / km, 2)}` : '—' },
				{ label: 'Running / year', value: `₹${fmt(runYr, 0)}` },
				{ label: 'Total (excl. price)', value: `₹${fmt(tco, 0)}` },
				{ label: 'Per month', value: `₹${fmt(tco / (years * 12), 0)}` }
			]
		};
	}
});

export const fuelCost = q({
	slug: 'fuel-cost-calculator',
	name: 'Fuel Cost & Trip Calculator',
	cat: 'calculator',
	tag: 'Trip fuel cost, litres needed and cost per km for any distance.',
	input: BARE,
	keywords: ['fuel cost calculator', 'trip fuel calculator', 'petrol cost per km'],
	options: [
		{ id: 'distance', label: 'Distance (km)', type: 'number', default: 500, min: 0 },
		{ id: 'mileage', label: 'Mileage (km/l)', type: 'number', default: 15, min: 1, max: 60 },
		{ id: 'price', label: 'Fuel price (₹/litre)', type: 'number', default: 105, min: 1 },
		{ id: 'people', label: 'People sharing', type: 'number', default: 1, min: 1, max: 60 }
	],
	related: ['mileage-calculator', 'total-cost-of-ownership-calculator', 'trip-budget-calculator', 'ev-charging-cost-calculator'],
	run: async ({ options }) => {
		const d = num(options.distance, 'distance');
		const m = num(options.mileage, 'mileage', 15);
		const p = num(options.price, 'fuel price', 100);
		const people = Math.max(1, num(options.people, 'people', 1));
		const litres = d / m;
		const cost = litres * p;
		return {
			text: `Distance ${fmt(d, 0)} km · ${m} km/l · ₹${fmt(p, 2)}/l\n\nFuel needed: ${litres.toFixed(2)} litres\nTotal cost: ₹${fmt(cost, 0)}\nPer person (${people}): ₹${fmt(cost / people, 0)}\nCost per km: ₹${fmt(cost / (d || 1), 2)}`,
			stats: [
				{ label: 'Fuel needed', value: `${litres.toFixed(1)} L` },
				{ label: 'Total cost', value: `₹${fmt(cost, 0)}` },
				{ label: 'Per km', value: `₹${fmt(cost / (d || 1), 2)}` },
				{ label: 'Per person', value: `₹${fmt(cost / people, 0)}` }
			]
		};
	}
});

export const mileageCalc = q({
	slug: 'mileage-calculator',
	name: 'Mileage Calculator',
	cat: 'calculator',
	tag: 'Your vehicle\'s real km/l and cost per km between two fill-ups.',
	input: BARE,
	keywords: ['mileage calculator', 'kmpl calculator', 'fuel efficiency calculator'],
	options: [
		{ id: 'km', label: 'Distance since last fill (km)', type: 'number', default: 420, min: 0 },
		{ id: 'litres', label: 'Litres filled this time', type: 'number', default: 28, min: 0.1, step: 0.1 },
		{ id: 'price', label: 'Fuel price (₹/litre)', type: 'number', default: 105, min: 1 }
	],
	related: ['fuel-cost-calculator', 'ev-charging-cost-calculator', 'total-cost-of-ownership-calculator', 'trip-budget-calculator'],
	run: async ({ options }) => {
		const km = num(options.km, 'distance');
		const l = num(options.litres, 'litres');
		const p = num(options.price, 'price', 100);
		const kmpl = km / l;
		return {
			text: `${fmt(km, 0)} km on ${l} litres → ${kmpl.toFixed(2)} km/l\nCost per km: ₹${fmt((l * p) / (km || 1), 2)}\nCost per 100 km: ₹${fmt((l * p * 100) / (km || 1), 0)}`,
			stats: [
				{ label: 'Mileage', value: `${kmpl.toFixed(1)} km/l` },
				{ label: 'Cost per km', value: `₹${fmt((l * p) / (km || 1), 2)}` },
				{ label: 'Per 100 km', value: `₹${fmt((l * p * 100) / (km || 1), 0)}` },
				{ label: 'Litres/100 km', value: `${(100 / kmpl).toFixed(1)}` }
			]
		};
	}
});

export const evChargingCost = q({
	slug: 'ev-charging-cost-calculator',
	name: 'EV Charging Cost Calculator',
	cat: 'calculator',
	tag: 'What an electric car costs to charge — and per km versus petrol.',
	input: BARE,
	keywords: ['ev charging cost', 'electric car running cost', 'ev vs petrol calculator'],
	options: [
		{ id: 'battery', label: 'Battery size (kWh)', type: 'number', default: 40, min: 1 },
		{ id: 'tariff', label: 'Electricity tariff (₹/kWh)', type: 'number', default: 8, min: 0.5, step: 0.5 },
		{ id: 'range', label: 'Range on a full charge (km)', type: 'number', default: 350, min: 10 },
		{ id: 'loss', label: 'Charging loss (%)', type: 'number', default: 10, min: 0, max: 40 },
		{ id: 'petrolPrice', label: 'Petrol price for comparison (₹/l)', type: 'number', default: 105, min: 1 },
		{ id: 'petrolKmpl', label: 'Petrol car mileage (km/l)', type: 'number', default: 15, min: 1 }
	],
	related: ['fuel-cost-calculator', 'total-cost-of-ownership-calculator', 'mileage-calculator', 'trip-budget-calculator'],
	run: async ({ options }) => {
		const bat = num(options.battery, 'battery');
		const tariff = num(options.tariff, 'tariff', 8);
		const range = num(options.range, 'range', 350);
		const loss = num(options.loss, 'loss', 10) / 100;
		const pp = num(options.petrolPrice, 'petrol price', 100);
		const pk = num(options.petrolKmpl, 'petrol mileage', 15);
		const kwhNeeded = bat * (1 + loss);
		const fullCost = kwhNeeded * tariff;
		const perKm = fullCost / range;
		const petrolPerKm = pp / pk;
		return {
			text: `Full charge: ${kwhNeeded.toFixed(1)} kWh (incl. ${(loss * 100).toFixed(0)}% loss) × ₹${fmt(tariff, 2)} = ₹${fmt(fullCost, 0)}\nRange: ${range} km → ₹${fmt(perKm, 2)}/km\n\nPetrol equivalent: ₹${fmt(petrolPerKm, 2)}/km → EVs save ₹${fmt(petrolPerKm - perKm, 2)}/km (${((1 - perKm / petrolPerKm) * 100).toFixed(0)}%)\nFor 12,000 km/year: EV ₹${fmt(perKm * 12000, 0)} vs petrol ₹${fmt(petrolPerKm * 12000, 0)}`,
			stats: [
				{ label: 'Cost per km', value: `₹${fmt(perKm, 2)}` },
				{ label: 'Full charge', value: `₹${fmt(fullCost, 0)}` },
				{ label: 'Petrol per km', value: `₹${fmt(petrolPerKm, 2)}` },
				{ label: 'Saved / 100 km', value: `₹${fmt((petrolPerKm - perKm) * 100, 0)}` }
			]
		};
	}
});

export const tripBudget = q({
	slug: 'trip-budget-calculator',
	name: 'Trip Budget Calculator',
	cat: 'calculator',
	tag: 'Estimate fuel, stay, food and total cost of a road trip per person.',
	input: BARE,
	keywords: ['trip budget calculator', 'road trip cost calculator', 'travel budget'],
	options: [
		{ id: 'distance', label: 'One-way distance (km)', type: 'number', default: 400, min: 0 },
		{ id: 'days', label: 'Days', type: 'number', default: 3, min: 1, max: 60 },
		{ id: 'people', label: 'Travellers', type: 'number', default: 4, min: 1, max: 30 },
		{ id: 'mileage', label: 'Vehicle mileage (km/l)', type: 'number', default: 16, min: 1 },
		{ id: 'fuel', label: 'Fuel price (₹/l)', type: 'number', default: 105, min: 1 },
		{ id: 'stay', label: 'Stay per night (₹, total)', type: 'number', default: 2500, min: 0 },
		{ id: 'food', label: 'Food per person per day (₹)', type: 'number', default: 600, min: 0 },
		{ id: 'other', label: 'Other / tickets (₹, total)', type: 'number', default: 2000, min: 0 }
	],
	related: ['fuel-cost-calculator', 'bill-splitter', 'tip-calculator', 'baggage-allowance-calculator'],
	run: async ({ options }) => {
		const d = num(options.distance, 'distance');
		const days = num(options.days, 'days', 1);
		const people = Math.max(1, num(options.people, 'people', 1));
		const m = num(options.mileage, 'mileage', 15);
		const f = num(options.fuel, 'fuel', 100);
		const stay = num(options.stay, 'stay', 0);
		const food = num(options.food, 'food', 0);
		const other = num(options.other, 'other', 0);
		const fuelCost = ((d * 2) / m) * f;
		const stayCost = stay * Math.max(0, days - 1);
		const foodCost = food * days * people;
		const total = fuelCost + stayCost + foodCost + other;
		return {
			text: `Round trip ${fmt(d * 2, 0)} km · ${days} days · ${people} people\n\nFuel:  ₹${fmt(fuelCost, 0)} (${((d * 2) / m).toFixed(1)} L)\nStay:  ₹${fmt(stayCost, 0)}\nFood:  ₹${fmt(foodCost, 0)}\nOther: ₹${fmt(other, 0)}\n────────────────\nTotal: ₹${fmt(total, 0)}\nPer person: ₹${fmt(total / people, 0)}`,
			stats: [
				{ label: 'Total', value: `₹${fmt(total, 0)}` },
				{ label: 'Per person', value: `₹${fmt(total / people, 0)}` },
				{ label: 'Fuel', value: `₹${fmt(fuelCost, 0)}` },
				{ label: 'Per day', value: `₹${fmt(total / days, 0)}` }
			]
		};
	}
});

export const tripPackingWeight = q({
	slug: 'baggage-allowance-calculator',
	name: 'Airline Baggage Allowance Checker',
	cat: 'calculator',
	tag: 'Check your bags against airline limits — kg/lb and overage cost estimates.',
	input: BARE,
	keywords: ['baggage allowance calculator', 'luggage weight', 'airline baggage'],
	options: [
		{ id: 'checked', label: 'Checked bag weight (kg)', type: 'number', default: 24, min: 0, step: 0.1 },
		{ id: 'limit', label: 'Checked allowance (kg)', type: 'number', default: 23, min: 0, step: 0.5 },
		{ id: 'cabin', label: 'Cabin bag weight (kg)', type: 'number', default: 7, min: 0, step: 0.1 },
		{ id: 'cabinLimit', label: 'Cabin allowance (kg)', type: 'number', default: 7, min: 0, step: 0.5 },
		{ id: 'fee', label: 'Overage fee per kg (₹)', type: 'number', default: 600, min: 0 }
	],
	related: ['trip-budget-calculator', 'unit-converter', 'fuel-cost-calculator', 'bill-splitter'],
	run: async ({ options }) => {
		const c = num(options.checked, 'checked weight', 0);
		const cl = num(options.limit, 'checked allowance', 23);
		const cab = num(options.cabin, 'cabin weight', 0);
		const cabL = num(options.cabinLimit, 'cabin allowance', 7);
		const fee = num(options.fee, 'fee', 0);
		const over = Math.max(0, c - cl);
		const cabOver = Math.max(0, cab - cabL);
		return {
			text: `Checked: ${c} kg vs ${cl} kg limit → ${over > 0 ? `OVER by ${round(over, 1)} kg (est. fee ₹${fmt(over * fee, 0)})` : `OK (${round(cl - c, 1)} kg spare)`}\nCabin: ${cab} kg vs ${cabL} kg → ${cabOver > 0 ? `OVER by ${round(cabOver, 1)} kg` : `OK (${round(cabL - cab, 1)} kg spare)`}\n\nIn pounds: checked ${round(c * 2.20462, 1)} lb (limit ${round(cl * 2.20462, 1)} lb), cabin ${round(cab * 2.20462, 1)} lb`,
			stats: [
				{ label: 'Checked', value: `${c} / ${cl} kg` },
				{ label: 'Overweight', value: over > 0 ? `${round(over, 1)} kg` : 'None' },
				{ label: 'Est. fee', value: `₹${fmt(over * fee, 0)}` },
				{ label: 'Cabin', value: `${cab} / ${cabL} kg` }
			]
		};
	}
});

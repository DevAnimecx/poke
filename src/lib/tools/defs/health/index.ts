import { q, BARE, num, fmt, round, tableHtml } from '../../quick';

const GENDER = [{ value: 'male', label: 'Male' }, { value: 'female', label: 'Female' }];
const ACTIVITY = [
	{ value: '1.2', label: 'Sedentary — desk job, little exercise' },
	{ value: '1.375', label: 'Light — 1–3 workouts/week' },
	{ value: '1.55', label: 'Moderate — 3–5 workouts/week' },
	{ value: '1.725', label: 'Active — 6–7 workouts/week' },
	{ value: '1.9', label: 'Very active — physical job / 2× training' }
];

export const bmiCalculator = q({
	slug: 'bmi-calculator',
	name: 'BMI Calculator',
	cat: 'health',
	tag: 'Body Mass Index in kg/cm or lb/ft-in, with WHO and Indian category ranges.',
	input: BARE,
	keywords: ['bmi calculator', 'body mass index', 'bmi chart'],
	options: [
		{ id: 'units', label: 'Units', type: 'select', default: 'metric', options: [{ value: 'metric', label: 'Metric (kg, cm)' }, { value: 'imperial', label: 'Imperial (lb, ft/in)' }] },
		{ id: 'weight', label: 'Weight (kg or lb)', type: 'number', default: 70, min: 1 },
		{ id: 'height', label: 'Height (cm, or inches)', type: 'number', default: 170, min: 30 },
		{ id: 'age', label: 'Age (optional)', type: 'number', default: 30, min: 2, max: 120 }
	],
	related: ['bmr-calculator', 'body-fat-calculator', 'ideal-weight-calculator', 'tdee-calculator'],
	run: async ({ options }) => {
		const metric = String(options.units) !== 'imperial';
		const wKg = metric ? num(options.weight, 'weight') : num(options.weight, 'weight') * 0.45359237;
		const hCm = metric ? num(options.height, 'height') : num(options.height, 'height') * 2.54;
		const hM = hCm / 100;
		const bmi = wKg / (hM * hM);
		const cat = bmi < 18.5 ? 'Underweight' : bmi < 25 ? 'Normal weight' : bmi < 30 ? 'Overweight' : bmi < 35 ? 'Obese class I' : bmi < 40 ? 'Obese class II' : 'Obese class III';
		const indian = bmi < 18.5 ? 'Underweight' : bmi < 23 ? 'Normal' : bmi < 25 ? 'Overweight (increased risk)' : bmi < 30 ? 'Obese I' : 'Obese II';
		const healthyMin = 18.5 * hM * hM, healthyMax = 24.9 * hM * hM;
		return {
			text: `Height ${round(hCm, 1)} cm · Weight ${round(wKg, 1)} kg\n\nBMI: ${bmi.toFixed(1)}\nWHO category: ${cat}\nIndian (Asian) category: ${indian} — risk rises from BMI 23\nHealthy weight range for your height: ${round(healthyMin, 1)}–${round(healthyMax, 1)} kg\n${wKg > healthyMax ? `To reach BMI 24.9: lose ${round(wKg - healthyMax, 1)} kg` : wKg < healthyMin ? `To reach BMI 18.5: gain ${round(healthyMin - wKg, 1)} kg` : 'You are within the healthy range.'}\n\nBMI is a screening tool, not a diagnosis — it does not account for muscle mass.`,
			stats: [
				{ label: 'BMI', value: bmi.toFixed(1) },
				{ label: 'Category', value: cat },
				{ label: 'Healthy range', value: `${round(healthyMin, 1)}–${round(healthyMax, 1)} kg` },
				{ label: 'Indian category', value: indian }
			]
		};
	}
});

export const bmrCalculator = q({
	slug: 'bmr-calculator',
	name: 'BMR Calculator (Mifflin-St Jeor)',
	cat: 'health',
	tag: 'Basal metabolic rate — calories your body burns at complete rest.',
	input: BARE,
	keywords: ['bmr calculator', 'basal metabolic rate', 'mifflin st jeor'],
	options: [
		{ id: 'gender', label: 'Sex', type: 'select', default: 'male', options: GENDER },
		{ id: 'age', label: 'Age', type: 'number', default: 30, min: 10, max: 120 },
		{ id: 'weight', label: 'Weight (kg)', type: 'number', default: 70, min: 10 },
		{ id: 'height', label: 'Height (cm)', type: 'number', default: 170, min: 80 }
	],
	related: ['tdee-calculator', 'bmi-calculator', 'calorie-deficit-calculator', 'macros-calculator'],
	run: async ({ options }) => {
		const g = String(options.gender);
		const age = num(options.age, 'age');
		const w = num(options.weight, 'weight');
		const h = num(options.height, 'height');
		const bmr = 10 * w + 6.25 * h - 5 * age + (g === 'male' ? 5 : -161);
		const harris = g === 'male' ? 88.362 + 13.397 * w + 4.799 * h - 5.677 * age : 447.593 + 9.247 * w + 3.098 * h - 4.33 * age;
		return {
			text: `Mifflin-St Jeor: 10×${w} + 6.25×${h} − 5×${age} ${g === 'male' ? '+ 5' : '− 161'} = ${Math.round(bmr)} kcal/day\nHarris-Benedict (revised): ${Math.round(harris)} kcal/day\n\nThat's what you burn in a 24-hour bed-rest state: breathing, circulation, cell repair. Multiply by an activity factor (TDEE calculator) for your real daily burn.`,
			stats: [
				{ label: 'BMR', value: `${Math.round(bmr)} kcal/day` },
				{ label: 'Per hour', value: `${round(bmr / 24, 1)} kcal` },
				{ label: 'Harris-Benedict', value: `${Math.round(harris)} kcal` },
				{ label: 'Formula', value: 'Mifflin-St Jeor' }
			]
		};
	}
});

export const tdee = q({
	slug: 'tdee-calculator',
	name: 'TDEE Calculator (Daily Calories)',
	cat: 'health',
	tag: 'Total daily energy expenditure — what you burn with your lifestyle.',
	input: BARE,
	keywords: ['tdee calculator', 'daily calorie needs', 'maintenance calories'],
	options: [
		{ id: 'gender', label: 'Sex', type: 'select', default: 'male', options: GENDER },
		{ id: 'age', label: 'Age', type: 'number', default: 30, min: 10, max: 120 },
		{ id: 'weight', label: 'Weight (kg)', type: 'number', default: 70, min: 10 },
		{ id: 'height', label: 'Height (cm)', type: 'number', default: 170, min: 80 },
		{ id: 'activity', label: 'Activity level', type: 'select', default: '1.375', options: ACTIVITY }
	],
	related: ['bmr-calculator', 'calorie-deficit-calculator', 'macros-calculator', 'protein-intake-calculator'],
	run: async ({ options }) => {
		const g = String(options.gender);
		const age = num(options.age, 'age');
		const w = num(options.weight, 'weight');
		const h = num(options.height, 'height');
		const act = num(options.activity, 'activity', 1.375);
		const bmr = 10 * w + 6.25 * h - 5 * age + (g === 'male' ? 5 : -161);
		const tdee = bmr * act;
		return {
			text: `BMR ${Math.round(bmr)} kcal × activity ${act} = TDEE ${Math.round(tdee)} kcal/day\n\nMaintenance: ${Math.round(tdee)} kcal\nMild fat loss (−15%): ${Math.round(tdee * 0.85)} kcal\nAggressive loss (−25%): ${Math.round(tdee * 0.75)} kcal\nLean gain (+10%): ${Math.round(tdee * 1.1)} kcal\n\nA ~7,700 kcal deficit equals about 1 kg of fat, so −500 kcal/day ≈ 0.45 kg/week.`,
			stats: [
				{ label: 'TDEE', value: `${Math.round(tdee)} kcal/day` },
				{ label: 'BMR', value: `${Math.round(bmr)} kcal` },
				{ label: 'Fat loss', value: `${Math.round(tdee * 0.8)} kcal` },
				{ label: 'Lean gain', value: `${Math.round(tdee * 1.1)} kcal` }
			]
		};
	}
});

export const calorieDeficit = q({
	slug: 'calorie-deficit-calculator',
	name: 'Calorie Deficit Calculator',
	cat: 'health',
	tag: 'Daily target, weekly pace and date to hit a goal weight.',
	input: BARE,
	keywords: ['calorie deficit calculator', 'weight loss calories', 'how many calories to lose weight'],
	options: [
		{ id: 'gender', label: 'Sex', type: 'select', default: 'male', options: GENDER },
		{ id: 'age', label: 'Age', type: 'number', default: 30, min: 10, max: 120 },
		{ id: 'weight', label: 'Current weight (kg)', type: 'number', default: 80, min: 20 },
		{ id: 'height', label: 'Height (cm)', type: 'number', default: 170, min: 80 },
		{ id: 'activity', label: 'Activity level', type: 'select', default: '1.375', options: ACTIVITY },
		{ id: 'goal', label: 'Goal weight (kg)', type: 'number', default: 72, min: 20 },
		{ id: 'pace', label: 'Pace (kg per week)', type: 'select', default: '0.5', options: [{ value: '0.25', label: '0.25 kg — gentle' }, { value: '0.5', label: '0.5 kg — steady' }, { value: '0.75', label: '0.75 kg — brisk' }, { value: '1', label: '1 kg — aggressive' }] }
	],
	related: ['tdee-calculator', 'bmr-calculator', 'macros-calculator', 'protein-intake-calculator'],
	run: async ({ options }) => {
		const g = String(options.gender);
		const age = num(options.age, 'age');
		const w = num(options.weight, 'weight');
		const h = num(options.height, 'height');
		const act = num(options.activity, 'activity', 1.375);
		const goal = num(options.goal, 'goal weight');
		const pace = num(options.pace, 'pace', 0.5);
		const tdee = (10 * w + 6.25 * h - 5 * age + (g === 'male' ? 5 : -161)) * act;
		const delta = Math.abs(w - goal);
		const dir = goal < w ? 'lose' : goal > w ? 'gain' : 'maintain';
		const dailyDelta = (pace * 7700) / 7;
		const target = dir === 'lose' ? tdee - dailyDelta : dir === 'gain' ? tdee + dailyDelta : tdee;
		const weeks = dir === 'maintain' ? 0 : delta / pace;
		const floor = g === 'male' ? 1500 : 1200;
		return {
			text: `TDEE (maintenance): ${Math.round(tdee)} kcal/day\nGoal: ${dir} ${round(delta, 1)} kg at ${pace} kg/week\n\nDaily calories: ${Math.round(target)} kcal (${target < tdee ? '−' : '+'}${Math.abs(Math.round(tdee - target))} kcal vs maintenance)\nTime needed: ${round(weeks, 1)} weeks ≈ ${Math.round(weeks / 4.345)} months\n${target < floor ? `⚠ Below ${floor} kcal — very low; add activity or slow the pace and talk to a doctor.` : '⚠ Do not go below ~1,200 kcal (women) / ~1,500 kcal (men) without medical supervision.'}`,
			stats: [
				{ label: 'Daily calories', value: `${Math.round(target)} kcal` },
				{ label: 'Maintenance', value: `${Math.round(tdee)} kcal` },
				{ label: 'Weekly change', value: `${pace} kg` },
				{ label: 'Time to goal', value: `${round(weeks, 1)} weeks` }
			]
		};
	}
});

export const idealWeight = q({
	slug: 'ideal-weight-calculator',
	name: 'Ideal Weight Calculator',
	cat: 'health',
	tag: 'Healthy weight range from Robinson, Miller, Devine and the BMI method.',
	input: BARE,
	keywords: ['ideal weight calculator', 'healthy weight for height', 'ideal body weight'],
	options: [
		{ id: 'gender', label: 'Sex', type: 'select', default: 'male', options: GENDER },
		{ id: 'height', label: 'Height (cm)', type: 'number', default: 170, min: 100, max: 230 }
	],
	related: ['bmi-calculator', 'body-fat-calculator', 'bmr-calculator', 'lean-body-mass-calculator'],
	run: async ({ options }) => {
		const male = String(options.gender) === 'male';
		const cm = num(options.height, 'height');
		const inchesOver5ft = Math.max(0, cm / 2.54 - 60);
		const kg = male
			? { Robinson: 52 + 1.9 * inchesOver5ft, Miller: 56.2 + 1.41 * inchesOver5ft, Devine: 50 + 2.3 * inchesOver5ft }
			: { Robinson: 49 + 1.7 * inchesOver5ft, Miller: 53.1 + 1.36 * inchesOver5ft, Devine: 45.5 + 2.3 * inchesOver5ft };
		const hM = cm / 100;
		const bmiLow = 18.5 * hM * hM, bmiHigh = 24.9 * hM * hM;
		return {
			text: `Height ${cm} cm (${male ? 'male' : 'female'})\n\nRobinson: ${round(kg.Robinson, 1)} kg\nMiller: ${round(kg.Miller, 1)} kg\nDevine: ${round(kg.Devine, 1)} kg\nBMI 18.5–24.9 healthy range: ${round(bmiLow, 1)}–${round(bmiHigh, 1)} kg\n\nThese formulas were built for drug dosing, not aesthetics — treat the BMI range as the practical target.`,
			html: tableHtml(['Formula', 'Ideal weight'], Object.entries(kg).map(([k, v]) => [k, `${round(v, 1)} kg`])),
			stats: [
				{ label: 'Robinson', value: `${round(kg.Robinson, 1)} kg` },
				{ label: 'Devine', value: `${round(kg.Devine, 1)} kg` },
				{ label: 'Healthy range', value: `${round(bmiLow, 0)}–${round(bmiHigh, 0)} kg` },
				{ label: 'Height', value: `${cm} cm` }
			]
		};
	}
});

export const bodyFat = q({
	slug: 'body-fat-calculator',
	name: 'Body Fat Calculator (US Navy Method)',
	cat: 'health',
	tag: 'Tape-measure body fat % from neck, waist and hip with fitness categories.',
	input: BARE,
	keywords: ['body fat calculator', 'navy body fat', 'body fat percentage'],
	options: [
		{ id: 'gender', label: 'Sex', type: 'select', default: 'male', options: GENDER },
		{ id: 'height', label: 'Height (cm)', type: 'number', default: 175, min: 100 },
		{ id: 'neck', label: 'Neck circumference (cm)', type: 'number', default: 38, min: 20 },
		{ id: 'waist', label: 'Waist circumference (cm)', type: 'number', default: 85, min: 40 },
		{ id: 'hip', label: 'Hip circumference (cm, women)', type: 'number', default: 95, min: 50 }
	],
	related: ['bmi-calculator', 'lean-body-mass-calculator', 'waist-hip-ratio-calculator', 'ideal-weight-calculator'],
	run: async ({ options }) => {
		const male = String(options.gender) === 'male';
		const h = num(options.height, 'height');
		const neck = num(options.neck, 'neck');
		const waist = num(options.waist, 'waist');
		const hip = num(options.hip, 'hip', 95);
		let bf: number;
		if (male) {
			bf = 495 / (1.0324 - 0.19077 * Math.log10(Math.max(1, waist - neck)) + 0.15456 * Math.log10(h)) - 450;
		} else {
			bf = 495 / (1.29579 - 0.35004 * Math.log10(Math.max(1, waist + hip - neck)) + 0.221 * Math.log10(h)) - 450;
		}
		if (!isFinite(bf) || bf < 2 || bf > 75) throw new Error('Check measurements — waist must be larger than neck and all values in cm.');
		const cats: [number, string][] = male ? [[6, 'Essential'], [14, 'Athletic'], [18, 'Fitness'], [25, 'Average'], [200, 'Obese']] : [[14, 'Essential'], [21, 'Athletic'], [25, 'Fitness'], [32, 'Average'], [200, 'Obese']];
		const cat = cats.find(([max]) => bf < max)![1];
		return {
			text: `Body fat (US Navy circumference method): ${bf.toFixed(1)}%\nCategory: ${cat} (${male ? 'men' : 'women'} standards)\n\nMeasurements: height ${h}, neck ${neck}, waist ${waist}${male ? '' : `, hip ${hip}`} cm.\nMeasure in the morning, tape snug but not compressing, at the widest point of the waist (navel) for men and widest hip for women. Accuracy is roughly ±3%.`,
			stats: [
				{ label: 'Body fat', value: `${bf.toFixed(1)}%` },
				{ label: 'Category', value: cat },
				{ label: 'Lean mass', value: 'see LBW tool' },
				{ label: 'Method', value: 'US Navy' }
			]
		};
	}
});

export const leanBodyMass = q({
	slug: 'lean-body-mass-calculator',
	name: 'Lean Body Mass Calculator',
	cat: 'health',
	tag: 'Your lean mass and fat mass from height, weight and sex (Boer formula).',
	input: BARE,
	keywords: ['lean body mass calculator', 'lbm calculator', 'fat free mass'],
	options: [
		{ id: 'gender', label: 'Sex', type: 'select', default: 'male', options: GENDER },
		{ id: 'height', label: 'Height (cm)', type: 'number', default: 175, min: 100 },
		{ id: 'weight', label: 'Weight (kg)', type: 'number', default: 75, min: 20 },
		{ id: 'bodyfat', label: 'Body fat % (optional — leave 0 if unknown)', type: 'number', default: 0, min: 0, max: 70, step: 0.1 }
	],
	related: ['body-fat-calculator', 'bmi-calculator', 'protein-intake-calculator', 'bmr-calculator'],
	run: async ({ options }) => {
		const male = String(options.gender) === 'male';
		const h = num(options.height, 'height');
		const w = num(options.weight, 'weight');
		const bf = num(options.bodyfat, 'body fat', 0);
		const boer = male ? 0.407 * w + 0.267 * h - 19.2 : 0.252 * w + 0.473 * h - 48.3;
		const fromBf = bf > 0 ? w * (1 - bf / 100) : null;
		const lbm = fromBf ?? boer;
		return {
			text: `Lean body mass: ${round(lbm, 1)} kg${fromBf ? ' (from your body fat %)' : ` (Boer formula: ${male ? '0.407×W + 0.267×H − 19.2' : '0.252×W + 0.473×H − 48.3'})`}\nFat mass: ${round(w - lbm, 1)} kg (${round(((w - lbm) / w) * 100, 1)}%)\nWeight: ${w} kg · Height: ${h} cm\n\nLean mass includes muscle, bone, organs and water. Track it to make sure weight loss isn't muscle loss.`,
			stats: [
				{ label: 'Lean mass', value: `${round(lbm, 1)} kg` },
				{ label: 'Fat mass', value: `${round(w - lbm, 1)} kg` },
				{ label: 'Body fat %', value: `${round(((w - lbm) / w) * 100, 1)}%` },
				{ label: 'Method', value: fromBf ? 'Body fat %' : 'Boer' }
			]
		};
	}
});

export const waterIntake = q({
	slug: 'water-intake-calculator',
	name: 'Daily Water Intake Calculator',
	cat: 'health',
	tag: 'How much water you should drink by weight, activity and climate.',
	input: BARE,
	keywords: ['water intake calculator', 'how much water should i drink', 'daily water'],
	options: [
		{ id: 'weight', label: 'Weight (kg)', type: 'number', default: 70, min: 10 },
		{ id: 'activity', label: 'Exercise (minutes/day)', type: 'number', default: 30, min: 0, max: 480 },
		{ id: 'climate', label: 'Climate', type: 'select', default: 'normal', options: [{ value: 'cool', label: 'Cool' }, { value: 'normal', label: 'Normal' }, { value: 'hot', label: 'Hot / humid' }] }
	],
	related: ['bmi-calculator', 'tdee-calculator', 'caffeine-calculator', 'calories-burned-calculator'],
	run: async ({ options }) => {
		const w = num(options.weight, 'weight');
		const ex = num(options.activity, 'exercise', 0);
		const climate = String(options.climate);
		const base = w * 35; // ml
		const extra = (ex / 30) * 350;
		const clim = climate === 'hot' ? 1.2 : climate === 'cool' ? 0.9 : 1;
		const total = (base + extra) * clim;
		const glasses = total / 250;
		return {
			text: `Base ${w} kg × 35 ml = ${Math.round(base)} ml\nExercise +${Math.round(extra)} ml · climate ×${clim}\n\nTotal: ${(total / 1000).toFixed(1)} litres/day (${Math.round(glasses)} glasses of 250 ml)\n≈ ${Math.round(total / 8)} ml every waking hour.\n\nAbout 20% of fluid comes from food — count tea, milk, soup and fruit too.`,
			stats: [
				{ label: 'Daily water', value: `${(total / 1000).toFixed(1)} L` },
				{ label: 'Glasses (250 ml)', value: `${Math.round(glasses)}` },
				{ label: 'Per hour (16h)', value: `${Math.round(total / 16)} ml` },
				{ label: 'Activity extra', value: `${Math.round(extra)} ml` }
			]
		};
	}
});

export const pregnancyDue = q({
	slug: 'pregnancy-due-date-calculator',
	name: 'Pregnancy Due Date Calculator',
	cat: 'health',
	tag: 'Due date from your last period (Naegele) or conception date — with trimester dates.',
	input: BARE,
	keywords: ['due date calculator', 'pregnancy due date', 'naegele'],
	options: [
		{ id: 'mode', label: 'I know my…', type: 'select', default: 'lmp', options: [{ value: 'lmp', label: 'First day of last period' }, { value: 'conception', label: 'Conception / ovulation date' }, { value: 'ivf', label: 'IVF transfer date (day-5 embryo)' }] },
		{ id: 'date', label: 'Date (YYYY-MM-DD)', type: 'text', default: '2026-10-01', placeholder: '2026-10-01' },
		{ id: 'cycle', label: 'Average cycle length (days)', type: 'number', default: 28, min: 20, max: 45 }
	],
	related: ['pregnancy-week-calculator', 'ovulation-calculator', 'age-calculator', 'days-between-dates'],
	run: async ({ options }) => {
		const m = String(options.date).match(/^(\d{4})-(\d{2})-(\d{2})$/);
		if (!m) throw new Error('Enter the date as YYYY-MM-DD.');
		const d0 = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
		const cyc = num(options.cycle, 'cycle', 28);
		const shift = cyc - 28;
		let due = new Date(d0);
		const mode = String(options.mode);
		if (mode === 'lmp') due.setDate(due.getDate() + 280 + shift);
		else if (mode === 'conception') due.setDate(due.getDate() + 266);
		else due.setDate(due.getDate() + 261);
		const fmtD = (d: Date) => d.toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' });
		const con = new Date(due); con.setDate(con.getDate() - 266);
		const t1 = new Date(due); t1.setDate(t1.getDate() - 280);
		const t2end = new Date(due); t2end.setDate(t2end.getDate() - 182);
		const t3 = new Date(due); t3.setDate(t3.getDate() - 91);
		return {
			text: `Estimated due date: ${fmtD(due)}\nFirst trimester: ${fmtD(t1)} → ${fmtD(t2end)}\nSecond trimester: ${fmtD(new Date(t2end.getTime() + 86400000))} → ${fmtD(t3)}\nThird trimester: ${fmtD(new Date(t3.getTime() + 86400000))} → ${fmtD(due)}\nEstimated conception: ${fmtD(con)}\n\nOnly ~4% of babies arrive on the exact due date; anything from 37–42 weeks is normal.`,
			stats: [
				{ label: 'Due date', value: fmtD(due) },
				{ label: 'Conception ≈', value: fmtD(con) },
				{ label: 'Naegele base', value: 'LMP + 280 days' },
				{ label: 'Cycle adjust', value: `${shift >= 0 ? '+' : ''}${shift} days` }
			]
		};
	}
});

export const pregnancyWeek = q({
	slug: 'pregnancy-week-calculator',
	name: 'Pregnancy Week Calculator',
	cat: 'health',
	tag: 'How many weeks and days pregnant you are, trimester and days to go.',
	input: BARE,
	keywords: ['pregnancy week calculator', 'how many weeks pregnant', 'gestational age'],
	options: [
		{ id: 'lmp', label: 'First day of last period (YYYY-MM-DD)', type: 'text', default: '2026-10-01', placeholder: '2026-10-01' },
		{ id: 'today', label: 'Date to check (optional, default today)', type: 'text', default: '', placeholder: 'YYYY-MM-DD' }
	],
	related: ['pregnancy-due-date-calculator', 'ovulation-calculator', 'age-calculator', 'days-between-dates'],
	run: async ({ options }) => {
		const m = String(options.lmp).match(/^(\d{4})-(\d{2})-(\d{2})$/);
		if (!m) throw new Error('Enter the LMP date as YYYY-MM-DD.');
		const lmp = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
		let today = new Date();
		if (String(options.today || '').trim()) {
			const mt = String(options.today).match(/^(\d{4})-(\d{2})-(\d{2})$/);
			if (!mt) throw new Error('Enter the check date as YYYY-MM-DD or leave it blank.');
			today = new Date(Number(mt[1]), Number(mt[2]) - 1, Number(mt[3]));
		}
		const days = Math.floor((today.getTime() - lmp.getTime()) / 86400000);
		const weeks = Math.floor(days / 7), dd = days % 7;
		const due = new Date(lmp); due.setDate(due.getDate() + 280);
		const remaining = Math.ceil((due.getTime() - today.getTime()) / 86400000);
		const tri = weeks < 13 ? 'First trimester' : weeks < 27 ? 'Second trimester' : 'Third trimester';
		const pct = Math.min(100, Math.max(0, (days / 280) * 100));
		return {
			text: `Gestational age: ${weeks} weeks ${dd} days (${days} days since LMP)\n${tri} · ${pct.toFixed(0)}% of the way there\nDue date: ${due.toDateString()}\nDays remaining: ${remaining > 0 ? remaining : 0}${remaining < 0 ? ' (past due!)' : ''}`,
			stats: [
				{ label: 'Week', value: `${weeks}w ${dd}d` },
				{ label: 'Trimester', value: tri },
				{ label: 'Days to go', value: `${Math.max(0, remaining)}` },
				{ label: 'Progress', value: `${pct.toFixed(0)}%` }
			]
		};
	}
});

export const ovulation = q({
	slug: 'ovulation-calculator',
	name: 'Ovulation & Fertile Window Calculator',
	cat: 'health',
	tag: 'Next ovulation date and the 6-day fertile window from your cycle.',
	input: BARE,
	keywords: ['ovulation calculator', 'fertile window', 'ovulation date'],
	options: [
		{ id: 'lmp', label: 'First day of last period (YYYY-MM-DD)', type: 'text', default: '2026-12-01', placeholder: '2026-12-01' },
		{ id: 'cycle', label: 'Average cycle length (days)', type: 'number', default: 28, min: 21, max: 40 }
	],
	related: ['pregnancy-due-date-calculator', 'pregnancy-week-calculator', 'period-tracker', 'days-between-dates'],
	run: async ({ options }) => {
		const m = String(options.lmp).match(/^(\d{4})-(\d{2})-(\d{2})$/);
		if (!m) throw new Error('Enter the first day of your last period as YYYY-MM-DD.');
		const lmp = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
		const cyc = num(options.cycle, 'cycle', 28);
		const add = (d: Date, n: number) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };
		const ov = add(lmp, cyc - 14);
		const next = new Date(ov);
		while (next.getTime() < Date.now()) next.setDate(next.getDate() + cyc);
		const f = (d: Date) => d.toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' });
		return {
			text: `Cycle ${cyc} days · ovulation ≈ ${cyc - 14} days after LMP\n\nMost fertile window: ${f(add(next, -5))} → ${f(add(next, 1))}\nOvulation day: ${f(next)} (egg lives ~12–24 h)\nNext period: ${f(add(next, 14))}\n\nThe 5 days before ovulation plus ovulation day are the days pregnancy is most likely — sperm survive up to 5 days.`,
			stats: [
				{ label: 'Fertile window', value: `${f(add(next, -5))} → ${f(add(next, 1))}` },
				{ label: 'Ovulation', value: f(next) },
				{ label: 'Next period', value: f(add(next, 14)) },
				{ label: 'Cycle', value: `${cyc} days` }
			]
		};
	}
});

export const periodTracker = q({
	slug: 'period-tracker',
	name: 'Period & Ovulation Calendar (6 Cycles)',
	cat: 'health',
	tag: 'Predict your next six periods, fertile windows and ovulation days.',
	input: BARE,
	keywords: ['period calculator', 'next period date', 'menstrual cycle calendar'],
	options: [
		{ id: 'lmp', label: 'First day of last period (YYYY-MM-DD)', type: 'text', default: '2026-12-01', placeholder: '2026-12-01' },
		{ id: 'cycle', label: 'Cycle length (days)', type: 'number', default: 28, min: 21, max: 40 },
		{ id: 'period', label: 'Period duration (days)', type: 'number', default: 5, min: 1, max: 12 }
	],
	related: ['ovulation-calculator', 'pregnancy-due-date-calculator', 'pregnancy-week-calculator', 'days-between-dates'],
	run: async ({ options }) => {
		const m = String(options.lmp).match(/^(\d{4})-(\d{2})-(\d{2})$/);
		if (!m) throw new Error('Enter the first day of your last period as YYYY-MM-DD.');
		const lmp = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
		const cyc = num(options.cycle, 'cycle', 28);
		const len = num(options.period, 'period length', 5);
		const f = (d: Date) => d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
		const rows: [string, string, string, string][] = [];
		for (let i = 0; i < 6; i++) {
			const start = new Date(lmp); start.setDate(start.getDate() + i * cyc);
			const end = new Date(start); end.setDate(end.getDate() + len - 1);
			const ov = new Date(start); ov.setDate(ov.getDate() + cyc - 14);
			const fw = new Date(ov); fw.setDate(fw.getDate() - 5);
			rows.push([`Cycle ${i + 1}`, `${f(start)} – ${f(end)}`, f(ov), `${f(fw)} – ${f(new Date(ov.getTime() + 86400000))}`]);
		}
		return {
			text: `Cycle length ${cyc} days · period ${len} days\n\n${rows.map((r) => `${r[0]}: period ${r[1]} · ovulation ${r[2]} · fertile ${r[3]}`).join('\n')}\n\nPredictions assume a regular cycle — stress, travel and illness shift it.`,
			html: tableHtml(['Cycle', 'Period', 'Ovulation', 'Fertile window'], rows),
			stats: [
				{ label: 'Next period', value: rows[1]?.[1].split('–')[0].trim() ?? rows[0][1] },
				{ label: 'Cycle', value: `${cyc} days` },
				{ label: 'Period length', value: `${len} days` },
				{ label: 'Cycles predicted', value: '6' }
			]
		};
	}
});

export const heartRateZones = q({
	slug: 'heart-rate-zones-calculator',
	name: 'Heart Rate Zones Calculator',
	cat: 'health',
	tag: 'Max heart rate and training zones (fat burn → VO2 max) by age.',
	input: BARE,
	keywords: ['heart rate zones', 'max heart rate calculator', 'fat burning zone'],
	options: [
		{ id: 'age', label: 'Age', type: 'number', default: 30, min: 10, max: 100 },
		{ id: 'resting', label: 'Resting heart rate (bpm, optional)', type: 'number', default: 60, min: 30, max: 120 },
		{ id: 'method', label: 'Max HR formula', type: 'select', default: 'tanaka', options: [{ value: 'tanaka', label: 'Tanaka — 208 − 0.7 × age' }, { value: 'classic', label: 'Classic — 220 − age' }, { value: 'gulati', label: 'Gulati (women) — 206 − 0.88 × age' }] }
	],
	related: ['calories-burned-calculator', 'running-pace-calculator', 'tdee-calculator', 'bmi-calculator'],
	run: async ({ options }) => {
		const age = num(options.age, 'age');
		const rest = num(options.resting, 'resting HR', 60);
		const method = String(options.method);
		const max = method === 'classic' ? 220 - age : method === 'gulati' ? 206 - 0.88 * age : 208 - 0.7 * age;
		const hrr = max - rest;
		const zones = [
			{ name: 'Zone 1 — recovery', lo: 0.5, hi: 0.6 },
			{ name: 'Zone 2 — fat burn / endurance', lo: 0.6, hi: 0.7 },
			{ name: 'Zone 3 — aerobic', lo: 0.7, hi: 0.8 },
			{ name: 'Zone 4 — threshold', lo: 0.8, hi: 0.9 },
			{ name: 'Zone 5 — VO2 max', lo: 0.9, hi: 1.0 }
		].map((z) => ({ ...z, loBpm: Math.round(rest + hrr * z.lo), hiBpm: Math.round(rest + hrr * z.hi) }));
		return {
			text: `Max heart rate: ${Math.round(max)} bpm · resting ${rest} → heart-rate reserve ${Math.round(hrr)} bpm\n\n${zones.map((z) => `${z.name}: ${z.loBpm}–${z.hiBpm} bpm`).join('\n')}\n\nKarvonen method (resting HR included) is more personal than %-of-max alone.`,
			html: tableHtml(['Zone', 'BPM (Karvonen)', '% of max HR'], zones.map((z) => [z.name, `${z.loBpm}–${z.hiBpm}`, `${Math.round((z.loBpm / max) * 100)}–${Math.round((z.hiBpm / max) * 100)}%`])),
			stats: [
				{ label: 'Max HR', value: `${Math.round(max)} bpm` },
				{ label: 'Fat burn zone', value: `${zones[1].loBpm}–${zones[1].hiBpm} bpm` },
				{ label: 'Aerobic', value: `${zones[2].loBpm}–${zones[2].hiBpm} bpm` },
				{ label: 'Threshold', value: `${zones[3].loBpm}–${zones[3].hiBpm} bpm` }
			]
		};
	}
});

export const runningPace = q({
	slug: 'running-pace-calculator',
	name: 'Running Pace Calculator',
	cat: 'health',
	tag: 'Pace per km/mile from a distance and time — or finish time from a pace.',
	input: BARE,
	keywords: ['pace calculator', 'running pace', 'min per km'],
	options: [
		{ id: 'mode', label: 'Find…', type: 'select', default: 'pace', options: [{ value: 'pace', label: 'Pace from distance + time' }, { value: 'time', label: 'Time from distance + pace' }] },
		{ id: 'distance', label: 'Distance (km)', type: 'number', default: 10, min: 0.1, step: 0.1 },
		{ id: 'hours', label: 'Time — hours', type: 'number', default: 0, min: 0, max: 48 },
		{ id: 'minutes', label: 'Time — minutes', type: 'number', default: 55, min: 0, max: 59 },
		{ id: 'seconds', label: 'Time — seconds', type: 'number', default: 0, min: 0, max: 59 },
		{ id: 'paceMin', label: 'Pace to target (min/km)', type: 'number', default: 5.5, min: 2, max: 20, step: 0.05 }
	],
	related: ['heart-rate-zones-calculator', 'calories-burned-calculator', 'race-time-predictor', 'step-to-distance-calculator'],
	run: async ({ options }) => {
		const d = num(options.distance, 'distance');
		const fmtPace = (secPerKm: number) => `${Math.floor(secPerKm / 60)}:${String(Math.round(secPerKm % 60)).padStart(2, '0')} /km · ${Math.floor(secPerKm * 1.60934 / 60)}:${String(Math.round((secPerKm * 1.60934) % 60)).padStart(2, '0')} /mi`;
		if (String(options.mode) === 'time') {
			const pMin = num(options.paceMin, 'pace', 5.5);
			const totalSec = pMin * 60 * d;
			const h = Math.floor(totalSec / 3600), m = Math.floor((totalSec % 3600) / 60), s = Math.round(totalSec % 60);
			return {
				text: `${round(d, 2)} km at ${fmtPace(pMin * 60)}\n\nFinish time: ${h}h ${m}m ${s}s\nSpeed: ${round(d / (totalSec / 3600), 2)} km/h`,
				stats: [
					{ label: 'Finish time', value: `${h}h ${m}m ${s}s` },
					{ label: 'Pace', value: `${Math.floor(pMin)}:${String(Math.round((pMin % 1) * 60)).padStart(2, '0')} /km` },
					{ label: 'Speed', value: `${round(d / (totalSec / 3600), 2)} km/h` },
					{ label: 'Distance', value: `${d} km` }
				]
			};
		}
		const sec = num(options.hours, 'hours', 0) * 3600 + num(options.minutes, 'minutes', 0) * 60 + num(options.seconds, 'seconds', 0);
		if (sec <= 0) throw new Error('Enter a finish time in hours/minutes/seconds.');
		const perKm = sec / d;
		return {
			text: `${round(d, 2)} km in ${Math.floor(sec / 3600)}h ${Math.floor((sec % 3600) / 60)}m ${Math.round(sec % 60)}s\n\nPace: ${fmtPace(perKm)}\nAverage speed: ${round(d / (sec / 3600), 2)} km/h\nSplit per mile: ${Math.floor((perKm * 1.60934) / 60)}:${String(Math.round((perKm * 1.60934) % 60)).padStart(2, '0')}`,
			stats: [
				{ label: 'Pace /km', value: `${Math.floor(perKm / 60)}:${String(Math.round(perKm % 60)).padStart(2, '0')}` },
				{ label: 'Pace /mi', value: `${Math.floor((perKm * 1.60934) / 60)}:${String(Math.round((perKm * 1.60934) % 60)).padStart(2, '0')}` },
				{ label: 'Speed', value: `${round(d / (sec / 3600), 2)} km/h` },
				{ label: 'Distance', value: `${d} km` }
			]
		};
	}
});

export const racePredictor = q({
	slug: 'race-time-predictor',
	name: 'Race Time Predictor (Riegel Formula)',
	cat: 'health',
	tag: 'Predict 5K, 10K, half and full marathon times from a known race.',
	input: BARE,
	keywords: ['race time predictor', 'marathon predictor', 'riegel formula'],
	options: [
		{ id: 'dist', label: 'Known distance (km)', type: 'number', default: 5, min: 0.1, step: 0.1 },
		{ id: 'hours', label: 'Time — hours', type: 'number', default: 0, min: 0, max: 48 },
		{ id: 'minutes', label: 'Time — minutes', type: 'number', default: 25, min: 0, max: 59 },
		{ id: 'seconds', label: 'Time — seconds', type: 'number', default: 0, min: 0, max: 59 }
	],
	related: ['running-pace-calculator', 'heart-rate-zones-calculator', 'calories-burned-calculator', 'step-to-distance-calculator'],
	run: async ({ options }) => {
		const d1 = num(options.dist, 'distance');
		const t1 = num(options.hours, 'hours', 0) * 3600 + num(options.minutes, 'minutes', 0) * 60 + num(options.seconds, 'seconds', 0);
		if (t1 <= 0) throw new Error('Enter your known time.');
		const targets: [string, number][] = [['1 mile', 1.60934], ['5K', 5], ['10K', 10], ['Half marathon', 21.0975], ['Marathon', 42.195]];
		const f = (s: number) => `${Math.floor(s / 3600) ? Math.floor(s / 3600) + 'h ' : ''}${Math.floor((s % 3600) / 60)}m ${Math.round(s % 60)}s`;
		const rows = targets.map(([name, km]) => {
			const t = t1 * Math.pow(km / d1, 1.06);
			return [name, f(t), `${Math.floor((t / km) / 60)}:${String(Math.round((t / km) % 60)).padStart(2, '0')} /km`];
		});
		return {
			text: `From ${d1} km in ${f(t1)} (Riegel: T₂ = T₁ × (D₂/D₁)^1.06)\n\n${rows.map((r) => `${r[0].padEnd(14)} ${r[1]}  (${r[2]})`).join('\n')}\n\nAssumes comparable training and conditions.`,
			html: tableHtml(['Race', 'Predicted time', 'Pace'], rows),
			stats: [
				{ label: '10K', value: rows[2][1] },
				{ label: 'Half marathon', value: rows[3][1] },
				{ label: 'Marathon', value: rows[4][1] },
				{ label: 'Base', value: `${d1} km in ${f(t1)}` }
			]
		};
	}
});

export const macrosCalc = q({
	slug: 'macros-calculator',
	name: 'Macro Calculator (Protein / Carbs / Fat)',
	cat: 'health',
	tag: 'Split your daily calories into grams of protein, carbs and fat.',
	input: BARE,
	keywords: ['macro calculator', 'macronutrients', 'iifym calculator'],
	options: [
		{ id: 'gender', label: 'Sex', type: 'select', default: 'male', options: GENDER },
		{ id: 'age', label: 'Age', type: 'number', default: 30, min: 10, max: 120 },
		{ id: 'weight', label: 'Weight (kg)', type: 'number', default: 75, min: 20 },
		{ id: 'height', label: 'Height (cm)', type: 'number', default: 175, min: 100 },
		{ id: 'activity', label: 'Activity', type: 'select', default: '1.375', options: ACTIVITY },
		{ id: 'goal', label: 'Goal', type: 'select', default: 'cut', options: [{ value: 'cut', label: 'Fat loss (−20%)' }, { value: 'maintain', label: 'Maintain' }, { value: 'bulk', label: 'Muscle gain (+10%)' }] },
		{ id: 'split', label: 'Diet style', type: 'select', default: 'balanced', options: [{ value: 'balanced', label: 'Balanced (30/40/30)' }, { value: 'highprotein', label: 'High protein (40/35/25)' }, { value: 'lowcarb', label: 'Low carb (35/20/45)' }, { value: 'keto', label: 'Keto (25/5/70)' }] }
	],
	related: ['tdee-calculator', 'protein-intake-calculator', 'calorie-deficit-calculator', 'bmr-calculator'],
	run: async ({ options }) => {
		const male = String(options.gender) === 'male';
		const tdee = (10 * num(options.weight, 'weight') + 6.25 * num(options.height, 'height') - 5 * num(options.age, 'age') + (male ? 5 : -161)) * num(options.activity, 'activity', 1.375);
		const goal = String(options.goal);
		const kcal = Math.round(goal === 'cut' ? tdee * 0.8 : goal === 'bulk' ? tdee * 1.1 : tdee);
		const splits: Record<string, [number, number, number]> = { balanced: [30, 40, 30], highprotein: [40, 35, 25], lowcarb: [35, 20, 45], keto: [25, 5, 70] };
		const [pP, cP, fP] = splits[String(options.split)] ?? splits.balanced;
		const pG = (kcal * pP) / 100 / 4, cG = (kcal * cP) / 100 / 4, fG = (kcal * fP) / 100 / 9;
		return {
			text: `Target: ${kcal} kcal/day (TDEE ${Math.round(tdee)})\nSplit ${pP}/${cP}/${fP} (protein/carbs/fat)\n\nProtein: ${Math.round(pG)} g (${pP}%)\nCarbs: ${Math.round(cG)} g (${cP}%)\nFat: ${Math.round(fG)} g (${fP}%)\n\nProtein 4 kcal/g · carbs 4 kcal/g · fat 9 kcal/g. Check protein: ${round(pG / num(options.weight, 'weight'), 1)} g per kg bodyweight.`,
			stats: [
				{ label: 'Calories', value: `${kcal} kcal` },
				{ label: 'Protein', value: `${Math.round(pG)} g` },
				{ label: 'Carbs', value: `${Math.round(cG)} g` },
				{ label: 'Fat', value: `${Math.round(fG)} g` }
			]
		};
	}
});

export const proteinIntake = q({
	slug: 'protein-intake-calculator',
	name: 'Protein Intake Calculator',
	cat: 'health',
	tag: 'Daily protein target by bodyweight, goal and training level.',
	input: BARE,
	keywords: ['protein calculator', 'how much protein per day', 'protein intake'],
	options: [
		{ id: 'weight', label: 'Body weight (kg)', type: 'number', default: 70, min: 20 },
		{ id: 'goal', label: 'Goal / activity', type: 'select', default: 'active', options: [
			{ value: 'sedentary', label: 'Sedentary — 0.8 g/kg' },
			{ value: 'active', label: 'Active / regular exercise — 1.4 g/kg' },
			{ value: 'muscle', label: 'Building muscle — 1.8 g/kg' },
			{ value: 'cut', label: 'Cutting / fat loss — 2.0 g/kg' },
			{ value: 'athlete', label: 'Athlete — 2.2 g/kg' }
		] }
	],
	related: ['macros-calculator', 'tdee-calculator', 'lean-body-mass-calculator', 'calorie-deficit-calculator'],
	run: async ({ options }) => {
		const w = num(options.weight, 'weight');
		const rates: Record<string, number> = { sedentary: 0.8, active: 1.4, muscle: 1.8, cut: 2.0, athlete: 2.2 };
		const r = rates[String(options.goal)] ?? 1.4;
		const g = w * r;
		return {
			text: `${w} kg × ${r} g/kg = ${Math.round(g)} g protein/day\n\nThat's ≈ ${Math.round(g / 4)} kcal from protein, about ${Math.round(g / 4)} g per meal across 4 meals.\nFood equivalents: ${Math.round(g / 31)} chicken breasts (100 g = 31 g) or ${Math.round(g / 6)} eggs (1 egg ≈ 6 g) or ${Math.round(g / 8)} cups of dal (1 cup ≈ 8–9 g).\n\nFor most healthy adults 1.2–2.0 g/kg is safe; kidney disease needs individual advice.`,
			stats: [
				{ label: 'Protein / day', value: `${Math.round(g)} g` },
				{ label: 'Per kg', value: `${r} g` },
				{ label: 'Per meal (4×)', value: `${Math.round(g / 4)} g` },
				{ label: 'Calories from protein', value: `${Math.round(g * 4)} kcal` }
			]
		};
	}
});

export const caloriesBurned = q({
	slug: 'calories-burned-calculator',
	name: 'Calories Burned Calculator (MET)',
	cat: 'health',
	tag: 'Calories burned by activity from MET values, weight and duration.',
	input: BARE,
	keywords: ['calories burned calculator', 'met calculator', 'exercise calories'],
	options: [
		{ id: 'activity', label: 'Activity', type: 'select', default: '6', options: [
			{ value: '3.5', label: 'Walking 5 km/h (3.5 MET)' },
			{ value: '5', label: 'Cycling leisure (5 MET)' },
			{ value: '6', label: 'Jogging 8 km/h (6 MET)' },
			{ value: '7.3', label: 'Badminton / yoga power (7.3 MET)' },
			{ value: '8', label: 'Running 9.6 km/h (8 MET)' },
			{ value: '9.8', label: 'Running 11 km/h (9.8 MET)' },
			{ value: '6.8', label: 'Football (6.8 MET)' },
			{ value: '10.3', label: 'Skipping / HIIT (10.3 MET)' },
			{ value: '11', label: 'Running 13 km/h (11 MET)' },
			{ value: '4.3', label: 'Gardening (4.3 MET)' },
			{ value: '5.5', label: 'Weight training, vigorous (5.5 MET)' },
			{ value: '7.5', label: 'Swimming laps (7.5 MET)' }
		] },
		{ id: 'weight', label: 'Weight (kg)', type: 'number', default: 70, min: 20 },
		{ id: 'minutes', label: 'Duration (minutes)', type: 'number', default: 45, min: 1, max: 600 }
	],
	related: ['tdee-calculator', 'heart-rate-zones-calculator', 'step-to-distance-calculator', 'running-pace-calculator'],
	run: async ({ options }) => {
		const met = num(options.activity, 'activity', 6);
		const w = num(options.weight, 'weight');
		const min = num(options.minutes, 'minutes');
		const kcal = (met * 3.5 * w / 200) * min;
		return {
			text: `MET ${met} × 3.5 × ${w} kg ÷ 200 × ${min} min = ${Math.round(kcal)} kcal\n\nPer minute: ${round(kcal / min, 1)} kcal · Per hour: ${Math.round((kcal / min) * 60)} kcal\nAs a share of a 2,000 kcal day: ${((kcal / 2000) * 100).toFixed(0)}%\n\nMET = metabolic equivalent: 1 MET is resting. Compendium values are averages — individual burn varies ±20%.`,
			stats: [
				{ label: 'Calories burned', value: `${Math.round(kcal)} kcal` },
				{ label: 'Per minute', value: `${round(kcal / min, 1)} kcal` },
				{ label: 'MET', value: String(met) },
				{ label: 'Time', value: `${min} min` }
			]
		};
	}
});

export const stepCalc = q({
	slug: 'step-to-distance-calculator',
	name: 'Steps to Distance & Calories',
	cat: 'health',
	tag: 'Convert steps to km/miles, time and calories burned by stride length.',
	input: BARE,
	keywords: ['steps to km', 'step calculator', '10000 steps calories'],
	options: [
		{ id: 'steps', label: 'Steps', type: 'number', default: 10000, min: 0 },
		{ id: 'height', label: 'Height (cm)', type: 'number', default: 170, min: 100 },
		{ id: 'gender', label: 'Sex', type: 'select', default: 'male', options: GENDER },
		{ id: 'weight', label: 'Weight (kg)', type: 'number', default: 70, min: 20 },
		{ id: 'cadence', label: 'Walking pace (steps/min)', type: 'number', default: 100, min: 60, max: 180 }
	],
	related: ['calories-burned-calculator', 'running-pace-calculator', 'tdee-calculator', 'heart-rate-zones-calculator'],
	run: async ({ options }) => {
		const steps = num(options.steps, 'steps', 0);
		const h = num(options.height, 'height');
		const male = String(options.gender) === 'male';
		const stride = h * (male ? 0.415 : 0.413); // cm per step
		const km = (steps * stride) / 100000;
		const time = steps / Math.max(60, num(options.cadence, 'cadence', 100));
		const kcal = km * num(options.weight, 'weight', 70) * 0.5;
		return {
			text: `${fmt(steps, 0)} steps · stride ≈ ${round(stride, 0)} cm (${male ? '0.415' : '0.413'} × height)\n\nDistance: ${round(km, 2)} km (${round(km / 1.60934, 2)} miles)\nTime: ${Math.floor(time / 60)}h ${Math.round(time % 60)}m\nCalories: ≈ ${Math.round(kcal)} kcal\n\n10,000 steps ≈ ${round(10000 * stride / 100000, 1)} km and roughly ${Math.round(10000 * stride / 100000 * num(options.weight, 'weight', 70) * 0.5)} kcal for your body.`,
			stats: [
				{ label: 'Distance', value: `${round(km, 2)} km` },
				{ label: 'Miles', value: `${round(km / 1.60934, 2)}` },
				{ label: 'Calories', value: `${Math.round(kcal)} kcal` },
				{ label: 'Time', value: `${Math.floor(time / 60)}h ${Math.round(time % 60)}m` }
			]
		};
	}
});

export const sleepDebt = q({
	slug: 'sleep-debt-calculator',
	name: 'Sleep Debt Calculator',
	cat: 'health',
	tag: 'How many hours of sleep you owe from a week of short nights.',
	input: { mode: 'text', label: 'Hours slept each night (last 7 nights, comma/newline separated)', placeholder: '6.5, 7, 5.5, 8, 6, 7.5, 6' },
	keywords: ['sleep debt calculator', 'sleep tracker', 'hours of sleep needed'],
	options: [
		{ id: 'need', label: 'Your nightly sleep need (hours)', type: 'number', default: 8, min: 4, max: 12, step: 0.5 }
	],
	related: ['sleep-calculator', 'caffeine-calculator', 'bac-calculator', 'water-intake-calculator'],
	run: async ({ text, options }) => {
		const need = num(options.need, 'sleep need', 8);
		const nights = text.split(/[\s,;]+/).map(Number).filter((n) => isFinite(n) && n >= 0 && n < 24);
		if (!nights.length) throw new Error('Enter hours slept per night, e.g. 6.5, 7, 8.');
		const total = nights.reduce((s, x) => s + x, 0);
		const avg = total / nights.length;
		const debt = Math.max(0, need * nights.length - total);
		return {
			text: `${nights.length} nights · target ${need} h/night\nAverage: ${round(avg, 2)} h · Total: ${round(total, 1)} h vs ${round(need * nights.length, 1)} h needed\n\nSleep debt: ${round(debt, 1)} hours${debt > 0 ? ` — roughly ${Math.ceil(debt / 12)} recovery nights of 10 h, or add ${round(debt / 7, 1)} h per night for a week` : ' — none, nicely done.'}\n\nBest: 7–9 h consistently. You cannot fully repay a chronic debt with one weekend lie-in.`,
			stats: [
				{ label: 'Sleep debt', value: `${round(debt, 1)} h` },
				{ label: 'Average', value: `${round(avg, 2)} h/night` },
				{ label: 'Nights tracked', value: `${nights.length}` },
				{ label: 'Target', value: `${need} h` }
			]
		};
	}
});

export const bacCalc = q({
	slug: 'bac-calculator',
	name: 'Blood Alcohol Content (BAC) Estimator',
	cat: 'health',
	tag: 'Widmark BAC estimate from drinks, weight, sex and elapsed time.',
	input: BARE,
	keywords: ['bac calculator', 'blood alcohol content', 'how drunk am i'],
	options: [
		{ id: 'drinks', label: 'Standard drinks (30 ml spirits / 330 ml beer / 150 ml wine)', type: 'number', default: 3, min: 0, step: 0.5 },
		{ id: 'weight', label: 'Body weight (kg)', type: 'number', default: 70, min: 30 },
		{ id: 'gender', label: 'Sex', type: 'select', default: 'male', options: GENDER },
		{ id: 'hours', label: 'Hours since first drink', type: 'number', default: 3, min: 0, step: 0.25 }
	],
	related: ['sleep-debt-calculator', 'water-intake-calculator', 'caffeine-calculator', 'tdee-calculator'],
	run: async ({ options }) => {
		const drinks = num(options.drinks, 'drinks', 0);
		const w = num(options.weight, 'weight');
		const r = String(options.gender) === 'male' ? 0.68 : 0.55;
		const h = num(options.hours, 'hours', 0);
		const grams = drinks * 14; // one standard drink ≈ 14 g pure alcohol
		const bac = Math.max(0, grams / (w * r) - 0.015 * h);
		const hrsToSober = bac / 0.015;
		const level = bac < 0.02 ? 'Sober' : bac < 0.05 ? 'Subclinical' : bac < 0.08 ? 'Euphoric / impaired' : bac < 0.15 ? 'Legally drunk in India (≥0.03%) / US (≥0.08%)' : 'Severely impaired';
		return {
			text: `Estimated BAC: ${bac.toFixed(3)}% (${round(bac * 100, 1)} mg/100 ml)\n${level}\n\nTime to zero: ≈ ${hrsToSober.toFixed(1)} hours (body clears ~0.015%/hour)\n\nWidmark estimate (14 g per standard drink, r=${r}). Tolerance, food and medication change the real value. Legal limits: India 0.03% · US/UK 0.08% · never drive after drinking.`,
			stats: [
				{ label: 'BAC', value: `${bac.toFixed(3)}%` },
				{ label: 'Hours to sober', value: `${hrsToSober.toFixed(1)} h` },
				{ label: 'Drinks', value: `${drinks}` },
				{ label: 'Status', value: level }
			]
		};
	}
});

export const bloodPressure = q({
	slug: 'blood-pressure-checker',
	name: 'Blood Pressure Category Checker',
	cat: 'health',
	tag: 'Classify a systolic/diastolic reading using ACC/AHA and WHO limits.',
	input: BARE,
	keywords: ['blood pressure chart', 'bp category', 'is my blood pressure normal'],
	options: [
		{ id: 'sys', label: 'Systolic (top number, mmHg)', type: 'number', default: 122, min: 40, max: 300 },
		{ id: 'dia', label: 'Diastolic (bottom number, mmHg)', type: 'number', default: 78, min: 20, max: 200 },
		{ id: 'pulse', label: 'Pulse (bpm, optional)', type: 'number', default: 72, min: 30, max: 220 }
	],
	related: ['heart-rate-zones-calculator', 'bmi-calculator', 'water-intake-calculator', 'sleep-debt-calculator'],
	run: async ({ options }) => {
		const s = num(options.sys, 'systolic');
		const d = num(options.dia, 'diastolic');
		const pulse = num(options.pulse, 'pulse', 0);
		const cat = s < 90 || d < 60 ? 'Low (hypotension)' : s < 120 && d < 80 ? 'Normal' : s < 130 && d < 80 ? 'Elevated' : (s < 140 && d < 90) ? 'Stage 1 hypertension (ACC/AHA: 130–139/80–89)' : s >= 180 || d >= 120 ? 'Hypertensive crisis — seek medical care now' : s >= 140 || d >= 90 ? 'Stage 2 hypertension (≥140/90)' : 'Elevated';
		const map = (s - d) + pulse; void map;
		return {
			text: `${s}/${d} mmHg${pulse ? ` · pulse ${pulse} bpm` : ''}\n\nCategory: ${cat}\n\nACC/AHA: Normal <120/80 · Elevated 120–129/<80 · Stage 1 130–139/80–89 · Stage 2 ≥140/90 · Crisis >180/120.\nTake 2–3 readings a minute apart, seated and rested 5 minutes. One reading is not a diagnosis.`,
			stats: [
				{ label: 'Category', value: cat },
				{ label: 'Reading', value: `${s}/${d}` },
				{ label: 'Pulse pressure', value: `${s - d} mmHg` },
				{ label: 'Pulse', value: pulse ? `${pulse} bpm` : '—' }
			]
		};
	}
});

export const a1cConverter = q({
	slug: 'a1c-calculator',
	name: 'A1C to Average Glucose Converter',
	cat: 'health',
	tag: 'Convert HbA1c % to estimated average glucose (eAG) mg/dL and mmol/L.',
	input: BARE,
	keywords: ['a1c converter', 'hba1c to glucose', 'estimated average glucose'],
	options: [
		{ id: 'mode', label: 'Convert…', type: 'select', default: 'a1c', options: [{ value: 'a1c', label: 'A1C (%) → eAG' }, { value: 'glucose', label: 'Average glucose (mg/dL) → A1C' }] },
		{ id: 'a1c', label: 'HbA1c (%)', type: 'number', default: 6.4, min: 3, max: 20, step: 0.1 },
		{ id: 'glucose', label: 'Average glucose (mg/dL)', type: 'number', default: 130, min: 40, max: 600 }
	],
	related: ['bmi-calculator', 'blood-pressure-checker', 'water-intake-calculator', 'tdee-calculator'],
	run: async ({ options }) => {
		if (String(options.mode) === 'glucose') {
			const g = num(options.glucose, 'glucose');
			const a = (g + 46.7) / 28.7;
			return {
				text: `Average glucose ${g} mg/dL (${round(g / 18.0182, 1)} mmol/L) → HbA1c ${a.toFixed(1)}%\n${a < 5.7 ? 'Normal range (<5.7%)' : a < 6.5 ? 'Prediabetes range (5.7–6.4%)' : 'Diabetes range (≥6.5%)'}`,
				stats: [
					{ label: 'A1C', value: `${a.toFixed(1)}%` },
					{ label: 'Glucose', value: `${g} mg/dL` },
					{ label: 'mmol/L', value: `${round(g / 18.0182, 1)}` },
					{ label: 'Range', value: a < 5.7 ? 'Normal' : a < 6.5 ? 'Prediabetes' : 'Diabetes' }
				]
			};
		}
		const a = num(options.a1c, 'A1C');
		const eag = 28.7 * a - 46.7;
		return {
			text: `HbA1c ${a}% → eAG ${Math.round(eag)} mg/dL (${round(eag / 18.0182, 1)} mmol/L)\nFormula: eAG = 28.7 × A1C − 46.7 (ADAG study)\n${a < 5.7 ? 'Normal (<5.7%)' : a < 6.5 ? 'Prediabetes (5.7–6.4%) — lifestyle changes can reverse it' : 'Diabetes range (≥6.5%) — consult a physician'}\n\nA1C reflects ~2–3 months of average glucose.`,
			stats: [
				{ label: 'eAG', value: `${Math.round(eag)} mg/dL` },
				{ label: 'mmol/L', value: `${round(eag / 18.0182, 1)} mmol/L` },
				{ label: 'A1C', value: `${a}%` },
				{ label: 'Range', value: a < 5.7 ? 'Normal' : a < 6.5 ? 'Prediabetes' : 'Diabetes' }
			]
		};
	}
});

export const waistHip = q({
	slug: 'waist-hip-ratio-calculator',
	name: 'Waist-to-Hip Ratio Calculator',
	cat: 'health',
	tag: 'WHR and waist-to-height ratio — quick central-obesity risk checks.',
	input: BARE,
	keywords: ['waist to hip ratio', 'waist to height ratio', 'central obesity'],
	options: [
		{ id: 'waist', label: 'Waist (cm)', type: 'number', default: 85, min: 40 },
		{ id: 'hip', label: 'Hip (cm)', type: 'number', default: 100, min: 50 },
		{ id: 'height', label: 'Height (cm)', type: 'number', default: 170, min: 100 },
		{ id: 'gender', label: 'Sex', type: 'select', default: 'male', options: GENDER }
	],
	related: ['body-fat-calculator', 'bmi-calculator', 'lean-body-mass-calculator', 'ideal-weight-calculator'],
	run: async ({ options }) => {
		const w = num(options.waist, 'waist');
		const h = num(options.hip, 'hip');
		const ht = num(options.height, 'height');
		const male = String(options.gender) === 'male';
		const whr = w / h;
		const whtr = w / ht;
		const risk = male ? (whr < 0.9 ? 'Low' : whr < 0.95 ? 'Moderate' : 'High') : (whr < 0.8 ? 'Low' : whr < 0.85 ? 'Moderate' : 'High');
		const whtrRisk = whtr < 0.4 ? 'Slim' : whtr < 0.5 ? 'Healthy' : whtr < 0.6 ? 'Increased risk' : 'High risk';
		return {
			text: `Waist-to-hip ratio: ${whr.toFixed(2)} → ${risk} risk (${male ? 'men: low <0.90' : 'women: low <0.80'})\nWaist-to-height ratio: ${whtr.toFixed(2)} → ${whtrRisk} (keep below 0.5)\n\nWaist ${w} cm · hip ${h} cm · height ${ht} cm. WHtR under 0.5 is the simplest rule: your waist should be less than half your height.`,
			stats: [
				{ label: 'WHR', value: whr.toFixed(2) },
				{ label: 'WHR risk', value: risk },
				{ label: 'Waist : height', value: whtr.toFixed(2) },
				{ label: 'WHtR status', value: whtrRisk }
			]
		};
	}
});

export const caffeineCalc = q({
	slug: 'caffeine-calculator',
	name: 'Caffeine Intake & Cut-off Calculator',
	cat: 'health',
	tag: 'Daily caffeine from your cups and the last time to drink it before bed.',
	input: BARE,
	keywords: ['caffeine calculator', 'caffeine half life', 'coffee cutoff'],
	options: [
		{ id: 'cups', label: 'Cups of filter coffee', type: 'number', default: 2, min: 0, max: 20 },
		{ id: 'chai', label: 'Cups of tea / chai', type: 'number', default: 1, min: 0, max: 20 },
		{ id: 'energy', label: 'Energy drinks', type: 'number', default: 0, min: 0, max: 10 },
		{ id: 'cola', label: 'Colas / soft drinks', type: 'number', default: 0, min: 0, max: 20 },
		{ id: 'bed', label: 'Bedtime (HH:MM, 24h)', type: 'text', default: '23:00' },
		{ id: 'weight', label: 'Weight (kg)', type: 'number', default: 70, min: 30 }
	],
	related: ['sleep-calculator', 'sleep-debt-calculator', 'water-intake-calculator', 'heart-rate-zones-calculator'],
	run: async ({ options }) => {
		const mg = num(options.cups, 'cups', 0) * 95 + num(options.chai, 'chai', 0) * 40 + num(options.energy, 'energy', 0) * 80 + num(options.cola, 'cola', 0) * 35;
		const m = String(options.bed).match(/^(\d{1,2}):(\d{2})$/);
		const bed = m ? Number(m[1]) * 60 + Number(m[2]) : 23 * 60;
		const cutoff = bed - 8 * 60; // 5 half-lives ≈ 8h to drop ~97%
		const half = 5; // hours
		const atBed = mg * Math.pow(0.5, 8 / half);
		const limit = 400;
		return {
			text: `Estimated caffeine today: ${Math.round(mg)} mg (limit for healthy adults: 400 mg)\nPer kg: ${round(mg / num(options.weight, 'weight', 70), 2)} mg/kg${mg > limit ? ' — above the 400 mg guideline' : ''}\n\nHalf-life ≈ 5 h → about ${Math.round(atBed)} mg still in your system at bedtime.\nLast caffeine time for ≤50 mg at bedtime: ${String(Math.floor(((cutoff % 1440) + 1440) % 1440 / 60)).padStart(2, '0')}:${String(((cutoff % 60) + 60) % 60).padStart(2, '0')}\n\nValues: filter coffee 95 mg · chai 40 mg · energy drink 80 mg · cola 35 mg per serve.`,
			stats: [
				{ label: 'Caffeine', value: `${Math.round(mg)} mg` },
				{ label: 'At bedtime', value: `≈ ${Math.round(atBed)} mg` },
				{ label: 'Cut-off time', value: `${String(Math.floor(((cutoff % 1440) + 1440) % 1440 / 60)).padStart(2, '0')}:${String(((cutoff % 60) + 60) % 60).padStart(2, '0')}` },
				{ label: 'mg/kg', value: `${round(mg / num(options.weight, 'weight', 70), 2)}` }
			]
		};
	}
});

export const smokingCost = q({
	slug: 'smoking-cost-calculator',
	name: 'Smoking Cost Calculator',
	cat: 'health',
	tag: 'What smoking costs per year, decade and by retirement — and life regained.',
	input: BARE,
	keywords: ['smoking cost calculator', 'cost of cigarettes', 'quit smoking savings'],
	options: [
		{ id: 'perday', label: 'Cigarettes per day', type: 'number', default: 10, min: 0, max: 100 },
		{ id: 'pack', label: 'Price per pack of 20 (₹)', type: 'number', default: 350, min: 1 },
		{ id: 'years', label: 'Years you have smoked', type: 'number', default: 5, min: 0, max: 70 },
		{ id: 'age', label: 'Your age', type: 'number', default: 30, min: 10, max: 100 }
	],
	related: ['caffeine-calculator', 'bac-calculator', 'sleep-debt-calculator', 'tdee-calculator'],
	run: async ({ options }) => {
		const pd = num(options.perday, 'cigarettes per day', 0);
		const pack = num(options.pack, 'pack price');
		const yrs = num(options.years, 'years', 0);
		const age = num(options.age, 'age', 30);
		const daily = (pd / 20) * pack;
		const yearly = daily * 365;
		const at60 = yearly * Math.max(0, 60 - age);
		const total = yearly * yrs;
		const regains = (pd ** 0.5) * 1.5; // rough life-expectancy estimate
		return {
			text: `${pd} cigarettes/day at ₹${fmt(pack, 0)}/pack\n\nDaily: ₹${fmt(daily, 0)} · Monthly: ₹${fmt(daily * 30, 0)} · Yearly: ₹${fmt(yearly, 0)}\nAlready spent (${yrs} yrs): ₹${fmt(total, 0)}\nIf you quit today, by age 60 you'd keep: ₹${fmt(at60, 0)}\nInvested at 12% a year, that yearly spend would grow to ≈ ₹${fmt(yearly * ((Math.pow(1.12, Math.max(1, 60 - age)) - 1) / 0.12), 0)} by 60.\n\nHealth: smoking costs roughly ${regains.toFixed(1)} years of life at this level; risk starts falling within 24 h of quitting.`,
			stats: [
				{ label: 'Per year', value: `₹${fmt(yearly, 0)}` },
				{ label: 'Spent so far', value: `₹${fmt(total, 0)}` },
				{ label: 'Cost to age 60', value: `₹${fmt(at60, 0)}` },
				{ label: 'Life lost ≈', value: `${regains.toFixed(1)} years` }
			]
		};
	}
});

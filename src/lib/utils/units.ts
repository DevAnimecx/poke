export interface UnitDef {
	id: string;
	label: string;
	toBase: number; // multiply by this to get base unit
}

export const UNIT_CATEGORIES: Record<string, { name: string; units: UnitDef[] }> = {
	length: {
		name: 'Length',
		units: [
			{ id: 'mm', label: 'Millimeters (mm)', toBase: 0.001 },
			{ id: 'cm', label: 'Centimeters (cm)', toBase: 0.01 },
			{ id: 'm', label: 'Meters (m)', toBase: 1 },
			{ id: 'km', label: 'Kilometers (km)', toBase: 1000 },
			{ id: 'in', label: 'Inches (in)', toBase: 0.0254 },
			{ id: 'ft', label: 'Feet (ft)', toBase: 0.3048 },
			{ id: 'yd', label: 'Yards (yd)', toBase: 0.9144 },
			{ id: 'mi', label: 'Miles (mi)', toBase: 1609.344 }
		]
	},
	weight: {
		name: 'Weight',
		units: [
			{ id: 'mg', label: 'Milligrams (mg)', toBase: 1e-6 },
			{ id: 'g', label: 'Grams (g)', toBase: 0.001 },
			{ id: 'kg', label: 'Kilograms (kg)', toBase: 1 },
			{ id: 't', label: 'Tonnes (t)', toBase: 1000 },
			{ id: 'oz', label: 'Ounces (oz)', toBase: 0.0283495 },
			{ id: 'lb', label: 'Pounds (lb)', toBase: 0.453592 }
		]
	},
	temp: {
		name: 'Temperature',
		units: [
			{ id: 'c', label: 'Celsius (°C)', toBase: 1 },
			{ id: 'f', label: 'Fahrenheit (°F)', toBase: 1 },
			{ id: 'k', label: 'Kelvin (K)', toBase: 1 }
		]
	},
	data: {
		name: 'Digital storage',
		units: [
			{ id: 'b', label: 'Bytes (B)', toBase: 1 },
			{ id: 'kb', label: 'Kilobytes (KB)', toBase: 1024 },
			{ id: 'mb', label: 'Megabytes (MB)', toBase: 1024 ** 2 },
			{ id: 'gb', label: 'Gigabytes (GB)', toBase: 1024 ** 3 },
			{ id: 'tb', label: 'Terabytes (TB)', toBase: 1024 ** 4 },
			{ id: 'kib', label: 'Kibibits (Kib)', toBase: 128 },
			{ id: 'mib', label: 'Mebibits (Mib)', toBase: 131072 }
		]
	},
	speed: {
		name: 'Speed',
		units: [
			{ id: 'ms', label: 'Meters/second (m/s)', toBase: 1 },
			{ id: 'kmh', label: 'Kilometers/hour (km/h)', toBase: 0.277778 },
			{ id: 'mph', label: 'Miles/hour (mph)', toBase: 0.44704 },
			{ id: 'kn', label: 'Knots (kn)', toBase: 0.514444 }
		]
	},
	time: {
		name: 'Time',
		units: [
			{ id: 'ms', label: 'Milliseconds (ms)', toBase: 0.001 },
			{ id: 's', label: 'Seconds (s)', toBase: 1 },
			{ id: 'min', label: 'Minutes (min)', toBase: 60 },
			{ id: 'h', label: 'Hours (h)', toBase: 3600 },
			{ id: 'd', label: 'Days (d)', toBase: 86400 },
			{ id: 'wk', label: 'Weeks (wk)', toBase: 604800 }
		]
	}
};

const toC = (v: number, id: string) => (id === 'f' ? ((v - 32) * 5) / 9 : id === 'k' ? v - 273.15 : v);
const fromC = (v: number, id: string) => (id === 'f' ? (v * 9) / 5 + 32 : id === 'k' ? v + 273.15 : v);

export function convertUnits(category: string, from: string, to: string, value: number) {
	const cat = UNIT_CATEGORIES[category] || UNIT_CATEGORIES.length;
	const fu = cat.units.find((u) => u.id === from);
	const tu = cat.units.find((u) => u.id === to);
	if (!fu || !tu) throw new Error('Unknown unit. Pick a From and To unit.');
	let result: number;
	if (category === 'temp') {
		result = fromC(toC(value, fu.id), tu.id);
	} else {
		result = (value * fu.toBase) / tu.toBase;
	}
	const pretty = (n: number) => {
		if (Math.abs(n) >= 1e12 || (Math.abs(n) < 1e-6 && n !== 0)) return n.toExponential(4);
		return parseFloat(n.toPrecision(8)).toLocaleString(undefined, { maximumFractionDigits: 6 });
	};
	return {
		text: `${pretty(value)} ${fu.label} = ${pretty(result)} ${tu.label}`,
		stats: [
			{ label: 'Result', value: `${pretty(result)} ${tu.id}` },
			{ label: 'Input', value: `${pretty(value)} ${fu.id}` }
		]
	};
}

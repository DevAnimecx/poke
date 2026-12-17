import { describe, expect, it, beforeAll } from 'vitest';

// Vitest runs in node — give the storage helpers an in-memory shim to exercise.
const store: Record<string, Record<string, string>> = { local: {}, session: {} };
const fake = (bucket: Record<string, string>) => ({
	getItem: (k: string) => (k in bucket ? bucket[k] : null),
	setItem: (k: string, v: string) => { bucket[k] = String(v); },
	removeItem: (k: string) => { delete bucket[k]; },
	clear: () => { for (const k of Object.keys(bucket)) delete bucket[k]; },
	key: (i: number) => Object.keys(bucket)[i] ?? null,
	get length() { return Object.keys(bucket).length; }
});
beforeAll(() => {
	if (typeof (globalThis as any).localStorage === 'undefined') {
		(globalThis as any).localStorage = fake(store.local);
		(globalThis as any).sessionStorage = fake(store.session);
	}
});
import { classifyError, storageHealthy, readDiag, pushDiag, clearDiag, recentlyAutoReloaded, safeSet, safeGet } from '$lib/selfheal';
import { nf, nice, pct, quantile, zFromP } from '$lib/tools/defs/extra/stats';

describe('self-healing helpers', () => {
	it('classifies errors into the useful buckets', () => {
		expect(classifyError('ResizeObserver loop limit exceeded')).toBe('benign');
		expect(classifyError('Script error.')).toBe('benign');
		expect(classifyError('Out of memory: Array buffer allocation failed')).toBe('memory');
		expect(classifyError('Failed to fetch dynamically imported module: /_app/chunk-abc.js')).toBe('chunk');
		expect(classifyError('QuotaExceededError: storage full')).toBe('storage');
		expect(classifyError('Failed to fetch')).toBe('network');
		expect(classifyError('Cannot read properties of undefined')).toBe('unknown');
	});

	it('storage probe never throws', () => {
		const r = storageHealthy();
		expect(typeof r.local).toBe('boolean');
		expect(typeof r.session).toBe('boolean');
		expect(r.local).toBe(true); // in-memory shim installed above
	});

	it('safeSet / safeGet round-trip', () => {
		expect(safeSet('poke-test-key', 'hello')).toBe(true);
		expect(safeGet('poke-test-key')).toBe('hello');
		localStorage.removeItem('poke-test-key');
	});

	it('diagnostic ring buffer keeps entries', () => {
		clearDiag();
		pushDiag('error', 'first oops');
		pushDiag('heal', 'did a thing');
		const d = readDiag();
		expect(d.length).toBe(2);
		expect(d[0].msg).toBe('first oops');
		expect(d[1].kind).toBe('heal');
		clearDiag();
		expect(readDiag().length).toBe(0);
	});

	it('auto-reload guard is false before any reload is marked', () => {
		expect(recentlyAutoReloaded()).toBe(false);
	});
});

describe('numeric helpers for the new tools', () => {
	it('nf parses and validates', () => {
		expect(nf('8.2', 'CGPA')).toBe(8.2);
		expect(nf('1,200', 'marks')).toBe(1200);
		expect(nf(undefined, 'x', 5)).toBe(5);
		expect(() => nf('', 'CGPA')).toThrow(/Enter CGPA/);
		expect(() => nf('abc', 'marks')).toThrow(/must be a number/);
	});

	it('nice / pct', () => {
		expect(nice(8.2 * 9.5, 1)).toBe('77.9');
		expect(pct(45, 60)).toBeCloseTo(75);
		expect(pct(1, 0)).toBe(0);
	});

	it('quantile interpolates', () => {
		const q = quantile([1, 2, 3, 4, 5], 0.5);
		expect(q).toBe(3);
		expect(quantile([10, 20], 0.25)).toBe(12.5);
	});

	it('zFromP is sane at the extremes', () => {
		expect(zFromP(50)).toBe(0);
		expect(zFromP(97.5)).toBeGreaterThan(1.5);
		expect(zFromP(2.5)).toBeLessThan(-1.5);
	});
});

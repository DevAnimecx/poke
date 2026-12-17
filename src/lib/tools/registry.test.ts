import { describe, expect, it } from 'vitest';
import { allTools, getTool, CATEGORIES } from './engine';
import './index';
import { detectFromBytes } from '$lib/utils/detect';
import { formatBytes, pctDelta } from '$lib/utils/format';
import { convertUnits } from '$lib/utils/units';
import { parseCsv, toCsv } from '$lib/tools/defs/data/index';

describe('tool registry', () => {
	const tools = allTools();

	it('has a healthy number of tools', () => {
		expect(tools.length).toBeGreaterThanOrEqual(95);
	});

	it('has unique slugs', () => {
		const slugs = tools.map((t) => t.slug);
		expect(new Set(slugs).size).toBe(slugs.length);
	});

	it('every tool has required metadata', () => {
		for (const t of tools) {
			expect(t.name.length, t.slug).toBeGreaterThan(2);
			expect(t.tagline.length, t.slug).toBeGreaterThan(8);
			expect(t.description.length, t.slug).toBeGreaterThan(40);
			expect(t.answer.split(/\s+/).length, t.slug).toBeGreaterThan(20);
			expect(CATEGORIES.some((c) => c.id === t.category), `${t.slug} category`).toBe(true);
			expect(typeof t.run, t.slug).toBe('function');
		}
	});

	it('slugs are URL safe', () => {
		for (const t of tools) expect(t.slug, t.slug).toMatch(/^[a-z0-9-]+$/);
	});

	it('every category has tools', () => {
		for (const c of CATEGORIES) {
			expect(tools.filter((t) => t.category === c.id).length, c.id).toBeGreaterThan(0);
		}
	});

	it('all related links point at existing tools', () => {
		const missing: string[] = [];
		for (const t of tools) for (const r of t.related ?? []) if (!getTool(r)) missing.push(`${t.slug} → ${r}`);
		expect(missing).toEqual([]);
	});
});

describe('magic-byte detection', () => {
	it('detects PDF', () => {
		const d = detectFromBytes(new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x2d, 0x31, 0x2e, 0x37]));
		expect(d.mime).toBe('application/pdf');
		expect(d.via).toBe('magic');
	});
	it('detects PNG', () => {
		const d = detectFromBytes(new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0]));
		expect(d.ext).toBe('png');
	});
	it('detects JPEG', () => {
		expect(detectFromBytes(new Uint8Array([0xff, 0xd8, 0xff, 0xe0])).ext).toBe('jpg');
	});
	it('detects ZIP', () => {
		expect(detectFromBytes(new Uint8Array([0x50, 0x4b, 0x03, 0x04, 0, 0])).category).toBe('archive');
	});
	it('sniffs DOCX inside ZIP', () => {
		const b = new Uint8Array(200);
		b.set([0x50, 0x4b, 0x03, 0x04]);
		b.set(new TextEncoder().encode('word/document.xml'), 30);
		expect(detectFromBytes(b).ext).toBe('docx');
	});
	it('detects HEIC from ftyp brand', () => {
		const b = new TextEncoder().encode('\0\0\0\x18ftypheic\0\0\0\0');
		expect(detectFromBytes(b).ext).toBe('heic');
	});
	it('detects MP4', () => {
		const b = new TextEncoder().encode('\0\0\0\x18ftypisom\0\0\0\0');
		expect(detectFromBytes(b).category).toBe('video');
	});
	it('detects JSON as text heuristic', () => {
		const b = new TextEncoder().encode('  {"a": 1}');
		expect(detectFromBytes(b).ext).toBe('json');
	});
	it('detects HTML', () => {
		expect(detectFromBytes(new TextEncoder().encode('<!DOCTYPE html><html></html>')).ext).toBe('html');
	});
});

describe('format helpers', () => {
	it('formats bytes', () => {
		expect(formatBytes(0)).toBe('0 B');
		expect(formatBytes(1024)).toBe('1.0 KB');
		expect(formatBytes(1536)).toBe('1.5 KB');
	});
	it('computes percent delta', () => {
		expect(pctDelta(1000, 800)).toBe('20% smaller');
		expect(pctDelta(1000, 1000)).toBe('same size');
	});
});

describe('unit conversion', () => {
	it('converts km to miles', () => {
		const r = convertUnits('length', 'km', 'mi', 100);
		expect(r.stats[0].value).toContain('62.137');
	});
	it('converts celsius to fahrenheit', () => {
		const r = convertUnits('temp', 'c', 'f', 100);
		expect(r.stats[0].value).toContain('212');
	});
	it('converts MB to GB', () => {
		const r = convertUnits('data', 'mb', 'gb', 2048);
		expect(r.stats[0].value).toContain('2');
	});
});

describe('csv', () => {
	it('round-trips quoted fields', () => {
		const { headers, rows } = parseCsv('name,note\n"Ada","hello, world"\nAlan,"line ""quoted"""');
		expect(headers).toEqual(['name', 'note']);
		expect(rows[0][1]).toBe('hello, world');
		expect(rows[1][1]).toBe('line "quoted"');
	});
	it('escapes on output', () => {
		expect(toCsv(['a', 'b'], [['x,y', 'z']])).toBe('a,b\n"x,y",z');
	});
});

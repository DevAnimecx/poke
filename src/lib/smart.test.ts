import { describe, expect, it } from 'vitest';
import { getTool } from '$lib/tools/engine';
import '$lib/tools/index';
import { smartSuggest, searchTools } from '$lib/meta';
import { canCombine, stampMeta, zipOutputs } from '$lib/smart';

const runText = async (slug: string, text: string, options: Record<string, any> = {}) => {
	const t = getTool(slug)!;
	return t.run({ buffer: new ArrayBuffer(0), file: new File([], 'input.txt'), files: [], text, options: { ...defaults(t), ...options }, onProgress: () => {} });
};
const defaults = (t: any) => Object.fromEntries((t.options ?? []).map((o: any) => [o.id, o.default]));

describe('smart engine', () => {
	it('canCombine detects whole-file converters but not multi-file tools', () => {
		expect(canCombine('compress-pdf', { input: {} } as any)).toBe(true);
		expect(canCombine('pdf-to-jpg', { input: {} } as any)).toBe(true);
		expect(canCombine('compress-image', { input: { multiple: true } } as any)).toBe(false);
		expect(canCombine('word-count', { input: { mode: 'text' } } as any)).toBe(false);
	});

	it('zipOutputs bundles multiple blobs', async () => {
		const z = await zipOutputs([
			{ name: 'a.txt', blob: new Blob(['hello']) },
			{ name: 'a.txt', blob: new Blob(['dup-name']) }
		]);
		expect(z.type).toBe('application/zip');
		expect(z.size).toBeGreaterThan(20);
	});

	it('stampMeta writes an invisible tEXt chunk into a PNG', async () => {
		// Minimal 1×1 PNG
		const b64 = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';
		const png = new Blob([Buffer.from(b64, 'base64')], { type: 'image/png' });
		const out = await stampMeta('x.png', png, 'Poke 1.2 (test)');
		const text = Buffer.from(await out.arrayBuffer()).toString('latin1');
		expect(text).toContain('Software');
		expect(text).toContain('Poke 1.2');
		expect(out.size).toBeGreaterThan(png.size);
	});

	it('non-PNGs pass through stampMeta untouched', async () => {
		const jpg = new Blob([new Uint8Array([0xff, 0xd8, 0xff])], { type: 'image/jpeg' });
		const out = await stampMeta('x.jpg', jpg, 'note');
		expect(out).toBe(jpg);
	});
});

describe('smart search still delivers', () => {
	it('natural phrases resolve to the right tool', () => {
		expect(smartSuggest('make pdf smaller').tools[0]?.slug).toBe('compress-pdf');
		expect(smartSuggest('pic to icon').tools[0]?.slug).toBe('favicon-generator');
		expect(searchTools('mp4 to mp3')[0]?.slug).toBe('extract-audio');
	});
});

describe('deeper tools', () => {
	it('word-count adds readability + speaking time', async () => {
		const o = await runText('word-count', 'Poke is a local toolkit. It runs in your browser and never uploads files. Simple, fast and private.');
		const labels = (o.stats ?? []).map((s) => s.label);
		expect(labels).toContain('Reading level');
		expect(labels).toContain('Flesch score');
		expect(labels).toContain('Speaking time');
		expect(labels).toContain('Long words (7+)');
	});

	it('json-formatter handles JSON Lines and emits TypeScript interfaces', async () => {
		const o = await runText('json-formatter', '{"id":1,"name":"Ada"}\n{"id":2,"name":"Alan"}', { toTs: true });
		expect(o.text).toContain('interface RootItem');
		expect(o.text).toContain('id: number;');
		expect(o.text).toContain('name: string;');
		expect(o.artifacts?.some((a) => a.name === 'types.ts')).toBe(true);
		expect(o.stats?.[0].value).toMatch(/JSON Lines/i);
	});

	it('sort-lines keeps a pinned header and reports duplicates', async () => {
		const o = await runText('sort-lines', 'Name\nzed\namy\namy\nbob', { keepHeader: true, dedupe: true });
		expect(o.text!.split('\n')[0]).toBe('Name');
		expect(o.text!.split('\n').slice(1)).toEqual(['amy', 'bob', 'zed']);
		expect(o.stats?.some((s) => s.label === 'Duplicates removed' && s.value === '1')).toBe(true);
	});

	it('password-generator emits multiple passwords with crack-time stat', async () => {
		const o = await runText('password-generator', '', { count: 5, length: 24 });
		expect(o.text!.split('\n').length).toBe(5);
		expect(o.stats?.some((s) => s.label === 'Offline crack time')).toBe(true);
		expect(o.text!.split('\n').every((l) => l.length === 24)).toBe(true);
	});

	it('password noAmbiguous strips look-alikes', async () => {
		const o = await runText('password-generator', '', { length: 40, noAmbiguous: true, upper: true, digits: true, symbols: false, count: 3 });
		expect(o.text).not.toMatch(/[0O1lI]/);
	});

	it('base64 decode still round-trips (regression)', async () => {
		const enc = await runText('base64-encode', 'Hello, Poke!', { mode: 'encode' });
		expect(enc.text).toBe('SGVsbG8sIFBva2Uh');
		const dec = await runText('base64-encode', 'SGVsbG8sIFBva2Uh', { mode: 'decode' });
		expect(dec.text).toBe('Hello, Poke!');
	});

	it('timestamp-converter adds relative + weekday', async () => {
		const o = await runText('timestamp-converter', '1767225600');
		const labels = (o.stats ?? []).map((s) => s.label);
		expect(labels).toContain('Relative');
		expect(labels).toContain('Weekday');
		expect(o.stats?.find((s) => s.label === 'ISO 8601 (UTC)')?.value).toContain('2026-01-01');
	});
});

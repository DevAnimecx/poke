import { describe, expect, it } from 'vitest';
import { getTool } from '$lib/tools/engine';
import '$lib/tools/index';

const run = async (slug: string, text = '', options: Record<string, any> = {}) => {
	const t = getTool(slug);
	if (!t) throw new Error(`missing tool ${slug}`);
	const defaults = Object.fromEntries((t.options ?? []).map((o: any) => [o.id, o.default]));
	return t.run({ buffer: new ArrayBuffer(0), file: new File([], 'input.txt'), files: [], text, options: { ...defaults, ...options }, onProgress: () => {} } as any);
};

describe('new tools smoke (deterministic ones)', () => {
	it('cgpa-to-percentage', async () => {
		const r = await run('cgpa-to-percentage', '', { cgpa: 8.2 });
		expect(r.text).toContain('77.9');
	});
	it('sgpa-to-cgpa', async () => {
		const r = await run('sgpa-to-cgpa', '', { sgpas: '8.1, 8.4, 7.9, 8.6' });
		expect(r.text).toMatch(/8\.2|8\.25/);
	});
	it('marks-percentage-calculator', async () => {
		const r = await run('marks-percentage-calculator', '', { obtained: 445, total: 500 });
		expect(r.text).toContain('89.00%');
	});
	it('attendance-shortfall-planner', async () => {
		const r = await run('attendance-shortfall-planner', '', { attended: 42, total: 60, target: 75, remaining: 20 });
		expect(r.text).toContain('70.00%');
	});
	it('flashcard-generator', async () => {
		const r = await run('flashcard-generator', 'Photosynthesis: plants make food\nMitosis: cell division');
		expect(r.text).toContain('Photosynthesis\tplants make food');
	});
	it('lecture-notes-cleaner', async () => {
		const r = await run('lecture-notes-cleaner', '  - first   point  \n\n\n\nsecond line');
		expect(r.text).toContain('• first point');
	});
	it('timetable-builder', async () => {
		const r = await run('timetable-builder', '', { days: 'Mon-Fri', periods: 4, start: '09:00', len: 45 });
		expect(r.text).toContain('| Time | Mon |');
		expect(r.text).toContain('09:00–09:45');
	});
	it('chmod-calculator', async () => {
		const r = await run('chmod-calculator', '', { octal: '755', who: 'o', op: '-', perm: 'w' });
		expect(r.text).toContain('rwxr-xr-x');
	});
	it('slug-collision-checker', async () => {
		const r = await run('slug-collision-checker', 'Hello World\nhello world!\nUnique');
		expect(r.text).toContain('hello-world-2');
	});
	it('ulid-generator', async () => {
		const r = await run('ulid-generator', '', { count: 3 });
		const lines = (r.text ?? '').trim().split('\n');
		expect(lines.length).toBe(3);
		expect(lines[0].length).toBe(26);
	});
	it('nanoid-generator', async () => {
		const r = await run('nanoid-generator', '', { count: 2, len: 12 });
		expect((r.text ?? '').trim().split('\n')[0].length).toBe(12);
	});
	it('css-specificity-calculator', async () => {
		const r = await run('css-specificity-calculator', '#nav ul li a.active:hover');
		expect(r.text ?? JSON.stringify(r)).toMatch(/1/);
	});
	it('tailwind-to-css', async () => {
		const r = await run('tailwind-to-css', 'flex items-center gap-4 p-6 rounded-xl bg-white text-sm');
		expect(JSON.stringify(r)).toContain('display');
	});
	it('cron-generator', async () => {
		const r = await run('cron-generator', '', { preset: 'every5' });
		expect(JSON.stringify(r)).toContain('*/5');
	});
	it('assertion-generator', async () => {
		const r = await run('assertion-generator', 'Photosynthesis is the process by which plants make food using sunlight, water and carbon dioxide.');
		expect(r.text).toBeTruthy();
	});
	it('citation-generator', async () => {
		const r = await run('citation-generator', '', { title: 'The Republic', author: 'Plato', year: '375', source: 'Book' });
		expect(JSON.stringify(r)).toMatch(/Plato/);
	});
	it('essay-outliner', async () => {
		const r = await run('essay-outliner', 'Should homework be banned?');
		expect(r.text).toBeTruthy();
	});
	it('reading-level-checker', async () => {
		const r = await run('reading-level-checker', 'The cat sat on the mat. It was a sunny day and the cat was happy. '.repeat(4));
		expect(JSON.stringify(r)).toMatch(/grade|Flesch|level/i);
	});
	it('paraphrase-tool', async () => {
		const r = await run('paraphrase-tool', 'The quick brown fox jumps over the lazy dog.');
		expect(r.text).toBeTruthy();
	});
	it('json-to-env', async () => {
		const r = await run('json-to-env', '{"API_KEY": "abc", "DB": {"HOST": "localhost"}}');
		expect(r.text).toContain('API_KEY=abc');
	});
	it('json-to-php-array', async () => {
		const r = await run('json-to-php-array', '{"name":"Poke","tools":487}');
		expect(r.text).toContain("'name' => 'Poke'");
	});
	it('json-to-go-struct', async () => {
		const r = await run('json-to-go-struct', '{"name":"Poke","count":5}');
		expect(r.text).toContain('type');
	});
	it('color-shade-generator', async () => {
		const r = await run('color-shade-generator', '#3b82f6');
		expect(JSON.stringify(r)).toContain('#');
	});
	it('env-file-generator', async () => {
		const r = await run('env-file-generator', '', { stack: 'node', db: true });
		expect(JSON.stringify(r)).toContain('NODE_ENV');
	});
	it('gitignore-generator', async () => {
		const r = await run('gitignore-generator', '', { preset: 'node' });
		expect(JSON.stringify(r)).toContain('node_modules');
	});
	it('nginx-conf-generator', async () => {
		const r = await run('nginx-conf-generator', '', { domain: 'example.com', port: 3000 });
		expect(JSON.stringify(r)).toContain('server_name example.com');
	});
	it('crontab-explainer', async () => {
		const r = await run('crontab-explainer', '*/5 * * * *');
		expect(r.text?.toLowerCase()).toContain('every');
	});
	it('dockerfile-generator', async () => {
		const r = await run('dockerfile-generator', '', { stack: 'node', port: 3000 });
		expect(JSON.stringify(r)).toContain('FROM node');
	});
	it('docker-compose-generator', async () => {
		const r = await run('docker-compose-generator', '', { services: 'web:node:3000\ndb:postgres:5432' });
		expect(JSON.stringify(r)).toContain('services');
	});
	it('formula-sheet', async () => {
		const r = await run('formula-sheet', '');
		expect(JSON.stringify(r)).toContain('√');
	});
	it('study-plan-generator', async () => {
		const r = await run('study-plan-generator', 'Maths\nPhysics\nChemistry', { days: 5, hours: 3 });
		expect(r.text).toBeTruthy();
	});
	it('resume-bullet-generator', async () => {
		const r = await run('resume-bullet-generator', 'built a website for a local shop and improved load time by 40%');
		expect(r.text?.length).toBeGreaterThan(50);
	});
	it('exam-percentage-calculator', async () => {
		const r = await run('exam-percentage-calculator', '45/50\n38/50\n41/50');
		expect(JSON.stringify(r)).toMatch(/82|83/);
	});
	it('systemd-timer-generator', async () => {
		const r = await run('systemd-timer-generator', '', { every: 'daily', time: '03:00', name: 'backup' });
		expect(JSON.stringify(r)).toContain('OnCalendar');
	});
	it('css-variables-extractor', async () => {
		const r = await run('css-variables-extractor', ':root { --a: #fff; --b: 4px; } .x { color: var(--a); padding: var(--b); }');
		expect(JSON.stringify(r)).toContain('--a');
	});
});

import { describe, expect, it } from 'vitest';
import { readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';

const root = process.cwd();
const read = (rel: string) => readFileSync(join(root, rel), 'utf8');
const json = <T = any>(rel: string): T => JSON.parse(read(rel));

const meta = json('src/lib/generated/tool-meta.json');
const index = json('src/lib/generated/tool-index.json');
const guides = json('src/lib/content/guides.json').guides as any[];
const pkg = json('package.json');

const BASE = 'https://usepoke.vercel.app';

describe('SEO / AEO metadata integrity', () => {
	it('has 531 tools and a lightweight index in sync with full meta', () => {
		expect(meta.count).toBe(531);
		expect(meta.tools).toHaveLength(531);
		expect(index.tools).toHaveLength(531);
		expect(index.count).toBe(menuCount());
		expect(index.tools.map((t: any) => t.slug)).toEqual(meta.tools.map((t: any) => t.slug));
		expect(meta.categories).toHaveLength(21);
		const slugs = new Set(meta.tools.map((t: any) => t.slug));
		expect(slugs.size).toBe(531);
		function menuCount() {
			return meta.tools.length;
		}
	});

	it('every tool has a tuned SEO title and description', () => {
		for (const t of meta.tools) {
			expect(t.seoTitle, `${t.slug} title`).toBeTruthy();
			expect(t.seoTitle.length, `${t.slug} title length`).toBeLessThanOrEqual(60);
			expect(t.seoDescription, `${t.slug} description`).toBeTruthy();
			expect(t.seoDescription.length, `${t.slug} desc min`).toBeGreaterThanOrEqual(90);
			expect(t.seoDescription.length, `${t.slug} desc max`).toBeLessThanOrEqual(158);
		}
		expect(new Set(meta.tools.map((t: any) => t.seoTitle)).size).toBe(meta.tools.length);
		expect(new Set(meta.tools.map((t: any) => t.seoDescription)).size).toBe(meta.tools.length);
	});

	it('every tool carries 3+ grounded FAQs and usable steps', () => {
		for (const t of meta.tools) {
			expect(Array.isArray(t.faq), t.slug).toBe(true);
			expect(t.faq.length, `${t.slug} FAQs`).toBeGreaterThanOrEqual(3);
			for (const f of t.faq) {
				expect(f.q.length, `${t.slug} FAQ question`).toBeGreaterThan(8);
				expect(f.a.length, `${t.slug} FAQ answer`).toBeGreaterThan(30);
			}
			expect(new Set(t.faq.map((f: any) => f.q)).size, `${t.slug} unique FAQs`).toBe(t.faq.length);
			if (t.steps != null) {
				expect(Array.isArray(t.steps), t.slug).toBe(true);
				expect(t.steps.length, `${t.slug} steps`).toBeGreaterThanOrEqual(2);
			}
		}
	});

	it('every category has intro copy and FAQs', () => {
		for (const c of meta.categories) {
			expect(c.intro, `${c.id} intro`).toBeTruthy();
			expect(c.faqs?.length, `${c.id} FAQs`).toBeGreaterThanOrEqual(3);
			expect(c.icon, `${c.id} icon`).toBeTruthy();
			expect(c.blurb.length, `${c.id} blurb`).toBeGreaterThan(20);
		}
	});

	it('every search input and option carries helpful hints', () => {
		let textInputs = 0, fileInputs = 0, hintedText = 0, hintedFile = 0;
		for (const t of meta.tools) {
			const mode = t.input?.mode ?? 'file';
			if (mode === 'text') {
				// bare text tools intentionally hide the textarea until a file/text is dropped
				if (t.input?.bare) continue;
				textInputs++;
				if (t.input.placeholder || t.input.hint) hintedText++;
			} else {
				fileInputs++;
				if (t.input?.hint || t.input?.label) hintedFile++;
			}
		}
		expect(textInputs).toBeGreaterThan(100);
		expect(fileInputs).toBeGreaterThan(100);
		expect(hintedText / textInputs).toBeGreaterThan(0.9);
		expect(hintedFile / fileInputs).toBeGreaterThan(0.9);
		let totalOpts = 0, hintedOpts = 0;
		for (const t of meta.tools) {
			for (const o of t.options ?? []) {
				totalOpts++;
				if (o.hint || o.placeholder) hintedOpts++;
			}
		}
		expect(totalOpts).toBeGreaterThan(1000);
		expect(hintedOpts / totalOpts).toBeGreaterThan(0.3);
	});

	it('guides are complete and reference real tools', () => {
		expect(guides.length).toBe(8);
		const slugs = new Set(meta.tools.map((t: any) => t.slug));
		expect(new Set(guides.map((g) => g.slug)).size).toBe(guides.length);
		for (const g of guides) {
			expect(g.slug, 'slug').toMatch(/^[a-z0-9-]+$/);
			expect(g.title.length, `${g.slug} title`).toBeGreaterThan(10);
			expect(g.seoTitle.length, `${g.slug} seoTitle`).toBeLessThanOrEqual(62);
			expect(g.description.length, `${g.slug} description`).toBeGreaterThanOrEqual(80);
			expect(g.description.length, `${g.slug} description max`).toBeLessThanOrEqual(158);
			expect(g.lede.length, `${g.slug} lede`).toBeGreaterThan(60);
			expect(g.sections.length, `${g.slug} sections`).toBeGreaterThanOrEqual(3);
			for (const s of g.sections) {
				expect(s.h.length, `${g.slug} section heading`).toBeGreaterThan(3);
				expect(s.body.length, `${g.slug} section body`).toBeGreaterThan(0);
			}
			expect(g.faqs.length, `${g.slug} FAQs`).toBeGreaterThanOrEqual(3);
			expect(g.tools.length, `${g.slug} tools`).toBeGreaterThanOrEqual(3);
			for (const s of g.tools) expect(slugs.has(s), `${g.slug} → ${s}`).toBe(true);
			expect(g.date).toMatch(/^\d{4}-\d{2}-\d{2}$/);
			expect(g.updated >= g.date, `${g.slug} dates`).toBe(true);
		}
	});
});

describe('generated SEO / AIO assets', () => {
	it('sitemap lists every page, tool, category and guide', () => {
		const sm = read('static/sitemap.xml');
		expect(sm).toContain('<?xml version="1.0" encoding="UTF-8"?>');
		const locs = [...sm.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
		const expected =
			1 + // home
			1 + // /tools
			1 + // /guides
			1 + // /faq
			meta.categories.length +
			guides.length +
			6 + // about, compare, pipeline, install, changelog, self-check
			meta.tools.length;
		expect(locs.length).toBe(expected);
		expect(new Set(locs).size).toBe(locs.length);
		for (const t of meta.tools) expect(locs, t.slug).toContain(`${BASE}/t/${t.slug}`);
		for (const c of meta.categories) expect(locs).toContain(`${BASE}/tools/${c.id}`);
		for (const g of guides) expect(locs).toContain(`${BASE}/guides/${g.slug}`);
		for (const p of ['/', '/tools', '/guides', '/faq', '/about', '/compare', '/pipeline', '/install']) expect(locs).toContain(`${BASE}${p}`);
		const lastmods = [...sm.matchAll(/<lastmod>([^<]+)<\/lastmod>/g)].map((m) => m[1]);
		expect(lastmods.length).toBe(locs.length);
		for (const d of lastmods) expect(d).toMatch(/^\d{4}-\d{2}-\d{2}$/);
	});

	it('robots.txt welcomes search and AI crawlers and points to the sitemap', () => {
		const robots = read('static/robots.txt');
		for (const bot of ['GPTBot', 'OAI-SearchBot', 'ClaudeBot', 'PerplexityBot', 'Google-Extended', 'CCBot']) {
			expect(robots, bot).toContain(`User-agent: ${bot}`);
		}
		expect(robots).toContain('Allow: /');
		expect(robots).toContain(`Sitemap: ${BASE}/sitemap.xml`);
	});

	it('llms.txt is a concise index and llms-full.txt covers every tool', () => {
		const llms = read('static/llms.txt');
		expect(llms.startsWith('# Poke\n')).toBe(true);
		expect(llms).toContain('531');
		expect(llms).toContain(`${BASE}/llms-full.txt`);
		expect(llms).toContain(`${BASE}/ai/tools.json`);
		expect(llms.length).toBeLessThan(15000);
		for (const g of guides) expect(llms).toContain(`${BASE}/guides/${g.slug}`);
		const full = read('static/llms-full.txt');
		for (const t of meta.tools) expect(full, t.slug).toContain(`(${BASE}/t/${t.slug})`);
		for (const g of guides) expect(full).toContain(`${BASE}/guides/${g.slug}`);
		expect(full.length).toBeGreaterThan(100000);
	});

	it('ai/tools.json is a valid machine-readable catalogue', () => {
		const cat = json('static/ai/tools.json');
		expect(cat.schemaVersion).toBe('1.0');
		expect(cat.counts.total).toBe(531);
		expect(cat.counts.categories).toBe(meta.categories.length);
		expect(cat.tools).toHaveLength(531);
		expect(cat.categories).toHaveLength(meta.categories.length);
		expect(cat.privacy.uploads).toBe(false);
		for (const t of cat.tools) {
			expect(t.url).toBe(`${BASE}/t/${t.slug}`);
			expect(t.description.length).toBeGreaterThan(40);
			expect(typeof t.live).toBe('boolean');
			expect(t.local).toBe(!t.live);
		}
	});

	it('feed.xml is well-formed RSS with every guide', () => {
		const feed = read('static/feed.xml');
		expect(feed).toContain('<rss version="2.0"');
		expect(feed).toContain(`<link>${BASE}/</link>`);
		const items = [...feed.matchAll(/<item>([\s\S]*?)<\/item>/g)];
		expect(items.length).toBe(guides.length + 1);
		for (const g of guides) expect(feed).toContain(`<link>${BASE}/guides/${g.slug}</link>`);
		expect(feed).not.toMatch(/<description>[^<]*&(?!amp;|lt;|gt;|quot;|apos;|#)/);
	});

	it('manifest includes PWA screenshots, shortcuts and icons', () => {
		const m = json('static/manifest.webmanifest');
		expect(m.name).toContain('Poke');
		expect(m.start_url).toBe('/');
		expect(m.display).toBe('standalone');
		expect(m.icons.length).toBeGreaterThanOrEqual(2);
		expect(m.screenshots.length).toBeGreaterThanOrEqual(2);
		expect(m.screenshots.map((s: any) => s.form_factor).sort()).toEqual(['narrow', 'wide']);
		expect(m.shortcuts.length).toBeGreaterThanOrEqual(4);
		expect(m.theme_color).toBe('#d9d5f6');
	});

	it('service worker is versioned per release and ships an offline fallback', () => {
		const sw = read('static/sw.js');
		expect(sw).not.toContain('__CACHE_VERSION__');
		expect(sw).toContain(`const CACHE = 'poke-${pkg.version}-`);
		expect(sw).toContain('OFFLINE_HTML');
		expect(sw).toContain('offlineResponse');
		expect(sw).toContain("caches.match('/')");
	});

	it('version and site constants are consistent', () => {
		expect(pkg.version).toBe('1.6.0');
		expect(existsSync(join(root, 'src/lib/content/guides.json'))).toBe(true);
		expect(existsSync(join(root, 'src/routes/guides/+page.svelte'))).toBe(true);
		expect(existsSync(join(root, 'src/routes/faq/+page.svelte'))).toBe(true);
		expect(existsSync(join(root, 'scripts/audit-tools.mjs'))).toBe(true);
	});
});

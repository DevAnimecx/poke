/**
 * Post-build guard: marks the SPA fallback page noindex and verifies that every
 * URL in the generated sitemap exists in the static export.
 * Runs automatically via npm's postbuild hook.
 */
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';

const root = fileURLToPath(new URL('..', import.meta.url));
const BUILD = join(root, 'build');

// 1. The fallback shell is served for unknown URLs — keep it out of search.
const fallback = join(BUILD, '404.html');
if (existsSync(fallback)) {
	let html = readFileSync(fallback, 'utf8');
	if (!/<meta name="robots"/.test(html)) {
		html = html.replace('</head>', '\t\t<meta name="robots" content="noindex" />\n\t</head>');
		writeFileSync(fallback, html);
		console.log('postbuild: marked build/404.html noindex');
	}
} else {
	throw new Error('postbuild: build/404.html is missing — did the static export run?');
}

// 2. Every sitemap URL must resolve to a generated file.
const sitemapPath = join(BUILD, 'sitemap.xml');
if (!existsSync(sitemapPath)) throw new Error('postbuild: build/sitemap.xml is missing');
const sitemap = readFileSync(sitemapPath, 'utf8');
const locs = [...sitemap.matchAll(/<loc>https:\/\/usepoke\.vercel\.app([^<]*)<\/loc>/g)].map((m) => m[1]);
const exists = (pathname) => {
	const rel = pathname.replace(/^\//, '').replace(/\/$/, '');
	if (!rel) return existsSync(join(BUILD, 'index.html'));
	return existsSync(join(BUILD, `${rel}.html`)) || existsSync(join(BUILD, rel)) || existsSync(join(BUILD, rel, 'index.html'));
};
const missing = locs.filter((l) => !exists(l));
if (missing.length) throw new Error(`postbuild: ${missing.length} sitemap URLs have no generated page:\n${missing.slice(0, 10).join('\n')}`);
console.log(`postbuild: ${locs.length} sitemap URLs verified, fallback protected`);

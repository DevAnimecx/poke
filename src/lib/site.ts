/** Canonical site-wide constants used by SEO metadata, JSON-LD and generated assets. */
export const SITE = {
	name: 'Poke',
	url: 'https://usepoke.vercel.app',
	origin: 'https://usepoke.vercel.app',
	tagline: 'Drop any file. Get it done. Locally.',
	description:
		'531 free file tools that run 100% in your browser — PDF, images, video, audio, documents, data, archives and more. No uploads, no signup, no limits. Works offline.',
	shortDescription: '531 free file tools that run entirely in your browser. No uploads, no signup, no limits.',
	author: {
		name: 'Adarsh Kushwah',
		handle: 'DevAnimecx',
		url: 'https://github.com/DevAnimecx',
		github: 'https://github.com/DevAnimecx'
	},
	repo: 'https://github.com/DevAnimecx/poke',
	license: 'MIT',
	ogImage: '/og/default.png',
	locale: 'en_US',
	themeColor: '#d9d5f6'
} as const;

/** Absolute URL for a site-relative path. */
export function absUrl(path = '/'): string {
	if (/^https?:\/\//.test(path)) return path;
	return `${SITE.url}${path.startsWith('/') ? path : `/${path}`}`;
}

/** JSON-LD Organization / publisher node reused across schemas. */
export function publisherNode() {
	return {
		'@type': 'Organization',
		name: SITE.name,
		url: `${SITE.url}/`,
		logo: { '@type': 'ImageObject', url: absUrl('/icons/icon-512.png'), width: 512, height: 512 },
		founder: { '@type': 'Person', name: SITE.author.name, url: SITE.author.url },
		sameAs: [SITE.author.github, SITE.repo]
	};
}

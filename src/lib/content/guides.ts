import data from './guides.json';

export interface GuideSection {
	h: string;
	/** Trusted, build-time authored HTML (lists, links, paragraphs). */
	body: string[];
}

export interface GuideFaq {
	q: string;
	a: string;
}

export interface Guide {
	slug: string;
	title: string;
	seoTitle: string;
	description: string;
	category: string;
	date: string;
	updated: string;
	readMinutes: number;
	lede: string;
	tools: string[];
	sections: GuideSection[];
	faqs: GuideFaq[];
}

export const GUIDES: Guide[] = (data as { guides: Guide[] }).guides;
export const GUIDES_UPDATED: string = (data as { updated: string }).updated ?? '2026-12-18';

export function guideOf(slug: string): Guide | undefined {
	return GUIDES.find((g) => g.slug === slug);
}

export function relatedGuides(slug: string, limit = 2): Guide[] {
	return GUIDES.filter((g) => g.slug !== slug)
		.sort((a, b) => Number(b.category === guideOf(slug)?.category) - Number(a.category === guideOf(slug)?.category))
		.slice(0, limit);
}

/** ISO date → "December 18, 2026" */
export function prettyDate(iso: string): string {
	const d = new Date(`${iso}T00:00:00Z`);
	return d.toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric', timeZone: 'UTC' });
}

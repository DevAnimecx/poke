import { error } from '@sveltejs/kit';
import { GUIDES, guideOf, relatedGuides } from '$lib/content/guides';
import type { EntryGenerator, PageLoad } from './$types';

export const entries: EntryGenerator = () => GUIDES.map((g) => ({ slug: g.slug }));
export const prerender = true;

export const load: PageLoad = ({ params }) => {
	const guide = guideOf(params.slug);
	if (!guide) throw error(404, 'Guide not found');
	return { guide, related: relatedGuides(params.slug) };
};

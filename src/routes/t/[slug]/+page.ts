import { error } from '@sveltejs/kit';
import { TOOLS, metaOf } from '$lib/meta';
import type { EntryGenerator, PageLoad } from './$types';

export const entries: EntryGenerator = () => TOOLS.map((t) => ({ slug: t.slug }));
export const prerender = true;

export const load: PageLoad = ({ params }) => {
	const meta = metaOf(params.slug);
	if (!meta) throw error(404, 'Tool not found');
	return { meta };
};

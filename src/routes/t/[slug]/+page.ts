import { error } from '@sveltejs/kit';
import { TOOLS } from '$lib/meta';
import { loadToolDetail } from '$lib/generated/details';
import type { EntryGenerator, PageLoad } from './$types';

export const entries: EntryGenerator = () => TOOLS.map((t) => ({ slug: t.slug }));
export const prerender = true;

export const load: PageLoad = async ({ params }) => {
	const meta = await loadToolDetail(params.slug);
	if (!meta) throw error(404, 'Tool not found');
	return { meta };
};

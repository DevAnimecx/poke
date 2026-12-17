import { error } from '@sveltejs/kit';
import { CATS, TOOLS } from '$lib/meta';
import type { EntryGenerator, PageLoad } from './$types';

export const entries: EntryGenerator = () => CATS.map((c) => ({ cat: c.id }));
export const prerender = true;

export const load: PageLoad = ({ params }) => {
	const cat = CATS.find((c) => c.id === params.cat);
	if (!cat) throw error(404, 'Category not found');
	return { cat, tools: TOOLS.filter((t) => t.category === cat.id) };
};

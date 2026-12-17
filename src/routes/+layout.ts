import '../app.css';

export const prerender = true;
export const trailingSlash = 'never';

export const load = async () => {
	// Tool metadata for the nav search and home page — imported client-side safe (pure data).
	return {};
};

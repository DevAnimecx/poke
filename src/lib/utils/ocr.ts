/**
 * Shared Tesseract.js wiring.
 *
 * By default tesseract.js fetches its worker script, WASM core and language
 * model from three different jsDelivr CDNs. Poke promises zero third-party
 * requests, so everything is self-hosted under /tesseract/ (see static/) and
 * every path is pinned to this origin. The worker is spawned from a blob URL,
 * so the paths must be absolute.
 */
function abs(path: string): string {
	// SvelteKit's static build sets BASE_URL to "./" — normalize it so we never
	// concatenate "http://host:4173" + "." into an unparseable URL.
	let base = import.meta.env.BASE_URL || '/';
	if (base === '.' || base === './') base = '/';
	base = base.replace(/\/+$/, '');
	return `${location.origin}${base}${path}`;
}

/** Options for `createWorker(lang, oem, options)`. */
export function ocrOptions(logger?: (m: any) => void): Record<string, unknown> {
	return {
		workerPath: abs('/tesseract/worker.min.js'),
		corePath: abs('/tesseract/core'),
		langPath: abs('/tesseract/lang'),
		gzip: true,
		logger: logger || (() => {})
	};
}

/** Languages whose traineddata ships with Poke (see static/tesseract/lang). */
export const OCR_LANGS = ['eng', 'hin', 'spa', 'fra', 'deu', 'por', 'ara', 'chi_sim', 'jpn', 'rus'] as const;

/** Map a requested language to one that is actually bundled. */
export function bundledLang(lang: string): string {
	const l = String(lang || 'eng').toLowerCase();
	return (OCR_LANGS as readonly string[]).includes(l) ? l : 'eng';
}

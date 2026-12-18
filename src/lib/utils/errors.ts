/** True for errors thrown by JavaScript runtimes/libraries — never for plain-English tool messages. */
const TECHNICAL = /\b(TypeError|ReferenceError|SyntaxError|RangeError|DOMException|EvalError)\b|is not defined|is not a function|Cannot read|null is not an object|undefined is not|failed to execute|Failed to fetch dynamically|Importing a module/i;

/**
 * Turn any thrown value into a human-friendly message with a fix hint.
 * Tools already raise plain-English errors — those are preserved verbatim; only
 * low-level browser/library failures get translated here.
 */
export function friendlyError(e: unknown, fallback = 'Something went wrong while processing this file.'): string {
	const raw = (e instanceof Error ? e.message : typeof e === 'string' ? e : '').trim();
	const m = raw.toLowerCase();

	// 1. Known low-level failures with a specific, more helpful rewrite.
	if (/array buffer allocation|out of memory|allocation failed|invalid array length/i.test(raw)) {
		return 'This file is too large to process in your browser\'s memory. Try a smaller file, or split it into parts first.';
	}
	if (/input document.*is encrypted|pdfdocument\.load.*encrypted/i.test(raw)) {
		return 'This file is password-protected. Remove the password first, or use the Unlock PDF tool.';
	}
	if (/invalid pdf|no pdf header|failed to parse pdf|expected instance of pdf/i.test(raw)) {
		return 'This doesn\'t look like a valid PDF file. It may be corrupted or incomplete.';
	}
	if (/the source image could not be decoded|unable to decode image|could not load image|unsupported image/i.test(raw)) {
		return 'This image couldn\'t be decoded in your browser. It may be corrupted or use an unsupported variant (try HEIC → JPG first).';
	}
	if (/failed to fetch dynamically imported module|importing a module script failed|error loading dynamically imported module/i.test(raw)) {
		return 'A required component failed to load. Check your connection and try again (it will be cached for offline use after the first load).';
	}
	if (/^(typeerror: )?(failed to fetch|networkerror|load failed)/i.test(m)) {
		return 'A required component failed to load. Check your connection and try again (it will be cached for offline use after the first load).';
	}

	// 2. Empty fallback means "show the original message" (text tools raise plain-English errors).
	if (!fallback) return raw || 'Something went wrong.';

	// 3. Messages written for humans: our tools raise plain-English errors that already say what to fix.
	const human = raw && raw.length < 400 && !TECHNICAL.test(raw) && /^[A-Z“"']/.test(raw);
	if (human) return raw;
	return raw ? `${fallback.replace(/\.$/, '')}: ${raw}` : fallback;
}

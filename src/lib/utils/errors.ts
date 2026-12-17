/** Turn any thrown value into a human-friendly message with a fix hint. */
export function friendlyError(e: unknown, fallback = 'Something went wrong while processing this file.'): string {
	const raw = e instanceof Error ? e.message : typeof e === 'string' ? e : '';
	const m = raw.toLowerCase();
	if (m.includes('memory') || m.includes('allocation') || m.includes('out of bounds') || m.includes('array buffer allocation')) {
		return 'This file is too large to process in your browser\'s memory. Try a smaller file, or split it into parts first.';
	}
	if (m.includes('encrypted') || m.includes('password')) {
		return 'This file is password-protected. Remove the password first, or use the Unlock PDF tool.';
	}
	if (m.includes('invalid pdf') || m.includes('no pdf header')) {
		return 'This doesn\'t look like a valid PDF file. It may be corrupted or incomplete.';
	}
	if (m.includes('decode') || m.includes('unsupported image') || m.includes('could not load image')) {
		return 'This image couldn\'t be decoded in your browser. It may be corrupted or use an unsupported variant (try HEIC → JPG first).';
	}
	if (m.includes('network') || m.includes('failed to fetch')) {
		return 'A required component failed to load. Check your connection and try again (it will be cached for offline use after the first load).';
	}
	// Empty fallback means "show the original message" (text tools raise plain-English errors).
	if (!fallback) return raw || 'Something went wrong.';
	// Messages written for humans: our tools raise plain-English errors that already say what to fix.
	const technical = /\b(TypeError|ReferenceError|SyntaxError|RangeError|DOMException|EvalError)\b|is not defined|is not a function|Cannot read|null is not an object|undefined is not|failed to execute|Failed to fetch dynamically|Importing a module/i.test(raw);
	if (raw && raw.length < 240 && !technical && /^[A-Z“"']/.test(raw)) return raw;
	return raw ? `${fallback.replace(/\.$/, '')}: ${raw}` : fallback;
}

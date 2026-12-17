/**
 * Helpers for the Live & API Tools category.
 * These tools are the ONE place Poke talks to the internet — and only when you
 * click Run, only to the free public API you chose. No accounts, no keys, and
 * a short local cache so repeat runs stay snappy and Google's rate limits happy.
 */

const TIMEOUT = 12_000;

export interface FetchOpts {
	timeout?: number;
	headers?: Record<string, string>;
	cacheMs?: number;
}

/** GET JSON with timeout + in-memory cache. Clear, friendly errors. */
export async function apiGet<T = any>(url: string, opts: FetchOpts = {}): Promise<T> {
	if (typeof navigator !== 'undefined' && navigator.onLine === false) {
		throw new Error('You are offline. Live API tools need an internet connection — everything else in Poke works offline.');
	}
	const cacheMs = opts.cacheMs ?? 60_000;
	const key = `poke-api-cache::${url}`;
	if (cacheMs > 0) {
		try {
			const raw = sessionStorage.getItem(key);
			if (raw) {
				const c = JSON.parse(raw);
				if (c && Date.now() - c.t < cacheMs) return c.v as T;
			}
		} catch { /* ignore */ }
	}
	const ctrl = new AbortController();
	const timer = setTimeout(() => ctrl.abort(), opts.timeout ?? TIMEOUT);
	let res: Response;
	try {
		res = await fetch(url, { signal: ctrl.signal, headers: { Accept: 'application/json', ...(opts.headers ?? {}) } });
	} catch (e: any) {
		clearTimeout(timer);
		if (e?.name === 'AbortError') throw new Error('The service took too long to respond. Try again in a moment.');
		throw new Error('Could not reach that service — check your connection and try again.');
	}
	clearTimeout(timer);
	if (!res.ok) {
		if (res.status === 429) throw new Error('The free service is rate-limiting right now — wait a minute and try again.');
		throw new Error(`The service replied with HTTP ${res.status}. Try again or check the input.`);
	}
	const text = await res.text();
	let value: T;
	try { value = JSON.parse(text) as T; }
	catch { throw new Error('The service returned something unexpected (not JSON). Try again.'); }
	if (cacheMs > 0) {
		try { sessionStorage.setItem(key, JSON.stringify({ t: Date.now(), v: value })); } catch { /* quota */ }
	}
	return value;
}

/** GET plain text (or HTML) with the same timeout/error handling. */
export async function apiText(url: string, opts: FetchOpts = {}): Promise<string> {
	if (typeof navigator !== 'undefined' && navigator.onLine === false) {
		throw new Error('You are offline. This tool needs an internet connection. Everything else in Poke works offline.');
	}
	const ctrl = new AbortController();
	const timer = setTimeout(() => ctrl.abort(), opts.timeout ?? TIMEOUT);
	let res: Response;
	try { res = await fetch(url, { signal: ctrl.signal }); }
	catch { clearTimeout(timer); throw new Error('Could not reach that service — check your connection and try again.'); }
	clearTimeout(timer);
	if (!res.ok) throw new Error(`The service replied with HTTP ${res.status}.`);
	return res.text();
}

/** Escape helper for building small HTML tables. */
export function cell(v: unknown): string {
	return String(v ?? '—').replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
}

/**
 * Poke self-healing layer (v1.4).
 *
 * Goal: users should never see a blank page, a dead spinner, or lose work —
 * even when something throws. Three layers:
 *
 *  1. Pre-hydration recovery (see src/app.html inline script): if the app boots
 *     but never hydrates within 6 s, a friendly recovery card appears with
 *     "Reload" and "Reset app data" buttons. It auto-reloads ONCE per session
 *     (guarded by sessionStorage) before showing the card — most glitches are
 *     fixed by a single reload.
 *
 *  2. Runtime error-tap (this module): window.onerror + unhandledrejection are
 *     captured, classified, and de-duplicated. A short noisy burst triggers one
 *     silent auto-reload (guarded, max once per 10 min). If the error looks
 *     like memory pressure, caches and object URLs are released instead.
 *     Everything is written to a small ring buffer (`poke-diag`) the
 *     Self-Check tool and the recovery UI can show.
 *
 *  3. Tool-run resilience (ToolRunner): failed runs can be retried in place
 *     without re-uploading, and a history chip shows the last 5 errors.
 *
 * Everything here is plain TypeScript (no runes) so it is safe to import in
 * +layout.svelte's onMount and inside tests.
 */

import { browser } from '$app/environment';

export interface DiagEntry { t: number; kind: 'error' | 'rejection' | 'heal' | 'boot'; msg: string; src?: string }

const DIAG_KEY = 'poke-diag-v1';

/** True when localStorage exists and is usable (works in browsers, SSR-safe in node). */
function hasLocal(): boolean { try { return typeof localStorage !== 'undefined' && localStorage !== null; } catch { return false; } }
/** True when sessionStorage exists and is usable. */
function hasSession(): boolean { try { return typeof sessionStorage !== 'undefined' && sessionStorage !== null; } catch { return false; } }
const MAX_DIAG = 40;

export function readDiag(): DiagEntry[] {
	if (!hasSession()) return [];
	try { return JSON.parse(sessionStorage.getItem(DIAG_KEY) || '[]') as DiagEntry[]; } catch { return []; }
}

export function pushDiag(kind: DiagEntry['kind'], msg: string, src?: string) {
	if (!hasSession()) return;
	try {
		const list = readDiag();
		list.push({ t: Date.now(), kind, msg: msg.slice(0, 300), src });
		while (list.length > MAX_DIAG) list.shift();
		sessionStorage.setItem(DIAG_KEY, JSON.stringify(list));
	} catch { /* storage full — diagnostics are best effort */ }
}

export function clearDiag() {
	if (!hasSession()) return;
	try { sessionStorage.removeItem(DIAG_KEY); } catch { /* ignore */ }
}

/* ------------------------------------------------------------------ */
/* Error classification                                                */
/* ------------------------------------------------------------------ */

export type ErrorKind = 'memory' | 'network' | 'chunk' | 'storage' | 'benign' | 'unknown';

const BENIGN = [
	/ResizeObserver loop/i,
	/Script error\.?$/,
	/favicon/i,
	/Non-Error promise rejection/i,
	/AbortError/i,
	/user aborted a request/i,
	/play\(\) request was interrupted/i,
	/Load failed.*ServiceWorker/i
];

export function classifyError(msg: string): ErrorKind {
	const m = String(msg || '');
	if (BENIGN.some((r) => r.test(m))) return 'benign';
	if (/out of memory|allocation failed|Array buffer allocation|heap out of memory|exceeds the memory/i.test(m)) return 'memory';
	if (/Failed to fetch dynamically imported module|Importing a module script failed|error loading dynamically imported module|ChunkLoadError/i.test(m)) return 'chunk';
	if (/QuotaExceededError|quota/i.test(m)) return 'storage';
	if (/Failed to fetch|NetworkError|Load failed|network/i.test(m)) return 'network';
	return 'unknown';
}

/* ------------------------------------------------------------------ */
/* One-shot reload guard                                               */
/* ------------------------------------------------------------------ */

const RELOAD_KEY = 'poke-autoreload-v1';

/** Returns true if an auto-reload already happened recently (don't loop!). */
export function recentlyAutoReloaded(windowMs = 10 * 60_000): boolean {
	if (!hasSession()) return false;
	try {
		const t = Number(sessionStorage.getItem(RELOAD_KEY) || 0);
		return Boolean(t) && Date.now() - t < windowMs;
	} catch { return false; }
}

export function markAutoReload() {
	if (!hasSession()) return;
	try { sessionStorage.setItem(RELOAD_KEY, String(Date.now())); } catch { /* ignore */ }
}

/** True if the page we're on already came back from an auto-reload. */
export function autoReloadJustHappened(): boolean {
	if (!hasSession()) return false;
	try { return Date.now() - Number(sessionStorage.getItem(RELOAD_KEY) || 0) < 30_000; } catch { return false; }
}

/* ------------------------------------------------------------------ */
/* The error tap                                                       */
/* ------------------------------------------------------------------ */

let installed = false;
const recent: number[] = []; // timestamps of non-benign errors (burst detection)

export interface ErrorTapOpts {
	/** Called for each meaningful error after classification. */
	onError?: (msg: string, kind: ErrorKind) => void;
	/** How many non-benign errors within `burstMs` trigger the single auto-reload. */
	burstCount?: number;
	burstMs?: number;
	/** Set false in tests to disable reload side-effects. */
	allowReload?: boolean;
}

/**
 * Install the global error-tap. Safe to call more than once (idempotent).
 * Returns an uninstall function.
 */
export function installErrorTap(opts: ErrorTapOpts = {}): () => void {
	if (!browser || installed) return () => {};
	installed = true;
	const burstCount = opts.burstCount ?? 4;
	const burstMs = opts.burstMs ?? 8_000;

	const handle = (raw: string, source: 'error' | 'rejection', src?: string) => {
		const msg = String(raw || 'Something went wrong').slice(0, 300);
		const kind = classifyError(msg);
		if (kind === 'benign') return;
		pushDiag(source, msg, src);
		opts.onError?.(msg, kind);

		if (kind === 'memory') {
			// Free everything we can and tell the user — no reload (a reload loses work).
			try { (window as any).__pokeHealMemory?.(); } catch { /* ignore */ }
			return;
		}
		if (kind === 'chunk') {
			// A lazy chunk failed to load (usually a stale cache after a deploy).
			// One hard reload fixes it; guarded so we never loop.
			if (opts.allowReload !== false && !recentlyAutoReloaded()) {
				markAutoReload();
				pushDiag('heal', 'Stale chunk detected — reloading once to refresh the app shell.');
				location.reload();
			}
			return;
		}
		const now = Date.now();
		recent.push(now);
		while (recent.length && now - recent[0] > burstMs) recent.shift();
		if (recent.length >= burstCount) {
			recent.length = 0;
			if (opts.allowReload !== false && !recentlyAutoReloaded()) {
				markAutoReload();
				pushDiag('heal', `${burstCount} errors in ${Math.round(burstMs / 1000)}s — reloading once to recover.`);
				location.reload();
			}
		}
	};

	const onError = (e: ErrorEvent) => {
		// Ignore resource load failures (img/script tags) — those are noisy and not fatal.
		if (e.target && e.target !== window && (e.target as HTMLElement).tagName) return;
		handle(e.message || e.error?.message || 'Script error', 'error', e.filename ? `${e.filename}:${e.lineno}` : undefined);
	};
	const onReject = (e: PromiseRejectionEvent) => {
		const r: any = e.reason;
		handle(r?.message || String(r ?? 'Unhandled rejection'), 'rejection');
	};

	window.addEventListener('error', onError, true);
	window.addEventListener('unhandledrejection', onReject);
	return () => {
		window.removeEventListener('error', onError, true);
		window.removeEventListener('unhandledrejection', onReject);
		installed = false;
	};
}

/* ------------------------------------------------------------------ */
/* Storage health + quota-guarded writes                               */
/* ------------------------------------------------------------------ */

export interface StorageReport {
	ok: boolean;
	usedBytes: number;
	limitBytes: number;
	localStorageOk: boolean;
	sessionStorageOk: boolean;
}

/** Test whether localStorage / sessionStorage are usable (private mode, quota). */
export function storageHealthy(): { local: boolean; session: boolean } {
	let local = false, session = false;
	try { localStorage.setItem('poke-probe', '1'); localStorage.removeItem('poke-probe'); local = true; } catch { local = false; }
	try { sessionStorage.setItem('poke-probe', '1'); sessionStorage.removeItem('poke-probe'); session = true; } catch { session = false; }
	return { local, session };
}

/** Best-effort storage usage estimate (null when the browser can't tell). */
export async function storageEstimate(): Promise<StorageReport | null> {
	if (!browser) return null;
	const h = storageHealthy();
	let usedBytes = 0, limitBytes = 0;
	try {
		if (navigator.storage?.estimate) {
			const e = await navigator.storage.estimate();
			usedBytes = e.usage ?? 0; limitBytes = e.quota ?? 0;
		}
	} catch { /* not supported */ }
	return { ok: h.local, usedBytes, limitBytes, localStorageOk: h.local, sessionStorageOk: h.session };
}

/**
 * Safe localStorage.setItem — never throws. If the quota is hit, it clears
 * disposable keys (drafts, api cache, diag) and retries once.
 */
export function safeSet(key: string, value: string): boolean {
	try { localStorage.setItem(key, value); return true; } catch {
		try {
			for (const k of Object.keys(localStorage)) {
				if (k.startsWith('poke-draft-') || k.startsWith('poke-api-cache') || k === DIAG_KEY) localStorage.removeItem(k);
			}
			localStorage.setItem(key, value);
			return true;
		} catch { return false; }
	}
}

export function safeGet(key: string): string | null {
	try { return localStorage.getItem(key); } catch { return null; }
}

/* ------------------------------------------------------------------ */
/* Self-check                                                          */
/* ------------------------------------------------------------------ */

export interface CheckResult { id: string; label: string; ok: boolean | null; detail: string }

/**
 * Run a quick health check of the app: storage, service worker, crypto,
 * canvas, WebAssembly, workers, plus recent diagnostics. Used by the
 * Self-Check page/section and callable from tests.
 */
export async function runSelfCheck(extra: { toolCount?: number; hasEngine?: boolean } = {}): Promise<CheckResult[]> {
	const out: CheckResult[] = [];
	const st = await storageEstimate();
	out.push({ id: 'storage', label: 'Local storage writable', ok: st ? st.localStorageOk : null, detail: st && st.limitBytes ? `${(st.usedBytes / 1048576).toFixed(1)} MB used of ${(st.limitBytes / 1048576).toFixed(0)} MB` : 'Unavailable in this browser' });
	out.push({ id: 'session', label: 'Session storage writable', ok: storageHealthy().session, detail: 'Used for drafts and diagnostics' });
	out.push({ id: 'crypto', label: 'Web Crypto (hashing, encryption)', ok: browser && !!globalThis.crypto?.subtle, detail: 'SHA, AES, HMAC tools' });
	let canvasOk: boolean | null = null;
	try { const c = document.createElement('canvas'); canvasOk = typeof c.getContext === 'function' && !!c.getContext('2d'); } catch { canvasOk = false; }
	out.push({ id: 'canvas', label: 'Canvas (image & PDF tools)', ok: canvasOk, detail: 'Image conversion, PDF rendering' });
	let wasmOk: boolean | null = null;
	try { wasmOk = typeof WebAssembly === 'object' && typeof WebAssembly.compile === 'function'; } catch { wasmOk = false; }
	out.push({ id: 'wasm', label: 'WebAssembly (codecs, PDF, archives)', ok: wasmOk, detail: 'ffmpeg, pdf.js, WASM codecs' });
	out.push({ id: 'worker', label: 'Web Workers (heavy processing off the main thread)', ok: browser && typeof Worker !== 'undefined', detail: 'Keeps the UI responsive' });
	let swState = 'Not registered';
	let swOk: boolean | null = null;
	try {
		if ('serviceWorker' in navigator) {
			const reg = await navigator.serviceWorker.getRegistration();
			if (reg) { swOk = !!reg.active; swState = reg.active ? 'Active — offline ready' : 'Installing…'; }
			else swOk = false;
		} else { swOk = false; swState = 'Not supported'; }
	} catch { swOk = false; }
	out.push({ id: 'sw', label: 'Service worker (offline mode)', ok: swOk, detail: swState });
	if (extra.toolCount !== undefined) out.push({ id: 'tools', label: 'Tool catalog loaded', ok: extra.toolCount > 0, detail: `${extra.toolCount} tools available` });
	if (extra.hasEngine !== undefined) out.push({ id: 'engine', label: 'Engine module ready', ok: extra.hasEngine, detail: extra.hasEngine ? 'Tools can run' : 'Engine missing — reload' });
	const errs = readDiag().filter((d) => d.kind === 'error' || d.kind === 'rejection');
	out.push({ id: 'errors', label: 'No errors this session', ok: errs.length === 0, detail: errs.length ? `${errs.length} captured — last: ${errs[errs.length - 1].msg.slice(0, 80)}` : 'All clear' });
	return out;
}

/** Purge everything Poke has stored (prefs, drafts, caches, service worker). */
export async function resetAppData(): Promise<void> {
	if (!browser) return;
	try { localStorage.clear(); } catch { /* ignore */ }
	try { sessionStorage.clear(); } catch { /* ignore */ }
	try {
		if ('caches' in window) { const keys = await caches.keys(); await Promise.all(keys.map((k) => caches.delete(k))); }
	} catch { /* ignore */ }
	try {
		if ('serviceWorker' in navigator) {
			const reg = await navigator.serviceWorker.getRegistration();
			await reg?.unregister();
		}
	} catch { /* ignore */ }
}

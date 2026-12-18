/**
 * The invisible smart engine. Everything here is progressive enhancement:
 * if a capability is missing (no Worker, no OPFS, small screen, memory pressure),
 * callers fall back to the plain path and tools keep working exactly as before.
 */
import { browser } from '$app/environment';
import type { ToolOutput } from '$lib/tools/types';
import { loadToolRunner } from '$lib/generated/runners';
import { metaOf } from '$lib/meta';
import { toast } from '$lib/stores/toast.svelte';

// ---------------------------------------------------------------------------
// 1. Device profile — one shared MediaQueryList instead of per-component listeners
// ---------------------------------------------------------------------------
class DeviceProfile {
	coarse = false;
	reduced = false;
	compact = false;
	private started = false;

	init() {
		if (!browser || this.started) return;
		this.started = true;
		const mq = (q: string) => window.matchMedia(q);
		const coarseM = mq('(pointer: coarse)');
		const redM = mq('(prefers-reduced-motion: reduce)');
		const compM = mq('(max-width: 767px)');
		this.coarse = coarseM.matches;
		this.reduced = redM.matches;
		this.compact = compM.matches;
		coarseM.addEventListener('change', (e) => (this.coarse = e.matches));
		redM.addEventListener('change', (e) => (this.reduced = e.matches));
		compM.addEventListener('change', (e) => (this.compact = e.matches));
	}
}

export const device = new DeviceProfile();

// ---------------------------------------------------------------------------
// 2. Memory watchdog — pre-emptive GC of blob URLs + gentle stall warning
// ---------------------------------------------------------------------------
const liveUrls = new Set<string>();

export function trackUrl(u: string) {
	liveUrls.add(u);
	return u;
}

export function releaseUrl(u: string) {
	if (liveUrls.has(u)) {
		try { URL.revokeObjectURL(u); } catch { /* already gone */ }
		liveUrls.delete(u);
	}
}

export function releaseAllUrls() {
	for (const u of [...liveUrls]) releaseUrl(u);
}

/** Soft warning when the page is holding a lot of memory (Chrome exposes this). */
export function checkMemory(): 'ok' | 'tight' | 'critical' {
	if (!browser) return 'ok';
	const m = (performance as any).memory;
	if (!m) return 'ok';
	const ratio = m.usedJSHeapSize / m.jsHeapSizeLimit;
	if (ratio > 0.92) return 'critical';
	if (ratio > 0.78) return 'tight';
	return 'ok';
}

/** If the tab was hidden while memory got tight, reload cleanly when the user comes back. */
let visReloadInstalled = false;
export function installVisibilityReload() {
	if (!browser || visReloadInstalled) return;
	visReloadInstalled = true;
	let wasHidden = false;
	let reloadPending = false;
	document.addEventListener('visibilitychange', () => {
		if (document.visibilityState === 'hidden') {
			wasHidden = true;
			if (checkMemory() === 'critical') reloadPending = true;
		} else if (wasHidden) {
			wasHidden = false;
			if (reloadPending) {
				reloadPending = false;
				location.reload();
			}
		}
	});
}

// ---------------------------------------------------------------------------
// 3. Crash guard — if the app died mid-session, restore state on next boot
// ---------------------------------------------------------------------------
let crashGuardInstalled = false;
export function installCrashGuard() {
	if (!browser || crashGuardInstalled) return;
	crashGuardInstalled = true;
	const KEY = 'poke-session-v1';
	const write = (dead: boolean) => {
		try {
			const prev = JSON.parse(sessionStorage.getItem(KEY) || '{}');
			sessionStorage.setItem(KEY, JSON.stringify({ files: prev.files || 0, dead }));
		} catch { /* ignore */ }
	};
	window.addEventListener('error', (e) => {
		if (e.message && /out of memory|allocation/i.test(e.message)) write(true);
	});
	window.addEventListener('unhandledrejection', (e) => {
		const msg = String((e.reason && e.reason.message) || e.reason || '');
		if (/out of memory|allocat|Array buffer allocation/i.test(msg)) {
			write(true);
			toast.push('Ran out of memory — your page is back, nothing was lost. Try a smaller file.', 'warn', 6000);
			e.preventDefault();
		}
	});
	window.addEventListener('pagehide', () => write(false));
}

// ---------------------------------------------------------------------------
// 4. Draft guard — textarea drafts survive accidental reloads and tab crashes
// ---------------------------------------------------------------------------
export function saveDraft(slug: string, text: string) {
	if (!browser) return;
	try {
		if (!text) { sessionStorage.removeItem(`poke-draft-${slug}`); return; }
		if (text.length > 200_000) return;
		sessionStorage.setItem(`poke-draft-${slug}`, text);
	} catch { /* quota */ }
}

export function takeDraft(slug: string): string {
	if (!browser) return '';
	try { return sessionStorage.getItem(`poke-draft-${slug}`) ?? ''; } catch { return ''; }
}

export function clearDraft(slug: string) {
	if (!browser) return;
	try { sessionStorage.removeItem(`poke-draft-${slug}`); } catch { /* ignore */ }
}

// ---------------------------------------------------------------------------
// 5. Wake lock — keep the screen on while a long tool runs
// ---------------------------------------------------------------------------
let wakeLock: any = null;

export async function acquireWakeLock() {
	if (!browser || !('wakeLock' in navigator) || device.compact) return;
	try { wakeLock = await (navigator as any).wakeLock.request('screen'); } catch { /* denied */ }
}

export function releaseWakeLock() {
	try { wakeLock?.release?.(); } catch { /* ignore */ }
	wakeLock = null;
}

// ---------------------------------------------------------------------------
// 6. OPFS result cache — reusable "result bin" that survives reloads
// ---------------------------------------------------------------------------
export interface CachedResult {
	slug: string;
	name: string;
	type: string;
	size: number;
	ts: number;
}

const BIN_DIR = 'poke-results';

async function opfsDir(): Promise<FileSystemDirectoryHandle | null> {
	if (!browser || !(navigator as any).storage?.getDirectory) return null;
	try {
		const root = await (navigator as any).storage.getDirectory();
		return await root.getDirectoryHandle(BIN_DIR, { create: true });
	} catch { return null; }
}

export async function binSave(slug: string, name: string, blob: Blob): Promise<boolean> {
	const dir = await opfsDir();
	if (!dir) return false;
	try {
		const h = await dir.getFileHandle(name, { create: true });
		const w = await (h as any).createWritable();
		await w.write(blob);
		await w.close();
		const idx = await binIndex();
		const next = [{ slug, name, type: blob.type || 'application/octet-stream', size: blob.size, ts: Date.now() }, ...idx.filter((x) => x.name !== name)].slice(0, 5);
		const ih = await dir.getFileHandle('.index.json', { create: true });
		const iw = await (ih as any).createWritable();
		await iw.write(JSON.stringify(next));
		await iw.close();
		return true;
	} catch { return false; }
}

export async function binIndex(): Promise<CachedResult[]> {
	const dir = await opfsDir();
	if (!dir) return [];
	try {
		const ih = await dir.getFileHandle('.index.json');
		const f = await ih.getFile();
		const arr = JSON.parse(await f.text());
		return Array.isArray(arr) ? arr : [];
	} catch { return []; }
}

export async function binOpen(name: string): Promise<File | null> {
	const dir = await opfsDir();
	if (!dir) return null;
	try {
		const h = await dir.getFileHandle(name);
		return await h.getFile();
	} catch { return null; }
}

export async function binClear() {
	const dir = await opfsDir();
	if (!dir) return;
	try {
		for await (const [name] of (dir as any).entries()) await (dir as any).removeEntry(name);
	} catch { /* ignore */ }
}

// ---------------------------------------------------------------------------
// 7. Batch engine — apply one text tool to every file, packaging outputs in a zip
// ---------------------------------------------------------------------------
export interface BatchResult {
	ok: { name: string; blob: Blob; note?: string }[];
	failed: { name: string; error: string }[];
}

function withTimeout<T>(p: Promise<T>, ms: number, label: string): Promise<T> {
	return Promise.race([
		p,
		new Promise<T>((_, rej) => setTimeout(() => rej(new Error(`${label} took too long and was skipped`)), ms))
	]);
}

export async function runBatch(
	slug: string,
	files: File[],
	options: Record<string, any>,
	onProgress: (done: number, total: number, current: string) => void
): Promise<BatchResult> {
	const runner = await loadToolRunner(slug);
	const res: BatchResult = { ok: [], failed: [] };
	if (!runner) return res;
	for (let i = 0; i < files.length; i++) {
		const f = files[i];
		onProgress(i, files.length, f.name);
		try {
			const buffer = await f.arrayBuffer();
			// Text-mode tools read `text` — hand each dropped file's content through the same way the single-file path does.
			let text = '';
			if (f.size < 20 * 1024 * 1024) { try { text = await f.text(); } catch { text = ''; } }
			const out = await withTimeout(
				runner.run({ buffer, file: f, files: [f], text, options: { ...options }, onProgress: () => {} }),
				60_000,
				f.name
			);
			collectOutputs(out, f.name, slug, res.ok);
			// A short yield keeps the UI breathing between files.
			await new Promise((r) => setTimeout(r, 0));
		} catch (e: any) {
			res.failed.push({ name: f.name, error: String(e?.message || e).slice(0, 140) });
		}
	}
	onProgress(files.length, files.length, '');
	return res;
}

function collectOutputs(out: ToolOutput, srcName: string, slug: string, sink: { name: string; blob: Blob; note?: string }[]) {
	const base = srcName.replace(/\.[^.]+$/, '');
	if (out.artifacts?.length) {
		for (const a of out.artifacts) {
			const name = a.name.includes('.') ? a.name : `${base}-${slug}${extFor(a.kind)}`;
			sink.push({ name, blob: a.blob, note: a.note });
		}
	} else if (out.text != null || out.html != null) {
		const content = out.text ?? out.html ?? '';
		sink.push({ name: `${base}-${slug}.txt`, blob: new Blob([content], { type: 'text/plain' }) });
	}
}

function extFor(kind?: string) {
	return kind === 'image' ? '.png' : kind === 'pdf' ? '.pdf' : kind === 'audio' ? '.mp3' : kind === 'video' ? '.mp4' : kind === 'archive' ? '.zip' : '.bin';
}

export async function zipOutputs(items: { name: string; blob: Blob }[]): Promise<Blob> {
	const { zipSync } = await import('fflate');
	const entries: Record<string, Uint8Array> = {};
	const used = new Set<string>();
	for (const it of items) {
		let name = it.name;
		if (used.has(name)) name = name.replace(/(\.[^.]+)?$/, `-${used.size}$1`);
		used.add(name);
		entries[name] = new Uint8Array(await it.blob.arrayBuffer());
	}
	const zipped = zipSync(entries, { level: 4 });
	return new Blob([zipped as unknown as BlobPart], { type: 'application/zip' });
}

// ---------------------------------------------------------------------------
// 8. Multi-file combine — whole-file tools become "drop many, get one merge"
// ---------------------------------------------------------------------------
export function canCombine(slug: string, meta: { input?: { mode?: string; bare?: boolean; multiple?: boolean } } | null | undefined): boolean {
	if (!meta || meta.input?.mode === 'text' || meta.input?.bare) return false;
	if (meta.input?.multiple) return false;
	const bits = slug.split('-');
	const verb = bits[0];
	return /^(compress|resize|rotate|convert|flatten|optimize)$/.test(verb) || /-to-/.test(slug);
}

export async function runCombine(
	slug: string,
	files: File[],
	options: Record<string, any>,
	onProgress: (done: number, total: number, current: string) => void
): Promise<BatchResult> {
	const runner = await loadToolRunner(slug);
	const res: BatchResult = { ok: [], failed: [] };
	if (!runner) return res;
	for (let i = 0; i < files.length; i++) {
		const f = files[i];
		onProgress(i, files.length, f.name);
		try {
			const buffer = await f.arrayBuffer();
			const out = await withTimeout(
				runner.run({ buffer, file: f, files: [f], text: '', options: { ...options }, onProgress: () => {} }),
				60_000,
				f.name
			);
			// Prefer the artifact with the same base name — skip stray extras (e.g. diffs).
			const arts = out.artifacts ?? [];
			const primary = arts.find((a) => a.name.startsWith(f.name.replace(/\.[^.]+$/, ''))) ?? arts[0];
			if (primary) res.ok.push({ name: primary.name, blob: primary.blob, note: primary.note });
			else if (out.text != null) res.ok.push({ name: `${f.name.replace(/\.[^.]+$/, '')}.txt`, blob: new Blob([out.text], { type: 'text/plain' }) });
		} catch (e: any) {
			res.failed.push({ name: f.name, error: String(e?.message || e).slice(0, 140) });
		}
		await new Promise((r) => setTimeout(r, 0));
	}
	onProgress(files.length, files.length, '');
	return res;
}

// ---------------------------------------------------------------------------
// 9. Worker offload probe — capability router for heavy tools
// ---------------------------------------------------------------------------
export const canWorker = browser && typeof Worker !== 'undefined';
export const canOpfs = browser && !!(navigator as any)?.storage?.getDirectory;
export const supportsFilePicker = browser && 'showOpenFilePicker' in window;

// ---------------------------------------------------------------------------
// 10. Fingerprint — invisible provenance stamp inside PNG results (tEXt chunk)
// ---------------------------------------------------------------------------
let crcTable: Uint32Array | null = null;
function crc32(bytes: Uint8Array): number {
	if (!crcTable) {
		crcTable = new Uint32Array(256);
		for (let n = 0; n < 256; n++) {
			let c = n;
			for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
			crcTable[n] = c >>> 0;
		}
	}
	let c = 0xffffffff;
	for (let i = 0; i < bytes.length; i++) c = crcTable[(c ^ bytes[i]) & 0xff] ^ (c >>> 8);
	return (c ^ 0xffffffff) >>> 0;
}

/** Stamp a tiny "Software: Poke" tEXt chunk into PNG results. Non-PNGs pass through untouched. */
export async function stampMeta(name: string, blob: Blob, note: string): Promise<Blob> {
	const isPng = /\.png$/i.test(name) || blob.type === 'image/png';
	if (!isPng || blob.size > 12 * 1024 * 1024) return blob;
	const buf = new Uint8Array(await blob.arrayBuffer());
	// PNG signature must match; then insert after IHDR (first chunk) — text chunks are valid anywhere before IEND.
	const sig = [137, 80, 78, 71, 13, 10, 26, 10];
	for (let i = 0; i < 8; i++) if (buf[i] !== sig[i]) return blob;
	const ihdrLen = (buf[8] << 24) | (buf[9] << 16) | (buf[10] << 8) | buf[11];
	const insertAt = 8 + 4 + 4 + ihdrLen + 4; // sig + len + type + data + crc
	const data = new TextEncoder().encode('Software\u0000' + note.slice(0, 120));
	const chunk = new Uint8Array(4 + 4 + data.length + 4);
	const dv = new DataView(chunk.buffer);
	dv.setUint32(0, data.length);
	chunk.set([116, 69, 88, 116], 4); // 'tEXt'
	chunk.set(data, 8);
	const crcInput = new Uint8Array(4 + data.length);
	crcInput.set([116, 69, 88, 116], 0);
	crcInput.set(data, 4);
	dv.setUint32(8 + data.length, crc32(crcInput));
	const out = new Uint8Array(buf.length + chunk.length);
	out.set(buf.subarray(0, insertAt), 0);
	out.set(chunk, insertAt);
	out.set(buf.subarray(insertAt), insertAt + chunk.length);
	return new Blob([out as unknown as BlobPart], { type: 'image/png' });
}

// ---------------------------------------------------------------------------
// 11. Drop guard — the file you dropped survives an accidental reload (IndexedDB)
// ---------------------------------------------------------------------------
const IDB_NAME = 'poke-handoff';
const IDB_STORE = 'files';

function idbOpen(): Promise<IDBDatabase | null> {
	return new Promise((res) => {
		if (!browser || !('indexedDB' in window)) return res(null);
		try {
			const req = indexedDB.open(IDB_NAME, 1);
			req.onupgradeneeded = () => { req.result.createObjectStore(IDB_STORE); };
			req.onsuccess = () => res(req.result);
			req.onerror = () => res(null);
		} catch { res(null); }
	});
}

/** Remember the dropped file (if small enough) so a reload doesn't lose it. */
export async function persistDrop(file: File | undefined | null, slug: string) {
	if (!file || file.size > 20 * 1024 * 1024) return;
	try {
		// Read the bytes BEFORE opening the transaction — an await inside the tx
		// would let IndexedDB auto-commit before the put() runs.
		const data = await file.arrayBuffer();
		const db = await idbOpen();
		if (!db) return;
		const tx = db.transaction(IDB_STORE, 'readwrite');
		tx.objectStore(IDB_STORE).put({ name: file.name, type: file.type, ts: Date.now(), slug, data }, 'last');
	} catch { /* quota */ }
}

/** Recover a recently dropped file (same tool or any tool, < 20 minutes old). */
export async function recoverDrop(slug: string): Promise<File | null> {
	const db = await idbOpen();
	if (!db) return null;
	try {
		const rec = await new Promise<any>((res) => {
			const r = db.transaction(IDB_STORE).objectStore(IDB_STORE).get('last');
			r.onsuccess = () => res(r.result);
			r.onerror = () => res(null);
		});
		if (!rec || !rec.data) return null;
		if (Date.now() - rec.ts > 20 * 60 * 1000) return null;
		// Only resurrect a file for the SAME tool — never leak a file into an unrelated tool.
		if (rec.slug !== slug) return null;
		return new File([rec.data], rec.name, { type: rec.type || 'application/octet-stream' });
	} catch { return null; }
}

export async function clearDrop() {
	const db = await idbOpen();
	if (!db) return;
	try { db.transaction(IDB_STORE, 'readwrite').objectStore(IDB_STORE).delete('last'); } catch { /* ignore */ }
}

/* Poke service worker — app shell + static assets, offline-first for visited pages. */
const CACHE = 'poke-v4';
const CORE = ['/', '/tools', '/pipeline', '/install', '/about', '/manifest.webmanifest', '/favicon.svg'];

self.addEventListener('install', (event) => {
	event.waitUntil(
		caches.open(CACHE).then((c) => c.addAll(CORE).catch(() => {})).then(() => self.skipWaiting())
	);
});

self.addEventListener('activate', (event) => {
	event.waitUntil(
		caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim())
	);
});

self.addEventListener('fetch', (event) => {
	const req = event.request;
	if (req.method !== 'GET') return;
	const url = new URL(req.url);
	if (url.origin !== self.origin) return;
	// Navigations: network-first, fall back to cached page or shell.
	if (req.mode === 'navigate') {
		event.respondWith(
			fetch(req).then((res) => {
				const copy = res.clone();
				caches.open(CACHE).then((c) => c.put(req, copy)).catch(() => {});
				return res;
			}).catch(async () => {
				const cached = await caches.match(req);
				return cached || (await caches.match('/')) || new Response('Offline', { status: 503, headers: { 'Content-Type': 'text/plain' } });
			})
		);
		return;
	}
	// Static assets (JS/CSS/WASM/fonts/icons): cache-first, then network + cache.
	event.respondWith(
		caches.match(req).then((cached) => {
			if (cached) return cached;
			return fetch(req).then((res) => {
				if (res && res.ok && (req.destination === 'script' || req.destination === 'style' || req.destination === 'image' || req.destination === 'font' || url.pathname.endsWith('.wasm') || url.pathname.endsWith('.js') || url.pathname.endsWith('.css'))) {
					const copy = res.clone();
					caches.open(CACHE).then((c) => c.put(req, copy)).catch(() => {});
				}
				return res;
			}).catch(() => caches.match('/') || new Response('', { status: 504 }));
		})
	);
});

self.addEventListener('message', (event) => {
	if (!event.data) return;
	if (event.data.type === 'SKIP_WAITING') self.skipWaiting();
	// Offline smartness: quietly pre-cache favourite tool pages + their chunks
	// so a favourite opens instantly with zero connection.
	if (event.data.type === 'PRECACHE' && Array.isArray(event.data.urls)) {
		event.waitUntil(
			caches.open(CACHE).then(async (c) => {
				for (const u of event.data.urls.slice(0, 12)) {
					try {
						if (await c.match(u)) continue;
						const res = await fetch(u, { credentials: 'same-origin' });
						if (res && res.ok) await c.put(u, res.clone());
					} catch { /* offline right now — try next time */ }
				}
			}).catch(() => {})
		);
	}
	// Self-healing: drop bulky cached responses when memory is tight; keep the core shell.
	if (event.data.type === 'PURGE_CACHE') {
		event.waitUntil(
			caches.open(CACHE).then(async (c) => {
				const keep = new Set(CORE);
				const keys = await c.keys();
				await Promise.all(keys.map((k) => { const p = new URL(k.url).pathname; return keep.has(p) ? undefined : c.delete(k); }));
			}).catch(() => {})
		);
	}
	// Report whether a URL is available offline (used by tool pages for a quiet badge).
	if (event.data.type === 'CHECK_CACHED') {
		event.waitUntil(
			caches.match(event.data.url).then((r) => {
				event.source?.postMessage({ type: 'CACHED_STATUS', url: event.data.url, cached: !!r });
			}).catch(() => {})
		);
	}
});

/* Poke service worker — app shell + static assets, offline-first for visited pages. */
/* Generated from scripts/sw.template.js by scripts/gen-static.mjs — do not edit static/sw.js directly. */
const CACHE = 'poke-__CACHE_VERSION__';
const CORE = ['/', '/tools', '/guides', '/faq', '/pipeline', '/install', '/about', '/manifest.webmanifest', '/favicon.svg'];

const OFFLINE_HTML =
	'<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">' +
	'<title>Offline — Poke</title><style>' +
	'*{box-sizing:border-box}body{margin:0;min-height:100vh;display:grid;place-items:center;padding:24px;background:#d9d5f6;color:#2d2a42;font-family:Inter,system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;' +
	'background-image:radial-gradient(900px 480px at 10% -10%,rgba(255,255,255,.6),transparent 70%),radial-gradient(800px 480px at 95% 5%,rgba(101,83,232,.24),transparent 72%)}' +
	'.card{width:min(100%,440px);background:#fbfaf7;border:1px solid rgba(27,24,48,.08);border-radius:28px;padding:34px 28px;text-align:center;box-shadow:0 30px 70px -36px rgba(30,20,95,.55)}' +
	'.tile{display:inline-grid;place-items:center;width:58px;height:58px;border-radius:18px;background:#e7e1ff;border:1px solid rgba(27,24,48,.08);font-size:26px}' +
	'h1{font-family:Georgia,"Times New Roman",serif;font-size:30px;line-height:1.08;letter-spacing:-.02em;margin:16px 0 8px;color:#1b1830}' +
	'p{margin:0 0 18px;font-size:14px;line-height:1.6;color:#77738c}' +
	'button,a.btn{display:inline-flex;align-items:center;justify-content:center;gap:8px;min-height:44px;padding:10px 20px;border-radius:999px;font-weight:600;font-size:14px;text-decoration:none;cursor:pointer}' +
	'button{border:0;background:#1b1830;color:#fbfaf7}button.ghost{background:transparent;color:#1b1830;border:1px solid #d8d3c8}' +
	'.row{display:flex;flex-wrap:wrap;justify-content:center;gap:10px}</style></head><body><div class="card">' +
	'<span class="tile">📡</span><h1>You’re offline</h1>' +
	'<p>This page hasn’t been saved on your device yet. Tool pages you’ve visited keep working with no connection — go back to them, or reconnect to load this one.</p>' +
	'<div class="row"><button onclick="location.reload()">Try again</button><a class="btn ghost" href="/">Open Poke home</a></div>' +
	'</div></body></html>';

self.addEventListener('install', (event) => {
	event.waitUntil(
		caches
			.open(CACHE)
			.then((c) => Promise.all(CORE.map((u) => c.add(u).catch(() => {}))))
			.then(() => self.skipWaiting())
	);
});

self.addEventListener('activate', (event) => {
	event.waitUntil(
		caches
			.keys()
			.then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
			.then(() => self.clients.claim())
	);
});

function offlineResponse() {
	return new Response(OFFLINE_HTML, {
		status: 200,
		headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' }
	});
}

self.addEventListener('fetch', (event) => {
	const req = event.request;
	if (req.method !== 'GET') return;
	const url = new URL(req.url);
	if (url.origin !== self.origin) return;
	// Navigations: network-first, fall back to cached page, the cached shell, then a friendly offline page.
	if (req.mode === 'navigate') {
		event.respondWith(
			fetch(req)
				.then((res) => {
					const copy = res.clone();
					caches.open(CACHE).then((c) => c.put(req, copy)).catch(() => {});
					return res;
				})
				.catch(async () => {
					const cached = await caches.match(req);
					if (cached) return cached;
					const shell = (await caches.match('/')) || (await caches.match('/tools'));
					if (shell) return shell;
					return offlineResponse();
				})
		);
		return;
	}
	// Static assets (JS/CSS/WASM/fonts/icons): cache-first, then network + cache.
	event.respondWith(
		caches.match(req).then((cached) => {
			if (cached) return cached;
			return fetch(req)
				.then((res) => {
					if (
						res &&
						res.ok &&
						(req.destination === 'script' ||
							req.destination === 'style' ||
							req.destination === 'image' ||
							req.destination === 'font' ||
							url.pathname.endsWith('.wasm') ||
							url.pathname.endsWith('.js') ||
							url.pathname.endsWith('.css'))
					) {
						const copy = res.clone();
						caches.open(CACHE).then((c) => c.put(req, copy)).catch(() => {});
					}
					return res;
				})
				.catch(async () => (await caches.match(req)) || new Response('', { status: 504 }));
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
			caches
				.open(CACHE)
				.then(async (c) => {
					for (const u of event.data.urls.slice(0, 12)) {
						try {
							if (await c.match(u)) continue;
							const res = await fetch(u, { credentials: 'same-origin' });
							if (res && res.ok) await c.put(u, res.clone());
						} catch {
							/* offline right now — try next time */
						}
					}
				})
				.catch(() => {})
		);
	}
	// Self-healing: drop bulky cached responses when memory is tight; keep the core shell.
	if (event.data.type === 'PURGE_CACHE') {
		event.waitUntil(
			caches
				.open(CACHE)
				.then(async (c) => {
					const keep = new Set(CORE);
					const keys = await c.keys();
					await Promise.all(
						keys.map((k) => {
							const p = new URL(k.url).pathname;
							return keep.has(p) ? undefined : c.delete(k);
						})
					);
				})
				.catch(() => {})
		);
	}
	// Report whether a URL is available offline (used by tool pages for a quiet badge).
	if (event.data.type === 'CHECK_CACHED') {
		event.waitUntil(
			caches
				.match(event.data.url)
				.then((r) => {
					event.source?.postMessage({ type: 'CACHED_STATUS', url: event.data.url, cached: !!r });
				})
				.catch(() => {})
		);
	}
});

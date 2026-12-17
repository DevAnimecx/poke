import { defineTool } from '../../engine';

/* ------------------------------------------------------------------ */
/*  CORS Tester                                                          */
/* ------------------------------------------------------------------ */

export const corsTester = defineTool({
	slug: 'cors-tester',
	name: 'CORS Tester',
	category: 'webdev',
	tagline: 'Send a request from your browser to any URL and see whether CORS allows it.',
	description: 'Test CORS headers of any URL from your browser. See whether cross-origin requests are allowed — no signup, nothing stored.',
	answer: "Poke's CORS Tester makes a fetch() request from your browser to the URL you enter and reports whether the CORS policy allowed it — plus any response headers the server exposes (Access-Control-Allow-Origin, Allow-Credentials, exposed headers, and the preflight result for non-simple requests). This is the only Poke tool that contacts a third-party server — the request is made directly from your browser at your request, nothing passes through Poke.",
	keywords: ['cors tester', 'test cors headers', 'cors checker online', 'access-control-allow-origin', 'cors test'],
	input: { mode: 'text', label: 'URL to test', placeholder: 'https://api.example.com/data' },
	options: [
		{ id: 'method', label: 'HTTP method', type: 'select', default: 'GET', options: [{ value: 'GET', label: 'GET (simple request)' }, { value: 'HEAD', label: 'HEAD' }, { value: 'POST', label: 'POST (triggers preflight with JSON)' }] },
		{ id: 'contentType', label: 'POST Content-Type', type: 'select', default: 'application/json', options: [{ value: 'application/json', label: 'application/json (preflighted)' }, { value: 'text/plain', label: 'text/plain (simple)' }, { value: 'application/x-www-form-urlencoded', label: 'form-urlencoded (simple)' }] },
		{ id: 'customHeader', label: 'Extra request header (e.g. Authorization: Bearer …)', type: 'text', default: '', placeholder: 'X-Test: 1' },
		{ id: 'body', label: 'POST body (optional)', type: 'textarea', default: '' }
	],
	related: ['api-doc-preview', 'meta-tag-preview', 'sql-to-json', 'json-validator'],
	faq: [
		{ q: 'Why do most header values show as "not visible"?', a: 'The browser hides response headers that are not listed in Access-Control-Expose-Headers. Only the CORS-safelisted headers (cache-control, content-type, expires…) and explicitly exposed ones are readable from JavaScript — this is a browser security rule, not a Poke limitation.' },
		{ q: 'What does the result tell me?', a: '"Fetch succeeded" means the request reached the server and the response passed CORS for this origin. "Blocked by CORS" means the response arrived but had no matching Access-Control-Allow-Origin for this origin. "Network error" means the request never got a usable response (DNS, TLS, offline, or blocked by an extension).' },
		{ q: 'Does Poke proxy the request?', a: 'No. The request is a normal fetch() made by your own browser straight to the URL — exactly what your app would do. This is the one tool that talks to a third-party server because that is the point of a CORS check.' }
	],
	async run({ text, options }) {
		let url = text.trim();
		if (!url) throw new Error('Enter the URL you want to test, e.g. https://api.example.com/data');
		if (!/^https?:\/\//i.test(url)) url = 'https://' + url;
		let parsed: URL;
		try { parsed = new URL(url); } catch { throw new Error('That is not a valid URL.'); }
		const method = String(options.method || 'GET');
		const headers: Record<string, string> = {};
		if (method === 'POST') headers['Content-Type'] = String(options.contentType || 'application/json');
		const extra = String(options.customHeader || '').trim();
		if (extra && extra.includes(':')) {
			const i = extra.indexOf(':');
			headers[extra.slice(0, i).trim()] = extra.slice(i + 1).trim();
		}
		const opaque = false;
		void opaque;
		const t0 = performance.now();
		const lines: string[] = [];
		lines.push(`Request: ${method} ${parsed.href}`);
		lines.push(`Origin:  ${location.origin}`);
		const shownHeaders = Object.keys(headers);
		if (shownHeaders.length) lines.push(`Headers sent: ${shownHeaders.map((h) => `${h}: ${headers[h]}`).join(' · ')}`);
		// 1) The real CORS fetch
		let corsOk = false;
		let status = 0;
		let statusText = '';
		let readable: Record<string, string> = {};
		let errorName = '';
		try {
			const res = await fetch(parsed.href, {
				method,
				headers,
				mode: 'cors',
				credentials: 'omit',
				cache: 'no-store',
				body: method === 'POST' ? (String(options.body || '') || (headers['Content-Type']?.includes('json') ? '{}' : '')) : undefined
			});
			corsOk = true;
			status = res.status;
			statusText = res.statusText;
			res.headers.forEach((v, k) => { readable[k] = v; });
		} catch (e: any) {
			errorName = e?.name === 'AbortError' ? 'Aborted' : 'TypeError (network or CORS)';
		}
		const ms = Math.round(performance.now() - t0);
		// 2) no-cors probe — tells us whether the server is reachable at all
		let reachable: 'yes' | 'no' | 'unknown' = 'unknown';
		if (!corsOk) {
			try {
				await fetch(parsed.href, { method: 'HEAD', mode: 'no-cors', cache: 'no-store' });
				reachable = 'yes';
			} catch {
				try { await fetch(parsed.href, { mode: 'no-cors', cache: 'no-store' }); reachable = 'yes'; } catch { reachable = 'no'; }
			}
		}
		const esc = (s: string) => s.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
		let verdict: string;
		let detail: string;
		let badge: string;
		if (corsOk) {
			const acao = readable['access-control-allow-origin'] ?? null;
			verdict = 'CORS allowed ✓ — the request succeeded';
			badge = 'ok';
			detail = [
				`HTTP ${status}${statusText ? ' ' + statusText : ''} · ${ms} ms`,
				`Access-Control-Allow-Origin: ${acao ?? '(not exposed — present but hidden, or the resource is same-origin)'}`,
				readable['access-control-allow-credentials'] ? `Access-Control-Allow-Credentials: ${readable['access-control-allow-credentials']}` : '',
				readable['access-control-expose-headers'] ? `Access-Control-Expose-Headers: ${readable['access-control-expose-headers']}` : '',
				readable['vary'] ? `Vary: ${readable['vary']}` : ''
			].filter(Boolean).join('\n');
		} else if (reachable === 'yes') {
			verdict = 'Blocked by CORS ✕ — the server responded, but the browser refused to share it';
			badge = 'bad';
			detail = [
				`The no-cors probe reached the server, so it is online. The cross-origin response was missing or did not match:`,
				`  • header Access-Control-Allow-Origin must be "*" or the exact origin ${location.origin}`,
				`  • for ${method === 'POST' ? 'application/json or custom headers, the server must also answer the OPTIONS preflight' : 'credentialed requests, Allow-Origin cannot be "*"'}`,
				method === 'POST' && headers['Content-Type'] === 'application/json' ? 'This POST is “non-simple”, so the browser first sends an OPTIONS preflight — if the server does not answer it with Access-Control-Allow-Methods/Headers, the request is blocked before your POST is ever sent.' : ''
			].filter(Boolean).join('\n');
		} else {
			verdict = 'Network error — could not reach the server';
			badge = 'bad';
			detail = [
				`Error: ${errorName || 'fetch failed'} · ${ms} ms`,
				'The request did not complete at all: check the URL, the protocol (http vs https), TLS certificate, DNS, or a browser extension / ad-blocker that blocks the host. A server that is offline looks identical to a CORS block from JavaScript\'s point of view — the probe above distinguishes them.'
			].join('\n');
		}
		const textOut = `${verdict}\n${detail}${corsOk && Object.keys(readable).length ? `\n\nReadable response headers (${Object.keys(readable).length}):\n` + Object.entries(readable).map(([k, v]) => `  ${k}: ${v.length > 120 ? v.slice(0, 120) + '…' : v}`).join('\n') : ''}`;
		const color = badge === 'ok' ? '#15803d' : '#b91c1c';
		const html = `<div style="font-weight:700;color:${color};font-size:15px;margin-bottom:8px">${esc(verdict)}</div><pre style="margin:0;white-space:pre-wrap;font-size:12px;line-height:1.55;font-family:var(--font-mono)">${esc(detail)}</pre>` +
			(corsOk && Object.keys(readable).length ? `<details style="margin-top:10px"><summary style="cursor:pointer;font-size:13px;font-weight:600">Readable response headers (${Object.keys(readable).length})</summary><div style="margin-top:8px;font-family:var(--font-mono);font-size:12px;line-height:1.7">${Object.entries(readable).map(([k, v]) => `<div><span style="color:var(--muted)">${esc(k)}:</span> ${esc(v.length > 160 ? v.slice(0, 160) + '…' : v)}</div>`).join('')}</div></details>` : '');
		return {
			text: textOut,
			html,
			stats: [
				{ label: 'Verdict', value: badge === 'ok' ? 'Allowed ✓' : reachable === 'yes' ? 'Blocked by CORS' : 'Network error' },
				{ label: 'Time', value: `${ms} ms` },
				{ label: method === 'POST' ? 'HTTP status' : 'Reachable', value: corsOk ? String(status) : reachable === 'yes' ? 'Yes (no-cors)' : 'No' }
			],
			note: 'Request made directly from your browser to the URL you entered — the only tool on Poke that contacts a third-party server (at your request).'
		};
	}
});

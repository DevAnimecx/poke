import { t2, TEXT, BARE2 } from './tpl';
import { nf } from './stats';
import { apiGet, apiText, cell } from './api-helpers';

const textIn = (label: string, placeholder: string, hint?: string) => ({ mode: 'text' as const, single: true, label, placeholder, ...(hint ? { hint } : {}) });

const rowsHtml = (rows: [string, string][]) =>
	`<table style="border-collapse:collapse;width:100%;font-size:13px">${rows.map(([k, v]) => `<tr><th style="text-align:left;padding:6px 14px 6px 0;color:var(--muted);font-weight:600;white-space:nowrap">${cell(k)}</th><td style="padding:6px 0;border-top:1px solid var(--border)">${v}</td></tr>`).join('')}</table>`;

/* ---------- 1. Weather (Open-Meteo) ---------- */
const WMO: Record<number, string> = { 0: 'Clear sky ☀️', 1: 'Mainly clear 🌤', 2: 'Partly cloudy ⛅', 3: 'Overcast ☁️', 45: 'Fog 🌫', 48: 'Rime fog 🌫', 51: 'Light drizzle 🌦', 53: 'Drizzle 🌦', 55: 'Heavy drizzle 🌧', 61: 'Light rain 🌦', 63: 'Rain 🌧', 65: 'Heavy rain 🌧', 71: 'Light snow 🌨', 73: 'Snow 🌨', 75: 'Heavy snow ❄️', 80: 'Rain showers 🌦', 81: 'Showers 🌧', 82: 'Violent showers ⛈', 95: 'Thunderstorm ⛈', 96: 'Thunderstorm w/ hail ⛈', 99: 'Severe thunderstorm ⛈' };

export const weatherNow = t2({
	slug: 'weather-now', name: 'Weather Now (Any City)', cat: 'utility', live: true,
	tag: 'Live current weather + 3-day forecast from Open-Meteo — free, no API key.',
	kw: ['weather today', 'current temperature', 'weather forecast free', 'open meteo weather'],
	input: textIn('City name', 'e.g. London or Sehore, India'), rel: ['weather-forecast-7-day', 'air-quality-check', 'currency-converter-live', 'time-in-city'],
	run: async ({ text, onProgress }) => {
		const city = text.trim();
		if (!city) throw new Error('Type a city name — e.g. “Sehore” or “New Delhi”.');
		onProgress(20, 'Locating city…');
		const geo = await apiGet(`https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(city)}&count=1&language=en&format=json`, { cacheMs: 600_000 });
		const g = geo?.results?.[0];
		if (!g) throw new Error(`Couldn’t find “${city}”. Try the English spelling or add the country, like “Sehore, India”.`);
		onProgress(55, 'Fetching weather…');
		const w = await apiGet(`https://api.open-meteo.com/v1/forecast?latitude=${g.latitude}&longitude=${g.longitude}&current=temperature_2m,relative_humidity_2m,apparent_temperature,precipitation,weather_code,wind_speed_10m&daily=temperature_2m_max,temperature_2m_min,weather_code&timezone=auto&forecast_days=4`);
		const cur = w.current, d = w.daily;
		const rows: [string, string][] = [
			['Place', `${g.name}${g.admin1 ? ', ' + g.admin1 : ''}, ${g.country}`],
			['Condition', WMO[cur.weather_code] ?? `Code ${cur.weather_code}`],
			['Temperature', `${cur.temperature_2m}°C (feels ${cur.apparent_temperature}°C)`],
			['Humidity', `${cur.relative_humidity_2m}%`],
			['Wind', `${cur.wind_speed_10m} km/h`],
			['Precipitation now', `${cur.precipitation} mm`]
		];
		for (let i = 1; i < (d?.time?.length ?? 0); i++) rows.push([`${d.time[i]}`, `${WMO[d.weather_code[i]] ?? ''} · ${d.temperature_2m_min[i]}° – ${d.temperature_2m_max[i]}°C`]);
		return {
			text: rows.map(([k, v]) => `${k.padEnd(16)} ${v}`).join('\n'),
			html: rowsHtml(rows),
			stats: [{ label: 'City', value: g.name }, { label: 'Now', value: `${cur.temperature_2m}°C` }, { label: 'Feels like', value: `${cur.apparent_temperature}°C` }, { label: 'Humidity', value: `${cur.relative_humidity_2m}%` }],
			note: 'Source: Open-Meteo (free, no key). Your city name is sent to their geocoder — nothing else.'
		};
	}
});

export const weather7 = t2({
	slug: 'weather-forecast-7-day', name: '7-Day Weather Forecast', cat: 'utility', live: true,
	tag: 'Week-ahead forecast with highs, lows and rain chance for any city.',
	kw: ['7 day forecast', 'weekly weather', 'weather next week'],
	input: textIn('City name', 'e.g. London or New Delhi'), rel: ['weather-now', 'air-quality-check', 'time-in-city', 'currency-converter-live'],
	run: async ({ text, onProgress }) => {
		const city = text.trim();
		if (!city) throw new Error('Type a city name first.');
		onProgress(25, 'Locating city…');
		const geo = await apiGet(`https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(city)}&count=1&language=en&format=json`, { cacheMs: 600_000 });
		const g = geo?.results?.[0];
		if (!g) throw new Error(`Couldn’t find “${city}”. Try “City, Country”.`);
		onProgress(55, 'Fetching 7-day forecast…');
		const w = await apiGet(`https://api.open-meteo.com/v1/forecast?latitude=${g.latitude}&longitude=${g.longitude}&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max,wind_speed_10m_max&timezone=auto&forecast_days=7`);
		const d = w.daily;
		const rows: [string, string][] = [];
		for (let i = 0; i < d.time.length; i++) rows.push([d.time[i], `${WMO[d.weather_code[i]] ?? ''} · ${d.temperature_2m_min[i]}° → ${d.temperature_2m_max[i]}°C · rain ${d.precipitation_probability_max[i] ?? 0}% · wind ${d.wind_speed_10m_max[i]} km/h`]);
		return { text: `${g.name}, ${g.country}\n\n` + rows.map(([k, v]) => `${k}  ${v}`).join('\n'), html: rowsHtml(rows), stats: [{ label: 'City', value: g.name }, { label: 'Days', value: '7' }, { label: 'Warmest', value: `${Math.max(...d.temperature_2m_max)}°C` }, { label: 'Coolest', value: `${Math.min(...d.temperature_2m_min)}°C` }], note: 'Source: Open-Meteo (free, no key).' };
	}
});

export const aqiCheck = t2({
	slug: 'air-quality-check', name: 'Air Quality (AQI) Checker', cat: 'health', live: true,
	tag: 'Live PM2.5, PM10 and European AQI for any city — free Open-Meteo data.',
	kw: ['aqi today', 'air quality index', 'pm2.5 check', 'pollution level'],
	input: textIn('City name', 'e.g. London or Sehore'), rel: ['weather-now', 'weather-forecast-7-day', 'time-in-city', 'currency-converter-live'],
	run: async ({ text, onProgress }) => {
		const city = text.trim();
		if (!city) throw new Error('Type a city name first.');
		onProgress(25, 'Locating city…');
		const geo = await apiGet(`https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(city)}&count=1&language=en&format=json`, { cacheMs: 600_000 });
		const g = geo?.results?.[0];
		if (!g) throw new Error(`Couldn’t find “${city}”.`);
		onProgress(55, 'Fetching air quality…');
		const a = await apiGet(`https://air-quality-api.open-meteo.com/v1/air-quality?latitude=${g.latitude}&longitude=${g.longitude}&current=european_aqi,us_aqi,pm2_5,pm10,nitrogen_dioxide,ozone,sulphur_dioxide,carbon_monoxide&timezone=auto`);
		const c = a.current;
		const band = (v: number) => (v <= 20 ? 'Good' : v <= 40 ? 'Fair' : v <= 60 ? 'Moderate' : v <= 80 ? 'Poor' : v <= 100 ? 'Very poor' : 'Extremely poor');
		const rows: [string, string][] = [
			['Place', `${g.name}, ${g.country}`],
			['European AQI', `${c.european_aqi} — ${band(c.european_aqi)}`],
			['US AQI', `${c.us_aqi} — ${band(c.us_aqi)}`],
			['PM2.5', `${c.pm2_5} µg/m³`], ['PM10', `${c.pm10} µg/m³`],
			['NO₂', `${c.nitrogen_dioxide} µg/m³`], ['O₃', `${c.ozone} µg/m³`],
			['SO₂', `${c.sulphur_dioxide} µg/m³`], ['CO', `${c.carbon_monoxide} µg/m³`]
		];
		return { text: rows.map(([k, v]) => `${k.padEnd(16)} ${v}`).join('\n'), html: rowsHtml(rows), stats: [{ label: 'AQI (EU)', value: String(c.european_aqi) }, { label: 'Level', value: band(c.european_aqi) }, { label: 'PM2.5', value: `${c.pm2_5} µg/m³` }], note: 'Source: Open-Meteo Air Quality API (free, no key).' };
	}
});

/* ---------- 2. Currency & crypto ---------- */
export const currencyLive = t2({
	slug: 'currency-converter-live', name: 'Live Currency Converter', cat: 'calculator', live: true,
	tag: 'Convert between 150+ currencies with live exchange rates (free, no key).',
	kw: ['currency converter live', 'usd to inr today', 'exchange rate', 'forex converter'],
	input: textIn('Amount', 'e.g. 100', 'Pick the From and To currencies below — rates are live.'), rel: ['crypto-price-check', 'gold-silver-price', 'currency-in-words', 'weather-now'],
	options: [
		{ id: 'from', label: 'From currency', type: 'text', default: 'USD', placeholder: 'USD' },
		{ id: 'to', label: 'To currency', type: 'text', default: 'INR', placeholder: 'INR' }
	],
	run: async ({ text, options, onProgress }) => {
		const amount = nf(String(text).replace(/[^0-9.]/g, '') || '1', 'amount', 1);
		const from = String(options.from || 'USD').trim().toUpperCase();
		const to = String(options.to || 'INR').trim().toUpperCase();
		if (!/^[A-Z]{3}$/.test(from) || !/^[A-Z]{3}$/.test(to)) throw new Error('Currency codes must be 3 letters — e.g. USD, INR, EUR.');
		onProgress(50, 'Fetching live rates…');
		const r = await apiGet(`https://open.er-api.com/v6/latest/${from}`, { cacheMs: 300_000 });
		if (r?.result !== 'success' || !r.rates?.[to]) throw new Error(`Couldn’t find a rate for ${from} → ${to}. Check the codes.`);
		const rate = r.rates[to];
		const value = amount * rate;
		const rows: [string, string][] = [
			['Amount', `${amount.toLocaleString()} ${from}`], ['Converted', `${value.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })} ${to}`],
			['Rate', `1 ${from} = ${rate.toFixed(4)} ${to}`], ['Inverse', `1 ${to} = ${(1 / rate).toFixed(4)} ${from}`], ['Updated', r.time_last_update_utc || '—']
		];
		return { text: rows.map(([k, v]) => `${k.padEnd(12)} ${v}`).join('\n'), html: rowsHtml(rows), stats: [{ label: `${amount} ${from}`, value: `${value.toFixed(2)} ${to}` }, { label: 'Rate', value: rate.toFixed(4) }], note: 'Source: exchangerate-api.com open endpoint (free, no key). Mid-market rates — banks add a margin.' };
	}
});

export const cryptoLive = t2({
	slug: 'crypto-price-check', name: 'Crypto Price Checker', cat: 'calculator', live: true,
	tag: 'Live Bitcoin, Ethereum and 10,000+ coin prices in USD/INR — free CoinGecko data.',
	kw: ['bitcoin price now', 'crypto price', 'eth price usd', 'coingecko price'],
	input: textIn('Coin name or symbol', 'e.g. bitcoin, ethereum or solana'), rel: ['currency-converter-live', 'gold-silver-price', 'currency-in-words', 'weather-now'],
	options: [{ id: 'cur', label: 'Show in', type: 'select', default: 'usd', options: [{ value: 'usd', label: 'USD' }, { value: 'inr', label: 'INR' }, { value: 'eur', label: 'EUR' }] }],
	run: async ({ text, options, onProgress }) => {
		const q = (text.trim() || 'bitcoin').toLowerCase();
		onProgress(40, 'Looking up coins…');
		const search = await apiGet(`https://api.coingecko.com/api/v3/search?query=${encodeURIComponent(q)}`, { cacheMs: 300_000 });
		const hit = search?.coins?.[0];
		if (!hit) throw new Error(`No coin matches “${q}”. Try “bitcoin”, “ethereum”, “solana”, “dogecoin”.`);
		onProgress(70, `Fetching ${hit.name} price…`);
		const cur = String(options.cur || 'usd');
		const p = await apiGet(`https://api.coingecko.com/api/v3/simple/price?ids=${hit.id}&vs_currencies=${cur},usd,inr&include_24hr_change=true&include_market_cap=true`, { cacheMs: 60_000 });
		const d = p?.[hit.id];
		if (!d) throw new Error('No price data returned — try again.');
		const sym: Record<string, string> = { usd: '$', inr: '₹', eur: '€' };
		const fmtN = (n: number) => new Intl.NumberFormat(undefined, { maximumFractionDigits: n < 1 ? 6 : 2 }).format(n);
		const rows: [string, string][] = [
			['Coin', `${hit.name} (${hit.symbol?.toUpperCase()})`],
			[`Price (${cur.toUpperCase()})`, `${sym[cur] ?? ''}${fmtN(d[cur])}`],
			['24h change', `${d[`${cur}_24h_change`]?.toFixed(2) ?? '—'}%`],
			['USD', `$${fmtN(d.usd)}`], ['INR', `₹${fmtN(d.inr)}`],
			['Market cap', d[`${cur}_market_cap`] ? `${sym[cur] ?? ''}${fmtN(d[`${cur}_market_cap`])}` : '—']
		];
		return { text: rows.map(([k, v]) => `${k.padEnd(14)} ${v}`).join('\n'), html: rowsHtml(rows), stats: [{ label: hit.symbol?.toUpperCase(), value: `${sym[cur] ?? ''}${fmtN(d[cur])}` }, { label: '24h', value: `${d[`${cur}_24h_change`]?.toFixed(2) ?? '—'}%` }], note: 'Source: CoinGecko public API (free, rate-limited). Not financial advice.' };
	}
});

export const goldPrice = t2({
	slug: 'gold-silver-price', name: 'Gold & Silver Price (Live)', cat: 'calculator', live: true,
	tag: 'Live gold and silver rates per gram, 10g and ounce in USD and INR.',
	kw: ['gold rate today', 'silver price', 'gold price per gram', '22k gold rate'],
	input: BARE2, rel: ['crypto-price-check', 'currency-converter-live', 'emi-calculator', 'currency-in-words'],
	run: async ({ onProgress }) => {
		onProgress(35, 'Fetching metals…');
		// gold-api.com free endpoints (no key)
		const [g, s, fx] = await Promise.all([
			apiGet('https://api.gold-api.com/price/XAU', { cacheMs: 300_000 }),
			apiGet('https://api.gold-api.com/price/XAG', { cacheMs: 300_000 }),
			apiGet('https://open.er-api.com/v6/latest/USD', { cacheMs: 600_000 })
		]);
		const usdInr = fx?.rates?.INR ?? 0;
		const goldOz = g?.price, silverOz = s?.price;
		if (!goldOz || !silverOz) throw new Error('The metals service didn’t return a price — try again.');
		const perGram = (oz: number) => oz / 31.1034768;
		const f = (n: number, d = 2) => n.toLocaleString(undefined, { minimumFractionDigits: d, maximumFractionDigits: d });
		const rows: [string, string][] = [
			['Gold (XAU) per oz', `$${f(goldOz)}`], ['Gold per gram', `$${f(perGram(goldOz))} · ₹${f(perGram(goldOz) * usdInr)}`],
			['Gold per 10 g', `$${f(perGram(goldOz) * 10)} · ₹${f(perGram(goldOz) * 10 * usdInr)}`],
			['Silver (XAG) per oz', `$${f(silverOz, 3)}`], ['Silver per gram', `$${f(perGram(silverOz), 3)} · ₹${f(perGram(silverOz) * usdInr)}`],
			['USD → INR', f(usdInr, 3)]
		];
		return { text: rows.map(([k, v]) => `${k.padEnd(20)} ${v}`).join('\n'), html: rowsHtml(rows), stats: [{ label: 'Gold/g', value: `₹${f(perGram(goldOz) * usdInr, 0)}` }, { label: 'Silver/g', value: `₹${f(perGram(silverOz) * usdInr, 1)}` }, { label: 'USD→INR', value: f(usdInr, 2) }], note: 'Spot prices (24k gold, pure silver) from gold-api.com + exchangerate-api — Indian jewellers add duty and making charges.' };
	}
});

/* ---------- 3. Dev & network ---------- */
export const dnsLookup = t2({
	slug: 'dns-lookup', name: 'DNS Lookup (A, AAAA, MX, TXT, NS, CNAME)', cat: 'webdev', live: true,
	tag: 'Resolve any domain’s DNS records live via Google DNS-over-HTTPS — no key.',
	kw: ['dns lookup', 'mx record check', 'txt record', 'dig dns online', 'nameserver lookup'],
	input: textIn('Domain name', 'e.g. example.com'), rel: ['whois-lookup', 'ssl-certificate-checker', 'http-status-checker', 'ip-geolocation'],
	options: [{ id: 'type', label: 'Record type', type: 'select', default: 'A', options: [{ value: 'A', label: 'A (IPv4)' }, { value: 'AAAA', label: 'AAAA (IPv6)' }, { value: 'MX', label: 'MX (mail)' }, { value: 'TXT', label: 'TXT' }, { value: 'NS', label: 'NS (nameservers)' }, { value: 'CNAME', label: 'CNAME' }, { value: 'CAA', label: 'CAA' }, { value: 'SOA', label: 'SOA' }] }],
	run: async ({ text, options, onProgress }) => {
		const domain = text.trim().replace(/^https?:\/\//, '').replace(/\/.*$/, '').replace(/^www\./, '');
		if (!domain || !domain.includes('.')) throw new Error('Enter a domain — e.g. “example.com”.');
		const type = String(options.type || 'A');
		onProgress(50, `Querying ${type} records…`);
		const r = await apiGet(`https://dns.google/resolve?name=${encodeURIComponent(domain)}&type=${type}`, { cacheMs: 120_000 });
		const ans = r?.Answer ?? [];
		if (!ans.length) {
			if (r?.Status === 3) throw new Error(`NXDOMAIN — ${domain} doesn’t exist or has no ${type} records.`);
			throw new Error(`No ${type} records found for ${domain}.`);
		}
		const rows: [string, string][] = ans.map((a: any) => [String(a.type), String(a.data)]);
		return { text: ans.map((a: any) => `${String(a.name).padEnd(28)} ${a.type}  ${a.data}  (TTL ${a.TTL}s)`).join('\n'), html: rowsHtml(rows), stats: [{ label: 'Domain', value: domain }, { label: 'Type', value: type }, { label: 'Answers', value: String(ans.length) }], note: 'Resolved via Google DNS-over-HTTPS (free public endpoint).' };
	}
});

export const ipGeo = t2({
	slug: 'ip-geolocation', name: 'IP Geolocation & My IP', cat: 'webdev', live: true,
	tag: 'Your public IP with city, region, country, ISP and timezone — or look up any IP.',
	kw: ['what is my ip', 'ip location', 'ip geolocation', 'my ip address'],
	input: { mode: 'text', optional: true, label: 'IP address (leave blank for your own)' },
	rel: ['dns-lookup', 'time-in-city', 'whois-lookup', 'http-status-checker'],
	run: async ({ text, onProgress }) => {
		const ip = text.trim();
		onProgress(50, 'Looking up…');
		const url = ip ? `https://ipapi.co/${encodeURIComponent(ip)}/json/` : 'https://ipapi.co/json/';
		const r = await apiGet(url, { cacheMs: 0 });
		if (r?.error) throw new Error(r.reason || 'Could not look up that IP.');
		const rows: [string, string][] = [
			['IP', r.ip], ['City', r.city], ['Region', r.region], ['Country', `${r.country_name} (${r.country_code})`],
			['Postal', r.postal], ['Latitude / Longitude', `${r.latitude}, ${r.longitude}`], ['Timezone', r.timezone],
			['ISP / Org', r.org], ['ASN', r.asn]
		].filter(([, v]) => v) as [string, string][];
		return { text: rows.map(([k, v]) => `${k.padEnd(20)} ${v}`).join('\n'), html: rowsHtml(rows), stats: [{ label: 'IP', value: String(r.ip) }, { label: 'City', value: String(r.city ?? '—') }, { label: 'Country', value: String(r.country_name ?? '—') }], note: 'Source: ipapi.co free tier (no key). Only the IP you typed (or your own) is sent.' };
	}
});

export const timeInCity = t2({
	slug: 'time-in-city', name: 'Time in Any City', cat: 'utility', live: true,
	tag: 'What time is it right now in Tokyo, London, New York — or anywhere?',
	kw: ['what time is it', 'world clock', 'time in tokyo', 'current time city'],
	input: textIn('City name', 'e.g. Tokyo or New York'), rel: ['weather-now', 'timezone-converter', 'timestamp-converter', 'ip-geolocation'],
	run: async ({ text, onProgress }) => {
		const city = text.trim();
		if (!city) throw new Error('Type a city — e.g. “Tokyo”.');
		onProgress(40, 'Locating…');
		const geo = await apiGet(`https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(city)}&count=1&language=en&format=json`, { cacheMs: 86_400_000 });
		const g = geo?.results?.[0];
		if (!g) throw new Error(`Couldn’t find “${city}”.`);
		const tz = g.timezone;
		const now = new Date();
		const fmt = (opts: Intl.DateTimeFormatOptions) => { try { return new Intl.DateTimeFormat('en-GB', { ...opts, timeZone: tz }).format(now); } catch { return '—'; } };
		const localTime = fmt({ weekday: 'long', day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false });
		const utcOffset = (() => { try { return new Intl.DateTimeFormat('en', { timeZone: tz, timeZoneName: 'shortOffset' }).formatToParts(now).find((p) => p.type === 'timeZoneName')?.value ?? ''; } catch { return tz; } })();
		const rows: [string, string][] = [['Place', `${g.name}, ${g.country}`], ['Local time', localTime], ['Timezone', `${tz} (${utcOffset})`], ['Your time', now.toLocaleTimeString()], ['Difference', `${((new Date().getTime() - new Date(now.toLocaleString('en-US', { timeZone: tz })).getTime()) / 3_600_000).toFixed(1)} h behind you (approx.)`]];
		return { text: rows.map(([k, v]) => `${k.padEnd(12)} ${v}`).join('\n'), html: rowsHtml(rows), stats: [{ label: 'City', value: g.name }, { label: 'Local', value: fmt({ hour: '2-digit', minute: '2-digit', hour12: false }) }, { label: 'Timezone', value: tz }] };
	}
});

export const whoisInfo = t2({
	slug: 'whois-lookup', name: 'Domain WHOIS Lookup', cat: 'webdev', live: true,
	tag: 'Registrar, creation/expiry dates and nameservers for any domain — free RDAP.',
	kw: ['whois lookup', 'domain owner', 'domain expiry date', 'rdap lookup'],
	input: textIn('Domain name', 'e.g. example.com'), rel: ['dns-lookup', 'ssl-certificate-checker', 'http-status-checker', 'ip-geolocation'],
	run: async ({ text, onProgress }) => {
		const domain = text.trim().replace(/^https?:\/\//, '').replace(/\/.*$/, '').replace(/^www\./, '');
		if (!domain.includes('.')) throw new Error('Enter a domain like “example.com”.');
		onProgress(50, 'Querying RDAP…');
		const r = await apiGet(`https://rdap.org/domain/${encodeURIComponent(domain)}`, { cacheMs: 600_000 });
		const events: Record<string, string> = {};
		for (const e of r?.events ?? []) events[e.eventAction] = String(e.eventDate).slice(0, 10);
		const registrar = (r?.entities ?? []).find((e: any) => (e.roles ?? []).includes('registrar'))?.vcardArray?.[1]?.find((x: any) => x[0] === 'fn')?.[3] ?? '—';
		const ns = (r?.nameservers ?? []).map((n: any) => n.ldhName).join(', ') || '—';
		const status = (r?.status ?? []).join(', ');
		const rows: [string, string][] = [['Domain', r?.ldhName ?? domain], ['Registrar', String(registrar)], ['Created', events.registration ?? '—'], ['Updated', events.lastChanged ?? '—'], ['Expires', events.expiration ?? '—'], ['Nameservers', ns], ['Status', status || '—']];
		return { text: rows.map(([k, v]) => `${k.padEnd(13)} ${v}`).join('\n'), html: rowsHtml(rows), stats: [{ label: 'Domain', value: domain }, { label: 'Expires', value: events.expiration ?? '—' }, { label: 'Registrar', value: String(registrar).slice(0, 24) }], note: 'Via rdap.org (free public RDAP). Some registries redact contact details for privacy.' };
	}
});

export const httpStatus = t2({
	slug: 'http-status-checker', name: 'HTTP Status & Redirect Checker', cat: 'webdev', live: true,
	tag: 'See if a URL is up — final status, redirect chain, and response time.',
	kw: ['check website status', 'http status code', 'url checker', 'redirect checker', 'is site down'],
	input: textIn('URL to check', 'https://example.com'), rel: ['dns-lookup', 'ssl-certificate-checker', 'whois-lookup', 'cors-tester'],
	run: async ({ text, onProgress }) => {
		let url = text.trim();
		if (!url) throw new Error('Enter a URL like “https://example.com”.');
		if (!/^https?:\/\//i.test(url)) url = 'https://' + url;
		try { new URL(url); } catch { throw new Error('That doesn’t look like a valid URL. Try something like https://example.com.'); }
		onProgress(35, 'Requesting…');
		const t0 = performance.now();
		let res: Response | null = null;
		let directErr: any = null;
		try {
			res = await fetch(url, { method: 'GET', redirect: 'follow', cache: 'no-store', signal: AbortSignal.timeout(12_000) });
		} catch (e) {
			directErr = e;
		}
		const ms = Math.round(performance.now() - t0);
		const rows: [string, string][] = [['URL', url]];
		if (res) {
			rows.push(
				['Final URL', res.url || url],
				['Status', `${res.status} ${res.statusText}`.trim()],
				['OK?', res.ok ? '✅ Yes' : '❌ No'],
				['Response time', `${ms} ms`],
				['Server', res.headers.get('server') ?? '—'],
				['Content type', res.headers.get('content-type') ?? '—'],
				['CORS', res.headers.get('access-control-allow-origin') ? `Allowed (${res.headers.get('access-control-allow-origin')})` : 'not exposed']
			);
			onProgress(100, 'Checked');
			return {
				text: rows.map(([k, v]) => `${k.padEnd(14)} ${v}`).join('\n'),
				html: rowsHtml(rows),
				stats: [{ label: 'Status', value: `${res.status}` }, { label: 'Time', value: `${ms} ms` }, { label: 'Final URL', value: (res.url || url).replace(/^https?:\/\//, '').slice(0, 32) }],
				note: res.url && res.url !== url ? 'Redirects were followed to the final URL.' : undefined
			};
		}
		// A direct browser fetch is blocked by CORS on most sites. Distinguish "unreachable" from "reachable but status hidden".
		if (directErr?.name === 'TimeoutError' || directErr?.name === 'AbortError') {
			throw new Error(`Timed out after 12 seconds waiting for ${url}. The site may be down or blocking requests.`);
		}
		onProgress(65, 'Checking reachability…');
		let reachable = false;
		let reachErr: any = null;
		try {
			await fetch(url, { method: 'GET', mode: 'no-cors', redirect: 'follow', cache: 'no-store', signal: AbortSignal.timeout(12_000) });
			reachable = true;
		} catch (e) {
			reachErr = e;
		}
		if (reachable) {
			const totalMs = Math.round(performance.now() - t0);
			rows.push(
				['Status', 'Reachable — hidden by CORS'],
				['OK?', '✅ Site is up'],
				['Response time', `${totalMs} ms`],
				['CORS', 'No Access-Control-Allow-Origin — browsers can’t read the exact status or headers for this site']
			);
			onProgress(100, 'Checked');
			return {
				text: rows.map(([k, v]) => `${k.padEnd(14)} ${v}`).join('\n'),
				html: rowsHtml(rows),
				stats: [{ label: 'Reachable', value: 'Yes' }, { label: 'Status', value: 'CORS hidden' }, { label: 'Time', value: `${totalMs} ms` }],
				note: 'The server answered a no-cors request, so DNS, TLS and the connection all work — but it doesn’t send CORS headers, so the browser can’t reveal the exact HTTP status. Try a CORS-enabled URL (like https://api.github.com) for the full status and headers.'
			};
		}
		const timedOut = reachErr?.name === 'TimeoutError' || reachErr?.name === 'AbortError';
		const why = timedOut ? 'timed out after 12 s' : (reachErr?.message?.slice(0, 70) ?? directErr?.message?.slice(0, 70) ?? 'network error');
		throw new Error(`Could not reach ${url} — the domain may not exist, the site may be down, or your connection blocked it (${why}).`);
	}
});

export const sslCertCheck = t2({
	slug: 'ssl-certificate-checker', name: 'SSL Certificate Checker', cat: 'security', live: true,
	tag: 'Inspect a site’s TLS certificate — issuer, validity window and days left.',
	kw: ['ssl checker', 'certificate expiry', 'https certificate', 'tls check'],
	input: textIn('Domain name', 'e.g. example.com'), rel: ['http-status-checker', 'dns-lookup', 'whois-lookup', 'hash-text'],
	run: async ({ text, onProgress }) => {
		const host = text.trim().replace(/^https?:\/\//, '').replace(/\/.*$/, '');
		if (!host) throw new Error('Enter a domain like “example.com”.');
		onProgress(50, 'Inspecting certificate…');
		const r = await apiGet(`https://api.certspotter.com/v1/issuances?domain=${encodeURIComponent(host)}&include_subdomains=false&expand=dns_names&expand=issuer&expand=cert_der`, { cacheMs: 600_000 });
		const list = Array.isArray(r) ? r : [];
		if (!list.length) throw new Error('No certificates found for that domain (CT logs may lag by a few minutes).');
		const latest = list[0];
		const notBefore = latest.not_before?.slice(0, 10) ?? '—', notAfter = latest.not_after?.slice(0, 10) ?? '—';
		const daysLeft = latest.not_after ? Math.round((new Date(latest.not_after).getTime() - Date.now()) / 86_400_000) : null;
		const rows: [string, string][] = [['Host', host], ['Issued', notBefore], ['Expires', notAfter], ['Days left', daysLeft === null ? '—' : `${daysLeft} days${daysLeft < 15 ? ' ⚠ renew soon' : ''}`], ['Issuer', latest.issuer?.name ?? latest.issuer?.friendly_name ?? '—'], ['Names', (latest.dns_names ?? []).slice(0, 8).join(', ')]];
		return { text: rows.map(([k, v]) => `${k.padEnd(12)} ${v}`).join('\n'), html: rowsHtml(rows), stats: [{ label: 'Expires', value: notAfter }, { label: 'Days left', value: daysLeft === null ? '—' : String(daysLeft) }, { label: 'Issuer', value: String(latest.issuer?.name ?? '—').slice(0, 22) }], note: 'Latest certificate from public Certificate Transparency logs via certspotter (free).' };
	}
});

/* ---------- 4. Reference & content ---------- */
export const wikiSummary = t2({
	slug: 'wikipedia-summary', name: 'Wikipedia Summary', cat: 'utility', live: true,
	tag: 'Instant encyclopaedia answer with a thumbnail — plain language, one click.',
	kw: ['wikipedia search', 'wiki summary', 'what is', 'encyclopedia lookup'],
	input: textIn('Topic', 'e.g. Photosynthesis'), rel: ['dictionary-lookup', 'synonym-finder', 'text-summarize', 'reading-level-checker'],
	run: async ({ text, onProgress }) => {
		const q = text.trim();
		if (!q) throw new Error('Type a topic — e.g. “Photosynthesis”.');
		onProgress(40, 'Searching Wikipedia…');
		let page = q;
		let s = await apiGet(`https://en.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(q.replaceAll(' ', '_'))}`, { cacheMs: 600_000 }).catch(() => null);
		if (!s || s.type === 'https://mediawiki.org/wiki/HyperSwitch/errors/not_found') {
			const sr = await apiGet(`https://en.wikipedia.org/w/api.php?action=query&list=search&srsearch=${encodeURIComponent(q)}&format=json&origin=*&srlimit=1`);
			page = sr?.query?.search?.[0]?.title;
			if (!page) throw new Error(`Wikipedia has no article matching “${q}”.`);
			s = await apiGet(`https://en.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(page.replaceAll(' ', '_'))}`, { cacheMs: 600_000 }).catch(() => null);
		}
		if (!s?.extract) throw new Error('No summary available for that topic.');
		const img = s.thumbnail?.source ? `<img src="${cell(s.thumbnail.source)}" alt="" style="max-width:180px;border-radius:12px;float:right;margin:0 0 8px 12px"/>` : '';
		const link = s.content_urls?.desktop?.page ?? '';
		return { text: `${s.title}\n\n${s.extract}\n\nSource: ${link}`, html: `<div>${img}<p style="margin:0 0 8px"><strong>${cell(s.title)}</strong></p><p style="margin:0 0 8px;line-height:1.6">${cell(s.extract)}</p>${link ? `<a href="${cell(link)}" target="_blank" rel="noopener" style="font-size:12px;text-decoration:underline">Read the full article on Wikipedia →</a>` : ''}</div>`, stats: [{ label: 'Article', value: s.title }, { label: 'Type', value: s.type?.includes('disambiguation') ? 'Disambiguation' : 'Encyclopaedia entry' }, { label: 'Words', value: String(s.extract.split(/\s+/).length) }], note: 'Source: Wikipedia REST API (free, CC BY-SA).' };
	}
});

export const dictionaryLookup = t2({
	slug: 'dictionary-lookup', name: 'Dictionary Lookup', cat: 'text', live: true,
	tag: 'Definitions, phonetics, examples and synonyms from the free Dictionary API.',
	kw: ['dictionary meaning', 'word definition', 'what does it mean', 'synonyms'],
	input: textIn('Word', 'e.g. serendipity'), rel: ['wikipedia-summary', 'synonym-finder', 'reading-level-checker', 'word-count'],
	run: async ({ text, onProgress }) => {
		const word = text.trim().split(/\s+/)[0]?.toLowerCase();
		if (!word) throw new Error('Type a word to look up.');
		onProgress(50, 'Looking up…');
		const r = await apiGet(`https://api.dictionaryapi.dev/api/v2/entries/en/${encodeURIComponent(word)}`, { cacheMs: 86_400_000 });
		const e = Array.isArray(r) ? r[0] : null;
		if (!e) throw new Error(`No definition found for “${word}”.`);
		const lines: string[] = [`${e.word}${e.phonetic ? '  ' + e.phonetic : ''}`];
		const rows: [string, string][] = [];
		(e.meanings ?? []).slice(0, 4).forEach((m: any) => {
			lines.push(`\n${m.partOfSpeech}:`);
			rows.push([m.partOfSpeech, (m.definitions ?? []).slice(0, 2).map((d: any) => cell(d.definition)).join('<br>')]);
			(m.definitions ?? []).slice(0, 2).forEach((d: any) => lines.push(`  • ${d.definition}${d.example ? `\n    “${d.example}”` : ''}`));
			if (m.synonyms?.length) lines.push(`  synonyms: ${m.synonyms.slice(0, 8).join(', ')}`);
		});
		return { text: lines.join('\n'), html: rowsHtml(rows), stats: [{ label: 'Word', value: e.word }, { label: 'Meanings', value: String((e.meanings ?? []).length) }, { label: 'Phonetic', value: e.phonetic ?? '—' }], note: 'Source: dictionaryapi.dev (free, based on Wiktionary).' };
	}
});

export const synonymFinder = t2({
	slug: 'synonym-finder', name: 'Synonym & Antonym Finder', cat: 'text', live: true,
	tag: 'Find synonyms and antonyms for any word via the free Datamuse API.',
	kw: ['synonym finder', 'antonym', 'another word for', 'thesaurus'],
	input: textIn('Word', 'e.g. happy'), rel: ['dictionary-lookup', 'paraphrase-tool', 'wikipedia-summary', 'word-count'],
	options: [{ id: 'type', label: 'Find', type: 'select', default: 'syn', options: [{ value: 'syn', label: 'Synonyms' }, { value: 'ant', label: 'Antonyms' }, { value: 'rel', label: 'Related words' }] }],
	run: async ({ text, options, onProgress }) => {
		const word = text.trim().split(/\s+/)[0]?.toLowerCase();
		if (!word) throw new Error('Type a word first.');
		const kind = String(options.type);
		const rel: 'rel_ant' | 'rel_trg' | 'rel_syn' = kind === 'ant' ? 'rel_ant' : kind === 'rel' ? 'rel_trg' : 'rel_syn';
		onProgress(50, 'Searching…');
		const r = await apiGet(`https://api.datamuse.com/words?${rel}=${encodeURIComponent(word)}&max=30`, { cacheMs: 86_400_000 });
		const words = (Array.isArray(r) ? r : []).map((x: any) => x.word).slice(0, 30);
		if (!words.length) throw new Error(`No ${rel === 'rel_ant' ? 'antonyms' : rel === 'rel_trg' ? 'related words' : 'synonyms'} found for “${word}”.`);
		return { text: words.join(', '), stats: [{ label: 'Word', value: word }, { label: 'Results', value: String(words.length) }, { label: 'Type', value: rel === 'rel_ant' ? 'Antonyms' : rel === 'rel_trg' ? 'Related' : 'Synonyms' }], note: 'Source: Datamuse API (free, no key).' };
	}
});

export const gbHash = t2({
	slug: 'sha-hash-live', name: 'SHA-256 Hash (Web Crypto)', cat: 'security',
	tag: 'Instant SHA-1/256/384/512 fingerprints of any text — verified against the browser’s native crypto.',
	kw: ['sha256 online', 'hash text', 'sha1 hash', 'checksum text'],
	input: TEXT, rel: ['hash-text', 'hash-files', 'hmac-generate', 'checksum-verify'],
	options: [{ id: 'algo', label: 'Algorithm', type: 'select', default: 'SHA-256', options: [{ value: 'SHA-1', label: 'SHA-1' }, { value: 'SHA-256', label: 'SHA-256' }, { value: 'SHA-384', label: 'SHA-384' }, { value: 'SHA-512', label: 'SHA-512' }] }],
	run: async ({ text, options }) => {
		const s = text;
		if (!s) throw new Error('Paste some text to hash.');
		const algo = String(options.algo || 'SHA-256');
		const d = await crypto.subtle.digest(algo, new TextEncoder().encode(s));
		const hex = [...new Uint8Array(d)].map((b) => b.toString(16).padStart(2, '0')).join('');
		return { text: hex, stats: [{ label: 'Algorithm', value: algo }, { label: 'Input bytes', value: String(new TextEncoder().encode(s).length) }, { label: 'Output', value: `${hex.length} hex chars` }], note: 'Runs fully locally in your browser — this one never touches the network.' };
	}
});

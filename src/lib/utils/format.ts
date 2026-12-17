export function formatBytes(n: number, decimals = 1): string {
	if (!isFinite(n) || n < 0) return '—';
	if (n === 0) return '0 B';
	const k = 1024;
	const sizes = ['B', 'KB', 'MB', 'GB', 'TB'];
	const i = Math.min(Math.floor(Math.log(n) / Math.log(k)), sizes.length - 1);
	const v = n / Math.pow(k, i);
	return `${v.toFixed(i === 0 ? 0 : decimals)} ${sizes[i]}`;
}

export function formatDuration(ms: number): string {
	if (ms < 1000) return `${Math.round(ms)} ms`;
	const s = ms / 1000;
	if (s < 60) return `${s.toFixed(1)}s`;
	const m = Math.floor(s / 60);
	return `${m}m ${Math.round(s % 60)}s`;
}

export function pctDelta(before: number, after: number): string {
	if (before <= 0) return '';
	const d = ((after - before) / before) * 100;
	const abs = Math.abs(d);
	if (abs < 0.5) return 'same size';
	return `${abs.toFixed(abs < 10 ? 1 : 0)}% ${d < 0 ? 'smaller' : 'larger'}`;
}

export function baseName(name: string): string {
	const i = name.lastIndexOf('.');
	return i > 0 ? name.slice(0, i) : name;
}

export function extOf(name: string): string {
	const i = name.lastIndexOf('.');
	return i >= 0 ? name.slice(i + 1).toLowerCase() : '';
}

export function sanitizeFilename(name: string): string {
	return name.replace(/[\\/:*?"<>|]+/g, '_').trim() || 'file';
}

export function escapeHtml(s: string): string {
	return s
		.replaceAll('&', '&amp;')
		.replaceAll('<', '&lt;')
		.replaceAll('>', '&gt;')
		.replaceAll('"', '&quot;')
		.replaceAll("'", '&#39;');
}

export function clamp(n: number, min: number, max: number): number {
	return Math.min(max, Math.max(min, n));
}

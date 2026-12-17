/** Tiny numeric helpers for the v2.4 tool wave. */

/** Parse a numeric option, with a helpful error and optional fallback. */
export function nf(v: unknown, label: string, fallback?: number): number {
	if (v === '' || v === null || v === undefined) {
		if (fallback !== undefined) return fallback;
		throw new Error(`Enter ${label}.`);
	}
	const n = typeof v === 'number' ? v : Number(String(v).replace(/[, ]/g, ''));
	if (!isFinite(n)) {
		if (fallback !== undefined) return fallback;
		throw new Error(`${label} must be a number.`);
	}
	return n;
}

export function nice(n: number, d = 2): string {
	return isFinite(n) ? Number(n).toFixed(d) : '—';
}

export function pct(a: number, b: number): number {
	return b ? (a / b) * 100 : 0;
}

/** Linear-interpolated quantile of a sorted-or-not array. */
export function quantile(arr: number[], q: number): number {
	const a = [...arr].sort((x, y) => x - y);
	if (!a.length) return NaN;
	const pos = (a.length - 1) * q;
	const lo = Math.floor(pos), hi = Math.ceil(pos);
	return a[lo] + (a[hi] - a[lo]) * (pos - lo);
}

/** Inverse standard-normal CDF (Acklam's rational approximation). p is a percentile 0–100. */
export function zFromP(p: number): number {
	const pp = Math.min(0.999999, Math.max(0.000001, p / 100));
	const a = [-3.969683028665376e1, 2.209460984245205e2, -2.759285104469687e2, 1.38357751867269e2, -3.066479806614716e1, 2.506628277459239];
	const b = [-5.447609879822406e1, 1.615858368580409e2, -1.556989798598866e2, 6.680131188771972e1, -1.328068155288572e1];
	const c = [-7.784894002430293e-3, -3.223964580411365e-1, -2.400758277161838, -2.549732539343734, 4.374664141464968, 2.938163982698783];
	const d = [7.784695709041462e-3, 3.224671290700398e-1, 2.445134137142996, 3.754408661907416];
	const pLow = 0.02425, pHigh = 1 - pLow;
	const poly = (coefs: number[], q: number) => coefs.reduce((acc, cf) => acc * q + cf, 0);
	if (pp < pLow) {
		const q = Math.sqrt(-2 * Math.log(pp));
		return poly(c, q) / (poly(d, q) * q + 1);
	}
	if (pp <= pHigh) {
		const q = pp - 0.5, r = q * q;
		return (poly(a, r) * q) / (poly(b, r) * r + 1);
	}
	const q = Math.sqrt(-2 * Math.log(1 - pp));
	return -poly(c, q) / (poly(d, q) * q + 1);
}

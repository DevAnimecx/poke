import { browser } from '$app/environment';

class ThemeStore {
	dark = $state(false);

	init() {
		if (!browser) return;
		try {
			const t = localStorage.getItem('poke-theme');
			this.dark = t === 'dark' || (!t && matchMedia('(prefers-color-scheme: dark)').matches);
		} catch { this.dark = false; }
		this.apply();
	}

	toggle() {
		this.dark = !this.dark;
		try { localStorage.setItem('poke-theme', this.dark ? 'dark' : 'light'); } catch {}
		this.apply();
	}

	private apply() {
		if (!browser) return;
		document.documentElement.classList.toggle('dark', this.dark);
	}
}

export const theme = new ThemeStore();

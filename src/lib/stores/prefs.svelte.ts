import { browser } from '$app/environment';
import { safeSet } from '$lib/selfheal';

const KEY = 'poke-prefs-v1';

interface PrefsShape {
	favorites: string[];
	recents: string[];
	inPipeline: string[];
	installDismissed: boolean;
}

/** Local-only user preferences: favorites, recents and pipeline choices. Stored in localStorage — never sent anywhere. */
class PrefsStore {
	favorites = $state<string[]>([]);
	recents = $state<string[]>([]);
	inPipeline = $state<string[]>([]);
	installDismissed = $state(false);
	private loaded = false;

	init() {
		if (!browser || this.loaded) return;
		this.loaded = true;
		try {
			const raw = localStorage.getItem(KEY);
			if (raw) {
				const p = JSON.parse(raw) as Partial<PrefsShape>;
				if (Array.isArray(p.favorites)) this.favorites = p.favorites.filter((x) => typeof x === 'string').slice(0, 60);
				if (Array.isArray(p.recents)) this.recents = p.recents.filter((x) => typeof x === 'string').slice(0, 12);
				if (Array.isArray(p.inPipeline)) this.inPipeline = p.inPipeline.filter((x) => typeof x === 'string').slice(0, 8);
				this.installDismissed = !!p.installDismissed;
			}
		} catch { /* corrupt storage — start fresh */ }
	}

	private save() {
		if (!browser) return;
		// Self-healing: quota-guarded write (clears disposable drafts/caches and retries once if full).
		safeSet(KEY, JSON.stringify({
			favorites: this.favorites,
			recents: this.recents,
			inPipeline: this.inPipeline,
			installDismissed: this.installDismissed
		} satisfies PrefsShape));
	}

	isFavorite(slug: string) { return this.favorites.includes(slug); }

	toggleFavorite(slug: string) {
		this.favorites = this.isFavorite(slug) ? this.favorites.filter((s) => s !== slug) : [slug, ...this.favorites].slice(0, 60);
		this.save();
		return this.isFavorite(slug);
	}

	/** Record a tool visit/run — most recent first, deduped. */
	visit(slug: string) {
		this.recents = [slug, ...this.recents.filter((s) => s !== slug)].slice(0, 12);
		this.save();
	}

	clearRecents() { this.recents = []; this.save(); }

	inPipelineCheck(slug: string) { return this.inPipeline.includes(slug); }

	addToPipeline(slug: string) {
		if (!this.inPipeline.includes(slug)) this.inPipeline = [...this.inPipeline, slug].slice(0, 8);
		this.save();
	}
	removeFromPipeline(slug: string) { this.inPipeline = this.inPipeline.filter((s) => s !== slug); this.save(); }
	moveInPipeline(slug: string, dir: -1 | 1) {
		const i = this.inPipeline.indexOf(slug);
		const j = i + dir;
		if (i < 0 || j < 0 || j >= this.inPipeline.length) return;
		const copy = [...this.inPipeline];
		[copy[i], copy[j]] = [copy[j], copy[i]];
		this.inPipeline = copy;
		this.save();
	}
	clearPipeline() { this.inPipeline = []; this.save(); }

	dismissInstall() { this.installDismissed = true; this.save(); }
}

export const prefs = new PrefsStore();

import { browser } from '$app/environment';

const KEY = 'poke-eco-v1';

interface EcoShape {
	/** Global run counter across all tools (lifetime, local). */
	runs: number;
	/** Bytes processed this session (not persisted). */
	sessionBytes: number;
	/** When the user was last seen (ISO). */
	lastSeen: string;
}

/** Invisible ecosystem state: contributes to ecosystem.js and powers the Undo bin. */
class EcosystemStore {
	runs = $state(0);
	sessionBytes = $state(0);
	undoFiles = $state<{ name: string; blob: Blob }[]>([]);
	/** Session file count for the home stat chip — hydrated from sessionStorage after a crash reload. */
	restoredSession = $state(false);
	/** True if this device has used Poke before (welcome-back detection). */
	returning = $state(false);
	private loaded = false;

	init() {
		if (!browser || this.loaded) return;
		this.loaded = true;
		try {
			const raw = localStorage.getItem(KEY);
			if (raw) {
				const p = JSON.parse(raw) as Partial<EcoShape>;
				this.runs = Number(p.runs) || 0;
				this.returning = this.runs > 0;
			}
		} catch { /* fresh */ }
		// Crash guard: if the previous boot died mid-session, restore the session counter.
		try {
			const sess = sessionStorage.getItem('poke-session-v1');
			if (sess) {
				const s = JSON.parse(sess);
				if (s && s.files > 0 && s.dead) {
					this.restoredSession = true;
				}
			}
		} catch { /* ignore */ }
		this.save();
	}

	private save() {
		if (!browser) return;
		try {
			localStorage.setItem(KEY, JSON.stringify({ runs: this.runs, lastSeen: new Date().toISOString() } satisfies Partial<EcoShape>));
		} catch { /* quota */ }
	}

	/** Record one tool run with its output size (bytes). */
	record(bytes = 0) {
		this.runs += 1;
		this.sessionBytes += bytes;
		this.save();
	}

	/** Keep the most recent output blob so the user can undo an accidental overwrite / auto-download. */
	stash(name: string, blob: Blob) {
		this.undoFiles = [{ name, blob }, ...this.undoFiles].slice(0, 3);
	}

	clearUndo() { this.undoFiles = []; }
}

export const eco = new EcosystemStore();

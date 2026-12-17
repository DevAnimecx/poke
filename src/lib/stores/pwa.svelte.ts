import { browser } from '$app/environment';

interface BeforeInstallPromptEvent extends Event {
	prompt: () => Promise<void>;
	userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

/** PWA install + connectivity + update state. */
class PwaStore {
	/** Chrome/Edge/Android install prompt, captured before it fires. */
	deferredPrompt = $state<BeforeInstallPromptEvent | null>(null);
	installed = $state(false);
	online = $state(true);
	/** A new service worker is waiting — show "update ready". */
	updateReady = $state(false);
	/** iOS Safari: installable only via Share → Add to Home Screen. */
	iosTip = $state(false);
	/** Fired once when the app was just installed — SmartBar celebrates. */
	justInstalled = $state(false);
	/** True when Poke was opened inside an installed app window. */
	standaloneMode = $state(false);
	private swReg: ServiceWorkerRegistration | null = null;
	private started = false;

	init() {
		if (!browser || this.started) return;
		this.started = true;

		this.online = navigator.onLine;
		window.addEventListener('online', () => (this.online = true));
		window.addEventListener('offline', () => (this.online = false));

		const standalone = window.matchMedia('(display-mode: standalone)').matches || (navigator as any).standalone === true;
		this.installed = standalone;
		this.standaloneMode = standalone;
		if (!standalone) {
			// iOS Safari doesn't fire beforeinstallprompt — offer the Share-sheet tip instead.
			// iPadOS 13+ reports itself as Macintosh with touch points.
			const ua = navigator.userAgent;
			const isIos = /iphone|ipad|ipod/i.test(ua) || (/macintosh/i.test(ua) && navigator.maxTouchPoints > 1);
			const isSafari = /^((?!chrome|android|crios|fxios|edgios).)*safari/i.test(ua) || (/macintosh/i.test(ua) && navigator.maxTouchPoints > 1);
			this.iosTip = isIos && isSafari;
		}

		window.addEventListener('beforeinstallprompt', (e) => {
			e.preventDefault();
			this.deferredPrompt = e as BeforeInstallPromptEvent;
		});
		window.addEventListener('appinstalled', () => {
			this.installed = true;
			this.deferredPrompt = null;
			this.justInstalled = true;
			setTimeout(() => (this.justInstalled = false), 7000);
		});

		// Watch for service-worker updates.
		if ('serviceWorker' in navigator) {
			navigator.serviceWorker.getRegistration().then((reg) => {
				if (!reg) return;
				this.swReg = reg;
				if (reg.waiting) this.updateReady = true;
				reg.addEventListener('updatefound', () => {
					const nw = reg.installing;
					nw?.addEventListener('statechange', () => {
						if (nw.state === 'installed' && navigator.serviceWorker.controller) this.updateReady = true;
					});
				});
			}).catch(() => {});
			navigator.serviceWorker.addEventListener?.('controllerchange', () => { /* new SW took over */ });
		}
	}

	/** True when the browser offers a native install prompt. */
	get canInstall() { return !!this.deferredPrompt && !this.installed; }

	async promptInstall(): Promise<'accepted' | 'dismissed' | 'unavailable'> {
		if (!this.deferredPrompt) return 'unavailable';
		try {
			await this.deferredPrompt.prompt();
			const choice = await this.deferredPrompt.userChoice;
			if (choice.outcome === 'accepted') {
				this.installed = true;
				this.deferredPrompt = null;
				this.justInstalled = true;
				setTimeout(() => (this.justInstalled = false), 7000);
			}
			return choice.outcome;
		} catch {
			return 'unavailable';
		}
	}

	applyUpdate() {
		const waiting = this.swReg?.waiting;
		if (waiting) waiting.postMessage({ type: 'SKIP_WAITING' });
		location.reload();
	}
}

export const pwa = new PwaStore();

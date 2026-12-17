export interface Toast {
	id: number;
	message: string;
	kind: 'info' | 'success' | 'warn';
	ms: number;
}

let nextId = 1;

/** Imperative toasts rendered by SmartBar — used for invisible wins ("Batch mode…", "Memory cleared"). */
class ToastStore {
	toasts = $state<Toast[]>([]);

	push(message: string, kind: Toast['kind'] = 'info', ms = 4500) {
		const id = nextId++;
		this.toasts = [...this.toasts, { id, message, kind, ms }].slice(-3);
		setTimeout(() => this.dismiss(id), ms);
		return id;
	}

	dismiss(id: number) {
		this.toasts = this.toasts.filter((t) => t.id !== id);
	}
}

export const toast = new ToastStore();

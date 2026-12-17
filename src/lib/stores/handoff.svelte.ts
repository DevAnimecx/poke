/** Carries dropped files or pasted text from the home page (or a pipeline) to a tool page (in-memory only). */
class Handoff {
	files: File[] = [];
	/** Text pasted on the home page, waiting for a text tool to pick it up. */
	text = '';
	set(f: File | File[]) { this.files = Array.isArray(f) ? [...f] : [f]; }
	take(): File | null { const f = this.files[0] ?? null; this.files = []; return f; }
	takeAll(): File[] { const f = this.files; this.files = []; return f; }
	peek(): File | null { return this.files[0] ?? null; }
	setText(t: string) { this.text = t; }
	takeText(): string { const t = this.text; this.text = ''; return t; }
	peekText(): string { return this.text; }
}
export const handoff = new Handoff();

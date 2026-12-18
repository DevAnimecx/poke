export type CategoryId =
	| 'pdf'
	| 'image'
	| 'video'
	| 'audio'
	| 'document'
	| 'data'
	| 'archive'
	| 'utility'
	| 'security'
	| 'font'
	| 'design'
	| 'webdev'
	| 'spreadsheet'
	| 'ebook'
	| 'ai'
	| 'social'
	| 'calculator'
	| 'text'
	| 'converter'
	| 'generator'
	| 'health';

export interface OptionDef {
	id: string;
	label: string;
	type: 'select' | 'text' | 'number' | 'checkbox' | 'range' | 'textarea';
	default: string | number | boolean;
	options?: { value: string; label: string }[] | 'UNIT_DYNAMIC';
	placeholder?: string;
	suffix?: string;
	min?: number;
	max?: number;
	step?: number | string;
	hint?: string;
}

export interface ToolContext {
	/** Raw bytes of the primary file (empty buffer for text-mode tools with no file). */
	buffer: ArrayBuffer;
	/** The primary file (a synthetic File for text-mode tools). */
	file: File;
	/** All dropped files, in order (primary file is files[0]). */
	files: File[];
	/** Text payload for text-mode tools (pasted, or read from the dropped file). */
	text: string;
	/** Option values keyed by OptionDef.id. */
	options: Record<string, any>;
	/** Report progress 0–100 with an optional message. */
	onProgress: (pct: number, msg?: string) => void;
}

export interface Artifact {
	name: string;
	blob: Blob;
	/** Hint for the result UI. */
	kind?: 'image' | 'pdf' | 'audio' | 'video' | 'text' | 'file';
	note?: string;
}

export interface ToolOutput {
	/** Downloadable outputs. */
	artifacts?: Artifact[];
	/** Plain-text result (shown in a copyable panel). */
	text?: string;
	/** Rich HTML result (produced by the tool). */
	html?: string;
	/** Key/value facts shown under the result. */
	stats?: { label: string; value: string }[];
	/** A short note shown with the result. */
	note?: string;
}

export interface FaqItem {
	q: string;
	a: string;
}

export interface ToolDef {
	slug: string;
	name: string;
	category: CategoryId;
	/** Short one-liner shown on cards. */
	tagline: string;
	/** Meta description (~150 chars). */
	description: string;
	/** Direct answer paragraph for AEO (40–60 words). */
	answer: string;
	input: {
		/** 'file' (default) requires a file; 'text' shows a textarea (a dropped file is read as text). */
		mode?: 'file' | 'text';
		/** True for tools that need no input at all (generators). */
		optional?: boolean;
		/** True for option-only tools: hides the textarea and drop zone entirely. */
		bare?: boolean;
		/** True for short one-value text inputs (a city, domain or word) — shown as a compact field that submits on Enter. */
		single?: boolean;
		label?: string;
		hint?: string;
		accept?: string;
		multiple?: boolean;
		minFiles?: number;
		maxFiles?: number;
		placeholder?: string;
	};
	options?: OptionDef[];
	keywords?: string[];
	faq?: FaqItem[];
	/** How-it-works, 3 short steps (optional: generated if absent). */
	steps?: [string, string, string];
	/** True for memory-hungry tools (bigger limit). */
	heavy?: boolean;
	/** True when the tool fetches a live answer from a free public API (the only tools that use the network). */
	live?: boolean;
	/** Accepted MIME/extensions (passed via `accept`) — informational. */
	related?: string[];
	run: (ctx: ToolContext) => Promise<ToolOutput>;
}

export interface CategoryDef {
	id: CategoryId;
	name: string;
	blurb: string;
	icon: string;
}

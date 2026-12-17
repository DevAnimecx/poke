import type { CategoryDef, CategoryId, ToolDef } from './types';

/**
 * Tool registry. Tools register themselves via `defineTool`, and the list is
 * assembled in `tools/index.ts`. This keeps tool modules self-contained.
 */
const registry = new Map<string, ToolDef>();

export function defineTool(tool: ToolDef): ToolDef {
	registry.set(tool.slug, tool);
	return tool;
}

export function allTools(): ToolDef[] {
	return [...registry.values()];
}

export function getTool(slug: string): ToolDef | undefined {
	return registry.get(slug);
}

export function toolsByCategory(cat: CategoryId): ToolDef[] {
	return allTools().filter((t) => t.category === cat);
}

export const CATEGORIES: CategoryDef[] = [
	{ id: 'pdf', name: 'PDF', blurb: 'Merge, split, compress, convert and protect PDFs — all in your browser.', icon: 'pdf' },
	{ id: 'image', name: 'Images', blurb: 'Convert, compress, resize, crop and clean up photos and graphics.', icon: 'image' },
	{ id: 'video', name: 'Video', blurb: 'Trim, convert and grab frames — no ffmpeg download, instant and local.', icon: 'video' },
	{ id: 'audio', name: 'Audio', blurb: 'Convert, trim, speed up and compress audio with the Web Audio API.', icon: 'audio' },
	{ id: 'document', name: 'Documents', blurb: 'Turn Word, Markdown, HTML and text into clean PDFs and back.', icon: 'document' },
	{ id: 'data', name: 'Data & Code', blurb: 'Format, validate and convert JSON, CSV, YAML, XML and spreadsheets.', icon: 'data' },
	{ id: 'archive', name: 'Archives', blurb: 'Zip, unzip, password-protect archives and create tarballs.', icon: 'archive' },
	{ id: 'utility', name: 'Utilities', blurb: 'QR codes, colors, dates, text tools and everyday helpers.', icon: 'utility' },
	{ id: 'security', name: 'Security', blurb: 'Hashes, AES encryption, key generation and metadata stripping.', icon: 'security' },
	{ id: 'font', name: 'Fonts', blurb: 'Convert TTF, OTF, WOFF and WOFF2, preview fonts and generate @font-face CSS.', icon: 'font' },
	{ id: 'design', name: '3D & Design', blurb: 'Preview 3D models, optimize SVG, generate favicons, sprites, gradients and shadows.', icon: 'design' },
	{ id: 'webdev', name: 'Web & Dev', blurb: 'Minify code, preview meta tags, convert JSON to SQL and test CORS — all locally.', icon: 'webdev' },
	{ id: 'spreadsheet', name: 'Spreadsheets', blurb: 'Excel and CSV sheets: convert, merge, split, dedupe and evaluate formulas.', icon: 'spreadsheet' },
	{ id: 'ebook', name: 'Ebooks', blurb: 'Convert EPUB and MOBI, extract chapters and change ebook fonts.', icon: 'ebook' },
	{ id: 'ai', name: 'OCR & AI', blurb: 'OCR images and PDFs, upscale, transcribe audio and summarize text — on-device.', icon: 'ai' },
	{ id: 'social', name: 'Social & Sharing', blurb: 'OG images, social card previews and shareable screenshots — no signup.', icon: 'social' },
	{ id: 'calculator', name: 'Calculators', blurb: 'EMI, SIP, GST, tax, BMI, pregnancy, loan and everyday finance & math calculators.', icon: 'calculator' },
	{ id: 'text', name: 'Text & Writing', blurb: 'Fancy text, word tools, writing aids, counting, censoring and transforms.', icon: 'type' },
	{ id: 'converter', name: 'Converters', blurb: 'CRC, bytes, Roman numerals, temperatures, currencies, time and more unit swaps.', icon: 'refresh' },
	{ id: 'generator', name: 'Generators', blurb: 'Passwords, barcodes, fake data, lorem, colour schemes, QR and name generators.', icon: 'wand' },
	{ id: 'health', name: 'Health & Fitness', blurb: 'BMI, calories, body fat, water intake, due dates — private on-device wellness math.', icon: 'heart' }
];

export function categoryOf(id: CategoryId): CategoryDef {
	return CATEGORIES.find((c) => c.id === id)!;
}

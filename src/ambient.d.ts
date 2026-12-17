// Ambient type shims for untyped libraries.
declare module 'gifenc' {
	const gifenc: any;
	export function GIFEncoder(...args: any[]): any;
	export function quantize(...args: any[]): any;
	export function applyPalette(...args: any[]): any;
	export default gifenc;
}
declare module 'qrcode';
declare module 'turndown';
declare module 'soundtouchjs';

import { defineTool } from '../../engine';
import { baseName, formatBytes, formatDuration } from '$lib/utils/format';

export async function decodeAudioFile(file: File): Promise<AudioBuffer> {
	const AC: typeof AudioContext = (window as any).AudioContext || (window as any).webkitAudioContext;
	const ctx = new AC();
	try {
		const buf = await file.arrayBuffer();
		return await ctx.decodeAudioData(buf);
	} catch (e) {
		throw new Error('This audio file could not be decoded by your browser. MP3, WAV, OGG, FLAC and M4A are supported in most browsers.');
	} finally {
		try { await ctx.close(); } catch {}
	}
}

/** Encode audio buffer to 16-bit PCM WAV bytes. */
export function encodeWav(buffer: AudioBuffer): Blob {
	const numCh = Math.min(2, buffer.numberOfChannels);
	const sr = buffer.sampleRate;
	const len = buffer.length;
	const out = new ArrayBuffer(44 + len * numCh * 2);
	const dv = new DataView(out);
	const writeStr = (off: number, s: string) => { for (let i = 0; i < s.length; i++) dv.setUint8(off + i, s.charCodeAt(i)); };
	writeStr(0, 'RIFF'); dv.setUint32(4, 36 + len * numCh * 2, true); writeStr(8, 'WAVE');
	writeStr(12, 'fmt '); dv.setUint32(16, 16, true); dv.setUint16(20, 1, true); dv.setUint16(22, numCh, true);
	dv.setUint32(24, sr, true); dv.setUint32(28, sr * numCh * 2, true); dv.setUint16(32, numCh * 2, true); dv.setUint16(34, 16, true);
	writeStr(36, 'data'); dv.setUint32(40, len * numCh * 2, true);
	const chans = Array.from({ length: numCh }, (_, c) => buffer.getChannelData(c));
	let off = 44;
	for (let i = 0; i < len; i++) {
		for (let c = 0; c < numCh; c++) {
			const s = Math.max(-1, Math.min(1, chans[c][i]));
			dv.setInt16(off, s < 0 ? s * 0x8000 : s * 0x7fff, true);
			off += 2;
		}
	}
	return new Blob([out], { type: 'audio/wav' });
}

/** Encode an AudioBuffer to MP3 using lamejs (pure JS). */
export async function encodeMp3(buffer: AudioBuffer, kbps = 128, onProgress?: (pct: number) => void): Promise<Blob> {
	const lamejs: any = await import('@breezystack/lamejs');
	const Mp3Encoder = lamejs.Mp3Encoder || lamejs.default?.Mp3Encoder;
	const channels = Math.min(2, buffer.numberOfChannels);
	const sr = buffer.sampleRate;
	const encoder = new Mp3Encoder(channels, sr, kbps);
	const left = buffer.getChannelData(0);
	const right = channels > 1 ? buffer.getChannelData(1) : null;
	const blockSize = 1152;
	const chunks: Uint8Array[] = [];
	const toInt16 = (f: Float32Array, start: number, end: number) => {
		const out = new Int16Array(end - start);
		for (let i = start; i < end; i++) { const s = Math.max(-1, Math.min(1, f[i])); out[i - start] = s < 0 ? s * 0x8000 : s * 0x7fff; }
		return out;
	};
	for (let i = 0; i < left.length; i += blockSize) {
		const end = Math.min(i + blockSize, left.length);
		const l = toInt16(left, i, end);
		const r = right ? toInt16(right, i, end) : undefined;
		const mp3buf = r ? encoder.encodeBuffer(l, r) : encoder.encodeBuffer(l);
		if (mp3buf.length > 0) chunks.push(new Uint8Array(mp3buf));
		if (onProgress && (i / blockSize) % 50 === 0) onProgress((i / left.length) * 100);
	}
	const end = encoder.flush();
	if (end.length > 0) chunks.push(new Uint8Array(end));
	onProgress?.(100);
	return new Blob(chunks as BlobPart[], { type: 'audio/mpeg' });
}

/** Re-encode an AudioBuffer through OfflineAudioContext for speed/pitch/trim/volume/normalize. */
export async function processAudio(buffer: AudioBuffer, opts: { start?: number; end?: number; speed?: number; volume?: number; normalize?: boolean }): Promise<AudioBuffer> {
	const start = Math.max(0, opts.start ?? 0);
	const end = Math.min(buffer.duration, opts.end ?? buffer.duration);
	const span = Math.max(0.01, end - start);
	const speed = opts.speed ?? 1;
	const outLen = Math.max(1, Math.ceil((span / speed) * buffer.sampleRate));
	const OfflineCtx = (window as any).OfflineAudioContext || (window as any).webkitOfflineAudioContext;
	const octx = new OfflineCtx(Math.min(2, buffer.numberOfChannels), outLen, buffer.sampleRate);
	const src = octx.createBufferSource();
	src.buffer = buffer;
	src.playbackRate.value = speed;
	const gain = octx.createGain();
	gain.gain.value = opts.volume ?? 1;
	src.connect(gain).connect(octx.destination);
	src.start(0, start, span);
	const rendered = await octx.startRendering();
	if (opts.normalize) {
		let peak = 0;
		for (let c = 0; c < rendered.numberOfChannels; c++) {
			const d = rendered.getChannelData(c);
			for (let i = 0; i < d.length; i += 7) peak = Math.max(peak, Math.abs(d[i]));
		}
		if (peak > 0.0001) {
			const factor = 0.98 / peak;
			for (let c = 0; c < rendered.numberOfChannels; c++) {
				const d = rendered.getChannelData(c);
				for (let i = 0; i < d.length; i++) d[i] *= factor;
			}
		}
	}
	return rendered;
}

const AUDIO_ACCEPT = '.mp3,.wav,.ogg,.oga,.flac,.m4a,.aac,.opus,audio/*';

export const audioToMp3 = defineTool({
	slug: 'audio-to-mp3',
	name: 'Convert Audio to MP3',
	category: 'audio',
	tagline: 'WAV, OGG, FLAC, M4A, AAC → MP3 at your chosen bitrate.',
	description: 'Convert audio to MP3 for free in your browser. WAV, OGG, FLAC, M4A and more — pick your bitrate, no upload, no signup.',
	answer: "Poke's Audio to MP3 converter re-encodes WAV, OGG, FLAC, M4A, or AAC files into MP3, entirely in your browser with a pure-JavaScript MP3 encoder. Choose the bitrate and download. Nothing is uploaded — free, no signup.",
	keywords: ['audio to mp3', 'wav to mp3', 'm4a to mp3', 'convert to mp3', 'flac to mp3', 'ogg to mp3'],
	input: { accept: AUDIO_ACCEPT, label: 'Drop an audio file', multiple: true, maxFiles: 10 },
	heavy: true,
	options: [{ id: 'bitrate', label: 'Bitrate', type: 'select', default: '128', options: [
		{ value: '64', label: '64 kbps — podcast/voice' }, { value: '128', label: '128 kbps — standard' }, { value: '192', label: '192 kbps — high' }, { value: '320', label: '320 kbps — max' }
	] }],
	related: ['wav-to-mp3', 'audio-trim', 'audio-compress', 'audio-speed'],
	faq: [
		{ q: 'Which audio formats can I convert from?', a: 'Anything your browser can decode: WAV, MP3, OGG/Opus, FLAC, M4A/AAC — typically all of them in Chrome and Firefox.' },
		{ q: 'Does converting lose quality?', a: 'MP3 is lossy — 192 or 320 kbps is effectively transparent for music. If you have a WAV and want to keep maximum quality in MP3, choose 320.' }
	],
	async run({ files, options, onProgress }) {
		const kbps = parseInt(String(options.bitrate), 10) || 128;
		const out: { name: string; blob: Blob }[] = [];
		for (let i = 0; i < files.length; i++) {
			onProgress((i / files.length) * 100, `Decoding ${files[i].name}`);
			const buf = await decodeAudioFile(files[i]);
			const blob = await encodeMp3(buf, kbps, (p) => onProgress(((i + p / 100) / files.length) * 95, `Encoding ${files[i].name}`));
			out.push({ name: `${baseName(files[i].name)}.mp3`, blob });
		}
		onProgress(100, 'Converted');
		if (out.length === 1) return { artifacts: [{ name: out[0].name, blob: out[0].blob, kind: 'audio' }], stats: [{ label: 'Bitrate', value: `${kbps} kbps` }, { label: 'Size', value: formatBytes(out[0].blob.size) }] };
		const JSZip = (await import('jszip')).default;
		const zip = new JSZip();
		out.forEach((o) => zip.file(o.name, o.blob));
		return { artifacts: [{ name: 'mp3-files.zip', blob: await zip.generateAsync({ type: 'blob' }), kind: 'file', note: `${out.length} MP3 files` }], stats: [{ label: 'Files', value: String(out.length) }] };
	}
});

export const wavToMp3 = defineTool({
	slug: 'wav-to-mp3',
	name: 'WAV to MP3',
	category: 'audio',
	tagline: 'Squeeze WAV recordings into compact MP3 files.',
	description: 'Convert WAV to MP3 for free in your browser. Pick a bitrate, no upload, no signup, no watermark.',
	answer: "Poke's WAV to MP3 converter turns uncompressed WAV files into compact MP3s, entirely in your browser. Choose 128–320 kbps and download instantly — nothing is uploaded. Free, no signup.",
	keywords: ['wav to mp3', 'convert wav to mp3', 'wav mp3 converter', 'wav to mp3 online free'],
	input: { accept: '.wav,audio/wav,audio/x-wav', label: 'Drop WAV file(s)' },
	options: [{ id: 'bitrate', label: 'Bitrate', type: 'select', default: '192', options: [{ value: '128', label: '128 kbps' }, { value: '192', label: '192 kbps' }, { value: '320', label: '320 kbps' }] }],
	related: ['audio-to-mp3', 'audio-trim', 'audio-compress', 'audio-speed'],
	faq: [{ q: 'How much smaller will my file get?', a: 'A 16-bit 44.1 kHz WAV is ~10 MB per minute; at 192 kbps MP3 it becomes ~1.4 MB — roughly 7× smaller.' }],
	async run({ files, options, onProgress }) {
		const kbps = parseInt(String(options.bitrate), 10) || 192;
		const f = files[0];
		onProgress(15, 'Decoding WAV…');
		const buf = await decodeAudioFile(f);
		const blob = await encodeMp3(buf, kbps, (p) => onProgress(15 + p * 0.8, 'Encoding MP3…'));
		onProgress(100, 'Converted');
		return { artifacts: [{ name: `${baseName(f.name)}.mp3`, blob, kind: 'audio' }], stats: [{ label: 'Before', value: formatBytes(f.size) }, { label: 'After', value: formatBytes(blob.size) }] };
	}
});

export const audioTrim = defineTool({
	slug: 'audio-trim',
	name: 'Trim Audio',
	category: 'audio',
	tagline: 'Cut audio to a start/end range and export MP3 or WAV.',
	description: 'Trim audio files for free in your browser. Set start and end times, export MP3 or WAV — no upload, no signup.',
	answer: "Poke's Audio Trimmer cuts any audio file to the range you choose, entirely in your browser. Enter start and end times (or use the waveform readout), pick MP3 or WAV, and download. Nothing is uploaded — free.",
	keywords: ['trim audio', 'cut audio', 'audio cutter', 'trim mp3', 'mp3 cutter online'],
	input: { accept: AUDIO_ACCEPT, label: 'Drop an audio file to trim' },
	options: [
		{ id: 'start', label: 'Start (seconds)', type: 'number', default: 0, min: 0, step: 0.1 },
		{ id: 'end', label: 'End (seconds, 0 = to the end)', type: 'number', default: 0, min: 0, step: 0.1 },
		{ id: 'format', label: 'Output format', type: 'select', default: 'mp3', options: [{ value: 'mp3', label: 'MP3 (128 kbps)' }, { value: 'wav', label: 'WAV (lossless)' }] }
	],
	related: ['audio-speed', 'audio-to-mp3', 'audio-compress', 'video-trim'],
	faq: [{ q: 'How do I know the duration?', a: 'After the file loads, Poke shows its exact duration in the stats bar above the run button — set End to 0 to keep everything to the end.' }],
	async run({ file, options, onProgress }) {
		onProgress(15, 'Decoding audio…');
		const buf = await decodeAudioFile(file);
		const end = Number(options.end) > 0 ? Number(options.end) : buf.duration;
		if (Number(options.start) >= end) throw new Error(`Start (${options.start}s) must be less than End (${end.toFixed(1)}s). The file is ${buf.duration.toFixed(1)}s long.`);
		const trimmed = await processAudio(buf, { start: Number(options.start), end });
		let blob: Blob;
		if (options.format === 'wav') blob = encodeWav(trimmed);
		else blob = await encodeMp3(trimmed, 128, (p) => onProgress(40 + p * 0.55));
		onProgress(100, 'Trimmed');
		const ext = options.format === 'wav' ? 'wav' : 'mp3';
		return { artifacts: [{ name: `${baseName(file.name)}-trimmed.${ext}`, blob, kind: 'audio' }], stats: [{ label: 'Original', value: formatDuration(buf.duration * 1000) }, { label: 'Trimmed to', value: `${Number(options.start).toFixed(1)}s – ${end.toFixed(1)}s` }] };
	}
});

export const audioSpeed = defineTool({
	slug: 'audio-speed',
	name: 'Change Audio Speed',
	category: 'audio',
	tagline: 'Speed up or slow down audio — 0.5× to 3×.',
	description: 'Change the speed of an audio file in your browser. Export MP3 or WAV at any playback rate — free, no upload.',
	answer: "Poke's Audio Speed Changer plays your audio faster or slower — from 0.5× to 3× — and re-exports it as MP3 or WAV, entirely in your browser. Speed changes also shift pitch, like a tape. Nothing is uploaded — free.",
	keywords: ['change audio speed', 'speed up audio', 'slow down audio', 'audio tempo changer'],
	input: { accept: AUDIO_ACCEPT, label: 'Drop an audio file' },
	options: [
		{ id: 'factor', label: 'Speed factor', type: 'range', default: 1.25, min: 0.5, max: 3, step: 0.05 },
		{ id: 'format', label: 'Output format', type: 'select', default: 'mp3', options: [{ value: 'mp3', label: 'MP3 (128 kbps)' }, { value: 'wav', label: 'WAV (lossless)' }] }
	],
	related: ['audio-trim', 'audio-to-mp3', 'audio-compress', 'video-trim'],
	faq: [{ q: 'Does speeding up change the pitch?', a: 'Yes — like a tape or record, the pitch rises with speed. That is what you want for podcasts and quick reviews; for pitch-preserving time stretch you would need a dedicated tool.' }],
	async run({ file, options, onProgress }) {
		onProgress(15, 'Decoding audio…');
		const buf = await decodeAudioFile(file);
		const factor = Number(options.factor) || 1.25;
		const outBuf = await processAudio(buf, { speed: factor });
		let blob: Blob;
		if (options.format === 'wav') blob = encodeWav(outBuf);
		else blob = await encodeMp3(outBuf, 128, (p) => onProgress(40 + p * 0.55));
		onProgress(100, 'Done');
		const ext = options.format === 'wav' ? 'wav' : 'mp3';
		return { artifacts: [{ name: `${baseName(file.name)}-${factor}x.${ext}`, blob, kind: 'audio' }], stats: [{ label: 'Speed', value: `${factor}×` }, { label: 'New duration', value: formatDuration(outBuf.duration * 1000) }] };
	}
});

export const audioCompress = defineTool({
	slug: 'audio-compress',
	name: 'Compress Audio',
	category: 'audio',
	tagline: 'Lower the bitrate (MP3) to shrink big audio files.',
	description: 'Compress audio files for free in your browser. Re-encode to a smaller MP3 bitrate — no upload, no signup.',
	answer: "Poke's Audio Compressor shrinks audio files by re-encoding them to a lower bitrate MP3, entirely in your browser. Pick a target bitrate and compare before/after sizes. Nothing is uploaded — free.",
	keywords: ['compress audio', 'compress mp3', 'reduce audio file size', 'audio compressor'],
	input: { accept: AUDIO_ACCEPT, label: 'Drop an audio file to compress' },
	options: [{ id: 'bitrate', label: 'Target bitrate', type: 'select', default: '96', options: [
		{ value: '32', label: '32 kbps — voice notes' }, { value: '64', label: '64 kbps — podcasts' }, { value: '96', label: '96 kbps — compact music' }, { value: '128', label: '128 kbps — standard' }
	] }],
	related: ['audio-to-mp3', 'audio-trim', 'audio-speed', 'audio-normalize'],
	faq: [{ q: 'How small will my file get?', a: 'MP3 size ≈ bitrate × duration. At 64 kbps a 10-minute file is about 4.8 MB; at 32 kbps, about 2.4 MB.' }],
	async run({ file, options, onProgress }) {
		onProgress(15, 'Decoding audio…');
		const buf = await decodeAudioFile(file);
		const kbps = parseInt(String(options.bitrate), 10) || 96;
		const blob = await encodeMp3(buf, kbps, (p) => onProgress(40 + p * 0.55));
		onProgress(100, 'Compressed');
		const saved = file.size - blob.size;
		return { artifacts: [{ name: `${baseName(file.name)}-compressed.mp3`, blob, kind: 'audio' }], stats: [{ label: 'Before', value: formatBytes(file.size) }, { label: 'After', value: formatBytes(blob.size) }, { label: 'Saved', value: saved > 0 ? formatBytes(saved) : 'smaller bitrate needed' }] };
	}
});

export const audioNormalize = defineTool({
	slug: 'audio-normalize',
	name: 'Normalize Audio Volume',
	category: 'audio',
	tagline: 'Boost quiet recordings to a consistent peak level.',
	description: 'Normalize audio volume in your browser. Raise quiet files to a consistent peak — free, no upload, no signup.',
	answer: "Poke's Audio Normalizer raises your recording to a consistent peak level so quiet audio becomes clearly audible without distortion, entirely in your browser. Export as MP3 or WAV. Nothing is uploaded — free.",
	keywords: ['normalize audio', 'audio volume booster', 'normalize mp3', 'louder audio'],
	input: { accept: AUDIO_ACCEPT, label: 'Drop an audio file' },
	options: [
		{ id: 'format', label: 'Output format', type: 'select', default: 'mp3', options: [{ value: 'mp3', label: 'MP3 (128 kbps)' }, { value: 'wav', label: 'WAV (lossless)' }] },
		{ id: 'gain', label: 'Extra gain (dB)', type: 'range', default: 0, min: 0, max: 6, step: 0.5 }
	],
	related: ['audio-compress', 'audio-to-mp3', 'audio-trim', 'audio-speed'],
	faq: [{ q: 'What does normalizing do?', a: 'It scales the whole waveform so the loudest peak sits at −0.2 dBFS — the file sounds as loud as it can without clipping. It does not change dynamic range.' }],
	async run({ file, options, onProgress }) {
		onProgress(15, 'Decoding audio…');
		const buf = await decodeAudioFile(file);
		const db = Number(options.gain) || 0;
		const outBuf = await processAudio(buf, { normalize: true, volume: Math.pow(10, db / 20) });
		let blob: Blob;
		if (options.format === 'wav') blob = encodeWav(outBuf);
		else blob = await encodeMp3(outBuf, 128, (p) => onProgress(40 + p * 0.55));
		onProgress(100, 'Normalized');
		const ext = options.format === 'wav' ? 'wav' : 'mp3';
		return { artifacts: [{ name: `${baseName(file.name)}-normalized.${ext}`, blob, kind: 'audio' }], stats: [{ label: 'Peak level', value: '−0.2 dBFS' }, { label: 'Extra gain', value: `+${db} dB` }] };
	}
});

/* ------------------------------------------------------------------ */
/*  Merge Audio                                                          */
/* ------------------------------------------------------------------ */

export const audioMerge = defineTool({
	slug: 'audio-merge',
	name: 'Merge Audio Files',
	category: 'audio',
	tagline: 'Join two or more audio files sequentially with an optional gap between them.',
	description: 'Merge audio files into one in your browser. Combine MP3, WAV, OGG, M4A in order with optional gaps — no upload, no signup.',
	answer: "Poke's Audio Merger decodes your files, places them one after another (with an optional silence gap), and encodes the result as MP3 or WAV — entirely in your browser. Nothing is uploaded — free, no signup.",
	keywords: ['merge audio', 'join mp3 files', 'combine audio files', 'audio merger', 'concatenate audio'],
	input: { accept: '.mp3,.wav,.ogg,.oga,.flac,.m4a,.aac,.opus,audio/*', multiple: true, minFiles: 2, maxFiles: 30, label: 'Drop 2+ audio files (order = playback order)' },
	options: [
		{ id: 'gap', label: 'Gap between files (ms)', type: 'number', default: 0, min: 0, max: 10000, step: 50 },
		{ id: 'format', label: 'Output format', type: 'select', default: 'mp3', options: [{ value: 'mp3', label: 'MP3' }, { value: 'wav', label: 'WAV (lossless)' }] },
		{ id: 'bitrate', label: 'MP3 bitrate', type: 'select', default: '192', options: [{ value: '128', label: '128 kbps' }, { value: '192', label: '192 kbps' }, { value: '320', label: '320 kbps' }] }
	],
	related: ['audio-trim', 'audio-normalize', 'audio-compress', 'audio-speed'],
	faq: [{ q: 'Do the files need the same sample rate?', a: 'No — every file is decoded and resampled to the first file\'s sample rate by the browser\'s audio engine before they are joined.' }],
	async run({ files, options, onProgress }) {
		const gapSec = Math.max(0, Number(options.gap) || 0) / 1000;
		const bufs: AudioBuffer[] = [];
		for (let i = 0; i < files.length; i++) {
			onProgress((i / files.length) * 40, `Decoding ${files[i].name}…`);
			const b = await decodeAudioFile(files[i]);
			if (bufs.length && b.sampleRate !== bufs[0].sampleRate) {
				// Resample to the first file's rate
				const OfflineCtx = (window as any).OfflineAudioContext || (window as any).webkitOfflineAudioContext;
				const oc = new OfflineCtx(Math.min(2, b.numberOfChannels), Math.ceil(b.duration * bufs[0].sampleRate), bufs[0].sampleRate);
				const src = oc.createBufferSource();
				src.buffer = b;
				src.connect(oc.destination);
				src.start();
				bufs.push(await oc.startRendering());
			} else bufs.push(b);
		}
		const sr = bufs[0].sampleRate;
		const numCh = Math.max(...bufs.map((b) => Math.min(2, b.numberOfChannels)));
		const gapFrames = Math.round(gapSec * sr);
		const total = bufs.reduce((s, b) => s + b.length, 0) + gapFrames * (bufs.length - 1);
		const OfflineCtx = (window as any).OfflineAudioContext || (window as any).webkitOfflineAudioContext;
		const oc = new OfflineCtx(numCh, Math.max(1, total), sr);
		const merged = oc.createBuffer(numCh, Math.max(1, total), sr);
		// Copy PCM directly channel-by-channel (exact, no routing surprises).
		const outs: Float32Array[] = [];
		for (let c = 0; c < numCh; c++) outs.push(merged.getChannelData(c));
		let at = 0;
		for (let i = 0; i < bufs.length; i++) {
			const b = bufs[i];
			const srcCh = Math.min(numCh, b.numberOfChannels);
			for (let c = 0; c < numCh; c++) {
				const from = b.getChannelData(Math.min(c, srcCh - 1));
				outs[c].set(from, at);
			}
			at += b.length + gapFrames;
			onProgress(40 + 30 * (i + 1) / bufs.length, `Joined ${files[i].name}`);
		}
		onProgress(78, 'Encoding audio…');
		let blob: Blob;
		let ext: string;
		if (options.format === 'wav') { blob = encodeWav(merged); ext = 'wav'; }
		else { blob = await encodeMp3(merged, parseInt(String(options.bitrate), 10) || 192, (p) => onProgress(78 + p * 0.2)); ext = 'mp3'; }
		onProgress(100, 'Merged');
		return {
			artifacts: [{ name: `merged-audio.${ext}`, blob, kind: 'audio' }],
			stats: [{ label: 'Files', value: String(files.length) }, { label: 'Length', value: formatDuration(merged.duration * 1000) }, { label: 'Size', value: formatBytes(blob.size) }],
			note: gapSec ? `${gapSec * 1000} ms of silence was inserted between files.` : undefined
		};
	}
});

/* ------------------------------------------------------------------ */
/*  Pitch Shift (SoundTouch)                                             */
/* ------------------------------------------------------------------ */

export const audioPitch = defineTool({
	slug: 'audio-pitch',
	name: 'Pitch Shift Audio',
	category: 'audio',
	tagline: 'Raise or lower pitch by semitones without changing the tempo.',
	description: 'Change the pitch of audio in your browser. Shift up or down by semitones while keeping the length — no upload, no signup.',
	answer: "Poke's Pitch Shifter uses the SoundTouch algorithm (running in your browser) to raise or lower audio by –12 to +12 semitones while keeping the track the same length, then re-encodes it as MP3 or WAV. Nothing is uploaded — free.",
	keywords: ['pitch shift', 'change pitch', 'audio pitch shifter', 'semitones', 'raise pitch', 'lower pitch'],
	input: { accept: '.mp3,.wav,.ogg,.oga,.flac,.m4a,.aac,.opus,audio/*', label: 'Drop an audio file to pitch-shift' },
	options: [
		{ id: 'semitones', label: 'Semitones (–12 to +12)', type: 'range', default: 3, min: -12, max: 12, step: 1 },
		{ id: 'format', label: 'Output format', type: 'select', default: 'mp3', options: [{ value: 'mp3', label: 'MP3' }, { value: 'wav', label: 'WAV (lossless)' }] }
	],
	related: ['audio-speed', 'audio-trim', 'audio-compress', 'audio-normalize'],
	faq: [
		{ q: 'Does the duration stay the same?', a: 'Yes — SoundTouch time-stretches to compensate, so a +3 semitone shift keeps the same length. (Audio Speed is the tool that changes length, not pitch.)' },
		{ q: 'Is quality affected?', a: 'Time-domain pitch shifting introduces slight artifacts on extreme shifts (±12). Modest shifts (±1–5 semitones) are clean; the output is re-encoded as MP3 (192 kbps) or lossless WAV.' }
	],
	async run({ file, options, onProgress }) {
		const semis = Number(options.semitones) || 0;
		if (semis === 0) throw new Error('Pick a non-zero semitone value to shift the pitch.');
		const buf = await decodeAudioFile(file);
		onProgress(20, 'Shifting pitch…');
		const { SoundTouch } = await import('soundtouchjs');
		const CH = 4096;
		const numCh = Math.min(2, buf.numberOfChannels);
		const sr = buf.sampleRate;
		const len = buf.length;
		const left = buf.getChannelData(0);
		const right = numCh > 1 ? buf.getChannelData(1) : left;
		const st = new SoundTouch();
		st.pitchSemitones = semis;
		st.tempo = 1;
		st.rate = 1;
		const outChunks: Float32Array[] = [];
		const pushChunk = () => {
			const frames = Math.min(CH, st.outputBuffer.frameCount);
			if (frames <= 0) return;
			const o = new Float32Array(frames * 2);
			st.outputBuffer.receiveSamples(o, frames);
			outChunks.push(o);
		};
		for (let pos = 0; pos < len; pos += CH) {
			const k = Math.min(CH, len - pos);
			const inter = new Float32Array(k * 2);
			for (let i = 0; i < k; i++) { inter[i * 2] = left[pos + i]; inter[i * 2 + 1] = right[pos + i]; }
			st.inputBuffer.putSamples(inter, 0, k);
			st.process();
			while (st.outputBuffer.frameCount >= CH) pushChunk();
			if ((pos / CH) % 40 === 0) onProgress(20 + (pos / len) * 50);
		}
		// flush tail
		let guard = 0;
		while (guard++ < 500) {
			const before = st.outputBuffer.frameCount;
			st.process();
			while (st.outputBuffer.frameCount >= CH) pushChunk();
			if (st.outputBuffer.frameCount === before && guard > 10) break;
		}
		pushChunk();
		const totalFrames = outChunks.reduce((s, c) => s + c.length / 2, 0);
		onProgress(75, 'Encoding audio…');
		const OfflineCtx = (window as any).OfflineAudioContext || (window as any).webkitOfflineAudioContext;
		const oc = new OfflineCtx(numCh, Math.max(1, totalFrames), sr);
		// Build the output buffer by writing channel data into a rendered buffer via AudioBuffer directly.
		const rendered = oc.createBuffer(numCh, Math.max(1, totalFrames), sr);
		const outL = rendered.getChannelData(0);
		const outR = numCh > 1 ? rendered.getChannelData(1) : null;
		let off = 0;
		for (const c of outChunks) {
			const frames = c.length / 2;
			for (let i = 0; i < frames; i++) {
				if (off + i < outL.length) outL[off + i] = c[i * 2];
				if (outR) outR[off + i] = c[i * 2 + 1];
			}
			off += frames;
		}
		let blob: Blob; let ext: string;
		if (options.format === 'wav') { blob = encodeWav(rendered); ext = 'wav'; }
		else { blob = await encodeMp3(rendered, 192, (p) => onProgress(75 + p * 0.22)); ext = 'mp3'; }
		onProgress(100, 'Pitch shifted');
		return {
			artifacts: [{ name: `${baseName(file.name)}-pitch${semis > 0 ? '+' : ''}${semis}st.${ext}`, blob, kind: 'audio' }],
			stats: [{ label: 'Shift', value: `${semis > 0 ? '+' : ''}${semis} semitones` }, { label: 'Length', value: formatDuration(rendered.duration * 1000) }, { label: 'Size', value: formatBytes(blob.size) }]
		};
	}
});

/* ------------------------------------------------------------------ */
/*  Remove Silence                                                       */
/* ------------------------------------------------------------------ */

export const audioRemoveSilence = defineTool({
	slug: 'audio-remove-silence',
	name: 'Remove Silence from Audio',
	category: 'audio',
	tagline: 'Cut out quiet gaps below a dB threshold and keep the good parts.',
	description: 'Remove silent parts from audio in your browser. Set a threshold and trim the gaps — no upload, no signup.',
	answer: "Poke's Silence Remover scans your audio for stretches quieter than a threshold you choose (–30 to –60 dB), cuts them out and joins the remaining audio, then reports how much time was removed. Nothing is uploaded — free.",
	keywords: ['remove silence', 'cut silence from audio', 'trim silence', 'audio silence remover', 'delete quiet parts'],
	input: { accept: '.mp3,.wav,.ogg,.oga,.flac,.m4a,.aac,.opus,audio/*', label: 'Drop an audio file to clean up' },
	options: [
		{ id: 'threshold', label: 'Silence threshold (dB)', type: 'range', default: -40, min: -60, max: -20, step: 1, hint: 'Lower = stricter (only very quiet is removed).' },
		{ id: 'pad', label: 'Keep padding around sounds (ms)', type: 'number', default: 100, min: 0, max: 1000, step: 25 },
		{ id: 'minSilence', label: 'Minimum silence to remove (ms)', type: 'number', default: 300, min: 50, max: 5000, step: 50 },
		{ id: 'format', label: 'Output format', type: 'select', default: 'mp3', options: [{ value: 'mp3', label: 'MP3' }, { value: 'wav', label: 'WAV (lossless)' }] }
	],
	related: ['audio-trim', 'audio-compress', 'audio-normalize', 'audio-merge'],
	faq: [
		{ q: 'How does it decide what is "silence"?', a: 'Each 20 ms window is checked against your dB threshold. Stretches below the threshold that last at least the minimum-silence time are removed; short pauses are kept.' },
		{ q: 'Will it cut the beginning of words?', a: 'Poke keeps a configurable padding (100 ms by default) on both sides of every sound so consonants are not clipped.' }
	],
	async run({ file, options, onProgress }) {
		const thresholdDb = Number(options.threshold) || -40;
		const threshold = Math.pow(10, thresholdDb / 20);
		const pad = (Number(options.pad) || 0) / 1000;
		const minSil = Math.max(0.05, (Number(options.minSilence) || 300) / 1000);
		const buf = await decodeAudioFile(file);
		const sr = buf.sampleRate;
		const numCh = Math.min(2, buf.numberOfChannels);
		const left = buf.getChannelData(0);
		const right = numCh > 1 ? buf.getChannelData(1) : null;
		onProgress(20, 'Finding silence…');
		const W = Math.round(sr * 0.02);
		const loud: boolean[] = [];
		for (let i = 0; i < buf.length; i += W) {
			let peak = 0;
			const end = Math.min(buf.length, i + W);
			for (let j = i; j < end; j++) {
				const a = Math.max(Math.abs(left[j]), right ? Math.abs(right[j]) : 0);
				if (a > peak) peak = a;
			}
			loud.push(peak >= threshold);
		}
		// keep ranges = runs of loud windows expanded by pad, merged
		const ranges: [number, number][] = [];
		const winPerSec = 1 / 0.02;
		const padFrames = Math.round(pad * sr);
		let i = 0;
		while (i < loud.length) {
			if (!loud[i]) { i++; continue; }
			let j = i;
			while (j < loud.length && loud[j]) j++;
			const startF = Math.max(0, i * W - padFrames);
			const endF = Math.min(buf.length, j * W + padFrames);
			ranges.push([startF, endF]);
			i = j;
		}
		// merge ranges that are closer than minSil
		const merged: [number, number][] = [];
		for (const r of ranges) {
			if (merged.length && r[0] - merged[merged.length - 1][1] < minSil * sr) {
				merged[merged.length - 1][1] = Math.max(merged[merged.length - 1][1], r[1]);
			} else merged.push([...r] as [number, number]);
		}
		// drop tiny blips shorter than minSil? keep them if they are longer than 50ms — already implicit
		void winPerSec;
		if (!merged.length) throw new Error('Everything in this file is below the threshold — lower the threshold or the file may be silent.');
		const keptFrames = merged.reduce((s, [a, b]) => s + (b - a), 0);
		onProgress(55, 'Splicing audio…');
		const outLen = Math.max(1, keptFrames);
		const OfflineCtx = (window as any).OfflineAudioContext || (window as any).webkitOfflineAudioContext;
		const oc = new OfflineCtx(numCh, outLen, sr);
		const rendered = oc.createBuffer(numCh, outLen, sr);
		const outL = rendered.getChannelData(0);
		const outR = numCh > 1 ? rendered.getChannelData(1) : null;
		let off = 0;
		for (const [a, b] of merged) {
			outL.set(left.subarray(a, b), off);
			if (outR && right) outR.set(right.subarray(a, b), off);
			off += b - a;
		}
		let blob: Blob; let ext: string;
		if (options.format === 'wav') { blob = encodeWav(rendered); ext = 'wav'; }
		else { blob = await encodeMp3(rendered, 192, (p) => onProgress(55 + p * 0.42)); ext = 'mp3'; }
		onProgress(100, 'Silence removed');
		const removed = buf.duration - rendered.duration;
		return {
			artifacts: [{ name: `${baseName(file.name)}-tight.${ext}`, blob, kind: 'audio' }],
			stats: [
				{ label: 'Before', value: formatDuration(buf.duration * 1000) },
				{ label: 'After', value: formatDuration(rendered.duration * 1000) },
				{ label: 'Removed', value: formatDuration(Math.max(0, removed) * 1000) },
				{ label: 'Segments', value: String(merged.length) }
			],
			note: removed > 0 ? `Cut ${merged.length} silent gap${merged.length > 1 ? 's' : ''} — ${Math.round((removed / Math.max(0.001, buf.duration)) * 100)}% shorter.` : 'No silence longer than the minimum was found — try a higher (less negative) threshold.'
		};
	}
});

/* ------------------------------------------------------------------ */
/*  Convert Audio (generic format picker)                               */
/* ------------------------------------------------------------------ */

export const audioConvert = defineTool({
	slug: 'audio-convert',
	name: 'Convert Audio Format',
	category: 'audio',
	tagline: 'Turn any audio file into MP3 or WAV — decode almost anything, encode what you need.',
	description: 'Convert audio between formats in your browser: MP3, WAV, OGG, M4A, FLAC, AAC and Opus in; MP3 or WAV out. No upload, no signup.',
	answer: "Poke's Audio Converter decodes your audio file — MP3, WAV, OGG, M4A, FLAC, AAC or Opus as your browser supports it — and re-encodes it as MP3 or lossless WAV, entirely in your browser. Choose the bitrate and download. Nothing is uploaded — free.",
	keywords: ['audio converter', 'convert audio', 'm4a to mp3', 'flac to mp3', 'ogg to mp3', 'opus to mp3', 'aac to wav', 'audio format converter'],
	input: { accept: '.mp3,.wav,.ogg,.oga,.flac,.m4a,.aac,.opus,.webm,audio/*', multiple: true, maxFiles: 20, label: 'Drop audio files to convert' },
	options: [
		{ id: 'format', label: 'Convert to', type: 'select', default: 'mp3', options: [{ value: 'mp3', label: 'MP3 (small, universal)' }, { value: 'wav', label: 'WAV (lossless PCM)' }] },
		{ id: 'bitrate', label: 'MP3 bitrate', type: 'select', default: '192', options: [{ value: '128', label: '128 kbps' }, { value: '192', label: '192 kbps' }, { value: '320', label: '320 kbps' }] }
	],
	related: ['audio-to-mp3', 'wav-to-mp3', 'extract-audio', 'audio-compress'],
	faq: [
		{ q: 'Which input formats work?', a: 'Whatever your browser can decode natively — typically MP3, WAV, OGG, M4A/AAC, FLAC and Opus. If a file fails to decode, convert it first with a desktop tool (the browser simply has no codec for it).' },
		{ q: 'MP3 or WAV?', a: 'MP3 is tiny and plays everywhere. WAV is uncompressed and lossless, but roughly 10× larger — good for editing.' }
	],
	async run({ files, options, onProgress }) {
		const out: { name: string; blob: Blob }[] = [];
		for (let i = 0; i < files.length; i++) {
			const f = files[i];
			onProgress((i / files.length) * 90 + 2, `Decoding ${f.name}…`);
			const buf = await decodeAudioFile(f);
			const stem = baseName(f.name).replace(/\.[^.]+$/, '');
			let blob: Blob; let ext: string;
			if (options.format === 'wav') { blob = encodeWav(buf); ext = 'wav'; }
			else {
				blob = await encodeMp3(buf, parseInt(String(options.bitrate), 10) || 192, (p) => onProgress(((i + p / 100) / files.length) * 90 + 2));
				ext = 'mp3';
			}
			out.push({ name: `${stem}.${ext}`, blob });
			onProgress(((i + 1) / files.length) * 90 + 2, `Converted ${f.name}`);
		}
		onProgress(95, 'Packing results…');
		if (out.length === 1) {
			onProgress(100, 'Converted');
			return { artifacts: [{ name: out[0].name, blob: out[0].blob, kind: 'audio' }], stats: [{ label: 'Before', value: formatBytes(files[0].size) }, { label: 'After', value: formatBytes(out[0].blob.size) }] };
		}
		const JSZip = (await import('jszip')).default;
		const zip = new JSZip();
		for (const o of out) zip.file(o.name, o.blob);
		const zipBlob = await zip.generateAsync({ type: 'blob' });
		onProgress(100, 'Converted');
		return {
			artifacts: [
				{ name: `converted-audio.zip`, blob: zipBlob, kind: 'file', note: `${out.length} files` },
				{ name: out[0].name, blob: out[0].blob, kind: 'audio', note: 'First file (preview)' }
			],
			stats: [{ label: 'Files', value: String(out.length) }, { label: 'Total size', value: formatBytes(out.reduce((s, o) => s + o.blob.size, 0)) }]
		};
	}
});

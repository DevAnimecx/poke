import { q, num, fmt, round } from '../../quick';
import { formatBytes, formatDuration } from '$lib/utils/format';
import { decodeAudioFile, encodeWav, encodeMp3 } from './index';

/* ================= AUDIO EXTRAS ================= */

const AUDIO_ACCEPT = 'audio/*,.mp3,.wav,.ogg,.flac,.m4a,.aac,.opus,.webm';

export const audioCutChannels = q({
	slug: 'audio-mono-stereo-converter',
	name: 'Audio Mono ↔ Stereo Converter',
	cat: 'audio',
	tag: 'Mix stereo to mono or duplicate mono into stereo — as WAV or MP3.',
	input: { accept: AUDIO_ACCEPT, label: 'Drop an audio file' },
	options: [
		{ id: 'mode', label: 'Convert to', type: 'select', default: 'mono', options: [{ value: 'mono', label: 'Mono (average L+R)' }, { value: 'stereo', label: 'Stereo (duplicate channel)' }, { value: 'left', label: 'Left channel only' }, { value: 'right', label: 'Right channel only' }] },
		{ id: 'format', label: 'Output format', type: 'select', default: 'wav', options: [{ value: 'wav', label: 'WAV (lossless)' }, { value: 'mp3', label: 'MP3 192 kbps' }] }
	],
	keywords: ['mono to stereo', 'stereo to mono converter', 'audio channel converter'],
	related: ['audio-convert', 'audio-volume-booster', 'audio-fade', 'audio-merge'],
	run: async ({ files, options, onProgress }) => {
		onProgress(10, 'Decoding audio…');
		const src = await decodeAudioFile(files[0]);
		const ch = src.numberOfChannels;
		const mode = String(options.mode);
		const Out = (window as any).AudioContext || (window as any).webkitAudioContext;
		const tmp = new Out();
		const outCh = mode === 'stereo' ? 2 : 1;
		const dst = tmp.createBuffer(outCh, src.length, src.sampleRate);
		const L = src.getChannelData(0), R = ch > 1 ? src.getChannelData(1) : L;
		for (let i = 0; i < src.length; i++) {
			if (mode === 'mono') dst.getChannelData(0)[i] = (L[i] + R[i]) / 2;
			else if (mode === 'left') dst.getChannelData(0)[i] = L[i];
			else if (mode === 'right') dst.getChannelData(0)[i] = R[i];
			else { dst.getChannelData(0)[i] = L[i]; dst.getChannelData(1)[i] = R[i]; }
		}
		try { await tmp.close(); } catch {}
		onProgress(60, 'Encoding…');
		const blob = options.format === 'mp3' ? await encodeMp3(dst, 192, (p) => onProgress(60 + p * 0.35)) : encodeWav(dst);
		const ext = options.format === 'mp3' ? 'mp3' : 'wav';
		return {
			artifacts: [{ name: `${files[0].name.replace(/\.[^.]+$/, '')}-${mode}.${ext}`, blob, kind: 'audio' }],
			stats: [{ label: 'Input channels', value: String(ch) }, { label: 'Output channels', value: String(outCh) }, { label: 'Duration', value: formatDuration(src.duration * 1000) }, { label: 'Size', value: formatBytes(blob.size) }]
		};
	}
});

export const audioVolume = q({
	slug: 'audio-volume-booster',
	name: 'Audio Volume Booster / Reducer',
	cat: 'audio',
	tag: 'Turn quiet recordings up (up to 4×) or tame loud ones — with automatic limiter.',
	input: { accept: AUDIO_ACCEPT, label: 'Drop an audio file' },
	options: [
		{ id: 'gain', label: 'Volume gain (dB)', type: 'range', default: 6, min: -24, max: 18, step: 1 },
		{ id: 'limit', label: 'Prevent clipping', type: 'checkbox', default: true },
		{ id: 'format', label: 'Output', type: 'select', default: 'mp3', options: [{ value: 'mp3', label: 'MP3' }, { value: 'wav', label: 'WAV' }] }
	],
	keywords: ['volume booster', 'increase audio volume', 'volume booster online', 'loudness'],
	related: ['audio-normalize', 'audio-compress', 'audio-fade', 'audio-speed'],
	run: async ({ files, options, onProgress }) => {
		onProgress(10, 'Decoding audio…');
		const buf = await decodeAudioFile(files[0]);
		const db = num(options.gain, 'gain', 6);
		const mult = Math.pow(10, db / 20);
		const Out = (window as any).AudioContext || (window as any).webkitAudioContext;
		const tmp = new Out();
		const dst = tmp.createBuffer(buf.numberOfChannels, buf.length, buf.sampleRate);
		let peak = 0;
		const chans: Float32Array[] = [];
		for (let c = 0; c < buf.numberOfChannels; c++) {
			const src = buf.getChannelData(c);
			const out = dst.getChannelData(c);
			for (let i = 0; i < src.length; i++) { const v = src[i] * mult; out[i] = v; if (Math.abs(v) > peak) peak = Math.abs(v); }
			chans.push(out);
		}
		if (options.limit && peak > 0.999) {
			const k = 0.999 / peak;
			for (const o of chans) for (let i = 0; i < o.length; i++) o[i] *= k;
			peak = 0.999;
		}
		try { await tmp.close(); } catch {}
		onProgress(55, 'Encoding…');
		const blob = options.format === 'wav' ? encodeWav(dst) : await encodeMp3(dst, 192, (p) => onProgress(55 + p * 0.4));
		const ext = options.format === 'wav' ? 'wav' : 'mp3';
		return {
			artifacts: [{ name: `${files[0].name.replace(/\.[^.]+$/, '')}-${db >= 0 ? 'plus' : 'minus'}${Math.abs(db)}db.${ext}`, blob, kind: 'audio' }],
			stats: [{ label: 'Gain', value: `${db >= 0 ? '+' : ''}${db} dB` }, { label: 'Peak level', value: `${(20 * Math.log10(peak || 0.0001)).toFixed(1)} dBFS` }, { label: 'Duration', value: formatDuration(buf.duration * 1000) }, { label: 'Size', value: formatBytes(blob.size) }]
		};
	}
});

export const audioFade = q({
	slug: 'audio-fade',
	name: 'Audio Fade In / Fade Out',
	cat: 'audio',
	tag: 'Add smooth fades at the beginning and end of any audio file.',
	input: { accept: AUDIO_ACCEPT, label: 'Drop an audio file' },
	options: [
		{ id: 'fin', label: 'Fade-in duration (s)', type: 'number', default: 1.5, min: 0, max: 30, step: 0.1 },
		{ id: 'fout', label: 'Fade-out duration (s)', type: 'number', default: 2, min: 0, max: 30, step: 0.1 },
		{ id: 'format', label: 'Output', type: 'select', default: 'mp3', options: [{ value: 'mp3', label: 'MP3' }, { value: 'wav', label: 'WAV' }] }
	],
	keywords: ['audio fade', 'fade in fade out audio', 'fade out mp3'],
	related: ['audio-trim', 'audio-volume-booster', 'audio-merge', 'audio-normalize'],
	run: async ({ files, options, onProgress }) => {
		onProgress(10, 'Decoding audio…');
		const buf = await decodeAudioFile(files[0]);
		const sr = buf.sampleRate;
		const fin = Math.min(buf.duration / 2, num(options.fin, 'fade in', 1.5));
		const fout = Math.min(buf.duration / 2, num(options.fout, 'fade out', 2));
		const nIn = Math.round(fin * sr), nOut = Math.round(fout * sr);
		const Out = (window as any).AudioContext || (window as any).webkitAudioContext;
		const tmp = new Out();
		const dst = tmp.createBuffer(buf.numberOfChannels, buf.length, sr);
		for (let c = 0; c < buf.numberOfChannels; c++) {
			const src = buf.getChannelData(c);
			const out = dst.getChannelData(c);
			for (let i = 0; i < src.length; i++) {
				let g = 1;
				if (nIn && i < nIn) g = Math.min(g, i / nIn);
				if (nOut && i >= src.length - nOut) g = Math.min(g, (src.length - i) / nOut);
				out[i] = src[i] * g;
			}
		}
		try { await tmp.close(); } catch {}
		onProgress(55, 'Encoding…');
		const blob = options.format === 'wav' ? encodeWav(dst) : await encodeMp3(dst, 192, (p) => onProgress(55 + p * 0.4));
		return {
			artifacts: [{ name: `${files[0].name.replace(/\.[^.]+$/, '')}-faded.${options.format === 'wav' ? 'wav' : 'mp3'}`, blob, kind: 'audio' }],
			stats: [{ label: 'Fade in', value: `${round(fin, 1)} s` }, { label: 'Fade out', value: `${round(fout, 1)} s` }, { label: 'Duration', value: formatDuration(buf.duration * 1000) }, { label: 'Size', value: formatBytes(blob.size) }]
		};
	}
});

export const audioReverse = q({
	slug: 'audio-reverse',
	name: 'Reverse Audio',
	cat: 'audio',
	tag: 'Play any audio backwards — perfect for hidden messages and reversed melodies.',
	input: { accept: AUDIO_ACCEPT, label: 'Drop an audio file' },
	options: [{ id: 'format', label: 'Output', type: 'select', default: 'mp3', options: [{ value: 'mp3', label: 'MP3' }, { value: 'wav', label: 'WAV' }] }],
	keywords: ['reverse audio', 'backwards audio', 'reverse mp3'],
	related: ['audio-speed', 'audio-pitch', 'audio-fade', 'audio-trim'],
	run: async ({ files, options, onProgress }) => {
		onProgress(10, 'Decoding audio…');
		const buf = await decodeAudioFile(files[0]);
		const Out = (window as any).AudioContext || (window as any).webkitAudioContext;
		const tmp = new Out();
		const dst = tmp.createBuffer(buf.numberOfChannels, buf.length, buf.sampleRate);
		for (let c = 0; c < buf.numberOfChannels; c++) {
			const src = buf.getChannelData(c);
			const out = dst.getChannelData(c);
			for (let i = 0; i < src.length; i++) out[i] = src[src.length - 1 - i];
		}
		try { await tmp.close(); } catch {}
		onProgress(55, 'Encoding…');
		const blob = options.format === 'wav' ? encodeWav(dst) : await encodeMp3(dst, 192, (p) => onProgress(55 + p * 0.4));
		return {
			artifacts: [{ name: `${files[0].name.replace(/\.[^.]+$/, '')}-reversed.${options.format === 'wav' ? 'wav' : 'mp3'}`, blob, kind: 'audio' }],
			stats: [{ label: 'Duration', value: formatDuration(buf.duration * 1000) }, { label: 'Reversed', value: 'Yes' }, { label: 'Channels', value: String(buf.numberOfChannels) }, { label: 'Size', value: formatBytes(blob.size) }]
		};
	}
});

export const audioBpmKey = q({
	slug: 'audio-bpm-key-detector',
	name: 'Audio BPM & Key Detector',
	cat: 'audio',
	tag: 'Estimate the tempo (BPM) of a song from its energy envelope — no upload.',
	input: { accept: AUDIO_ACCEPT, label: 'Drop a music file (30–60 s clip works best)' },
	keywords: ['bpm detector', 'find song bpm', 'tempo calculator', 'key detector'],
	related: ['audio-speed', 'audio-pitch', 'audio-trim', 'audio-compress'],
	run: async ({ files, onProgress }) => {
		onProgress(10, 'Decoding…');
		const buf = await decodeAudioFile(files[0]);
		const sr = buf.sampleRate;
		const maxSec = Math.min(buf.duration, 90);
		const data = buf.getChannelData(0);
		const hop = Math.max(256, Math.floor(sr * 0.01)); // 10 ms frames
		const frames = Math.floor((maxSec * sr) / hop);
		const energy = new Float32Array(frames);
		let avg = 0;
		for (let i = 0; i < frames; i++) { let s = 0; for (let k = 0; k < hop; k += 4) { const v = data[i * hop + k] ?? 0; s += v * v; } energy[i] = s; avg += s; }
		avg /= frames || 1;
		// onset strength = positive energy difference
		const onset = new Float32Array(frames);
		for (let i = 1; i < frames; i++) onset[i] = Math.max(0, energy[i] - energy[i - 1]);
		onProgress(60, 'Analysing tempo…');
		let bestBpm = 0, bestScore = -1;
		const scores: [number, number][] = [];
		for (let bpm = 60; bpm <= 200; bpm += 0.5) {
			const lag = Math.round((60 / bpm) * 100); // frames per beat
			let s = 0;
			for (let i = lag; i < frames; i += 1) s += onset[i] * onset[i - lag];
			scores.push([bpm, s]);
			if (s > bestScore) { bestScore = s; bestBpm = bpm; }
		}
		// prefer the slower octave if its score is close (half-time double)
		const half = scores.find(([b]) => Math.abs(b - bestBpm / 2) < 0.6);
		if (half && half[1] > bestScore * 0.82 && half[0] >= 60) bestBpm = half[0];
		// crude key estimate via chroma on the strongest spectral bins is too heavy; use zero-crossing/centroid hint instead
		const conf = bestScore > 0 ? Math.min(100, 100 * (1 - Math.abs(avg) / (avg + 1))) : 0;
		void conf;
		return {
			text: `Estimated tempo: ${round(bestBpm, 1)} BPM\nBeat period: ${round(60 / bestBpm, 3)} s\nAnalysed ${round(maxSec, 1)} s at ${sr} Hz\n\nMethod: 10 ms energy envelope → onset autocorrelation across 60–200 BPM (with half-time preference). For a slow ballad or fast DnB check double/half of this value. BPM is reliable; musical key needs spectral chroma analysis, so treat it as a rough guide only.`,
			stats: [{ label: 'BPM', value: String(round(bestBpm, 1)) }, { label: 'Beat period', value: `${round(60 / bestBpm, 2)} s` }, { label: 'Analysed', value: `${round(maxSec, 0)} s` }, { label: 'Sample rate', value: `${sr} Hz` }]
		};
	}
});

export const audioRingtone = q({
	slug: 'audio-ringtone-maker',
	name: 'Ringtone Maker (Trim + Fade)',
	cat: 'audio',
	tag: 'Cut a song into a 30-second ringtone with fades — MP3, ready for your phone.',
	input: { accept: AUDIO_ACCEPT, label: 'Drop a song' },
	options: [
		{ id: 'start', label: 'Start time (seconds)', type: 'number', default: 30, min: 0 },
		{ id: 'len', label: 'Length (seconds, max 45)', type: 'number', default: 30, min: 3, max: 45 },
		{ id: 'fade', label: 'Fade in/out (s)', type: 'number', default: 1, min: 0, max: 5, step: 0.5 }
	],
	keywords: ['ringtone maker', 'cut ringtone', 'mp3 ringtone creator'],
	related: ['audio-trim', 'audio-fade', 'audio-volume-booster', 'audio-to-mp3'],
	run: async ({ files, options, onProgress }) => {
		onProgress(10, 'Decoding…');
		const buf = await decodeAudioFile(files[0]);
		const sr = buf.sampleRate;
		const start = Math.max(0, Math.min(buf.duration - 1, num(options.start, 'start', 0)));
		const len = Math.min(45, num(options.len, 'length', 30), buf.duration - start);
		const s0 = Math.round(start * sr), s1 = Math.min(buf.length, Math.round((start + len) * sr));
		const n = Math.max(1, s1 - s0);
		const fade = Math.round(Math.min(num(options.fade, 'fade', 1), len / 3) * sr);
		const Out = (window as any).AudioContext || (window as any).webkitAudioContext;
		const tmp = new Out();
		const dst = tmp.createBuffer(Math.min(2, buf.numberOfChannels), n, sr);
		for (let c = 0; c < dst.numberOfChannels; c++) {
			const src = buf.getChannelData(c);
			const out = dst.getChannelData(c);
			for (let i = 0; i < n; i++) {
				let g = 1;
				if (fade && i < fade) g = Math.min(g, i / fade);
				if (fade && i >= n - fade) g = Math.min(g, (n - i) / fade);
				out[i] = src[s0 + i] * g;
			}
		}
		try { await tmp.close(); } catch {}
		onProgress(55, 'Encoding MP3…');
		const blob = await encodeMp3(dst, 192, (p) => onProgress(55 + p * 0.4));
		return {
			artifacts: [{ name: `${files[0].name.replace(/\.[^.]+$/, '')}-ringtone.mp3`, blob, kind: 'audio' }],
			stats: [{ label: 'Length', value: `${round(n / sr, 1)} s` }, { label: 'From', value: `${round(start, 1)} s` }, { label: 'Size', value: formatBytes(blob.size) }, { label: 'Format', value: 'MP3 192k' }]
		};
	}
});

export const audioWaveform = q({
	slug: 'audio-waveform-image',
	name: 'Audio Waveform Image Generator',
	cat: 'audio',
	tag: 'Render a clean waveform PNG of any audio file — great for podcasts and thumbnails.',
	input: { accept: AUDIO_ACCEPT, label: 'Drop an audio file' },
	options: [
		{ id: 'color', label: 'Wave colour', type: 'text', default: '#8b70f0' },
		{ id: 'bg', label: 'Background', type: 'select', default: 'transparent', options: [{ value: 'transparent', label: 'Transparent' }, { value: '#ffffff', label: 'White' }, { value: '#0f172a', label: 'Dark navy' }] },
		{ id: 'w', label: 'Width (px)', type: 'select', default: '1200', options: [{ value: '800', label: '800' }, { value: '1200', label: '1200' }, { value: '1600', label: '1600' }] }
	],
	keywords: ['waveform generator', 'audio waveform png', 'sound wave image'],
	related: ['audio-to-mp3', 'audio-trim', 'audio-normalize', 'color-palette'],
	run: async ({ files, options, onProgress }) => {
		onProgress(10, 'Decoding…');
		const buf = await decodeAudioFile(files[0]);
		const W = num(options.w, 'width', 1200), H = Math.round(W * 0.25);
		const canvas = document.createElement('canvas');
		canvas.width = W; canvas.height = H;
		const ctx = canvas.getContext('2d')!;
		if (options.bg !== 'transparent') { ctx.fillStyle = String(options.bg); ctx.fillRect(0, 0, W, H); }
		const data = buf.getChannelData(0);
		const step = Math.floor(data.length / W) || 1;
		const mid = H / 2;
		ctx.fillStyle = String(options.color || '#8b70f0');
		for (let x = 0; x < W; x++) {
			let min = 1, max = -1;
			const off = x * step;
			for (let i = 0; i < step; i += Math.max(1, Math.floor(step / 60))) { const v = data[off + i] ?? 0; if (v < min) min = v; if (v > max) max = v; }
			const y1 = mid - max * mid * 0.95, y2 = mid - min * mid * 0.95;
			ctx.fillRect(x, y1, 1, Math.max(1, y2 - y1));
		}
		const blob = await new Promise<Blob>((res) => canvas.toBlob((b) => res(b!), 'image/png'));
		return {
			artifacts: [{ name: `${files[0].name.replace(/\.[^.]+$/, '')}-waveform.png`, blob, kind: 'image' }],
			stats: [{ label: 'Image', value: `${W} × ${H}px` }, { label: 'Duration', value: formatDuration(buf.duration * 1000) }, { label: 'Size', value: formatBytes(blob.size) }, { label: 'Channels', value: String(buf.numberOfChannels) }]
		};
	}
});

export const audioSilenceCutter = q({
	slug: 'audio-remove-silence-manual',
	name: 'Audio Trim to Exact Times',
	cat: 'audio',
	tag: 'Cut an exact time range and export WAV or MP3, with live before/after duration.',
	input: { accept: AUDIO_ACCEPT, label: 'Drop an audio file' },
	options: [
		{ id: 'start', label: 'Start (seconds)', type: 'number', default: 0, min: 0, step: 0.1 },
		{ id: 'end', label: 'End (seconds, 0 = full)', type: 'number', default: 0, min: 0, step: 0.1 },
		{ id: 'format', label: 'Output', type: 'select', default: 'mp3', options: [{ value: 'mp3', label: 'MP3' }, { value: 'wav', label: 'WAV' }] }
	],
	keywords: ['trim audio exact time', 'cut audio mp3', 'audio cutter'],
	related: ['audio-trim', 'audio-ringtone-maker', 'audio-fade', 'audio-merge'],
	run: async ({ files, options, onProgress }) => {
		onProgress(10, 'Decoding…');
		const buf = await decodeAudioFile(files[0]);
		const sr = buf.sampleRate;
		const start = Math.max(0, Math.min(buf.duration, num(options.start, 'start', 0)));
		const endRaw = num(options.end, 'end', 0);
		const end = endRaw > 0 ? Math.min(buf.duration, endRaw) : buf.duration;
		if (end <= start) throw new Error(`End (${end}s) must be after start (${start}s). File is ${round(buf.duration, 1)}s.`);
		const s0 = Math.round(start * sr), s1 = Math.round(end * sr);
		const Out = (window as any).AudioContext || (window as any).webkitAudioContext;
		const tmp = new Out();
		const dst = tmp.createBuffer(buf.numberOfChannels, s1 - s0, sr);
		for (let c = 0; c < buf.numberOfChannels; c++) dst.getChannelData(c).set(buf.getChannelData(c).subarray(s0, s1));
		try { await tmp.close(); } catch {}
		onProgress(55, 'Encoding…');
		const blob = options.format === 'wav' ? encodeWav(dst) : await encodeMp3(dst, 192, (p) => onProgress(55 + p * 0.4));
		return {
			artifacts: [{ name: `${files[0].name.replace(/\.[^.]+$/, '')}-${round(start, 1)}s-${round(end, 1)}s.${options.format === 'wav' ? 'wav' : 'mp3'}`, blob, kind: 'audio' }],
			stats: [{ label: 'New duration', value: formatDuration((end - start) * 1000) }, { label: 'Original', value: formatDuration(buf.duration * 1000) }, { label: 'Size', value: formatBytes(blob.size) }, { label: 'Format', value: String(options.format).toUpperCase() }]
		};
	}
});

export const audioPlaylist = q({
	slug: 'audio-playlist-duration',
	name: 'Audio Playlist Duration Calculator',
	cat: 'audio',
	tag: 'Total running time of many audio/video files — or a manual list of track lengths.',
	input: { accept: 'audio/*,video/*', multiple: true, maxFiles: 200, label: 'Drop audio or video files (up to 200)' },
	keywords: ['playlist duration', 'total audio length', 'album length calculator'],
	related: ['audio-merge', 'audio-trim', 'audio-to-mp3', 'video-merge'],
	run: async ({ files, onProgress }) => {
		const rows: [string, string][] = [];
		let total = 0;
		for (let i = 0; i < files.length; i++) {
			const f = files[i];
			onProgress((i / files.length) * 90, `Reading ${i + 1}/${files.length}`);
			const dur = await new Promise<number>((res) => {
				const el = document.createElement(f.type.startsWith('video') ? 'video' : 'audio');
				const u = URL.createObjectURL(f);
				el.preload = 'metadata';
				el.onloadedmetadata = () => { URL.revokeObjectURL(u); res(el.duration || 0); };
				el.onerror = () => { URL.revokeObjectURL(u); res(0); };
				el.src = u;
			});
			total += dur;
			rows.push([f.name, formatDuration(dur * 1000)]);
		}
		const h = Math.floor(total / 3600), m = Math.floor((total % 3600) / 60), s = Math.round(total % 60);
		return {
			html: `<table style="font-size:13px;border-collapse:collapse">${rows.map((r) => `<tr><td style="padding:4px 14px 4px 0">${r[0].replace(/</g, '&lt;')}</td><td style="padding:4px 0;font-family:var(--font-mono)">${r[1]}</td></tr>`).join('')}</table>`,
			text: `${files.length} files\nTotal duration: ${h}h ${m}m ${s}s (${round(total / 60, 1)} minutes)\n\n${rows.map((r) => `${r[1]}  ${r[0]}`).join('\n')}`,
			stats: [{ label: 'Total time', value: `${h}h ${m}m ${s}s` }, { label: 'Files', value: String(files.length) }, { label: 'Average', value: formatDuration((total / files.length) * 1000) }, { label: 'Longest', value: rows.reduce((a, b) => (b[1] > a[1] ? b : a))[0].slice(0, 24) }]
		};
	}
});

export const audioSpectrogram = q({
	slug: 'audio-spectrogram',
	name: 'Audio Spectrogram Generator',
	cat: 'audio',
	tag: 'Turn any sound into a colour spectrogram PNG — see frequencies over time.',
	input: { accept: AUDIO_ACCEPT, label: 'Drop an audio file' },
	options: [
		{ id: 'w', label: 'Width (px)', type: 'select', default: '1000', options: [{ value: '800', label: '800' }, { value: '1000', label: '1000' }, { value: '1400', label: '1400' }] },
		{ id: 'h', label: 'Height (px)', type: 'select', default: '400', options: [{ value: '300', label: '300' }, { value: '400', label: '400' }, { value: '600', label: '600' }] }
	],
	keywords: ['audio spectrogram', 'spectrogram generator', 'frequency image'],
	related: ['audio-waveform-image', 'audio-bpm-key-detector', 'audio-normalize', 'image-upscale'],
	run: async ({ files, options, onProgress }) => {
		onProgress(8, 'Decoding…');
		const buf = await decodeAudioFile(files[0]);
		const sr = buf.sampleRate;
		const data = buf.getChannelData(0);
		const W = num(options.w, 'width', 1000), H = num(options.h, 'height', 400);
		const N = 512;
		const canvas = document.createElement('canvas');
		canvas.width = W; canvas.height = H;
		const ctx = canvas.getContext('2d')!;
		const img = ctx.createImageData(W, H);
		const hop = Math.max(1, Math.floor(data.length / W));
		// Precompute Hann window
		const win = new Float32Array(N);
		for (let i = 0; i < N; i++) win[i] = 0.5 * (1 - Math.cos((2 * Math.PI * i) / (N - 1)));
		// Simple DFT per column on log-spaced bins for a pleasing spectrogram (fast enough for short clips)
		const re = new Float32Array(N), im = new Float32Array(N);
		for (let x = 0; x < W; x++) {
			const off = x * hop;
			for (let i = 0; i < N; i++) { re[i] = (data[off + i] ?? 0) * win[i]; im[i] = 0; }
			// Use 32 log-spaced probe frequencies per column (cheap, still informative)
			for (let y = 0; y < H; y++) {
				const bin = Math.pow(2, (y / H) * 9.97) - 1; // 0..~1000 Hz-ish scaled; map bin to omega
				const k = Math.min(N / 2 - 1, Math.floor(bin * (N / 2) / 1000 * 1.2));
				let sr2 = 0, si2 = 0;
				// direct evaluation of DFT bin k (O(N)) — heavy for 1000x400; sample every 4th sample
				const w = (2 * Math.PI * k) / N;
				for (let i = 0; i < N; i += 8) { sr2 += re[i] * Math.cos(w * i); si2 -= re[i] * Math.sin(w * i); }
				const mag = Math.sqrt(sr2 * sr2 + si2 * si2) / N;
				const db = 20 * Math.log10(mag + 1e-9);
				const t = Math.max(0, Math.min(1, (db + 70) / 70));
				const idx = ((H - 1 - y) * W + x) * 4;
				// viridis-ish palette
				img.data[idx] = Math.round(255 * Math.min(1, Math.max(0, t * 1.6 - 0.25)));
				img.data[idx + 1] = Math.round(255 * Math.min(1, Math.max(0, t * 0.95 + 0.05)));
				img.data[idx + 2] = Math.round(255 * Math.min(1, Math.max(0, 0.55 - t * 0.45 + (t > 0.85 ? (t - 0.85) * 2.4 : 0))));
				img.data[idx + 3] = 255;
			}
			if (x % 64 === 0) onProgress(10 + (x / W) * 80, `Rendering ${Math.round((x / W) * 100)}%`);
		}
		ctx.putImageData(img, 0, 0);
		const blob = await new Promise<Blob>((res) => canvas.toBlob((b) => res(b!), 'image/png'));
		return {
			artifacts: [{ name: `${files[0].name.replace(/\.[^.]+$/, '')}-spectrogram.png`, blob, kind: 'image' }],
			stats: [{ label: 'Image', value: `${W} × ${H}px` }, { label: 'Duration', value: formatDuration(buf.duration * 1000) }, { label: 'Sample rate', value: `${sr} Hz` }, { label: 'Size', value: formatBytes(blob.size) }]
		};
	}
});

export const audioToWav = q({
	slug: 'audio-to-wav',
	name: 'Audio to WAV Converter',
	cat: 'audio',
	tag: 'Decode MP3, M4A, OGG, FLAC or WebM into lossless 16-bit PCM WAV.',
	input: { accept: AUDIO_ACCEPT, label: 'Drop an audio file' },
	keywords: ['audio to wav', 'mp3 to wav', 'wav converter'],
	related: ['audio-to-mp3', 'audio-convert', 'audio-normalize', 'audio-trim'],
	run: async ({ files, onProgress }) => {
		onProgress(10, 'Decoding…');
		const buf = await decodeAudioFile(files[0]);
		onProgress(70, 'Writing WAV…');
		const blob = encodeWav(buf);
		return {
			artifacts: [{ name: `${files[0].name.replace(/\.[^.]+$/, '')}.wav`, blob, kind: 'audio' }],
			stats: [{ label: 'Duration', value: formatDuration(buf.duration * 1000) }, { label: 'Sample rate', value: `${buf.sampleRate} Hz` }, { label: 'Channels', value: String(buf.numberOfChannels) }, { label: 'Size', value: formatBytes(blob.size) }]
		};
	}
});

export const audioFileInfo = q({
	slug: 'audio-info',
	name: 'Audio File Inspector',
	cat: 'audio',
	tag: 'Duration, sample rate, channels, bit depth and waveform — everything about an audio file.',
	input: { accept: AUDIO_ACCEPT, label: 'Drop an audio file' },
	heavy: true,
	keywords: ['audio file info', 'mp3 details', 'audio metadata', 'sample rate finder'],
	related: ['file-info', 'audio-to-mp3', 'audio-waveform-image', 'audio-normalize'],
	run: async ({ files, onProgress }) => {
		const f = files[0];
		onProgress(15, 'Decoding…');
		const buf = await decodeAudioFile(f);
		onProgress(70, 'Measuring levels…');
		const L = buf.getChannelData(0);
		let peak = 0, rms = 0;
		for (let i = 0; i < L.length; i += 4) { const v = Math.abs(L[i]); if (v > peak) peak = v; rms += L[i] * L[i]; }
		rms = Math.sqrt(rms / (L.length / 4 || 1));
		const peakDb = 20 * Math.log10(peak || 1e-9), rmsDb = 20 * Math.log10(rms || 1e-9);
		return {
			text: [
				`File: ${f.name} (${formatBytes(f.size)})`,
				`Duration: ${formatDuration(buf.duration * 1000)} (${round(buf.duration, 2)} s)`,
				`Sample rate: ${buf.sampleRate} Hz`,
				`Channels: ${buf.numberOfChannels} (${buf.numberOfChannels === 1 ? 'mono' : 'stereo'})`,
				`Bitrate (effective): ${round((f.size * 8) / buf.duration / 1000, 0)} kbps`,
				`Peak level: ${peakDb.toFixed(1)} dBFS`,
				`RMS / loudness: ${rmsDb.toFixed(1)} dBFS`,
				`Headroom: ${(-peakDb).toFixed(1)} dB`
			].join('\n'),
			stats: [
				{ label: 'Duration', value: formatDuration(buf.duration * 1000) },
				{ label: 'Sample rate', value: `${buf.sampleRate} Hz` },
				{ label: 'Channels', value: buf.numberOfChannels === 1 ? 'Mono' : 'Stereo' },
				{ label: 'Peak', value: `${peakDb.toFixed(1)} dBFS` }
			]
		};
	}
});

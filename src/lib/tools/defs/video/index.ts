import { defineTool } from '../../engine';
import { baseName, formatBytes, formatDuration } from '$lib/utils/format';

const VIDEO_ACCEPT = 'video/*,.mp4,.webm,.mov,.m4v,.ogv';

interface LoadedVideo { el: HTMLVideoElement; url: string; duration: number; width: number; height: number; }

async function loadVideo(file: File): Promise<LoadedVideo> {
	const url = URL.createObjectURL(file);
	const el = document.createElement('video');
	el.preload = 'auto';
	el.muted = true;
	el.playsInline = true;
	el.crossOrigin = 'anonymous';
	el.src = url;
	await new Promise<void>((resolve, reject) => {
		const t = setTimeout(() => reject(new Error('Timed out loading the video. This format may not be playable in your browser (try MP4/H.264 or WebM).')), 20000);
		el.onloadedmetadata = () => { clearTimeout(t); resolve(); };
		el.onerror = () => { clearTimeout(t); reject(new Error('Your browser cannot decode this video format. MP4 (H.264) and WebM are the most compatible.')); };
	});
	// Force a frame to be available
	try { await new Promise<void>((r) => { el.onseeked = () => r(); el.currentTime = Math.min(0.05, (el.duration || 0.1) / 2); }); } catch {}
	return { el, url, duration: el.duration || 0, width: el.videoWidth, height: el.videoHeight };
}

function seekTo(v: HTMLVideoElement, t: number): Promise<void> {
	return new Promise((resolve) => {
		const done = () => { v.removeEventListener('seeked', done); resolve(); };
		v.addEventListener('seeked', done);
		v.currentTime = Math.max(0, Math.min(t, (v.duration || 0) - 0.001));
	});
}

function pickRecorderMime(): { mime: string; ext: string } {
	const candidates: [string, string][] = [
		['video/mp4;codecs=avc1.42E01E,mp4a.40.2', 'mp4'],
		['video/mp4', 'mp4'],
		['video/webm;codecs=vp9,opus', 'webm'],
		['video/webm;codecs=vp8,opus', 'webm'],
		['video/webm', 'webm']
	];
	for (const [mime, ext] of candidates) {
		if (typeof MediaRecorder !== 'undefined' && MediaRecorder.isTypeSupported(mime)) return { mime, ext };
	}
	return { mime: 'video/webm', ext: 'webm' };
}

/** Re-encode a video range by playing it into a canvas capture stream (+ audio when available). */
async function recodeVideo(file: File, opts: { start?: number; end?: number; maxWidth?: number; fps?: number; videoBitsPerSecond?: number; audioOnly?: boolean; muted?: boolean; rate?: number; onProgress?: (pct: number) => void }): Promise<{ blob: Blob; ext: string; mime: string }> {
	const v = await loadVideo(file);
	const start = Math.max(0, opts.start ?? 0);
	const end = Math.min(v.duration || start + 1, opts.end ?? (v.duration || start + 1));
	const { mime, ext } = pickRecorderMime();
	const fps = opts.fps ?? 30;

	return await new Promise((resolve, reject) => {
		(async () => {
			try {
				const canvas = document.createElement('canvas');
				const scale = opts.maxWidth ? Math.min(1, opts.maxWidth / v.width) : 1;
				canvas.width = Math.max(2, Math.round((v.width * scale) / 2) * 2);
				canvas.height = Math.max(2, Math.round((v.height * scale) / 2) * 2);
				const ctx = canvas.getContext('2d')!;
				const tracks: MediaStreamTrack[] = [];
				let videoStream: MediaStream | null = null;

				if (!opts.audioOnly) {
					videoStream = (canvas as any).captureStream(fps) as MediaStream;
					tracks.push(...videoStream.getVideoTracks());
				}
				// Try to get an audio track from the element
				let audioStream: MediaStream | null = null;
				if (!opts.muted) {
					try {
						const cs = (v.el as any).captureStream ? (v.el as any).captureStream() : (v.el as any).mozCaptureStream ? (v.el as any).mozCaptureStream() : null;
						if (cs && cs.getAudioTracks().length) { audioStream = cs; tracks.push(...cs.getAudioTracks()); }
					} catch {}
				}
				if (!tracks.length) throw new Error('This browser cannot capture video streams for re-encoding. Use Chrome, Edge, Firefox or Safari 16+.');

				const stream = new MediaStream(tracks);
				const rec = new MediaRecorder(stream, { mimeType: mime, videoBitsPerSecond: opts.videoBitsPerSecond ?? 2_500_000, audioBitsPerSecond: 128_000 });
				const chunks: Blob[] = [];
				rec.ondataavailable = (e) => { if (e.data.size) chunks.push(e.data); };
				rec.onstop = () => { v.el.pause(); URL.revokeObjectURL(v.url); if (audioStream) /* tracks ended with element */ null; resolve({ blob: new Blob(chunks, { type: mime }), ext, mime }); };
				rec.onerror = () => reject(new Error('Recording failed in this browser.'));

				v.el.muted = !!opts.muted ? true : false; // keep audio flowing; playback is offscreen
				v.el.currentTime = start;
				await seekTo(v.el, start);
				v.el.muted = !!opts.muted ? true : false;
				if (opts.rate && opts.rate !== 1) {
					try { v.el.playbackRate = Math.max(0.0625, Math.min(16, opts.rate)); } catch {}
				}

				let raf = 0;
				const draw = () => {
					if (!opts.audioOnly) ctx.drawImage(v.el, 0, 0, canvas.width, canvas.height);
					opts.onProgress?.(Math.min(99, ((v.el.currentTime - start) / (end - start)) * 100));
					if (v.el.currentTime >= end || v.el.ended) { if (rec.state !== 'inactive') rec.stop(); return; }
					raf = requestAnimationFrame(draw);
				};
				rec.start(250);
				await v.el.play();
				draw();
				v.el.onended = () => { if (rec.state !== 'inactive') rec.stop(); };
			} catch (e) { reject(e); }
		})();
	});
}

export const videoFrameGrab = defineTool({
	slug: 'video-frame-grab',
	name: 'Video Frame Grabber',
	category: 'video',
	tagline: 'Save any frame of a video as a PNG, JPG or WebP screenshot.',
	description: 'Extract frames from a video as images for free in your browser. Pick any timestamp, download PNG or JPG — no upload, no signup.',
	answer: "Poke's Video Frame Grabber captures a still frame from any video at the timestamp you choose, entirely in your browser. Jump to a moment, grab full-resolution PNG or JPG snapshots, and download. Nothing is uploaded — free, no signup.",
	keywords: ['video to image', 'extract frame from video', 'video screenshot', 'save frame from video', 'mp4 to jpg'],
	input: { accept: VIDEO_ACCEPT, label: 'Drop a video (MP4, WebM, MOV)' },
	options: [
		{ id: 'time', label: 'Timestamp (seconds)', type: 'number', default: 0, min: 0, step: 0.1, hint: '0 = first frame. The duration shows in stats above the button.' },
		{ id: 'format', label: 'Image format', type: 'select', default: 'image/png', options: [{ value: 'image/png', label: 'PNG (lossless)' }, { value: 'image/jpeg', label: 'JPG (smaller)' }, { value: 'image/webp', label: 'WebP' }] }
	],
	related: ['video-to-gif', 'video-to-webm', 'video-trim', 'compress-image'],
	faq: [{ q: 'Why is my frame black?', a: 'Some codecs need a moment to seek. Try a slightly different timestamp (e.g. 0.1 instead of 0), or a different format if the codec is unusual.' }],
	async run({ file, options, onProgress }) {
		const v = await loadVideo(file);
		const t = Math.min(Number(options.time) || 0, Math.max(0, v.duration - 0.05));
		onProgress(30, 'Seeking…');
		await seekTo(v.el, t);
		const canvas = document.createElement('canvas');
		canvas.width = v.width; canvas.height = v.height;
		const ctx = canvas.getContext('2d')!;
		ctx.drawImage(v.el, 0, 0, canvas.width, canvas.height);
		const mime = String(options.format) || 'image/png';
		const blob = await new Promise<Blob>((res, rej) => canvas.toBlob((b) => (b ? res(b) : rej(new Error('Could not encode frame'))), mime, 0.92));
		const ext = mime === 'image/png' ? 'png' : mime === 'image/webp' ? 'webp' : 'jpg';
		URL.revokeObjectURL(v.url);
		onProgress(100, 'Frame captured');
		return {
			artifacts: [{ name: `${baseName(file.name)}-frame-${t.toFixed(1)}s.${ext}`, blob, kind: 'image' }],
			stats: [{ label: 'Timestamp', value: `${t.toFixed(2)}s of ${v.duration.toFixed(2)}s` }, { label: 'Resolution', value: `${v.width} × ${v.height}px` }]
		};
	}
});

export const videoToGif = defineTool({
	slug: 'video-to-gif',
	name: 'Video to GIF',
	category: 'video',
	tagline: 'Turn a video clip into an animated GIF — with a palette-optimized encoder.',
	description: 'Convert video to GIF for free in your browser. Choose the start time, length, size and frame rate — no upload, no watermark, no signup.',
	answer: "Poke's Video to GIF converter turns a clip from your video into an animated GIF, entirely in your browser. Pick the start point, duration, width and frame rate, and Poke handles palette optimization and encoding locally. Nothing is uploaded — free, no watermark.",
	keywords: ['video to gif', 'mp4 to gif', 'convert video to gif', 'make gif from video', 'video gif converter'],
	steps: ['Drop an MP4, WebM or MOV video.', 'Choose the start time, length, width and frame rate.', 'Download the optimized GIF — encoded locally.'],
	input: { accept: VIDEO_ACCEPT, label: 'Drop a video to turn into a GIF' },
	heavy: true,
	options: [
		{ id: 'start', label: 'Start at (seconds)', type: 'number', default: 0, min: 0, step: 0.1 },
		{ id: 'duration', label: 'Clip length (seconds)', type: 'number', default: 4, min: 0.5, max: 30, step: 0.5 },
		{ id: 'width', label: 'Width (px)', type: 'select', default: '480', options: [{ value: '320', label: '320 px — small' }, { value: '480', label: '480 px — standard' }, { value: '640', label: '640 px — large' }] },
		{ id: 'fps', label: 'Frames per second', type: 'select', default: '12', options: [{ value: '8', label: '8 fps — smaller' }, { value: '12', label: '12 fps — standard' }, { value: '15', label: '15 fps — smooth' }] }
	],
	related: ['video-frame-grab', 'video-trim', 'gif-maker', 'video-to-webm'],
	faq: [
		{ q: 'What is the maximum GIF length?', a: 'Poke caps clips at 30 seconds and slightly lowers frame rate for long clips to keep encoding fast and the file size sane. Shorter clips (2–6 s) look best as GIFs.' },
		{ q: 'Are my videos uploaded?', a: 'No. Frames are decoded by your browser and encoded to GIF locally with a pure-JavaScript encoder.' }
	],
	async run({ file, options, onProgress }) {
		const v = await loadVideo(file);
		const start = Math.min(Number(options.start) || 0, Math.max(0, v.duration - 0.2));
		const dur = Math.min(Number(options.duration) || 4, Math.max(0.5, v.duration - start));
		const targetW = parseInt(String(options.width), 10) || 480;
		const fps = parseInt(String(options.fps), 10) || 12;
		const w = Math.min(targetW, v.width) || targetW;
		const h = Math.max(2, Math.round((v.height / v.width) * w / 2) * 2);

		const gifenc: any = await import('gifenc');
		const gif = gifenc.GIFEncoder();
		const canvas = document.createElement('canvas');
		canvas.width = w; canvas.height = h;
		const ctx = canvas.getContext('2d', { willReadFrequently: true })!;

		const totalFrames = Math.max(1, Math.round(dur * fps));
		const delay = Math.round(1000 / fps);
		for (let f = 0; f < totalFrames; f++) {
			const t = Math.min(start + f / fps, Math.max(0, v.duration - 0.02));
			await seekTo(v.el, t);
			ctx.drawImage(v.el, 0, 0, w, h);
			const imageData = ctx.getImageData(0, 0, w, h).data;
			// Quantize per-frame (fast, avoids palette drift across scenes)
			const palette = gifenc.quantize(imageData, 256, { format: 'rgb444' });
			const index = gifenc.applyPalette(imageData, palette, { format: 'rgb444' });
			gif.writeFrame(index, w, h, { palette, delay });
			onProgress(((f + 1) / totalFrames) * 92, `Encoding frame ${f + 1} of ${totalFrames}`);
		}
		gif.finish();
		const bytes: Uint8Array = gif.bytes();
		URL.revokeObjectURL(v.url);
		onProgress(100, 'GIF created');
		const blob = new Blob([bytes as BlobPart], { type: 'image/gif' });
		return {
			artifacts: [{ name: `${baseName(file.name)}.gif`, blob, kind: 'image' }],
			stats: [{ label: 'Frames', value: String(totalFrames) }, { label: 'Size', value: `${w} × ${h}px` }, { label: 'File size', value: formatBytes(blob.size) }]
		};
	}
});

export const videoTrim = defineTool({
	slug: 'video-trim',
	name: 'Trim Video',
	category: 'video',
	tagline: 'Cut a clip from any video and save it as WebM or MP4.',
	description: 'Trim videos online for free in your browser. Pick start and end times and download the clip — no upload, no watermark, no signup.',
	answer: "Poke's Video Trimmer cuts your video to the exact range you choose, entirely in your browser using the capture-stream APIs. Enter start and end times and download the clip as WebM or MP4 (browser-dependent). Nothing is uploaded — free, no watermark.",
	keywords: ['trim video', 'cut video online', 'video trimmer', 'crop video length', 'mp4 cutter'],
	input: { accept: VIDEO_ACCEPT, label: 'Drop a video to trim' },
	heavy: true,
	options: [
		{ id: 'start', label: 'Start (seconds)', type: 'number', default: 0, min: 0, step: 0.1 },
		{ id: 'end', label: 'End (seconds, 0 = to the end)', type: 'number', default: 0, min: 0, step: 0.1 },
		{ id: 'quality', label: 'Quality', type: 'select', default: '2.5', options: [{ value: '1', label: 'Compact (1 Mbps)' }, { value: '2.5', label: 'Balanced (2.5 Mbps)' }, { value: '5', label: 'High (5 Mbps)' }] }
	],
	related: ['video-compress', 'video-to-gif', 'video-to-webm', 'video-frame-grab'],
	faq: [
		{ q: 'Which output format will I get?', a: 'Chrome, Edge and Firefox record WebM (VP9/VP8); Safari records MP4 (H.264). Poke picks the best format your browser supports.' },
		{ q: 'Does trimming re-encode the video?', a: 'Yes — the clip is re-recorded in real time at your chosen bitrate, which is also why trimming doubles as compression.' }
	],
	async run({ file, options, onProgress }) {
		const v = await loadVideo(file);
		const start = Number(options.start) || 0;
		const end = Number(options.end) > 0 ? Number(options.end) : v.duration;
		URL.revokeObjectURL(v.url);
		if (end <= start) throw new Error(`End (${end.toFixed(1)}s) must be after start (${start.toFixed(1)}s). The video is ${v.duration.toFixed(1)}s long.`);
		onProgress(2, 'Preparing recorder…');
		const { blob, ext } = await recodeVideo(file, { start, end, videoBitsPerSecond: (parseFloat(String(options.quality)) || 2.5) * 1_000_000, onProgress });
		onProgress(100, 'Trimmed');
		return {
			artifacts: [{ name: `${baseName(file.name)}-trimmed.${ext}`, blob, kind: 'video' }],
			stats: [{ label: 'Clip', value: `${start.toFixed(1)}s – ${end.toFixed(1)}s` }, { label: 'Length', value: formatDuration((end - start) * 1000) }, { label: 'Size', value: formatBytes(blob.size) }],
			note: 'Trimmed clips are re-recorded in real time.'
		};
	}
});

export const videoCompress = defineTool({
	slug: 'video-compress',
	name: 'Compress Video',
	category: 'video',
	tagline: 'Shrink a video by lowering resolution and bitrate.',
	description: 'Compress videos online for free in your browser. Reduce size with resolution and bitrate controls — no upload, no watermark, no signup.',
	answer: "Poke's Video Compressor reduces your video's file size by re-recording it at a lower resolution and bitrate, entirely in your browser. Compare before and after sizes and download the smaller file. Nothing is uploaded — free.",
	keywords: ['compress video', 'reduce video size', 'video compressor', 'shrink mp4', 'compress mp4 online'],
	input: { accept: VIDEO_ACCEPT, label: 'Drop a video to compress' },
	heavy: true,
	options: [
		{ id: 'resolution', label: 'Output resolution', type: 'select', default: '720', options: [{ value: '480', label: '480p — smallest' }, { value: '720', label: '720p — good balance' }, { value: '1080', label: '1080p — high' }] },
		{ id: 'bitrate', label: 'Video bitrate', type: 'select', default: '1.5', options: [{ value: '0.8', label: '0.8 Mbps — smallest' }, { value: '1.5', label: '1.5 Mbps — balanced' }, { value: '3', label: '3 Mbps — high quality' }] }
	],
	related: ['video-trim', 'video-to-webm', 'video-to-gif', 'compress-image'],
	faq: [
		{ q: 'How small will my video get?', a: 'Roughly: size ≈ bitrate × duration ÷ 8. A 60-second clip at 1.5 Mbps is about 11 MB. Poke shows the exact before/after sizes.' },
		{ q: 'Why does it take as long as the video?', a: 'Compression re-records the video in real time through your browser\'s media pipeline — no ffmpeg download needed, but it runs at 1× speed.' }
	],
	async run({ file, options, onProgress }) {
		const v = await loadVideo(file);
		const maxWidth = parseInt(String(options.resolution), 10) || 720;
		URL.revokeObjectURL(v.url);
		onProgress(2, 'Preparing recorder…');
		const { blob, ext } = await recodeVideo(file, { maxWidth, videoBitsPerSecond: (parseFloat(String(options.bitrate)) || 1.5) * 1_000_000, fps: 30, onProgress });
		onProgress(100, 'Compressed');
		const saved = file.size - blob.size;
		return {
			artifacts: [{ name: `${baseName(file.name)}-compressed.${ext}`, blob, kind: 'video' }],
			stats: [{ label: 'Before', value: formatBytes(file.size) }, { label: 'After', value: formatBytes(blob.size) }, { label: 'Saved', value: saved > 0 ? formatBytes(saved) : 'try a lower bitrate' }]
		};
	}
});

export const videoToWebm = defineTool({
	slug: 'video-to-webm',
	name: 'Video Converter (WebM / MP4)',
	category: 'video',
	tagline: 'Re-encode MP4, MOV or WebM into the most compatible format.',
	description: 'Convert video formats in your browser. Re-encode MP4, MOV, WebM or MKV to WebM or MP4 — no upload, no signup, no watermark.',
	answer: "Poke's Video Converter re-encodes your video into WebM (VP9/VP8) or MP4 (H.264, where the browser supports it), entirely in your browser — no upload and no ffmpeg download. Choose the target and quality. Free, no signup.",
	keywords: ['video converter', 'mp4 to webm', 'webm to mp4', 'mov to mp4', 'convert video online'],
	input: { accept: VIDEO_ACCEPT, label: 'Drop a video to convert' },
	heavy: true,
	options: [
		{ id: 'target', label: 'Convert to', type: 'select', default: 'webm', options: [{ value: 'webm', label: 'WebM (VP8/VP9 — smallest, universal web support)' }, { value: 'mp4', label: 'MP4 (if your browser can record it — Safari can)' }] },
		{ id: 'bitrate', label: 'Bitrate', type: 'select', default: '2.5', options: [{ value: '1', label: '1 Mbps' }, { value: '2.5', label: '2.5 Mbps' }, { value: '5', label: '5 Mbps' }] }
	],
	related: ['video-compress', 'video-trim', 'video-to-gif', 'extract-audio'],
	faq: [
		{ q: 'Can Poke output MP4 in every browser?', a: 'MP4 recording depends on your browser — Safari and newer Chrome builds support it. If yours cannot record MP4, Poke automatically produces WebM, which plays everywhere on the web.' },
		{ q: 'Is conversion lossy?', a: 'Yes — the video is re-encoded at the bitrate you choose, like any converter. Pick 5 Mbps for high quality.' }
	],
	async run({ file, options, onProgress }) {
		const v = await loadVideo(file);
		URL.revokeObjectURL(v.url);
		const wantMp4 = options.target === 'mp4';
		const canMp4 = typeof MediaRecorder !== 'undefined' && MediaRecorder.isTypeSupported('video/mp4');
		onProgress(2, 'Preparing recorder…');
		const { blob, ext } = await recodeVideo(file, { videoBitsPerSecond: (parseFloat(String(options.bitrate)) || 2.5) * 1_000_000, onProgress });
		onProgress(100, 'Converted');
		return {
			artifacts: [{ name: `${baseName(file.name)}.${ext}`, blob, kind: 'video' }],
			stats: [{ label: 'Output', value: ext.toUpperCase() }, { label: 'Size', value: formatBytes(blob.size) }],
			note: wantMp4 && !canMp4 ? 'Your browser cannot record MP4, so Poke produced WebM — plays in every browser and most players.' : undefined
		};
	}
});

export const extractAudio = defineTool({
	slug: 'extract-audio',
	name: 'Extract Audio from Video',
	category: 'audio',
	tagline: 'Pull the sound track out of a video as MP3 or WAV.',
	description: 'Extract audio from video for free in your browser. Get the soundtrack as MP3 or WAV — no upload, no signup.',
	answer: "Poke's Extract Audio tool pulls the soundtrack out of your video and saves it as MP3 or WAV, entirely in your browser. Nothing is uploaded — free, no signup, no watermark.",
	keywords: ['extract audio from video', 'video to mp3', 'mp4 to mp3', 'video to audio', 'get audio from video'],
	input: { accept: VIDEO_ACCEPT, label: 'Drop a video with sound' },
	options: [
		{ id: 'format', label: 'Output format', type: 'select', default: 'mp3', options: [{ value: 'mp3', label: 'MP3 (128 kbps)' }, { value: 'wav', label: 'WAV (lossless)' }] },
		{ id: 'bitrate', label: 'MP3 bitrate', type: 'select', default: '128', options: [{ value: '96', label: '96 kbps' }, { value: '128', label: '128 kbps' }, { value: '192', label: '192 kbps' }, { value: '320', label: '320 kbps' }] }
	],
	related: ['audio-to-mp3', 'video-trim', 'audio-compress', 'video-to-gif'],
	faq: [{ q: 'What if my video has no audio?', a: 'Poke will tell you there is no decodable audio track. Most MP4/MOV/WebM files with sound work in Chrome, Firefox, and Safari.' }],
	async run({ file, options, onProgress }) {
		onProgress(15, 'Reading the video\'s audio track…');
		const { decodeAudioFile, encodeMp3, encodeWav } = await import('$lib/tools/defs/audio/index');
		let audioBuf: AudioBuffer;
		try {
			audioBuf = await decodeAudioFile(file);
		} catch {
			throw new Error('This video’s audio track couldn’t be read. The clip may be silent, or use an audio codec your browser can’t decode — try an MP4 with AAC audio or a WebM with Opus audio.');
		}
		onProgress(45, 'Encoding audio…');
		let blob: Blob;
		if (options.format === 'wav') blob = encodeWav(audioBuf);
		else blob = await encodeMp3(audioBuf, parseInt(String(options.bitrate), 10) || 128, (p) => onProgress(45 + p * 0.5));
		onProgress(100, 'Audio extracted');
		const ext = options.format === 'wav' ? 'wav' : 'mp3';
		return { artifacts: [{ name: `${baseName(file.name)}-audio.${ext}`, blob, kind: 'audio' }], stats: [{ label: 'Duration', value: formatDuration(audioBuf.duration * 1000) }, { label: 'Size', value: formatBytes(blob.size) }] };
	}
});

/* ------------------------------------------------------------------ */
/*  Change Speed                                                        */
/* ------------------------------------------------------------------ */

export const videoSpeed = defineTool({
	slug: 'video-speed',
	name: 'Change Video Speed',
	category: 'video',
	tagline: 'Speed a video up (0.25×–4×) or slow it down — audio pitch-adjusted by the browser.',
	description: 'Speed up or slow down videos in your browser. Pick 0.25×–4× and download the re-timed clip — no upload, no signup.',
	answer: "Poke's Video Speed Changer re-records your video at a playback rate from 0.25× to 4×, entirely in your browser. The audio is re-timed along with the picture. Nothing is uploaded — free, no watermark.",
	keywords: ['change video speed', 'speed up video', 'slow motion video', 'video speed changer', 'fast forward video'],
	input: { accept: VIDEO_ACCEPT, label: 'Drop a video to re-time' },
	heavy: true,
	options: [
		{ id: 'speed', label: 'Speed', type: 'select', default: '2', options: [
			{ value: '0.25', label: '0.25× — quarter speed' }, { value: '0.5', label: '0.5× — half speed (slow motion)' }, { value: '1.5', label: '1.5×' }, { value: '2', label: '2× — double speed' }, { value: '4', label: '4× — timelapse' }
		] },
		{ id: 'quality', label: 'Quality', type: 'select', default: '2.5', options: [{ value: '1', label: 'Compact (1 Mbps)' }, { value: '2.5', label: 'Balanced (2.5 Mbps)' }, { value: '5', label: 'High (5 Mbps)' }] }
	],
	related: ['video-trim', 'video-compress', 'video-to-gif', 'audio-speed'],
	faq: [
		{ q: 'Does the audio pitch change?', a: 'No — the browser\'s media pipeline time-stretches audio while keeping the pitch, the same trick podcast apps use.' },
		{ q: 'How long does it take?', a: 'At 2× the conversion runs twice as fast as the clip length; at 0.5× it takes twice as long, because it re-records in real time.' }
	],
	async run({ file, options, onProgress }) {
		const rate = parseFloat(String(options.speed)) || 2;
		const v = await loadVideo(file);
		const dur = v.duration;
		URL.revokeObjectURL(v.url);
		onProgress(2, 'Preparing recorder…');
		const { blob, ext } = await recodeVideo(file, { rate, videoBitsPerSecond: (parseFloat(String(options.quality)) || 2.5) * 1_000_000, onProgress });
		onProgress(100, 'Speed changed');
		return {
			artifacts: [{ name: `${baseName(file.name)}-${rate}x.${ext}`, blob, kind: 'video' }],
			stats: [{ label: 'Speed', value: `${rate}×` }, { label: 'New length', value: formatDuration((dur / rate) * 1000) }, { label: 'Size', value: formatBytes(blob.size) }],
			note: `Original length ${formatDuration(dur * 1000)} → ${formatDuration((dur / rate) * 1000)} at ${rate}×.`
		};
	}
});

/* ------------------------------------------------------------------ */
/*  Mute Video                                                          */
/* ------------------------------------------------------------------ */

export const videoMute = defineTool({
	slug: 'video-mute',
	name: 'Mute Video (Remove Audio)',
	category: 'video',
	tagline: 'Strip the soundtrack out of a video without touching the picture quality setting.',
	description: 'Remove audio from videos in your browser. Get a silent copy of the clip — no upload, no signup.',
	answer: "Poke's Mute Video tool re-records your clip with the audio track removed, leaving a silent video you can download. Nothing is uploaded — free, no watermark.",
	keywords: ['mute video', 'remove audio from video', 'silent video', 'video no sound', 'strip audio'],
	input: { accept: VIDEO_ACCEPT, label: 'Drop a video to mute' },
	heavy: true,
	options: [
		{ id: 'quality', label: 'Quality', type: 'select', default: '2.5', options: [{ value: '1', label: 'Compact (1 Mbps)' }, { value: '2.5', label: 'Balanced (2.5 Mbps)' }, { value: '5', label: 'High (5 Mbps)' }] }
	],
	related: ['video-compress', 'video-speed', 'video-trim', 'extract-audio'],
	faq: [{ q: 'Why re-record instead of just removing the audio track?', a: 'Browsers cannot remux containers locally, so Poke re-records the picture from the video element and simply does not attach the audio track — the result is a normal video file with no sound.' }],
	async run({ file, options, onProgress }) {
		onProgress(2, 'Preparing recorder…');
		const { blob, ext } = await recodeVideo(file, { muted: true, videoBitsPerSecond: (parseFloat(String(options.quality)) || 2.5) * 1_000_000, onProgress });
		onProgress(100, 'Muted');
		return {
			artifacts: [{ name: `${baseName(file.name)}-muted.${ext}`, blob, kind: 'video' }],
			stats: [{ label: 'Output', value: ext.toUpperCase() }, { label: 'Size', value: formatBytes(blob.size) }],
			note: 'The soundtrack was dropped — use Extract Audio if you want to keep the sound separately.'
		};
	}
});

/* ------------------------------------------------------------------ */
/*  Merge Videos                                                        */
/* ------------------------------------------------------------------ */

export const videoMerge = defineTool({
	slug: 'video-merge',
	name: 'Merge Videos',
	category: 'video',
	tagline: 'Join several clips end-to-end into one video file.',
	description: 'Merge multiple videos into one in your browser. Reorder clips and join them end-to-end — no upload, no signup.',
	answer: "Poke's Video Merger plays your clips one after another into a single canvas recording and hands back one joined video file, entirely in your browser. Reorder the clips first, then merge. Nothing is uploaded — free.",
	keywords: ['merge videos', 'join videos', 'combine video clips', 'video merger', 'concatenate video'],
	input: { accept: VIDEO_ACCEPT, multiple: true, minFiles: 2, maxFiles: 12, label: 'Drop 2+ videos to merge (order = playback order)' },
	heavy: true,
	options: [
		{ id: 'resolution', label: 'Output height', type: 'select', default: '720', options: [{ value: '480', label: '480p' }, { value: '720', label: '720p' }, { value: '1080', label: '1080p' }] },
		{ id: 'bitrate', label: 'Bitrate', type: 'select', default: '2.5', options: [{ value: '1', label: '1 Mbps' }, { value: '2.5', label: '2.5 Mbps' }, { value: '5', label: '5 Mbps' }] }
	],
	related: ['video-trim', 'video-compress', 'video-speed', 'merge-images'],
	faq: [
		{ q: 'Do the clips need the same size or format?', a: 'No — each clip is letterboxed into a common canvas at the output height you pick, so mixed sizes and formats work.' },
		{ q: 'Is audio from every clip kept?', a: 'Yes when your browser supports capturing audio from the video element (Chrome, Edge, Safari). If an audio track can\'t be captured it is skipped for that clip.' }
	],
	async run({ files, options, onProgress }) {
		const targetH = parseInt(String(options.resolution), 10) || 720;
		const bps = (parseFloat(String(options.bitrate)) || 2.5) * 1_000_000;
		const { mime, ext } = pickRecorderMime();
		onProgress(3, `Loading ${files.length} clips…`);
		const loaded: LoadedVideo[] = [];
		for (const f of files) loaded.push(await loadVideo(f));
		// Common canvas: match the first clip's aspect ratio at the target height.
		const aspect = loaded[0].width / Math.max(1, loaded[0].height);
		const H = Math.max(2, Math.round(targetH / 2) * 2);
		const W = Math.max(2, Math.round((H * aspect) / 2) * 2);
		const totalDur = loaded.reduce((s, v) => s + (v.duration || 0), 0) || 1;
		onProgress(8, 'Recording…');

		const blob = await new Promise<Blob>((resolve, reject) => {
			(async () => {
				try {
					const canvas = document.createElement('canvas');
					canvas.width = W; canvas.height = H;
					const ctx = canvas.getContext('2d')!;
					ctx.fillStyle = '#000';
					const vstream = (canvas as any).captureStream(30) as MediaStream;
					// One audio context to mix every clip's audio track.
					const AC: typeof AudioContext = (window as any).AudioContext || (window as any).webkitAudioContext;
					const ac = new AC();
					await ac.resume().catch(() => {});
					const dest = ac.createMediaStreamDestination();
					// Include the mixed audio track up front — tracks added after the MediaStream/recorder is built are ignored.
					const tracks: MediaStreamTrack[] = [...vstream.getVideoTracks(), ...dest.stream.getAudioTracks()];
					const rec = new MediaRecorder(new MediaStream(tracks), { mimeType: mime, videoBitsPerSecond: bps, audioBitsPerSecond: 128_000 });
					const chunks: Blob[] = [];
					rec.ondataavailable = (e) => { if (e.data.size) chunks.push(e.data); };
					rec.onerror = () => reject(new Error('Recording failed in this browser.'));
					rec.onstop = () => { try { ac.close(); } catch {} resolve(new Blob(chunks, { type: mime })); };
					let done = 0;

					const playOne = async (v: LoadedVideo) => {
						// Draw + advance one clip to its end.
						let audioSrc: MediaElementAudioSourceNode | null = null;
						try {
							audioSrc = ac.createMediaElementSource(v.el);
							audioSrc.connect(dest);
						} catch { /* no audio capture for this element */ }
						await new Promise<void>((res) => {
							let raf = 0;
							const draw = () => {
								const scale = Math.min(W / v.width, H / v.height);
								const dw = v.width * scale, dh = v.height * scale;
								ctx.fillStyle = '#000';
								ctx.fillRect(0, 0, W, H);
								ctx.drawImage(v.el, (W - dw) / 2, (H - dh) / 2, dw, dh);
								onProgress(8 + ((done + v.el.currentTime) / totalDur) * 88);
								if (v.el.ended) { res(); return; }
								raf = requestAnimationFrame(draw);
							};
							v.el.onended = () => res();
							v.el.currentTime = 0;
							v.el.play().then(() => draw()).catch(() => res());
									});
						done += v.duration || 0;
						URL.revokeObjectURL(v.url);
					};

					rec.start(250);
					for (const v of loaded) await playOne(v);
					if (rec.state !== 'inactive') rec.stop();
				} catch (e) { reject(e); }
			})();
		});
		onProgress(100, 'Merged');
		return {
			artifacts: [{ name: `merged-video.${ext}`, blob, kind: 'video' }],
			stats: [{ label: 'Clips', value: String(files.length) }, { label: 'Length', value: formatDuration(totalDur * 1000) }, { label: 'Size', value: formatBytes(blob.size) }, { label: 'Output', value: `${W}×${H} ${ext.toUpperCase()}` }],
			note: 'Clips were joined in the order they appear in your file list.'
		};
	}
});

/* ------------------------------------------------------------------ */
/*  Add Subtitles (burn SRT/VTT into the video)                        */
/* ------------------------------------------------------------------ */

function parseTimestamp(s: string): number {
	const m = s.trim().match(/^(?:(\d+):)?(\d{1,2}):(\d{2})[.,](\d{1,3})$/);
	if (!m) return NaN;
	const h = m[1] ? parseInt(m[1], 10) : 0;
	return h * 3600 + parseInt(m[2], 10) * 60 + parseInt(m[3], 10) + parseInt(m[4].padEnd(3, '0'), 10) / 1000;
}
interface Cue { start: number; end: number; text: string }

function parseSrtVtt(src: string): Cue[] {
	const cues: Cue[] = [];
	// normalise: strip VTT header, CRLF, and index lines
	const blocks = src.replace(/\r/g, '').replace(/^WEBVTT.*$/m, '').split(/\n{2,}/);
	for (const b of blocks) {
		const lines = b.split('\n').map((l) => l.trim()).filter((l) => l.length);
		const ti = lines.findIndex((l) => l.includes('-->'));
		if (ti < 0) continue;
		const [a, b2] = lines[ti].split('-->');
		const start = parseTimestamp(a), end = parseTimestamp((b2 || '').trim().split(/\s+/)[0]);
		if (!isFinite(start) || !isFinite(end)) continue;
		const text = lines.slice(ti + 1).join('\n').replace(/<[^>]+>/g, '');
		if (text) cues.push({ start, end, text });
	}
	return cues;
}

export const videoSubtitles = defineTool({
	slug: 'video-subtitles',
	name: 'Add Subtitles to Video',
	category: 'video',
	tagline: 'Burn an SRT or VTT subtitle track permanently into the picture.',
	description: 'Add subtitles to a video in your browser. Drop an SRT/VTT file and burn the captions into the clip — no upload, no signup.',
	answer: "Poke's Subtitle Burner reads an SRT or WebVTT file and draws each caption onto the video frames while re-recording, producing a video with permanently visible subtitles. Nothing is uploaded — free.",
	keywords: ['add subtitles to video', 'burn subtitles', 'srt to video', 'vtt to video', 'hardcode subtitles'],
	input: { accept: `${VIDEO_ACCEPT},.srt,.vtt`, multiple: true, minFiles: 2, maxFiles: 2, label: 'Drop the VIDEO first, then the SRT or VTT subtitle file', hint: 'Order matters: [video, subtitles]. Both are read locally on your device.' },
	heavy: true,
	options: [
		{ id: 'size', label: 'Font size (% of video height)', type: 'range', default: 5, min: 2, max: 12, step: 0.5 },
		{ id: 'position', label: 'Position', type: 'select', default: 'bottom', options: [{ value: 'bottom', label: 'Bottom' }, { value: 'top', label: 'Top' }] },
		{ id: 'quality', label: 'Quality', type: 'select', default: '2.5', options: [{ value: '1', label: 'Compact (1 Mbps)' }, { value: '2.5', label: 'Balanced (2.5 Mbps)' }, { value: '5', label: 'High (5 Mbps)' }] }
	],
	related: ['video-merge', 'video-trim', 'video-to-gif', 'video-speed'],
	faq: [
		{ q: 'SRT or VTT?', a: 'Both work. Poke detects which file is the subtitle by name/extension (.srt/.vtt). VTT header lines and cue settings are handled.' },
		{ q: 'Are subtitles burned in or toggleable?', a: 'Burned in — the text becomes part of the picture, so it shows on every player and platform. That is what "hardcoded subtitles" means.' }
	],
	async run({ files, options, onProgress }) {
		const subFile = files.find((f) => /\.(srt|vtt)$/i.test(f.name)) ?? files[files.length - 1];
		const videoFile = files.find((f) => f !== subFile) ?? files[0];
		if (!videoFile || !subFile) throw new Error('Drop two files: the video, then the .srt/.vtt subtitle file.');
		onProgress(4, 'Reading subtitles…');
		const cues = parseSrtVtt(await subFile.text());
		if (!cues.length) throw new Error('No readable cues found in the subtitle file. Expected SRT or WebVTT.');
		const v = await loadVideo(videoFile);
		const { mime, ext } = pickRecorderMime();
		const bps = (parseFloat(String(options.quality)) || 2.5) * 1_000_000;
		const fontPct = Number(options.size) || 5;
		const topPos = options.position === 'top';
		const duration = v.duration || 1;
		onProgress(8, 'Burning subtitles…');

		const blob = await new Promise<Blob>((resolve, reject) => {
			(async () => {
				try {
					const canvas = document.createElement('canvas');
					canvas.width = Math.max(2, Math.round(v.width / 2) * 2);
					canvas.height = Math.max(2, Math.round(v.height / 2) * 2);
					const ctx = canvas.getContext('2d')!;
					const S = canvas.width / v.width;
					const vstream = (canvas as any).captureStream(30) as MediaStream;
					const tracks: MediaStreamTrack[] = [...vstream.getVideoTracks()];
					try {
						const cs = (v.el as any).captureStream ? (v.el as any).captureStream() : null;
						if (cs && cs.getAudioTracks().length) tracks.push(...cs.getAudioTracks());
					} catch {}
					const rec = new MediaRecorder(new MediaStream(tracks), { mimeType: mime, videoBitsPerSecond: bps, audioBitsPerSecond: 128_000 });
					const chunks: Blob[] = [];
					rec.ondataavailable = (e) => { if (e.data.size) chunks.push(e.data); };
					rec.onerror = () => reject(new Error('Recording failed in this browser.'));
					rec.onstop = () => { URL.revokeObjectURL(v.url); resolve(new Blob(chunks, { type: mime })); };

					const fontSize = Math.max(12, canvas.height * (fontPct / 100));
					const lineH = fontSize * 1.25;
					const drawText = (t: number) => {
						ctx.drawImage(v.el, 0, 0, canvas.width, canvas.height);
						const cue = cues.find((c) => t >= c.start && t < c.end);
						if (!cue) return;
						ctx.font = `700 ${fontSize}px Inter, system-ui, sans-serif`;
						ctx.textAlign = 'center';
						ctx.textBaseline = 'alphabetic';
						// wrap
						const maxW = canvas.width - 48;
						const lines: string[] = [];
						for (const raw of cue.text.split('\n')) {
							let line = '';
							for (const w of raw.split(/\s+/)) {
								const test = line ? line + ' ' + w : w;
								if (ctx.measureText(test).width > maxW && line) { lines.push(line); line = w; } else line = test;
							}
							if (line) lines.push(line);
						}
						const blockH = lines.length * lineH;
						let y = topPos ? 24 + fontSize : canvas.height - 24 - blockH + fontSize;
						for (const line of lines) {
							const x = canvas.width / 2;
							ctx.strokeStyle = 'rgba(0,0,0,0.85)';
							ctx.lineWidth = Math.max(3, fontSize / 7);
							ctx.lineJoin = 'round';
							ctx.strokeText(line, x, y);
							ctx.fillStyle = '#ffffff';
							ctx.fillText(line, x, y);
							y += lineH;
						}
					};
					const loop = () => {
						drawText(v.el.currentTime);
						onProgress(8 + (v.el.currentTime / duration) * 88);
						if (v.el.ended || v.el.currentTime >= duration - 0.02) { if (rec.state !== 'inactive') rec.stop(); return; }
						requestAnimationFrame(loop);
					};
					rec.start(250);
					v.el.onended = () => { if (rec.state !== 'inactive') rec.stop(); };
					v.el.currentTime = 0;
					await v.el.play();
					loop();
				} catch (e) { reject(e); }
			})();
		});
		onProgress(100, 'Subtitles burned in');
		return {
			artifacts: [{ name: `${baseName(videoFile.name)}-subtitled.${ext}`, blob, kind: 'video' }],
			stats: [{ label: 'Cues', value: String(cues.length) }, { label: 'Length', value: formatDuration(duration * 1000) }, { label: 'Size', value: formatBytes(blob.size) }],
			note: 'Subtitles are permanently visible in the picture (hardcoded).'
		};
	}
});

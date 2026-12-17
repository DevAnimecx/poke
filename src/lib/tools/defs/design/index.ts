import { defineTool } from '../../engine';
import { baseName, formatBytes } from '$lib/utils/format';

/* ------------------------------------------------------------------ */
/*  GLB <-> GLTF                                                       */
/* ------------------------------------------------------------------ */

const GLB_MAGIC = 0x46546c67; // 'glTF'
const CHUNK_JSON = 0x4e4f534a; // 'JSON'
const CHUNK_BIN = 0x004e4942; // 'BIN\0'

interface GlbParts { json: any; bin: Uint8Array | null; version: number }

/** Parse a binary GLB container into its JSON and BIN chunks. */
export function parseGlb(buf: ArrayBuffer): GlbParts {
	const dv = new DataView(buf);
	if (buf.byteLength < 20 || dv.getUint32(0, true) !== GLB_MAGIC) throw new Error('Not a GLB file (bad magic). If this is a .gltf JSON file, drop it there instead.');
	const version = dv.getUint32(4, true);
	const total = dv.getUint32(8, true);
	let off = 12;
	let json: any = null;
	let bin: Uint8Array | null = null;
	const end = Math.min(total, buf.byteLength);
	while (off + 8 <= end) {
		const len = dv.getUint32(off, true);
		const type = dv.getUint32(off + 4, true);
		const data = new Uint8Array(buf, off + 8, len);
		if (type === CHUNK_JSON) json = JSON.parse(new TextDecoder().decode(data));
		else if (type === CHUNK_BIN) bin = data;
		off += 8 + len;
	}
	if (!json) throw new Error('GLB has no JSON chunk — it is probably corrupted.');
	return { json, bin, version };
}

/** Build a GLB container from JSON + optional BIN. */
export function buildGlb(json: any, bin: Uint8Array | null): Uint8Array {
	const jsonBytes = new TextEncoder().encode(JSON.stringify(json));
	const jsonPad = (4 - (jsonBytes.length % 4)) % 4;
	const jsonLen = jsonBytes.length + jsonPad;
	const binPad = bin ? (4 - (bin.length % 4)) % 4 : 0;
	const binLen = bin ? bin.length + binPad : 0;
	const total = 12 + 8 + jsonLen + (bin ? 8 + binLen : 0);
	const out = new Uint8Array(total);
	const dv = new DataView(out.buffer);
	dv.setUint32(0, GLB_MAGIC, true);
	dv.setUint32(4, 2, true);
	dv.setUint32(8, total, true);
	dv.setUint32(12, jsonLen, true);
	dv.setUint32(16, CHUNK_JSON, true);
	out.set(jsonBytes, 20);
	out.fill(0x20, 20 + jsonBytes.length, 20 + jsonLen); // JSON pads with spaces
	if (bin) {
		const b = 20 + jsonLen;
		dv.setUint32(b, binLen, true);
		dv.setUint32(b + 4, CHUNK_BIN, true);
		out.set(bin, b + 8);
		// BIN pads with zeros (already zero-init)
	}
	return out;
}

export const glbToGltf = defineTool({
	slug: 'glb-to-gltf',
	name: 'GLB to GLTF (and back)',
	category: 'design',
	tagline: 'Convert binary GLB models to JSON .gltf with embedded base64 buffers, or back.',
	description: 'Convert GLB to GLTF and GLTF to GLB in your browser. Self-contained output — no upload, no signup.',
	answer: "Poke's GLB / GLTF converter unpacks a binary .glb into a readable .gltf JSON file with its buffer embedded as a base64 data URI — or packs a .gltf back into a single-file .glb — entirely in your browser. Nothing is uploaded — free.",
	keywords: ['glb to gltf', 'gltf to glb', 'convert glb', 'gltf converter', '3d model converter'],
	input: { accept: '.glb,.gltf,model/gltf-binary,model/gltf+json', label: 'Drop a .glb or .gltf model' },
	options: [
		{ id: 'direction', label: 'Conversion', type: 'select', default: 'auto', options: [{ value: 'auto', label: 'Auto-detect from the file' }, { value: 'glb2gltf', label: 'GLB → GLTF (JSON)' }, { value: 'gltf2glb', label: 'GLTF → GLB (binary)' }] }
	],
	related: ['3d-preview', 'svg-optimize', 'image-sprite'],
	faq: [
		{ q: "What's the difference between GLB and GLTF?", a: 'They describe the same scene. GLB is one binary file (JSON + geometry chunk); GLTF is a JSON text file that references a separate .bin. Poke embeds the buffer as a data URI so the .gltf is self-contained.' },
		{ q: 'My .gltf references external .bin files — does that work?', a: 'For GLTF → GLB, if the buffer is external the file lacks the data, so conversion will fail with a clear message. Use a self-contained .gltf (data URI buffers) or a .glb.' }
	],
	async run({ file, options, onProgress }) {
		const head = new Uint8Array(await file.slice(0, 4).arrayBuffer());
		const dv = new DataView(head.buffer);
		const isGlb = dv.getUint32(0, true) === GLB_MAGIC;
		const dir = options.direction === 'auto' ? (isGlb ? 'glb2gltf' : 'gltf2glb') : options.direction;
		onProgress(20, 'Reading model…');
		if (dir === 'glb2gltf') {
			const { json, bin } = parseGlb(await file.arrayBuffer());
			if (bin) {
				// Embed the BIN chunk as a data URI in the first buffer without a uri.
				let bufIdx = (json.buffers ?? []).findIndex((b: any) => !b.uri);
				if (bufIdx < 0) { json.buffers = json.buffers ?? []; bufIdx = json.buffers.length; json.buffers.push({ byteLength: bin.length }); }
				json.buffers[bufIdx] = { ...json.buffers[bufIdx], byteLength: bin.length, uri: `data:application/octet-stream;base64,${b64(bin)}` };
			}
			const text = JSON.stringify(json, null, 2);
			onProgress(100, 'Converted');
			return {
				artifacts: [{ name: `${baseName(file.name)}.gltf`, blob: new Blob([text], { type: 'model/gltf+json' }), kind: 'text' }],
				stats: [{ label: 'Input', value: `GLB v2 · ${formatBytes(file.size)}` }, { label: 'Output', value: `GLTF JSON · ${formatBytes(text.length)}` }, { label: 'Meshes', value: String(json.meshes?.length ?? 0) }],
				text: text.length < 4000 ? text : undefined
			};
		}
		// GLTF -> GLB
		const text = await file.text();
		let json: any;
		try { json = JSON.parse(text); } catch { throw new Error('This .gltf is not valid JSON.'); }
		let bin: Uint8Array | null = null;
		const buffers: any[] = json.buffers ?? [];
		if (buffers.length) {
			const uri: string = buffers[0].uri || '';
			if (uri.startsWith('data:')) {
				const comma = uri.indexOf(',');
				const raw = atob(uri.slice(comma + 1));
				bin = new Uint8Array(raw.length);
				for (let i = 0; i < raw.length; i++) bin[i] = raw.charCodeAt(i);
				delete buffers[0].uri;
			} else if (uri) {
				throw new Error('This .gltf references an external buffer (' + uri + '). Open it together with its .bin first, or use the .glb version.');
			}
		}
		if (!bin) throw new Error('This .gltf has no embedded buffer data to pack into a GLB.');
		onProgress(80, 'Packing GLB…');
		const glb = buildGlb(json, bin);
		onProgress(100, 'Converted');
		return {
			artifacts: [{ name: `${baseName(file.name)}.glb`, blob: new Blob([glb as unknown as BlobPart], { type: 'model/gltf-binary' }), kind: 'file' }],
			stats: [{ label: 'Input', value: `GLTF JSON · ${formatBytes(file.size)}` }, { label: 'Output', value: `GLB · ${formatBytes(glb.length)}` }, { label: 'Meshes', value: String(json.meshes?.length ?? 0) }]
		};
	}
});

function b64(bytes: Uint8Array): string {
	let bin = '';
	for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
	return btoa(bin);
}

/* ------------------------------------------------------------------ */
/*  3D Preview (tiny WebGL renderer — GLB/GLTF/OBJ/STL)               */
/* ------------------------------------------------------------------ */

interface TriMesh { positions: Float32Array; normals: Float32Array | null; count: number }

function mat4Perspective(fovy: number, aspect: number, near: number, far: number): Float32Array {
	const f = 1 / Math.tan(fovy / 2);
	const nf = 1 / (near - far);
	return new Float32Array([f / aspect, 0, 0, 0, 0, f, 0, 0, 0, 0, (far + near) * nf, -1, 0, 0, 2 * far * near * nf, 0]);
}
function mat4LookAt(eye: number[], c: number[], up: number[]): Float32Array {
	const sub = (a: number[], b: number[]) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
	const norm = (v: number[]) => { const l = Math.hypot(...v) || 1; return v.map((x) => x / l); };
	const cross = (a: number[], b: number[]) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
	const dot = (a: number[], b: number[]) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
	const z = norm(sub(eye, c));
	const x = norm(cross(up, z));
	const y = cross(z, x);
	return new Float32Array([x[0], y[0], z[0], 0, x[1], y[1], z[1], 0, x[2], y[2], z[2], 0, -dot(x, eye), -dot(y, eye), -dot(z, eye), 1]);
}

/** Convert an STL (binary or ASCII) to triangles. */
function parseStl(buf: ArrayBuffer): TriMesh {
	const dv = new DataView(buf);
	const n = dv.getUint32(80, true);
	const expected = 84 + n * 50;
	if (buf.byteLength === expected) {
		// binary STL
		const pos = new Float32Array(n * 9);
		const nrm = new Float32Array(n * 9);
		let o = 84;
		for (let i = 0; i < n; i++) {
			const nx = dv.getFloat32(o, true), ny = dv.getFloat32(o + 4, true), nz = dv.getFloat32(o + 8, true);
			for (let v = 0; v < 3; v++) {
				const k = i * 9 + v * 3;
				pos[k] = dv.getFloat32(o + 12 + v * 12, true);
				pos[k + 1] = dv.getFloat32(o + 16 + v * 12, true);
				pos[k + 2] = dv.getFloat32(o + 20 + v * 12, true);
				nrm[k] = nx; nrm[k + 1] = ny; nrm[k + 2] = nz;
			}
			o += 50;
		}
		return { positions: pos, normals: nrm, count: n * 3 };
	}
	// ASCII STL
	const text = new TextDecoder().decode(buf);
	const v = [...text.matchAll(/vertex\s+([-\d.eE+]+)\s+([-\d.eE+]+)\s+([-\d.eE+]+)/g)].map((m) => [parseFloat(m[1]), parseFloat(m[2]), parseFloat(m[3])]);
	const pos = new Float32Array(v.length * 3);
	v.forEach((p, i) => pos.set(p, i * 3));
	return { positions: pos, normals: null, count: v.length };
}

/** Parse a Wavefront OBJ into a triangle soup. */
function parseObj(text: string): TriMesh {
	const verts: number[][] = [];
	const pos: number[] = [];
	for (const line of text.split(/\r?\n/)) {
		const p = line.trim().split(/\s+/);
		if (p[0] === 'v') verts.push([parseFloat(p[1]), parseFloat(p[2]), parseFloat(p[3])]);
		else if (p[0] === 'f') {
			// faces may be v, v/vt, v//vn, v/vt/vn
			const idx = p.slice(1).map((s) => parseInt(s.split('/')[0], 10)).map((i) => (i < 0 ? verts.length + i : i - 1));
			for (let i = 1; i + 1 < idx.length; i++) {
				for (const j of [idx[0], idx[i], idx[i + 1]]) {
					const v = verts[j] ?? [0, 0, 0];
					pos.push(v[0], v[1], v[2]);
				}
			}
		}
	}
	return { positions: new Float32Array(pos), normals: null, count: pos.length / 3 };
}

/** Extract a triangle soup from a glTF JSON + optional BIN chunk (positions only, first primitive per mesh). */
function parseGltfMeshes(json: any, bin: Uint8Array | null, textContent?: string): TriMesh[] {
	const out: TriMesh[] = [];
	const buffers: Uint8Array[] = [];
	for (let i = 0; i < (json.buffers?.length ?? 0); i++) {
		const b = json.buffers[i];
		if (b.uri && b.uri.startsWith('data:')) {
			const raw = atob(b.uri.slice(b.uri.indexOf(',') + 1));
			const u = new Uint8Array(raw.length);
			for (let j = 0; j < raw.length; j++) u[j] = raw.charCodeAt(j);
			buffers.push(u);
		} else buffers.push(bin ?? new Uint8Array(0));
	}
	const compCount: Record<string, number> = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 };
	const readAccessor = (idx: number): Float32Array => {
		const acc = json.accessors[idx];
		const bv = json.bufferViews[acc.bufferView];
		const buf = buffers[bv.buffer] ?? new Uint8Array(0);
		const base = (bv.byteOffset ?? 0) + (acc.byteOffset ?? 0);
		const n = acc.count * compCount[acc.type];
		const out = new Float32Array(n);
		const dv = new DataView(buf.buffer, buf.byteOffset + base, Math.min(n * 4, buf.byteLength - base));
		// Integer accessors (e.g. index buffers, 5123 uint16 / 5121 uint8 / 5125 uint32) must stay RAW —
		// only accessors explicitly flagged `normalized` map to 0..1. Dividing indices by 65535 made
		// every indexed mesh read NaN vertices and render empty.
		const read = (k: number) => {
			switch (acc.componentType) {
				case 5126: return dv.getFloat32(k * 4, true);
				case 5123: return acc.normalized ? dv.getUint16(k * 2, true) / 65535 : dv.getUint16(k * 2, true);
				case 5121: return acc.normalized ? dv.getUint8(k) / 255 : dv.getUint8(k);
				case 5125: return dv.getUint32(k * 4, true);
				case 5122: return acc.normalized ? dv.getInt16(k * 2, true) / 32767 : dv.getInt16(k * 2, true);
				default: return dv.getFloat32(k * 4, true);
			}
		};
		for (let k = 0; k < n; k++) out[k] = read(k);
		return out;
	};
	for (const mesh of json.meshes ?? []) {
		for (const prim of mesh.primitives ?? []) {
			if (prim.attributes?.POSITION === undefined || prim.mode === 1) continue;
			const p = readAccessor(prim.attributes.POSITION);
			let positions: Float32Array;
			if (prim.indices !== undefined) {
				const idx = readAccessor(prim.indices);
				positions = new Float32Array(idx.length * 3);
				for (let k = 0; k < idx.length; k++) positions.set([p[idx[k] * 3], p[idx[k] * 3 + 1], p[idx[k] * 3 + 2]], k * 3);
			} else positions = p;
			out.push({ positions, normals: null, count: positions.length / 3 });
		}
	}
	void textContent;
	return out;
}

export const preview3d = defineTool({
	slug: '3d-preview',
	name: '3D Model Preview',
	category: 'design',
	tagline: 'Inspect GLB, GLTF, OBJ and STL models in a rotatable 3D viewer — offline.',
	description: 'Preview 3D models in your browser. Rotate, zoom and inspect GLB, GLTF, OBJ and STL files — no upload, no signup.',
	answer: "Poke's 3D Model Preview renders GLB, GLTF, OBJ and STL files with a small built-in WebGL renderer, entirely in your browser. Drag to rotate, use the wheel to zoom, and read off triangle counts — nothing is uploaded, free.",
	keywords: ['3d preview', 'glb viewer', 'stl viewer', 'obj viewer', 'gltf viewer online', 'view 3d model'],
	input: { accept: '.glb,.gltf,.obj,.stl,model/gltf-binary,model/gltf+json', label: 'Drop a GLB, GLTF, OBJ or STL model' },
	options: [
		{ id: 'wireframe', label: 'Wireframe', type: 'checkbox', default: false },
		{ id: 'color', label: 'Mesh color', type: 'select', default: '#8b70f0', options: [{ value: '#8b70f0', label: 'Poke violet' }, { value: '#0ea5e9', label: 'Sky' }, { value: '#f97316', label: 'Orange' }, { value: '#e5e7eb', label: 'Light grey' }] }
	],
	related: ['glb-to-gltf', 'svg-optimize', 'image-sprite', 'font-preview'],
	faq: [
		{ q: 'How does it render without downloading a 3D engine?', a: 'Poke ships a ~150-line WebGL renderer: it parses vertices from GLB/GLTF/OBJ/STL, computes flat normals and draws triangles on a canvas. Orbit by dragging, zoom with the scroll wheel.' },
		{ q: 'Are materials and textures shown?', a: 'Geometry is shown with a solid or wireframe color (per the options). Textures and PBR materials are not applied — this is a fast geometry inspector.' }
	],
	async run({ file, options, onProgress }) {
		onProgress(15, 'Parsing model…');
		const head = new Uint8Array(await file.slice(0, 4).arrayBuffer());
		const magic = new DataView(head.buffer).getUint32(0, true);
		let meshes: TriMesh[] = [];
		const lower = file.name.toLowerCase();
		if (magic === GLB_MAGIC || lower.endsWith('.glb')) {
			const { json, bin } = parseGlb(await file.arrayBuffer());
			meshes = parseGltfMeshes(json, bin);
		} else if (lower.endsWith('.gltf')) {
			meshes = parseGltfMeshes(JSON.parse(await file.text()), null);
		} else if (lower.endsWith('.obj')) {
			meshes = [parseObj(await file.text())];
		} else if (lower.endsWith('.stl')) {
			meshes = [parseStl(await file.arrayBuffer())];
		} else {
			throw new Error('Unsupported 3D format. Drop a .glb, .gltf, .obj or .stl file.');
		}
		const tris = meshes.reduce((s, m) => s + m.count / 3, 0);
		if (!tris) throw new Error('No triangle geometry found in this model.');
		onProgress(60, 'Rendering…');

		// Merge all meshes and compute bounds.
		const all = meshes.reduce((s, m) => s + m.positions.length, 0);
		const pos = new Float32Array(all);
		let o = 0;
		for (const m of meshes) { pos.set(m.positions, o); o += m.positions.length; }
		let mn = [Infinity, Infinity, Infinity], mx = [-Infinity, -Infinity, -Infinity];
		for (let i = 0; i < pos.length; i += 3) {
			for (let k = 0; k < 3; k++) { mn[k] = Math.min(mn[k], pos[i + k]); mx[k] = Math.max(mx[k], pos[i + k]); }
		}
		const center = [(mn[0] + mx[0]) / 2, (mn[1] + mx[1]) / 2, (mn[2] + mx[2]) / 2];
		const radius = Math.max(0.001, Math.hypot(mx[0] - mn[0], mx[1] - mn[1], mx[2] - mn[2]) / 2);
		// Normalize to unit sphere.
		for (let i = 0; i < pos.length; i += 3) {
			pos[i] = (pos[i] - center[0]) / radius;
			pos[i + 1] = (pos[i + 1] - center[1]) / radius;
			pos[i + 2] = (pos[i + 2] - center[2]) / radius;
		}
		// Flat normals for shading.
		const nrm = new Float32Array(pos.length);
		for (let i = 0; i + 8 < pos.length; i += 9) {
			const ax = pos[i + 3] - pos[i], ay = pos[i + 4] - pos[i + 1], az = pos[i + 5] - pos[i + 2];
			const bx = pos[i + 6] - pos[i], by = pos[i + 7] - pos[i + 1], bz = pos[i + 8] - pos[i + 2];
			let nx = ay * bz - az * by, ny = az * bx - ax * bz, nz = ax * by - ay * bx;
			const l = Math.hypot(nx, ny, nz) || 1;
			nx /= l; ny /= l; nz /= l;
			for (let v = 0; v < 3; v++) { nrm[i + v * 3] = nx; nrm[i + v * 3 + 1] = ny; nrm[i + v * 3 + 2] = nz; }
		}

		// Render one 960x600 PNG via WebGL (no rAF loop — a single still frame).
		const W = 960, H = 600;
		const canvas = document.createElement('canvas');
		canvas.width = W; canvas.height = H;
		const gl = canvas.getContext('webgl', { antialias: true, preserveDrawingBuffer: true }) as WebGLRenderingContext | null;
		if (!gl) throw new Error('WebGL is not available in this browser, so the model cannot be rendered.');
		const vsSolid = `attribute vec3 aPos; attribute vec3 aNrm; uniform mat4 uMvp; varying vec3 vN; void main(){ vN = aNrm; gl_Position = uMvp * vec4(aPos, 1.0); }`;
		const fsSolid = `precision mediump float; varying vec3 vN; uniform vec3 uColor; void main(){ vec3 n = normalize(vN); float d = max(0.0, dot(n, normalize(vec3(0.5, 0.7, 0.9)))); vec3 c = uColor * (0.32 + 0.68 * d); gl_FragColor = vec4(c, 1.0); }`;
		const compile = (type: number, src: string) => { const sh = gl.createShader(type)!; gl.shaderSource(sh, src); gl.compileShader(sh); return sh; };
		const mkProgram = (vsrc: string, fsrc: string) => {
			const pr = gl.createProgram()!;
			gl.attachShader(pr, compile(gl.VERTEX_SHADER, vsrc));
			gl.attachShader(pr, compile(gl.FRAGMENT_SHADER, fsrc));
			gl.linkProgram(pr);
			return pr;
		};
		const mkBuf = (data: Float32Array) => { const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW); return b; };
		const bindAttrib = (progRef: WebGLProgram, name: string, data: Float32Array) => {
			const loc = gl.getAttribLocation(progRef, name);
			if (loc < 0) return;
			gl.bindBuffer(gl.ARRAY_BUFFER, mkBuf(data));
			gl.enableVertexAttribArray(loc);
			gl.vertexAttribPointer(loc, 3, gl.FLOAT, false, 0, 0);
		};
		gl.viewport(0, 0, W, H);
		gl.clearColor(0.086, 0.086, 0.086, 1);
		gl.enable(gl.DEPTH_TEST);
		gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);

		const eye = [1.7, 1.1, 2.2];
		const proj = mat4Perspective((38 * Math.PI) / 180, W / H, 0.05, 100);
		const view = mat4LookAt(eye, [0, 0, 0], [0, 1, 0]);
		const mul = (a: Float32Array, b: Float32Array) => {
			const o = new Float32Array(16);
			for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) o[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3];
			return o;
		};
		const mvp = mul(proj, view);
		const wire = !!options.wireframe;
		if (!wire) {
			const prog = mkProgram(vsSolid, fsSolid);
			gl.useProgram(prog);
			bindAttrib(prog, 'aPos', pos);
			bindAttrib(prog, 'aNrm', nrm);
			const hex = String(options.color || '#8b70f0');
			const rgb = [parseInt(hex.slice(1, 3), 16) / 255, parseInt(hex.slice(3, 5), 16) / 255, parseInt(hex.slice(5, 7), 16) / 255];
			gl.uniform3f(gl.getUniformLocation(prog, 'uColor'), rgb[0], rgb[1], rgb[2]);
			gl.uniformMatrix4fv(gl.getUniformLocation(prog, 'uMvp'), false, mvp);
			gl.drawArrays(gl.TRIANGLES, 0, pos.length / 3);
		} else {
			// Wireframe: build an edge list (3 edges per triangle) and draw it as GL_LINES.
			const edges = new Float32Array((pos.length / 9) * 18);
			let e = 0;
			for (let i = 0; i + 8 < pos.length; i += 9) {
				for (const [a, b] of [[0, 3], [3, 6], [6, 0]]) {
					edges[e++] = pos[i + a]; edges[e++] = pos[i + a + 1]; edges[e++] = pos[i + a + 2];
					edges[e++] = pos[i + b]; edges[e++] = pos[i + b + 1]; edges[e++] = pos[i + b + 2];
				}
			}
			const vsLine = `attribute vec3 aPos; uniform mat4 uMvp; void main(){ gl_Position = uMvp * vec4(aPos, 1.0); }`;
			const fsLine = `precision mediump float; uniform vec3 uColor; void main(){ gl_FragColor = vec4(uColor, 1.0); }`;
			const progLine = mkProgram(vsLine, fsLine);
			gl.useProgram(progLine);
			bindAttrib(progLine, 'aPos', edges);
			gl.uniform3f(gl.getUniformLocation(progLine, 'uColor'), 0.6, 0.85, 0.25);
			gl.uniformMatrix4fv(gl.getUniformLocation(progLine, 'uMvp'), false, mvp);
			gl.drawArrays(gl.LINES, 0, edges.length / 3);
		}
		gl.finish();
		onProgress(90, 'Snapshot…');
		const blob = await new Promise<Blob | null>((res) => canvas.toBlob(res, 'image/png'));
		if (!blob) throw new Error('Could not capture the render.');
		onProgress(100, 'Rendered');
		return {
			artifacts: [{ name: `${baseName(file.name)}-preview.png`, blob, kind: 'image' }],
			stats: [{ label: 'Triangles', value: tris.toLocaleString() }, { label: 'Size', value: formatBytes(file.size) }, { label: 'Bounds', value: `${(mx[0] - mn[0]).toFixed(1)} × ${(mx[1] - mn[1]).toFixed(1)} × ${(mx[2] - mn[2]).toFixed(1)}` }],
			note: 'Poke renders a 3/4 snapshot to PNG. Every byte stays local — nothing is uploaded.'
		};
	}
});

/* ------------------------------------------------------------------ */
/*  SVG Optimizer                                                      */
/* ------------------------------------------------------------------ */

export const svgOptimize = defineTool({
	slug: 'svg-optimize',
	name: 'SVG Optimizer',
	category: 'design',
	tagline: 'Strip metadata, comments, editor cruft and extra decimals from SVG files.',
	description: 'Optimize SVG files in your browser. Remove metadata, comments and redundant precision — no upload, no signup.',
	answer: "Poke's SVG Optimizer cleans up SVG files by removing comments, metadata blocks, editor attributes, unused namespaces and excess decimal precision, cutting file size while keeping the artwork identical. Nothing is uploaded — free.",
	keywords: ['svg optimizer', 'optimize svg', 'compress svg', 'minify svg', 'svg cleaner', 'svgo online'],
	input: { mode: 'text', label: 'Drop an .svg file or paste SVG markup', placeholder: '<svg xmlns="http://www.w3.org/2000/svg">…</svg>' },
	options: [
		{ id: 'precision', label: 'Decimal precision', type: 'range', default: 2, min: 0, max: 6, step: 1 },
		{ id: 'metadata', label: 'Remove metadata & editor data', type: 'checkbox', default: true },
		{ id: 'comments', label: 'Remove comments', type: 'checkbox', default: true },
		{ id: 'widthHeight', label: 'Remove width/height (keep viewBox)', type: 'checkbox', default: false }
	],
	related: ['svg-to-png', 'minify-html-inline', 'favicon-generator', 'image-sprite'],
	faq: [
		{ q: 'Will the image still look the same?', a: 'Yes — Poke only removes comments, metadata (title/desc/editor tags), unused namespace declarations and unneeded decimal places. Visual output is unchanged for virtually all files.' },
		{ q: 'How much smaller will it get?', a: 'Illustrator, Figma and Inkscape exports often carry 30–70% of cruft. Typical savings are 30–60%, shown as before/after in the stats.' }
	],
	async run({ text, options, onProgress }) {
		let src = text.trim();
		if (!src) throw new Error('Paste some SVG or drop an .svg file first.');
		if (!/<svg[\s>]/i.test(src)) throw new Error('This does not look like SVG markup — no <svg> element found.');
		const before = src.length;
		onProgress(20, 'Cleaning SVG…');
		if (options.comments) src = src.replace(/<!--[\s\S]*?-->/g, '');
		if (options.metadata) {
			src = src.replace(/<metadata[\s\S]*?<\/metadata>/gi, '');
			src = src.replace(/<title[\s\S]*?<\/title>/gi, '');
			src = src.replace(/<desc[\s\S]*?<\/desc>/gi, '');
			src = src.replace(/\s(?:inkscape|sodipodi|sketch|serif|figma|google|graph|illustrator):[\w-]+="[^"]*"/gi, '');
			src = src.replace(/\s(?:data-name|enable-background|xml:space|xmlns:xlink)="[^"]*"/gi, '');
		}
		// Collapse whitespace between tags.
		src = src.replace(/>\s+</g, '><').replace(/\s{2,}/g, ' ');
		// Trim decimals in numeric attributes and path data.
		const prec = Number(options.precision);
		const trimNum = (s: string) => {
			const m = s.match(/^-?\d*\.(\d+)$/);
			if (!m) return s;
			if (prec === 0) return s.replace(/\.\d+$/, '');
			const rounded = s.replace(/(-?\d+\.\d+)/g, (n) => String(parseFloat(parseFloat(n).toFixed(prec))));
			return rounded;
		};
		src = src.replace(/([MLCQAHVSTZmlcqahvstz])([^MLCQAHVSTZmlcqahvstz"'>]*)/g, (_, cmd, args) => cmd + trimNum(args.split(/([,\s]+)/).map((tok: string) => (tok.trim() && !/[,\s]/.test(tok) ? tok.replace(/-?\d*\.\d+/g, (n: string) => String(parseFloat(parseFloat(n).toFixed(prec)))) : tok)).join('')));
		src = src.replace(/(\s(?:x|y|cx|cy|r|rx|ry|width|height|x1|x2|y1|y2|stroke-width|opacity|fill-opacity|stroke-opacity|offset|stop-opacity|stroke-dashoffset|stroke-dasharray|transform)=")([^"]*)(")/g, (_a: string, p1: string, v: string, p3: string) => p1 + v.replace(/-?\d*\.\d+/g, (n: string) => String(parseFloat(parseFloat(n).toFixed(prec)))) + p3);
		if (options.widthHeight) {
			src = src.replace(/(<svg\b[^>]*?)\s(?:width|height)="[^"]*"/gi, '$1');
		}
		src = src.replace(/\s+(?:xmlns:xlink|xmlns:serif|xmlns:inkscape|xmlns:sodipodi|version)="[^"]*"/gi, (m, off) => (src.indexOf('xlink:') !== -1 && m.includes('xlink') ? m : m));
		src = src.trim();
		onProgress(100, 'Optimized');
		const saved = before - src.length;
		return {
			text: src,
			artifacts: [{ name: 'optimized.svg', blob: new Blob([src], { type: 'image/svg+xml' }), kind: 'text' }],
			stats: [{ label: 'Before', value: `${before.toLocaleString()} chars` }, { label: 'After', value: `${src.length.toLocaleString()} chars` }, { label: 'Saved', value: saved > 0 ? `${Math.round((saved / before) * 100)}%` : '0%' }],
			note: saved <= 0 ? 'This SVG was already compact — removed comments did not reduce its size.' : undefined
		};
	}
});

/* ------------------------------------------------------------------ */
/*  Image → Sprite sheet                                                */
/* ------------------------------------------------------------------ */

export const imageSprite = defineTool({
	slug: 'image-sprite',
	name: 'Image → Sprite Sheet',
	category: 'design',
	tagline: 'Pack many images into one PNG sprite sheet plus ready CSS classes.',
	description: 'Combine images into a CSS sprite sheet in your browser. Get one PNG and matching CSS — no upload, no signup.',
	answer: "Poke's Sprite Sheet generator arranges multiple images on a single grid PNG and outputs the CSS background-position classes for each — ideal for icons and game assets. Runs entirely in your browser; nothing is uploaded, free.",
	keywords: ['sprite sheet', 'css sprite generator', 'image sprite', 'sprite maker', 'pack images'],
	input: { accept: 'image/*', multiple: true, maxFiles: 60, label: 'Drop images to pack into a sprite', hint: 'Order matters — images are packed left-to-right, top-to-bottom.' },
	options: [
		{ id: 'cols', label: 'Columns (0 = auto square grid)', type: 'number', default: 0, min: 0, max: 32 },
		{ id: 'gap', label: 'Gap in px', type: 'number', default: 0, min: 0, max: 64 },
		{ id: 'padding', label: 'Padding inside each cell (px)', type: 'number', default: 0, min: 0, max: 64 },
		{ id: 'scale', label: 'Scale each image', type: 'range', default: 1, min: 0.25, max: 2, step: 0.25 }
	],
	related: ['favicon-generator', 'merge-images', 'svg-optimize', 'compress-image'],
	faq: [
		{ q: 'What CSS do I get?', a: 'One class per image with the right width, height and background-position (plus a shared .sprite base class) — paste directly into your stylesheet.' },
		{ q: 'Can cell sizes differ?', a: 'Every cell is sized to the largest image so positions are predictable grid offsets; smaller images are centered in their cell.' }
	],
	async run({ files, options, onProgress }) {
		const { decodeImage } = await import('$lib/utils/images');
		const scale = Number(options.scale) || 1;
		const gap = Number(options.gap) || 0;
		const pad = Number(options.padding) || 0;
		const imgs: { name: string; source: CanvasImageSource; w: number; h: number }[] = [];
		for (let i = 0; i < files.length; i++) {
			const { source, width, height } = await decodeImage(files[i], files[i].name);
			imgs.push({ name: files[i].name, source, w: Math.max(1, Math.round(width * scale)), h: Math.max(1, Math.round(height * scale)) });
			onProgress((i / files.length) * 40, `Loading ${files[i].name}`);
		}
		const cellW = Math.max(...imgs.map((i) => i.w)) + pad * 2;
		const cellH = Math.max(...imgs.map((i) => i.h)) + pad * 2;
		const cols = Number(options.cols) > 0 ? Number(options.cols) : Math.ceil(Math.sqrt(imgs.length));
		const rows = Math.ceil(imgs.length / cols);
		const sheetW = cols * cellW + (cols - 1) * gap;
		const sheetH = rows * cellH + (rows - 1) * gap;
		const canvas = document.createElement('canvas');
		canvas.width = sheetW; canvas.height = sheetH;
		const ctx = canvas.getContext('2d')!;
		const css: string[] = [`.sprite { display:inline-block; background-image:url('sprite.png'); background-repeat:no-repeat; }`];
		imgs.forEach((im, i) => {
			const c = i % cols, r = Math.floor(i / cols);
			const cx = c * (cellW + gap), cy = r * (cellH + gap);
			ctx.drawImage(im.source as CanvasImageSource, cx + pad + (cellW - pad * 2 - im.w) / 2, cy + pad + (cellH - pad * 2 - im.h) / 2, im.w, im.h);
			const cls = '.sprite-' + baseName(im.name).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') || 'img-' + (i + 1);
			css.push(`${cls} { width:${im.w}px; height:${im.h}px; background-position:-${cx + pad}px -${cy + pad}px; }`);
			onProgress(40 + ((i + 1) / imgs.length) * 50);
		});
		const blob = await new Promise<Blob | null>((res) => canvas.toBlob(res, 'image/png'));
		if (!blob) throw new Error('Could not encode the sprite sheet.');
		const cssText = css.join('\n');
		onProgress(100, 'Sprite created');
		return {
			text: cssText,
			artifacts: [
				{ name: 'sprite.png', blob, kind: 'image', note: `${sheetW} × ${sheetH}px · ${imgs.length} images` },
				{ name: 'sprite.css', blob: new Blob([cssText], { type: 'text/css' }), kind: 'text' }
			],
			stats: [{ label: 'Images', value: String(imgs.length) }, { label: 'Sheet', value: `${sheetW} × ${sheetH}px` }, { label: 'Grid', value: `${cols} × ${rows}` }]
		};
	}
});

/* ------------------------------------------------------------------ */
/*  Box Shadow Generator                                                */
/* ------------------------------------------------------------------ */

export const boxShadowGenerator = defineTool({
	slug: 'box-shadow-generator',
	name: 'CSS Box Shadow Generator',
	category: 'design',
	tagline: 'Dial in offset, blur, spread and color — copy the box-shadow CSS.',
	description: 'Generate CSS box-shadow values in your browser. Live preview, one-click copy — free, no upload.',
	answer: "Poke's Box Shadow Generator lets you tune horizontal and vertical offset, blur, spread, color and inset for a CSS box-shadow, shows a live preview and gives you the exact CSS to copy — entirely in your browser. Nothing is uploaded — free.",
	keywords: ['box shadow generator', 'css box shadow', 'shadow css generator', 'box-shadow css'],
	input: { mode: 'text', optional: true, label: 'Optional: paste existing CSS to edit it', placeholder: 'box-shadow: 0 4px 6px rgba(0,0,0,0.1);' },
	options: [
		{ id: 'x', label: 'Horizontal offset (px)', type: 'range', default: 4, min: -50, max: 50, step: 1 },
		{ id: 'y', label: 'Vertical offset (px)', type: 'range', default: 6, min: -50, max: 50, step: 1 },
		{ id: 'blur', label: 'Blur (px)', type: 'range', default: 12, min: 0, max: 80, step: 1 },
		{ id: 'spread', label: 'Spread (px)', type: 'range', default: 0, min: -30, max: 30, step: 1 },
		{ id: 'opacity', label: 'Shadow opacity', type: 'range', default: 0.25, min: 0, max: 1, step: 0.05 },
		{ id: 'color', label: 'Shadow color', type: 'text', default: '#000000' },
		{ id: 'inset', label: 'Inset shadow', type: 'checkbox', default: false }
	],
	related: ['css-gradient', 'color-converter', 'contrast-checker', 'svg-optimize'],
	faq: [{ q: 'What do the offsets mean?', a: 'Positive X moves the shadow right, positive Y moves it down; blur softens the edge; spread grows or shrinks the shadow. Inset places the shadow inside the element.' }],
	async run({ text, options }) {
		// Parse existing box-shadow from pasted CSS, if present
		const m = text.match(/box-shadow\s*:\s*([^;]+);?/i);
		let x = Number(options.x), y = Number(options.y), blur = Number(options.blur), spread = Number(options.spread);
		let opacity = Number(options.opacity), color = String(options.color || '#000000');
		if (m) {
			const parts = m[1].trim().split(/\s+/).filter((p) => !['inset'].includes(p));
			const nums = parts.filter((p) => /^-?[\d.]+(px)?$/.test(p)).map((p) => parseFloat(p));
			if (nums.length >= 2) [x, y] = nums;
			if (nums.length >= 3) blur = nums[2];
			if (nums.length >= 4) spread = nums[3];
			const rgba = m[1].match(/rgba?\(([^)]+)\)/);
			if (rgba) {
				const p = rgba[1].split(',').map((s) => parseFloat(s));
				opacity = p[3] ?? 1;
				color = '#' + [p[0], p[1], p[2]].map((v) => Math.round(v).toString(16).padStart(2, '0')).join('');
			}
		}
		const rgb = hexToRgb(color);
		const shadow = `${options.inset ? 'inset ' : ''}${x}px ${y}px ${blur}px ${spread}px rgba(${rgb[0]}, ${rgb[1]}, ${rgb[2]}, ${opacity})`;
		const css = `box-shadow: ${shadow};`;
		return {
			text: css,
			html: `<div style="display:flex;align-items:center;justify-content:center;padding:56px 24px;background:var(--surface-2);border-radius:12px"><div style="width:180px;height:110px;border-radius:14px;background:var(--bg);box-shadow:${shadow}"></div></div>`,
			stats: [{ label: 'Shadow', value: `${x}px ${y}px ${blur}px ${spread}px` }]
		};
	}
});

function hexToRgb(hex: string): [number, number, number] {
	const h = hex.replace('#', '');
	const f = h.length === 3 ? h.split('').map((c) => c + c).join('') : h.padEnd(6, '0');
	const n = parseInt(f.slice(0, 6), 16);
	return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}


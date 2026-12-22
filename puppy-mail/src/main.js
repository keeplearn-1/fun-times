import * as THREE from 'three';
import * as G from './glsl.js';
import * as snd from './sound.js';
import { makeDog, poseDog } from './dog.js';
import { clamp, ss, lerp, rng, hz, srgb } from './u.js';
const $ = (i) => document.getElementById(i);
const HD = window.__H;
const V3 = (x, y, z) => new THREE.Vector3(x, y, z);

async function unpack() {
  const b = atob(window.__B); window.__B = ''; const u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i);
  const buf = await new Response(new Blob([u]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
  const T = { i2: Int16Array, i1: Int8Array, u1: Uint8Array, u4: Uint32Array }, o = {};
  for (const k of ['pos', 'nor', 'col', 'bk', 'g', 'idx', 'gl']) { const [off, n, t] = HD[k]; o[k] = new T[t](buf, off, n); } return o;
}
/* ---------- 笔触贴图 ---------- r 笔触 g 细颗粒 b 云状 a 木纹 */
function brush() {
  const N = 512, R = new Float32Array(N * N).fill(0.5), B = new Float32Array(N * N), W = new Float32Array(N * N), r = rng(11), out = new Uint8Array(N * N * 4);
  for (let k = 0; k < 5200; k++) {
    const s = k < 1200 ? 1.9 : k < 3200 ? 1.1 : 0.6, L = (18 + 34 * r()) * s, w = (4 + 6 * r()) * s, a = r() * 6.283, cx = r() * N, cy = r() * N, v = 0.5 + (r() - 0.5) * (k < 1200 ? 0.62 : 0.85), al = 0.34 + 0.35 * r(), c = Math.cos(a), q = Math.sin(a), bend = (r() - 0.5) * 0.02, br = Array.from({ length: 12 }, () => 0.45 + 0.75 * r()), m = Math.ceil(L + w);
    for (let y = -m; y <= m; y++) for (let x = -m; x <= m; x++) { const u = (x * c + y * q), vv = (-x * q + y * c) + bend * u * u; if (Math.abs(u) > L || Math.abs(vv) > w) continue; const t = u / L, e = clamp((1 - Math.abs(t)) * 5, 0, 1) * clamp((1 - Math.abs(vv / w)) * 3, 0, 1) * br[Math.floor((vv / w * 0.5 + 0.5) * 11.99)] * al; const i = (((cy + y) | 0) % N + N) % N * N + (((cx + x) | 0) % N + N) % N; R[i] += (v - R[i]) * Math.min(e, 1); }
  }
  const lat = (p, seed) => { const g = new Float32Array(p * p), q = rng(seed); for (let i = 0; i < p * p; i++) g[i] = q(); return (x, y) => { let i = Math.floor(x), j = Math.floor(y), f = x - i, h = y - j; f = f * f * (3 - 2 * f); h = h * h * (3 - 2 * h); const a = (i, j) => g[((j % p) + p) % p * p + ((i % p) + p) % p]; return lerp(lerp(a(i, j), a(i + 1, j), f), lerp(a(i, j + 1), a(i + 1, j + 1), f), h); }; };
  const oc = [4, 8, 16, 32, 64].map((p, i) => [p, lat(p, 30 + i)]), fi = lat(128, 50), ff = lat(256, 51), lines = lat(64, 60), l2 = lat(128, 61), wrp = lat(4, 62);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const i = y * N + x, u = x / N, v = y / N; let s = 0, a = 0.5; for (const [p, f] of oc) { s += a * f(u * p, v * p); a *= 0.5; } B[i] = s / 0.97;
    const wu = u + 0.045 * (wrp(u * 4, v * 4) - 0.5); W[i] = clamp(0.62 * lines(wu * 64, v * 4 * 1) + 0.38 * l2(wu * 128, v * 8), 0, 1);
    out[i * 4] = clamp((R[i] - 0.5) * 1.35 + 0.5, 0, 1) * 255; out[i * 4 + 1] = (0.55 * fi(u * 128, v * 128) + 0.45 * ff(u * 256, v * 256)) * 255; out[i * 4 + 2] = clamp((B[i] - 0.5) * 1.7 + 0.5, 0, 1) * 255; out[i * 4 + 3] = clamp((W[i] - 0.5) * 1.6 + 0.5, 0, 1) * 255;
  }
  const t = new THREE.DataTexture(out, N, N); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = 8; t.needsUpdate = true; return t;
}

let R, U, cam, D, W = 1, H = 1, pr = 1, Q = 2, rt, rtHalf, rtDof, rtRef, blooms = [], S0, S1, lc0, lc1, playing = false;
const main = new THREE.Scene(), sha = new THREE.Scene(), shaDog = new THREE.Scene(), refl = new THREE.Scene(), post = new THREE.Scene(), pcam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
const grassP = [], strands = [], P = {};
const M = (vs, fs, o = {}, u = {}) => new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, uniforms: { ...U, ...u }, vertexShader: G.COMMON + vs, fragmentShader: G.COMMON + (fs.includes('lit(') || fs.includes('fog(') ? G.LIGHT : '') + fs, side: THREE.DoubleSide, ...o });
const mesh = (sc, g, m, ord = 0) => { const o = new THREE.Mesh(g, m); o.frustumCulled = false; o.renderOrder = ord; o.matrixAutoUpdate = false; sc.add(o); return o; };
const ribbon = (n) => { const p = [], ix = []; for (let i = 0; i < n; i++) p.push(-1, i / n, 0, 1, i / n, 0); p.push(0, 1, 0); for (let i = 0; i < n - 1; i++) ix.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2); ix.push(n * 2 - 2, n * 2 - 1, n * 2); return { p: new THREE.Float32BufferAttribute(p, 3), ix }; };
const inst = (n, attrs) => { const r = ribbon(n), g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', r.p); g.setIndex(r.ix); for (const k in attrs) g.setAttribute(k, attrs[k]); return g; };
const IA = (a, n, norm = false) => new THREE.InstancedBufferAttribute(a, n, norm);

/* ---------- 走路的边界 ---------- */
const col = [], pond = HD.pond, dx = -0.30;
const PX = (y) => dx + 0.95 * Math.sin((-1.4 - y) * 0.74) * clamp((-1.4 - y) / 2.2, 0, 1);
const pondK = (x, y) => { const a = Math.atan2((y - pond[1]) / pond[3], (x - pond[0]) / pond[2]); return Math.hypot((x - pond[0]) / pond[2], (y - pond[1]) / pond[3]) / (1 + 0.10 * Math.sin(a * 3 + 1) + 0.06 * Math.sin(a * 5)); };
const pathD = (x, y) => { let d = 9; for (const p of HD.path) d = Math.min(d, Math.hypot(x - p[0], (y - p[1]) * 1.1)); return d; };
function setupCol() {
  for (const r of HD.rocks) if (r[2] > 0.16) col.push([r[0], r[1], r[2] * 1.1 + 0.14]);
  for (const t of HD.trees) col.push([t[0], t[1], 0.62]);
  for (const [x, y] of [[-7.0, -0.86], [-5.1, 0.86], [-3.3, 0.92]]) col.push([PX(x) + y, x, 0.2]);
  for (const m of HD.mus) col.push([m[0], m[1], m[2] + 0.1]);
  col.push([-3.35, -4.6, 0.55], [-3.05, -5.1, 0.42], [-3.65, -4.1, 0.42], [1.42, -0.92, 0.42], [1.4, 0.9, 0.7], [1.35, -1.28, 0.42], [-1.55, -1.25, 0.35], [-4.55, -1.5, 0.45]);
}
function slide(p) {
  for (let k = 0; k < 3; k++) {
    for (const [x, y, r] of col) { const a = p.x - x, b = p.y - y, d = Math.hypot(a, b); if (d < r && d > 1e-4) { p.x = x + a / d * r; p.y = y + b / d * r; } }
    const hx = 1.36, hy = 1.62; if (Math.abs(p.x) < hx && p.y > -hy && p.y < 1.5) { const a = hx - Math.abs(p.x), b = p.y + hy; if (b < a) p.y = -hy; else p.x = Math.sign(p.x) * hx; }
    const kk = pondK(p.x, p.y); if (kk < 1.24) { const a = p.x - pond[0], b = p.y - pond[1], s = 1.24 / Math.max(kk, 0.05); p.x = pond[0] + a * s; p.y = pond[1] + b * s; }
    p.x = clamp(p.x, -5.6, 5.6); p.y = clamp(p.y, -8.9, 0.6);
  }
}

/* ---------- 植物 ---------- */
function plants() {
  const r = rng(5), A = [], nn = (s = 1) => (r() + r() + r() - 1.5) * s;
  const buckets = [];
  const put = (o, a, b, c, w, amp, ty, col, rnd) => { o.A.push(a[0], a[1], a[2], w); o.B.push(b[0], b[1], b[2], ty); o.C.push(c[0], c[1], c[2], amp); o.K.push(col[0], col[1], col[2], rnd * 255); };
  const bk = (name, segs, shadow, ref, far) => { const o = { A: [], B: [], C: [], K: [], segs, shadow, ref, far, name }; buckets.push(o); return o; };
  const mixc = (a, b, t) => a.map((v, i) => lerp(v, b[i], clamp(t, 0, 1)));
  const pine = (o, X, Y, Hh, Wd, n, tone, fat) => {
    const list = []; for (let i = 0; i < n; i++) {
      let v = Math.pow(r(), 1.35); const tier = Math.floor(v * 9) / 9, inn = v * 9 - Math.floor(v * 9); v = tier + inn * 0.6 / 9; const q = r() * 6.2832, L = Wd * Math.pow(1 - v, 0.85) * (1.12 - 0.62 * inn) * (0.72 + 0.36 * r()) + 0.04, z0 = hz(X, Y) + Hh * (0.13 + 0.85 * v), dr = (0.36 + 0.22 * inn) * L, s0 = r() * 0.45, tw = (r() - 0.5) * 0.44, zo = (r() - 0.5) * 0.06 * Hh * 0.4;
      const pt = (t) => { const T = s0 + (1 - s0) * t, a = q + tw * t; return [X + Math.cos(a) * L * T, Y + Math.sin(a) * L * T, z0 - dr * Math.pow(T, 1.5) + 0.10 * L * Math.pow(T, 5) + zo]; };
      const a = pt(0), m = pt(0.5), c = pt(1), b = m.map((v, i) => 2 * v - 0.5 * (a[i] + c[i])); let k = mixc([31, 84, 80], [92, 154, 104], Math.pow(r(), 1.6) + 0.12 * v); k = mixc(k, [70, 96, 150], tone);
      list.push([a, b, c, 0.021 * fat * Hh / 3.4 * (0.8 + 0.5 * r()), 0.05 + 0.05 * v, 0, k, r()]);
    } for (const l of list) put(o, ...l);
  };
  const near = bk('pine', 4, true, true), far = bk('pinefar', 3, false, true);
  HD.trees.forEach(([X, Y, Hh, Wd], i) => pine(near, X, Y, Hh, Wd, i < 2 ? 9500 : 6200, 0.02, i < 2 ? 1.0 : 1.3));
  const fx = [[-1.3, 5.2, 4.8], [1.9, 5.0, 5.2], [5.6, 4.5, 5.6], [-6.2, 4.4, 5.8], [-3.4, 6.8, 6], [3.6, 7.6, 6.2], [0.2, 8.4, 5.8], [8.2, 3.2, 5.4], [-8.9, 2.4, 5.6], [-9.8, -2.2, 5.6], [-9.6, -5.6, 5.4], [-9.4, -8.8, 5.2], [10.0, -1.6, 5.6], [9.9, -5.0, 5.2], [9.4, -8.6, 5.4], [7.6, 7.5, 6.6], [-7.6, 8.0, 6.6], [-5.2, 11, 6.6], [5.4, 11.5, 7], [1.6, 12.5, 6.4], [-1.9, 13, 6.8], [10.8, 7, 6.6], [-11.5, 6.4, 6.8], [-12, 0.6, 6.2], [12.2, 2.6, 6.2], [-12.4, -5, 6], [12.4, -6, 6], [-10.5, 3.8, 6], [-13, -8, 6.4], [-14, -2.4, 6.6], [13.5, -9, 6.4], [14, -1.8, 6.8], [-6.4, 6.2, 6.2], [6.6, 5.6, 6], [-15, 3, 7], [15, 4, 7], [12.5, 10, 7.2], [-12.5, 10.5, 7.2]];
  for (const [x, y, h] of fx) pine(far, x + nn(0.5), y, h * (0.92 + 0.16 * r()), h * 0.29, 1900, clamp((Math.hypot(x, y) - 5) * 0.035, 0, 0.4), 2.1);
  const leaf = bk('leaf', 3, true, true), bush = (X, Y, Rr, n, c0, c1, z = 0, sq = 0.85) => { for (let i = 0; i < n; i++) { let a = nn(), b = nn(), c = nn(); let l = Math.hypot(a, b, c) || 1; a /= l; b /= l; c /= l; if (z === 0) c = Math.abs(c); const bl = 1 + 0.22 * Math.sin(a * 5 + X) * Math.cos(b * 5 + Y), q = Rr * bl * (0.72 + 0.32 * r()), p = [X + a * q, Y + b * q, (z || hz(X, Y)) + c * q * sq], w = [a + nn(1.1), b + nn(1.1), c + nn(1.1) + 0.15]; l = Math.hypot(...w); const e = (0.075 + 0.055 * r()) * (Rr > 0.6 ? 1.25 : 1), t = w.map((v) => v / l * e); put(leaf, p, [p[0] + t[0] * 0.5, p[1] + t[1] * 0.5, p[2] + t[2] * 0.5 + 0.015], [p[0] + t[0], p[1] + t[1], p[2] + t[2] - 0.01], e * 0.27, 0.05, 1, mixc(c0, c1, c * 0.55 + 0.1 + r() * 0.5), 0.35 + 0.65 * clamp(c * 0.6 + 0.5 + (q / Rr / bl - 0.88), 0, 1)); } };
  const g0 = [44, 98, 71], g1 = [150, 192, 96];
  for (const [x, y, q] of [[1.42, -1.42, 0.33], [1.85, -0.35, 0.45], [-1.62, -1.38, 0.34], [-1.75, 0.35, 0.45], [3.2, -0.75, 0.5], [-3.3, -0.5, 0.5], [-5.4, -4.6, 0.42], [5.3, -3.1, 0.45], [-4.7, -8.0, 0.45], [4.6, -8.3, 0.5], [2.9, -8.9, 0.34], [-3.0, -9.0, 0.36]]) bush(x, y, q, Math.round(6200 * q), g0, g1);
  // 圆叶树：一团团的叶子
  const tx = -4.55, ty = -1.5, tz = hz(tx, ty); for (const [a, b, c, q] of [[0, 0, 2.35, 0.78], [0.62, 0.1, 2.05, 0.56], [-0.62, -0.12, 2.1, 0.58], [0.12, -0.55, 1.98, 0.52], [-0.1, 0.5, 2.1, 0.55], [0.22, -0.08, 2.9, 0.52]]) bush(tx + a, ty + b, q, Math.round(4300 * q), [38, 92, 74], [142, 184, 92], tz + c, 0.9);
  // 爬藤
  for (let i = 0; i < 4600; i++) { const v = r(), left = r() < 0.6; let x = left ? -1.06 + (r() - 0.5) * 0.19 * (1.2 - v) : 1.02 + (r() - 0.55) * 0.18 * (1.1 - v), z = v * (left ? 2.0 : 1.25), y = -1.16 - (left ? 0.06 - (r() - 0.5) * 0.1 : 0.08); x += 0.07 * Math.sin(z * 7); if (z > 1.45) x += (z - 1.45) * 0.75; const a = r() * 6.28, L = 0.045 + 0.045 * r(); put(leaf, [x, y, z], [x + Math.cos(a) * L * 0.5, y - 0.05, z + Math.sin(a) * L * 0.5], [x + Math.cos(a) * L, y - 0.05 - L * 0.5, z + Math.sin(a) * L - 0.03], 0.019, 0.02, 1, mixc([45, 99, 64], [140, 186, 92], Math.pow(r(), 1.5)), 0.3 + 0.7 * r()); }
  for (let i = 0; i < 900; i++) { const x = 0.18 + r() * 0.64, a = r() * 6.28, L = 0.08 + 0.12 * r(), y = -1.34; put(leaf, [x, y, 0.62], [x + Math.cos(a) * L * 0.25, y + Math.sin(a) * L * 0.25, 0.64 + L * 0.5], [x + Math.cos(a) * L * 0.6, y + Math.sin(a) * L * 0.6 - 0.04, 0.62 + L * 0.42], 0.013, 0.03, 1, mixc([63, 122, 61], [150, 190, 90], r()), 0.4 + 0.6 * r()); }
  // 芦苇和高草
  const reed = bk('reed', 5, true, true);
  for (let i = 0; i < 420; i++) { const a = r() * 6.28; if (a > 3.6 && a < 5.6 && r() < 0.8) continue; const e = 1.0 + r() * 0.22, x = pond[0] + pond[2] * e * Math.cos(a), y = pond[1] + pond[3] * e * Math.sin(a), z = hz(x, y) - 0.05, h = 0.35 + 0.55 * r(), lx = nn(0.28), ly = nn(0.28); put(reed, [x, y, z], [x + lx * 0.2, y + ly * 0.2, z + h * 0.65], [x + lx, y + ly, z + h], 0.010 + 0.005 * r(), 0.22, 2, mixc([62, 116, 66], [160, 180, 98], r()), r()); }
  for (let i = 0; i < 26; i++) { const a = r() * 3.4 - 0.2, x = pond[0] + pond[2] * 1.08 * Math.cos(a), y = pond[1] + pond[3] * 1.08 * Math.sin(a), z = hz(x, y), h = 0.62 + 0.3 * r(); put(reed, [x, y, z], [x, y, z + h * 0.5], [x + nn(0.06), y, z + h], 0.006, 0.12, 2, [120, 140, 80], 0.6); put(reed, [x, y, z + h * 0.78], [x, y, z + h * 0.9], [x + 0.005, y, z + h * 1.02], 0.021, 0.12, 1, [122, 74, 44], 0.7); }
  U.uSW = { value: 1 };
  for (const o of buckets) {
    const n = o.A.length / 4, ord = Uint32Array.from({ length: n }, (_, i) => i); for (let i = n - 1; i > 0; i--) { const j = (r() * (i + 1)) | 0; [ord[i], ord[j]] = [ord[j], ord[i]]; }
    const sh = (s, T) => { const d = new T(n * 4); for (let i = 0; i < n; i++) for (let k = 0; k < 4; k++) d[i * 4 + k] = s[ord[i] * 4 + k]; return d; };
    const g = inst(o.segs, { iA: IA(sh(o.A, Float32Array), 4), iB: IA(sh(o.B, Float32Array), 4), iC: IA(sh(o.C, Float32Array), 4), iK: IA(sh(o.K, Uint8Array), 4, true) }); g.instanceCount = n; o.g = g; o.n = n;
    const m = M(G.strandVS, G.strandFS); mesh(main, g, m, 2); if (o.shadow) mesh(sha, g, M(G.strandVS, G.depthFS)); if (o.ref) mesh(refl, g, m); strands.push(o);
  }
}
function grass() {
  const r = rng(21); U.uGW = { value: 1 };
  const C = 2; for (let gx = -9; gx < 9; gx += C) for (let gy = -17; gy < 3; gy += C) {
    const cx = gx + 1, cy = gy + 1, core = Math.abs(cx) < 6 && cy > -11; const want = core ? 6800 : 3400, p = [], s = [], k = [];
    for (let i = 0; i < want; i++) {
      const x = gx + r() * C, y = gy + r() * C; if (Math.abs(x) < 1.10 && Math.abs(y) < 1.24) continue; if (Math.abs(x - dx) < 0.42 && y > -1.6 && y < -1) continue; const pk = pondK(x, y); if (pk < 1.04) continue;
      const d = pathD(x, y); if (d < 0.17 || (d < 0.34 && r() < 0.55)) continue; const c1 = Math.sin(x * 2.1 + Math.sin(y * 1.7)) * Math.cos(y * 1.9 + x * 0.6), c2 = Math.sin(x * 0.83 + 2) * Math.cos(y * 0.71 - 1), c3 = Math.max(0, Math.sin(x * 5.3 + y * 2.2) * Math.sin(y * 4.6 - x * 1.9) - 0.35);
      let h = (0.085 + 0.09 * r() * r()) * (1 + 0.45 * c1) * (1 + 2.0 * c3) * clamp(0.5 + d * 1.1, 0.5, 1.05) * (pk < 1.4 ? 1.25 : 1); const pl = h > 0.03 ? 1 : 0; if (!pl) continue;
      p.push(x, y, hz(x, y) - 0.012); s.push(h, r() * 6.2832, 0.2 + 0.75 * r(), 0.0062 + 0.0042 * r()); k.push(clamp(0.38 + c2 * 0.5 + (r() - 0.5) * 0.65, 0, 1) * 255, clamp(-c2 * 0.7 + (r() - 0.55) * 0.35, 0, 0.8) * 255, r() * 255, r() * 255);
    }
    const n = p.length / 3; if (!n) continue; const g = inst(3, { iP: IA(new Float32Array(p), 3), iS: IA(new Float32Array(s), 4), iK: IA(new Uint8Array(k), 4, true) }); g.instanceCount = n; grassP.push({ g, n, x: cx, y: cy, m: null });
  }
  const m = M(G.grassVS, G.grassFS); for (const o of grassP) o.m = mesh(main, o.g, m, 1);
}
function flowers() {
  const p = [], nr = [], a = [], ix = []; // 六瓣花
  for (let k = 0; k < 6; k++) { const an = k * Math.PI / 3, c = Math.cos(an), s = Math.sin(an), b = p.length / 3, pr = [[0.10, 0.07, 0], [0.42, 0.24, 0.10], [0.80, 0.27, 0.17], [1.06, 0.15, 0.14], [1.14, 0, 0.12]]; for (const [u, w, z] of pr) for (const q of w ? [-1, 1] : [0]) { p.push(u * c - q * w * s, u * s + q * w * c, z - Math.abs(q) * -0.03); nr.push(-0.2 * c - q * 0.3 * -s, -0.2 * s + q * 0.3 * -c, 1); a.push(0.25 + 0.6 * u, 0, 0); } for (let i = 0; i < 3; i++) ix.push(b + i * 2, b + i * 2 + 1, b + i * 2 + 2, b + i * 2 + 1, b + i * 2 + 3, b + i * 2 + 2); ix.push(b + 6, b + 7, b + 8); }
  { const b = p.length / 3; for (let j = 0; j < 3; j++) for (let i = 0; i < 8; i++) { const e = j * 0.72, q = i / 8 * 6.2832; p.push(Math.sin(e) * 0.27 * Math.cos(q), Math.sin(e) * 0.27 * Math.sin(q), 0.06 + 0.20 * Math.cos(e)); nr.push(Math.sin(e) * Math.cos(q), Math.sin(e) * Math.sin(q), Math.cos(e)); a.push(2, 0, 0); } for (let j = 0; j < 2; j++) for (let i = 0; i < 8; i++) { const x = b + j * 8 + i, y = b + j * 8 + (i + 1) % 8; ix.push(x, x + 8, y, y, x + 8, y + 8); } }
  const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nr, 3)); g.setAttribute('aT', new THREE.Float32BufferAttribute(a, 3)); g.setIndex(ix);
  const r = rng(9), P = [], Qq = [], Cc = [], pal = [[250, 246, 236], [246, 206, 92], [236, 142, 172], [186, 160, 236], [250, 246, 236], [240, 120, 96]], stem = [];
  const cl = []; for (let i = 0; i < 40; i++) cl.push([-5.4 + 10.8 * r(), -9.3 + 9 * r(), 0.25 + 0.45 * r(), (r() * 6) | 0]); for (let i = 0; i < 6; i++) cl.push([-1.4 + 2.9 * i / 5, -1.75 - 0.15 * r(), 0.22, [5, 1, 2][i % 3]]);
  const okp = (x, y) => pathD(x, y) > 0.24 && pondK(x, y) > 1.25 && !(Math.abs(x) < 1.2 && y > -1.45) && !(Math.abs(x + 3.35) < 0.7 && Math.abs(y + 4.6) < 0.7);
  for (const [cx, cy, q, c] of cl) for (let i = 0; i < 17; i++) { const x = cx + (r() + r() - 1) * q * 1.6, y = cy + (r() + r() - 1) * q * 1.4; if (!okp(x, y)) continue; const h = 0.12 + 0.13 * r(), z = hz(x, y); P.push(x, y, z + h, r() * 6); Qq.push((r() - 0.5) * 0.9, -0.35 - 0.55 * r(), 0.8, 0.018 + 0.013 * r()); const k = pal[r() < 0.8 ? c : (r() * 6) | 0]; Cc.push(...k); stem.push([x, y, z, h]); }
  for (let i = 0; i < 34; i++) { P.push(0.20 + r() * 0.60, -1.38 - r() * 0.07, 0.68 + 0.13 * r(), r() * 6); Qq.push((r() - 0.5) * 1.1, -0.9, 0.35 + 0.5 * r(), 0.027 + 0.012 * r()); Cc.push(...pal[[2, 2, 0, 5][i % 4]]); }
  g.setAttribute('iP', IA(new Float32Array(P), 4)); g.setAttribute('iQ', IA(new Float32Array(Qq), 4)); g.setAttribute('iC', IA(new Uint8Array(Cc), 3, true)); g.instanceCount = P.length / 4; mesh(main, g, M(G.flowerVS, G.flowerFS), 2);
  const n = stem.length, A = new Float32Array(n * 4), B = new Float32Array(n * 4), C = new Float32Array(n * 4), K = new Uint8Array(n * 4); stem.forEach(([x, y, z, h], i) => { A.set([x, y, z, 0.0038], i * 4); B.set([x, y, z + h * 0.5, 2], i * 4); C.set([x, y, z + h * 1.02, 0.1], i * 4); K.set([92, 150, 72, 150], i * 4); });
  const sg = inst(3, { iA: IA(A, 4), iB: IA(B, 4), iC: IA(C, 4), iK: IA(K, 4, true) }); sg.instanceCount = n; mesh(main, sg, M(G.strandVS, G.strandFS), 2);
}
function trunks() { // 树干和睡莲，用同一套静态材质
  const p = [], nr = [], c = [], b = [], g = [], ix = []; let k = 0; const enc = (v) => Math.sqrt(v / 4) * 255;
  const tube = (X, Y, z0, z1, r0, r1, bend = 0, col = [112, 78, 58]) => { const n = 12, m = 9; for (let j = 0; j <= m; j++) for (let i = 0; i <= n; i++) { const t = j / m, a = i / n * 6.2832, rr = lerp(r0, r1, t) * (1 + (1 - t) ** 4 * 0.7) * (1 + 0.10 * Math.sin(a * 3 + X + t * 3)); p.push((X + Math.cos(a) * rr + bend * Math.sin(t * 2.6)) / 12 * 32767, (Y + Math.sin(a) * rr) / 12 * 32767, lerp(z0, z1, t) / 12 * 32767, 0); nr.push(Math.cos(a) * 126, Math.sin(a) * 126, 0, 2); c.push(...col, 128); b.push(enc(0.42), enc(0.03), 0, enc(0.02)); g.push(a * 0.16 / 4 * 32767, (t * (z1 - z0) + X % 1) / 4 * 32767); } for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) { const q = k + j * (n + 1) + i; ix.push(q, q + 1, q + n + 1, q + 1, q + n + 2, q + n + 1); } k += (n + 1) * (m + 1); };
  for (const [X, Y, Hh] of HD.trees) tube(X, Y, hz(X, Y) - 0.1, Hh * 0.75, 0.05 * Hh, 0.012 * Hh);
  tube(-4.55, -1.5, hz(-4.55, -1.5) - 0.1, 2.3, 0.15, 0.09, 0.12, [128, 92, 70]);
  const r = rng(3); for (let i = 0; i < 13; i++) { const a = r() * 6.28, e = 0.25 + 0.55 * r(), x = pond[0] + pond[2] * e * Math.cos(a), y = pond[1] + pond[3] * e * Math.sin(a), R = 0.10 + 0.09 * r(), o = r() * 6; const n = 18; p.push(x / 12 * 32767, y / 12 * 32767, (U.uWz.value + 0.008) / 12 * 32767, 0); const pushA = (cc) => { nr.push(0, 0, 126, 5); c.push(...cc, 150); b.push(enc(0.85), enc(0.02), 0, 0); g.push(0, 0); }; pushA([126, 166, 86]); for (let j = 0; j <= n; j++) { const q = o + j / n * 5.7; p.push((x + Math.cos(q) * R) / 12 * 32767, (y + Math.sin(q) * R) / 12 * 32767, (U.uWz.value + 0.014 + 0.006 * Math.sin(q * 3)) / 12 * 32767, 0); pushA([70, 128, 76]); } for (let j = 0; j < n; j++) ix.push(k, k + 1 + j, k + 2 + j); k += n + 2; }
  const G2 = new THREE.BufferGeometry(); G2.setAttribute('position', new THREE.BufferAttribute(new Int16Array(p), 4, true)); G2.setAttribute('aN', new THREE.BufferAttribute(new Int8Array(nr), 4, true)); G2.setAttribute('aC', new THREE.BufferAttribute(new Uint8Array(c), 4, true)); G2.setAttribute('aB', new THREE.BufferAttribute(new Uint8Array(b), 4, true)); G2.setAttribute('aG', new THREE.BufferAttribute(new Int16Array(g), 2, true)); G2.setIndex(ix); return G2;
}
/* ---------- 萤火虫、灯晕、炊烟 ---------- */
let spr, sprN = 0; const flies = [], SM = [];
function sprites() {
  const r = rng(77), n = 110; for (let i = 0; i < 46; i++) flies.push({ x: -5 + 10 * r(), y: -8.5 + 8 * r(), z: 0.25 + 1.3 * r(), a: r() * 6, s: 0.5 + r(), w: 0.018 + 0.012 * r() }); for (let i = 0; i < 26; i++) SM.push(i / 26);
  const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); g.setAttribute('iP', IA(new Float32Array(n * 4), 4)); g.setAttribute('iC', IA(new Float32Array(n * 4), 4)); g.setAttribute('iE', IA(new Float32Array(n * 2), 2));
  for (const k of ['iP', 'iC', 'iE']) g.attributes[k].setUsage(THREE.DynamicDrawUsage); spr = g; mesh(main, g, M(G.spriteVS, G.spriteFS, { transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor }), 9);
}
const sprPut = (x, y, z, s, r, g, b, a, ty, sd = 0) => { const i = sprN++; spr.attributes.iP.setXYZW(i, x, y, z, s); spr.attributes.iC.setXYZW(i, r, g, b, a); spr.attributes.iE.setXY(i, ty, sd); };

/* ---------- 启动 ---------- */
const dog = { p: V3(PX(-7.9), -7.9, 0), yaw: 0, sp: 0, ph: 0, sit: 1, want: 0, vel: V3(0, 0, 0), look: 0, tail: 0, tgt: null, run: 0, idle: 0 };
let yaw = 0, pit = 0.12, dist = 4.7, cy = 0.10, camP = V3(0, 0, 0), foc = V3(0, 0, 0), intro = 1, t = 0, lit = [0, 0, 0], litT = [0, 0, 0], lamp = 0, win = 0.55, winT = 0.55, stage = 0, stT = 0, letter = null, party = 0;
async function boot() { const T0_ = performance.now();
  try { R = new THREE.WebGLRenderer({ canvas: $('c'), antialias: false, powerPreference: 'high-performance', preserveDrawingBuffer: false }); } catch (e) { $('load').textContent = '这个浏览器打不开 3D 画面，换 Chrome 或 Edge 试试'; return; }
  R.autoClear = false; R.outputColorSpace = THREE.LinearSRGBColorSpace; R.toneMapping = THREE.NoToneMapping;
  D = await unpack(); const say = async (s) => { $('load').textContent = s; await new Promise((f) => setTimeout(f, 30)); };
  await say('正在调颜料');
  const gt = new THREE.DataTexture(D.gl, HD.ng, HD.ng); gt.minFilter = gt.magFilter = THREE.LinearFilter; gt.needsUpdate = true; const E = HD.gext;
  lc0 = new THREE.OrthographicCamera(-10.5, 10.5, 9, -9, 0.5, 40); lc1 = new THREE.OrthographicCamera(-0.9, 0.9, 0.9, -0.9, 0.5, 30); for (const l of [lc0, lc1]) l.up.set(0, 0, 1);
  const Lv = V3(-7, 2.8, 6.5).normalize(); lc0.position.copy(V3(0, -3.6, 0.6)).addScaledVector(Lv, 20); lc0.lookAt(0, -3.6, 0.6); lc0.updateMatrixWorld(); lc0.updateProjectionMatrix();
  const sm = (n) => { const d = new THREE.DepthTexture(n, n, THREE.UnsignedIntType); d.compareFunction = THREE.LessEqualCompare; d.minFilter = d.magFilter = THREE.LinearFilter; return new THREE.WebGLRenderTarget(n, n, { depthTexture: d }); }; S0 = sm(4096); S1 = sm(1024);
  U = { uPV: { value: new THREE.Matrix4() }, uT: { value: 0 }, uWin: { value: 0.5 }, uLamp: { value: 0 }, uMir: { value: 0 }, uWz: { value: hz(pond[0], pond[1]) - 0.045 }, uCam: { value: V3(0, 0, 0) }, uDog: { value: V3(0, 0, 0) }, uBr: { value: brush() }, uGL: { value: gt }, uGE: { value: new THREE.Vector4(E[0], 1 / (E[1] - E[0]), E[2], 1 / (E[3] - E[2])) }, uPond: { value: new THREE.Vector4(...pond) }, uS0: { value: S0.depthTexture }, uS1: { value: S1.depthTexture }, uM0: { value: new THREE.Matrix4().multiplyMatrices(lc0.projectionMatrix, lc0.matrixWorldInverse) }, uM1: { value: new THREE.Matrix4() }, uLan: { value: [...HD.lan, HD.lp].map((l) => new THREE.Vector4(l[0], l[1], l[2], 0)) }, uR: { value: V3(1, 0, 0) }, uU: { value: V3(0, 0, 1) }, uF: { value: V3(0, 1, 0) } };
  setupCol(); await say('正在搭小屋');
  const g = new THREE.BufferGeometry(); const at = (k, a, n) => g.setAttribute(k, new THREE.BufferAttribute(a, n, true)); at('position', D.pos, 4); at('aN', D.nor, 4); at('aC', D.col, 4); at('aB', D.bk, 4); at('aG', D.g, 2); g.setIndex(new THREE.BufferAttribute(D.idx, 1));
  const ms = M(G.staticVS, G.staticFS), md = M(G.staticVS, G.depthFS); mesh(main, g, ms); mesh(sha, g, md); mesh(refl, g, ms); const tr = trunks(); mesh(main, tr, ms); mesh(sha, tr, md); mesh(refl, tr, ms);
  const pt = new Uint8Array(256 * 256); for (let j = 0; j < 256; j++) for (let i = 0; i < 256; i++) { const x = lerp(E[0], E[1], i / 255), y = lerp(E[2], E[3], j / 255); pt[j * 256 + i] = clamp(1.25 - pathD(x, y) * 2.6, 0, 1) * 255; } const ptx = new THREE.DataTexture(pt, 256, 256, THREE.RedFormat); ptx.minFilter = ptx.magFilter = THREE.LinearFilter; ptx.needsUpdate = true;
  const gg = new THREE.PlaneGeometry(60, 60, 300, 300); gg.translate(0, -4, 0); mesh(main, gg, M(G.groundVS, G.groundFS, {}, { uPath: { value: ptx } }));
  await say('正在种树'); plants(); await say('正在长草'); grass(); flowers(); sprites();
  await say('正在给小狗梳毛'); makeDog({ U, M, G, mesh, inst, IA, main, shaDog, THREE });
  const sky = new THREE.PlaneGeometry(2, 2), skm = M(G.skyVS, G.skyFS, { depthWrite: false }); mesh(main, sky, skm, 5); mesh(refl, sky, skm, 5);
  P.water = M(G.waterVS, G.waterFS, {}, { uRef: { value: null }, uRes: { value: new THREE.Vector2() } }); mesh(main, new THREE.PlaneGeometry(2, 2), P.water, 3);
  const pm = (fs, u) => new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, uniforms: u, vertexShader: G.postVS, fragmentShader: fs, depthTest: false, depthWrite: false });
  const v2 = () => ({ value: new THREE.Vector2() }), T0 = () => ({ value: null }); P.coc = pm(G.cocFS, { tC: T0(), tD: T0(), uCF: { value: new THREE.Vector4() }, uN: v2() }); P.dof = pm(G.dofFS, { tC: T0(), uPx: v2() }); P.down = pm(G.downFS, { tC: T0(), uPx: v2(), uTh: { value: 0 } }); P.up = pm(G.upFS, { tC: T0(), tB: T0(), uPx: v2() }); P.out = pm(G.outFS, { tC: T0(), tD: T0(), tF: T0(), tB: T0(), uT: U.uT, uExp: { value: 1.55 }, uFade: { value: 0 }, uRes: v2() });
  P.q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), P.out); P.q.frustumCulled = false; post.add(P.q);
  cam = new THREE.PerspectiveCamera(38, 1, 0.15, 160); cam.up.set(0, 0, 1);
  dog.p.z = hz(dog.p.x, dog.p.y); setQ(+(new URLSearchParams(location.search).get('q') ?? 2)); addEventListener('resize', size);
  await say('正在点月亮'); shadow(); step(0.016); draw(); info.boot = Math.round(performance.now() - T0_); $('load').hidden = true; $('go').hidden = false; document.body.classList.add('ready'); requestAnimationFrame(loop);
}
function shadow() { U.uPV.value.multiplyMatrices(lc0.projectionMatrix, lc0.matrixWorldInverse); const c = U.uCam.value.clone(); U.uCam.value.copy(lc0.position).multiplyScalar(1); U.uMir.value = 0; const t = U.uT.value; const s = U.uSW.value; U.uSW.value = 1.25; U.uS0.value = null; U.uS1.value = null; R.setRenderTarget(S0); R.clear(); R.render(sha, lc0); U.uSW.value = s; U.uS0.value = S0.depthTexture; U.uS1.value = S1.depthTexture; U.uCam.value.copy(c); }
function setQ(n) { Q = n; $('bQ').textContent = '画质 ' + ['流畅', '均衡', '精致'][n]; const f = [0.4, 0.7, 1][n]; for (const o of strands) o.g.instanceCount = Math.round(o.n * f); U.uSW.value = [1.5, 1.18, 1][n]; U.uGW.value = [1.7, 1.25, 1][n]; U.uFWv = f; if (P.fur) P.fur(f); size(); }
function size() {
  W = innerWidth; H = innerHeight; pr = Math.min(devicePixelRatio || 1, [1, 1.25, 1.5][Q]) * [0.75, 0.9, 1][Q]; R.setPixelRatio(pr); R.setSize(W, H, false); cam.aspect = W / H; cam.fov = clamp(38 + (1.5 - W / H) * 16, 34, 56); cam.updateProjectionMatrix();
  const w = Math.max(2, Math.floor(W * pr)), h = Math.max(2, Math.floor(H * pr)); for (const x of [rt, rtHalf, rtDof, rtRef, ...blooms]) x?.dispose(); const hf = { type: THREE.HalfFloatType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false };
  rt = new THREE.WebGLRenderTarget(w, h, { ...hf, depthBuffer: true, samples: Q ? 4 : 2, depthTexture: new THREE.DepthTexture(w, h, THREE.UnsignedIntType) }); const a = w >> 1, b = h >> 1; rtHalf = new THREE.WebGLRenderTarget(a, b, hf); rtDof = new THREE.WebGLRenderTarget(a, b, hf); rtRef = new THREE.WebGLRenderTarget(a, b, { ...hf, depthBuffer: true }); blooms = []; for (let i = 0; i < 6; i++) blooms.push(new THREE.WebGLRenderTarget(Math.max(2, w >> (i + 1)), Math.max(2, h >> (i + 1)), hf)); P.water.uniforms.uRef.value = rtRef.texture; P.water.uniforms.uRes.value.set(w, h);
}
const pass = (m, to, u) => { for (const k in u) { const x = m.uniforms[k]; if (x.value && x.value.isVector2) x.value.set(...u[k]); else if (x.value && x.value.isVector4) x.value.set(...u[k]); else x.value = u[k]; } P.q.material = m; R.setRenderTarget(to); R.render(post, pcam); };
export let info = {};
function draw() {
  R.info.autoReset = false; R.info.reset();
  // 小狗的影子
  const Lv = V3(-7, 2.8, 6.5).normalize(), c = V3(dog.p.x, dog.p.y, dog.p.z + 0.42); lc1.position.copy(c).addScaledVector(Lv, 12); lc1.lookAt(c); lc1.updateMatrixWorld(); U.uM1.value.multiplyMatrices(lc1.projectionMatrix, lc1.matrixWorldInverse); const cp = cam.position.clone();
  U.uPV.value.copy(U.uM1.value); U.uCam.value.copy(lc1.position); U.uS1.value = null; R.setRenderTarget(S1); R.clear(); R.render(shaDog, lc1); U.uS1.value = S1.depthTexture;
  U.uPV.value.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse); U.uCam.value.copy(cp);
  // 池塘倒影，看得见时才画
  const pc = V3(pond[0], pond[1], 0).project(cam); const vis = pc.z < 1 && Math.abs(pc.x) < 1.6 && Math.abs(pc.y) < 1.6; if (vis && (Q === 2 || (draw.n = (draw.n || 0) + 1) % 2)) { U.uMir.value = 1; U.uCam.value.z = 2 * U.uWz.value - cp.z; R.setRenderTarget(rtRef); R.clear(); R.render(refl, cam); U.uMir.value = 0; U.uCam.value.copy(cp); }
  let blades = 0; const fw = V3(0, 0, -1).applyQuaternion(cam.quaternion); for (const o of grassP) { const a = o.x - cp.x, b = o.y - cp.y, d = Math.hypot(a, b), f = a * fw.x + b * fw.y; const on = f > -1.8; o.m.visible = on; if (on) { o.g.instanceCount = Math.round(o.n * clamp(1.35 - d * 0.062, 0.22, 1) * [0.4, 0.7, 1][Q]); blades += o.g.instanceCount; } } info.blades = blades;
  R.setRenderTarget(rt); R.clear(); R.render(main, cam);
  const w = rt.width, h = rt.height, fd = cp.distanceTo(foc); pass(P.coc, rtHalf, { tC: rt.texture, tD: rt.depthTexture, uCF: [fd, 1.0 * P.ap, 0.30, 0.30], uN: [cam.near, cam.far] }); pass(P.dof, rtDof, { tC: rtHalf.texture, uPx: [1 / rtHalf.width * h / 900, 1 / rtHalf.height * h / 900] });
  let src = rt; blooms.forEach((b, i) => { pass(P.down, b, { tC: src.texture, uPx: [1 / src.width, 1 / src.height], uTh: i ? 0 : 0.85 }); src = b; }); for (let i = blooms.length - 2; i >= 0; i--) { const tmp = P['u' + i] && P['u' + i].width === blooms[i].width && P['u' + i].height === blooms[i].height ? P['u' + i] : (P['u' + i]?.dispose(), P['u' + i] = blooms[i].clone()); pass(P.up, tmp, { tC: src.texture, tB: blooms[i].texture, uPx: [1 / src.width, 1 / src.height] }); src = tmp; }
  pass(P.out, null, { tC: rt.texture, tD: rt.depthTexture, tF: rtDof.texture, tB: src.texture, uFade: P.fade, uRes: [w, h] }); info.tri = R.info.render.triangles; info.calls = R.info.render.calls;
}
P.ap = 0.55; P.fade = 1;
/* ---------- 每一步 ---------- */
const keys = new Set(); const K = { KeyW: [0, 1], ArrowUp: [0, 1], KeyS: [0, -1], ArrowDown: [0, -1], KeyA: [-1, 0], ArrowLeft: [-1, 0], KeyD: [1, 0], ArrowRight: [1, 0] };
const wrapA = (a) => Math.atan2(Math.sin(a), Math.cos(a)); const DOOR = [dx + 0.02, -2.02];
let moved = 0, hintS = '', S1c = 0;
function hint(s) { if (s === hintS) return; hintS = s; const h = $('hint'); if (s) h.textContent = s; h.classList.toggle('on', !!s); }
export function step(dt) {
  t += dt; U.uT.value = t; let mx = 0, my = 0; if (playing && stage !== 1) for (const k of keys) if (K[k]) { mx += K[k][0]; my += K[k][1]; }
  let dir = null, sp = 0; if (mx || my) { dog.tgt = null; const a = Math.atan2(mx, my) + yaw; dir = [Math.sin(a), Math.cos(a)]; sp = keys.has('ShiftLeft') || keys.has('ShiftRight') ? 2.5 : 1.25; } else if (dog.tgt) { const a = dog.tgt[0] - dog.p.x, b = dog.tgt[1] - dog.p.y, d = Math.hypot(a, b); if (d < 0.12 || dog.stuck > 0.5) { dog.tgt = null; dog.stuck = 0; } else { dir = [a / d, b / d]; sp = Math.min(d > 2.6 ? 2.5 : 1.25, d * 3 + 0.25); } }
  if (dir) dog.want = 0; dog.idle = dir ? 0 : dog.idle + dt; if (playing && stage !== 1 && dog.idle > 5) dog.want = 1;
  const s0 = dog.sit; dog.sit += clamp(dog.want - dog.sit, -dt * 2.6, dt * 2.0); if (dog.sit > 0.35) sp = 0; dog.sp += (sp - dog.sp) * (1 - Math.exp(-dt * 7));
  if (dir) { const ty = Math.atan2(-dir[0], dir[1]) + Math.PI, da = wrapA(ty - dog.yaw); dog.yaw += da * (1 - Math.exp(-dt * 8)); dog.turn = lerp(dog.turn || 0, clamp(da, -1, 1), 0.1); } else dog.turn = (dog.turn || 0) * Math.exp(-dt * 5);
  const ox = dog.p.x, oy = dog.p.y; const fx = Math.sin(dog.yaw), fy = -Math.cos(dog.yaw); dog.p.x += fx * dog.sp * dt; dog.p.y += fy * dog.sp * dt; slide(dog.p); const mv = Math.hypot(dog.p.x - ox, dog.p.y - oy); if (dog.tgt) dog.stuck = mv < dog.sp * dt * 0.25 ? (dog.stuck || 0) + dt : 0; dog.p.z += (hz(dog.p.x, dog.p.y) + (pathD(dog.p.x, dog.p.y) < 0.2 ? 0.025 : 0) - dog.p.z) * (1 - Math.exp(-dt * 12)); moved += mv;
  const pp = dog.ph; dog.ph += mv * (dog.sp > 1.8 ? 9.0 : 12.5); if (Math.floor(pp / Math.PI) !== Math.floor(dog.ph / Math.PI) && mv > 0) snd.stepS(pathD(dog.p.x, dog.p.y) < 0.24); dog.vel.lerp(V3(mv / dt * fx, mv / dt * fy, 0), 1 - Math.exp(-dt * 6)); dog.spd = mv / dt; dog.t = t;
  U.uDog.value.copy(dog.p);
  // 路灯
  HD.lan.forEach((l, i) => { if (playing && !litT[i] && Math.hypot(l[0] - dog.p.x, l[1] - dog.p.y) < 1.55) { litT[i] = 1; snd.chime(i); } lit[i] += (litT[i] - lit[i]) * (1 - Math.exp(-dt * 2.6)); U.uLan.value[i].w = lit[i] * (0.94 + 0.06 * Math.sin(t * 9 + i * 2 + Math.sin(t * 5.3))); });
  lamp += ((stage >= 1 && stT > 2.1 ? 1 : 0) - lamp) * (1 - Math.exp(-dt * 2.2)); U.uLamp.value = lamp * (0.95 + 0.05 * Math.sin(t * 8.1)); U.uLan.value[3].w = U.uLamp.value; win += (winT - win) * (1 - Math.exp(-dt * 1.2)); U.uWin.value = win * (0.97 + 0.03 * Math.sin(t * 6.3 + Math.sin(t * 2.7))); party += ((stage >= 2 ? 1 : 0) - party) * (1 - Math.exp(-dt * 0.8));
  // 送信
  if (playing && stage === 0) { const d = Math.hypot(dog.p.x - DOOR[0], dog.p.y - DOOR[1]); if (d < 0.75) { hint('按空格，把信投进门里'); dog.atDoor = 1; } else { dog.atDoor = 0; hint(moved < 1.2 ? 'WASD 或方向键走路，也可以点地面' : moved < 3.4 ? '按住鼠标拖动，转转镜头' : ''); } }
  if (stage === 1) { stT += dt; const a = Math.atan2(-(dx - dog.p.x), -1.3 - dog.p.y) + Math.PI; dog.yaw += wrapA(a - dog.yaw) * (1 - Math.exp(-dt * 5)); if (stT > 2.0 && !dog.cl) { dog.cl = 1; snd.slot(); winT = 1; } if (stT > 4.6) { stage = 2; $('card').hidden = false; requestAnimationFrame(() => $('card').classList.add('on')); } }
  dog.letter = stage === 0 ? 0 : clamp((stT - 0.7) / 1.35, 0, 1);
  // 镜头
  if (playing && intro > 0) intro = Math.max(0, intro - dt / 3.4); const k = ss(0, 1, intro), tgt = V3(dog.p.x, dog.p.y, dog.p.z + 0.62); if (step.first === undefined) { foc.copy(tgt); step.first = 1; } foc.lerp(tgt, 1 - Math.exp(-dt * 6));
  S1c += ((stage === 1 || (stage === 2) ? 1 : 0) - S1c) * (1 - Math.exp(-dt * 2.6)); const y2 = lerp(yaw, 1.02, S1c) + k * 0.30, p2 = lerp(lerp(pit, 0.07, S1c), 0.055, k), dd = lerp(lerp(dist, 3.3, S1c), 5.4, k); const off = V3(-Math.sin(y2) * Math.cos(p2), -Math.cos(y2) * Math.cos(p2), Math.sin(p2)); let q = dd; const ps = V3(); for (let i = 0; i < 12; i++) { ps.copy(foc).addScaledVector(off, q); let hit = false; for (const [X, Y, Hh, Wd] of HD.trees) if (Math.hypot(ps.x - X, ps.y - Y) < Wd * 0.95 * clamp(1 - ps.z / Hh, 0, 1) + 0.15) hit = true; if (Math.hypot(ps.x + 4.55, ps.y + 1.5) < 1.5 && ps.z > 1.2) hit = true; if (!hit) break; q *= 0.9; } step.d = step.d === undefined ? q : lerp(step.d, q, 1 - Math.exp(-dt * 6)); ps.copy(foc).addScaledVector(off, step.d); ps.z = Math.max(ps.z, hz(ps.x, ps.y) + 0.38);
  ps.x += Math.sin(t * 0.31) * 0.03; ps.z += Math.sin(t * 0.43) * 0.015; cam.position.copy(ps); const lk = foc.clone(); lk.z += lerp(0.36, 0.62, k); lk.x -= k * 1.15; cam.lookAt(lk); cam.updateMatrixWorld(); const e = cam.matrixWorld.elements, hh = Math.tan(cam.fov * Math.PI / 360); U.uR.value.set(e[0], e[1], e[2]).multiplyScalar(hh * cam.aspect); U.uU.value.set(e[4], e[5], e[6]).multiplyScalar(hh); U.uF.value.set(-e[8], -e[9], -e[10]);
  poseDog(dog, cam, U, dt, { slot: [dx, -1.28, 0.66] });
  // 光点
  sprN = 0; for (const f of flies) { const a = t * 0.35 * f.s + f.a, gx = lerp(f.x, dog.p.x + Math.cos(a * 2) * (0.7 + 0.5 * f.s), party * 0.75 * (f.s > 0.95)), gy = lerp(f.y, dog.p.y + Math.sin(a * 2) * (0.6 + 0.5 * f.s), party * 0.75 * (f.s > 0.95)); const b = 0.35 + 0.65 * Math.pow(0.5 + 0.5 * Math.sin(t * 1.3 * f.s + f.a * 3), 2); const x = gx + Math.sin(a * 1.7) * 0.5, y = gy + Math.cos(a * 1.3) * 0.5, z = f.z + 0.15 * Math.sin(a * 2.3); const nr = clamp((Math.hypot(cam.position.x - x, cam.position.y - y, cam.position.z - z) - 0.9) / 1.6, 0, 1); if (nr > 0.02) sprPut(x, y, z, f.w * 2.6 * (0.4 + 0.6 * nr), 2.6, 1.55, 0.42, b * nr, 0); }
  U.uLan.value.forEach((l, i) => { if (l.w > 0.02) { const nd = clamp((cam.position.distanceTo(l) - 0.8) / 2.2, 0, 1); sprPut(l.x, l.y, l.z, 0.05, 7, 4.3, 1.7, l.w * (0.3 + 0.7 * nd), 1); sprPut(l.x, l.y, l.z, 0.55, 0.20, 0.115, 0.045, l.w * nd, 1); } });
  for (let i = 0; i < SM.length; i++) { SM[i] = (SM[i] + dt * 0.045) % 1; const u = SM[i]; sprPut(-0.78 + u * 0.9 + 0.15 * Math.sin(u * 7 + i), 0.35 + 0.1 * Math.sin(i * 3), 3.45 + u * 2.6, 0.10 + 0.42 * u, 0.20, 0.23, 0.38, 0.42 * Math.sin(Math.min(u * 6, 1) * 1.57) * (1 - u) * (0.4 + 0.6 * party), 2, i * 0.37); }
  spr.instanceCount = sprN; for (const a of ['iP', 'iC', 'iE']) spr.attributes[a].needsUpdate = true;
}
let last = 0, acc = 0, fr = 0, warm = 0, low = 0;
function loop(ms) {
  requestAnimationFrame(loop); if (document.hidden || window.__hold) { last = ms; return; } const raw = (ms - last) / 1000; last = ms; step(clamp(raw, 0.001, 0.05)); draw(); acc += raw; fr++; if (acc > 1) { const f = fr / acc; $('fps').textContent = Math.round(f) + ' 帧'; acc = fr = 0; if (playing && ++warm > 2 && !setQ.manual) { if (f < 27) low++; else low = 0; if (low > 2 && Q > 0) { setQ(Q - 1); low = 0; warm = 0; } } }
}
/* ---------- 操作 ---------- */
function act() { if (!playing) return; if (stage === 0 && dog.atDoor) { stage = 1; stT = 0; dog.want = 1; dog.tgt = null; hint(''); snd.bark(); return; } if (stage !== 1) { dog.want = dog.want ? 0 : 1; dog.idle = 0; snd.bark(); } }
addEventListener('keydown', (e) => { if (e.code === 'Space' || e.code.startsWith('Arrow')) e.preventDefault(); if (e.repeat) return; if (!$('card').hidden && (e.code === 'Space' || e.code === 'Escape' || e.code === 'Enter')) return closeCard(); if (!playing && (e.code === 'Enter' || e.code === 'Space') && !$('go').hidden) return begin(); keys.add(e.code); if (e.code === 'Space') act(); if (e.code === 'KeyH') document.body.classList.toggle('clean'); });
addEventListener('keyup', (e) => keys.delete(e.code)); addEventListener('blur', () => keys.clear());
let dn = null; const cv = $('c'); cv.addEventListener('pointerdown', (e) => { if (!playing) return; cv.setPointerCapture(e.pointerId); dn = [e.clientX, e.clientY, 0]; });
cv.addEventListener('pointermove', (e) => { if (!dn) return; const a = e.clientX - dn[0], b = e.clientY - dn[1]; dn[2] += Math.abs(a) + Math.abs(b); dn[0] = e.clientX; dn[1] = e.clientY; if (dn[2] > 6) { yaw = clamp(yaw + a * 0.0042, -1.15, 1.15); pit = clamp(pit + b * 0.0034, 0.0, 0.62); } });
cv.addEventListener('pointerup', (e) => { if (dn && dn[2] <= 6 && stage !== 1) { const x = e.clientX / W * 2 - 1, y = 1 - e.clientY / H * 2, d = U.uF.value.clone().addScaledVector(U.uR.value, x).addScaledVector(U.uU.value, y).normalize(), o = cam.position; for (let s = 0.5; s < 26; s += 0.05) { const X = o.x + d.x * s, Y = o.y + d.y * s; if (o.z + d.z * s < hz(X, Y)) { dog.tgt = [X, Y]; dog.stuck = 0; break; } } } dn = null; });
cv.addEventListener('wheel', (e) => { e.preventDefault(); dist = clamp(dist * (1 + e.deltaY * 0.0009), 2.1, 7.5); }, { passive: false });
function begin() { playing = true; dog.want = 0; $('intro').classList.add('off'); $('intro').inert = true; document.body.classList.add('play'); snd.start(); snd.bark(); }
function closeCard() { $('card').classList.remove('on'); setTimeout(() => { $('card').hidden = true; }, 500); dog.want = 0; dog.idle = 0; stage = 3; hint('随便逛逛吧，空格坐下'); setTimeout(() => hint(''), 5000); }
$('go').onclick = begin; $('ok').onclick = closeCard; $('bQ').onclick = (e) => { setQ.manual = 1; setQ((Q + 2) % 3); e.target.blur(); }; $('bS').onclick = (e) => { e.target.textContent = snd.toggle() ? '声音 开' : '声音 关'; e.target.blur(); };
$('bP').onclick = (e) => { e.target.blur(); draw(); cv.toBlob((b) => { const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = '小狗送信.png'; a.click(); }); };
window.game = Object.assign(window.game || {}, { step, draw, dog, keys, act, begin, info, set: (o) => { if ('yaw' in o) yaw = o.yaw; if ('pit' in o) pit = o.pit; if ('dist' in o) dist = o.dist; if ('intro' in o) intro = o.intro; if ('lit' in o) litT = o.lit; if ('stage' in o) { stage = o.stage; stT = 9; winT = 1; } }, P, U, setQ, gU: () => U });
P.setFur = (f) => (P.fur = f); boot();

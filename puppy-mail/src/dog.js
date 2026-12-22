import { clamp, ss, lerp, rng } from './u.js';
// 小狗：每个部位一根骨头，毛长在部位表面，毛会盖住接缝
const BODY = 0, HEAD = 1, EL = 2, ER = 3, FL = 4, FR = 5, BL = 6, BR = 7, T1 = 8, T2 = 9, T3 = 10, SC = 11, ST = 12, LET = 13;
const cream = [255, 243, 222], brown = [206, 142, 88], dark = [176, 112, 66];
const E = [ // 部位, 中心, 半径, 毛长, 权重, 颜色
  [BODY, [0, -0.10, 0.335], [0.150, 0.150, 0.145], 0.075, 1.0, 'b'], [BODY, [0, 0.06, 0.325], [0.142, 0.17, 0.135], 0.072, 1.0, 'b'], [BODY, [0, 0.20, 0.335], [0.140, 0.12, 0.135], 0.075, 0.9, 'b'], [BODY, [0, -0.17, 0.42], [0.115, 0.10, 0.12], 0.07, 0.6, 'b'],
  [HEAD, [0, -0.27, 0.600], [0.198, 0.180, 0.178], 0.062, 1.6, 'h'], [HEAD, [0, -0.425, 0.545], [0.088, 0.088, 0.066], 0.026, 0.55, 'm'], [HEAD, [0.07, -0.385, 0.53], [0.075, 0.06, 0.06], 0.036, 0.3, 'm'], [HEAD, [-0.07, -0.385, 0.53], [0.075, 0.06, 0.06], 0.036, 0.3, 'm'],
  [EL, [-0.205, -0.255, 0.575], [0.050, 0.075, 0.145], 0.052, 0.95, 'e'], [ER, [0.205, -0.255, 0.575], [0.050, 0.075, 0.145], 0.052, 0.95, 'e'],
  ...[[FL, -0.085, -0.13], [FR, 0.085, -0.13], [BL, -0.088, 0.19], [BR, 0.088, 0.19]].flatMap(([b, x, y]) => [[b, [x, y, 0.16], [b > FR ? 0.066 : 0.056, b > FR ? 0.075 : 0.058, 0.125], 0.046, 0.45, 'l'], [b, [x, y - 0.028, 0.042], [0.057, 0.078, 0.042], 0.026, 0.3, 'l']]),
  [T1, [0, 0.335, 0.435], [0.044, 0.075, 0.05], 0.075, 0.42, 't'], [T2, [0, 0.41, 0.525], [0.046, 0.055, 0.07], 0.085, 0.42, 't'], [T3, [0, 0.40, 0.625], [0.044, 0.050, 0.06], 0.085, 0.40, 't']];
const PIV = { [BODY]: [0, 0.20, 0.30], [HEAD]: [0, -0.20, 0.45], [EL]: [-0.165, -0.25, 0.70], [ER]: [0.165, -0.25, 0.70], [FL]: [-0.085, -0.12, 0.28], [FR]: [0.085, -0.12, 0.28], [BL]: [-0.088, 0.19, 0.28], [BR]: [0.088, 0.19, 0.28], [T1]: [0, 0.29, 0.40], [T2]: [0, 0.385, 0.475], [T3]: [0, 0.41, 0.57], [SC]: [0, -0.20, 0.45], [ST]: [0.06, -0.31, 0.43] };
let mats, uni, TH, vel;
export function makeDog({ U, M, G, mesh, inst, IA, main, shaDog, THREE }) {
  TH = THREE; mats = Array.from({ length: 16 }, () => new THREE.Matrix4()); uni = { uB: { value: mats }, uFW: { value: 1 }, uVel: { value: new THREE.Vector3() }, uBlink: { value: 0 } };
  const r = rng(42), nn = () => { let u = 0; for (let i = 0; i < 6; i++) u += r(); return (u - 3) / 0.707; }, N = 62000, sum = E.reduce((s, e) => s + e[4], 0), Rr = [], Dd = [], Nn = [], Kk = [];
  const eyes = [[-0.080, -0.422, 0.617], [0.080, -0.422, 0.617]];
  for (const [b, c, q, L, w, ty] of E) {
    const n = Math.round(N * w / sum); for (let i = 0; i < n; i++) { let len0 = 1;
      let a = nn(), d = nn(), e = nn(); let l = Math.hypot(a, d, e) || 1; a /= l; d /= l; e /= l; const p = [c[0] + a * q[0], c[1] + d * q[1], c[2] + e * q[2]]; let no = [a / q[0], d / q[1], e / q[2]]; l = Math.hypot(...no); no = no.map((v) => v / l);
      let inn = false; for (const o of E) if (o[1] !== c && o[0] === b && ((p[0] - o[1][0]) / o[2][0]) ** 2 + ((p[1] - o[1][1]) / o[2][1]) ** 2 + ((p[2] - o[1][2]) / o[2][2]) ** 2 < 0.90) inn = true; if (inn) continue;
      if (b === BODY && p[2] > 0.40 && p[1] < -0.12) continue;
      if (b === HEAD && p[2] < 0.475) len0 = 0.45;
      if (b === HEAD) { if (eyes.some((o) => Math.hypot(p[0] - o[0], p[2] - o[2]) < 0.044 && p[1] < -0.36)) continue; if (Math.hypot(p[0], (p[2] - 0.572) * 1.1) < 0.030 && p[1] < -0.46) continue; }
      const cl = [Math.sin(p[0] * 47 + p[2] * 31) + Math.sin(p[1] * 41), Math.sin(p[1] * 53 + p[0] * 29) + Math.sin(p[2] * 37 + 1), Math.sin(p[2] * 43 + p[1] * 23 + 2)].map((v) => v * 0.26); let flow = [0, 0.32, -0.42]; if (b === HEAD) flow = p[1] < -0.36 ? [p[0] * 5, 0.1, p[2] > 0.56 ? 0.35 : -0.55] : [p[0] * 2.2, 0.30, p[2] > 0.70 ? 0.25 : -0.5]; if (ty === 'e' || ty === 'l') flow = [0, 0, -0.9]; if (ty === 't') flow = [0, 0.35, 0.65];
      let dr = no.map((v, i) => v * 0.55 + cl[i] + flow[i] + nn() * 0.15); l = Math.hypot(...dr); dr = dr.map((v) => v / l); let len = L * (0.65 + 0.55 * r()) * len0; if (b === HEAD && p[1] < -0.36 && ty === 'h') len *= 0.62; if (ty === 'h' && p[2] > 0.74) len *= 1.25;
      let k = cream; if (ty === 'e') k = brown; if (ty === 'h') { const m = clamp((p[2] - 0.70) * 4 + Math.abs(p[0]) * 13 - 1.05 - Math.max(0, -p[1] - 0.36) * 4, 0, 1); k = cream.map((v, i) => lerp(v, brown[i], m)); } if (ty === 'b') { const m = clamp(1.25 - Math.hypot((p[0] - 0.05) / 0.17, (p[1] - 0.12) / 0.15, (p[2] - 0.45) / 0.13), 0, 1) * 2.4; k = cream.map((v, i) => lerp(v, brown[i], clamp(m, 0, 1))); } if (ty === 't') k = b === T3 ? cream : [236, 200, 156];
      Rr.push(...p, b); Dd.push(...dr, len); Nn.push(no[0] * 127, no[1] * 127, no[2] * 127, 34 + 22 * r()); Kk.push(...k, r() * 255);
    }
  }
  const n = Rr.length / 4, ord = Uint32Array.from({ length: n }, (_, i) => i); for (let i = n - 1; i > 0; i--) { const j = (r() * (i + 1)) | 0; [ord[i], ord[j]] = [ord[j], ord[i]]; } const sh = (s, T) => { const d = new T(n * 4); for (let i = 0; i < n; i++) for (let k = 0; k < 4; k++) d[i * 4 + k] = s[ord[i] * 4 + k]; return d; };
  const at = { iR: IA(sh(Rr, Float32Array), 4), iD: IA(sh(Dd, Float32Array), 4), iN: IA(sh(Nn, Int8Array), 4, true), iK: IA(sh(Kk, Uint8Array), 4, true) }; const g = inst(4, at), g2 = inst(2, at); g.instanceCount = n; g2.instanceCount = Math.min(n, 16000); mesh(main, g, M(G.furVS, G.furFS, {}, uni), 1); mesh(shaDog, g2, M(G.furVS, G.depthFS, {}, uni));
  // 皮肤、五官、围巾、邮包
  const p = [], nr = [], c = [], a = [], ix = []; let k = 0; const push = (ge, part, col, al, blink = 0, f = null) => { const q = ge.attributes.position, m = ge.attributes.normal, id = ge.index; for (let i = 0; i < q.count; i++) { let v = [q.getX(i), q.getY(i), q.getZ(i)]; const cc = f ? f(v) || col : col; p.push(...v); nr.push(m.getX(i), m.getY(i), m.getZ(i)); c.push(...cc, al * 255); a.push(part, blink); } for (let i = 0; i < (id ? id.count : q.count); i++) ix.push(k + (id ? id.getX(i) : i)); k += q.count; };
  const ell = (ct, q, s = 1, d = 24) => { const g = new THREE.SphereGeometry(1, d, d * 0.7 | 0); g.scale(q[0] * s, q[1] * s, q[2] * s); g.translate(...ct); return g; };
  for (const [b, ct, q, , , ty] of E) push(ell(ct, q, 0.985), b, ty === 'e' ? dark : [226, 206, 178], 0.7, 0, ty === 'h' ? (v) => (v[2] > 0.70 && Math.abs(v[0]) > 0.07 ? [190, 138, 92] : null) : null);
  for (const e of eyes) push(ell(e, [0.033, 0.026, 0.035], 1, 28), HEAD, [26, 16, 14], 0.1, 1); push(ell([0, -0.516, 0.573], [0.037, 0.026, 0.027], 1, 24), HEAD, [30, 20, 20], 0.1);
  push(ell([0, -0.492, 0.505], [0.024, 0.022, 0.030]), HEAD, [226, 112, 116], 0.5);
  { const g = new THREE.TorusGeometry(0.158, 0.046, 16, 64), q = g.attributes.position; g.rotateX(0.42); g.scale(1, 0.92, 1.12); g.translate(0, -0.195, 0.440); g.computeVertexNormals(); push(g, SC, [214, 58, 50], 1); }
  { const g = new THREE.BoxGeometry(0.092, 0.030, 0.20, 8, 2, 12), q = g.attributes.position; for (let i = 0; i < q.count; i++) { const z = q.getZ(i); q.setX(i, q.getX(i) * (1 - z * 0.9)); q.setY(i, q.getY(i) + Math.sin(z * 24) * 0.012); } g.rotateX(-0.12); g.translate(0.070, -0.385, 0.325); g.computeVertexNormals(); push(g, ST, [206, 54, 48], 1); push(ell([0.062, -0.372, 0.425], [0.044, 0.036, 0.040]), SC, [214, 58, 50], 1); }
  const rb = (w, d, h, x, y, z) => { const g = new THREE.BoxGeometry(w, d, h, 6, 6, 6), q = g.attributes.position, m = [w / 2, d / 2, h / 2], R = Math.min(...m) * 0.6; const nr = g.attributes.normal; for (let i = 0; i < q.count; i++) { const v = [q.getX(i), q.getY(i), q.getZ(i)], cc = v.map((t, j) => clamp(t, -m[j] + R, m[j] - R)), dd = v.map((t, j) => t - cc[j]), l = Math.hypot(...dd) || 1; q.setXYZ(i, ...cc.map((t, j) => t + dd[j] / l * R)); nr.setXYZ(i, ...dd.map((t) => t / l)); } g.translate(x, y, z); return g; };
  push(rb(0.085, 0.19, 0.145, -0.222, 0.06, 0.335), BODY, [150, 94, 54], 0.5); push(rb(0.035, 0.20, 0.09, -0.262, 0.06, 0.375), BODY, [178, 116, 68], 0.5); push(ell([-0.283, 0.06, 0.345], [0.010, 0.013, 0.013]), BODY, [236, 200, 100], 0.5);
  { const pts = []; for (let i = 0; i <= 40; i++) { const q = i / 40 * 6.2832; pts.push(new THREE.Vector3(-0.005 + 0.205 * Math.cos(q), 0.02 + 0.09 * Math.sin(q * 1) * -0.6 - 0.03, 0.345 + 0.190 * Math.sin(q))); } const g = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, true), 60, 0.017, 8, true); push(g, BODY, [134, 82, 48], 0.5); }
  push(rb(0.012, 0.15, 0.10, -0.225, 0.055, 0.425), LET, [252, 246, 230], 0.63); push(ell([-0.233, 0.055, 0.425], [0.006, 0.015, 0.015]), LET, [200, 60, 52], 0.5);
  const dg = new THREE.BufferGeometry(); dg.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); dg.setAttribute('normal', new THREE.Float32BufferAttribute(nr, 3)); dg.setAttribute('aC', new THREE.BufferAttribute(new Uint8Array(c), 4, true)); dg.setAttribute('aP', new THREE.Float32BufferAttribute(a, 2)); dg.setIndex(ix); mesh(main, dg, M(G.dogVS, G.dogFS, {}, uni)); mesh(shaDog, dg, M(G.dogVS, G.depthFS, {}, uni));
  window.game.P.fur = (f) => { g.instanceCount = Math.round(n * f); uni.uFW.value = 1.15 / Math.sqrt(f); }; window.game.P.fur(1);
}
const S = { ex: 0, ev: 0, ly: 0, lp: 0, bl: 2, tw: 0 };
export function poseDog(d, cam, U, dt, o) {
  const m4 = () => new TH.Matrix4(), rx = (a) => m4().makeRotationX(a), ry = (a) => m4().makeRotationY(a), rz = (a) => m4().makeRotationZ(a), tr = (x, y, z) => m4().makeTranslation(x, y, z), mul = (...a) => a.reduce((x, y) => x.multiply(y)), at = (b, R, t = [0, 0, 0]) => { const p = PIV[b]; return mul(tr(p[0] + t[0], p[1] + t[1], p[2] + t[2]), R, tr(-p[0], -p[1], -p[2])); };
  const s = ss(0, 1, d.sit), v = clamp(d.spd / 1.25, 0, 1), run = ss(1.5, 2.3, d.spd), ph = d.ph, t = d.t, br = Math.sin(t * 2.2);
  const bob = (Math.abs(Math.sin(ph)) * (0.018 + 0.030 * run) - 0.008) * v, SCALE = 1.17;
  const root = mul(tr(d.p.x, d.p.y, d.p.z), rz(d.yaw), m4().makeScale(SCALE, SCALE, SCALE));
  const pitch = -0.72 * s + run * 0.10 * Math.sin(ph) * v, body = mul(root.clone(), tr(0, -0.06 * s, bob - 0.145 * s), at(BODY, mul(rz(0.05 * Math.sin(ph) * v), rx(pitch), ry(0.035 * Math.sin(ph) * v))));
  mats[BODY].copy(body);
  // 头：保持水平，会看镜头，会左右张望
  const cx = cam.position.x - d.p.x, cy = cam.position.y - d.p.y; let ly = Math.atan2(cx, -cy) - d.yaw; ly = Math.atan2(Math.sin(ly), Math.cos(ly)); const see = d.spd < 0.2 && Math.abs(ly) < 1.5 ? 1 : 0; const lyT = see ? clamp(ly, -0.95, 0.95) * 0.92 : clamp((d.turn || 0) * 0.55, -0.5, 0.5) + 0.16 * Math.sin(t * 0.7); S.ly += (lyT - S.ly) * (1 - Math.exp(-dt * 4)); const tl = see ? 0.16 * Math.sin(t * 0.5 + 1) : 0; S.tl = (S.tl || 0) + (tl - (S.tl || 0)) * (1 - Math.exp(-dt * 3)); S.lp += ((see ? -0.10 : 0.04) - S.lp) * (1 - Math.exp(-dt * 4));
  const head = mul(body.clone(), at(HEAD, mul(rx(-pitch), rz(S.ly), rx(S.lp + 0.05 * Math.sin(ph * 2 + 0.6) * v), ry(S.tl)), [0, 0, 0.012 * br * (1 - v) * 0.3 + 0.02 * s])); mats[HEAD].copy(head);
  // 耳朵有惯性
  const acc = bob * 30 - S.ex * 1; S.ev += (-S.ex * 90 - S.ev * 9 + (d.lb !== undefined ? (bob - d.lb) / Math.max(dt, 0.004) * -14 : 0)) * dt; S.ex = clamp(S.ex + S.ev * dt, -0.6, 0.6); d.lb = bob; const fl = S.ex + run * 0.25;
  mats[EL].copy(mul(head.clone(), at(EL, mul(ry(0.16 + Math.abs(fl) * 0.8), rx(-fl * 0.5 - d.spd * 0.05))))); mats[ER].copy(mul(head.clone(), at(ER, mul(ry(-0.16 - Math.abs(fl) * 0.8), rx(-fl * 0.5 - d.spd * 0.05)))));
  const leg = (b, off, back) => { const A = (0.50 + 0.28 * run) * v, a = A * Math.sin(ph + off), lift = Math.max(0, Math.cos(ph + off)) * (0.040 + 0.03 * run) * v; if (back) return at(b, rx(a * (1 - s) - pitch * (1 - s) * 0.6 + s * -0.62), [Math.sign(PIV[b][0]) * 0.050 * s, -0.045 * s, lift - 0.035 * s]); return at(b, rx(a - pitch * (1 - 0.06 * s)), [0, 0.02 * s, lift - 0.055 * s]); };
  mats[FL].copy(mul(body.clone(), leg(FL, 0))); mats[FR].copy(mul(body.clone(), leg(FR, Math.PI))); mats[BL].copy(mul(body.clone(), leg(BL, Math.PI, 1))); mats[BR].copy(mul(body.clone(), leg(BR, 0, 1)));
  S.tw += dt * (6 + 9 * (see || d.letter > 0 ? 1 : 0.35) + 4 * v); const wg = Math.sin(S.tw) * (0.26 + 0.24 * (see || d.letter > 0 ? 1 : 0)); const t1 = mul(body.clone(), at(T1, mul(rz(wg), rx(0.35 * s)))), t2 = mul(t1.clone(), at(T2, mul(ry(wg * 0.6), rx(0.12)))), t3 = mul(t2.clone(), at(T3, mul(ry(wg * 0.6), rx(0.10)))); mats[T1].copy(t1); mats[T2].copy(t2); mats[T3].copy(t3);
  const sc = mul(body.clone(), at(SC, mul(rx(-pitch * 0.75), rz(S.ly * 0.35)), [0, 0, 0.012 * s])); mats[SC].copy(sc); mats[ST].copy(mul(sc.clone(), at(ST, mul(rx(0.12 * Math.sin(ph * 2) * v - 0.25 * d.spd * 0.3 + 0.04 * Math.sin(t * 1.7) + 0.10 * s), ry(0.10 * Math.sin(ph) * v)))));
  // 信：从包里飞到门上的投信口
  const L = d.letter; if (L >= 1) mats[LET].makeScale(0, 0, 0); else if (L > 0) { const a = new TH.Vector3(-0.225, 0.055, 0.425).applyMatrix4(body), e = ss(0, 1, L), x = lerp(a.x, o.slot[0], e), y = lerp(a.y, o.slot[1] - 0.05, e), z = lerp(a.z, o.slot[2], e) + Math.sin(e * Math.PI) * 0.80; const sz = SCALE * (1 - 0.35 * ss(0.8, 1, L)); mats[LET].copy(mul(tr(x, y, z), rz(Math.PI / 2 * ss(0, 0.7, L) + d.yaw * (1 - e)), rx(e * 6.283), m4().makeScale(sz, sz, sz), tr(0.225, -0.055, -0.425))); } else mats[LET].copy(body);
  S.bl -= dt; if (S.bl < 0) { S.bl = 1.8 + Math.random() * 3.4; S.bt = 0.16; } S.bt = Math.max(0, (S.bt || 0) - dt); uni.uBlink.value = S.bt > 0 ? Math.sin(S.bt / 0.16 * Math.PI) : 0; uni.uVel.value.copy(d.vel);
}

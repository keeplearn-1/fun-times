// 扭扭棒小狗。克里 = 焦糖黄，玫瑰金圆眼镜，红格子领结。
// Pup.front(ctx, x, y, s, 选项) 正面坐着；Pup.side(ctx, x, y, s, 选项) 侧面走路。x,y 是脚底中心，s 是头的半径。
(() => {
  "use strict";
  const PAL = {
    caramel: { b: "#cf8f4d", d: "#a2672f", l: "#e9b578", h: "#f6d3a1", m: "#f3d2a4" },
    milk: { b: "#efe5d3", d: "#cbbb9f", l: "#fbf5e8", h: "#ffffff", m: "#fffaf0" },
    mocha: { b: "#80605a", d: "#5c423e", l: "#a07e76", h: "#bd9c92", m: "#c6a79b" },
    grey: { b: "#a7a9b6", d: "#7d7f8f", l: "#c6c8d2", h: "#e2e3ea", m: "#dfe0e8" },
  };
  const R = 92, cache = new Map();
  function rng(s) { return () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646; }
  // one fuzzy chenille blob, drawn once and reused
  function fuzz(key, rx, ry, pal, seed = 7, spiral = true) {
    const id = key + pal; if (cache.has(id)) return cache.get(id);
    const P = PAL[pal], w = Math.ceil(rx * 2 * R + 44), h = Math.ceil(ry * 2 * R + 44), c = document.createElement("canvas"); c.width = w; c.height = h;
    const g = c.getContext("2d"), r = rng(seed), X = rx * R, Y = ry * R; g.translate(w / 2, h / 2); g.lineCap = "round";
    const gr = g.createRadialGradient(-X * 0.3, -Y * 0.4, 2, 0, 0, Math.max(X, Y) * 1.05); gr.addColorStop(0, P.l); gr.addColorStop(0.6, P.b); gr.addColorStop(1, P.d);
    g.fillStyle = gr; g.beginPath(); g.ellipse(0, 0, X, Y, 0, 0, 7); g.fill();
    const tones = [P.d, P.b, P.b, P.l, P.l, P.h], n = Math.round(X * Y * 0.2 + 260);
    for (let i = 0; i < n; i++) {
      const a = r() * 6.283, k = Math.sqrt(r()), px = Math.cos(a) * X * k, py = Math.sin(a) * Y * k;
      const lit = (-px / X * 0.5 - py / Y * 0.8) * 0.5 + 0.5, ti = Math.min(5, Math.max(0, Math.floor(lit * 5 + (r() - 0.5) * 2.4)));
      const ang = a + (r() - 0.5) * 1.5, L = 6 + r() * 9; g.strokeStyle = tones[ti]; g.globalAlpha = 0.55 + r() * 0.45; g.lineWidth = 1.5 + r() * 1.3;
      g.beginPath(); g.moveTo(px, py); g.lineTo(px + Math.cos(ang) * L, py + Math.sin(ang) * L); g.stroke();
    }
    if (spiral) { g.globalAlpha = 0.2; g.strokeStyle = P.d; g.lineWidth = 3; for (let i = -2; i <= 2; i++) { const y = i * Y * 0.36, hw = X * Math.sqrt(Math.max(0, 1 - (y / Y) ** 2)) * 0.9; g.beginPath(); g.moveTo(-hw, y - Y * 0.07); g.quadraticCurveTo(0, y + Y * 0.22, hw, y - Y * 0.03); g.stroke(); } }
    cache.set(id, c); return c;
  }
  // same blob, but with a soft dark rim behind it so ears and paws read against the body
  const rims = new Map();
  function rim(c, pal) { if (rims.has(c)) return rims.get(c); const o = document.createElement("canvas"); o.width = c.width; o.height = c.height; const q = o.getContext("2d"); q.drawImage(c, 0, 0); q.globalCompositeOperation = "source-in"; q.fillStyle = PAL[pal].d; q.fillRect(0, 0, o.width, o.height); rims.set(c, o); return o; }
  function putRim(g, key, rx, ry, pal, seed, x, y, s, rot) { const c = fuzz(key, rx, ry, pal, seed), a = g.globalAlpha; g.globalAlpha = a * 0.75; put(g, rim(c, pal), x, y + s * 0.045, s * 1.09, rot); g.globalAlpha = a; put(g, c, x, y, s, rot); }
  function put(g, c, x, y, s, rot = 0, sx = 1, sy = 1) { const k = s / R; g.save(); g.translate(x, y); if (rot) g.rotate(rot); g.scale(k * sx, k * sy); g.drawImage(c, -c.width / 2, -c.height / 2); g.restore(); }

  function plaid(g, x, y, w, h) { // red plaid bow tie, unit = px
    g.save(); g.translate(x, y); g.beginPath(); g.moveTo(0, 0); g.bezierCurveTo(-w * 0.4, -h, -w, -h * 0.9, -w, 0); g.bezierCurveTo(-w, h * 0.9, -w * 0.4, h, 0, 0); g.bezierCurveTo(w * 0.4, -h, w, -h * 0.9, w, 0); g.bezierCurveTo(w, h * 0.9, w * 0.4, h, 0, 0); g.closePath();
    g.fillStyle = "#c9303a"; g.fill(); g.save(); g.clip(); g.lineWidth = w * 0.1; g.strokeStyle = "rgba(60,10,20,.45)"; for (const k of [-0.75, -0.35, 0.35, 0.75]) { g.beginPath(); g.moveTo(w * k, -h); g.lineTo(w * k, h); g.stroke(); }
    g.strokeStyle = "rgba(255,240,220,.6)"; g.lineWidth = w * 0.045; for (const k of [-0.55, 0.55]) { g.beginPath(); g.moveTo(w * k, -h); g.lineTo(w * k, h); g.stroke(); } g.beginPath(); g.moveTo(-w, 0); g.lineTo(w, 0); g.stroke(); g.restore();
    g.fillStyle = "#a3212c"; g.beginPath(); g.ellipse(0, 0, w * 0.2, h * 0.5, 0, 0, 7); g.fill(); g.restore();
  }
  function specs(g, x1, x2, y, r) { g.save(); g.lineWidth = r * 0.2; g.strokeStyle = "#e7a48f"; g.fillStyle = "rgba(255,255,255,.14)"; for (const x of [x1, x2]) { g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); g.stroke(); } g.beginPath(); g.moveTo(x1 + r * 0.95, y - r * 0.1); g.quadraticCurveTo((x1 + x2) / 2, y - r * 0.5, x2 - r * 0.95, y - r * 0.1); g.stroke(); g.lineWidth = r * 0.12; g.strokeStyle = "rgba(255,255,255,.6)"; for (const x of [x1, x2]) { g.beginPath(); g.arc(x, y, r * 0.66, 3.6, 4.4); g.stroke(); } g.restore(); }
  function scarf(g, x, y, w, h, tail = 1) { // red-green stripes, white pompoms
    g.save(); g.translate(x, y); const band = (bx, by, bw, bh, n) => { g.save(); g.beginPath(); g.roundRect(bx, by, bw, bh, Math.min(bw, bh) * 0.45); g.clip(); for (let i = 0; i < n; i++) { g.fillStyle = i % 2 ? "#2f7d4f" : "#c9303a"; if (bw > bh) g.fillRect(bx + bw * i / n, by, bw / n + 1, bh); else g.fillRect(bx, by + bh * i / n, bw, bh / n + 1); } g.restore(); };
    band(-w, -h * 0.5, w * 2, h, 8); if (tail) { band(w * 0.25, 0, h * 0.95, h * 2.1 * tail, 5); g.fillStyle = "#fffaf0"; for (const k of [0.1, 0.5, 0.9]) { g.beginPath(); g.arc(w * 0.25 + h * 0.95 * k, h * 2.15 * tail, h * 0.22, 0, 7); g.fill(); } } g.restore();
  }
  function beanie(g, x, y, r, col = "#d9576b") { g.save(); g.translate(x, y); g.fillStyle = col; g.beginPath(); g.moveTo(-r, 0); g.bezierCurveTo(-r, -r * 1.25, r, -r * 1.25, r, 0); g.closePath(); g.fill(); g.strokeStyle = "rgba(255,255,255,.22)"; g.lineWidth = r * 0.08; for (const k of [-0.55, 0, 0.55]) { g.beginPath(); g.moveTo(r * k, -r * 0.1); g.quadraticCurveTo(r * k * 0.8, -r * 0.6, r * k * 0.3, -r * 0.88); g.stroke(); } g.fillStyle = "#fff4e6"; g.beginPath(); g.roundRect(-r * 1.08, -r * 0.16, r * 2.16, r * 0.34, r * 0.17); g.fill(); g.beginPath(); g.arc(0, -r * 1, r * 0.24, 0, 7); g.fill(); g.restore(); }

  function face(g, s, o, dx = 0, dy = 0) { // around head centre
    const mood = o.mood || "calm", ex = s * 0.36, ey = -s * 0.08 + dy, er = s * 0.115, ink = "#2a1a14"; g.lineCap = "round";
    g.fillStyle = g.strokeStyle = ink; g.lineWidth = s * 0.085;
    const shut = o.blink || mood === "happy" || mood === "sleep";
    for (const k of [-1, 1]) { const x = ex * k + dx;
      if (shut) { g.beginPath(); if (mood === "sleep") g.arc(x, ey - s * 0.05, er * 1.15, 0.3, 2.84); else g.arc(x, ey + s * 0.06, er * 1.2, 3.45, 5.97); g.stroke(); }
      else if (mood === "smug") { g.beginPath(); g.arc(x, ey, er, 0, 3.14); g.fill(); g.beginPath(); g.moveTo(x - er * 1.5, ey); g.lineTo(x + er * 1.5, ey); g.stroke(); }
      else { const r = mood === "wow" ? er * 1.35 : er; g.beginPath(); g.arc(x, ey, r, 0, 7); g.fill(); g.fillStyle = "#fff"; g.beginPath(); g.arc(x - r * 0.3, ey - r * 0.35, r * 0.34, 0, 7); g.fill(); g.fillStyle = ink; }
      if (mood === "sad" || mood === "cross") { g.lineWidth = s * 0.07; g.beginPath(); const u = mood === "sad" ? 1 : -1; g.moveTo(x - er * 1.4, ey - s * 0.24 - k * u * s * 0.06); g.lineTo(x + er * 1.4, ey - s * 0.24 + k * u * s * 0.06); g.stroke(); g.lineWidth = s * 0.085; }
    }
  }
  function front(g, x, y, s, o = {}) {
    const pal = o.pal || "caramel", sq = o.squash || 0, T = o.t || 0, br = Math.sin(T * 2.2) * 0.012;
    g.save(); g.translate(x, y); g.scale(1 + sq * 0.5, 1 - sq + br); if (o.lean) g.rotate(o.lean);
    put(g, fuzz("tail", 0.2, 0.46, pal, 3), s * 0.95, -s * 0.75, s, 0.7 + Math.sin(T * (o.wag || 5)) * 0.28);
    put(g, fuzz("body", 0.86, 0.96, pal, 11), 0, -s * 0.9, s);
    putRim(g, "foot", 0.36, 0.24, pal, 5, -s * 0.46, -s * 0.16, s, 0); putRim(g, "foot", 0.36, 0.24, pal, 5, s * 0.46, -s * 0.16, s, 0);
    const hy = -s * 2.35 + (o.nod || 0) * s * 0.2, lx = (o.look ? o.look[0] : 0) * s * 0.12, ly = (o.look ? o.look[1] : 0) * s * 0.1;
    if (o.scarf) scarf(g, 0, -s * 1.55, s * 0.82, s * 0.36);
    g.save(); g.translate(lx * 0.5, hy); g.rotate(o.tilt || 0);
    const flap = (o.ears || 0) * 0.8;
    put(g, fuzz("head", 1.04, 0.94, pal, 31), 0, 0, s);
    putRim(g, "ear", 0.33, 0.66, pal, 21, -s * 0.98, s * 0.1, s, 0.26 + flap); putRim(g, "ear", 0.33, 0.66, pal, 21, s * 0.98, s * 0.1, s, -0.26 - flap);
    put(g, fuzz("muzz", 0.44, 0.32, pal === "caramel" ? "milk" : pal, 41, false), lx, s * 0.36 + ly, s, 0, 1, 1);
    face(g, s, o, lx, ly);
    g.fillStyle = "#2a1a14"; g.beginPath(); g.ellipse(lx, s * 0.22 + ly, s * 0.15, s * 0.11, 0, 0, 7); g.fill(); g.fillStyle = "rgba(255,255,255,.5)"; g.beginPath(); g.ellipse(lx - s * 0.04, s * 0.18 + ly, s * 0.05, s * 0.03, 0, 0, 7); g.fill();
    const m = o.mouth || 0; g.strokeStyle = "#2a1a14"; g.lineWidth = s * 0.055;
    if (m > 0.05) { g.fillStyle = "#7a2430"; g.beginPath(); g.ellipse(lx, s * 0.47 + ly + m * s * 0.12, s * (0.12 + m * 0.08), s * (0.05 + m * 0.2), 0, 0, 7); g.fill(); g.fillStyle = "#f08a93"; g.beginPath(); g.ellipse(lx, s * 0.53 + ly + m * s * 0.2, s * 0.1, s * 0.07 * (0.4 + m), 0, 0, 7); g.fill(); }
    else { g.beginPath(); const u = o.mood === "sad" ? -1 : 1; g.moveTo(lx - s * 0.17, s * 0.42 + ly + (u < 0 ? s * 0.07 : 0)); g.quadraticCurveTo(lx - s * 0.08, s * (0.42 + 0.1 * u) + ly + (u < 0 ? s * 0.07 : 0), lx, s * 0.41 + ly); g.quadraticCurveTo(lx + s * 0.08, s * (0.42 + 0.1 * u) + ly + (u < 0 ? s * 0.07 : 0), lx + s * 0.17, s * 0.42 + ly + (u < 0 ? s * 0.07 : 0)); g.stroke(); }
    if (o.blush) { g.fillStyle = "rgba(240,110,110,.35)"; for (const k of [-1, 1]) { g.beginPath(); g.ellipse(k * s * 0.64 + lx, s * 0.24, s * 0.16, s * 0.1, 0, 0, 7); g.fill(); } }
    if (o.glasses) specs(g, -s * 0.36 + lx, s * 0.36 + lx, -s * 0.07 + ly, s * 0.28);
    if (o.hat) beanie(g, 0, -s * 0.6, s * 0.78, o.hat === true ? undefined : o.hat);
    g.restore();
    if (o.tie) plaid(g, 0, -s * 1.46, s * 0.42, s * 0.22);
    const paw = (k, lift) => { const a = lift || 0; putRim(g, "arm", 0.22, 0.5, pal, 51, k * s * (0.62 + a * 0.62), -s * (0.8 + a * 1.1), s, k * (-0.2 + a * 0.75)); };
    if (!o.noPaws) { paw(-1, o.pawL); paw(1, o.pawR); }
    g.restore();
  }
  function side(g, x, y, s, o = {}) {
    const pal = o.pal || "caramel", w = o.walk || 0, T = o.t || 0, dir = o.dir || 1, hop = o.still ? 0 : Math.abs(Math.sin(w)) * s * 0.12;
    g.save(); g.translate(x, y - hop); g.scale(dir, 1); if (o.rot) g.rotate(o.rot);
    const leg = (lx, ph, far) => { const a = o.still ? 0 : Math.sin(w + ph) * 0.55; g.save(); if (far) g.filter = "none"; put(g, fuzz("leg", 0.19, 0.46, pal, 61), lx + Math.sin(a) * -s * 0.3, -s * 0.42 + hop * 0.4, s, a); g.restore(); };
    put(g, fuzz("tail", 0.2, 0.46, pal, 3), -s * 1.18, -s * 1.42, s, -0.7 + Math.sin(T * (o.wag || 9)) * 0.3);
    leg(-s * 0.62, 3.14, 1); leg(s * 0.5, 0, 1);
    put(g, fuzz("trunk", 1.08, 0.58, pal, 71), 0, -s * 1.05, s);
    leg(-s * 0.5, 0); leg(s * 0.62, 3.14);
    if (o.scarf) scarf(g, s * 0.78, -s * 1.42, s * 0.46, s * 0.3, 0.8);
    g.save(); g.translate(s * 1.08, -s * 1.95 + (o.nod || 0) * s * 0.2); g.rotate(o.tilt || 0); const k = 0.8;
    put(g, fuzz("head", 1.04, 0.94, pal, 31), 0, 0, s * k * 0.9);
    put(g, fuzz("muzz", 0.44, 0.32, pal === "caramel" ? "milk" : pal, 41, false), s * 0.5, s * 0.24, s * 0.9);
    g.fillStyle = "#2a1a14"; g.beginPath(); g.ellipse(s * 0.86, s * 0.14, s * 0.12, s * 0.1, 0, 0, 7); g.fill();
    g.strokeStyle = "#2a1a14"; g.lineCap = "round"; g.lineWidth = s * 0.075; const ex = s * 0.3, ey = -s * 0.1;
    if (o.blink || o.mood === "happy") { g.beginPath(); g.arc(ex, ey + s * 0.05, s * 0.11, 3.45, 5.97); g.stroke(); } else { g.beginPath(); g.arc(ex, ey, s * (o.mood === "wow" ? 0.13 : 0.1), 0, 7); g.fill(); g.fillStyle = "#fff"; g.beginPath(); g.arc(ex - s * 0.03, ey - s * 0.035, s * 0.035, 0, 7); g.fill(); }
    if (o.mouth) { g.fillStyle = "#7a2430"; g.beginPath(); g.ellipse(s * 0.58, s * 0.46, s * 0.13, s * 0.12 * o.mouth, 0, 0, 7); g.fill(); }
    if (o.glasses) { g.lineWidth = s * 0.055; g.strokeStyle = "#e7a48f"; g.fillStyle = "rgba(255,255,255,.16)"; g.beginPath(); g.arc(ex, ey, s * 0.24, 0, 7); g.fill(); g.stroke(); g.beginPath(); g.moveTo(ex - s * 0.24, ey); g.lineTo(-s * 0.35, ey - s * 0.06); g.stroke(); }
    putRim(g, "ear", 0.33, 0.66, pal, 21, -s * 0.4, s * 0.12, s * 0.82, 0.25 + (o.ears || 0) + Math.sin(w * 2) * (o.still ? 0 : 0.08));
    if (o.hat) beanie(g, -s * 0.05, -s * 0.46, s * 0.6, o.hat === true ? undefined : o.hat);
    g.restore();
    if (o.tie) plaid(g, s * 0.92, -s * 1.28, s * 0.3, s * 0.17);
    g.restore();
  }
  const KELI = { pal: "caramel", glasses: true, tie: true };
  const YOU = { pal: "milk", hat: true };
  window.Pup = { front, side, fuzz, put, putRim, plaid, scarf, beanie, specs, PAL, KELI, YOU };
})();

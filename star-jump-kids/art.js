// 画：带脸的星星、小兔子、星座。全部用代码画。
(() => {
  "use strict";
  const INK = "#3b2a3f", COL = { hand: ["#8cc4ff", "#e6f2ff", "#4f8fe0"], jump: ["#ffd86b", "#fff6cf", "#e0a020"], big: ["#ffd86b", "#fffbe6", "#e88a3c"] }, TINY = ["#ffd86b", "#8cc4ff", "#ff9ec0", "#8ff0c4", "#c9a7ff"];
  const D = Math.min(2, window.devicePixelRatio || 1), cache = new Map();
  function sprite(key, size, fn) { const q = size > 100 ? 40 : 12, s = Math.max(q, Math.ceil(size / q) * q), k = key + s; if (cache.has(k)) return cache.get(k); if (cache.size > 90) cache.clear(); const c = document.createElement("canvas"); c.width = c.height = Math.ceil(s * D); const g = c.getContext("2d"); g.scale(D, D); g.translate(s / 2, s / 2); fn(g, s); c.s = s; cache.set(k, c); return c; }
  function put(g, c, x, y, size, rot = 0) { if (!(size > 0.5)) return; g.save(); g.translate(x, y); if (rot) g.rotate(rot); g.drawImage(c, -size / 2, -size / 2, size, size); g.restore(); }
  function starShape(g, r, inner = 0.56) { g.beginPath(); for (let i = 0; i < 10; i++) { const a = (i * Math.PI) / 5 - Math.PI / 2, q = i % 2 ? r * inner : r; g[i ? "lineTo" : "moveTo"](Math.cos(a) * q, Math.sin(a) * q); } g.closePath(); }
  function plump(g, r, col) { g.lineJoin = "round"; g.strokeStyle = col[2]; g.lineWidth = r * 0.44; starShape(g, r * 0.8); g.stroke(); const f = g.createRadialGradient(-r * 0.25, -r * 0.3, 1, 0, 0, r); f.addColorStop(0, col[1]); f.addColorStop(1, col[0]); g.fillStyle = f; g.strokeStyle = f; g.lineWidth = r * 0.3; g.stroke(); g.fill(); }
  function face(g, r, shut) {
    g.fillStyle = INK; g.strokeStyle = INK; g.lineCap = "round"; g.lineWidth = r * 0.07;
    for (const s of [-1, 1]) { g.beginPath(); if (shut) { g.arc(s * r * 0.26, -r * 0.04, r * 0.11, 0.2, Math.PI - 0.2); g.stroke(); } else { g.arc(s * r * 0.26, -r * 0.02, r * 0.1, 0, 7); g.fill(); g.fillStyle = "#fff"; g.beginPath(); g.arc(s * r * 0.26 + r * 0.03, -r * 0.06, r * 0.035, 0, 7); g.fill(); g.fillStyle = INK; } }
    g.beginPath(); g.arc(0, r * 0.12, r * 0.13, 0.25, Math.PI - 0.25); g.stroke(); g.fillStyle = "rgba(255,120,150,.55)"; for (const s of [-1, 1]) { g.beginPath(); g.ellipse(s * r * 0.44, r * 0.16, r * 0.1, r * 0.065, 0, 0, 7); g.fill(); }
  }
  function ear(g, r, s) { g.save(); g.translate(s * r * 0.34, -r * 0.62); g.rotate(s * 0.2); g.fillStyle = "#fff"; g.strokeStyle = "#e0a020"; g.lineWidth = r * 0.07; g.beginPath(); g.ellipse(0, -r * 0.42, r * 0.2, r * 0.52, 0, 0, 7); g.fill(); g.stroke(); g.fillStyle = "#ffb3c6"; g.beginPath(); g.ellipse(0, -r * 0.36, r * 0.09, r * 0.34, 0, 0, 7); g.fill(); g.restore(); }
  function mitt(g, r, s) { g.save(); g.translate(s * r * 1.02, -r * 0.42); g.rotate(s * 0.35); g.fillStyle = "#fff"; g.strokeStyle = "#4f8fe0"; g.lineWidth = r * 0.07; g.beginPath(); g.ellipse(0, 0, r * 0.2, r * 0.25, 0, 0, 7); g.fill(); g.stroke(); g.beginPath(); g.ellipse(-s * r * 0.2, r * 0.05, r * 0.09, r * 0.13, s * 0.7, 0, 7); g.fill(); g.stroke(); g.restore(); }
  function star(g, s, t) { // 一颗要接的星星
    const r = s.r, look = s.look || "hand", col = COL[look] || COL.hand, z = sprite("s" + look, r * 5, (q, S) => { const R = S / 5, gl = q.createRadialGradient(0, 0, R * 0.4, 0, 0, R * 2.3); gl.addColorStop(0, col[0] + "aa"); gl.addColorStop(1, col[0] + "00"); q.fillStyle = gl; q.beginPath(); q.arc(0, 0, R * 2.3, 0, 7); q.fill(); if (look !== "hand") { ear(q, R, -1); ear(q, R, 1); } plump(q, R, col); if (look === "hand") { mitt(q, R, -1); mitt(q, R, 1); } face(q, R); });
    put(g, z, s.x, s.y, r * 5, Math.sin(t / 420 + (s.spin || 0)) * 0.12);
  }
  function tiny(g, s, t) { const c = TINY[s.c % 5], z = sprite("t" + (s.c % 5), s.r * 4, (q, S) => { const R = S / 4, gl = q.createRadialGradient(0, 0, 0, 0, 0, R * 1.9); gl.addColorStop(0, c + "88"); gl.addColorStop(1, c + "00"); q.fillStyle = gl; q.beginPath(); q.arc(0, 0, R * 1.9, 0, 7); q.fill(); q.lineJoin = "round"; q.fillStyle = q.strokeStyle = c; q.lineWidth = R * 0.35; starShape(q, R * 0.85); q.stroke(); q.fill(); q.fillStyle = "rgba(255,255,255,.6)"; q.beginPath(); q.arc(-R * 0.22, -R * 0.25, R * 0.18, 0, 7); q.fill(); }); put(g, z, s.x, s.y, s.r * 4, s.spin + t / 700); }

  // ---------- 小兔子：站在角落里做给她看 ----------
  function bunny(g, x, y, s, mode, t) {
    const beat = t / 1000, hop = mode === "jump" ? Math.abs(Math.sin(beat * 4.2)) : mode === "party" ? Math.abs(Math.sin(beat * 6)) * 0.6 : 0, br = mode === "breath" ? 1 + Math.sin(beat * 1.6) * 0.06 : 1, kick = mode === "kick" ? Math.max(0, Math.sin(beat * 5)) : 0, sleep = mode === "sleep";
    const up = mode === "reach" ? [0.5 + 0.5 * Math.sin(beat * 5), 0.5 - 0.5 * Math.sin(beat * 5)] : mode === "wave" ? [0, 0.7 + 0.3 * Math.sin(beat * 9)] : mode === "jump" || mode === "party" ? [hop, hop] : mode === "breath" ? [0.3, 0.3] : mode === "freeze" ? [0.9, 0.1] : [0, 0];
    g.save(); g.translate(x, y); g.fillStyle = "rgba(30,20,48,.3)"; g.beginPath(); g.ellipse(0, 0, s * 0.26 * (1 - hop * 0.35), s * 0.05, 0, 0, 7); g.fill(); g.translate(0, -hop * s * 0.32); g.scale(br, br); if (mode === "party") g.rotate(Math.sin(beat * 6) * 0.1);
    const O = "#a5788f"; g.lineWidth = s * 0.022; g.strokeStyle = O; g.lineCap = "round"; const el = (a, b, c, d, r = 0, f = "#fff") => { g.fillStyle = f; g.beginPath(); g.ellipse(a * s, b * s, c * s, d * s, r, 0, 7); g.fill(); g.stroke(); };
    el(-0.12, -0.04, 0.1, 0.055); if (kick) el(0.14 + kick * 0.2, -0.06 - kick * 0.16, 0.1, 0.055, -0.6 * kick); else el(0.12, -0.04, 0.1, 0.055);
    for (const k of [-1, 1]) { g.save(); g.translate(k * s * 0.1, -s * 0.66); g.rotate(k * (0.14 + hop * 0.2 + (sleep ? 0.9 : 0))); el(0, -0.16, 0.058, 0.18); g.lineWidth = 0.001; el(0, -0.14, 0.026, 0.12, 0, "#ffb3c6"); g.lineWidth = s * 0.022; g.restore(); }
    el(0, -0.2, 0.19, 0.19); [-1, 1].forEach((k, i) => { const a = up[i]; g.save(); g.translate(k * s * 0.17, -s * 0.28); g.rotate(k * (-0.5 - a * 2.1)); el(0, 0.09, 0.05, 0.11); g.restore(); });
    el(0, -0.52, 0.22, 0.19); g.fillStyle = "#ffb3c6"; for (const k of [-1, 1]) { g.beginPath(); g.ellipse(k * s * 0.13, -s * 0.47, s * 0.035, s * 0.022, 0, 0, 7); g.fill(); }
    g.fillStyle = g.strokeStyle = INK; for (const k of [-1, 1]) { g.beginPath(); if (sleep || mode === "breath") { g.arc(k * s * 0.085, -s * 0.535, s * 0.03, 0.2, 2.9); g.stroke(); } else { g.arc(k * s * 0.085, -s * 0.53, s * 0.024, 0, 7); g.fill(); } } g.beginPath(); g.arc(0, -s * 0.48, s * 0.032, 0.2, 2.9); g.stroke();
    g.restore();
  }

  // ---------- 星座：每个 15 颗，按顺序连起来 ----------
  const half = (c, L) => [c, ...L, ...L.slice().reverse().map(([x, y]) => [100 - x, y])];
  const SKY = [
    { name: "小兔子", tint: "#ffd1e0", eyes: [[38, 60], [62, 60]], mouth: [50, 69], pts: half([50, 93], [[28, 86], [15, 68], [20, 49], [32, 40], [22, 13], [34, 6], [44, 36]]) },
    { name: "小猫", tint: "#ffdca8", eyes: [[36, 52], [64, 52]], mouth: [50, 64], pts: half([50, 93], [[30, 88], [14, 72], [10, 52], [12, 30], [15, 8], [29, 20], [41, 27]]) },
    { name: "蝴蝶", tint: "#d9ccff", eyes: [[45, 52], [55, 52]], mouth: [50, 58], pts: half([50, 40], [[37, 18], [16, 12], [6, 32], [16, 50], [18, 74], [33, 87], [46, 70]]) },
    { name: "小鱼", tint: "#bfe6ff", eyes: [[27, 47]], mouth: [15, 56], pts: [[6, 52], [18, 37], [34, 28], [46, 13], [56, 28], [70, 41], [92, 24], [85, 50], [92, 78], [70, 62], [56, 74], [48, 88], [38, 77], [24, 71], [12, 63]] },
    { name: "小房子", tint: "#ffe3b0", eyes: [[36, 54], [64, 54]], mouth: [50, 56], pts: half([50, 8], [[29, 27], [8, 46], [20, 47], [20, 69], [20, 91], [41, 91], [41, 68]]) },
    { name: "小狗", tint: "#f3d3b8", eyes: [[39, 48], [61, 48]], mouth: [50, 62], pts: half([50, 94], [[34, 88], [26, 70], [15, 77], [6, 57], [12, 33], [28, 19], [42, 14]]) },
  ];
  function sky(g, no, x, y, size, lit, t, whole = 0) { // whole 0..1：整只亮起来
    const S = SKY[no % SKY.length], k = size / 100, p = S.pts.map(([a, b]) => [x + a * k, y + b * k]); g.save(); g.lineJoin = g.lineCap = "round";
    if (whole) { g.beginPath(); p.forEach(([a, b], i) => g[i ? "lineTo" : "moveTo"](a, b)); g.closePath(); g.globalAlpha = whole * 0.9; g.fillStyle = S.tint; g.strokeStyle = S.tint; g.lineWidth = size * 0.05; g.stroke(); g.fill(); g.fillStyle = g.strokeStyle = INK; g.lineWidth = size * 0.016; for (const [a, b] of S.eyes) { g.beginPath(); g.arc(x + a * k, y + b * k, size * 0.036, 0.15, Math.PI - 0.15); g.stroke(); } g.beginPath(); g.arc(x + S.mouth[0] * k, y + S.mouth[1] * k - size * 0.02, size * 0.035, 0.3, Math.PI - 0.3); g.stroke(); g.globalAlpha = 1; }
    g.strokeStyle = "rgba(255,246,207,.85)"; g.lineWidth = Math.max(1.5, size * 0.013); g.beginPath(); for (let i = 1; i < Math.min(lit, p.length); i++) { g.moveTo(...p[i - 1]); g.lineTo(...p[i]); } if (lit >= p.length) { g.moveTo(...p[p.length - 1]); g.lineTo(...p[0]); } g.stroke();
    p.forEach(([a, b], i) => { if (i < lit) tiny(g, { x: a, y: b, r: Math.max(5.5, size * 0.042) * (1 + 0.1 * Math.sin(t / 300 + i)), c: 0, spin: i }, 0); else { g.fillStyle = "rgba(255,255,255,.45)"; g.beginPath(); g.arc(a, b, Math.max(1.8, size * 0.012), 0, 7); g.fill(); } }); g.restore();
  }
  window.KidArt = { star, tiny, bunny, sky, SKY, TINY, dot: (no, i, x, y, size) => { const q = SKY[no % SKY.length].pts[i]; return { x: x + q[0] * size / 100, y: y + q[1] * size / 100 }; } };
})();

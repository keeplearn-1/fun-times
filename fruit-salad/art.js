// 水果沙拉店的画：水果、客人、碗、店面、收工照片。全部用代码画。
(() => {
  "use strict";
  const INK = "#45283a", TAU = Math.PI * 2;
  const FONT = 'KuaiLe, "PingFang SC", "Microsoft YaHei", "Noto Sans SC", system-ui, sans-serif';
  const NUM = 'ui-rounded, "Arial Rounded MT Bold", "PingFang SC", system-ui, sans-serif';
  const mk = (w, h) => { const c = document.createElement("canvas"); c.width = Math.max(1, Math.ceil(w)); c.height = Math.max(1, Math.ceil(h)); return c; };
  const rng = (s) => () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646;

  // ---------- fruit: everything is drawn in a circle of radius 1 ----------
  const circ = (g, r = 1, x = 0, y = 0) => { g.beginPath(); g.arc(x, y, r, 0, TAU); };
  const leaf = (g, x, y, a, l, w, c = "#4fae5b") => { g.save(); g.translate(x, y); g.rotate(a); g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(l * 0.45, -w, l, 0); g.quadraticCurveTo(l * 0.45, w, 0, 0); g.fillStyle = c; g.fill(); g.lineWidth = 0.05; g.strokeStyle = INK; g.stroke(); g.restore(); };
  const GR = [[-0.5, -0.42], [0, -0.5], [0.5, -0.42], [-0.27, 0.02], [0.27, 0.02], [0, 0.46]];
  const F = {
    strawberry: { name: "草莓", mw: "个", col: "#f2384c", juice: "#ff5a6b",
      path: (g) => { g.beginPath(); g.moveTo(0, 1); g.bezierCurveTo(-0.55, 0.85, -1, 0.1, -0.86, -0.35); g.bezierCurveTo(-0.7, -0.82, -0.25, -0.78, 0, -0.62); g.bezierCurveTo(0.25, -0.78, 0.7, -0.82, 0.86, -0.35); g.bezierCurveTo(1, 0.1, 0.55, 0.85, 0, 1); g.closePath(); },
      deco: (g) => { g.fillStyle = "#ffe08a"; for (const [x, y] of [[-0.45, -0.2], [0, -0.22], [0.45, -0.2], [-0.24, 0.12], [0.24, 0.12], [-0.42, 0.34], [0, 0.42], [0.42, 0.34], [-0.16, 0.7], [0.16, 0.7]]) { g.beginPath(); g.ellipse(x, y, 0.045, 0.08, 0, 0, TAU); g.fill(); } },
      top: (g) => { for (const a of [-2.85, -2.2, -1.57, -0.94, -0.29]) leaf(g, 0, -0.66, a, 0.5, 0.2); },
      inner: (g, P) => { g.fillStyle = "#ff8d97"; P(g); g.fill(); g.save(); g.scale(0.55, 0.6); g.fillStyle = "#ffe3df"; P(g); g.fill(); g.restore(); } },
    banana: { name: "香蕉", mw: "根", col: "#ffd334", juice: "#fff0ae",
      path: (g) => { g.beginPath(); g.moveTo(-0.92, -0.62); g.bezierCurveTo(-0.92, 0.38, 0, 1.12, 0.98, 0.62); g.bezierCurveTo(1.08, 0.55, 1.04, 0.36, 0.9, 0.34); g.bezierCurveTo(0.3, 0.3, -0.26, -0.1, -0.52, -0.78); g.bezierCurveTo(-0.6, -0.95, -0.92, -0.9, -0.92, -0.62); g.closePath(); },
      deco: (g) => { g.strokeStyle = "rgba(190,120,10,.55)"; g.lineWidth = 0.06; g.beginPath(); g.moveTo(-0.74, -0.56); g.bezierCurveTo(-0.66, 0.2, 0.1, 0.8, 0.86, 0.5); g.stroke(); g.fillStyle = "#7b4a22"; g.beginPath(); g.ellipse(0.97, 0.48, 0.08, 0.14, 0.2, 0, TAU); g.fill(); },
      top: (g) => { g.save(); g.translate(-0.73, -0.82); g.rotate(-0.25); g.fillStyle = "#8a5a24"; g.strokeStyle = INK; g.lineWidth = 0.06; g.beginPath(); g.rect(-0.13, -0.26, 0.26, 0.28); g.fill(); g.stroke(); g.restore(); },
      inner: (g, P) => { g.fillStyle = "#fff4cb"; P(g); g.fill(); },
      slice: (g) => { circ(g, 0.86); g.fillStyle = "#ffd334"; g.fill(); circ(g, 0.74); g.fillStyle = "#fff4cb"; g.fill(); g.fillStyle = "#d9b46a"; for (let i = 0; i < 3; i++) { const a = i * TAU / 3 + 0.4; g.beginPath(); g.ellipse(Math.cos(a) * 0.24, Math.sin(a) * 0.24, 0.12, 0.05, a, 0, TAU); g.fill(); } } },
    orange: { name: "橙子", mw: "个", col: "#ff9526", juice: "#ffb347", path: (g) => circ(g, 0.94),
      deco: (g) => { g.fillStyle = "rgba(200,90,0,.35)"; for (let i = 0; i < 12; i++) { circ(g, 0.035, Math.cos(i * 2.4) * (0.25 + (i % 4) * 0.15), Math.sin(i * 2.4) * (0.25 + (i % 4) * 0.15)); g.fill(); } },
      top: (g) => { leaf(g, 0.02, -0.86, -0.45, 0.52, 0.2); circ(g, 0.08, 0, -0.86); g.fillStyle = "#3f7d3f"; g.fill(); },
      inner: (g, P) => { g.fillStyle = "#fff0cf"; P(g); g.fill(); g.fillStyle = "#ffab3d"; for (let i = 0; i < 8; i++) { const a = i * TAU / 8 + 0.2; g.beginPath(); g.moveTo(Math.cos(a) * 0.1, Math.sin(a) * 0.1); g.lineTo(Math.cos(a - 0.32) * 0.78, Math.sin(a - 0.32) * 0.78); g.quadraticCurveTo(Math.cos(a) * 0.88, Math.sin(a) * 0.88, Math.cos(a + 0.32) * 0.78, Math.sin(a + 0.32) * 0.78); g.closePath(); g.fill(); } } },
    apple: { name: "青苹果", mw: "个", col: "#9ad24a", juice: "#e4f3a6",
      path: (g) => { g.beginPath(); g.moveTo(0, -0.62); g.bezierCurveTo(0.3, -0.95, 1, -0.8, 0.98, -0.05); g.bezierCurveTo(0.96, 0.6, 0.5, 1, 0.2, 0.92); g.bezierCurveTo(0.07, 0.88, -0.07, 0.88, -0.2, 0.92); g.bezierCurveTo(-0.5, 1, -0.96, 0.6, -0.98, -0.05); g.bezierCurveTo(-1, -0.8, -0.3, -0.95, 0, -0.62); g.closePath(); },
      deco: () => {}, top: (g) => { g.strokeStyle = "#7b4a22"; g.lineWidth = 0.11; g.lineCap = "round"; g.beginPath(); g.moveTo(0, -0.56); g.quadraticCurveTo(0.02, -0.85, 0.14, -1.02); g.stroke(); leaf(g, 0.08, -0.8, -0.2, 0.55, 0.2); },
      inner: (g, P) => { g.fillStyle = "#fffbe4"; P(g); g.fill(); g.fillStyle = "#7b4a22"; for (const s of [-1, 1]) { g.beginPath(); g.ellipse(s * 0.16, 0.08, 0.07, 0.13, s * 0.3, 0, TAU); g.fill(); } } },
    kiwi: { name: "奇异果", mw: "个", col: "#a5794a", juice: "#a6df5a", path: (g) => { g.beginPath(); g.ellipse(0, 0, 0.98, 0.82, 0, 0, TAU); },
      deco: (g) => { g.strokeStyle = "rgba(80,48,20,.45)"; g.lineWidth = 0.035; for (let i = 0; i < 26; i++) { const a = i * 2.4, d = Math.sqrt(i / 26) * 0.78; g.beginPath(); g.moveTo(Math.cos(a) * d, Math.sin(a) * d * 0.85); g.lineTo(Math.cos(a) * d + 0.05, Math.sin(a) * d * 0.85 + 0.08); g.stroke(); } }, top: () => {},
      inner: (g, P) => { g.fillStyle = "#8ed23f"; P(g); g.fill(); g.fillStyle = "#f6fbd9"; g.beginPath(); g.ellipse(0, 0, 0.3, 0.25, 0, 0, TAU); g.fill(); g.fillStyle = "#2a2417"; for (let i = 0; i < 14; i++) { const a = i * TAU / 14; g.beginPath(); g.ellipse(Math.cos(a) * 0.46, Math.sin(a) * 0.39, 0.07, 0.035, a, 0, TAU); g.fill(); } } },
    grape: { name: "葡萄", mw: "串", col: "#8d5bd0", juice: "#b78bee", path: (g) => { g.beginPath(); for (const [x, y] of GR) { g.moveTo(x + 0.4, y); g.arc(x, y, 0.4, 0, TAU); } },
      deco: (g) => { for (const [x, y] of GR) { circ(g, 0.37, x, y); g.fillStyle = "#8d5bd0"; g.fill(); g.strokeStyle = INK; g.lineWidth = 0.05; g.stroke(); circ(g, 0.09, x - 0.13, y - 0.13); g.fillStyle = "rgba(255,255,255,.75)"; g.fill(); } },
      top: (g) => { g.strokeStyle = "#7b4a22"; g.lineWidth = 0.1; g.lineCap = "round"; g.beginPath(); g.moveTo(0, -0.8); g.lineTo(0.06, -1.05); g.stroke(); leaf(g, 0.02, -0.86, -0.15, 0.6, 0.26); leaf(g, 0, -0.86, 3.3, 0.5, 0.22); },
      inner: (g) => { for (const [x, y] of GR) { circ(g, 0.36, x, y); g.fillStyle = "#cfe6a0"; g.fill(); g.strokeStyle = "#8d5bd0"; g.lineWidth = 0.07; g.stroke(); } },
      slice: (g) => { circ(g, 0.7); g.fillStyle = "#8d5bd0"; g.fill(); circ(g, 0.17, -0.24, -0.24); g.fillStyle = "rgba(255,255,255,.7)"; g.fill(); } },
    peach: { name: "桃子", mw: "个", col: "#ff9f8f", juice: "#ffc9a8", path: (g) => { g.beginPath(); g.moveTo(0, 0.95); g.bezierCurveTo(-0.6, 0.85, -1, 0.35, -0.94, -0.15); g.bezierCurveTo(-0.86, -0.75, -0.3, -0.85, 0, -0.66); g.bezierCurveTo(0.3, -0.85, 0.86, -0.75, 0.94, -0.15); g.bezierCurveTo(1, 0.35, 0.6, 0.85, 0, 0.95); g.closePath(); },
      deco: (g) => { g.fillStyle = "rgba(240,70,90,.28)"; g.beginPath(); g.ellipse(0.42, 0.1, 0.45, 0.55, 0.3, 0, TAU); g.fill(); g.strokeStyle = "rgba(170,50,60,.55)"; g.lineWidth = 0.06; g.beginPath(); g.moveTo(0, -0.62); g.quadraticCurveTo(-0.34, 0, -0.06, 0.6); g.stroke(); },
      top: (g) => { leaf(g, 0, -0.7, -0.35, 0.62, 0.22); leaf(g, 0, -0.7, 3.5, 0.5, 0.19); },
      inner: (g, P) => { g.fillStyle = "#ffe1a6"; P(g); g.fill(); g.fillStyle = "#b5583a"; g.beginPath(); g.ellipse(0, 0.05, 0.26, 0.34, 0, 0, TAU); g.fill(); } },
    coconut: { name: "椰子", mw: "个", col: "#94603a", juice: "#f4fbff", path: (g) => circ(g, 0.95),
      deco: (g) => { g.strokeStyle = "rgba(60,32,16,.5)"; g.lineWidth = 0.045; g.lineCap = "round"; for (let i = 0; i < 34; i++) { const a = i * 2.4, d = Math.sqrt(i / 34) * 0.82, x = Math.cos(a) * d, y = Math.sin(a) * d; g.beginPath(); g.moveTo(x, y); g.lineTo(x + 0.03, y + 0.13); g.stroke(); } g.fillStyle = "#3a2016"; for (const [x, y] of [[-0.2, -0.42], [0.2, -0.42], [0, -0.14]]) { circ(g, 0.1, x, y); g.fill(); } }, top: () => {},
      inner: (g) => { circ(g, 0.9); g.fillStyle = "#fffdf6"; g.fill(); circ(g, 0.56); g.fillStyle = "#dff1f0"; g.fill(); g.fillStyle = "rgba(255,255,255,.9)"; g.beginPath(); g.ellipse(-0.18, -0.2, 0.2, 0.1, -0.6, 0, TAU); g.fill(); } },
    pineapple: { name: "菠萝", mw: "个", col: "#f6b52e", juice: "#ffe36e", path: (g) => { g.beginPath(); g.ellipse(0, 0.2, 0.74, 0.84, 0, 0, TAU); },
      deco: (g) => { g.save(); F.pineapple.path(g); g.clip(); g.strokeStyle = "rgba(150,85,10,.6)"; g.lineWidth = 0.05; for (let i = -5; i <= 5; i++) { g.beginPath(); g.moveTo(i * 0.3 - 1, -0.8); g.lineTo(i * 0.3 + 1, 1.2); g.stroke(); g.beginPath(); g.moveTo(i * 0.3 + 1, -0.8); g.lineTo(i * 0.3 - 1, 1.2); g.stroke(); } g.restore(); },
      top: (g) => { for (const [a, l] of [[-2.5, 0.55], [-0.64, 0.55], [-2.1, 0.68], [-1.04, 0.68], [-1.57, 0.78]]) leaf(g, 0, -0.52, a, l, 0.2, "#3f9d5a"); },
      inner: (g, P) => { g.fillStyle = "#ffe36e"; P(g); g.fill(); g.fillStyle = "#fff3ae"; g.beginPath(); g.ellipse(0, 0.2, 0.24, 0.62, 0, 0, TAU); g.fill(); },
      slice: (g) => { circ(g, 0.88); g.fillStyle = "#ffd84a"; g.fill(); g.strokeStyle = "#f0b52a"; g.lineWidth = 0.05; for (let i = 0; i < 9; i++) { const a = i * TAU / 9; g.beginPath(); g.moveTo(Math.cos(a) * 0.34, Math.sin(a) * 0.34); g.lineTo(Math.cos(a) * 0.8, Math.sin(a) * 0.8); g.stroke(); } circ(g, 0.26); g.fillStyle = "#fff6cf"; g.fill(); } },
    melon: { name: "小西瓜", mw: "个", col: "#43a857", juice: "#ff4d63", path: (g) => circ(g, 0.98),
      deco: (g) => { g.save(); circ(g, 0.98); g.clip(); g.strokeStyle = "#1f7a3d"; g.lineWidth = 0.13; g.lineJoin = "round"; for (const x of [-0.86, -0.46, 0, 0.46, 0.86]) { g.beginPath(); for (let i = 0; i <= 10; i++) { const y = -1 + i * 0.2, w = Math.sqrt(Math.max(0, 1 - y * y)); const px = x * w + (i % 2 ? 0.045 : -0.045); i ? g.lineTo(px, y) : g.moveTo(px, y); } g.stroke(); } g.restore(); },
      top: (g) => { g.strokeStyle = "#5c7a35"; g.lineWidth = 0.08; g.lineCap = "round"; g.beginPath(); g.moveTo(0, -0.94); g.quadraticCurveTo(0.05, -1.18, 0.22, -1.12); g.stroke(); },
      inner: (g) => { circ(g, 0.96); g.fillStyle = "#e9f8cf"; g.fill(); circ(g, 0.85); g.fillStyle = "#ff4d63"; g.fill(); g.fillStyle = "#3a1c22"; for (let i = 0; i < 16; i++) { const a = i * 2.4, d = 0.24 + (i % 4) * 0.14; g.beginPath(); g.ellipse(Math.cos(a) * d, Math.sin(a) * d, 0.03, 0.06, a + 1.57, 0, TAU); g.fill(); } },
      slice: (g) => { g.save(); g.translate(0, -0.35); g.beginPath(); g.moveTo(-0.85, 0); g.arc(0, 0, 0.85, 0, Math.PI, false); g.closePath(); g.fillStyle = "#43a857"; g.fill(); g.beginPath(); g.arc(0, 0, 0.7, 0, Math.PI, false); g.closePath(); g.fillStyle = "#ff4d63"; g.fill(); g.fillStyle = "#3a1c22"; for (const x of [-0.35, 0, 0.35]) { g.beginPath(); g.ellipse(x, 0.25, 0.04, 0.08, 0, 0, TAU); g.fill(); } g.restore(); } },
  };
  const SR = 120, PADK = 1.32; // sprite radius in px, and how far leaves stick out
  const sprites = new Map();
  function sprite(kind, what) {
    const id = kind + what; if (sprites.has(id)) return sprites.get(id);
    const f = F[kind], c = mk(SR * 2 * PADK, SR * 2 * PADK), g = c.getContext("2d");
    g.translate(c.width / 2, c.height / 2); g.scale(SR, SR); g.lineJoin = "round";
    if (what === "whole") {
      f.path(g); g.lineWidth = 0.15; g.strokeStyle = INK; g.stroke();
      f.path(g); g.fillStyle = f.col; g.fill();
      g.save(); f.path(g); g.clip(); // soft shade on the lower right, light on the upper left
      const sh = g.createRadialGradient(-0.35, -0.4, 0.1, 0, 0, 1.25); sh.addColorStop(0, "rgba(255,255,255,.34)"); sh.addColorStop(0.45, "rgba(255,255,255,0)"); sh.addColorStop(1, "rgba(90,10,50,.28)");
      g.fillStyle = sh; g.fillRect(-1.3, -1.3, 2.6, 2.6); g.restore();
      f.deco(g); f.top(g);
      if (kind !== "banana" && kind !== "grape") { g.fillStyle = "rgba(255,255,255,.7)"; g.beginPath(); g.ellipse(-0.5, -0.36, 0.16, 0.09, -0.8, 0, TAU); g.fill(); }
    } else if (what === "inner") { f.path(g); g.lineWidth = 0.15; g.strokeStyle = INK; g.stroke(); f.path(g); g.fillStyle = f.col; g.fill(); g.save(); g.scale(0.9, 0.9); f.inner(g, f.path); g.restore(); }
    else if (f.slice) { f.slice(g); g.lineWidth = 0.06; g.strokeStyle = "rgba(69,40,58,.55)"; if (kind !== "melon") { circ(g, kind === "grape" ? 0.7 : 0.87); g.stroke(); } }
    else { f.path(g); g.lineWidth = 0.09; g.strokeStyle = "rgba(69,40,58,.6)"; g.stroke(); f.path(g); g.fillStyle = f.col; g.fill(); g.save(); g.scale(0.9, 0.9); f.inner(g, f.path); g.restore(); }
    sprites.set(id, c); return c;
  }
  function fruit(g, kind, x, y, r, rot = 0, what = "whole") {
    const c = sprite(kind, what), d = r * 2 * PADK;
    if (rot) { g.save(); g.translate(x, y); g.rotate(rot); g.drawImage(c, -d / 2, -d / 2, d, d); g.restore(); } else g.drawImage(c, x - d / 2, y - d / 2, d, d);
  }
  // one half: s = -1 or 1, cut along `ang`, the fruit was turned by `rot`, the half has spun by `spin`
  function half(g, kind, x, y, r, ang, rot, s, spin) {
    g.save(); g.translate(x, y); g.rotate(ang + spin);
    g.beginPath(); const m = r * 1.5; g.rect(-m, s > 0 ? 0 : -m, m * 2, m); g.clip();
    g.rotate(rot - ang); fruit(g, kind, 0, 0, r, 0, "inner"); g.restore();
  }

  // ---------- glass bowl ----------
  const ROWS = [3, 4, 5, 5, 4, 3, 2];
  const slots = (() => { const o = [], r = rng(91); ROWS.forEach((n, k) => { const row = []; for (let i = 0; i < n; i++) row.push({ x: (i - (n - 1) / 2) * 0.172 + (r() - 0.5) * 0.03, y: 0.07 + k * 0.105 + (r() - 0.5) * 0.02, a: r() * 6.28 }); row.sort((a, b) => Math.abs(a.x) - Math.abs(b.x)); o.push(...row); }); return o; })();
  // x = middle, y = bottom of the bowl, w = width of the rim
  function bowlPath(g, x, y, w) { const h = w * 0.46; g.beginPath(); g.moveTo(x - w / 2, y - h); g.bezierCurveTo(x - w * 0.48, y - h * 0.3, x - w * 0.3, y, x - w * 0.18, y); g.lineTo(x + w * 0.18, y); g.bezierCurveTo(x + w * 0.3, y, x + w * 0.48, y - h * 0.3, x + w / 2, y - h); }
  function bowl(g, x, y, w, pieces, pop = 0) {
    const h = w * 0.46; g.save();
    g.fillStyle = "rgba(60,25,30,.22)"; g.beginPath(); g.ellipse(x, y + w * 0.015, w * 0.3, w * 0.04, 0, 0, TAU); g.fill();
    g.fillStyle = "rgba(255,255,255,.28)"; g.beginPath(); g.ellipse(x, y - h, w / 2, w * 0.075, 0, 0, TAU); g.fill();
    bowlPath(g, x, y, w); g.fillStyle = "rgba(235,250,255,.4)"; g.fill();
    const pr = w * 0.098;
    pieces.forEach((k, i) => { const s = slots[i % slots.length], z = i === pieces.length - 1 && pop > 0 ? 1 + pop * 0.5 : 1; fruit(g, k, x + s.x * w, y - s.y * w - pr * 0.35, pr * z, s.a, "slice"); });
    bowlPath(g, x, y, w); g.fillStyle = "rgba(200,238,250,.22)"; g.fill(); g.lineWidth = Math.max(2.5, w * 0.018); g.strokeStyle = "rgba(255,255,255,.95)"; g.stroke();
    g.strokeStyle = "rgba(69,40,58,.55)"; g.lineWidth = Math.max(1.2, w * 0.008); bowlPath(g, x, y, w * 1.02); g.stroke();
    g.strokeStyle = "rgba(255,255,255,.85)"; g.lineCap = "round"; g.lineWidth = w * 0.028; g.beginPath(); g.moveTo(x - w * 0.4, y - h * 0.78); g.quadraticCurveTo(x - w * 0.37, y - h * 0.38, x - w * 0.27, y - h * 0.18); g.stroke();
    g.restore();
  }

  // ---------- customers: x,y = middle of the head, s = head radius ----------
  const CUST = { bear: { name: "小熊", b: "#b9793f", d: "#8f5829", m: "#f2d3a4" }, bunny: { name: "小兔子", b: "#fff5f0", d: "#e6c9c4", m: "#ffd9dc" }, panda: { name: "小熊猫", b: "#e0733a", d: "#a44720", m: "#fff3e2" } };
  function customer(g, kind, x, y, s, o = {}) {
    const C = CUST[kind], t = o.t || 0; g.save(); g.translate(x, y + Math.sin(t * 3) * s * 0.03); g.scale(s, s); g.lineWidth = 0.07; g.strokeStyle = INK; g.lineJoin = g.lineCap = "round";
    if (o.body) { g.fillStyle = C.b; g.beginPath(); g.ellipse(0, 2.5, 1.08, 1.85, 0, 0, TAU); g.fill(); g.stroke(); g.fillStyle = C.m; g.beginPath(); g.ellipse(0, 2.7, 0.68, 1.5, 0, 0, TAU); g.fill(); }
    if (kind === "bunny") for (const k of [-1, 1]) { g.save(); g.translate(k * 0.42, -0.75); g.rotate(k * (0.16 + Math.sin(t * 2.2 + k) * 0.05)); g.fillStyle = C.b; g.beginPath(); g.ellipse(0, -0.62, 0.27, 0.78, 0, 0, TAU); g.fill(); g.stroke(); g.fillStyle = "#ffb3bd"; g.beginPath(); g.ellipse(0, -0.58, 0.13, 0.55, 0, 0, TAU); g.fill(); g.restore(); }
    else for (const k of [-1, 1]) { g.fillStyle = kind === "panda" ? C.m : C.b; circ(g, 0.36, k * 0.72, -0.66); g.fill(); g.stroke(); g.fillStyle = kind === "panda" ? C.d : C.m; circ(g, 0.19, k * 0.72, -0.64); g.fill(); }
    g.fillStyle = C.b; g.beginPath(); g.ellipse(0, 0, 1.03, 0.94, 0, 0, TAU); g.fill(); g.stroke();
    if (kind === "panda") { g.fillStyle = C.m; for (const k of [-1, 1]) { g.beginPath(); g.ellipse(k * 0.66, 0.22, 0.28, 0.34, 0, 0, TAU); g.fill(); g.beginPath(); g.ellipse(k * 0.4, -0.38, 0.19, 0.12, -k * 0.4, 0, TAU); g.fill(); } }
    g.fillStyle = kind === "bunny" ? "#fff" : C.m; g.beginPath(); g.ellipse(0, 0.33, 0.45, 0.34, 0, 0, TAU); g.fill();
    g.fillStyle = "rgba(240,90,100,.4)"; for (const k of [-1, 1]) { g.beginPath(); g.ellipse(k * 0.66, 0.26, 0.17, 0.11, 0, 0, TAU); g.fill(); }
    g.fillStyle = INK; g.strokeStyle = INK; const blink = (t % 3.4) < 0.13;
    for (const k of [-1, 1]) { if (o.happy || blink) { g.lineWidth = 0.09; g.beginPath(); g.arc(k * 0.38, 0, 0.14, 3.4, 6.02); g.stroke(); } else { circ(g, 0.125, k * 0.38, -0.05); g.fill(); g.fillStyle = "#fff"; circ(g, 0.045, k * 0.38 - 0.04, -0.1); g.fill(); g.fillStyle = INK; } }
    g.fillStyle = kind === "bunny" ? "#f2788a" : INK; g.beginPath(); g.ellipse(0, 0.17, 0.12, 0.085, 0, 0, TAU); g.fill();
    const m = o.mouth != null ? o.mouth : o.happy ? 0.7 : 0;
    if (m > 0.05) { g.fillStyle = "#8c2f3c"; g.beginPath(); g.moveTo(-0.2, 0.34); g.quadraticCurveTo(0, 0.34 + 0.5 * m, 0.2, 0.34); g.closePath(); g.fill(); } else { g.lineWidth = 0.06; g.beginPath(); g.arc(-0.09, 0.32, 0.09, 0.2, 2.9); g.stroke(); g.beginPath(); g.arc(0.09, 0.32, 0.09, 0.2, 2.9); g.stroke(); }
    g.restore();
  }
  function chefHat(g, x, y, w) { g.save(); g.translate(x, y); g.scale(w, w); g.fillStyle = "#fff"; g.strokeStyle = INK; g.lineWidth = 0.045; g.lineJoin = "round"; g.beginPath(); g.moveTo(-0.38, 0); g.lineTo(-0.36, -0.3); g.bezierCurveTo(-0.72, -0.36, -0.6, -0.86, -0.27, -0.74); g.bezierCurveTo(-0.16, -1.04, 0.16, -1.04, 0.27, -0.74); g.bezierCurveTo(0.6, -0.86, 0.72, -0.36, 0.36, -0.3); g.lineTo(0.38, 0); g.closePath(); g.fill(); g.stroke(); g.beginPath(); g.moveTo(-0.37, -0.15); g.lineTo(0.37, -0.15); g.moveTo(-0.13, -0.3); g.lineTo(-0.13, -0.46); g.moveTo(0.13, -0.3); g.lineTo(0.13, -0.46); g.stroke(); g.restore(); }

  // ---------- the shop: stage 0 morning, 1 noon, 2 sunset, 3 night ----------
  const SKY = [["#8fd3ee", "#d8f1e4", "#fff0bf"], ["#4fb6e8", "#9fdcf2", "#d9f4f6"], ["#7a63b0", "#f08a7a", "#ffd07a"], ["#1b2350", "#34407c", "#6b5f9c"]];
  const HILL = [["#8fcf9a", "#5fb27f"], ["#7fcf82", "#4fae6b"], ["#a8748f", "#7d4f7c"], ["#2c3a68", "#202c55"]];
  const WALL = ["#ffdf9e", "#ffdf9e", "#f7c78c", "#b98a84"];
  function shop(W, H, L, stage, dpr = 1) {
    const c = mk(W * dpr, H * dpr), g = c.getContext("2d"); g.scale(dpr, dpr); const r = rng(17 + stage), cy = L.counterY, u = Math.min(W, H);
    g.fillStyle = WALL[stage]; g.fillRect(0, 0, W, H);
    // window to the street
    const wx = Math.max(8, W * 0.035), wy = L.awning * 0.6, ww = W - wx * 2, wh = cy - wy + 10;
    g.save(); g.beginPath(); g.roundRect(wx, wy, ww, wh, 18); g.clip();
    const sk = g.createLinearGradient(0, wy, 0, cy); SKY[stage].forEach((k, i) => sk.addColorStop(i / 2, k)); g.fillStyle = sk; g.fillRect(wx, wy, ww, wh);
    if (stage === 3) { g.fillStyle = "#fff6cf"; for (let i = 0; i < 60; i++) { g.globalAlpha = 0.4 + r() * 0.6; circ(g, 0.8 + r() * 1.4, wx + r() * ww, wy + r() * wh * 0.6); g.fill(); } g.globalAlpha = 1; circ(g, u * 0.07, W * 0.76, wy + wh * 0.32); g.fill(); g.fillStyle = "#2b3568"; circ(g, u * 0.06, W * 0.76 + u * 0.03, wy + wh * 0.32 - u * 0.02); g.fill(); }
    else { const sx = [W * 0.2, W * 0.5, W * 0.72][stage], sy = [cy - wh * 0.34, wy + wh * 0.3, cy - wh * 0.22][stage]; g.fillStyle = ["#fff4c4", "#fffbe0", "#fff0b8"][stage]; g.globalAlpha = 0.35; circ(g, u * 0.15, sx, sy); g.fill(); g.globalAlpha = 1; circ(g, u * 0.095, sx, sy); g.fill();
      g.fillStyle = "rgba(255,255,255," + (stage === 2 ? 0.35 : 0.8) + ")"; for (const [px, py, k] of [[0.24, 0.36, 1], [0.78, 0.46, 0.8], [0.55, 0.26, 0.6]]) { const X = W * px, Y = wy + wh * py, z = u * 0.09 * k; g.beginPath(); g.ellipse(X, Y, z * 1.5, z * 0.42, 0, 0, TAU); g.ellipse(X - z * 0.4, Y - z * 0.35, z * 0.6, z * 0.5, 0, 0, TAU); g.ellipse(X + z * 0.45, Y - z * 0.25, z * 0.5, z * 0.4, 0, 0, TAU); g.fill(); } }
    g.fillStyle = HILL[stage][0]; g.beginPath(); g.moveTo(0, cy); g.lineTo(0, cy - wh * 0.16); g.bezierCurveTo(W * 0.25, cy - wh * 0.3, W * 0.4, cy - wh * 0.1, W * 0.62, cy - wh * 0.18); g.bezierCurveTo(W * 0.8, cy - wh * 0.26, W * 0.95, cy - wh * 0.2, W, cy - wh * 0.14); g.lineTo(W, cy + 20); g.lineTo(0, cy + 20); g.fill();
    // little houses across the street
    const n = Math.max(4, Math.round(W / 95)), hw = W / n; for (let i = 0; i < n; i++) { const x = i * hw + r() * hw * 0.2, h = u * (0.13 + r() * 0.09), w = hw * 0.74, y = cy - h + 6; g.fillStyle = [["#f7a08c", "#fff0dc", "#f6cf6b", "#a9d7e6"], ["#f7a08c", "#fff0dc", "#f6cf6b", "#a9d7e6"], ["#c96f73", "#e3a07d", "#d98a5c", "#8d6a98"], ["#3b4677", "#46508a", "#3a4070", "#4d5590"]][stage][(i + stage) % 4]; g.fillRect(x, y, w, h); g.fillStyle = stage === 3 ? "#262f58" : stage === 2 ? "#7a4767" : "#c85a4e"; g.beginPath(); g.moveTo(x - 5, y); g.lineTo(x + w / 2, y - h * 0.38); g.lineTo(x + w + 5, y); g.fill(); g.fillStyle = stage >= 2 ? "#ffe08a" : "rgba(90,130,160,.55)"; for (const k of [0.2, 0.58]) g.fillRect(x + w * k, y + h * 0.22, w * 0.22, h * 0.24); }
    g.fillStyle = HILL[stage][1]; g.beginPath(); g.moveTo(0, cy + 20); g.lineTo(0, cy - u * 0.035); for (let i = 0; i <= 24; i++) g.quadraticCurveTo(W * (i + 0.5) / 24, cy - u * 0.075, W * (i + 1) / 24, cy - u * 0.035); g.lineTo(W, cy + 20); g.fill();
    g.restore();
    g.lineWidth = 9; g.strokeStyle = "#fffaf0"; g.beginPath(); g.roundRect(wx, wy, ww, wh, 18); g.stroke(); g.lineWidth = 2; g.strokeStyle = "rgba(69,40,58,.35)"; g.beginPath(); g.roundRect(wx - 5, wy - 5, ww + 10, wh + 10, 22); g.stroke();
    // striped awning
    const nA = Math.max(6, Math.round(W / 58)), aw = W / nA; for (let i = 0; i < nA; i++) { g.fillStyle = i % 2 ? "#fffaf0" : "#ef5a4c"; g.beginPath(); g.moveTo(i * aw, 0); g.lineTo((i + 1) * aw, 0); g.lineTo((i + 1) * aw, L.awning * 0.72); g.arc((i + 0.5) * aw, L.awning * 0.72, aw / 2, 0, Math.PI); g.closePath(); g.fill(); g.lineWidth = 2; g.strokeStyle = "rgba(69,40,58,.4)"; g.stroke(); }
    const as = g.createLinearGradient(0, 0, 0, L.awning); as.addColorStop(0, "rgba(69,40,58,.28)"); as.addColorStop(1, "rgba(69,40,58,0)"); g.fillStyle = as; g.fillRect(0, 0, W, L.awning * 0.72);
    // counter
    const lip = Math.max(16, H * 0.028); g.fillStyle = "#d98f52"; g.fillRect(0, cy, W, H - cy); const pn = Math.max(4, Math.round(W / 90)), pw = W / pn;
    for (let i = 0; i < pn; i++) { g.fillStyle = i % 2 ? "#2f9c95" : "#38aaa2"; g.fillRect(i * pw, cy + lip, pw, H - cy); g.fillStyle = "rgba(255,255,255,.12)"; g.beginPath(); g.roundRect(i * pw + pw * 0.14, cy + lip + 16, pw * 0.72, H - cy - lip - 32, 10); g.fill(); }
    g.fillStyle = "#e8a766"; g.fillRect(0, cy - 4, W, lip); g.fillStyle = "#f6c58b"; g.fillRect(0, cy - 4, W, 5); g.fillStyle = "rgba(69,40,58,.25)"; g.fillRect(0, cy + lip - 4, W, 5);
    if (stage === 3) { g.fillStyle = "rgba(24,20,60,.26)"; g.fillRect(0, 0, W, H); const lamp = g.createRadialGradient(W / 2, cy - u * 0.1, 10, W / 2, cy - u * 0.1, u * 0.62); lamp.addColorStop(0, "rgba(255,226,140,.42)"); lamp.addColorStop(1, "rgba(255,226,140,0)"); g.fillStyle = lamp; g.fillRect(0, 0, W, H); }
    return c;
  }

  // ---------- 今日沙拉: the picture you take home ----------
  function photo(o) {
    const W = 1080, H = 1440, c = mk(W, H), g = c.getContext("2d"), L = { counterY: 1040, awning: 150 };
    g.drawImage(shop(W, H, L, 3), 0, 0);
    // hanging sign
    g.strokeStyle = INK; g.lineWidth = 6; g.beginPath(); g.moveTo(300, 100); g.lineTo(330, 190); g.moveTo(780, 100); g.lineTo(750, 190); g.stroke();
    g.fillStyle = "#fffaf0"; g.beginPath(); g.roundRect(230, 185, 620, 210, 34); g.fill(); g.lineWidth = 8; g.stroke(); g.textAlign = "center"; g.textBaseline = "middle"; g.fillStyle = "#ef5a4c"; g.font = `92px ${FONT}`; g.fillText("今日沙拉", 540, 268); g.fillStyle = INK; g.font = `40px ${FONT}`; g.fillText(o.date + "　做完打烊", 540, 348);
    // the three customers behind, puppy in the middle
    ["bear", "bunny", "panda"].forEach((k, i) => { const x = [215, 865, 540][i], y = [690, 700, 610][i]; customer(g, k, x, y, 105, { happy: true, body: true, t: 1 + i }); });
    if (window.Pup) { Pup.front(g, 540, 1100, 84, { ...Pup.KELI, t: 1, mood: "happy", mouth: 0.6, blush: 1, pawL: 0.7, pawR: 0.7 }); chefHat(g, 540, 1100 - 84 * 3.1, 138); }
    g.drawImage(shop(W, H, L, 3), 0, 1036, W, H - 1036, 0, 1036, W, H - 1036);
    // melon wedges line the counter, bowls in front
    for (const x of [70, 385, 695, 1010]) fruit(g, "melon", x, 1050, 62, 0, "slice");
    o.bowls.forEach((b, i) => bowl(g, [205, 540, 875][i], 1240, 310, b));
    g.fillStyle = "#fffaf0"; g.beginPath(); g.roundRect(70, 1290, 940, 112, 30); g.fill(); g.lineWidth = 6; g.strokeStyle = INK; g.stroke(); g.fillStyle = INK; g.font = `44px ${FONT}`; g.fillText(`今天切了 ${o.cut} 个水果`, 540, 1348);
    return c;
  }
  window.Art = { F, CUST, INK, FONT, NUM, fruit, half, bowl, customer, chefHat, shop, photo, sprite };
})();

// 只在网址带 #test-bot 时用：假骨架自己玩。&wild=1 疯子模式；&pace=0|1|2 正常模式的快慢；&at=wave|shower|big|rest|wild|freeze|end 快进到那一段，再走 &d=几秒停住；&n=第几场；&kid=wild|slow|still|tiny；&pic=0-5
(() => {
  "use strict";
  // 一个会动的小朋友：站的位置、肩宽，加上不同的性格。返回 33 个点
  function Kid(type, o = {}) {
    const vw = o.vw || 720, vh = o.vh || 1280, sw = o.sw || 118, K = { x: vw / 2, y: vh * 0.5, sw, hop: 0, t: 0, hands: [[-0.8, 1.2], [0.8, 1.2]], feet: [[-0.3, 3.1], [0.3, 3.1]], next: 1 };
    const N = () => (Math.random() + Math.random() + Math.random() - 1.5) * 0.67, jit = o.jit == null ? 0.03 : o.jit;
    K.step = (dt, tg, screenToCam) => {
      K.t += dt; const wild = type === "wild", slow = type === "slow" || type === "tiny", still = type === "still";
      if (K.hop > 0 || K.vy) { K.vy -= 26 * dt; K.hop += K.vy * dt; if (K.hop <= 0) { K.hop = 0; K.vy = 0; } }
      const jump = (h) => { if (K.hop <= 0) K.vy = Math.sqrt(2 * 26 * h); };
      if (wild) { K.x = vw / 2 + Math.sin(K.t * 1.3) * vw * 0.2; if (K.hop <= 0 && Math.random() < dt * 2.2) jump(0.4 + Math.random() * 0.7); [0, 1].forEach((i) => { K.hands[i][0] = (i ? 1 : -1) * 0.4 + Math.sin(K.t * 9 + i * 2) * 1.2; K.hands[i][1] = Math.sin(K.t * 7.3 + i) * 1.4; }); K.feet[0] = [-0.3 + Math.sin(K.t * 5) * 0.5, 3.1 - Math.max(0, Math.sin(K.t * 5)) * 1.1]; if (Math.random() < dt * 0.25 && !o.steady) K.gone = 0.5 + Math.random() * 1.2; }
      if (slow && tg) { if (tg.kind === "jump" || tg.kind === "big") { if (K.t > K.next) { jump(type === "tiny" ? 0.28 : 0.42); K.next = K.t + 1.4; } } else if (tg.x != null) { const c = screenToCam(tg), u = (c.x - K.x) / K.sw, v = (c.y - K.y) / K.sw, i = u > 0 ? 1 : 0, h = K.hands[i], L = Math.hypot(u - h[0], v - h[1]) || 1, s = Math.min(L, 1.1 * dt), far = Math.hypot(u, v), k = far > 1.6 ? 1.6 / far : 1; if (far > 1.7) K.x += Math.sign(u) * K.sw * 0.5 * dt; h[0] += (u * k - h[0]) / L * s; h[1] += (v * k - h[1]) / L * s; } }
      else if (slow) K.hands.forEach((h, i) => { h[0] += ((i ? 0.8 : -0.8) - h[0]) * dt; h[1] += (1.2 - h[1]) * dt; });
      if (K.gone > 0) { K.gone -= dt; return null; }
      const pt = (u, v, vis = 0.9) => { const X = K.x + (u + N() * jit) * K.sw, Y = K.y + (v - K.hop + N() * jit) * K.sw; return { x: 1 - X / vw, y: Y / vh, visibility: X < 0 || X > vw || Y < 0 || Y > vh ? Math.min(vis, 0.3) : vis }; }, m = Array.from({ length: 33 }, () => pt(0, 0, 0.1));
      m[0] = pt(0, -0.85); m[11] = pt(-0.5, 0); m[12] = pt(0.5, 0); m[23] = pt(-0.3, 1.5); m[24] = pt(0.3, 1.5);
      [[13, 15, 17, 19, 0], [14, 16, 18, 20, 1]].forEach(([e, w, p, q, i]) => { const [a, b] = K.hands[i], s = i ? 0.5 : -0.5; m[e] = pt((a + s) / 2, b / 2 + 0.1); for (const j of [w, p, q]) m[j] = pt(a, b); });
      [[25, 27, 31, 0], [26, 28, 32, 1]].forEach(([k, a, f, i]) => { const [x, y] = K.feet[i]; m[k] = pt(x, (y + 1.5) / 2); m[a] = pt(x, y); m[f] = pt(x, y + 0.1); }); return m;
    };
    return K;
  }
  if (typeof module !== "undefined" && module.exports) { module.exports = Kid; return; }
  const q = new URLSearchParams(location.hash.slice(1)), wild = q.has("wild"), kid = Kid(q.get("kid") || (wild ? "wild" : "slow"), { vw: 720, vh: 1280, steady: 1, sw: +q.get("sw") || 118 }); let G = null, at = -1;
  const toCam = (p) => { const s = Math.max(innerWidth / 720, innerHeight / 1280); return { x: (p.x - (innerWidth - 720 * s) / 2) / s, y: (p.y - (innerHeight - 1280 * s) / 2) / s }; };
  window.__feed = (now) => { if (now - at < 45) return null; const dt = Math.min(0.1, at < 0 ? 0.05 : (now - at) / 1000); at = now; const lm = kid.step(dt, G && (G.stars[0] || (G.big && { kind: "big" })), toCam); return lm ? { lm, vw: 720, vh: 1280 } : null; };
  window.__bot = (A) => { G = A.game; if (q.has("pic")) A.set({ pic: +q.get("pic") }); if (!q.has("at")) return; Voice.say = () => {}; A.setMode(wild, false, +q.get("pace") || 0); A.begin(); let t = performance.now(), hit = 0; const want = q.get("at"), n = +q.get("n") || 0, d = +q.get("d") || 1; let seen = -1, prev = "";
    for (let i = 0; i < 60 * 300; i++) { t += 1000 / 60; A.frame(t, 1 / 60); if (i % 3 === 0) A.draw(t, 1 / 20); const st = G.debug().step; if (st !== prev) { prev = st; if (G.phase === want) seen++; } if (seen >= n && G.phase === want && (hit += 1 / 60) >= d) break; } A.draw(t, 1 / 60); A.stopLoop(); document.title = "ready"; };
})();

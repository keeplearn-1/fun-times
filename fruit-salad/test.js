// 只在网址带 #test-bot 时用：假骨架自己玩。#test-bot&stop=12 快进到第 12 秒停住（或 at=事件）；&free=1 不点单；&close=1 站得近；&lazy=1 常漏掉
// #test-bot&wild=1 是抽风模式：who=crazy/slow/still/nolegs，at=freeze/held/fall/boom/bang/play/end
(() => {
  "use strict";
  // a whole-body fake child. o: move 0..1 (how wild), shake (tracker trembling), legs, obey (stops when the puppy looks), drop (how often the camera loses her)
  window.__kid = (now, G, o) => {
    const vw = o.vw || 480, vh = o.vh || 640, sw = o.sw || 62, frozen = G.phase === "freeze" && G.debug().ph > 1.9 && o.obey, st = window.__kid.s || (window.__kid.s = { t: 0, last: now, m: 1 }); st.m += ((frozen ? o.wob || 0 : 1) - st.m) * 0.12; st.t += (now - st.last) / 1000 * (frozen ? 0.35 : 1); st.last = now;
    if (o.drop && Math.random() < o.drop * st.m) return null; const m = o.move * st.m, t = st.t, S = (f, p = 0) => Math.sin(t * f + p), n = () => (Math.random() + Math.random() - 1) * (o.shake || 0.02) * sw;
    const jump = Math.abs(S(5.2)) * m * 0.9, spin = Math.max(0.12, 1 - Math.max(0, S(0.9)) * 1.1 * m), cx = vw / 2 + S(0.7, 1) * m * vw * 0.2 + (o.x || 0), cy = vh * (o.y || 0.4) - jump * sw, lm = Array.from({ length: 33 }, () => ({ x: 0.5, y: 0.5, visibility: 0.05 }));
    const put = (i, u, v, vis = 0.95) => { const x = cx + u * sw + n(), y = cy + v * sw + n(); lm[i] = { x: 1 - x / vw, y: y / vh, visibility: x < 0 || x > vw || y < 0 || y > vh ? 0.15 : vis }; };
    for (const i of [0, 7, 8]) put(i, 0.12 * S(3) * m, -0.75);
    const arm = (e, w, p, i, d, ph) => { const A = 1.25 + (S(7.5, ph) * 1.25 + S(3.1, ph) * 0.4) * m, ux = d * (0.5 * spin + Math.sin(A) * 0.75), uy = Math.cos(A) * 0.75, hx = ux + d * Math.sin(A + 0.5 * S(9, ph) * m) * 0.75, hy = uy + Math.cos(A + 0.5 * S(9, ph) * m) * 0.75; put(e, ux, uy, 0.85); put(w, hx, hy, 0.85); put(p, hx + d * 0.15, hy + 0.15, 0.8); put(i, hx + d * 0.15, hy + 0.15, 0.8); };
    put(11, 0.5 * spin, 0); put(12, -0.5 * spin, 0); arm(13, 15, 17, 19, 1, 0); arm(14, 16, 18, 20, -1, 1.9);
    if (o.legs !== false) { put(23, 0.33 * spin, 1.5); put(24, -0.33 * spin, 1.5); [[25, 27, 31, 1, 0], [26, 28, 32, -1, 3.1]].forEach(([k, a, f, d, ph]) => { const K = Math.max(0, S(4.3, ph)) * m, kx = d * (0.35 + K * 0.6), ky = 2.4 - K * 0.7; put(k, kx, ky); put(a, kx + d * K * 0.8, ky + 0.95 - K * 0.6); put(f, kx + d * (0.2 + K * 0.9), ky + 1.05 - K * 0.7); }); }
    return { lm, vw, vh };
  };
  if (!location.hash.startsWith("#test-bot")) return;
  const Q = new URLSearchParams(location.hash.slice(1));
  if (Q.has("wild")) {
    const who = { crazy: { move: 1, obey: 1, drop: 0.08 }, slow: { move: 0.22, obey: 1 }, still: { move: 0 }, nolegs: { move: 0.8, legs: false, sw: 130, y: 0.6, obey: 1 } }[Q.get("who") || "crazy"], at = Q.get("at"); let last = -1; window.__after = +Q.get("d") || 0;
    window.__feed = (now) => { const G = window.__salad; if (!G || now - last < 40) return null; last = now; return window.__kid(now, G, who); };
    if (at || Q.has("stop")) window.__when = (G, sec) => { const d = G.debug(), n = +(Q.get("n") || 1); if (!at) return sec >= +Q.get("stop"); return { freeze: G.phase === "freeze" && d.round === n, held: G.phase === "freeze" && d.still > 1, fall: G.stat.falls >= n, boom: G.phase === "boom", bang: !!(d.big && d.big.done), play: G.phase === "play" && d.round === n - 1, end: G.phase === "end" }[at]; };
    return;
  }
  const q = new URLSearchParams(location.hash.slice(1)), near = !q.has("close"), lazy = q.has("lazy"), vw = 480, vh = 640, hands = [{ x: -1, y: 1.4 }, { x: 1, y: 1.4 }];
  const P = near ? { x: 240, y: 430, sw: 118 } : { x: 220, y: 480, sw: 190 };
  let at = -1;
  window.__feed = (now) => {
    const G = window.__salad, det = window.__det; if (!G || now - at < 40) return null; at = now; const z = G.L.zone, d = G.debug();
    const inv = (x, y) => { const nx = (x - z.cx) / z.hw, ny = y < z.sy ? (y - z.sy) / (z.sy - z.top) : (y - z.sy) / (z.bot - z.sy); return { x: nx < 0 ? nx * det.reach.l : nx * det.reach.r, y: ny < 0 ? ny * det.reach.up : ny * det.reach.dn }; };
    let tg = G.phase === "melon" && d.melon ? [d.melon, d.melon] : d.fruits.filter((f) => f.y < z.bot && !f.leave && (!lazy || (f.t * 7 | 0) % 9 === 0)).map((f) => ({ x: f.x + f.vx * 0.08, y: f.y + f.vy * 0.08 }));
    if (d.pup && d.pup.mode === "steal") tg = [0, 1].map((k) => ({ x: z.cx + Math.sin(now / 160 + k * 3) * z.hw * 0.6, y: z.sy - 40 }));
    hands.forEach((h, k) => { const t = tg.length > 1 ? tg[k % tg.length] : k === (tg[0] && tg[0].x > z.cx ? 1 : 0) ? tg[0] : null, g = t ? inv(t.x, t.y) : { x: k ? 0.8 : -0.8, y: 0.7 }, dx = g.x + (t ? Math.sin(now / 130 + k) * 0.5 : 0) - h.x, dy = g.y - h.y, L = Math.hypot(dx, dy) || 1, s = Math.min(L, 0.12); h.x += dx / L * s; h.y += dy / L * s; });
    const pt = (x, y, v = 0.9) => ({ x: 1 - x / vw, y: y / vh, visibility: v }), lm = Array.from({ length: 33 }, () => pt(P.x, P.y)); lm[0] = pt(P.x, P.y - P.sw * 0.75); lm[11] = pt(P.x - P.sw / 2, P.y); lm[12] = pt(P.x + P.sw / 2, P.y);
    [[13, 15, 17, 19, -1], [14, 16, 18, 20, 1]].forEach(([e, w, p, i, s], k) => { const X = P.x + hands[k].x * P.sw, Y = P.y + hands[k].y * P.sw, ok = X > 0 && X < vw && Y > 0 && Y < vh ? 0.9 : 0.1; lm[e] = pt((X + P.x + s * P.sw / 2) / 2 + s * 8, (Y + P.y) / 2 + 14); lm[w] = lm[p] = lm[i] = pt(X, Y, ok); });
    return { lm, vw, vh };
  };
  // stop=秒，或者 at=steal/catch/flee/wet/ready/turn/serve/chop/last/burst/hard/miss/top/side/pop/up（可加 n=第几碗 0-2），再加 d=之后几秒
  const at2 = q.get("at"), n = q.get("n"); window.__free = q.has("free"); window.__after = +q.get("d") || 0;
  if (at2 || q.has("stop")) window.__when = (G, sec) => { if (!at2) return sec >= +q.get("stop"); if (n != null && G.bowlNo !== +n) return false; const d = G.debug(); const F = d.fruits; if (at2 === "hard") return F.some((f) => f.hard && f.hits.length); if (at2 === "miss") return F.some((f) => f.scratch); if (["top", "side", "pop", "up"].includes(at2)) return F.some((f) => f.way === at2 && f.t > 1 && f.y > 0); return (d.pup && d.pup.mode === at2) || (d.melon && d.melon.step === at2 && G.phase === "melon") || (at2 === "melon" && G.phase === "melon") || G.phase === at2; };
})();

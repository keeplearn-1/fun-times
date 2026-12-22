// 只在网址带 #test-bot 时用：假骨架自己玩。#test-bot&stop=12 快进到第 12 秒停住（或 at=事件）；&free=1 不点单；&close=1 站得近；&lazy=1 小厨师常漏掉
(() => {
  "use strict";
  const q = new URLSearchParams(location.hash.slice(1)), near = !q.has("close"), lazy = q.has("lazy"), vw = 480, vh = 640, hands = [{ x: -1, y: 1.4 }, { x: 1, y: 1.4 }];
  const who = (r) => (r === "kid" ? (near ? { x: 240, y: 430, sw: 118 } : { x: 220, y: 480, sw: 190 }) : near ? { x: 240, y: 300, sw: 180 } : { x: 250, y: 380, sw: 290 });
  let at = -1;
  window.__feed = (now) => {
    const G = window.__salad, det = window.__det; if (!G || now - at < 40) return null; at = now; const P = who(G.role), z = G.L.zone, d = G.debug(), kid = G.role === "kid";
    const inv = (x, y) => { const nx = (x - z.cx) / z.hw, ny = y < z.sy ? (y - z.sy) / (z.sy - z.top) : (y - z.sy) / (z.bot - z.sy); return { x: nx < 0 ? nx * det.reach.l : nx * det.reach.r, y: ny < 0 ? ny * det.reach.up : ny * det.reach.dn }; };
    let tg = G.phase === "melon" && d.melon ? [d.melon, d.melon] : d.fruits.filter((f) => f.y < z.bot && !f.leave && (!lazy || !kid || (f.t * 7 | 0) % 9 === 0)).map((f) => ({ x: f.x + f.vx * 0.08, y: f.y + f.vy * 0.08 }));
    if (d.pup && d.pup.mode === "steal") tg = [0, 1].map((k) => ({ x: z.cx + Math.sin(now / 160 + k * 3) * z.hw * 0.6, y: z.sy - 40 }));
    hands.forEach((h, k) => { const t = tg.length > 1 ? tg[k % tg.length] : k === (tg[0] && tg[0].x > z.cx ? 1 : 0) ? tg[0] : null, g = t ? inv(t.x, t.y) : { x: k ? 0.8 : -0.8, y: 0.7 }, dx = g.x + (t ? Math.sin(now / 130 + k) * 0.5 : 0) - h.x, dy = g.y - h.y, L = Math.hypot(dx, dy) || 1, s = Math.min(L, (kid ? 3 : 6) * 0.04); h.x += dx / L * s; h.y += dy / L * s; });
    const pt = (x, y, v = 0.9) => ({ x: 1 - x / vw, y: y / vh, visibility: v }), lm = Array.from({ length: 33 }, () => pt(P.x, P.y)); lm[0] = pt(P.x, P.y - P.sw * 0.75); lm[11] = pt(P.x - P.sw / 2, P.y); lm[12] = pt(P.x + P.sw / 2, P.y);
    [[13, 15, 17, 19, -1], [14, 16, 18, 20, 1]].forEach(([e, w, p, i, s], k) => { const X = P.x + hands[k].x * P.sw, Y = P.y + hands[k].y * P.sw, ok = X > 0 && X < vw && Y > 0 && Y < vh ? 0.9 : 0.1; lm[e] = pt((X + P.x + s * P.sw / 2) / 2 + s * 8, (Y + P.y) / 2 + 14); lm[w] = lm[p] = lm[i] = pt(X, Y, ok); });
    return { lm, vw, vh };
  };
  // stop=秒，或者 at=steal/catch/flee/wet/serve/swap/melon/big/burst/still（可加 n=第几碗 0-2），再加 d=之后几秒
  const at2 = q.get("at"), n = q.get("n"); window.__free = q.has("free"); window.__after = +q.get("d") || 0;
  if (at2 || q.has("stop")) window.__when = (G, sec) => { if (!at2) return sec >= +q.get("stop"); if (n != null && G.bowlNo !== +n) return false; const d = G.debug(); return (d.pup && d.pup.mode === at2) || (d.melon && d.melon.step === at2 && G.phase === "melon") || (at2 === "melon" && G.phase === "melon") || G.phase === at2 || (at2 === "bigturn" && G.phase === "turn" && G.role === "big") || (at2 === "kidturn" && G.phase === "turn" && G.role === "kid"); };
})();

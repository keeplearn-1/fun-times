// 抽风模式用的全身追踪：手、脚、膝盖、手肘、脑袋、屁股都跟着。
// 画面会自己对准正在蹦的人，站远站近都占得满；哪儿没拍到就先不算，不瞎猜。
(() => {
  "use strict";
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), HOLD = 260;
  const VIEW = { w: 5.4, h: 6.6 }; // how much of the room the screen shows, in shoulder widths
  const PARTS = ["lh", "rh", "lf", "rf", "lk", "rk", "le", "re", "head", "hip"];
  function create() {
    const T = { parts: {}, sw: 0, view: null, c: null, seenAt: -1e9 };
    T.reset = () => { T.parts = {}; T.sw = 0; T.view = null; T.c = null; T.seenAt = -1e9; };
    T.seen = (now, ms = 900) => now - T.seenAt < ms;
    // lm = 33 pose points (0..1, not mirrored), vw/vh = camera frame size
    T.feed = (lm, vw, vh, now) => {
      const vis = (i) => (lm[i].x < 0 || lm[i].x > 1 || lm[i].y < 0 || lm[i].y > 1 ? 0 : lm[i].visibility == null ? 1 : lm[i].visibility);
      const P = (i) => ({ x: (1 - lm[i].x) * vw, y: lm[i].y * vh }), mid = (a, b, k = 0.5) => ({ x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k }), D = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
      const sh = vis(11) > 0.4 && vis(12) > 0.4 ? mid(P(11), P(12)) : null, hp = vis(23) > 0.5 && vis(24) > 0.5 ? mid(P(23), P(24)) : null;
      // the ruler: shoulders, or the back when the player is turned sideways
      const s = Math.max(sh ? D(P(11), P(12)) : 0, sh && hp ? D(sh, hp) * 0.62 : 0, hp ? D(P(23), P(24)) * 1.25 : 0);
      if (!T.sw && s < vw * 0.03) return false;
      const gone = now - T.seenAt > 1500; if (s >= vw * 0.03) T.sw = !T.sw || gone ? s : T.sw + (s - T.sw) * (s > T.sw ? 0.1 : 0.03);
      const raw = {}, put = (k, ok, p) => { if (ok) raw[k] = p; };
      [["lh", 15, 17, 19], ["rh", 16, 18, 20]].forEach(([k, w, p, i]) => put(k, vis(w) > 0.3, mid(P(w), mid(P(p), P(i)), 1.4)));
      put("lf", vis(27) > 0.5, mid(P(27), P(31))); put("rf", vis(28) > 0.5, mid(P(28), P(32))); put("lk", vis(25) > 0.5, P(25)); put("rk", vis(26) > 0.5, P(26));
      put("le", vis(13) > 0.4, P(13)); put("re", vis(14) > 0.4, P(14)); put("head", vis(0) > 0.4, mid(P(0), mid(P(7), P(8)))); put("hip", !!hp, hp);
      if (!sh && !hp && Object.keys(raw).length < 3) return false;
      T.sh = sh && { l: P(11), r: P(12) }; T.hp = hp && { l: P(23), r: P(24) }; T.joints = now;
      for (const k in raw) {
        const h = T.parts[k], p = raw[k]; if (!h || now - h.at > HOLD + 60) { T.parts[k] = { x: p.x, y: p.y, u: 0, v: 0, at: now, step: 0, sp: 0, fresh: false, cut: true }; continue; }
        const dt = Math.max(0.012, (now - h.at) / 1000), d = D(p, h) / T.sw; if (d > 2.6 || d / dt > 26) { Object.assign(h, { x: p.x, y: p.y, at: now, step: 0, sp: 0, fresh: false, cut: true }); continue; } // left and right swapped, or someone else
        const q = Math.min(1, 0.4 + (d / dt) * 0.22), dx = (p.x - h.x) * q, dy = (p.y - h.y) * q; h.x += dx; h.y += dy; h.u += dx / T.sw; h.v += dy / T.sw; h.step = Math.hypot(dx, dy) / T.sw; h.sp = h.step / dt; h.at = now; h.fresh = true;
      }
      const c = sh && hp ? mid(sh, hp) : sh ? { x: sh.x, y: sh.y + T.sw * 0.7 } : hp ? { x: hp.x, y: hp.y - T.sw * 0.7 } : T.c; if (c) T.c = c;
      const w = Math.min(vw, VIEW.w * T.sw), hh = Math.min(vh, VIEW.h * T.sw), want = T.c ? { x: clamp(T.c.x, w / 2, vw - w / 2), y: clamp(T.c.y, hh / 2, vh - hh / 2), w, h: hh } : null;
      if (want) { if (!T.view || gone) T.view = want; else { const V = T.view; V.w += (want.w - V.w) * 0.04; V.h += (want.h - V.h) * 0.04; for (const [a, z] of [["x", 0.7], ["y", 0.5]]) { const o = want[a] - V[a], m = z * T.sw; if (Math.abs(o) > m) V[a] += (o - Math.sign(o) * m) * 0.1; } V.x = clamp(V.x, V.w / 2, vw - V.w / 2); V.y = clamp(V.y, V.h / 2, vh - V.h / 2); } }
      T.seenAt = now; return true;
    };
    return T;
  }
  window.Body = { create, PARTS, HOLD, VIEW };
})();

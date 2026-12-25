// 怎样才算「挥了一刀」：看最近 0.1 秒手真正挪了多远（抖动来回会抵消），够快才开始一刀；
// 这一刀还得真的穿过水果一段距离才算切开。手停在水果上、擦个边、慢慢飘过去都不算。
(() => {
  "use strict";
  const WIN = 95, GAP = 320, KEEP = 420;
  // x,y = 屏幕上的位置；u,v = 按肩宽算的位置（速度用它，站远站近一样）
  function create() {
    const H = {};
    const T = { reset: (k) => { delete H[k]; } };
    T.feed = (k, p, now, need) => {
      p = { ...p, t: now }; let h = H[k];
      if (!h || now - h.pts[h.pts.length - 1].t > GAP) { H[k] = { pts: [p], on: false, sp: 0, dir: null, len: 0, touch: new Map() }; return { on: false, sp: 0, segs: [], ended: h && h.on ? h.touch : null, len: h ? h.len : 0, touch: H[k].touch }; }
      const prev = h.pts[h.pts.length - 1]; h.pts.push(p); while (h.pts.length > 2 && now - h.pts[1].t > KEEP) h.pts.shift();
      let i = h.pts.length - 2; while (i > 0 && now - h.pts[i].t < WIN) i--;
      const ref = h.pts[i], dt = (now - ref.t) / 1000; let segs = [[prev, p]], ended = null, len = h.len;
      if (dt >= 0.04) {
        const du = p.u - ref.u, dv = p.v - ref.v, L = Math.hypot(du, dv), d = L ? { x: du / L, y: dv / L } : { x: 0, y: 0 }; h.sp = L / dt;
        const turned = h.on && h.dir && d.x * h.dir.x + d.y * h.dir.y < -0.15 && h.sp > need * 0.4;
        if (h.on && (h.sp < need * 0.45 || turned)) { ended = h.touch; h.touch = new Map(); h.on = false; h.len = 0; }
        if (!h.on && h.sp >= need) { h.on = true; h.dir = d; h.len = L; h.u0 = ref.u; h.v0 = ref.v; segs = []; for (let j = i; j < h.pts.length - 1; j++) segs.push([h.pts[j], h.pts[j + 1]]); }
        else if (h.on) { h.len = Math.max(h.len, Math.hypot(p.u - h.u0, p.v - h.v0)); h.dir = { x: h.dir.x * 0.6 + d.x * 0.4, y: h.dir.y * 0.6 + d.y * 0.4 }; }
      }
      return { on: h.on, sp: h.sp, segs, ended, len, touch: h.touch };
    };
    // how far this swipe has travelled inside a circle; one record per swipe and target
    T.pass = (s, key, cx, cy, R) => {
      let rec = s.touch.get(key);
      for (const [a, b] of s.segs) {
        const dx = b.x - a.x, dy = b.y - a.y, A = dx * dx + dy * dy, ox = a.x - cx, oy = a.y - cy; let t0 = 0, t1 = 1;
        if (A < 1e-6) { if (ox * ox + oy * oy > R * R) continue; }
        else { const B = 2 * (ox * dx + oy * dy), C = ox * ox + oy * oy - R * R, D = B * B - 4 * A * C; if (D <= 0) continue; const q = Math.sqrt(D); t0 = Math.max(0, (-B - q) / (2 * A)); t1 = Math.min(1, (-B + q) / (2 * A)); if (t0 >= t1) continue; }
        const x0 = a.x + dx * t0, y0 = a.y + dy * t0, x1 = a.x + dx * t1, y1 = a.y + dy * t1;
        if (!rec) s.touch.set(key, rec = { x: x0, y: y0, max: 0, a: 0, done: false });
        const L = Math.hypot(x1 - rec.x, y1 - rec.y); if (L > rec.max) { rec.max = L; rec.a = Math.atan2(y1 - rec.y, x1 - rec.x); }
      }
      return rec;
    };
    return T;
  }
  window.Swipe = { create };
})();

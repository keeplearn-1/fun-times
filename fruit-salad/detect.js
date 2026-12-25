// 把身体识别的点变成「手在屏幕上的位置」。只看肩膀和手，按每个人自己的肩宽来算，
// 所以小朋友和大人、站近站远，都能够到整块画面。
(() => {
  "use strict";
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  // how far (in shoulder widths) the player has to reach to touch the edge of the play area
  const REACH = { x: 1.45, up: 1.2, dn: 0.9 };
  const HOLD = 260;
  function create() {
    const T = { body: null, hands: [null, null], pts: null, seenAt: -1e9, odd: 0, reach: { l: REACH.x, r: REACH.x, up: REACH.up, dn: REACH.dn } };
    T.reset = () => { T.body = null; T.hands = [null, null]; T.pts = null; T.odd = 0; const R = REACH; T.reach = { l: R.x, r: R.x, up: R.up, dn: R.dn }; };
    // lm = 33 pose points (0..1), vw/vh = camera frame size
    T.feed = (lm, vw, vh, now) => {
      const vis = (i) => (lm[i].visibility == null ? 1 : lm[i].visibility);
      if (!lm || vis(11) < 0.3 || vis(12) < 0.3) { T.pts = null; return false; }
      const P = (i) => ({ x: (1 - lm[i].x) * vw, y: lm[i].y * vh }), a = P(11), b = P(12);
      const sw = Math.hypot(a.x - b.x, a.y - b.y), cx = (a.x + b.x) / 2, sy = (a.y + b.y) / 2;
      if (sw < vw * 0.03) { T.pts = null; return false; }
      const B = T.body, gone = now - T.seenAt > 900;
      if (!B || gone) T.body = { cx, sy, sw };
      else {
        const off = Math.hypot(cx - B.cx, sy - B.sy) / B.sw, k = sw / B.sw;
        T.odd = off > 1.1 || k > 1.6 || k < 0.45 ? T.odd + 1 : 0; // someone else stepped in
        if (T.odd > 9) { T.body = { cx, sy, sw }; T.odd = 0; T.hands = [null, null]; }
        else { B.cx += (cx - B.cx) * 0.14; B.sy += (sy - B.sy) * 0.14; B.sw += (sw - B.sw) * (sw > B.sw ? 0.12 : 0.04); } // turning sideways shouldn't shrink the ruler at once
      }
      T.seenAt = now;
      const C = T.body, R = REACH, fit = (v, max, min) => clamp(v - 0.12, min, max), q = T.reach;
      // close to the phone the frame ends before the arm does: use what the camera can see
      const want = { l: fit(C.cx / C.sw, R.x, 0.75), r: fit((vw - C.cx) / C.sw, R.x, 0.75), up: fit(C.sy / C.sw, R.up, 0.7), dn: fit((vh - C.sy) / C.sw, R.dn, 0.5) };
      for (const k in want) q[k] += (want[k] - q[k]) * (gone || !B ? 1 : 0.08);
      const N = (p) => T.norm((p.x - C.cx) / C.sw, (p.y - C.sy) / C.sw);
      T.pts = { nose: N(P(0)), ls: N(a), rs: N(b), le: vis(13) > 0.3 ? N(P(13)) : null, re: vis(14) > 0.3 ? N(P(14)) : null };
      [[15, 17, 19], [16, 18, 20]].forEach(([w, p, i], k) => {
        if (vis(w) < 0.22) return;
        const W = P(w), A = P(p), I = P(i), kx = (A.x + I.x) / 2, ky = (A.y + I.y) / 2, hx = W.x + (kx - W.x) * 1.5, hy = W.y + (ky - W.y) * 1.5;
        // a hand below or beside the picture is only a guess, so it may be drawn but it cannot cut
        const out = lm[w].y > 1 || lm[w].y < 0 || lm[w].x > 1 || lm[w].x < 0;
        T.hand(k, (hx - C.cx) / C.sw, (hy - C.sy) / C.sw, now); if (T.hands[k]) T.hands[k].out = out;
      });
      return true;
    };
    // body units -> -1..1 inside the play area, 0 = shoulder line / body middle
    T.norm = (u, v) => ({ x: clamp(u < 0 ? u / T.reach.l : u / T.reach.r, -1.25, 1.25), y: clamp(v < 0 ? v / T.reach.up : v / T.reach.dn, -1.25, 1.5) });
    T.hand = (k, u, v, now) => {
      const h = T.hands[k];
      // steady the hand when it rests (trackers tremble a little), follow it exactly when it swings
      if (h && now - h.at < HOLD && Math.hypot(u - h.u, v - h.v) < 2.6) { const q = Math.min(1, 0.4 + Math.hypot(u - h.u, v - h.v) / Math.max(0.02, (now - h.at) / 1000) * 0.22); u = h.u + (u - h.u) * q; v = h.v + (v - h.v) * q; }
      const n = T.norm(u, v);
      if (h && now - h.at < HOLD + 60) {
        const dt = Math.max(0.012, (now - h.at) / 1000), step = Math.hypot(u - h.u, v - h.v), jump = step > 2.6 || step / dt > 24;
        h.speed = jump ? 0 : Math.max(step / dt, h.speed * 0.55); h.path = jump ? 0 : step; h.px = h.x; h.py = h.y; h.x = n.x; h.y = n.y; h.u = u; h.v = v; h.at = now; h.fresh = !jump; h.jump = jump;
      } else T.hands[k] = { x: n.x, y: n.y, px: n.x, py: n.y, u, v, speed: 0, path: 0, at: now, fresh: false, jump: false };
    };
    T.seen = (now, ms = 900) => now - T.seenAt < ms;
    return T;
  }
  window.Detect = { create, REACH, HOLD };
})();

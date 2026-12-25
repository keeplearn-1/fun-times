// 把身体识别的点变成「会动的小身体」：头、手、手肘、膝盖、脚，还有「跳了一下」。
// 不需要先站好量身高：一直按这个人现在的肩宽来算，跑来跑去、站近站远都跟得上。
(() => {
  "use strict";
  const PARTS = { hl: [[15, 17, 19], 0.35], hr: [[16, 18, 20], 0.35], fl: [[27, 31], 0.5], fr: [[28, 32], 0.5], el: [[13], 0.5], er: [[14], 0.5], kl: [[25], 0.5], kr: [[26], 0.5], hd: [[0], 0.5] };
  const MOVE_MS = 500, GAP = 380;
  function create() {
    const T = { b: null, parts: {}, seenAt: -1e9, lines: null, easy: 0, v: 0, onHop: null, feetSince: 0, feetAt: -1e9 };
    let win = [], up = 0, lastHop = -1e9, odd = 0, lastT = 0;
    T.reset = () => { T.b = null; T.parts = {}; T.lines = null; T.seenAt = -1e9; T.v = 0; win = []; up = 0; };
    // lm = 33 个点（0..1），map 把它换成屏幕坐标
    T.feed = (lm, map, now) => {
      const vis = (i) => (lm[i].visibility == null ? 1 : lm[i].visibility);
      if (!lm || vis(11) < 0.35 || vis(12) < 0.35) return false;
      const P = (i) => map(lm[i]), a = P(11), c = P(12), cx = (a.x + c.x) / 2, sy = (a.y + c.y) / 2;
      let ruler = Math.hypot(a.x - c.x, a.y - c.y);
      if (vis(23) > 0.5 && vis(24) > 0.5) { const p = P(23), q = P(24); ruler = Math.max(ruler, 0.6 * Math.hypot((p.x + q.x) / 2 - cx, (p.y + q.y) / 2 - sy)); } // 转身时肩膀变窄，用身子的长度补上
      if (ruler < 12) return false;
      const nose = P(0), noseOk = vis(0) > 0.4, hy = noseOk ? nose.y : sy - ruler * 0.8;
      const dt = Math.min(0.2, Math.max(0.005, (now - lastT) / 1000)); lastT = now;
      let B = T.b;
      const far = B && (Math.hypot(cx - B.cx, sy - B.sy) > 3 * B.sw || ruler > B.sw * 1.7 || ruler < B.sw * 0.45);
      odd = far ? odd + 1 : 0;
      if (B && far && odd < 5 && now - T.seenAt < 1500) return false; // 一两帧认错了，不理它
      if (!B || now - T.seenAt > 1500 || odd >= 5) { T.b = B = { cx, sy, sw: ruler, x: cx, base: sy, neck: sy - hy, since: now }; T.parts = {}; win = []; up = 0; odd = 0; }
      const ease = (tau) => 1 - Math.exp(-dt / tau);
      B.cx = cx; B.sy = sy; B.sw += (ruler - B.sw) * ease(ruler > B.sw ? 0.5 : 1.6);
      B.x += (cx - B.x) * ease(0.3); B.base += (sy - B.base) * ease(0.9); B.neck += (Math.min(sy - hy, B.sw * 1.3) - B.neck) * ease(1);
      T.seenAt = now;

      // 跳：半秒之内，头和肩膀一起往上蹿（只举手，头不会动；慢慢走近也不会这么快）
      win.push({ t: now, sy, hy, ruler }); while (win.length && now - win[0].t > 560) win.shift();
      let ls = -1e9, lh = -1e9; for (const w of win) { ls = Math.max(ls, w.sy); lh = Math.max(lh, w.hy); }
      const steady = Math.abs(ruler / win[0].ruler - 1) < 0.12, th = 0.28 - (steady ? 0.1 * T.easy : 0), // 走近走远时不放宽
         rise = (ls - sy) / B.sw, hr = noseOk ? (lh - hy) / B.sw : rise;
      if (rise > th && hr > th * 0.7) up += dt > 0.085 ? 2 : 1; else up = 0;
      B.rise = rise;
      if (up >= 2 && now - lastHop > 330) { lastHop = now; up = 0; win = [{ t: now, sy, hy, ruler }]; T.hopAt = now; if (T.onHop) T.onHop(now); }

      const sp = [];
      for (const k in PARTS) {
        const [ids, need] = PARTS[k]; let x = 0, y = 0, ok = vis(ids[0]) >= need; const l0 = lm[ids[0]];
        if (l0.x < -0.02 || l0.x > 1.02 || l0.y < -0.02 || l0.y > 1.02) ok = false; // 画面外的只是猜的
        if (!ok) { if (T.parts[k] && now - T.parts[k].t > GAP) delete T.parts[k]; continue; }
        for (const i of ids) { const p = P(i); x += p.x; y += p.y; } x /= ids.length; y /= ids.length;
        const h = T.parts[k];
        if (!h || now - h.t > GAP) { T.parts[k] = { x, y, px: x, py: y, t: now, moved: 0, hist: [{ x, y, t: now, bx: cx, by: sy }] }; continue; }
        const step = Math.hypot(x - h.x, y - h.y) / B.sw, el = Math.max(0.012, (now - h.t) / 1000);
        if (step > 2.8) { h.x = h.px = x; h.y = h.py = y; h.t = now; h.hist = [{ x, y, t: now, bx: cx, by: sy }]; h.moved = 0; continue; } // 突然跳到别处，多半是认错
        const q = Math.min(1, 0.4 + (step / el) * 0.16); h.px = h.x; h.py = h.y; h.x += (x - h.x) * q; h.y += (y - h.y) * q; h.t = now;
        h.hist.push({ x: h.x, y: h.y, t: now, bx: cx, by: sy }); while (now - h.hist[0].t > MOVE_MS) h.hist.shift();
        // 手自己动了多少；整个人晃来晃去带着手动，只算六成
        let m = 0; for (const p of h.hist) { const dx = p.x - h.x, dy = p.y - h.y; m = Math.max(m, Math.hypot(dx, dy) * (k === "hd" ? 1 : 0.6), Math.hypot(dx - p.bx + cx, dy - p.by + sy)); } h.moved = m / B.sw; sp.push(Math.hypot(h.x - h.px, h.y - h.py) / B.sw / el);
      }
      sp.sort((p, q) => q - p); const top = sp.slice(0, 3); // 动得多快：最快的三个部位，肩宽/秒
      T.v += ((top.length ? top.reduce((p, q) => p + Math.min(q, 14), 0) / top.length : 0) - T.v) * ease(0.35);
      if (T.parts.fl || T.parts.fr) { if (now - T.feetAt > 1200) T.feetSince = now; T.feetAt = now; }
      const L = (i, j, n = 0.45) => (vis(i) > n && vis(j) > n ? [P(i), P(j)] : null);
      T.lines = [L(11, 12, 0.3), L(11, 13), L(13, 15), L(12, 14), L(14, 16), L(23, 25, 0.5), L(25, 27, 0.5), L(24, 26, 0.5), L(26, 28, 0.5)].filter(Boolean);
      return true;
    };
    T.seen = (now, ms = 1500) => now - T.seenAt < ms;
    T.feet = (now) => now - T.feetAt < 700 && now - T.feetSince > 700;
    return T;
  }
  window.KidTrack = { create };
})();

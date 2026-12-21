// 滑雪大回转的动作识别。只要看到头和肩膀就能玩；看得到髋和膝盖时会用它们，更准。
// 坐标：镜像后的画面像素（你的左边 = 屏幕左边）。方向 -1 = 左，1 = 右。
// 三个动作：
//   侧弓步：身体往一边移、同时往下沉 → steer（-1..1，连续的）
//            上半身：肩膀中点的左右位移 + 下沉；有腿：髋的左右位移 + 下沉
//   下蹲：往下沉、左右不偏 → tuck（0..1）
//   肘碰对侧膝：一边的手肘（或手腕）往下、越过身体中线到另一边 → 事件 cross（side = 被碰的那条腿那边）
//            看得到膝盖时，膝盖抬高 + 对侧手过来也算
(function (root) {
  "use strict";
  const DEF = {
    dead: 0.12, full: 0.5,   // 左右位移的死区 / 满打方向（肩宽的倍数）
    lungeDrop: 0.12,         // 侧弓步至少沉这么多（肩宽的倍数），不沉只拐一点点
    tuckDrop: 0.45,          // 下蹲沉到这么多算压低（肩宽的倍数）
    cross: 0.05,             // 手肘越过中线多少（肩宽的倍数）
    low: 0.3,                // 手肘至少比肩膀低这么多（肩宽的倍数）
    lift: 0.42,              // 有腿时：膝盖抬高这么多（大腿长的倍数）
  };
  const med = (a) => { if (!a.length) return 0; const s = a.slice().sort((x, y) => x - y); return s[s.length >> 1]; };
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const dist = (a, b) => (a && b ? Math.hypot(a.x - b.x, a.y - b.y) : 1e9);
  const sgn = (v) => (v < 0 ? -1 : 1);
  const hasLegs = (f) => !!(f.lh && f.rh && f.lk && f.rk);

  function create(o) {
    const P = Object.assign({}, DEF, o || {});
    let S;
    function reset() {
      S = { base: null, leg: null, samples: [], legSamples: [], scale: 1, shift: 0, drop: 0, liftL: 0, liftR: 0, steer: 0, steerRaw: 0, tuck: 0, tucking: false,
        shallow: false, lungeSide: 0, lungeSince: -1, crossArm: false, crossK: 0, crossSide: 0, crossOn: false, crossSince: -1, lastCrossT: -9, kneeOnlySince: -1,
        legs: false, upper: false, calmN: 0 };
    }
    reset();

    function measure(f) {
      if (!f || !f.nose || !f.ls || !f.rs) return null;
      const sw = Math.hypot(f.rs.x - f.ls.x, f.rs.y - f.ls.y);
      if (sw < 8) return null;
      return { sw, sh: { x: (f.ls.x + f.rs.x) / 2, y: (f.ls.y + f.rs.y) / 2 }, noseY: f.nose.y };
    }
    function measureLegs(f) {
      if (!hasLegs(f)) return null;
      const hip = { x: (f.lh.x + f.rh.x) / 2, y: (f.lh.y + f.rh.y) / 2 };
      const th = (dist(f.lh, f.lk) + dist(f.rh, f.rk)) / 2;
      return th > 6 ? { hip, th, kLY: f.lk.y, kRY: f.rk.y } : null;
    }

    // 校准：站直别动时一帧一帧喂进来，最后 finishCalib()。只要求看到头和肩膀
    function collect(f) { const m = measure(f); if (m) { S.samples.push(m); const l = measureLegs(f); if (l) S.legSamples.push(l); } return S.samples.length; }
    function setLegBase(ls) {
      S.leg = { hipX: med(ls.map((m) => m.hip.x)), hipY: med(ls.map((m) => m.hip.y)), th: med(ls.map((m) => m.th)), kLY: med(ls.map((m) => m.kLY)), kRY: med(ls.map((m) => m.kRY)) };
    }
    function finishCalib() {
      const s = S.samples; if (s.length < 5) return false;
      S.base = { sw: med(s.map((m) => m.sw)), shX: med(s.map((m) => m.sh.x)), shY: med(s.map((m) => m.sh.y)), noseY: med(s.map((m) => m.noseY)) };
      if (S.legSamples.length > s.length * 0.7) setLegBase(S.legSamples); else S.leg = null;
      S.samples = []; S.legSamples = []; S.scale = 1;
      return true;
    }

    function feed(f, t) {
      const ev = [], B = S.base; if (!B) return ev;
      const m = measure(f); S.upper = !!m; if (!m) return ev;
      const lg = measureLegs(f), L = S.leg;
      const useLegs = !!(lg && L);
      S.legs = useLegs;
      const sw = B.sw * S.scale;

      // ---- 往哪边移、沉了多少 ----
      let shift, drop, lungeDrop, tuckDrop;
      if (useLegs) {
        const th = L.th * S.scale;
        shift = (lg.hip.x - L.hipX) / sw; drop = (lg.hip.y - L.hipY) / th;
        lungeDrop = P.lungeDrop * 0.55; tuckDrop = P.tuckDrop * 0.53; // 换成大腿长的单位
        S.liftL += ((L.kLY - lg.kLY) / th - S.liftL) * 0.6;
        S.liftR += ((L.kRY - lg.kRY) / th - S.liftR) * 0.6;
      } else {
        shift = (m.sh.x - B.shX) / sw; drop = (m.sh.y - B.shY) / sw;
        lungeDrop = P.lungeDrop; tuckDrop = P.tuckDrop;
        S.liftL *= 0.8; S.liftR *= 0.8;
      }
      S.shift += (shift - S.shift) * 0.5;
      S.drop += (drop - S.drop) * 0.5;

      // ---- 肘碰对侧膝 ----
      // 右手肘往下越过中线到左边 = 碰左膝（side -1）；左手肘到右边 = 碰右膝（side 1）
      let best = 0, bestSide = 0;
      for (const side of [-1, 1]) {
        const el = side < 0 ? f.re : f.le, wr = side < 0 ? f.rw : f.lw;
        let k = 0;
        if (el) k = clamp(((el.x - m.sh.x) * side / sw + 0.25) / (P.cross + 0.25), 0, 1) * clamp((el.y - m.sh.y) / sw / P.low, 0, 1);
        if (wr) k = Math.max(k, clamp(((wr.x - m.sh.x) * side / sw) / (P.cross + 0.3), 0, 1) * clamp(((wr.y - m.sh.y) / sw - 0.5) / 0.4, 0, 1));
        // 看得到膝盖时：膝盖抬高、对侧的手靠过去也算
        if (useLegs) {
          const lift = side < 0 ? S.liftL : S.liftR, knee = side < 0 ? f.lk : f.rk;
          const near = Math.min(dist(el, knee), dist(wr, knee) * 0.9) / sw;
          if (lift > P.lift && near < 1.0) k = Math.max(k, 1);
        }
        if (k > best) { best = k; bestSide = side; }
      }
      S.crossK = best; S.crossArm = best > 0.5;
      if (best >= 0.999 && !S.crossOn) {
        if (S.crossSince < 0) S.crossSince = t;
        if (t - S.crossSince >= 0.06 && t - S.lastCrossT > 0.45) { S.crossOn = true; S.crossSide = bestSide; S.lastCrossT = t; ev.push({ type: "cross", side: bestSide }); }
      } else if (best < 0.999) S.crossSince = -1;
      if (S.crossOn && best < 0.4) { S.crossOn = false; ev.push({ type: "crossEnd" }); }
      // 只抬了膝盖、手没过来
      const kneeUp = useLegs && Math.max(S.liftL, S.liftR) > P.lift;
      if (kneeUp && !S.crossArm && !S.crossOn) { if (S.kneeOnlySince < 0) S.kneeOnlySince = t; if (t - S.kneeOnlySince > 0.6) { ev.push({ type: "kneeOnly", side: S.liftL > S.liftR ? -1 : 1 }); S.kneeOnlySince = t + 9; } }
      else if (!kneeUp) S.kneeOnlySince = -1;
      // 正在碰膝、刚碰完时：身子会弯下去，不算拐弯也不算下蹲
      const busy = best > 0.35 || S.crossOn || t - S.lastCrossT < 0.5 || Math.max(S.liftL, S.liftR) > 0.25;

      // ---- 侧弓步 → 方向 ----
      const a = Math.abs(S.shift);
      let raw = clamp((a - P.dead) / (P.full - P.dead), 0, 1);
      if (busy) raw = 0;
      S.shallow = raw > 0.3 && S.drop < lungeDrop;
      const gate = S.drop >= lungeDrop ? 1 : 0.35 + 0.3 * clamp(S.drop / lungeDrop, 0, 1);
      S.steerRaw = sgn(S.shift) * raw;
      S.steer += (S.steerRaw * gate - S.steer) * 0.45;
      const ls = raw > 0.45 && S.drop >= lungeDrop ? sgn(S.shift) : 0;
      if (ls !== S.lungeSide) {
        if (ls && S.lungeSince < 0) S.lungeSince = t;
        if (!ls || t - S.lungeSince >= 0.15) { if (ls) ev.push({ type: "lunge", side: ls }); else if (S.lungeSide) ev.push({ type: "lungeEnd", side: S.lungeSide }); S.lungeSide = ls; S.lungeSince = -1; }
      } else S.lungeSince = -1;

      // ---- 下蹲 → 压低加速 ----
      const tuckOK = a < 0.3 && !busy;
      S.tuck = tuckOK ? clamp((S.drop - tuckDrop * 0.55) / (tuckDrop * 0.9), 0, 1) : 0;
      const tk = tuckOK && S.drop > tuckDrop;
      if (tk && !S.tucking) { S.tucking = true; ev.push({ type: "tuck" }); }
      else if (!tk && S.tucking && (S.drop < tuckDrop * 0.7 || !tuckOK)) { S.tucking = false; ev.push({ type: "tuckEnd" }); }

      // ---- 站直不动时慢慢跟上位置（往前往后挪一点也不乱） ----
      const calm = a < 0.08 && Math.abs(S.drop) < 0.06 && !busy;
      S.calmN = calm ? S.calmN + 1 : 0;
      if (calm) {
        S.scale += (clamp(m.sw / B.sw, 0.6, 1.6) - S.scale) * 0.02;
        B.shX += (m.sh.x - B.shX) * 0.01; B.shY += (m.sh.y - B.shY) * 0.02;
        if (useLegs) { L.hipX += (lg.hip.x - L.hipX) * 0.01; L.hipY += (lg.hip.y - L.hipY) * 0.02; L.kLY += (lg.kLY - L.kLY) * 0.02; L.kRY += (lg.kRY - L.kRY) * 0.02; }
        // 开头没拍到腿、后来站远了拍到了：站直一会儿就开始用腿
        if (!L && lg) { S.legSamples.push(lg); if (S.legSamples.length >= 30) { setLegBase(S.legSamples); S.legSamples = []; } }
      } else if (!L) S.legSamples = [];
      return ev;
    }

    return {
      get s() { return S; }, get opts() { return P; },
      set(o) { Object.assign(P, o); }, reset, collect, finishCalib, feed,
      clearCalib() { S.samples = []; S.legSamples = []; }, get calibrated() { return !!S.base; },
    };
  }
  root.SkiDetect = { create };
})(typeof window !== "undefined" ? window : globalThis);

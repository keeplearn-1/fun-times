// 滑雪大回转的动作识别：要看到头、肩膀、髋和膝盖（脚踝看得到更好）
// 坐标：镜像后的画面像素（你的左边 = 屏幕左边）。方向 -1 = 左，1 = 右。
// 三个动作：
//   侧弓步：髋往一边移、同时往下沉 → steer（-1..1，连续的）
//   下蹲：髋往下沉、左右不偏 → tuck（0..1）
//   肘碰对侧膝：一边膝盖抬高，另一边的手肘/手腕过来碰它 → 事件 cross（side = 抬起来的那条腿）
(function (root) {
  "use strict";
  const DEF = {
    dead: 0.12,      // 髋左右偏移的死区（肩宽的倍数）
    full: 0.55,      // 偏到这么多就算满打方向
    lungeDrop: 0.07, // 侧弓步要沉下去的量（大腿长的倍数），不沉只算一点点
    tuckDrop: 0.24,  // 下蹲沉到这么多算压低
    lift: 0.42,      // 膝盖抬高这么多（大腿长的倍数）
    reach: 0.95,     // 手肘/手腕离膝盖这么近（肩宽的倍数）
  };
  const med = (a) => { if (!a.length) return 0; const s = a.slice().sort((x, y) => x - y); return s[s.length >> 1]; };
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const dist = (a, b) => (a && b ? Math.hypot(a.x - b.x, a.y - b.y) : 1e9);
  const sgn = (v) => (v < 0 ? -1 : 1);

  function create(o) {
    const P = Object.assign({}, DEF, o || {});
    let S;
    function reset() {
      S = { base: null, samples: [], scale: 1, shift: 0, drop: 0, liftL: 0, liftR: 0, steer: 0, steerRaw: 0, tuck: 0, tucking: false,
        shallow: false, lungeSide: 0, lungeSince: -1, crossArm: false, crossSince: -1, crossSide: 0, crossOn: false, kneeOnlySince: -1,
        lastCrossT: -9, legs: false };
    }
    reset();

    function measure(f) {
      if (!f || !f.nose || !f.ls || !f.rs || !f.lh || !f.rh || !f.lk || !f.rk) return null;
      const sw = Math.hypot(f.rs.x - f.ls.x, f.rs.y - f.ls.y);
      if (sw < 8) return null;
      const hip = { x: (f.lh.x + f.rh.x) / 2, y: (f.lh.y + f.rh.y) / 2 };
      const sh = { x: (f.ls.x + f.rs.x) / 2, y: (f.ls.y + f.rs.y) / 2 };
      const th = (dist(f.lh, f.lk) + dist(f.rh, f.rk)) / 2;
      return { sw, hip, sh, th, tor: dist(sh, hip), kLY: f.lk.y, kRY: f.rk.y };
    }

    // 校准：站直别动时一帧一帧喂进来，最后 finishCalib()
    function collect(f) { const m = measure(f); if (m) S.samples.push(m); return S.samples.length; }
    function finishCalib() {
      const s = S.samples; if (s.length < 5) return false;
      S.base = { sw: med(s.map((m) => m.sw)), hipX: med(s.map((m) => m.hip.x)), hipY: med(s.map((m) => m.hip.y)), th: med(s.map((m) => m.th)),
        tor: med(s.map((m) => m.tor)), kLY: med(s.map((m) => m.kLY)), kRY: med(s.map((m) => m.kRY)) };
      if (S.base.th < 6) S.base.th = S.base.tor * 0.8;
      S.samples = []; S.scale = 1;
      return true;
    }

    function feed(f, t) {
      const ev = [], B = S.base; if (!B) return ev;
      const m = measure(f); S.legs = !!m; if (!m) return ev;
      const sw = B.sw * S.scale, th = B.th * S.scale;
      S.shift += ((m.hip.x - B.hipX) / sw - S.shift) * 0.5;
      S.drop += ((m.hip.y - B.hipY) / th - S.drop) * 0.5;
      S.liftL += ((B.kLY - m.kLY) / th - S.liftL) * 0.6;
      S.liftR += ((B.kRY - m.kRY) / th - S.liftR) * 0.6;
      const lifted = Math.max(S.liftL, S.liftR);

      // ---- 肘碰对侧膝 ----
      // 左膝抬起来时看右边的手肘/手腕，反过来也一样
      const side = S.liftL > S.liftR ? -1 : 1, lift = side < 0 ? S.liftL : S.liftR, other = side < 0 ? S.liftR : S.liftL;
      const knee = side < 0 ? f.lk : f.rk, el = side < 0 ? f.re : f.le, wr = side < 0 ? f.rw : f.lw;
      const near = Math.min(dist(el, knee), dist(wr, knee) * 0.9) / sw;
      // 手腕越过身体中线、在肩膀下面，也算碰过来（手肘常常被膝盖挡住看不清）
      const crossed = wr && (wr.x - m.hip.x) * side > 0.05 * sw && wr.y > m.sh.y + 0.2 * sw;
      S.crossArm = near < P.reach || !!crossed;
      const up = lift > P.lift && other < Math.max(0.25, lift * 0.55);
      if (up && S.crossArm && !S.crossOn) {
        if (S.crossSince < 0) S.crossSince = t;
        if (t - S.crossSince >= 0.06 && t - S.lastCrossT > 0.45) { S.crossOn = true; S.crossSide = side; S.lastCrossT = t; ev.push({ type: "cross", side }); }
      } else if (!up || !S.crossArm) S.crossSince = -1;
      if (up && !S.crossArm && !S.crossOn) { if (S.kneeOnlySince < 0) S.kneeOnlySince = t; if (t - S.kneeOnlySince > 0.6) { ev.push({ type: "kneeOnly", side }); S.kneeOnlySince = t + 9; } }
      else if (!up) S.kneeOnlySince = -1;
      if (S.crossOn && lifted < 0.2) { S.crossOn = false; ev.push({ type: "crossEnd" }); }

      // ---- 侧弓步 → 方向 ----
      const a = Math.abs(S.shift);
      let raw = clamp((a - P.dead) / (P.full - P.dead), 0, 1);
      if (lifted > 0.25) raw = 0; // 抬膝时单脚站，髋会歪一点，不算拐弯
      S.shallow = raw > 0.3 && S.drop < P.lungeDrop;
      const gate = S.drop >= P.lungeDrop ? 1 : 0.35 + 0.3 * clamp(S.drop / P.lungeDrop, 0, 1);
      S.steerRaw = sgn(S.shift) * raw;
      S.steer += (S.steerRaw * gate - S.steer) * 0.45;
      const ls = raw > 0.45 && S.drop >= P.lungeDrop ? sgn(S.shift) : 0;
      if (ls !== S.lungeSide) {
        if (ls && S.lungeSince < 0) S.lungeSince = t;
        if (!ls || t - S.lungeSince >= 0.15) { if (ls) ev.push({ type: "lunge", side: ls }); else if (S.lungeSide) ev.push({ type: "lungeEnd", side: S.lungeSide }); S.lungeSide = ls; S.lungeSince = -1; }
      } else S.lungeSince = -1;

      // ---- 下蹲 → 压低加速 ----
      const tuckOK = a < 0.26 && lifted < 0.25;
      S.tuck = tuckOK ? clamp((S.drop - P.tuckDrop * 0.55) / (P.tuckDrop * 0.9), 0, 1) : 0;
      const tk = tuckOK && S.drop > P.tuckDrop;
      if (tk && !S.tucking) { S.tucking = true; ev.push({ type: "tuck" }); }
      else if (!tk && S.tucking && (S.drop < P.tuckDrop * 0.7 || !tuckOK)) { S.tucking = false; ev.push({ type: "tuckEnd" }); }

      // ---- 站直不动时慢慢跟上位置（往前往后挪一点也不乱） ----
      const calm = a < 0.08 && Math.abs(S.drop) < 0.05 && lifted < 0.1 && Math.abs(S.liftL - S.liftR) < 0.08;
      if (calm) {
        S.scale += (clamp(m.tor / B.tor, 0.6, 1.6) - S.scale) * 0.02;
        B.hipX += (m.hip.x - B.hipX) * 0.01; B.hipY += (m.hip.y - B.hipY) * 0.02;
        B.kLY += (m.kLY - B.kLY) * 0.02; B.kRY += (m.kRY - B.kRY) * 0.02;
      }
      return ev;
    }

    return {
      get s() { return S; }, get opts() { return P; },
      set(o) { Object.assign(P, o); }, reset, collect, finishCalib, feed,
      clearCalib() { S.samples = []; }, get calibrated() { return !!S.base; },
    };
  }
  root.SkiDetect = { create };
})(typeof window !== "undefined" ? window : globalThis);

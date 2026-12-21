// 热气球邮差的动作识别：只要看到头、肩膀（手机离近一点、看不到腿也能玩）
// 坐标：镜像后的画面像素（你的左边 = 屏幕左边）。方向 -1 = 左，1 = 右。尺子用肩宽。
// 四个动作：
//   踮脚：头和肩膀一起往上升一点
//   下蹲：头和肩膀一起往下沉很多
//   拉绳：两只手先举过头，再一起拉到肩膀高度
//   侧弯腰：肩膀连线歪下去，头也往同一边偏
(function (root) {
  "use strict";
  const DEF = { riseOn: 0.09, squatOn: 0.45, bendLat: 0.15, bendDeg: 14 };
  const med = (a) => { if (!a.length) return 0; const s = a.slice().sort((x, y) => x - y); return s[s.length >> 1]; };
  const sgn = (v) => (v < 0 ? -1 : 1);

  function create(o) {
    const P = Object.assign({}, DEF, o || {});
    let S;
    function reset() {
      S = { base: null, samples: [], sm: null, noseRise: 0, shRise: 0, rise: 0, shift: 0, tilt: 0,
        up: false, upT: -9, upSince: -1, downSince: -1, squat: false, sqT: -9, sqSince: -1, sqOff: -1,
        bend: false, bendDir: 0, bendSince: -1, armsUpT: -9, pullT: -9, handsUp: false, lwHighT: -9, rwHighT: -9 };
    }
    reset();

    function measure(f) {
      if (!f || !f.nose || !f.ls || !f.rs) return null;
      const w = Math.hypot(f.rs.x - f.ls.x, f.rs.y - f.ls.y);
      if (w < 12) return null;
      return { w, shY: (f.ls.y + f.rs.y) / 2, noseX: f.nose.x, noseY: f.nose.y, tilt: Math.atan2(f.rs.y - f.ls.y, f.rs.x - f.ls.x) * 57.2958 };
    }

    // 校准：面朝手机站好、手放下、别动，一帧一帧喂进来，最后 finishCalib()
    function collect(f) { const m = measure(f); if (m) S.samples.push(m); return S.samples.length; }
    function finishCalib() {
      const s = S.samples; if (s.length < 6) return false;
      S.base = { w: med(s.map((m) => m.w)), shY: med(s.map((m) => m.shY)), noseY: med(s.map((m) => m.noseY)), noseX: med(s.map((m) => m.noseX)), tilt: med(s.map((m) => m.tilt)) };
      S.samples = []; S.sm = null;
      return true;
    }

    function feed(f, t) {
      const ev = [], B = S.base; if (!B) return ev;
      const m = measure(f); if (!m) return ev;
      if (!S.sm) S.sm = Object.assign({}, m);
      const k = 0.45, sm = S.sm;
      for (const key of ["shY", "noseY", "noseX", "tilt"]) sm[key] += (m[key] - sm[key]) * k;
      sm.w += (m.w - sm.w) * 0.2;
      S.noseRise = (B.noseY - sm.noseY) / B.w;
      S.shRise = (B.shY - sm.shY) / B.w;
      S.rise = (S.noseRise + S.shRise) / 2;
      S.shift = (sm.noseX - B.noseX) / B.w;
      S.tilt = sm.tilt - B.tilt;

      // ---- 侧弯腰 ----
      const at = Math.abs(S.tilt), as = Math.abs(S.shift);
      const bendCand = !S.squat && ((at > P.bendDeg && as > P.bendLat && sgn(S.shift) === sgn(S.tilt)) || at > P.bendDeg + 9);
      if (bendCand) {
        if (S.bendSince < 0) S.bendSince = t;
        if (!S.bend && t - S.bendSince >= 0.12) { S.bend = true; S.bendDir = at > P.bendDeg ? sgn(S.tilt) : sgn(S.shift); ev.push({ type: "bend", dir: S.bendDir }); }
      } else if (at < P.bendDeg * 0.5) {
        S.bendSince = -1; if (S.bend) { S.bend = false; ev.push({ type: "bendEnd" }); }
      }

      // ---- 下蹲：头和肩膀都往下沉 ----
      const drop = -S.rise;
      if (!S.squat) {
        if (drop > P.squatOn && -S.noseRise > P.squatOn * 0.6 && -S.shRise > P.squatOn * 0.6 && !S.bend) {
          if (S.sqSince < 0) S.sqSince = t;
          if (t - S.sqSince >= 0.1) { S.squat = true; S.sqT = t; S.sqOff = -1; if (S.up) { S.up = false; ev.push({ type: "upEnd", hold: t - S.upT, cancel: true }); } ev.push({ type: "squat" }); }
        } else S.sqSince = -1;
      } else if (drop < P.squatOn * 0.5) {
        if (S.sqOff < 0) S.sqOff = t;
        if (t - S.sqOff >= 0.1) { S.squat = false; S.sqSince = -1; ev.push({ type: "squatEnd", hold: t - S.sqT }); }
      } else S.sqOff = -1;

      // ---- 拉绳：两只手先举过头，再一起拉到肩膀高度（手出了画面上边也算举着） ----
      const w = B.w;
      if (f.lw && f.lw.y < f.nose.y) S.lwHighT = t;
      if (f.rw && f.rw.y < f.nose.y) S.rwHighT = t;
      const hi = (wr, el, hT) => (wr ? wr.y < f.nose.y : (el && el.y < m.shY - 0.4 * w) || t - hT < 0.5);
      const lo = (wr, el) => (wr ? wr.y > m.shY - 0.3 * w : el ? el.y > m.shY - 0.05 * w : false);
      const both = hi(f.lw, f.le, S.lwHighT) && hi(f.rw, f.re, S.rwHighT);
      if (both) { S.armsUpT = t; S.handsUp = true; }
      if (S.handsUp && !both && lo(f.lw, f.le) && lo(f.rw, f.re)) {
        S.handsUp = false;
        if (t - S.armsUpT < 1.6 && t - S.pullT > 0.4) { S.pullT = t; ev.push({ type: "pull" }); }
      }
      if (S.handsUp && t - S.armsUpT > 3) S.handsUp = false;

      // ---- 踮脚：头和肩膀一起往上升（举手时肩膀会耸，所以头也得升） ----
      const armsHigh = both || t - S.armsUpT < 0.5;
      const upCand = !S.squat && !S.bend && at < 12 && S.rise > P.riseOn && S.noseRise > P.riseOn * 0.6 && S.shRise > P.riseOn * 0.5 && !(armsHigh && S.noseRise < P.riseOn * 1.2);
      if (!S.up) {
        if (upCand) { if (S.upSince < 0) S.upSince = t; if (t - S.upSince >= 0.08) { S.up = true; S.upT = t; S.downSince = -1; ev.push({ type: "upStart" }); } }
        else S.upSince = -1;
      } else if (S.rise < P.riseOn * 0.45 || S.bend) {
        if (S.downSince < 0) S.downSince = t;
        if (t - S.downSince >= 0.08) { S.up = false; S.upSince = -1; ev.push({ type: "upEnd", hold: t - S.upT }); }
      } else S.downSince = -1;

      // ---- 站着不动时慢慢跟上位置（往前往后挪一点也不乱） ----
      const calm = !S.up && !S.squat && !S.bend && !S.handsUp && Math.abs(S.rise) < 0.05 && as < 0.08 && at < 5;
      if (calm) { B.noseY += (m.noseY - B.noseY) * 0.004; B.shY += (m.shY - B.shY) * 0.004; B.noseX += (m.noseX - B.noseX) * 0.004; B.w += (m.w - B.w) * 0.004; B.tilt += (m.tilt - B.tilt) * 0.004; }
      return ev;
    }

    return {
      get s() { return S; }, get opts() { return P; },
      set(o) { Object.assign(P, o); }, reset, collect, finishCalib, feed,
      clearCalib() { S.samples = []; }, get calibrated() { return !!S.base; },
    };
  }
  root.BalloonDetect = { create };
})(typeof window !== "undefined" ? window : globalThis);

// 热气球邮差的动作识别：要看到全身（头、肩、胯、膝、脚踝）
// 坐标：镜像后的画面像素（你的左边 = 屏幕左边）。方向 -1 = 左，1 = 右。
// 四个动作：踮脚（身体整个往上升一点）、下蹲（胯往下沉）、拉绳（两手从头顶拉到肩膀）、侧弯腰（肩膀歪、上身往一边偏）
(function (root) {
  "use strict";
  const DEF = { riseOn: 0.07, squatOn: 0.28, bendLat: 0.15, bendDeg: 9 };
  const med = (a) => { if (!a.length) return 0; const s = a.slice().sort((x, y) => x - y); return s[s.length >> 1]; };
  const mid = (a, b) => (a && b ? { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 } : a || b || null);
  const sgn = (v) => (v < 0 ? -1 : 1);

  function create(o) {
    const P = Object.assign({}, DEF, o || {});
    let S;
    function reset() {
      S = { base: null, samples: [], hipRise: 0, shRise: 0, ankRise: 0, lat: 0, tilt: 0, scale: 1,
        up: false, upT: -9, upSince: -1, downSince: -1, squat: false, sqT: -9, sqSince: -1, sqOff: -1,
        bend: false, bendDir: 0, bendSince: -1, armsUpT: -9, pullT: -9, handsUp: false, sm: null };
    }
    reset();

    function measure(f) {
      if (!f || !f.ls || !f.rs || !f.lh || !f.rh) return null;
      const sh = mid(f.ls, f.rs), hp = mid(f.lh, f.rh);
      const torso = Math.hypot(sh.x - hp.x, sh.y - hp.y);
      if (torso < 20) return null;
      const an = f.la && f.ra ? mid(f.la, f.ra) : null;
      const tilt = Math.atan2(f.rs.y - f.ls.y, f.rs.x - f.ls.x) * 57.2958;
      return { sh, hp, torso, an, tilt, lat: (sh.x - hp.x) / torso };
    }

    // 校准：站直、手放下、别动，一帧一帧喂进来，最后 finishCalib()
    function collect(f) { const m = measure(f); if (m) S.samples.push(m); return S.samples.length; }
    function finishCalib() {
      const s = S.samples; if (s.length < 6) return false;
      const ans = s.filter((m) => m.an).map((m) => m.an.y);
      S.base = { shY: med(s.map((m) => m.sh.y)), hpY: med(s.map((m) => m.hp.y)), torso: med(s.map((m) => m.torso)),
        tilt: med(s.map((m) => m.tilt)), lat: med(s.map((m) => m.lat)), anY: ans.length > s.length / 2 ? med(ans) : null };
      S.samples = []; S.sm = null; S.scale = 1;
      return true;
    }

    function feed(f, t) {
      const ev = [], B = S.base; if (!B) return ev;
      const m = measure(f); if (!m) return ev;
      // 平滑一点，减少抖动
      if (!S.sm) S.sm = { shY: m.sh.y, hpY: m.hp.y, anY: m.an ? m.an.y : null, lat: m.lat, tilt: m.tilt, torso: m.torso };
      const k = 0.45, sm = S.sm;
      sm.shY += (m.sh.y - sm.shY) * k; sm.hpY += (m.hp.y - sm.hpY) * k; sm.lat += (m.lat - sm.lat) * k; sm.tilt += (m.tilt - sm.tilt) * k;
      sm.torso += (m.torso - sm.torso) * 0.2;
      if (m.an) sm.anY = sm.anY == null ? m.an.y : sm.anY + (m.an.y - sm.anY) * k;
      const T = B.torso;
      S.hipRise = (B.hpY - sm.hpY) / T;
      S.shRise = (B.shY - sm.shY) / T;
      S.ankRise = B.anY != null && sm.anY != null ? (B.anY - sm.anY) / T : 0;
      S.lat = sm.lat - B.lat;
      S.tilt = sm.tilt - B.tilt;
      S.scale = sm.torso / T;

      // ---- 侧弯腰 ----
      const al = Math.abs(S.lat), at = Math.abs(S.tilt);
      const bendCand = !S.squat && ((al > P.bendLat && at > P.bendDeg && sgn(S.lat) === sgn(S.tilt)) || al > P.bendLat * 1.6);
      if (bendCand) {
        if (S.bendSince < 0) S.bendSince = t;
        if (!S.bend && t - S.bendSince >= 0.12) { S.bend = true; S.bendDir = sgn(S.lat); ev.push({ type: "bend", dir: S.bendDir }); }
      } else if (al < P.bendLat * 0.5) {
        S.bendSince = -1; if (S.bend) { S.bend = false; ev.push({ type: "bendEnd" }); }
      }

      // ---- 下蹲：胯往下沉（肩膀也跟着下来） ----
      const drop = -S.hipRise;
      if (!S.squat) {
        if (drop > P.squatOn && -S.shRise > P.squatOn * 0.6) {
          if (S.sqSince < 0) S.sqSince = t;
          if (t - S.sqSince >= 0.1) { S.squat = true; S.sqT = t; S.sqOff = -1; if (S.up) { S.up = false; ev.push({ type: "upEnd", hold: t - S.upT, cancel: true }); } ev.push({ type: "squat" }); }
        } else S.sqSince = -1;
      } else if (drop < P.squatOn * 0.5) {
        if (S.sqOff < 0) S.sqOff = t;
        if (t - S.sqOff >= 0.1) { S.squat = false; S.sqSince = -1; ev.push({ type: "squatEnd", hold: t - S.sqT }); }
      } else S.sqOff = -1;

      // ---- 拉绳：两只手先举过头，再一起拉到肩膀高度 ----
      const nose = f.nose || { y: m.sh.y - 0.45 * m.torso };
      const hi = (w, e) => (w ? w.y < nose.y : e ? e.y < m.sh.y - 0.35 * m.torso : false);
      const lo = (w, e) => (w ? w.y > m.sh.y - 0.12 * m.torso : e ? e.y > m.sh.y + 0.1 * m.torso : false);
      const both = hi(f.lw, f.le) && hi(f.rw, f.re);
      if (both) { S.armsUpT = t; S.handsUp = true; }
      if (S.handsUp && lo(f.lw, f.le) && lo(f.rw, f.re)) {
        S.handsUp = false;
        if (t - S.armsUpT < 1.6 && t - S.pullT > 0.4) { S.pullT = t; ev.push({ type: "pull" }); }
      }
      if (S.handsUp && t - S.armsUpT > 3) S.handsUp = false;

      // ---- 踮脚：胯和肩一起往上升（脚踝也离地更好），膝盖没弯 ----
      const armsHigh = both || t - S.armsUpT < 0.5;
      const rise = S.hipRise;
      const upCand = !S.squat && !S.bend && at < 12 && (
        (rise > P.riseOn && S.shRise > P.riseOn * 0.55) ||
        (S.ankRise > P.riseOn * 0.8 && rise > P.riseOn * 0.55)) && !(armsHigh && rise < P.riseOn * 1.3);
      if (!S.up) {
        if (upCand) { if (S.upSince < 0) S.upSince = t; if (t - S.upSince >= 0.08) { S.up = true; S.upT = t; S.downSince = -1; ev.push({ type: "upStart" }); } }
        else S.upSince = -1;
      } else if (rise < P.riseOn * 0.45 || S.bend) {
        if (S.downSince < 0) S.downSince = t;
        if (t - S.downSince >= 0.08) { S.up = false; S.upSince = -1; ev.push({ type: "upEnd", hold: t - S.upT }); }
      } else S.downSince = -1;

      // ---- 站着不动时慢慢跟上位置（往前往后挪一点也不乱） ----
      const calm = !S.up && !S.squat && !S.bend && !S.handsUp && Math.abs(rise) < 0.04 && al < 0.06 && at < 5;
      if (calm) { B.hpY += (m.hp.y - B.hpY) * 0.004; B.shY += (m.sh.y - B.shY) * 0.004; B.torso += (m.torso - B.torso) * 0.01; B.lat += (m.lat - B.lat) * 0.004; B.tilt += (m.tilt - B.tilt) * 0.004; if (m.an && B.anY != null) B.anY += (m.an.y - B.anY) * 0.004; }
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

// 转体跑酷的动作识别：只用头、肩膀、手臂（手机离得近也看得到的部分）
// 坐标：镜像后的画面像素（你的左边 = 屏幕左边）。方向 -1 = 左，1 = 右。
(function (root) {
  "use strict";
  const DEF = { turnM: 0.07, bendDeg: 15, rise: 0.07, noJump: false };
  const med = (a) => { if (!a.length) return 0; const s = a.slice().sort((x, y) => x - y); return s[s.length >> 1]; };
  const sgn = (v) => (v < 0 ? -1 : 1);

  function create(o) {
    const P = Object.assign({}, DEF, o || {});
    let S;
    function reset() {
      S = { base: null, samples: [], w: 0, tiltS: null, zS: null, offS: null,
        ratio: 1, turnMag: 0, tilt: 0, zd: 0, noseOff: 0, ear: 0, dirScore: 0, headShift: 0, rise: 0,
        turned: 0, backSince: -1, turnedT: -9, turnBackT: -9, lastTurnT: -9, bendSince: -1, bendOn: false, bendDir: 0,
        armsUp: false, armsDownT: -9, lwHighT: -9, rwHighT: -9, pending: null, rises: [], handsL: false, handsR: false };
    }
    reset();

    function measure(f) {
      if (!f || !f.nose || !f.ls || !f.rs) return null;
      const dx = f.rs.x - f.ls.x, dy = f.rs.y - f.ls.y, w = Math.hypot(dx, dy);
      if (w < 8) return null;
      const mid = { x: (f.ls.x + f.rs.x) / 2, y: (f.ls.y + f.rs.y) / 2 };
      let z = null;
      if (f.wls && f.wrs) { const d3 = Math.hypot(f.wrs.x - f.wls.x, f.wrs.y - f.wls.y, f.wrs.z - f.wls.z); if (d3 > 0.05) z = (f.wrs.z - f.wls.z) / d3; }
      const ear = f.earL != null && f.earR != null ? f.earL - f.earR : 0;
      const neck = Math.hypot(f.nose.x - mid.x, f.nose.y - mid.y);
      return { w, mid, neck, tilt: Math.atan2(dy, dx) * 57.2958, z, off: (f.nose.x - mid.x) / w, ear, noseY: f.nose.y };
    }

    // 校准：站好别动时一帧一帧喂进来，最后 finishCalib()
    function collect(f) { const m = measure(f); if (m) S.samples.push(m); return S.samples.length; }
    function finishCalib() {
      const s = S.samples; if (s.length < 5) return false;
      const zs = s.filter((m) => m.z != null).map((m) => m.z);
      S.base = { w: med(s.map((m) => m.w)), tilt: med(s.map((m) => m.tilt)), z: zs.length > s.length / 2 ? med(zs) : null,
        off: med(s.map((m) => m.off)), ear: med(s.map((m) => m.ear)), noseY: med(s.map((m) => m.noseY)), neck: med(s.map((m) => m.neck)), midX: med(s.map((m) => m.mid.x)), midY: med(s.map((m) => m.mid.y)) };
      S.samples = []; S.scale = 1; S.w = S.base.w; S.tiltS = S.base.tilt; S.zS = S.base.z; S.offS = S.base.off;
      return true;
    }

    function feed(f, t) {
      const ev = [], B = S.base; if (!B) return ev;
      const m = measure(f); if (!m) return ev;
      S.w += (m.w - S.w) * 0.5;
      S.tiltS += (m.tilt - S.tiltS) * 0.5;
      S.offS += (m.off - S.offS) * 0.5;
      if (m.z != null && B.z != null) S.zS = S.zS == null ? m.z : S.zS + (m.z - S.zS) * 0.5;
      // 离镜头远近会让肩宽变，用「鼻子到肩膀中点」的长度当尺子抵消掉（转身时这段长度基本不变）
      S.scale += (Math.max(0.6, Math.min(1.6, m.neck / B.neck)) - S.scale) * 0.12;
      S.ratio = S.w / (B.w * S.scale); S.turnMag = 1 - S.ratio;
      S.tilt = S.tiltS - B.tilt;
      S.zd = B.z != null && S.zS != null ? S.zS - B.z : 0;
      S.noseOff = S.offS - B.off;
      S.ear = m.ear - B.ear;
      S.dirScore = S.zd + 0.8 * S.noseOff + 0.4 * S.ear;
      S.headShift = (f.nose.x - B.midX) / B.w;
      S.rise = (B.noseY - f.nose.y) / B.w;

      // ---- 侧弯：肩膀连线歪下去，头也往同一边偏 ----
      const at = Math.abs(S.tilt);
      const bendCand = at > P.bendDeg && !S.turned && t - S.turnBackT > 0.35 && S.turnMag < Math.max(0.05, P.turnM * 0.7) && Math.abs(S.dirScore) < 0.35 && ((sgn(S.headShift) === sgn(S.tilt) && Math.abs(S.headShift) > 0.12) || at > P.bendDeg + 8);
      if (bendCand) {
        if (S.bendSince < 0) S.bendSince = t;
        if (!S.bendOn && t - S.bendSince >= 0.12) { S.bendOn = true; S.bendDir = sgn(S.tilt); ev.push({ type: "bend", dir: S.bendDir }); }
      } else if (at < P.bendDeg - 5) {
        S.bendSince = -1; if (S.bendOn) { S.bendOn = false; ev.push({ type: "bendEnd" }); }
      }

      // ---- 转体：肩膀在画面里变窄，方向看哪边肩膀离镜头近、鼻子偏哪边 ----
      if (!S.turned) {
        if (!S.bendOn && t - S.lastTurnT > 0.3) {
          const strongZ = Math.abs(S.zd) > 0.5 && S.turnMag > 0.1;
          const ad = Math.abs(S.dirScore);
          if ((S.turnMag > P.turnM && ad > 0.12) || (S.turnMag > P.turnM * 0.5 && ad > 0.45) || strongZ) {
            const d = Math.abs(S.dirScore) > 0.12 ? sgn(S.dirScore) : sgn(S.zd);
            S.turned = d; S.turnedT = t; S.lastTurnT = t; ev.push({ type: "turn", dir: d });
          }
        }
      } else if (S.dirScore * S.turned < -0.45 && S.turnMag > P.turnM * 0.4 && !S.bendOn) {
        // 从一边直接甩到另一边
        S.turned = -S.turned; S.turnedT = t; S.lastTurnT = t; S.backSince = -1; ev.push({ type: "turn", dir: S.turned });
      } else {
        const back = (S.turnMag < P.turnM * 0.45 && Math.abs(S.dirScore) < 0.3) || S.dirScore * S.turned < -0.1 || (t - S.turnedT > 4 && S.turnMag < P.turnM * 0.6);
        if (!back) S.backSince = -1; else if (S.backSince < 0) S.backSince = t;
        if (back && t - S.backSince >= 0.12) { S.turned = 0; S.backSince = -1; S.turnBackT = t; ev.push({ type: "turnBack" }); }
      }

      // ---- 开合跳：两只手从下面举过头，同时头往上升一点 ----
      const bw = B.w, shY = m.mid.y;
      if (f.lw && f.lw.y < f.nose.y) S.lwHighT = t;
      if (f.rw && f.rw.y < f.nose.y) S.rwHighT = t;
      const up1 = (wr, el, hT) => (wr && wr.y < f.nose.y - 0.05 * bw) || (!wr && t - hT < 0.5) || (el && el.y < shY - 0.45 * bw);
      const down1 = (wr, el, hT) => (wr ? wr.y > shY + 0.1 * bw : el ? el.y > shY - 0.05 * bw : t - hT > 0.5);
      S.handsL = up1(f.lw, f.le, S.lwHighT); S.handsR = up1(f.rw, f.re, S.rwHighT);
      const up = S.handsL && S.handsR;
      if (down1(f.lw, f.le, S.lwHighT) && down1(f.rw, f.re, S.rwHighT)) S.armsDownT = t;
      S.rises.push({ t, r: S.rise }); while (S.rises.length && S.rises[0].t < t - 1.2) S.rises.shift();
      if (up && !S.armsUp) { S.armsUp = true; if (t - S.armsDownT < 1.5) S.pending = { t }; }
      else if (!up) S.armsUp = false;
      if (S.pending) {
        let mx = -9; for (const q of S.rises) if (q.t >= S.pending.t - 0.45) mx = Math.max(mx, q.r);
        S.pendRise = mx;
        if (P.noJump || mx >= P.rise) { ev.push({ type: "jack", rise: mx }); S.pending = null; }
        else if (t - S.pending.t > 0.45) { ev.push({ type: "jackLow", rise: mx }); S.pending = null; }
      }

      // ---- 站着不动时慢慢跟上位置变化（往前往后挪一点也不乱） ----
      const calm = !S.turned && !S.bendOn && !S.armsUp && !S.pending && at < 6 && Math.abs(S.dirScore) < 0.1 && S.turnMag < 0.06 && Math.abs(S.rise) < 0.2;
      if (calm) { B.w += (m.w / S.scale - B.w) * 0.01; B.noseY += (m.noseY - B.noseY) * 0.02; B.midX += (m.mid.x - B.midX) * 0.01; B.tilt += (m.tilt - B.tilt) * 0.005; }
      return ev;
    }

    return {
      get s() { return S; }, get opts() { return P; },
      set(o) { Object.assign(P, o); }, reset, collect, finishCalib, feed,
      clearCalib() { S.samples = []; }, get calibrated() { return !!S.base; },
    };
  }
  root.RunnerDetect = { create };
})(typeof window !== "undefined" ? window : globalThis);

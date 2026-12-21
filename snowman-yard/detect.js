// 堆雪人的动作识别：下蹲、侧弓步（左右）、站姿肘碰对侧膝（左右）。
// 坐标：镜像后的画面像素（你的左边 = 屏幕左边）。方向 -1 = 左，1 = 右。
// f = { nose, ls, rs, le, re, lw, rw, lh, rh, lk, rk, la, ra }，看不到的点是 null。l = 你自己的左边。
(function (root) {
  "use strict";
  const DEF = { squatD: 0.3, lungeS: 0.42, kneeUp: 0.32, touch: 0.8 };
  const med = (a) => { if (!a.length) return 0; const s = a.slice().sort((x, y) => x - y); return s[s.length >> 1]; };
  const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

  function create(o) {
    const P = Object.assign({}, DEF, o || {});
    let S;
    function reset() {
      S = { base: null, samples: [], scale: 1, drop: 0, shift: 0, liftL: 0, liftR: 0, kneesOK: false,
        sqSince: -1, sqOn: false, sqMax: 0, lgOn: 0, lgSince: -1, lgMax: 0, crOn: 0, crSince: -1, crTouch: false,
        valgus: false, lastT: 0 };
    }
    reset();

    function measure(f) {
      if (!f || !f.ls || !f.rs || !f.lh || !f.rh) return null;
      const sw = dist(f.ls, f.rs); if (sw < 10) return null;
      const hipX = (f.lh.x + f.rh.x) / 2, hipY = (f.lh.y + f.rh.y) / 2, shY = (f.ls.y + f.rs.y) / 2;
      const kneesOK = !!(f.lk && f.rk);
      return { sw, hipX, hipY, shY, kneesOK, torso: hipY - shY,
        kLY: f.lk ? f.lk.y : null, kRY: f.rk ? f.rk.y : null,
        thigh: kneesOK ? ((f.lk.y - f.lh.y) + (f.rk.y - f.rh.y)) / 2 : null };
    }

    // 校准：站直别动时一帧一帧喂进来，最后 finishCalib()
    function collect(f) { const m = measure(f); if (m) S.samples.push(m); return S.samples.length; }
    function finishCalib() {
      const s = S.samples; if (s.length < 5) return false;
      const withK = s.filter((m) => m.kneesOK && m.thigh > m.sw * 0.35);
      const kneesOK = withK.length >= s.length * 0.6;
      const sw = med(s.map((m) => m.sw)), torso = med(s.map((m) => m.torso));
      S.base = { sw, torso, hipX: med(s.map((m) => m.hipX)), hipY: med(s.map((m) => m.hipY)), kneesOK,
        thigh: kneesOK ? med(withK.map((m) => m.thigh)) : torso * 0.85,
        kLY: kneesOK ? med(withK.map((m) => m.kLY)) : null, kRY: kneesOK ? med(withK.map((m) => m.kRY)) : null };
      S.samples = []; S.scale = 1;
      return true;
    }

    function feed(f, t) {
      const ev = [], B = S.base; if (!B) return ev;
      const m = measure(f); if (!m) return ev;
      S.lastT = t;
      // 往前后挪一点也不乱：用肩宽当尺子（下蹲、弓步、抬膝时肩宽基本不变）
      S.scale += (Math.max(0.6, Math.min(1.6, m.sw / B.sw)) - S.scale) * 0.15;
      const U = B.thigh * S.scale, SW = B.sw * S.scale;
      S.drop = (m.hipY - B.hipY) / U;
      S.shift = (m.hipX - B.hipX) / SW;
      S.kneesOK = B.kneesOK && m.kneesOK;
      S.liftL = S.kneesOK ? (B.kLY - m.kLY) / U : 0;
      S.liftR = S.kneesOK ? (B.kRY - m.kRY) / U : 0;
      const kneeUp = Math.max(S.liftL, S.liftR);

      // ---- 肘碰对侧膝：一边膝盖抬起来，另一边手肘（或手腕）碰过去 ----
      let crCand = 0, touch = false;
      if (S.kneesOK) {
        const side = S.liftL > S.liftR ? -1 : 1, knee = side < 0 ? f.lk : f.rk;
        const el = side < 0 ? (f.re || f.rw) : (f.le || f.lw), wr = side < 0 ? f.rw : f.lw;
        const d = Math.min(el ? dist(el, knee) : 1e9, wr ? dist(wr, knee) : 1e9) / SW;
        touch = d < P.touch;
        const lift = side < 0 ? S.liftL : S.liftR;
        if (lift > P.kneeUp && (touch || lift > P.kneeUp + 0.3)) crCand = side;
      } else {
        // 看不到膝盖：手肘往下、往对面胯斜过去也算
        for (const side of [-1, 1]) {
          const el = side < 0 ? f.re : f.le, hip = side < 0 ? f.lh : f.rh;
          if (el && hip && el.y > (m.shY + m.hipY) / 2 + SW * 0.1 && (el.x - m.hipX) * side > SW * 0.05 && dist(el, hip) < SW * 1.1) { crCand = side; touch = true; }
        }
      }
      if (crCand && !S.crOn && !S.sqOn && !S.lgOn) {
        if (S.crSince < 0) S.crSince = t;
        if (t - S.crSince >= 0.08) { S.crOn = crCand; S.crTouch = touch; ev.push({ type: "crunch", side: crCand, touch }); }
      } else if (!crCand) S.crSince = -1;
      if (S.crOn && kneeUp < 0.14 && (!B.kneesOK || !S.kneesOK ? !crCand : true)) S.crOn = 0;

      // ---- 侧弓步：胯往一边移出去、往下沉一点 ----
      const as = Math.abs(S.shift), sdir = S.shift < 0 ? -1 : 1;
      const lgCand = as > P.lungeS && S.drop > 0.06 && kneeUp < 0.3;
      if (!S.lgOn) {
        if (lgCand && !S.crOn) {
          if (S.lgSince < 0) S.lgSince = t;
          if (t - S.lgSince >= 0.1) { S.lgOn = sdir; S.lgMax = as; ev.push({ type: "lunge", dir: sdir, depth: S.drop }); }
        } else S.lgSince = -1;
      } else {
        S.lgMax = Math.max(S.lgMax, as);
        if (as < P.lungeS * 0.45 || sdir !== S.lgOn) { S.lgOn = 0; S.lgSince = -1; ev.push({ type: "lungeEnd" }); }
      }

      // ---- 下蹲：胯往下沉，两边膝盖都没抬，胯没往旁边跑 ----
      const sqCand = S.drop > P.squatD && as < P.lungeS * 0.7 && kneeUp < 0.2;
      if (!S.sqOn) {
        if (sqCand && !S.lgOn && !S.crOn) {
          if (S.sqSince < 0) S.sqSince = t;
          if (t - S.sqSince >= 0.12) { S.sqOn = true; S.sqMax = S.drop; ev.push({ type: "squat", depth: S.drop }); }
        } else S.sqSince = -1;
      } else {
        S.sqMax = Math.max(S.sqMax, S.drop);
        // 膝盖往里扣：蹲着时两个膝盖比两个脚踝靠得近很多
        if (f.lk && f.rk && f.la && f.ra) { const kg = Math.abs(f.rk.x - f.lk.x), ag = Math.abs(f.ra.x - f.la.x); if (ag > SW * 0.3 && kg < ag * 0.72 && !S.valgus) { S.valgus = true; ev.push({ type: "valgus" }); } }
        if (S.drop < Math.min(0.14, P.squatD * 0.5)) { S.sqOn = false; S.sqSince = -1; S.valgus = false; ev.push({ type: "squatUp", depth: S.sqMax }); }
      }

      // ---- 站直不动时慢慢跟上位置（往旁边挪一步也不乱） ----
      const calm = !S.sqOn && !S.lgOn && !S.crOn && Math.abs(S.drop) < 0.08 && kneeUp < 0.08 && as < 0.15;
      if (calm) { B.hipX += (m.hipX - B.hipX) * 0.02; B.hipY += (m.hipY - B.hipY) * 0.02; B.sw += (m.sw / S.scale - B.sw) * 0.01;
        if (S.kneesOK) { B.kLY += (m.kLY - B.kLY) * 0.02; B.kRY += (m.kRY - B.kRY) * 0.02; } }
      return ev;
    }

    return {
      get s() { return S; }, get opts() { return P; },
      set(o) { Object.assign(P, o); }, reset, collect, finishCalib, feed,
      clearCalib() { S.samples = []; }, get calibrated() { return !!S.base; },
    };
  }

  // 测试用：按姿势生成一副假骨架。pose = { squat: 0..1, lunge: -1..1, crunch: -1|0|1, w: 肩宽 }
  function fakeFrame(p) {
    p = p || {}; const w = p.w || 120, cx = p.cx || 360, sh = p.sh || 380;
    const sq = p.squat || 0, lg = p.lunge || 0, cr = p.crunch || 0, thigh = w * 1.05, torso = w * 1.5;
    const hipDrop = sq * thigh * 0.55 + Math.abs(lg) * thigh * 0.22, hx = cx + lg * w * 0.62;
    const top = sh + hipDrop * 0.9;
    const ls = { x: hx - w / 2, y: top }, rs = { x: hx + w / 2, y: top };
    const lh = { x: hx - w * 0.32, y: sh + torso + hipDrop }, rh = { x: hx + w * 0.32, y: sh + torso + hipDrop };
    const footY = sh + torso + thigh * 2;
    const la = { x: cx - w * 0.45 + (lg < 0 ? lg * w * 1.1 : 0), y: footY }, ra = { x: cx + w * 0.45 + (lg > 0 ? lg * w * 1.1 : 0), y: footY };
    const kneeOf = (h, a, up) => up ? { x: h.x + (cr < 0 ? w * 0.25 : -w * 0.25), y: h.y - thigh * 0.15 } : { x: (h.x + a.x) / 2 + (sq ? (a.x - h.x) * 0.3 : 0), y: h.y + Math.max(thigh * 0.45, thigh * (1 - sq * 0.55)) };
    const lk = kneeOf(lh, la, cr < 0), rk = kneeOf(rh, ra, cr > 0);
    let le = { x: ls.x - w * 0.1, y: ls.y + w * 0.8 }, re = { x: rs.x + w * 0.1, y: rs.y + w * 0.8 };
    let lw = { x: ls.x - w * 0.12, y: ls.y + w * 1.5 }, rw = { x: rs.x + w * 0.12, y: rs.y + w * 1.5 };
    if (cr < 0) { re = { x: lk.x + w * 0.2, y: lk.y - w * 0.15 }; rw = { x: re.x - w * 0.2, y: re.y - w * 0.5 }; }
    if (cr > 0) { le = { x: rk.x - w * 0.2, y: rk.y - w * 0.15 }; lw = { x: le.x + w * 0.2, y: le.y - w * 0.5 }; }
    return { nose: { x: hx, y: top - w * 0.7 }, ls, rs, le, re, lw, rw, lh, rh, lk, rk, la, ra };
  }
  root.SnowDetect = { create, fakeFrame };
})(typeof window !== "undefined" ? window : globalThis);

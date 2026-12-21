// 节奏摆姿势：姿势的样子和判定。只看头、肩膀、手肘和手腕，手机离得近也能认。
// 坐标都是屏幕上的（已经镜像），"l" 是屏幕左边那只手，也就是她自己的左手。
(function (root) {
  "use strict";
  const D2R = Math.PI / 180;

  // 每只手的位置，换成"肩宽"为单位：o = 往外伸了多少（正数是往身体外侧），u = 比肩膀高多少
  function arm(b, side) {
    const s = b[side + "s"], dir = side === "l" ? -1 : 1, sw = b.sw;
    const f = (p) => (p ? { o: (p.x - s.x) * dir / sw, u: (s.y - p.y) / sw } : null);
    return { e: f(b[side + "e"]), w: f(b[side + "w"]) };
  }
  // 手举过头。手肘要比肩高（不然是"大力士"），手腕看不到就看手肘
  const raised = (A) => (A.e ? A.e.u > 0.2 : true) && (A.w ? A.w.u > 0.7 : !!(A.e && A.e.u > 0.45));
  // 手放下来了（或者整只手都在画面外）
  const lowered = (A) => (A.w ? A.w.u < 0.05 : A.e ? A.e.u < 0.05 : true);
  // 侧平举：手肘一定要看得到；手腕出了画面也算
  const flat = (A) => !!A.e && Math.abs(A.e.u) < 0.5 && A.e.o > 0.5 && (!A.w || (Math.abs(A.w.u) < 0.65 && A.w.o > A.e.o + 0.15));
  // 大力士：手肘在肩膀高度往外，小臂竖起来
  const muscle = (A) => !!A.e && !!A.w && Math.abs(A.e.u) < 0.55 && A.e.o > 0.35 && A.w.u > A.e.u + 0.4 && A.w.o > A.e.o - 0.8 && A.w.o < A.e.o + 0.4;
  // 前推：手腕在胸口高度，和肩膀差不多宽，手肘不往外撑
  const push = (A) => !!A.w && A.w.u < 0.6 && A.w.u > -0.5 && A.w.o < 0.6 && A.w.o > -0.45 && (!A.e || A.e.o < 0.45);
  const highish = (A) => (A.w ? A.w.u > 0.55 : !!(A.e && A.e.u > 0.4));

  // 身体歪的方向：负数 = 往屏幕左边（她的左边）。有胯就看胯，没有就看肩膀斜度和头的位置
  function leanOf(b) {
    const mid = { x: (b.ls.x + b.rs.x) / 2, y: (b.ls.y + b.rs.y) / 2 };
    const c = [(b.rs.y - b.ls.y) / b.sw];
    if (b.nose) c.push((b.nose.x - mid.x) / b.sw * 0.8);
    if (b.lh && b.rh) c.push((mid.x - (b.lh.x + b.rh.x) / 2) / b.sw);
    return c.reduce((a, v) => (Math.abs(v) > Math.abs(a) ? v : a), 0);
  }
  // 手腕举出画面顶上的时候，只能看手肘分得开不开
  const elbowsWide = (L, R) => !!(L.e && R.e) && L.e.o > 0.3 && R.e.o > 0.3;
  const elbowsIn = (L, R) => !!(L.e && R.e) && L.e.o < 0.3 && R.e.o < 0.3;
  // 跟站直的时候比：蹲了多低、肩膀转窄了多少、往哪边转。b.base 是校准时站直的样子
  function bodyM(b) {
    const B = b.base; if (!B || !b.ls || !b.rs) return null;
    const mid = { x: (b.ls.x + b.rs.x) / 2, y: (b.ls.y + b.rs.y) / 2 }, w = Math.hypot(b.rs.x - b.ls.x, b.rs.y - b.ls.y);
    const neck = b.nose ? Math.hypot(b.nose.x - mid.x, b.nose.y - mid.y) : B.neck;
    const sc = Math.max(0.6, Math.min(1.6, neck / B.neck));
    const off = b.nose ? (b.nose.x - mid.x) / Math.max(1, w) : B.off;
    return { drop: (mid.y - B.midY) / (B.w * sc), ratio: w / (B.w * sc), dir: ((b.wz != null ? b.wz : B.wz) - B.wz) + 0.8 * (off - B.off), mid, w, neck, off };
  }
  const squat = (b) => { const m = bodyM(b); return m ? [m.drop > 0.42, m.drop > 0.2 ? "再蹲低一点" : "蹲下去（头还要在画面里）"] : [false, "先站直让我量一下"]; };
  const twist = (b, d) => { const m = bodyM(b); if (!m) return [false, "先站直让我量一下"];
    const ok = (m.ratio < 0.9 && m.dir * d > 0.1) || (m.ratio < 0.95 && m.dir * d > 0.4);
    return [ok, m.dir * d < -0.1 ? `转反了，往${d < 0 ? "左" : "右"}边转` : `肩膀再往${d < 0 ? "左" : "右"}边转一点`]; };
  const bend = (b, d) => { const m = bodyM(b), ln = leanOf(b);
    return [ln * d > 0.2 && (!m || m.ratio > 0.8), ln * d < -0.05 ? `弯反了，往${d < 0 ? "左" : "右"}边弯` : `身体再往${d < 0 ? "左" : "右"}边弯一点`]; };
  const gap = (b) => (b.lw && b.rw ? (b.rw.x - b.lw.x) / b.sw : null);

  // arm = [上臂角度, 小臂角度, 上臂长, 小臂长]，角度是屏幕上的（0 = 右，90 = 下，270 = 上），长度按肩宽
  // fam = 卡片颜色那一组
  const POSES = {
    Y: { name: "双手举高", tip: "两只手举过头，像个 Y", fam: 0, l: [240, 245, 0.9, 0.85], r: [300, 295, 0.9, 0.85], tilt: 0, raise: 2,
      checks: (b, L, R) => [[raised(L), "左手举过头"], [raised(R), "右手举过头"], [gap(b) != null ? gap(b) > 0.9 : elbowsWide(L, R), "两只手分开一点，像个 Y"]] },
    T: { name: "侧平举", tip: "两只手往两边伸平，像小飞机", fam: 1, l: [180, 180, 0.9, 0.85], r: [0, 0, 0.9, 0.85], tilt: 0, raise: 0,
      checks: (b, L, R) => [[flat(L), "左手往左边伸平，和肩膀一样高"], [flat(R), "右手往右边伸平，和肩膀一样高"]] },
    M: { name: "大力士", tip: "手肘抬到肩膀高，小臂竖起来", fam: 2, l: [180, 275, 0.8, 0.75], r: [0, 265, 0.8, 0.75], tilt: 0, raise: 0,
      checks: (b, L, R) => [[muscle(L), "左手肘抬到肩膀高，小臂竖起来"], [muscle(R), "右手肘抬到肩膀高，小臂竖起来"]] },
    L: { name: "左手举高", tip: "左手举过头，右手放下", fam: 3, l: [240, 255, 0.9, 0.85], r: [80, 85, 0.9, 0.85], tilt: 0, raise: 1,
      checks: (b, L, R) => [[raised(L), "左手举过头"], [lowered(R), "右手放下来"]] },
    R: { name: "右手举高", tip: "右手举过头，左手放下", fam: 3, l: [100, 95, 0.9, 0.85], r: [300, 285, 0.9, 0.85], tilt: 0, raise: 1,
      checks: (b, L, R) => [[raised(R), "右手举过头"], [lowered(L), "左手放下来"]] },
    F: { name: "双手前推", tip: "两只手在胸前往前推", fam: 4, l: [125, 345, 0.45, 0.45], r: [55, 195, 0.45, 0.45], tilt: 0, raise: 0,
      checks: (b, L, R) => [[push(L), "左手抬到胸口前面，往前推"], [push(R), "右手抬到胸口前面，往前推"], [gap(b) != null && gap(b) > 0.5 && gap(b) < 1.7, "两只手分开，和肩膀一样宽"]] },
    C: { name: "头顶合掌", tip: "两只手在头顶合起来", fam: 5, l: [255, 310, 0.9, 0.85], r: [285, 230, 0.9, 0.85], tilt: 0, raise: 2,
      checks: (b, L, R) => [[raised(L) && raised(R), "两只手举过头"], [gap(b) != null ? Math.abs(gap(b)) < 0.75 : elbowsIn(L, R), "两只手在头顶合起来"]] },
    // 拉伸用的，停住不动
    SY: { name: "举高深呼吸", tip: "两手举高，跟着吸气慢慢往上够", fam: 0, l: [240, 245, 0.9, 0.85], r: [300, 295, 0.9, 0.85], tilt: 0, raise: 2,
      checks: (b, L, R) => POSES.Y.checks(b, L, R) },
    SL: { name: "向左侧弯", tip: "右手举过头，身体慢慢往左边弯", fam: 3, l: [110, 100, 0.9, 0.8], r: [265, 215, 0.9, 0.85], tilt: -16, raise: 1,
      checks: (b, L, R) => [[highish(R), "右手举过头"], [leanOf(b) < -0.1, "身体再往左边弯一点"]] },
    SR: { name: "向右侧弯", tip: "左手举过头，身体慢慢往右边弯", fam: 3, l: [275, 325, 0.9, 0.85], r: [70, 80, 0.9, 0.8], tilt: 16, raise: 1,
      checks: (b, L, R) => [[highish(L), "左手举过头"], [leanOf(b) > 0.1, "身体再往右边弯一点"]] },
    SC: { name: "合掌往上够", tip: "两手在头顶合起来，往天花板够", fam: 5, l: [255, 310, 0.9, 0.85], r: [285, 230, 0.9, 0.85], tilt: 0, raise: 2,
      checks: (b, L, R) => POSES.C.checks(b, L, R) },
    SP: { name: "胸前合掌", tip: "两手在胸前合起来，肩膀放松", fam: 4, l: [110, 340, 0.75, 0.6], r: [70, 200, 0.75, 0.6], tilt: 0, raise: 0,
      checks: (b) => [[gap(b) != null && Math.abs(gap(b)) < 0.55, "两只手掌贴在一起"],
        [b.lw && b.rw && (b.lw.y + b.rw.y) / 2 > b.ls.y + b.sw * 0.1 && (b.lw.y + b.rw.y) / 2 < b.ls.y + b.sw * 1.4, "手放到胸口前面"]] },
  };
  // 可选动作：开局前勾上才会出现
  const HIPS = { l: [130, 55, 0.8, 0.75], r: [50, 125, 0.8, 0.75] }, FIST = { l: [115, 0, 0.6, 0.55], r: [65, 180, 0.6, 0.55] };
  Object.assign(POSES, {
    S: { name: "下蹲", tip: "双手握拳放胸前，屁股往后坐，蹲下去", fam: 1, l: FIST.l, r: FIST.r, tilt: 0, drop: 0.7, raise: 0, extra: "S", count: "squat", checks: (b) => [squat(b)] },
    BL: { name: "向左弯腰", tip: "双手叉腰，身体往左边弯", fam: 2, l: HIPS.l, r: HIPS.r, tilt: -20, raise: 0, extra: "B", count: "bend", checks: (b) => [bend(b, -1)] },
    BR: { name: "向右弯腰", tip: "双手叉腰，身体往右边弯", fam: 2, l: HIPS.l, r: HIPS.r, tilt: 20, raise: 0, extra: "B", count: "bend", checks: (b) => [bend(b, 1)] },
    TL: { name: "向左转体", tip: "脚不动，肩膀慢慢转向左边", fam: 4, l: FIST.l, r: FIST.r, tilt: 0, turn: -1, raise: 0, extra: "T", count: "twist", checks: (b) => [twist(b, -1)] },
    TR: { name: "向右转体", tip: "脚不动，肩膀慢慢转向右边", fam: 4, l: FIST.l, r: FIST.r, tilt: 0, turn: 1, raise: 0, extra: "T", count: "twist", checks: (b) => [twist(b, 1)] },
  });
  const REST = { l: [100, 95, 0.9, 0.85], r: [80, 85, 0.9, 0.85], tilt: 0 };

  function evalPose(id, b) {
    if (!b || !b.ls || !b.rs || !b.sw) return { ok: false, hint: "让我看到你的肩膀", n: 0, total: 1 };
    const L = arm(b, "l"), R = arm(b, "r");
    const list = POSES[id].checks(b, L, R).map(([ok, h]) => [!!ok, h]);
    const bad = list.find((c) => !c[0]);
    return { ok: !bad, hint: bad ? bad[1] : "就是这样", n: list.filter((c) => c[0]).length, total: list.length };
  }

  // 按一个姿势画出关节（指导小人、卡片上的小人、演示里的假身体都用它）
  function poseJoints(pose, ls, rs, sw) {
    pose = pose || REST;
    const seg = (s, a) => { const e = { x: s.x + Math.cos(a[0] * D2R) * a[2] * sw, y: s.y + Math.sin(a[0] * D2R) * a[2] * sw };
      return [e, { x: e.x + Math.cos(a[1] * D2R) * a[3] * sw, y: e.y + Math.sin(a[1] * D2R) * a[3] * sw }]; };
    let mid = { x: (ls.x + rs.x) / 2, y: (ls.y + rs.y) / 2 }; const t = (pose.tilt || 0) * D2R;
    if (pose.drop) { mid = { x: mid.x, y: mid.y + pose.drop * sw }; ls = { x: ls.x, y: ls.y + pose.drop * sw }; rs = { x: rs.x, y: rs.y + pose.drop * sw }; }
    if (pose.turn) { const k = 0.72; ls = { x: mid.x + (ls.x - mid.x) * k, y: ls.y }; rs = { x: mid.x + (rs.x - mid.x) * k, y: rs.y }; }
    const hip = { x: mid.x, y: mid.y + sw * 1.5 };
    const rot = (p) => { const dx = p.x - hip.x, dy = p.y - hip.y; return { x: hip.x + dx * Math.cos(t) - dy * Math.sin(t), y: hip.y + dx * Math.sin(t) + dy * Math.cos(t) }; };
    const L = rot(ls), R = rot(rs), N = rot({ x: mid.x + (pose.turn || 0) * sw * 0.12, y: mid.y - sw * 0.65 });
    const [le, lw] = seg(L, pose.l), [re, rw] = seg(R, pose.r);
    return { nose: N, ls: L, rs: R, le, lw, re, rw, lh: { x: hip.x - sw * 0.35, y: hip.y }, rh: { x: hip.x + sw * 0.35, y: hip.y }, sw, wz: (pose.turn || 0) * 0.55 };
  }

  const api = { POSES, REST, evalPose, poseJoints, leanOf, bodyM };
  if (typeof module !== "undefined" && module.exports) module.exports = api; else root.PoseBeat = api;
})(typeof window !== "undefined" ? window : this);

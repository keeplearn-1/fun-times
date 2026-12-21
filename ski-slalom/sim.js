// 滑雪大回转的游戏规则（不碰画面，方便测试）
// 单位：米、秒。x 是左右位置（左负右正），dist 是往山下滑了多远。
// 输入：steer（-1..1，侧弓步）、tuck（0..1，下蹲压低）、cross（肘碰膝，事件）。
(function (root) {
  "use strict";
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const rng = (s) => () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646;

  // D 赛道长、limit 限时、p3/p2 三星/两星的用时、s0 平常速度、sMax 蹲到底的速度、lat 最快横移、
  // gap 旗门间距（前→后）、amp 旗子离中线多远、half 雪道半宽、pen 漏一面旗扣几秒
  const LEVELS = {
    easy: { name: "轻松", D: 750, limit: 130, p3: 78, p2: 96, s0: 8, sMax: 13, lat: 6.2, gap: [30, 25], amp: [1.1, 1.8], half: 7, pen: 2,
      det: { dead: 0.1, full: 0.42, lungeDrop: 0.08, tuckDrop: 0.35, lift: 0.34, cross: -0.15, low: 0.2 } },
    normal: { name: "普通", D: 1100, limit: 160, p3: 102, p2: 125, s0: 9, sMax: 15, lat: 5.8, gap: [27, 22], amp: [1.6, 2.6], half: 7.5, pen: 2,
      det: {} },
  };
  const STOPZ = 4, DEC = 9, PASS = -0.2, FAR_OFF = 4.6;

  function build(L, seed) {
    const r = rng(seed || 12345), items = [];
    const pick = (a) => a[Math.floor(r() * a.length)];
    let pos = 32, c = 0, color = r() < 0.5 ? "red" : "blue", sec = 0, last = "", restDone = false, gateN = 0;
    const gx = (col, a) => clamp(c + (col === "red" ? -a : a), -L.half + 1.7, L.half - 1.7);
    const intro = ["gates", "ramp", "gates", "boostRamp", "gates"];
    while (pos < L.D - 50) {
      let t;
      if (sec < intro.length) t = intro[sec];
      else {
        const w = [["gates", 0.36], ["straight", 0.12], ["ramp", 0.28], ["boostRamp", 0.24]].filter(([k]) => k === "gates" || (k !== last && last !== "straight" && last !== "boostRamp"));
        let x = r() * w.reduce((s, q) => s + q[1], 0); t = w.find((q) => (x -= q[1]) < 0)[0];
        if (!restDone && pos > L.D * 0.48) { t = "rest"; restDone = true; }
      }
      sec++; last = t;
      const k = clamp(pos / L.D, 0, 1);
      if (t === "gates") {
        const style = sec <= 1 ? "zig" : pick(["zig", "zig", "tight", "wide", "drift", "double"]);
        const n = sec <= 1 ? 5 : 4 + Math.floor(r() * 4);
        let sp = lerp(L.gap[0], L.gap[1], k), drift = (r() < 0.5 ? -1 : 1) * 0.6;
        items.push({ type: "sign", pos: pos - 6, text: { zig: "旗门", tight: "快节奏旗门", wide: "大弯旗门", drift: "斜着下去", double: "小心同色连旗" }[style] });
        for (let i = 0; i < n; i++) {
          let a = lerp(L.amp[0], L.amp[1], r() * 0.6 + k * 0.4), s = sp * (0.9 + r() * 0.2);
          if (style === "tight") { a *= 0.8; s *= 0.8; }
          if (style === "wide") { a *= 1.2; s *= 1.15; }
          if (style === "drift") { c = clamp(c + drift, -L.half + 3, L.half - 3); if (Math.abs(c) > L.half - 3.2) drift = -drift; }
          else c = clamp(c + (r() - 0.5) * 0.8, -2.2, 2.2);
          if (style === "double" && i === 2) { color = color === "red" ? "blue" : "red"; a *= 0.5; } // 下一面和上一面同色
          const g = { type: "gate", pos, x: gx(color, a), color, n: gateN++ };
          items.push(g);
          // 旗子外侧放一颗星星：贴着旗绕才吃得到
          if (i % 2 === 1) items.push({ type: "star", pos: pos + 1.5, x: g.x + (color === "red" ? -1.1 : 1.1), air: false });
          color = color === "red" ? "blue" : "red";
          pos += s;
        }
        pos += 4;
        // 旗门尽头常常接一个雪坡
        if (sec > 1 && r() < 0.55 && pos < L.D - 80) {
          pos += 6; items.push({ type: "sign", pos: pos - 14, text: "雪坡！" });
          const ramp = { type: "ramp", pos, x: c, cleared: false }; items.push(ramp);
          for (let i = 0; i < 5; i++) items.push({ type: "star", pos: pos + 3 + i * 2.2, x: c, air: true, ramp });
          pos += 28;
        }
      } else if (t === "straight" || t === "rest") {
        const len = t === "rest" ? 48 : 55 + r() * 30;
        items.push({ type: t === "rest" ? "rest" : "boost", pos, len, x: c });
        for (let p = pos + 10; p < pos + len - 8; p += t === "rest" ? 9 : 7) items.push({ type: "star", pos: p, x: c + (t === "rest" ? Math.sin(p * 0.21) * 2 : 0), air: false });
        pos += len + 8;
      } else { // ramp / boostRamp：雪坡，空中有星星
        let rp = pos + 16;
        if (t === "boostRamp") { const len = 45 + r() * 15; items.push({ type: "boost", pos, len, x: c }); rp = pos + len; }
        const n = sec > intro.length && r() < 0.5 ? 2 : 1; // 有时连着两个坡
        items.push({ type: "sign", pos: rp - 24, text: n === 2 ? "连续雪坡！" : "雪坡！" });
        for (let j = 0; j < n; j++) {
          const ramp = { type: "ramp", pos: rp, x: c, cleared: false };
          items.push(ramp);
          const off = pick([-1.2, 0, 1.2]);
          for (let i = 0; i < 5; i++) items.push({ type: "star", pos: rp + 3 + i * 2.2, x: c + off * Math.sin((i + 0.5) / 5 * Math.PI), air: true, ramp });
          // 大跳（蹲着冲上去）多一排更高的星星
          for (let i = 0; i < 3; i++) items.push({ type: "star", pos: rp + 8 + i * 2.6, x: c - off * 0.6, air: true, big: true, ramp });
          rp += 30;
        }
        pos = rp + 4;
      }
    }
    items.sort((a, b) => a.pos - b.pos);
    return items;
  }

  function create(lvKey, seed) {
    const L = LEVELS[lvKey] || LEVELS.normal;
    return { L, lvKey, seed, items: build(L, seed), dist: 0, x: 0, vx: 0, speed: 0, t: 0, playT: 0, pen: 0, bonus: 0,
      air: 0, airT: 0, airDur: 1, bigAir: false, combo: 0, edgeT: -9, done: false, won: false, lastRampSide: 1,
      stats: { gatesOk: 0, gatesMiss: 0, maxCombo: 0, stars: 0, jumps: 0, bigJumps: 0, crossL: 0, crossR: 0, lungeL: 0, lungeR: 0, lungeLT: 0, lungeRT: 0, tuckT: 0, waitT: 0, edges: 0 } };
  }
  const cruise = (g) => g.L.s0 + 1.2 * clamp(g.dist / g.L.D, 0, 1);
  const cueDist = (g) => Math.max(18, g.speed * 3.2);
  const timeLeft = (g) => g.L.limit - g.playT - g.pen + g.bonus;
  const score = (g) => g.playT + g.pen - g.bonus; // 算星用的成绩
  const airK = (g) => (g.air ? Math.sin(Math.PI * clamp(g.airT / g.airDur, 0, 1)) : 0);
  function nextRamp(g) { for (const it of g.items) if (it.type === "ramp" && !it.cleared && it.pos - g.dist > -0.5) return it; return null; }
  function nextGate(g) { for (const it of g.items) if (it.type === "gate" && !it.judged) return it; return null; }
  function rampSide(g) { const s = g.stats; return s.crossL < s.crossR ? -1 : s.crossR < s.crossL ? 1 : -g.lastRampSide; }
  // 现在该做的事：雪坡（要肘碰膝）
  function cue(g) {
    const rp = nextRamp(g); if (!rp) return null;
    const z = rp.pos - g.dist, cd = cueDist(g); if (z > cd) return null;
    if (rp.side == null) rp.side = rampSide(g);
    return { ramp: rp, z, k: clamp(1 - (z - STOPZ) / (cd - STOPZ), 0, 1), waiting: g.speed < 0.6 && z < STOPZ + 0.7 };
  }
  // 下一面旗要往哪边去
  function aim(g) {
    const gt = nextGate(g); if (!gt) return null;
    const z = gt.pos - g.dist, want = gt.x + (gt.color === "red" ? -1.0 : 1.0);
    return { gate: gt, z, want, dir: Math.abs(want - g.x) < 0.35 ? 0 : Math.sign(want - g.x) };
  }

  function cross(g, side) {
    const ev = [];
    if (side < 0) g.stats.crossL++; else g.stats.crossR++;
    const c = cue(g);
    if (c && !c.ramp.cleared) {
      const rp = c.ramp; rp.cleared = true; rp.jumpPending = true; g.lastRampSide = side;
      const fast = g.speed > cruise(g) * 0.85;
      ev.push({ type: "rampOk", fast, sideOk: side === rp.side, side });
    } else if (!g.air) { g.air = 1; g.airT = 0; g.airDur = 0.5; g.bigAir = false; ev.push({ type: "hop" }); }
    return ev;
  }

  function step(g, dt, inp) {
    const ev = [], L = g.L, st = g.stats;
    g.t += dt;
    if (g.done) { g.speed = Math.max(0, g.speed - 9 * dt); g.dist += g.speed * dt; return ev; }
    g.playT += dt;
    const steer = clamp(inp.steer || 0, -1, 1), tuck = g.air ? 0 : clamp(inp.tuck || 0, 0, 1);
    if (steer < -0.45) st.lungeLT += dt; else if (steer > 0.45) st.lungeRT += dt;
    if (tuck > 0.5) st.tuckT += dt;
    // 速度：蹲低就加速，站起来慢慢回到平常速度，拐弯会擦掉一点速度
    const cr = cruise(g);
    if (!g.air) {
      const target = cr + tuck * (L.sMax - cr);
      if (target > g.speed) g.speed = Math.min(target, g.speed + (g.speed < cr ? 4 : 1.2 + 2.4 * tuck) * dt);
      else g.speed = Math.max(target, g.speed - 1.6 * dt);
      g.speed -= (Math.abs(g.vx) / L.lat) * 0.8 * dt;
    }
    // 雪坡还没做动作：在坡前慢慢停下来等
    const rp = nextRamp(g);
    if (rp && !rp.cleared) { const room = rp.pos - g.dist - STOPZ; g.speed = Math.min(g.speed, room <= 0 ? 0 : Math.sqrt(2 * DEC * room)); }
    g.speed = Math.max(0, g.speed);
    if (rp && !rp.cleared && g.speed < 0.6 && rp.pos - g.dist < STOPZ + 0.7) st.waitT += dt;
    // 左右：越快越难拐；蹲着几乎拐不动；空中能稍微挪一点
    const latMax = Math.min(L.lat * Math.pow(L.s0 / Math.max(L.s0, g.speed), 1.1), 0.75 * g.speed + 0.8) * (1 - 0.65 * tuck) * (g.air ? 0.55 : 1);
    g.vx += (steer * latMax - g.vx) * Math.min(1, dt * (Math.abs(steer) < 0.15 ? 9 : 7)); // 站直就很快刹住横移
    g.x += g.vx * dt;
    if (Math.abs(g.x) > L.half) {
      g.x = Math.sign(g.x) * L.half; g.vx = 0;
      if (g.t - g.edgeT > 0.8) { g.edgeT = g.t; g.speed *= 0.72; st.edges++; ev.push({ type: "edge" }); }
    }
    const prev = g.dist; g.dist += g.speed * dt;
    if (g.air) { g.airT += dt; if (g.airT >= g.airDur) { g.air = 0; ev.push({ type: "land", big: g.bigAir }); } }
    const ak = airK(g);
    for (const it of g.items) {
      if (it.pos > g.dist + 2) break;
      if (it.type === "ramp" && it.jumpPending && it.pos - g.dist <= 0.3) {
        it.jumpPending = false; g.bigAir = g.speed > cr * 1.2; g.air = 1; g.airT = 0; g.airDur = g.bigAir ? 1.4 : 1.0;
        st.jumps++; if (g.bigAir) st.bigJumps++; ev.push({ type: "jump", big: g.bigAir });
      }
      if (it.type === "gate" && !it.judged && it.pos <= g.dist) {
        it.judged = true;
        const dx = g.x - it.x, ok = (it.color === "red" ? dx < -PASS : dx > PASS) && Math.abs(dx) < FAR_OFF;
        it.ok = ok;
        if (ok) {
          st.gatesOk++; g.combo++; st.maxCombo = Math.max(st.maxCombo, g.combo);
          const bonus = g.combo % 5 === 0 ? 2 : 0; g.bonus += bonus;
          ev.push({ type: "gate", ok: true, combo: g.combo, bonus, gate: it });
        } else {
          st.gatesMiss++; g.combo = 0; g.pen += L.pen;
          ev.push({ type: "gate", ok: false, why: Math.abs(dx) >= FAR_OFF ? "far" : "side", gate: it });
        }
      }
      if (it.type === "star" && !it.got && it.pos > prev && it.pos <= g.dist) {
        const okH = it.air ? (it.big ? g.bigAir && ak > 0.5 : ak > 0.3) : ak < 0.3;
        if (okH && Math.abs(it.x - g.x) < 1.0) { it.got = true; st.stars++; ev.push({ type: "star", it }); }
      }
    }
    if (g.dist >= L.D) { g.done = true; g.won = true; ev.push({ type: "finish" }); }
    else if (timeLeft(g) <= 0) { g.done = true; g.won = false; ev.push({ type: "timeup" }); }
    return ev;
  }
  function stars(g) { if (!g.won) return 0; const s = score(g); return s <= g.L.p3 ? 3 : s <= g.L.p2 ? 2 : 1; }

  root.SkiSim = { LEVELS, create, step, cross, cue, aim, nextRamp, nextGate, cruise, cueDist, timeLeft, score, airK, stars, STOPZ };
})(typeof window !== "undefined" ? window : globalThis);

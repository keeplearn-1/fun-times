// 两种玩法，都是接满就点亮一个星座：
// 正常模式：一颗一颗来，蓝星星伸手抓，兔子星星跳起来接。疯子模式：星星一直下，动得越疯下得越多，中间玩木头人。
// 身体哪里碰到都算（手、头、手肘、膝盖、脚），但要在动；放着不动不会自己得分。
// 正常模式有三档速度（PACES）：慢慢来是一颗一颗接；快一点、超级快一开始就好几颗一起来，飞得也快，星星更多。
// 不会输，也不会卡住：等久了星星自己靠过来，再等就自己飞回家。
(() => {
  "use strict";
  const TUNE = {
    move: 0.3,          // 半秒里动了多少（肩宽）才算「在动」
    gap: 1.05,          // 接到一颗之后，隔多久来下一颗
    drift: 3,           // 几秒没接到，星星就慢慢靠过来
    nudge: 5.5,         // 几秒再说一遍怎么接
    home: 14,           // 几秒还没接到，星星自己飞回家
    shower: 14,         // 正常模式最后的流星雨，多少秒
    hits: 5,            // 最后的大星星要跳几下
    wild: { len: 19, over: 8, per: 4, quota: [4, 9, 14], hits: 8, count: 2.3, hold: 2.6, still: 2.1 }, // 疯子模式：每场几秒，接几颗亮一颗星，三场各亮到第几颗；木头人数多久、定多久、动多快算动了
  };
  const WAVES = [["hand", "hand", "hand", "hand", "hand"], ["jump", "jump", "jump", "jump"], ["fly", "jump", "hand", "jump", "fly"]];
  // up：三波里同时最多几颗；every：隔多久冒下一颗；gap：接到以后隔多久；rest：两波之间；fly：飞多快；home：几秒没接到自己飞回家（最少 low）；rain：流星雨多密、掉多快；hits：大星星跳几下
  const row = (s) => [...s].map((c) => ({ h: "hand", j: "jump", f: "fly" })[c]);
  const PACES = [
    { waves: WAVES, up: [1, 1, 2], every: 1.6, gap: TUNE.gap, rest: 1.3, fly: 1, home: TUNE.home, low: 8, rain: [0.13, 1, 34], hits: TUNE.hits },
    { many: true, waves: ["hhhhhfhh", "jhhjhfjh", "fjhfhjfh"].map(row), up: [2, 3, 3], every: 0.75, gap: 0.35, rest: 0.9, fly: 1.7, home: 11, low: 7, rain: [0.1, 1.25, 38], hits: 6 },
    { many: true, waves: ["hhhfhhfhhfhh", "jhfhjhfhjfhh", "fjhffjhffjhf"].map(row), up: [3, 4, 5], every: 0.35, gap: 0.12, rest: 0.6, fly: 2.6, home: 8, low: 6, rain: [0.075, 1.5, 42], hits: 8 },
  ];
  const TOTAL = 15, NUM = ["", "一", "两", "三", "四", "五", "六", "七", "八", "九", "十", "十一", "十二", "十三", "十四", "十五"], CNT = ["", "一", "二", "三", "四", "五", "六", "七", "八"];
  const num = (n) => NUM[n] || `${n < 20 ? "" : CNT[Math.floor(n / 10)]}十${CNT[n % 10]}`;
  const PRAISE = ["好棒！", "接到啦！", "真厉害！", "哇！", "好快呀！"], JUMPS = ["跳得好高！", "小兔子跳！", "蹦！"];
  const TELL = { hand: "蓝星星，用小手抓！", jump: "兔子星星来啦，跳起来！", fly: "星星会飞，快抓住它！", high: "星星在上面，小手举高高！" };
  const AGAIN = { hand: "伸出小手，抓一抓！", jump: "跳一跳，就接到啦！", fly: "挥挥小手，抓住它！", high: "小手举高，够一够！" };
  const SHOUT = [["跳！跳！跳！", "jump"], ["踢一踢！", "kick"], ["挥挥小手！", "reach"], ["扭一扭！", "party"], ["再快一点！", "party"]];
  const ROUNDS = ["星星下雨啦！跳呀，抓呀，踢呀！", "星星从地上蹦出来啦！", "四面八方都是星星！使劲疯！"];
  const T0 = TUNE.wild;
  const rnd = (a, b) => a + Math.random() * (b - a), clamp = (v, a, b) => Math.max(a, Math.min(b, v)), pick = (a) => a[Math.floor(Math.random() * a.length)];
  function seg(px, py, qx, qy, x, y) { const dx = qx - px, dy = qy - py, L = dx * dx + dy * dy, k = L ? clamp(((x - px) * dx + (y - py) * dy) / L, 0, 1) : 0; return Math.hypot(px + dx * k - x, py + dy * k - y); }

  function create(h) { // h: { track, say(text, pri), sfx(name, n), onLight(i, star), onEnd() }
    const T = h.track;
    const G = { phase: "idle", lit: 0, total: TOTAL, stars: [], tiny: [], small: 0, big: null, W: 390, H: 800, top: 10, noJump: false, touch: false, time: 0, guide: "wave", unseen: 0, tip: "", hops: 0, wild: false, energy: 0, rings: [], frozen: 0 };
    let plan = [], step = null, B0 = 5, wait = 0, patience = TUNE.home, told = {}, lostNext = 1, help = 0, closeT = 0, closeSaid = -99, hopNow = false, wave = null, tapAt = null, tinyT = 0, P = PACES[0], all = 14, got = 0, calm = 0, homeSaid = -99;
    const say = (t, p = 2) => { if (p > 1) G.tip = t; h.say(t, p); };

    // 没有摄像头（手指玩）时，用屏幕中间当身体
    const body = () => { const b = !G.touch && T.b; if (!b) return { x: G.W / 2, base: G.H * 0.52, sw: Math.min(G.W * 0.24, G.H * 0.16, 130), neck: Math.min(G.W * 0.2, 100) }; return b; };
    const R = () => clamp(body().sw * 0.42, 30, Math.min(G.W, G.H) * 0.13);
    const box = (p, r) => { p.x = clamp(p.x, r + 6, G.W - r - 6); p.y = clamp(p.y, r * 1.5 + G.top, G.H - r - 70); if (p.x < 104 + r && p.y < G.top + 104 + r) p.y = Math.min(G.top + 104 + r, G.H - r - 70); return p; };
    const headTop = (b) => b.base - b.neck - b.sw * 0.5;
    const live = () => Object.entries(T.parts).filter(([, p]) => p.x > -20);

    function place(kind, r) {
      const b = body(), parts = G.touch ? [] : live(); let best = null, bd = -1;
      for (let i = 0; i < 12; i++) {
        const s = i % 2 ? 1 : -1; let p;
        if (kind === "jump") p = { x: b.x + rnd(-0.3, 0.3) * b.sw, y: headTop(b) - r - b.sw * 0.22 };
        else if (kind === "high") p = { x: b.x + s * rnd(0.6, 1) * b.sw, y: headTop(b) + rnd(-0.1, 0.3) * b.sw };
        else if (P.many) p = { x: b.x + s * rnd(0.95, 1.9) * b.sw, y: b.base + rnd(-1.3, 0.5) * b.sw }; // 好几颗一起来，撒开一点
        else p = { x: b.x + s * rnd(0.95, 1.5) * b.sw, y: b.base + rnd(-0.95, 0.1) * b.sw };
        box(p, r); let d = 1e9; for (const [, q] of parts) d = Math.min(d, Math.hypot(q.x - p.x, q.y - p.y)); for (const q of G.stars) d = Math.min(d, Math.hypot(q.x - p.x, q.y - p.y) * 0.6);
        if (d > bd) { bd = d; best = p; } if (d > r + b.sw * 0.75) break;
      }
      return best;
    }
    function spawn(kind) {
      if (kind === "jump" && G.noJump) kind = "high";
      const r = R(), p = place(kind, r), s = { ...p, r, kind, t: 0, spin: Math.random() * 6, look: kind === "high" || kind === "fly" ? "hand" : kind };
      if (kind === "fly") { s.vx = (p.x < G.W / 2 ? 1 : -1) * body().sw * 0.55 * P.fly; }
      G.stars.push(s); G.guide = kind === "jump" ? "jump" : "reach";
      if (!told[kind]) { told[kind] = 1; say(TELL[kind], 3); } h.sfx("come");
    }
    const reach = (k, s, b) => s.r * (k[0] === "h" && k !== "hd" || k[0] === "f" ? 1.15 : 0.85) + b.sw * (k[0] === "h" && k !== "hd" || k[0] === "f" ? 0.14 : 0.06);
    // 碰到：身体的一个部位在动，而且这一下扫过了星星
    function touched(s) {
      if (tapAt && Math.hypot(tapAt.x - s.x, tapAt.y - s.y) < s.r * 1.45) return "tap";
      if (G.touch) return null; const b = body();
      for (const [k, p] of live()) { if (G.now - p.t > 140 || p.moved < TUNE.move) continue; if (seg(p.px, p.py, p.x, p.y, s.x, s.y) < reach(k, s, b)) return k; }
      return null;
    }
    function light(s, self) {
      s.done = true; got++; calm = 0; G.lit = Math.ceil((got * (TOTAL - 1)) / all); h.onLight(G.lit - 1, s); // 快的两档星星多，几颗点亮一颗
      if (self) { patience = Math.max(P.low, patience - 3); if (!P.many || G.time - homeSaid > 9) { homeSaid = G.time; say("它自己飞回家啦。", 2); } h.sfx("home"); return; }
      patience = P.home; h.sfx(s.kind === "jump" ? "jumpStar" : "star", G.lit);
      const n = got;
      if (n % 5 === 0) say(`${num(n)}颗星星啦！真厉害！`, 2);
      else if (n % 3 === 0) say(`${num(n)}颗！${pick(s.kind === "jump" ? JUMPS : PRAISE)}`, 1); else say(`${num(n)}颗！`, 1);
    }

    function next() {
      step = plan.shift(); if (!step) return; const k = step.k; G.phase = k; step.t = 0; G.stars = [];
      if (k === "look") { say(G.touch ? "用手指点一点星星！" : "往后退几步，让我看见你！", 3); G.guide = "wave"; step.said = 0; }
      if (k === "wave") { wave = step.list.slice(); calm = 0; wait = step.first ? 0.5 : P.rest; }
      if (k === "shower") { say("下流星雨啦！跳呀，抓呀！", 3); G.guide = "party"; tinyT = 0; h.sfx("shower"); }
      if (k === "wild") { say(ROUNDS[step.n], 3); G.guide = "party"; tinyT = 0; h.sfx("shower"); step.shout = 5; step.got = G.small; }
      if (k === "freeze") { say("一，二，三，木头人！", 3); G.guide = "freeze"; step.mv = 0; step.fr = 0; }
      if (k === "rest") { say("歇一歇。深深吸一口气，呼——", 3); G.guide = "breath"; }
      if (k === "big") { const b = body(), r = Math.min(b.sw * 0.85, G.W * 0.2, G.H * 0.16); G.big = { x: b.x, y: 0, r, n: 0, t: 0, idle: 0, cool: 1.2, bump: 0 }; box(G.big, r); B0 = G.wild ? T0.hits : P.hits; G.big.max = B0; say(`最后一颗大星星！${G.noJump || G.touch ? "用手拍它" : G.wild ? "使劲跳" : "一起跳"}${CNT[B0]}下！`, 3); G.guide = G.noJump ? "reach" : "jump"; }
      if (k === "end") { G.guide = "sleep"; h.onEnd(); }
    }
    G.start = (o = {}) => {
      Object.assign(G, { lit: 0, stars: [], tiny: [], small: 0, big: null, time: 0, unseen: 0, hops: 0, noJump: !!o.noJump, touch: !!o.touch, wild: !!o.wild, energy: 0, rings: [], tip: "" }); told = {}; P = PACES[(!o.wild && o.pace) || 0]; all = P.waves.flat().length; got = calm = 0; homeSaid = -99; patience = P.home; lostNext = 1; closeSaid = -99; closeT = 0; T.easy = help = 0; hopNow = false; tapAt = null;
      const W = (n) => ({ k: "wild", n, len: T0.len }), F = { k: "freeze" };
      plan = G.wild ? [{ k: "look" }, W(0), { ...F }, W(1), { ...F, n: 1 }, W(2), { k: "big" }, { k: "rest", len: 6 }, { k: "end" }] : [{ k: "look" }, ...P.waves.map((list, i) => ({ k: "wave", list, first: !i, up: P.up[i] })), { k: "shower", len: TUNE.shower }, { k: "rest", len: 5.5 }, { k: "big" }, { k: "end" }];
      next();
    };
    G.stop = () => { G.phase = "idle"; plan = []; G.stars = []; G.tiny = []; G.big = null; G.rings = []; G.frozen = 0; };
    G.resize = (W, H, top) => { G.W = W; G.H = H; G.top = top; };
    G.tap = (x, y) => { tapAt = { x, y }; };
    T.onHop = () => { hopNow = true; G.hops++; if (G.phase !== "idle" && G.phase !== "end") h.sfx("hop"); };

    function drop(b, way = 0, v = 1) { // 一颗小流星：0 从上面落，1 从地上蹦起来，2 从旁边飞过来
      const c = clamp(Math.random() < 0.6 ? b.x + rnd(-2, 2) * b.sw : rnd(0, G.W), 14, G.W - 14), s = { x: c, y: -20, r: rnd(0.75, 1.15) * clamp(b.sw * 0.17, 13, 24), vy: G.H * rnd(0.2, 0.34) * v, vx: rnd(-0.03, 0.03) * G.W, ay: 0, c: Math.floor(Math.random() * 5), t: 0, spin: rnd(0, 6) };
      if (way === 1) { s.y = G.H + 20; s.ay = G.H * 0.62; s.vy = -Math.sqrt(2 * s.ay * G.H * rnd(0.55, 0.95)); }
      if (way === 2) { const d = Math.random() < 0.5 ? 1 : -1; s.x = d > 0 ? -20 : G.W + 20; s.y = rnd(0.12, 0.7) * G.H; s.vx = d * G.W * rnd(0.4, 0.62); s.vy = -G.H * rnd(0.02, 0.14); s.ay = G.H * 0.1; }
      G.tiny.push(s);
    }
    function tinyMove(dt, hop) {
      const b = body(), P = G.touch ? [] : live().filter(([, p]) => G.now - p.t < 140 && p.moved >= TUNE.move * 0.8);
      for (const s of G.tiny) {
        s.t += dt; if (s.got) { s.got += dt; continue; } s.vy += s.ay * dt; s.x += s.vx * dt; s.y += s.vy * dt; if (s.t < 0.15) continue;
        let hit = tapAt && Math.hypot(tapAt.x - s.x, tapAt.y - s.y) < s.r + 34;
        if (!hit && hop) hit = Math.abs(s.x - b.x) < b.sw * 0.95 && s.y < b.base && s.y > headTop(b) - b.sw * 1.1;
        if (!hit) for (const [, p] of P) if (seg(p.px, p.py, p.x, p.y, s.x, s.y) < s.r + b.sw * 0.2) { hit = true; break; }
        if (!hit) for (const q of G.rings) if (Math.hypot(q.x - s.x, q.y - s.y) < q.r) { hit = true; break; }
        if (hit) { s.got = 0.001; G.small++; h.sfx("tiny", G.small); }
      }
      G.tiny = G.tiny.filter((s) => (s.y < G.H + 30 || s.vy < 0) && s.x > -40 && s.x < G.W + 40 && !(s.got > 0.3) && s.t < 9);
    }

    G.update = (dt, now) => {
      if (G.phase === "idle" || G.phase === "end") { hopNow = false; tapAt = null; return; }
      G.now = now; const hop = hopNow; hopNow = false; const b = body();
      const seen = G.touch || T.seen(now);
      G.unseen = seen ? 0 : G.unseen + dt;
      if (!seen) { // 等她回来，星星也停着
        if (G.phase !== "look" && G.unseen > lostNext) { say("我看不到你啦，回到镜头前面来！", 3); lostNext += 9; G.guide = "wave"; }
        if (G.phase === "look") { step.said += dt; if (step.said > 8) { step.said = 0; say("往后退几步，让我看见你！", 3); } }
        tapAt = null; return;
      }
      const e = G.touch ? G.energy * Math.exp(-dt / 1.6) + (tapAt ? 0.22 : 0) : clamp((T.v - 1.4) / 5, 0, 1); G.energy = clamp(G.touch ? e : G.energy + (e - G.energy) * Math.min(1, dt * 2.5), 0, 1);
      for (const q of G.rings) { q.t += dt; q.r = q.max * Math.min(1, 0.4 + q.t / 0.3); } G.rings = G.rings.filter((q) => q.t < 0.42);
      if (lostNext > 1) { lostNext = 1; if (G.phase !== "look") say("看见你啦！", 2); }
      step.t += dt; if (G.phase !== "look") G.time += dt;
      // 离手机太近：提醒一声，不拦着玩
      const near = !G.touch && b.sw > Math.min(G.W * 0.4, G.H * 0.3); closeT = near ? closeT + dt : 0;
      if (closeT > 1.4 && G.time - closeSaid > 11 && G.phase !== "look") { closeSaid = G.time; say("往后退一点点，小心别碰到。", 3); }

      if (G.phase === "look") {
        const ready = step.found ? true : G.touch ? step.t > 0.5 : now - T.b.since > 700, tight = near || (!G.touch && headTop(b) < G.top + R());
        if (ready && !step.found && tight && step.t < 7) { step.said += dt; if (step.said > 3.5 || !step.asked) { step.asked = 1; step.said = 0; say("再往后退一点点，星星在头顶上！", 3); } }
        else if (step.found) { if (step.t - step.found > 1.9) next(); }
        else if (ready && (G.touch || step.t > 2.4)) { step.found = step.t; if (!G.touch) say("看见你啦！星星来咯！", 3); }
      } else if (G.phase === "wave") {
        wait -= dt; calm += dt; const up = G.stars.filter((s) => !s.done), room = P.many || step.t > 5 ? step.up : 1, lead = up.find((s) => s.kind !== "jump");
        if (P.many && wave[0] === "jump" && up.some((s) => s.kind === "jump")) { const i = wave.findIndex((k) => k !== "jump"); if (i > 0) wave.unshift(...wave.splice(i, 1)); } // 头顶上一次只有一颗，别的先来
        if (wave.length && wait <= 0 && up.length < room && !(wave[0] === "jump" && up.some((s) => s.kind === "jump"))) { spawn(wave.shift()); wait = P.every; }
        let slow = 0;
        for (const s of up) {
          s.t += dt; if (!P.many || s.kind === "jump") slow = Math.max(slow, s.t);
          if (s.kind === "jump") { const tx = clamp(b.x, s.r + 6, G.W - s.r - 6), v = b.sw * (Math.abs(tx - s.x) > b.sw ? 2.6 : 1) * dt; s.x += clamp(tx - s.x, -v, v); const q = box({ x: s.x, y: headTop(b) - s.r - b.sw * (s.t > 5 ? 0.08 : 0.22) }, s.r); s.y += (q.y - s.y) * Math.min(1, dt * 2.5); }
          else if (s.vx && s.t < 9) { s.x += s.vx * dt; s.y += Math.sin(s.t * 2.2) * b.sw * 0.25 * dt; const lo = Math.max(s.r + 6, b.x - 1.9 * b.sw), hi = Math.min(G.W - s.r - 6, b.x + 1.9 * b.sw); if (s.x < lo) { s.x += Math.min(lo - s.x, b.sw * dt * 2); s.vx = Math.abs(s.vx); } if (s.x > hi) { s.x -= Math.min(s.x - hi, b.sw * dt * 2); s.vx = -Math.abs(s.vx); } }
          else if (!G.touch && s.t > TUNE.drift && (!P.many || s === lead)) { // 靠过来，停在差一点点的地方：还是要动一下才接得到
            let near = null, nd = 1e9; for (const [k, p] of live()) if (k[0] === "h" && k !== "hd") { const d = Math.hypot(p.x - s.x, p.y - s.y); if (d < nd) { nd = d; near = p; } }
            if (!near) { near = { x: b.x, y: b.base }; nd = Math.hypot(near.x - s.x, near.y - s.y); } const stop = reach("hl", s, b) + b.sw * 0.32; if (nd > stop) { const v = Math.min(b.sw * (nd > 2.2 * b.sw ? 1.6 : 0.5) * dt, nd - stop); s.x += (near.x - s.x) / nd * v; s.y += (near.y - s.y) / nd * v; box(s, s.r); }
          }
          if (s.t < 0.35) continue;
          if (touched(s) || (s.kind === "jump" && hop && Math.abs(s.x - b.cx) < b.sw * 1.35)) light(s);
          else if (s.t > patience) light(s, true);
          else if (s.t > TUNE.nudge && !s.told && (!P.many || calm > 4)) { s.told = 1; say(AGAIN[s.kind], 3); G.guide = s.kind === "jump" ? "jump" : "reach"; }
          if (s.done) wait = P.many ? Math.max(wait, P.gap) : Math.max(wait > 1 ? 0 : wait, P.gap);
        }
        help = Math.max(help, slow > 6 ? 0.5 : 0, slow > 10 ? 1 : 0); T.easy = Math.max(help, clamp((slow - 5) / 3, 0, 1)); // 跳得低的小朋友，跳一点点也算
        G.stars = G.stars.filter((s) => !s.done);
        if (!wave.length && !G.stars.length) { if (wait <= 0) next(); }
      } else if (G.phase === "shower") {
        tinyT -= dt; if (step.t > 0.8 && step.t < step.len - 1.5 && tinyT <= 0 && G.tiny.length < P.rain[2]) { drop(b, 0, P.rain[1]); if (Math.random() < 0.5) drop(b, 0, P.rain[1]); tinyT = P.rain[0]; }
        tinyMove(dt, hop);
        if (step.t > step.len * 0.5 && !step.mid) { step.mid = 1; say(G.small > 12 ? "哇，接到好多好多！" : "挥挥手，跳一跳！", 2); }
        if (step.t > step.len + 1.6) next();
      } else if (G.phase === "wild") {
        // 动得越疯，星星越多；每跳一下，身边炸开一圈光，把圈里的星星都收走
        const E = G.energy, cap = T0.quota[step.n]; tinyT -= dt;
        if (hop) { G.rings.push({ x: b.cx || b.x, y: b.base - b.sw * 0.2, r: b.sw * 0.6, max: b.sw * (1.5 + 0.9 * E), t: 0 }); h.sfx("boom"); }
        if (step.t > 0.6 && tinyT <= 0 && step.t < step.len + T0.over && G.tiny.length < 40) { const w = Math.random(); drop(b, step.n === 0 ? 0 : step.n === 1 ? (w < 0.65 ? 1 : 0) : w < 0.35 ? 0 : w < 0.7 ? 1 : 2); tinyT = 0.3 - 0.23 * E; }
        tinyMove(dt, false);
        const pace = (step.len - 4) / (cap - (T0.quota[step.n - 1] || 0)); step.since = (step.since == null ? 9 : step.since) + dt;
        if (G.small - step.got >= T0.per && step.since > pace && G.lit < cap) { step.got = G.small; step.since = 0; const s = G.tiny.find((q) => q.got) || { x: b.x, y: b.base }; G.lit++; h.onLight(G.lit - 1, { x: s.x, y: s.y, r: R(), look: "hand" }); h.sfx("star", G.lit); }
        step.shout -= dt; if (step.shout <= 0 && step.t < step.len - 2) { step.shout = 4.6; const L = SHOUT.filter((q) => (q[1] !== "jump" || !G.noJump) && q[1] !== step.last && (q[1] !== "kick" || T.feet(now))), q = E > 0.75 && Math.random() < 0.4 ? ["哇，好疯好疯！", "party"] : pick(L); step.last = q[1]; say(q[0], 2); G.guide = q[1]; }
        if (step.t > step.len && (G.lit >= cap || step.t > step.len + T0.over)) { while (G.lit < cap) { G.lit++; h.onLight(G.lit - 1, { x: rnd(0.3, 0.7) * G.W, y: G.H * 0.3, r: R(), look: "hand" }); } next(); }
      } else if (G.phase === "freeze") {
        // 木头人：星星都停在半空。定住了一起放烟花；动了也不扣，笑一笑接着玩
        G.frozen = 1; const hold = step.t - T0.count;
        if (hold > 0.7 && !step.end) { step.fr += dt; if (!G.touch && T.v > T0.still || hop || (G.touch && tapAt)) step.mv += dt * (hop ? 8 : 1); }
        if (hold > T0.hold && !step.end) { step.end = step.t; step.ok = step.mv < step.fr * 0.3; G.frozen = 0; for (const s of G.tiny) if (!s.got) { s.got = 0.001 - Math.random() * 0.4; G.small++; } if (step.ok) { say("定住啦！太厉害了！", 3); h.sfx("yay"); if (h.onYay) h.onYay(); } else { say("哈哈，动啦动啦！", 3); h.sfx("giggle"); } G.guide = "wave"; }
        if (step.end) { for (const s of G.tiny) if (s.got != null) { s.got += dt; } G.tiny = G.tiny.filter((s) => !(s.got > 0.3)); if (step.t - step.end > 1.9) next(); }
      } else if (G.phase === "rest") {
        tinyMove(dt, false); if (step.t > step.len) next();
      } else if (G.phase === "big") {
        tinyMove(dt, hop); const B = G.big; B.t += dt; B.idle += dt; B.cool -= dt; B.bump = Math.max(0, B.bump - dt * 3); help = Math.max(help, B.idle > 4 ? 0.6 : 0.3); T.easy = Math.max(help, clamp((B.idle - 3) / 3, 0, 1));
        const r = B.r * (1 + B.n * 0.07); B.x += (clamp(b.x, r + 6, G.W - r - 6) - B.x) * Math.min(1, dt * 2); const y = Math.max(G.top + r * 1.05 + 4, headTop(b) - r - b.sw * 0.12); B.y += (y - B.y) * Math.min(1, dt * 2.2);
        if (B.cool <= 0 && (hop || touched({ x: B.x, y: B.y, r, kind: "big" }) || (B.idle > (B.auto ? 3 : 11) && (B.auto = 1)))) {
          B.n = Math.min(B.max, B.n + (B.t > 20 ? 2 : 1)); B.cool = G.wild ? 0.34 : 0.5; B.idle = 0; B.bump = 1; h.sfx("big", B.n); if (B.n < B.max) say(`${CNT[B.n]}！`, 3);
          else { G.big = null; G.lit = TOTAL; h.onLight(TOTAL - 1, { x: B.x, y: B.y, r: r * 1.4, look: "big" }); say("", 4); wait = 0; T.easy = 0; next(); }
        } else if (B.idle > 6 && !B.told) { B.told = 1; say(G.noJump || G.touch ? "拍一拍大星星！" : "跟小兔子一起，跳！", 3); }
      }
      tapAt = null;
    };
    G.debug = () => ({ step, wave, patience, R: R() });
    return G;
  }
  window.StarKids = { create, TUNE, PACES, TOTAL };
})();

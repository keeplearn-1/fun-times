// 水果沙拉店的规则和动画。一个人从头玩到尾：水果又大又慢，接不到会弹回来，轻轻挥就能切。
// 三碗沙拉、一个大西瓜，然后打烊。时间久了小狗克里会来帮忙，不会卡住。
(() => {
  "use strict";
  const { F, CUST, INK, FONT, NUM } = Art;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), rand = (a, b) => a + Math.random() * (b - a), pick = (a) => a[Math.floor(Math.random() * a.length)], TAU = Math.PI * 2;
  const ease = (k) => 1 - Math.pow(1 - clamp(k, 0, 1), 3);
  const CN = ["零", "一", "两", "三", "四", "五", "六", "七", "八", "九", "十", "十一", "十二"], CNT = ["零", "一", "二", "三", "四", "五", "六", "七", "八", "九", "十"];
  // cut = speed that starts a swipe (shoulder widths per second), thru = how far it must pass through the fruit (x its radius).
  // far = how far the hand itself has to travel in that swipe (shoulder widths). A hand that stays put never cuts.
  // They get gentler by themselves after a few near misses, down to `soft`, and firm up again as cuts land.
  const TUNE = { cut: 1.1, far: 0.38, thru: 0.75, soft: 0.6, big: 0.42, bigLast: 0.6, up: 1.65, cross: 5, fall: 4.2, stay: 4.5, r: 0.36, rMin: 46, rMax: 92, max: 2, gap: 1.0, limit: 100, help: 2, need: 0.78, last: 1.6 };
  const HARD = { pineapple: 2, melon: 3, coconut: 3 }, HARD_KINDS = Object.keys(HARD), HANG = 14; // these take several cuts and hang in the air meanwhile
  const BOWLS = [
    { who: "bear", order: { strawberry: 4, banana: 4, melon: 2 }, more: ["apple", "orange"] },
    { who: "bunny", order: { apple: 4, orange: 3, pineapple: 3 }, more: ["peach", "kiwi"] },
    { who: "panda", order: { grape: 4, peach: 4, coconut: 2 }, more: ["strawberry", "banana"] },
  ];
  const KINDS = ["strawberry", "banana", "orange", "apple", "kiwi", "grape", "peach"];
  const DISGUISE = ["", "stache", "bowl"];
  const PUP_LINES = { peek: ["汪？我只是路过的", "我是新来的店员，汪", "碗在这儿，借过借过"], flee: ["被发现了，汪！", "好好好，我走我走", "手下留情，汪！"], eat: ["就偷一口嘛，真甜", "嗝。下次还来"], wrong: ["这个客人不要？归我啦", "啊呜，谢谢款待", "多切点，我饿"] };
  const total = (m) => Object.values(m).reduce((a, b) => a + b, 0);

  function create(env) {
    const G = { phase: "idle", W: 0, H: 0, L: null, T: 0, bowlNo: 0, bowls: [[], [], []], need: {}, orders: true, touch: false, stat: { cut: 0, shoo: 0, multi: 0 }, frozen: false, ease: 1, part: {}, at: [] };
    const S = env.sound, det = env.detect, SW = Swipe.create(); let bg = null, bgKey = "", fruits = [], halves = [], flying = [], drops = [], words = [], splash = [], pup = null, cust = null, melon = null, turn = null, ready = null, serve = null, pop = 0, shake = 0, slow = 1, unseen = 0, attract = 0, orderT = 0, seq = 0;
    const mouse = { x: 0, y: 0, px: 0, py: 0, at: -1e9, speed: 0, path: 0, fresh: false };
    const pend = []; const after = (t, fn) => pend.push({ t, fn, seq });

    G.resize = (W, H, dpr) => {
      const wide = W > H * 1.05, aw = clamp(H * 0.085, 48, 84), cy = Math.round(H * (wide ? 0.74 : 0.735)), cw = Math.min(W - 20, wide ? 440 : 470), top = Math.round(wide ? 60 : aw * 0.5 + 46), ch = clamp(H * 0.125, 84, 118);
      const card = { x: wide ? 14 : (W - cw) / 2, y: top, w: cw, h: ch }, zt = wide ? aw + 26 : top + ch + 14, zb = cy - 14, hw = Math.min(W / 2 - 22, H * 0.72);
      const bw = Math.min(W * 0.5, H * 0.32, 300);
      G.W = W; G.H = H; G.dpr = dpr; G.L = { awning: aw, counterY: cy, card, zone: { cx: W / 2, hw, top: zt, bot: zb, sy: zt + (zb - zt) * 0.62 }, bowl: { x: W * 0.53, y: Math.min(H - 14, cy + (H - cy) * 0.86), w: bw }, wide }; bg = null;
    };
    const toScreen = (n) => { const z = G.L.zone; return { x: z.cx + n.x * z.hw, y: n.y < 0 ? z.sy + n.y * (z.sy - z.top) : z.sy + n.y * (z.bot - z.sy) }; };
    // finger / mouse: works in every mode, so the game never depends on the camera alone
    G.pointer = (x, y, down, now) => {
      const first = down || now - mouse.at > 140, dt = Math.max(0.008, (now - mouse.at) / 1000), step = Math.hypot(x - mouse.x, y - mouse.y) / (G.L.zone.hw / 1.7);
      if (first) { mouse.px = x; mouse.py = y; } else if (!mouse.fresh) { mouse.px = mouse.x; mouse.py = mouse.y; } mouse.x = x; mouse.y = y; mouse.at = now; mouse.path = first ? 0 : step + (mouse.fresh ? mouse.path : 0); mouse.speed = first ? 0 : Math.max(step / dt, mouse.speed * 0.5); mouse.fresh = !first; if (first) SW.reset(2); mouse.used = now;
    };
    const trails = [[], [], []];
    function hands(now) { // screen-space hands of this frame
      const o = [];
      det.hands.forEach((h, k) => { if (!h || now - h.at > Detect.HOLD) { trails[k].length = 0; return; } const a = toScreen({ x: h.x, y: h.y }), b = toScreen({ x: h.px, y: h.py }); o.push({ k, x: a.x, y: a.y, px: b.x, py: b.y, speed: h.speed, path: h.path, fresh: h.fresh, src: h }); });
      if (now - mouse.at < 160) o.push({ k: 2, x: mouse.x, y: mouse.y, px: mouse.px, py: mouse.py, speed: mouse.speed, path: mouse.path, fresh: mouse.fresh, src: mouse }); else trails[2].length = 0;
      for (const h of o) { const t = trails[h.k]; if (!t.length || t[t.length - 1].x !== h.x || t[t.length - 1].y !== h.y) t.push({ x: h.x, y: h.y, t: now }); while (t.length && now - t[0].t > 190) t.shift(); }
      return o;
    }
    // turn this frame's hands into swipes
    const needSpeed = () => TUNE.cut * G.ease;
    function swipes(hs, now) { const U = G.L.zone.hw / 1.7; for (const h of hs) { if (h.src.jump || h.src.out) SW.reset(h.k); h.sw = h.fresh && !h.src.out ? SW.feed(h.k, { x: h.x, y: h.y, u: h.k < 2 ? h.src.u : h.x / U, v: h.k < 2 ? h.src.v : h.y / U }, now, needSpeed()) : null; } }
    const eat = (h) => { h.src.fresh = false; h.src.path = 0; };
    const word = (x, y, text, c = "#fff", size = 30, l = 0.9) => words.push({ x: clamp(x, size * 1.6, G.W - size * 1.6), y, text, c, size, l, t: 0 });

    // ---------- flow ----------
    G.start = (o) => {
      seq++; pend.length = 0; Object.assign(G, { orders: o.orders, touch: !!o.touch, bowlNo: 0, bowls: [[], [], []], stat: { cut: 0, shoo: 0, multi: 0 } });
      fruits = []; halves = []; flying = []; drops = []; words = []; splash = []; pup = null; melon = null; turn = null; serve = null; G.ease = 1; slow = 1; unseen = 0; firstTurn = true;
      cust = { kind: BOWLS[0].who }; setNeeds(); getReady();
    };
    let firstTurn = true;
    const plan = () => BOWLS[G.bowlNo];
    function setNeeds() { const p = plan(); G.need = G.orders ? { ...p.order } : { any: total(p.order) }; G.goal = total(G.need); G.part = {}; }
    // a few seconds to step back from the phone, only once at the very start
    function getReady() { G.phase = "ready"; ready = { t: 0, len: G.touch ? 2.2 : 5, tick: 9 }; S.sfx.bell(); S.say("开门啦！"); env.onBowl && env.onBowl(); }
    G.skipReady = () => { if (G.phase === "ready" && ready.t > 0.4) ready.t = ready.len; };
    function speakOrder() { if (!G.orders) return; const s = Object.entries(G.need).filter(([, n]) => n > 0).map(([k, n]) => (CN[n] || n) + F[k].mw + F[k].name); if (s.length) S.say(CUST[plan().who].name + "要，" + s.join("，"), true); orderT = 0; }
    function beginTurn() {
      G.phase = "turn"; unseen = 0; env.onBowl && env.onBowl();
      turn = { t: 0, wait: 0.5, side: Math.random() < 0.5 ? -1 : 1, cuts: 0, per: {}, thief: 3, done: 0, idle: 0, hard: 0, sinceHard: 0 };
      if (firstTurn) { firstTurn = false; det.reset(); fruits.push(Object.assign(makeFruit(G.orders ? "strawberry" : pick(KINDS)), { still: 1, x: G.L.zone.cx + G.L.zone.hw * 0.42, y: G.L.zone.sy - (G.L.zone.sy - G.L.zone.top) * 0.2, vx: 0, vy: 0, bounce: 9 })); S.say("挥挥手，切开它", true); }
      speakOrder();
    }

    // ---------- fruit ----------
    function makeFruit(kind) { const r = clamp(G.L.zone.hw * TUNE.r, TUNE.rMin, TUNE.rMax) * (HARD[kind] ? 1.28 : 1); return { kind, r, hard: HARD[kind] || 0, hits: HARD[kind] ? G.part[kind] || [] : null, wob: 0, x: 0, y: 0, vx: 0, vy: 0, rot: rand(-0.4, 0.4), vr: HARD[kind] ? 0 : rand(-0.7, 0.7), t: 0, bounce: 1 }; }
    // fruit comes from below, from either side, down from the awning on a little parachute, or pops up in mid-air
    const WAYS = ["up", "side", "top", "side", "pop"]; let bag = [], wayWas = "";
    function nextWay() { if (!bag.length) { bag = WAYS.slice().sort(() => Math.random() - 0.5); if (bag[0] === wayWas) bag.push(bag.shift()); } return (wayWas = bag.shift()); }
    const handNear = (x, y, d) => G.at.some((h) => Math.hypot(h.x - x, h.y - y) < d);
    // a spot that isn't on top of a resting hand
    function freeSpot(r, nx, ny) { let p; for (let i = 0; i < 8; i++) { p = toScreen({ x: i ? rand(-0.72, 0.72) : nx, y: i ? rand(-0.6, 0.1) : ny }); p.x = clamp(p.x, r + 6, G.W - r - 6); p.y = clamp(p.y, G.L.zone.top + r * 0.9, G.L.zone.bot - r * 1.4); if (!handNear(p.x, p.y, r * 1.7) && !fruits.some((f) => Math.hypot(f.x - p.x, f.y - p.y) < f.r + r)) break; } return p; }
    const topY = (r) => (G.L.wide ? -r : G.L.card.y + G.L.card.h * 0.5);
    function launch(kind, nx, ny) {
      const f = makeFruit(kind), z = G.L.zone, r = f.r, way = nextWay(), p = freeSpot(r, nx, ny), below = G.L.counterY + r * 1.3, dir = nx < 0 ? 1 : -1; f.way = way;
      f.g = 2 * (below - p.y) / (TUNE.up * TUNE.up);
      if (f.hard) { // tough ones glide in and stop at their spot
        f.rot = 0; f.bounce = 0; f.y0 = p.y; f.x0 = p.x; f.from = way === "up" ? { x: p.x, y: below } : way === "side" ? { x: dir > 0 ? -r * 1.2 : G.W + r * 1.2, y: p.y } : way === "top" ? { x: p.x, y: topY(r) } : { x: p.x, y: p.y }; f.x = f.from.x; f.y = f.from.y; f.chute = way === "top";
        turn.sinceHard = 0; if (!turn.hard++ && G.bowlNo === 0) S.say("硬硬的水果，要多切几刀！", true);
      } else {
        turn.sinceHard++;
        if (way === "up") { let ax = p.x; for (let i = 0; i < 6 && G.at.some((h) => h.y > z.sy && Math.abs(h.x - ax) < r * 1.4); i++) ax = rand(r + 6, G.W - r - 6); f.x = clamp(ax + rand(-0.2, 0.2) * z.hw, r, G.W - r); f.y = below; f.vy = -f.g * TUNE.up; f.vx = (ax - f.x) / TUNE.up; }
        else if (way === "side") { f.x = dir > 0 ? -r : G.W + r; f.y = f.y0 = p.y; f.vx = dir * (G.W + r * 2) / TUNE.cross; f.vr = dir * 0.9; }
        else if (way === "top") { f.x = f.x0 = p.x; f.y = topY(r); f.vy = (G.L.counterY - f.y) / TUNE.fall; f.rot = 0; f.vr = 0; f.chute = true; }
        else { f.x = p.x; f.y = f.y0 = p.y; f.rot = 0; f.vr = 0; }
      }
      if (way === "pop") { S.sfx.plop(); juice(f.x, f.y, "#fff", 10, 200); }
      fruits.push(f); return f;
    }
    const isNeeded = (k) => (G.need.any > 0) || G.need[k] > 0;
    function choose() {
      const rest = turn.sinceHard < 2; // never two tough ones in a row
      if (!G.orders) return !rest && Math.random() < 0.3 ? pick(HARD_KINDS) : pick(KINDS);
      const air = {}; fruits.forEach((f) => (air[f.kind] = (air[f.kind] || 0) + 1)); let open = Object.keys(G.need).filter((k) => G.need[k] > (air[k] || 0)); if (rest && open.some((k) => !HARD[k])) open = open.filter((k) => !HARD[k]); const some = fruits.some((f) => isNeeded(f.kind));
      if (open.length && (!some || Math.random() < TUNE.need)) return pick(open); const p = plan(), pool = [...Object.keys(p.order), ...p.more].filter((k) => !isNeeded(k) && !HARD[k]); return pool.length ? pick(pool) : pick(open.length ? open : KINDS);
    }
    function spawn(dt) {
      turn.wait -= dt; if (turn.wait > 0 || turn.done || fruits.some((f) => f.still || f.hard)) return;
      if (pup && pup.mode === "steal") return; if (turn.cuts >= turn.thief) { if (!fruits.length && !flying.length) { turn.thief = 99; startThief(); } return; } // clear the air before the puppy shows up
      if (fruits.length >= TUNE.max) return;
      turn.side *= -1; const k = choose(); if (HARD[k] && fruits.length) return; HARD[k] ? launch(k, turn.side * rand(0.1, 0.4), rand(-0.35, -0.1)) : launch(k, turn.side * rand(0.12, 0.72), rand(-0.6, 0.15)); turn.wait = TUNE.gap + (fruits.length > 1 ? 0.9 : 0.35);
    }
    function juice(x, y, c, n, sp, ang) { for (let i = 0; i < n; i++) { const a = ang == null ? Math.random() * TAU : ang + rand(-1, 1) + (Math.random() < 0.5 ? Math.PI : 0), v = rand(0.25, 1) * sp; drops.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - sp * 0.25, c, s: rand(3, 7), t: 0, l: rand(0.4, 0.85) }); } if (drops.length > 260) drops.splice(0, drops.length - 260); }
    function cut(f, ang) {
      const D = F[f.kind]; G.ease = Math.min(1, G.ease + 0.03); f.askT = 0; turn.idle = 0;
      if (f.hard) {
        f.hits.push({ a: ang - f.rot, o: rand(-0.3, 0.3) }); f.hang = 0; f.wob = 0.35; const n = f.hits.length; S.sfx.crack(); juice(f.x, f.y, D.juice, 16, 300, ang);
        if (n < f.hard) { G.part[f.kind] = f.hits; word(f.x, f.y - f.r * 0.5, CN[n] + "刀！", "#fff", 46, 0.9); S.say(CN[n] + "刀！"); return false; }
        delete G.part[f.kind]; words = words.filter((w) => !w.text.endsWith("刀！")); juice(f.x, f.y, D.juice, 40, 520); shake = 0.2;
      }
      f.cut = true; S.sfx.slice(); juice(f.x, f.y, D.juice, 22, 330, ang);
      const good = isNeeded(f.kind);
      for (const s of [-1, 1]) halves.push({ kind: f.kind, r: f.r, x: f.x, y: f.y, ang, rot: f.rot, s, t: 0, nx: -Math.sin(ang) * s, ny: Math.cos(ang) * s, good, first: s < 0 });
      if (!good) { if (!pup) pup = { mode: "catch", t: 0, x: puppyX(), line: 0 }; else if (pup.mode === "catch") pup.t = Math.min(pup.t, 0.3); return true; }
      const key = G.need.any != null ? "any" : f.kind; G.need[key]--; turn.cuts++; turn.per[key] = (turn.per[key] || 0) + 1; G.stat.cut++;
      { const n = turn.per[key]; S.sfx.count(n); word(f.x, f.y - f.r * 0.6, String(n), "#fff", 74, 1.1); S.say((CNT[n] || n) + (G.need[key] <= 0 && G.orders ? "！" + D.name + "够啦" : "")); }
      if (total(G.need) <= 0) finishTurn(); return true;
    }
    function finishTurn() { if (turn.done) return; turn.done = 0.001; S.sfx.yay(); env.toast("真棒！"); S.say("真棒！", true); for (const f of fruits) f.leave = true; }
    // almost: the fruit wobbles, hops up for another try and shows a scratch, and the bar gets a little lower
    function nearMiss(f, ang) {
      if (G.T - (f.missT || -9) < 0.5) return; f.missT = G.T; f.wob = 0.5; f.scratch = { a: ang - f.rot, t: 0.9 }; S.sfx.miss();
      if (!f.hard && !f.still) { if (f.way === "up") f.vy = Math.min(f.vy, -G.H * 0.2); else f.lag = 0.9; } // a little more time for another try
      f.askT = G.T + 0.8; // say it (and get gentler) only if no real cut follows right away
    }
    let hintT = -9, hintV = -99; function hint(x, y) { if (G.T - hintT > 2.2) { hintT = G.T; word(x, y, "再挥大一点！", "#fff3b0", 30, 1.1); } if (G.T - hintV > 12) { hintV = G.T; S.say("差一点点，挥大一点！"); } }
    function checkCuts(hs, now) {
      for (const h of hs) { const s = h.sw; if (!s) continue; let hit = 0;
        if (s.ended) for (const [f, rec] of s.ended) if (f.kind && !rec.done && !f.cut && !f.gone && !f.leave && rec.max > f.r * 0.15 && s.len > 0.27) nearMiss(f, rec.a);
        for (const f of fruits) { if (f.cut || f.leave || f.x < 0 || f.x > G.W) continue; // still coming in from the side
          if (!s.on) { if (Math.hypot(h.x - f.x, h.y - f.y) < f.r * 0.9 && G.T - (f.touchT || -9) > 0.8) { f.touchT = G.T; f.wob = Math.max(f.wob, 0.25); } continue; } // just touching: it only jiggles
          const rec = SW.pass(s, f, f.x, f.y, f.r + 4); if (!rec || rec.done || s.len < Math.max(0.3, TUNE.far * G.ease) || rec.max < f.r * TUNE.thru * G.ease) continue; rec.done = true; if (cut(f, rec.a)) hit++; }
        if (hit) { h.src.streak = (now - (h.src.lastHit || 0) < 380 ? h.src.streak || 0 : 0) + hit; h.src.lastHit = now; if (h.src.streak === 2) { G.stat.multi++; S.sfx.multi(); word(h.x, h.y - 40, "一刀两个！", "#ffe27a", 30); } } }
    }
    function moveFruits(dt) {
      const cy = G.L.counterY; for (const f of fruits) {
        f.t += dt; if (f.wob > 0) f.wob -= dt; if (f.scratch && (f.scratch.t -= dt) <= 0) f.scratch = null; if (f.askT && G.T > f.askT && !f.leave) { f.askT = 0; G.ease = Math.max(TUNE.soft, G.ease - 0.08); hint(f.x, f.y - f.r); }
        if (f.still) { f.y += Math.sin(f.t * 3) * 12 * dt; if (f.leave || f.t > 12) { f.still = 0; f.way = "up"; f.g = G.H * 0.5; } continue; }
        if (f.hard) { // in it comes, then it hangs there until it is open
          if (!isNeeded(f.kind)) f.leave = true;
          if (f.way !== "gone") { const u = clamp(f.t / 1.5, 0, 1), e = u * u * (3 - 2 * u); f.x = f.from.x + (f.x0 - f.from.x) * e; f.y = f.from.y + (f.y0 - f.from.y) * e + Math.sin(f.t * 2) * 9 * u; f.rot = Math.sin(f.t * 1.6) * 0.06; if (u >= 1) { f.hover = 1; f.hang = (f.hang || 0) + dt; } if (f.leave || f.hang > HANG) { f.way = "gone"; f.hover = 0; f.chute = false; f.vx = f.vy = 0; } else continue; }
        } else if (f.way === "side" && !f.leave) { // drifts across, turns back once near the far side
          const q = f.lag > 0 ? 0.25 : 1; f.lag -= dt; f.x += f.vx * q * dt; f.y = f.y0 + Math.sin(f.t * 1.7) * 16; f.rot += f.vr * q * dt; const far = f.vx > 0 ? f.x > G.W - f.r * 0.9 : f.x < f.r * 0.9;
          if (far && f.t > 1.5 && f.bounce > 0) { f.bounce--; f.vx *= -1; f.vr *= -1; f.squash = 0.25; S.sfx.boing(); } if (f.x < -f.r * 1.2 || f.x > G.W + f.r * 1.2) { if (f.t > 1.5) f.gone = true; } if (f.squash > 0) f.squash -= dt; continue;
        } else if (f.way === "top" && !f.leave) { const q = f.lag > 0 ? 0.2 : 1; f.lag -= dt; f.y += f.vy * q * dt; f.x = clamp(f.x0 + Math.sin(f.t * 1.5) * f.r * 0.45, f.r, G.W - f.r); f.rot = Math.cos(f.t * 1.5) * 0.12; if (f.y > cy - f.r * 0.8) { f.way = "up"; f.chute = false; } else continue; }
        else if (f.way === "pop" && !f.leave) { f.lag -= dt; f.y = f.y0 + Math.sin(f.t * 2.2) * 10; f.rot = Math.sin(f.t * 1.8) * 0.1; if (f.t > TUNE.stay && !(f.lag > 0)) { f.way = "up"; f.vy = 0; } else continue; }
        else if (f.leave && f.way !== "up" && f.way !== "gone") { f.way = "gone"; f.chute = false; f.vy = Math.min(0, f.vy); }
        f.vy += f.g * dt; f.x += f.vx * dt; f.y += f.vy * dt; f.rot += f.vr * dt; if (f.x < f.r || f.x > G.W - f.r) { f.vx *= -0.8; f.x = clamp(f.x, f.r, G.W - f.r); }
        if (f.vy > 0 && f.y > cy - f.r * 0.7 && f.bounce > 0 && !f.leave) { f.bounce--; const h = (cy - G.L.zone.top) * 0.62; f.y = cy - f.r * 0.7; f.vy = -Math.sqrt(2 * f.g * h); f.vx = (G.L.zone.cx + (f.x < G.L.zone.cx ? -1 : 1) * G.L.zone.hw * 0.45 - f.x) * 0.3; f.squash = 0.25; S.sfx.boing(); } // second chance
        if (f.squash > 0) f.squash -= dt; if (f.vy > 0 && f.y > cy + f.r * 1.6) f.gone = true;
      }
      fruits = fruits.filter((f) => !f.cut && !f.gone);
      for (const h of halves) { h.t += dt; const k = Math.min(1, h.t / 0.34); h.x += h.nx * 260 * (1 - k) * dt; h.y += (h.ny * 260 * (1 - k) - 30) * dt; if (h.t > 0.36) { h.dead = true; flying.push({ kind: h.kind, x0: h.x, y0: h.y, r: h.r, t: 0, good: h.good, w: h.first ? 0 : 0.08, bowl: G.bowlNo, quiet: !h.first }); } }
      halves = halves.filter((h) => !h.dead);
      for (const p of flying) { p.t += dt; if (p.t - p.w > 0.55 && !p.dead) { p.dead = true; if (p.good) { G.bowls[p.bowl].push(p.kind); pop = 1; S.sfx.plop(); } else if (!p.quiet && pup) { S.sfx.munch(); pup.chew = 0.7; if (!pup.said) { pup.said = 1; env.toast(pick(PUP_LINES.wrong)); } } } }
      flying = flying.filter((p) => !p.dead); pop = Math.max(0, pop - dt * 4);
    }

    // ---------- 小狗克里 ----------
    const puppyX = () => (G.L.wide ? G.L.bowl.x + G.L.bowl.w * 0.95 : G.W - pupS() * 1.35), pupS = () => clamp(Math.min(G.W * 0.13, G.H * 0.085), 40, 82);
    function startThief() { const n = G.stat.shoo + (G.fed || 0); pup = { mode: "steal", t: 0, x: puppyX(), m: 0, look: DISGUISE[G.bowlNo % 3] }; S.sfx.sneak(); env.toast(PUP_LINES.peek[G.bowlNo % 3], 2600); S.say("小狗来偷吃啦！挥挥手，赶走他！"); }
    function movePup(dt, hs) {
      if (!pup) return; pup.t += dt; if (pup.chew > 0) pup.chew -= dt;
      if (pup.mode === "steal") { if (pup.t > 0.7) for (const h of hs) if (h.sw && h.sw.on) { pup.m += h.path / 2.6; pup.wob = 0.3; if (Math.random() < 0.3) juice(h.x, h.y, "#fff", 2, 160); }
        if (pup.wob > 0) pup.wob -= dt; if (pup.m >= 1) { pup.mode = "flee"; pup.t = 0; G.stat.shoo++; S.sfx.bark(); S.say("汪汪！小狗跑掉啦！"); env.toast(PUP_LINES.flee[G.bowlNo % 3]); } else if (pup.t > 9) { pup.mode = "eat"; pup.t = 0; pup.chew = 1.4; G.fed = 1; S.sfx.munch(); env.toast(pick(PUP_LINES.eat)); } }
      else if ((pup.mode === "flee" && pup.t > 1.3) || (pup.mode === "eat" && pup.t > 2.2) || (pup.mode === "catch" && pup.t > 1.7)) { pup = null; if (turn) turn.wait = 0.5; }
    }

    // ---------- 大西瓜 ----------
    function beginMelon() { const z = G.L.zone, r = Math.min(z.hw * 0.72, (z.bot - z.top) * 0.42); G.phase = "melon"; unseen = 0; env.onBowl && env.onBowl(); melon = { step: "chop", x: z.cx, y: -r, ty: (z.top + z.bot) / 2 + r * 0.1, r, hits: [], need: 6, cd: 0, t: 0, vy: 0, hurt: 0 }; S.sfx.bell(); S.say("大西瓜来啦！用力切！"); }
    function melonSwipe(hs, thru, min) {
      const m = melon; for (const h of hs) { const s = h.sw; if (!s) continue; if (s.ended) { const rec = s.ended.get(m); if (rec && !rec.done && rec.max > m.r * 0.12 && s.len > 0.27) { m.hurt = 0.15; S.sfx.miss(); G.ease = Math.max(TUNE.soft, G.ease - 0.08); hint(m.x, m.y - m.r * 0.7); } }
        if (!s.on) continue; const rec = SW.pass(s, m, m.x, m.y, m.r * 1.02); if (rec && !rec.done && s.len >= Math.max(0.3, TUNE.far * G.ease) && rec.max >= m.r * thru * G.ease && s.sp >= min) { rec.done = true; return rec; } }
      return null;
    }
    function runMelon(dt, hs) {
      const m = melon; m.t += dt; m.cd -= dt; if (m.hurt > 0) m.hurt -= dt;
      if (m.step === "chop") {
        if (m.y < m.ty || Math.abs(m.vy) > 4) { m.vy += G.H * 1.6 * dt; m.y += m.vy * dt; if (m.y > m.ty) { m.y = m.ty; m.vy *= -0.38; if (!m.landed) { m.landed = 1; S.sfx.crack(); shake = 0.3; } } }
        if (m.landed && m.cd <= 0 && m.hits.length < m.need) { const rec = melonSwipe(hs, TUNE.big, 0); if (rec) chop(rec.a); }
        if (m.hits.length >= m.need) { if (m.cd <= 0) { m.step = "last"; m.t = 0; m.cd = 0.9; S.sfx.bell(); S.say("最后一刀！"); } }
        else if (m.t > 28 && m.cd <= 0) chop(rand(0, 3)); // never stuck here
      } else if (m.step === "last") {
        if (m.cd <= 0) { const rec = melonSwipe(hs, TUNE.bigLast, m.t < 5 ? TUNE.last * G.ease : 0); if (rec) burst(rec.a); }
        if (m.step === "last" && m.t > 20) burst(0.5);
      } else { m.t2 += dt; if (m.t2 > 0.55) slow = 1; if (m.t2 > 4.4) close(); }
    }
    function chop(a) { const m = melon; m.hits.push({ a, o: rand(-0.35, 0.35) }); m.cd = 0.42; m.hurt = 0.25; shake = 0.22; S.sfx.crack(); juice(m.x, m.y, "#ff4d63", 26, 420, a); G.stat.cut++; const n = m.hits.length; word(m.x, m.y - m.r * 0.5, String(n), "#fff", 84, 1); S.say(CN[n] + "刀！"); }
    function burst(a) { const m = melon; m.step = "burst"; m.t2 = 0; m.ang = a; slow = 0.22; shake = 0.7; S.sfx.burst(); G.stat.cut++; S.say("哇！大西瓜切开啦！", true); juice(m.x, m.y, "#ff4d63", 150, 900); for (let i = 0; i < 16; i++) splash.push({ x: rand(0.05, 0.95), y: rand(0.08, 0.7), r: rand(0.05, 0.14), s: rand(0, 99), t: -rand(0, 0.25), seed: Math.random() < 0.6 }); env.toast("切开啦！"); after(1.4, () => { pup = { mode: "wet", t: 0, x: G.W / 2 }; S.sfx.bark(); env.toast("汪……怎么全喷我身上了"); }); }
    function close() { G.phase = "end"; S.sfx.close(); S.say("水果沙拉店，打烊啦！明天再来！"); env.onEnd({ ...G.stat, bowls: G.bowls }); }

    // ---------- update ----------
    G.update = (dt, now) => {
      G.T += dt; G.now = now; if (!G.L) return; const hs = hands(now), touched = now - (mouse.used || -1e9) < 2500, seen = G.touch || touched || det.seen(now); swipes(hs, now); G.at = hs;
      for (const p of pend.splice(0)) { p.t -= G.frozen ? 0 : dt; if (p.seq !== seq) continue; p.t <= 0 ? p.fn() : pend.push(p); }
      for (const w of words) w.t += dt; words = words.filter((w) => w.t < w.l); if (shake > 0) shake -= dt; G.seen = seen;
      const d = dt * slow; for (const p of drops) { p.t += d; p.vy += 900 * d; p.x += p.vx * d; p.y += p.vy * d; } drops = drops.filter((p) => p.t < p.l); for (const s of splash) s.t += d; splash = splash.filter((s) => s.t < 4);
      if (G.phase === "ready") { ready.t += dt; const n = Math.ceil(ready.len - ready.t); if (n < ready.tick && n <= 3 && n > 0) { ready.tick = n; S.sfx.tick(); } if (ready.t >= ready.len) { ready = null; beginTurn(); } }
      else if (G.phase === "turn") {
        unseen = seen ? 0 : unseen + dt; G.frozen = unseen > 0.6; if (!G.frozen) {
          turn.t += dt; turn.idle += dt; orderT += dt; spawn(dt); if (!turn.done) checkCuts(hs, now); moveFruits(dt); movePup(dt, hs);
          if (G.orders && turn.idle > 9 && orderT > 9 && !turn.done && !(pup && pup.mode === "steal")) speakOrder();
          if (!turn.done && turn.t > TUNE.limit && !(pup && pup.mode === "steal")) helpOut(dt); // slow going: the puppy hands over fruit until the bowl is full
          if (turn.done) { turn.done += dt; if (turn.done > 1.5 && !halves.length && !flying.length && !(pup && pup.mode === "steal")) nextStep(); }
        } }
      else if (G.phase === "serve") { serve.t += dt; moveFruits(dt); movePup(dt, hs); if (serve.t > 3.4) { serve = null; G.bowlNo++; if (G.bowlNo < 3) { cust = { kind: plan().who }; setNeeds(); beginTurn(); } else { G.bowlNo = 2; G.stage = 3; G.allDone = true; cust = null; beginMelon(); } } }
      else if (G.phase === "melon") { unseen = seen ? 0 : unseen + dt; G.frozen = unseen > 0.6 && melon.step !== "burst"; if (!G.frozen) { runMelon(dt, hs); if (pup) pup.t += dt; } }
      else G.frozen = false;
      if (G.phase !== "turn" && G.phase !== "melon") G.frozen = false;
      for (const h of hs) { if (h.sw) live[h.k] = h.sw.on ? 1 : 0; eat(h); } env.hud(G, unseen);
    };
    let help = 0; function helpOut(dt) { help += dt; if (help < TUNE.help) return; help = 0; if (!pup) { pup = { mode: "catch", t: 0, x: puppyX() }; } pup.t = 0.2; if (!turn.helped) { turn.helped = 1; env.toast("克里来帮忙，汪！"); } const k = Object.keys(G.need).find((k) => G.need[k] > 0); if (!k) return finishTurn(); G.need[k]--; const kind = k === "any" ? pick(KINDS) : k; for (const w of [0, 0.08]) flying.push({ kind, x0: pup.x, y0: G.L.counterY - 60, r: 34, t: 0, w, good: true, bowl: G.bowlNo }); if (total(G.need) <= 0) finishTurn(); }
    function nextStep() {
      fruits = []; pup = null;
      G.phase = "serve"; serve = { t: 0, who: plan().who }; S.sfx.serve(); S.say(CUST[serve.who].name + "的沙拉做好啦！谢谢你！"); env.toast(CUST[serve.who].name + "的沙拉做好啦");
    }

    // ---------- draw ----------
    G.draw = (g, now, pose) => {
      const { W, H, L } = G, t = G.T; if (!L) return; const stage = G.stage != null && G.allDone ? 3 : G.phase === "idle" ? 0 : G.bowlNo, key = W + "x" + H + ":" + stage + ":" + G.dpr;
      if (key !== bgKey || !bg) { bg = Art.shop(W, H, L, stage, Math.min(G.dpr, 1.5)); bgKey = key; }
      g.save(); if (shake > 0) g.translate(rand(-1, 1) * shake * 22, rand(-1, 1) * shake * 22);
      g.drawImage(bg, 0, 0, W, H);
      const cy = L.counterY, ps = pupS(), k = bg.height / H;
      const front = () => g.drawImage(bg, 0, (cy - 4) * k, bg.width, bg.height - (cy - 4) * k, 0, cy - 4, W, H - cy + 4);
      if (G.phase === "idle") { drawAttract(g, t); g.restore(); return; }
      if (pose && !G.touch && (G.phase === "turn" || G.phase === "melon")) drawChef(g, pose, t);
      if (serve) { const up = ease(serve.t / 0.6) * (1 - ease((serve.t - 2.9) / 0.5)), s = Math.min(W * 0.19, H * 0.12); Art.customer(g, serve.who, W / 2, cy + s * 2.6 - up * s * 4.95, s, { t, body: true, happy: serve.t > 1, mouth: serve.t > 1 ? 0.5 + Math.sin(t * 14) * 0.4 : 0 }); if (serve.t > 1) for (let i = 0; i < 5; i++) heart(g, W / 2 + Math.sin(i * 2.4 + t) * s * 1.8, cy - s * 1.2 - ((serve.t * 60 + i * 40) % 150), s * 0.2, 1 - ((serve.t * 60 + i * 40) % 150) / 150); }
      if (pup) drawPup(g, t, ps); front();
      // bowl on the counter; it flies up to the customer when served
      const B = L.bowl; let bx = B.x, by = B.y, bw = B.w; if (serve) { const m = ease((serve.t - 0.3) / 0.7), out = ease((serve.t - 2.9) / 0.5); bx += (W / 2 - bx) * m; by += (cy + 8 - by) * m + out * H * 0.5; bw *= 1 + 0.12 * Math.sin(Math.min(1, serve.t / 0.9) * Math.PI); if (out < 1) Art.bowl(g, bx, by, bw, G.bowls[G.bowlNo]); }
      else if (G.allDone) { const n = Math.min(W * 0.27, 190); G.bowls.forEach((b, i) => Art.bowl(g, W / 2 + (i - 1) * n * 1.12, B.y, n, b)); } else Art.bowl(g, bx, by, bw, G.bowls[G.bowlNo], pop);
      if (melon) drawMelon(g, t);
      for (const f of fruits) { const sq = f.squash > 0 ? Math.sin(f.squash * 12) * 0.16 : 0, wob = f.wob > 0 ? Math.sin(f.wob * 42) * f.wob * 0.5 : 0; g.save(); g.translate(f.x + wob * f.r * 0.25, f.y); g.scale(1 + sq, 1 - sq); g.rotate(f.rot + wob); if (f.chute) { const a = f.hard ? clamp(1 - (f.t - 1.6) * 2, 0, 1) : 1; if (a > 0) { g.globalAlpha = a; chute(g, f); g.globalAlpha = 1; } } if (f.way === "pop" && f.t < 0.3) { const z = 0.2 + f.t / 0.3 * 0.8 + Math.sin(f.t / 0.3 * Math.PI) * 0.2; g.scale(z, z); } Art.fruit(g, f.kind, 0, 0, f.r * (f.still ? 1 + Math.sin(f.t * 5) * 0.05 : 1), 0); if (f.hard) cracks(g, f.hits, f.r, INNER[f.kind]); if (f.scratch) { g.globalAlpha = Math.min(1, f.scratch.t * 2); g.rotate(f.scratch.a); g.strokeStyle = "#fff"; g.lineWidth = 5; g.lineCap = "round"; g.beginPath(); g.moveTo(-f.r * 0.4, 0); g.quadraticCurveTo(0, -f.r * 0.12, f.r * 0.4, 0); g.stroke(); g.globalAlpha = 1; } g.restore(); if (f.hard && (f.t > 0.8 || f.hits.length)) pips(g, f); if (f.still) drawHint(g, f, t); }
      front2(g, front, fruits); for (const h of halves) Art.half(g, h.kind, h.x, h.y, h.r, h.ang, h.rot, h.s, h.s * h.t * 1.6);
      for (const p of flying) { const u = clamp((p.t - p.w) / 0.55, 0, 1), tx = p.good ? B.x : pup ? pup.x : W, ty = p.good ? B.y - B.w * 0.5 : cy - ps * 1.5, e = u * u * (3 - 2 * u), x = p.x0 + (tx - p.x0) * e, y = p.y0 + (ty - p.y0) * e - Math.sin(u * Math.PI) * H * 0.07; Art.fruit(g, p.kind, x, y, p.r + ((p.good ? B.w * 0.1 : ps * 0.35) - p.r) * e, u * 5, "slice"); }
      for (const p of drops) { g.globalAlpha = 1 - p.t / p.l; g.fillStyle = p.c; g.beginPath(); g.arc(p.x, p.y, p.s, 0, TAU); g.fill(); } g.globalAlpha = 1;
      if (G.phase !== "ready" && G.phase !== "serve") drawHands(g, now); for (const s of splash) if (s.t > 0) drawSplash(g, s);
      if (G.phase === "turn" || G.phase === "ready") drawCard(g, t); if (G.phase === "ready") drawReady(g);
      g.textAlign = "center"; g.textBaseline = "middle"; g.lineJoin = "round"; for (const w of words) { const u = w.t / w.l, z = u < 0.12 ? 0.5 + u * 5 : 1.1 - Math.min(0.1, (u - 0.12)); g.globalAlpha = u < 0.65 ? 1 : (1 - u) / 0.35; g.font = `900 ${Math.round(w.size * z)}px ${w.size > 60 ? NUM : FONT}`; g.lineWidth = w.size * 0.22; g.strokeStyle = INK; g.strokeText(w.text, w.x, w.y - u * 34); g.fillStyle = w.c; g.fillText(w.text, w.x, w.y - u * 34); } g.globalAlpha = 1;
      g.restore();
    };
    // fruit coming up from behind the counter must stay behind it
    function front2(g, front, fs) { const low = fs.filter((f) => f.y + f.r > G.L.counterY - 4); if (!low.length) return; g.save(); g.beginPath(); for (const f of low) g.rect(f.x - f.r * 1.5, G.L.counterY - 4, f.r * 3, f.r * 4); g.clip(); front(); if (!serve && !G.allDone) Art.bowl(g, G.L.bowl.x, G.L.bowl.y, G.L.bowl.w, G.bowls[G.bowlNo], pop); g.restore(); }
    function heart(g, x, y, s, a) { g.globalAlpha = clamp(a, 0, 1); g.fillStyle = "#ff6b81"; g.beginPath(); g.moveTo(x, y + s); g.bezierCurveTo(x - s * 1.6, y - s * 0.1, x - s * 0.8, y - s * 1.2, x, y - s * 0.4); g.bezierCurveTo(x + s * 0.8, y - s * 1.2, x + s * 1.6, y - s * 0.1, x, y + s); g.fill(); g.globalAlpha = 1; }
    function drawPup(g, t, s) {
      let up = 0, o = { t, blush: 1 }, x = pup.x; const cy = G.L.counterY;
      if (pup.mode === "steal") { up = 0.55 * ease(pup.t / 0.5) + 0.45 * ease((pup.t - 1.1) / 0.8); o = { ...o, look: [-0.9, 0.5], mood: pup.wob > 0 ? "wow" : "smug", pawL: 0.4 + Math.sin(t * 6) * 0.25, tilt: pup.wob > 0 ? Math.sin(t * 40) * 0.12 : Math.sin(t * 2) * 0.05, ears: pup.m * 0.8 }; x -= ease((pup.t - 1.6) / 6) * s * 0.7; }
      else if (pup.mode === "flee") { up = 1 - ease((pup.t - 0.35) / 0.8); o = { ...o, mood: "wow", mouth: 0.8, pawL: 1, pawR: 1, ears: 0.9 }; x += pup.t * s * 0.6; g.save(); }
      else if (pup.mode === "wet") { up = ease(pup.t / 0.5); o = { ...o, mood: "sad", ears: 0.2 }; } else { up = ease(pup.t / 0.25) * (1 - ease((pup.t - (pup.mode === "eat" ? 1.8 : 1.3)) / 0.4)); o = { ...o, mood: pup.chew > 0 ? "happy" : "calm", mouth: pup.chew > 0 ? 0.3 + Math.abs(Math.sin(t * 16)) * 0.6 : 0.95, look: [-0.3, -0.6] }; }
      const y = cy + s * 3.3 - up * s * 3.1; g.save(); if (pup.wob > 0) g.translate(rand(-3, 3), 0); Pup.front(g, x, y, s, { ...Pup.KELI, ...o });
      const hy = y - s * 2.35; if (pup.mode === "steal" && pup.look === "stache") { g.fillStyle = "#3a2430"; g.beginPath(); g.moveTo(x, hy + s * 0.34); for (const k of [-1, 1]) { g.moveTo(x, hy + s * 0.33); g.bezierCurveTo(x + k * s * 0.3, hy + s * 0.24, x + k * s * 0.5, hy + s * 0.5, x + k * s * 0.75, hy + s * 0.24); g.bezierCurveTo(x + k * s * 0.6, hy + s * 0.75, x + k * s * 0.2, hy + s * 0.66, x, hy + s * 0.42); } g.fill(); Art.chefHat(g, x, hy - s * 0.72, s * 1.5); } else if (pup.mode === "steal" && pup.look === "bowl") { g.save(); g.translate(x, hy - s * 0.58); g.rotate(Math.sin(t * 3) * 0.06); g.fillStyle = "#6fc7d6"; g.strokeStyle = INK; g.lineWidth = s * 0.06; g.beginPath(); g.moveTo(-s * 0.95, 0); g.bezierCurveTo(-s * 0.9, -s * 1.1, s * 0.9, -s * 1.1, s * 0.95, 0); g.closePath(); g.fill(); g.stroke(); g.fillStyle = "#fffaf0"; for (const k of [-0.5, 0, 0.5]) { g.beginPath(); g.arc(k * s, -s * 0.34, s * 0.12, 0, TAU); g.fill(); } g.restore(); }
      if (pup.mode === "wet") { g.fillStyle = "rgba(255,60,90,.75)"; for (const [a, b, r] of [[-0.5, -0.5, 0.3], [0.45, -0.7, 0.24], [0.75, 0.1, 0.2], [-0.8, 0.4, 0.22], [0.1, 1.1, 0.3]]) { g.beginPath(); g.arc(x + a * s, hy + b * s, r * s, 0, TAU); g.fill(); g.fillRect(x + a * s - r * s * 0.3, hy + b * s, r * s * 0.6, s * (0.4 + (pup.t * 0.2) % 0.5)); } } g.restore(); if (pup.mode === "flee") g.restore();
      if (pup.mode === "steal" && pup.t > 0.7) { const a = Math.sin(t * 9) * 0.5, X = x - s * 0.2, Y = cy - s * 4.3; g.save(); g.translate(X, Y); g.rotate(a); mitt(g, 0, 0, s * 0.5, "#fff", 1); g.restore(); g.lineWidth = 5; g.lineCap = "round"; g.strokeStyle = "#fff"; for (const k of [-1, 1]) { g.beginPath(); g.arc(X, Y + s * 0.5, s * 1.15, -1.57 + k * 0.62 - 0.16, -1.57 + k * 0.62 + 0.16); g.stroke(); }
        g.fillStyle = "rgba(69,40,58,.35)"; g.beginPath(); g.roundRect(x - s, cy - s * 3.5, s * 2, 12, 6); g.fill(); g.fillStyle = "#ffd334"; g.beginPath(); g.roundRect(x - s, cy - s * 3.5, Math.max(12, s * 2 * clamp(pup.m, 0, 1)), 12, 6); g.fill(); }
    }
    function mitt(g, x, y, r, c, k) { g.save(); g.translate(x, y); g.scale(k, 1); g.fillStyle = c; g.strokeStyle = INK; g.lineWidth = r * 0.16; g.lineJoin = "round"; g.beginPath(); g.moveTo(-r * 0.5, r * 0.9); g.lineTo(-r * 0.62, -r * 0.2); g.bezierCurveTo(-r * 0.7, -r * 1.25, r * 0.62, -r * 1.25, r * 0.6, -r * 0.1); g.bezierCurveTo(r * 1.2, -r * 0.55, r * 1.35, r * 0.15, r * 0.6, r * 0.5); g.lineTo(r * 0.5, r * 0.9); g.closePath(); g.fill(); g.stroke(); g.restore(); }
    const COL = "#ffd334", live = [0, 0, 0]; // the trail turns white only while a swipe is strong enough to cut
    function drawHands(g, now) {
      trails.forEach((tr, k) => { if (!tr.length) { live[k] = 0; return; } const c = COL; g.lineCap = "round"; for (let i = 1; i < tr.length; i++) { const u = i / tr.length, a = tr[i - 1], b = tr[i]; if (Math.hypot(a.x - b.x, a.y - b.y) > G.L.zone.hw * 1.6) continue; g.globalAlpha = 0.5 * u; g.strokeStyle = c; g.lineWidth = 30 * u; g.beginPath(); g.moveTo(a.x, a.y); g.lineTo(b.x, b.y); g.stroke(); if (live[k]) { g.globalAlpha = 0.95 * u; g.strokeStyle = "#fff"; g.lineWidth = 13 * u; g.stroke(); } } g.globalAlpha = 1; const p = tr[tr.length - 1]; if (k < 2) mitt(g, p.x, p.y, 27, c, k ? -1 : 1); });
    }
    // the player as a little chef behind the counter, arms follow the real ones
    function limb(g, pts, w, c) { for (const [lw, col] of [[w + 7, INK], [w, c]]) { g.lineWidth = lw; g.strokeStyle = col; g.beginPath(); pts.forEach((p, i) => (i ? g.lineTo(p.x, p.y) : g.moveTo(p.x, p.y))); g.stroke(); } }
    function drawChef(g, P, t) {
      const at = (n) => toScreen(n), u = Math.min(G.L.zone.hw * 0.42, G.H * 0.115), a = at(P.ls), b = at(P.rs), mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2, w = clamp(Math.abs(a.x - b.x) / 2, u * 0.5, u * 0.9), r = u * 0.56, hx = mx + clamp(at(P.nose).x - mx, -u * 0.5, u * 0.5), hy = my - r * 1.15, sg = Math.sign(a.x - b.x) || -1, cy = G.L.counterY + 6, shirt = "#fffaf0";
      g.save(); g.lineCap = g.lineJoin = "round"; g.lineWidth = 3.5; g.strokeStyle = INK;
      const bw = w * 1.02, bot = w * 0.98, waist = my + u * 0.95;
      g.fillStyle = shirt; g.beginPath(); g.moveTo(mx - bot, cy); g.bezierCurveTo(mx - bot * 1.08, my + u * 0.9, mx - bw * 0.86, my + u * 0.5, mx - bw, my + u * 0.18); g.quadraticCurveTo(mx - bw * 0.9, my - u * 0.16, mx - w * 0.34, my - u * 0.2); g.lineTo(mx + w * 0.34, my - u * 0.2); g.quadraticCurveTo(mx + bw * 0.9, my - u * 0.16, mx + bw, my + u * 0.18); g.bezierCurveTo(mx + bw * 0.86, my + u * 0.5, mx + bot * 1.08, my + u * 0.9, mx + bot, cy); g.closePath(); g.fill(); g.stroke();
      if (waist < cy) { g.fillStyle = COL; g.beginPath(); g.moveTo(mx - bot * 0.98, waist); g.quadraticCurveTo(mx, waist + u * 0.14, mx + bot * 0.98, waist); g.lineTo(mx + bot, cy); g.lineTo(mx - bot, cy); g.closePath(); g.fill(); g.stroke(); }
      g.fillStyle = INK; for (const k of [-1, 1]) for (const v of [0.36, 0.62]) { g.beginPath(); g.arc(mx + k * w * 0.2, my + u * v, u * 0.04, 0, TAU); g.fill(); }
      g.fillStyle = COL; g.beginPath(); g.moveTo(mx, my + u * 0.02); g.lineTo(mx - u * 0.26, my + u * 0.24); g.lineTo(mx - u * 0.08, my + u * 0.26); g.lineTo(mx, my + u * 0.12); g.lineTo(mx + u * 0.08, my + u * 0.26); g.lineTo(mx + u * 0.26, my + u * 0.24); g.closePath(); g.fill(); g.stroke(); g.beginPath(); g.ellipse(mx, my - u * 0.06, u * 0.36, u * 0.13, 0, 0, TAU); g.fill(); g.stroke();
      [[P.le, 0, sg], [P.re, 1, -sg]].forEach(([e, k, d]) => { const h = det.hands[k], s = { x: mx + d * w * 0.86, y: my + u * 0.06 }; if (!h || G.now - h.at > 500) { limb(g, [s, { x: s.x + d * u * 0.12, y: my + u }], u * 0.27, shirt); return; } const q = at(h), m = e ? at(e) : { x: (s.x + q.x) / 2, y: (s.y + q.y) / 2 + u * 0.12 }; limb(g, [s, m, q], u * 0.27, shirt); });
      g.lineWidth = 3.5; g.strokeStyle = INK; g.fillStyle = "#ffdcbf"; g.beginPath(); g.ellipse(hx, hy, r, r * 0.94, 0, 0, TAU); g.fill(); g.stroke(); g.fillStyle = "rgba(240,90,100,.4)"; for (const k of [-1, 1]) { g.beginPath(); g.ellipse(hx + k * r * 0.58, hy + r * 0.34, r * 0.17, r * 0.11, 0, 0, TAU); g.fill(); }
      g.fillStyle = INK; for (const k of [-1, 1]) { g.beginPath(); g.ellipse(hx + k * r * 0.34, hy + r * 0.06, r * 0.08, (t % 3.1) < 0.12 ? r * 0.02 : r * 0.12, 0, 0, TAU); g.fill(); } g.fillStyle = "#8c2f3c"; g.beginPath(); g.moveTo(hx - r * 0.2, hy + r * 0.4); g.quadraticCurveTo(hx, hy + r * 0.78, hx + r * 0.2, hy + r * 0.4); g.closePath(); g.fill();
      Art.chefHat(g, hx, hy - r * 0.42, r * 2.15); g.restore();
    }
    function drawHint(g, f, t) { const u = (t % 1.5) / 1.5, x = f.x + f.r * (1.5 - 3 * ease(u)), y = f.y + f.r * (-0.9 + 1.8 * ease(u)); g.save(); g.globalAlpha = u > 0.8 ? (1 - u) * 5 : 0.95; g.strokeStyle = "#fff"; g.lineWidth = 8; g.lineCap = "round"; g.beginPath(); g.moveTo(f.x + f.r * 1.5, f.y - f.r * 0.9); g.lineTo(x, y); g.stroke(); mitt(g, x, y, 28, "#fff", -1); g.restore(); }
    function drawMelon(g, t) {
      const m = melon; g.save(); const jx = m.hurt > 0 ? rand(-8, 8) : 0; g.translate(m.x + jx, m.y);
      if (m.step === "burst") { const u = ease(m.t2 / 1.6), d = m.r * 1.15 * u; for (const s of [-1, 1]) Art.half(g, "melon", -Math.sin(m.ang) * s * d, Math.cos(m.ang) * s * d + m.r * 0.5 * Math.max(0, m.t2 - 1.8), m.r, m.ang, 0, s, s * u * 0.5); g.restore(); return; }
      if (m.step === "last") { g.save(); g.rotate(-0.6); g.setLineDash([18, 16]); g.lineDashOffset = -t * 60; g.lineWidth = 9; g.lineCap = "round"; g.strokeStyle = "#fff"; g.beginPath(); g.moveTo(-m.r * 1.35, 0); g.lineTo(m.r * 1.35, 0); g.stroke(); g.restore(); }
      const p = 1 + Math.sin(t * 4) * 0.012; g.scale(p, p); Art.fruit(g, "melon", 0, 0, m.r, 0); cracks(g, m.hits, m.r, INNER.melon);
      if (m.step === "last") { g.save(); g.rotate(-0.6); g.setLineDash([18, 16]); g.lineDashOffset = -t * 60; g.lineWidth = 7; g.lineCap = "round"; g.strokeStyle = "rgba(255,255,255,.95)"; g.beginPath(); g.moveTo(-m.r * 1.35, 0); g.lineTo(m.r * 1.35, 0); g.stroke(); g.restore(); } g.restore();
      const last = m.step === "last", txt = last ? "一刀切开！" : `再切 ${Math.max(0, m.need - m.hits.length)} 刀`; if (G.phase === "melon" && m.y > 0) label(g, txt, G.W / 2, G.L.card.y + 34, 38);
    }
    const INNER = { melon: "#ff4d63", pineapple: "#fff3ae", coconut: "#ffffff" };
    function cracks(g, hits, r, col) { for (const h of hits) { g.save(); g.rotate(h.a); const y = h.o * r, w = Math.sqrt(1 - h.o * h.o) * r * 0.86; g.fillStyle = INK; crack(g, w, r * 0.095, y); g.fillStyle = col; crack(g, w * 0.92, r * 0.05, y); g.restore(); } }
    function chute(g, f) { const r = f.r, y = -r * 2.15, w = r * 1.25; g.lineWidth = 2.5; g.strokeStyle = INK; g.beginPath(); for (const k of [-1, -0.35, 0.35, 1]) { g.moveTo(k * w, y); g.lineTo(k * r * 0.35, -r * 0.8); } g.stroke(); const C = ["#ef5a4c", "#fffaf0", "#ffd334", "#fffaf0", "#ef5a4c"]; g.lineWidth = 3; g.save(); g.beginPath(); g.moveTo(-w, y); g.bezierCurveTo(-w, y - r * 1.25, w, y - r * 1.25, w, y); for (let i = 0; i < 4; i++) g.quadraticCurveTo(w - (i + 0.5) * w / 2, y - r * 0.2, w - (i + 1) * w / 2, y); g.closePath(); g.save(); g.clip(); C.forEach((c, i) => { g.fillStyle = c; g.fillRect(-w + i * w * 0.4, y - r * 1.3, w * 0.4 + 1, r * 1.4); }); g.restore(); g.stroke(); g.restore(); }
    // one dot per cut, filled as they land: readable without reading
    function pips(g, f) { const n = f.hard, s = 11, gap = 32, y = f.y + f.r * 1.12 + 18, w = gap * (n - 1) + 44; g.fillStyle = "rgba(255,250,240,.95)"; g.strokeStyle = INK; g.lineWidth = 3; g.beginPath(); g.roundRect(f.x - w / 2, y - 19, w, 38, 19); g.fill(); g.stroke(); for (let i = 0; i < n; i++) { g.beginPath(); g.arc(f.x + (i - (n - 1) / 2) * gap, y, s, 0, TAU); g.fillStyle = i < f.hits.length ? "#ef5a4c" : "#f1e2cd"; g.fill(); g.stroke(); } }
    function crack(g, w, h, y) { g.beginPath(); g.moveTo(-w, y); g.lineTo(-w * 0.4, y - h); g.lineTo(-w * 0.1, y - h * 0.4); g.lineTo(w * 0.4, y - h * 1.1); g.lineTo(w, y); g.lineTo(w * 0.3, y + h * 0.9); g.lineTo(0, y + h * 0.4); g.lineTo(-w * 0.45, y + h); g.closePath(); g.fill(); }
    function label(g, txt, x, y, size) { g.save(); g.font = `${size}px ${FONT}`; g.textAlign = "center"; g.textBaseline = "middle"; g.lineJoin = "round"; g.lineWidth = size * 0.28; g.strokeStyle = INK; g.strokeText(txt, x, y); g.fillStyle = "#fff"; g.fillText(txt, x, y); g.restore(); }
    function drawSplash(g, s) { const x = s.x * G.W, y = s.y * G.H + Math.max(0, s.t - 0.6) * 26, r = s.r * Math.min(G.W, G.H) * Math.min(1, s.t * 9); g.globalAlpha = s.t > 2.6 ? Math.max(0, (4 - s.t) / 1.4) * 0.9 : 0.9; g.fillStyle = "#ff4d63"; g.beginPath(); g.arc(x, y, r * 0.66, 0, TAU); for (let i = 0; i < 7; i++) { const a = s.s + i * 0.9, d = r * (0.6 + 0.22 * Math.sin(s.s * 3 + i * 2.1)), q = r * (0.24 + 0.1 * Math.sin(s.s + i * 1.7)); g.moveTo(x + Math.cos(a) * d + q, y + Math.sin(a) * d); g.arc(x + Math.cos(a) * d, y + Math.sin(a) * d, q, 0, TAU); if (i % 3 === 0) { const e = r * 1.25; g.moveTo(x + Math.cos(a) * e + q * 0.4, y + Math.sin(a) * e); g.arc(x + Math.cos(a) * e, y + Math.sin(a) * e, q * 0.4, 0, TAU); } } g.fill(); if (s.seed) { g.fillStyle = "#3a1c22"; g.beginPath(); g.ellipse(x, y, r * 0.13, r * 0.22, s.s, 0, TAU); g.fill(); } g.globalAlpha = 1; }
    // the order ticket: pictures and big numbers, readable from across the room
    function drawCard(g, t) {
      const c = G.L.card, need = G.need;
      g.save(); g.fillStyle = "rgba(69,40,58,.25)"; g.beginPath(); g.roundRect(c.x + 3, c.y + 6, c.w, c.h, 20); g.fill(); g.fillStyle = "#fffaf0"; g.beginPath(); g.roundRect(c.x, c.y, c.w, c.h, 20); g.fill(); g.lineWidth = 3.5; g.strokeStyle = INK; g.stroke();
      const s = c.h * 0.27; Art.customer(g, cust ? cust.kind : "bear", c.x + s * 1.65, c.y + c.h * 0.56, s, { t, happy: turn && turn.done > 0 && G.phase === "turn" }); const x0 = c.x + s * 3.25, w = c.w - s * 3.25 - 12; g.textBaseline = "middle";
      if (need.any != null) { const got = G.goal - need.any, u = clamp(got / G.goal, 0, 1), h = c.h * 0.26, y = c.y + c.h * 0.58; g.fillStyle = INK; g.textAlign = "left"; g.font = `${Math.round(c.h * 0.24)}px ${FONT}`; const mine = need.any; g.fillText(mine > 0 ? `还要切 ${mine} 个` : "好啦！", x0, c.y + c.h * 0.3); g.fillStyle = "#f1e2cd"; g.beginPath(); g.roundRect(x0, y, w, h, h / 2); g.fill(); if (u > 0) { g.fillStyle = COL; g.beginPath(); g.roundRect(x0, y, Math.max(h, w * u), h, h / 2); g.fill(); } g.lineWidth = 3; g.strokeStyle = INK; g.beginPath(); g.roundRect(x0, y, w, h, h / 2); g.stroke(); }
      else { const ks = Object.keys(need), n = ks.length, cw = Math.min(w / n, 112), r = Math.min(c.h * 0.24, cw * 0.27), x1 = x0 + (w - cw * n) / 2; ks.forEach((k, i) => { const x = x1 + cw * i + cw * 0.33, y = c.y + c.h * 0.52, left = need[k]; g.globalAlpha = left > 0 ? 1 : 0.35; Art.fruit(g, k, x, y, r); g.globalAlpha = 1; if (left > 0) { g.fillStyle = INK; g.textAlign = "left"; g.font = `900 ${Math.round(Math.min(c.h * 0.42, cw * 0.44))}px ${NUM}`; g.fillText(String(left), x + r * 1.2, y + 2); } else { g.strokeStyle = "#2f9c5a"; g.lineWidth = r * 0.34; g.lineCap = g.lineJoin = "round"; g.beginPath(); g.moveTo(x - r * 0.6, y); g.lineTo(x - r * 0.1, y + r * 0.5); g.lineTo(x + r * 0.75, y - r * 0.6); g.stroke(); } }); }
      g.restore();
    }
    // opening cue: the chef's hat hops in, big words, a short countdown
    function drawReady(g) { const { W, L } = G, z = L.zone, u = clamp(ready.t / 0.7, 0, 1), left = Math.ceil(ready.len - ready.t), mid = (z.top + z.bot) / 2, hx = W + 80 - (W / 2 + 80) * ease(u), hy = mid - 58 - Math.abs(Math.sin(u * Math.PI * 2.5)) * 60 * (1 - u), w = Math.min(W * 0.26, 150);
      g.fillStyle = "rgba(69,40,58,.45)"; g.fillRect(0, z.top - 4, W, z.bot - z.top + 8); Art.chefHat(g, hx, hy, w); label(g, "准备开店", W / 2, mid, Math.min(54, W * 0.13)); if (u >= 1) { const r = 34, y = mid + 72; g.lineWidth = 9; g.strokeStyle = "rgba(255,255,255,.3)"; g.beginPath(); g.arc(W / 2, y, r, 0, TAU); g.stroke(); g.strokeStyle = COL; g.lineCap = "round"; g.beginPath(); g.arc(W / 2, y, r, -1.57, -1.57 + TAU * (1 - ready.t / ready.len)); g.stroke(); g.fillStyle = "#fff"; g.font = `900 34px ${NUM}`; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(String(Math.max(1, left)), W / 2, y + 2); } }
    function drawAttract(g, t) { const { W, H, L } = G, s = Math.min(W * 0.15, H * 0.085), cy = Math.min(L.counterY, H * 0.5); ["orange", "strawberry", "banana", "grape", "apple"].forEach((k, i) => { const u = ((t * 0.22 + i / 5) % 1), x = W * (0.12 + ((i * 2) % 5) * 0.19), y = H * 0.47 - Math.sin(u * Math.PI) * H * 0.2; if (u > 0.04 && u < 0.96) Art.fruit(g, k, x, y, s * 0.55, t * 0.8 + i); }); if (G.perch) { const y = G.perch + s * 0.35, r = s * 0.62; Pup.front(g, W * 0.76, y, r, { ...Pup.KELI, t, blush: 1, look: [Math.sin(t * 0.8) * 0.8, -0.6], mouth: 0.3 + Math.sin(t * 3) * 0.2 }); Art.chefHat(g, W * 0.76, y - r * 3.05, r * 1.6); } }
    G.debug = () => ({ fruits, halves, flying, pup, melon, turn, serve, live });
    return G;
  }
  window.SaladGame = { create, TUNE, BOWLS };
})();

// 抽风模式：没有客人、没有点单。水果像下雨一样掉，手脚脑袋屁股都能切，动得越疯掉得越多；
// 中间三次「木头人」，最后一个水果大爆炸。全程不到两分钟，慢慢动、不动也能走到底，没有输。
(() => {
  "use strict";
  const { INK, FONT, NUM } = Art;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), rand = (a, b) => a + Math.random() * (b - a), pick = (a) => a[Math.floor(Math.random() * a.length)], TAU = Math.PI * 2, ease = (k) => 1 - Math.pow(1 - clamp(k, 0, 1), 3);
  const TUNE = {
    round: 22, rounds: 3, // seconds of fruit rain, how many times (each one ends in a freeze)
    calm: 1, wild: 5, max: 24, // fruit per second when standing around / going crazy, most on screen
    cut: 1, far: 0.28, thru: 0.55, // a cut: speed (shoulder widths per second), distance the limb travels, distance through the fruit (x radius)
    lazy: 0.5, crazy: 6, fill: 8, // limb speed that counts as 0 and as full craziness; seconds of full craziness that fill the bar
    chant: 2.3, grace: 1, hold: 2.5, holdMax: 7, still: 0.75, // freeze: words, time to stop, how long to hold, when it ends anyway, how much wobble is fine
  };
  const KINDS = ["strawberry", "banana", "orange", "apple", "kiwi", "grape", "peach", "strawberry", "orange", "banana", "melon", "pineapple", "coconut"];
  const JUICE = (k) => Art.F[k].juice;

  function create(env) {
    const G = { wild: true, phase: "idle", W: 0, H: 0, L: null, T: 0, top: 0, energy: 0, bar: 0, cut: 0, stat: { cut: 0, still: 0, falls: 0 }, touch: false };
    const S = env.sound, body = env.body, SW = Swipe.create(); let bg = null, bgKey = "", fruits = [], halves = [], drops = [], words = [], splash = [], ph = 0, round = 0, wait = 0, fall = 0, unseen = 0, combo = 0, comboT = -9, sliceT = -9, shake = 0, flash = 0, still = 0, moved = -9, slowT = -9, big = null, pup = { wow: 0 }, calmT = 0, tick = 9, spoke = -99;
    const mouse = { x: 0, y: 0, at: -1e9, u: 0, v: 0, fresh: false }, trails = {}, hist = {}, live = {}; let blades = [];

    G.resize = (W, H, dpr) => { G.W = W; G.H = H; G.dpr = dpr; const m = Math.min(W, H); G.L = { floor: H * 0.9, r: clamp(m * 0.13, 40, 92), zone: { top: G.top + 116, bot: H * 0.9, cx: W / 2, sy: H * 0.4, hw: W / 2 } }; bg = null; };
    G.pointer = (x, y, down, now) => { const U = Math.min(G.W, G.H) / Body.VIEW.w; if (down || now - mouse.at > 140) { SW.reset("m"); delete hist.m; mouse.fresh = false; mouse.u = mouse.v = 0; mouse.step = 0; } else { const du = (x - mouse.x) / U, dv = (y - mouse.y) / U; mouse.u += du; mouse.v += dv; mouse.step = (mouse.step || 0) + Math.hypot(du, dv); mouse.fresh = true; } mouse.x = x; mouse.y = y; mouse.at = now; mouse.used = now; };
    G.skipReady = () => { if (G.phase === "ready" && ph > 0.4) ph = 99; };
    const toScreen = (p) => { const V = body.view; return { x: ((p.x - V.x) / V.w + 0.5) * G.W, y: ((p.y - V.y) / V.h + 0.5) * G.H }; };
    const word = (x, y, text, c = "#fff", size = 40, l = 0.9) => { words.push({ x: clamp(x, size * 1.4, G.W - size * 1.4), y, text, c, size, l, t: 0 }); if (words.length > 9) words.shift(); };
    const speak = (t, min = 5) => { if (G.T - spoke < min) return; spoke = G.T; S.say(t); };

    G.start = (o) => {
      Object.assign(G, { phase: "ready", touch: !!o.touch, energy: 0, bar: 0, stat: { cut: 0, still: 0, falls: 0 } }); fruits = []; halves = []; drops = []; words = []; splash = []; big = null; pup = { wow: 0 }; round = 0; ph = 0; wait = 0; fall = 0; unseen = 0; combo = 0; shake = flash = 0; tick = 9; spoke = -99; body.reset(); for (const k in trails) delete trails[k]; for (const k in hist) delete hist[k];
      S.sfx.bell(); S.say("抽风模式，准备好！"); S.beat(0);
    };
    const go = (p) => { G.phase = p; ph = 0; };

    // ---------- the player ----------
    function readBlades(now, dt) {
      const o = []; if (body.view) for (const k of Body.PARTS) { const p = body.parts[k]; if (!p || now - p.at > Body.HOLD) { delete trails[k]; delete hist[k]; continue; } if (p.cut) { SW.reset(k); delete hist[k]; delete trails[k]; p.cut = false; } const s = toScreen(p); o.push({ k, x: s.x, y: s.y, u: p.u, v: p.v, step: p.fresh ? p.step : 0, fresh: p.fresh, src: p }); }
      if (now - mouse.at < 160) o.push({ k: "m", x: mouse.x, y: mouse.y, u: mouse.u, v: mouse.v, step: mouse.step || 0, fresh: mouse.fresh, src: mouse }); else { delete trails.m; delete hist.m; }
      for (const b of o) {
        if (b.fresh) { b.sw = SW.feed(b.k, b, now, TUNE.cut); live[b.k] = b.sw.on; const h = hist[b.k] || (hist[b.k] = []); h.push({ u: b.u, v: b.v, t: now }); while (h.length > 2 && now - h[1].t > 300) h.shift(); b.src.fresh = false; if (b.src === mouse) mouse.step = 0; }
        const t = trails[b.k] || (trails[b.k] = []), z = t[t.length - 1]; if (!z || z.x !== b.x || z.y !== b.y) t.push({ x: b.x, y: b.y, t: now }); while (t.length && now - t[0].t > 200) t.shift();
      }
      blades = o;
      // how crazy: the fastest few limbs, measured as real distance over 0.3 s so trembling doesn't count
      const sp = o.map((b) => speedOf(b.k)).sort((a, b) => b - a).slice(0, 3); G.move = sp.length ? sp.reduce((a, b) => a + b, 0) / sp.length : 0;
      const want = clamp((G.move - TUNE.lazy) / (TUNE.crazy - TUNE.lazy), 0, 1); if (o.length) G.energy += (want - G.energy) * Math.min(1, dt * (want > G.energy ? 3.5 : 0.9));
    }
    function speedOf(k) { const h = hist[k]; if (!h || h.length < 3) return 0; const a = h[0], b = h[h.length - 1], dt = (b.t - a.t) / 1000; if (dt < 0.12) return 0; let far = 0; for (const p of h) far = Math.max(far, Math.hypot(p.u - a.u, p.v - a.v), Math.hypot(p.u - b.u, p.v - b.v)); return far / dt; }

    // ---------- fruit ----------
    function make(kind, o = {}) { const r = G.L.r * (kind === "melon" || kind === "coconut" || kind === "pineapple" ? 1.25 : 1) * rand(0.92, 1.08); return { kind, r, x: 0, y: -r * 1.4, vx: 0, vy: 0, g: 0, rot: rand(0, 6), vr: rand(-1.6, 1.6), t: 0, ph: rand(0, 6), ...o }; }
    function rain(o) {
      if (fruits.length >= TUNE.max) return; const f = make(pick(KINDS), o); const h = body.view && blades.length && !G.touch ? blades.reduce((a, b) => a + b.x, 0) / blades.length : G.W / 2;
      if (!o && Math.random() < 0.22) { f.x = rand(f.r, G.W - f.r); f.y = G.H + f.r; const up = G.H * rand(0.55, 0.8), t = 1.15; f.g = 2 * up / (t * t); f.vy = -f.g * t; f.vx = (G.W / 2 - f.x) * 0.25; f.up = true; } // some leap up from the grass
      else { f.x = clamp(Math.random() < 0.65 ? h + rand(-0.42, 0.42) * G.W : rand(0, G.W), f.r, G.W - f.r); f.vy = G.H / rand(2.5, 3.4); }
      fruits.push(f);
    }
    function juice(x, y, c, n, sp) { for (let i = 0; i < n; i++) { const a = Math.random() * TAU, v = rand(0.25, 1) * sp; drops.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - sp * 0.3, c, s: rand(3, 8), t: 0, l: rand(0.4, 0.9) }); } if (drops.length > 320) drops.splice(0, drops.length - 320); }
    function slice(f, ang) {
      f.gone = true; G.stat.cut++; combo = G.T - comboT < 0.7 ? combo + 1 : 1; comboT = G.T; pup.wow = 0.4; juice(f.x, f.y, f.gold ? "#ffd334" : JUICE(f.kind), 13, 380);
      if (G.T - sliceT > 0.05) { sliceT = G.T; S.sfx.slice(); S.sfx.count(Math.min(combo, 14)); }
      for (const s of [-1, 1]) if (halves.length < 60) halves.push({ kind: f.kind, r: f.r, x: f.x, y: f.y, ang, rot: f.rot, s, t: 0, vx: -Math.sin(ang) * s * 240 + rand(-60, 60), vy: Math.cos(ang) * s * 200 - 220, spin: s * rand(1, 4) });
      if (combo >= 3) { const w = words.find((q) => q.combo); if (w) Object.assign(w, { text: combo + " 连切！", x: clamp(f.x, 175, G.W - 175), y: f.y, t: Math.min(w.t, 0.12), size: Math.min(64, 34 + combo * 2) }); else { word(clamp(f.x, 175, G.W - 175), f.y, combo + " 连切！", "#ffe27a", 40); words[words.length - 1].combo = true; } }
      if (f.gold) { S.sfx.multi(); for (let i = 0; i < 3; i++) if (fruits.length < TUNE.max + 6) fruits.push(make(pick(KINDS), { x: f.x, y: f.y, vx: rand(-200, 200), vy: -G.H * rand(0.55, 0.8), g: G.H * 0.9, up: true, safe: 0.35 })); }
      if (G.stat.cut % 30 === 0) speak(pick(["哇，好厉害！", "切得好快！", "太疯啦！"]), 6);
    }
    function cuts() { for (const b of blades) { const s = b.sw; if (!s || !s.on) continue; for (const f of fruits) { if (f.gone || f.t < (f.safe || 0) || f.y < -f.r * 0.3) continue; const rec = SW.pass(s, f, f.x, f.y, f.r + 6); if (rec && !rec.done && s.len >= TUNE.far && rec.max >= f.r * TUNE.thru) { rec.done = true; slice(f, rec.a); } } } }
    function moveFruits(dt) {
      const fl = G.L.floor; for (const f of fruits) {
        f.t += dt; f.vy += f.g * dt; f.x += (f.vx + (f.down ? 0 : Math.sin(f.t * 2 + f.ph) * 22)) * dt; f.y += f.vy * dt; f.rot += f.vr * dt;
        if (f.x < f.r * 0.8 || f.x > G.W - f.r * 0.8) { f.vx = Math.abs(f.vx) * (f.x < G.W / 2 ? 1 : -1); f.vr *= -1; f.x = clamp(f.x, f.r * 0.8, G.W - f.r * 0.8); }
        if (f.vy > 0 && f.y > fl - f.r * 0.6) { f.y = fl - f.r * 0.6; if (!f.down) { f.down = 1; f.left = 3; f.g = G.H * 1.4; f.vx = rand(-1, 1) * 90; f.vr = f.vx / f.r; } f.vy = f.bounced ? 0 : -G.H * 0.28; f.bounced = true; } // lies in the grass for a while: good for kicking
        if (f.down && (f.left -= dt) <= 0) f.gone = true;
      }
      fruits = fruits.filter((f) => !f.gone);
    }
    function moveBits(dt) {
      for (const h of halves) { h.t += dt; h.vy += 1500 * dt; h.x += h.vx * dt; h.y += h.vy * dt; } halves = halves.filter((h) => h.y < G.H + h.r * 2 && h.t < 3);
      for (const p of drops) { p.t += dt; p.vy += 900 * dt; p.x += p.vx * dt; p.y += p.vy * dt; } drops = drops.filter((p) => p.t < p.l);
      for (const w of words) w.t += dt; words = words.filter((w) => w.t < w.l); for (const s of splash) s.t += dt; splash = splash.filter((s) => s.t < 4); if (shake > 0) shake -= dt; if (flash > 0) flash -= dt; if (pup.wow > 0) pup.wow -= dt;
    }

    // ---------- update ----------
    G.update = (dt, now) => {
      G.T += dt; ph += dt; if (!G.L) return; if (G.phase === "idle") { wait -= dt; if (wait <= 0) { wait = 0.55; if (fruits.length < 9) { const f = make(pick(KINDS), { x: rand(0.08, 0.92) * G.W, vy: G.H / 4 }); f.r *= 0.8; fruits.push(f); } } moveFruits(dt); return; }
      if (G.phase === "end") { moveBits(dt); return; }
      readBlades(now, dt); const seen = G.touch || now - (mouse.used || -1e9) < 2500 || body.seen(now); unseen = seen || G.phase === "ready" ? 0 : unseen + dt; G.lost = unseen > 2.2; // spinning and jumping make the camera lose her for a moment: play on
      env.hud(G, Math.max(0, unseen - 1.4)); if (G.lost) { ph -= dt; return; }
      moveBits(dt);
      if (G.phase === "ready") { const left = Math.ceil(4 - ph); if (left < tick && left > 0 && left <= 3) { tick = left; S.sfx.tick(); } if (ph >= 4) { go("play"); S.music(true); S.sfx.yay(); S.say("疯起来！", true); spoke = G.T; } }
      else if (G.phase === "play") {
        const e = G.energy; S.beat(e); wait -= dt * (TUNE.calm + (TUNE.wild - TUNE.calm) * e); while (wait <= 0) { wait += rand(0.7, 1.3); rain(); }
        G.bar = clamp(G.bar + (e * e * 0.6 + e * 0.4) * dt / TUNE.fill, 0, 1); if (G.bar >= 1) { G.bar = 0; fall = 1.5; G.stat.falls++; S.sfx.serve(); env.toast("水果瀑布！"); speak(pick(["哇，水果瀑布！", "疯啦疯啦！水果瀑布！"]), 0); }
        if (fall > 0) { const n = Math.floor(fall / 0.1); fall -= dt; if (Math.floor(Math.max(0, fall) / 0.1) !== n) { const k = pick(KINDS); if (fruits.length < TUNE.max + 8) fruits.push(make(k, { x: rand(0.08, 0.92) * G.W, vy: G.H / 2 })); } }
        calmT = e < 0.12 ? calmT + dt : 0; if (calmT > 6) { calmT = 0; speak(pick(["再疯一点！", "跳起来！", "脚也可以切哦！"]), 8); }
        moveFruits(dt); cuts();
        if (ph > TUNE.round) { go("freeze"); round++; still = 0; tick = 0; G.held = 0; S.music(false); S.sfx.stop(); S.say("一，二，三，木头人！"); spoke = G.T; }
      } else if (G.phase === "freeze") {
        const w = TUNE.chant + TUNE.grace; if (ph < TUNE.chant) { const n = Math.min(4, 1 + Math.floor(ph / (TUNE.chant / 4))); if (n !== tick) { tick = n; n < 4 ? S.sfx.tick() : S.sfx.bell(); } }
        if (ph > w) {
          G.quiet = !blades.length ? (G.touch || now - (mouse.used || -1e9) < 4000) : G.move < TUNE.still; // the camera's own trembling and a small wobble are fine
          if (G.quiet) { still += dt; } else if (blades.length && G.T - moved > 1.6 && G.move > TUNE.still * 1.3) { moved = G.T; pup.wow = 0.7; S.sfx.bark(); word(G.W / 2, G.H * 0.66, "动啦动啦！", "#ffe27a", 40, 1); }
          if (still >= TUNE.hold) thaw(true); else if (ph > w + TUNE.holdMax) thaw(false);
        }
      } else if (G.phase === "boom") {
        const b = big; b.t += dt; b.y += (b.ty - b.y) * Math.min(1, dt * 5); moveFruits(dt); if (!b.done) { S.beat(b.p); if (b.t > 0.9) b.p += (0.065 + G.energy * 0.17) * dt; b.pulse = (b.pulse || 0) + dt * (4 + b.p * 14); if (Math.floor(b.p * 5) > (b.k || 0)) { b.k = Math.floor(b.p * 5); S.sfx.crack(); shake = 0.15; } if (b.p >= 1) burst(); }
        else if (b.t - b.done > 4) { go("end"); S.sfx.close(); S.say("疯完啦！喝口水，歇一歇！"); env.onEnd({ wild: true, ...G.stat }); }
      }
    };
    function thaw(ok) {
      if (ok) { G.stat.still++; S.sfx.yay(); S.say(pick(["定住啦！真厉害！", "好一个木头人！"])); env.toast("定住啦！"); } else { S.sfx.boing(); S.say("哈哈，木头长腿啦！"); env.toast("木头长腿啦！"); }
      spoke = G.T; if (round >= TUNE.rounds) { go("boom"); fruits = fruits.filter((f) => (f.vy = Math.max(f.vy, 200))); const r = Math.min(G.W, G.H) * 0.2; big = { x: G.W / 2, y: -r * 2, ty: G.H * 0.42, r, p: 0, t: 0 }; S.music(true); S.say("超级大西瓜！疯起来，把它撑爆！", true); return; }
      go("play"); S.music(true); S.say("接着疯！", true); for (let i = 0; i < (ok ? 5 : 2); i++) fruits.push(make(pick(["strawberry", "orange", "apple", "peach"]), { x: G.W * (i + 0.8) / (ok ? 5.6 : 2.6), y: -G.L.r * (1.5 + (i % 2) * 1.6), vy: G.H / 3.4, gold: true }));
    }
    function burst() {
      const b = big; b.done = b.t; S.music(false); S.sfx.burst(); S.say("水果大爆炸！"); spoke = G.T; shake = 0.8; flash = 0.35; pup.wet = true; G.stat.cut++;
      juice(b.x, b.y, "#ff4d63", 170, 1100); for (let i = 0; i < 46; i++) { const k = pick(KINDS), a = Math.random() * TAU, v = rand(300, 1150), an = rand(0, 3); halves.push({ kind: k, r: G.L.r * rand(0.6, 1), x: b.x, y: b.y, ang: an, rot: rand(0, 6), s: i % 2 ? 1 : -1, t: 0, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 420, spin: rand(-5, 5) }); }
      for (let i = 0; i < 15; i++) splash.push({ x: rand(0.05, 0.95), y: rand(0.12, 0.78), r: rand(0.05, 0.13), s: rand(0, 99), t: -rand(0, 0.25), c: pick(["#ff4d63", "#ffd334", "#ff9a3d", "#8ed36b", "#b06be0"]) }); fruits = [];
    }

    // ---------- draw ----------
    function backdrop() {
      const { W, H, L } = G, c = document.createElement("canvas"), k = Math.min(G.dpr || 1, 1.5); c.width = Math.max(1, W * k); c.height = Math.max(1, H * k); const g = c.getContext("2d"); g.scale(k, k);
      const s = g.createLinearGradient(0, 0, 0, L.floor); s.addColorStop(0, "#7fd0f0"); s.addColorStop(1, "#fdf3cf"); g.fillStyle = s; g.fillRect(0, 0, W, H);
      g.fillStyle = "#bfe6a4"; g.beginPath(); g.ellipse(W * 0.2, L.floor + H * 0.04, W * 0.6, H * 0.13, 0, 0, TAU); g.fill(); g.fillStyle = "#a6db92"; g.beginPath(); g.ellipse(W * 0.85, L.floor + H * 0.05, W * 0.55, H * 0.17, 0, 0, TAU); g.fill();
      const y = L.floor - 10; g.fillStyle = "#63b867"; g.strokeStyle = INK; g.lineWidth = 3.5; g.lineJoin = "round"; g.beginPath(); g.moveTo(-10, H + 10); g.lineTo(-10, y); const n = Math.ceil(W / 26); for (let i = 0; i < n; i++) { g.lineTo((i + 0.5) * W / n, y - 13 - (i * 7) % 9); g.lineTo((i + 1) * W / n, y); } g.lineTo(W + 10, H + 10); g.closePath(); g.fill(); g.stroke();
      g.fillStyle = "#4fa257"; for (let i = 0; i < 26; i++) { const x = (i * 97) % W, q = y + 24 + ((i * 53) % Math.max(20, H - y - 30)); g.beginPath(); g.ellipse(x, q, 11, 3, 0, 0, TAU); g.fill(); }
      return c;
    }
    function clouds(g, list) { const puff = [[-1, 0, 0.55], [0, 0.14, 0.7], [1, 0, 0.55]]; for (const pass of [0, 1]) for (const c of list) { g.fillStyle = pass ? "#fff" : INK; const o = pass ? 0 : 3.5; for (const [a, b, q] of puff) { g.beginPath(); g.arc(c.x + a * c.s, c.y + b * c.s, q * c.s + o, 0, TAU); g.fill(); } } g.fillStyle = "#fff"; g.fillRect(-30, -40, G.W + 60, 40 + Math.min(...list.map((c) => c.y))); }
    const label = (g, txt, x, y, size, c = "#fff") => { g.save(); g.font = `${size}px ${FONT}`; g.textAlign = "center"; g.textBaseline = "middle"; g.lineJoin = "round"; g.lineWidth = size * 0.28; g.strokeStyle = INK; g.strokeText(txt, x, y); g.fillStyle = c; g.fillText(txt, x, y); g.restore(); };
    G.draw = (g, now) => {
      const { W, H, L } = G, t = G.T; if (!L) return; const key = W + "x" + H + ":" + G.dpr; if (key !== bgKey || !bg) { bg = backdrop(); bgKey = key; } const e = G.phase === "boom" && big && !big.done ? Math.max(G.energy, big.p) : G.phase === "freeze" ? 0 : G.energy;
      g.save(); if (shake > 0) g.translate(rand(-1, 1) * shake * 20, rand(-1, 1) * shake * 20); g.drawImage(bg, -22, -22, W + 44, H + 44);
      if (e > 0.05 && G.phase !== "idle") { g.save(); g.beginPath(); g.rect(0, 0, W, L.floor - 24); g.clip(); g.globalAlpha = e * 0.55; g.translate(W / 2, H * 0.45); g.rotate(t * 0.25); const C = ["#ff8fa8", "#ffd334", "#9be08a", "#8fc9ff", "#d3a4ff", "#ffb066"], R = Math.hypot(W, H); for (let i = 0; i < 12; i++) { g.fillStyle = C[i % 6]; g.beginPath(); g.moveTo(0, 0); g.arc(0, 0, R, i * TAU / 12, (i + 0.55) * TAU / 12); g.closePath(); g.fill(); } g.restore(); }
      const cs = W > H ? H * 0.13 : W * 0.16, cy = G.top + (G.phase === "idle" ? 4 : 22), cn = Math.ceil(W / (cs * 2.3)) + 1; clouds(g, Array.from({ length: cn }, (_, i) => ({ x: (i + 0.1) * W / (cn - 1) + Math.sin(t * 1.2 + i) * 8, y: cy + Math.sin(t * (1.5 + e * 6) + i * 2) * (3 + e * 6), s: cs })));
      if (G.phase === "idle") { for (const f of fruits) Art.fruit(g, f.kind, f.x, f.y, f.r, f.rot); if (G.perch) puppy(g, W * 0.76, G.perch + 8, Math.min(W * 0.15, H * 0.085) * 0.62, t); g.restore(); return; }
      const ps = clamp(Math.min(W * 0.1, H * 0.06), 32, 62); if (G.phase !== "freeze") puppy(g, W - ps * 1.75, L.floor + ps * 0.9 - Math.abs(Math.sin(t * (3 + e * 9))) * ps * (0.15 + e * 0.9), ps, t, e);
      if (big && !big.done) { const b = big, r = b.r * (1 + b.p * 0.95) * (1 + Math.sin(b.pulse || 0) * 0.04 * (1 + b.p)); g.save(); g.translate(b.x + (b.p > 0.5 ? rand(-1, 1) * b.p * 7 : 0), b.y); g.rotate(Math.sin((b.pulse || 0) * 0.5) * 0.12); Art.fruit(g, "melon", 0, 0, r, 0); face(g, r, b.p); g.restore(); }
      if (body.view && !G.touch) player(g, now, t);
      for (const f of fruits) { const a = f.down && f.left < 0.5 ? f.left * 2 : 1, fz = G.phase === "freeze" ? Math.sin(t * 34 + f.ph) * 1.2 : 0; g.globalAlpha = Math.max(0, a); if (f.gold) { g.fillStyle = "rgba(255,225,90,.85)"; g.strokeStyle = "#fff"; g.lineWidth = 4; g.beginPath(); for (let i = 0; i < 20; i++) { const q = i * TAU / 20 + t, d = f.r * (i % 2 ? 1.22 : 1.62); g.lineTo(f.x + Math.cos(q) * d, f.y + Math.sin(q) * d); } g.closePath(); g.fill(); g.stroke(); } Art.fruit(g, f.kind, f.x + fz, f.y, f.r, f.rot); } g.globalAlpha = 1;
      for (const h of halves) Art.half(g, h.kind, h.x, h.y, h.r, h.ang, h.rot, h.s, h.spin * h.t);
      for (const p of drops) { g.globalAlpha = 1 - p.t / p.l; g.fillStyle = p.c; g.beginPath(); g.arc(p.x, p.y, p.s, 0, TAU); g.fill(); } g.globalAlpha = 1;
      for (const s of splash) if (s.t > 0) blot(g, s); if (G.phase !== "ready") drawTrails(g); if (G.phase !== "end") hudBar(g, t, e);
      if (G.phase === "freeze") drawFreeze(g, t); if (G.phase === "ready") drawReady(g); if (big && !big.done && big.t > 0.6) label(g, "疯起来，撑爆它！", W / 2, L.zone.top + 74, Math.min(44, W * 0.1)); if (big && big.done && big.t - big.done > 0.25) label(g, "水果大爆炸！", W / 2, H * 0.36, Math.min(76, W * 0.15) * (1 + 0.25 * (1 - ease((big.t - big.done - 0.25) * 3))), "#ffe27a");
      g.textAlign = "center"; g.textBaseline = "middle"; g.lineJoin = "round"; for (const w of words) { const u = w.t / w.l, z = u < 0.12 ? 0.5 + u * 5 : 1.1; g.globalAlpha = u < 0.65 ? 1 : (1 - u) / 0.35; g.font = `${Math.round(w.size * z)}px ${FONT}`; g.lineWidth = w.size * 0.24; g.strokeStyle = INK; g.strokeText(w.text, w.x, w.y - u * 34); g.fillStyle = w.c; g.fillText(w.text, w.x, w.y - u * 34); } g.globalAlpha = 1;
      if (flash > 0) { g.fillStyle = `rgba(255,255,255,${clamp(flash / 0.35, 0, 1) * 0.7})`; g.fillRect(-30, -30, W + 60, H + 60); } g.restore();
    };
    function face(g, r, p) { g.fillStyle = "#fff"; g.strokeStyle = INK; g.lineWidth = r * 0.05; for (const k of [-1, 1]) { g.beginPath(); g.arc(k * r * 0.32, -r * 0.1, r * (0.15 + p * 0.07), 0, TAU); g.fill(); g.stroke(); } g.fillStyle = INK; for (const k of [-1, 1]) { g.beginPath(); g.arc(k * r * 0.32, -r * 0.08, r * 0.065, 0, TAU); g.fill(); } g.fillStyle = "#8c2f3c"; g.beginPath(); g.ellipse(0, r * 0.34, r * (0.12 + p * 0.1), r * (0.06 + p * 0.2), 0, 0, TAU); g.fill(); g.stroke(); }
    function puppy(g, x, y, s, t, e = 0) {
      const fz = G.phase === "freeze", w = fz && ph > TUNE.chant; Pup.front(g, x, y, s, { ...Pup.KELI, t: w ? 1 : t, blush: 1, mood: pup.wet ? "sad" : pup.wow > 0 ? "wow" : w ? "calm" : "happy", mouth: w ? 0.05 : pup.wow > 0 ? 0.8 : 0.35 + e * 0.5, look: w ? [Math.sin(t * 2) * -0.9, -0.3] : [-0.6, -0.5], ears: w ? 0 : e, pawL: w ? 0.6 : 0.3 + Math.abs(Math.sin(t * 9)) * e, pawR: 0.7, tilt: w ? 0 : Math.sin(t * 7) * 0.12 * e });
      // a little umbrella against the fruit
      const a = w ? 0 : Math.sin(t * 2.4) * 0.08, r = s * 1.75; g.save(); g.translate(x, y - s * 3.25); g.rotate(a); g.strokeStyle = INK; g.lineCap = g.lineJoin = "round"; const top = () => { g.beginPath(); g.moveTo(-r, 0); g.bezierCurveTo(-r * 0.95, -r * 0.95, r * 0.95, -r * 0.95, r, 0); for (let i = 0; i < 4; i++) g.quadraticCurveTo(r - (i + 0.5) * r / 2, -r * 0.2, r - (i + 1) * r / 2, 0); g.closePath(); };
      top(); g.fillStyle = "#ef5a4c"; g.fill(); g.save(); g.clip(); g.fillStyle = "#fffaf0"; for (const [a0, a1] of [[-1, -0.5], [0, 0.5]]) { g.beginPath(); g.moveTo(0, -r * 0.74); g.lineTo(a0 * r, r * 0.05); g.lineTo(a1 * r, r * 0.05); g.closePath(); g.fill(); } g.restore(); g.lineWidth = 3.5; top(); g.stroke(); g.beginPath(); g.moveTo(0, -r * 0.72); g.lineTo(0, -r * 0.86); g.stroke(); g.restore();
    }
    const TC = { lh: "#ffd334", rh: "#ffd334", lf: "#ff7a6b", rf: "#ff7a6b", lk: "#8ed36b", rk: "#8ed36b", le: "#7cc7ff", re: "#7cc7ff", head: "#d79bff", hip: "#ff9fd0", m: "#ffd334" };
    function drawTrails(g) { g.lineCap = "round"; for (const k in trails) { const tr = trails[k], on = live[k]; if (!on) continue; for (let i = 1; i < tr.length; i++) { const u = i / tr.length, a = tr[i - 1], b = tr[i]; g.globalAlpha = 0.65 * u; g.strokeStyle = TC[k]; g.lineWidth = 32 * u; g.beginPath(); g.moveTo(a.x, a.y); g.lineTo(b.x, b.y); g.stroke(); g.globalAlpha = 0.95 * u; g.strokeStyle = "#fff"; g.lineWidth = 12 * u; g.stroke(); } } g.globalAlpha = 1; }
    // the player, whole body: only what the camera really sees
    function player(g, now, t) {
      const at = (k, ms = 420) => { const p = body.parts[k]; return p && now - p.at < ms ? toScreen(p) : null; }, U = body.sw / body.view.w * G.W, fresh = now - (body.joints || -1e9) < 700; if (!fresh) return;
      const sh = body.sh && { l: toScreen(body.sh.l), r: toScreen(body.sh.r) }, hp = body.hp && { l: toScreen(body.hp.l), r: toScreen(body.hp.r) }, w = U * 0.3; g.save(); g.lineCap = g.lineJoin = "round";
      const limb = (pts, c) => { pts = pts.filter(Boolean); if (pts.length < 2) return; for (const [lw, col] of [[w + 8, INK], [w, c]]) { g.lineWidth = lw; g.strokeStyle = col; g.beginPath(); pts.forEach((p, i) => (i ? g.lineTo(p.x, p.y) : g.moveTo(p.x, p.y))); g.stroke(); } };
      if (hp) { limb([hp.l, at("lk"), at("lf")], "#4f86c6"); limb([hp.r, at("rk"), at("rf")], "#4f86c6"); }
      if (sh) { const lo = hp || { l: { x: sh.l.x, y: sh.l.y + U * 1.5 }, r: { x: sh.r.x, y: sh.r.y + U * 1.5 } }; for (const [lw, c] of [[w * 1.4 + 8, INK], [w * 1.4, "#ffd334"]]) { g.lineWidth = lw; g.strokeStyle = g.fillStyle = c; g.beginPath(); g.moveTo(sh.l.x, sh.l.y); g.lineTo(sh.r.x, sh.r.y); g.lineTo(lo.r.x, lo.r.y); g.lineTo(lo.l.x, lo.l.y); g.closePath(); g.fill(); g.stroke(); } }
      if (sh) { limb([sh.l, at("le"), at("lh")], "#fffaf0"); limb([sh.r, at("re"), at("rh")], "#fffaf0"); }
      const dot = (p, r, c) => { if (!p) return; g.fillStyle = c; g.strokeStyle = INK; g.lineWidth = 4; g.beginPath(); g.arc(p.x, p.y, r, 0, TAU); g.fill(); g.stroke(); }; for (const k of ["lf", "rf"]) dot(at(k), w * 0.95, "#ef5a4c"); for (const k of ["lh", "rh"]) dot(at(k), w * 0.9, "#ffd334");
      const h = at("head"); if (h) { const r = U * 0.5; dot(h, r, "#ffdcbf"); g.fillStyle = "rgba(240,90,100,.45)"; for (const k of [-1, 1]) { g.beginPath(); g.ellipse(h.x + k * r * 0.6, h.y + r * 0.3, r * 0.17, r * 0.12, 0, 0, TAU); g.fill(); } g.fillStyle = INK; const fz = G.phase === "freeze" && ph > TUNE.chant; for (const k of [-1, 1]) { g.beginPath(); g.ellipse(h.x + k * r * 0.34, h.y, r * 0.09, r * 0.14, 0, 0, TAU); g.fill(); } g.fillStyle = "#8c2f3c"; g.beginPath(); fz ? g.ellipse(h.x, h.y + r * 0.45, r * 0.14, r * 0.05, 0, 0, TAU) : g.ellipse(h.x, h.y + r * 0.45, r * 0.24, r * (0.14 + G.energy * 0.16), 0, 0, TAU); g.fill(); Art.chefHat(g, h.x, h.y - r * 0.55, r * 2); }
      g.restore();
    }
    function hudBar(g, t, e) {
      const y = G.top + 34, x = 16; Art.fruit(g, "orange", x + 20, y, 19, 0); g.save(); g.font = `900 40px ${NUM}`; g.textAlign = "left"; g.textBaseline = "middle"; g.lineJoin = "round"; g.lineWidth = 9; g.strokeStyle = INK; const n = String(G.stat.cut); g.strokeText(n, x + 48, y + 2); g.fillStyle = "#fff"; g.fillText(n, x + 48, y + 2);
      const by = G.top + 70, h = 26, w = Math.min(G.W - 32, 560), bx = (G.W - w) / 2; g.fillStyle = "#fffaf0"; g.strokeStyle = INK; g.lineWidth = 3.5; g.beginPath(); g.roundRect(bx, by, w, h, h / 2); g.fill(); const q = G.phase === "boom" && big ? Math.min(1, big.p) : G.bar; if (q > 0.01) { const c = g.createLinearGradient(bx, 0, bx + w, 0); c.addColorStop(0, "#ffd334"); c.addColorStop(0.5, "#ff7a4c"); c.addColorStop(1, "#d44bd0"); g.fillStyle = c; g.beginPath(); g.roundRect(bx, by, Math.max(h, w * q), h, h / 2); g.fill(); } g.beginPath(); g.roundRect(bx, by, w, h, h / 2); g.stroke(); const k = 1 + Math.sin(t * (4 + e * 16)) * (0.04 + e * 0.12); Art.fruit(g, "melon", bx + w - 14, by + h / 2, 22 * k, 0); g.restore();
    }
    function drawFreeze(g, t) {
      const { W, H } = G, a = clamp(ph / 0.4, 0, 1); g.fillStyle = `rgba(52,40,92,${0.42 * a})`; g.fillRect(-30, -30, W + 60, H + 60); const y = G.L.zone.top + Math.min(H * 0.1, 84);
      if (ph < TUNE.chant * 0.75) { const n = Math.min(3, 1 + Math.floor(ph / (TUNE.chant / 4))), u = (ph % (TUNE.chant / 4)) / (TUNE.chant / 4); label(g, ["一", "二", "三"][n - 1], W / 2, y, Math.min(130, W * 0.3) * (1.35 - 0.35 * ease(u * 2))); return; }
      const u = ease((ph - TUNE.chant * 0.75) * 3); label(g, "木头人！", W / 2, y, Math.min(104, W * 0.21) * (1.4 - 0.4 * u), "#ffe27a"); if (ph > TUNE.chant) { const w = Math.min(W * 0.62, 420), h = 30, x = (W - w) / 2, yy = y + Math.min(66, W * 0.13); g.lineWidth = 4; g.strokeStyle = INK; g.fillStyle = "#fffaf0"; g.beginPath(); g.roundRect(x, yy, w, h, h / 2); g.fill(); const q = clamp(still / TUNE.hold, 0, 1); if (q > 0) { g.fillStyle = "#7fd45f"; g.beginPath(); g.roundRect(x, yy, Math.max(h, w * q), h, h / 2); g.fill(); } g.beginPath(); g.roundRect(x, yy, w, h, h / 2); g.stroke(); }
      const s = clamp(Math.min(W * 0.13, H * 0.075), 42, 80); puppy(g, W - s * 1.6, G.L.floor + s * 0.9, s * (0.75 + 0.25 * a), t); // the one who is watching
    }
    function drawReady(g) { const { W, H } = G, left = Math.max(1, Math.ceil(4 - ph)); g.fillStyle = "rgba(69,40,58,.35)"; g.fillRect(-30, -30, W + 60, H + 60); label(g, "手脚都能切", W / 2, H * 0.4, Math.min(60, W * 0.13)); if (ph > 1) label(g, String(left), W / 2, H * 0.4 + 100, 90, "#ffe27a"); }
    function blot(g, s) { const x = s.x * G.W, y = s.y * G.H + Math.max(0, s.t - 0.6) * 26, r = s.r * Math.min(G.W, G.H) * Math.min(1, s.t * 9); g.globalAlpha = s.t > 2.6 ? Math.max(0, (4 - s.t) / 1.4) * 0.9 : 0.9; g.fillStyle = s.c; g.beginPath(); g.arc(x, y, r * 0.66, 0, TAU); for (let i = 0; i < 7; i++) { const a = s.s + i * 0.9, d = r * (0.6 + 0.22 * Math.sin(s.s * 3 + i * 2.1)), q = r * (0.24 + 0.1 * Math.sin(s.s + i * 1.7)); g.moveTo(x + Math.cos(a) * d + q, y + Math.sin(a) * d); g.arc(x + Math.cos(a) * d, y + Math.sin(a) * d, q, 0, TAU); } g.fill(); g.globalAlpha = 1; }

    // the picture at the end
    G.photo = (o, date) => {
      const W = 1080, H = 1440, c = document.createElement("canvas"); c.width = W; c.height = H; const g = c.getContext("2d"), C = ["#ff8fa8", "#ffd334", "#9be08a", "#8fc9ff", "#d3a4ff", "#ffb066"]; g.fillStyle = "#fff3cf"; g.fillRect(0, 0, W, H); for (let i = 0; i < 18; i++) { g.fillStyle = C[i % 6]; g.beginPath(); g.moveTo(540, 760); g.arc(540, 760, 1500, i * TAU / 18, (i + 0.6) * TAU / 18); g.closePath(); g.fill(); }
      const ks = [...new Set(KINDS)]; for (let i = 0; i < 26; i++) { const a = i * 2.4, d = 380 + (i * 71) % 330, x = 540 + Math.cos(a) * d, y = 800 + Math.sin(a) * d * 1.05, k = ks[i % ks.length]; if (y < 410 && x > 150 && x < 930) continue; i % 3 ? Art.half(g, k, x, y, 92, i, 0, i % 2 ? 1 : -1, 0.4) : Art.fruit(g, k, x, y, 80, i); }
      Pup.front(g, 540, 1130, 128, { ...Pup.KELI, t: 1, mood: "wow", mouth: 0.9, blush: 1, pawL: 1, pawR: 1, ears: 0.9 }); Art.chefHat(g, 540, 1130 - 128 * 3.05, 210);
      g.fillStyle = "#fffaf0"; g.strokeStyle = INK; g.lineWidth = 8; g.beginPath(); g.roundRect(170, 90, 740, 250, 40); g.fill(); g.stroke(); g.textAlign = "center"; g.textBaseline = "middle"; g.fillStyle = "#ef5a4c"; g.font = `112px ${FONT}`; g.fillText("今日抽风", 540, 190); g.fillStyle = INK; g.font = `42px ${FONT}`; g.fillText(date + "　水果大爆炸", 540, 290);
      g.fillStyle = "#fffaf0"; g.beginPath(); g.roundRect(70, 1210, 940, 170, 36); g.fill(); g.stroke(); g.fillStyle = INK; g.font = `58px ${FONT}`; g.fillText(`切飞了 ${o.cut} 个水果`, 540, 1268); g.font = `42px ${FONT}`; g.fillText(o.still ? `木头人定住 ${o.still} 次` : "木头人一直在长腿", 540, 1338); return c;
    };
    G.debug = () => ({ fruits, halves, blades, big, ph, round, still, live, pup, move: G.move });
    return G;
  }
  window.WildGame = { create, TUNE };
})();

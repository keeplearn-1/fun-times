// 画布、暂停、按钮这些每个游戏都要的小零件
(() => {
  "use strict";
  const $ = (id) => document.getElementById(id);
  const ICON = {
    pause: '<svg viewBox="0 0 24 24"><path d="M8 5v14M16 5v14"/></svg>',
    sound: '<svg viewBox="0 0 24 24"><path d="M4 9v6h4l5 4V5L8 9zM17 9a4 4 0 0 1 0 6"/></svg>',
    mute: '<svg viewBox="0 0 24 24"><path d="M4 9v6h4l5 4V5L8 9zM17 9.5l4 5M21 9.5l-4 5"/></svg>',
  };
  const K = { W: 0, H: 0, g: null, cv: null, T: 0, paused: false };
  K.init = ({ draw, active, quit }) => {
    const cv = K.cv = $("cv"), g = K.g = cv.getContext("2d");
    const size = () => { const d = Math.min(2, devicePixelRatio || 1); K.W = innerWidth; K.H = innerHeight; cv.width = Math.round(K.W * d); cv.height = Math.round(K.H * d); g.setTransform(d, 0, 0, d, 0, 0); K.onsize && K.onsize(); };
    addEventListener("resize", size); size();
    const hud = document.createElement("div"); hud.className = "hud"; hud.id = "hud"; hud.hidden = true;
    hud.innerHTML = `<div><div class="num" id="hudNum">0</div><small id="hudSub"></small></div><div class="icons"><button class="icon" id="muteBtn" aria-label="声音"></button><button class="icon" id="pauseBtn" aria-label="暂停">${ICON.pause}</button></div>`;
    document.body.appendChild(hud);
    const pz = document.createElement("div"); pz.className = "screen mid"; pz.id = "pauseScreen"; pz.hidden = true;
    pz.innerHTML = '<div class="panel"><h2>歇一下</h2><div class="row"><button class="btn" id="goOn">继续</button></div><div class="row"><button class="btn ghost" id="quitBtn">不玩这局了</button></div></div>';
    document.body.appendChild(pz);
    const mi = () => ($("muteBtn").innerHTML = Beat.muted ? ICON.mute : ICON.sound); mi();
    $("muteBtn").onclick = () => { Beat.mute(); mi(); };
    K.pause = (on) => { if (on && (!active() || K.paused)) return; K.paused = on; pz.hidden = !on; on ? Beat.pause() : Beat.resume(); };
    $("pauseBtn").onclick = () => K.pause(true); $("goOn").onclick = () => K.pause(false);
    $("quitBtn").onclick = () => { K.paused = false; pz.hidden = true; Beat.stop(); Beat.resume(); quit(); };
    document.addEventListener("visibilitychange", () => { if (document.hidden) K.pause(true); });
    addEventListener("keydown", (e) => { if (e.key === "Escape") K.pause(!K.paused); });
    document.addEventListener("contextmenu", (e) => e.preventDefault());
    let last = performance.now();
    const loop = (n) => { const dt = Math.max(0, Math.min(0.05, (n - last) / 1000)); last = n; if (!K.paused) { K.T += dt; draw(dt, K.T); } requestAnimationFrame(loop); };
    requestAnimationFrame(loop);
    document.querySelectorAll("[data-cal]").forEach((b) => (b.onclick = () => Beat.calibrate()));
  };
  K.tempo = (id, key, def) => { const r = $(id), o = $(id + "Out"); r.value = Beat.store.get(key, def); const f = () => { o.textContent = r.value; Beat.store.set(key, +r.value); }; r.oninput = f; f(); return () => +r.value; };
  K.hud = (a, b) => { if (a != null && $("hudNum").textContent !== String(a)) $("hudNum").textContent = a; if (b != null && $("hudSub").textContent !== b) $("hudSub").textContent = b; };
  // little particles and floating words
  let bits = [], words = [];
  K.burst = (x, y, cols, n = 14, sp = 220, grav = 500, size = 4) => { for (let i = 0; i < n; i++) { const a = Math.random() * 6.283, v = sp * (0.35 + Math.random() * 0.75); bits.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - sp * 0.35, t: 0, l: 0.45 + Math.random() * 0.45, c: Array.isArray(cols) ? cols[i % cols.length] : cols, g: grav, s: size * (0.6 + Math.random() * 0.8) }); } };
  K.word = (x, y, text, c = "#fff", size = 30) => words.push({ x, y, text, c, size, t: 0 });
  K.fx = (dt) => {
    const g = K.g;
    for (const b of bits) { b.t += dt; b.vy += b.g * dt; b.x += b.vx * dt; b.y += b.vy * dt; const k = 1 - b.t / b.l; if (k <= 0) continue; g.globalAlpha = k; g.fillStyle = b.c; g.beginPath(); g.arc(b.x, b.y, b.s * (0.5 + k * 0.5), 0, 7); g.fill(); }
    bits = bits.filter((b) => b.t < b.l); g.textAlign = "center"; g.textBaseline = "middle"; g.lineJoin = "round";
    for (const w of words) { w.t += dt; const k = w.t / 0.75; if (k >= 1) continue; g.globalAlpha = k < 0.6 ? 1 : (1 - k) / 0.4; const z = k < 0.15 ? 0.6 + k / 0.15 * 0.5 : 1.1 - Math.min(1, (k - 0.15) * 4) * 0.1; g.font = `800 ${w.size * z}px KuaiLe, "Noto Sans SC", sans-serif`; g.lineWidth = 6; g.strokeStyle = "rgba(20,14,40,.65)"; g.strokeText(w.text, w.x, w.y - k * 26); g.fillStyle = w.c; g.fillText(w.text, w.x, w.y - k * 26); }
    words = words.filter((w) => w.t < 0.75); g.globalAlpha = 1;
  };
  K.clear = () => { bits = []; words = []; };
  K.pick = (a) => a[Math.floor(Math.random() * a.length)];
  K.clamp = (v, a, b) => Math.max(a, Math.min(b, v)); K.lerp = (a, b, t) => a + (b - a) * t;
  K.rng = (s) => () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646;
  K.$ = $; window.Kit = K;
})();

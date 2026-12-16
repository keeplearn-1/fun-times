// 克里的节拍底子：音乐、计时、手感校准。几个节奏游戏共用。
// 用法：Beat.init() 要在点击里调用；Beat.start() 开一条时间线；Beat.at(秒, fn) 排声音；Beat.now() 是耳朵听到的时间。
(() => {
  "use strict";
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const mtof = (m) => 440 * Math.pow(2, (m - 69) / 12);
  const store = {
    get(k, d) { try { const v = localStorage.getItem("ft-" + k); return v == null ? d : JSON.parse(v); } catch { return d; } },
    set(k, v) { try { localStorage.setItem("ft-" + k, JSON.stringify(v)); } catch {} },
  };

  let ac = null, master = null, music = null, sfx = null, verb = null, noise = null, muted = !!store.get("muted", false);

  function init() {
    if (!ac) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      ac = new AC({ latencyHint: "interactive" });
      const comp = ac.createDynamicsCompressor();
      comp.threshold.value = -14; comp.ratio.value = 4; comp.attack.value = 0.004; comp.release.value = 0.18;
      master = ac.createGain(); master.gain.value = muted ? 0 : 0.82;
      const lim = ac.createDynamicsCompressor(); lim.threshold.value = -5; lim.knee.value = 0; lim.ratio.value = 20; lim.attack.value = 0.001; lim.release.value = 0.08;
      comp.connect(lim).connect(master).connect(ac.destination);
      music = ac.createGain(); music.gain.value = 0.85; music.connect(comp);
      sfx = ac.createGain(); sfx.gain.value = 1; sfx.connect(comp);
      noise = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate);
      const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      // a short soft room
      const len = Math.floor(ac.sampleRate * 1.5), ir = ac.createBuffer(2, len, ac.sampleRate);
      for (let c = 0; c < 2; c++) { const r = ir.getChannelData(c); let lp = 0; for (let i = 0; i < len; i++) { const k = i / len; lp += ((Math.random() * 2 - 1) - lp) * (0.55 - 0.4 * k); r[i] = lp * Math.pow(1 - k, 2.6); } }
      const conv = ac.createConvolver(); conv.buffer = ir; verb = ac.createGain(); verb.gain.value = 0.5; verb.connect(conv).connect(comp);
    }
    if (ac.state !== "running") ac.resume();
    return true;
  }

  // ---------- instruments: every one takes an absolute AudioContext time ----------
  function env(t, a, peak, d, sus = 0, rel = 0) {
    const g = ac.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(peak, t + a);
    if (sus) { g.gain.setTargetAtTime(peak * sus, t + a, d * 0.4); g.gain.setTargetAtTime(0.0001, t + a + d, rel); }
    else g.gain.exponentialRampToValueAtTime(0.0001, t + a + d);
    return g;
  }
  function osc(t, f, type, g, end, det = 0, f2 = 0, glide = 0) {
    const o = ac.createOscillator(); o.type = type; o.frequency.setValueAtTime(f, t); if (det) o.detune.value = det;
    if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + glide); o.connect(g); o.start(t); o.stop(end); return o;
  }
  function out(g, bus, wet = 0) { g.connect(bus || music); if (wet) { const w = ac.createGain(); w.gain.value = wet; g.connect(w).connect(verb); } return g; }
  function hiss(t, d, v, f, type = "highpass", q = 0.7, bus, wet = 0) {
    const s = ac.createBufferSource(); s.buffer = noise; const fl = ac.createBiquadFilter(); fl.type = type; fl.frequency.value = f; fl.Q.value = q;
    const g = env(t, 0.001, v, d); s.connect(fl).connect(g); out(g, bus, wet); s.start(t, Math.random() * 1.2); s.stop(t + d + 0.05);
  }
  const I = {
    kick(t, v = 0.8, bus) { const g = env(t, 0.002, v, 0.24); osc(t, 150, "sine", g, t + 0.3, 0, 44, 0.11); out(g, bus); hiss(t, 0.012, v * 0.2, 2500, "highpass", 0.7, bus); },
    snare(t, v = 0.4, bus) { hiss(t, 0.15, v * 0.8, 1700, "highpass", 0.7, bus, 0.12); const g = env(t, 0.001, v * 0.6, 0.09); osc(t, 220, "triangle", g, t + 0.14, 0, 150, 0.08); out(g, bus); },
    rim(t, v = 0.3, bus) { const g = env(t, 0.001, v, 0.035); osc(t, 1650, "square", g, t + 0.05, 0, 900, 0.03); out(g, bus, 0.2); },
    clap(t, v = 0.35, bus) { for (const k of [0, 0.011, 0.023]) hiss(t + k, k === 0.023 ? 0.14 : 0.012, v, 1350, "bandpass", 1.1, bus, 0.18); },
    hat(t, v = 0.12, bus) { hiss(t, 0.035, v, 8200, "highpass", 0.7, bus); },
    openhat(t, v = 0.1, bus) { hiss(t, 0.2, v, 7600, "highpass", 0.7, bus); },
    shaker(t, v = 0.07, bus) { hiss(t, 0.06, v, 5600, "bandpass", 0.9, bus); },
    crash(t, v = 0.22, bus) { hiss(t, 1.3, v, 5200, "highpass", 0.7, bus, 0.15); },
    sleigh(t, v = 0.05, bus) { for (const f of [5200, 6350, 7600, 9100]) { const g = env(t, 0.002, v, 0.11); osc(t, f, "square", g, t + 0.15, Math.random() * 20); out(g, bus); } },
    bass(t, m, d = 0.25, v = 0.34, bus) { const f = ac.createBiquadFilter(); f.type = "lowpass"; f.frequency.setValueAtTime(900, t); f.frequency.exponentialRampToValueAtTime(220, t + d); const g = env(t, 0.006, v, d); osc(t, mtof(m), "sawtooth", f, t + d + 0.1); osc(t, mtof(m), "sine", f, t + d + 0.1); f.connect(g); out(g, bus); },
    pluck(t, m, v = 0.2, d = 0.4, bus, wet = 0.25) { const f = ac.createBiquadFilter(); f.type = "lowpass"; f.frequency.setValueAtTime(mtof(m) * 7, t); f.frequency.exponentialRampToValueAtTime(mtof(m) * 1.4, t + d * 0.7); const g = env(t, 0.003, v, d); osc(t, mtof(m), "triangle", f, t + d + 0.1); osc(t, mtof(m), "sawtooth", f, t + d + 0.1, 6); f.connect(g); out(g, bus, wet); },
    bell(t, m, v = 0.16, d = 1, bus, wet = 0.4) { const f = mtof(m); [[1, 1, 1], [2.01, 0.45, 0.7], [3.02, 0.22, 0.4], [5.4, 0.1, 0.18]].forEach(([r, a, k]) => { const g = env(t, 0.002, v * a, d * k); osc(t, f * r, "sine", g, t + d * k + 0.1); out(g, bus, wet); }); },
    marimba(t, m, v = 0.3, bus, wet = 0.2) { const f = mtof(m), g = env(t, 0.002, v, 0.32); osc(t, f, "sine", g, t + 0.4); out(g, bus, wet); const h = env(t, 0.001, v * 0.35, 0.06); osc(t, f * 3.95, "sine", h, t + 0.1); out(h, bus); },
    ep(t, m, d = 0.6, v = 0.12, bus, wet = 0.2) { const f = mtof(m), g = env(t, 0.005, v, d); const o = osc(t, f, "sine", g, t + d + 0.1); const mg = env(t, 0.001, f * 1.4, d * 0.4); osc(t, f * 2, "sine", mg, t + d + 0.1); mg.connect(o.frequency); out(g, bus, wet); },
    pad(t, ms, d = 2, v = 0.05, bus, cut = 1400, wet = 0.35) { const f = ac.createBiquadFilter(); f.type = "lowpass"; f.frequency.value = cut; const g = ac.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(v, t + Math.min(0.35, d * 0.3)); g.gain.setValueAtTime(v, t + d * 0.75); g.gain.linearRampToValueAtTime(0.0001, t + d + 0.25); for (const m of ms) { osc(t, mtof(m), "sawtooth", f, t + d + 0.3, -7); osc(t, mtof(m), "sawtooth", f, t + d + 0.3, 8); } f.connect(g); out(g, bus, wet); },
    organ(t, ms, d = 1, v = 0.05, bus, wet = 0.45) { const g = ac.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(v, t + 0.02); g.gain.setValueAtTime(v, t + d - 0.03); g.gain.linearRampToValueAtTime(0.0001, t + d + 0.06); for (const m of ms) [[0.5, 0.5], [1, 1], [2, 0.6], [3, 0.3], [4, 0.28]].forEach(([r, a]) => { const x = ac.createGain(); x.gain.value = a; osc(t, mtof(m) * r, "sine", x, t + d + 0.1); x.connect(g); }); out(g, bus, wet); },
    // a little sliding voice, for dogs and cartoon noises
    voice(t, f1, f2, d = 0.15, v = 0.16, type = "triangle", bus) { const g = env(t, 0.012, v, d); osc(t, f1, type, g, t + d + 0.05, 0, f2, d * 0.8); out(g, bus || sfx, 0.12); },
    whoosh(t, d = 0.25, v = 0.14, f1 = 500, f2 = 3000, bus) { const s = ac.createBufferSource(); s.buffer = noise; const fl = ac.createBiquadFilter(); fl.type = "bandpass"; fl.Q.value = 1.4; fl.frequency.setValueAtTime(f1, t); fl.frequency.exponentialRampToValueAtTime(f2, t + d); const g = ac.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(v, t + d * 0.6); g.gain.linearRampToValueAtTime(0.0001, t + d); s.connect(fl).connect(g); out(g, bus || sfx); s.start(t, Math.random()); s.stop(t + d + 0.05); },
  };

  // ---------- timeline ----------
  let t0 = 0, queue = [], timer = 0, est = 0, lastP = 0, running = false;
  const LOOK = 0.16;
  function latency() { const l = ac ? (ac.outputLatency || ac.baseLatency || 0) : 0; return clamp(l, 0, 0.3); }
  function start(delay = 0.12) {
    stop(); t0 = ac.currentTime + delay; queue = []; est = -delay; lastP = performance.now() / 1000; running = true;
    timer = setInterval(pump, 25);
  }
  function stop() { running = false; clearInterval(timer); queue = []; }
  function pump() {
    if (!running || !ac || ac.state !== "running") return;
    const raw = ac.currentTime - t0;
    while (queue.length && queue[0].t < raw + LOOK) { const e = queue.shift(); if (e.t > raw - 0.12) try { e.fn(Math.max(ac.currentTime, t0 + e.t)); } catch (err) { console.error(err); } }
  }
  function at(t, fn) { let i = queue.length; while (i > 0 && queue[i - 1].t > t) i--; queue.splice(i, 0, { t, fn }); }
  // the time she is hearing right now, smoothed so drawing never jitters
  function now() {
    if (!ac || !running) return est;
    const p = performance.now() / 1000, dt = p - lastP; lastP = p;
    if (ac.state !== "running") return est;
    const raw = ac.currentTime - t0 - latency();
    est += dt; const e = raw - est;
    if (Math.abs(e) > 0.09) est = raw; else est += e * (1 - Math.exp(-dt * 5));
    return est;
  }
  function pause() { if (ac && ac.state === "running") ac.suspend(); }
  function resume() { lastP = performance.now() / 1000; return ac ? ac.resume() : Promise.resolve(); }

  // ---------- tapping: learns her phone's delay by itself ----------
  let off = clamp(store.get("tap", 0), -0.12, 0.4), errs = [];
  function tapTime(ev) {
    let age = ev && ev.timeStamp ? (performance.now() - ev.timeStamp) / 1000 : 0;
    if (!(age >= 0 && age < 0.25)) age = 0;
    return now() - age - off;
  }
  function learn(err) {
    errs.push(err); if (errs.length < 8) return;
    const m = errs.slice().sort((a, b) => a - b)[4]; errs = [];
    if (Math.abs(m) > 0.012) { off = clamp(off + clamp(m * 0.5, -0.03, 0.03), -0.12, 0.4); store.set("tap", off); }
  }

  // a tiny screen: tap along eight times, done
  function calibrate() {
    if (!init()) return Promise.resolve();
    return new Promise((res) => {
      const el = document.createElement("div"); el.className = "screen cal";
      el.innerHTML = '<div class="panel"><h2>听着拍子点</h2><p>跟着“嗒”点屏幕，点满 8 下就好。</p><div class="caldot"></div><p class="calnum">0 / 8</p><button class="btn ghost">算了</button></div>';
      document.body.appendChild(el);
      const dot = el.querySelector(".caldot"), num = el.querySelector(".calnum"), got = [], P = 0.6;
      start(0.5); for (let i = 0; i < 60; i++) at(i * P, (t) => I.rim(t, 0.5, sfx));
      let live = true;
      (function f() { if (!live) return; const k = ((now() % P) + P) % P / P; dot.style.transform = `scale(${1.25 - k * 0.35})`; requestAnimationFrame(f); })();
      const done = () => { live = false; stop(); el.remove(); removeEventListener("keydown", key); res(); };
      const tap = (ev) => {
        const t = tapTime(ev) + off; if (t < P * 1.5) return;
        let e = ((t % P) + P) % P; if (e > P * 0.75) e -= P; got.push(e); num.textContent = `${got.length} / 8`;
        if (got.length >= 8) { const s = got.slice().sort((a, b) => a - b); off = clamp((s[3] + s[4]) / 2, -0.12, 0.4); store.set("tap", off); errs = []; num.textContent = "好了"; setTimeout(done, 450); }
      };
      const key = (e) => { if (!e.repeat && (e.code === "Space" || e.key.length === 1)) { e.preventDefault(); tap(e); } };
      el.addEventListener("pointerdown", (e) => { if (e.target.closest("button")) return; e.preventDefault(); tap(e); });
      el.querySelector("button").onclick = done; addEventListener("keydown", key);
    });
  }

  function best(key, score) { const old = store.get("best-" + key, 0); if (score > old) { store.set("best-" + key, score); return { best: score, isNew: old > 0 || score > 0, old }; } return { best: old, isNew: false, old }; }
  function mute(on) { muted = on == null ? !muted : on; store.set("muted", muted); if (master) master.gain.setTargetAtTime(muted ? 0 : 0.82, ac.currentTime, 0.02); return muted; }
  const buzz = (ms) => { try { navigator.vibrate && navigator.vibrate(ms); } catch {} };

  window.Beat = {
    init, I, at, start, stop, now, pause, resume, tapTime, learn, calibrate, best, store, mute, buzz, mtof,
    get ac() { return ac; }, get t() { return ac ? ac.currentTime : 0; }, get sfx() { return sfx; }, get music() { return music; }, get verb() { return verb; }, get out() { return master; },
    get muted() { return muted; }, get offset() { return off; }, get running() { return running; },
    bus(gain = 1) { const g = ac.createGain(); g.gain.value = gain; g.connect(music); return g; },
    ctxTime(t) { return t0 + t; },
  };
})();

// 声音：切水果的音效、一段轻快的小曲、中文念单。手机里没有中文语音就不念，画面照样看得懂。
(() => {
  "use strict";
  let ac = null, out = null, bed = null, nb = null, muted = false, timer = 0, step = 0, hot = 0, nextT = 0, playing = false;
  try { muted = localStorage.getItem("fruit-salad-muted") === "1"; } catch {}
  function init() {
    try {
      if (!ac) { ac = new (window.AudioContext || window.webkitAudioContext)(); out = ac.createGain(); out.gain.value = muted ? 0 : 0.9; out.connect(ac.destination); bed = ac.createGain(); bed.gain.value = 0.5; bed.connect(out);
        nb = ac.createBuffer(1, Math.floor(ac.sampleRate * 0.7), ac.sampleRate); const d = nb.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
      if (ac.state === "suspended") ac.resume();
    } catch { ac = null; }
  }
  function tone(f, dur, type = "sine", v = 0.1, delay = 0, to = 0, bus) { if (!ac || muted) return; const t = ac.currentTime + delay, o = ac.createOscillator(), g = ac.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); if (to) o.frequency.exponentialRampToValueAtTime(to, t + dur); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(v, t + 0.012); g.gain.exponentialRampToValueAtTime(0.0001, t + dur); o.connect(g).connect(bus || out); o.start(t); o.stop(t + dur + 0.03); }
  function hiss(dur, v, f0, f1, q = 1.2, type = "bandpass", delay = 0) { if (!ac || muted) return; const t = ac.currentTime + delay, s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = nb; f.type = type; f.Q.value = q; f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1, t + dur); g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur); s.connect(f).connect(g).connect(out); s.start(t); s.stop(t + dur + 0.03); }
  const run = (fs, d, type, v, gap) => fs.forEach((f, i) => tone(f, d, type, v, i * gap));
  const sfx = {
    slice: () => { hiss(0.15, 0.24, 2600, 700, 1.4); tone(300, 0.12, "triangle", 0.1, 0.02, 130); },
    count: (n) => { const S = [523, 587, 659, 698, 784, 880, 988]; tone(S[(n - 1) % 7], 0.32, "triangle", 0.14, 0.05); tone(S[(n - 1) % 7] * 2, 0.2, "sine", 0.05, 0.05); },
    plop: () => tone(420, 0.1, "sine", 0.09, 0, 190), miss: () => { tone(330, 0.1, "sine", 0.09, 0, 420); tone(420, 0.14, "sine", 0.07, 0.1, 300); }, boing: () => tone(150, 0.22, "sine", 0.12, 0, 320),
    bell: () => { run([1319, 1760], 0.7, "sine", 0.12, 0.13); run([2637, 3520], 0.4, "sine", 0.03, 0.13); }, tick: () => tone(660, 0.09, "square", 0.04),
    yay: () => run([523, 659, 784, 1047], 0.26, "triangle", 0.11, 0.09), serve: () => run([392, 523, 659, 784, 1047], 0.3, "triangle", 0.1, 0.08),
    bark: () => { for (const d of [0, 0.2]) { tone(520, 0.12, "sawtooth", 0.1, d, 230); hiss(0.09, 0.12, 900, 400, 1, "bandpass", d); } }, whine: () => { tone(700, 0.4, "sine", 0.09, 0, 420); }, munch: () => { for (const d of [0, 0.16, 0.32]) hiss(0.09, 0.2, 1500, 500, 1, "bandpass", d); }, sneak: () => run([196, 220, 208], 0.14, "triangle", 0.1, 0.17),
    stop: () => { hiss(0.28, 0.3, 3200, 300, 2); tone(520, 0.4, "triangle", 0.12, 0, 90); },
    crack: () => { hiss(0.12, 0.4, 1200, 240, 0.9); tone(130, 0.2, "triangle", 0.22, 0, 60); },
    burst: () => { hiss(0.7, 0.5, 2200, 90, 0.7, "lowpass"); tone(110, 0.5, "triangle", 0.25, 0, 40); run([523, 659, 784, 1047, 1319], 0.4, "triangle", 0.1, 0.1); }, close: () => run([784, 659, 523, 392, 523], 0.5, "sine", 0.1, 0.2), multi: () => run([784, 988, 1175], 0.14, "square", 0.04, 0.06),
  };
  // small ukulele-like loop, 4 bars
  const CH = [[262, 330, 392, 523], [220, 262, 330, 440], [175, 262, 349, 440], [196, 247, 294, 392]], MEL = [659, 0, 784, 0, 659, 587, 523, 0, 440, 0, 523, 0, 659, 0, 587, 0, 523, 0, 698, 0, 659, 587, 523, 0, 494, 0, 587, 0, 784, 0, 0, 0];
  function pump() { if (!playing || !ac || ac.state !== "running") return; if (nextT < ac.currentTime) nextT = ac.currentTime + 0.05; while (nextT < ac.currentTime + 0.3) { const d = nextT - ac.currentTime, i = step % 32, c = CH[(i >> 3) % 4]; if (i % 8 === 0) tone(c[0] / 2, 0.45, "triangle", 0.11, d, 0, bed); if (i % 2) tone(c[1 + (i >> 1) % 3], 0.16, "triangle", 0.05, d, 0, bed); if (MEL[i] && (step >> 5) % 2) tone(MEL[i], 0.22, "sine", 0.05, d, 0, bed); if (hot > 0.35 && i % 4 === 2) hiss(0.05, 0.05 * hot, 5200, 3600, 1, "highpass", d); if (hot > 0.6 && i % 4 === 0) tone(120, 0.11, "sine", 0.16 * hot, d, 50, bed); nextT += 0.17 - hot * 0.06; step++; } }
  const beat = (e) => { hot = e; }; // 0 calm .. 1 crazy: faster, with drums
  function music(on) { playing = on; clearInterval(timer); if (on) { step = 0; timer = setInterval(pump, 90); } }

  // ---------- 念中文 ----------
  let voice = null, known = false; const has = "speechSynthesis" in window;
  function load() { if (!has) return; try { const vs = speechSynthesis.getVoices(); if (vs.length) known = true; const zh = vs.filter((v) => /^(zh|cmn)/i.test(v.lang) && !/HK|yue/i.test(v.lang)); voice = zh.find((v) => /CN|Hans/i.test(v.lang)) || zh[0] || null; } catch {} }
  if (has) { load(); try { speechSynthesis.addEventListener("voiceschanged", load); } catch {} }
  const canSpeak = () => has && (voice || !known); // list still empty: try anyway, the phone may still know Chinese
  function say(text, queue = false) {
    if (muted || !canSpeak()) return false;
    try { if (!queue) speechSynthesis.cancel(); const u = new SpeechSynthesisUtterance(text); u.lang = "zh-CN"; if (voice) u.voice = voice; u.rate = 0.92; u.pitch = 1.15; const duck = (v) => { if (ac && bed) bed.gain.setTargetAtTime(v, ac.currentTime, 0.08); }; u.onstart = () => duck(0.16); u.onend = u.onerror = () => duck(0.5); speechSynthesis.speak(u); return true; } catch { return false; }
  }
  const hush = () => { try { has && speechSynthesis.cancel(); } catch {} };
  function mute(on) { muted = on == null ? !muted : on; try { localStorage.setItem("fruit-salad-muted", muted ? "1" : "0"); } catch {} if (out) out.gain.value = muted ? 0 : 0.9; if (muted) hush(); return muted; }
  window.Sound = { init, sfx, music, beat, say, hush, mute, get muted() { return muted; }, canSpeak, noChinese: () => !has || (known && !voice), pause: () => { hush(); try { ac && ac.suspend(); } catch {} }, resume: () => { try { ac && ac.resume(); } catch {} } };
})();

// 音乐和音效：乐器都来自 ../lib/beat.js。疯的时候鼓点多，歇的时候只剩铃铛。
(() => {
  "use strict";
  const I = Beat.I, on = () => Beat.ac && !Voice.muted, X = () => Beat.sfx, run = (ms, gap, v, d) => ms.forEach((m, i) => I.bell(Beat.t + i * gap, m, v, d, X()));
  const SCALE = [72, 74, 76, 79, 81, 84, 86, 88, 91];
  const sfx = {
    come: () => run([84, 91], 0.09, 0.05, 0.6), star: (n) => { I.marimba(Beat.t, SCALE[(n - 1) % 9], 0.34, X()); run([84, 88, 91], 0.05, 0.09, 0.8); },
    jumpStar: () => run([72, 76, 79, 84, 88], 0.045, 0.13, 0.9), home: () => run([79, 76, 72], 0.12, 0.06, 0.8), hop: () => I.whoosh(Beat.t, 0.22, 0.09, 400, 2600),
    tiny: (n) => I.marimba(Beat.t, SCALE[n % 9] + (n % 2 ? 12 : 0), 0.16, X(), 0.1), boom: () => { I.kick(Beat.t, 0.4, X()); I.whoosh(Beat.t, 0.3, 0.16, 300, 4000); },
    shower: () => { run([96, 93, 91, 88, 86, 84, 81, 79], 0.06, 0.07, 0.9); I.sleigh(Beat.t + 0.1, 0.03, X()); },
    big: (n) => { I.kick(Beat.t, 0.5, X()); run([60 + n * 2, 67 + n * 2, 72 + n * 2], 0.03, 0.14, 0.7); },
    yay: () => { run([72, 76, 79, 84, 88, 91, 96], 0.06, 0.13, 1.1); I.crash(Beat.t + 0.3, 0.16, X()); }, giggle: () => { for (let i = 0; i < 5; i++) I.voice(Beat.t + i * 0.11, 620 + (i % 2) * 160, 760 + (i % 2) * 120, 0.08, 0.09); },
    end: () => run([84, 79, 76, 72, 67, 72], 0.28, 0.1, 1.8),
  };
  const last = {};
  function play(name, n) { if (!on() || !sfx[name]) return; const t = Beat.t; if (name === "tiny" && t - (last.tiny || 0) < 0.045) return; last[name] = t; try { sfx[name](n || 1); } catch (e) { console.error(e); } }

  const CH = [[48, [60, 64, 67]], [43, [59, 62, 67]], [45, [57, 60, 64]], [41, [57, 60, 65]]], PENTA = [72, 74, 76, 79, 81, 84], BT = 60 / 96;
  let nb = 0, bar = 0;
  const start = () => { Beat.init(); nb = 0; bar = 0; Beat.start(0.15); if (Beat.out) Beat.out.gain.value = Voice.muted ? 0 : 0.82; };
  // 提前两秒把音符排进声卡，画面卡一下音乐也不断；frozen = 木头人，音乐停住
  function pump(mood) {
    if (!Beat.running || !Beat.ac || Beat.ac.state !== "running") return;
    const look = mood === "wild" || mood === "frozen" ? 0.9 : 2.2, at = (t, fn) => { const x = Beat.ctxTime(t); if (x < Beat.t - 0.05) return; try { fn(Math.max(x, Beat.t)); } catch (e) { console.error(e); } };
    if (nb < Beat.now() - 0.3) nb = Math.ceil(Beat.now() / BT) * BT;
    while (nb < Beat.now() + look) { // 一拍一拍排
      const t = nb, k = bar % 4, c = CH[Math.floor(bar / 4) % 4], calm = mood === "calm"; nb += BT; bar++;
      if (mood === "frozen") { at(t, (x) => I.rim(x, 0.12)); continue; }
      if (k === 0) at(t, (x) => I.pad(x, c[1], BT * 4, 0.035, null, 1200));
      if (calm) { if (k % 2 === 0) at(t, (x) => I.bell(x, c[1][k ? 1 : 0] + 12, 0.05, 1.8)); continue; }
      if (k % 2 === 0) at(t, (x) => { I.kick(x, 0.45); I.bass(x, c[0], BT * 0.9, 0.17); }); else at(t, (x) => (mood === "wild" ? I.clap(x, 0.2) : I.rim(x, 0.12)));
      at(t + BT / 2, (x) => I.hat(x, mood === "wild" ? 0.09 : 0.05)); if (mood === "wild") { at(t, (x) => I.marimba(x, c[1][k % 3] + 12, 0.12)); at(t + BT / 2, (x) => { I.marimba(x, c[1][(k + 1) % 3] + 12, 0.09); if (k === 3) I.kick(x, 0.35); }); }
      if (Math.random() < 0.5) { const m = PENTA[Math.floor(Math.random() * 6)]; at(t + (Math.random() < 0.5 ? 0 : BT / 2), (x) => I.bell(x, m, 0.035, 1.2)); }
    }
  }
  Voice.onDuck = (d) => { try { if (Beat.ac && Beat.music) Beat.music.gain.setTargetAtTime(d ? 0.28 : 0.85, Beat.t, 0.1); } catch {} };
  window.KidSound = { play, start, pump, stop: () => { try { Beat.ac && Beat.stop(); } catch {} }, mute(m) { Voice.muted = m; if (Beat.out) Beat.out.gain.setTargetAtTime(m ? 0 : 0.82, Beat.t, 0.02); } };
})();

// Punch + duck detection for 克里拳馆.
// The page turns pose landmarks into simple per-hand features, in shoulder widths:
//   side: how far the wrist sits toward the body's middle (inward +)
//   up:   how far the wrist sits above its own shoulder (up +)
//   fwd:  how far the wrist sits in front of its shoulder, toward the camera (3D estimate)
//   ext:  straight-line shoulder→wrist length (3D estimate)
//   elev: how high the elbow sits compared with its shoulder (2D, up +); it rises on a straight punch
// A punch is a quick burst of wrist movement. We measure how far it travelled outward in each
// direction (counted from its furthest-back point, so a wind-up or a dip first doesn't hurt) and call
// the biggest one: forward = 直拳 (jab), inward = 勾拳 (hook), upward = 上勾拳 (uppercut).
// The camera judges depth poorly, so a straight punch also counts by the elbow lifting toward shoulder height.

export const CFG = {
  START_SPEED: 2.0,  // shoulder widths per second before a move counts as a punch starting
  END_SPEED: 0.9,    // the punch is over once the wrist slows down again
  MAX_MOVE: 0.5,     // seconds; a punch never takes longer than this
  MIN_OUT: 0.36,     // shoulder widths it must travel outward to count at all
  COOLDOWN: 0.18,    // seconds before the same hand can punch again
  W_JAB: 1.0, W_HOOK: 1.3, W_UPPER: 1.3,
  ACCEPT: 0.5,       // asked-for punch still counts if its score is at least this share of the best one
  DUCK_DROP: 0.42,   // head must drop this many shoulder widths below standing height
  DUCK_RESET: 0.22,  // and come back up above this before the next duck
};

export const TYPES = ["jab", "hook", "upper"];

export function classify(gain) {
  const s = Math.max(0, gain.side), u = Math.max(0, gain.up);
  const f = Math.max(0, gain.fwd, (gain.elev || 0) * 0.9 - 0.4 * s - 0.4 * u);
  const scores = {
    jab: f * CFG.W_JAB,
    hook: s * CFG.W_HOOK - 0.35 * u,
    upper: u * CFG.W_UPPER - 0.35 * s,
  };
  let type = "jab";
  for (const k of TYPES) if (scores[k] > scores[type]) type = k;
  return { type, scores, out: Math.max(s, u, f) };
}

// does a punch count as the asked-for type? (generous on purpose)
export function accepts(ev, wanted) {
  if (ev.type === wanted) return true;
  const best = Math.max(...TYPES.map((k) => ev.scores[k]));
  return ev.scores[wanted] > 0.18 && ev.scores[wanted] >= CFG.ACCEPT * best;
}

export class HandTracker {
  constructor(hand) { this.hand = hand; this.reset(); }
  reset() { this.hist = []; this.move = null; this.cool = 0; this.sm = null; }

  // sample nearest to `back` seconds ago
  back(t, back) {
    const h = this.hist; let s = h[0];
    for (const x of h) { if (t - x.t >= back) s = x; else break; }
    return s;
  }

  // f = { t (seconds), side, up, fwd, ext, elev }; returns a punch event or null
  push(raw) {
    const h = this.hist;
    if (h.length && raw.t - h[h.length - 1].t > 0.3) { h.length = 0; this.move = null; this.sm = null; }
    // light smoothing: tracking jitter shouldn't look like a punch
    const K = ["side", "up", "fwd", "ext", "elev"];
    if (!this.sm) this.sm = { ...raw };
    const f = { t: raw.t };
    for (const k of K) f[k] = this.sm[k] = this.sm[k] + ((raw[k] || 0) - this.sm[k]) * 0.6;
    h.push(f);
    while (h.length > 2 && f.t - h[0].t > 0.8) h.shift();
    const ref = this.back(f.t, 0.09), dt = f.t - ref.t;
    if (dt < 0.025) return null;
    const fw = (x) => Math.max(x.fwd, x.ext * 0.9);
    const speed = Math.hypot((f.side - ref.side) / dt, (f.up - ref.up) / dt, (fw(f) - fw(ref)) / dt, 0.8 * (f.elev - ref.elev) / dt);

    if (!this.move) {
      if (f.t < this.cool || speed < CFG.START_SPEED) return null;
      const st = this.back(f.t, 0.15);
      this.move = { lo: { ...st }, t0: f.t, peak: speed, peakT: f.t, side: 0, up: 0, fwd: 0, elev: 0 };
    }
    const m = this.move, lo = m.lo;
    for (const k of K) lo[k] = Math.min(lo[k], f[k]);
    m.side = Math.max(m.side, f.side - lo.side);
    m.up = Math.max(m.up, f.up - lo.up);
    m.fwd = Math.max(m.fwd, f.fwd - lo.fwd, (f.ext - lo.ext) * 0.9);
    m.elev = Math.max(m.elev, f.elev - lo.elev);
    if (speed > m.peak) { m.peak = speed; m.peakT = f.t; }
    // the elbow lifts during a hook's wind-up too, so on its own it only ends a move that has run a while
    const out = Math.max(m.side, m.up, m.fwd), outE = Math.max(out, f.t - m.t0 > 0.28 ? m.elev * 0.9 : 0);
    const done = (speed < CFG.END_SPEED && outE >= CFG.MIN_OUT) || f.t - m.t0 > CFG.MAX_MOVE;
    if (!done) return null;
    this.move = null;
    const c = classify(m);
    if (c.out < CFG.MIN_OUT) return null; // a shuffle or pulling the hand back, not a punch
    this.cool = f.t + CFG.COOLDOWN;
    return { hand: this.hand, type: c.type, scores: c.scores, t: m.peakT, gain: { side: m.side, up: m.up, fwd: m.fwd, elev: m.elev } };
  }
}

export class DuckTracker {
  constructor() { this.reset(); }
  reset() { this.base = null; this.down = false; this.downSince = 0; this.drop = 0; this.lastT = 0; }
  // y = head height on screen in shoulder widths (bigger = lower). Returns a duck event or null.
  push(t, y) {
    this.lastT = t;
    if (this.base == null) { this.base = y; return null; }
    const drop = y - this.base; this.drop = drop;
    if (!this.down) {
      if (drop > CFG.DUCK_DROP) { this.down = true; this.downSince = t; return { type: "duck", t }; }
      // follow slow drift (stepping closer or back), but not a duck on its way down
      if (drop < 0.15) this.base += (y - this.base) * (drop < 0 ? 0.08 : 0.03);
    } else {
      if (drop < CFG.DUCK_RESET) this.down = false;
      else if (t - this.downSince > 2.5) { this.base = y; this.down = false; } // she sat down or moved; start over
    }
    return null;
  }
  // head left the picture: if it was already on its way down, that was a duck
  lost(t) {
    if (!this.down && this.base != null && this.drop > 0.2 && t - this.lastT < 0.4) {
      this.down = true; this.downSince = t; this.drop = 0;
      return { type: "duck", t };
    }
    return null;
  }
}

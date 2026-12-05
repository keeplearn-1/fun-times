// Punch + duck detection for 克里拳馆.
//
// A phone camera judges depth poorly and usually sits lower or higher than the shoulders, so a
// straight punch toward it can look like the fist going UP on screen. Wrist travel alone is not
// enough, so each punch is told apart by what the whole arm does:
//   直拳 (jab):     the arm points at the camera, so on screen it looks SHORT (upper arm and forearm
//                   both shrink) and the elbow comes up off the ribs.
//   勾拳 (hook):    the forearm lies flat and sweeps across toward the middle; the elbow comes up.
//   上勾拳 (upper): the fist travels up while the elbow stays low by the ribs.
// Everything is measured in shoulder widths, on screen, with x = toward the body's middle and y = up.

export const CFG = {
  START_SPEED: 1.7,  // how fast (shoulder widths per second) a move must get to count as a punch starting
  END_SPEED: 0.8,    // the punch is over once the arm slows down again
  MAX_MOVE: 0.55,    // seconds; a punch never takes longer than this
  MIN_OUT: 0.3,      // how much the arm must change to count at all
  COOLDOWN: 0.15,    // seconds before the same hand can punch again
  MIN_SCORE: 0.22,   // the winning punch type needs at least this much evidence
  ACCEPT: 0.55,      // asked-for punch still counts if its score is at least this share of the best one
  DUCK_DROP: 0.42,   // head must drop this many shoulder widths below standing height
  DUCK_RESET: 0.22,  // and come back up above this before the next duck
};

export const TYPES = ["jab", "hook", "upper"];
const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);

// lm: image landmarks, wl: world landmarks (optional), P(i) -> {x, y} in screen pixels (mirrored),
// sw: shoulder width in screen pixels. Returns [screen-left arm, screen-right arm], each null if unseen.
export function readArms(lm, wl, P, sw, vis) {
  const ls = P(11), rs = P(12);
  const order = ls.x <= rs.x ? [[11, 12, 13, 15], [12, 11, 14, 16]] : [[12, 11, 14, 16], [11, 12, 13, 15]];
  const swW = wl ? Math.hypot(wl[11].x - wl[12].x, wl[11].y - wl[12].y, wl[11].z - wl[12].z) : 0;
  return order.map(([s, o, e, w]) => {
    if (vis(lm[w]) < 0.35) return null;
    const ps = P(s), po = P(o), pe = P(e), pw = P(w);
    // unit vectors: ix toward the other shoulder (inward), iy = up, at right angles to the shoulder line
    const L = Math.hypot(po.x - ps.x, po.y - ps.y) || 1, ix = [(po.x - ps.x) / L, (po.y - ps.y) / L];
    let iy = [ix[1], -ix[0]]; if (iy[1] > 0) iy = [-iy[0], -iy[1]];
    const proj = (a, b) => [((b.x - a.x) * ix[0] + (b.y - a.y) * ix[1]) / sw, ((b.x - a.x) * iy[0] + (b.y - a.y) * iy[1]) / sw];
    const elbowSeen = vis(lm[e]) > 0.3;
    const [side, up] = proj(ps, pw);
    const [ux, uy] = elbowSeen ? proj(ps, pe) : [0.1, -0.7];
    const [fx, fy] = elbowSeen ? proj(pe, pw) : [side - 0.1, up + 0.7];
    let fwd = 0, ext = 0;
    if (wl && swW > 0.05) { fwd = -(wl[w].z - wl[s].z) / swW; ext = Math.hypot(wl[w].x - wl[s].x, wl[w].y - wl[s].y, wl[w].z - wl[s].z) / swW; }
    return { side, up, ux, uy, fx, fy, fwd, ext, elbowSeen, pw, pe };
  });
}

// does a punch count as the asked-for type? (generous on purpose)
export function accepts(ev, wanted) {
  if (ev.type === wanted) return true;
  const best = Math.max(...TYPES.map((k) => ev.scores[k]));
  return ev.scores[wanted] > 0.2 && ev.scores[wanted] >= CFG.ACCEPT * best;
}

const K = ["side", "up", "ux", "uy", "fx", "fy", "fwd", "ext"];

export class HandTracker {
  constructor(hand) { this.hand = hand; this.Lu = 0.8; this.Lf = 0.72; this.reset(); }
  reset() { this.hist = []; this.move = null; this.cool = 0; this.sm = null; this.fast = false; this.ret = null; }

  back(t, back) {
    const h = this.hist; let s = h[0];
    for (const x of h) { if (t - x.t >= back) s = x; else break; }
    return s;
  }

  // raw = { t (seconds), side, up, ux, uy, fx, fy, fwd, ext }; returns a punch event or null
  push(raw) {
    const h = this.hist;
    if (h.length && raw.t - h[h.length - 1].t > 0.3) { h.length = 0; this.move = null; this.sm = null; }
    if (!this.sm) this.sm = { ...raw };
    const f = { t: raw.t };
    // light smoothing (same amount whatever the frame rate): tracking jitter shouldn't look like a punch
    const a = h.length ? 1 - Math.exp(-Math.max(0.005, raw.t - h[h.length - 1].t) / 0.045) : 1;
    for (const k of K) f[k] = this.sm[k] = this.sm[k] + ((raw[k] || 0) - this.sm[k]) * a;
    // her arm lengths on screen: the longest they've looked lately (arms at her sides, a hook).
    // Grows gently so a sudden long reading doesn't look like the arm moving.
    const lu = Math.hypot(f.ux, f.uy), lf = Math.hypot(f.fx, f.fy);
    const dtc = h.length ? Math.min(0.1, f.t - h[h.length - 1].t) : 0;
    this.Lu = Math.min(1.15, Math.max(0.62, this.Lu * (1 - 0.01 * dtc) + Math.max(0, lu - this.Lu) * 0.08));
    this.Lf = Math.min(1.05, Math.max(0.55, this.Lf * (1 - 0.01 * dtc) + Math.max(0, lf - this.Lf) * 0.08));
    // how much the forearm points at the camera: 0 = flat to the screen, 1 = straight at the lens
    f.fc = 1 - Math.min(1, lf / this.Lf);
    f.lowElbow = clamp01((-f.uy - 0.12) / 0.3);          // 1 = elbow down by the ribs
    f.flat = clamp01((f.fx - Math.abs(f.fy)) / this.Lf);  // forearm lying flat, pointing inward
    h.push(f);
    while (h.length > 2 && f.t - h[0].t > 0.8) h.shift();
    if (f.t - h[0].t < 0.3) return null; // just found her arm: wait for a steady picture
    const ref = this.back(f.t, 0.12), dt = f.t - ref.t;
    if (dt < 0.025) return null;
    const v = (k) => (f[k] - ref[k]) / dt;
    const speed = Math.hypot(v("side"), v("up"), 0.8 * v("uy"), 0.6 * v("ux"), 1.2 * v("fc"), 0.5 * v("fwd"));

    if (!this.move) {
      // two fast frames in a row, so one jumpy reading doesn't start a punch
      const fast = speed >= CFG.START_SPEED, was = this.fast; this.fast = fast;
      if (f.t < this.cool || !fast || !was) return null;
      const st = this.back(f.t, 0.18);
      this.move = { s: { ...st }, lo: { side: st.side, up: st.up }, t0: f.t, peak: speed, peakT: f.t, upLow: 0, inHigh: 0, out: 0, ext: 0, far: null, best: { jab: 0, hook: 0, upper: 0 } };
    }
    const m = this.move, s = m.s, lo = m.lo;
    lo.side = Math.min(lo.side, f.side); lo.up = Math.min(lo.up, f.up);
    const dIn = f.side - lo.side, dUp = f.up - lo.up;
    const dFc = Math.max(0, f.fc - s.fc), dElbow = Math.max(0, f.uy - s.uy), dFwd = Math.max(0, f.fwd - s.fwd, (f.ext - s.ext) * 0.9);
    // travel, remembered with how the elbow was doing at that moment
    m.upLow = Math.max(m.upLow, dUp * f.lowElbow);
    m.inHigh = Math.max(m.inHigh, dIn * (0.3 + 0.7 * (1 - f.lowElbow)));
    const ext = Math.hypot(dIn, dUp, 1.3 * dFc, 0.9 * dElbow, 0.6 * dFwd);
    if (ext > m.ext) { m.ext = ext; m.far = f; }
    m.out = Math.max(m.out, dIn, dUp, 1.3 * dFc, dFwd, 0.9 * dElbow);
    if (speed > m.peak) { m.peak = speed; m.peakT = f.t; }
    // while the arm is still out (not on its way back), keep the strongest evidence for each punch:
    //   直拳: forearm turns to point at the camera while the elbow comes up off the ribs
    //   勾拳: fist sweeps inward with the elbow up, forearm lying flat
    //   上勾拳: fist travels up while the elbow stays low
    if (ext >= 0.4 * m.ext) {
      const b = m.best;
      b.jab = Math.max(b.jab, 1.5 * dFc * (1 - 0.8 * f.lowElbow) + 0.4 * dFwd + 0.3 * dElbow * (1 - f.flat));
      b.hook = Math.max(b.hook, 0.9 * m.inHigh + 0.6 * f.flat - 0.8 * dFc * (1 - f.lowElbow));
      b.upper = Math.max(b.upper, 1.1 * m.upLow + 0.2 * f.lowElbow * clamp01(f.fy / this.Lf) - 0.8 * dFc * (1 - f.lowElbow) - 0.3 * f.flat);
    }
    const done = (speed < CFG.END_SPEED && m.out >= CFG.MIN_OUT && f.t - m.t0 > 0.08) || f.t - m.t0 > CFG.MAX_MOVE;
    if (!done) return null;
    this.move = null; this.fast = false;
    if (m.out < CFG.MIN_OUT) return null; // a shuffle, not a punch
    // pulling the arm back to where the last punch started from is not a new punch
    const r = this.ret, e = m.far || f;
    if (r && f.t < r.until) {
      const dist = (x) => Math.hypot(x.side - r.pose.side, x.up - r.pose.up, x.uy - r.pose.uy, 1.5 * (x.fc - r.pose.fc));
      if (dist(e) < 0.7 * dist(s)) return null;
    }
    const b = m.best;
    let type = "jab";
    for (const k of TYPES) if (b[k] > b[type]) type = k;
    if (b[type] < CFG.MIN_SCORE) return null;
    this.cool = f.t + CFG.COOLDOWN;
    this.ret = { pose: s, until: f.t + 0.7 };
    return { hand: this.hand, type, scores: { ...b }, t: m.peakT, peak: m.peak, out: m.out };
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

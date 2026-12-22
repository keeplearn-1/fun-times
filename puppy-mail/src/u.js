export const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
export const ss = (a, b, v) => { v = clamp((v - a) / (b - a), 0, 1); return v * v * (3 - 2 * v); };
export const lerp = (a, b, t) => a + (b - a) * t;
export const rng = (s) => () => { s |= 0; s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
export const srgb = (c) => c;
export function hz(x, y) { const r = Math.hypot(x, y + 0.3) / 3, k = clamp((Math.hypot(x, y) - 1.2) / 2, 0, 1); return -0.055 * (1 - Math.exp(-r * r)) + 0.07 * Math.sin(x * 0.62 + 1) * Math.cos(y * 0.55) * k + 0.03 * Math.sin(x * 1.7) * Math.sin(y * 1.5 + 2) * k; }

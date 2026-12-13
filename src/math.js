export const TAU = Math.PI * 2;
export const clamp = (v, lo = 0, hi = 1) => Math.max(lo, Math.min(hi, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const wrap = (v, d) => (v % d + d) % d;
export const angle = a => wrap(a + Math.PI, TAU) - Math.PI;
export const damp = (a, b, rate, dt) => lerp(a, b, 1 - Math.exp(-rate * dt));
export function smooth(a, b, x) {
  const t = clamp((x - a) / (b - a));
  return t * t * (3 - 2 * t);
}

// Deterministic scenery, identical in a live lap and a replay.
export function randomSequence(seed) {
  return () => {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

export function timeString(seconds) {
  if (seconds == null || !Number.isFinite(seconds)) return '--:--.---';
  const ms = Math.max(0, Math.floor(seconds * 1000 + 1e-6));
  return Math.floor(ms / 60000).toString().padStart(2, '0') + ':' +
    (Math.floor(ms / 1000) % 60).toString().padStart(2, '0') + '.' +
    (ms % 1000).toString().padStart(3, '0');
}

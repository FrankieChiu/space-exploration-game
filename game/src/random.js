// A small seeded random number generator (mulberry32): the same seed gives the
// same star system, which is what makes the screenshot scenes repeatable.
export function createRandom(seed) {
  let a = seed | 0;
  return function random() {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Keep an angle in (-PI, PI].
export function angleDiff(target, current) {
  let d = target - current;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d <= -Math.PI) d += Math.PI * 2;
  return d;
}
export function clamp(v, lo, hi) { return v < lo ? lo : v > hi ? hi : v; }
export function dist(ax, ay, bx, by) { return Math.hypot(ax - bx, ay - by); }
export function formatTime(seconds) {
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}
// Small helpers the reworked world uses: a seeded pick and range, and a lerp
// for anything that eases from one value to another.
export function randRange(rng, lo, hi) { return lo + rng() * (hi - lo); }
export function pick(rng, arr) { return arr[Math.floor(rng() * arr.length)]; }
export function lerp(a, b, t) { return a + (b - a) * t; }
// Easing helpers the renderer uses for fades and pulses: smoothstep for a
// soft in-out, and a triangle wave that rises and falls once per period.
export function smoothstep(t) { const x = clamp(t, 0, 1); return x * x * (3 - 2 * x); }
export function triangleWave(phase) { const x = phase - Math.floor(phase); return x < 0.5 ? x * 2 : 2 - x * 2; }
export function easeOutCubic(t) { const x = clamp(t, 0, 1); return 1 - (1 - x) * (1 - x) * (1 - x); }

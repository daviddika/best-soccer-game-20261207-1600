// Striker Sunset — seeded randomness and small math helpers.
// Deterministic: two generators built from the same seed produce the same
// sequence, which keeps replays, drills and shootouts reproducible.

export function clamp(value, min, max) {
  if (value < min) return min;
  if (value > max) return max;
  return value;
}

export function lerp(a, b, t) {
  return a + (b - a) * t;
}

export function dist(x1, y1, x2, y2) {
  const dx = x2 - x1;
  const dy = y2 - y1;
  return Math.sqrt(dx * dx + dy * dy);
}

export function angleTo(x1, y1, x2, y2) {
  return Math.atan2(y2 - y1, x2 - x1);
}

// Mulberry32 — a tiny, fast seeded generator with a good spread.
export function createRng(seed) {
  let state = (seed >>> 0) || 0x9e3779b9;
  function next() {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  function range(min, max) {
    return min + next() * (max - min);
  }
  function int(min, max) {
    // Inclusive on both ends, matching how the match code asks for dice.
    // Guard a reversed range so a caller typo cannot loop or return NaN.
    if (max < min) [min, max] = [max, min];
    return Math.floor(next() * (max - min + 1)) + min;
  }
  function pick(list) {
    if (!list || list.length === 0) return undefined;
    return list[Math.floor(next() * list.length)];
  }
  return { next, range, int, pick, random: next, seed };
}

export const createSeededRandom = createRng;
export const seededRandom = createRng;
export const makeRng = createRng;
export const Random = createRng;

export default createRng;

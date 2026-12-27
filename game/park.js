// The park as signed-distance shapes: one smooth poured-concrete plaza.
// The board, hands and head collide with these; tools/art meshes the very same
// function, so what you see is exactly what you ride.
import { Vector3 } from '../vendor/three.module.min.js';

export const AREA = { x: 24, z: 17 };
const { sqrt, abs, min, max, hypot } = Math;
const clamp = (v, a, b) => max(a, min(b, v));
const box = (x, y, z, hx, hy, hz, r = 0) => {
  const qx = abs(x) - hx + r, qy = abs(y) - hy + r, qz = abs(z) - hz + r, ox = max(qx, 0), oy = max(qy, 0), oz = max(qz, 0);
  return sqrt(ox * ox + oy * oy + oz * oz) + min(max(qx, qy, qz), 0) - r;
};
const smin = (a, b, k) => { const h = clamp(0.5 + 0.5 * (b - a) / k, 0, 1); return b + (a - b) * h - k * h * (1 - h); };
const smooth = t => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };

// ---- the pool: a deep bowl and a shallow bowl poured together
export const POOL = { center: [-4.4, -1], deep: { x: -9, z: -1, hx: 5.6, hz: 5.2, depth: 2.5, r: 2.72 }, shallow: { x: 1, z: -1, hx: 5.5, hz: 3.7, depth: 1.5, r: 1.72 } };
const basin = (b, x, y, z) => { const top = 4; return box(x - b.x, y - (top - b.depth) / 2, z - b.z, b.hx, (top + b.depth) / 2, b.hz, b.r); };
export const poolD = (x, y, z) => smin(basin(POOL.deep, x, y, z), basin(POOL.shallow, x, y, z), 1.5);

// ---- quarter pipes: a quarter circle swept along a path. t is distance in from the toe.
const pipe = (t, y, h, r, l) => max(box(t - l / 2, y - h / 2, 0, l / 2, h / 2, 1), r - hypot(t, y - r));
const runOf = (h, r) => sqrt(r * r - (r - h) * (r - h));
export const WAVE = { h: 1.9, r: 2.2, deck: 1.3, corner: 7, xEnd: 9, zEnd: 9 }; WAVE.run = runOf(WAVE.h, WAVE.r); WAVE.l = WAVE.run + WAVE.deck;
// distance in from the back and left edges, round the corner in one sweep
export const waveQ = (x, z) => { const a = x + AREA.x, b = z + AREA.z, c = WAVE.corner; return a < c && b < c ? max(0, c - hypot(c - a, c - b)) : min(a, b); };
const wave = (x, y, z) => max(pipe(WAVE.l - waveQ(x, z), y, WAVE.h, WAVE.r, WAVE.l), x - WAVE.xEnd, z - WAVE.zEnd);

export const FRONT = { x0: -13, x1: 3, h: 1.5, r: 1.9, deck: 1.2 }; FRONT.run = runOf(FRONT.h, FRONT.r); FRONT.l = FRONT.run + FRONT.deck; FRONT.toe = AREA.z - FRONT.l;
const front = (x, y, z) => max(pipe(z - FRONT.toe, y, FRONT.h, FRONT.r, FRONT.l), FRONT.x0 - x, x - FRONT.x1);

export const KICK = { x: 10.6, z: -1, w: 3.2, h: 0.72, r: 5 }; KICK.l = runOf(KICK.h, KICK.r);          // launches over the pool
const kick = (x, y, z) => max(pipe(KICK.x - x, y, KICK.h, KICK.r, KICK.l), abs(z - KICK.z) - KICK.w / 2);

export const DECK = { x0: 13.5, x1: AREA.x, z1: -9, h: 1.0 };                                             // raised end, reached by a soft bank
export const BANK = { x0: 18.6, x1: AREA.x, z0: -9, l: 4 };
const bank = (x, y, z) => { const t = 1 - (z - BANK.z0) / BANK.l, f = DECK.h * smooth(t), s = t > 0 && t < 1 ? DECK.h * 6 * t * (1 - t) / BANK.l : 0; return max((y - f) / sqrt(1 + s * s), BANK.x0 - x, BANK.z0 - 0.2 - z, z - BANK.z0 - BANK.l); };
const deck = (x, y, z) => box(x - (DECK.x0 + DECK.x1 + 1) / 2, y - DECK.h / 2, z - (DECK.z1 - AREA.z - 1) / 2, (DECK.x1 + 1 - DECK.x0) / 2, DECK.h / 2, (DECK.z1 + AREA.z + 1) / 2, 0.03);

export const HUMP = { x: 18.5, z: 2.6, rx: 3.4, h: 0.62 };                                                // a round roller to pop off
const hump = (x, y, z) => { const d = hypot(x - HUMP.x, z - HUMP.z) / HUMP.rx, f = d < 1 ? HUMP.h * (1 - smooth(d)) : 0; return (y - f) / 1.04; };

export const WALL = { x0: 8, x1: 22, h: 3.1, r: 1.25, t: 0.5 };                                          // wallride: floor curls up into a wall
const wall = (x, y, z) => { const q = AREA.z - WALL.t - z, c = y > WALL.r ? hypot(max(q, 0), y - WALL.r) : max(q - WALL.r, -y, WALL.r - hypot(q - WALL.r, y - WALL.r)); return max(min(c, max(q, y - WALL.h)), WALL.x0 - x, x - WALL.x1); };

// ---- crisp blocks
export const BLOCKS = [
  { id: 'ledge', x: 13.4, y: 0.2, z: -1.2, hx: 0.55, hy: 0.2, hz: 3.4 },
  ...[0, 1, 2, 3].map(i => ({ id: 'stair', x: 16, y: (0.8 - i * 0.2) / 2, z: -9 + 0.19 + i * 0.38, hx: 2.5, hy: (0.8 - i * 0.2) / 2, hz: 0.19 })),
];

export function terrain(x, y, z) {
  let d = max(min(y, hump(x, y, z)), -poolD(x, y, z));
  if (x < WAVE.xEnd + 1 && (x < -14 || z < -8)) d = min(d, wave(x, y, z));
  if (z > 11) d = min(d, front(x, y, z), wall(x, y, z));
  if (x > 7 && x < 12) d = min(d, kick(x, y, z));
  if (x > 13 && z < -4) d = min(d, bank(x, y, z), deck(x, y, z));
  return d;
}
export function sdf(x, y, z) {
  let d = min(terrain(x, y, z), AREA.x - abs(x), AREA.z - abs(z));
  for (const s of BLOCKS) d = min(d, box(x - s.x, y - s.y, z - s.z, s.hx, s.hy, s.hz, 0.015));
  return d;
}

// ---- things you can grind
const v = (x, y, z) => new Vector3(x, y, z);
function rim() {
  const pts = [], n = 180;
  for (let i = 0; i < n; i++) {
    const a = i / n * Math.PI * 2, c = Math.cos(a), s = Math.sin(a); let lo = 0, hi = 14;
    for (let k = 0; k < 40; k++) { const m = (lo + hi) / 2; poolD(POOL.center[0] + c * m, 0, POOL.center[1] + s * m) < 0 ? lo = m : hi = m; }
    pts.push(v(POOL.center[0] + c * lo, 0, POOL.center[1] + s * lo));
  }
  return pts;
}
function waveLip() {
  const q = WAVE.deck, c = WAVE.corner, X = -AREA.x, Z = -AREA.z, y = WAVE.h, pts = [v(WAVE.xEnd, y, Z + q)];
  for (let i = 0; i <= 14; i++) { const a = i / 14 * Math.PI / 2; pts.push(v(X + c - (c - q) * Math.sin(a), y, Z + c - (c - q) * Math.cos(a))); }
  pts.push(v(X + q, y, WAVE.zEnd)); return pts;
}
export const RAILS = [
  { name: 'flat rail', kind: 'tube', pts: [v(5.2, 0.4, 7.2), v(-1.8, 0.4, 7.2)] },
  { name: 'handrail', kind: 'tube', pts: [v(16, 1.42, -9.9), v(16, 1.42, -9.1), v(16, 0.46, -7.35), v(16, 0.46, -6.7)] },
  { name: 'ledge', kind: 'edge', pts: [v(12.86, 0.4, 2.2), v(12.86, 0.4, -4.6)] },
  { name: 'ledge', kind: 'edge', pts: [v(13.94, 0.4, 2.2), v(13.94, 0.4, -4.6)] },
  { name: 'coping', kind: 'coping', pts: waveLip() },
  { name: 'coping', kind: 'coping', pts: [v(FRONT.x0, FRONT.h, FRONT.toe + FRONT.run), v(FRONT.x1, FRONT.h, FRONT.toe + FRONT.run)] },
  { name: 'pool coping', kind: 'coping', loop: true, pts: rim() },
];
for (const r of RAILS) {
  if (r.loop) r.pts.push(r.pts[0].clone());
  r.at = [0];
  for (let i = 1; i < r.pts.length; i++) r.at.push(r.at[i - 1] + r.pts[i].distanceTo(r.pts[i - 1]));
  r.length = r.at.at(-1);
}
export function railPoint(r, s, pos, tan) {
  if (r.loop) s = ((s % r.length) + r.length) % r.length;
  let i = 1; while (i < r.at.length - 1 && r.at[i] < s) i++;
  tan.subVectors(r.pts[i], r.pts[i - 1]).normalize();
  pos.copy(r.pts[i - 1]).addScaledVector(tan, s - r.at[i - 1]);
}
const along = (a, b, L, x, y, z) => clamp(((x - a.x) * (b.x - a.x) + (y - a.y) * (b.y - a.y) + (z - a.z) * (b.z - a.z)) / (L * L), 0, 1);
const segD = (a, b, t, x, y, z) => hypot(x - a.x - (b.x - a.x) * t, y - a.y - (b.y - a.y) * t, z - a.z - (b.z - a.z) * t);
export function nearestRail(p, maxD) {
  let best = null, bd = maxD;
  for (const r of RAILS) for (let i = 1; i < r.pts.length; i++) {
    const a = r.pts[i - 1], b = r.pts[i], L = r.at[i] - r.at[i - 1], t = along(a, b, L, p.x, p.y, p.z), d = segD(a, b, t, p.x, p.y, p.z);
    if (d < bd) { bd = d; best = { rail: r, s: r.at[i - 1] + L * t, d }; }
  }
  return best;
}
// hands also hold on to the round rails; the board rides over them instead
export function handSdf(x, y, z) {
  let d = sdf(x, y, z);
  for (const r of RAILS) if (r.kind === 'tube') for (let i = 1; i < r.pts.length; i++) { const a = r.pts[i - 1], b = r.pts[i]; d = min(d, segD(a, b, along(a, b, r.at[i] - r.at[i - 1], x, y, z), x, y, z) - 0.035); }
  return d;
}
export function normal(f, p, out) {
  const e = 0.004, { x, y, z } = p;
  const a = f(x + e, y - e, z - e), b = f(x - e, y - e, z + e), c = f(x - e, y + e, z - e), d = f(x + e, y + e, z + e);
  out.set(a - b - c + d, -a - b + c + d, -a + b - c + d);
  return out.lengthSq() > 1e-12 ? out.normalize() : out.set(0, 1, 0);
}

export const SPAWN = { x: 20, z: 10.6, yaw: Math.PI / 2 };
export const DUCKS = [[12, 0.72, 10.4], [1.7, 1.15, 7.2], [13.4, 1.05, -1.2], [-9, -1.7, -1], [1, 1.5, -1], [-2, 2.65, -15.6], [-22.6, 2.65, 1], [16, 1.75, -8.2], [18.5, 1.6, 2.6], [15, 2.0, 15.6]];

// The park as signed-distance shapes. The board, hands and head collide with these;
// world.js draws the very same list and tools/art bakes light into it, so what you
// see is exactly what you ride and climb.
import { Vector3 } from '../vendor/three.module.min.js';
import { courseD, RAILS2 } from './course.js?v=26';
import { seaD, shoreD, WEST, SEA } from './wave.js?v=26';
import { placed, placedD, hillD, RAILS3, EAST } from './hill.js?v=26';

export const AREA = { x0: -24, x1: 66, z0: -17, z1: 51 };
const { sqrt, abs, min, max, hypot, sin, cos, PI, floor } = Math;
const clamp = (v, a, b) => max(a, min(b, v));
const box = (x, y, z, hx, hy, hz, r = 0) => {
  const qx = abs(x) - hx + r, qy = abs(y) - hy + r, qz = abs(z) - hz + r, ox = max(qx, 0), oy = max(qy, 0), oz = max(qz, 0);
  return sqrt(ox * ox + oy * oy + oz * oz) + min(max(qx, qy, qz), 0) - r;
};
const smin = (a, b, k) => { const h = clamp(0.5 + 0.5 * (b - a) / k, 0, 1); return b + (a - b) * h - k * h * (1 - h); };
export const smooth = t => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };
export const runOf = (h, r) => sqrt(r * r - (r - h) * (r - h));      // how far a quarter circle of radius r travels to reach height h
const v = (x, y, z) => new Vector3(x, y, z);

// ---- one function per kind of shape. tools/art/bake.c holds the same ten, in the same order
export const KIND = { box: 0, quarter: 1, slope: 2, hump: 3, wave: 4, wall: 5, pipe: 6, limb: 7, disc: 8, rock: 9 };
const quarterD = (t, y, h, r, l) => max(box(t - l / 2, y - h / 2, 0, l / 2, h / 2, 1), r - hypot(t, y - r));
export const waveQ = (a, b, c) => a < c && b < c ? max(0, c - hypot(c - a, c - b)) : min(a, b);
const F = [
  (p, x, y, z) => { x -= p[0]; z -= p[2]; return box(x * p[7] + z * p[8], y - p[1], z * p[7] - x * p[8], p[3], p[4], p[5], p[6]); },
  (p, x, y, z) => { x -= p[0]; z -= p[1]; return max(quarterD(x * p[2] + z * p[3], y - p[8], p[5], p[6], p[7]), abs(z * p[2] - x * p[3]) - p[4]); },
  (p, x, y, z) => { x -= p[0]; z -= p[1]; const t = (x * p[2] + z * p[3]) / p[6], f = p[7] + p[5] * smooth(t), s = t > 0 && t < 1 ? p[5] * 6 * t * (1 - t) / p[6] : 0; return max((y - f) / sqrt(1 + s * s), -t * p[6], (t - 1) * p[6], abs(z * p[2] - x * p[3]) - p[4]); },
  (p, x, y, z) => { const d = hypot(x - p[0], z - p[1]) / p[2]; return (y - (d < 1 ? p[3] * (1 - smooth(d)) : 0)) / 1.05; },
  (p, x, y, z) => { const a = (x - p[0]) * p[2], b = (z - p[1]) * p[3]; return max(quarterD(p[9] - waveQ(a, b, p[4]), y, p[7], p[8], p[9]), a - p[5], b - p[6]); },
  (p, x, y, z) => { x -= p[0]; z -= p[1]; const q = -(x * p[2] + z * p[3]), h = p[5], r = p[6], c = y > r ? hypot(max(q, 0), y - r) : max(q - r, -y, r - hypot(q - r, y - r)); return max(min(c, max(q, y - h)), -q - p[7], y - h, abs(z * p[2] - x * p[3]) - p[4]); },
  (p, x, y, z) => { x -= p[0]; z -= p[2]; const s = z * p[3] - x * p[4]; return max(abs(hypot(s, y - p[1]) - p[5] - p[6] / 2) - p[6] / 2, abs(x * p[3] + z * p[4]) - p[7]); },
  (p, x, y, z) => { const bx = p[3] - p[0], by = p[4] - p[1], bz = p[5] - p[2], ax = x - p[0], ay = y - p[1], az = z - p[2], t = clamp((ax * bx + ay * by + az * bz) / (bx * bx + by * by + bz * bz), 0, 1); return hypot(ax - bx * t, ay - by * t, az - bz * t) - p[6] - (p[7] - p[6]) * t; },
  (p, x, y, z) => { const a = hypot(x - p[0], z - p[2]) - p[3] + p[5], b = abs(y - p[1]) - p[4] + p[5]; return hypot(max(a, 0), max(b, 0)) + min(max(a, b), 0) - p[5]; },
  (p, x, y, z) => { x -= p[0]; y -= p[1]; z -= p[2]; const u = x * p[6] + z * p[7], w = z * p[6] - x * p[7], k = hypot(u / p[3], y / p[4], w / p[5]), g = hypot(u / p[3] ** 2, y / p[4] ** 2, w / p[5] ** 2); return k < 0.05 ? -min(p[3], p[4], p[5]) : k * (k - 1) / g * 0.92; },
];
export const SHAPES = [], RAILS = [];
// look: colour name and surface kind for world.js. ground: lit by the map seen from above
const add = (kind, p, b, look = {}) => { const s = { kind, p, b, ...look, d: F[kind] }; SHAPES.push(s); return s; };
const rail = (kind, name, pts, extra = {}) => RAILS.push({ kind, name, pts, ...extra });

const block = (x0, x1, y0, y1, z0, z1, look = {}, r = 0.015) => add(KIND.box, [(x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2, (x1 - x0) / 2, (y1 - y0) / 2, (z1 - z0) / 2, r, 1, 0], [x0, x1, y1, z0, z1], { c: 'white', s: 4, ...look });
const turned = (x, y, z, hx, hy, hz, yaw, look = {}, r = 0.03) => { const e = hypot(hx, hz); return add(KIND.box, [x, y, z, hx, hy, hz, r, cos(yaw), sin(yaw)], [x - e, x + e, y + hy, z - e, z + e], { c: 'wood', s: 9, ...look }); };
const oriented = (ox, oz, dx, dz, w, l, y1) => { const a = [ox - dz * w, oz + dx * w], b = [ox + dz * w, oz - dx * w], c = [a[0] + dx * l, a[1] + dz * l], d = [b[0] + dx * l, b[1] + dz * l], X = [a, b, c, d].map(q => q[0]), Z = [a, b, c, d].map(q => q[1]); return [min(...X), max(...X), y1, min(...Z), max(...Z)]; };
// a ramp: toe line centre, the way you climb it, half width, height, radius, deck on top
function quarter(ox, oz, dx, dz, w, h, r, deck, look = {}, y0 = 0) {
  const run = runOf(h, r), l = run + deck; if (deck > 0) rail('coping', 'coping', [v(ox + dx * run - dz * w, y0 + h, oz + dz * run + dx * w), v(ox + dx * run + dz * w, y0 + h, oz + dz * run - dx * w)]);
  return add(KIND.quarter, [ox, oz, dx, dz, w, h, r, l, y0], oriented(ox, oz, dx, dz, w, l, y0 + h), { c: 'ramp', s: 3, ground: true, deck, ...look });
}
const slope = (ox, oz, dx, dz, w, h, l, look = {}, y0 = 0) => add(KIND.slope, [ox, oz, dx, dz, w, h, l, y0], oriented(ox, oz, dx, dz, w, l, y0 + h), { c: 'ramp', s: 1, ground: true, ...look });
const hump = (x, z, r, h) => add(KIND.hump, [x, z, r, h], [x - r, x + r, h, z - r, z + r], { c: 'ramp', s: 1, ground: true });
const limb = (a, b, ra, rb, look = {}) => { const m = max(ra, rb); return add(KIND.limb, [...a, ...b, ra, rb], [min(a[0], b[0]) - m, max(a[0], b[0]) + m, max(a[1], b[1]) + m, min(a[2], b[2]) - m, max(a[2], b[2]) + m], { c: 'bark', s: 8, ...look }); };
const disc = (x, y, z, R, hy, look = {}) => add(KIND.disc, [x, y, z, R, hy, 0.03], [x - R, x + R, y + hy, z - R, z + R], { c: 'wood', s: 9, ...look });
const rock = (x, y, z, rx, ry, rz, yaw = 0) => { const e = max(rx, rz); return add(KIND.rock, [x, y, z, rx, ry, rz, cos(yaw), sin(yaw)], [x - e, x + e, y + ry, z - e, z + e], { c: 'rock', s: 10 }); };
const ledge = (x0, x1, z0, z1, h, look = {}, y0 = 0) => { block(x0, x1, y0, y0 + h, z0, z1, look, 0.012); const y = y0 + h; x1 - x0 > z1 - z0 ? [z0, z1].forEach(z => rail('edge', 'ledge', [v(x0, y, z), v(x1, y, z)])) : [x0, x1].forEach(x => rail('edge', 'ledge', [v(x, y, z0), v(x, y, z1)])); };
// one long wave of concrete round a corner of the park
function wave(px, pz, sx, sz, c, aEnd, bEnd, h, r, deck) {
  const l = runOf(h, r) + deck, X = a => px + sx * a, Z = b => pz + sz * b, x = [px, X(aEnd)], z = [pz, Z(bEnd)], pts = [v(X(aEnd), h, Z(deck))];
  for (let i = 0; i <= 14; i++) { const a = i / 14 * PI / 2; pts.push(v(X(c - (c - deck) * sin(a)), h, Z(c - (c - deck) * cos(a)))); } pts.push(v(X(deck), h, Z(bEnd))); rail('coping', 'coping', pts);
  return add(KIND.wave, [px, pz, sx, sz, c, aEnd, bEnd, h, r, l], [min(...x), max(...x), h, min(...z), max(...z)], { c: 'ramp', s: 3, ground: true, deck, only: (qx, qz) => waveQ((qx - px) * sx, (qz - pz) * sz, c) < l + 1.7 });
}
export const WALLS = [];
function wallride(ox, oz, dx, dz, w, h, r, T) { const s = add(KIND.wall, [ox, oz, dx, dz, w, h, r, T], oriented(ox - dx * r, oz - dz * r, dx, dz, w, r + T, h), { c: 'ramp', s: 3 }); WALLS.push(s); return s; }
export function wallAt(p) { for (const { p: w } of WALLS) { const x = p.x - w[0], z = p.z - w[1], q = -(x * w[2] + z * w[3]); if (q > -0.1 && q < 1.9 && abs(z * w[2] - x * w[3]) < w[4] + 0.1 && p.y < w[5] - 0.04) return w; } return null; }

// ================================================================ the pools
const basin = (b, x, y, z) => box(x - b.x, y - (4 - b.depth) / 2, z - b.z, b.hx, (4 + b.depth) / 2, b.hz, b.r);
const pool = (cx, cz, k, ...basins) => ({ center: [cx, cz], k, basins, b: [min(...basins.map(b => b.x - b.hx)) - 1, max(...basins.map(b => b.x + b.hx)) + 1, min(...basins.map(b => b.z - b.hz)) - 1, max(...basins.map(b => b.z + b.hz)) + 1], d: (x, y, z) => basins.reduce((d, b) => d == null ? basin(b, x, y, z) : smin(d, basin(b, x, y, z), k), null) });
export const POOLS = [
  pool(-4.4, -1, 1.5, { x: -9, z: -1, hx: 5.6, hz: 5.2, depth: 2.5, r: 2.72 }, { x: 1, z: -1, hx: 5.5, hz: 3.7, depth: 1.5, r: 1.72 }),
  pool(45.6, 4.4, 2, { x: 50, z: 4.8, hx: 6.6, hz: 6, depth: 3.1, r: 3.3 }, { x: 40.6, z: 3.4, hx: 6, hz: 4.3, depth: 1.7, r: 1.95 }),
];
export const poolD = (x, y, z) => { let d = 9; for (const q of POOLS) if (x > q.b[0] && x < q.b[1] && z > q.b[2] && z < q.b[3]) d = min(d, q.d(x, y, z)); return d; };

// ================================================================ west: the pool plaza
wave(AREA.x0, AREA.z0, 1, 1, 7, 33, 26, 1.9, 2.2, 1.3);
quarter(-5, 14.14, 0, 1, 8, 1.5, 1.9, 1.2);                                                   // ridge with a ramp on both sides
quarter(-5, 19.65, 0, -1, 8, 1.5, 1.9, 1.2);
quarter(10.6, -1, -1, 0, 1.6, 0.72, 5, 0, { back: 'coral' });                                 // launches over the pool
wallride(15, 16.75, 0, 1, 7, 3.1, 1.25, 0.25); wallride(15, 17.25, 0, -1, 7, 3.1, 1.25, 0.25);
hump(18.5, 2.6, 3.4, 0.62);
ledge(12.85, 13.95, -4.6, 2.2, 0.4);
block(13.5, 24, 0, 1, -17.5, -9, { deck: true, c: 'white' }, 0.03);
slope(21.3, -5, 0, -1, 2.7, 1, 4); slope(28, -13, -1, 0, 4, 1, 4);                             // soft banks up to it
for (let i = 0; i < 4; i++) block(13.5, 18.5, 0, 0.8 - i * 0.2, -9 + i * 0.38, -9 + (i + 1) * 0.38, { c: 'ramp', stair: true }, 0.012);
rail('tube', 'flat rail', [v(5.2, 0.4, 7.2), v(-1.8, 0.4, 7.2)], { legs: [0.115, 0.5, 0.885] });
rail('tube', 'handrail', [v(16, 1.42, -9.9), v(16, 1.42, -9.1), v(16, 0.46, -7.35), v(16, 0.46, -6.7)], { legs: [0.14, 0.52, 0.93] });

// ================================================================ east: the big drop, the big bowl, the full pipe
export const TOWER = { x0: 60.6, x1: 66, z0: -16, z1: -9, h: 5.6 };
block(TOWER.x0, TOWER.x1 + 0.6, 0, TOWER.h, TOWER.z0 - 1.6, TOWER.z1, { deck: true }, 0.03);
slope(47, -12.5, 1, 0, 2.6, 5.6, 13.6, { side: true });
quarter(43.2, -12.5, -1, 0, 2.2, 1.25, 5.2, 0, { back: 'coral' });
block(33.6, 35.6, 0, 1.25, -15.1, -9.9, { deck: true }, 0.03); slope(28.6, -12.5, 1, 0, 2.6, 1.25, 5, { side: true });
for (const [z, y] of [[-9, 1.1], [-9, 2.3], [-9, 3.5], [-9, 4.7]]) block(61.2 + (y * 1.7) % 1.9, 63.4 + (y * 1.7) % 1.9, y - 0.09, y, z, z + 0.62, { c: 'coral' }, 0.02);      // steps up the tower
export const PIPE = add(KIND.pipe, [61.4, 2.4, 3.2, 0, 1, 2.4, 0.26, 6.6], [58.7, 64.1, 5.1, -3.4, 9.8], { c: 'ramp', s: 3 });
for (const z of [-1.6, 3.2, 8]) for (const s of [-1, 1]) turned(61.4 + s * 2.05, 0.55, z, 0.42, 0.56, 0.3, 0, { c: 'white', s: 4 }, 0.03);
rail('tube', 'pipe rail', [v(57.7, 0.42, -4.2), v(57.7, 0.42, 9.6)], { legs: [0.06, 0.35, 0.65, 0.94] });
hump(33.6, -3.4, 3.2, 0.7);

// ================================================================ south east: the street and the rooftops
wave(AREA.x1, AREA.z1, -1, -1, 8, 27, 34, 2.5, 2.7, 1.4);
export const PLAZA = { x0: 20, x1: 31, z0: 27.5, z1: 39.5, h: 1.2 };
block(PLAZA.x0, PLAZA.x1, 0, PLAZA.h, PLAZA.z0, PLAZA.z1, { deck: true }, 0.03);
slope(25.5, 22.5, 0, 1, 5.5, 1.2, 5, { side: true });
for (let i = 0; i < 6; i++) block(31 + i * 0.4, 31 + (i + 1) * 0.4, 0, 1 - i * 0.2, 31, 36, { c: 'ramp', stair: true }, 0.012);
for (const z of [30.3, 36]) { const n = 5; for (let i = 0; i < n; i++) block(30.2 + i * 0.75, 30.95 + i * 0.75, 0, 1.62 - i * 0.27, z, z + 0.7, { stair: true }, 0.012); for (const e of [z, z + 0.7]) rail('edge', 'hubba', [v(30.2, 1.64, e), v(30.9, 1.62, e), v(33.95, 0.54, e)]); }
rail('tube', 'handrail', [v(29.9, 1.62, 33.5), v(31, 1.62, 33.5), v(33.4, 0.46, 33.5), v(34.4, 0.46, 33.5)], { legs: [0.06, 0.5, 0.94] });
ledge(22, 28.4, 35.4, 36.4, 0.4, {}, 1.2);
block(38.5, 44.5, 0, 0.22, 29, 31.6, { c: 'coral' }, 0.012); for (const z of [29, 31.6]) rail('edge', 'ledge', [v(38.5, 0.22, z), v(44.5, 0.22, z)]);
ledge(40, 50, 23.6, 24.7, 0.45); ledge(46.5, 47.6, 33.5, 41, 0.5);
rail('tube', 'kink rail', [v(38, 0.42, 36.4), v(40.4, 0.95, 36.4), v(43, 0.95, 36.4), v(45.2, 0.42, 36.4)], { legs: [0.08, 0.34, 0.66, 0.92] });
rail('tube', 'long rail', [v(52.6, 0.4, 20), v(52.6, 0.4, 32)], { legs: [0.05, 0.35, 0.65, 0.95] });
hump(54, 37.5, 4, 0.95); quarter(37.6, 44.6, 0, 1, 2.4, 1.1, 3, 0, { back: 'mustard' });
export const HOUSES = [[16, 21, 44.4, 51, 2.5], [22.6, 27.2, 45, 51, 3.9], [28.8, 33.4, 46, 51, 5.4], [14.4, 18.6, 34.6, 40.4, 3.2]];
HOUSES.forEach(([x0, x1, z0, z1, h], i) => { block(x0, x1, 0, h, z0, z1, { house: true }, 0.03); block(x0 - 0.14, x1 + 0.14, h, h + 0.3, z0 - 0.14, z1 + 0.14, { c: ['coral', 'teal', 'mustard', 'teal'][i] }, 0.04); if (i < 3) block(x0 + 0.7, x1 - 0.7, h * 0.52, h * 0.52 + 0.1, z0 - 0.9, z0, { c: ['teal', 'mustard', 'coral'][i] }, 0.02); });

// ================================================================ south west: the jungle, for climbing
export const JUNGLE = { x0: -24, x1: 11.5, z0: 23.5, z1: 51 };
export const TREES = [[-16, 29, 0.95, 12], [-5.5, 32.5, 0.8, 11], [4.5, 28.6, 0.7, 9.6], [-17.5, 40.5, 0.85, 11.6], [-7, 43, 1.0, 13], [4.6, 40.5, 0.8, 11]];
export const LEAVES = [];         // clouds of leaves: [x, y, z, radius, height]
TREES.forEach(([x, z, r, h], i) => {
  const top = [x + sin(i * 2.1) * 0.8, h * 0.72, z + cos(i * 1.3) * 0.8]; limb([x, -0.3, z], top, r, r * 0.55); for (let k = 0; k < 5; k++) { const a = k * 1.257 + i, R = r * 1.9; limb([x + cos(a) * r * 0.55, 0.62, z + sin(a) * r * 0.55], [x + cos(a) * R, -0.05, z + sin(a) * R], r * 0.34, r * 0.16); }      // roots
  LEAVES.push([top[0], h * 0.86, top[2], 2.9, 1.7]);
  for (let k = 0; k < 6; k++) { const a = k * 2.4 + i * 0.9, y = h * (0.25 + k * 0.085), L = 2.5 + (k * 37 + i * 13) % 10 * 0.13, u = y / (h * 0.72), bx = x + (top[0] - x) * u, bz = z + (top[2] - z) * u, e = [bx + cos(a) * L, y + 0.5 + (k % 3) * 0.3, bz + sin(a) * L]; limb([bx, y, bz], e, 0.17, 0.085); if (k > 1) LEAVES.push([e[0], e[1] + 0.45, e[2], 1.35 + (k % 2) * 0.35, 0.85]); }
});
export const DECKS = [[0, 2.6, 2.1], [1, 3.9, 2.0], [3, 3.3, 2.0], [4, 5.2, 2.3], [5, 3.0, 1.9], [2, 5.0, 1.7]].map(([t, y, R]) => { const [x, z, , h] = TREES[t], u = y / (h * 0.72), cx = x + sin(t * 2.1) * 0.8 * u, cz = z + cos(t * 1.3) * 0.8 * u; disc(cx, y, cz, R, 0.08); return [cx, y, cz, R]; });
// plank bridges between the tree houses
for (const [a, b] of [[0, 1], [1, 3], [3, 4], [1, 5], [0, 2]]) { const A = DECKS[a], B = DECKS[b], dx = B[0] - A[0], dz = B[2] - A[2], L = hypot(dx, dz), ux = dx / L, uz = dz / L, s = A[3] - 0.15, e = L - B[3] + 0.15, n = Math.round((e - s) / 0.62); for (let i = 0; i <= n; i++) { const t = i / n, q = s + (e - s) * t; turned(A[0] + ux * q, A[1] + (B[1] - A[1]) * t - sin(t * PI) * 0.45, A[2] + uz * q, 0.23, 0.035, 0.52, Math.atan2(uz, ux), {}, 0.015); } }
for (const [x, y, z, a, b, c, w] of [[-21, 0.3, 26, 1.6, 1.3, 1.2, 0.4], [-19.6, 0.1, 24.9, 0.9, 0.8, 1.1, 1.2], [-11.4, 0.3, 26.6, 1.2, 1.0, 1.5, 0.9], [-0.6, 0.4, 36.8, 1.8, 1.7, 1.5, 0.3], [0.9, 0.2, 38.4, 1.0, 1.0, 1.2, 1.4], [-12.4, 0.6, 37.2, 1.7, 2.3, 1.6, 0.8], [-14, 0.2, 35.6, 1.1, 0.9, 1.0, 0.1], [9.4, 0.3, 34.6, 1.3, 1.5, 1.4, 0.7], [-21.6, 0.5, 34.4, 1.7, 1.9, 1.9, 0.2], [-22, 0.4, 47.6, 2.0, 2.6, 1.8, 0.5], [-13.6, 0.2, 48.6, 1.8, 1.4, 1.5, 0.2], [0.4, 0.3, 47.8, 2.1, 2.2, 1.7, 0.9], [9.2, 0.3, 47.6, 1.6, 1.8, 1.9, 0.4]]) rock(x, y, z, a, b, c, w);
limb([-3.4, 0.42, 26.2], [1.2, 0.5, 25.4], 0.52, 0.44, { log: true });                         // fallen log
rail('tube', 'monkey bar', [v(-11.2, 2.5, 30.2), v(-9.2, 2.5, 30.8)]); rail('tube', 'monkey bar', [v(8.6, 2.5, 30.4), v(11.6, 2.5, 33.6)], { legs: [0.02, 0.98] });

// ================================================================ fast lookup: which shapes are near each patch of ground
const CELL = 3, REACH = 1.7, NX = Math.ceil((AREA.x1 - AREA.x0 + 8) / CELL), NZ = Math.ceil((AREA.z1 - AREA.z0 + 8) / CELL), GX = AREA.x0 - 4, GZ = AREA.z0 - 4;
const CELLS = Array.from({ length: NX * NZ }, () => []), GROUND = Array.from({ length: NX * NZ }, () => []);
for (const s of SHAPES) for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) {
  const x = GX + i * CELL, z = GZ + j * CELL; if (x > s.b[1] + REACH || x + CELL < s.b[0] - REACH || z > s.b[4] + REACH || z + CELL < s.b[3] - REACH) continue;
  if (s.only) { let near = false; for (let a = 0; a <= 4; a++) for (let b = 0; b <= 4; b++) near ||= s.only(x + a * CELL / 4, z + b * CELL / 4); if (!near) continue; }
  if (s.kind !== KIND.hump) CELLS[j * NX + i].push(s); else GROUND[j * NX + i].push(s);
}
const cell = (x, z) => { const i = floor((x - GX) / CELL), j = floor((z - GZ) / CELL); return i < 0 || j < 0 || i >= NX || j >= NZ ? -1 : j * NX + i; };
// exact near a surface, never more than 1.7 m away from one
function solid(x, y, z) {
  let d = y; const c = cell(x, z); if (c >= 0) for (const s of GROUND[c]) d = min(d, s.d(s.p, x, y, z));
  if (y < 1.7) { const q = poolD(x, y, z); if (q < 2) d = max(d, -q); }
  if (c >= 0) for (const s of CELLS[c]) if (y < s.b[2] + REACH) { const k = s.d(s.p, x, y, z); if (k < d) d = k; }
  if (placed.n) d = min(d, placedD(x, y, z)); return min(d, REACH);
}
const NORTH = -40;                 // beyond this lies the obstacle course
export const sdf = (x, y, z) => SEA.on || x < WEST ? SEA.beach ? shoreD(x, y, z) : seaD(x, y, z) : x > EAST ? hillD(x, y, z) : z < NORTH ? courseD(x, y, z) : min(solid(x, y, z), x - AREA.x0, AREA.x1 - x, z - AREA.z0, AREA.z1 - z);      // the edge of the park is a wall you can bump into

// ================================================================ things you can grind
function rim(q) {
  const pts = [], n = 200, [cx, cz] = q.center;
  for (let i = 0; i < n; i++) {
    const a = i / n * PI * 2, c = cos(a), s = sin(a); let lo = 0, hi = 16;
    for (let k = 0; k < 40; k++) { const m = (lo + hi) / 2; q.d(cx + c * m, 0, cz + s * m) < 0 ? lo = m : hi = m; }
    pts.push(v(cx + c * lo, 0, cz + s * lo));
  }
  return pts;
}
for (const q of POOLS) { q.rim = rim(q); rail('coping', 'pool coping', q.rim.slice(), { loop: true }); }
RAILS.push(...RAILS2, ...RAILS3);
const measure = r => {
  if (r.loop) r.pts.push(r.pts[0].clone());
  r.at = [0]; for (let i = 1; i < r.pts.length; i++) r.at.push(r.at[i - 1] + r.pts[i].distanceTo(r.pts[i - 1])); r.length = r.at.at(-1);
  const X = r.pts.map(p => p.x), Z = r.pts.map(p => p.z); r.b = [min(...X), max(...X), min(...Z), max(...Z)]; return r;
};
RAILS.forEach(measure); export const addRail = r => RAILS.push(measure(r)), dropRail = r => { const i = RAILS.indexOf(r); if (i >= 0) RAILS.splice(i, 1); };
const TUBES = RAILS.filter(r => r.kind === 'tube');
export function railPoint(r, s, pos, tan) {
  if (r.loop) s = ((s % r.length) + r.length) % r.length;
  let i = 1; while (i < r.at.length - 1 && r.at[i] < s) i++;
  tan.subVectors(r.pts[i], r.pts[i - 1]).normalize();
  pos.copy(r.pts[i - 1]).addScaledVector(tan, s - r.at[i - 1]);
}
const along = (a, b, L, x, y, z) => clamp(((x - a.x) * (b.x - a.x) + (y - a.y) * (b.y - a.y) + (z - a.z) * (b.z - a.z)) / (L * L), 0, 1);
const segD = (a, b, t, x, y, z) => hypot(x - a.x - (b.x - a.x) * t, y - a.y - (b.y - a.y) * t, z - a.z - (b.z - a.z) * t);
const far = (r, x, z, m) => x < r.b[0] - m || x > r.b[1] + m || z < r.b[2] - m || z > r.b[3] + m;
export function nearestRail(p, maxD) {
  let best = null, bd = maxD;
  for (const r of RAILS) if (!far(r, p.x, p.z, maxD)) for (let i = 1; i < r.pts.length; i++) {
    const a = r.pts[i - 1], b = r.pts[i], L = r.at[i] - r.at[i - 1], t = along(a, b, L, p.x, p.y, p.z), d = segD(a, b, t, p.x, p.y, p.z);
    if (d < bd) { bd = d; best = { rail: r, s: r.at[i - 1] + L * t, d }; }
  }
  return best;
}
// hands also hold on to the round rails; the board rides over them instead
export function handSdf(x, y, z) {
  let d = !SEA.on && z >= NORTH && x <= EAST && x >= WEST && y > 2.7 ? solid(x, y, z) : sdf(x, y, z);       // but not one you can climb
  for (const r of TUBES) if (!far(r, x, z, 0.5)) for (let i = 1; i < r.pts.length; i++) { const a = r.pts[i - 1], b = r.pts[i]; d = min(d, segD(a, b, along(a, b, r.at[i] - r.at[i - 1], x, y, z), x, y, z) - 0.035); }
  return d;
}
export function normal(f, p, out) {
  const e = 0.004, { x, y, z } = p;
  const a = f(x + e, y - e, z - e), b = f(x - e, y - e, z + e), c = f(x - e, y + e, z - e), d = f(x + e, y + e, z + e);
  out.set(a - b - c + d, -a - b + c + d, -a + b - c + d);
  return out.lengthSq() > 1e-12 ? out.normalize() : out.set(0, 1, 0);
}

export const SPAWN = { x: 30, z: 18.5, yaw: -0.62 };
export const DUCKS = [[12, 0.72, 10.4], [1.7, 1.15, 7.2], [-9, -1.7, -1], [-22.6, 2.65, 1], [16, 1.75, -8.2], [15, 3.75, 17], [50, -2.2, 4.8], [63.4, 6.3, -12.5], [38, 2.6, -12.5], [61.4, 1.5, 3.2], [32.4, 1.75, 33.5], [31.1, 6.2, 48.4], [24.9, 4.7, 48], [54, 1.9, 37.5], [52.6, 1.1, 26], [DECKS[3][0] + 1.4, 5.85, DECKS[3][2] + 0.6], [DECKS[0][0] - 1.3, 3.25, DECKS[0][2] + 0.6], [DECKS[5][0], 5.7, DECKS[5][2] + 1.2], [-12.4, 3.35, 37.2], [-10.2, 1.9, 30.5]];

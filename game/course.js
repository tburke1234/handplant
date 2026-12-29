// The obstacle course: floating over the beach north of the park. Same idea as park.js, a list
// of solid shapes, but simple ones. What moves (the bar, the balls) is not solid: it shoves you.
import { Vector3 } from '../vendor/three.module.min.js';
const { sqrt, abs, min, max, hypot, sin, cos, PI, floor } = Math, clamp = (v, a, b) => max(a, min(b, v)), v = (x, y, z) => new Vector3(x, y, z);
export const COURSE = { x0: 4, x1: 72, z0: -124, z1: -44 };
export const BLOCKS = [], DISCS = [], STICKS = [], RAILS2 = [], MARKS = [];      // MARKS: painted things, only to look at
const THICK = 0.5, R = 0.03, solids = [];
// a slab whose top runs from one point to another, w wide
export function plank(a, b, w, look = {}) {
  const fx = b[0] - a[0], fy = b[1] - a[1], fz = b[2] - a[2], L = hypot(fx, fy, fz), H = hypot(fx, fz), F = [fx / L, fy / L, fz / L], S = [-fz / H, 0, fx / H], U = [S[1] * F[2] - S[2] * F[1], S[2] * F[0] - S[0] * F[2], S[0] * F[1] - S[1] * F[0]], h = look.thick || THICK, c = [0, 1, 2].map(i => (a[i] + b[i]) / 2 - U[i] * h / 2);
  const s = { a, b, w, L, F, S, U, c, h, half: [w / 2, h / 2, L / 2], c1: '#fff1dc', c2: '#f0553a', ...look }; const e = [0, 1, 2].map(i => abs(S[i]) * w / 2 + abs(U[i]) * h / 2 + abs(F[i]) * L / 2); s.box = [c[0] - e[0], c[0] + e[0], c[2] - e[2], c[2] + e[2]];
  s.d = (x, y, z) => { x -= c[0]; y -= c[1]; z -= c[2]; const qx = abs(x * S[0] + z * S[2]) - w / 2 + R, qy = abs(x * U[0] + y * U[1] + z * U[2]) - h / 2 + R, qz = abs(x * F[0] + y * F[1] + z * F[2]) - L / 2 + R, ox = max(qx, 0), oy = max(qy, 0), oz = max(qz, 0); return sqrt(ox * ox + oy * oy + oz * oz) + min(max(qx, qy, qz), 0) - R; };
  return s;
}
const slab = (a, b, w, look) => { const s = plank(a, b, w, look); BLOCKS.push(s); solids.push(s); return s; };
// a level pad, by its edges
const pad = (x0, x1, z0, z1, y, look) => slab([(x0 + x1) / 2, y, z1], [(x0 + x1) / 2, y, z0], x1 - x0, { pad: true, ...look });
// a ramp that eases in and out, from many short slabs
function ramp(a, b, w, look, n = 10, shape = t => t * t * (3 - 2 * t)) { let p = a; const row = []; for (let i = 1; i <= n; i++) { const t = i / n, q = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * shape(t), a[2] + (b[2] - a[2]) * t]; row.push(slab(p, q, w, { ...look, ramp: true })); p = q; } row[0].row = row; row.forEach((s, i) => { const mix = o => o ? s.U.map((u, k) => u + o.U[k]) : s.U; s.Ua = mix(row[i - 1]); s.Ub = mix(row[i + 1]); }); }
function disc(x, y, z, r, look = {}) { const h = look.thick || THICK, s = { x, y, z, r, h, c1: '#fff1dc', c2: '#4fb8b8', ...look, box: [x - r, x + r, z - r, z + r], d: (px, py, pz) => { const a = hypot(px - x, pz - z) - r + R, b = abs(py - y + h / 2) - h / 2 + R; return hypot(max(a, 0), max(b, 0)) + min(max(a, b), 0) - R; } }; DISCS.push(s); solids.push(s); return s; }
function stick(a, b, r, look = {}) { const L2 = (b[0] - a[0]) ** 2 + (b[1] - a[1]) ** 2 + (b[2] - a[2]) ** 2, s = { a, b, r, c1: '#f5b02e', ...look, box: [min(a[0], b[0]) - r, max(a[0], b[0]) + r, min(a[2], b[2]) - r, max(a[2], b[2]) + r], d: (x, y, z) => { const t = clamp(((x - a[0]) * (b[0] - a[0]) + (y - a[1]) * (b[1] - a[1]) + (z - a[2]) * (b[2] - a[2])) / L2, 0, 1); return hypot(x - a[0] - (b[0] - a[0]) * t, y - a[1] - (b[1] - a[1]) * t, z - a[2] - (b[2] - a[2]) * t) - r; } }; STICKS.push(s); solids.push(s); return s; }

const CORAL = { c2: '#f0553a' }, AQUA = { c2: '#4fb8b8' }, MUST = { c2: '#f5b02e' }, PINK = { c2: '#d8567e' }, TEAL = { c2: '#1f6a78' };
// 1. roll out of the start
pad(16.6, 23.4, -58, -48, 9, CORAL); ramp([20, 9, -58], [20, 7.8, -67], 3.4, CORAL); slab([20, 7.8, -67], [20, 7.8, -72], 3.4, CORAL); pad(17, 23, -78, -72, 7.8, CORAL);
// 2. three gaps, each a bit wider
pad(17.1, 22.9, -84.8, -79.6, 7.7, MUST); pad(17.1, 22.9, -92.2, -86.7, 7.6, MUST); pad(16.6, 23.4, -101.4, -94.4, 7.5, MUST);
// 3. a thin path that bends
{ const P = [[23.3, 7.5, -98], [30, 7.5, -101.2], [37, 7.5, -95.6], [44, 7.5, -99]]; for (let i = 1; i < P.length; i++) slab(P[i - 1], P[i], 2.6, AQUA); for (const p of P.slice(1, -1)) disc(p[0], p[1], p[2], 1.7, AQUA); } pad(44, 50.2, -102, -96, 7.5, AQUA);
// 4. the spinning bar
export const BAR = { x: 56, y: 7.42, z: -99, r: 5.1, h: 0.34, w: 0.62 }; disc(56, 7.42, -99, 6.3, { ...PINK, rings: true }); pad(53, 59, -111, -104.8, 7.4, PINK);
// 5. climb: no board here
export const WALL = { x0: 53, x1: 59, y0: 7.4, y1: 11.4, z: -111 }; slab([56, 11.4, -111], [56, 11.4, -119.4], 6, { ...TEAL, pad: true, thick: 5.2, wall: true });
for (const [x, y] of [[54.2, 8.3], [55.6, 8.5], [57.2, 8.25], [58.2, 8.9], [54.9, 9.25], [56.4, 9.4], [57.6, 9.8], [54.1, 9.95], [55.7, 10.3], [57, 10.6], [54.8, 10.8], [58.2, 10.55]]) stick([x - 0.17, y, -110.98], [x + 0.17, y, -110.98], 0.13, { hold: true, c1: ['#f0553a', '#f5b02e', '#4fb8b8'][floor(x * 7 + y * 3) % 3] });
// 6. swinging balls
slab([53, 11.4, -116], [33.4, 11.4, -116], 3, CORAL); pad(27.4, 33.4, -119, -113, 11.4, CORAL);
export const BALLS = [48.8, 43.6, 38.4].map((x, i) => ({ x, y: 11.4 + 5.2, z: -116, len: 4.35, r: 0.6, swing: 0.72, rate: 1.75, at: i * 1.35 }));
// 7. two rails and a thin beam between them
slab([27.4, 11.4, -116], [16.8, 11.4, -116], 1.25, MUST); for (const z of [-114.1, -117.9]) RAILS2.push({ kind: 'rail', name: 'round rail', pts: [v(27.6, 11.72, z), v(16.6, 11.72, z)], course: true }); pad(10.6, 16.8, -119, -113, 11.4, MUST);
// 8. stepping stones, each a little lower
[[13.7, -111.1], [14.3, -108], [13.4, -104.9], [14.2, -101.8], [13.6, -98.7]].forEach(([x, z], i) => disc(x, 11.4 - (i + 1) * 0.24, z, 1.42, { ...PINK, thick: 0.4 })); pad(10.4, 17, -97, -90.5, 9.95, PINK);
// 9. the big drop, a kicker, and the finish
ramp([13.7, 9.95, -90.5], [13.7, 6.2, -78], 4.2, AQUA, 14); slab([13.7, 6.2, -78], [13.7, 6.2, -76], 4.2, AQUA); ramp([13.7, 6.2, -76], [13.7, 7.1, -72.4], 4.2, AQUA, 8, t => t * t); pad(9.8, 17.6, -69.6, -55, 6.5, { ...CORAL, finish: true });
export const FINISH = { x: 13.7, y: 6.5, z: -63.5, w: 3.4 };

// where you start again, what the next bit asks of you, and how low counts as fallen
export const POINTS = [
  { x: 20, y: 9, z: -50.5, yaw: 0, tip: 'Roll out and keep it straight', low: 6.6, r: [3.4, 5] },
  { x: 20, y: 7.8, z: -73.8, yaw: 0, tip: 'Jump the gaps', low: 6.3, r: [3, 3] },
  { x: 20, y: 7.5, z: -98, yaw: -PI / 2, tip: 'Follow the thin path', low: 6.2, r: [3.2, 3.5] },
  { x: 46, y: 7.5, z: -99, yaw: -PI / 2, tip: 'Jump the spinning bar', via: [56, 7.4, -99], low: 6.1, r: [3.1, 3] },
  { x: 56, y: 7.4, z: -107.4, yaw: 0, tip: 'Get off your board and climb', xr: 'Ride into the wall, then climb it', low: 6.1, r: [3, 3.1] },
  { x: 55.4, y: 11.4, z: -116, yaw: PI / 2, tip: 'Dodge the swinging balls', low: 10.1, r: [3, 4.2] },
  { x: 31.4, y: 11.4, z: -116, yaw: PI / 2, tip: 'Grind a rail or ride the beam', low: 10.1, r: [3, 3] },
  { x: 13.7, y: 11.4, z: -116.6, yaw: PI, tip: 'Down the stepping stones', low: 8.7, r: [3.1, 3] },
  { x: 13.7, y: 9.95, z: -94.6, yaw: PI, tip: 'Drop in and fly', low: 4.9, r: [3.3, 3.3] },
];

// ---- lookup by patch of ground
const CELL = 2, REACH = 1.6, NX = Math.ceil((COURSE.x1 - COURSE.x0) / CELL), NZ = Math.ceil((COURSE.z1 - COURSE.z0) / CELL), CELLS = Array.from({ length: NX * NZ }, () => []);
for (const s of solids) for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) { const x = COURSE.x0 + i * CELL, z = COURSE.z0 + j * CELL, b = s.box; if (x <= b[1] + REACH && x + CELL >= b[0] - REACH && z <= b[3] + REACH && z + CELL >= b[2] - REACH) CELLS[j * NX + i].push(s); }
export function courseD(x, y, z) { const i = floor((x - COURSE.x0) / CELL), j = floor((z - COURSE.z0) / CELL); let d = min(REACH, y + 2); if (i < 0 || j < 0 || i >= NX || j >= NZ) return d; for (const s of CELLS[j * NX + i]) { const k = s.d(x, y, z); if (k < d) d = k; } return d; }

// ---- the things that move, at time t
export const barAt = t => t * BAR.w;
export function ballAt(b, t, out) { const a = b.swing * sin(t * b.rate + b.at); return out.set(b.x, b.y - cos(a) * b.len, b.z + sin(a) * b.len); }
// does something hit a rider whose middle is at p? then: which way it shoves
export function hitBy(p, feet, t, out) {
  const dx = p.x - BAR.x, dz = p.z - BAR.z, r = hypot(dx, dz); if (r < BAR.r + 0.25 && r > 0.5 && feet - BAR.y < BAR.h + 0.16 && feet - BAR.y > -0.6) { const a = barAt(t); let off = Math.atan2(dz, dx) - a; off = Math.atan2(sin(2 * off), cos(2 * off)) / 2; if (abs(off) * r < 0.3) { out.set(-dz / r, 0, dx / r).multiplyScalar(1.6 + r * 0.28).addScaledVector(D.set(dx / r, 0, dz / r), 0.6); out.y = 2.1; return true; } }
  for (const b of BALLS) if (abs(p.x - b.x) < 1.2 && abs(p.z - b.z) < 4) { ballAt(b, t, D); if (D.distanceTo(p) < b.r + 0.3) { out.subVectors(p, D).setY(0); out.x *= 0.3; const way = cos(t * b.rate + b.at); if (out.z * way < 0) out.z = way; out.normalize().multiplyScalar(4.4); out.y = 1.6; return true; } }
  return false;
}
const D = v();

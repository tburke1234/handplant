// The park as signed-distance shapes. The board, the hands and the head all
// collide with this; scene.js draws matching meshes from the same numbers.
import { Vector3 } from '../vendor/three.module.min.js';

export const AREA = { x: 20, z: 15, wall: 1.25 };

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const boxD = (x, y, z, hx, hy, hz) => {
  const qx = Math.abs(x) - hx, qy = Math.abs(y) - hy, qz = Math.abs(z) - hz;
  const ox = Math.max(qx, 0), oy = Math.max(qy, 0), oz = Math.max(qz, 0);
  return Math.sqrt(ox * ox + oy * oy + oz * oz) + Math.min(Math.max(qx, qy, qz), 0);
};
const smin = (a, b, k) => {
  const h = clamp(0.5 + 0.5 * (b - a) / k, 0, 1);
  return b + (a - b) * h - k * h * (1 - h);
};

// ---- the drained pool: a deep end and a shallow end melted together
export const POOL = {
  center: [-4.2, -2.8],
  deep: { x: -8, z: -3, hx: 4.4, hz: 4.2, depth: 2.4, r: 2.1 },
  shallow: { x: -0.5, z: -2.6, hx: 4.6, hz: 3.2, depth: 1.35, r: 1.2 },
};
const basin = (b, x, y, z) => {
  const top = 3, cy = (top - b.depth) / 2, hy = (top + b.depth) / 2;
  return boxD(x - b.x, y - cy, z - b.z, b.hx - b.r, hy - b.r, b.hz - b.r) - b.r;
};
export const poolD = (x, y, z) => smin(basin(POOL.deep, x, y, z), basin(POOL.shallow, x, y, z), 1.1);

// ---- solids. dir: which way the ramp climbs, as a quarter turn about Y.
// local axes: z runs from the toe up into the ramp, x runs along its width.
export const SOLIDS = [
  { id: 'back quarter', type: 'quarter', x: -1, z: -12, dir: 2, w: 24, h: 1.7, r: 2.1, deck: 0.94 },
  { id: 'left quarter', type: 'quarter', x: -16.8, z: -1, dir: 3, w: 16, h: 2.1, r: 2.4, deck: 0.82 },
  { id: 'front quarter', type: 'quarter', x: -9, z: 12.35, dir: 0, w: 10, h: 1.4, r: 1.9, deck: 0.82 },
  { id: 'ledge', type: 'box', x: 11, y: 0.2, z: 5, hx: 0.7, hy: 0.2, hz: 2.5 },
  { id: 'terrace', type: 'box', x: 17, y: 0.525, z: -9.5, hx: 3, hy: 0.525, hz: 5.5 },
  { id: 'terrace bank', type: 'wedge', x: 17, z: -0.4, dir: 2, w: 6, h: 1.05, l: 3.6 },
  { id: 'pool kicker', type: 'wedge', x: 7.6, z: -2.6, dir: 3, w: 2.4, h: 0.75, l: 2.3 },
  { id: 'funbox up', type: 'wedge', x: 16, z: 11.6, dir: 2, w: 4, h: 0.8, l: 2.2 },
  { id: 'funbox top', type: 'box', x: 16, y: 0.4, z: 8.15, hx: 2, hy: 0.4, hz: 1.25 },
  { id: 'funbox down', type: 'wedge', x: 16, z: 4.7, dir: 0, w: 4, h: 0.8, l: 2.2 },
  { id: 'chair seat', type: 'box', x: 3.4, y: 1.85, z: 3.4, hx: 0.42, hy: 0.05, hz: 0.4 },
  { id: 'chair back', type: 'box', x: 3.4, y: 2.25, z: 3.78, hx: 0.42, hy: 0.4, hz: 0.04 },
  { id: 'springboard', type: 'box', x: -12.1, y: 1.9, z: -3, hx: 1.6, hy: 0.05, hz: 0.27 },
  ...[-1, 1].flatMap(a => [-1, 1].map(b => ({ id: 'chair leg', type: 'box', x: 3.4 + a * 0.38, y: 0.92, z: 3.4 + b * 0.36, hx: 0.045, hy: 0.92, hz: 0.045 }))),
  ...[-1, 1].map(b => ({ id: 'springboard post', type: 'box', x: -13.2, y: 1.25, z: -3 + b * 0.34, hx: 0.05, hy: 1.25, hz: 0.05 })),
  ...[0, 1, 2, 3].map(i => ({ id: 'stair', type: 'box', x: 14 - 0.19 - i * 0.38, y: (0.84 - i * 0.21) / 2, z: -8.5, hx: 0.19, hy: (0.84 - i * 0.21) / 2, hz: 1.6 })),
];
for (const s of SOLIDS) {
  if (s.type === 'quarter') { s.run = Math.sqrt(s.r ** 2 - (s.r - s.h) ** 2); s.l = s.run + s.deck; }
  s.c = [1, 0, -1, 0][s.dir ?? 0]; s.s = [0, 1, 0, -1][s.dir ?? 0];
}
export const toWorld = (s, lx, ly, lz, out = new Vector3()) => out.set(s.x + lx * s.c + lz * s.s, ly, s.z - lx * s.s + lz * s.c);

const solidD = (s, x, y, z) => {
  if (s.type === 'box') return boxD(x - s.x, y - s.y, z - s.z, s.hx, s.hy, s.hz);
  const dx = x - s.x, dz = z - s.z, lx = dx * s.c - dz * s.s, lz = dx * s.s + dz * s.c;
  const box = boxD(lx, y - s.h / 2, lz - s.l / 2, s.w / 2, s.h / 2, s.l / 2);
  if (s.type === 'quarter') return Math.max(box, s.r - Math.hypot(lz, y - s.r));
  const k = Math.hypot(s.h, s.l);
  return Math.max(box, (y * s.l - lz * s.h) / k);
};

export function sdf(x, y, z) {
  let d = Math.max(y, -poolD(x, y, z));
  d = Math.min(d, AREA.x - Math.abs(x), AREA.z - Math.abs(z));
  for (const s of SOLIDS) d = Math.min(d, solidD(s, x, y, z));
  return d;
}

// ---- things you can grind
const lip = (s, name) => ({ name, kind: 'coping', pts: [toWorld(s, -s.w / 2, s.h, s.run), toWorld(s, s.w / 2, s.h, s.run)] });
const v = (x, y, z) => new Vector3(x, y, z);
function rim() {
  const pts = [], n = 144;
  for (let i = 0; i < n; i++) {
    const a = i / n * Math.PI * 2, c = Math.cos(a), s = Math.sin(a);
    let lo = 0, hi = 14;
    for (let k = 0; k < 40; k++) { const m = (lo + hi) / 2; poolD(POOL.center[0] + c * m, 0, POOL.center[1] + s * m) < 0 ? lo = m : hi = m; }
    pts.push(v(POOL.center[0] + c * lo, 0, POOL.center[1] + s * lo));
  }
  return pts;
}
const byId = id => SOLIDS.find(s => s.id === id);
export const RAILS = [
  { name: 'flat rail', kind: 'tube', pts: [v(8, 0.42, 7), v(8, 0.42, 1.5)] },
  { name: 'handrail', kind: 'tube', pts: [v(14.5, 1.5, -8.5), v(14, 1.5, -8.5), v(12.3, 0.55, -8.5), v(11.9, 0.55, -8.5)] },
  { name: 'funbox rail', kind: 'tube', pts: [v(16, 1.14, 9.6), v(16, 1.14, 6.7)] },
  { name: 'ledge', kind: 'edge', pts: [v(10.3, 0.4, 7.5), v(10.3, 0.4, 2.5)] },
  { name: 'ledge', kind: 'edge', pts: [v(11.7, 0.4, 7.5), v(11.7, 0.4, 2.5)] },
  lip(byId('back quarter'), 'coping'), lip(byId('left quarter'), 'coping'), lip(byId('front quarter'), 'coping'),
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
export function nearestRail(p, maxD) {
  let best = null, bd = maxD;
  for (const r of RAILS) for (let i = 1; i < r.pts.length; i++) {
    const a = r.pts[i - 1], b = r.pts[i], L = r.at[i] - r.at[i - 1];
    const t = clamp(((p.x - a.x) * (b.x - a.x) + (p.y - a.y) * (b.y - a.y) + (p.z - a.z) * (b.z - a.z)) / (L * L), 0, 1);
    const d = Math.hypot(p.x - a.x - (b.x - a.x) * t, p.y - a.y - (b.y - a.y) * t, p.z - a.z - (b.z - a.z) * t);
    if (d < bd) { bd = d; best = { rail: r, s: r.at[i - 1] + L * t, d }; }
  }
  return best;
}

// hands also hold on to the round rails; the board rides over them instead
export function handSdf(x, y, z) {
  let d = sdf(x, y, z);
  for (const r of RAILS) if (r.kind === 'tube') for (let i = 1; i < r.pts.length; i++) {
    const a = r.pts[i - 1], b = r.pts[i], L = r.at[i] - r.at[i - 1];
    const t = clamp(((x - a.x) * (b.x - a.x) + (y - a.y) * (b.y - a.y) + (z - a.z) * (b.z - a.z)) / (L * L), 0, 1);
    d = Math.min(d, Math.hypot(x - a.x - (b.x - a.x) * t, y - a.y - (b.y - a.y) * t, z - a.z - (b.z - a.z) * t) - 0.035);
  }
  return d;
}
export function normal(f, p, out) {
  const e = 0.004, { x, y, z } = p;
  const a = f(x + e, y - e, z - e), b = f(x - e, y - e, z + e), c = f(x - e, y + e, z - e), d = f(x + e, y + e, z + e);
  out.set(a - b - c + d, -a - b + c + d, -a + b - c + d);
  return out.lengthSq() > 1e-12 ? out.normalize() : out.set(0, 1, 0);
}

export const SPAWN = { x: 9.3, z: 12.4, yaw: 0 };
export const DUCKS = [
  [9.3, 0.72, 6], [8, 1.15, 0.6], [11, 1.05, 5], [-8, -1.6, -3], [-0.5, -0.5, -2.6],
  [2, 2.45, -13.6], [-18.6, 2.75, 2], [17, 1.8, -8], [16, 1.95, 8.1], [-9, 2.05, 13.6], [3.4, 2.5, 3.3], [-10.8, 2.55, -3],
];

// The snow run: one long valley falling away towards the sunset. The ground is a formula, so it
// is smooth everywhere; kickers, rails and tree trunks stand on it as solid things.
import { Vector3 } from '../vendor/three.module.min.js';
import { plank } from './course.js?v=21';
const { sqrt, abs, min, max, hypot, sin, cos, exp, floor, PI, atan2 } = Math, clamp = (v, a, b) => max(a, min(b, v)), v3 = (x, y, z) => new Vector3(x, y, z), soft = t => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };
export const EAST = 150;             // anything beyond this x is the mountain
export const STRIP = { u0: -62, u1: 62, s0: -84, s1: 760 };      // the piece of mountain that is drawn: across, and down the run
export const LONG = 680, TOP = 14, END = 730;     // s is how far down the run you are: z = -s
const PITCH = [[-40, 0], [2, 0], [16, 0.17], [60, 0.21], [92, 0.3], [122, 0.21], [150, 0.14], [186, 0.28], [226, 0.2], [262, 0.33], [300, 0.22], [338, 0.15], [376, 0.29], [420, 0.21], [456, 0.32], [500, 0.23], [540, 0.16], [580, 0.29], [622, 0.22], [655, 0.12], [684, 0.02], [704, -0.12], [730, -0.4], [800, -0.4]];
const slopeAt = s => { let i = 1; while (i < PITCH.length - 1 && PITCH[i][0] < s) i++; const [a, b] = [PITCH[i - 1], PITCH[i]]; return a[1] + (b[1] - a[1]) * soft((s - a[0]) / (b[0] - a[0])); };
const S0 = -40, DROP = [0]; for (let s = S0; s < 800; s++) DROP.push(DROP.at(-1) + (slopeAt(s) + 4 * slopeAt(s + 0.5) + slopeAt(s + 1)) / 6);
const FALL = DROP.at(-1) + 12;
// height of the middle of the run, smooth because its slope is known as well
const middle = s => { const q = clamp(s - S0, 0, DROP.length - 1.001), i = floor(q), t = q - i, a = DROP[i], b = DROP[i + 1], ma = slopeAt(S0 + i), mb = slopeAt(S0 + i + 1), t2 = t * t, t3 = t2 * t; return FALL - ((2 * t3 - 3 * t2 + 1) * a + (t3 - 2 * t2 + t) * ma + (-2 * t3 + 3 * t2) * b + (t3 - t2) * mb); };
export const midX = z => 262 + (17 * sin(z / 57) + 8 * sin(z / 24 + 1)) * soft((-z - 10) / 60);
export const wide = z => 11 + 2.5 * sin(z / 47) + 1.6 * sin(z / 21 + 2);
// the snow itself
export function snowY(x, z) {
  const s = -z, u = x - midX(z), w = wide(z), e = max(0, abs(u) - w * 0.62), b = e < 8 ? 0.05 * e * e : 3.2 + 0.8 * (e - 8), bank = b / (1 + b / 24), flat = soft((s - 14) / 20) * soft((LONG - 20 - s) / 40);
  return middle(s) + bank + flat * (0.2 * sin(s / 5.2) * sin(s / 41) ** 2 + 0.1 * sin(x * 0.35 + 1) * sin(z * 0.23)) + (e > 9 ? soft((e - 9) / 14) * (1.8 * sin(x * 0.13 + z * 0.05) + 1.2 * sin(z * 0.11 - x * 0.07)) : 0);
}
export const downAt = z => { const dx = midX(z - 1) - midX(z + 1); return atan2(-dx, 2); };      // which way a rider should face there

// ---- things standing on it
export const SLABS = [], RAILS3 = [], TRUNKS = [], KICKS = [], BOOSTS = [];
const solids = [], put = q => { solids.push(q); return q; };
const spot = (s, u) => { const z = -s, x = midX(z) + u; return [x, snowY(x, z), z]; };
// a kicker's front edge lies under the snow all the way across
export function ramp(x0, z0, yaw, high = 1.15, len = 6.5, w = 4.6, Y = snowY) { const n = 9, look = { c1: '#ffffff', c2: '#4fb8b8', thick: 1.7, ramp: true }, at = t => { const z = z0 - len * t * cos(yaw), x = x0 - len * t * sin(yaw); let low = 0; for (let k = -4; k <= 4; k++) low = min(low, Y(x + k / 8 * w * cos(yaw), z - k / 8 * w * sin(yaw)) - Y(x, z)); return [x, Y(x, z) + high * t ** 2.1 + (1 - t) ** 2 * (low - 0.05), z]; }; const row = []; for (let i = 0; i < n; i++) row.push(plank(at(i / n), at((i + 1) / n), w, look)); row.forEach((k, i) => { const mix = o => o ? k.U.map((q, j) => q + o.U[j]) : k.U; k.Ua = mix(row[i - 1]); k.Ub = mix(row[i + 1]); }); return { w, row, at: at(1), over: (x, z) => { for (const k of row) { const rx = x - k.a[0], rz = z - k.a[2], fx = k.b[0] - k.a[0], fz = k.b[2] - k.a[2], L = fx * fx + fz * fz, t = (rx * fx + rz * fz) / L; if (t >= -0.02 && t <= 1.02 && abs(rx * fz - rz * fx) / sqrt(L) < w / 2) return k.a[1] + (k.b[1] - k.a[1]) * t; } return null; } }; }
function kicker(s, u, high, len = 6.5) { const k = ramp(midX(-s) + u, -s, downAt(-s - len / 2), high, len); for (const q of k.row) SLABS.push(put(q)); KICKS.push({ s: s + len, u, ...k }); }
function pipe(s, u, len = 9) { const a = spot(s, u), z = -s - len, x = midX(z) + u, b = [x, snowY(x, z), z]; RAILS3.push({ kind: 'rail', name: 'round rail', pts: [v3(a[0], a[1] + 0.36, a[2]), v3(b[0], b[1] + 0.5, b[2])], course: true, snow: true }); }
for (const [s, u, h] of [[70, 0.5, 1], [158, -2.6, 1.15], [236, 2.4, 1.2], [318, -1.5, 1.05], [402, 2.2, 1.25], [470, -2.4, 1.3], [556, 0.4, 1.15], [618, 2.4, 1.2]]) kicker(s, u, h);
for (const [s, u] of [[112, 4.2], [196, -4.4], [284, 4.4], [360, -4.4], [436, -4.6], [512, 4.4], [590, -4.4]]) pipe(s, u);
for (let i = 0; i < 13; i++) { const s = 44 + i * 47.5, u = [2, -3.2, 3.4, -1, 3.6, -3.4, 1.2, -3.6, 3, -2.4, 3.4, -1.4, 2.6][i]; BOOSTS.push({ s, u, z: -s, x: midX(-s) + u, y: snowY(midX(-s) + u, -s), yaw: downAt(-s), w: 2 }); }
export const FINISH2 = { s: LONG - 22, w: 8 };
// pines: thick on the banks, thin lower down, never on the run itself
let seed = 7; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647;
export const PINES = []; for (let i = 0; i < 4200 && PINES.length < 430; i++) { const s = -24 + rnd() * (END - 10), z = -s, side = rnd() < 0.5 ? -1 : 1, w = wide(z), u = side * (w * 0.62 + 5.2 + rnd() ** 1.5 * 34), x = midX(z) + u, h = 4.5 + rnd() * 5.5; if (PINES.some(p => hypot(p.x - x, p.z - z) < 2.3 + (p.h + h) * 0.09)) continue; PINES.push({ x, y: snowY(x, z), z, h, turn: rnd() * 6.3, lean: (rnd() - 0.5) * 0.06 }); }
for (const p of PINES) { const r = 0.1 + p.h * 0.022; if (abs(p.x - midX(p.z)) < wide(p.z) + 18) TRUNKS.push(put({ x: p.x, z: p.z, r, box: [p.x - r, p.x + r, p.z - r, p.z + r], d: (x, y, z) => max(hypot(x - p.x, z - p.z) - r, y - p.y - p.h * 0.8) })); }

const CELL = 4, REACH = 1.6, GRID = new Map(), key = (x, z) => floor(x / CELL) * 4096 + floor(z / CELL);
const cells = (q, f) => { for (let i = floor((q.box[0] - REACH) / CELL); i <= floor((q.box[1] + REACH) / CELL); i++) for (let j = floor((q.box[2] - REACH) / CELL); j <= floor((q.box[3] + REACH) / CELL); j++) f(i * 4096 + j); };
export const addSolid = q => cells(q, k => GRID.has(k) ? GRID.get(k).push(q) : GRID.set(k, [q])), dropSolid = q => cells(q, k => { const a = GRID.get(k), i = a ? a.indexOf(q) : -1; if (i >= 0) a.splice(i, 1); });      // the sandbox adds and removes things while you ride
for (const q of solids) addSolid(q);
export const placed = { n: 0 }, placedD = (x, y, z) => { let d = REACH; const c = GRID.get(key(x, z)); if (c) for (const q of c) { const k = q.d(x, y, z); if (k < d) d = k; } return d; };      // what stands in the park because you put it there
export function hillD(x, y, z) {
  const h = snowY(x, z), e = 0.05; let d = y - h; if (d > 6) d = REACH; else { const gx = (snowY(x + e, z) - h) / e, gz = (snowY(x, z + e) - h) / e; d = min(REACH, d / sqrt(1 + gx * gx + gz * gz)); }
  const c = GRID.get(key(x, z)); if (c) for (const q of c) { const k = q.d(x, y, z); if (k < d) d = k; } return d;
}
// how much sun reaches a place: look towards the sun and see whether a hillside is in the way
export function sunlit(x, y, z, sun) { let most = 1; for (let t = 1.5; t < 110; t *= 1.22) { const over = y + sun.y * t - snowY(x + sun.x * t, z + sun.z * t); most = min(most, 0.5 + over / (0.05 * t + 0.15)); if (most <= 0) return 0; } return soft(most); }

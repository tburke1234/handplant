// Every surface of the park, built from the same numbers the board rides on.
// Runs in the browser at start-up, and in node when tools/art bakes the light.
import { Vector3 } from '../vendor/three.module.min.js';
import { AREA, POOL, poolD, terrain, normal, waveQ, WAVE, FRONT, KICK, DECK, BANK, HUMP, WALL, BLOCKS, RAILS } from './park.js?v=3';
const { sin, cos, abs, min, max, sqrt, PI, hypot, ceil } = Math;

// kinds: 0 floor, 1 plain concrete, 2 pool, 3 ramp face (stripes), 4 white blocks, 5 foliage, 6 sand, 7 glowing
export const COLOR = { floor: [0.60, 0.565, 0.53], ramp: [0.70, 0.675, 0.64], pool: [0.30, 0.60, 0.62], white: [0.80, 0.78, 0.74], coral: [0.86, 0.22, 0.13], sand: [0.62, 0.45, 0.31], grass: [0.16, 0.25, 0.10], dark: [0.10, 0.115, 0.13], wood: [0.42, 0.24, 0.13] };
export const SUN_DIR = [14.5, 13.5, -28.6].map((v, _, a) => v / hypot(...a));

export const PARAPET = []; // low clean walls round the edge: [x, y, z, hx, hy, hz]
{ const T = 0.16, wallTo = (x0, x1, z0, z1, top) => PARAPET.push([(x0 + x1) / 2, (top - 0.5) / 2, (z0 + z1) / 2, (x1 - x0) / 2, (top + 0.5) / 2, (z1 - z0) / 2]), X = AREA.x, Z = AREA.z;
  wallTo(-X - T, WAVE.xEnd, -Z - T, -Z, WAVE.h + 0.62); wallTo(WAVE.xEnd, DECK.x0, -Z - T, -Z, 0.85); wallTo(DECK.x0, X + T, -Z - T, -Z, DECK.h + 0.75);
  wallTo(-X - T, -X, -Z, WAVE.zEnd, WAVE.h + 0.62); wallTo(-X - T, -X, WAVE.zEnd, Z, 0.85); wallTo(X, X + T, -Z, BANK.z0 + 0.4, DECK.h + 0.75); wallTo(X, X + T, BANK.z0 + 0.4, Z, 0.85);
  wallTo(-X - T, FRONT.x0, Z, Z + T, 0.85); wallTo(FRONT.x0, FRONT.x1, Z, Z + T, FRONT.h + 0.62); wallTo(FRONT.x1, WALL.x0, Z, Z + T, 0.85); wallTo(WALL.x1, X + T, Z, Z + T, 0.85); }
export const PALMS = [[-28.4, -13, 8.2], [-30.5, -20, 9.6], [-33, 14.5, 8.8], [-28, 17.5, 7.4], [-15, 21.5, 8.4], [-9.5, 23.5, 9.8], [5.6, 21, 8.0], [25, 21.5, 9.2], [29, 12, 8.6], [30.5, 5.5, 7.2], [28.6, -7, 8.8], [-13, -22.5, 9.0], [6.5, -22.5, 8.4], [27.5, -21.5, 9.4]];
export const HOUSE = { x: -34, z: 1.5, hx: 3.4, hz: 9, h: 4.3, roof: 0.28, over: 1.3 };
export const LAMPS = [[-24.35, -9.2, 2.4], [-24.35, 9.2, 0.8], [-13.4, 17.35, 0.8], [3.6, 17.35, 0.8], [24.35, -8.2, 1.7], [24.35, 8, 0.8], [9.6, -17.35, 0.8]];

export class Mesh { // positions, normals, uv in metres, colour, kind; plan = lit by the top-down light map
  constructor() { this.p = []; this.n = []; this.uv = []; this.c = []; this.k = []; this.plan = []; this.i = []; }
  get count() { return this.p.length / 3; }
  v(p, n, uv, c, kind, plan) { this.p.push(...p); this.n.push(...n); this.uv.push(...uv); this.c.push(...c); this.k.push(kind); this.plan.push(plan ? 1 : 0); return this.count - 1; }
  // grid from f(a, b) -> [pos, normal, uv]; as and bs are lists. Winding follows the normal.
  grid(as, bs, f, c, kind, plan, loop = false) {
    const id = as.map(a => bs.map(b => { const [p, n, uv] = f(a, b); return this.v(p, n, uv, c, kind, plan); })), P = i => this.p.slice(i * 3, i * 3 + 3);
    for (let i = 0; i < as.length - (loop ? 0 : 1); i++) for (let j = 0; j < bs.length - 1; j++) this.quad(id[i][j], id[(i + 1) % as.length][j], id[(i + 1) % as.length][j + 1], id[i][j + 1]);
    return id;
  }
  tri(a, b, c) { const p = this.p, n = this.n, A = a * 3, B = b * 3, C = c * 3, ux = p[B] - p[A], uy = p[B + 1] - p[A + 1], uz = p[B + 2] - p[A + 2], vx = p[C] - p[A], vy = p[C + 1] - p[A + 1], vz = p[C + 2] - p[A + 2], x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx; if (x * x + y * y + z * z < 1e-14) return; x * (n[A] + n[B] + n[C]) + y * (n[A + 1] + n[B + 1] + n[C + 1]) + z * (n[A + 2] + n[B + 2] + n[C + 2]) > 0 ? this.i.push(a, b, c) : this.i.push(a, c, b); }
  quad(a, b, c, d) { this.tri(a, b, c); this.tri(a, c, d); }
}
const span = (a, b, step) => { const n = max(1, ceil(abs(b - a) / step - 1e-6)); return Array.from({ length: n + 1 }, (_, i) => a + (b - a) * i / n); };
const steps = n => Array.from({ length: n + 1 }, (_, i) => i / n);
const N3 = new Vector3(), P3 = new Vector3(), grad = (x, y, z) => { normal(terrain, P3.set(x, y, z), N3); return [N3.x, N3.y, N3.z]; };

// a box with softened edges, split finely enough to carry baked light
function block(m, [x, y, z, hx, hy, hz], c, kind, step = 0.4, r = 0.015, skip = '') {
  const face = (ax, s) => { const o = [[1, 2], [2, 0], [0, 1]][ax], h = [hx, hy, hz], C = [x, y, z], us = span(-h[o[0]], h[o[0]], step), vs = span(-h[o[1]], h[o[1]], step), edge = (a, H) => a.length > 2 && H > 0.08 ? [-H, -H + r, ...a.slice(1, -1), H - r, H] : [-H, -H + r, H - r, H];
    m.grid(edge(us, h[o[0]]), edge(vs, h[o[1]]), (u, v) => { const p = [0, 0, 0], n = [0, 0, 0], du = max(0, abs(u) - h[o[0]] + r) / r, dv = max(0, abs(v) - h[o[1]] + r) / r; n[ax] = s; n[o[0]] = Math.sign(u) * du * 0.7; n[o[1]] = Math.sign(v) * dv * 0.7; p[ax] = C[ax] + s * (h[ax] - r * 0.42 * min(1, du + dv)); p[o[0]] = C[o[0]] + u; p[o[1]] = C[o[1]] + v; const l = hypot(...n); return [p, n.map(q => q / l), ax === 1 ? [p[0], p[2]] : ax === 0 ? [p[2], p[1]] : [p[0], p[1]]]; }, c, kind, false); };
  for (const [ax, s, id] of [[0, 1, '+x'], [0, -1, '-x'], [1, 1, '+y'], [1, -1, '-y'], [2, 1, '+z'], [2, -1, '-z']]) if (!skip.includes(id)) face(ax, s);
}
// quarter-circle profile: distance in from the toe -> height
const curve = (h, r, n) => { const top = Math.acos((r - h) / r); return Array.from({ length: n + 1 }, (_, i) => { const a = top * i / n; return [r * sin(a), r - r * cos(a), -sin(a), cos(a), r * a]; }); };

export function buildPark() {
  const m = new Mesh(), C = COLOR, up = [0, 1, 0], X = AREA.x, Z = AREA.z;
  // ---- floor, from the pool's rim out to the walls
  const rim = RAILS.find(r => r.loop).pts.slice(0, -1), [cx, cz] = POOL.center;
  m.grid(rim, [0, 0.06, 0.35, 1], (r, t) => { const dx = r.x - cx || 1e-6, dz = r.z - cz || 1e-6, k = min(dx > 0 ? (X - cx) / dx : (-X - cx) / dx, dz > 0 ? (Z - cz) / dz : (-Z - cz) / dz), q = 1 + (k - 1) * t, x = cx + dx * q, z = cz + dz * q; return [[x, 0, z], up, [x, z]]; }, C.floor, 0, true, true);
  for (const [sx, sz] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) { const a = m.v([sx * X, 0, sz * Z], up, [sx * X, sz * Z], C.floor, 0, true), near = rim.map((r, i) => ({ i, a: Math.atan2(r.z - cz, r.x - cx) })), want = Math.atan2(sz * Z - cz, sx * X - cx); near.sort((p, q) => abs(Math.atan2(sin(p.a - want), cos(p.a - want))) - abs(Math.atan2(sin(q.a - want), cos(q.a - want)))); const [p, q] = near; m.tri(a, p.i * 4 + 3, q.i * 4 + 3); }
  // ---- pool
  let run = 0; const dist = rim.map((r, i) => (i ? run += r.distanceTo(rim[i - 1]) : 0));
  m.grid(rim.map((r, i) => [r, dist[i]]), steps(40), ([r, d], s) => { const k = 1 - s ** 2.1, x = cx + (r.x - cx) * k, z = cz + (r.z - cz) * k; let lo = -3.2, hi = 0.02; if (s === 0) lo = hi = 0; else for (let i = 0; i < 40; i++) { const y = (lo + hi) / 2; poolD(x, y, z) > 0 ? lo = y : hi = y; } const y = s === 0 ? 0 : (lo + hi) / 2; const n = [0, 0, 0], e = 0.003, f = poolD; N3.set(f(x + e, y - 0.004, z) - f(x - e, y - 0.004, z), f(x, y - 0.004 + e, z) - f(x, y - 0.004 - e, z), f(x, y - 0.004, z + e) - f(x, y - 0.004, z - e)).normalize().negate(); return [[x, y, z], [N3.x, N3.y, N3.z], [d, y]]; }, C.pool, 2, true, true);
  // ---- hump
  m.grid(Array.from({ length: 48 }, (_, i) => i / 48 * PI * 2), steps(16), (a, t) => { const x = HUMP.x + cos(a) * HUMP.rx * t, z = HUMP.z + sin(a) * HUMP.rx * t, h = HUMP.h * (1 - t * t * (3 - 2 * t)), s = HUMP.h * 6 * t * (1 - t) / HUMP.rx, l = hypot(1, s); return [[x, h + 0.001, z], [cos(a) * s / l, 1 / l, sin(a) * s / l], [x, z]]; }, C.ramp, 1, true, true);
  // ---- long ramps: a profile swept along a path of [edge point, inward direction, distance]
  const sweep = (path, prof, R, L, deck, kind = 3) => {
    m.grid(path, prof, ([x, z, ix, iz, s], [t, y, nt, ny, arc]) => { const q = L - t; return [[x + ix * q, y, z + iz * q], [ix * -nt, ny, iz * -nt], [s, arc]]; }, C.ramp, kind, true);
    if (deck) { const top = prof.at(-1); m.grid(path, [top[0], L], ([x, z, ix, iz, s], t) => { const q = L - t; return [[x + ix * q, top[1], z + iz * q], up, [x + ix * q, z + iz * q]]; }, C.ramp, 1, true); }
  };
  const cap = (base, along, out, prof, L, deck) => { // the flat side of a ramp
    const ts = [...prof.map(p => [p[0], p[1]]), ...(deck ? span(prof.at(-1)[0], L, 0.4).slice(1).map(t => [t, prof.at(-1)[1]]) : [])];
    m.grid(ts, steps(5), ([t, y], v) => [[base[0] + along[0] * t, y * v, base[1] + along[1] * t], [out[0], 0, out[1]], [t, y * v]], C.white, 4, false);
  };
  { const c = WAVE.corner, path = []; let s = 0; for (const x of span(WAVE.xEnd, -X + c, 3)) path.push([x, -Z, 0, 1, s = WAVE.xEnd - x]); const s1 = s;
    for (let i = 1; i <= 26; i++) { const a = i / 26 * PI / 2; path.push([-X + c - c * sin(a), -Z + c - c * cos(a), sin(a), cos(a), s = s1 + a * (c - 2)]); } const s2 = s; for (const z of span(-Z + c, WAVE.zEnd, 3).slice(1)) path.push([-X, z, 1, 0, s = s2 + z + Z - c]);
    const prof = curve(WAVE.h, WAVE.r, 22); sweep(path, prof, WAVE.r, WAVE.l, true); m.grid(path.filter(p => p[2] > 0.001 && p[3] > 0.001 || (p[0] <= -X + c + 0.01 && p[1] <= -Z + c + 0.01)), [0, 1], ([x, z], t) => { const px = x + (-X - x) * t, pz = z + (-Z - z) * t; return [[px, WAVE.h, pz], up, [px, pz]]; }, C.ramp, 1, true); cap([WAVE.xEnd, -Z + WAVE.l], [0, -1], [1, 0], prof, WAVE.l, true); cap([-X + WAVE.l, WAVE.zEnd], [-1, 0], [0, 1], prof, WAVE.l, true); }
  { const path = span(FRONT.x0, FRONT.x1, 4).map(x => [x, Z, 0, -1, x - FRONT.x0]), prof = curve(FRONT.h, FRONT.r, 18); sweep(path, prof, FRONT.r, FRONT.l, true); cap([FRONT.x0, FRONT.toe], [0, 1], [-1, 0], prof, FRONT.l, true); cap([FRONT.x1, FRONT.toe], [0, 1], [1, 0], prof, FRONT.l, true); }
  { const z0 = KICK.z - KICK.w / 2, z1 = KICK.z + KICK.w / 2, path = span(z0, z1, 1.6).map(z => [KICK.x - KICK.l, z, 1, 0, z - z0]), prof = curve(KICK.h, KICK.r, 12); sweep(path, prof, KICK.r, KICK.l, false);
    cap([KICK.x, z0], [-1, 0], [0, -1], prof, KICK.l); cap([KICK.x, z1], [-1, 0], [0, 1], prof, KICK.l); m.grid(span(z0, z1, 0.4), steps(3), (z, v) => [[KICK.x - KICK.l, KICK.h * v, z], [-1, 0, 0], [z, KICK.h * v]], C.coral, 4, false); }
  { const path = span(WALL.x0, WALL.x1, 3.5).map(x => [x, Z - WALL.t, 0, -1, x - WALL.x0]), prof = curve(WALL.r, WALL.r, 18); m.grid(path, prof, ([x, z, , , s], [t, y, nt, ny, arc]) => [[x, y, z - WALL.r + t], [0, ny, nt], [s, arc]], C.ramp, 3, true);
    m.grid(span(WALL.x0, WALL.x1, 0.4), span(WALL.r, WALL.h, 0.3), (x, y) => [[x, y, Z - WALL.t], [0, 0, -1], [x - WALL.x0, y + 0.71]], C.ramp, 3, false); m.grid(span(WALL.x0, WALL.x1, 0.4), [Z - WALL.t, Z + 0.16], (x, z) => [[x, WALL.h, z], up, [x, z]], C.white, 4, false); m.grid(span(WALL.x0, WALL.x1, 1), [-0.4, WALL.h], (x, y) => [[x, y, Z + 0.16], [0, 0, 1], [x, y]], C.white, 4, false);
    for (const s of [-1, 1]) { const x = s < 0 ? WALL.x0 : WALL.x1, col = [...prof.map(p => [Z - WALL.t - WALL.r + p[0], p[1]]), [Z - WALL.t, WALL.h], [Z + 0.16, WALL.h]]; m.grid(col, steps(6), ([z, y], v) => [[x, y * v, z], [s, 0, 0], [z, y * v]], C.white, 4, false); } }
  // ---- raised end: top, faces and the soft bank down
  m.grid([DECK.x0, X], [-Z, DECK.z1], (x, z) => [[x, DECK.h, z], up, [x, z]], C.floor, 0, true);
  m.grid(span(-Z, DECK.z1, 0.4), steps(4), (z, v) => [[DECK.x0, v * DECK.h, z], [-1, 0, 0], [z, v]], C.white, 4, false); for (const [a, b, lo] of [[DECK.x0, BANK.x0 - 0.1, 0.801], [BANK.x0 - 0.1, BANK.x0, 0]]) m.grid(span(a, b, 0.4), steps(3), (x, v) => [[x, lo + v * (DECK.h - lo), DECK.z1], [0, 0, 1], [x, lo + v * (DECK.h - lo)]], C.white, 4, false);   // only the part above the stairs shows
  const bankY = t => { const u = 1 - t; return DECK.h * u * u * (3 - 2 * u); };
  m.grid([BANK.x0, X], steps(24), (x, t) => { const s = DECK.h * 6 * t * (1 - t) / BANK.l, l = hypot(1, s), z = BANK.z0 + t * BANK.l; return [[x, bankY(t) + 0.001, z], [0, 1 / l, s / l], [x, z]]; }, C.ramp, 1, true); m.grid(steps(16), steps(4), (t, v) => [[BANK.x0, bankY(t) * v, BANK.z0 + t * BANK.l], [-1, 0, 0], [t, v]], C.white, 4, false);
  for (const b of BLOCKS) block(m, [b.x, b.y, b.z, b.hx, b.hy, b.hz], b.id === 'ledge' ? C.white : C.ramp, 4, 0.2, 0.012, '-y');
  for (const w of PARAPET) block(m, w, C.white, 4, 0.7, 0.03, '-y');
  return m;
}

export function buildOutside() {
  const m = new Mesh(), C = COLOR, up = [0, 1, 0], H = HOUSE;
  // sand and lawn rolling away to the haze
  m.grid(Array.from({ length: 72 }, (_, i) => i / 72 * PI * 2), [0, 0.03, 0.08, 0.16, 0.3, 0.5, 0.75, 1], (a, t) => { const c = cos(a), s = sin(a), k = min(24.3 / abs(c || 1e-6), 17.3 / abs(s || 1e-6)), r = k + (150 - k) * t * t + t * 9, x = c * r, z = s * r; return [[x, -0.42 - t * 1.2, z], up, [x, z]]; }, C.sand, 6, false, true);
  // a low white clubhouse, all glass and glow
  block(m, [H.x, H.h / 2 - 0.4, H.z, H.hx, H.h / 2 + 0.1, H.hz], C.white, 4, 0.6, 0.04, '-y'); block(m, [H.x + H.over / 2, H.h - 0.2 + H.roof, H.z, H.hx + H.over / 2 + 0.3, H.roof / 2, H.hz + 0.5], C.white, 4, 0.7, 0.05);
  for (let i = 0; i < 5; i++) { const z = H.z - H.hz + 1.3 + i * 3.35; block(m, [H.x + H.hx + 0.01, 1.75, z + 0.75, 0.03, 1.45, 1.32], [1, 1, 1], 7, 3, 0.02); }
  for (let i = 0; i < 6; i++) block(m, [H.x + H.hx + H.over + 0.05, H.h / 2 - 0.35, H.z - H.hz + 0.2 + i * (H.hz * 2 - 0.4) / 5, 0.07, H.h / 2 + 0.05, 0.07], C.white, 4, 0.6, 0.02);
  for (const [x, z, hx, hz] of [[-26.6, 0, 0.7, 10], [0, 19.6, 12, 0.7], [26.8, 3, 0.7, 9], [-4, -19.6, 11, 0.7]]) { block(m, [x, -0.1, z, hx, 0.34, hz], C.white, 4, 0.8, 0.04, '-y'); block(m, [x, 0.42, z, hx - 0.1, 0.3, hz - 0.1], C.grass, 5, 0.5, 0.1, '-y'); }
  return m;
}
export const isShade = kind => kind !== 5 && kind !== 6;

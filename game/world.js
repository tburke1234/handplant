// Every surface of the park, drawn from the same list of shapes the board rides on.
// Runs in the browser at start-up, and in node when tools/art bakes the light.
import { Vector3, Vector2, ShapeUtils } from '../vendor/three.module.min.js';
import { KIND, AREA, SHAPES, POOLS, WALLS, JUNGLE, TREES, LEAVES, HOUSES, TOWER, smooth, sdf } from './park.js?v=13';
const { sin, cos, abs, min, max, sqrt, PI, hypot, ceil } = Math;

// kinds: 0 floor, 1 plain concrete, 2 pool, 3 ramp face (stripes), 4 painted blocks, 5 foliage, 6 sand, 7 glowing, 8 bark, 9 planks, 10 rock, 11 jungle ground
export const COLOR = { floor: [0.60, 0.565, 0.53], ramp: [0.70, 0.675, 0.64], pool: [0.30, 0.60, 0.62], white: [0.80, 0.78, 0.74], coral: [0.86, 0.22, 0.13], teal: [0.06, 0.30, 0.34], mustard: [0.88, 0.47, 0.08], sand: [0.62, 0.45, 0.31], grass: [0.16, 0.25, 0.10], dark: [0.10, 0.115, 0.13], wood: [0.46, 0.27, 0.14], bark: [0.33, 0.215, 0.14], rock: [0.56, 0.50, 0.45], moss: [0.20, 0.27, 0.10], cream: [0.86, 0.78, 0.66] };
export const SUN_DIR = [14.5, 13.5, -28.6].map((v, _, a) => v / hypot(...a));

export const PARAPET = []; // low clean walls round the edge: [x, y, z, hx, hy, hz]
{ const T = 0.16, wallTo = (x0, x1, z0, z1, top) => PARAPET.push([(x0 + x1) / 2, (top - 0.5) / 2, (z0 + z1) / 2, (x1 - x0) / 2, (top + 0.5) / 2, (z1 - z0) / 2]), { x0, x1, z0, z1 } = AREA;
  wallTo(x0 - T, 9, z0 - T, z0, 2.52); wallTo(9, 13.5, z0 - T, z0, 0.85); wallTo(13.5, 28, z0 - T, z0, 1.75); wallTo(28, TOWER.x0, z0 - T, z0, 0.85); wallTo(TOWER.x0, x1 + T, z0 - T, z0, TOWER.h + 0.8);
  wallTo(x0 - T, x0, z0, 9, 2.52); wallTo(x0 - T, x0, 9, z1, 0.85); wallTo(x1, x1 + T, z0, TOWER.z1 + 0.2, TOWER.h + 0.8); wallTo(x1, x1 + T, TOWER.z1 + 0.2, 17, 0.85); wallTo(x1, x1 + T, 17, z1, 3.12);
  wallTo(x0 - T, 39, z1, z1 + T, 0.85); wallTo(39, x1 + T, z1, z1 + T, 3.12); }
export const PALMS = [[-28.4, -13, 8.2], [-30.5, -20, 9.6], [-29.5, 14.5, 8.8], [-31, 27, 9.8], [-28.6, 40, 8.4], [-30, 53, 9.4], [-13, -22.5, 9.0], [6.5, -22.5, 8.4], [21, -23, 9.6], [36, -22, 8.2], [50, -24, 9.4], [70.6, -20.5, 9.8], [71, -3, 8.4], [70.4, 9, 9.2], [71.5, 27, 8.8], [70.6, 44, 9.6], [62, 56, 8.6], [47, 55.6, 9.4], [36, 57, 8.2], [22, 55.4, 9.8], [6, 56.5, 8.8], [-10, 55.6, 9.2]];
export const HOUSE = { x: -34, z: 1.5, hx: 3.4, hz: 9, h: 4.3, roof: 0.28, over: 1.3 };
export const LAMPS = [[-24.35, -9.2, 2.4], [-24.35, 9.2, 0.8], [-24.35, 20, 0.8], [11.5, 23.5, 0], [9.6, -17.35, 0.8], [28.6, -17.35, 0.8], [44, -17.35, 0.8], [66.35, -5, 0.8], [66.35, 14, 0.8], [36, 19.4, 0], [35.4, 40.6, 0], [12.8, 51.35, 0.8], [36.4, 51.35, 0.8], [57, 13.8, 0], [31, 9.6, 0]];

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
const N3 = new Vector3();

// a box with softened edges, split finely enough to carry baked light
function block(m, [x, y, z, hx, hy, hz], c, kind, step = 0.4, r = 0.015, skip = '', co = 1, si = 0) {
  const face = (ax, s) => { const o = [[1, 2], [2, 0], [0, 1]][ax], h = [hx, hy, hz], C = [x, y, z], us = span(-h[o[0]], h[o[0]], step), vs = span(-h[o[1]], h[o[1]], step), edge = (a, H) => a.length > 2 && H > 0.08 ? [-H, -H + r, ...a.slice(1, -1), H - r, H] : [-H, -H + r, H - r, H];
    m.grid(edge(us, h[o[0]]), edge(vs, h[o[1]]), (u, v) => { const p = [0, 0, 0], n = [0, 0, 0], du = max(0, abs(u) - h[o[0]] + r) / r, dv = max(0, abs(v) - h[o[1]] + r) / r; n[ax] = s; n[o[0]] = Math.sign(u) * du * 0.7; n[o[1]] = Math.sign(v) * dv * 0.7; p[ax] = C[ax] + s * (h[ax] - r * 0.42 * min(1, du + dv)); p[o[0]] = C[o[0]] + u; p[o[1]] = C[o[1]] + v; const l = hypot(...n); const q = n.map(k => k / l), uv = ax === 1 ? [p[0], p[2]] : ax === 0 ? [p[2], p[1]] : [p[0], p[1]]; if (si) { const u = p[0] - x, w = p[2] - z; p[0] = x + u * co - w * si; p[2] = z + u * si + w * co; const nx = q[0]; q[0] = nx * co - q[2] * si; q[2] = nx * si + q[2] * co; } return [p, q, uv]; }, c, kind, false); };
  for (const [ax, s, id] of [[0, 1, '+x'], [0, -1, '-x'], [1, 1, '+y'], [1, -1, '-y'], [2, 1, '+z'], [2, -1, '-z']]) if (!skip.includes(id)) face(ax, s);
}
// quarter-circle profile: distance in from the toe -> height
const curve = (h, r, n) => { const top = Math.acos((r - h) / r); return Array.from({ length: n + 1 }, (_, i) => { const a = top * i / n; return [r * sin(a), r - r * cos(a), -sin(a), cos(a), r * a]; }); };

const poly = pts => { const a = pts.map(p => new Vector2(p[0], p[1])); return ShapeUtils.isClockWise(a) ? a.reverse() : a; };
export function buildPark() {
  const m = new Mesh(), C = COLOR, up = [0, 1, 0], { x0: X0, x1: X1, z0: Z0, z1: Z1 } = AREA;
  // a flat patch of ground with holes in it
  const flat = (outline, holes, c, kind) => { const o = poly(outline), hs = holes.map(h => poly(h).reverse()), all = [o, ...hs].flat(), at = all.map(p => m.v([p.x, 0, p.y], up, [p.x, p.y], c, kind, true)); for (const t of ShapeUtils.triangulateShape(o, hs)) m.tri(at[t[0]], at[t[1]], at[t[2]]); };
  const ring = (x, z, r, n = 56) => Array.from({ length: n }, (_, i) => [x + cos(i / n * PI * 2) * r, z + sin(i / n * PI * 2) * r]);
  const J = JUNGLE, R = 5, corner = (x, z, a) => Array.from({ length: 13 }, (_, i) => [x + cos(a + i / 12 * PI / 2) * R, z + sin(a + i / 12 * PI / 2) * R]), garden = [[J.x0, J.z0], ...corner(J.x1 - R, J.z0 + R, -PI / 2), [J.x1, J.z1], [J.x0, J.z1]];
  // painted circles, laid flush into the slab
  const discs = [[30, 18.5, [3.1, 2.6, 2.1, 1.5], ['coral', 'mustard', 'teal', 'cream']], [57.4, 26, [3.4, 2.2], ['teal', 'mustard']], [19, 9.8, [2.8, 2.2], ['mustard', 'coral']]], outer = discs.map(([x, z, r]) => ring(x, z, r[0]));
  flat([[X0, Z0], [X1, Z0], [X1, Z1], [J.x1, Z1], ...garden.slice(1, -2).reverse(), [X0, J.z0]], [...POOLS.map(q => q.rim.map(p => [p.x, p.z])), ...outer], C.floor, 0);
  flat(garden, [], C.moss, 11);
  for (const [x, z, r, c] of discs) r.forEach((q, i) => flat(ring(x, z, q), r[i + 1] ? [ring(x, z, r[i + 1])] : [], C[c[i]].map(v => v * 0.92), 0));
  // ---- pools
  for (const q of POOLS) {
    const rim = q.rim, [cx, cz] = q.center; let run = 0; const dist = rim.map((r, i) => (i ? run += r.distanceTo(rim[i - 1]) : 0)), f = q.d;
    m.grid(rim.map((r, i) => [r, dist[i]]), steps(40), ([r, d], s) => { const k = 1 - s ** 2.1, x = cx + (r.x - cx) * k, z = cz + (r.z - cz) * k; let lo = -3.8, hi = 0.02; if (s === 0) lo = hi = 0; else for (let i = 0; i < 40; i++) { const y = (lo + hi) / 2; f(x, y, z) > 0 ? lo = y : hi = y; } const y = s === 0 ? 0 : (lo + hi) / 2, e = 0.003; N3.set(f(x + e, y - 0.004, z) - f(x - e, y - 0.004, z), f(x, y - 0.004 + e, z) - f(x, y - 0.004 - e, z), f(x, y - 0.004, z + e) - f(x, y - 0.004, z - e)).normalize().negate(); return [[x, y, z], [N3.x, N3.y, N3.z], [d, y]]; }, C.pool, 2, true, true);
  }
  // ---- a profile swept along a path of [edge point, inward direction, distance]
  const sweep = (path, prof, L, deck, c, kind = 3, y0 = 0) => {
    m.grid(path, prof, ([x, z, ix, iz, s], [t, y, nt, ny, arc]) => { const q = L - t; return [[x + ix * q, y0 + y, z + iz * q], [ix * -nt, ny, iz * -nt], [s, arc]]; }, c, kind, true);
    if (deck > 0) { const top = prof.at(-1); m.grid(path, [top[0], L], ([x, z, ix, iz], t) => { const q = L - t; return [[x + ix * q, y0 + top[1], z + iz * q], up, [x + ix * q, z + iz * q]]; }, c, 1, true); }
  };
  const cap = (base, along, out, ts, y0 = 0, c = C.white) => m.grid(ts, steps(5), ([t, y], v) => [[base[0] + along[0] * t, y0 + y * v, base[1] + along[1] * t], [out[0], 0, out[1]], [t, y * v]], c, 4, false);
  const topOf = (prof, L, deck) => [...prof.map(p => [p[0], p[1]]), ...(deck > 0 ? span(prof.at(-1)[0], L, 0.4).slice(1).map(t => [t, prof.at(-1)[1]]) : [])];
  const back = (ox, oz, dx, dz, w, L, h, c, y0 = 0) => m.grid(span(-w, w, 0.5), steps(4), (s, v) => [[ox + dx * L + dz * s, y0 + h * v, oz + dz * L - dx * s], [dx, 0, dz], [s, h * v]], c, 4, false);
  for (const S of SHAPES) {
    const p = S.p, c = C[S.c];
    if (S.kind === KIND.box) {
      const ground = S.deck, step = S.house ? 0.55 : S.stair ? 0.3 : S.s === 9 ? 0.6 : 0.45; block(m, p.slice(0, 6), c, S.s, step, p[6], p[1] - p[4] < 0.02 && p[1] - p[4] > -0.5 ? '-y' : '', p[7], p[8]);
    } else if (S.kind === KIND.quarter) {
      const [ox, oz, dx, dz, w, h, r, L, y0] = p, prof = curve(h, r, h < 1.3 ? 12 : 20), ts = topOf(prof, L, S.deck), path = span(-w, w, 2).map(s => [ox + dx * L + dz * s, oz + dz * L - dx * s, -dx, -dz, s + w]);
      sweep(path, prof, L, S.deck, c, 3, y0); for (const s of [-1, 1]) cap([ox + dz * w * s, oz - dx * w * s], [dx, dz], [dz * s, -dx * s], ts, y0); back(ox, oz, dx, dz, w, L, h, C[S.back || 'white'], y0);
    } else if (S.kind === KIND.slope) {
      const [ox, oz, dx, dz, w, h, L, y0] = p; m.grid(span(-w, w, 3), steps(26), (s, t) => { const k = h * 6 * t * (1 - t) / L, l = hypot(1, k), x = ox + dx * L * t + dz * s, z = oz + dz * L * t - dx * s; return [[x, y0 + h * smooth(t), z], [-dx * k / l, 1 / l, -dz * k / l], h > 3 ? [s + w, 0.1 + t * L * 0.16] : [x, z]]; }, c, h > 3 ? 3 : 1, true);
      for (const q of [-1, 1]) cap([ox + dz * w * q, oz - dx * w * q], [dx, dz], [dz * q, -dx * q], steps(24).map(t => [t * L, h * smooth(t)]), y0);
    } else if (S.kind === KIND.hump) {
      const [cx, cz, R, h] = p; m.grid(Array.from({ length: 48 }, (_, i) => i / 48 * PI * 2), steps(16), (a, t) => { const x = cx + cos(a) * R * t, z = cz + sin(a) * R * t, s = h * 6 * t * (1 - t) / R, l = hypot(1, s); return [[x, h * (1 - smooth(t)) + 0.002, z], [cos(a) * s / l, 1 / l, sin(a) * s / l], [x, z]]; }, c, 1, true, true);
    } else if (S.kind === KIND.wave) {
      const [px, pz, sx, sz, k, aE, bE, h, r, L] = p, path = []; let s = 0; const put = (a, b, ia, ib) => path.push([px + sx * a, pz + sz * b, sx * ia, sz * ib, s]);
      for (const a of span(aE, k, 3)) { s = aE - a; put(a, 0, 0, 1); } const s1 = s; for (let i = 1; i <= 26; i++) { const a = i / 26 * PI / 2; s = s1 + a * (k - 2); put(k - k * sin(a), k - k * cos(a), sin(a), cos(a)); } const s2 = s; for (const b of span(k, bE, 3).slice(1)) { s = s2 + b - k; put(0, b, 1, 0); }
      const prof = curve(h, r, 22), ts = topOf(prof, L, S.deck); sweep(path, prof, L, S.deck, c); const bend = path.slice(ceil((aE - k) / 3 - 1e-6), ceil((aE - k) / 3 - 1e-6) + 27); m.grid(bend, [0, 1], ([x, z], t) => { const X = x + (px - x) * t, Z = z + (pz - z) * t; return [[X, h, Z], up, [X, Z]]; }, c, 1, true);
      cap([px + sx * aE, pz + sz * L], [0, -sz], [sx, 0], ts); cap([px + sx * L, pz + sz * bE], [-sx, 0], [0, sz], ts);
    } else if (S.kind === KIND.wall) {
      const [ox, oz, dx, dz, w, h, r, T] = p, prof = curve(r, r, 18), P = (s, q) => [ox - dx * q + dz * s, oz - dz * q - dx * s];
      m.grid(span(-w, w, 3.5), prof, (s, [t, y, nt, ny, arc]) => { const [x, z] = P(s, r - t); return [[x, y + 0.001, z], [dx * nt, ny, dz * nt], [s + w, arc]]; }, c, 3, false);
      m.grid(span(-w, w, 0.45), span(r, h, 0.3), (s, y) => { const [x, z] = P(s, 0); return [[x, y, z], [-dx, 0, -dz], [s + w, y + r * (PI / 2 - 1)]]; }, c, 3, false);
      m.grid(span(-w, w, 0.45), [0, -T], (s, q) => { const [x, z] = P(s, q); return [[x, h, z], up, [x, z]]; }, C.white, 4, false);
      for (const e of [-1, 1]) m.grid([...prof.map(q => [r - q[0], q[1]]), [0, h], [-T, h]], steps(6), ([q, y], v) => { const [x, z] = P(e * w, q); return [[x, y * v, z], [dz * e, 0, -dx * e], [q, y * v]]; }, C.white, 4, false);
    } else if (S.kind === KIND.pipe) {
      const [cx, cy, cz, dx, dz, R, T, L] = p, around = Array.from({ length: 72 }, (_, i) => i / 72 * PI * 2), at = (a, q, rr) => [cx + dx * q + dz * sin(a) * rr, cy - cos(a) * rr, cz + dz * q - dx * sin(a) * rr], n = (a, s) => [dz * sin(a) * s, -cos(a) * s, -dx * sin(a) * s];
      m.grid(around, span(-L, L, 0.9), (a, q) => { const P = at(a, q, R); P[1] = max(P[1], 0.003); return [P, n(a, -1), [q + L, R * min(a, 2 * PI - a)]]; }, c, 3, false, true); m.grid(around, span(-L, L, 0.9), (a, q) => [at(a, q, R + T), n(a, 1), [q, R * a]], C.white, 4, false, true);
      for (const s of [-1, 1]) m.grid(around, [R, R + T], (a, rr) => [at(a, L * s, rr), [dx * s, 0, dz * s], [rr, a * R]], C.coral, 4, false, true);
    } else if (S.kind === KIND.limb) {
      const A = new Vector3(p[0], p[1], p[2]), B = new Vector3(p[3], p[4], p[5]), D = B.clone().sub(A), L = D.length(), big = p[6] > 0.4; D.normalize(); const U = new Vector3(abs(D.y) > 0.8 ? 1 : 0, abs(D.y) > 0.8 ? 0 : 1, 0).cross(D).normalize(), W = D.clone().cross(U), n = big ? 22 : 9, ends = [-1, -0.7, -0.35], rows = [...ends.map(e => [0, e]), ...span(0, 1, (big ? 0.5 : 0.45) / L).map(t => [t, 0]), ...ends.slice().reverse().map(e => [1, -e])];
      m.grid(rows, Array.from({ length: n + 1 }, (_, i) => i / n * PI * 2), ([t, e], a) => { const r = p[6] + (p[7] - p[6]) * t, k = sqrt(max(0, 1 - e * e)), q = U.clone().multiplyScalar(cos(a) * k).addScaledVector(W, sin(a) * k).addScaledVector(D, e), P = A.clone().addScaledVector(D, L * t).addScaledVector(q, r); return [[P.x, P.y, P.z], [q.x, q.y, q.z], [a / PI / 2 * ceil(p[6] * 6), t * L + e * r]]; }, c, S.s, false);

    } else if (S.kind === KIND.disc) {
      const [cx, cy, cz, R, h] = p, around = Array.from({ length: 36 }, (_, i) => i / 36 * PI * 2); for (const s of [1, -1]) m.grid(around, [0.02, R * 0.35, R * 0.7, R - 0.03], (a, r) => { const x = cx + cos(a) * r, z = cz + sin(a) * r; return [[x, cy + h * s, z], [0, s, 0], [x, z]]; }, c, 9, false, true);
      m.grid(around, [[0.71, 1], [0, 0.72], [0, -0.72], [-0.71, -1]], (a, [ny, k]) => [[cx + cos(a) * (abs(k) === 1 ? R - 0.03 : R), cy + h * k, cz + sin(a) * (abs(k) === 1 ? R - 0.03 : R)], [cos(a) * sqrt(1 - ny * ny), ny, sin(a) * sqrt(1 - ny * ny)], [a * R, cy + h * k]], c, 9, false, true);
    } else if (S.kind === KIND.rock) {
      const [cx, cy, cz, rx, ry, rz, co, si] = p, q = cx * 3.1 + cz, P = (a, e) => { // a boulder: knobbly and faceted, never more than a few centimetres off the shape you climb
          const k = sqrt(max(0, 1 - e * e)), x = cos(a) * k, z = sin(a) * k, d = 1 + 0.05 * sin(x * 4.1 + q) * cos(z * 3.7 - q + e * 3) + 0.03 * sin(x * 8.3 + z * 7.1 + e * 9 + q) - 0.05 * max(0, sin(x * 2.3 - z * 2.9 + e * 2.2 + q * 2)) ** 3, u = x * rx * d, w = z * rz * d; return [cx + u * co - w * si, cy + e * ry * d, cz + u * si + w * co]; };
      m.grid(Array.from({ length: 34 }, (_, i) => i / 34 * PI * 2), span(-0.35, 0.999, 0.065), (a, e) => { const o = P(a, e), h = 0.02, A = P(a + h, e), B = P(a - h, e), D = P(a, min(0.9995, e + h)), E = P(a, e - h), t = [0, 1, 2].map(i => A[i] - B[i]), v = [0, 1, 2].map(i => D[i] - E[i]); let n = [t[1] * v[2] - t[2] * v[1], t[2] * v[0] - t[0] * v[2], t[0] * v[1] - t[1] * v[0]], l = hypot(...n) || 1; if (n[0] * (o[0] - cx) + n[1] * (o[1] - cy) + n[2] * (o[2] - cz) < 0) l = -l; n = l ** 2 < 1e-16 ? [0, 1, 0] : n.map(q => q / l); return [o, e > 0.99 ? [0, 1, 0] : n, [o[0] + o[2] * 0.3, o[1] + o[2] * 0.8]]; }, c, 10, false, true);
    }
  }
  for (const w of PARAPET) block(m, w, C.white, 4, 0.7, 0.03, '-y');
  // windows and doors on the terrace houses
  HOUSES.forEach(([x0, x1, z0, , h], i) => { const n = i === 3 ? 2 : 3; for (let f = 0; f < (h > 3.6 ? 2 : 1); f++) for (let k = 0; k < n; k++) { const x = x0 + (x1 - x0) * (k + 0.5) / n; block(m, [x, 1.05 + f * h * 0.52, z0 - 0.012, 0.42, k === 1 && !f ? 0.95 : 0.5, 0.02], [1, 1, 1], 7, 3, 0.01); const y = 1.05 + f * h * 0.52, H = k === 1 && !f ? 0.95 : 0.5; block(m, [x, y, z0 - 0.03, 0.018, H, 0.02], C.white, 4, 1, 0.006); block(m, [x, y + 0.12, z0 - 0.03, 0.42, 0.018, 0.02], C.white, 4, 1, 0.006); for (const e of [-1, 1]) { block(m, [x + e * 0.44, y, z0 - 0.03, 0.03, H + 0.05, 0.035], C.white, 4, 1, 0.008); block(m, [x, y + e * (H + 0.02), z0 - 0.04, 0.5, 0.03, 0.05], C.white, 4, 1, 0.008); } } });
  return m;
}

export function buildOutside() {
  const m = new Mesh(), C = COLOR, up = [0, 1, 0], H = HOUSE, cx = (AREA.x0 + AREA.x1) / 2, cz = (AREA.z0 + AREA.z1) / 2, wx = (AREA.x1 - AREA.x0) / 2 + 0.3, wz = (AREA.z1 - AREA.z0) / 2 + 0.3;
  // sand and lawn rolling away to the haze
  m.grid(Array.from({ length: 96 }, (_, i) => i / 96 * PI * 2), [0, 0.03, 0.08, 0.16, 0.3, 0.5, 0.75, 1], (a, t) => { const c = cos(a), s = sin(a), k = min(wx / abs(c || 1e-6), wz / abs(s || 1e-6)), r = k + (175 - k) * t * t + t * 9, x = cx + c * r, z = cz + s * r; return [[x, -0.42 - t * 1.2, z], up, [x, z]]; }, C.sand, 6, false, true);
  // a low white clubhouse, all glass and glow
  block(m, [H.x, H.h / 2 - 0.4, H.z, H.hx, H.h / 2 + 0.1, H.hz], C.white, 4, 0.6, 0.04, '-y'); block(m, [H.x + H.over / 2, H.h - 0.2 + H.roof, H.z, H.hx + H.over / 2 + 0.3, H.roof / 2, H.hz + 0.5], C.white, 4, 0.7, 0.05);
  for (let i = 0; i < 5; i++) { const z = H.z - H.hz + 1.3 + i * 3.35; block(m, [H.x + H.hx + 0.01, 1.75, z + 0.75, 0.03, 1.45, 1.32], [1, 1, 1], 7, 3, 0.02); }
  for (let i = 0; i < 6; i++) block(m, [H.x + H.hx + H.over + 0.05, H.h / 2 - 0.35, H.z - H.hz + 0.2 + i * (H.hz * 2 - 0.4) / 5, 0.07, H.h / 2 + 0.05, 0.07], C.white, 4, 0.6, 0.02);
  for (const [x, z, hx, hz] of [[-26.6, 0, 0.7, 10], [-26.6, 34, 0.7, 13], [12, 53.6, 20, 0.7], [68.8, 4, 0.7, 11], [-4, -19.6, 11, 0.7], [38, -19.6, 14, 0.7]]) { block(m, [x, -0.1, z, hx, 0.34, hz], C.white, 4, 0.8, 0.04, '-y'); block(m, [x, 0.42, z, hx - 0.1, 0.3, hz - 0.1], C.grass, 5, 0.5, 0.1, '-y'); }
  return m;
}
export const isShade = kind => kind !== 5 && kind !== 6;

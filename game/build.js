// The sandbox: things you put down yourself, on the mountain or in the park. Only the solid things
// live here; built.js draws them. They are kept between visits, and leave when another game starts.
import { Vector3 } from '../vendor/three.module.min.js';
import { ramp, addSolid, dropSolid, placed, snowY, midX, wide, downAt, TRUNKS, KICKS, RAILS3, LONG } from './hill.js?v=22';
import { addRail, dropRail, sdf, poolD, AREA } from './park.js?v=22';
const { sin, cos, max, min, abs, hypot, atan2, PI } = Math, clamp = (v, a, b) => max(a, min(b, v));
export const PIECES = {
  kicker: { name: 'Kicker', brief: 'A jump', len: 6.5, w: 4.6, high: 1.15, land: 11 },
  big: { name: 'Big kicker', brief: 'A huge jump', len: 9.5, w: 5.4, high: 2, land: 17 },
  rail: { name: 'Rail', brief: 'Jump on and slide', len: 10, w: 1.2 },
  rainbow: { name: 'Rainbow rail', brief: 'Slide up and over', len: 10, w: 1.2 },
  boost: { name: 'Speed pad', brief: 'Ride over it to go fast', len: 3, w: 3.6, pad: true },
  tramp: { name: 'Trampoline', brief: 'Bounces you sky high', len: 2.8, w: 2.8, pad: true },
};
export const MOST = 24;
const SPREAD = [[0, 0], [3, 0], [6, 0], [2, 3.5], [2, -3.5], [6, 5], [6, -5]];      // straight ahead if there is room, else a little further or beside it
const spots = (p, from = 0, to = p.len) => { const n = Math.ceil((to - from) / 1.5), out = []; for (let i = 0; i <= n; i++) { const d = from + (to - from) * i / n; out.push([p.x - sin(p.yaw) * d, p.z - cos(p.yaw) * d]); } return out; };
const landing = p => PIECES[p.kind].land ? spots(p, p.len, p.len + PIECES[p.kind].land) : [], near = (P, Q, d) => P.some(([a, b]) => Q.some(([x, z]) => hypot(a - x, b - z) < d));      // where a jump comes down
const FIXED = [...KICKS.map(k => { const a = k.row[0].a, b = k.at; return { w: k.w, at: k.row.flatMap(r => [[r.a[0], r.a[2]], [r.b[0], r.b[2]]]), land: spots({ x: b[0], z: b[2], yaw: atan2(a[0] - b[0], a[2] - b[2]) }, 0, 11) }; }), ...RAILS3.map(r => ({ w: 1.2, at: [0, 0.25, 0.5, 0.75, 1].map(t => [r.pts[0].x + (r.pts[1].x - r.pts[0].x) * t, r.pts[0].z + (r.pts[1].z - r.pts[0].z) * t]) }))];

// the two places you can build. Y is the height of the ground
const taken = (p, list, x, z) => list.some(o => spots(o).some(([a, b]) => hypot(a - x, b - z) < (p.w + o.w) / 2 + 0.3));
export const SITES = {
  hill: { Y: snowY, size: 1, near: [9, 0.8, 10, 24], holds: (x, z) => abs(x - midX(z)) <= 40 && z <= 10 && z >= -LONG,
    no(p, x, z) { const off = abs(x - midX(z)) - wide(z) * 0.62; if (off > 5 || z > 2 || z < -(LONG - 6)) return 'Too close to the edge'; for (const t of TRUNKS) if (hypot(t.x - x, t.z - z) < p.w / 2 + t.r + 0.5) return 'A tree is in the way'; for (const f of FIXED) for (const [a, b] of f.at) if (hypot(a - x, b - z) < (p.w + f.w) / 2 + 0.3) return 'Something is already there'; return ''; } },
  park: { Y: () => 0, size: 0.8, near: [5, 0.7, 6, 14], holds: (x, z) => x > AREA.x0 && x < AREA.x1 && z > AREA.z0 && z < AREA.z1,
    no(p, x, z) { for (const e of [-0.5, 0, 0.5]) { const X = x + e * p.w * cos(p.yaw), Z = z - e * p.w * sin(p.yaw), g = sdf(X, 0.12, Z); if (!SITES.park.holds(X, Z) || g < 0.09 || g > 0.13 || sdf(X, 1.1, Z) < 0.85 || poolD(X, 0, Z) < 0.8) return 'Needs flat, open ground'; } return ''; } },
};

export class Builder {
  constructor(where = 'hill') { this.where = where; this.site = SITES[where]; this.list = []; this.gone = null; this.shown = false; this.turn = 0; }      // turn goes up whenever something changes
  make(kind, x, z, yaw) {
    const k = PIECES[kind], p = { kind, x, z, yaw, len: k.len, w: k.w, solids: [], rails: [] }; const Y = this.site.Y; if (k.pad) return p; if (k.high) { p.ramp = ramp(x, z, yaw, k.high * this.site.size, k.len, k.w, Y); p.solids = p.ramp.row; return p; }
    const n = kind === 'rail' ? 6 : 16, P = t => { const X = x - sin(yaw) * k.len * t, Z = z - cos(yaw) * k.len * t; return [X, Y(X, Z), Z]; }, a = P(0), b = P(1), pts = []; for (let i = 0; i <= n; i++) { const t = i / n, q = P(t), line = a[1] + (b[1] - a[1]) * t; pts.push(new Vector3(q[0], max(line + 0.38 + 0.12 * t + (kind === 'rainbow' ? 1.15 * sin(t * PI) : 0), q[1] + 0.3), q[2])); }
    p.rails = [{ kind: 'rail', name: kind === 'rail' ? 'round rail' : 'rainbow rail', pts, course: true, built: true }]; return p;
  }
  // is there room? Says what is in the way
  blocked(p) {
    for (const [x, z] of spots(p)) { if (taken(p, this.list, x, z)) return 'Something is already there'; const no = this.site.no(p, x, z); if (no) return no; } return '';
  }
  // would somebody land on something? Only asked when the game picks the place
  crowded(p) { const at = spots(p), land = landing(p); return this.list.some(o => near(landing(o), at, (p.w + o.w) / 2) || near(land, spots(o), (p.w + o.w) / 2)) || this.where === 'hill' && (FIXED.some(f => (f.land && near(f.land, at, (p.w + f.w) / 2)) || near(land, f.at, (p.w + f.w) / 2)) || TRUNKS.some(t => near(land, [[t.x, t.z]], p.w / 2 + 0.3))); }
  // put one down in front of this rider, far enough off to line it up
  ahead(kind, s) {
    if (!PIECES[kind]) return { why: 'No such piece' }; if (this.list.length >= MOST) return { why: `${MOST} is the most. Take one away first` };
    const v = s.off ? 0 : s.speed, at = s.off ? s.headW : s.pos, yaw = v > 1.5 ? atan2(-s.vel.x, -s.vel.z) : atan2(-s.flat.x, -s.flat.z), [n0, n1, n2, n3] = this.site.near, d0 = clamp(n0 + v * n1, n2, n3); let why = ''; const put = (p, more) => { const q = this.make(p.kind, p.x, p.z, p.yaw); this.list.push(q); this.gone = null; if (this.shown) this.enter(q); this.turn++; return { piece: q, ...more }; }, room = (p, asked) => { const no = this.blocked(p); why ||= no; return !no && (asked || !this.crowded(p)); };
    const { len, w } = PIECES[kind]; for (const [more, side] of SPREAD) { const d = d0 + more, p = { kind, x: at.x - sin(yaw) * d + cos(yaw) * side, z: at.z - cos(yaw) * d - sin(yaw) * side, yaw, len, w }; if (room(p, !more && !side)) return put(p, { side }); }
    if (this.where !== 'hill') { // the nearest open ground, looking ahead first
      for (let d = 7; d < 34; d += 3) for (let k = 0; k < 16; k++) { const a = yaw + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * PI / 8, x = at.x - sin(a) * d, z = at.z - cos(a) * d; for (const y of [a, a + PI / 2]) { const p = { kind, x, z, yaw: y, len, w }; if (room(p)) return put(p, { away: Math.round(d) }); } } return { why };
    }
    // all full here: the next free place down the hill, in your lane first, so a few taps make a whole run
    const lane = clamp(at.x - midX(at.z), -4, 4); for (let d = d0 + 6; d < 180; d += 3) for (const u of [lane, lane > 0 ? lane - 4 : lane + 4, lane > 0 ? lane - 8 : lane + 8]) { const z = at.z - d, p = { kind, x: midX(z) + u, z, yaw: downAt(z - len / 2), len, w }; if (room(p)) return put(p, { down: Math.round(d) }); }
    return { why };
  }
  enter(p) { p.solids.forEach(addSolid); placed.n += p.solids.length; p.rails.forEach(addRail); } leave(p) { p.solids.forEach(dropSolid); placed.n -= p.solids.length; p.rails.forEach(dropRail); }
  show(on) { if (on === this.shown) return; this.shown = on; for (const p of this.list) on ? this.enter(p) : this.leave(p); this.turn++; }
  // take the last one away. Straight after clearing everything, bring it all back instead
  undo() { if (this.gone) { for (const p of this.gone) { this.list.push(p); if (this.shown) this.enter(p); } this.gone = null; this.turn++; return 'back'; } const p = this.list.pop(); if (!p) return ''; if (this.shown) this.leave(p); this.turn++; return 'one'; }
  clear() { if (!this.list.length) return false; if (this.shown) this.list.forEach(p => this.leave(p)); this.gone = this.list; this.list = []; this.turn++; return true; }
  save() { return this.list.map(p => [p.kind, +p.x.toFixed(2), +p.z.toFixed(2), +p.yaw.toFixed(3)]); }
  load(rows) { if (!Array.isArray(rows)) return; for (const r of rows.slice(0, MOST)) { if (!Array.isArray(r)) continue; const [kind, x, z, yaw] = r; if (!Object.hasOwn(PIECES, kind) || ![x, z, yaw].every(Number.isFinite) || !this.site.holds(x, z)) continue; const p = this.make(kind, x, z, yaw); this.list.push(p); if (this.shown) this.enter(p); } this.turn++; }
}

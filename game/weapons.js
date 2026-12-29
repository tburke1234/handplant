// What the weapons look like, in hands and in the air. arms.js and modes.js say what they do.
import * as THREE from '../vendor/three.module.min.js';
import { INK, merge, tint, box, rod, ball } from './geo.js?v=18';
import { sdf } from './park.js?v=18';
import { ARMS } from './arms.js?v=18';
const V = THREE.Vector3, UP = new V(0, 1, 0), FWD = new V(0, 0, -1), A = new V(), B = new V(), C = new V(), D = new V(), Q = new THREE.Quaternion(), E = new THREE.Euler(0, 0, 0, 'YXZ'), M = new THREE.Matrix4(), ZERO = new V(), clamp = (v, a, b) => Math.max(a, Math.min(b, v)), smooth = t => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };
const bare = g => { g = g.index ? g.toNonIndexed() : g; g.deleteAttribute('uv'); return g; }, flatten = g => { g = bare(g); g.computeVertexNormals(); return g; };
// a side view (forward, up) pushed out sideways with soft edges
const slab = (pts, wide, soft, color, holes = []) => { const s = new THREE.Shape(pts.map(p => new THREE.Vector2(...p))); for (const h of holes) s.holes.push(new THREE.Path(h.map(p => new THREE.Vector2(...p)))); return bare(tint(new THREE.ExtrudeGeometry(s, { depth: wide, bevelThickness: soft, bevelSize: soft, bevelSegments: 3, curveSegments: 10 }).translate(0, 0, -wide / 2).rotateY(Math.PI / 2), color)); };
const v = (x, y, z) => new V(x, y, z), BLADE = 0.98;

// everything points along -Z, with the palm at the origin
function pistol(c) {
  const guard = []; for (let i = 0; i <= 10; i++) { const a = Math.PI * (1 + i / 10); guard.push([0.035 + Math.cos(a) * 0.036, -0.004 + Math.sin(a) * 0.036]); }
  return merge([
    slab([[-0.052, 0.034], [0.205, 0.034], [0.214, 0.044], [0.214, 0.078], [0.206, 0.088], [-0.045, 0.088], [-0.058, 0.076]], 0.026, 0.006, INK.cream), slab([[-0.05, 0.006], [0.15, 0.006], [0.165, 0.018], [0.165, 0.034], [-0.052, 0.034]], 0.022, 0.005, INK.night),
    slab([[-0.045, 0.014], [0.006, 0.014], [-0.012, -0.086], [-0.022, -0.096], [-0.068, -0.09], [-0.072, -0.08]], 0.0185, 0.007, c), slab([...guard, [0.064, -0.004], ...guard.slice().reverse().map(([x, y]) => [0.035 + (x - 0.035) * 0.78, -0.004 + (y + 0.004) * 0.78])], 0.012, 0.002, INK.night), slab([[0.03, 0.006], [0.042, 0.006], [0.034, -0.022], [0.026, -0.02]], 0.008, 0.002, INK.coral),
    bare(tint(new THREE.CylinderGeometry(0.0195, 0.0195, 0.03, 20).rotateX(Math.PI / 2).translate(0, 0.061, -0.228), INK.coral)), bare(tint(new THREE.CylinderGeometry(0.01, 0.01, 0.004, 16).rotateX(Math.PI / 2).translate(0, 0.061, -0.2435), '#15151c')),
    ...[0, 1, 2, 3].map(i => bare(box(0.041, 0.034, 0.005, 0, 0.066, 0.034 - i * 0.012, INK.aqua))), bare(box(0.0405, 0.008, 0.12, 0, 0.05, -0.12, c)), bare(box(0.007, 0.012, 0.012, 0, 0.099, -0.195, INK.mustard)), bare(box(0.022, 0.012, 0.01, 0, 0.099, 0.04, INK.night)),
  ]);
}
const LIMB = [[0, 0.052], [0.1, 0.045], [0.24, 0.05], [0.38, -0.005], [0.5, -0.09], [0.585, -0.055], [0.62, -0.02]];      // height, how far in front of the hand
function bow(c) {
  const parts = []; for (const s of [-1, 1]) { const curve = new THREE.CatmullRomCurve3(LIMB.map(([y, f]) => v(0, y * s, -f))), g = new THREE.TubeGeometry(curve, 26, 0.016, 8, false), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const k = Math.floor(i / 9) / 26, m = curve.getPointAt(k), w = 1.25 - k * 0.55; p.setXYZ(i, m.x + (p.getX(i) - m.x) * w * 1.35, m.y + (p.getY(i) - m.y) * w * 0.8, m.z + (p.getZ(i) - m.z) * w * 0.62); } g.computeVertexNormals(); parts.push(bare(tint(g, c))); parts.push(bare(ball(0.017, INK.cream, 0, 0.622 * s, 0.018, 1, 1, 1, 10)), bare(box(0.036, 0.03, 0.026, 0, 0.2 * s, -0.052, INK.mustard)), bare(box(0.028, 0.022, 0.024, 0, 0.42 * s, 0.028, INK.cream))); }
  parts.push(bare(tint(new THREE.CapsuleGeometry(0.02, 0.1, 6, 14).translate(0, -0.012, -0.05), INK.night))); for (let i = -2; i <= 2; i++) parts.push(bare(tint(new THREE.TorusGeometry(0.021, 0.003, 6, 16).rotateX(Math.PI / 2).translate(0, i * 0.022 - 0.012, -0.05), INK.coral))); parts.push(bare(box(0.03, 0.01, 0.05, 0.012, 0.052, -0.05, INK.cream))); return merge(parts);
}
export function arrowGeo(c) {
  const parts = [bare(rod(v(0, 0, 0), v(0, 0, -0.66), 0.0058, '#d9a86a', 8)), bare(tint(new THREE.ConeGeometry(0.017, 0.055, 4).rotateX(-Math.PI / 2).translate(0, 0, -0.685), '#dfe3ea')), bare(rod(v(0, 0, 0.004), v(0, 0, -0.018), 0.0085, INK.night, 8))]; for (let i = 0; i < 3; i++) { const s = new THREE.Shape([[0, 0], [0.019, 0.012], [0.019, 0.062], [0, 0.092]].map(p => new THREE.Vector2(...p))); parts.push(bare(tint(new THREE.ExtrudeGeometry(s, { depth: 0.0024, bevelEnabled: false }).translate(0.005, 0, -0.0012).rotateX(-Math.PI / 2).translate(0, 0, -0.012).rotateZ(i * Math.PI * 2 / 3 + Math.PI / 2), i ? c : INK.cream))); } return merge(parts);
}
function sword(c) {
  const steel = '#e8edf4', blade = flatten(new THREE.CylinderGeometry(0.03, 0.037, 0.8, 4, 1).scale(1, 1, 0.26).rotateX(-Math.PI / 2).translate(0, 0, -0.5)), tip = flatten(new THREE.ConeGeometry(0.03, 0.11, 4).scale(1, 1, 0.26).rotateX(-Math.PI / 2).translate(0, 0, -0.955)), parts = [tint(blade, steel), tint(tip, steel), bare(box(0.013, 0.0215, 0.6, 0, 0, -0.43, c))];
  parts.push(bare(tint(new THREE.CapsuleGeometry(0.0165, 0.17, 6, 14).rotateZ(Math.PI / 2).scale(1, 1, 1.15).translate(0, 0, -0.088), INK.mustard)), bare(ball(0.024, INK.coral, 0.1, 0, -0.088, 1, 1, 1, 12)), bare(ball(0.024, INK.coral, -0.1, 0, -0.088, 1, 1, 1, 12)), bare(tint(new THREE.CapsuleGeometry(0.0165, 0.15, 6, 14).rotateX(Math.PI / 2), INK.night)), bare(ball(0.027, INK.mustard, 0, 0, 0.1, 1, 1, 1, 14))); for (let i = 0; i < 6; i++) parts.push(bare(tint(new THREE.TorusGeometry(0.0175, 0.0028, 6, 16).translate(0, 0, -0.055 + i * 0.024), c))); return merge(parts);
}

const glow = (c, k, o = {}) => new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(k), fog: false, ...o }), NOCK = 0.02;
export class Armoury {
  constructor(root, looks) {
    this.root = root; this.looks = looks; this.sets = []; this.t = 0; const mk = (g, m, o = root) => { const k = new THREE.Mesh(g, m); k.visible = false; k.frustumCulled = false; o.add(k); return k; };
    this.mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.38, metalness: 0.05 }); this.steel = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.22, metalness: 0.55 }); this.cord = new THREE.MeshBasicMaterial({ color: '#fff6e6' }); this.pin = new THREE.CylinderGeometry(0.0024, 0.0024, 1, 5).translate(0, 0.5, 0);
    // in the air, and stuck in things
    this.bullets = Array.from({ length: 22 }, () => { const m = mk(new THREE.CapsuleGeometry(0.03, 0.34, 4, 10).rotateX(Math.PI / 2).translate(0, 0, 0.17), glow(INK.mustard, 2.6)); return m; }); this.arrows = Array.from({ length: 12 }, () => mk(arrowGeo(INK.coral), this.mat)); this.stuck = Array.from({ length: 14 }, () => { const m = mk(arrowGeo(INK.coral), this.mat); m.life = 0; return m; }); this.ns = 0;
    // a thin beam and a dot for each hand in the headset, and the ring round whoever you are about to hit
    this.beams = [0, 1].map(() => { const g = new THREE.CylinderGeometry(0.0016, 0.0034, 1, 6, 1, true).translate(0, 0.5, 0), b = mk(g, glow(INK.aqua, 1.8, { transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false })), d = mk(new THREE.SphereGeometry(1, 14, 10), glow(INK.cream, 2, { depthTest: false, transparent: true })); d.renderOrder = 42; return { b, d }; }); this.dots = Array.from({ length: 12 }, () => mk(new THREE.SphereGeometry(1, 8, 6), glow(INK.cream, 1.8, { transparent: true, opacity: 0.85 })));
    this.ring = mk(new THREE.RingGeometry(0.46, 0.53, 40), glow(INK.coral, 2, { transparent: true, depthTest: false, side: THREE.DoubleSide })); this.ring.renderOrder = 14; this.trails = [];
  }
  // the three models for one hand of one rider, made the first time they are needed
  set(i, side) {
    const key = i * 2 + side; if (this.sets[key]) return this.sets[key]; const c = this.looks[i].tint, G = new THREE.Group(), k = { G, kind: null, q: null, kick: 0 }; this.root.add(G);
    k.gun = new THREE.Mesh(pistol(c), this.mat); k.sword = new THREE.Mesh(sword(c), this.steel); k.bow = new THREE.Group(); k.bow.add(new THREE.Mesh(bow(c), this.mat)); k.cords = [0, 1].map(() => { const m = new THREE.Mesh(this.pin, this.cord); k.bow.add(m); return m; }); k.arrow = new THREE.Mesh(arrowGeo(c), this.mat); k.bow.add(k.arrow); for (const n of ['gun', 'bow', 'sword']) { k[n].visible = false; k[n].traverse(o => { o.frustumCulled = false; }); G.add(k[n]); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(14 * 6), 3)); g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(14 * 6), 3)); const ix = []; for (let j = 0; j < 13; j++) ix.push(j * 2, j * 2 + 1, j * 2 + 2, j * 2 + 1, j * 2 + 3, j * 2 + 2); g.setIndex(ix); k.trail = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false })); k.trail.frustumCulled = false; k.trail.visible = false; this.root.add(k.trail); k.pts = []; k.tint = new THREE.Color(c); return this.sets[key] = k;
  }
  // one weapon in one hand. Where the palm is, which way it points, and for a bow how far it is drawn
  hold(i, side, kind, at, q, dt, o = {}) {
    const k = this.set(i, side), show = !!kind && o.show !== false; k.used = true; k.G.visible = show; for (const n of ['gun', 'bow', 'sword']) k[n].visible = n === kind; if (!show) { k.q = null; k.pts.length = 0; k.trail.visible = false; return k; }
    if (!k.q || k.kind !== kind) { k.q = q.clone(); k.grow = 0; k.kind = kind; } k.q.slerp(q, o.stiff ? 1 : 1 - Math.exp(-dt * 26)); k.grow = Math.min(1, (k.grow ?? 1) + dt * 6); k.kick = Math.max(0, k.kick - dt * 8); k.G.quaternion.copy(k.q); if (kind === 'gun') k.G.quaternion.multiply(Q.setFromAxisAngle(A.set(1, 0, 0), k.kick * 0.28)); k.G.position.copy(at).add(A.set(0, 0, k.kick * (kind === 'gun' ? 0.035 : 0)).applyQuaternion(k.q)); k.G.scale.setScalar(0.6 + 0.4 * smooth(k.grow));
    if (kind === 'bow') { const d = clamp(o.draw || 0, 0, 1), pull = NOCK + d * 0.42; k.bow.rotation.z = -0.16; for (const j of [0, 1]) { const s = j ? 1 : -1, m = k.cords[j]; A.set(0, 0.622 * s, 0.02); B.set(0, 0, pull); D.subVectors(B, A); m.position.copy(A); m.scale.set(1, D.length(), 1); m.quaternion.setFromUnitVectors(UP, D.normalize()); } k.arrow.visible = o.nocked !== false; k.arrow.position.set(0.012, 0.006, pull); }
    if (kind === 'sword') { const tip = A.set(0, 0, -BLADE).applyQuaternion(k.q).add(k.G.position), low = B.set(0, 0, -0.42).applyQuaternion(k.q).add(k.G.position); k.pts.unshift([tip.clone(), low.clone()]); if (k.pts.length > 14) k.pts.pop(); const fast = o.fast ?? 0, p = k.trail.geometry.attributes.position, c = k.trail.geometry.attributes.color; k.glow = Math.max(fast, (k.glow || 0) - dt * 6); k.trail.visible = k.glow > 0.05 && k.pts.length > 2; for (let j = 0; j < 14; j++) { const [t, l] = k.pts[Math.min(j, k.pts.length - 1)], w = Math.max(0, 1 - j / Math.max(1, k.pts.length - 1)) * k.glow; p.setXYZ(j * 2, t.x, t.y, t.z); p.setXYZ(j * 2 + 1, l.x, l.y, l.z); c.setXYZ(j * 2, k.tint.r * w * 1.5, k.tint.g * w * 1.5, k.tint.b * w * 1.5); c.setXYZ(j * 2 + 1, 0.12 * w, 0.12 * w, 0.12 * w); } p.needsUpdate = c.needsUpdate = true; } else k.trail.visible = false;
    return k;
  }
  // a beam from a hand to what it points at
  beam(i, from, to, hot, line = true) { const { b, d } = this.beams[i]; D.subVectors(to, from); const L = D.length(); b.visible = line && L > 0.1; d.visible = true; if (b.visible) { b.position.copy(from); b.scale.set(1, L, 1); b.quaternion.setFromUnitVectors(UP, D.divideScalar(L)); b.material.color.set(hot ? INK.coral : INK.aqua).multiplyScalar(hot ? 2.4 : 1.6); } d.position.copy(to); d.scale.setScalar(clamp(L * 0.0065, 0.008, 0.11)); d.material.color.set(hot ? INK.coral : INK.cream).multiplyScalar(2); b.used = true; }
  // the way an arrow will fly
  arc(from, dir, speed, fall) { A.copy(from); B.copy(dir).multiplyScalar(speed); for (const m of this.dots) { m.visible = false; } for (const m of this.dots) { for (let j = 0; j < 4; j++) { A.addScaledVector(B, 0.012); B.y -= fall * 0.012; } if (sdf(A.x, A.y, A.z) < 0.03) break; m.visible = true; m.position.copy(A); m.scale.setScalar(clamp(A.distanceTo(from) * 0.0035, 0.007, 0.05)); } this.arcing = true; }
  stick(o) { if (o.kind !== 'bow') return; const m = this.stuck[this.ns++ % this.stuck.length]; m.visible = true; m.life = 6; m.quaternion.setFromUnitVectors(FWD, A.copy(o.v).normalize()); m.position.copy(o.p).addScaledVector(A, -0.58); }
  start() { for (const k of this.sets) if (k) k.used = false; for (const { b, d } of this.beams) { b.visible = d.visible = false; } if (!this.arcing) for (const m of this.dots) m.visible = false; this.arcing = false; }
  // shots, and the ring round your target. Anything nobody holds any more is put away
  finish(modes, dt, eyeQ, lock) {
    this.t += dt; for (const k of this.sets) if (k && !k.used) { k.G.visible = k.trail.visible = false; k.q = null; k.pts.length = 0; } let a = 0, b = 0;
    for (const k of modes.shots) { const m = k.kind === 'bow' ? this.arrows[a++] : this.bullets[b++]; if (!m) continue; m.visible = true; m.position.copy(k.p); A.copy(k.v).normalize(); m.quaternion.setFromUnitVectors(FWD, A); if (k.kind === 'bow') m.position.addScaledVector(A, -0.3); else { const t = this.looks[k.r.i]?.tint; if (m.tint !== t) { m.tint = t; m.material.color.set(t).multiplyScalar(2.8); } m.scale.set(1, 1, Math.min(1, 0.2 + k.t * 12)); } } for (; a < this.arrows.length; a++) this.arrows[a].visible = false; for (; b < this.bullets.length; b++) this.bullets[b].visible = false;
    for (const m of this.stuck) if (m.life > 0) { m.life -= dt; m.visible = m.life > 0 && modes.on; m.scale.setScalar(Math.min(1, m.life * 2)); }
    this.ring.visible = !!lock; if (lock) { const s = lock.s; this.ring.position.copy(s.off ? s.headW : s.pos).lerp(s.headW, 0.6); this.ring.quaternion.copy(eyeQ); this.ring.scale.setScalar(1 + 0.07 * Math.sin(this.t * 14)); }
  }
}
// how a sword is held when nobody's real hand is swinging it: up and ready, or part way through a cut
export function bladeTurn(dir, swing, way, out) { const yaw = Math.atan2(-dir.x, -dir.z), pitch = Math.asin(clamp(dir.y, -1, 1)); if (swing == null) return out.setFromEuler(E.set(pitch * 0.5 + 0.95, yaw + 0.3, 0)); const u = smooth(swing / 0.26); return out.setFromEuler(E.set(pitch + 0.75 - 1.15 * u, yaw + way * (-1.5 + 2.9 * u), way * 1.1)); }
export const lookQ = (dir, out) => out.setFromRotationMatrix(M.lookAt(ZERO, dir, UP));
export { BLADE };

// Beach balls. They bounce off everything, roll down hills, and you can throw them, hit them,
// shoot them, or knock somebody off a board with one.
import { Vector3, Quaternion } from '../vendor/three.module.min.js';
import { sdf, normal } from './park.js?v=22';
import { TUNE } from './skater.js?v=22';
const { min, max, ceil, exp, hypot } = Math, V = () => new Vector3(), N = V(), D = V(), P = V(), T = V(), UP = new Vector3(0, 1, 0), Q = new Quaternion();
export const MANY = 12, SIZES = [0.34, 0.34, 0.55, 0.34, 0.85];
export class Balls {
  constructor() { this.list = []; this.made = 0; }
  add(p, v) { if (this.list.length >= MANY) this.list.shift(); const r = SIZES[this.made++ % SIZES.length], b = { p: p.clone(), v: v.clone(), r, q: new Quaternion(), held: null, by: null, age: 0, hitT: 0 }; this.list.push(b); return b; }
  clear() { this.list.length = 0; }
  // the nearest one a hand could take
  near(p, most = 0.26) { let best = null, d = most; for (const b of this.list) { const k = b.p.distanceTo(p) - b.r; if (k < d && b.held == null) { d = k; best = b; } } return best; }
  // something fast went by: did it touch one?
  hit(p, v, k, by) { for (const b of this.list) if (b.held == null && b.p.distanceTo(p) < b.r + 0.08) { b.v.addScaledVector(v, k * min(1, 0.34 / b.r)); b.by = by; b.age = 0; return b; } return null; }
  step(dt, riders, off, say) {
    for (const b of this.list) {
      b.age += dt; b.hitT -= dt; if (b.held != null) continue;
      b.v.y -= TUNE.gravity * 0.85 * dt; b.v.multiplyScalar(exp(-dt * (0.12 + b.v.length() * 0.012)));
      const n = min(8, max(1, ceil(b.v.length() * dt / (b.r * 0.5)))), was = P.copy(b.p);
      for (let i = 0; i < n; i++) { b.p.addScaledVector(b.v, dt / n); const d = sdf(b.p.x, b.p.y, b.p.z) - b.r; if (d < 0) { normal(sdf, b.p, N); b.p.addScaledVector(N, -d); const into = b.v.dot(N); if (into < 0) { const back = into < -0.7 ? 0.62 : 0; b.v.addScaledVector(N, -into * (1 + back)); if (into < -1.6) say('bounce', b, min(1, -into / 9)); } b.v.multiplyScalar(exp(-dt / n * 0.5)); } }
      D.subVectors(b.p, was); const L = hypot(D.x, D.z); if (L > 1e-5) b.q.premultiply(Q.setFromAxisAngle(T.set(D.z, 0, -D.x).normalize(), min(1.2, L / b.r)));
      if (b.p.y < -60) b.gone = true;
      for (const r of riders) { // people push them about, and get knocked by a fast one
        const s = r.s, d = off(r, b.p) - b.r - 0.2; if (d < 0 && !(b.by === r && b.age < 0.35)) { T.copy(b.p).sub(s.off ? s.headW : s.pos).setY(0); if (T.lengthSq() < 1e-4) T.set(1, 0, 0); T.normalize(); D.subVectors(s.off ? s.foot.v : s.vel, b.v); const fast = D.dot(T); if (b.by && b.by !== r && fast > 5.5 && b.hitT <= 0) { b.hitT = 0.8; say('knock', b, fast, r); } const into = D.dot(T); if (into > 0) b.v.addScaledVector(T, into * 1.35).addScaledVector(UP, into * 0.35); b.p.addScaledVector(T, min(0.1, -d)); if (into > 1) { b.by = r; b.age = 0; say('bounce', b, min(1, into / 9)); } }
        if (!r.s.hands) continue; for (const h of s.hands) { if (h.on || !h.speedW || b.by === r && b.age < 0.3) continue; T.subVectors(b.p, h.show); const k = T.length() - b.r - 0.1; if (k < 0) { T.normalize(); const into = h.speedW.dot(T) - b.v.dot(T); if (into > 0.3) { b.v.addScaledVector(T, into * 1.5); b.by = r; b.age = 0; say('bounce', b, min(1, into / 8)); } b.p.addScaledVector(T, -k); } }
      }
    }
    for (let i = 0; i < this.list.length; i++) for (let j = i + 1; j < this.list.length; j++) { const a = this.list[i], b = this.list[j]; D.subVectors(b.p, a.p); const d = D.length(), k = a.r + b.r - d; if (k < 0 || d < 1e-4) continue; D.divideScalar(d); a.p.addScaledVector(D, -k / 2); b.p.addScaledVector(D, k / 2); const rel = b.v.dot(D) - a.v.dot(D); if (rel < 0) { a.v.addScaledVector(D, rel * 0.8); b.v.addScaledVector(D, -rel * 0.8); } }
    if (this.list.some(b => b.gone)) this.list = this.list.filter(b => !b.gone);
  }
}

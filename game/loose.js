// The board when nobody is standing on it: a real rigid body. It rolls on its wheels,
// tumbles, bounces off its nose and tail, slides on its side and comes to rest.
import { Vector3, Quaternion } from '../vendor/three.module.min.js';
import { sdf, normal } from './park.js?v=10';
const { min, max, abs, sqrt, hypot } = Math;
// contact points in the board's own space: [x, y, z, radius, is it a wheel]. y = 0 is where the wheels touch
const POINTS = []; for (const x of [-0.108, 0.108]) for (const z of [-0.245, 0.245]) POINTS.push([x, 0.04, z, 0.04, 1]); for (const z of [-0.43, 0.43]) for (const x of [-0.06, 0.06]) POINTS.push([x, 0.2, z, 0.012, 0]); for (const x of [-0.12, 0.12]) for (const z of [-0.2, 0.2]) POINTS.push([x, 0.134, z, 0.012, 0]);
const COM = 0.1, IX = 1 / 0.068, IY = 1 / 0.07, IZ = 1 / 0.013;
export class Loose {
  constructor() { this.p = new Vector3(); this.q = new Quaternion(); this.v = new Vector3(); this.w = new Vector3(); this.rest = 0; this.asleep = false; this.hits = []; }
  // take over from the rider. p, q: where the board is drawn
  start(p, q, v, w) { this.q.copy(q); this.p.set(0, COM, 0).applyQuaternion(q).add(p); this.v.copy(v); this.w.copy(w); this.rest = 0; this.asleep = false; this.age = 0; }
  origin(out) { return out.set(0, -COM, 0).applyQuaternion(this.q).add(this.p); }
  get upright() { return A.set(0, 1, 0).applyQuaternion(this.q).y; }
  step(dt) {
    this.age += dt; if (this.asleep) return; const n = max(1, Math.ceil(dt * 240)), h = dt / n; for (let i = 0; i < n; i++) this.sub(h);
    this.rest = this.v.lengthSq() < 0.006 && this.w.lengthSq() < 0.05 ? this.rest + dt : 0; if (this.rest > 0.5) { this.asleep = true; this.v.set(0, 0, 0); this.w.set(0, 0, 0); }
    if (this.p.y < -8 || !isFinite(this.p.y)) this.start(A.set(this.p.x || 30, 1, this.p.z || 18).clone(), this.q.identity(), B.set(0, 0, 0).clone(), B.clone());
  }
  // one over the inertia along a world direction, for a push at r
  spin(J, r) { X.crossVectors(r, J).applyQuaternion(QI); X.set(X.x * IX, X.y * IY, X.z * IZ).applyQuaternion(this.q); this.w.add(X); }
  soft(r, n) { X.crossVectors(r, n).applyQuaternion(QI); X.set(X.x * IX, X.y * IY, X.z * IZ).applyQuaternion(this.q); return 1 + X.cross(r).dot(n); }
  sub(h) {
    this.v.y -= 9 * h; this.v.multiplyScalar(1 - 0.05 * h); this.w.multiplyScalar(1 - 0.5 * h); this.p.addScaledVector(this.v, h);
    const w = this.w.length(); if (w > 45) this.w.setLength(45); if (w > 1e-5) this.q.premultiply(Q.setFromAxisAngle(A.copy(this.w).divideScalar(w), min(w, 45) * h)).normalize();
    if (sdf(this.p.x, this.p.y, this.p.z) > 0.55) return; QI.copy(this.q).invert(); S.set(1, 0, 0).applyQuaternion(this.q); let deep = 0;
    for (const [x, y, z, rad, wheel] of POINTS) {
      R.set(x, y - COM, z).applyQuaternion(this.q); P.copy(R).add(this.p); const d = sdf(P.x, P.y, P.z) - rad; if (d > 0) continue; normal(sdf, P, N); R.addScaledVector(N, -rad);
      if (-d > deep) { deep = -d; G.copy(N); } V.crossVectors(this.w, R).add(this.v); const vn = V.dot(N); if (vn >= 0) continue;
      const j = -vn * (vn < -0.7 ? 1.32 : 1) / this.soft(R, N); J.copy(N).multiplyScalar(j); this.v.add(J); this.spin(J, R); if (vn < -1.1) this.hits.push({ p: P.clone(), n: N.clone(), power: -vn / 6, wheel });
      // grip: wheels roll one way and bite the other, everything else drags
      V.crossVectors(this.w, R).add(this.v); T.copy(V).addScaledVector(N, -V.dot(N)); if (wheel) { const side = T.dot(S); T.copy(S).multiplyScalar(side).addScaledVector(N, -side * S.dot(N)); } const vt = T.length(); if (vt < 1e-4) continue; T.divideScalar(vt);
      const f = min(vt / this.soft(R, T), (wheel ? 0.8 : 0.42) * j + 0.0005); J.copy(T).multiplyScalar(-f); this.v.add(J); this.spin(J, R);
    }
    if (deep > 0.001) this.p.addScaledVector(G, min(deep * 0.35, 0.02));
    // lying on its back or side it would look sad: nothing to do, that is what crashing looks like
  }
}
const [A, B, G, J, N, P, R, S, T, V, X] = Array.from({ length: 11 }, () => new Vector3()), Q = new Quaternion(), QI = new Quaternion();

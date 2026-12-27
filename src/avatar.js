// The rider: helmet, visor, hoodie, slide gloves with pucks, and the board.
// Posed every frame from the real head and hand positions.
import * as THREE from '../vendor/three.module.min.js';
import { merge, tint, box, rod, INK } from './scene.js';
const V = THREE.Vector3, HIDDEN_FROM_SELF = 5;
const SKIN = '#9a6544', HOOD = '#f3b02f', HOOD2 = '#d8942a', SHORT = '#1d6470', SHOE = '#f2603f';
const ball = (r, c, x = 0, y = 0, z = 0, sx = 1, sy = 1, sz = 1, seg = 16) => tint(new THREE.SphereGeometry(r, seg, Math.ceil(seg * 0.7)).scale(sx, sy, sz).translate(x, y, z), c);
const cap = (a, b, r, c) => merge([rod(new V(...a), new V(...b), r, c, 10), ball(r, c, ...a, 1, 1, 1, 10), ball(r, c, ...b, 1, 1, 1, 10)]);

function flipX(g) { g = g.index ? g.toNonIndexed() : g.clone(); g.scale(-1, 1, 1); for (const k of ['position', 'normal', 'uv', 'color']) { const a = g.attributes[k]; if (!a) continue; const n = a.itemSize, d = a.array; for (let i = 0; i < a.count; i += 3) for (let j = 0; j < n; j++) { const t = d[i * n + j]; d[i * n + j] = d[(i + 1) * n + j]; d[(i + 1) * n + j] = t; } } return g; }
// right hand, held like a controller: fingers forward (-z), palm facing in (-x), thumb up
function glove(fist) {
  const W = '#fff4e2', p = [ball(0.05, W, 0.002, 0, 0, 0.62, 1.12, 1.15), tint(new THREE.CylinderGeometry(0.036, 0.045, 0.07, 14).rotateX(Math.PI / 2).translate(0.004, -0.004, 0.075), INK.coral), tint(new THREE.TorusGeometry(0.044, 0.009, 6, 16).translate(0.004, -0.004, 0.108), INK.teal)];
  for (let i = 0; i < 4; i++) { const y = 0.036 - i * 0.024, L = [0.066, 0.076, 0.07, 0.054][i]; fist ? p.push(cap([-0.006, y, -0.045], [-0.046, y, -0.05], 0.0135, W), cap([-0.046, y, -0.05], [-0.046, y, -0.014], 0.0125, W)) : p.push(cap([-0.002, y, -0.04], [-0.009, y * 1.18, -0.05 - L], 0.0132, W)); }
  p.push(fist ? cap([-0.01, 0.045, -0.005], [-0.04, 0.05, -0.05], 0.0145, W) : cap([-0.008, 0.042, 0.004], [-0.014, 0.092, -0.04], 0.0145, W));
  p.push(tint(new THREE.CylinderGeometry(0.03, 0.033, 0.018, 18).rotateZ(Math.PI / 2).translate(-0.036, -0.004, 0.012), INK.coral), box(0.004, 0.05, 0.05, 0.034, 0, 0, INK.pool));
  return merge(p).scale(1.3, 1.3, 1.3);
}
export function boardGeometry() {
  // deck outline with kicked nose and tail; length along z, top at y = 0.1
  const L = 0.41, W = 0.105, n = 28, m = 6, pos = [], top = [], bot = [], width = z => { const e = Math.max(0, (Math.abs(z) - (L - W)) / W); return W * Math.sqrt(Math.max(0, 1 - e * e)); }, lift = z => { const k = Math.max(0, Math.abs(z) - 0.25); return 0.098 + k * k * 2.4 + k * 0.12; };
  const tri = (arr, ...p) => p.forEach(q => arr.push(...q)); const zs = Array.from({ length: n + 1 }, (_, i) => -L * Math.cos(Math.PI * i / n));
  for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { const q = (k, l, d) => { const w = width(zs[k]) * (l / m * 2 - 1), y = lift(zs[k]) + (w / W) ** 2 * 0.006 - d; return [w, y, zs[k]]; }; tri(top, q(i, j, 0), q(i + 1, j, 0), q(i + 1, j + 1, 0), q(i, j, 0), q(i + 1, j + 1, 0), q(i, j + 1, 0)); tri(bot, q(i, j, 0.013), q(i + 1, j + 1, 0.013), q(i + 1, j, 0.013), q(i, j, 0.013), q(i, j + 1, 0.013), q(i + 1, j + 1, 0.013)); if (j === 0) tri(pos, q(i, 0, 0), q(i, 0, 0.013), q(i + 1, 0, 0), q(i + 1, 0, 0), q(i, 0, 0.013), q(i + 1, 0, 0.013)); if (j === m - 1) tri(pos, q(i, m, 0), q(i + 1, m, 0), q(i, m, 0.013), q(i + 1, m, 0), q(i + 1, m, 0.013), q(i, m, 0.013)); }
  const make = (a, c) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(a, 3)); g.computeVertexNormals(); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(a.length / 3 * 2), 2)); return tint(g, c); };
  const under = make(bot, INK.coral), c = under.attributes.color, p = under.attributes.position, A = new THREE.Color(INK.coral), B = new THREE.Color(INK.white), C = new THREE.Color(INK.mustard), D = new THREE.Color(INK.pool);
  for (let i = 0; i < p.count; i += 3) { const z = (p.getZ(i) + p.getZ(i + 1) + p.getZ(i + 2)) / 3, q = Math.floor((z + 0.42) / 0.075); const k = [A, A, B, D, C, D, C, B, A, A, A, A][Math.max(0, Math.min(11, q))]; for (let j = 0; j < 3; j++) k.toArray(c.array, (i + j) * 3); }
  const parts = [make(top, '#24383c'), under, make(pos, '#e2b27c')];
  for (const z of [-0.2, 0.2]) { parts.push(box(0.055, 0.022, 0.075, 0, 0.077, z, '#d5dcda'), rod(new V(-0.09, 0.034, z), new V(0.09, 0.034, z), 0.011, '#d5dcda', 8), box(0.09, 0.03, 0.03, 0, 0.05, z, '#b9c3c1')); for (const x of [-0.085, 0.085]) parts.push(rod(new V(x - 0.019, 0.034, z), new V(x + 0.019, 0.034, z), 0.034, INK.mustard, 16), rod(new V(x - 0.021, 0.034, z), new V(x + 0.021, 0.034, z), 0.013, '#fff8ec', 8)); }
  parts.push(box(0.006, 0.002, 0.44, 0, 0.1055, 0, '#38555a'));
  return merge(parts);
}

export class Avatar {
  constructor(scene) {
    this.group = new THREE.Group(); scene.add(this.group);
    const mat = new THREE.MeshLambertMaterial({ vertexColors: true }), shiny = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.35, metalness: 0.05 });
    const mk = (g, m = mat) => { const o = new THREE.Mesh(g, m); o.castShadow = true; o.receiveShadow = true; this.group.add(o); return o; };
    const seg = (r0, r1, c) => mk(tint(new THREE.CylinderGeometry(r1, r0, 1, 12), c));
    this.board = mk(boardGeometry(), shiny);
    // head: skin, big visor, helmet
    const face = [ball(0.108, SKIN, 0, -0.015, 0, 0.94, 1.08, 0.98), ball(0.022, SKIN, 0, -0.045, -0.108, 1, 0.8, 1), ball(0.026, SKIN, -0.103, -0.02, 0.01, 0.5, 1, 0.8), ball(0.026, SKIN, 0.103, -0.02, 0.01, 0.5, 1, 0.8), tint(new THREE.TorusGeometry(0.026, 0.0045, 6, 12, Math.PI * 0.8).rotateZ(Math.PI * 1.1).rotateX(0.25).translate(0, -0.052, -0.103), '#4b281b')];
    this.head = mk(merge(face));
    const helm = [tint(new THREE.SphereGeometry(0.138, 26, 14, 0, Math.PI * 2, 0, Math.PI * 0.53).scale(0.98, 1.02, 1.1).translate(0, 0.018, 0.006), INK.coral), tint(new THREE.TorusGeometry(0.137, 0.0105, 8, 30).rotateX(Math.PI / 2).scale(0.98, 1, 1.1).translate(0, 0.006, 0.006), INK.teal)];
    for (const x of [-0.062, -0.03, 0.03, 0.062]) for (const z of [-0.03, 0.045]) helm.push(ball(0.0115, INK.teal, x * 1.05, 0.018 + Math.sqrt(Math.max(0, 0.0202 - x * x * 1.04 - z * z * 0.82)), z, 1, 0.55, 1.9, 8));
    helm.push(tint(new THREE.TorusGeometry(0.137, 0.0125, 8, 24, Math.PI).rotateY(Math.PI / 2).scale(1, 1.06, 1.1).translate(0, 0.018, 0.006), INK.white));
    const vis = new THREE.CylinderGeometry(0.128, 0.122, 0.078, 22, 1, false, Math.PI - 0.98, 1.96).translate(0, 0.0, 0.006); helm.push(tint(vis, '#12373d'), tint(new THREE.CylinderGeometry(0.1295, 0.1265, 0.02, 22, 1, true, Math.PI - 0.8, 0.9).translate(0, 0.017, 0.004), '#8ff0e2'), tint(new THREE.CylinderGeometry(0.115, 0.115, 0.03, 24, 1, true).translate(0, 0.0, 0.004), INK.white));
    for (const s of [-1, 1]) helm.push(rod(new V(s * 0.108, 0, -0.005), new V(s * 0.03, -0.128, -0.035), 0.006, INK.teal, 6));
    this.helmet = mk(merge(helm), shiny);
    // body
    this.torso = mk(merge([tint(new THREE.LatheGeometry([[0, -0.5], [0.8, -0.5], [0.97, -0.42], [1.02, -0.1], [1.04, 0.16], [0.93, 0.36], [0.62, 0.5], [0, 0.54]].map(p => new THREE.Vector2(p[0] * 0.15, p[1])), 18).scale(1.12, 1, 0.82), HOOD), tint(new THREE.TorusGeometry(0.158, 0.016, 8, 20).rotateX(Math.PI / 2).scale(1.08, 1.5, 0.8).translate(0, -0.46, 0), HOOD2)]));
    this.hood = mk(merge([tint(new THREE.TorusGeometry(0.088, 0.042, 9, 18).rotateX(Math.PI / 2 - 0.35).scale(1.12, 0.9, 1.1), HOOD2), ball(0.075, HOOD2, 0, -0.02, 0.085, 1.15, 0.85, 0.7), cap([-0.03, -0.03, -0.1], [-0.035, -0.12, -0.115], 0.005, '#fff4e2'), cap([0.03, -0.03, -0.1], [0.035, -0.11, -0.115], 0.005, '#fff4e2')]));
    this.hips = mk(ball(0.13, SHORT, 0, 0, 0, 1.08, 0.8, 0.95));
    const right = [glove(false), glove(true)], left = right.map(flipX);
    this.arms = [-1, 1].map(side => ({ side, up: seg(0.06, 0.05, HOOD), low: seg(0.05, 0.043, HOOD), sho: mk(ball(0.064, HOOD)), elb: mk(ball(0.052, HOOD)), geo: side < 0 ? left : right, hand: mk((side < 0 ? left : right)[0]), q: new THREE.Quaternion() }));
    this.legs = [-1, 1].map(side => ({ side, up: seg(0.078, 0.066, SHORT), low: seg(0.047, 0.04, SKIN), knee: mk(merge([ball(0.066, SHORT), ball(0.05, '#24383c', 0, 0, -0.035, 1, 1.1, 0.75)])), sock: seg(0.049, 0.046, '#fff4e2'), shoe: mk(merge([ball(0.05, SHOE, 0, 0.042, 0.018, 0.95, 0.85, 1.15), ball(0.05, SHOE, 0, 0.03, -0.055, 0.98, 0.62, 1.35), box(0.098, 0.022, 0.2, 0, 0.011, -0.018, '#fff4e2'), box(0.05, 0.012, 0.06, 0, 0.062, -0.05, '#fff4e2')])) }));
    for (const o of [this.head, this.helmet, this.torso, this.hood, this.hips, ...this.arms.flatMap(a => [a.sho])]) o.layers.set(HIDDEN_FROM_SELF);
    for (const a of this.arms) a.up.layers.set(HIDDEN_FROM_SELF);
    // soft contact shadow for the headset, where the big shadow map is frozen
    const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'), r = g.createRadialGradient(32, 32, 4, 32, 32, 31); r.addColorStop(0, 'rgba(40,28,24,.62)'); r.addColorStop(1, 'rgba(40,28,24,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64);
    this.blob = new THREE.Mesh(new THREE.PlaneGeometry(0.75, 1.15).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 })); this.blob.visible = false; scene.add(this.blob);
    this.tuck = 0; this.face = new V(0, 0, -1);
  }
  static seeAll(cam) { cam.layers.enable(HIDDEN_FROM_SELF); }
  static seeSelf(cam) { cam.layers.disable(HIDDEN_FROM_SELF); }
  link(m, a, b) { const L = a.distanceTo(b); m.position.addVectors(a, b).multiplyScalar(0.5); m.quaternion.setFromUnitVectors(UP, d1.subVectors(b, a).divideScalar(L || 1)); m.scale.set(1, L, 1); }
  bendJoint(a, b, l1, l2, pole, out) { // two-bone reach; long arms stretch a little rather than snap
    d1.subVectors(b, a); const L = d1.length() || 1e-4, k = Math.max(1, L / (l1 + l2) * 1.02), A = l1 * k, B = l2 * k, x = (A * A - B * B + L * L) / (2 * L), h = Math.sqrt(Math.max(0, A * A - x * x));
    d1.divideScalar(L); d2.copy(pole).addScaledVector(d1, -pole.dot(d1)).normalize(); return out.copy(a).addScaledVector(d1, x).addScaledVector(d2, h);
  }
  update(s, dt) {
    const up = s.up, fwd = b1.copy(s.dir).addScaledVector(up, -s.dir.dot(up)).normalize(), side = b2.crossVectors(fwd, up).normalize();
    // ---- board
    const B = this.board; M.makeBasis(side, up, b3.copy(fwd).negate()); B.quaternion.setFromRotationMatrix(M);
    base.copy(s.pos).addScaledVector(up, -0.12); B.position.copy(base); let tuck = 0;
    if (s.flip) { const f = s.flip, t = Math.min(1, f.t / f.time), e = t * t * (3 - 2 * t); Q.setFromAxisAngle(UP, f.yaw * Math.PI * 2 * e); B.quaternion.multiply(Q); Q.setFromAxisAngle(FWD, -f.roll * Math.PI * 2 * e); d1.set(0, 0.07, 0); B.quaternion.multiply(Q); d1.applyQuaternion(B.quaternion); B.position.addScaledVector(up, 0.07 - 0.05 * Math.sin(Math.PI * t)).sub(d1); tuck = Math.sin(Math.PI * t) * 0.13; }
    else if (s.grab) { Q.setFromAxisAngle(FWD, s.grab.side * 0.3 * Math.min(1, s.grab.t * 8)); B.quaternion.multiply(Q); }
    else if (!s.supported && s.airT < 0.28 && s.didPop) { Q.setFromAxisAngle(SIDE, 0.55 * Math.sin(Math.min(1, s.airT / 0.28) * Math.PI)); B.quaternion.multiply(Q); }
    if (s.manual > 0.05) { Q.setFromAxisAngle(SIDE, Math.min(0.24, s.manual * 1.6)); B.quaternion.multiply(Q); B.position.addScaledVector(up, 0.05 * Math.min(1, s.manual * 6)); }
    if (s.grind?.cross) { Q.setFromAxisAngle(FWD, 0.08); B.quaternion.multiply(Q); }
    if (s.bail > 0) { const t = 1 - s.bail / 0.9, a = Math.sin(Math.PI * Math.min(1, t)); B.position.addScaledVector(side, a * 0.75).addScaledVector(up, Math.abs(Math.sin(t * Math.PI * 2)) * 0.34 * (1 - t)); Q.setFromAxisAngle(d1.set(0.4, 0.5, 1).normalize(), t * Math.PI * 4 * (1 - t * 0) ); if (t < 1) B.quaternion.multiply(Q); }
    this.tuck += (tuck - this.tuck) * Math.min(1, dt * 25);
    // ---- head and body
    const head = s.headW; this.head.position.copy(head); this.head.quaternion.copy(s.headQ); this.helmet.position.copy(head); this.helmet.quaternion.copy(s.headQ);
    d1.set(0, 0.02, 0.055).applyQuaternion(s.headQ); this.head.position.add(d1); this.helmet.position.add(d1);
    const look = d2.set(0, 0, -1).applyQuaternion(s.headQ); look.addScaledVector(up, -look.dot(up)); if (look.lengthSq() < 0.05) look.copy(this.face); look.normalize();
    this.face.lerp(look, Math.min(1, dt * 9)).addScaledVector(up, -this.face.dot(up)).normalize(); const F = this.face, R = b4.crossVectors(F, up).normalize();
    const neck = j1.copy(this.head.position).addScaledVector(up, -0.135).addScaledVector(F, -0.005), hip = j2.copy(base).addScaledVector(up, 0.31 + this.tuck * 0.4).addScaledVector(F, -0.13);
    hip.lerp(d1.copy(neck).addScaledVector(up, -0.24), 0.3);
    const spine = d1.subVectors(neck, hip), sl = spine.length(); spine.divideScalar(sl); b3.crossVectors(R, spine).normalize(); M.makeBasis(R, spine, d2.crossVectors(R, spine)); this.torso.quaternion.setFromRotationMatrix(M); this.torso.position.lerpVectors(hip, neck, 0.47); this.torso.scale.set(1, sl * 1.06, 1);
    this.hood.position.copy(neck).addScaledVector(up, -0.005); this.hood.quaternion.copy(this.torso.quaternion); this.hips.position.copy(hip); this.hips.quaternion.copy(this.torso.quaternion);
    // ---- arms
    s.hands.forEach((h, i) => {
      const a = this.arms[i], sh = j3.copy(neck).addScaledVector(R, a.side * 0.165).addScaledVector(up, -0.06);
      a.hand.geometry = a.geo[h.grip || h.trigger || h.holding ? 1 : 0]; let q = h.quat;
      if (h.touch) { d1.set(-a.side, 0, 0).applyQuaternion(h.quat); d2.copy(h.n).negate(); Q.setFromUnitVectors(d1, d2); Q2.copy(Q).multiply(h.quat); q = Q2; }
      a.q.slerp(q, Math.min(1, dt * 30)); a.hand.quaternion.copy(a.q); a.hand.position.copy(h.pos); if (h.touch) a.hand.position.addScaledVector(h.n, -0.012);
      const wrist = j4.set(0, 0, 0.12).applyQuaternion(a.q).add(a.hand.position), pole = d3.copy(R).multiplyScalar(a.side * 1.1).addScaledVector(F, -0.7).addScaledVector(up, -0.15);
      const elbow = this.bendJoint(sh, wrist, 0.3, 0.28, pole, j5); this.link(a.up, sh, elbow); this.link(a.low, elbow, wrist); a.sho.position.copy(sh); a.elb.position.copy(elbow);
    });
    // ---- legs: feet across the board, knees out over the edge you face
    const toe = Math.sign(side.dot(R)) || 1, stance = this.stance = this.stance || 1;
    this.legs.forEach(l => {
      const foot = j3.copy(base).addScaledVector(up, 0.103 + this.tuck + (s.manual > 0.05 ? 0.05 : 0)).addScaledVector(fwd, l.side * 0.2), out = d3.copy(side).multiplyScalar(stance).addScaledVector(F, 0.6).addScaledVector(fwd, l.side * 0.5).addScaledVector(up, 0.25).normalize();
      const toes = d4.copy(side).multiplyScalar(stance).addScaledVector(fwd, l.side * 0.34).normalize(); M.makeBasis(b3.crossVectors(up, d2.copy(toes).negate()).normalize(), up, d2); l.shoe.quaternion.setFromRotationMatrix(M); l.shoe.position.copy(foot);
      const ankle = j4.copy(foot).addScaledVector(up, 0.075).addScaledVector(toes, -0.02), top = j5.copy(hip).addScaledVector(fwd, l.side * 0.075).addScaledVector(up, -0.03), knee = this.bendJoint(top, ankle, 0.23, 0.235, out, j6);
      this.link(l.up, top, knee); this.link(l.low, knee, ankle); l.knee.position.copy(knee); l.knee.quaternion.setFromUnitVectors(FWD_, out); this.link(l.sock, d1.copy(ankle).lerp(knee, 0.42), ankle);
    });
    if (this.blob.visible) { this.blob.position.copy(base).addScaledVector(up, 0.012); this.blob.quaternion.copy(B.quaternion); this.blob.material.opacity = s.grounded ? 1 : 0; }
  }
}
const UP = new V(0, 1, 0), FWD = new V(0, 0, 1), FWD_ = new V(0, 0, -1), SIDE = new V(1, 0, 0), Q = new THREE.Quaternion(), Q2 = new THREE.Quaternion(), M = new THREE.Matrix4(), base = new V();
const [d1, d2, d3, d4, b1, b2, b3, b4, j1, j2, j3, j4, j5, j6] = Array.from({ length: 14 }, () => new V());

// Hands that move like hands. Every finger has three joints, each on its own spring: they
// rest on whatever is under them, spread when you put your weight down, wrap round a grip,
// and trail behind when the hand flicks.
import * as THREE from '../vendor/three.module.min.js';
const V = THREE.Vector3, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), UP = new V(0, 1, 0), [A, B, C, T] = Array.from({ length: 4 }, () => new V()), Q = new THREE.Quaternion(), M = new THREE.Matrix4(), D = Math.PI / 180;

// reads a file made by tools/art/things.py
export function open(buf) {
  const n = new DataView(buf).getUint32(0, true), [meta, extra] = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, n))), base = 4 + n, out = {};
  for (const m of meta) {
    const g = new THREE.BufferGeometry(), a = new Int16Array(buf, base + m.pos, m.verts * 4), b = new Int8Array(buf, base + m.nor, m.verts * 4), c = new Uint8Array(buf, base + m.col, m.verts * 4), p = new Float32Array(m.verts * 3), q = new Float32Array(m.verts * 3), k = new Float32Array(m.verts * 4);
    for (let i = 0; i < m.verts; i++) for (let j = 0; j < 4; j++) { if (j < 3) { p[i * 3 + j] = a[i * 4 + j] / 32767 * 0.5; q[i * 3 + j] = b[i * 4 + j] / 127; } k[i * 4 + j] = j < 3 ? (c[i * 4 + j] / 255) ** 2.2 : c[i * 4 + j] / 255; }
    g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.BufferAttribute(q, 3)); g.setAttribute('color', new THREE.BufferAttribute(k, 4)); g.setIndex(new THREE.BufferAttribute(new Uint16Array(buf, base + m.idx, m.tris * 3), 1));
    if (m.si != null) { g.setAttribute('skinIndex', new THREE.BufferAttribute(new Uint8Array(buf, base + m.si, m.verts * 4), 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(new Uint8Array(buf, base + m.sw, m.verts * 4), 4, true)); }
    if (m.x != null) g.setAttribute('aX', new THREE.BufferAttribute(new Uint8Array(buf, base + m.x, m.verts * 4), 4, true)); out[m.name] = g;
  }
  return { ...out, extra };
}
export function mirror(g) { // left hand from the right
  g = g.clone(); for (const k of ['position', 'normal']) { const a = g.attributes[k]; for (let i = 0; i < a.count; i++) a.setX(i, -a.getX(i)); }
  const i = g.index.clone(); for (let k = 0; k < i.count; k += 3) { const t = i.getX(k); i.setX(k, i.getX(k + 1)); i.setX(k + 1, t); } g.setIndex(i); return g;
}

const GRIP = [[24, 44, 24], [41, 86, 48], [44, 90, 50], [48, 90, 50], [40, 8, 16]], FIST = [[70, 102, 62], [70, 104, 64], [72, 104, 64], [74, 102, 60], [46, 30, 42]], REST = [[9, 17, 9], [12, 21, 11], [15, 25, 13], [18, 29, 15], [8, 10, 10]], FLAT = [[-1, 3, 2], [-1, 3, 2], [-1, 3, 2], [-1, 3, 2], [-2, 0, 0]], SPREAD = [0.17, 0.05, -0.07, -0.2, 0.16], AIM = [-0.115, -0.03, 0.055, 0.165, 0], TIP = [0.0118, 0.0120, 0.0116, 0.0104, 0.0128];
export class Fingers {
  constructor(geo, mat, side, joints) {
    const flip = a => new V(a[0] * side, a[1], a[2]), turn = a => new V(a[0], a[1] * side, a[2] * side); this.side = side;
    this.f = [0, 1, 2, 3, 4].map(i => ({ j: [0, 1, 2].map(k => { const q = joints[i * 3 + k]; return { p: flip(q.p), a: turn(q.a), an: 0, w: 0 }; }), tip: flip(joints[i * 3 + 2].tip), len: joints[i * 3].l + joints[i * 3 + 1].l + joints[i * 3 + 2].l, s: 0, sw: 0, give: 0, at: new V() }));
    this.bones = Array.from({ length: 16 }, () => new THREE.Bone()); this.mesh = new THREE.SkinnedMesh(geo, mat); this.mesh.bindMode = THREE.DetachedBindMode; this.mesh.bind(new THREE.Skeleton(this.bones, this.bones.map(() => new THREE.Matrix4())), new THREE.Matrix4()); this.mesh.boundingSphere = new THREE.Sphere(new V(0, 0.02, -0.03), 0.24); this.mesh.castShadow = this.mesh.receiveShadow = true;
    this.v = new V(); this.last = new V(); this.acc = new V(); this.press = 0; this.fresh = true; this.load = 0;
  }
  // o: how closed (0 to 1), flat = resting on something, armed = round a grip, pull = trigger finger, floor(p) = how far p is above what the hand rests on
  update(dt, o) {
    const m = this.mesh, h = Math.min(dt, 0.033); m.updateMatrix(); if (h <= 0) { if (this.fresh) this.pose(); return; }
    // how the hand itself speeds up and stops is what throws the fingers about
    A.subVectors(m.position, this.last); this.last.copy(m.position); if (this.fresh || A.length() > 0.6) { A.copy(this.v).multiplyScalar(dt); this.fresh = false; } A.divideScalar(dt); B.subVectors(A, this.v).divideScalar(dt); this.v.copy(A); if (B.length() > 60) B.setLength(60); this.acc.lerp(B, 1 - Math.exp(-dt * 40)); const pull = T.copy(this.acc).applyQuaternion(Q.copy(m.quaternion).invert()), rest = o.flat > 0.5 && !o.armed;
    const load = rest ? 1 : 0; if (load && !this.load) this.press = clamp(0.35 + Math.abs(pull.y) / 30, 0, 1); this.load = load; this.press *= Math.exp(-h * 3.2);
    const c = clamp(o.curl, 0, 1), loose = o.armed ? 0.12 : rest ? 0.3 : 1 - 0.7 * c;
    this.f.forEach((f, i) => {
      // the last joint feels for the surface, and the finger lifts or bends until its tip lies on it
      if (o.floor && (rest || f.give)) { const d = clamp(o.floor(A.copy(f.at).applyMatrix4(m.matrix)) - TIP[i], -0.04, 0.04); if (rest || d < 0) f.give = clamp(f.give + d / f.len * h * 13, -0.75, 1.0); }
      if (!rest) f.give *= Math.exp(-h * 14);
      f.j.forEach((q, k) => {
        let want = (o.armed ? GRIP[i][k] * (i ? 1 : 1 + 0.75 * (o.pull || 0)) : rest ? FLAT[i][k] + (FIST[i][k] - FLAT[i][k]) * c : REST[i][k] + (FIST[i][k] - REST[i][k]) * c) * D; want += f.give * (i === 4 ? [0.5, 0.2, 0.2] : f.give > 0 ? [0.55, 0.45, 0.25] : [0.8, 0.12, 0.08])[k];
        const s = o.armed ? 34 : 25 - i * 0.8, g = (i === 4 ? 0.5 : 1) * [1.5, 1.7, 1.2][k] * loose; q.w += (s * s * (want - q.an) - 2 * 0.55 * s * q.w + clamp(pull.y + pull.z * 0.35, -45, 45) * g * 7) * h; q.an += q.w * h; const lo = k ? -0.12 : -0.6, hi = [1.5, 1.95, 1.3][k]; if (q.an < lo) { q.an = lo; q.w = Math.max(0, q.w); } if (q.an > hi) { q.an = hi; q.w = Math.min(0, q.w); }
      });
      const open = SPREAD[i] * (rest ? 0.45 + this.press : o.armed ? 0 : 0.25 * (1 - c)) + AIM[i] * 0.75 * c; f.sw += (500 * (open - f.s) - 26 * f.sw - (i === 4 ? 0 : clamp(pull.x * this.side, -40, 40) * loose * 5)) * h; f.s = clamp(f.s + f.sw * h, -0.4, 0.4);
    });
    this.pose();
  }
  pose() {
    this.f.forEach((f, i) => { let up = null; f.j.forEach((q, k) => { const b = this.bones[1 + i * 3 + k].matrixWorld; Q.setFromAxisAngle(q.a, q.an); if (!k) Q.premultiply(Q2.setFromAxisAngle(UP, f.s * this.side)); M.makeRotationFromQuaternion(Q); M.setPosition(A.copy(q.p).sub(B.copy(q.p).applyQuaternion(Q))); up ? b.multiplyMatrices(up, M) : b.copy(M); up = b; }); f.at.copy(f.tip).applyMatrix4(up); });
  }
}
const Q2 = new THREE.Quaternion();
// colours per pixel: skin, nails with a pale tip and a soft fold round them, and the wrist band
export const skinPaint = nails => { const v = nails.map(n => n.map(x => x.toFixed(5))); return `const vec4 NA[5]=vec4[5](${v.map(n => `vec4(${n[0]},${n[1]},${n[2]},${n[3]})`).join(',')}); const vec3 NB[5]=vec3[5](${v.map(n => `vec3(${n[4]},${n[5]},${n[6]})`).join(',')});`; };
export const SKIN = 'c*=FACE*1.25; for(int i=0;i<5;i++){ vec2 r=o.xz-NA[i].xz,u=vec2(NA[i].w,NB[i].x); float a=dot(r,u)-.001,b=dot(r,vec2(-u.y,u.x)),e=length(vec2(a/NB[i].y,b/NB[i].z)),n=(e-1.)*.009,top=smoothstep(NA[i].y+.0015,NA[i].y+.0040,o.y),k=ink(n)*top; c*=1.-.30*exp(-pow((n-.0005)/.0009,2.))*top; c=mix(c,mix(FACE*vec3(1.12,.92,.88),vec3(.86,.72,.62),smoothstep(-.0010,.0002,a-NB[i].y*.80-b*b*14.)),k); nail=max(nail,k); } c=mix(c,CORAL*(.86+.14*cos(o.z*1232.)),ink(.0592-o.z)); c=mix(c,CREAM,ink(abs(o.z-.0800)-.0040));';

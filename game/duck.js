// The ducks. One mesh each: the head turns, the wings flap and the eyes blink in the vertex
// shader, so a duck costs one draw call however lively it is.
import * as THREE from '../vendor/three.module.min.js';
const V = THREE.Vector3, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), wrap = a => Math.atan2(Math.sin(a), Math.cos(a)), damp = (a, b, r, dt) => a + (b - a) * (1 - Math.exp(-r * dt)), A = new V(), B = new V(), Q = new THREE.Quaternion(), UP = new V(0, 1, 0);
const PARK = ['helmet', 'tuft', 'shades', 'crown', 'beanie', 'tuft', 'helmet', 'shades', 'beanie'], SEA = ['snorkel', 'tuft', 'shades', 'snorkel', 'beanie', 'crown'];
// the shapes, as tools/art/things.py packs them
function open(buf) {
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
const DEFORM = eye => `{ vec3 E=vec3(${eye[0].map(v => v.toFixed(4)).join(',')}), N=vec3(${eye[1].map(v => v.toFixed(4)).join(',')}); float sd=position.x<0.?-1.:1.; transformed-=N*vec3(sd,1.,1.)*(.0150*(1.-uPose.w)*aX.z+.03*uPose.w*step(abs(aX.w-.5),.05));
 float w=uFlap*aX.y*sd,cw=cos(w),sw=sin(w); vec3 q=transformed-vec3(sd*.106,.082,0.); transformed=mix(transformed,vec3(sd*.106,.082,0.)+vec3(q.x*cw-q.y*sw,q.x*sw+q.y*cw,q.z),step(.001,aX.y));
 transformed=hd*(transformed-vec3(0.,.095,-.064))+vec3(0.,.095,-.064); }`;
const mergeGeometries = list => { const g = new THREE.BufferGeometry(), idx = []; let o = 0; for (const q of list) { for (const i of q.index.array) idx.push(i + o); o += q.attributes.position.count; } for (const k of ['position', 'normal', 'color', 'aX']) { const a = list[0].attributes[k], b = new a.array.constructor(o * a.itemSize); let at = 0; for (const q of list) { b.set(q.attributes[k].array, at); at += q.attributes[k].array.length; } g.setAttribute(k, new THREE.BufferAttribute(b, a.itemSize, a.normalized)); } g.setIndex(idx); g.boundingSphere = new THREE.Sphere(new V(0, 0.09, 0), 0.32); return g; };
export class Ducks {
  constructor(scene, bytes, sun, probe, lite) { Object.assign(this, { scene, sun, probe, lite, all: [], geo: null }); this.ready = bytes('duck.bin').then(open).then(g => { this.geo = {}; this.eye = g.extra.eye; for (const k of ['tuft', 'helmet', 'shades', 'crown', 'beanie', 'snorkel']) this.geo[k] = ['', 'far'].map(t => mergeGeometries([g['duck' + t], g[k + t]])); for (const d of this.all) this.dress(d); }).catch(e => console.warn('ducks', e)); }
  make(n, sea) { return Array.from({ length: n }, (_, i) => { const d = new THREE.Mesh(EMPTY); d.kind = (sea ? SEA : PARK)[i % (sea ? SEA : PARK).length]; d.duck = { t: i * 1.7, blink: 1 + i * 0.37, look: new V(), idle: 0, gaze: 0, nod: 0, flap: 0, squash: 0, sv: 0, was: 0, v: new V(), last: new V() }; d.frustumCulled = true; this.all.push(d); this.scene.add(d); if (this.geo) this.dress(d); return d; }); }
  dress(d) {
    const U = d.duck.U = { uPose: { value: new THREE.Vector4() }, uFlap: { value: 0 }, uSun: { value: 1 }, uAmb: { value: 1 } }, m = d.material = new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.4, clearcoat: 0.55, clearcoatRoughness: 0.16 }), sun = this.sun.toArray().map(v => v.toFixed(4)).join(','), eye = this.eye; d.geometry = this.geo[d.kind][1]; d.castShadow = !this.lite; d.far = true;
    m.onBeforeCompile = s => {
      Object.assign(s.uniforms, U); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aX; uniform vec4 uPose; uniform float uFlap; varying float vK; varying vec3 vO; mat3 hd; mat3 ry(float a){ float c=cos(a),s=sin(a); return mat3(c,0.,-s,0.,1.,0.,s,0.,c); } mat3 rx(float a){ float c=cos(a),s=sin(a); return mat3(1.,0.,0.,0.,c,s,0.,-s,c); } mat3 rz(float a){ float c=cos(a),s=sin(a); return mat3(c,s,0.,-s,c,0.,0.,0.,1.); }')
        .replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\nhd=ry(uPose.x*aX.x)*rx(uPose.y*aX.x)*rz(uPose.z*aX.x); objectNormal=hd*objectNormal; vK=aX.w; vO=position;').replace('#include <begin_vertex>', '#include <begin_vertex>\n' + DEFORM(eye));
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uSun,uAmb; varying float vK; varying vec3 vO;').replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor=vK>.9?.22:vK>.6?.07:vK>.2?.14:roughnessFactor;').replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nmetalnessFactor=step(.9,vK);')
        .replace('#include <lights_fragment_begin>', THREE.ShaderChunk.lights_fragment_begin.replace('getDirectionalLightInfo( directionalLight, directLight );', 'getDirectionalLightInfo( directionalLight, directLight ); directLight.color*=uSun;'))
        .replace('#include <lights_fragment_maps>', `#include <lights_fragment_maps>\nfloat ao=diffuseColor.a; iblIrradiance*=ao*uAmb; radiance*=(.4+.6*ao)*uAmb; clearcoatRadiance*=uAmb; vec3 sn=normalize((viewMatrix*vec4(${sun},0.)).xyz); float thin=1.-saturate(dot(geometryNormal,geometryViewDir)); reflectedLight.indirectDiffuse+=step(vK,.1)*diffuseColor.rgb*vec3(1.,.62,.28)*(.16*uAmb+pow(thin,2.5)*.8*uAmb*ao+(pow(saturate(dot(-geometryViewDir,sn)*.5+.5),2.)*.7+.5)*smoothstep(-.85,.1,dot(geometryNormal,sn))*uSun*ao);`)      // light gets a little way into rubber
        .replace('#include <opaque_fragment>', 'if(abs(vK-.5)<.05) outgoingLight=vec3(2.6)*max(.35,uAmb); outgoingLight=min(outgoingLight,vec3(7.));\n#include <opaque_fragment>');
    };
    m.customProgramCacheKey = () => 'duck';
  }
  // t: clock. hit: seconds since it was knocked away, or 0. free: it may turn round to face you
  live(d, dt, eye, hit, free) {
    const k = d.duck, U = k.U; if (!U) return; k.t += dt; A.setFromMatrixPosition(eye.matrixWorld).sub(d.position); const far = A.length(), wantFar = far > (d.far ? 8.5 : 9.5); if (wantFar !== d.far) { d.far = wantFar; d.geometry = this.geo[d.kind][wantFar ? 1 : 0]; }
    if (far > 70) return; const at = this.probe(d.position.x, d.position.z, k.at ||= {}); U.uSun.value = damp(U.uSun.value, at.sun, 8, dt); U.uAmb.value = damp(U.uAmb.value, clamp(at.sky * 1.9, 0.3, 1.1), 8, dt);
    if (free) { const to = Math.atan2(-A.x, -A.z); k.yaw ??= k.t; k.yaw += far < 11 ? wrap(to + 0.45 * Math.sin(k.t * 0.5) - k.yaw) * Math.min(1, dt * 1.6) : dt * 0.6; d.rotation.set(0.05 * Math.sin(k.t * 1.9 + 1), k.yaw, 0.07 * Math.sin(k.t * 1.55)); }
    // it watches you go by, and looks about when nobody is near
    B.copy(A).applyQuaternion(Q.copy(d.quaternion).invert()); let y = Math.atan2(-B.x, -B.z), p = Math.atan2(B.y - 0.17, Math.hypot(B.x, B.z)); if ((k.idle -= dt) < 0) { k.idle = 0.8 + Math.random() * 2.2; k.gy = (Math.random() - 0.5) * 1.6; k.gp = (Math.random() - 0.3) * 0.4; } if (far > 11 || Math.abs(y) > 2.2 || hit) { y = k.gy || 0; p = k.gp || 0; }
    k.gaze = damp(k.gaze, clamp(y, -1.25, 1.25), 7, dt); k.nod = damp(k.nod, clamp(p, -0.5, 0.6), 7, dt); if ((k.blink -= dt) < -0.16) k.blink = Math.random() < 0.2 ? 0.12 : 1.4 + Math.random() * 3.6; const lid = hit ? 0 : k.blink < 0 ? Math.sin(Math.min(1, -k.blink / 0.16) * Math.PI) ** 0.6 : 0;
    U.uPose.value.set(k.gaze, k.nod, Math.sin(k.t * 1.3) * 0.06 + k.gaze * 0.12, lid); const glad = !hit && free && far < 3.6 ? 1 : 0; k.flap = damp(k.flap, hit ? 1 : glad * 0.6, 10, dt); U.uFlap.value = k.flap * (0.75 + 0.75 * Math.sin(k.t * (hit ? 34 : 17))) + 0.05 + 0.04 * Math.sin(k.t * 2);
    // rubber: it squashes when it is hit and when it lands, and wobbles back
    if (hit && !k.was) k.sv = -9; k.was = hit; const v = B.subVectors(d.position, k.last).divideScalar(Math.max(dt, 0.004)); k.last.copy(d.position); const jolt = B.sub(k.v).length(); k.v.add(B); if (hit && jolt > 1.6 && jolt < 40) k.sv -= Math.min(7, jolt); k.sv += (-340 * k.squash - 9 * k.sv) * Math.min(dt, 0.03); k.squash = clamp(k.squash + k.sv * Math.min(dt, 0.03), -0.38, 0.32); const q = 1 + k.squash + (hit ? 0 : 0.012 * Math.sin(k.t * 2.6)); d.scale.set(1 / Math.sqrt(q), q, 1 / Math.sqrt(q));
  }
}
const EMPTY = new THREE.BufferGeometry(); EMPTY.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0], 3)); EMPTY.boundingSphere = new THREE.Sphere(new V(), 0.01);

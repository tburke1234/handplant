// The rider: a silverback with no legs. A head, a barrel of a body and two long
// arms, because the hands do the standing. Posed every frame from the real head and hands.
import * as THREE from '../vendor/three.module.min.js';
import { merge, tint, box, rod, words, INK } from './geo.js?v=4';
import { bytes } from './scene.js?v=4';
import { TUNE } from './skater.js?v=4';
import { FUR, ARM, strands, leather, coat, arms } from './fur.js?v=4';
const V = THREE.Vector3, HIDDEN_FROM_SELF = 5, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), smooth = t => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };
const light = { uSun: FUR.uSun, uAmb: FUR.uAmb }, EYE = [0.0335, 0.002, -0.0775], EYE_R = 0.0165;
const SUNLIT = f => f.replace('#include <lights_fragment_begin>', THREE.ShaderChunk.lights_fragment_begin.replace('getDirectionalLightInfo( directionalLight, directLight );', 'getDirectionalLightInfo( directionalLight, directLight ); directLight.color*=uSun;'));
function lit(mat) { // dims the board in shade
  mat.onBeforeCompile = s => { Object.assign(s.uniforms, light); s.fragmentShader = SUNLIT(s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uSun,uAmb;')).replace('#include <lights_fragment_maps>', '#include <lights_fragment_maps>\nfloat ao=diffuseColor.a; iblIrradiance*=ao*uAmb; radiance*=ao*uAmb;'); };
  mat.customProgramCacheKey = () => 'rider'; return mat;
}
// bare skin: dark leather with pores and creases. Under the coat it only has to be dark
function skin(tex) {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.5 });
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, light, { tLeather: { value: tex } });
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aAux; varying vec2 vAux; varying vec3 vO,vON;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvAux=aAux.xy; vO=position; vON=normal;');
    let f = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uSun,uAmb; uniform sampler2D tLeather; varying vec2 vAux; varying vec3 vO,vON; float pore;');
    f = f.replace('#include <roughnessmap_fragment>', 'float coat_=clamp(vAux.y*2.-1.,0.,1.), cloth=1.-smoothstep(.0,.35,vAux.y), roughnessFactor=vAux.x;');
    f = f.replace('#include <normal_fragment_maps>', `{ vec3 a=abs(vON), px=dFdx(vO), py=dFdy(vO), U,W; vec2 q,dx,dy; if(a.y>a.x&&a.y>a.z){ q=vO.xz; dx=px.xz; dy=py.xz; U=vec3(1.,0.,0.); W=vec3(0.,0.,1.); } else if(a.x>a.z){ q=vO.zy; dx=px.zy; dy=py.zy; U=vec3(0.,0.,1.); W=vec3(0.,1.,0.); } else { q=vO.xy; dx=px.xy; dy=py.xy; U=vec3(1.,0.,0.); W=vec3(0.,1.,0.); }
      float k=mix(28.,44.,cloth); vec3 l=textureGrad(tLeather,q*k,dx*k,dy*k).xyz; pore=l.z; vec2 d=(l.xy*2.-1.)*mix(.27,.9,cloth)*(1.-coat_); normal=normalize(normal+normalMatrix*(U*d.x+W*d.y)); roughnessFactor=clamp(roughnessFactor+(.5-pore)*.22*(1.-cloth),.12,1.); diffuseColor.rgb*=mix(.80,1.08,pore); }`).replace('uniform float opacity;', 'uniform float opacity; uniform mat3 normalMatrix;');
    f = f.replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\nmaterial.roughness=max(roughnessFactor,.0525);');
    f = SUNLIT(f).replace('#include <lights_fragment_maps>', '#include <lights_fragment_maps>\nfloat ao=diffuseColor.a; iblIrradiance*=ao*uAmb*2.; radiance*=ao*ao*uAmb*(1.-coat_);').replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\nreflectedLight.directSpecular*=(1.-coat_)*mix(1.,.2,cloth); reflectedLight.indirectDiffuse+=diffuseColor.rgb*vec3(1.4,.95,.85)*pow(1.-saturate(dot(geometryNormal,geometryViewDir)),2.4)*uAmb*ao*(1.-coat_);');
    s.fragmentShader = f;
  };
  m.customProgramCacheKey = () => 'gorilla-skin'; return m;
}
// two wet brown eyes that look about
function eyes(gaze) {
  const list = [-1, 1].map(s => { const g = new THREE.SphereGeometry(EYE_R, 26, 18).rotateX(-Math.PI / 2).translate(s * EYE[0], EYE[1], EYE[2]).toNonIndexed(), n = g.attributes.position.count; g.setAttribute('color', new THREE.Float32BufferAttribute(new Float32Array(n * 3).fill(1), 3)); return g; });
  const m = new THREE.MeshStandardMaterial({ roughness: 0.07 });
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, light, { uGaze: { value: gaze } }); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vD;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvD=normal;');
    let f = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uSun,uAmb; uniform vec3 uGaze; varying vec3 vD;');
    f = f.replace('#include <color_fragment>', `{ vec3 d=normalize(vD), g=normalize(uGaze); float a=acos(clamp(dot(d,g),-1.,1.)), w=fwidth(a)+.004; vec3 t=d-g*dot(d,g); float ang=atan(t.y,t.x), ray=.5+.5*sin(ang*23.+sin(ang*7.)*2.)*sin(ang*41.);
      vec3 white=mix(vec3(.42,.30,.23),vec3(.07,.036,.026),smoothstep(.58,.95,a)), iris=mix(vec3(.62,.27,.05),vec3(.20,.065,.016),smoothstep(.24,.52,a))*(.72+.5*ray); iris*=1.-.75*smoothstep(.47,.56,a); vec3 c=mix(iris,white,smoothstep(.555-w,.555+w,a)); c*=smoothstep(.215-w,.215+w,a); c*=mix(.30,1.,smoothstep(.62,.12,d.y)); diffuseColor.rgb=c; }`);
    s.fragmentShader = SUNLIT(f).replace('#include <lights_fragment_maps>', '#include <lights_fragment_maps>\niblIrradiance*=uAmb; radiance*=uAmb*1.2;');
  };
  return new THREE.Mesh(merge(list), m);
}
function unpack(buf) {
  const n = new DataView(buf).getUint32(0, true), meta = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, n))), base = 4 + n, out = {};
  for (const m of meta) {
    const N = m.verts, g = new THREE.BufferGeometry(), pos = o => { const a = new Int16Array(buf, base + o, N * 4), f = new Float32Array(N * 3); for (let i = 0; i < N; i++) for (let k = 0; k < 3; k++) f[i * 3 + k] = a[i * 4 + k] / 32767 * 0.5; return new THREE.BufferAttribute(f, 3); }, nor = o => { const a = new Int8Array(buf, base + o, N * 4), f = new Float32Array(N * 3); for (let i = 0; i < N; i++) for (let k = 0; k < 3; k++) f[i * 3 + k] = a[i * 4 + k] / 127; return new THREE.BufferAttribute(f, 3); };
    g.setAttribute('position', pos(m.pos)); g.setAttribute('normal', nor(m.nor)); g.setIndex(new THREE.BufferAttribute(new Uint16Array(buf, base + m.idx, m.tris * 3), 1));
    const c = new Uint8Array(buf, base + m.col, N * 4), f = new Float32Array(N * 4); for (let i = 0; i < f.length; i++) f[i] = i % 4 === 3 ? c[i] / 255 : (c[i] / 255) ** 2.2; g.setAttribute(m.fur != null ? 'aTint' : 'color', new THREE.BufferAttribute(f, 4));
    if (m.aux != null) g.setAttribute('aAux', new THREE.BufferAttribute(new Uint8Array(buf, base + m.aux, N * 4), 4, true));
    if (m.fur != null) { const a = new Int8Array(buf, base + m.fur, N * 4), d = new Float32Array(N * 4), u = new Int16Array(buf, base + m.uv, N * 2); for (let i = 0; i < d.length; i++) d[i] = a[i] / 127 * (i % 4 === 3 ? 0.06 : 1); g.setAttribute('aFur', new THREE.BufferAttribute(d, 4)); g.setAttribute('aUv', new THREE.BufferAttribute(Float32Array.from(u, v => v / 4096), 2)); }
    if (m.mpos != null) { g.morphAttributes.position = [pos(m.mpos), pos(m.m2pos)]; g.morphAttributes.normal = [nor(m.mnor), nor(m.m2nor)]; }
    out[m.name] = g;
  }
  return out;
}
function mirror(g) { // left hand from the right
  g = g.clone(); const flip = a => { for (let i = 0; i < a.count; i++) a.setX(i, -a.getX(i)); }; for (const k of ['position', 'normal', 'aFur']) if (g.attributes[k]) flip(g.attributes[k]); for (const k of ['position', 'normal']) g.morphAttributes[k] = g.morphAttributes[k].map(a => { a = a.clone(); flip(a); return a; });
  const i = g.index.clone(); for (let k = 0; k < i.count; k += 3) { const t = i.getX(k); i.setX(k, i.getX(k + 1)); i.setX(k + 1, t); } g.setIndex(i); return g;
}
const grown = (g, shells) => { const o = new THREE.InstancedBufferGeometry(); o.index = g.index; for (const k in g.attributes) o.setAttribute(k, g.attributes[k]); if (g.morphAttributes.position) o.morphAttributes = g.morphAttributes; o.instanceCount = shells; o.computeBoundingSphere(); o.boundingSphere.radius += 0.06; return o; };

// ---------------------------------------------------------------- the board
export function makeBoard() {
  const [L, W] = TUNE.half, n = 44, m = 12, top = [], bot = [], rim = [], uvT = [], uvB = [], uvR = [], H = TUNE.deck;
  const zs = Array.from({ length: n + 1 }, (_, i) => -L * Math.cos(Math.PI * i / n)), width = z => { const e = Math.max(0, (Math.abs(z) - (L - W * 1.12)) / (W * 1.12)); return W * Math.sqrt(Math.max(0, 1 - e ** 2.3)); }, lift = z => { const k = Math.max(0, Math.abs(z) - 0.27); return H - 0.004 + k * k * 2.2 + k * 0.12; };
  const q = (k, l, d) => { const s = l / m * 2 - 1, w = width(zs[k]) * s; return [w, lift(zs[k]) + (w / W) ** 2 * 0.007 - d, zs[k]]; }, uv = ([x, , z]) => [x / W / 2 + 0.5, z / L / 2 + 0.5], T = 0.014, add = (P, U, ...pts) => { for (const p of pts) { P.push(...p); U.push(...uv(p)); } };
  for (let i = 0; i < n; i++) { for (let j = 0; j < m; j++) { const a = [q(i, j, 0), q(i + 1, j, 0), q(i + 1, j + 1, 0), q(i, j + 1, 0)], b = [q(i, j, T), q(i + 1, j, T), q(i + 1, j + 1, T), q(i, j + 1, T)]; add(top, uvT, a[0], a[1], a[2], a[0], a[2], a[3]); add(bot, uvB, b[0], b[2], b[1], b[0], b[3], b[2]); } for (const j of [0, m]) { const a = q(i, j, 0), b = q(i + 1, j, 0), c = q(i, j, T), d = q(i + 1, j, T); j ? add(rim, uvR, a, b, c, b, d, c) : add(rim, uvR, a, c, b, b, c, d); } }
  const geo = (p, u) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2)); g.computeVertexNormals(); return g; };
  const smoothN = g => { const p = g.attributes.position, N = g.attributes.normal, map = new Map(); for (let i = 0; i < p.count; i++) { const k = [p.getX(i), p.getY(i), p.getZ(i)].map(v => Math.round(v * 2e4)).join(), e = map.get(k) || [0, 0, 0]; e[0] += N.getX(i); e[1] += N.getY(i); e[2] += N.getZ(i); map.set(k, e); } for (let i = 0; i < p.count; i++) { const e = map.get([p.getX(i), p.getY(i), p.getZ(i)].map(v => Math.round(v * 2e4)).join()), l = Math.hypot(...e) || 1; N.setXYZ(i, e[0] / l, e[1] / l, e[2] / l); } return g; };
  let seed = 3; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const grip = words(256, 896, (g, w, h) => { g.fillStyle = '#23262e'; g.fillRect(0, 0, w, h); for (let i = 0; i < 26000; i++) { const v = rnd(); g.fillStyle = v < 0.62 ? 'rgba(8,9,12,.55)' : `rgba(150,158,175,${0.1 + v * 0.22})`; g.fillRect(rnd() * w, rnd() * h, 1.3, 1.3); } g.fillStyle = '#f5b02e'; g.fillRect(0, h / 2 - 9, w, 18); for (const s of [-1, 1]) for (const a of [-1, 1]) for (const b of [-1, 1]) { g.fillStyle = '#c9ced8'; g.beginPath(); g.arc(w / 2 + a * 26, h / 2 + s * 205 + b * 26, 5, 0, 7); g.fill(); } });
  const under = words(256, 896, (g, w, h) => { const bands = ['#1f5660', '#f0553a', '#f5b02e', '#fff1dc', '#4fb8b8']; g.fillStyle = '#f0553a'; g.fillRect(0, 0, w, h); bands.forEach((c, i) => { g.fillStyle = c; g.beginPath(); g.arc(w / 2, h * 0.7, 330 - i * 62, 0, 7); g.fill(); }); g.save(); g.translate(w / 2, h * 0.27); g.rotate(-Math.PI / 2); g.font = '92px Shrikhand, serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#fff1dc'; g.fillText('Handplant', -14, 4); g.restore(); });
  const G = new THREE.Group(), std = o => lit(new THREE.MeshStandardMaterial(o)), put = (g, mat) => { const o = new THREE.Mesh(g, mat); o.castShadow = o.receiveShadow = true; G.add(o); return o; };
  put(smoothN(geo(top, uvT)), std({ map: grip.t, roughness: 0.93 })); put(smoothN(geo(bot, uvB)), std({ map: under.t, roughness: 0.32 })); put(geo(rim, uvR), std({ color: '#d99a5b', roughness: 0.5 }));
  const metal = [], wheels = []; for (const z of [-0.245, 0.245]) { const s = Math.sign(z), y = 0.04; metal.push(box(0.062, 0.008, 0.095, 0, H - 0.024, z), box(0.04, 0.03, 0.05, 0, H - 0.042, z), rod(new V(0, H - 0.05, z + s * 0.012), new V(0, y, z - s * 0.012), 0.017, null, 14), rod(new V(-0.082, y, z), new V(0.082, y, z), 0.0145, null, 14), rod(new V(-0.132, y, z), new V(0.132, y, z), 0.005, null, 8));
    for (const x of [-0.108, 0.108]) { const pr = [[0.012, -0.021], [0.03, -0.021], [0.037, -0.0165], [0.04, -0.009], [0.04, 0.009], [0.037, 0.0165], [0.03, 0.021], [0.012, 0.021]].map(p => new THREE.Vector2(...p)); wheels.push(tint(new THREE.LatheGeometry(pr, 28).rotateZ(Math.PI / 2).translate(x, y, z), INK.cream), rod(new V(x - 0.0215, y, z), new V(x + 0.0215, y, z), 0.0175, INK.coral, 18)); } }
  put(merge(metal), std({ color: '#d5dae2', metalness: 1, roughness: 0.3 })); G.wheels = put(merge(wheels), std({ vertexColors: true, roughness: 0.28 })); G.repaint = () => { grip.paint(); under.paint(); }; return G;
}

export class Avatar {
  static async load(scene, opts) { return new Avatar(scene, unpack(await bytes('rider.bin')), opts); }
  // shells: how many layers the fur has. 12 looks best, 6 is for slow machines
  constructor(scene, g, { shells = 12 } = {}) {
    this.scene = scene; this.group = new THREE.Group(); scene.add(this.group); this.own = 0;      // own = 1 while you look out of its eyes
    FUR.tFur.value = strands(); FUR.uN.value = shells; this.coats = [];
    const hide = skin(leather()), fur = coat(), mk = (geo, mat, on = this.group) => { const o = new THREE.Mesh(geo, mat); o.castShadow = o.receiveShadow = true; o.renderOrder = -3; on.add(o); return o; }, coatOn = (o, geo) => { const c = new THREE.Mesh(grown(geo, shells), fur); c.renderOrder = -2; o.add(c); this.coats.push(c.geometry); return c; };
    this.board = makeBoard(); this.group.add(this.board); this.gaze = new V(0, 0, -1); this.gazeTo = new V(0, 0, -1);
    this.head = mk(g.head, hide); const headFur = coatOn(this.head, g.headfur); this.torso = mk(g.body, hide); const bodyFur = coatOn(this.torso, g.bodyfur);
    this.eyes = eyes(this.gaze); this.head.add(this.eyes);      // the rider is drawn before the park, so nothing hidden behind an arm gets shaded
    const lidG = []; for (const s of [-1, 1]) lidG.push(new THREE.SphereGeometry(EYE_R * 1.05, 20, 9, 0, Math.PI * 2, 0, 1.30).translate(s * EYE[0], 0, 0).toNonIndexed()); const lid = merge(lidG), n = lid.attributes.position.count; { const c = new Float32Array(n * 4), a = new Uint8Array(n * 4); for (let i = 0; i < n; i++) { c.set([0.092, 0.070, 0.074, 0.75], i * 4); a.set([105, 128, 0, 0], i * 4); } lid.setAttribute('color', new THREE.BufferAttribute(c, 4)); lid.setAttribute('aAux', new THREE.BufferAttribute(a, 4, true)); }
    this.lids = mk(lid, hide, this.head); this.lids.castShadow = false; this.lids.position.set(0, EYE[1], EYE[2]);
    const L = mirror(g.hand), LF = mirror(g.handfur); this.armMesh = arms(shells, [0.112, 0.105, 0.128], [0.17, 0.158, 0.18]); this.armMesh.renderOrder = -2; this.group.add(this.armMesh); this.coats.push(this.armMesh.geometry);
    this.arms = [-1, 1].map(side => { const hand = mk(side < 0 ? L : g.hand, hide), hf = coatOn(hand, side < 0 ? LF : g.handfur); hand.morphTargetInfluences = hf.morphTargetInfluences = [0, 0]; return { side, hand, q: new THREE.Quaternion(), curl: 0, elbow: new V(), off: new V(), tw: 0, fresh: true }; });
    for (const o of [this.head, headFur, this.eyes, this.lids, this.torso, bodyFur]) o.layers.set(HIDDEN_FROM_SELF);
    this.right = new V(1, 0, 0); this.swing = new V(); this.swingV = new V(); this.lastVel = new V(); this.blink = 2; this.glance = 1; this.lidA = 0; this.drift = new V(0, -0.5, 0); this.driftV = new V(); this.clock = 0;
  }
  setShells(n) { FUR.uN.value = n; for (const g of this.coats) g.instanceCount = g === this.armMesh.geometry ? (n + 1) * 2 : n; }
  static seeAll(cam) { cam.layers.enable(HIDDEN_FROM_SELF); }
  static seeSelf(cam) { cam.layers.disable(HIDDEN_FROM_SELF); }
  update(s, dt, probe) {
    if (probe) { const k = Math.min(1, dt * 10), sky = probe.sky ** 2.2 * 12; light.uSun.value += (probe.sun - light.uSun.value) * k; light.uAmb.value += (clamp(sky / 2.4, 0.42, 1.25) - light.uAmb.value) * k; }
    if (!this.sun) this.sun = this.scene.children.find(o => o.isDirectionalLight && o.castShadow); if (this.sun) { const l = this.sun; FUR.uSunDir.value.copy(l.position).sub(l.target.position).normalize(); FUR.uSunCol.value.copy(l.color).multiplyScalar(l.intensity); if (l.shadow.map) { FUR.tShade.value = l.shadow.map.texture; FUR.uShadeM.value = l.shadow.matrix; FUR.uShade.value = 1; } }
    const up = b0.copy(s.up).lerp(UP, 0.35).normalize(); this.board.position.copy(s.boardP); this.board.quaternion.copy(s.boardQ); this.clock += dt;
    // ---- head
    const H = this.head; H.quaternion.copy(s.headQ); H.position.copy(s.headW).add(d1.set(0, -0.004, 0.086).applyQuaternion(s.headQ));
    this.blink -= dt; if (this.blink < 0) this.blink = 1.7 + Math.random() * 3.4; const shut = this.blink < 0.13 ? Math.sin(this.blink / 0.13 * Math.PI) : 0; this.glance -= dt; if (this.glance < 0) { this.glance = 0.5 + Math.random() * 1.6; this.gazeTo.set((Math.random() - 0.5) * 0.5, (Math.random() - 0.5) * 0.18 - 0.02, -1).normalize(); } this.gaze.lerp(this.gazeTo, 1 - Math.exp(-dt * 30)).normalize(); this.lids.rotation.x = 0.40 + this.gaze.y * 0.5 - shut * 1.15;
    // ---- body: hangs from the neck, turns to follow the hands, swings a little when you speed up or stop
    const [l, r] = s.hands, look = d2.set(1, 0, 0).applyQuaternion(s.headQ); look.addScaledVector(up, -look.dot(up)).normalize(); const line = d3.subVectors(r.show, l.show); line.addScaledVector(up, -line.dot(up)); const far = clamp((line.length() - 0.12) / 0.2, 0, 1); if (far > 0) line.normalize();
    d4.copy(look).multiplyScalar(0.62).addScaledVector(line, far * 0.78); if (d4.lengthSq() < 0.02) d4.copy(look); d4.normalize(); if (this.right.dot(d4) < -0.6) this.right.copy(d4); this.right.lerp(d4, 1 - Math.exp(-dt * 11)); this.right.addScaledVector(up, -this.right.dot(up)).normalize();
    d1.subVectors(s.vel, this.lastVel).divideScalar(Math.max(dt, 0.004)); this.lastVel.copy(s.vel); if (d1.length() > 14) d1.setLength(14); d1.multiplyScalar(-0.011); d1.y *= 0.3; this.swingV.addScaledVector(d1.sub(this.swing), 170 * dt).multiplyScalar(Math.exp(-dt * 13)); this.swing.addScaledVector(this.swingV, dt); if (this.swing.length() > 0.16) this.swing.setLength(0.16);
    // the coat hangs, streams back with speed and flutters
    d1.copy(s.vel).multiplyScalar(-0.085); if (d1.length() > 0.8) d1.setLength(0.8); const gust = d1.length(); d1.y -= 0.5; d1.x += Math.sin(this.clock * 17) * 0.07 * gust; d1.z += Math.sin(this.clock * 21 + 1) * 0.07 * gust; this.driftV.addScaledVector(d5.subVectors(d1, this.drift), 120 * dt).multiplyScalar(Math.exp(-dt * 9)); this.drift.addScaledVector(this.driftV, dt); if (this.drift.length() > 1.3) this.drift.setLength(1.3); FUR.uDrift.value.copy(this.drift);
    const R = this.right, F = b1.crossVectors(up, R).normalize(), neck = j1.copy(H.position).addScaledVector(up, -0.108).addScaledVector(d1.set(0, -0.022, 0.044).applyQuaternion(s.headQ), 1);
    const mid = d2.copy(l.show).add(r.show).multiplyScalar(0.5).sub(neck); mid.addScaledVector(up, -mid.dot(up)); if (mid.length() > 0.2) mid.setLength(0.2);
    const hip = j2.copy(neck).addScaledVector(up, -0.36).addScaledVector(mid, 0.3).addScaledVector(F, -0.115).add(this.swing), spine = d1.subVectors(neck, hip).normalize(); b2.crossVectors(R, spine).normalize(); b3.crossVectors(spine, b2).normalize(); M.makeBasis(b3, spine, b2); this.torso.quaternion.setFromRotationMatrix(M); this.torso.position.copy(neck);
    // ---- arms
    for (let i = 0; i < 2; i++) {
      const h = s.hands[i], a = this.arms[i], side = a.side, sh = j3.set(side * 0.212, -0.080, 0.008).applyQuaternion(this.torso.quaternion).add(neck); if (this.own) sh.addScaledVector(up, -0.06).addScaledVector(F, -0.06);
      Q.copy(h.quat).multiply(Q2.setFromAxisAngle(ZZ, -side * Math.PI / 2)); const f = d2.set(0, 0, -1).applyQuaternion(Q), u = d3.set(0, 1, 0).applyQuaternion(Q); if (h.flat > 0) u.lerp(h.up, h.flat).normalize(); if (!h.touch && !h.holding && h.mix > 0 && u.dot(up) < 0.3) u.addScaledVector(up, 0.9 - u.dot(up)).normalize();      // a board spinning under you never drags your hands round with it
      f.addScaledVector(u, -f.dot(u)); if (f.lengthSq() < 0.02) f.copy(F); f.normalize(); d4.crossVectors(f, u).normalize(); M.makeBasis(d4, u, d5.copy(f).negate()); Q.setFromRotationMatrix(M); if (a.fresh) a.q.copy(Q); a.q.slerp(Q, 1 - Math.exp(-dt * 26));
      const drop = (1 - smooth(h.mix)) * (h.push ? 0.035 : h.touch ? 0.066 : 0.03), H2 = a.hand; H2.quaternion.copy(a.q); H2.position.copy(h.show).addScaledVector(d5.set(0, 1, 0).applyQuaternion(a.q), -drop);
      if (h.on && h.mix < 1) { d5.copy(H2.position).sub(s.boardP).applyQuaternion(Q2.copy(s.boardQ).invert()); const low = TUNE.deck + 0.012 - d5.y; if (low > 0 && low < 0.3 && Math.abs(d5.x) < 0.24 && Math.abs(d5.z) < 0.5) H2.position.add(d5.set(0, low, 0).applyQuaternion(s.boardQ)); }      // catching the board: land on it, never come up through it
      a.curl += ((h.holding ? 0.92 : h.grip || h.trigger ? 1 : h.flat > 0.5 ? 0 : 0.22) - a.curl) * (1 - Math.exp(-dt * 18)); const inf = H2.morphTargetInfluences; inf[0] = a.curl < 0.5 ? a.curl * 2 : 2 - a.curl * 2; inf[1] = Math.max(0, a.curl * 2 - 1);
      const w = j4.set(0, 0.049, 0.094).applyQuaternion(a.q).add(H2.position); d1.subVectors(w, sh); const D = d1.length() || 1e-4, k = Math.max(1, D / 0.6 * 1.015), l1 = 0.3 * k, x = D / 2, hgt = Math.sqrt(Math.max(0.0004, l1 * l1 - x * x)); d1.divideScalar(D);
      const pole = d3.copy(R).multiplyScalar(side * 1.0).addScaledVector(F, -0.42).addScaledVector(up, 0.12); pole.addScaledVector(d1, -pole.dot(d1)).normalize(); const e = j5.copy(sh).addScaledVector(d1, x).addScaledVector(pole, hgt); d5.subVectors(e, sh); if (a.fresh || a.elbow.distanceTo(e) > 0.6) a.off.copy(d5); else a.off.lerp(d5, 1 - Math.exp(-dt * 30)); e.copy(sh).add(a.off); a.elbow.copy(e); a.fresh = false;
      // the bend's own sideways, and how far the wrist is turned from it
      const B = d5.subVectors(e, sh).cross(d1); if (B.lengthSq() > 1e-7) ARM.uB.value[i].copy(B).normalize(); ARM.uS.value[i].copy(sh); ARM.uE.value[i].copy(e); ARM.uW.value[i].copy(w); ARM.uFat.value[i] = 1 / Math.sqrt(k);
      const T = d5.subVectors(w, e).normalize(), y = j2.copy(ARM.uB.value[i]).addScaledVector(T, -ARM.uB.value[i].dot(T)).normalize(), X = d3.crossVectors(y, T), wide = d4.set(1, 0, 0).applyQuaternion(a.q); let tw = Math.atan2(wide.dot(y), wide.dot(X)) - Math.PI / 2; tw -= Math.round((tw - a.tw) / Math.PI) * Math.PI; if (Math.abs(tw) > 2.4) tw -= Math.sign(tw) * Math.PI; a.tw += (tw - a.tw) * (1 - Math.exp(-dt * 24)); ARM.uTw.value[i] = a.tw;
    }
    // ---- back and front flips turn the whole picture, never the player's own view
    const G = this.group; G.position.set(0, 0, 0); G.quaternion.identity(); if (s.body) { const an = smooth(s.body.u) * 0.75 + s.body.u * 0.25; Q.setFromAxisAngle(d1.set(-s.flat.z, 0, s.flat.x), s.body.way * an * Math.PI * 2); d2.copy(s.boardP).sub(s.headW).multiplyScalar(0.48); if (d2.length() > 0.7) d2.copy(up).multiplyScalar(-0.35); d2.add(s.headW); G.quaternion.copy(Q); G.position.copy(d2).sub(d3.copy(d2).applyQuaternion(Q)); }
  }
}
const UP = new V(0, 1, 0), ZZ = new V(0, 0, 1), Q = new THREE.Quaternion(), Q2 = new THREE.Quaternion(), M = new THREE.Matrix4();
const [d1, d2, d3, d4, d5, b0, b1, b2, b3, j1, j2, j3, j4, j5] = Array.from({ length: 14 }, () => new V());

// The rider: a head, a body and two long arms. No legs, because the hands do the
// standing. Posed every frame from the real head and hands.
import * as THREE from '../vendor/three.module.min.js';
import { merge, tint, box, rod, ball, words, INK } from './geo.js?v=27';
import { bytes } from './scene.js?v=27';
import { TUNE } from './skater.js?v=27';
import { foamie } from './shore.js?v=27';
import { drawLogo, LAST } from './logo.js?v=27';
const V = THREE.Vector3, HIDDEN_FROM_SELF = 5, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), smooth = t => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };
const YOU = { fur: '#37406b', face: '#e2b48c', helmet: '#f0553a', vest: '#f5b02e' };

// clothes and skin are painted per pixel from the sculpt's own coordinates, so every edge is crisp
const lin = h => { const c = new THREE.Color(h); return `vec3(${[c.r, c.g, c.b].map(v => v.toFixed(4)).join(',')})`; }, HUES = `uniform vec3 FURC,FACE,CORAL,MUST; const vec3 CREAM=${lin('#fff1dc')},DARK=${lin('#1b2036')};`;
const PAINT = {
  head: 'vec3 q=vec3(abs(o.x),o.yz); float f=min(el(o,vec3(0.,-.058,-.07),vec3(.09,.062,.075)),el(q,vec3(.042,.006,-.1),vec3(.052,.044,.07))); f+=.0022*sin(o.x*330.+o.y*170.)*sin(o.y*410.-o.z*250.); c=mix(FURC,FACE,ink(f)); c=mix(c,FACE*.8,ink(el(q,vec3(.14,-.01,.018),vec3(.02,.03,.024)))); c=mix(c,FACE*.22,ink(length(vec2(max(q.x-.03,0.),o.y+.078))-.0052)*step(o.z,-.06)); c*=1.-.35*smoothstep(.02,.0,el(q,vec3(.041,.006,-.098),vec3(.027,.03,.02))+.004)*step(o.z,-.05);',
  helmet: 'float cut=.052-o.y-.352*max(o.z-.03,0.); c=mix(CORAL,DARK,1.-ink(cut+.007)); if(cut<-.009) c=mix(c,CREAM,ink(abs(o.x)-.0135)); c=mix(c,DARK,ink(el(o,vec3(0.,.024,.04),vec3(.1295,.1335,.1395))));',
  body: 'float x=abs(o.x), hem=-.292+.012*cos(o.x*9.), v=max(o.y-(-.012-.55*max(.075-x,0.)*step(o.z,0.)-.12*max(.075-x,0.)),hem-o.y); v=max(v,x-.150-.12*clamp(-o.y-.09,0.,.1)); c=mix(FURC,MUST,ink(v)); c=mix(c,CORAL,ink(max(abs(o.y+.185)-.019,v))); c=mix(c,CREAM,ink(max(abs(o.y+.225)-.008,v))); c=mix(c,CREAM,ink(abs(v+.004)-.004));',
  hand: 'float t=ink(-(o.z+(o.x<-.058&&o.z<.03?.012:.064))); c=mix(FACE*.92,FURC*1.2,t); c=mix(c,CORAL,ink(.064-o.z)); c=mix(c,CREAM,ink(abs(o.z-.064)-.004));',
};
export const SELF = { uOwn: { value: 0 } }; let light = { uSun: { value: 1 }, uAmb: { value: 1 }, uOwn: SELF.uOwn }, hue = YOU;      // whoever is being built: each rider has its own light and colours
function lit(mat, rim = 0, part = '', flip = 1, keep = 1) { // dims the rider in shade; vertex alpha carries soft corner shadows
  const U = { ...light }; if (part) for (const [k, n] of [['fur', 'FURC'], ['face', 'FACE'], ['helmet', 'CORAL'], ['vest', 'MUST']]) U[n] = { value: new THREE.Color(hue[k]) };
  mat.onBeforeCompile = s => {
    Object.assign(s.uniforms, U); let f = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uSun,uAmb,uOwn;' + (part ? `varying vec3 vO; ${HUES} float el(vec3 p,vec3 c,vec3 r){ return (length((p-c)/r)-1.)*min(r.x,min(r.y,r.z)); } float ink(float d){ float w=fwidth(d)*.75+.0002; return 1.-smoothstep(-w,w,d); }` : ''));
    if (part) { s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vO;').replace('#include <begin_vertex>', `#include <begin_vertex>\nvO=position*vec3(${flip.toFixed(1)},1.,1.);`); f = f.replace('#include <color_fragment>', `#include <color_fragment>\n{ vec3 o=vO, c=diffuseColor.rgb; ${PAINT[part]} diffuseColor.rgb=c; }`); }
    if (part !== 'hand') f = f.replace('#include <clipping_planes_fragment>', `if(uOwn>0.&&1./gl_FragCoord.w<uOwn*${keep.toFixed(2)}*(.97+.06*fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715)))))) discard;`);      // your own shoulder never blocks your view
    f = f.replace('#include <lights_fragment_begin>', THREE.ShaderChunk.lights_fragment_begin.replace('getDirectionalLightInfo( directionalLight, directLight );', 'getDirectionalLightInfo( directionalLight, directLight ); directLight.color*=uSun;'));
    f = f.replace('#include <lights_fragment_maps>', '#include <lights_fragment_maps>\nfloat ao=diffuseColor.a; iblIrradiance*=ao*uAmb; radiance*=ao*uAmb;' + (rim ? `\nreflectedLight.indirectDiffuse+=(diffuseColor.rgb*.8+.03)*vec3(1.5,1.05,.95)*pow(1.-saturate(dot(geometryNormal,geometryViewDir)),2.6)*uAmb*ao*${rim.toFixed(2)};` : ''));
    s.fragmentShader = f;
  };
  mat.customProgramCacheKey = () => 'rider' + rim + part + flip + keep;
  return mat;
}
function unpack(buf) {
  const n = new DataView(buf).getUint32(0, true), meta = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, n))), base = 4 + n, out = {};
  for (const m of meta) {
    const g = new THREE.BufferGeometry(), pos = o => { const a = new Int16Array(buf, base + o, m.verts * 4), f = new Float32Array(m.verts * 3); for (let i = 0; i < m.verts; i++) for (let k = 0; k < 3; k++) f[i * 3 + k] = a[i * 4 + k] / 32767 * 0.5; return f; }, nor = o => { const a = new Int8Array(buf, base + o, m.verts * 4), f = new Float32Array(m.verts * 3); for (let i = 0; i < m.verts; i++) for (let k = 0; k < 3; k++) f[i * 3 + k] = a[i * 4 + k] / 127; return f; };
    g.setAttribute('position', new THREE.BufferAttribute(pos(m.pos), 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor(m.nor), 3)); g.setIndex(new THREE.BufferAttribute(new Uint16Array(buf, base + m.idx, m.tris * 3), 1));
    const c = new Uint8Array(buf, base + m.col, m.verts * 4), f = new Float32Array(m.verts * 4); for (let i = 0; i < f.length; i++) f[i] = i % 4 === 3 ? c[i] / 255 : (c[i] / 255) ** 2.2; g.setAttribute('color', new THREE.BufferAttribute(f, 4));
    if (m.mpos != null) { g.morphAttributes.position = [new THREE.BufferAttribute(pos(m.mpos), 3)]; g.morphAttributes.normal = [new THREE.BufferAttribute(nor(m.mnor), 3)]; }
    out[m.name] = g;
  }
  return out;
}
function mirror(g) { // left hand from the right
  g = g.clone(); const flip = a => { for (let i = 0; i < a.count; i++) a.setX(i, -a.getX(i)); }; flip(g.attributes.position); flip(g.attributes.normal); for (const k of ['position', 'normal']) g.morphAttributes[k] = g.morphAttributes[k].map(a => { a = a.clone(); flip(a); return a; });
  const i = g.index.clone(); for (let k = 0; k < i.count; k += 3) { const t = i.getX(k); i.setX(k, i.getX(k + 1)); i.setX(k + 1, t); } g.setIndex(i); return g;
}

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
  const G = new THREE.Group(), deck = G.deck = new THREE.Group(), std = o => lit(new THREE.MeshStandardMaterial(o), 0, '', 1, 0.35),      /* the board stays whole, however near */ put = (g, mat, to = deck) => { const o = new THREE.Mesh(g, mat); o.castShadow = o.receiveShadow = true; to.add(o); return o; }; G.add(deck);
  put(smoothN(geo(top, uvT)), std({ map: grip.t, roughness: 0.93 })); put(smoothN(geo(bot, uvB)), std({ map: under.t, roughness: 0.32 })); put(geo(rim, uvR), std({ color: '#d99a5b', roughness: 0.5 }));
  const metal = [], wheels = []; for (const z of [-0.245, 0.245]) { const s = Math.sign(z), y = 0.04; metal.push(box(0.062, 0.008, 0.095, 0, H - 0.024, z), box(0.04, 0.03, 0.05, 0, H - 0.042, z), rod(new V(0, H - 0.05, z + s * 0.012), new V(0, y, z - s * 0.012), 0.017, null, 14), rod(new V(-0.082, y, z), new V(0.082, y, z), 0.0145, null, 14), rod(new V(-0.132, y, z), new V(0.132, y, z), 0.005, null, 8));
    for (const x of [-0.108, 0.108]) { const pr = [[0.012, -0.021], [0.03, -0.021], [0.037, -0.0165], [0.04, -0.009], [0.04, 0.009], [0.037, 0.0165], [0.03, 0.021], [0.012, 0.021]].map(p => new THREE.Vector2(...p)); wheels.push(tint(new THREE.LatheGeometry(pr, 28).rotateZ(Math.PI / 2).translate(x, y, z), INK.cream), rod(new V(x - 0.0215, y, z), new V(x + 0.0215, y, z), 0.0175, INK.coral, 18)); } }
  put(merge(metal), std({ color: '#d5dae2', metalness: 1, roughness: 0.3 }), G); G.wheels = put(merge(wheels), std({ vertexColors: true, roughness: 0.28 }), G); const sheet = words(256, 896, (g, w, h) => { g.fillStyle = '#fff1dc'; g.fillRect(0, 0, w, h); ['#1f5660', '#4fb8b8', '#f5b02e', '#f0553a'].forEach((c, i) => { g.strokeStyle = c; g.lineWidth = 34; g.beginPath(); g.moveTo(-40, h * 0.2 + i * 46); g.bezierCurveTo(w * 0.4, h * 0.2 + i * 46, w * 0.55, h * 0.62 + i * 46, w + 40, h * 0.62 + i * 46); g.stroke(); }); for (const s of [-1, 1]) { g.fillStyle = '#23262e'; g.beginPath(); g.roundRect ? g.roundRect(w * 0.17, h / 2 + s * 205 - 62, w * 0.66, 124, 30) : g.rect(w * 0.17, h / 2 + s * 205 - 62, w * 0.66, 124); g.fill(); } }), topM = deck.children[0].material;
  const surfer = words(256, 896, (g, w, h) => { g.fillStyle = '#fff1dc'; g.fillRect(0, 0, w, h); g.fillStyle = '#f0553a'; g.fillRect(w * 0.41, 0, w * 0.18, h); g.fillStyle = '#f5b02e'; g.fillRect(w * 0.345, 0, w * 0.04, h); g.fillRect(w * 0.615, 0, w * 0.04, h); for (const s of [-1, 1]) { g.fillStyle = '#4fb8b8'; g.beginPath(); g.ellipse(w / 2, h / 2 + s * h * 0.5, w * 0.62, h * 0.12, 0, 0, 7); g.fill(); } g.fillStyle = 'rgba(31,86,96,.9)'; for (let y = 0; y < 5; y++) for (const x of [-1, 0, 1]) { g.beginPath(); g.roundRect ? g.roundRect(w / 2 + x * 58 - 24, h * 0.62 + y * 30, 48, 22, 6) : g.rect(w / 2 + x * 58 - 24, h * 0.62 + y * 30, 48, 22); g.fill(); } }); let slab = null; const foam = () => { // a boogie board: short, wide and thick, round at the nose, with a bite out of its tail
    const pic = words(512, 512, (g, w, h) => { const half = w / 2; g.fillStyle = '#ffdf8a'; g.fillRect(0, 0, half, h); for (const [c, y, t] of [['#4fb8b8', 0.60, 46], ['#f0553a', 0.69, 30], ['#1f5660', 0.755, 20]]) { g.strokeStyle = c; g.lineWidth = t; g.beginPath(); g.moveTo(-20, h * (y - 0.14)); g.quadraticCurveTo(half / 2, h * (y + 0.10), half + 20, h * (y - 0.14)); g.stroke(); } g.save(); g.translate(half / 2, h * 0.30); g.fillStyle = '#f0553a'; g.font = '46px Shrikhand, serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('Handplant', 0, 0); g.restore(); g.fillStyle = 'rgba(255,255,255,.10)'; for (let i = 0; i < 900; i++) g.fillRect(rnd() * half, rnd() * h, 2, 2); g.fillStyle = '#f0553a'; g.fillRect(half, 0, half, h); g.fillStyle = '#fff1dc'; for (const x of [0.2, 0.8]) g.fillRect(half + half * x - 6, h * 0.52, 12, h * 0.48); g.save(); g.translate(half * 1.5, h * 0.30); g.scale(-1, 1.04); drawLogo(g, 92, LAST); g.restore(); });
    const q = foamie(0.51, 0.265, 0.053, null, 40, 28), u = q.attributes.uv, y = q.attributes.normal; for (let i = 0; i < u.count; i++) u.setXY(i, u.getX(i) / 2 + (y.getY(i) < 0 ? 0.5 : 0), 1 - u.getY(i)); q.translate(0, 0.1115, 0); foamPic = pic; const o = put(q, std({ map: pic.t, roughness: 0.55 }), G); o.castShadow = false; return o; }; let foamPic = null;
  G.snow = on => { const soft = on === 'foam'; if (soft && !slab) slab = foam(); for (const o of G.children) if (o !== deck) o.visible = o === slab ? soft : !on; deck.visible = !soft; topM.map = on === 'sea' ? surfer.t : on ? sheet.t : grip.t; topM.roughness = on ? 0.4 : 0.93; deck.scale.set(on === 'sea' ? 1.3 : on ? 1.12 : 1, 1, on === 'sea' ? 1.75 : on ? 1.42 : 1); };      // no wheels, and longer: a snowboard
  G.repaint = () => { grip.paint(); under.paint(); foamPic?.paint(); }; return G;
}

// ---------------------------------------------------------------- arms: a smooth tube bent round the elbow
const CAP = 5, RINGS = 24 + CAP, SEG = 18, PROFILE = [[0, 0.074], [0.1, 0.081], [0.24, 0.077], [0.42, 0.059], [0.52, 0.056], [0.66, 0.066], [0.8, 0.058], [0.93, 0.043], [1, 0.041]];
const radius = t => { let i = 1; while (i < PROFILE.length - 1 && PROFILE[i][0] < t) i++; const [a, b] = [PROFILE[i - 1], PROFILE[i]]; return a[1] + (b[1] - a[1]) * smooth((t - a[0]) / (b[0] - a[0])); };
class Arm {
  constructor(mat, FUR) {
    const n = (RINGS + 1) * (SEG + 1), g = this.g = new THREE.BufferGeometry(), idx = [], col = new Float32Array(n * 4); this.p = new Float32Array(n * 3); this.n = new Float32Array(n * 3);
    for (let a = 0; a <= RINGS; a++) for (let k = 0; k <= SEG; k++) { const i = a * (SEG + 1) + k, c = 1 + 0.2 * smooth((a / RINGS - 0.5) * 2); col.set([FUR.r * c, FUR.g * c, FUR.b * c, 1], i * 4); if (a < RINGS && k < SEG) { const j = i + SEG + 1; idx.push(i, i + 1, j, i + 1, j + 1, j); } }
    g.setAttribute('position', new THREE.BufferAttribute(this.p, 3).setUsage(THREE.DynamicDrawUsage)); g.setAttribute('normal', new THREE.BufferAttribute(this.n, 3).setUsage(THREE.DynamicDrawUsage)); g.setAttribute('color', new THREE.BufferAttribute(col, 4)); g.setIndex(idx); this.mesh = new THREE.Mesh(g, mat); this.mesh.frustumCulled = false; this.mesh.castShadow = this.mesh.receiveShadow = true;
  }
  bend(S, E, W, side) {
    const at = (t, out) => { const a = 0.34, b = 0.66; if (t < a) return out.lerpVectors(S, E, t * 2); if (t > b) return out.lerpVectors(E, W, (t - 0.5) * 2); const u = (t - a) / (b - a); A1.lerpVectors(S, E, a * 2); A2.lerpVectors(E, W, (b - 0.5) * 2); return out.copy(A1).multiplyScalar((1 - u) ** 2).addScaledVector(E, 2 * u * (1 - u)).addScaledVector(A2, u * u); };
    U1.copy(side); let o = 0;
    for (let a = 0; a <= RINGS; a++) { const t = Math.max(0, (a - CAP) / (RINGS - CAP)), tip = Math.max(0, 1 - a / CAP) * Math.PI / 2, ct = Math.cos(tip), st = Math.sin(tip); at(t, C1); at(Math.min(1, t + 0.02), C2); at(Math.max(0, t - 0.02), C3); T1.subVectors(C2, C3).normalize(); U1.addScaledVector(T1, -U1.dot(T1)).normalize(); U2.crossVectors(T1, U1); const r0 = radius(t), r = Math.max(0.0008, r0 * ct); C1.addScaledVector(T1, -r0 * st); for (let k = 0; k <= SEG; k++) { const an = k / SEG * Math.PI * 2, c = Math.cos(an), s = Math.sin(an), x = U1.x * c + U2.x * s, y = U1.y * c + U2.y * s, z = U1.z * c + U2.z * s; this.p[o] = C1.x + x * r; this.p[o + 1] = C1.y + y * r; this.p[o + 2] = C1.z + z * r; this.n[o] = x * ct - T1.x * st; this.n[o + 1] = y * ct - T1.y * st; this.n[o + 2] = z * ct - T1.z * st; o += 3; } }
    this.g.attributes.position.needsUpdate = this.g.attributes.normal.needsUpdate = true;
  }
}
const [A1, A2, C1, C2, C3, T1, U1, U2] = Array.from({ length: 8 }, () => new V());

export class Avatar {
  static async load(scene, look) { Avatar.shape ||= bytes('rider.bin').then(unpack); return new Avatar(scene, await Avatar.shape, look); }
  // look: colours for another rider. Without it this is you, and your own head stays out of your own eyes
  constructor(scene, g, look) {
    this.light = light = { uSun: { value: 1 }, uAmb: { value: 1 }, uOwn: look ? { value: 0 } : SELF.uOwn }; hue = { ...YOU, ...look }; const cast = !look?.plain;
    this.group = new THREE.Group(); scene.add(this.group); this.own = 0;      // own = 1 while you look out of its eyes
    const skin = (part, flip) => lit(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.72 }), 1, part, flip), fur = skin(''), gloss = lit(new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.3, clearcoat: 0.7, clearcoatRoughness: 0.18 }), 0, 'helmet'), mk = (geo, mat) => { const o = new THREE.Mesh(geo, mat); o.castShadow = o.receiveShadow = true; this.group.add(o); return o; };
    this.board = makeBoard(); this.group.add(this.board); this.head = mk(g.head, skin('head')); this.helmet = new THREE.Mesh(g.helmet, gloss); this.helmet.castShadow = this.helmet.receiveShadow = true; this.head.add(this.helmet); this.torso = mk(g.body, skin('body'));
    const eye = []; for (const s of [-1, 1]) eye.push(ball(0.0235, '#ffffff', s * 0.041, 0.006, -0.079, 1, 1.12, 0.92, 22), ball(0.0128, '#5a2f16', s * 0.0385, 0.005, -0.0935, 1, 1.1, 0.62, 18), ball(0.0078, '#0b0b10', s * 0.0382, 0.005, -0.0975, 1, 1.1, 0.6, 14), ball(0.0028, '#ffffff', s * 0.0382 + 0.004, 0.011, -0.1015, 1, 1, 0.6, 8)); this.eyes = new THREE.Mesh(merge(eye), lit(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.08 }))); this.head.add(this.eyes);
    const L = mirror(g.hand); this.arms = [-1, 1].map(side => { const arm = new Arm(fur, new THREE.Color(hue.fur)), hand = mk(side < 0 ? L : g.hand, skin('hand', side < 0 ? -1 : 1)); hand.morphTargetInfluences = [0]; this.group.add(arm.mesh); return { side, arm, hand, q: new THREE.Quaternion(), curl: 0, elbow: new V(), fresh: true }; });
    if (!look) for (const o of [this.head, this.helmet, this.eyes, this.torso]) o.layers.set(HIDDEN_FROM_SELF); if (!cast) this.group.traverse(o => { o.castShadow = o.receiveShadow = false; });
    this.right = new V(1, 0, 0); this.swing = new V(); this.swingV = new V(); this.lastVel = new V(); this.blink = 2; this.flipP = new V();
  }
  static seeAll(cam) { cam.layers.enable(HIDDEN_FROM_SELF); }
  static seeSelf(cam) { cam.layers.disable(HIDDEN_FROM_SELF); }
  update(s, dt, probe) {
    if (probe) { const k = Math.min(1, dt * 10), sky = probe.sky ** 2.2 * 12, light = this.light; light.uSun.value += (probe.sun - light.uSun.value) * k; light.uAmb.value += (clamp(sky / 2.4, 0.42, 1.25) - light.uAmb.value) * k; }
    const up = b0.copy(s.up).lerp(UP, 0.35).normalize(); this.board.position.copy(s.boardP); this.board.quaternion.copy(s.boardQ); const lean = s.off ? 0 : s.deckLean || 0; this.board.deck.rotation.z = lean; this.board.deck.position.set(Math.sin(lean) * 0.05, 0.05 - Math.cos(lean) * 0.05, 0);      // the deck leans over trucks that stay flat
    // ---- head
    const H = this.head; H.quaternion.copy(s.headQ); H.position.copy(s.headW).add(d1.set(0, -0.006, 0.09).applyQuaternion(s.headQ)); this.blink -= dt; const lid = this.blink < 0.11 ? 0.12 : 1; if (this.blink < 0) this.blink = 1.6 + (Math.abs(Math.sin(s.pos.x * 7 + s.pos.z * 3)) * 3); this.eyes.scale.y = lid; this.eyes.position.y = lid < 1 ? 0.006 : 0;
    // ---- body: hangs from the neck, turns to follow the hands, swings a little when you speed up or stop
    const [l, r] = s.hands, look = d2.set(1, 0, 0).applyQuaternion(s.headQ); look.addScaledVector(up, -look.dot(up)).normalize(); const line = d3.subVectors(r.show, l.show); line.addScaledVector(up, -line.dot(up)); const far = clamp((line.length() - 0.12) / 0.2, 0, 1); if (far > 0) line.normalize();
    d4.copy(look).multiplyScalar(0.62).addScaledVector(line, far * 0.78); if (d4.lengthSq() < 0.02) d4.copy(look); d4.normalize(); if (this.right.dot(d4) < -0.6) this.right.copy(d4); this.right.lerp(d4, 1 - Math.exp(-dt * 11)); this.right.addScaledVector(up, -this.right.dot(up)).normalize();
    d1.subVectors(s.vel, this.lastVel).divideScalar(Math.max(dt, 0.004)); this.lastVel.copy(s.vel); if (d1.length() > 14) d1.setLength(14); d1.multiplyScalar(-0.011); d1.y *= 0.3; this.swingV.addScaledVector(d1.sub(this.swing), 170 * dt).multiplyScalar(Math.exp(-dt * 13)); this.swing.addScaledVector(this.swingV, dt); if (this.swing.length() > 0.16) this.swing.setLength(0.16);
    const R = this.right, F = b1.crossVectors(up, R).normalize(), neck = j1.copy(H.position).addScaledVector(up, -0.112).addScaledVector(d1.set(0, -0.03, 0.02).applyQuaternion(s.headQ), 1);
    const mid = d2.copy(l.show).add(r.show).multiplyScalar(0.5).sub(neck); mid.addScaledVector(up, -mid.dot(up)); if (mid.length() > 0.2) mid.setLength(0.2);
    const hip = j2.copy(neck).addScaledVector(up, -0.36).addScaledVector(mid, 0.3).addScaledVector(F, -0.075).add(this.swing), spine = d1.subVectors(neck, hip).normalize(); b2.crossVectors(R, spine).normalize(); b3.crossVectors(spine, b2).normalize(); M.makeBasis(b3, spine, b2); this.torso.quaternion.setFromRotationMatrix(M); this.torso.position.copy(neck);
    // ---- arms
    s.hands.forEach((h, i) => {
      const a = this.arms[i], side = a.side, sh = j3.set(side * 0.178, -0.066, 0.012).applyQuaternion(this.torso.quaternion).add(neck); if (this.own) sh.addScaledVector(up, -0.13).addScaledVector(F, -0.12).addScaledVector(R, side * 0.03);      // seen from your own eyes the arms come in from below
      Q.copy(h.quat).multiply(Q2.setFromAxisAngle(ZZ, -side * Math.PI / 2)); const f = d2.set(0, 0, -1).applyQuaternion(Q), u = d3.set(0, 1, 0).applyQuaternion(Q); if (h.flat > 0) { u.lerp(h.up, h.flat).normalize(); } // a wrist only bends so far: the fingers follow the forearm, and the controller has its say within that
      const arm = d1.copy(h.show).sub(a.elbow.lengthSq() ? a.elbow : sh); if (arm.lengthSq() < 1e-4) arm.copy(F); arm.normalize(); const firm = h.flat || 0;
      if (firm > 0) { const g = d5.copy(arm).addScaledVector(u, -arm.dot(u)); g.addScaledVector(F, 0.5); g.addScaledVector(u, -g.dot(u)); if (g.lengthSq() < 0.01) g.copy(F); g.normalize(); f.addScaledVector(u, -f.dot(u)); const sure = f.length(); if (sure > 0.05) f.divideScalar(sure); else f.copy(g); if (f.dot(g) < 0) f.addScaledVector(g, -f.dot(g) * 1.6); f.lerp(g, clamp(1 - sure * sure, 0.35, 1) * firm).normalize(); }
      { const c = f.dot(arm), most = firm > 0.5 ? -0.2 : 0.42; if (c < most) { f.addScaledVector(arm, -c).normalize(); f.multiplyScalar(Math.sqrt(1 - most * most)).addScaledVector(arm, most); } }
      f.addScaledVector(u, -f.dot(u)); if (f.lengthSq() < 0.02) f.copy(arm).addScaledVector(u, -arm.dot(u)); if (f.lengthSq() < 0.02) f.copy(F); f.normalize(); d4.crossVectors(f, u).normalize(); M.makeBasis(d4, u, d5.copy(f).negate()); Q.setFromRotationMatrix(M); if (a.fresh) { a.q.copy(Q); a.fresh = false; } a.q.slerp(Q, 1 - Math.exp(-dt * 26));
      const drop = (1 - smooth(h.mix)) * (h.push ? 0.035 : h.touch ? 0.066 : 0.03), H2 = a.hand; H2.quaternion.copy(a.q); H2.position.copy(h.show).addScaledVector(d5.set(0, 1, 0).applyQuaternion(a.q), -drop);
      a.curl += ((h.holding ? 0.7 : h.flat > 0.5 ? h.grip ? 0.22 : 0 : h.armed ? 0.78 : h.grip || h.trigger ? 0.9 : 0.2) - a.curl) * (1 - Math.exp(-dt * 18)); H2.morphTargetInfluences[0] = a.curl;
      const w = j4.set(0, 0.049, 0.094).applyQuaternion(a.q).add(H2.position); d1.subVectors(w, sh); const D = d1.length() || 1e-4, k = Math.max(1, D / 0.6 * 1.015), l1 = 0.3 * k, x = D / 2, hgt = Math.sqrt(Math.max(0.0004, l1 * l1 - x * x)); d1.divideScalar(D);
      const pole = d3.copy(R).multiplyScalar(side * (this.own ? 0.75 : 1)).addScaledVector(F, this.own ? -0.75 : -0.42).addScaledVector(up, this.own ? -0.7 : 0.12); pole.addScaledVector(d1, -pole.dot(d1)).normalize(); const e = j5.copy(sh).addScaledVector(d1, x).addScaledVector(pole, hgt); if (a.elbow.lengthSq() === 0 || a.elbow.distanceTo(e) > 0.6) a.off = null; d5.subVectors(e, sh); a.off = a.off ? a.off.lerp(d5, 1 - Math.exp(-dt * 30)) : d5.clone(); e.copy(sh).add(a.off); a.elbow.copy(e); a.arm.bend(sh, e, w, F);
    });
    // ---- back and front flips turn all of you
    const G = this.group; G.position.set(0, 0, 0); G.quaternion.identity(); if (s.whirl(Q, d2)) { G.quaternion.copy(Q); G.position.copy(d2).sub(d3.copy(d2).applyQuaternion(Q)); }
  }
}
const UP = new V(0, 1, 0), ZZ = new V(0, 0, 1), Q = new THREE.Quaternion(), Q2 = new THREE.Quaternion(), M = new THREE.Matrix4();
const [d1, d2, d3, d4, d5, b0, b1, b2, b3, j1, j2, j3, j4, j5] = Array.from({ length: 14 }, () => new V());

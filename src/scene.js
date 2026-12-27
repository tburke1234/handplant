// Everything you see that isn't the rider: a drained 1960s swimming pool in the
// late sun, turned skatepark. Shapes come from park.js so looks match collisions.
import * as THREE from '../vendor/three.module.min.js';
import { AREA, SOLIDS, RAILS, POOL, poolD, toWorld } from './park.js';

export const INK = { pool: '#2ba7a6', poolDeep: '#137f86', cream: '#f3e6d0', deck: '#e6d6bd', coral: '#f2603f', mustard: '#f3b02f', teal: '#0f4a52', palm: '#3f7d4e', white: '#fff8ec' };
const V = THREE.Vector3;
let seed = 11; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;

const canvas = (w, h, draw) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; };
const repeat = (t, x, y) => { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(x, y); return t; };

function concrete(base, joint) {
  return repeat(canvas(512, 512, (g, w, h) => {
    g.fillStyle = base; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 5200; i++) { const a = rnd() * 0.07; g.fillStyle = rnd() < 0.5 ? `rgba(90,60,30,${a})` : `rgba(255,255,255,${a})`; const s = 1 + rnd() * 3; g.fillRect(rnd() * w, rnd() * h, s, s); }
    for (let i = 0; i < 9; i++) { const x = rnd() * w, y = rnd() * h, r = 40 + rnd() * 90, q = g.createRadialGradient(x, y, 0, x, y, r); q.addColorStop(0, 'rgba(120,84,48,.07)'); q.addColorStop(1, 'rgba(120,84,48,0)'); g.fillStyle = q; g.fillRect(0, 0, w, h); }
    if (joint) { g.strokeStyle = 'rgba(110,80,50,.34)'; g.lineWidth = 3; g.strokeRect(0, 0, w, h); g.strokeStyle = 'rgba(255,255,255,.35)'; g.lineWidth = 2; g.strokeRect(4, 4, w - 8, h - 8); }
    g.strokeStyle = 'rgba(60,45,35,.10)'; for (let i = 0; i < 7; i++) { g.lineWidth = 2 + rnd() * 5; g.beginPath(); const x = rnd() * w, y = rnd() * h; g.moveTo(x, y); g.bezierCurveTo(x + rnd() * 200 - 100, y + rnd() * 200 - 100, x + rnd() * 300 - 150, y + rnd() * 300 - 150, x + rnd() * 420 - 210, y + rnd() * 420 - 210); g.stroke(); }
  }), 1, 1);
}
function tiles(a, b, grout, n = 8) {
  return repeat(canvas(512, 512, (g, w) => { g.fillStyle = grout; g.fillRect(0, 0, w, w); const s = w / n; for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { g.fillStyle = rnd() < 0.24 ? b : a; g.globalAlpha = 0.86 + rnd() * 0.14; g.fillRect(x * s + 2, y * s + 2, s - 4, s - 4); g.globalAlpha = 1; } }), 1, 1);
}
const lam = o => new THREE.MeshLambertMaterial(o);

// flat-world UVs, one repeat every `m` metres, projected along the steepest axis
function worldUV(geo, m) {
  geo = geo.index ? geo.toNonIndexed() : geo; const p = geo.attributes.position, uv = new Float32Array(p.count * 2), a = new V(), b = new V(), c = new V(), n = new V();
  for (let i = 0; i < p.count; i += 3) {
    a.fromBufferAttribute(p, i); b.fromBufferAttribute(p, i + 1); c.fromBufferAttribute(p, i + 2); n.crossVectors(b.clone().sub(a), c.clone().sub(a));
    const ax = Math.abs(n.x), ay = Math.abs(n.y), az = Math.abs(n.z);
    [a, b, c].forEach((q, k) => { const [u, v] = ay >= ax * 0.6 && ay >= az * 0.6 ? [q.x, q.z] : ax > az ? [q.z, q.y] : [q.x, q.y]; uv[(i + k) * 2] = u / m; uv[(i + k) * 2 + 1] = v / m; });
  }
  geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); return geo;
}
export function merge(list) {
  const out = new THREE.BufferGeometry(), names = ['position', 'normal', 'uv', 'color'].filter(k => list.every(g => g.attributes[k]));
  list = list.map(g => g.index ? g.toNonIndexed() : g);
  for (const k of names) { const size = list[0].attributes[k].itemSize, arr = new Float32Array(list.reduce((n, g) => n + g.attributes[k].array.length, 0)); let o = 0; for (const g of list) { arr.set(g.attributes[k].array, o); o += g.attributes[k].array.length; } out.setAttribute(k, new THREE.BufferAttribute(arr, size)); }
  return out;
}
export function tint(geo, color) { geo = geo.index ? geo.toNonIndexed() : geo; const c = new THREE.Color(color), n = geo.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) c.toArray(a, i * 3); geo.setAttribute('color', new THREE.BufferAttribute(a, 3)); return geo; }
export const box = (w, h, d, x = 0, y = 0, z = 0, color) => { const g = new THREE.BoxGeometry(w, h, d).translate(x, y, z); return color ? tint(g, color) : g; };
export const rod = (a, b, r, color, seg = 10) => { const d = new V().subVectors(b, a), g = new THREE.CylinderGeometry(r, r, d.length(), seg); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new V(0, 1, 0), d.normalize())); g.translate((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2); return color ? tint(g, color) : g; };

function rampGeometry(s) {
  const prof = []; // side profile, toe to back
  if (s.type === 'quarter') { const n = 22, top = Math.acos((s.r - s.h) / s.r); for (let i = 0; i <= n; i++) { const a = top * i / n; prof.push([s.r * Math.sin(a), s.r - s.r * Math.cos(a)]); } prof.push([s.l, s.h]); }
  else prof.push([0, 0], [s.l, s.h]);
  const pos = [], quad = (a, b, c, d) => pos.push(...a, ...b, ...c, ...a, ...c, ...d), w = s.w / 2;
  const at = (x, [z, y]) => toWorld(s, x, y, z).toArray();
  for (let i = 1; i < prof.length; i++) quad(at(w, prof[i - 1]), at(-w, prof[i - 1]), at(-w, prof[i]), at(w, prof[i]));
  const surf = pos.length / 3;
  for (const x of [-w, w]) for (let i = 1; i < prof.length; i++) { const a = at(x, prof[i - 1]), b = at(x, prof[i]), c = at(x, [prof[i][0], 0]), d = at(x, [prof[i - 1][0], 0]); x < 0 ? quad(a, d, c, b) : quad(a, b, c, d); }
  quad(at(-w, [s.l, 0]), at(w, [s.l, 0]), at(w, [s.l, s.h]), at(-w, [s.l, s.h]));
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.computeVertexNormals();
  if (s.type === 'quarter') { // smooth the curve
    const nrm = g.attributes.normal, p = g.attributes.position; for (let i = 0; i < 22 * 6; i++) { const lz = (p.getX(i) - s.x) * s.s + (p.getZ(i) - s.z) * s.c, v = toWorld(s, 0, s.r - p.getY(i), -lz).sub(new V(s.x, 0, s.z)).normalize(); nrm.setXYZ(i, v.x, v.y, v.z); }
  }
  return { g, surf };
}

function poolMesh() {
  // cast rays from the middle of the pool out to its shell; row 0 is exactly the rim
  const [cx, cz] = POOL.center, nA = 144, rows = [0, 1.2, 2.6, 4.2, 6, 8, 10.5, 13, 16, 19, 22, 25.5, 29, 33, 38, 44, 51, 60, 70, 80, 90].map(d => d * Math.PI / 180);
  const P = [], C = [], idx = [], n = new V(), light = new THREE.Color('#8ed6cf'), mid = new THREE.Color(INK.pool), deep = new THREE.Color(INK.poolDeep), c = new THREE.Color();
  for (const a of rows) for (let i = 0; i < nA; i++) {
    const t = i / nA * Math.PI * 2, dx = Math.cos(t) * Math.cos(a), dy = -Math.sin(a), dz = Math.sin(t) * Math.cos(a); let lo = 0, hi = 14;
    for (let k = 0; k < 36; k++) { const m = (lo + hi) / 2; poolD(cx + dx * m, dy * m, cz + dz * m) < 0 ? lo = m : hi = m; }
    P.push(cx + dx * lo, dy * lo, cz + dz * lo);
    const q = Math.min(1, -dy * lo / 2.4); c.copy(light).lerp(mid, Math.min(1, q * 2)).lerp(deep, Math.max(0, q * 1.5 - 0.62)); C.push(c.r, c.g, c.b);
  }
  for (let r = 0; r < rows.length - 1; r++) for (let i = 0; i < nA; i++) { const a = r * nA + i, b = r * nA + (i + 1) % nA, d = a + nA, e = b + nA; idx.push(a, d, b, b, d, e); }
  let g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.setIndex(idx); g.computeVertexNormals();
  g.index.array.length; const nn = g.attributes.normal; for (let i = 0; i < nn.count; i++) n.fromBufferAttribute(nn, i);
  g = g.toNonIndexed(); const nrm = g.attributes.normal.clone(); g = worldUV(g, 1.6); g.setAttribute('normal', nrm); return g;
}

function sky() {
  const m = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false, uniforms: { sun: { value: SUN.clone().normalize() } },
    vertexShader: 'varying vec3 d;void main(){d=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `varying vec3 d;uniform vec3 sun;
      float h(vec2 p){return fract(sin(dot(p,vec2(41.3,289.1)))*43758.5);} float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
      void main(){vec3 v=normalize(d);float y=max(v.y,0.);vec3 c=mix(vec3(1.,.80,.58),vec3(.98,.68,.50),smoothstep(0.,.08,y));c=mix(c,vec3(.55,.76,.80),smoothstep(.05,.36,y));c=mix(c,vec3(.16,.47,.62),smoothstep(.3,1.,y));
      float s=max(dot(v,sun),0.);c+=vec3(1.,.62,.3)*(pow(s,10.)*.35+pow(s,90.)*.5);c=mix(c,vec3(1.,.97,.86),smoothstep(.9975,.9985,s));
      vec2 q=v.xz/(v.y+.18)*1.5;float f=n(q*vec2(1.,2.6))*.6+n(q*vec2(2.3,6.))*.3+n(q*9.)*.1;c=mix(c,mix(vec3(1.,.86,.72),vec3(1.,.95,.88),y),smoothstep(.56,.8,f)*smoothstep(.04,.2,y)*.75);
      gl_FragColor=vec4(c,1.);
      #include <colorspace_fragment>
      }` });
  return new THREE.Mesh(new THREE.SphereGeometry(180, 32, 20), m);
}
export const SUN = new V(-26, 21, 17);

function palm(h, lean) {
  const parts = [], bend = t => new V(lean * t * t * 1.6, h * t, 0), n = 9;
  for (let i = 0; i < n; i++) { const a = bend(i / n), b = bend((i + 1) / n), g = rod(a, b.clone().add(b.clone().sub(a).multiplyScalar(0.06)), 0.17 - i * 0.008, i % 2 ? '#a8784e' : '#96683f', 7); parts.push(g); }
  const top = bend(1);
  for (let i = 0; i < 13; i++) {
    const a = i / 13 * Math.PI * 2 + rnd() * 0.3, up = 0.25 + rnd() * 0.75, L = 2.5 + rnd() * 0.9, pos = [], m = 7;
    const pt = (t, s) => { const w = Math.sin(Math.PI * Math.min(1, t * 0.93 + 0.07)) * 0.42 * s, x = L * t * (1 - 0.16 * t), y = up * 1.7 * t - 2.7 * t * t; return new V(top.x + Math.cos(a) * x - Math.sin(a) * w, top.y + y - Math.abs(w) * 0.42, top.z + Math.sin(a) * x + Math.cos(a) * w); };
    for (let k = 0; k < m; k++) for (const s of [-1, 1]) { const p = [pt(k / m, 0), pt((k + 1) / m, 0), pt((k + 0.62) / m, s), pt((k + 1) / m, 0), pt((k + 1.4) / m, s * 0.86), pt((k + 0.62) / m, s)]; for (const q of p) pos.push(q.x, q.y, q.z); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.computeVertexNormals(); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(pos.length / 3 * 2), 2)); const nn = g.attributes.normal; for (let k = 0; k < nn.count; k++) if (nn.getY(k) < 0) nn.setXYZ(k, -nn.getX(k), -nn.getY(k), -nn.getZ(k));
    parts.push(tint(g, ['#4d8a4c', '#3c7a50', '#6a9a4b'][i % 3]));
  }
  return merge(parts);
}

export function duckGeometry() {
  const y = '#ffc52e', parts = [];
  const ball = (r, sx, sy, sz, x, yy, z, c) => parts.push(tint(new THREE.SphereGeometry(r, 16, 12).scale(sx, sy, sz).translate(x, yy, z), c));
  ball(0.15, 1, 0.78, 1.2, 0, 0, 0, y); ball(0.1, 1, 1, 1, 0, 0.16, -0.1, y); parts.push(tint(new THREE.ConeGeometry(0.06, 0.13, 8).rotateX(1.95).translate(0, 0.07, 0.19), y));
  parts.push(tint(new THREE.SphereGeometry(0.045, 10, 8).scale(1.2, 0.5, 1.3).translate(0, 0.145, -0.21), '#ef5b2f'));
  for (const s of [-1, 1]) { ball(0.017, 1, 1.2, 0.8, s * 0.045, 0.19, -0.185, '#1d2a2c'); parts.push(tint(new THREE.SphereGeometry(0.07, 10, 8).scale(0.4, 0.7, 1.2).translate(s * 0.14, 0.02, 0.03), '#ffb516')); }
  return merge(parts);
}

export function buildScene(scene, { shadows = 2048 } = {}) {
  const world = new THREE.Group(); scene.add(world);
  scene.fog = new THREE.Fog('#f6c7a0', 45, 190); scene.background = new THREE.Color('#f6c7a0'); world.add(sky());
  scene.add(new THREE.HemisphereLight('#cfe9ee', '#d9a56f', 1.55));
  const sun = new THREE.DirectionalLight('#ffd3a0', 3.1); sun.position.copy(SUN); sun.castShadow = true;
  Object.assign(sun.shadow.camera, { left: -27, right: 27, top: 20, bottom: -20, near: 1, far: 85 }); sun.shadow.mapSize.set(shadows, shadows); sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.035; scene.add(sun);

  const add = (geo, mat, cast = true, get = true) => { const m = new THREE.Mesh(geo, mat); m.castShadow = cast; m.receiveShadow = get; m.matrixAutoUpdate = false; world.add(m); return m; };
  const paint = lam({ vertexColors: true }), deckTex = concrete('#eaddc6', true), rampTex = concrete('#ece3d4', false);

  // deck with the pool cut out
  const rimPts = RAILS.find(r => r.loop).pts, shape = new THREE.Shape([[-AREA.x, -AREA.z], [AREA.x, -AREA.z], [AREA.x, AREA.z], [-AREA.x, AREA.z]].map(p => new THREE.Vector2(...p)));
  shape.holes.push(new THREE.Path(rimPts.slice(0, -1).map(p => new THREE.Vector2(p.x, p.z))));
  let ground = new THREE.ShapeGeometry(shape); { const p = ground.attributes.position; for (let i = 0; i < p.count; i++) p.setXYZ(i, p.getX(i), 0, p.getY(i)); const ix = ground.index.array; for (let i = 0; i < ix.length; i += 3) [ix[i], ix[i + 1]] = [ix[i + 1], ix[i]]; }
  ground = worldUV(ground, 2.5); ground.computeVertexNormals(); add(ground, lam({ map: deckTex }), false);

  // pool shell, racing lanes, tile band, coping
  add(poolMesh(), lam({ vertexColors: true, map: tiles('#ffffff', '#e4f4f1', '#cfe5e2', 8), side: THREE.DoubleSide }), true);
  const strip = (from, to, wide, at) => { const pos = []; for (let i = 0; i < 40; i++) for (const [a, b] of [[0, 0], [1, 0], [0, 1], [1, 0], [1, 1], [0, 1]]) { const x = from + (to - from) * (i + a) / 40, z = at + (b - 0.5) * wide; let lo = -3, hi = 0; for (let k = 0; k < 26; k++) { const m = (lo + hi) / 2; poolD(x, m, z) < 0 ? hi = m : lo = m; } pos.push(x, hi + 0.012, z); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.computeVertexNormals(); const n = g.attributes.normal; for (let i = 0; i < n.count; i++) if (n.getY(i) < 0) n.setXYZ(i, -n.getX(i), -n.getY(i), -n.getZ(i)); return tint(g, INK.teal); };
  add(merge([strip(-10.6, 2.6, 0.24, -4.3), strip(-10.6, 2.6, 0.24, -1.4)]), lam({ vertexColors: true, side: THREE.DoubleSide }), false);
  { const pos = [], uv = [], drop = 0.3, n = rimPts.length - 1; let u = 0; for (let i = 0; i < n; i++) { const a = rimPts[i], b = rimPts[i + 1], L = a.distanceTo(b), k = 0.014, cx = POOL.center[0], cz = POOL.center[1]; const pull = p => { const d = new V(cx - p.x, 0, cz - p.z).normalize(); return [p.x + d.x * k, p.z + d.z * k]; }; const [ax, az] = pull(a), [bx, bz] = pull(b); const low = (x, z, p) => { let lo = 0, hi = 0.4; const d = new V(cx - p.x, 0, cz - p.z).normalize(); for (let q = 0; q < 14; q++) { const m = (lo + hi) / 2; poolD(p.x + d.x * m, -drop, p.z + d.z * m) < 0 ? hi = m : lo = m; } return [p.x + d.x * (hi + k), p.z + d.z * (hi + k)]; }; const [cx2, cz2] = low(ax, az, a), [dx, dz] = low(bx, bz, b); pos.push(ax, 0, az, cx2, -drop, cz2, bx, 0, bz, bx, 0, bz, cx2, -drop, cz2, dx, -drop, dz); const u0 = u / 0.6, u1 = (u + L) / 0.6; uv.push(u0, 1, u0, 0.5, u1, 1, u1, 1, u0, 0.5, u1, 0.5); u += L; }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.computeVertexNormals(); add(g, lam({ map: tiles('#f7fbf6', '#1c6e78', '#cddcd6', 4), side: THREE.DoubleSide }), false); }
  const curve = pts => { const c = new THREE.CurvePath(); for (let i = 1; i < pts.length; i++) c.add(new THREE.LineCurve3(pts[i - 1], pts[i])); return c; };
  add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(rimPts.slice(0, -1), true), 220, 0.075, 8, true).translate(0, -0.012, 0), lam({ color: INK.white }));

  // ramps
  const surf = [], sides = [], hot = [];
  for (const s of SOLIDS) if (s.type !== 'box') {
    const { g, surf: n } = rampGeometry(s), cut = (a, b) => { const o = new THREE.BufferGeometry(); for (const k of ['position', 'normal']) o.setAttribute(k, new THREE.BufferAttribute(g.attributes[k].array.slice(a * 3, b * 3), 3)); return o; };
    const top = worldUV(cut(0, n), 2.4); (s.id === 'pool kicker' ? hot : surf).push(top); sides.push(tint(worldUV(cut(n, g.attributes.position.count), 2.4), s.type === 'quarter' ? INK.pool : INK.coral));
    if (s.type === 'quarter') { // painted stripes along the top of each transition
      for (const [y, w, c] of [[s.h * 0.8, 0.13, INK.coral], [s.h * 0.66, 0.1, INK.mustard], [s.h * 0.54, 0.07, INK.pool]]) { const pos = []; const ang = h => Math.acos((s.r - h) / s.r); for (let i = 0; i < 4; i++) { const a0 = ang(y - w / 2) + (ang(y + w / 2) - ang(y - w / 2)) * i / 4, a1 = ang(y - w / 2) + (ang(y + w / 2) - ang(y - w / 2)) * (i + 1) / 4, q = (x, a) => toWorld(s, x, s.r - (s.r - 0.008) * Math.cos(a), (s.r - 0.008) * Math.sin(a)).toArray(); const W = s.w / 2; pos.push(...q(W, a0), ...q(-W, a0), ...q(-W, a1), ...q(W, a0), ...q(-W, a1), ...q(W, a1)); } const o = new THREE.BufferGeometry(); o.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); o.computeVertexNormals(); o.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(pos.length / 3 * 2), 2)); sides.push(tint(o, c)); }
    }
  }
  add(merge(surf), lam({ map: rampTex })); add(merge(hot), lam({ map: rampTex, color: INK.mustard })); add(merge(sides), paint);

  // boxes: ledge, terrace, stairs, chair, springboard
  const conc = [], props = [];
  for (const s of SOLIDS) if (s.type === 'box') { const g = box(s.hx * 2, s.hy * 2, s.hz * 2, s.x, s.y, s.z); if (/ledge|terrace|stair|funbox/.test(s.id)) conc.push(worldUV(g, 2.4)); else props.push(tint(g, /seat|back/.test(s.id) ? INK.white : s.id === 'springboard' ? '#8fd3cf' : '#fdf3e2')); }
  add(merge(conc), lam({ map: rampTex }));
  for (let i = 0; i < 6; i++) props.push(rod(new V(3.06, 0.3 + i * 0.28, 3.04), new V(3.74, 0.3 + i * 0.28, 3.04), 0.025, INK.coral, 6));
  for (let i = 0; i < 7; i++) props.push(rod(new V(-13.2, 0.3 + i * 0.27, -3.34), new V(-13.2, 0.3 + i * 0.27, -2.66), 0.025, INK.coral, 6));
  props.push(box(1.42, 0.12, 0.02, 11, 0.26, 7.51, INK.coral), box(1.42, 0.12, 0.02, 11, 0.26, 2.49, INK.coral));
  for (const x of [10.29, 11.71]) props.push(box(0.02, 0.12, 5.02, x, 0.26, 5, INK.coral), box(0.05, 0.05, 5, x + (x < 11 ? 0.03 : -0.03), 0.39, 5, INK.teal));
  props.push(box(1.0, 0.03, 1.0, 3.4, 3.55, 3.5, INK.coral)); props.push(rod(new V(3.4, 2.6, 3.82), new V(3.4, 3.55, 3.82), 0.03, INK.white, 6));

  // rails and copings
  const steel = new THREE.MeshStandardMaterial({ color: '#f7d9b8', metalness: 0.75, roughness: 0.32, emissive: '#5a3a22', emissiveIntensity: 0.35 }), metal = [];
  for (const r of RAILS) if (!r.loop) {
    if (r.kind !== 'edge') for (let i = 1; i < r.pts.length; i++) metal.push(rod(r.pts[i - 1], r.pts[i], r.kind === 'tube' ? 0.035 : 0.04, null, 10), new THREE.SphereGeometry(r.kind === 'tube' ? 0.035 : 0.04, 10, 8).translate(...r.pts[i].toArray()), new THREE.SphereGeometry(r.kind === 'tube' ? 0.035 : 0.04, 10, 8).translate(...r.pts[i - 1].toArray()));
    if (r.name === 'flat rail') for (const z of [6.4, 4.25, 2.1]) metal.push(rod(new V(8, 0, z), new V(8, 0.42, z), 0.028));
    if (r.name === 'funbox rail') for (const z of [9.2, 7.1]) metal.push(rod(new V(16, 0.8, z), new V(16, 1.14, z), 0.028));
    if (r.name === 'handrail') metal.push(rod(new V(14.3, 1.05, -8.5), new V(14.3, 1.5, -8.5), 0.028), rod(new V(12.1, 0, -8.5), new V(12.1, 0.55, -8.5), 0.028));
  }
  add(merge(metal), steel);

  // perimeter: breeze-block wall
  const blockTex = repeat(canvas(256, 256, (g, w) => { g.fillStyle = '#f3e4cc'; g.fillRect(0, 0, w, w); g.fillStyle = '#c99b74'; for (const [x, y] of [[0, 0], [w, 0], [0, w], [w, w]]) { g.beginPath(); g.arc(x, y, w * 0.4, 0, 7); g.fill(); } g.fillStyle = '#b98a64'; g.beginPath(); g.moveTo(w / 2, w * 0.3); g.quadraticCurveTo(w / 2, w / 2, w * 0.7, w / 2); g.quadraticCurveTo(w / 2, w / 2, w / 2, w * 0.7); g.quadraticCurveTo(w / 2, w / 2, w * 0.3, w / 2); g.quadraticCurveTo(w / 2, w / 2, w / 2, w * 0.3); g.fill(); g.strokeStyle = 'rgba(140,100,70,.35)'; g.lineWidth = 5; g.strokeRect(0, 0, w, w); }), 1, 1);
  const H = AREA.wall, walls = [box(AREA.x * 2 + 0.6, H, 0.3, 0, H / 2, -AREA.z - 0.15), box(AREA.x * 2 + 0.6, H, 0.3, 0, H / 2, AREA.z + 0.15), box(0.3, H, AREA.z * 2, -AREA.x - 0.15, H / 2, 0), box(0.3, H, AREA.z * 2, AREA.x + 0.15, H / 2, 0)].map(g => worldUV(g, 0.625));
  add(merge(walls), lam({ map: blockTex }));
  props.push(box(AREA.x * 2 + 0.7, 0.08, 0.42, 0, H + 0.04, -AREA.z - 0.15, INK.white), box(AREA.x * 2 + 0.7, 0.08, 0.42, 0, H + 0.04, AREA.z + 0.15, INK.white), box(0.42, 0.08, AREA.z * 2 + 0.2, -AREA.x - 0.15, H + 0.04, 0, INK.white), box(0.42, 0.08, AREA.z * 2 + 0.2, AREA.x + 0.15, H + 0.04, 0, INK.white));

  // changing rooms: folded roof, doors, scoreboard
  const bx = 6, bz = -18.4; props.push(box(24, 4.4, 4.6, bx, 2.2, bz, '#f6ead6'), box(24.1, 0.55, 4.7, bx, 0.28, bz, INK.pool));
  for (let i = 0; i < 8; i++) { const x = bx - 12 + 1.5 + i * 3, r = new THREE.BufferGeometry(), a = [x - 1.6, 4.4], b = [x, 5.35], c = [x + 1.6, 4.4], z0 = bz - 2.9, z1 = bz + 3.5, th = 0.16, pos = []; const q = (p, z, d = 0) => [p[0], p[1] + d, z]; const quad = (A, B, C, D) => pos.push(...A, ...B, ...C, ...A, ...C, ...D); quad(q(a, z1, th), q(b, z1, th), q(b, z0, th), q(a, z0, th)); quad(q(b, z1, th), q(c, z1, th), q(c, z0, th), q(b, z0, th)); quad(q(a, z1), q(b, z1), q(b, z1, th), q(a, z1, th)); quad(q(b, z1), q(c, z1), q(c, z1, th), q(b, z1, th)); quad(q(b, z1), q(a, z1), q(a, z0), q(b, z0)); quad(q(c, z1), q(b, z1), q(b, z0), q(c, z0)); r.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); r.computeVertexNormals(); r.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(pos.length / 3 * 2), 2)); props.push(tint(r, i % 2 ? INK.white : INK.coral)); }
  for (let i = 0; i < 3; i++) props.push(box(1.05, 2.3, 0.08, -3.6 + i * 1.5, 1.5, bz + 2.33, [INK.coral, INK.mustard, INK.pool][i]), tint(new THREE.CylinderGeometry(0.2, 0.2, 0.09, 20).rotateX(Math.PI / 2).translate(-3.6 + i * 1.5, 2.1, bz + 2.34), INK.white));

  // loungers, umbrellas and ring buoys outside the wall; lane-rope bunting over the park
  const umb = (x, z, c) => { props.push(rod(new V(x, 0, z), new V(x, 2.5, z), 0.04, INK.white, 6)); for (let i = 0; i < 8; i++) { const g = new THREE.ConeGeometry(1.7, 0.6, 3, 1, true, i * Math.PI / 4, Math.PI / 4).translate(x, 2.45, z); props.push(tint(g, i % 2 ? INK.white : c)); } };
  umb(-23.4, -7, INK.coral); umb(-23.2, 1, INK.mustard); umb(-23.5, 9, INK.pool); umb(23.2, -4, INK.mustard); umb(23.3, 5, INK.coral); umb(23.2, 12, INK.pool); umb(2, 18, INK.coral); umb(9, 18.2, INK.pool);
  const rope = (a, b, sag) => { const n = 34, at = t => new V().lerpVectors(a, b, t).add(new V(0, -sag * 4 * t * (1 - t), 0)); for (let i = 0; i < n; i++) props.push(rod(at((i + 0.12) / n), at((i + 0.88) / n), 0.075, [INK.coral, INK.white, INK.mustard, INK.white][i % 4], 7)); };
  for (const [x, z] of [[-19.8, -14.8], [19.8, 14.8], [-19.8, 14.8], [19.8, -3]]) props.push(rod(new V(x, 0, z), new V(x, 5.4, z), 0.07, INK.white, 8));
  rope(new V(-19.8, 5.3, 14.8), new V(-6, 4.6, bz + 2.4), 1.5); rope(new V(19.8, 5.3, 14.8), new V(18, 4.6, bz + 2.4), 1.5); rope(new V(-19.8, 5.3, 14.8), new V(19.8, 5.3, 14.8), 1.2);
  add(merge(props), paint);

  // grounds, palms, hills
  const out = new THREE.CircleGeometry(170, 40).rotateX(-Math.PI / 2).translate(0, -0.06, 0), ring = new THREE.RingGeometry(26.5, 170, 48, 1).rotateX(-Math.PI / 2).translate(0, -0.05, 0);
  { const s2 = new THREE.Shape([[-170, -170], [170, -170], [170, 170], [-170, 170]].map(p => new THREE.Vector2(...p))); s2.holes.push(new THREE.Path([[-AREA.x, -AREA.z], [AREA.x, -AREA.z], [AREA.x, AREA.z], [-AREA.x, AREA.z]].map(p => new THREE.Vector2(...p)))); const g = new THREE.ShapeGeometry(s2).rotateX(-Math.PI / 2).translate(0, -0.03, 0); add(g, lam({ color: '#e2b98a' }), false); }
  out.dispose(); ring.dispose();
  const palms = [[-24, -13, 8.6], [-26, 5, 10], [-23.5, 14, 7.6], [-9, -21, 9.4], [-15, -19.5, 7.4], [21.5, -19, 9.8], [25, -9, 8.2], [24.5, 8.5, 10.2], [15, 19, 8.6], [-4, 20, 9.2], [-14, 19.5, 7.8], [27, 1, 7.2]].map(([x, z, h], i) => palm(h, (i % 2 ? 1 : -1) * (0.35 + rnd() * 0.5)).rotateY(rnd() * 6).translate(x, 0, z));
  add(merge(palms), lam({ vertexColors: true, side: THREE.DoubleSide }));
  const hills = (r, h, c, k) => { const pos = [], n = 90, y = a => h * (0.45 + 0.3 * Math.sin(a * 3 + k) + 0.17 * Math.sin(a * 7 + k * 2.1) + 0.1 * Math.sin(a * 17 + k)); for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2, b = (i + 1) / n * Math.PI * 2, p = (t, yy) => [Math.cos(t) * r, yy, Math.sin(t) * r]; pos.push(...p(a, -1), ...p(b, -1), ...p(b, y(b)), ...p(a, -1), ...p(b, y(b)), ...p(a, y(a))); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: c, side: THREE.DoubleSide, fog: false })); world.add(m); };
  hills(150, 26, '#e9b295', 1); hills(120, 15, '#d79a80', 4); hills(95, 7.5, '#b8806d', 2);

  // painted on the deck, like every public pool
  const sign = (txt, x, z, w, turn, col) => { const t = canvas(1024, 192, (g, W, H) => { g.fillStyle = col; g.font = '150px "Shrikhand","Cooper Black",serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(txt, W / 2, H / 2 + 6, W - 20); g.globalCompositeOperation = 'destination-out'; for (let i = 0; i < 900; i++) { g.globalAlpha = rnd() * 0.5; g.fillRect(rnd() * W, rnd() * H, 2 + rnd() * 7, 2 + rnd() * 4); } }); const m = add(new THREE.PlaneGeometry(w, w * 0.1875).rotateX(-Math.PI / 2).rotateY(turn).translate(x, 0.006, z), lam({ map: t, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1 }), false); m.renderOrder = 1; };
  const paintSigns = () => { sign('No running', -5.5, 3.1, 5.2, 0, INK.coral); sign('Deep end 2.4 m', -8, -9.4, 4.6, 0, INK.teal); sign('No diving', 9.2, -7.2, 4, Math.PI / 2, INK.coral); sign('Showers', 1.5, 10.6, 3, 0, INK.teal); };
  (document.fonts?.load('150px Shrikhand') ?? Promise.resolve()).then(paintSigns, paintSigns);

  // ducks
  const duckGeo = duckGeometry(), duckMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.35, emissive: '#7a4a00', emissiveIntensity: 0.25 });
  const ducks = n => Array.from({ length: n }, () => { const m = new THREE.Mesh(duckGeo, duckMat); m.castShadow = true; scene.add(m); return m; });
  return { world, sun, ducks, board: { x: 7.6, y: 3.0, z: bz + 2.36, w: 6.6, h: 2.2 } };
}

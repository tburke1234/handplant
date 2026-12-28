// The park at sunset. Light was ray-traced ahead of time (tools/art) and is only
// looked up here, which is why it can look like this and still run in a headset.
import * as THREE from '../vendor/three.module.min.js';
import { AREA, RAILS, WALL } from './park.js?v=3';
import { buildPark, buildOutside, PALMS, LAMPS, SUN_DIR } from './world.js?v=3';
import { INK, merge, tint, box, rod, ball, words } from './geo.js?v=3';
export { INK };
const V = THREE.Vector3, SUN = new V(...SUN_DIR);

const SKY = `uniform sampler2D tSky; vec3 skyAt(vec3 d){ float row=(.5-asin(clamp(d.y,-1.,1.))/3.14159265)*1.861818; vec3 e=pow(texture2D(tSky,vec2(atan(d.z,d.x)/6.2831853+.5,1.-min(row,.996))).rgb,vec3(2.2)); return e/(1.-min(e,vec3(.962))); }`;
const load = (url, o = {}) => new Promise((ok, no) => new THREE.TextureLoader().load(new URL('../assets/' + url, import.meta.url).href, t => { Object.assign(t, { colorSpace: THREE.NoColorSpace, ...o }); ok(t); }, undefined, no));
export const bytes = url => fetch(new URL('../assets/' + url, import.meta.url)).then(r => { if (!r.ok) throw new Error(url + ' ' + r.status); return r.arrayBuffer(); });

// the band of sky just over the horizon, blurred: far sand fades into it
function horizon(sky) { const c = document.createElement('canvas'), w = sky.image.width; c.width = 64; c.height = 1; const g = c.getContext('2d'); g.imageSmoothingQuality = 'high'; const a = document.createElement('canvas'); a.width = 256; a.height = 8; a.getContext('2d').drawImage(sky.image, 0, sky.image.height * 0.915, w, sky.image.height * 0.012, 0, 0, 256, 8); g.filter = 'blur(1px)'; g.drawImage(a, 0, 0, 64, 1); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.NoColorSpace; t.wrapS = THREE.RepeatWrapping; t.generateMipmaps = false; t.minFilter = THREE.LinearFilter; return t; }
// what the baked light says at one spot, for lighting the rider
function makeProbe(light, sun) {
  const w = 256, h = 181, grab = t => { const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(t.image, 0, 0, w, h); return g.getImageData(0, 0, w, h).data; }, L = grab(light), S = grab(sun);
  return (x, z, out) => { const i = Math.max(0, Math.min(w - 1, Math.floor((x / AREA.x + 1) / 2 * w))), j = Math.max(0, Math.min(h - 1, Math.floor((z / AREA.z + 1) / 2 * h))), k = (j * w + i) * 4; out.sun = S[k] / 255; out.sky = (L[k] * 0.3 + L[k + 1] * 0.5 + L[k + 2] * 0.2) / 255; return out; };
}

// one material for everything baked: concrete, pool paint, tiles, stripes, sand
function bakedMaterial(U, lite) {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6, metalness: 0, dithering: !lite });
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, U);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aLit; attribute vec4 aInfo; varying vec4 vLit; varying vec4 vInfo; varying vec3 vW; varying vec3 vWN;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvLit=aLit; vInfo=aInfo; vW=position; vWN=normal;');
    let f = s.fragmentShader.replace('#include <common>', `#include <common>
      uniform sampler2D tLight,tSun,tCon,tConN,tHaze; uniform vec4 uRider; uniform vec2 uArea; ${SKY}
      varying vec4 vLit; varying vec4 vInfo; varying vec3 vW; varying vec3 vWN;
      float seam(float x,float p,float w){ float f=abs(fract(x/p-.5)-.5)*p,a=fwidth(x)*.8+.0005; return 1.-smoothstep(w-a,w+a,f); }
      float bandy(float x,float a,float b){ float w=fwidth(x)*.7+.0008; return smoothstep(a-w,a+w,x)*(1.-smoothstep(b-w,b+w,x)); }`);
    f = f.replace('#include <color_fragment>', `#include <color_fragment>
      vec2 mUv=vInfo.xy; float kind=floor(vInfo.z+.5); vec3 tx=texture2D(tCon,mat2(.8,.6,-.6,.8)*mUv*.27).rgb, tb=texture2D(tCon,mat2(.29,-.957,.957,.29)*mUv*.071+.37).rgb; float rough=.56, bump=.5; vec3 glow=vec3(0.); vec3 c=diffuseColor.rgb;
      float mott=(tx.r-.5)*.42+(tb.r-.5)*.5;
      if(kind<.5){ c*=1.+mott; c*=1.-.42*max(seam(mUv.x,4.,.006),seam(mUv.y,4.,.006)); rough=.62+(tb.g-.5)*.45+(tx.g-.5)*.25; c*=.9; }
      else if(kind<1.5){ c*=1.+mott*.8; rough=.62+(tb.g-.5)*.4; }
      else if(kind<2.5){ c*=1.+mott*.34; rough=.34+(tx.g-.5)*.3; bump=.22; c=mix(c,vec3(.72,.80,.77),.0);
        float bandT=bandy(mUv.y,-.30,-.045); vec2 t=mUv/.085, id=floor(t); vec2 g=abs(fract(t)-.5); float fw=length(fwidth(t)); float gr=smoothstep(.5-.06-fw,.5-.06+fw*.3,max(g.x,g.y)); float r=fract(sin(dot(mod(id,64.),vec2(12.9898,78.233)))*43758.5453); float row=mod(id.y,3.);
        vec3 tile=mix(mix(vec3(.02,.17,.23),vec3(.03,.27,.33),r),vec3(.76,.74,.68),step(.5,row)*(1.-step(1.5,row))); if(row>.5&&row<1.5&&mod(id.x,4.)<.5) tile=vec3(.80,.17,.09);
        tile=mix(tile,vec3(.6,.57,.52),gr*(1.-smoothstep(.3,1.2,fw))); c=mix(c,tile,bandT); rough=mix(rough,.12+.5*gr,bandT); c=mix(c,vec3(.78,.76,.71),smoothstep(-.05,-.04,mUv.y)); }
      else if(kind<3.5){ float a=mUv.y; vec3 p=mix(c,vec3(.80,.19,.10),bandy(a,1.42,1.66)); p=mix(p,vec3(.86,.44,.07),bandy(a,1.72,1.96)); p=mix(p,vec3(.10,.42,.44),bandy(a,2.02,2.26)); float on=bandy(a,1.42,2.26); c=mix(c,p,.93)*(1.+mott*(.75-.35*on)); rough=.5+(tb.g-.5)*.4-on*.1; c*=1.-.3*seam(mUv.x,4.,.004)*step(a,1.4); }
      else if(kind<4.5){ c*=.92+mott*.45; rough=.6; }
      else if(kind<5.5){ c*=.55+1.1*tx.b*tx.r*2.+(tb.r-.5); rough=.9; }
      else if(kind<6.5){ c*=1.+mott*1.2; rough=.95; }
      else { glow=vec3(3.4,1.85,.75)*(.55+.45*smoothstep(.2,2.6,vW.y)); c=vec3(.02); rough=.1; }
      diffuseColor.rgb=max(c,0.);
      vec2 lUv=vec2(vW.x/uArea.x*.5+.5,.5-vW.z/uArea.y*.5); vec4 lit=mix(vLit,vec4(texture2D(tLight,lUv).rgb,texture2D(tSun,lUv).r),vInfo.w); vec3 bakedE=pow(lit.rgb,vec3(2.2))*12.; float bakedSun=lit.a;
      { vec3 q=vW-uRider.xyz; float k=uRider.w*exp(-dot(q*vec3(1.,1.6,1.),q*vec3(1.,1.6,1.))*7.); bakedE*=1.-.62*k; }`);
    f = f.replace('#include <roughnessmap_fragment>', 'float roughnessFactor=clamp(rough,.06,1.);');
    if (!lite) f = f.replace('#include <normal_fragment_maps>', `{ vec3 Nw=normalize(vWN), T=abs(Nw.y)>.6?vec3(1.,0.,0.):normalize(cross(vec3(0.,1.,0.),Nw)), B=abs(Nw.y)>.6?vec3(0.,0.,1.):cross(Nw,T); vec2 dn=texture2D(tConN,mUv*.31).xy*2.-1.; float far=1.-smoothstep(3.,16.,vViewPosition.z); normal=normalize(normal+(viewMatrix*vec4(T*dn.x+B*dn.y,0.)).xyz*bump*.34*far); }`);
    if (lite) { // headsets: the same light, worked out in a few lines instead of the full physical model
      f = f.replace('#include <shadowmap_pars_fragment>', '#include <shadowmap_pars_fragment>\n#include <shadowmask_pars_fragment>').replace('#include <lights_physical_fragment>', '').replace('#include <lights_fragment_maps>', '').replace('#include <lights_fragment_end>', '');
      f = f.replace('#include <lights_fragment_begin>', `{ const vec3 L=vec3(${SUN.toArray().map(v => v.toFixed(5)).join(',')}), S=vec3(13.,8.4,4.9); vec3 N=normalize(vWN), E=normalize(vW-cameraPosition), R=reflect(E,N); float sun=bakedSun*getShadowMask();
        reflectedLight.directDiffuse=diffuseColor.rgb*(bakedE+S*max(dot(N,L),0.)*sun)*.3183; float fr=.03+.5*pow(1.-max(-dot(N,E),0.),4.)*(1.-rough*.6); vec3 e=pow(texture2D(tHaze,vec2(atan(R.z,R.x)/6.2831853+.5,.5)).rgb,vec3(2.2));
        reflectedLight.directSpecular=fr*(e*1.6*clamp(dot(bakedE,vec3(.12,.2,.1)),0.,1.)+S*sun*pow(max(dot(R,L),0.),14.)*.35); }`);
    } else {
    f = f.replace('#include <lights_fragment_begin>', THREE.ShaderChunk.lights_fragment_begin.replace('getDirectionalLightInfo( directionalLight, directLight );', 'getDirectionalLightInfo( directionalLight, directLight ); directLight.color*=bakedSun;'));
    f = f.replace('#include <lights_fragment_maps>', THREE.ShaderChunk.lights_fragment_maps.replace('iblIrradiance += getIBLIrradiance( geometryNormal );', 'irradiance += bakedE;') + '\nradiance*=clamp(dot(bakedE,vec3(.12,.2,.1)),0.,1.);'); }
    f = f.replace('#include <opaque_fragment>', `outgoingLight=min(outgoingLight,vec3(5.))+glow; if(kind>4.5&&kind<6.5){ float d=length(vW.xz-cameraPosition.xz); vec3 q=normalize(vW-cameraPosition); vec3 e=pow(texture2D(tHaze,vec2(atan(q.z,q.x)/6.2831853+.5,.5)).rgb,vec3(2.2)); outgoingLight=mix(outgoingLight,e/(1.-min(e,vec3(.9))),smoothstep(22.,105.,d)); }\n#include <opaque_fragment>`);
    s.fragmentShader = f;
  };
  return m;
}
const geometry = (m, lit) => {
  const g = new THREE.BufferGeometry(), n = m.count, info = new Float32Array(n * 4); for (let i = 0; i < n; i++) info.set([m.uv[i * 2], m.uv[i * 2 + 1], m.k[i], m.plan[i]], i * 4);
  g.setAttribute('position', new THREE.Float32BufferAttribute(m.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(m.n, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(m.c, 3)); g.setAttribute('aInfo', new THREE.BufferAttribute(info, 4)); g.setAttribute('aLit', new THREE.BufferAttribute(lit, 4, true)); g.setIndex(m.i); return g;
};

function palmGeometry() {
  const p = [], n = [], c = [], put = (q, nn, col) => { p.push(q.x, q.y, q.z); n.push(nn.x, nn.y, nn.z); c.push(...col); }, up = new V(0, 1, 0);
  const trunk = [];
  PALMS.forEach(([x, z, h], i) => {
    const top = new V(x + Math.sin(i * 2.4) * 0.7, h - 0.42, z + Math.cos(i * 1.7) * 0.7), base = new V(x, -0.7, z), prev = new V(), mid = base.clone().lerp(top, 0.55).add(new V((x - top.x) * 0.25, 0, (z - top.z) * 0.25)), curve = new THREE.QuadraticBezierCurve3(base, mid, top), N = 26, S = 8, ring = [];
    for (let a = 0; a <= N; a++) { const t = a / N, q = curve.getPoint(t), r = (0.2 - 0.085 * t + (t < 0.08 ? (0.08 - t) * 1.2 : 0)) * (a % 2 ? 1.07 : 0.96); ring.push(Array.from({ length: S }, (_, k) => { const an = k / S * 6.2832; return [new V(q.x + Math.cos(an) * r, q.y, q.z + Math.sin(an) * r), new V(Math.cos(an), 0.15, Math.sin(an))]; })); }
    for (let a = 0; a < N; a++) for (let k = 0; k < S; k++) { const A = ring[a][k], B = ring[a][(k + 1) % S], C = ring[a + 1][k], D = ring[a + 1][(k + 1) % S], col = a % 2 ? [0.30, 0.19, 0.12] : [0.21, 0.13, 0.085]; for (const q of [A, C, B, B, C, D]) put(q[0], q[1], col); }
    for (let k = 0; k < 17; k++) {
      const a = k * 2.39996 + i, len = 2.7 + 0.5 * Math.sin(k * 3.1 + i), lift = 0.95 - 0.1 * k, dir = new V(Math.cos(a), 0, Math.sin(a)), m = top.clone().addScaledVector(dir, len * 0.5).add(new V(0, lift * 1.5, 0)), e = top.clone().addScaledVector(dir, len).add(new V(0, lift - 1.35 - 0.05 * k, 0)), rib = new THREE.QuadraticBezierCurve3(top, m, e), L = 26, side = new V().crossVectors(dir, up);
      for (let j = 1; j <= L; j++) { const t = j / L, q = rib.getPoint(t), tan = rib.getTangent(t), w = 0.62 * Math.sin(Math.PI * Math.min(1, 0.16 + t * 0.86)) ** 0.8 + 0.05, nn = new V().crossVectors(side, tan).normalize(); if (nn.y < 0) nn.negate(); const old = k > 13 ? 1 : 0, g = [0.10 + 0.10 * t + old * 0.22, 0.20 + 0.11 * t - old * 0.03, 0.055];
        for (const s of [-1, 1]) { const tip = q.clone().addScaledVector(side, s * w * 0.86).addScaledVector(tan, w * 0.55).addScaledVector(nn, -w * 0.34), b2 = q.clone().addScaledVector(tan, 0.075), n2 = nn.clone().addScaledVector(side, s * 0.45).normalize(); put(q, nn, g); put(b2, nn, g); put(tip, n2, [g[0] * 1.5, g[1] * 1.35, g[2] * 1.2]); } }
    }
  });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); return g;
}
function duckGeometry() {
  const y = '#ffc21f', wing = [-1, 1].flatMap(s => [ball(0.018, '#14181f', s * 0.046, 0.19, -0.182, 1, 1.25, 0.8), ball(0.006, '#ffffff', s * 0.049, 0.197, -0.197), ball(0.075, '#ffab10', s * 0.138, 0.025, 0.03, 0.36, 0.7, 1.25)]);
  return merge([ball(0.15, y, 0, 0, 0, 1, 0.8, 1.22, 26), ball(0.102, y, 0, 0.16, -0.1, 1, 1, 1, 24), tint(new THREE.ConeGeometry(0.065, 0.15, 14).rotateX(1.95).translate(0, 0.07, 0.19), y), ball(0.045, '#f0532d', 0, 0.143, -0.21, 1.25, 0.45, 1.35), ...wing]);
}

export async function buildScene(scene, renderer, { shadow = 1024, lite = false } = {}) {
  const [sky, light, sunMap, con, conN, litBin] = await Promise.all([load('sky.jpg', { minFilter: THREE.LinearFilter, generateMipmaps: false, wrapS: THREE.RepeatWrapping }), load('light.jpg', { minFilter: THREE.LinearFilter, generateMipmaps: false }), load('sun.jpg'), load('concrete.jpg', { wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, anisotropy: 8 }), load('concrete_n.jpg', { wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, anisotropy: 4 }), bytes('light.bin')]);
  // ---- sky, and reflections of it
  const skyMat = low => new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false, uniforms: { tSky: { value: sky } }, vertexShader: 'varying vec3 d; void main(){ d=position; vec4 p=projectionMatrix*mat4(mat3(modelViewMatrix))*vec4(position,1.); gl_Position=p.xyww; }', fragmentShader: `varying vec3 d; ${SKY} void main(){ vec3 q=normalize(d), c=skyAt(q); ${low ? 'c=min(mix(c,vec3(1.15,.86,.66),smoothstep(.0,-.12,q.y)),vec3(14.));' : ''} gl_FragColor=vec4(c,1.);\n${low ? '' : '#include <tonemapping_fragment>\n#include <colorspace_fragment>'}\n}` });
  const dome = new THREE.Mesh(new THREE.SphereGeometry(300, 48, 32), skyMat(false)); dome.frustumCulled = false; dome.renderOrder = 5; scene.add(dome);
  const pm = new THREE.PMREMGenerator(renderer), tmp = new THREE.Scene(); tmp.add(new THREE.Mesh(new THREE.SphereGeometry(300, 48, 32), skyMat(true))); scene.environment = pm.fromScene(tmp, 0, 0.1, 1000).texture; pm.dispose();
  // ---- the sun: baked for the park, live only for the rider's own shadow
  const sun = new THREE.DirectionalLight(); sun.color.setRGB(13, 8.4, 4.9); sun.castShadow = true; sun.shadow.mapSize.set(shadow, shadow); Object.assign(sun.shadow.camera, { left: -1.7, right: 1.7, top: 1.7, bottom: -1.7, near: 1, far: 34 }); sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.012; sun.shadow.radius = 3; scene.add(sun, sun.target);
  const U = { tLight: { value: light }, tSun: { value: sunMap }, tCon: { value: con }, tConN: { value: conN }, tSky: { value: sky }, tHaze: { value: horizon(sky) }, uRider: { value: new THREE.Vector4(0, -9, 0, 1) }, uArea: { value: new THREE.Vector2(AREA.x, AREA.z) } };
  const mat = bakedMaterial(U, lite), lit = new Uint8Array(litBin); let at = 0;
  for (const m of [buildPark(), buildOutside()]) { const a = new Uint8Array(m.count * 4); for (let i = 0; i < m.count; i++) if (!m.plan[i]) { a.set(lit.subarray(at, at + 4), i * 4); at += 4; } const o = new THREE.Mesh(geometry(m, a), mat); o.receiveShadow = true; scene.add(o); }
  if (at !== lit.length) console.warn('baked light is out of date: run tools/art/bake.mjs');
  // ---- steel
  const steel = new THREE.MeshStandardMaterial({ color: '#dfe3ea', metalness: 1, roughness: 0.3 }), parts = [], tube = (pts, r, loop) => { if (loop) { parts.push(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.slice(0, -1), true), 420, r, 8, true).toNonIndexed()); return; } for (let i = 1; i < pts.length; i++) { parts.push(rod(pts[i - 1], pts[i], r)); if (i < pts.length - 1) parts.push(new THREE.SphereGeometry(r, 12, 8).translate(...pts[i])); } for (const e of [pts[0], pts.at(-1)]) parts.push(new THREE.SphereGeometry(r, 12, 8).translate(...e)); };
  for (const r of RAILS) tube(r.pts, r.kind === 'edge' ? 0.013 : r.kind === 'tube' ? 0.034 : 0.036, r.loop);
  const leg = (x, y, z, b = 0) => { parts.push(rod(new V(x, b, z), new V(x, y, z), 0.024), new THREE.CylinderGeometry(0.075, 0.075, 0.012, 18).translate(x, b + 0.006, z)); }; for (const x of [4.4, 1.7, -1]) leg(x, 0.38, 7.2); leg(16, 1.4, -9.5, 1); leg(16, 0.94, -8.2, 0.4); leg(16, 0.44, -6.95);
  for (const [x, z, y] of LAMPS) parts.push(rod(new V(x, y - 0.1, z), new V(x, y + 1.1, z), 0.022));
  steel.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace('#include <opaque_fragment>', 'outgoingLight=min(outgoingLight,vec3(2.2));\n#include <opaque_fragment>'); };      // a thin bright pipe far away would sparkle
  scene.add(new THREE.Mesh(merge(parts), steel));
  const globes = new THREE.Mesh(merge(LAMPS.map(([x, z, y]) => new THREE.SphereGeometry(0.15, 24, 16).translate(x, y + 1.22, z))), new THREE.MeshBasicMaterial({ color: new THREE.Color(7.5, 4.6, 2.2) })); scene.add(globes);
  // ---- palms
  const leaf = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6, side: THREE.DoubleSide }), wind = { value: 0 }; leaf.onBeforeCompile = s => { s.uniforms.uT = wind; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float uT;').replace('#include <begin_vertex>', '#include <begin_vertex>\n{ float k=smoothstep(4.5,9.,position.y); transformed+=vec3(sin(uT*1.1+position.x*.7+position.z*.4),.5*sin(uT*1.7+position.x*2.1),cos(uT*.9+position.z*.6))*.075*k; }'); s.fragmentShader = s.fragmentShader.replace('#include <opaque_fragment>', 'outgoingLight+=diffuseColor.rgb*vec3(2.5,1.75,.5)*pow(max(0.,dot(normalize(vViewPosition),-normalize((viewMatrix*vec4(' + SUN.toArray().map(v => v.toFixed(4)).join(',') + ',0.)).xyz))),3.)*1.4;\n#include <opaque_fragment>'); };
  const palms = new THREE.Mesh(palmGeometry(), leaf); scene.add(palms);
  // ---- lettering
  const script = (g, t, x, y, size, col) => { g.font = `${size}px Shrikhand, "Cooper Black", serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = col; g.fillText(t, x, y); };
  const mural = words(2048, 340, (g, w, h) => { const q = g.createLinearGradient(0, 40, 0, 300); q.addColorStop(0, '#f5b02e'); q.addColorStop(0.55, '#f0553a'); q.addColorStop(1, '#b52f58'); script(g, 'Handplant', w / 2 + 8, h / 2 + 18, 300, '#1f5660'); script(g, 'Handplant', w / 2, h / 2 + 8, 300, q); });
  const paint = new THREE.Mesh(new THREE.PlaneGeometry(10.4, 1.73).rotateY(Math.PI), new THREE.MeshStandardMaterial({ map: mural.t, transparent: true, roughness: 0.55, polygonOffset: true, polygonOffsetFactor: -2 })); paint.position.set((WALL.x0 + WALL.x1) / 2, 2.2, AREA.z - WALL.t - 0.006); scene.add(paint);
  // ---- ducks
  const duckGeo = duckGeometry(), duckMat = new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.28, clearcoat: 0.6, clearcoatRoughness: 0.2 }); const ducks = n => Array.from({ length: n }, () => { const m = new THREE.Mesh(duckGeo, duckMat); scene.add(m); return m; });
  const probe = makeProbe(light, sunMap), at_ = { sun: 1, sky: 0.4 };
  const follow = (p, dt) => { sun.target.position.copy(p); sun.position.copy(p).addScaledVector(SUN, 17); sun.target.updateMatrixWorld(); probe(p.x, p.z, at_); U.uRider.value.set(p.x, p.y - 0.12, p.z, 1); wind.value += dt; return at_; };
  return { sun, ducks, follow, U, lettering: () => mural.paint(), board: { x: -24.45, y: 4.05, z: 1.5, w: 6.4, h: 2.13, turn: Math.PI / 2 } };
}

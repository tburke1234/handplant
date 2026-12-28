// What the sea looks like. wave.js holds the same shape as a solid thing; here the graphics chip bends
// two sheets into it, one for the sea and one for the lip, and slides the water up and over.
import * as THREE from '../vendor/three.module.min.js';
import { INK, merge, ball, rod } from './geo.js?v=16';
import { WAVE, START_X, TUBE, BACK, FLOW, slice, surface, lipA, lipY } from './wave.js?v=16';
const V = THREE.Vector3, { min, max, abs, sin, cos, PI, hypot, floor, random, sqrt } = Math, clamp = (v, a, b) => max(a, min(b, v)), rnd = (a, b) => a + (b - a) * random();
// one tile of water: its slope both ways, small ripples, and the lace that foam leaves behind
function tile(n = 256) {
  let seed = 11; const r = () => (seed = seed * 16807 % 2147483647) / 2147483647, h = new Float32Array(n * n), w = [], px = new Uint8Array(n * n * 4);
  for (let i = 0; i < 46; i++) { const a = r() * 6.283, k = 2 + r() ** 1.6 * 20, x = Math.round(cos(a) * k), y = Math.round(sin(a) * k * 1.3), l = hypot(x, y); if (l > 0.5) w.push([x, y, r() * 6.283, 1 / l ** 1.15]); }
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { let v = 0; for (const [x, y, p, a] of w) { const q = 0.5 + 0.5 * sin((x * i + y * j) / n * 6.28319 + p); v += a * (1 - sqrt(q)) * 2; } h[j * n + i] = v; }
  const pts = Array.from({ length: 90 }, () => [r() * n, r() * n]); 
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { let a = 1e9, b = 1e9; for (const [x, y] of pts) { let dx = abs(i - x), dy = abs(j - y); if (dx > n / 2) dx = n - dx; if (dy > n / 2) dy = n - dy; const d = dx * dx + dy * dy; if (d < a) { b = a; a = d; } else if (d < b) b = d; } const e = sqrt(b) - sqrt(a), at = (x, y) => h[((y + n) % n) * n + (x + n) % n], o = (j * n + i) * 4;
    px[o] = clamp(128 + (at(i + 1, j) - at(i - 1, j)) * 190, 0, 255); px[o + 1] = clamp(128 + (at(i, j + 1) - at(i, j - 1)) * 190, 0, 255); px[o + 2] = clamp(255 * (1 - e * 256 / n / 13), 0, 255); px[o + 3] = clamp(128 + (at(i, j) - 1.9) * 60, 0, 255); }
  const t = new THREE.DataTexture(px, n, n, THREE.RGBAFormat); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.anisotropy = 4; t.needsUpdate = true; return t;
}
const f = v => { const s = String(v), n = s.includes('.') ? s : s + '.'; return v < 0 ? `(${n})` : n; };
// the same sums as wave.js
const SHAPE = `uniform float uWave,uX,uT; const float TUBE=${f(TUBE)}; struct K{ float H,th,R,a0,lip,fall,broke; }; float so(float t){ t=clamp(t,0.,1.); return t*t*(3.-2.*t); }
  K slice(float s){ K k; float far=so((s-4.)/62.); k.broke=so((-9.-s)/8.); k.H=mix(mix(2.3,1.5,far),1.3,k.broke); k.th=mix(mix(1.43,.55,far),.95,k.broke); k.R=k.H/(1.-cos(k.th)); k.a0=-k.R*sin(k.th); k.lip=3.3*so((5.-s)/7.5); k.fall=so((1.5-s)/4.5); return k; }`;
const LOOK = `uniform sampler2D tSky,tHaze,tSea; uniform vec3 uSun; uniform vec4 uRider; uniform float uT; varying vec3 vP,vN; varying vec4 vC; varying vec4 vK;
  vec3 skyAt(vec3 d){ float row=(.5-asin(clamp(d.y,-1.,1.))/3.14159265)*1.861818; vec3 e=pow(texture2D(tSky,vec2(atan(d.z,d.x)/6.2831853+.5,1.-min(row,.996))).rgb,vec3(2.2)); return e/(1.-min(e,vec3(.94))); }
  vec3 haze(vec3 q){ vec3 e=pow(texture2D(tHaze,vec2(atan(q.z,q.x)/6.2831853+.5,.5)).rgb,vec3(2.2)); return min(e/(1.-min(e,vec3(.86))),vec3(2.6)); }
  // light through and off the water. thin: how much sun comes through it. cover: how much of the sky the lip hides
  vec3 water(vec3 N,vec3 E,float thin,float cover){ float c=clamp(dot(N,E),0.,1.), fr=.02+.98*pow(1.-c,5.); vec3 R=reflect(-E,N); float up=smoothstep(-.12,.1,R.y); R.y=abs(R.y)+.015; float into=pow(max(0.,dot(-E,uSun)),2.5);
    vec3 body=mix(vec3(.012,.085,.115),vec3(.05,.30,.27),thin*.8)+vec3(.13,.95,.60)*thin*(.26+1.7*into), sky=min(skyAt(normalize(R)),vec3(9.)); sky=mix(vec3(.05,.20,.21),sky,up); sky=mix(sky,vec3(.10,.50,.38),cover*.85); return mix(body*(1.-.25*cover),sky,fr); }`;

export function buildSea(sun, U, { lite = false } = {}) {
  const root = new THREE.Group(), tSea = { value: tile(lite ? 192 : 256) }, own = { uWave: { value: START_X }, uX: { value: START_X }, uT: { value: 0 }, uSun: { value: sun }, uRider: { value: new THREE.Vector4(0, -9, 0, 1) }, tSky: U.tSky, tHaze: U.tHaze, tSea };
  const end = `\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n`, sheet = (rows, cols, put) => { const p = new Float32Array(rows.length * cols.length * 3), idx = []; let o = 0; rows.forEach((r, j) => cols.forEach((c, i) => { p.set(put(c, r), o * 3); if (j < rows.length - 1 && i < cols.length - 1) { const n = cols.length; idx.push(o, o + 1, o + n, o + 1, o + n + 1, o + n); } o++; })); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setIndex(idx); return g; };
  const line = (a, b, step, grow, most) => { const L = [a]; let s = step, x = a; while (x < b) { x = min(b, x + s); s = min(most, s * grow); L.push(x); } return L; };
  { // ---- the sea and the face of the wave. Rows go [part, how far through it]: 0 in front, 1 the face, 2 the back, 3 behind
    const rows = [...line(0, 230, 0.35, 1.32, 40).reverse().map(t => [0, t]), ...Array.from({ length: lite ? 16 : 24 }, (_, i, L = lite ? 16 : 24) => [1, (i + 1) / L]), ...[0.03, 0.09, 0.2, 0.36, 0.55, 0.76, 0.92, 1.06].map(t => [2, t]), ...line(1, 230, 2, 1.5, 60).map(t => [3, t])], cols = [...line(0, 90, 1.5, 1.4, 20).slice(1).reverse().map(v => -v), ...line(0, 26, lite ? 0.6 : 0.4, 1, 1), ...line(26, 240, 0.8, 1.17, 16).slice(1)];
    const m = new THREE.ShaderMaterial({ uniforms: own, vertexShader: `${SHAPE} varying vec3 vP,vN; varying vec4 vC,vK; void main(){ float x=uX+position.x, s=x-uWave, part=position.y, t=position.z; K k=slice(s); float bw=k.H/${f(BACK)}, a,y,w; vec3 n;
        if(part<.5){ a=k.a0-t; y=0.; w=-t; n=vec3(0.,1.,0.); } else if(part<1.5){ float e=t*k.th; a=k.a0+k.R*sin(e); y=k.R*(1.-cos(e)); w=k.R*e; n=vec3(0.,cos(e),sin(e)); }
        else { float b=part<2.5?t*bw:bw*1.06+t; a=b; y=max(0.,k.H-${f(BACK)}*b); w=k.R*k.th+b; float q=so(b/.55), z=so((b/bw-.7)/.4); n=normalize(mix(mix(vec3(0.,cos(k.th),sin(k.th)),vec3(0.,.97,-.243),q),vec3(0.,1.,0.),z)); }
        vN=n; vP=vec3(x,y,-a); vC=vec4(x-${f(START_X)},w-${f(FLOW)}*uT,s,y/k.H); vK=vec4(part<.5?t:0.,part>1.5?1.:0.,k.broke,k.th/1.43); gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.); }`,
      fragmentShader: `${LOOK} void main(){ vec3 n0=normalize(vN), E=cameraPosition-vP; float d=length(E); E/=d; vec2 q=vC.xy; vec4 A=texture2D(tSea,q*.085+vec2(uT*.012,0.)), B=texture2D(tSea,q.yx*vec2(.31,.27)+vec2(0.,uT*.03)); vec2 g=(A.xy-.502)*1.5*(1.-smoothstep(30.,150.,d)*.55)+(B.xy-.502)*.9*(1.-smoothstep(6.,40.,d)); float steep=1.-n0.y, front=1.-vK.y, silk=${lite ? 'A.w' : 'texture2D(tSea,q*vec2(.55,.035)).a'}; g*=mix(1.,.75,steep); ${lite ? '' : 'g.x+=front*steep*(texture2D(tSea,q*vec2(.9,.06)).x-.502)*1.6;'}
        vec3 T=vec3(0.,n0.z,-n0.y), N=normalize(n0-vec3(1.,0.,0.)*g.x-T*g.y); float s=vC.z, up=clamp(vC.w,0.,1.), cover=front*smoothstep(2.5,-3.,s)*(1.-smoothstep(0.,3.,vK.x)), thin=front*pow(up,1.7)*vK.w*(1.-vK.z)+vK.y*pow(clamp(vC.w,0.,1.),3.)*.5;
        vec3 c=water(N,E,clamp(thin*(1.+(A.w-.5)*.5+(silk-.5)*1.1*steep),0.,1.),cover);
        // foam: streaks drawn up the face, lace left behind the break, white water where it has fallen
        vec2 bent=q+(A.xy-.5)*5.+(B.xy-.5)*1.3; float patchy=texture2D(tSea,q*vec2(.017,.012)+.3).a, lace=texture2D(tSea,bent*vec2(.17,.13)).b, fine=texture2D(tSea,bent*vec2(.61,.5)).b, streak=${lite ? 'lace' : 'texture2D(tSea,q*vec2(.38,.04)+(A.xy-.5)*.25).b'}, gone=smoothstep(-3.5,-9.,s);
        float amt=.20*smoothstep(.42,.75,patchy); amt=max(amt,front*(1.-vK.x)*step(vK.x,1.)*smoothstep(.1,.9,up)*smoothstep(16.,-1.,s)*(.22+.35*patchy)); amt=max(amt,gone*front*exp(-vK.x*.16)*1.25); amt=max(amt,vK.y*smoothstep(6.,-2.,s)*exp(-max(0.,-vP.z-1.)*.05)*.62); float pat=mix(lace*.62+fine*.38,streak*.7+fine*.3,front*step(vK.x,.5)*(1.-gone)*steep); float foam=smoothstep(1.02-amt,1.28-amt*.9,pat+.16)*(1.-smoothstep(60.,130.,d)*.7);
        float lit=max(0.,dot(normalize(n0+vec3(0.,.3,0.)),uSun)); vec3 white=vec3(.60,.74,.84)*(1.-.45*cover)+vec3(2.5,1.8,1.25)*lit*vK.y+vec3(1.5,1.05,.7)*lit*front*smoothstep(3.5,8.,vK.x); c=mix(c,white*mix(.75+.35*fine,.30+.55*fine+.45*B.w,gone*front),clamp(foam,0.,1.)*.92);
        vec2 r=(vP.xz-uRider.xz)*vec2(1.7,2.2); c*=1.-.45*exp(-dot(r,r)*2.2)*smoothstep(1.1,.1,uRider.y-vP.y);
        c=mix(c,haze(-E),1.-exp(-max(0.,d-10.)*.0125)); gl_FragColor=vec4(c,1.); ${end} }`, side: THREE.DoubleSide });
    const M = new THREE.Mesh(sheet(rows, cols, (c, r) => [c, r[0], r[1]]), m); M.frustumCulled = false; root.add(M); root.sea = M;
  }
  { // ---- the lip, thrown out over you, and behind the break the white water it turns into
    const rows = [...Array.from({ length: 17 }, (_, i) => i / 16), ...[0.12, 0.3, 0.5, 0.75, 1].map(t => 1 + t)], cols = [...line(-46, -14, 1, 1, 1), ...line(-14, 5.1, lite ? 0.4 : 0.28, 1, 1).slice(1)];
    const m = new THREE.ShaderMaterial({ uniforms: own, side: THREE.DoubleSide, vertexShader: `${SHAPE} uniform sampler2D tSea; varying vec3 vP,vN; varying vec4 vC,vK; void main(){ float s=position.x, t=position.y; K k=slice(s); float e=min(t,1.)*k.lip, st=sin(k.th), ct=cos(k.th), c=max(0.,t-1.)*k.fall; vec2 p=vec2(TUBE*(-st+st*cos(e)+ct*sin(e)),k.H+TUBE*(ct-ct*cos(e)+st*sin(e))), o=vec2(st*cos(e)+ct*sin(e),-ct*cos(e)+st*sin(e)); 
        p+=vec2(-.5*c,-p.y*c); if(c>0.) o=normalize(mix(o,vec2(-1.,.15),min(1.,c*4.))); float w=k.R*k.th+TUBE*e+c*2.6-${f(FLOW)}*uT*1.15, wild=so((-6.5-s)/6.); vec2 q=vec2(uWave+s-${f(START_X)},w); float b=texture2D(tSea,vec2(q.x*.11,q.y*.09)).a+.6*texture2D(tSea,q.yx*vec2(.23,.31)).a-.75; p+=o*b*wild*1.5; float edge=smoothstep(.72,1.,t)*(1.-k.fall); p+=vec2(ct,st)*0.; 
        vP=vec3(uWave+s,max(p.y,-.05),-p.x); vN=vec3(b*.8*wild,o.y,-o.x); vC=vec4(q,s,t); vK=vec4(wild,k.lip,edge,k.fall); gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.); if(k.lip<.04) gl_Position=vec4(2.,2.,2.,1.); }`,
      fragmentShader: `${LOOK} void main(){ vec3 E=cameraPosition-vP; float d=length(E); E/=d; vec3 n0=normalize(vN); if(dot(n0,E)<0.) n0=-n0; float t=vC.w, wild=vK.x; vec4 A=texture2D(tSea,vC.xy*vec2(.30,.055)), B=texture2D(tSea,vC.xy*vec2(.83,.19)), C=texture2D(tSea,vC.xy*vec2(.6,.5)); 
        float tear=max(smoothstep(.62,1.,t)*(1.-vK.w),smoothstep(1.05,1.9,t)*.75)*(1.-wild); if(A.b*.55+B.b*.45<tear*.80-.10) discard; vec3 N=normalize(n0+vec3((A.x-.5)*1.3+(B.x-.5)*.6,(B.y-.5)*.4,0.)); float into=pow(max(0.,dot(-E,uSun)),2.);
        vec3 c=water(N,E,clamp(.72+.5*(A.w-.5),0.,1.),.5); float foam=clamp(smoothstep(.62,1.02,A.b*.6+B.b*.4+.34*smoothstep(.35,1.1,t)+.12)+smoothstep(.8,1.05,t)*.55*(1.-vK.w)+smoothstep(1.,1.5,t)*.5,0.,1.); foam=max(foam*(.75-.35*wild),wild*1.); float lump=.55+.75*C.a, side=max(0.,dot(normalize(vN),uSun));
        vec3 white=(vec3(.58,.72,.82)+vec3(.5,.62,.5)*into+vec3(2.1,1.5,1.05)*side*side)*mix(1.,lump*(.6+.55*clamp(vP.y/1.6,0.,1.)),wild); float veil=smoothstep(.95,1.12,t)*vK.w*(1.-wild); white=mix(white,white*(.42+.75*smoothstep(.15,.95,A.b*.55+B.b*.45))+vec3(.10,.42,.34)*(1.-A.b)*(.5+into),veil); foam=mix(foam,.35+.6*smoothstep(.25,.8,A.b*.6+B.b*.4),veil); c=mix(c,white,foam); c=mix(c,haze(-E),1.-exp(-max(0.,d-10.)*.0125)); gl_FragColor=vec4(c,1.); ${end} }` });
    const M = new THREE.Mesh(sheet(rows, cols, (c, r) => [c, r, 0]), m); M.frustumCulled = false; root.add(M); root.lip = M;
  }
  // ---- the white line you leave on the water: it slides up the face with it
  const N = 44, wake = { p: Array.from({ length: N }, () => ({ x: 0, l: 0, t: -99, s: 0 })), i: 0, x: 0 }, wg = new THREE.BufferGeometry(), wp = new Float32Array(N * 2 * 3), wa = new Float32Array(N * 2 * 2), wi = []; for (let i = 0; i < N - 1; i++) { const o = i * 2; wi.push(o, o + 1, o + 2, o + 1, o + 3, o + 2); } wg.setAttribute('position', new THREE.BufferAttribute(wp, 3).setUsage(THREE.DynamicDrawUsage)); wg.setAttribute('uv', new THREE.BufferAttribute(wa, 2).setUsage(THREE.DynamicDrawUsage)); wg.setIndex(wi);
  const trail = new THREE.Mesh(wg, new THREE.ShaderMaterial({ uniforms: own, transparent: true, depthWrite: false, side: THREE.DoubleSide, vertexShader: 'varying vec2 vU; varying vec3 vP; void main(){ vU=uv; vP=position; gl_Position=projectionMatrix*viewMatrix*vec4(position,1.); }', fragmentShader: `uniform sampler2D tSea; varying vec2 vU; varying vec3 vP; void main(){ float n=texture2D(tSea,vP.xz*vec2(.9,1.1)+vP.y*.4).b, a=smoothstep(1.,.35,abs(vU.x))*vU.y*smoothstep(.25,.8,n*.8+vU.y*.45); if(a<.01) discard; gl_FragColor=vec4(vec3(1.05,1.15,1.2),a*.85); ${end} }` })); trail.frustumCulled = false; trail.renderOrder = 2; root.add(trail);
  // ---- rubber ducks drift in with the sea
  const ducks = []; const P = new V(), Q = new V(), S = new V(), D = new V();
  root.visible = false; let owed = 0;
  return { root, ducks, update(modes, t, dt, eye, you, burn) {
    root.visible = modes.game === 'surf'; if (!root.visible) return; const s = you; own.uT.value = modes.flow; own.uWave.value = WAVE.x; eye.getWorldPosition(P); own.uX.value = floor((P.x - 5) / 0.6) * 0.6; own.uRider.value.set(s.pos.x, s.pos.y, s.pos.z, 1);
    // the wake
    const on = !s.off && s.supported && s.speed > 1, last = wake.p[(wake.i + N - 1) % N], at = s.pos.x - WAVE.x, l = modes.across; if (on && (abs(s.pos.x - last.x) > 0.22 || modes.flow - last.t > 0.12)) { wake.p[wake.i] = { x: s.pos.x, l, t: modes.flow, k: 1 }; wake.i = (wake.i + 1) % N; } else if (!on && last.k) { wake.p[wake.i] = { x: s.pos.x, l, t: modes.flow, k: 0 }; wake.i = (wake.i + 1) % N; }
    for (let i = 0; i < N; i++) { const q = wake.p[(wake.i + i) % N], age = modes.flow - q.t, a = q.x - WAVE.x, k = slice(a), m = q.l + age * FLOW * 0.8, fade = clamp(1 - age / 2.2, 0, 1) * q.k * (q.t > -9 ? 1 : 0), over = m > k.R * k.th - 0.02; surface(a, min(m, k.R * k.th), P, D); P.x = q.x; const w = 0.07 + age * 0.2; for (const e of [0, 1]) { const o = i * 2 + e; surface(a, clamp(m + (e ? w : -w), -99, k.R * k.th), P, D); wp.set([q.x, P.y + D.y * 0.015, P.z + D.z * 0.015], o * 3); wa.set([e * 2 - 1, over ? 0 : fade], o * 2); } } wg.attributes.position.needsUpdate = wg.attributes.uv.needsUpdate = true;
    // spray: blown back off the lip, and thrown up where it lands
    owed += dt * (lite ? 16 : 44); while (owed > 1) { owed--; const e = rnd(-9, 5), k = slice(e); if (random() < 0.45) { P.set(WAVE.x + e, k.H + 0.1, 0.1); S.set(rnd(3, 6), rnd(0.8, 2.2), rnd(-3.2, -1)); burn.spray(P, S, rnd(0.08, 0.2), rnd(0.5, 1.1)); } else if (e < -2) { P.set(WAVE.x + e, 0.12, -lipA(k, k.lip) + 0.5 + rnd(-0.3, 0.4)); S.set(rnd(4, 7), rnd(1.4, 3.6), rnd(0, 2.4)); burn.spray(P, S, rnd(0.1, 0.3), rnd(0.4, 0.9)); } else owed -= 0; }
  } };
}

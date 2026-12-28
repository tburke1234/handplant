// Real fur, cheaply: the coat is drawn as a stack of thin sheets, each a little
// further out and with fewer hairs left on it. Light is worked out per corner and
// only looked up per pixel, so a headset can fill the view with it.
import * as THREE from '../vendor/three.module.min.js';
const V = THREE.Vector3;

let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const finish = (a, n, aniso) => { const t = new THREE.DataTexture(a, n, n, THREE.RGBAFormat); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = aniso; t.needsUpdate = true; return t; };
// scattered points on a wrapping grid; calls back with the two nearest for every texel
function cells(n, k, each) {
  const px = new Float32Array(k * k), py = new Float32Array(k * k), r = new Float32Array(k * k); for (let i = 0; i < k * k; i++) { px[i] = i % k + 0.12 + rnd() * 0.76; py[i] = Math.floor(i / k) + 0.12 + rnd() * 0.76; r[i] = rnd(); }
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const u = (x + 0.5) / n * k, v = (y + 0.5) / n * k, cx = Math.floor(u), cy = Math.floor(v); let a = 9, b = 9, id = 0;
    for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) { const gx = cx + i, gy = cy + j, q = ((gy + k) % k) * k + (gx + k) % k, dx = px[q] - q % k + gx - u, dy = py[q] - Math.floor(q / k) + gy - v, d = dx * dx + dy * dy; if (d < a) { b = a; a = d; id = q; } else if (d < b) b = d; }
    each((y * n + x) * 4, Math.sqrt(a), Math.sqrt(b), r[id], id);
  }
}
// r: how tall the hair standing on this spot is; g: a number of its own; b: which tuft it belongs to
export function strands() {
  const n = 256, a = new Uint8Array(n * n * 4), tuft = new Float32Array(n * n); cells(n, 11, (o, d) => { tuft[o / 4] = d; });
  cells(n, 62, (o, d, _, r) => { const t = Math.max(0, 1 - tuft[o / 4] * 0.75), tall = (0.42 + 0.58 * r) * (0.62 + 0.38 * t), h = tall * Math.min(1, 1.18 - Math.pow(d / 0.8, 1.6)); a[o] = Math.max(0, h) * 255; a[o + 1] = ((r * 7.31) % 1) * 255; a[o + 2] = t * 255; a[o + 3] = 255; });
  return finish(a, n, 4);
}
// leathery skin: rg slope, b height
export function leather() {
  const n = 256, h = new Float32Array(n * n), a = new Uint8Array(n * n * 4); cells(n, 26, (o, d, e) => { h[o / 4] = Math.min(1, (e - d) * 2.2); }); cells(n, 9, (o, d, e) => { h[o / 4] = h[o / 4] * 0.65 + 0.35 * Math.min(1, (e - d) * 3); });
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const q = (i, j) => h[((y + j + n) % n) * n + (x + i + n) % n], o = (y * n + x) * 4; a[o] = 128 - (q(1, 0) - q(-1, 0)) * 110; a[o + 1] = 128 - (q(0, 1) - q(0, -1)) * 110; a[o + 2] = q(0, 0) * 255; a[o + 3] = 255; }
  return finish(a, n, 4);
}

export const FUR = { tFur: { value: null }, uN: { value: 12 }, uSunDir: { value: new V(0, 1, 0) }, uSunCol: { value: new THREE.Color(13, 8.4, 4.9) }, uSun: { value: 1 }, uAmb: { value: 1 }, uDrift: { value: new V(0, -0.5, 0) }, tShade: { value: null }, uShadeM: { value: new THREE.Matrix4() }, uShade: { value: 0 } };

const GROW = `
uniform float uN,uSun,uAmb,uShade; uniform vec3 uSunDir,uSunCol,uDrift; uniform sampler2D tShade; uniform mat4 uShadeM;
varying vec2 vUv; varying vec3 vTint,vAmb,vSunL,vRim; varying vec2 vH;
#include <packing>
float shade(vec3 p){ if(uShade<.5) return 1.; vec4 q=uShadeM*vec4(p,1.); q.xyz/=q.w; if(q.x<.01||q.y<.01||q.x>.99||q.y>.99||q.z>1.) return 1.; float s=0.; for(int i=0;i<5;i++){ vec2 o=i==0?vec2(0.):vec2(i<3?1.:-1.,(i&1)==0?1.:-1.)*.006; s+=step(q.z,unpackRGBAToDepth(texture2D(tShade,q.xy+o))); } return s*.2; }
// p, n, d in the world: where the skin is, which way is out, which way the coat is combed
vec3 hair(vec3 p,vec3 n,vec3 d,float len,float h,vec3 tint,float ao,vec2 uv){
  vec3 g=uDrift; g-=n*min(dot(g,n),0.); vec3 k=d+g*.7; vec3 o=n*(h*(1.-.30*h))+k*(h*h*.72), t=normalize(n*(1.-.6*h)+k*(1.44*h)+n*.12);
  vec3 q=p+o*len, v=normalize(cameraPosition-q); float nl=dot(n,uSunDir), tl=dot(t,uSunDir), nv=clamp(dot(n,v),0.,1.), sh=uSun*shade(q+uSunDir*.035+n*.01);
  float wrap=clamp(nl*.72+.28,0.,1.), sl=sqrt(max(0.,1.-tl*tl)); vec3 hv=normalize(uSunDir+v); float th=dot(t,hv), sp=pow(sqrt(max(0.,1.-th*th)),42.);
  vSunL=uSunCol*sh*vec3(wrap*mix(.55,1.,sl))*.3183; float edge=pow(1.-nv,2.4), back=pow(clamp(dot(-v,uSunDir)*.5+.5,0.,1.),2.);
  vRim=uSunCol*(sp*wrap*sh*.030+edge*back*(.10+.9*sh)*.055)*(.4+.6*ao)+vec3(.62,.42,.66)*edge*uAmb*.05*ao;
  vAmb=mix(vec3(1.10,.78,.68),vec3(1.22,1.05,1.36),n.y*.5+.5)*(.6+.5*max(0.,n.y))*uAmb*ao*1.6;
  vTint=tint; vUv=uv; vH=vec2(h*.94+(1.-smoothstep(.0004,.0045,len))*1.1*step(.001,h),h); return q;
}`;
const HAIR = `
uniform sampler2D tFur; varying vec2 vUv; varying vec3 vTint,vAmb,vSunL,vRim; varying vec2 vH;
void main(){ vec4 s=texture2D(tFur,vUv); float f=s.r-vH.x, a=1.; if(vH.y>0.){ a=clamp(f/max(fwidth(f)*1.5,.02)+.5,0.,1.); if(a<=.12) discard; }
  float h=vH.y, own=.62+.76*s.g; vec3 c=vTint*mix(.42,1.5,h*(.45+.55*s.g))*mix(.72,1.12,s.b);
  vec3 l=c*(vAmb*mix(.22,1.12,h)+vSunL*mix(.05,1.25,h)*own)+vRim*h*h*(.35+1.3*s.g*s.g);
  gl_FragColor=vec4(l,a);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;
const base = (vertexShader, extra = {}) => new THREE.ShaderMaterial({ uniforms: { ...FUR, ...extra }, vertexShader, fragmentShader: HAIR, alphaToCoverage: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.ZeroFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor });

// a coat for a sculpted part (head, body, back of the hand)
export const coat = () => base(`attribute vec4 aFur; attribute vec2 aUv; attribute vec4 aTint; ${GROW}
#include <morphtarget_pars_vertex>
void main(){ float h=float(gl_InstanceID+1)/uN;
  #include <beginnormal_vertex>
  #include <morphinstance_vertex>
  #include <morphnormal_vertex>
  #include <begin_vertex>
  #include <morphtarget_vertex>
  mat3 m=mat3(modelMatrix); vec3 n=normalize(m*objectNormal), d=m*aFur.xyz; d-=n*dot(d,n); d/=max(length(d),.2);
  gl_Position=projectionMatrix*viewMatrix*vec4(hair((modelMatrix*vec4(transformed,1.)).xyz,n,d,aFur.w,h,aTint.rgb,aTint.a,aUv),1.); }`);

// ---- both arms at once: a muscled tube bent round the elbow on the graphics chip
export const ARM = { uS: { value: [new V(), new V()] }, uE: { value: [new V(), new V()] }, uW: { value: [new V(), new V()] }, uB: { value: [new V(), new V()] }, uTw: { value: [0, 0] }, uFat: { value: [1, 1] } };
const BEND = `uniform vec3 uS[2],uE[2],uW[2],uB[2]; uniform float uTw[2],uFat[2]; attribute vec3 aRad;
void limb(int i,out vec3 p,out vec3 n,out vec3 t){ float u=position.y, an=position.x+uTw[i]*smoothstep(.42,.97,u); vec3 S=uS[i],E=uE[i],W=uW[i]; const float a=.27,b=.73;
  if(u<a){ p=mix(S,E,u*2.); t=E-S; } else if(u>b){ p=mix(E,W,(u-.5)*2.); t=W-E; } else { float k=(u-a)/(b-a); vec3 A=mix(S,E,a*2.),C=mix(E,W,(b-.5)*2.); p=mix(mix(A,E,k),mix(E,C,k),k); t=mix(E-A,C-E,k); }
  t=normalize(t); vec3 y=normalize(uB[i]-t*dot(uB[i],t)), x=cross(y,t); vec3 r=x*cos(an)+y*sin(an); p+=r*(aRad.x*uFat[i])+t*position.z; n=normalize(r*aRad.y+t*aRad.z); }`;
const armFur = (shells) => { const m = base(`attribute vec4 aTint; attribute vec2 aUv; attribute float aLen; ${GROW} ${BEND}
void main(){ int i=gl_InstanceID&1; float h=float(gl_InstanceID/2)/uN; vec3 p,n,t; limb(i,p,n,t); mat3 m=mat3(modelMatrix); n=m*n; t=m*t; vec3 d=t-n*dot(t,n);
  gl_Position=projectionMatrix*viewMatrix*vec4(hair((modelMatrix*vec4(p,1.)).xyz,n,d*.95,aLen,h,aTint.rgb,aTint.a,aUv+float(i)*.31),1.); }`, ARM); return m; };
const armShade = () => { const m = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }); m.onBeforeCompile = s => { Object.assign(s.uniforms, ARM); s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nattribute float aLen; ${BEND}`).replace('#include <begin_vertex>', 'vec3 transformed,aN,aT; limb(gl_InstanceID&1,transformed,aN,aT); transformed+=aN*aLen*.4; if(gl_InstanceID>1) transformed=vec3(0.);'); }; return m; };

// [along, half thickness, half width]: deltoid, biceps, elbow, big forearm, wrist
const SHAPE = [[0, 0.080, 0.080], [0.1, 0.094, 0.090], [0.24, 0.088, 0.078], [0.4, 0.066, 0.064], [0.5, 0.060, 0.064], [0.6, 0.068, 0.078], [0.70, 0.066, 0.078], [0.82, 0.054, 0.064], [0.92, 0.043, 0.051], [1, 0.038, 0.044]];
const at = (t, k) => { let i = 1; while (i < SHAPE.length - 1 && SHAPE[i][0] < t) i++; const a = SHAPE[i - 1], b = SHAPE[i], u = Math.max(0, Math.min(1, (t - a[0]) / (b[0] - a[0]))), s = u * u * (3 - 2 * u); return a[k] + (b[k] - a[k]) * s; };
const step = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
export function arms(shells, tint, tip) {
  const RINGS = 19, CAP = 3, SEG = 14, LEN = 0.6, P = [], R = [], L = [], T = [], UV = [], I = [];
  for (let a = 0; a <= RINGS + CAP; a++) for (let k = 0; k <= SEG; k++) {
    const u = Math.max(0, (a - CAP) / RINGS), an = k / SEG * Math.PI * 2, c = Math.cos(an), s = Math.sin(an), rr = v => { const x = at(v, 1), y = at(v, 2); let r = 1 / Math.hypot(c / x, s / y); r += 0.010 * Math.max(0, c) ** 2 * Math.exp(-(((v - 0.24) / 0.11) ** 2)) + 0.012 * Math.max(0, -c) ** 2 * Math.exp(-(((v - 0.2) / 0.14) ** 2)) + 0.007 * Math.max(0, -c) ** 3 * Math.exp(-(((v - 0.5) / 0.05) ** 2)); return r; };
    const cap = Math.max(0, 1 - a / CAP) * Math.PI / 2, r = rr(u), sl = a < CAP ? 0 : (rr(Math.min(1, u + 0.02)) - rr(Math.max(0, u - 0.02))) / (0.04 * LEN);
    P.push(an, u, -r * Math.sin(cap) * 0.8); R.push(Math.max(0.0005, r * Math.cos(cap)), Math.cos(cap), -Math.sin(cap) - sl * Math.cos(cap));
    const back = -c * 0.5 + 0.5, len = (0.020 + 0.012 * step(0.05, 0.3, u) + 0.016 * back * step(0.3, 0.55, u)) * (1 - 0.62 * step(0.72, 0.99, u)); L.push(len);
    const light = 0.5 + 0.5 * Math.sin(an * 3 + u * 9), f = step(0.25, 0.75, u) * (0.25 + 0.5 * back); T.push(...[0, 1, 2].map(i => (tint[i] + (tip[i] - tint[i]) * f) * (0.94 + 0.12 * light)), 0.72 + 0.28 * step(0, 0.2, u)); UV.push(k / SEG * 5, u * LEN / 0.17);
    if (a < RINGS + CAP && k < SEG) { const i = a * (SEG + 1) + k, j = i + SEG + 1; I.push(i, i + 1, j, i + 1, j + 1, j); }
  }
  const g = new THREE.InstancedBufferGeometry(); g.instanceCount = (shells + 1) * 2; const put = (n, a, k) => g.setAttribute(n, new THREE.Float32BufferAttribute(a, k)); put('position', P, 3); put('aRad', R, 3); put('aLen', L, 1); put('aTint', T, 4); put('aUv', UV, 2); g.setIndex(I);
  const m = new THREE.Mesh(g, armFur()); m.customDepthMaterial = armShade(); m.frustumCulled = false; m.castShadow = true; return m;
}

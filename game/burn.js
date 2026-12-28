// Heat. Wheels that go fast or slide leave a glowing line that cools to char, with real
// flames, smoke and sparks that bounce. The graphics chip moves everything: once a flame or
// a spark is born nothing is worked out for it here, so it costs a headset almost nothing.
import * as THREE from '../vendor/three.module.min.js';
import { TUNE } from './skater.js?v=5';
const NOISE = 'float h21(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); } float vn(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h21(i),h21(i+vec2(1.,0.)),f.x),mix(h21(i+vec2(0.,1.)),h21(i+1.),f.x),f.y); }';
const { min, max, random } = Math, clamp = (v, a, b) => max(a, min(b, v)), rnd = (a, b) => a + (b - a) * random();

// a ring of small quads, each born with a dozen numbers
class Ring {
  constructor(scene, n, attrs, vertex, fragment, U, order) {
    const g = this.g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); g.instanceCount = 0; this.n = n; this.i = 0; this.a = attrs.map(k => { const a = new THREE.InstancedBufferAttribute(new Float32Array(n * 4).fill(-99), 4); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(k, a); return a; });
    const m = new THREE.ShaderMaterial({ uniforms: U, vertexShader: `uniform float uT; attribute vec4 ${attrs.join(', ')};\n` + vertex, fragmentShader: `uniform float uT;\n${NOISE}\n` + fragment, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendEquation: THREE.AddEquation });
    const mesh = this.mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false; mesh.renderOrder = order; mesh.userData.fx = true; scene.add(mesh);
  }
  add(...v) { const i = this.i++ % this.n; this.a.forEach((a, k) => { a.array.set(v[k], i * 4); a.addUpdateRange(i * 4, 4); a.needsUpdate = true; }); this.g.instanceCount = min(this.i, this.n); }
}

export class Burn {
  constructor(scene, fire, lite) {
    const U = this.U = { uT: { value: 0 } }; this.fire = fire; this.lite = lite; this.heat = 0; this.glow = 0; this.last = null; this.owed = this.smoke = this.owedS = 0; this.at = new THREE.Vector3();
    this.marks = new Ring(scene, lite ? 420 : 900, ['aA', 'aB', 'aN', 'aK'], `varying vec2 vQ; varying vec3 vP; varying vec4 vK; void main(){ float age=uT-aA.w; vQ=vec2(position.x,position.y); vK=vec4(age,aB.w,aK.x,aK.y); vec3 N=normalize(aN.xyz),p; if(aK.x<1.5){ vec3 d=aB.xyz-aA.xyz; vec3 s=normalize(cross(d,N)); p=mix(aA.xyz,aB.xyz,position.y*1.06-.03)+s*position.x*aN.w; } else { vec3 T=normalize(aB.xyz), B=cross(N,T); p=aA.xyz+(T*position.x+B*(position.y*2.-1.))*aN.w; vQ.y=position.y*2.-1.; } p+=N*(.006+.0015*fract(aA.w*7.)); vP=p; gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); if(age>18.||aA.y<-50.) gl_Position=vec4(2.,2.,2.,1.); }`,
      `varying vec2 vQ; varying vec3 vP; varying vec4 vK; void main(){ float age=vK.x, heat=vK.y; vec2 q=vP.xz+vP.y*.7; float n=vn(q*34.)*.62+vn(q*91.)*.38, m;
        if(vK.z<.5) m=smoothstep(.27,.10,abs(abs(vQ.x)-.74));                                   // two clean wheel lines
        else if(vK.z<1.5) m=smoothstep(1.,.72,abs(vQ.x))*(.62+.38*smoothstep(.35,.1,abs(abs(vQ.x)-.6)));      // a skid, smeared wide
        else { float r=length(vQ), a=atan(vQ.y,vQ.x); m=smoothstep(1.,.12,r+(vn(vec2(a*3.2+vK.w*9.,vK.w*31.))-.5)*.7*r)*1.15; }                  // a landing: a burst
        m=smoothstep(.16,.74,m*(.42+1.05*n)); if(m<.01) discard;
        float T=heat*exp(-age*(1.15+1.5*n)), coal=heat*step(.70,n)*exp(-age*.42)*(.6+.4*sin(uT*9.+n*60.)); vec3 g=vec3(3.4,.85,.10)*T+vec3(6.,4.4,2.1)*T*T*T*T+vec3(1.5,.24,.02)*coal*.8; float a=m*min(1.,.35+heat*.7)*.80*(1.-smoothstep(10.,18.,age)); vec3 c=g*m+vec3(.016,.012,.011)*a;
        gl_FragColor=vec4(c,a*(1.-min(T*.7,.8)));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`, U, 2);
    this.puffs = new Ring(scene, lite ? 90 : 240, ['aP', 'aV', 'aS'], `varying vec2 vQ; varying vec4 vS; void main(){ float t=uT-aP.w,u=t/aV.w; vQ=vec2(position.x,position.y*2.-1.); vS=vec4(u,aS.y,aS.z,t); bool f=aS.y<.5; vec3 c=aP.xyz+aV.xyz*(t-.5*t*u); c.y+=f?t*(.45+aS.z*.35):t*.55+t*t*.12; float s=aS.x*(f?(.55+.75*min(u*4.,1.))*(1.-.45*u):(.4+1.9*sqrt(u))); vec3 R=vec3(viewMatrix[0][0],viewMatrix[1][0],viewMatrix[2][0]), W=f?vec3(0.,1.,0.):vec3(viewMatrix[0][1],viewMatrix[1][1],viewMatrix[2][1]); vec2 k=vQ; if(!f){ float a=aS.z*6.28+t*.6; k=mat2(cos(a),sin(a),-sin(a),cos(a))*k; } vec3 p=c+R*k.x*s*(f?.62:1.)+W*(k.y+(f?.86:0.))*s; gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); if(u>1.||u<0.) gl_Position=vec4(2.,2.,2.,1.); }`,
      `varying vec2 vQ; varying vec4 vS; void main(){ float u=vS.x; if(vS.y<.5){ float y=vQ.y*.5+.5, n=vn(vec2(vQ.x*2.3+vS.z*37.,vQ.y*1.6-vS.w*7.+vS.z*11.))*.65+vn(vec2(vQ.x*5.+vS.z*17.,vQ.y*3.4-vS.w*12.))*.35; float w=.95*pow(1.-y,.62)*smoothstep(-.12,.16,y)+.02, d=1.-abs(vQ.x+(n-.5)*.7*y)/w; d-=n*(.35+1.1*y+.7*u); float a=smoothstep(0.,.42,d)*(1.-u*u)*smoothstep(0.,.06,vS.x+.03); if(a<.004) discard; vec3 c=mix(vec3(1.5,.13,.01),vec3(4.2,1.25,.12),smoothstep(.05,.45,d)); c=mix(c,vec3(6.5,4.1,1.5),smoothstep(.42,.9,d)*(1.-y*.6)); gl_FragColor=vec4(c*a,a*.86); }
        else { float r=length(vQ), n=vn(vQ*1.7+vS.z*23.+vS.w*.3)*.6+vn(vQ*4.1+vS.z*51.-vS.w*.4)*.4; float a=smoothstep(1.,.15,r+(n-.5)*.55)*smoothstep(0.,.12,u)*(1.-u)*(1.-u)*.34*n*1.6; if(a<.004) discard; gl_FragColor=vec4(mix(vec3(.62,.36,.26),vec3(.40,.34,.40),min(1.,u*2.))*a,a); }
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`, U, 4);
    this.bits = new Ring(scene, lite ? 160 : 420, ['aP', 'aV', 'aS'], `varying vec2 vQ; varying float vF; vec3 fly(float t){ float g=9.5, y0=aS.y, vy=aV.y, h=max(aP.y-y0,0.), th=(vy+sqrt(vy*vy+2.*g*h))/g; if(t<th) return aP.xyz+aV.xyz*t-vec3(0.,.5*g*t*t,0.); float s=t-th, v2=(g*th-vy)*.42, t2=2.*v2/g; vec3 q=aP.xyz+aV.xyz*th; q.y=y0; q.xz+=aV.xz*.62*s; if(s<t2) q.y+=v2*s-.5*g*s*s; else { float r=min(s-t2,.6*v2/g); q.y+=max(0.,.3*v2*r-.5*g*r*r); } return q; }
      void main(){ float t=uT-aP.w,u=t/aV.w; vF=(1.-u)*aS.x; vQ=vec2(position.x,position.y); vec3 a=fly(max(t-.03,0.)), b=fly(t); vec4 A=viewMatrix*vec4(a,1.),B=viewMatrix*vec4(b,1.); vec2 d=B.xy-A.xy; float l=length(d); d=l>1e-4?d/l:vec2(0.,1.); float w=.0035+.0009*-B.z; vec4 p=mix(A,B,position.y); p.xy+=vec2(-d.y,d.x)*position.x*w+d*(position.y*2.-1.)*w; gl_Position=projectionMatrix*p; if(u>1.||u<0.) gl_Position=vec4(2.,2.,2.,1.); }`,
      `varying vec2 vQ; varying float vF; void main(){ float a=(1.-abs(vQ.x))*vQ.y*min(1.,vF*2.2); gl_FragColor=vec4(mix(vec3(3.2,.6,.05),vec3(7.,4.8,2.),clamp(vF,0.,1.))*a,a*.1);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`, U, 5);
  }
  get t() { return this.U.uT.value; }
  flame(p, v, size, life = rnd(0.28, 0.55)) { this.puffs.add([p.x, p.y, p.z, this.t], [v.x, v.y, v.z, life], [size, 0, random(), 0]); }
  puff(p, v, size, life = rnd(0.8, 1.7)) { this.puffs.add([p.x, p.y, p.z, this.t], [v.x, v.y, v.z, life], [size, 1, random(), 0]); }
  sparks(p, v, n, spread = 1.6, bright = 1, floor = p.y - 0.03) { if (this.lite) n = Math.ceil(n * 0.5); for (let i = 0; i < n; i++) this.bits.add([p.x + rnd(-0.03, 0.03), p.y, p.z + rnd(-0.03, 0.03), this.t], [v.x + rnd(-spread, spread), v.y + rnd(0.2, spread * 1.3), v.z + rnd(-spread, spread), rnd(0.35, 0.95)], [bright, floor, 0, 0]); }
  scorch(p, n, r, heat) { const a = random() * 6.28; T.set(Math.cos(a), 0, Math.sin(a)); T.addScaledVector(n, -T.dot(n)).normalize(); this.marks.add([p.x, p.y, p.z, this.t], [T.x, T.y, T.z, heat], [n.x, n.y, n.z, r], [2, random(), 0, 0]); this.glow = max(this.glow, heat); this.at.copy(p); }

  event(e, s) {
    const n = s.ground.y > 0.2 ? s.ground : UP, base = B.copy(s.pos).addScaledVector(n, -TUNE.wheel);
    if (e.type === 'land' && e.power > 0.42) { const k = clamp((e.power - 0.35) * 1.5, 0.15, 1); this.scorch(base, n, 0.22 + k * 0.34, 0.45 + k * 0.6); V.copy(s.vel).multiplyScalar(0.35); this.sparks(base, V, 8 + k * 26, 1.1 + k * 1.7); for (let i = 0; i < 3 + k * 7; i++) { const a = random() * 6.28; W.set(Math.cos(a) * rnd(0.4, 1.3), 0.1, Math.sin(a) * rnd(0.4, 1.3)).addScaledVector(s.vel, 0.2); i % 2 ? this.puff(base, W, 0.12 + k * 0.1) : this.flame(P.copy(base).addScaledVector(W, 0.1), W, 0.07 + k * 0.13); } }
    if (e.type === 'pop') { P.copy(base).addScaledVector(s.dir, -0.38); this.scorch(P, n, 0.13, 0.7); this.sparks(P, V.copy(s.vel).multiplyScalar(0.3), 12, 1.2); }
    if (e.type === 'bail' && e.p) { this.sparks(e.p, V.copy(s.vel).multiplyScalar(0.5), 30, 2.4, 1, base.y - 0.4); if (e.why !== 'wall') this.scorch(base, n, 0.5, 0.9); }
    if (e.type === 'clack' && e.power > 0.25) this.sparks(e.p, V.copy(e.n).multiplyScalar(0.6), 5 + e.power * 14, 1.3);
    if (e.type === 'slap' && e.power > 0.62 && e.hand) { const h = e.hand; P.copy(h.pos).addScaledVector(h.n, -TUNE.hand + 0.004); this.scorch(P, h.n, 0.11, 0.35); }
  }
  update(s, dt) {
    this.U.uT.value += dt; const v = s.speed, g = s.grind; this.glow *= Math.exp(-dt * 5); let want = 0, skid = false;
    if (!s.off && s.grounded) { skid = !!s.slide || s.braking && v > 1.2; want = clamp((v - 6.2) / 4, 0, 0.85); if (skid) want = max(want, clamp(v / 4.5, 0, 1.1)); if (s.scrape > 0.3) want = max(want, 0.75); }
    this.heat += (want - this.heat) * (1 - Math.exp(-dt * (want > this.heat ? 9 : 5)));
    if (g && !g.stall) { P.copy(s.pos).addScaledVector(UP, -0.05); this.owed += dt * (60 + v * 14); const k = Math.floor(this.owed); this.owed -= k; if (k) this.sparks(P, V.copy(s.vel).multiplyScalar(0.55), k, 1.3, 1, P.y - 0.75); this.glow = max(this.glow, 0.55 + 0.2 * random()); this.at.copy(P); if (random() < dt * 14) this.flame(P, V, 0.06); }
    if (s.off || !s.grounded || this.heat < 0.06) { this.last = null; if (!g) this.fireAt(dt); return; }
    const n = s.ground; D.copy(s.dir).normalize(); P.copy(s.pos).addScaledVector(n, -TUNE.wheel).addScaledVector(D, s.scrape > 0.3 ? -0.4 : -0.2); this.at.copy(P); this.glow = max(this.glow, this.heat * (0.8 + 0.25 * random()));
    if (!this.last) this.last = P.clone(); else { const d = this.last.distanceTo(P); if (d > 1.2) this.last.copy(P); else if (d > (this.lite ? 0.16 : 0.09)) { this.marks.add([this.last.x, this.last.y, this.last.z, this.t], [P.x, P.y, P.z, this.heat], [n.x, n.y, n.z, skid ? 0.2 : 0.135], [skid ? 1 : 0, random(), 0, 0]); this.last.copy(P); } }
    // flames stand where the wheels have just been, so they trail out behind you
    this.owed += dt * this.heat * this.heat * (this.lite ? 46 : 120); let k2 = 0; while (this.owed > 1) { this.owed--; if (k2++ % 2) { W.crossVectors(D, n).normalize(); C.copy(P).addScaledVector(D, 0.43 + rnd(-0.03, 0.05)).addScaledVector(W, (random() < 0.5 ? -1 : 1) * rnd(0.10, 0.16)); V.copy(s.vel).multiplyScalar(rnd(0.72, 0.93)); this.flame(C, V, rnd(0.05, 0.09) + this.heat * 0.07, rnd(0.22, 0.4)); continue; } W.crossVectors(D, n).normalize(); C.copy(P).addScaledVector(W, (random() < 0.5 ? -1 : 1) * rnd(0.07, 0.12)).addScaledVector(D, rnd(-0.12, 0.25)); V.copy(s.vel).multiplyScalar(rnd(0.12, 0.42)); this.flame(C, V, rnd(0.06, 0.12) + this.heat * 0.09); }
    this.owedS += dt * (skid ? 26 : 5) * this.heat * (this.lite ? 0.5 : 1); while (this.owedS > 1) { this.owedS--; V.copy(s.vel).multiplyScalar(rnd(0.05, 0.3)); V.x += rnd(-0.2, 0.2); V.z += rnd(-0.2, 0.2); this.puff(P, V, rnd(0.08, 0.17)); }
    if (skid || s.scrape > 0.3) { this.smoke += dt * 90 * this.heat; const k = Math.floor(this.smoke); this.smoke -= k; if (k) this.sparks(random() < 0.5 ? P : C.copy(P).addScaledVector(D, 0.45), V.copy(s.vel).multiplyScalar(rnd(0.5, 1.1)), k, 1.2); }
    this.fireAt(dt);
  }
  fireAt() { const f = this.fire; if (f) f.set(this.at.x, this.at.y + 0.12, this.at.z, this.glow < 0.02 ? 0 : this.glow * (0.85 + 0.15 * Math.sin(this.t * 31) * Math.sin(this.t * 17.3))); }
}
const [B, C, D, P, T, V, W] = Array.from({ length: 7 }, () => new THREE.Vector3()), UP = new THREE.Vector3(0, 1, 0);

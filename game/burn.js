// Burnt rubber. Sliding wheels leave dark marks on the ground with a little tyre smoke, and
// metal on metal throws a few sparks. Nothing burns. The graphics chip moves everything: once
// a puff or a spark is born nothing is worked out for it here, so it costs a headset almost nothing.
import * as THREE from '../vendor/three.module.min.js';
import { TUNE } from './skater.js?v=26';
const NOISE = 'float h21(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); } float vn(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h21(i),h21(i+vec2(1.,0.)),f.x),mix(h21(i+vec2(0.,1.)),h21(i+1.),f.x),f.y); }';
const { min, max, random, abs } = Math, clamp = (v, a, b) => max(a, min(b, v)), rnd = (a, b) => a + (b - a) * random();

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
  constructor(scene, lite) {
    const U = this.U = { uT: { value: 0 } }; this.lite = lite; this.heat = 0; this.last = null; this.owed = this.owedS = 0;
    this.marks = new Ring(scene, lite ? 420 : 900, ['aA', 'aB', 'aN', 'aK'], `varying vec2 vQ; varying vec3 vP; varying vec4 vK; void main(){ float age=uT-aA.w; vQ=vec2(position.x,position.y); vK=vec4(age,aB.w,aK.x,aK.y); vec3 N=normalize(aN.xyz),p; if(aK.x<1.5||aK.x>2.5){ vec3 d=aB.xyz-aA.xyz; vec3 s=normalize(cross(d,N)); p=mix(aA.xyz,aB.xyz,aK.x>2.5?position.y:position.y*1.06-.03)+s*position.x*aN.w; } else { vec3 T=normalize(aB.xyz), B=cross(N,T); p=aA.xyz+(T*position.x+B*(position.y*2.-1.))*aN.w; vQ.y=position.y*2.-1.; } p+=N*(.006+.0015*fract(aA.w*7.)); vP=p; gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); if(age>40.||aA.y<-50.) gl_Position=vec4(2.,2.,2.,1.); }`,
      `varying vec2 vQ; varying vec3 vP; varying vec4 vK; void main(){ float age=vK.x, heat=vK.y; vec2 q=vP.xz+vP.y*.7; float n=vn(q*34.)*.62+vn(q*91.)*.38, m;
        if(vK.z<.5) m=smoothstep(.27,.10,abs(abs(vQ.x)-.74));                                   // two clean wheel lines
        else if(vK.z<1.5) m=smoothstep(1.,.72,abs(vQ.x))*(.62+.38*smoothstep(.35,.1,abs(abs(vQ.x)-.6)));      // a skid, smeared wide
        else if(vK.z>2.5){ float e=abs(vQ.x), k=(smoothstep(1.,.86,e)*.55+smoothstep(.7,.9,e)*smoothstep(1.,.92,e)*.3)*(.75+.5*n)*min(1.,heat)*(1.-smoothstep(26.,40.,age)); if(k<.01) discard; gl_FragColor=vec4(vec3(.17,.20,.32)*k,k);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        return; }      // a track pressed into snow
        else { float r=length(vQ), a=atan(vQ.y,vQ.x); m=smoothstep(1.,.12,r+(vn(vec2(a*3.2+vK.w*9.,vK.w*31.))-.5)*.7*r)*1.15; }                  // a landing: a burst
        m=smoothstep(.16,.74,m*(.42+1.05*n)); if(m<.01) discard;
        float a=m*min(1.,heat)*.72*(1.-smoothstep(24.,40.,age)); gl_FragColor=vec4(vec3(.014,.012,.013)*a,a);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`, U, 2);
    this.puffs = new Ring(scene, lite ? 90 : 240, ['aP', 'aV', 'aS'], `varying vec2 vQ; varying vec4 vS; void main(){ float t=uT-aP.w,u=t/aV.w; vQ=vec2(position.x,position.y*2.-1.); vS=vec4(u,aS.y,aS.z,t); bool f=aS.y<.5; vec3 c=aP.xyz+aV.xyz*(t-.5*t*u); c.y+=f?t*(.45+aS.z*.35):aS.y>1.5?-1.7*t*t:t*.55+t*t*.12; float s=aS.x*(f?(.55+.75*min(u*4.,1.))*(1.-.45*u):(.4+1.9*sqrt(u))); vec3 R=vec3(viewMatrix[0][0],viewMatrix[1][0],viewMatrix[2][0]), W=f?vec3(0.,1.,0.):vec3(viewMatrix[0][1],viewMatrix[1][1],viewMatrix[2][1]); vec2 k=vQ; if(!f){ float a=aS.z*6.28+t*.6; k=mat2(cos(a),sin(a),-sin(a),cos(a))*k; } vec3 p=c+R*k.x*s*(f?.62:1.)+W*(k.y+(f?.86:0.))*s; gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); if(u>1.||u<0.) gl_Position=vec4(2.,2.,2.,1.); }`,
      `varying vec2 vQ; varying vec4 vS; void main(){ float u=vS.x; { float r=length(vQ), n=vn(vQ*1.7+vS.z*23.+vS.w*.3)*.6+vn(vQ*4.1+vS.z*51.-vS.w*.4)*.4; float a=smoothstep(1.,.15,r+(n-.5)*.55)*smoothstep(0.,.12,u)*(1.-u)*(1.-u)*.26*n*1.6; if(a<.004) discard; if(vS.y>1.5) gl_FragColor=vec4(vec3(1.75,1.5,1.42)*min(1.,a*2.6),min(1.,a*2.6)); else gl_FragColor=vec4(mix(vec3(.62,.55,.52),vec3(.46,.43,.47),min(1.,u*2.))*a,a); }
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
  puff(p, v, size, life = rnd(0.8, 1.7)) { this.puffs.add([p.x, p.y, p.z, this.t], [v.x, v.y, v.z, life], [size, 1, random(), 0]); }
  sparks(p, v, n, spread = 1.6, bright = 1, floor = p.y - 0.03) { if (this.lite) n = Math.ceil(n * 0.5); for (let i = 0; i < n; i++) this.bits.add([p.x + rnd(-0.03, 0.03), p.y, p.z + rnd(-0.03, 0.03), this.t], [v.x + rnd(-spread, spread), v.y + rnd(0.2, spread * 1.3), v.z + rnd(-spread, spread), rnd(0.35, 0.95)], [bright, floor, 0, 0]); }
  spray(p, v, size, life = rnd(0.45, 1)) { if (this.water) this.water(p, v, size * 2.1, life, 0.9, 1); else this.puff(p, v, size, life); }      // the sea has its own drops
  puff(p, v, size, life) { this.puffs.add([p.x, p.y, p.z, this.t], [v.x, v.y, v.z, life], [size, 2, random(), 0]); }
  // on snow: a track behind you, and a plume from the edge you lean on
  carve(s, dt, me = this.mine ||= {}) {
    const n = s.ground, v = s.speed; if (s.off || !s.grounded || v < 0.4) { me.last = null; me.way = null; return; } P.copy(s.pos).addScaledVector(n, 0.07 - TUNE.wheel); D.copy(s.dir).normalize();
    if (!me.last) me.last = P.clone(); else { const d = me.last.distanceTo(P); if (d > 2.5) me.last.copy(P); else if (d > (this.lite ? 0.8 : 0.5) && !this.wet) { this.marks.add([me.last.x, me.last.y, me.last.z, this.t], [P.x, P.y, P.z, 1], [n.x, n.y, n.z, 0.17], [3, random(), 0, 0]); me.last.copy(P); } }
    const way = Math.atan2(-s.vel.x, -s.vel.z), bend = me.way == null ? 0 : Math.atan2(Math.sin(way - me.way), Math.cos(way - me.way)) / dt; me.way = way; me.lean = (me.lean || 0) + (bend - (me.lean || 0)) * min(1, dt * 9); const hard = clamp(abs(me.lean) * v / 9, 0, 1.6) + (s.braking || s.slide ? 1.2 : 0) + v * 0.012;
    me.owed = (me.owed || 0) + dt * 34 * hard * (this.lite ? 0.45 : 1); T.crossVectors(D, n).multiplyScalar(me.lean > 0 ? 1 : -1); while (me.owed > 1) { me.owed--; W.copy(P).addScaledVector(D, rnd(-0.5, 0.35)).addScaledVector(T, 0.13); V.copy(s.vel).multiplyScalar(rnd(0.45, 0.8)).addScaledVector(T, rnd(0.4, 2.2) * hard).addScaledVector(n, rnd(0.3, 1.5) * min(1.2, 0.35 + hard)); this.spray(W, V, rnd(0.05, 0.13) * (0.7 + hard * 0.5)); }
  }
  scorch(p, n, r, heat) { const a = random() * 6.28; T.set(Math.cos(a), 0, Math.sin(a)); T.addScaledVector(n, -T.dot(n)).normalize(); this.marks.add([p.x, p.y, p.z, this.t], [T.x, T.y, T.z, heat], [n.x, n.y, n.z, r], [2, random(), 0, 0]); }

  event(e, s) {
    if (this.snow) { P.copy(s.pos).addScaledVector(s.ground, 0.05 - TUNE.wheel); const k = e.type === 'land' ? clamp(e.power * 1.3, 0.25, 1.3) : e.type === 'pop' ? 0.35 : e.type === 'bail' ? 1.3 : 0; if (k) for (let i = 0; i < 4 + k * (this.lite ? 7 : 16); i++) { const a = random() * 6.28; V.set(Math.cos(a) * rnd(0.6, 2.2) * k, rnd(0.6, 2.4) * k, Math.sin(a) * rnd(0.6, 2.2) * k).addScaledVector(s.vel, 0.45); this.spray(P, V, rnd(0.07, 0.17) * (0.7 + k * 0.5)); } if (e.type === 'slap' && e.hand && !e.hand.on) { for (let i = 0; i < 5; i++) { V.set(rnd(-0.7, 0.7), rnd(0.4, 1.2), rnd(-0.7, 0.7)); this.spray(W.copy(e.hand.show).addScaledVector(UP, 0.03), V, rnd(0.03, 0.06)); } } return; }
    const n = s.ground.y > 0.2 ? s.ground : UP, base = B.copy(s.pos).addScaledVector(n, -TUNE.wheel);
    if (e.type === 'land' && e.power > 0.5) { const k = clamp((e.power - 0.45) * 1.5, 0.1, 1); this.scorch(base, n, 0.16 + k * 0.2, 0.25 + k * 0.4); for (let i = 0; i < 2 + k * 4; i++) { const a = random() * 6.28; W.set(Math.cos(a) * rnd(0.3, 0.9), 0.05, Math.sin(a) * rnd(0.3, 0.9)).addScaledVector(s.vel, 0.2); this.puff(base, W, 0.08 + k * 0.08, rnd(0.5, 1)); } }
    if (e.type === 'pop') { P.copy(base).addScaledVector(s.dir, -0.38); this.scorch(P, n, 0.09, 0.4); }
    if (e.type === 'bail' && e.p) this.sparks(e.p, V.copy(s.vel).multiplyScalar(0.5), 8, 1.6, 0.8, base.y - 0.4);
  }
  update(s, dt) {
    this.U.uT.value += dt; if (this.snow && !s.grind) return this.carve(s, dt); const v = s.speed, g = s.grind, skid = !s.off && s.grounded && (!!s.slide || s.braking) && v > 1.2, tail = !s.off && s.grounded && s.scrape > 0.3 && v > 0.8, want = skid ? clamp(v / 4, 0.35, 1) : 0;
    this.heat += (want - this.heat) * (1 - Math.exp(-dt * (want > this.heat ? 12 : 9)));
    if (g && !g.stall && v > 0.6) { P.copy(s.pos).addScaledVector(UP, -0.05); this.owed += dt * (10 + v * 6); const k = Math.floor(this.owed); this.owed -= k; if (k) this.sparks(P, V.copy(s.vel).multiplyScalar(0.55), k, 0.9, 0.8, P.y - 0.75); }
    const n = s.ground; D.copy(s.dir).normalize(); P.copy(s.pos).addScaledVector(n, -TUNE.wheel).addScaledVector(D, tail ? -0.4 : -0.2);
    if (tail) { this.owed += dt * v * 5; const k = Math.floor(this.owed); this.owed -= k; if (k) this.sparks(P, V.copy(s.vel).multiplyScalar(0.6), k, 0.8, 0.7); }
    if (s.off || !s.grounded || this.heat < 0.08) { this.last = null; return; }
    if (!this.last) this.last = P.clone(); else { const d = this.last.distanceTo(P); if (d > 1.2) this.last.copy(P); else if (d > (this.lite ? 0.16 : 0.09)) { this.marks.add([this.last.x, this.last.y, this.last.z, this.t], [P.x, P.y, P.z, this.heat], [n.x, n.y, n.z, 0.135], [0, random(), 0, 0]); this.last.copy(P); } }
    this.owedS += dt * 13 * this.heat * (this.lite ? 0.5 : 1); while (this.owedS > 1) { this.owedS--; V.copy(s.vel).multiplyScalar(rnd(0.05, 0.25)); V.x += rnd(-0.15, 0.15); V.z += rnd(-0.15, 0.15); this.puff(P, V, rnd(0.06, 0.12), rnd(0.6, 1.2)); }
  }
}
const [B, C, D, P, T, V, W] = Array.from({ length: 7 }, () => new THREE.Vector3()), UP = new THREE.Vector3(0, 1, 0);

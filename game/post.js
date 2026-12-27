// Glow and film grade for flat screens. The headset skips this and stays fast.
import * as THREE from '../vendor/three.module.min.js';
const VS = 'varying vec2 u; void main(){ u=uv; gl_Position=vec4(position.xy,0.,1.); }';
export class Post {
  constructor(renderer) {
    this.r = renderer; this.scene = new THREE.Scene(); this.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); this.quad.frustumCulled = false; this.scene.add(this.quad); this.on = true;
    const mat = (fragmentShader, uniforms) => new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader, uniforms, depthTest: false, depthWrite: false, toneMapped: false }), T = () => ({ value: null }), P = () => ({ value: new THREE.Vector2() });
    this.down = mat('varying vec2 u; uniform sampler2D t; uniform vec2 px; uniform float first; vec3 g(vec2 o){ vec3 c=min(texture2D(t,u+o*px).rgb,vec3(24.)); if(first>.5){ float l=max(c.r,max(c.g,c.b)); c*=smoothstep(1.5,3.4,l); c/=1.+l*.06; } return c; } void main(){ gl_FragColor=vec4(g(vec2(0.))*.2+(g(vec2(1.,1.))+g(vec2(-1.,1.))+g(vec2(1.,-1.))+g(vec2(-1.,-1.)))*.125+(g(vec2(2.,0.))+g(vec2(-2.,0.))+g(vec2(0.,2.))+g(vec2(0.,-2.)))*.075,1.); }', { t: T(), px: P(), first: { value: 0 } });
    this.up = mat('varying vec2 u; uniform sampler2D t,b; uniform vec2 px; void main(){ vec3 c=texture2D(t,u).rgb*4.; for(int i=0;i<4;i++){ float a=float(i)*1.5708; c+=texture2D(t,u+vec2(cos(a),sin(a))*px*1.4).rgb*2.; c+=texture2D(t,u+vec2(cos(a+.785),sin(a+.785))*px*1.8).rgb; } gl_FragColor=vec4(c/16.*.78+texture2D(b,u).rgb,1.); }', { t: T(), b: T(), px: P() });
    this.last = new THREE.ShaderMaterial({ vertexShader: VS, depthTest: false, depthWrite: false, uniforms: { t: T(), b: T(), k: { value: 0.05 }, asp: { value: 1 }, n: { value: 0 } }, fragmentShader: 'varying vec2 u; uniform sampler2D t,b; uniform float k,asp,n; void main(){ vec2 q=u-.5; vec3 c=texture2D(t,u).rgb+texture2D(b,u).rgb*k; c*=1.-dot(q,q)*.42; float l=dot(c,vec3(.3,.55,.15)); c=mix(vec3(l),c,1.08); gl_FragColor=vec4(c,1.);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\ngl_FragColor.rgb+=(fract(sin(dot(gl_FragCoord.xy+n,vec2(12.9898,78.233)))*43758.5453)-.5)/200.; }' });
    this.size(4, 4, 1);
  }
  size(w, h, pr) { w = Math.max(4, Math.round(w * pr)); h = Math.max(4, Math.round(h * pr)); if (w === this.w && h === this.h) return; this.w = w; this.h = h; this.rt?.dispose(); this.mips?.forEach(m => m.dispose()); const o = { type: THREE.HalfFloatType, depthBuffer: false }; this.rt = new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, samples: 4 }); this.mips = []; for (let i = 0; i < 6; i++) { w = Math.max(2, w >> 1); h = Math.max(2, h >> 1); this.mips.push(new THREE.WebGLRenderTarget(w, h, o)); } this.ups = this.mips.slice(0, -1).map(m => new THREE.WebGLRenderTarget(m.width, m.height, o)); }
  pass(mat, target) { this.quad.material = mat; this.r.setRenderTarget(target); this.r.render(this.scene, this.cam); }
  render(scene, camera) {
    if (!this.on) { this.r.setRenderTarget(null); this.r.render(scene, camera); return; } const r = this.r, auto = r.shadowMap.autoUpdate;
    r.setRenderTarget(this.rt); r.render(scene, camera); r.shadowMap.autoUpdate = false; let src = this.rt, d = this.down.uniforms, u = this.up.uniforms;
    this.mips.forEach((m, i) => { d.t.value = src.texture; d.px.value.set(1 / src.width, 1 / src.height); d.first.value = i ? 0 : 1; this.pass(this.down, m); src = m; });
    for (let i = this.ups.length - 1; i >= 0; i--) { u.t.value = src.texture; u.px.value.set(1 / src.width, 1 / src.height); u.b.value = this.mips[i].texture; this.pass(this.up, this.ups[i]); src = this.ups[i]; }
    const f = this.last.uniforms; f.t.value = this.rt.texture; f.b.value = src.texture; f.n.value = (f.n.value + 1) % 61; this.pass(this.last, null); r.shadowMap.autoUpdate = auto;
  }
}

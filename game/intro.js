// The logo: a skateboard flips over and turns out to be a duck. It plays once on the way into the game, on a screen and in the headset.
import * as THREE from '../vendor/three.module.min.js';
import { drawLogo, LAST } from './logo.js?v=23';
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), { exp, sin, min, PI } = Math, calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
// it springs in, turns over in one second, then stays for three and bops
export const WAIT = 0.35, FLIP = 1, LAND = WAIT + FLIP, END = LAND + 3, OUT = 0.45, NOTES = [WAIT, WAIT + FLIP / 2, LAND], QUACKS = [LAND + 0.7, LAND + 1.9], BOP = 0.6;
// what the logo looks like t seconds in: how far over (0 the board, LAST the duck), how stretched, how high, how tilted
export function pose(t) {
  const o = { u: calm ? LAST : clamp((t - WAIT) / FLIP, 0, 1) * LAST, x: 1, y: 1, up: 0, tilt: 0 }; if (calm) return o; const a = min(1, t / 0.3), k = 1 - (1 - a) ** 3 * (1 - 2.2 * a); let s = 0;
  { const b = clamp((t - WAIT) / FLIP, 0, 1); o.up = 0.4 * b * (1 - b); } { const u = t - LAND; if (u > 0) { s -= 0.10 * exp(-u * 5) * sin(u * 13); const w = clamp((u - 0.25) / 0.6, 0, 1) * clamp((END - t) / 0.3, 0, 1); s += 0.022 * w * sin(u * PI * 2 / BOP); o.tilt = 0.035 * w * sin(u * PI / BOP); o.up += 0.012 * w * (1 - Math.cos(u * PI * 2 / BOP)); } }      // a small squash as it lands, then a gentle bop, left and right
  for (const q of QUACKS) { const u = t - q; if (u > 0 && u < 0.5) s += 0.08 * sin(min(1, u / 0.42) * PI); } o.x = k * (1 - s * 0.7); o.y = k * (1 + s); return o;       // it stretches up to quack
}
export class Intro {
  constructor(rig, eye, renderer) {
    this.t = -1; this.on = false; this.seen = {}; this.box = document.getElementById('intro'); this.pic = this.box.firstElementChild; this.g = this.pic.getContext('2d'); this.renderer = renderer; this.tex = new THREE.CanvasTexture(this.pic); this.tex.colorSpace = THREE.SRGBColorSpace; this.tex.anisotropy = 4;
    const mat = o => new THREE.MeshBasicMaterial({ transparent: true, depthTest: false, depthWrite: false, toneMapped: false, fog: false, ...o });
    this.dark = new THREE.Mesh(new THREE.SphereGeometry(20, 24, 12), mat({ color: '#1b2036', side: THREE.BackSide })); this.logo = new THREE.Mesh(new THREE.PlaneGeometry(1.35, 1.35), mat({ map: this.tex })); this.hold = new THREE.Group(); this.hold.add(this.logo); this.logo.position.z = -2.4;
    this.dark.renderOrder = 900; this.logo.renderOrder = 901; for (const m of [this.dark, this.logo]) m.frustumCulled = false; this.dark.visible = this.hold.visible = false; eye.add(this.dark); rig.add(this.hold);
    const skip = e => { if (!this.on || this.xr) return; e.stopPropagation(); if (e.cancelable) e.preventDefault(); if (this.t > 0.35 && !e.repeat) this.t = Math.max(this.t, END); }; for (const k of ['pointerdown', 'mousedown', 'keydown']) addEventListener(k, skip, true);
  }
  // in the headset it is dark from the very first moment
  cover() { if (this.seen.xr) return; this.dark.visible = true; this.dark.material.opacity = 1; }
  start(xr, sound) { const k = xr ? 'xr' : 'play'; if (this.seen[k]) return this.stop(); this.seen[k] = this.on = true; this.xr = xr; this.sound = sound; this.t = 0; this.n = this.said = 0; this.free = this.placed = false; this.u = -1; const w = xr ? 768 : Math.min(1120, Math.round(Math.min(560, Math.min(innerWidth, innerHeight) * 0.62) * Math.min(2, devicePixelRatio || 1))); if (this.pic.width !== w) { this.pic.width = this.pic.height = w; this.tex.dispose(); } this.box.hidden = xr; this.box.style.opacity = 1; this.dark.visible = this.hold.visible = xr; this.show(0); }
  stop() { this.on = false; this.t = -1; this.box.hidden = true; this.dark.visible = this.hold.visible = false; }
  show(t) {
    const p = pose(t), f = clamp(1 - (t - END) / OUT, 0, 1), g = this.g, w = this.pic.width; if (p.u !== this.u) { this.u = p.u; g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, w, w); g.translate(w / 2, w / 2); drawLogo(g, w * 0.49, p.u); if (this.xr) this.tex.needsUpdate = true; }
    if (this.xr) { this.logo.scale.set(p.x, p.y, 1); this.logo.position.y = p.up * 1.35 - (1 - p.y) * 0.5; this.logo.rotation.z = p.tilt; this.logo.material.opacity = f * f; this.dark.material.opacity = f; }
    else { this.pic.style.transform = `translateY(${-p.up * 100}%) rotate(${-p.tilt}rad) scale(${p.x},${p.y})`; this.box.style.opacity = f; }
  }
  // true while the game should wait. head: where the headset is
  update(dt, head) {
    if (this.t < 0) return false; this.t += dt; if (this.xr) { // straight ahead of you, turning slowly along if you look away. Any button goes on
      const yaw = Math.atan2(2 * (head.q.w * head.q.y + head.q.x * head.q.z), 1 - 2 * (head.q.y ** 2 + head.q.x ** 2)), d = Math.atan2(sin(yaw - this.hold.rotation.y), Math.cos(yaw - this.hold.rotation.y)); this.hold.rotation.y += d * (this.placed ? min(1, dt * 1.6) : 1); this.hold.position.set(head.p.x, head.p.y - 0.05, head.p.z); this.placed = true;
      const s = this.renderer.xr.getSession(), hit = [...s?.inputSources || []].some(i => i.gamepad?.buttons.some((b, n) => n !== 2 && b.pressed)); if (!hit) this.free = true; else if (this.free && this.t > 0.35) this.t = Math.max(this.t, END); }
    if (this.t < END) { while (this.n < NOTES.length && this.t >= NOTES[this.n]) this.sound?.event({ type: 'logo', n: this.n++ }); while (this.said < QUACKS.length && this.t >= QUACKS[this.said]) this.sound?.event({ type: 'quack', power: this.said ? 0.8 : 1, n: this.said++ }); }
    if (this.t >= END + OUT) { this.stop(); return false; } this.show(this.t); this.on = this.t < END; return this.on;
  }
}

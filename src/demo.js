// The demo rider. Each line is a start point plus a list of hand moves; the ride
// itself is the real physics, so nothing here is an animation of the board.
import { Vector3 } from '../vendor/three.module.min.js';
const v = (x, y, z) => new Vector3(x, y, z), E = Math.PI / 2;
const chase = (back, up, side = 0, ahead = 0.6) => (s, c) => { const f = s.heading(H); c.p.copy(s.pos).addScaledVector(f, -back).add(v(-f.z * side, up, f.x * side)); c.at.copy(s.pos).addScaledVector(f, ahead); c.at.y += 0.35; c.ease = 5; };
const fixed = (x, y, z, dy = 0.35) => (s, c) => { c.p.set(x, y, z); c.at.copy(s.pos); c.at.y += dy; c.ease = 9; };
const track = (dx, dy, dz, lx = 0) => (s, c) => { c.p.copy(s.pos).add(v(dx, 0, dz)); c.p.y = Math.max(dy, s.pos.y * 0.5 + dy); c.at.copy(s.pos); c.at.x += lx; c.at.y += 0.32; c.ease = 8; };
const H = new Vector3();

export const LINES = [
  { name: 'Push with your hands', secs: 5.6, at: { x: -15.5, z: 8.2, yaw: -E }, fov: 44, cam: track(0.9, 0.7, 2.9, 0.35),
    run(t, d, s, once) { if (t > 0.5 && t < 3.0) d.push(Math.floor((t - 0.5) / 0.62) % 2); if (t > 3.45) once('pop', () => d.pop(0.7)); if (!s.supported && s.airT > 0.2) once('flip', () => d.flick('kickflip')); } },
  { name: 'Slam to pop, then grind', secs: 4.2, at: { x: 8, z: 13, yaw: 0, speed: 4.3 }, fov: 46, cam: (s, c) => { c.p.set(5.2, 0.75, Math.min(7.6, Math.max(1.6, s.pos.z * 0.75))); c.at.copy(s.pos); c.at.y += 0.3; c.ease = 7; },
    run(t, d, s, once) { if (s.pos.z < 9.7) once('pop', () => d.pop(0.3)); d.crouchTo = s.grind ? 0.09 : 0; if (s.pos.z < 0.9 && s.supported) once('p', () => d.push(1)); } },
  { name: 'Kicker, 360 flip, pool', secs: 3.5, at: { x: 13.4, z: -2.6, yaw: E, speed: 3.6 }, fov: 50, cam: (s, c) => { c.p.set(Math.max(-3.4, Math.min(4.6, s.pos.x * 0.6 - 0.4)), 1.0, 0.75); c.at.copy(s.pos); c.at.y += 0.2; c.ease = 7; },
    run(t, d, s, once) { if (t < 0.9) d.push(Math.floor(t / 0.5) % 2); if (s.pos.x < 5.9) once('pop', () => d.pop(0.7)); if (!s.supported && s.pos.x < 5.0 && s.airT > 0.16) once('flip', () => d.flick('tre')); } },
  { name: 'Carve the deep end', secs: 5.4, at: { x: 0.8, z: 4.4, yaw: 0.75, speed: 4.6 }, fov: 46, cam: (s, c) => { c.p.set(-2.2 + 0.5 * (s.pos.x + 6), 1.0, -6.1); c.at.copy(s.pos); c.at.y += 0.15; c.ease = 7; },
    run(t, d, s, once) { if (s.pos.y < -0.9 && s.supported) d.push(t % 1.1 < 0.55 ? 0 : 1); d.leanTo = t > 1.5 && t < 4.6 ? 0.13 : 0; d.lookTo.x = s.pos.y > 0 && !s.supported ? -0.3 : 0; } },
  { name: 'Air out and grab it', secs: 3.4, at: { x: -6.9, y: -2.4, z: -2.2, yaw: 0.04, speed: 8.3 }, fov: 46, cam: fixed(-3.9, 0.55, -5.6, 0.12),
    run(t, d, s) { const up = !s.supported && t > 0.3; d.grab(1, up && s.vel.y > -3.0, 0.02); d.lookTo.x = up ? -0.25 : 0; } },
  { name: 'Handplant on the coping', secs: 3.9, at: { x: -9.6, y: -2.2, z: -3.2, yaw: 0.12, speed: 7.2 }, fov: 44, cam: fixed(-6.6, 0.5, -5.2, 0.12),
    run(t, d, s, once) { if (!s.supported && s.pos.y > 0.16 && s.vel.y < 1.1 && t > 0.3) once('plant', () => { const h = s.toWorldDir(v(0.3, 0, -0.5), v(0, 0, 0)); d.reach(1, v(s.pos.x + h.x, 0, Math.min(-7.5, s.pos.z + h.z)), true); this.t0 = t; }); if (d.h[1].target && d.h[1].stiff) { const k = t - this.t0; d.h[1].press = k < 0.45 ? 0.45 : 0; d.grab(0, true, 0.1); d.lookTo.x = -0.35; if (k > 1.5) { d.reach(1, null); d.grab(0, false); s.vel.z += 1.4; d.lookTo.x = 0; } } } },
  { name: 'Slap every duck', secs: 4.4, at: { x: 9.3, z: 13.2, yaw: 0, speed: 1.2 }, fov: 54, cam: chase(2.0, 0.85, 0.8),
    run(t, d, s, once) { if (t > 0.1 && t < 1.9) d.push(Math.floor(t / 0.62) % 2); const k = s.ducks[0]; if (!k.hit && k.pos.distanceTo(s.headW) < 1.35) d.reach(0, k.pos); else if (d.h[0].target) d.reach(0, null); if (s.pos.z < 0) once('pop', () => d.pop(0.9)); if (!s.supported && s.airT > 0.2 && s.airT < 0.75) d.grab(1, true, -0.24); else d.grab(1, false); } },
];

export class Demo {
  constructor(skater, driver, lines = LINES) { this.s = skater; this.d = driver; this.lines = lines; this.i = -1; this.cam = { p: v(0, 2, 0), at: v(0, 0, 0), ease: 8 }; this.next(); }
  next() {
    this.i = (this.i + 1) % this.lines.length; this.t = 0; this.done = new Set(); const L = this.lines[this.i], d = this.d;
    d.lookBase = -0.12; for (const h of d.h) Object.assign(h, { clip: null, hold: false, target: null, stiff: null, grab: false }); Object.assign(d, { leanTo: 0, backTo: 0, crouchTo: 0, lean: 0, back: 0 }); d.lookTo.set(0, 0, 0);
    this.s.autoTurn = true; this.s.reset(L.at); if (L.at.y) { this.s.grounded = false; } this.s.fresh = true; this.cut = true;
    for (const k of this.s.ducks) { k.hit = 0; k.pos.copy(k.home); } this.s.duckCount = 0;
  }
  get fov() { return this.line.fov || 50; }
  get line() { return this.lines[this.i]; }
  update(dt) {
    this.t += dt; if (this.t > this.line.secs) this.next();
    this.line.run(this.t, this.d, this.s, (k, f) => { if (!this.done.has(k)) { this.done.add(k); f(); } });
    this.s.update(dt, this.d.update(dt)); this.line.cam(this.s, this.cam);
  }
}

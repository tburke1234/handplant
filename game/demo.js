// The demo rider. Each line is a start point plus a list of wishes; the ride
// itself is the real physics, so nothing here is an animation of the board.
import { Vector3 } from '../vendor/three.module.min.js';
const v = (x, y, z) => new Vector3(x, y, z), W = Math.PI / 2, H = new Vector3();
const beside = (dx, dy, dz, ahead = 0.5, up = 0.36) => (s, c) => { c.p.copy(s.pos).add(v(dx, 0, dz)); c.p.y = Math.max(s.pos.y, 0) * 0.55 + dy; c.at.copy(s.pos).addScaledVector(s.heading(H), ahead); c.at.y += up; c.ease = 8; };
const from = (x, y, z, up = 0.35, ease = 9) => (s, c) => { c.p.set(x, y, z); c.at.copy(s.pos); c.at.y += up; c.ease = ease; };
const chase = (back, high, side = 0, ahead = 0.8) => (s, c) => { const f = s.heading(H); c.p.copy(s.pos).addScaledVector(f, -back).add(v(-f.z * side, high, f.x * side)); c.at.copy(s.pos).addScaledVector(f, ahead); c.at.y += 0.45; c.ease = 6; };

export const LINES = [
  { name: 'Stand on your hands, push with one', secs: 5.6, at: { x: 21.5, z: 9.4, yaw: W }, fov: 40, cam: beside(-1.5, 0.62, -2.7, 0.35),
    run(t, d, s, once) { d.drive = t > 0.7 && t < 3.3; if (t > 3.75) once('p', () => d.pop(0.85)); if (!s.supported && s.airT > 0.1) once('f', () => d.flick('kick')); } },
  { name: 'Grind the rail, flip out', secs: 3.6, at: { x: 9.6, z: 7.2, yaw: W, speed: 5.4 }, fov: 42, cam: (s, c) => { c.p.set(Math.min(6, Math.max(-2, s.pos.x * 0.8 - 0.6)), 0.7, 4.3); c.at.copy(s.pos); c.at.y += 0.34; c.ease = 7; },
    run(t, d, s, once) { if (s.pos.x < 6.6) once('p', () => d.pop(0.36)); d.aim = s.grind && s.grind.t > 0.45 ? [0, -1] : [0, 0]; if (s.grind && s.pos.x < -0.9) once('o', () => d.pop(0.7)); if (this.done?.has('o') && !s.supported && s.airT > 0.08) once('f', () => d.flick('varial')); } },
  { name: 'Kicker, 360 flip, into the pool', secs: 3.4, at: { x: 13.0, z: -1, y: 0, yaw: W, speed: 8.2 }, fov: 46, cam: (s, c) => { c.p.set(Math.max(-5, Math.min(6.4, s.pos.x * 0.62)), 1.0 + Math.max(0, s.pos.y) * 0.3, 4.6); c.at.copy(s.pos); c.at.y += 0.25; c.ease = 8; },
    run(t, d, s, once) { if (s.pos.x < 8.7) once('p', () => d.pop(0.6)); if (!s.supported && this.done?.has('p') && s.airT > 0.12) { once('f', () => d.flick('varial')); if (s.airT > 0.27) once('g', () => d.flick('varial')); } } },
  { name: 'Float a Method out of the deep end', secs: 3.6, at: { x: -9.4, y: -2.5, z: 1.4, yaw: 0.06, speed: 8.4 }, fov: 44, cam: (s, c) => { c.p.set(-5.4, 0.55 + Math.max(-0.5, s.pos.y * 0.3), Math.max(-3.2, s.pos.z * 0.5 - 0.4)); c.at.copy(s.pos); c.at.y += 0.2; c.ease = 8; },
    run(t, d, s) { d.grab(!s.supported && t > 0.3 && s.vel.y > -2.6 && s.pos.y > -0.1 ? 'Method' : null); } },
  { name: 'Handplant', secs: 3.6, at: { x: -6, z: -9.2, yaw: 0, speed: 7.0 }, fov: 42, cam: from(-3.1, 2.25, -12.2, 0.3),
    run(t, d, s) { d.hang(!s.supported && s.pos.y > 1.9 && t < 2.6); } },
  { name: 'Wallride', secs: 3.2, at: { x: 20.6, z: 11.6, yaw: Math.PI * 0.79, speed: 8.4 }, fov: 50, cam: (s, c) => { c.p.set(Math.max(8.5, s.pos.x - 1.4), 1.15, 11.2); c.at.copy(s.pos); c.at.y += 0.2; c.ease = 7; },
    run(t, d, s) { d.steer = s.wallT > 0.25 ? -0.35 : 0; } },
  { name: 'Clear the stairs with no hands', secs: 3.2, at: { x: 17.6, y: 1, z: -14.6, yaw: Math.PI, speed: 5.4 }, fov: 44, cam: from(20.4, 0.75, -4.4, 0.45),
    run(t, d, s, once) { if (s.pos.z > -9.6) once('p', () => d.pop(0.85)); d.letGo = !s.supported && s.airT > 0.08 && s.pos.y > 0.95 ? 'Superman' : null; } },
  { name: 'Backflip off the wave', secs: 4.0, at: { x: 2.4, z: -8.6, yaw: 0, speed: 8.6 }, fov: 48, cam: (s, c) => { c.p.set(5.6, 1.5 + Math.max(0, s.pos.y - 1) * 0.3, -9.6); c.at.copy(s.pos); c.at.y += 0.35; c.ease = 8; },
    run(t, d, s, once) { if (!s.supported && s.airT > 0.1) once('b', () => d.body(1)); } },
];
export class Demo {
  constructor(skater, driver, lines = LINES) { this.s = skater; this.d = driver; this.lines = lines; this.i = -1; this.cam = { p: v(0, 2, 0), at: v(0, 0, 0), ease: 8 }; }
  next() {
    this.i = (this.i + 1) % this.lines.length; this.t = 0; const L = this.line; L.done = new Set(); this.d.clear(); this.s.autoTurn = true; this.s.reset(L.at); if (L.at.y < 0) this.s.grounded = false; this.cut = true;
    for (const k of this.s.ducks) { k.hit = 0; k.pos.copy(k.home); } this.s.duckCount = 0;
  }
  get fov() { return this.line.fov || 50; }
  get line() { return this.lines[this.i]; }
  update(dt) {
    this.t += dt; if (this.t > this.line.secs) this.next(); const L = this.line;
    L.run(this.t, this.d, this.s, (k, f) => { if (!L.done.has(k)) { L.done.add(k); f(); } }); this.s.update(dt, this.d.update(dt)); L.cam(this.s, this.cam);
  }
}

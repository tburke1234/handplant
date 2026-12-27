// Moves a pretend head and pair of hands for people without a headset (and for
// the demo rider). It never touches the board: it just sweeps, slams and flicks
// its hands and lets skater.js work out what that does.
import { Vector3, Quaternion, Euler } from '../vendor/three.module.min.js';
import { TUNE } from './skater.js';

const HEAD = 1.5, GROUND = HEAD - TUNE.eye;
const lerp = (a, b, t) => a + (b - a) * t, ease = t => t * t * (3 - 2 * t), clamp01 = t => Math.max(0, Math.min(1, t));
// [seconds, out, height above ground, forward]
const CLIPS = {
  push: [[0, null], [0.1, 0.38, 0.17, 0.4], [0.17, 0.38, 0.05, 0.46], [0.41, 0.4, 0.0, -0.4, 'line'], [0.47, 0.42, 0.2, -0.5, 'line'], [0.66, null]],
  slam: [[0, null], [0.1, 0.34, 0.42, 0.12], [0.26, 0.34, -0.12, 0.06, 'line'], [0.34, 0.36, 0.06, 0], [0.55, null]],
  kickflip: [[0, null], [0.06, 0.2, 0.5, 0.2], [0.18, 0.75, 0.6, 0.15, 'line'], [0.42, null]],
  shove: [[0, null], [0.06, 0.34, 0.5, 0.0], [0.18, 0.36, 0.55, 0.55, 'line'], [0.42, null]],
  fsshove: [[0, null], [0.06, 0.34, 0.5, 0.5], [0.18, 0.4, 0.5, -0.1, 'line'], [0.42, null]],
  tre: [[0, null], [0.06, 0.34, 0.3, 0.2], [0.19, 0.4, 0.92, 0.2, 'line'], [0.45, null]],
};
export class Driver {
  constructor(skater) {
    this.s = skater; this.t = 0; this.lean = 0; this.leanTo = 0; this.back = 0; this.backTo = 0; this.crouch = 0; this.crouchTo = 0; this.look = new Euler(0, 0, 0, 'YXZ'); this.lookTo = new Vector3();
    this.input = { head: { p: new Vector3(0, HEAD, 0), q: new Quaternion() }, hands: [-1, 1].map(() => ({ p: new Vector3(), q: new Quaternion(), trigger: false, grip: false, stick: [0, 0], valid: true })) };
    this.h = [-1, 1].map(side => ({ side, clip: null, t: 0, hold: false, target: null, grab: false, pos: this.rest(side, new Vector3()), from: new Vector3(), rot: new Euler() }));
    skater.calibrate({ x: 0, y: HEAD, z: 0 });
  }
  rest(side, out) {
    const v = this.s.speed || 0, air = !this.s.supported, spread = air ? 0.16 : Math.min(v * 0.02, 0.1);
    return out.set(side * (0.36 + spread), GROUND + 0.23 + (air ? 0.2 : 0) + Math.sin(this.t * 2.2 + side) * 0.015, -0.17 - side * 0.1);
  }
  play(i, name) { const h = this.h[i]; h.clip = CLIPS[name]; h.name = name; h.t = 0; h.from.copy(h.pos); h.target = null; }
  busy(i) { return !!this.h[i].clip; }
  push(i) { if (!this.busy(i)) this.play(i, 'push'); }
  pop(power = 1) { this.power = power; this.play(0, 'slam'); this.play(1, 'slam'); }
  flick(kind) { const i = kind === 'heelflip' ? 1 : 0; this.h[i].trick = kind; this.play(i, kind === 'heelflip' ? 'kickflip' : kind); }
  grab(i, on, along = 0) { this.h[i].grab = on; this.h[i].along = along; }
  reach(i, world, grip = false) { const h = this.h[i]; h.target = world ? world.clone() : null; h.reachGrip = grip; h.clip = null; h.stiff = null; h.press = 0; }

  update(dt) {
    this.t += dt; const k = 1 - Math.exp(-dt * 9);
    this.lean += (this.leanTo - this.lean) * k; this.back += (this.backTo - this.back) * k; this.crouch += (this.crouchTo - this.crouch) * (1 - Math.exp(-dt * 14));
    this.look.x += (this.lookTo.x + (this.lookBase || 0) - this.look.x) * k; this.look.y += (this.lookTo.y - this.look.y) * k; this.look.z = -this.lean * 0.7;
    const slam = this.h.every(h => h.name === 'slam' && h.clip) && this.h[0].t > 0.1 && this.h[0].t < 0.3 ? 0.05 : 0;
    const { head, hands } = this.input;
    head.p.set(this.s.feet.x + this.lean, HEAD - this.crouch - slam, this.s.feet.z + this.back); head.q.setFromEuler(this.look);
    this.h.forEach((h, i) => {
      const o = hands[i]; let flat = 0.25; o.trigger = false; o.grip = false; o.trick = null; this.rest(h.side, R);
      if (h.clip) {
        h.t += dt; let a = 0; while (a < h.clip.length - 1 && h.clip[a + 1][0] <= h.t) a++;
        if (a === h.clip.length - 1) h.clip = null;
        else {
          const at = (f, out) => f[1] == null ? out.copy(a === 0 && f === h.clip[0] ? h.from : R) : out.set(h.side * f[1], GROUND + f[2] * (h.name === 'slam' ? lerp(0.55, 1, this.power) : 1), -f[3]);
          const f0 = h.clip[a], f1 = h.clip[a + 1], u = (h.t - f0[0]) / (f1[0] - f0[0]);
          at(f0, K0); at(f1, K1); h.pos.lerpVectors(K0, K1, f1[4] ? u : ease(u));
          if (h.name === 'push' || h.name === 'slam') flat = 1; else { o.trigger = h.t > 0.09 && h.t < 0.3; if (o.trigger && h.trick) { o.trick = h.trick; h.trick = null; } }
          if (h.hold && h.name === 'push' && h.t > 0.4) h.clip = null;
        }
      }
      if (!h.clip) {
        let rate = 7;
        if (h.target) {
          // once a planted hand lands, the arm goes stiff and the body hangs off it; press > 0 straightens the arm
          if (h.reachGrip && this.s.hands[i].touch && !h.stiff) h.stiff = h.pos.clone();
          if (h.stiff) { h.stiff.y -= h.press * dt; R.copy(h.stiff); rate = 60; } else this.s.toLocal(h.target, R);
          o.grip = h.reachGrip; flat = 1; if (!h.stiff) rate = 24;
        }
        else if (h.grab) { P.copy(this.s.pos).addScaledVector(this.s.up, 0.02).addScaledVector(this.s.dir, h.along); this.s.toLocal(P, R); R.x += h.side * 0.13; o.grip = true; rate = 22; flat = 0.7; }
        else if (h.hold) { R.set(h.side * 0.52, GROUND + 0.02, 0.02); flat = 1; rate = 13; }
        h.pos.lerp(R, 1 - Math.exp(-dt * rate));
      }
      o.p.copy(h.pos);
      h.rot.set(-0.15 + (flat > 0.9 ? 0.25 : 0), -h.side * 0.12, h.side * lerp(0.5, 1.5, flat)); o.q.setFromEuler(h.rot);
    });
    return this.input;
  }
}
const R = new Vector3(), K0 = new Vector3(), K1 = new Vector3(), P = new Vector3();

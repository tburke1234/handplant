// A pretend head and pair of hands for anyone without a headset, and for the demo
// rider. Keys and taps become wishes; this moves the arms so it all looks alive.
import { Vector3, Quaternion, Euler } from '../vendor/three.module.min.js';
import { TUNE } from './skater.js?v=3';

const HEAD = 1.5, UP = new Vector3(0, 1, 0), Z = new Vector3(0, 0, 1);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), ease = t => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); }, mix = (a, b, t) => a + (b - a) * t;
// one push: [seconds, along, out from the board, height above the ground]
const STROKE = [[0, null], [0.12, 0.36, 0.3, 0.2], [0.17, 0.38, 0.31, 0.05], [0.4, -0.4, 0.31, 0.04], [0.48, -0.5, 0.28, 0.22], [0.66, null]];
const POSE = { // where a hand goes when it lets go of the deck: along, out, height above the deck
  flipL: [0.2, 0.36, 0.42], flipR: [-0.2, 0.36, 0.42], free: [-0.06, 0.5, 0.86], 'No-hander': [0.05, 0.46, 0.66], Superman: [0, 0.74, 0.6], Airwalk: [0.46, 0.22, 0.6], 'One-hander': [0, 0.5, 0.92], tuck: [0.1, 0.3, 0.5], bail: [0, 0.6, 0.7],
};
export class Driver {
  constructor(skater) {
    this.s = skater; this.t = 0; this.ids = 0; this.look = new Euler(0, 0, 0, 'YXZ'); this.lookTo = [0, 0];
    this.input = { head: { p: new Vector3(0, HEAD, 0), q: new Quaternion() }, hands: [-1, 1].map(() => ({ p: new Vector3(), q: new Quaternion(), trigger: false, grip: false, push: 0, valid: true })), wish: { aim: [0, 0] } };
    this.h = [-1, 1].map(side => ({ side, stroke: null, pos: new Vector3(), from: new Vector3(), yaw: 0, away: 0 }));
    this.clear(); if (!skater.fresh) skater.calibrate({ x: 0, y: HEAD, z: 0 }); this.h.forEach((h, i) => this.rest(i, h.pos));
  }
  clear() { Object.assign(this, { steer: 0, drive: false, brake: false, aim: [0, 0], charge: false, chargeT: 0, crouch: 0, lean: 0, letGo: null, grabName: null, planting: false, spin: 0, next: 0, gap: 0, one: {}, bob: 0, sway: 0 }); for (const h of this.h) { h.stroke = null; h.away = 0; } this.lookTo = [0, 0]; }
  // ---- wishes
  pop(power = 1) { this.one.pop = clamp(power, 0.12, 1); }
  flick(kind) { this.one.flip = kind; }
  body(way) { this.one.body = way; }
  grab(name) { this.grabName = name || null; }
  hang(on) { if (on && !this.planting) this.one.plantNew = true; this.planting = on; }
  push(i = this.next) { const h = this.h[i]; if (h.stroke || !this.s.grounded) return false; h.stroke = { t: 0, id: ++this.ids }; h.from.copy(h.pos); this.next = 1 - i; return true; }

  rest(i, out) { // left hand leads, right hand trails, like a pair of feet
    const w = this.s.autoTurn ? this.s.weight : 0, side = i ? 1 : -1; let f = side * -0.19; if (w < 0) f = mix(f, i ? -0.37 : -0.1, -w); if (w > 0) f = mix(f, i ? 0.08 : 0.37, w);
    return this.s.deckRoom(f, side * 0.028, out);
  }
  update(dt) {
    const s = this.s, k = r => 1 - Math.exp(-dt * r), w = this.input.wish, { head, hands } = this.input; this.t += dt;
    Object.assign(w, { steer: this.steer, brake: this.brake, aim: this.aim, spin: s.supported ? 0 : -this.steer, pop: 0, flip: null, body: 0, plantNew: false, plant: this.planting, grab: s.supported ? null : this.grabName }, this.one); this.one = {};
    // hold to keep pushing, one hand then the other
    this.gap -= dt; if (this.drive && s.grounded && !this.charge && s.speed < 9 && this.gap <= 0 && !this.h.some(h => h.stroke) && s.ground.y > 0.6 && this.push()) this.gap = 0.72;
    const pushing = this.h.find(h => h.stroke), pt = pushing ? pushing.stroke.t : 0, dip = pushing ? Math.sin(ease(pt / 0.6) * Math.PI) : 0;
    this.chargeT = this.charge ? this.chargeT + dt : 0;
    this.crouch += ((this.charge ? 0.15 : s.grind ? 0.07 : s.flip ? 0.02 : 0) - this.crouch) * k(16); this.bob += (dip * 0.11 - this.bob) * k(20);
    this.sway += ((pushing ? pushing.side * dip * 0.12 : 0) - this.sway) * k(14); this.lean += (this.steer * clamp(s.speed / 3, 0, 1) * (s.supported ? 0.17 : 0.05) - this.lean) * k(8);
    // ---- head: looks where you are going, a beat ahead of the board
    const airy = !s.supported && s.airT > 0.12; this.look.x += (this.lookTo[0] + (airy ? -0.3 : -0.06) + dip * 0.08 - this.look.x) * k(8); this.look.y += (this.lookTo[1] - this.steer * 0.38 - this.look.y) * k(7); this.look.z += (-this.lean * 0.9 - this.sway * 0.5 - this.look.z) * k(9);
    A.set(this.lean + this.sway, s.eyeY - this.crouch - this.bob - s.dip, -0.05 - dip * 0.06); head.p.copy(A); head.p.x += s.feet.x; head.p.z += s.feet.z; head.q.setFromEuler(this.look);
    // ---- hands
    const b = s.grab;
    this.h.forEach((h, i) => {
      const o = hands[i]; o.trigger = false; o.grip = false; o.push = 0; this.rest(i, R); let rate = 34, yaw = -0.5, pitch = 0, flat = 1; const st = h.stroke;
      const to = (name, mirror = 1) => { const p = POSE[name]; s.deckRoom(p[0] * mirror, h.side * p[1], R); R.y += p[2] + Math.sin(this.t * 9 + i * 2) * 0.012; rate = 15; flat = 0; yaw = -h.side * 0.5; pitch = 0.5; };
      if (st) {
        st.t += dt; let a = 0; while (a < STROKE.length - 1 && STROKE[a + 1][0] <= st.t) a++;
        if (a === STROKE.length - 1 || !s.supported) h.stroke = null;
        else {
          const at = (q, out) => q[1] == null ? out.copy(a === 0 && q === STROKE[0] ? h.from : R) : (s.deckRoom(q[1], h.side * q[2], out), out.y = s.eyeY - TUNE.eye + q[3], out), p = STROKE[a], q = STROKE[a + 1], u = (st.t - p[0]) / (q[0] - p[0]);
          at(p, K0); at(q, K1); K0.lerp(K1, a === 2 ? u : ease(u)); h.pos.copy(K0); if (a === 1 || a === 2) o.push = st.id; yaw = -h.side * 0.12; pitch = a > 2 ? -0.7 : 0; h.live = true;
        }
      }
      if (!h.stroke) {
        if (s.bail > 0.2) to('bail'); else if (s.flip && s.flip.u < 0.74) to(i ? 'flipR' : 'flipL'); else if (b && b.def[1] !== 2 && b.def[1] !== i) to('free');
        else if (!s.supported && !s.plant && !b && !s.body && this.letGo && !(this.letGo === 'One-hander' && !i)) to(this.letGo, this.letGo === 'Airwalk' ? -h.side : 1);
        if (h.live) { h.live = false; } h.pos.lerp(R, k(rate));
      }
      o.p.copy(h.pos); h.yaw += (yaw - h.yaw) * k(14); h.pitch = (h.pitch || 0) + (pitch - (h.pitch || 0)) * k(14); h.roll = (h.roll || 0) + ((flat ? 0 : h.side * -0.5) - (h.roll || 0)) * k(14);
      E.set(h.pitch, h.yaw, h.roll, 'YXZ'); o.q.setFromEuler(E).multiply(Q.setFromAxisAngle(Z, h.side * Math.PI / 2));
    });
    return this.input;
  }
}
const A = new Vector3(), R = new Vector3(), K0 = new Vector3(), K1 = new Vector3(), E = new Euler(), Q = new Quaternion();

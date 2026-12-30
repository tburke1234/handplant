// A pretend head and pair of hands for anyone without a headset, and for the demo
// rider. Keys and taps become wishes; this moves the arms so it all looks alive.
import { Vector3, Quaternion, Euler } from '../vendor/three.module.min.js';
import { TUNE } from './skater.js?v=27';
import { flipFor } from './tricks.js?v=27';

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
    this.m = [0, 1].map(() => ({ on: false, f: 0.36, was: 0.36, v: 0, id: 0, up: false })); this.mouse = false; this.pitch = -0.42; this.turnWant = 0; this.keySteer = 0; this.drag = [0, 0]; this.cool = 0; this.debt = 0; this.debtT = 0; this.owed = this.owedY = 0; this.follow = null;
    this.clear(); if (!skater.fresh) skater.calibrate({ x: 0, y: HEAD, z: 0 }); this.h.forEach((h, i) => this.rest(i, h.pos));
  }
  clear() { Object.assign(this, { steer: 0, drive: false, brake: false, aim: [0, 0], charge: false, chargeT: 0, crouch: 0, lean: 0, letGo: null, grabName: null, point: null, blade: null, planting: false, spin: 0, next: 0, gap: 0, one: {}, move: [0, 0], bob: 0, sway: 0 }); for (const h of this.h) { h.stroke = null; h.away = 0; } this.lookTo = [0, 0]; for (const m of this.m) { m.on = false; m.v = 0; } this.turnWant = 0; this.keySteer = 0; this.owed = this.owedY = 0; }
  // ---- the mouse is your hands. Hold a button and that hand reaches down; drag the mouse back and it shoves
  hold(i, on) { const m = this.m[i]; m.on = on; m.f = m.was = 0.42; m.v = 0; m.id = ++this.ids; m.up = false; m.leapt = false; this.drag = [0, 0]; this.mouse = true; }
  mouseMove(dx, dy) {
    this.mouse = true; const held = this.m.some(m => m.on); this.owed -= dx * (held ? 0.0004 : 0.0019); if (!held) { if (this.debt > 0 && dy < 0) { const k = Math.min(this.debt, -dy); this.debt -= k; dy += k; } this.owedY -= dy * 0.0018; return; } if (dy > 0) this.debt = Math.min(900, this.debt + dy * 1.15); else this.debt = Math.max(0, this.debt + dy); this.debtT = 1.1;      // sliding the mouse back up for the next swing is not looking up
    this.drag[0] += dx; this.drag[1] += dy; for (const m of this.m) if (m.on) m.f = clamp(m.f - dy * 0.0034, -0.62, 0.56);
  }
  byMouse(dt) {
    const s = this.s, w = a => Math.atan2(Math.sin(a), Math.cos(a)), e = 1 - Math.exp(-dt * 48), dx = this.owed * e, dy = this.owedY * e; this.owed -= dx; this.owedY -= dy; this.pitch = clamp(this.pitch + dy, -1.3, 1.1); this.cool -= dt; if (!this.m.some(m => m.on) && (this.debtT -= dt) < 0) this.debt = 0;
    if (s.off) { if (!(s.tumble > 0)) s.yaw = w(s.yaw + dx + this.turnWant); this.turnWant = 0; this.steer = 0; this.follow = null; }
    else { // your view moves at once, the board swings round under you until it points the same way
      this.turnWant = clamp(this.turnWant - (this.keySteer ? 0 : s.turned || 0) + dx, -1.1, 1.1); if (this.keySteer || s.grind || s.plant) this.turnWant *= Math.exp(-dt * 5); s.turned = 0; this.follow = this.keySteer ? null : this.turnWant; this.steer = this.keySteer; }
    this.lookTo = [this.pitch, this.turnWant];
    for (const m of this.m) { if (!m.on) { m.v = 0; continue; } const v = (m.was - m.f) / Math.max(dt, 1e-3); m.was = m.f; m.v += (v - m.v) * (1 - Math.exp(-dt * 38)); if (m.v < -0.5 && !m.up) m.up = true; else if (m.v > 0.35 && m.up) { m.up = false; m.leapt = false; m.id = ++this.ids; } }
    if (this.cool <= 0 && !s.off) { const [x, y] = this.drag, both = this.m.every(m => m.on);
      if (!s.supported && Math.hypot(x, y) > 55 && s.airT > 0.05 && this.m.some(m => m.on)) { this.flick(flipFor(x, -y)); this.cool = 0.16; this.drag = [0, 0]; }
      else if (s.supported && both && this.m[0].v > 1.7) { this.pop(this.m[0].v / 4.5); this.cool = 0.4; this.drag = [0, 0]; } }
    if (s.supported && !this.m.some(m => m.on)) this.drag = [0, 0];
  }
  // ---- wishes
  pop(power = 1) { this.one.pop = clamp(power, 0.12, 1); }
  flick(kind) { this.one.flip = kind; }
  body(way) { this.one.body = way; }
  grab(name) { this.grabName = name || null; }
  hang(on) { if (on && !this.planting) this.one.plantNew = true; this.planting = on; }
  push(i = this.next) { const h = this.h[i]; if (h.stroke || !this.s.grounded) return false; h.stroke = { t: 0, id: ++this.ids }; h.from.copy(h.pos); this.next = 1 - i; return true; }

  rest(i, out) { // left hand leads, right hand trails, like a pair of feet
    const w = this.s.autoTurn ? this.s.weight : 0, side = i ? 1 : -1, st = this.s.st; if (this.s.sea) return this.s.deckRoom((i ? st.rear : st.front) + w * 0.12, side * st.wide, out); let f = side * -0.19; if (w < 0) f = mix(f, i ? -0.37 : -0.1, -w); if (w > 0) f = mix(f, i ? 0.08 : 0.37, w);
    return this.s.deckRoom(f, side * 0.028, out);
  }
  update(dt) {
    const s = this.s, k = r => 1 - Math.exp(-dt * r), w = this.input.wish, { head, hands } = this.input; this.t += dt; if (this.mouse) this.byMouse(dt); w.swing = this.mouse ? this.m : null; w.follow = this.mouse ? this.follow : null;
    Object.assign(w, { steer: this.steer, brake: this.brake, aim: this.aim, spin: s.supported ? 0 : -this.steer, pop: 0, flip: null, body: 0, plantNew: false, jump: false, board: false, move: this.move, plant: this.planting, grab: s.supported ? null : this.grabName }, this.one); this.one = {}; if (w.hop) { w.hop = false; if (s.off) w.jump = true; else w.pop = 0.6; }
    // hold to keep pushing, one hand then the other
    this.gap -= dt; if (this.drive && s.grounded && !this.charge && s.speed < 6 + TUNE.kick && this.gap <= 0 && !this.h.some(h => h.stroke) && s.ground.y > 0.6 && this.push()) this.gap = 0.72;
    const pushing = this.h.find(h => h.stroke), pt = pushing ? pushing.stroke.t : 0, dip = pushing ? Math.sin(ease(pt / 0.6) * Math.PI) : 0;
    this.chargeT = this.charge ? this.chargeT + dt : 0;
    this.crouch += ((this.charge ? 0.15 : this.grabName && s.supported ? 0.13 : s.grind ? 0.07 : s.flip ? 0.02 : 0) - this.crouch) * k(16); this.bob += (dip * 0.11 - this.bob) * k(20);
    this.sway += ((pushing ? pushing.side * dip * 0.12 : 0) - this.sway) * k(14); this.lean += (clamp((s.turnV || 0) / 1.7, -1, 1) * clamp(s.speed / 3, 0, 1) * (s.supported ? 0.17 : 0.05) - this.lean) * k(8);
    if (s.off) { this.onFoot(dt, k); return this.input; }
    // ---- head: looks where you are going, a beat ahead of the board
    const airy = !s.supported && s.airT > 0.12; this.nod = (this.nod || 0) * Math.exp(-dt * 2.4); this.look.x += (this.lookTo[0] + this.nod + (this.mouse ? 0 : (airy ? -0.12 : -0.02) + dip * 0.05) - this.look.x) * k(this.mouse ? 60 : 8); this.look.y += (this.lookTo[1] - (this.mouse ? 0 : this.steer * 0.3) - this.look.y) * k(this.mouse ? 60 : 7); this.look.z += (-this.lean * 0.9 - this.sway * 0.5 - this.look.z) * k(9);
    A.set(this.lean + this.sway, s.eyeY - this.crouch - this.bob - s.dip, -0.05 - dip * 0.06 + s.fore); head.p.copy(A); if (s.autoTurn) { head.p.x += s.feet.x; head.p.z += s.feet.z; } head.q.setFromEuler(this.look);
    // ---- hands
    const b = s.grab;
    this.h.forEach((h, i) => {
      const o = hands[i]; o.trigger = false; o.grip = false; o.push = 0; o.pull = null; this.rest(i, R); const m = this.m[i], low = m.on && s.supported && !this.m[1 - i].on && !s.grind; let rate = 34, yaw = -0.5, pitch = 0, flat = 1; const st = h.stroke;
      const to = (name, mirror = 1) => { const p = POSE[name]; s.deckRoom(p[0] * mirror, h.side * p[1], R); R.y += p[2] + Math.sin(this.t * 9 + i * 2) * 0.012; rate = 15; flat = 0; yaw = -h.side * 0.5; pitch = 0.5; };
      if (st) {
        st.t += dt; let a = 0; while (a < STROKE.length - 1 && STROKE[a + 1][0] <= st.t) a++;
        if (a === STROKE.length - 1 || !s.supported) h.stroke = null;
        else {
          const at = (q, out) => q[1] == null ? out.copy(a === 0 && q === STROKE[0] ? h.from : R) : (s.deckRoom(q[1], h.side * q[2], out), out.y = s.floorY + q[3], out), p = STROKE[a], q = STROKE[a + 1], u = (st.t - p[0]) / (q[0] - p[0]);
          at(p, K0); at(q, K1); K0.lerp(K1, a === 2 ? u : ease(u)); h.pos.copy(K0); if (a === 1 || a === 2) o.push = st.id; yaw = -h.side * 0.12; pitch = a > 2 ? -0.7 : 0; h.live = true;
        }
      }
      if (!h.stroke) {
        if (s.bail > 0.2) to('bail'); else if (s.flip && s.flip.u < 0.74) to(i ? 'flipR' : 'flipL'); else if (b && b.def[1] !== 2 && b.def[1] !== i) to('free');
        else if (!s.supported && !s.plant && !b && !s.body && this.letGo && !(this.letGo === 'One-hander' && !i)) to(this.letGo, this.letGo === 'Airwalk' ? -h.side : 1);
        else if (low) { s.deckRoom(m.f, h.side * 0.32, R); R.y = s.floorY + (m.up ? 0.2 : 0.035); rate = 60; yaw = -h.side * 0.12; o.push = m.up ? 0 : m.id; o.pull = m.up ? 0 : m.v; }
        if (i && this.point && !s.plant) { // arm out, pointing where it is about to shoot
          s.toRoomDir(this.point, A); pitch = Math.asin(clamp(A.y, -1, 1)); yaw = Math.atan2(-A.x, -A.z); R.copy(head.p); R.y -= 0.24; R.addScaledVector(A, 0.5); R.x += Math.cos(yaw) * 0.2; R.z -= Math.sin(yaw) * 0.2; rate = 26; flat = 0; const c = this.blade; if (c) { R.addScaledVector(A, -0.12); if (c.swing != null) { const u = ease(c.swing / 0.26), k = c.way * (0.34 - 0.68 * u); R.x += Math.cos(yaw) * (k - 0.12); R.z -= Math.sin(yaw) * (k - 0.12); R.y += 0.2 - 0.3 * u; R.addScaledVector(A, 0.2 * Math.sin(u * Math.PI)); rate = 60; } } }
        if (h.live) { h.live = false; } h.pos.lerp(R, k(rate));
      }
      o.p.copy(h.pos); h.yaw += (yaw - h.yaw) * k(14); h.pitch = (h.pitch || 0) + (pitch - (h.pitch || 0)) * k(14); h.roll = (h.roll || 0) + ((i && this.point && !s.plant && !h.stroke ? -1.3 : flat ? 0 : h.side * -0.5) - (h.roll || 0)) * k(14); s.hands[i].armed = !!(i && this.point && this.fist);
      E.set(h.pitch, h.yaw, h.roll, 'YXZ'); o.q.setFromEuler(E).multiply(Q.setFromAxisAngle(Z, h.side * Math.PI / 2));
    });
    return this.input;
  }
}
// on your hands in the park: the body is moved by foot.js, this only looks around
Driver.prototype.onFoot = function (dt, k) {
  const s = this.s, { head } = this.input, v = s.foot.v, u = s.tumble > 0 ? 1 - s.tumble / (s.tumbleFor || 1) : 0; for (const h of this.h) h.stroke = null; this.lean = this.sway = this.bob = this.crouch = 0;
  { const to = s.recall?.leap ? Math.min(0, -0.42 - this.lookTo[0]) : 0; this.nod = (this.nod || 0) + (to - (this.nod || 0)) * k(9); }      // jumping onto your board, you look where you land
  this.look.x += (this.lookTo[0] + this.nod - this.look.x) * k(this.mouse ? 60 : 18); this.look.y += (this.lookTo[1] - this.look.y) * k(this.mouse ? 60 : 18); const side = v.x * Math.cos(s.yaw) - v.z * Math.sin(s.yaw); this.look.z += (-side * 0.012 - this.look.z) * k(8);
  head.p.set(s.feet.x, s.eyeY, s.feet.z); head.q.setFromEuler(this.look); if (u) { const a = ease(u) * Math.PI * 2 * (s.lastCrash?.why === 'wall' ? 1 : -1); head.q.multiply(Q.setFromAxisAngle(X, a)).multiply(Q.setFromAxisAngle(Z, Math.sin(u * Math.PI) * 0.7 * (s.lastCrash?.side || 1))); }
};
const X = new Vector3(1, 0, 0), A = new Vector3(), R = new Vector3(), K0 = new Vector3(), K1 = new Vector3(), E = new Euler(), Q = new Quaternion();

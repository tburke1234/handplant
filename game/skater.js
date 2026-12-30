// The whole ride: you stand on the board with your hands. They stick to the deck
// like feet, one comes off to push the ground, and everything else is tricks.
// It only ever sees a head and two hands (plus a few plain wishes from a keyboard),
// so a headset, a phone and the demo rider all ride the same board.
import { Vector3, Quaternion, Matrix4 } from '../vendor/three.module.min.js';
import { sdf, handSdf, normal, nearestRail, railPoint, SPAWN, DUCKS, poolD, wallAt } from './park.js?v=27';
// Which way you are looking, level, whatever your head is doing: chin down or up it still knows ahead from behind
export const ahead = (q, out) => { AH.set(0, 0, -1).applyQuaternion(q); AU.set(0, 1, 0).applyQuaternion(q); out.set(AH.x - AH.y * AU.x, 0, AH.z - AH.y * AU.z); return out.lengthSq() > 1e-4 ? out.normalize() : out.set(0, 0, -1); }; const AH = new Vector3(), AU = new Vector3();
import { SEA, SHALLOW, level, bedAt, stream, froth } from './wave.js?v=27'; import { Loose } from './loose.js?v=27'; import { Foot, WALK } from './foot.js?v=27';
import { FLIPS, flipFor, GRINDS, grindAim, grindName, GRABS, LET_GO } from './tricks.js?v=27';

const UP = new Vector3(0, 1, 0), { sin, cos, abs, min, max, sign, PI, exp, hypot, atan2, acos } = Math;
const clamp = (v, a, b) => max(a, min(b, v)), wrap = a => atan2(sin(a), cos(a)), smooth = t => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };

// how you ride. fore: how far ahead of your head the board is, low: how much lower your eyes are than on a skateboard,
// front, rear: where each hand stands along the board, wide: how far out from its middle, calm: how level your view stays on a slope
const STANCE = {
  skate: { fore: 0.28, low: 0, front: 0.2, rear: -0.2, wide: 0.032, calm: 0 },            // calm comes from this.tilt here
  surf: { fore: 0.34, low: 0.26, front: 0.36, rear: 0.13, wide: 0.055, calm: 0.85 },       // a low crouch
  skim: { fore: 0.42, low: 0.03, front: 0.3, rear: -0.02, wide: 0.045, calm: 0.75 },      // standing tall, front hand just past the middle
  prone: { fore: 0.3, low: 0.36, front: 0.36, rear: 0.36, wide: 0.17, calm: 0.85 },       // lying down, a hand on each side of the nose
};
export const TUNE = {
  gravity: 8.2, wheel: 0.12, hand: 0.07,
  eye: 0.82,            // how high your eyes ride above the ground
  deck: 0.135, half: [0.44, 0.125],   // deck height, and its half length and half width
  maxRoll: 11, drag: 0.045, wind: 0.0045, air: 0.004,
  pushGain: 1.8,        // roll speed earned per m/s of hand sweep
  pushKeep: 0.66,       // share of current speed that every push adds to
  top: 12,              // never faster than this
  kick: 3,              // speed one push adds, on a screen
  cruise: 6.8,          // how fast the stick alone will roll you
  pop: 1.05,            // both hands stamping the deck this fast = pop
};

export class Skater {
  constructor() {
    const V = () => new Vector3();
    Object.assign(this, { pos: V(), vel: V(), up: V(), ground: V(), dir: V(), flat: V(), rig: V(), feet: V(), lean: V(), ease: V(), heldW: V(), look: V(), headV: V(), headW: V(), boardP: V(), popDir: V(), from: V(), tide: V() });
    this.headQ = new Quaternion(); this.boardQ = new Quaternion(); this.baseQ = new Quaternion();
    this.yaw = 0; this.eyeY = 1.5; this.tilt = 0.5; this.face = V().set(0, 0, -1);
    this.hands = [-1, 1].map(side => ({
      side, f0: 0, u0: 0, busy: 0, local: V(), prev: V(), from: V(), to: V(), vel: V(), quat: new Quaternion(), quatL: new Quaternion(), pos: V(), show: V(), n: V().set(0, 1, 0), up: V().set(0, 1, 0),
      on: true, onT: 0, slot: [side * -0.17, side * 0.03], mix: 1, touch: false, press: 0, peak: 0, age: 0, plant: 0, planted: false, pushing: 0,
      trigger: false, grip: false, flickT: 0, valid: false, holding: null,
    }));
    this.ducks = DUCKS.map(p => ({ home: new Vector3(...p), pos: new Vector3(...p), vel: V(), hit: 0 }));
    this.sink = 0; this.st = { ...STANCE.skate }; this.standing = false; this.lieT = 0; this.film = 9; this.loose = new Loose(); this.foot = new Foot(this); this.off = false; this.tilt3 = { p: 0, r: 0, vp: 0, vr: 0, tp: 0, tr: 0 };
    this.events = []; this.score = 0; this.best = 0; this.duckCount = 0; this.autoTurn = false; this.fresh = true;
    this.reset();
  }

  reset(at = SPAWN) {
    this.yaw = at.yaw ?? 0;
    this.dir.set(-sin(this.yaw), 0, -cos(this.yaw)); this.flat.copy(this.dir);
    this.pos.set(at.x, (at.y ?? 0) + TUNE.wheel, at.z);
    this.vel.copy(this.dir).multiplyScalar(at.speed ?? 0); if (at.vy) this.vel.y = at.vy;
    this.up.set(0, 1, 0); this.ground.set(0, 1, 0); this.from.copy(this.pos);
    Object.assign(this, { grounded: true, airT: 0, popT: 9, grind: null, grindCool: 0, flip: null, body: null, grab: null, plant: null, bail: 0, manual: 0, manualName: '', spin: 0, peakY: 0, takeoffY: 0, touchdown: 9,
      popWant: 0, steer: 0, turnV: 0, spinV: 0, roomYaw: 0, weight: 0, slide: 0, slideT: 0, pivot: 0, wallT: 0, offT: 0, oneT: 0, tuck: 0, vert: false, didPop: false, popName: 'Ollie', airTricks: 0, dip: 0, dipV: 0, vYaw: 0, vPitch: 0, vRoll: 0, vLift: 0, vSlide: 0, wish: {} });
    this.off = false; this.caught = 0; this.foamT = 0; this.tide.set(0, 0, this.sea?.flow || 0); this.tumble = 0; this.recall = null; this.carry = null; this.scrape = 0; this.wobble = 0; this.ease.set(0, 0, 0); Object.assign(this.tilt3, { p: 0, r: 0, vp: 0, vr: 0, tp: 0, tr: 0 });
    this.combo = { names: [], pts: 0, live: 0, open: false };
    for (const h of this.hands) Object.assign(h, { hold: null, held: false, want: 0, lock: null, carry: false, q0: null, touch: false, planted: false, plant: 0, holding: null, on: false, mix: 1, onT: 0 });
    this.fresh = true; this.placeRig(); this.pose(0);
  }
  // stand (or sit) how you like, then call this: your eyes become rider height
  calibrate(head) { this.eyeY = head.y; this.feet.set(head.x, 0, head.z); this.fresh = true; }

  emit(type, data = {}) { this.events.push({ type, ...data }); }
  toWorldDir(v, out) { const c = cos(this.yaw), s = sin(this.yaw); return out.set(v.x * c + v.z * s, v.y, -v.x * s + v.z * c); }
  toRoomDir(v, out) { const c = cos(this.yaw), s = sin(this.yaw); return out.set(v.x * c - v.z * s, v.y, v.x * s + v.z * c); }
  toWorld(v, out) { return this.toWorldDir(v, out).add(this.rig); }
  toLocal(v, out) { D2.copy(v).sub(this.rig); return this.toRoomDir(D2, out); }
  // a turn of your view takes the board with you
  turn(a) { this.steerT = 0; if (this.off) { // round your own head, and what your hands hold comes too
      this.yaw = wrap(this.yaw + a); for (const h of this.hands) for (const p of [h.pos, h.lock]) if (p) p.sub(this.headW).applyAxisAngle(UP, a).add(this.headW); this.toWorldDir(this.lastHead || D.set(0, 0, 0), D); this.rig.copy(this.headW).sub(D); return; }
    this.yaw = wrap(this.yaw + a); this.turned = (this.turned || 0) + a; if (!this.autoTurn && this.grounded) { this.dir.applyAxisAngle(this.ground, a); this.vel.applyAxisAngle(this.ground, a); this.flat.applyAxisAngle(UP, a); } this.placeRig(); }
  get floorY() { return this.eyeY - TUNE.eye + this.st.low; }
  get deckY() { return this.floorY + TUNE.deck - this.sink; }
  get fore() { return !this.autoTurn ? this.st.fore : this.sea && this.back ? this.st.fore + 0.1 : this.back || 0; }
  // skateboard, surfboard, standing on the skim or lying on the boogie board: you ease from one into the other
  posture(dt) {
    if (this.standing && this.sea) { this.lieT = this.film > 0.45 && !(this.caught > 0.3) && this.speed < 2 ? this.lieT + dt : 0; if (this.lieT > 0.6) this.standing = false; }      // it stops in deep water: down on your belly to paddle
    const to = STANCE[!this.sea ? 'skate' : !this.boogie ? 'surf' : this.standing ? 'skim' : 'prone'], k = this.fresh ? 1 : 1 - exp(-dt * 6), up = this.sea && this.supported ? clamp(this.dir.y * 1.6, 0, 1) : 0;      // going up a wall you lean back from it, so the board stays under you and not in your face
    for (const n in to) this.st[n] += (to[n] * (n === 'calm' ? 1 - 0.6 * up : 1) - this.st[n]) * k;
  }
  // floating free: the board keeps pointing where you put it, whichever way the water takes it
  get floating() { return !!this.sea && this.caught < 0.6 && !(this.film < SHALLOW); }
  // rolling along by itself, or walking when you are off the board
  cruise(k, dt) { if (this.off) { const F = this.foot; if (this.sea && (!SEA.beach || this.swam)) { if (!this.tumble && F.wet > 0.2) { F.v.x += -sin(this.yaw + this.gaze) * 5 * k * dt; F.v.z += -cos(this.yaw + this.gaze) * 5 * k * dt; } return; } if (!this.tumble && (F.grounded || F.belly > 0)) { F.walk = 0.12; const a = 1 - exp(-dt * 9); const go = (SEA.beach ? 4.4 + 3.4 * (this.sprint || 0) - 1.8 * min(1, F.wade || 0) : 3.4) * k; F.v.x += (-sin(this.yaw + this.gaze) * go - F.v.x) * a; F.v.z += (-cos(this.yaw + this.gaze) * go - F.v.z) * a; } return; } if (!this.grounded || this.grind) return; if (!this.autoTurn) { if (this.vel.dot(this.dir) < TUNE.cruise * k) this.vel.addScaledVector(this.dir, 7 * k * dt); return; } if (this.speed > TUNE.cruise * k) return; D.copy(this.speed > 0.3 ? this.vel : D.copy(this.dir)).normalize(); this.vel.addScaledVector(D, 6 * k * dt); }
  get gaze() { ahead(Q.setFromAxisAngle(UP, -this.yaw).multiply(this.headQ), D); return atan2(-D.x, -D.z); }
  // where a palm rests on the deck, in the player's own room space
  deckRoom(f, u, out) { const q = this.flat; D2.set(q.x * f - q.z * u, 0, q.z * f + q.x * u); this.toRoomDir(D2, out); out.x += this.feet.x; out.z += this.feet.z; out.y = this.deckY + 0.02; return out; }

  placeRig() {
    // your head rides above the board; it tips only part way with the slope so the horizon stays calm
    A.copy(this.up).lerp(UP, max(this.st.calm, this.tilt)).normalize().multiplyScalar(TUNE.eye - TUNE.wheel - this.st.low).add(this.pos);
    B.set(this.feet.x, this.eyeY, this.feet.z); this.toWorldDir(B, C); this.rig.copy(A).sub(C).add(this.ease);
  }

  // input: {head:{p,q}, hands:[{p,q,trigger,grip,push,valid}×2], wish:{steer,brake,aim,pop,flip,grab,plant,body,spin}}
  update(dt, input) {
    dt = min(dt, 0.05); const head = input.head, w = this.wish = input.wish || {}; w.aim ||= [0, 0]; this.ease.multiplyScalar(exp(-dt * 9)); this.scrape *= exp(-dt * 12);
    if (w.jump && this.off && this.leapOn()) w.jump = false; else if (w.board && !this.recall) this.off ? this.leapOn() || this.callBoard() : SEA.beach && this.film < 0.7 ? this.standUp() : this.autoTurn && this.getOff();      // in the headset only a crash takes you off
    if (this.off) return this.onFoot(dt, input);
    if (this.fresh) this.lastHeadY = head.p.y;
    // the board keeps itself a little ahead of your head. In the headset it goes wherever you go in your room, so it is always right there under your hands
    ahead(head.q, this.look); const real = !this.autoTurn; this.posture(dt); const ahead_ = real ? this.st.fore : 0; if (real) this.face.copy(this.fresh ? this.look : this.toRoomDir(this.flat, E1)).normalize();
    this.lean.set(head.p.x + this.face.x * ahead_ - this.feet.x, 0, head.p.z + this.face.z * ahead_ - this.feet.z);
    if (this.fresh) { this.feet.add(this.lean); this.lean.set(0, 0, 0); }
    D.copy(this.lean).multiplyScalar(real ? 1 - exp(-dt * 5) : 0); this.feet.add(D); this.lean.sub(D); this.toWorldDir(D, E1); if (this.grounded) E1.addScaledVector(this.ground, -E1.dot(this.ground)); if (!this.fresh && !this.grind) this.pos.add(E1);      // along the slope, not off it
    D.copy(head.p).sub(this.lastHead || head.p).divideScalar(dt); if (this.fresh || D.length() > 6) D.set(0, 0, 0); this.headV.lerp(D, 1 - exp(-dt * 60));
    const pump = this.fresh ? 0 : (head.p.y - this.lastHeadY) / dt; this.lastHeadY = head.p.y; this.lastHead = (this.lastHead || new Vector3()).copy(head.p); this.pump = clamp((this.pump || 0) * 0.7 + pump * 0.3, -2, 2);

    this.sample(dt, input);
    this.fresh = false;

    if (real) { this.tilting(dt); this.swings(dt, head.p); } this.steering(dt);
    if (w.pop) { this.popWant = 1.9 + w.pop * 2.9; this.popFor = real ? 0.14 : 0; } if (this.popWant) { const n = this.popT; this.pop(this.popWant); if (this.popT < n || (this.popFor -= dt) < 0) this.popWant = 0; }      // pressed a moment before you land? It still counts
    const n = max(1, Math.ceil(dt * 180)), q = dt / n;
    for (let i = 1; i <= n && !this.off; i++) { for (const h of this.hands) h.local.copy(h.from).lerp(h.to, i / n); this.step(q); }
    this.toWorld(head.p, this.headW); if (!this.off) this.blockHead();
    Y.setFromAxisAngle(UP, this.yaw); this.headQ.copy(Y).multiply(head.q);
    for (const h of this.hands) { h.quat.copy(Y).multiply(h.quatL); if (!h.valid) this.toWorld(h.local, h.pos); }
    if (this.rest) { this.rest *= exp(-dt * 13); if (abs(this.rest) < 2e-3) this.rest = 0; }
    if (this.off) { this.pose(dt); return; } this.air(dt); this.grabs(dt); this.groundTricks(dt); this.scoring(dt); this.duckHits(dt); this.pose(dt);
  }

  sample(dt, input) {
    this.hands.forEach((h, i) => {
      const s = input.hands[i]; h.valid = s.valid !== false;
      h.from.copy(this.fresh || !h.wasValid ? s.p : h.prev); h.to.copy(s.p); h.wasValid = h.valid;
      D.copy(s.p).sub(h.from).divideScalar(dt); if (D.length() > 12) D.setLength(12);
      h.vel.lerp(D, this.fresh ? 1 : 1 - exp(-dt * 60));
      h.prev.copy(s.p); h.quatL.copy(s.q); if (s.rayQ) (h.quatR ||= new Quaternion()).copy(s.rayQ); h.trigger = !!s.trigger; h.grip = !!s.grip || h.trigger; h.push = s.push || 0; h.pull = s.pull ?? null; if (!this.autoTurn && !this.off) h.trigger = h.grip = false; h.pushing = max(0, h.pushing - dt);
      if (this.fresh) { h.vel.set(0, 0, 0); this.toWorld(s.p, h.pos); }
    });
  }

  heading(out) { return this.vel.x ** 2 + this.vel.z ** 2 > 0.12 ? out.copy(this.vel).setY(0).normalize() : out.copy(this.flat); }
  get speed() { return this.vel.length(); }
  get supported() { return this.grounded || !!this.grind; }

  // ------------------------------------------------------------ off the board
  // step off: the board stays a real object and you carry on on your hands
  adrift() { this.vel.add(this.tide); this.tide.set(0, 0, 0); this.caught = 0; }      // at sea your speed is told as the water sees it. This turns it back into speed through the world
  getOff(fling) {
    if (this.off) return; this.adrift(); const v = E1.copy(this.vel), spin = F1.set(0, 0, 0); if (fling) { v.copy(fling.board); spin.copy(fling.spin); } this.loose.start(this.boardP, this.boardQ, v, spin);
    this.off = true; this.offAge = 0; this.tumble = 0; if (this.body) this.rest = this.body.way * (this.body.a - Math.round(this.body.a)); this.grind = this.flip = this.body = this.grab = this.plant = null; this.grounded = false; this.manual = 0; this.slide = 0; this.combo.open && (this.combo.live = 0); for (const h of this.hands) { h.on = false; h.holding = null; h.carry = false; h.pushing = 0; h.away = false; }
    this.toWorld(this.lastHead || B.set(this.feet.x, this.eyeY, this.feet.z), this.headW); this.foot.start(this.headW, fling ? fling.you : D.copy(this.vel).setY(max(this.vel.y, 0) + 1.6)); this.emit('off');
  }
  // on the beach: get up with the board under your arm. It stays there until you step on it, lie down on it, or squeeze and throw it
  standUp() { if (this.off) return; this.getOff({ you: D.copy(this.vel).multiplyScalar(0.5).setY(this.speed > 1 ? 1 : 0.3).clone(), board: D.set(0, 0, 0).clone(), spin: D2.set(0, 0, 0).clone() }); this.tuckIn(); }
  tuckIn() { const h = this.hands[1]; for (const o of this.hands) o.carry = false; h.carry = true; this.carry = { h, tucked: true, at: new Vector3(-0.05, 0.2, -0.04), q: new Quaternion().setFromAxisAngle(ZZ, -PI / 2), v: new Vector3(), w: new Vector3() }; }
  tucked() { const L = this.loose, F = this.foot, a = cos(this.yaw), b = sin(this.yaw); L.p.copy(F.head).add(D.set(a * 0.31 - b * 0.03, -0.45 + 0.012 * sin(F.gait * PI * 2), -b * 0.31 - a * 0.03)); L.q.setFromAxisAngle(UP, this.yaw - 0.06).multiply(Q.setFromAxisAngle(X.set(1, 0, 0), 0.1)).multiply(Q.setFromAxisAngle(ZZ, -PI / 2 + 0.14)); L.v.copy(F.v); L.w.set(0, 0, 0); L.asleep = false; }
  // the board comes flying back and slides in under you
  callBoard() { if (this.recall || this.tumble > 0.2 || this.sea && this.foot.deep > 0.5) return; for (const h of this.hands) h.carry = false; this.carry = null; this.recall = { t: 0, p: this.loose.origin(new Vector3()), q: this.loose.q.clone(), v: this.foot.v.clone() }; this.emit('call'); }
  // skimming starts with a run: throw the board down flat in front of you, leap, and come down on it standing. The faster you ran, the further it goes
  leapOn() {
    const F = this.foot, v = F.v, r = hypot(v.x, v.z); if (!SEA.beach || !this.off || this.recall || !this.carry || this.tumble > 0.2 || this.swam || r < 2.2 || (F.wade || 0) >= SHALLOW || v.dot(this.flat) < 0.4 * r) return false;
    const up = max(0, F.head.y - this.sand(F.head) - 0.84), g = WALK.gravity; if (up < 0.3) v.y = max(v.y, 2.3 + 0.08 * r); const T_ = clamp((v.y + Math.sqrt(max(0, v.y * v.y + 2 * g * up))) / g, 0.34, 0.95);
    for (const h of this.hands) { h.carry = h.touch = false; h.lock = null; } for (const p of F.past) p.set(0, 0, 0); this.carry = null; F.walk = F.free = T_ + 0.1; F.grounded = false; F.jumpT = 0; const p = this.loose.origin(new Vector3());
    this.recall = { t: 0, T: T_, leap: r, y: p.y, p: p.sub(F.head), q: this.loose.q.clone(), way: new Vector3(v.x / r, 0, v.z / r), v: v.clone(), down: false }; this.emit('leap', { power: 0.8 }); this.emit('call'); return true;
  }
  sand(p) { return max(bedAt(p.x, p.z), level(p.x, p.z)); }
  leaping(dt) {
    const k = this.recall, F = this.foot, L = this.loose, u = min(1, (k.t += dt) / k.T), a = min(1, u / 0.36), e = sin(a * PI / 2), way = k.way; way.lerp(this.flat, 1 - exp(-dt * 6)).setY(0).normalize();      // it goes where you look
    const far = a < 1 ? 1.2 : 1.2 + (STANCE.skim.fore - 1.2) * smooth((u - 0.36) / 0.64), r = max(k.leap, hypot(F.v.x, F.v.z)); F.v.x = way.x * r; F.v.z = way.z * r; P.copy(F.head).addScaledVector(k.p, 1 - e).addScaledVector(way, far * e); const y = this.sand(P); P.y = max(y, y + (k.y - y) * (1 - a * a)); Q.setFromAxisAngle(UP, atan2(-way.x, -way.z)); L.asleep = true; L.q.slerpQuaternions(k.q, Q, smooth(a)); L.p.set(0, 0.1, 0).applyQuaternion(L.q).add(P); L.v.copy(F.v).setY(0); if (a >= 1) k.down = true;
    if (u >= 1 || a >= 1 && F.v.y < 0 && F.head.y - this.sand(F.head) < 0.84) { P.copy(F.head).addScaledVector(way, STANCE.skim.fore); P.y = this.sand(P) + TUNE.wheel; this.getOn(P.clone(), way.clone(), W.copy(way).multiplyScalar(min(9, r + 0.4)).clone()); this.standing = true; this.dipV = 1.9; this.leapt = r; this.emit('thud', { power: 0.35 + 0.04 * r, deck: true }); }
  }
  getOn(p, dir, vel) {
    // keep your eyes where they are and let them settle to riding height
    const eye = A.copy(this.headW).clone(); this.off = false; this.recall = null; this.tumble = 0; this.dir.copy(dir); this.flat.copy(dir).setY(0).normalize(); this.pos.copy(p); this.vel.copy(vel); this.ground.set(0, 1, 0); this.up.set(0, 1, 0); this.grind = null; this.grindCool = 0.3; this.popT = 9; this.steer = 0; this.turnV = 0; this.weight = 0; this.vert = false; this.didPop = false; this.spin = 0; this.takeoffY = this.peakY = p.y; this.from.copy(p); this.airTricks = 0; this.bail = 0; this.dipV = 1.2;
    const d = sdf(p.x, p.y, p.z); this.grounded = d < TUNE.wheel + 0.06; if (this.grounded) { normal(sdf, p, this.ground); this.pos.addScaledVector(this.ground, TUNE.wheel - d); this.up.copy(this.ground); this.vel.addScaledVector(this.ground, -this.vel.dot(this.ground)); } this.airT = this.grounded ? 0 : 0.2;
    if (this.sea) { this.caught = 0; this.inward = SEA.beach && dir.z > 0.72 ? 1 : 0; this.tide.set(0, 0, this.sea.flow); this.vel.sub(this.tide); } Object.assign(this.tilt3, { p: 0, r: 0, vp: 0, vr: 0 }); for (const h of this.hands) Object.assign(h, { on: false, onT: 0, touch: false, lock: null, q0: null, carry: false, mix: 0 });
    this.standing = !!this.boogie && level(p.x, p.z) - bedAt(p.x, p.z) < 0.3; this.lieT = 0; Object.assign(this.st, STANCE[!this.sea ? 'skate' : !this.boogie ? 'surf' : this.standing ? 'skim' : 'prone']);
    const head = this.lastHead, ahead = this.fore; this.roomYaw = wrap(atan2(-this.dir.x, -this.dir.z) - this.yaw); this.toRoomDir(D.copy(this.flat), E1); this.face.copy(E1).normalize(); this.feet.set(head.x + E1.x * ahead, 0, head.z + E1.z * ahead); this.ease.set(0, 0, 0); this.placeRig(); this.toWorld(head, B); this.ease.subVectors(eye, B); if (this.ease.length() > 1.4) this.ease.setLength(1.4); this.placeRig(); this.emit('on');
  }
  onFoot(dt, input) {
    const w = this.wish, L = this.loose, F = this.foot; this.offAge += dt; this.tumble = max(0, this.tumble - dt); this.lastHead = (this.lastHead || new Vector3()).copy(input.head.p); this.fresh = false; this.supportedT = 0;
    this.sample(dt, input); for (const h of this.hands) h.local.copy(h.to); Y.setFromAxisAngle(UP, this.yaw); this.headQ.copy(Y).multiply(input.head.q);
    const wade = F.wade = SEA.beach ? level(F.head.x, F.head.z) - bedAt(F.head.x, F.head.z) : 0, swim = this.sea && (!SEA.beach || wade > (this.swam ? 0.54 : 0.66)); this.swam = swim; if (!swim) F.deep = 0;
    if (swim) { for (const h of this.hands) h.quat.copy(Y).multiply(h.quatL); if (!this.autoTurn) this.pickUp(dt); F.swim(dt, input); if (this.autoTurn) { this.toWorldDir(input.head.p, D); this.rig.copy(F.head).sub(D); } }
    else if (this.autoTurn) { F.keys(dt, w); this.toWorldDir(input.head.p, D); this.rig.copy(F.head).sub(D); } else { for (const h of this.hands) h.quat.copy(Y).multiply(h.quatL); this.pickUp(dt); F.hands(dt, input); }
    if (!swim && wade > 0.05) { stream(F.head.x, -0.1, F.head.z, T); const f = froth(F.head.x, F.head.z), k = min(0.5, dt * clamp(wade * 1.6, 0, 1) * (0.7 + 5.5 * f)); F.v.x += (T.x - F.v.x) * k; F.v.z += (T.z - F.v.z) * k; if (!this.autoTurn && wade > 0.2) for (const h of this.hands) if (h.valid && !h.carry && !h.touch && h.pos.y < bedAt(h.pos.x, h.pos.z) + wade) { this.toWorldDir(h.vel, T); F.v.x -= T.x * 1.6 * dt; F.v.z -= T.z * 1.6 * dt; } }      // you wade, and the white water shoves you
    { const on = SEA.beach && !this.recall && wade < 0.2 && hypot(F.v.x, F.v.z) > 3 && !this.tumble; this.sprint = clamp((this.sprint || 0) + dt * (on ? 0.62 : this.recall ? 0 : -1.6), 0, 1); }      // on the sand a run builds up to a sprint
    if (this.carry?.tucked && this.autoTurn) this.tucked();
    this.headW.copy(F.head); this.vel.copy(F.v); this.pos.copy(F.head); this.pos.y -= 0.5; this.grounded = F.grounded; this.ground.set(0, 1, 0); this.up.set(0, 1, 0); this.autoTurn ? this.flat.set(-sin(this.yaw), 0, -cos(this.yaw)) : this.toWorldDir(ahead(input.head.q, D2), this.flat);
    if (this.recall?.leap) this.leaping(dt); else if (this.recall) { // fly in low, turn to face where you look, and slot in under your hands
      const k = this.recall; k.t += dt; const u = smooth(k.t / 0.32); T.copy(F.head).addScaledVector(this.flat, this.fore); let y = SEA.beach ? max(bedAt(T.x, T.z), level(T.x, T.z)) : this.sea ? min(T.y, this.sea.level(T.x, T.z)) : T.y; for (let i = 0; i < 20 && T.y - y < 1.5 && !SEA.beach; i++) { const d = sdf(T.x, y, T.z); if (d < 0.01) break; y -= max(d, 0.02); } const floor = T.y - y < 1.15; T.y = floor ? y : T.y - TUNE.eye; Q.setFromAxisAngle(UP, this.yaw); if (!this.autoTurn) Q.setFromAxisAngle(UP, atan2(-this.flat.x, -this.flat.z)); L.asleep = true; P.lerpVectors(k.p, T, u); P.y += sin(u * PI) * 0.25; L.q.slerpQuaternions(k.q, Q, u); L.p.set(0, 0.1, 0).applyQuaternion(L.q).add(P);
      if (k.t >= 0.32) { P.copy(T); P.y += TUNE.wheel; D.copy(F.v); if (SEA.beach && k.v.dot(this.flat) > D.dot(this.flat)) D.copy(k.v); if (floor) D.y = 0; const along = D.dot(this.flat); W.copy(this.flat).multiplyScalar(along); if (!floor) W.y = D.y; if (this.sea) W.copy(D); if (SEA.beach) W.copy(this.flat).multiplyScalar(max(0, along) + min(1.8, max(0, along) * 0.4)); this.getOn(P.clone(), this.flat.clone(), W.clone()); }
    } else {
      if (!this.carry) { if (this.sea && L.afloat) L.float(dt, this); else L.step(dt); } for (const k of L.hits.splice(0)) this.emit('clack', k);
      // put both hands on it, or walk onto it, and you are riding again
      if (this.offAge > 0.9 && !this.tumble && !this.carry && L.upright > 0.8) { L.origin(P); D.set(0, 0, -1).applyQuaternion(L.q).setY(0).normalize(); const over = p => { W.subVectors(p, P); return { f: W.dot(D), u: -W.x * D.z + W.z * D.x, y: W.y }; };
        const step = this.autoTurn ? (() => { const k = over(F.head); if (swim) return this.offAge > 1.6 && hypot(k.f, k.u) < 0.72 && k.y < 1; if (hypot(k.f, k.u) > 1.3) this.left = true; return this.left && abs(k.f) < 0.42 && abs(k.u) < 0.3 && k.y < 1.1 && F.v.y < 0.5; })() : this.hands.map(h => { const k = over(h.pos), far = hypot(k.f, k.u); if (far > 0.65 || k.y > 0.235) h.away = true; const touch = h.valid && !h.grip && h.away && abs(k.f) < 0.5 && abs(k.u) < 0.2 && k.y > 0.02 && k.y < 0.21; h.restT = touch ? (h.restT || 0) + dt : 0; return h.restT > 0.05; }).some(Boolean) && L.v.distanceTo(F.v) < 6;
        if (step) { if (D.dot(this.flat) < 0) D.negate(); P.y += TUNE.wheel; this.left = false; W.copy(L.v).setY(0); if (this.autoTurn) W.addScaledVector(D, max(0, F.v.dot(D)) * 0.9); this.getOn(P.clone(), D.clone(), W.clone()); } }
    }
    if (this.off) { this.duckHits(dt); this.scoring(dt); } this.pose(dt);
  }
  // squeeze the grab button on the board to pick it up, carry it, throw it
  pickUp(dt) {
    for (const h of this.hands) {
      const tk = this.carry?.h === h && this.carry.tucked; if (tk && h.grip && !h.trigger) this.carry.tucked = false; else if (h.carry && !h.grip && !tk) { h.carry = false; if (this.carry?.h === h) { const c = this.carry; this.carry = null; this.loose.asleep = false; this.loose.rest = 0; this.loose.age = 0; this.loose.v.copy(c.v).multiplyScalar(1.15); this.loose.w.copy(c.w); this.emit('throw', { hand: h, power: clamp(c.v.length() / 7, 0, 1) }); } }
      if (h.grip && !this.carry && !this.recall && !h.lock && !h.touch && h.valid) { this.toWorld(h.local, P); W.subVectors(P, this.loose.p).applyQuaternion(Q.copy(this.loose.q).invert()); if (abs(W.x) < 0.24 && abs(W.y) < 0.17 && abs(W.z) < 0.54) { h.carry = true; this.carry = { h, at: this.loose.p.clone().sub(P).applyQuaternion(Q.copy(h.quat).invert()), q: h.quat.clone().invert().multiply(this.loose.q), v: new Vector3(), w: new Vector3() }; this.emit('grab', { hand: h }); } }
    }
    const c = this.carry; if (!c) return; const L = this.loose; this.toWorld(c.h.local, P); const hq = c.tucked || c.ray ? (c.ray = true, E2_.copy(Y).multiply(c.h.quatR || c.h.quatL)) : c.h.quat; T.copy(c.at).applyQuaternion(hq).add(P); D.subVectors(T, L.p).divideScalar(dt); if (D.length() < 25) c.v.lerp(D, 1 - exp(-dt * 22)); L.p.copy(T); Q.copy(hq).multiply(c.q); const d = M4.copy(Q).multiply(B4.copy(L.q).invert()); if (d.w < 0) d.set(-d.x, -d.y, -d.z, -d.w); const a = 2 * acos(clamp(d.w, -1, 1)), k = Math.sqrt(max(1e-9, 1 - d.w * d.w)); D.set(d.x, d.y, d.z).multiplyScalar(a / k / dt); if (D.length() < 60) c.w.lerp(D, 1 - exp(-dt * 22)); L.q.copy(Q); L.v.copy(c.v); L.w.copy(c.w); L.asleep = false;
  }
  // a real crash: you go one way, the board goes the other
  crash(why = 'land', hit = 3, n = UP) {
    if (this.off || this.bail > 0) return; this.adrift(); const v = this.vel, sp = v.length(), side = sin(this.pos.x * 7.3 + this.pos.z * 3.1) > 0 ? 1 : -1; D.set(-this.flat.z, 0, this.flat.x);
    const you = v.clone().multiplyScalar(why === 'wall' ? 0.25 : 0.72).addScaledVector(n, why === 'wall' ? min(3.4, 1 + hit * 0.25) : 0); you.y = max(you.y, 0) + min(3.4, 1.7 + hit * 0.16);
    const board = v.clone().multiplyScalar(why === 'wall' ? 0.3 : 0.5).addScaledVector(D, side * (1.2 + hit * 0.15)).addScaledVector(n, why === 'wall' ? 1.6 : 0); board.y += 2 + hit * 0.12; const spin = new Vector3((side * 7 + sp) * this.flat.x + D.x * 9, side * 6, (side * 7 + sp) * this.flat.z + D.z * 9);
    this.combo = { names: [], pts: 0, live: 0, open: false }; this.airTricks = 0; this.lastCrash = { why, side }; this.getOff({ you, board, spin }); this.tumble = clamp(0.75 + hit * 0.05, 0.8, 1.25); this.tumbleFor = this.tumble; this.emit('bail', { why, power: clamp(hit / 9, 0.3, 1), p: this.boardP.clone(), n: n.clone() });
  }

  // shoved by something: a blast, another rider
  knock(v) {
    if (this.off) { this.foot.v.add(v); return; } if (this.grind) this.leaveGrind(); this.plant = null; if (this.grounded && v.y > 0.9) { this.takeoff(); this.grounded = false; this.popT = 0; this.airT = 0.04; this.pos.y += 0.02; }
    this.vel.add(v); if (this.vel.length() > TUNE.top) this.vel.setLength(TUNE.top); this.emit('bump', { power: clamp(v.length() / 6, 0.2, 1) });
  }

  // ------------------------------------------------------------ tilting
  // your palms are on the deck: turn your wrists and it leans with them. In the air the whole board tips, and lifting your hands
  // brings it up with you. It levels itself before it lands
  tilting(dt) {
    const k = this.tilt3, air = !this.supported, c = cos(this.roomYaw), q = sin(this.roomYaw); let p = 0, r = 0, n = 0, up = 0;
    for (const h of this.hands) {
      if (!h.on) { h.q0 = null; continue; } h.q0 ||= h.quatL.clone();
      M4.copy(h.quatL).multiply(B4.copy(h.q0).invert()); const g = M4.w < 0 ? -1 : 1, m = 2 * acos(clamp(M4.w * g, -1, 1)), sn = Math.sqrt(max(1e-9, 1 - M4.w * M4.w)), x = M4.x * g / sn * m, z = M4.z * g / sn * m; p += x * c - z * q; r += x * q + z * c; n++;
      const y = h.to.y - (this.lastHead?.y || 0); if (!air || h.y0 == null) { h.q0.slerp(h.quatL, 1 - exp(-dt / 1.5)); h.y0 = y; } else up += clamp(y - h.y0, 0, 0.5);
    }
    const down = air ? clamp((this.timeToGround() - 0.14) / 0.22, 0, 1) : 1, most = air ? 0.95 : 0.46; k.tp = n && air ? clamp(p / n, -most, most) * down : 0; k.tr = n ? clamp(r / n, -most, most) * down : 0;
    const steps = max(1, Math.ceil(dt * 200)), e = dt / steps; for (let i = 0; i < steps; i++) { k.vp += ((k.tp - k.p) * 300 - k.vp * 27) * e; k.vr += ((k.tr - k.r) * 300 - k.vr * 27) * e; k.p += k.vp * e; k.r += k.vr * e; }
    this.heldW.lerp(D.set(0, n && air ? min(0.3, up / n) * down : 0, 0), 1 - exp(-dt * 18));
  }

  // ------------------------------------------------------------ what your arms do while your hands stand on the board
  // swing one back and it shoves you on. Pull both up and you jump. Flick one in the air and the board flips
  swings(dt, head) {
    const g = this.look, [a, b] = this.hands, low = (x, y) => x * y > 0 ? sign(x) * min(abs(x), abs(y)) : 0, k = 1 - exp(-dt * 40); let best = null, s = 0; this.flickT = (this.flickT || 0) - dt;
    for (const h of this.hands) {
      const x = h.to.x - head.x, z = h.to.z - head.z, f = x * g.x + z * g.z, u = -x * g.z + z * g.x, vx = h.vel.x - this.headV.x, vz = h.vel.z - this.headV.z, was = !this.fresh && h.valid && h.sf != null;
      // measured twice, in your room and against the way you look: turning round is not a swing
      h.mf = (h.mf || 0) + ((was ? low(vx * g.x + vz * g.z, (f - h.sf) / dt) : 0) - (h.mf || 0)) * k; h.mu = (h.mu || 0) + ((was ? low(-vx * g.z + vz * g.x, (u - h.su) / dt) : 0) - (h.mu || 0)) * k; h.mv = was ? h.vel.y - this.headV.y : 0; h.sf = f; h.su = u;
      const n = hypot(h.mf, h.mu); if (n > s && !h.free && n > abs(h.mv) * 0.9) { s = n; best = h; }
      const back = -h.mf; if (!this.supported || !h.on || this.sea || back < 0.3) { h.swungT = 0; h.swung = false; continue; } if (back < 0.65 || h.to.y > head.y - 0.2) continue;
      h.swungT += dt; if (h.swungT < 0.025) continue; if (!h.swung) { h.swung = true; h.v0 = max(0, this.vel.dot(this.dir)); this.dipV += 0.5; this.emit('slap', { hand: h, power: clamp(back / 3, 0.25, 1) }); }
      const G = this.grind; h.pushing = 0.15; if (G) { if (!G.stall && back * 1.3 > G.v) G.v = min(G.v + 14 * dt, back * 1.3); continue; }
      const v = this.vel.dot(this.dir), goal = min(TUNE.maxRoll, TUNE.pushGain * 1.05 * min(back, 4) + 0.72 * h.v0); if (v < goal) this.vel.addScaledVector(this.dir, min(goal - v, 26 * dt));
    }
    if (this.sea) return; const up = min(a.mv, b.mv);
    if (!a.free && !b.free && up > 1.5 && up > max(abs(a.mf), abs(b.mf), abs(a.mu), abs(b.mu)) && (this.supported ? this.touchdown > 0.2 : this.popT < 0.1)) this.pop(1.5 + up * 1.05);
    if (best && !this.supported && !this.plant && this.airT > 0.12 && s > 2.3 && this.flickT < 0 && this.timeToGround() > 0.26) { this.flickT = 0.4; if (this.anyFlip(flipFor(best.mu, best.mf), s > 4 ? 1 : 0)) this.emit('tap', { hand: best, power: 0.6 }); }
  }
  // how far the board has to come round to point where you look, along whatever it is standing on. Looking at a wall means up it
  toLook() {
    const n = this.grounded || this.vert ? this.ground : UP; this.toWorldDir(this.look, D); if (n.y < 0.9995) D.applyQuaternion(Q.setFromUnitVectors(UP, n)); X.crossVectors(this.dir, D);
    let e = atan2(X.dot(n), this.dir.dot(D)); if (abs(e) > 2.6 && e * (this.lastE || 0) < 0) e -= sign(e) * PI * 2; this.lastE = clamp(e, -PI, PI);
    // rolling backwards, and now you look where you are going? Then that end is the nose
    if (!this.sea && !this.grind && this.supported && abs(e) > 1.9 && this.vel.dot(this.dir) < -0.25) { this.dir.negate(); this.flat.negate(); for (const h of this.hands) { h.slot[0] *= -1; h.slot[1] *= -1; } e = wrap(e + PI); this.lastE = e; }
    return e;
  }

  // ------------------------------------------------------------ steering
  // look where you want to go, or use a stick or keys. All of it is eased, never snapped.
  steering(dt) {
    const w = this.wish, s = clamp(w.steer || 0, -1, 1), brake = !!w.brake;
    // everything that turns you ends up here as one speed, with weight behind it: it builds up and dies away, it never jumps
    const v = this.speed, slowly = clamp((v - 0.3) / 1.1, 0, 1), most = mix(2.1, 1.75, slowly) * (v > 6 ? 6 / v * 0.6 + 0.4 : 1); let aimV = s * most, slew = 11;
    if (!this.autoTurn) { let e = this.grind || this.plant ? 0 : this.toLook(); const r = 0.05; if (this.sea) e = sign(e) * max(0, abs(e) - mix(0.1, 0.32, this.caught || 0)); aimV -= clamp(e * e * e / (e * e + r * r) * 3.6, -most * 1.45, most * 1.45); slew = 16; }      // a small shake of your head does nothing, a real look turns you. A wave carries you by itself: there it takes a bigger look
    if (w.follow != null) { aimV += clamp(-w.follow * 6, -most * 1.5, most * 1.5); slew = 26; }
    const now = this.turnV || 0; this.turnV = now + clamp((aimV - now) * (1 - exp(-dt * 16)), -slew * dt, slew * dt); this.steer = clamp(this.turnV / most, -1, 1); this.braking = brake; this.turned = 0;
    const t = w.aim[1] || 0;
    this.weight += (t - this.weight) * (1 - exp(-dt * 14));
  }

  step(dt) {
    this.popT += dt; this.grindCool -= dt; this.touchdown += dt;
    if (!this.grind && !this.plant) this.vel.y -= TUNE.gravity * dt;
    this.placeRig();
    for (const h of this.hands) if (h.valid && !this.off) this.hand(h, dt);
    if (this.off) return;
    if (this.plant) this.stepPlant(dt); else if (this.grind) this.stepGrind(dt); else this.stepBoard(dt);
    this.up.lerp(this.grind || this.plant ? UP : this.ground, 1 - exp(-dt * (this.grounded ? 15 : 7))).normalize();
    const k = this.dir, m = hypot(k.x, k.z); if (m > 0.35) { D.set(k.x / m, 0, k.z / m); this.flat.lerp(D, 1 - exp(-dt * 30)); if (this.flat.lengthSq() < 0.01) this.flat.copy(D); this.flat.normalize(); }
    if (!this.autoTurn) this.roomYaw = wrap(atan2(-this.flat.x, -this.flat.z) - this.yaw);
    this.dipV += (-190 * this.dip - 20 * this.dipV) * dt; this.dip = clamp(this.dip + this.dipV * dt, -0.12, 0.3);
    this.placeRig();
  }

  // ------------------------------------------------------------ hands
  // touch the board anywhere and the hand goes to its own spot: one over the front wheels, one over the back.
  // Whichever hand is further forward gets the front, and it keeps that spot until both hands are off.
  // at sea in the headset your hands stand on the board by themselves, like feet, wherever you hold them. Swing one to paddle, or
  // reach out past the side, and it is yours. Hold it still and it is back. On a wave only reaching out lifts it
  perch(h, f, u, y, dt) {
    const v = W.subVectors(h.vel, this.headV).length(), out = h.side * u > (h.on ? 0.5 : 0.42) || y > 0.66, swing = v > ((this.caught || 0) > 0.35 ? 9 : h.on ? 1.2 : 0.75);
    h.busy = h.valid && (out || swing) ? 0.4 : max(0, (h.busy || 0) - dt); return !(h.busy > 0);
  }
  spot(h) {
    if (this.autoTurn || this.sea) return; const o = this.hands[h.side < 0 ? 1 : 0]; h.front = o.on ? !o.front : abs(h.f - o.f) > 0.1 && o.valid ? h.f > o.f : h.side < 0;
    h.slot = [h.front ? 0.2 : -0.2, h.side * 0.032];
  }
  // in the headset your hands stand on the board, wherever your real ones are. Only a flip, or a weapon, has one off it for a moment
  glue(h, dt) {
    const on = !h.free && !this.flip && !(this.bail > 0.25), k = 1 - exp(-dt * 7); if (on !== h.on) { h.on = on; h.onT = 0; if (on) { h.slot = [h.side * -0.2, h.side * 0.032]; if (!this.fresh && this.airT > 0.2) this.emit('tap', { hand: h, power: 0.4 }); } }
    h.onT += dt; h.slot[0] += (h.side * -0.2 - h.slot[0]) * k; h.slot[1] += (h.side * 0.032 - h.slot[1]) * k; h.touch = false; h.press = h.peak = h.age = h.plant = h.scrape = 0; h.front = h.side < 0; h.f = h.slot[0]; h.u = h.slot[1]; h.y = 0.02;
    if (this.flip) { const q = this.flat, f = h.side * -0.2, u = h.side * 0.34; h.pos.copy(this.pos).addScaledVector(q, f); h.pos.x -= q.z * u; h.pos.z += q.x * u; h.pos.y += 0.42; } else this.toWorld(h.local, h.pos);
  }
  hand(h, dt) {
    if (!this.autoTurn && !this.sea) return this.glue(h, dt); if (this.plant?.hand === h) { h.on = false; return; }
    // is it over the deck? Judged in your own room, so it works the same up a ramp as on the flat
    const y = h.local.y - this.deckY, q = this.flat, air = !this.supported; h.y = y;
    D.set(h.local.x - this.feet.x, 0, h.local.z - this.feet.z); this.toWorldDir(D, W);
    const f = W.x * q.x + W.z * q.z, u = -W.x * q.z + W.z * q.x; h.f = f; h.u = u;
    const F_ = this.sea ? 0.6 : 0.36, U_ = this.sea ? 0.2 : 0.085, free = this.flip || this.bail > 0.25 || this.plant?.hand === h || h.push || (h.trigger && !h.grip && air);
    // squeeze over the board and that hand is locked to it until you let go: ride, steer, push with the other one
    const down = abs(u) > 0.17 && y < 0.02 || y < -0.07; if (!h.grip || (h.hold === 'board' && down && !air)) h.hold = h.grip ? 'push' : null; else if (h.hold === 'push' && !air && !down && h.on) h.hold = 'board'; else if (!h.hold) h.hold = down && !air ? 'push' : h.on || (abs(u) < 0.32 && abs(f) < 0.66 && y > -0.1 && y < 0.55) ? 'board' : 'ground';
    if (h.hold === 'board' && !free && !air && abs(u) < 1 && abs(f) < 1.1) { if (!h.on) { h.on = true; h.onT = 0; h.slot = [clamp(f, -0.36, 0.36), clamp(u, -0.085, 0.085)]; this.spot(h); this.emit('grab', { hand: h }); } h.onT += dt; this.toWorld(h.local, h.pos); h.touch = false; h.press = h.peak = h.age = h.scrape = 0; return; }
    const real = !this.autoTurn, on = real ? !free && this.perch(h, f, u, y, dt) : !free && (h.on ? h.grip && air ? abs(u) < 0.95 && abs(f) < 1 && y < 1.15 : !(y < -0.035 && abs(u) > 0.2 && this.popT > 0.3) && abs(u) < 0.36 && abs(f) < 0.72 && y < (h.grip ? 0.6 : air ? 0.55 : h.vel.y > 0.8 ? 0.15 : 0.28) : h.grip && air ? abs(u) < 0.36 && abs(f) < 0.68 && y > -0.2 && y < 0.62 : abs(u) < (this.autoTurn ? 0.24 : 0.27) && abs(f) < (this.autoTurn ? 0.56 : 0.64) && y > -0.06 && y < (air ? 0.36 : this.autoTurn ? 0.15 : 0.2) && h.vel.y < 1 && hypot(h.vel.x, h.vel.z) < 3);
    if (on !== h.on) { h.on = on; h.onT = 0; if (on) { h.slot = [clamp(f, -F_, F_), clamp(u, -U_, U_)]; if (real) { h.f0 = f; h.u0 = u; } this.spot(h); if (!air || this.airT > 0.2) this.emit('tap', { hand: h, power: clamp(-h.vel.y / 3, 0.05, 0.6) }); } }
    h.onT += dt; h.upT = on || y < 0.1 ? 0 : (h.upT || 0) + dt;
    if (on) {
      if (this.autoTurn) { const k = 1 - exp(-dt * 18); h.slot[0] += (clamp(f, -F_, F_) - h.slot[0]) * k; h.slot[1] += (clamp(u, -U_, U_) - h.slot[1]) * k; }
      else { // it stands where a foot would, and shifts a little when you move it, so you can tell it is yours
        const k = 1 - exp(-dt * 11), q = 1 - exp(-dt * 0.7), s = this.st; h.f0 += (f - h.f0) * q; h.u0 += (u - h.u0) * q; h.slot[0] += ((h.side < 0 ? s.front : s.rear) + clamp((f - h.f0) * 0.5, -0.09, 0.09) - h.slot[0]) * k; h.slot[1] += (h.side * s.wide + clamp((u - h.u0) * 0.35, -0.035, 0.035) - h.slot[1]) * k; }
      this.toWorld(h.local, h.pos); h.touch = false; h.press = h.peak = h.age = 0; h.scrape = 0; return;
    }
    if (h.push) { this.toWorld(h.local, h.pos); this.thrust(h, dt); return; }

    this.toWorld(h.local, T);
    // walk the hand from where it was to where it wants to be, sliding on anything solid
    P.copy(h.pos); D.copy(T).sub(P); if (D.length() > 0.9) P.copy(T);
    const hops = max(1, Math.ceil(D.length() / 0.05)); let touched = false;
    for (let i = 1; i <= hops; i++) {
      P.lerp(T, 1 / (hops - i + 1)); const d = handSdf(P.x, P.y, P.z) - TUNE.hand;
      if (d < 0) { normal(handSdf, P, N); P.addScaledVector(N, -d); touched = true; h.n.copy(N); }
    }
    // near enough counts: the ground reaches up a little to meet a hand that is pushing back
    const back = !air && !this.autoTurn && down ? W.copy(D2.copy(h.vel)).length() > 0.35 : false;
    if ((h.hold === 'ground' || back) && !touched) { const d = handSdf(P.x, P.y, P.z) - TUNE.hand; if (d < (back ? 0.13 : 0.2)) { normal(handSdf, P, N); P.addScaledVector(N, -d); touched = true; h.n.copy(N); } }      // squeeze to plant it
    h.pos.copy(P); this.toWorldDir(h.vel, W); const into = -W.dot(h.n);
    h.age = touched && h.touch ? h.age + dt : 0;
    if (touched && !h.touch) { h.peak = 0; h.plant = 0; h.planted = false; this.emit('slap', { hand: h, power: clamp(into / 3, 0.05, 1) }); }
    h.touch = touched; h.press = touched ? into : 0; h.peak = touched ? max(h.peak * exp(-dt * 10), into) : 0;
    if (!touched) { h.scrape = 0; return; }
    S.copy(W).addScaledVector(h.n, into).negate();       // sweep: the way this hand wants to send you
    if (this.supported) this.shove(h, S, dt);
    else if (!this.plant) {
      // in the air your hands carry you: hold on, haul up, push off
      const want = h.grip && h.age < 0.09 ? 0 : this.sea ? min(1.3, max(into, 0) * 0.3) : max(into, 0) * 1.22, vn = this.vel.dot(h.n);
      if (vn < want) this.vel.addScaledVector(h.n, want - vn);
      D.copy(S).sub(this.vel); D.addScaledVector(h.n, -D.dot(h.n));
      const most = (h.grip ? 220 : this.popT < 0.22 ? 0 : 42) * dt; if (D.length() > most) D.setLength(most); this.vel.add(D);
      const deep = clamp(P.sub(T).dot(h.n), 0, 0.4); this.pos.addScaledVector(h.n, min(deep * 0.2, 4 * dt)); h.plant += dt;
    }
    h.scrape = this.vel.length();
  }
  // a keyboard push: the hand sweeps in the picture, the ground answers here
  thrust(h, dt) {
    h.touch = this.grounded; if (h.pull == null || h.pull > 0.4) h.pushing = 0.15; if (!this.grounded) return;
    if (h.pushId !== h.push) { h.pushId = h.push; const v = this.speed; h.goal = min(TUNE.maxRoll, v + TUNE.kick - v * 0.16); this.emit('slap', { hand: h, power: 0.5 }); } if (h.pull != null) h.goal = h.pull > 0.4 ? min(TUNE.maxRoll, 1.4 * TUNE.kick / 3 * min(h.pull, 3.5) + TUNE.pushKeep * this.vel.length()) : 0;
    h.n.copy(this.ground); const v = this.vel.length(), back = this.vel.dot(this.dir) < -0.2 ? -1 : 1; if (this.sea && (this.floating || back < 0)) { const a = this.vel.dot(this.dir); if (a < h.goal) this.vel.addScaledVector(this.dir, min(h.goal - a, (h.pull != null ? 30 : 14) * dt)); h.scrape = v; return; }      // a paddle stroke always pulls you the way the nose points
    D.copy(v > 0.25 ? this.vel : D.copy(this.dir).multiplyScalar(back)).normalize(); if (v < h.goal) this.vel.addScaledVector(D, min(h.goal - v, (h.pull != null ? 30 : 14) * dt));
    h.scrape = v;
  }

  shove(h, sweep, dt) {
    if (this.grind) { if (this.grind.stall) return; const v = sweep.dot(this.grind.tan) * this.grind.sign; if (v > this.grind.v) this.grind.v = min(this.grind.v + 14 * dt, v * 1.2); return; }
    sweep.addScaledVector(this.ground, -sweep.dot(this.ground)); this.vel.addScaledVector(this.ground, -this.vel.dot(this.ground));
    const s = sweep.length(), v = this.vel.length();
    if (!this.autoTurn) {
      const along = sweep.dot(this.dir), way = v > 0.6 && !this.floating ? sign(this.vel.dot(this.dir)) || 1 : sign(along) || 1, drive = along * way;
      if (s > 0.4) { if (h.age < 0.02) return; if (drive > s * 0.25) { const goal = min(TUNE.maxRoll, TUNE.pushGain * (h.grip ? 1.25 : 1) * max(drive, s * 0.8) + TUNE.pushKeep * v); if (v < goal) this.vel.addScaledVector(this.dir, way * min(goal - v, 30 * dt)); h.pushing = 0.15; } else if (drive < -s * 0.4) this.slow(12 * dt); }
      else if (v > 0.3 && h.age > 0.25) this.slow(0.5 * dt);
      return;
    }
    if (s > 0.45) {
      if (h.age < 0.035) return; D.copy(sweep).divideScalar(s);
      const goal = min(TUNE.maxRoll, TUNE.pushGain * (h.grip ? 1.25 : 1) * s + TUNE.pushKeep * v), align = v > 0.05 ? this.vel.dot(D) / v : 1;
      if (v < 0.9 || align > -0.2) {
        if (v > 0.05) this.bend(D, (v < 0.9 ? 14 : 2.2 * clamp(s / 2, 0, 1)) * dt); else this.vel.copy(D).multiplyScalar(0.06);
        const now = this.vel.length(); if (now < goal) this.vel.multiplyScalar(min(goal, now + 24 * dt) / max(now, 1e-3)); h.pushing = 0.15;
      } else this.slow(13 * dt);
    } else if (v > 0.3 && h.age > 0.12) {
      // a hand left on the ground is a rudder: it slows you a little and swings you round it
      this.slow((h.grip ? 9 : 0.9) * dt); const side = sign(h.u) * clamp(abs(h.u) / 0.35, 0, 1);
      this.turnVel(side * 1.7 * clamp(v / 2, 0, 1) * dt);
    }
  }
  slow(dv) { const v = this.vel.length(); this.vel.multiplyScalar(max(0, v - dv) / max(v, 1e-4)); }
  turnVel(a) { this.vel.applyAxisAngle(this.ground, -a); }
  bend(dir, most) {
    const v = this.vel.length(); D2.copy(this.vel).divideScalar(v); const a = acos(clamp(D2.dot(dir), -1, 1)); if (a < 1e-3) return;
    X.crossVectors(D2, dir); if (X.lengthSq() < 1e-6) X.copy(this.ground); this.vel.applyAxisAngle(X.normalize(), min(a, most));
  }

  // the wheels stay on the ground until you mean it
  pop(lift, name) {
    lift = clamp(lift, 2.4, 5);
    if ((this.supported || !this.autoTurn && this.airT < 0.11 && !this.didPop) && this.popT > 0.28 && !this.bail) {
      D.copy(this.grind ? UP : this.ground).lerp(UP, 0.35).normalize(); const g = this.grind; if (g) this.leaveGrind();
      const vn = max(0, this.vel.dot(D)); this.vel.addScaledVector(D, max(lift - vn, lift * 0.5)); if (g?.stall) this.vel.addScaledVector(g.open, 1.1);
      const fakie = this.vel.dot(this.dir) < -0.3, nose = this.weight * (fakie ? -1 : 1) > 0.6;
      this.popName = name || (fakie ? 'Fakie ollie' : nose ? 'Nollie' : 'Ollie'); this.prefix = name ? '' : fakie ? 'Fakie ' : nose ? 'Nollie ' : ''; this.noseUp = nose ? -1 : 1;
      this.popped = lift; this.popDir.copy(D); this.takeoff(); this.popT = 0; this.grounded = false; this.airT = 0.04; this.didPop = true; this.pos.y += 0.02; this.dipV -= 1.2;
      this.emit('pop', { power: lift / 5 });
    } else if (this.popT < 0.1 && lift > this.popped) { this.vel.addScaledVector(this.popDir, lift - this.popped); this.popped = lift; }
  }
  takeoff() { this.spin = 0; this.takeoffY = this.pos.y; this.peakY = this.pos.y; this.from.copy(this.pos); this.lastYaw = null; this.didPop = false; this.vert = this.ground.y < 0.45; this.offT = this.oneT = 0; this.vertTurn = 0; this.vertAt = sign(this.vel.x * -this.ground.z + this.vel.z * this.ground.x) || 1; this.tail = this.ground.clone(); }

  // ------------------------------------------------------------ board
  stepBoard(dt) {
    if (this.sea) { HOLD.copy(this.tide); this.vel.add(HOLD); this.tide.set(0, 0, 0); }
    const was = this.grounded, before = Math.sqrt(max(0, this.vel.lengthSq() - this.vel.dot(this.ground) ** 2));
    this.pos.addScaledVector(this.vel, dt); let hit = 0, near = false;
    if (was && this.ground.y < 0.6 && before > 1.5 && this.onWall() && this.popT > 0.2) { // tyres hold the wall while you carry speed
      const d = sdf(this.pos.x, this.pos.y, this.pos.z) - TUNE.wheel; if (d > 0 && d < 0.09) { normal(sdf, this.pos, N); const w = this.onWall(); if (w && N.x * w[2] + N.z * w[3] < -0.5) { this.pos.addScaledVector(N, -d); const o = this.vel.dot(N); if (o > 0) this.vel.addScaledVector(N, -o); } }
    }
    if (this.sea && was && this.popT > 0.2 && !this.sea.lift(this)) { const d = sdf(this.pos.x, this.pos.y, this.pos.z) - TUNE.wheel; if (d > 0 && d < (this.caught > 0.4 ? 0.08 : 0.3)) { normal(sdf, this.pos, N); const o = this.vel.dot(N); if (o < 1.1) { this.pos.addScaledVector(N, -d); if (o > 0) this.vel.addScaledVector(N, -o); } } }      // water moves: stay on it
    for (let i = 0; i < 3; i++) {
      const d = sdf(this.pos.x, this.pos.y, this.pos.z) - TUNE.wheel; if (d > 0.012) break;
      normal(sdf, this.pos, N); if (d < 0) this.pos.addScaledVector(N, -d);
      const vn = this.vel.dot(N); if (vn < 0) { hit = max(hit, -vn); this.vel.addScaledVector(N, -vn); }
      if (N.y > -0.05 && vn < 0.35 && this.popT > 0.08) { near = true; if (N.y > 0.03 || !was) this.ground.copy(N); }
    }
    if (near) {
      if (!was) this.land(hit);
      this.grounded = true; this.airT = 0;
      // curves and gentle kinks turn your speed instead of eating it
      if (was && hit < before * 0.45 && before > 0.2) this.vel.setLength(before);
      if (was && hit > (this.autoTurn ? 4.6 : 6) && N.y < 0.35 && this.popT > 0.12) return this.crash('wall', hit, N.clone());
      if (was && hit > 1.2) { this.emit('bump', { power: clamp(hit / 5, 0, 1) }); this.dipV += hit * 0.25; }
      this.roll(dt);
    } else {
      if (was) { this.takeoff(); this.airT = 0; }
      this.grounded = false; this.airT += dt; this.peakY = max(this.peakY, this.pos.y);
      // coming off a wall: drift back over the transition unless you shove yourself elsewhere
      if (this.vert && !this.hands.some(h => h.touch)) { D.copy(this.tail).setY(0); if (D.lengthSq() > 0.01) { D.normalize(); const o = this.vel.dot(D); if (o > -0.7 && o < 0.5) this.vel.addScaledVector(D, 1.7 * dt); } }
      if (!this.vert) this.ground.lerp(UP, 1 - exp(-dt * 3)).normalize();
      this.vel.multiplyScalar(1 - TUNE.air * dt); if (this.sea) { this.tide.copy(HOLD); this.vel.sub(HOLD); } else this.tryGrind();
    }
  }
  onWall() { return wallAt(this.pos); }
  roll(dt) {
    if (this.sea) this.sea(this, dt);
    if (!this.sea && this.ground.y < 0.45 && this.vel.y > -0.2 && this.vel.y < 1.3 && this.speed < 1.5) { this.tryGrind(true); if (this.grind) return; }
    let v = this.vel.length(); const sl = this.braking && v > 1.6 && this.ground.y > 0.7;
    this.slow((TUNE.drag + TUNE.wind * v * v) * dt * (v < 0.35 && this.ground.y > 0.98 ? 2.5 : 1));
    if (this.braking) this.slow((sl ? 4.6 : 6) * dt); this.slide = sl ? (this.slide || sign(this.steer) || 1) : 0; this.slideT = sl ? this.slideT + dt : 0;
    if (this.ground.y < 0.95 && v > 0.5 && this.pump > 0.15) this.vel.multiplyScalar(1 + this.pump * 0.5 * dt);
    v = this.vel.length(); if (v > TUNE.top) this.vel.setLength(max(TUNE.top, v - 10 * dt));
    const turn = -(this.turnV || 0) * dt; if (abs(turn) > 1e-5) { // wheels, board and view turn together, by the same amount
      this.dir.applyAxisAngle(this.ground, turn); this.vel.applyAxisAngle(this.ground, turn); const flat = turn * clamp(this.ground.y, 0, 1); if (this.autoTurn) this.yaw = wrap(this.yaw + flat); this.turned += flat; if (v < 0.8) this.pivot += abs(turn);
    }
    if (v > 0.8 || abs(this.steer) < 0.1) this.pivot = 0;
    if (!this.autoTurn) { this.rollGlued(v, dt); return; }
    // the board swings to face the way it rolls, nose or tail first
    this.dir.addScaledVector(this.ground, -this.dir.dot(this.ground)); if (this.dir.lengthSq() < 1e-4) this.dir.copy(this.vel); this.dir.normalize();
    if (this.floating) this.followYaw(dt); else if (v > 0.25) {      // a board that floats keeps pointing where you put it
      D.copy(this.vel).divideScalar(v); D.multiplyScalar(D.dot(this.dir) < -0.05 ? -1 : 1); const a = acos(clamp(D.dot(this.dir), -1, 1));
      if (a > 1e-3) { X.crossVectors(this.dir, D); if (X.lengthSq() < 1e-8) X.copy(this.ground); this.dir.applyAxisAngle(X.normalize(), min(a, (4 + a * 9) * dt)); }
      if (this.autoTurn) this.followYaw(dt);
    }
  }
  // in the headset the wheels go where the board points, and the board points where you look. Your view is only ever turned by you
  rollGlued(v, dt) {
    this.dir.addScaledVector(this.ground, -this.dir.dot(this.ground)); if (this.dir.lengthSq() < 1e-4) this.dir.copy(this.vel); this.dir.normalize(); if (this.floating || v < 0.25) return;
    D.copy(this.dir).multiplyScalar(this.vel.dot(this.dir) < 0 ? -1 : 1); const a = acos(clamp(D.dot(this.vel) / v, -1, 1)); if (a > 1e-3) this.bend(D, (5 + 9 * a) * dt); if (a > 0.5) this.slow(2.5 * a * dt);
  }
  followYaw(dt) {
    const q = this.floating || this.sea && this.caught < 0.5 && this.speed < 1 ? this.dir : this.vel, flat = hypot(q.x, q.z), a = flat < 0.8 ? 0 : wrap(atan2(-q.x, -q.z) - this.yaw);      // in the water you look where the board points, also when foam shoves you back
    this.driftV = (this.driftV || 0) + (clamp(a * 6, -3.6, 3.6) * clamp(flat / 2, 0, 1) - (this.driftV || 0)) * (1 - exp(-dt * 14)); this.yaw = wrap(this.yaw + this.driftV * dt);
  }
  land(hit) {
    const air = this.airT; this.touchdown = 0; if (air < 0.08) return;
    this.emit('land', { power: clamp(hit / 6, 0.1, 1), air }); this.dipV += min(hit, 6) * 0.42;
    if (this.flip) { if (this.flip.u > 0.55 || !this.autoTurn) this.endFlip(); else return this.crash(); }
    if (this.body) { if (this.body.turns - this.body.a < 0.3) this.endBody(); else return this.crash(); }
    // come down sideways, on an edge, or from the clouds, and you are off
    if (hit > 9.6) return this.crash('drop', hit, this.ground.clone()); const flat = hypot(this.vel.x, this.vel.z), across = flat > 2.4 && !this.vert && this.ground.y > 0.8 ? abs(this.vel.x * this.dir.x + this.vel.z * this.dir.z) / flat / max(0.3, hypot(this.dir.x, this.dir.z)) : 1; const sure = this.sure; this.sure = false; if (across < 0.36 && air > 0.3 && !sure && this.autoTurn) return this.crash('sideways', hit);
    const height = this.peakY - max(this.takeoffY, this.pos.y), turns = Math.round(abs(this.spin) / PI);
    if (this.didPop && air > 0.3 && !this.airTricks && !turns) this.trick(this.popName, this.popName === 'Ollie' ? 50 : 80);
    if (this.vert && this.autoTurn && height > 0.35 && turns < 2) this.trick(this.vertAt > 0 ? 'Backside air' : 'Frontside air', 120);
    else if (turns && air > 0.3) { const n = min(turns, 8) * 180; this.trick(`${n}`, turns * 130, `${this.spin > 0 ? 'Backside' : 'Frontside'} ${n}`); }
    if (height > 1.1) this.trick('Big air', Math.round(height * 110), `${height.toFixed(1)} m air`);
    this.gaps(air); this.airTricks = 0; this.combo.live = 1.5;
  }
  gaps(air) {
    const a = this.from, b = this.pos; if (air < 0.35) return;
    if (poolD(a.x, 0, a.z) > 0 && a.y > -0.1 && b.y < -0.4 && !this.vert) this.trick('Acid drop', 250);
    if (a.y > 0.9 && b.y < 0.4 && a.z < -8.6 && b.z > -7.6 && abs(b.x - 16) < 3) this.trick('Stair set', 350);
    const s = (13.4 - a.x) / (b.x - a.x); if (s > 0 && s < 1 && abs(a.z + (b.z - a.z) * s + 1.2) < 3.4 && a.y < 0.5) this.trick('Ledge hop', 150);
  }

  // ------------------------------------------------------------ grinds and stalls
  tryGrind(rolling = false) {
    if (this.grindCool > 0 || (this.airT < 0.05 && !rolling) || this.vel.y > 0.6 || this.bail || this.body) return;
    P.copy(this.pos).addScaledVector(rolling ? this.ground : UP, -TUNE.wheel * 0.6); const near = nearestRail(P, rolling ? 0.26 : 0.32); if (!near || (rolling && near.rail.kind !== 'coping')) return;
    const r = near.rail; railPoint(r, near.s, P, D); const along = this.vel.dot(D), flat = hypot(this.vel.x, this.vel.z), aim = this.wish.aim, aimed = this.autoTurn && hypot(...aim) > 0.4;
    const lip = r.kind === 'coping', slowly = lip && abs(along) < 1.4 && flat < 1.5 && abs(this.vel.y) < 2.6;
    if (!slowly && (rolling || abs(along) < 1.2 || abs(along) < flat * 0.58 || this.airT < 0.1)) return;
    if (this.flip) { if (this.flip.u > 0.5) this.endFlip(); else return; }
    let c = abs(this.dir.x * D.x + this.dir.z * D.z) / max(hypot(this.dir.x, this.dir.z), 0.2); c = acos(clamp(c, 0, 1));
    const g = this.grind = { rail: r, s: near.s, v: abs(along), sign: sign(along) || 1, tan: D.clone(), t: 0, stall: slowly, w: 0 };
    if (slowly) {
      g.open = E1.set(-D.z, 0, D.x).normalize().clone(); if (sdf(P.x + g.open.x * 0.35, P.y - 0.3, P.z + g.open.z * 0.35) < 0.05) g.open.negate(); g.v = 0;
      g.name = this.weight > 0.55 ? 'Nose stall' : this.weight < -0.55 ? 'Tail stall' : c < 0.7 || abs(this.steer) > 0.4 ? 'Axle stall' : 'Rock to fakie';
      g.look = [g.name === 'Axle stall' ? 0 : PI / 2, g.name === 'Tail stall' ? 0.35 : g.name === 'Nose stall' ? -0.35 : 0, 0]; this.trick(g.name, 140);
    } else { g.name = aimed ? this.aimGrind(aim) : grindName(c, this.weight, abs(this.spin) > 1.2, this.airT); g.look = GRINDS[g.name].slice(1); this.trick(g.name, GRINDS[g.name][0]); }
    this.airTricks = 1; this.dipV += 0.5; this.emit('grind', { power: slowly ? 0.4 : 0.8 });
  }
  aimGrind(aim) { const n = grindAim(...aim); return this.airT > 0.62 && n === 'Tailslide' ? 'Bluntslide' : this.airT > 0.62 && n === 'Noseslide' ? 'Nosebluntslide' : n; }   // drop in from high for the blunt
  stepGrind(dt) {
    const g = this.grind; g.t += dt;
    if (g.stall) {
      railPoint(g.rail, g.s, P, g.tan); P.y += TUNE.wheel * 0.7; this.pos.lerp(P, 1 - exp(-dt * 26)); this.vel.set(0, 0, 0); this.combo.pts += 60 * dt;
      if (g.t > 0.6) { const o = g.open; this.leaveGrind(); this.grindCool = 0.9; this.ground.copy(o).addScaledVector(UP, 0.12).normalize(); this.pos.addScaledVector(o, 0.17); this.pos.y -= 0.1; this.vel.copy(o).multiplyScalar(0.7); this.vel.y = -0.9; this.dir.set(-o.x * 0.12, 1, -o.z * 0.12).normalize(); this.takeoff(); this.vert = true; this.airT = 0; }
      return;
    }
    g.s += g.sign * g.v * dt; const end = !g.rail.loop && (g.s < 0 || g.s > g.rail.length);
    railPoint(g.rail, clamp(g.s, g.rail.loop ? -1e9 : 0, g.rail.loop ? 1e9 : g.rail.length), P, D); g.tan.lerp(D, 1 - exp(-dt * 25)).normalize();
    g.v += -D.y * g.sign * TUNE.gravity * 0.8 * dt - 0.55 * dt; P.y += TUNE.wheel * 0.75; this.pos.lerp(P, 1 - exp(-dt * 30));
    this.vel.copy(D).multiplyScalar(g.sign * g.v); this.combo.pts += 100 * dt;
    D.copy(g.tan).multiplyScalar(g.sign); this.dir.lerp(D, 1 - exp(-dt * 14)).normalize(); if (this.autoTurn) this.followYaw(dt);
    // shift your weight mid-grind and it becomes another grind
    const aim = this.wish.aim, aimed = this.autoTurn && hypot(...aim) > 0.4, was = GRINDS[g.name], ang = abs(was[1]);
    const next = aimed ? grindAim(...aim) : this.autoTurn ? g.name : grindName(ang, this.weight, g.name === 'Lipslide' || g.name === 'Tailslide', 0);
    if (next !== g.name && !/blunt/.test(g.name)) { g.w += dt; if (g.w > 0.22) { g.w = 0; g.name = next; g.look = GRINDS[next].slice(1); this.trick(next, GRINDS[next][0]); this.emit('grind', { power: 0.5 }); } } else g.w = 0;
    let away = 0; if (!this.autoTurn) { this.toWorldDir(this.look, E1); away = atan2(E1.z * D.x - E1.x * D.z, E1.x * D.x + E1.z * D.z); if (abs(away) > 2.2) away = 0; } const off = g.t > 0.35 && (abs(this.steer) > 0.75 || abs(away) > 0.95);
    if (end || g.v < 0.7 || off) {
      this.heading(F1); this.leaveGrind(); if (end) this.vel.y += 0.7;
      if (off) { const s = sign(this.autoTurn ? this.steer : away) * 1.4; this.vel.x += -F1.z * s; this.vel.z += F1.x * s; this.vel.y += 0.8; } this.takeoff();
    }
  }
  leaveGrind() { this.grind = null; this.grindCool = 0.45; this.grounded = false; this.airT = 0.05; this.ground.copy(UP); this.combo.live = 1.5; this.emit('grindEnd'); }

  // a handplant asked for by key: catch the nearest edge or wall with one hand and hang there
  startPlant() {
    if (this.supported || this.plant || this.flip || this.body || this.bail) return false;
    D.copy(this.vel).setY(0); let wall = null; if (D.lengthSq() > 0.5) { D.normalize(); for (let t = 0.2; t < 2.2 && !wall; t += 0.1) { P.copy(this.pos).addScaledVector(D, t); P.y += 0.15; if (sdf(P.x, P.y, P.z) < 0.03) { if (normal(sdf, P, N).y > 0.35) break; if (t > 1.15) return false; wall = N.clone(); } } }
    const near = wall ? null : nearestRail(this.pos, 1.25); let p = null, n = UP, open = null, name = 'Handplant', rail = null;
    if (near) { p = new Vector3(); rail = near.rail; railPoint(rail, near.s, p, D); open = new Vector3(-D.z, 0, D.x).normalize(); if (sdf(p.x + open.x * 0.35, p.y - 0.3, p.z + open.z * 0.35) < sdf(p.x - open.x * 0.35, p.y - 0.3, p.z - open.z * 0.35)) open.negate(); }
    else if (wall) { p = P.clone(); n = wall; name = 'Wallplant'; open = n.clone().setY(0).normalize(); }
    else { const d = sdf(this.pos.x, this.pos.y, this.pos.z); if (d > 0.95 || this.vel.y > 0) return false; n = normal(sdf, this.pos, new Vector3()); p = this.pos.clone().addScaledVector(n, -d); if (n.y < 0.5) { name = 'Wallplant'; open = n.clone().setY(0).normalize(); } }
    const i = (p.x - this.pos.x) * -this.flat.z + (p.z - this.pos.z) * this.flat.x < 0 ? 0 : 1;
    this.plant = { p, n: n.clone(), open, name, t: 0, hand: this.hands[i], keep: this.vel.clone(), y0: this.pos.y, rail }; this.grab = null;
    this.trick(name, 300); this.airTricks = 1; this.emit('plant', { hand: this.hands[i] }); return true;
  }
  stepPlant(dt) {
    const k = this.plant; k.t += dt; const out = k.open || UP, rise = 0.16 + 0.17 * smooth(k.t / 0.35);
    T.copy(k.p).addScaledVector(k.n, k.name === 'Wallplant' ? 0.55 : rise).addScaledVector(out, k.name === 'Wallplant' ? 0 : k.open ? 0.16 : 0); if (k.name === 'Wallplant') T.y += 0.35 * smooth(k.t / 0.3);
    this.pos.lerp(T, 1 - exp(-dt * 9)); this.vel.set(0, 0, 0); this.ground.lerp(UP, 1 - exp(-dt * 6)).normalize(); this.airT += dt; this.peakY = max(this.peakY, this.pos.y); this.combo.pts += 170 * dt;
    const h = k.hand; h.pos.copy(k.p).addScaledVector(k.n, 0.045); h.n.copy(k.n); h.touch = true; h.on = false;
    if ((!this.wish.plant && k.t > 0.45) || k.t > 1.25) {
      this.plant = null; h.touch = false; this.popT = 0.1;
      if (k.name === 'Wallplant') { this.vel.copy(k.open).multiplyScalar(2.6); this.vel.y = 2.6; this.vert = false; this.ground.copy(UP); this.dir.copy(k.open); }
      else if (k.open) { this.vel.copy(k.open).multiplyScalar(1.25); this.vel.y = 1.3; if (k.rail.kind === 'coping') { this.vert = true; this.tail = k.open.clone(); this.ground.copy(k.open); } }
      else { this.vel.copy(k.keep).setY(0).multiplyScalar(0.8); this.vel.y = 2.4; }
      this.emit('pop', { power: 0.5 });
    }
  }

  // ------------------------------------------------------------ in the air
  timeToGround() {
    P.copy(this.pos); D.copy(this.vel); for (let t = 0; t < 1.8; t += 0.06) { D.y -= TUNE.gravity * 0.06; P.addScaledVector(D, 0.06); if (sdf(P.x, P.y, P.z) < TUNE.wheel) return t + 0.03; } return 1.8;
  }
  air(dt) {
    const w = this.wish;
    if (this.flip || this.body) {
      const left = max(0.08, this.timeToGround() - 0.05);
      const f = this.flip; if (f) { const rush = clamp((1 - f.u) * f.time / left, 1, 2.6); f.u += dt / f.time * rush; f.t += dt; f.ease *= exp(-dt * 11); if (f.u >= 1) this.endFlip(); }
      // front and back flips: all of you goes round, quicker when the ground is close, slower when there is time
      const b = this.body; if (b) { const want = clamp((b.turns - b.a) / max(0.08, left * 0.86), this.strapped ? 0.72 : 1, 2.6) * min(1, 0.25 + (b.turns - b.a) * 5); b.v += (want - b.v) * (1 - exp(-dt * 10)); b.a += b.v * dt; b.u = b.a / b.turns; if (b.turns - b.a < 0.012) this.endBody(); }
    }
    if (w.flip) this.anyFlip(w.flip); if (w.body) { this.bodyWant = w.body; this.bodyFor = 0.5; } if (this.bodyWant && !this.supported) { this.bodyFor -= dt; this.startBody(this.bodyWant); if (this.body || this.bodyFor < 0) this.bodyWant = 0; } if (!w.plant || this.supported) this.hung = false; else if (!this.plant && !this.hung) this.hung = this.startPlant();
    if (this.supported || this.plant) return;
    // turning round in mid air, in your room or on the keys, counts as a spin
    const spin = w.follow != null ? clamp(w.follow * 7 / 8.6, -0.95, 0.95) + (w.spin || 0) : w.spin || 0; this.spinV = (this.spinV || 0) + (spin * 8.6 - (this.spinV || 0)) * (1 - exp(-dt * (w.follow != null ? 26 : 12)));
    if (!this.autoTurn) { const e = this.toLook(); this.spinV += (clamp(e * 6, -7.5, 7.5) - this.spinV) * (1 - exp(-dt * 14)); const a = this.spinV * dt; this.spin += a; this.dir.applyAxisAngle(this.vert ? this.ground : UP, a); }      // it comes round with you: turn right round and that is a 180
    else if (abs(this.spinV) > 0.05) { const a = this.spinV * dt; this.spin += a; if (this.vert) this.dir.applyAxisAngle(this.ground, a); else { this.turn(a); this.dir.applyAxisAngle(UP, a); } }
    if (this.vert && this.autoTurn && !spin && this.vel.y < 1.4 && this.vertTurn < PI && this.peakY - this.takeoffY > 0.12) { const a = min(PI - this.vertTurn, 5.4 * dt); this.vertTurn += a; this.dir.applyAxisAngle(this.ground, a * this.vertAt); }
  }
  // strapped to a snowboard, forward and back turn you over, board and all
  anyFlip(kind, tier) { const way = this.strapped ? { imp: -1, hard: -1, inward: -1, shove: 1, varial: 1, vheel: 1 }[kind] : 0; return way ? this.startBody(way) : this.startFlip(kind, tier); }
  // how far over you are right now: the turn, and the point it goes round
  whirl(q, at) { const b = this.body, a = b ? b.way * b.a : this.rest || 0; if (abs(a) < 1e-3) return false; q.setFromAxisAngle(at.set(-this.flat.z, 0, this.flat.x), a * PI * 2); at.copy(this.headW).lerp(this.boardP, 0.48); return true; }
  startFlip(kind, tier = 0) {
    if (this.supported || this.grab || this.bail || this.plant || this.airT < 0.03) return false; const set = FLIPS[kind], f = this.flip;
    if (f) { // tap again mid flip for the bigger one
      if (f.t < 0.09 || f.tier >= FLIPS[f.kind].length - 1 || f.u > 0.92) return false; const a = f.set[f.tier], b = f.set[++f.tier], big = q => max(abs(q[2]), abs(q[3]), abs(q[4]));
      f.time = 0.3 + 0.16 * big(b); f.u *= big(a) / big(b); f.ease = 1; f.off = [2, 3, 4].map(i => a[i] * smooth2(f.u * big(b) / big(a)) - b[i] * smooth2(f.u)); this.emit('flip'); return true;
    }
    tier = min(tier, set.length - 1); const b = set[tier]; this.flip = { kind, set, tier, u: 0, t: 0, ease: 0, off: [0, 0, 0], time: 0.3 + 0.16 * max(abs(b[2]), abs(b[3]), abs(b[4])), late: this.vel.y < -0.6 && this.airT > 0.3 };
    this.emit('flip'); return true;
  }
  flipAngles(out) { const f = this.flip, b = f.set[f.tier], e = smooth2(min(f.u, 1)); for (let i = 0; i < 3; i++) out[i] = b[i + 2] * e + f.off[i] * f.ease; return out; }
  endFlip() {
    const f = this.flip; this.flip = null; if (!f) return; const [name, pts, , yaw] = f.set[f.tier]; if (abs(yaw % 1) === 0.5) this.dir.negate();
    const pre = f.late ? 'Late ' : this.didPop && !this.airTricks ? this.prefix : ''; this.trick(name, Math.round(pts * (pre ? 1.4 : 1)), pre ? pre + name.toLowerCase().replace(/^(\d)/, '$1') : name); this.airTricks = 1; this.offT = this.oneT = -0.15; this.emit('catch');
  }
  startBody(way) {
    const b = this.body; if (this.supported || this.bail || this.plant || this.airT < 0.03) return false; const left = this.timeToGround();
    if (b) { if (!this.strapped || b.way !== way || b.turns > 2 || b.a < 0.15 || left < (b.turns + 1 - b.a) * 0.42) return false; b.turns++; b.u = b.a / b.turns; this.emit('flip'); return true; } // again while you are over: twice round
    if (left < 0.42) return false; this.flip = null; this.body = { way, u: 0, a: 0, v: 0.5, turns: 1 }; this.rest = 0; this.grab = null; this.emit('flip'); return true;
  }
  endBody() { const b = this.body, n = b.turns, name = b.way > 0 ? 'Backflip' : 'Frontflip', more = ['', 'Double ', 'Triple '][n - 1]; this.body = null; this.rest = b.way * (b.a - n); const cork = abs(this.spin) > 2.2; this.trick(cork ? 'Corked 360' : name, (cork ? 700 : 450) * n * (n > 1 ? 1.3 : 1), cork ? more + (more ? 'corked 360' : 'Corked 360') : more ? more + name.toLowerCase() : name); this.airTricks = 1; }

  grabs(dt) {
    const w = this.wish, up = this.autoTurn && !this.supported && !this.plant && this.airT > 0.06 && !this.flip && !this.body;
    if (!up) { this.grab = null; for (const h of this.hands) h.holding = null; return; }
    const name = w.grab || null;
    if (name && this.grab?.name !== name) { this.grab = { name, t: 0, def: GRABS[name] }; this.emit('grab', { hand: this.hands[GRABS[name][1] % 2] }); } else if (!name) this.grab = null;
    const g = this.grab; if (g) { g.t += dt; if (g.t > 0.14 && !g.paid) { g.paid = true; this.trick(g.name, g.def[0]); this.airTricks = 1; } if (g.paid) this.combo.pts += 180 * dt; }
    this.hands.forEach((h, i) => { h.holding = g && (g.def[1] === 2 || g.def[1] === i) ? 'board' : null; });
    // letting go is a trick too
    const [a, b] = this.hands, off = h => !h.on && !h.touch && !h.trigger && !h.holding && (h.y > 0.3 || abs(h.u) > 0.42 || abs(h.f) > 0.7);
    if (off(a) && off(b) && this.airT > 0.12 && !g) { this.offT += dt; if (this.offT > 0.26 && !this.offPaid) { const name = a.pos.distanceTo(b.pos) > 1.2 ? 'Superman' : abs(a.f - b.f) > 0.62 ? 'Airwalk' : 'No-hander'; this.offPaid = true; this.trick(name, LET_GO[name]); this.airTricks = 1; } if (this.offPaid) this.combo.pts += 180 * dt; } else { this.offT = min(this.offT, 0); this.offPaid = false; }
    const lone = !g && ((a.on && !b.touch && b.y > 0.5) || (b.on && !a.touch && a.y > 0.5)); this.oneT = lone ? this.oneT + dt : min(this.oneT, 0); if (this.oneT > 0.26 && !this.onePaid) { this.onePaid = true; this.trick('One-hander', 120); this.airTricks = 1; } if (!lone) this.onePaid = false;
    for (const h of this.hands) if (h.touch && h.plant > 0.22 && !h.planted && sdf(this.pos.x, this.pos.y, this.pos.z) > 0.3) { h.planted = true; const name = h.n.y < 0.4 ? 'Wallplant' : 'Handplant'; this.trick(name, 300); this.airTricks = 1; this.emit('plant', { hand: h }); } else if (h.planted && h.touch && h.plant < 2) this.combo.pts += 150 * dt;
  }

  groundTricks(dt) {
    this.bail = max(0, this.bail - dt); const v = this.speed;
    const want = this.grounded && v > 0.7 && !this.hands.some(h => h.touch || h.push || h.pushing > 0) && abs(this.weight) > 0.6 && !this.slide && this.ground.y > 0.8 && !this.bail;
    this.manual = want ? this.manual + dt : 0; if (want) this.manualSide = sign(this.weight);
    if (this.manual > 0.3) { const n = this.manualSide > 0 ? 'Nose manual' : 'Manual'; if (n !== this.manualName) { this.manualName = n; this.trick(n, n === 'Manual' ? 90 : 120); } this.combo.pts += 70 * dt; this.combo.live = max(this.combo.live, 0.8); } else if (!want) this.manualName = '';
    if (this.slideT > 0.3 && !this.slid) { this.slid = true; this.trick('Powerslide', 110); } if (!this.slide) this.slid = false; if (this.slid) this.combo.pts += 60 * dt;
    if (this.pivot > 2.5) { this.pivot = -9; this.trick('Kickturn', 40); }
    const steep = this.grounded && this.ground.y < 0.5 && v > 1.2 && !(this.sea && (this.steerT || 0) > 0.7); this.wallT = steep ? this.wallT + dt : 0;
    const onWall = this.onWall(); if (this.wallT > (onWall ? 0.22 : 0.5) && !this.walled) { this.walled = true; this.trick(onWall ? 'Wallride' : 'Bowl carve', onWall ? 200 : 140); } if (!steep) this.walled = false; if (this.walled) { this.combo.pts += 90 * dt; this.combo.live = max(this.combo.live, 0.8); }
  }
  trick(name, pts, label = name) { if (this.sea && name === 'Bowl carve') name = label = 'Cutback'; const c = this.combo; c.names.push(label); c.pts += pts; c.open = true; c.live = 1.5; this.emit('trick', { name, pts, label }); }
  scoring(dt) {
    const c = this.combo; if (!c.open) return; if (this.supported && !this.grind) c.live -= dt;
    if (c.live <= 0) { const mult = min(c.names.length, 12), total = Math.round(c.pts / 10) * 10 * mult; this.score += total; this.best = max(this.best, total); this.emit('bank', { total, mult, names: c.names }); this.combo = { names: [], pts: 0, live: 0, open: false }; }
  }

  blockHead() {
    const d = sdf(this.headW.x, this.headW.y, this.headW.z) - 0.17; if (d >= 0) return; normal(sdf, this.headW, N); N.y = min(N.y, 0); if (N.lengthSq() < 0.04) return; N.normalize();
    this.pos.addScaledVector(N, -d); const vn = this.vel.dot(N); if (vn < -4.4) { N.y = 0; return this.crash('wall', -vn, N.lengthSq() > 0.01 ? N.normalize().clone() : UP); } if (vn < 0) this.vel.addScaledVector(N, -vn * 1.2); this.headW.addScaledVector(N, -d); this.placeRig();
  }
  duckHits(dt) {
    for (const k of this.ducks) {
      if (k.hit) {
        k.hit += dt; k.vel.y -= 7 * dt; k.pos.addScaledVector(k.vel, dt); const d = sdf(k.pos.x, k.pos.y, k.pos.z) - 0.16;
        if (d < 0) { normal(sdf, k.pos, N); k.pos.addScaledVector(N, -d); const vn = k.vel.dot(N); if (vn < 0) { k.vel.addScaledVector(N, -1.7 * vn); k.vel.multiplyScalar(0.8); if (vn < -1) this.emit('squeak', { power: 0.3 }); } } continue;
      }
      if (this.hands.some(h => h.show.distanceTo(k.pos) < 0.36) || this.headW.distanceTo(k.pos) < 0.36 || (A.copy(this.headW).lerp(this.pos, 0.5).distanceTo(k.pos) < 0.62)) {
        const h = this.hands.reduce((a, b) => a.show.distanceTo(k.pos) < b.show.distanceTo(k.pos) ? a : b); k.hit = dt; this.toWorldDir(h.vel, W);
        k.vel.copy(this.vel).multiplyScalar(0.8).addScaledVector(W, 0.6); k.vel.y = max(k.vel.y, 2.6) + 1; this.duckCount++; this.emit('duck', { hand: h, left: this.ducks.length - this.duckCount }); this.trick('Duck slap', 250);
      }
    }
  }

  // ------------------------------------------------------------ how the board and hands look this frame
  pose(dt) {
    if (this.off) return this.poseOff(dt);
    const k = r => dt ? 1 - exp(-dt * r) : 1, up = this.up, v = this.speed, fwd = F1.copy(this.dir).addScaledVector(up, -this.dir.dot(up)); if (fwd.lengthSq() < 1e-4) fwd.copy(this.flat); fwd.normalize();
    const side = E1.crossVectors(fwd, up).normalize(); M.makeBasis(side, up, D.copy(fwd).negate()); Q.setFromRotationMatrix(M);
    if (this.baseQ.angleTo(Q) > 2.6) this.baseQ.copy(Q); else this.baseQ.slerp(Q, k(this.grounded ? 60 : 32));       // riding fakie is not a spin
    let yaw = 0, pitch = 0, roll = 0, lift = 0, slip = 0; const g = this.grind, b = this.grab;
    if (g) { [yaw, pitch, slip] = g.look; yaw *= g.sign > 0 ? 1 : 1; lift = abs(yaw) > 1 ? -0.035 : 0.01; }
    else if (this.manual > 0.03) { const s = -this.manualSide; pitch = s * (0.25 + 0.03 * sin(this.manual * 7)); lift = 0.055; }
    else if (this.slide) { yaw = this.autoTurn || this.braking ? -this.slide * 1.25 : 0; }
    else if (b && this.autoTurn) { const e = smooth(b.t / 0.16); roll = b.def[4] * e; pitch = b.def[5] * e; }
    else if (!this.supported && this.didPop && this.airT < 0.34) pitch = 0.62 * sin(min(1, this.airT / 0.34) * PI) * (this.noseUp || 1);
    // hands that are up while you fly bring the board up with them
    const on = this.hands.filter(h => h.on); let tuck = 0; if (!this.supported && !this.plant) tuck = this.autoTurn ? (this.flip ? 0.05 : b ? 0.16 : clamp(this.airT * 0.5, 0, 0.1)) : 0;
    if (this.plant) { tuck = 0.12; roll = this.plant.hand.side * 0.7; pitch = 0.25; }
    this.tuck += (tuck - this.tuck) * k(16); const r = this.supported ? 16 : 13;
    this.vYaw += (yaw - this.vYaw) * k(r); this.vPitch += (pitch - this.vPitch) * k(r + 6); this.vRoll += (roll - this.vRoll) * k(r); this.vLift += (lift - this.vLift) * k(r); this.vSlide += (slip - this.vSlide) * k(r);
    const Bq = this.boardQ.copy(this.baseQ); Bq.multiply(Q.setFromAxisAngle(UP, this.vYaw)).multiply(Q.setFromAxisAngle(XX, this.vPitch)).multiply(Q.setFromAxisAngle(ZZ, this.vRoll));
    const k3 = this.tilt3; if (!this.autoTurn) { this.wobble = max(0, this.wobble - dt); if (!this.grounded) Bq.multiply(Q.setFromAxisAngle(XX, k3.p)).multiply(Q.setFromAxisAngle(ZZ, k3.r)); }
    // on the ground the wheels stay down and only the deck leans over them
    this.deckLean = (this.deckLean || 0) + ((this.grounded ? clamp((this.autoTurn ? 0 : k3.r * 0.45) - this.steer * 0.12 * clamp(v / 3, 0, 1) + (this.slide ? this.slide * 0.1 : 0) + sin((this.wobble || 0) * 40) * (this.wobble || 0) * 0.3, -0.2, 0.2) : 0) - (this.deckLean || 0)) * k(22);
    const p = this.boardP.copy(this.pos).addScaledVector(up, this.vLift + this.tuck - TUNE.wheel - this.sink); if (!this.autoTurn) p.add(this.heldW); if (abs(this.vSlide) > 0.001) p.addScaledVector(D.set(0, 0, -1).applyQuaternion(Bq), this.vSlide);
    if (this.grounded && !this.manual && !this.bail) { // find the ground under each pair of wheels and stand the board on it
      const n = T.set(0, 1, 0).applyQuaternion(Bq), way = W.set(0, 0, -1).applyQuaternion(Bq), at = s => { P.copy(p).addScaledVector(way, s * 0.245).addScaledVector(n, 0.07); let m = 0; for (let i = 0; i < 3; i++) { const d = sdf(P.x, P.y, P.z) - 0.07; P.addScaledVector(n, -d); m -= d; } return clamp(m, -0.09, 0.09); }, a = at(1), c = at(-1);
      Bq.multiply(Q.setFromAxisAngle(XX, atan2(a - c, 0.49))); p.addScaledVector(n, (a + c) / 2);
    }
    if (this.flip) { const a = this.flipAngles(ANG), e = min(this.flip.u, 1); Bq.multiply(Q.setFromAxisAngle(UP, a[1] * PI * 2)).multiply(Q.setFromAxisAngle(XX, a[2] * PI * 2)).multiply(Q.setFromAxisAngle(ZZ, -a[0] * PI * 2)); p.addScaledVector(up, 0.08 - 0.07 * sin(PI * e)).sub(D.set(0, 0.08, 0).applyQuaternion(Bq)); }
    if (this.bail > 0) { const t = 1 - this.bail / 0.9, a = sin(PI * min(1, t)); p.addScaledVector(side, a * 0.8).addScaledVector(up, abs(sin(t * PI * 2)) * 0.36 * (1 - t)); Bq.multiply(Q.setFromAxisAngle(D.set(0.4, 0.5, 1).normalize(), smooth(t) * PI * 4)); }
    D.set(0, 1, 0).applyQuaternion(Bq);
    this.hands.forEach((h, i) => {
      const hold = h.on || h.holding, was = h.mix; h.mix = clamp(h.mix + (hold ? 7.5 : -7.5) * (dt || 1), 0, 1); const e = smooth(h.mix);
      let f = h.slot[0], u = h.slot[1], y = TUNE.deck + 0.012; if (h.holding && b && this.autoTurn) { f = b.def[2]; u = b.def[1] === 2 ? h.side * b.def[3] : b.def[3]; y = TUNE.deck - 0.012 * (abs(u) > 0.1 ? 1 : 0); h.slot = [f, u]; }
      if (this.boogie) y += 0.13 * max(0, f / 0.51 - 0.35) ** 2; else { const e = max(0, (this.sea ? abs(f) / 1.75 : abs(f)) - 0.27); y += e * e * 2.2 + e * 0.12; }
      C.set(u - sin(this.deckLean) * (y - 0.05), y + sin(this.deckLean) * u, -f).applyQuaternion(Bq).add(p); h.show.copy(h.pos).lerp(C, e); if (was === 1 && h.mix === 1) h.show.copy(C);
      h.up.copy(h.touch || h.pushing > 0.05 ? h.n : UP).lerp(D, e).normalize(); h.flat = max(e, h.touch || h.pushing > 0.05 ? 1 : 0);
    });
  }
}
const poseOff = function (dt) {
  if (this.loose) { this.loose.origin(this.boardP); this.boardQ.copy(this.loose.q); this.baseQ.copy(this.loose.q); }
  for (const h of this.hands) { h.mix = clamp(h.mix - 9 * dt, 0, 1); h.show.copy(h.pos); const on = h.touch || h.lock; h.up.copy(on ? h.n : UP); h.flat = clamp((h.flat || 0) + (on ? 12 : -8) * dt, 0, 1); if (h.carry) { h.flat = 0; } }
}; Skater.prototype.poseOff = poseOff;
const mix = (a, b, t) => a + (b - a) * t, smooth2 = t => t * 0.55 + smooth(t) * 0.45, ANG = [0, 0, 0], XX = new Vector3(1, 0, 0), ZZ = new Vector3(0, 0, 1), M = new Matrix4(), Q = new Quaternion(), Y = new Quaternion(), M4 = new Quaternion(), B4 = new Quaternion(), E2_ = new Quaternion();
const [A, B, C, D, D2, E1, F1, N, P, S, T, W, X, HOLD] = Array.from({ length: 14 }, () => new Vector3());

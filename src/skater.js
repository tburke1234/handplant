// The whole ride: a board that rolls, hands that shove the world, and tricks.
// It only ever sees a head and two hands, so a headset, a keyboard and the
// demo rider all play by exactly the same rules.
import { Vector3, Quaternion } from '../vendor/three.module.min.js';
import { sdf, handSdf, normal, nearestRail, railPoint, SPAWN, DUCKS, poolD } from './park.js';

const UP = new Vector3(0, 1, 0);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const wrap = a => Math.atan2(Math.sin(a), Math.cos(a));

export const TUNE = {
  gravity: 8.2, wheel: 0.12, hand: 0.075,
  eye: 0.74,           // how high your eyes ride above the ground
  reach: 1.3,          // longest arm, metres
  maxRoll: 9.5, drag: 0.16, air: 0.004,
  pushGain: 1.02,      // roll speed earned per m/s of hand sweep
  pushKeep: 0.36,      // share of current speed that every push adds to
  popSlam: 1.15,       // both hands hitting the ground this fast = pop
};

export const TRICKS = {
  ollie: ['Ollie', 50], kickflip: ['Kickflip', 150], heelflip: ['Heelflip', 150],
  shove: ['Shove-it', 120], fsshove: ['Frontside shove-it', 120], tre: ['360 flip', 350],
};
// roll turns, yaw turns, seconds
const SPIN = { kickflip: [1, 0, 0.42], heelflip: [-1, 0, 0.42], shove: [0, 0.5, 0.36], fsshove: [0, -0.5, 0.36], tre: [1, 1, 0.5] };

export class Skater {
  constructor() {
    this.pos = new Vector3(); this.vel = new Vector3(); this.up = new Vector3(0, 1, 0); this.ground = new Vector3(0, 1, 0);
    this.dir = new Vector3(0, 0, -1); this.rig = new Vector3(); this.yaw = 0; this.eyeY = 1.5;
    this.feet = new Vector3(); this.lean = new Vector3(); this.leanSide = 0; this.leanBack = 0;
    this.headW = new Vector3(); this.headQ = new Quaternion();
    this.hands = [-1, 1].map(side => ({
      side, local: new Vector3(), prev: new Vector3(), from: new Vector3(), vel: new Vector3(), quat: new Quaternion(),
      pos: new Vector3(), n: new Vector3(0, 1, 0), touch: false, touchT: 9, press: 0, peak: 0, plant: 0, planted: false,
      trigger: false, grip: false, stick: [0, 0], stickArmed: true, flickT: 0, valid: false, holding: null,
    }));
    this.ducks = DUCKS.map(p => ({ home: new Vector3(...p), pos: new Vector3(...p), vel: new Vector3(), hit: 0 }));
    this.events = []; this.score = 0; this.best = 0; this.duckCount = 0; this.autoTurn = false; this.airSpin = 0; this.fresh = true;
    this.reset();
  }

  reset(at = SPAWN) {
    this.yaw = at.yaw ?? 0;
    this.dir.set(-Math.sin(this.yaw), 0, -Math.cos(this.yaw));
    this.pos.set(at.x, (at.y ?? 0) + TUNE.wheel, at.z);
    this.vel.copy(this.dir).multiplyScalar(at.speed ?? 0); if (at.vy) this.vel.y = at.vy;
    this.up.set(0, 1, 0); this.ground.set(0, 1, 0);
    Object.assign(this, { grounded: true, airT: 0, popT: 9, grind: null, grindCool: 0, flip: null, grab: null, bail: 0, manual: 0, spin: 0, peakY: 0, takeoffY: 0, touchdown: 0 });
    this.combo = { names: [], pts: 0, live: 0, open: false };
    for (const h of this.hands) { h.touch = false; h.planted = false; h.plant = 0; h.holding = null; }
    this.placeRig();
  }
  // stand (or sit) how you like, then call this: your eyes become rider height
  calibrate(head) { this.eyeY = head.y; this.feet.set(head.x, 0, head.z); this.fresh = true; }

  emit(type, data = {}) { this.events.push({ type, ...data }); }
  toWorldDir(v, out) { const c = Math.cos(this.yaw), s = Math.sin(this.yaw); return out.set(v.x * c + v.z * s, v.y, -v.x * s + v.z * c); }
  toWorld(v, out) { return this.toWorldDir(v, out).add(this.rig); }
  toLocal(v, out) { const c = Math.cos(this.yaw), s = Math.sin(this.yaw), x = v.x - this.rig.x, z = v.z - this.rig.z; return out.set(x * c - z * s, v.y - this.rig.y, x * s + z * c); }
  turn(a) { this.yaw = wrap(this.yaw + a); this.placeRig(); }

  placeRig() {
    // head rides above the board; it tips only part way with the slope so the horizon stays calm
    A.copy(this.up).lerp(UP, 0.5).normalize().multiplyScalar(TUNE.eye - TUNE.wheel).add(this.pos);
    B.set(this.feet.x, this.eyeY, this.feet.z);
    this.toWorldDir(B, C); this.rig.copy(A).sub(C);
  }

  // input: {head:{p,q}, hands:[{p,q,trigger,grip,stick,valid}×2]}, everything in the player's own room space
  update(dt, input) {
    dt = Math.min(dt, 0.05);
    const head = input.head;
    if (this.fresh) { this.lastHead = head.p.clone(); }
    // walking around the room carries the board with you; leaning does not
    this.lean.set(head.p.x - this.feet.x, 0, head.p.z - this.feet.z);
    const L = this.lean.length(), follow = L > 0.34 ? 1 - 0.34 / L : 1 - Math.exp(-dt / 5);
    D.copy(this.lean).multiplyScalar(follow); this.feet.add(D); this.lean.sub(D);
    this.toWorldDir(D, E1); this.pos.add(E1);
    this.toWorldDir(this.lean, E1);
    const heading = this.heading(F1);
    this.leanSide = E1.x * -heading.z + E1.z * heading.x; this.leanBack = -(E1.x * heading.x + E1.z * heading.z);
    const pump = this.fresh ? 0 : (head.p.y - this.lastHead.y) / dt; this.lastHead.copy(head.p);
    this.pump = clamp((this.pump || 0) * 0.7 + pump * 0.3, -2, 2);

    this.hands.forEach((h, i) => {
      const s = input.hands[i]; h.valid = s.valid !== false;
      h.from.copy(this.fresh || !h.wasValid ? s.p : h.prev); h.to = s.p; h.wasValid = h.valid;
      D.copy(s.p).sub(h.from).divideScalar(dt); if (D.length() > 12) D.setLength(12);
      h.vel.lerp(D, this.fresh ? 1 : 0.6);
      h.prev.copy(s.p); h.quatL = s.q; h.wasTrigger = h.trigger; h.trigger = !!s.trigger; h.wasGrip = h.grip; h.grip = !!s.grip; h.stick = s.stick || [0, 0]; h.trick = s.trick || null;
    });
    if (this.fresh) for (const h of this.hands) { h.vel.set(0, 0, 0); this.toWorld(h.from, h.pos); }
    this.fresh = false;

    const n = Math.max(1, Math.ceil(dt * 120)), q = dt / n;
    for (let i = 1; i <= n; i++) {
      for (const h of this.hands) h.local.copy(h.from).lerp(h.to, i / n);
      this.step(q);
    }
    this.toWorld(head.p, this.headW);
    this.blockHead();
    Y.setFromAxisAngle(UP, this.yaw);
    this.headQ.copy(Y).multiply(head.q);
    for (const h of this.hands) { h.quat.copy(Y).multiply(h.quatL); if (!h.valid) this.toWorld(h.local, h.pos); }
    this.flicks(dt, input); this.grabs(dt); this.scoring(dt); this.duckHits(dt);
  }

  heading(out) { return this.vel.lengthSq() > 0.25 ? out.copy(this.vel).setY(0).normalize() : out.copy(this.dir).setY(0).normalize(); }
  get speed() { return this.vel.length(); }
  get supported() { return this.grounded || !!this.grind; }

  step(dt) {
    this.popT += dt; this.grindCool -= dt; this.touchdown += dt;
    if (!this.grind) this.vel.y -= TUNE.gravity * dt;
    this.placeRig();
    for (const h of this.hands) if (h.valid) this.hand(h, dt);
    this.checkPop();
    if (this.grind) this.stepGrind(dt); else this.stepBoard(dt);
    this.up.lerp(this.grind ? UP : this.ground, 1 - Math.exp(-dt * (this.supported ? 16 : 5))).normalize();
    this.placeRig();
  }

  // ------------------------------------------------------------ hands
  hand(h, dt) {
    this.toWorld(h.local, T);
    // walk the hand from where it was to where it wants to be, sliding on anything solid
    P.copy(h.pos); D.copy(T).sub(P);
    if (D.length() > 0.9) P.copy(T);
    const hops = Math.max(1, Math.ceil(D.length() / 0.05)); let touched = false;
    for (let i = 1; i <= hops; i++) {
      P.lerp(T, 1 / (hops - i + 1));
      const d = handSdf(P.x, P.y, P.z) - TUNE.hand;
      if (d < 0) { normal(handSdf, P, N); P.addScaledVector(N, -d); touched = true; h.n.copy(N); }
    }
    h.pos.copy(P); h.touchT = touched ? 0 : h.touchT + dt;
    this.toWorldDir(h.vel, W);
    const into = -W.dot(h.n);
    h.age = touched && h.touch ? h.age + dt : 0;
    if (touched && !h.touch) { h.peak = 0; h.plant = 0; h.planted = false; this.emit('slap', { hand: h, power: clamp(into / 3, 0.05, 1) }); }
    h.touch = touched; h.press = touched ? into : 0; h.peak = touched ? Math.max(h.peak * Math.exp(-dt * 10), into) : 0;
    if (!touched) { h.scrape = 0; return; }

    S.copy(W).addScaledVector(h.n, into).negate();       // sweep: the way this hand wants to send you
    if (this.supported) this.shove(h, S, dt);
    else {
      // in the air your hands carry you: hold on, haul up, push off
      const want = h.grip && h.age < 0.09 ? 0 : Math.max(into, 0) * 1.22, vn = this.vel.dot(h.n);
      if (vn < want) this.vel.addScaledVector(h.n, want - vn);
      D.copy(S).sub(this.vel); D.addScaledVector(h.n, -D.dot(h.n));
      const most = (h.grip ? 220 : this.popT < 0.22 ? 0 : 42) * dt;      // a pop keeps its roll speed
      if (D.length() > most) D.setLength(most);
      this.vel.add(D);
      const deep = clamp(P.sub(T).dot(h.n), 0, 0.4); this.pos.addScaledVector(h.n, Math.min(deep * 0.2, 4 * dt));
      h.plant += dt;
    }
    h.scrape = this.vel.length();
  }

  shove(h, sweep, dt) {
    if (this.grind) { const v = sweep.dot(this.grind.tan) * this.grind.sign; if (v > this.grind.v) this.grind.v = Math.min(this.grind.v + 14 * dt, v * 1.2); return; }
    sweep.addScaledVector(this.ground, -sweep.dot(this.ground));
    this.vel.addScaledVector(this.ground, -this.vel.dot(this.ground));
    const s = sweep.length(), v = this.vel.length();
    if (s > 0.45) {
      if (h.age < 0.035) return;
      D.copy(sweep).divideScalar(s);
      const goal = Math.min(TUNE.maxRoll, TUNE.pushGain * s + TUNE.pushKeep * v), align = v > 0.05 ? this.vel.dot(D) / v : 1;
      if (v < 0.9 || align > -0.2) {
        if (v > 0.05) this.bend(D, (v < 0.9 ? 14 : 2.6 * clamp(s / 2, 0, 1)) * dt); else this.vel.copy(D).multiplyScalar(0.06);
        const now = this.vel.length(); if (now < goal) this.vel.multiplyScalar(Math.min(goal, now + 26 * dt) / Math.max(now, 1e-3));
        h.pushing = 0.15;
      } else this.slow(15 * dt);
    } else if (v > 0.3) {
      // a hand left on the ground is a rudder: it slows you a little and swings you round it
      this.slow((h.grip ? 9 : 1.2) * dt);
      this.toWorldDir(h.local, D); this.toWorldDir(this.feet, E1); D.sub(E1);
      const side = (D.x * -this.vel.z + D.z * this.vel.x) / v;
      this.steer(clamp(side / 0.35, -1, 1) * 1.9 * clamp(v / 2, 0, 1) * dt);
    }
  }
  slow(dv) { const v = this.vel.length(); this.vel.multiplyScalar(Math.max(0, v - dv) / Math.max(v, 1e-4)); }
  steer(a) { this.vel.applyAxisAngle(this.ground, -a); }
  bend(dir, most) {
    const v = this.vel.length(); D2.copy(this.vel).divideScalar(v);
    const a = Math.acos(clamp(D2.dot(dir), -1, 1)); if (a < 1e-3) return;
    X.crossVectors(D2, dir); if (X.lengthSq() < 1e-6) X.copy(this.ground);
    this.vel.applyAxisAngle(X.normalize(), Math.min(a, most));
  }

  checkPop() {
    const [a, b] = this.hands, down = h => -this.toWorldDir(h.vel, W).y;
    let slam = 0;
    // straight down is a pop, back along the ground is a push. Wait a few hundredths after
    // contact to see which one this is, so a hard slap at the start of a push stays a push
    const sweep = h => Math.hypot(h.vel.x, h.vel.z), hit = h => Math.max(h.press, h.peak);
    if (a.touch && b.touch) { if (Math.min(a.age, b.age) > 0.035 && (a.press + b.press) / 2 > 0.8 && a.press + b.press > sweep(a) + sweep(b)) slam = (hit(a) + hit(b)) / 2; }
    else for (const h of this.hands) if (h.touch && h.age > 0.035 && h.press > 3 && h.press > sweep(h) * 2) slam = h.press * 0.55;
    if (this.grind) { slam = 0; const s = Math.min(down(a), down(b)); if (this.grind.t > 0.2 && s > 1.9) slam = s; }   // rails are out of arm's reach
    if (slam < TUNE.popSlam) return;
    const lift = clamp(1.5 + slam * 0.85, 2.4, 4.7);
    if (this.supported && this.popT > 0.25 && !this.bail) {
      D.copy(this.grind ? UP : this.ground).lerp(UP, 0.35).normalize();
      if (this.grind) this.leaveGrind();
      const vn = Math.max(0, this.vel.dot(D)); this.vel.addScaledVector(D, Math.max(lift - vn, lift * 0.5));
      this.popped = lift; this.popDir = D.clone(); this.popT = 0; this.grounded = false; this.airT = 0.05; this.takeoff(); this.didPop = true; this.pos.y += 0.02;
      this.emit('pop', { power: lift / 4.7 });
    } else if (this.popT < 0.1 && lift > this.popped) { this.vel.addScaledVector(this.popDir, lift - this.popped); this.popped = lift; }
  }
  takeoff() { this.spin = 0; this.takeoffY = this.pos.y; this.peakY = this.pos.y; this.lastYaw = null; this.didPop = false; this.vert = this.ground.y < 0.45; }

  // ------------------------------------------------------------ board
  stepBoard(dt) {
    const was = this.grounded, before = Math.sqrt(Math.max(0, this.vel.lengthSq() - this.vel.dot(this.ground) ** 2));
    this.pos.addScaledVector(this.vel, dt);
    let hit = 0, near = false;
    for (let i = 0; i < 3; i++) {
      const d = sdf(this.pos.x, this.pos.y, this.pos.z) - TUNE.wheel;
      if (d > 0.012) break;
      normal(sdf, this.pos, N);
      if (d < 0) this.pos.addScaledVector(N, -d);
      const vn = this.vel.dot(N);
      if (vn < 0) { hit = Math.max(hit, -vn); this.vel.addScaledVector(N, -vn); }
      if (N.y > -0.05 && vn < 0.35 && this.popT > 0.08) { near = true; if (N.y > 0.03 || !was) this.ground.copy(N); }
    }
    const wall = near && this.ground.y < 0.25 && !was && poolD(this.pos.x, Math.min(this.pos.y, 0), this.pos.z) > 0.3 && this.pos.y < 0.5;
    if (near && !wall) {
      if (!was) this.land(hit);
      this.grounded = true; this.airT = 0;
      // curves and gentle kinks turn your speed instead of eating it
      if (was && hit < before * 0.4 && before > 0.2) this.vel.setLength(before);
      if (was && hit > 1.2) this.emit('bump', { power: clamp(hit / 5, 0, 1) });
      this.roll(dt);
    } else {
      if (was) { this.takeoff(); this.airT = 0; }
      this.grounded = false; this.airT += dt; this.peakY = Math.max(this.peakY, this.pos.y);
      // coming off a wall: drift back over the transition unless you shove yourself elsewhere
      if (this.vert && !this.hands.some(h => h.touch)) { D.copy(this.ground).setY(0); if (D.lengthSq() > 0.01) { D.normalize(); const o = this.vel.dot(D); if (o > -0.6 && o < 0.45) this.vel.addScaledVector(D, 1.6 * dt); } }
      if (!this.vert) this.ground.lerp(UP, 1 - Math.exp(-dt * 3)).normalize();
      this.vel.multiplyScalar(1 - TUNE.air * dt);
      this.tryGrind();
    }
  }
  roll(dt) {
    let v = this.vel.length();
    this.slow((TUNE.drag + 0.012 * v * v) * dt * (v < 0.4 ? 2.5 : 1));
    if (this.ground.y < 0.95 && v > 0.5 && this.pump > 0.15) this.vel.multiplyScalar(1 + this.pump * 0.5 * dt);
    v = this.vel.length(); if (v > 11) this.vel.setLength(11);
    const l = this.leanSide, bend = Math.sign(l) * clamp((Math.abs(l) - 0.05) / 0.17, 0, 1);
    if (bend && v > 0.4) this.steer(bend * 1.7 * clamp(v / 2.5, 0, 1) * dt);
    // the board swings to face the way it rolls, nose or tail first
    this.dir.addScaledVector(this.ground, -this.dir.dot(this.ground)); if (this.dir.lengthSq() < 1e-4) this.dir.copy(this.vel); this.dir.normalize();
    if (v > 0.25) {
      D.copy(this.vel).divideScalar(v); const sgn = D.dot(this.dir) < -0.05 ? -1 : 1; D.multiplyScalar(sgn);
      const a = Math.acos(clamp(D.dot(this.dir), -1, 1));
      if (a > 1e-3) { X.crossVectors(this.dir, D); if (X.lengthSq() < 1e-8) X.copy(this.ground); this.dir.applyAxisAngle(X.normalize(), Math.min(a, 13 * dt)); }
      if (this.autoTurn) this.followYaw(dt, v);
    }
    const mv = this.leanBack > 0.12 && v > 1 && !this.bail; this.manual = mv ? this.manual + dt : 0;
  }
  followYaw(dt, v) {
    const flat = Math.hypot(this.vel.x, this.vel.z); if (flat < 0.8) return;
    const a = wrap(Math.atan2(-this.vel.x, -this.vel.z) - this.yaw);
    this.yaw = wrap(this.yaw + clamp(a * 5, -3.4, 3.4) * dt * clamp(flat / 2, 0, 1));
  }
  land(hit) {
    const air = this.airT; this.touchdown = 0; if (air < 0.08) return;
    this.emit('land', { power: clamp(hit / 6, 0.1, 1), air });
    const f = this.flip;
    if (f) { if (f.t / f.time > 0.72) this.endFlip(); else { this.crash(); return; } }
    if (this.didPop && air > 0.3 && !this.airTricks) this.trick('Ollie', 50);
    const turns = Math.round(Math.abs(this.spin) / Math.PI);
    if (turns && air > 0.35) this.trick(`${turns * 180}`, turns * 120);
    const height = this.peakY - Math.max(this.takeoffY, this.pos.y);
    if (height > 0.9) this.trick(`${height.toFixed(1)} m air`, Math.round(height * 100));
    this.airTricks = 0; this.combo.live = 1.25;
  }
  crash() {
    this.flip = null; this.grab = null; this.bail = 0.9; this.airTricks = 0; this.vel.multiplyScalar(0.45);
    this.combo = { names: [], pts: 0, live: 0, open: false }; this.emit('bail');
  }

  // ------------------------------------------------------------ grinds
  tryGrind() {
    if (this.grindCool > 0 || this.airT < 0.1 || this.vel.y > 0.6 || this.bail) return;
    P.copy(this.pos); P.y -= TUNE.wheel * 0.6; const near = nearestRail(P, 0.3); if (!near) return;
    railPoint(near.rail, near.s, P, D); const along = this.vel.dot(D), flat = Math.hypot(this.vel.x, this.vel.z);
    if (Math.abs(along) < 1.3 || Math.abs(along) < flat * 0.62) return;
    const cross = Math.abs(this.dir.x * D.x + this.dir.z * D.z) < 0.6;
    if (this.flip) { if (this.flip.t / this.flip.time > 0.6) this.endFlip(); else return; }
    this.grind = { rail: near.rail, s: near.s, v: Math.abs(along), sign: Math.sign(along), tan: D.clone(), t: 0, cross, name: cross ? 'Boardslide' : near.rail.name === 'pool coping' ? 'Pool coping grind' : '50-50 grind' };
    this.emit('grind', { power: 0.7 }); this.trick(this.grind.name, 100); this.airTricks = 1;
  }
  stepGrind(dt) {
    const g = this.grind; g.t += dt; g.s += g.sign * g.v * dt;
    const end = !g.rail.loop && (g.s < 0 || g.s > g.rail.length);
    railPoint(g.rail, clamp(g.s, g.rail.loop ? -1e9 : 0, g.rail.loop ? 1e9 : g.rail.length), P, g.tan);
    g.v += -g.tan.y * g.sign * TUNE.gravity * 0.8 * dt - 0.7 * dt;
    P.y += TUNE.wheel * 0.75; this.pos.lerp(P, 1 - Math.exp(-dt * 30));
    this.vel.copy(g.tan).multiplyScalar(g.sign * g.v); this.combo.pts += 100 * dt;
    D.copy(g.tan).multiplyScalar(g.sign); if (D.dot(this.dir) < 0) D.negate(); if (!g.cross) this.dir.lerp(D, 1 - Math.exp(-dt * 14)).normalize();
    if (this.autoTurn) this.followYaw(dt, g.v);
    const off = g.t > 0.35 && Math.abs(this.leanSide) > 0.17;
    if (end || g.v < 0.7 || off) {
      this.heading(F1); this.leaveGrind();
      if (end) this.vel.y += 0.7; if (off) { const s = Math.sign(this.leanSide) * 1.3; this.vel.x += -F1.z * s; this.vel.z += F1.x * s; this.vel.y += 0.8; }
      this.takeoff();
    }
  }
  leaveGrind() { this.grind = null; this.grindCool = 0.45; this.grounded = false; this.airT = 0.05; this.ground.copy(UP); this.combo.live = 1.25; this.emit('grindEnd'); }

  // ------------------------------------------------------------ tricks
  // hold a trigger in the air and flick that hand; or flick a thumbstick
  flicks(dt) {
    if (this.flip) { const f = this.flip; f.t += dt; if (f.t >= f.time) this.endFlip(); }
    for (const h of this.hands) {
      h.flickT -= dt; h.pushing = Math.max(0, (h.pushing || 0) - dt);
      const [sx, sy] = h.stick, tilt = Math.max(Math.abs(sx), Math.abs(sy)); let x = 0, y = 0, z = 0;
      if (h.side < 0 && tilt > 0.7 && h.stickArmed) { h.stickArmed = false; x = Math.abs(sx) >= Math.abs(sy) ? sx : 0; z = x ? 0 : sy; }
      else if (tilt < 0.35) h.stickArmed = true;
      if (h.trick) { this.startFlip(h.trick); h.flickT = 0.3; }     // a key or button names its trick outright
      if (h.trigger && h.flickT <= 0 && !h.touch) {
        this.toWorldDir(h.vel, W); const f = this.heading(F1), side = W.x * -f.z + W.z * f.x, fwd = W.x * f.x + W.z * f.z;
        const m = Math.max(Math.abs(side), Math.abs(fwd), W.y), rest = Math.abs(side) + Math.abs(fwd) + Math.max(W.y, 0) - m;
        if (m > 1.7 && m > rest * 1.15) { h.flickT = 0.35; if (m === W.y) y = 1; else if (m === Math.abs(side)) x = side; else z = -fwd; }
      }
      if (x || y || z) this.startFlip(y ? 'tre' : x ? (x < 0 ? 'kickflip' : 'heelflip') : z < 0 ? 'shove' : 'fsshove');
    }
    if (!this.supported) {
      // turning round in mid air, in your room or on the stick, counts as a spin
      F1.set(0, 0, -1).applyQuaternion(this.headQ); const y = Math.atan2(-F1.x, -F1.z);
      if (this.lastYaw != null) { const d = wrap(y - this.lastYaw); if (Math.abs(d) < 1.2) this.spin += d; } this.lastYaw = y;
      if (this.airSpin) { const a = this.airSpin * 5.6 * dt; this.turn(a); this.dir.applyAxisAngle(UP, a); }
    }
  }
  startFlip(kind) {
    if (this.supported || this.flip || this.grab || this.bail || this.airT < 0.03) return false;
    const [roll, yaw, time] = SPIN[kind]; this.flip = { kind, roll, yaw, time, t: 0 }; this.emit('flip'); return true;
  }
  endFlip() { const f = this.flip; this.flip = null; if (!f) return; if (f.yaw % 1) this.dir.negate(); this.trick(...TRICKS[f.kind]); this.airTricks = 1; this.emit('catch'); }

  grabs(dt) {
    const near = h => { P.copy(this.pos).addScaledVector(this.up, 0.06); return h.grip && h.pos.distanceTo(P) < 0.55; };
    if (!this.supported && this.airT > 0.06 && !this.flip) {
      const on = this.hands.filter(h => near(h) && !h.touch);
      if (on.length && !this.grab) {
        const h = on[0]; D.copy(h.pos).sub(this.pos); const along = D.dot(this.dir);
        const name = on.length > 1 ? 'Double grab' : along > 0.2 ? 'Nosegrab' : along < -0.2 ? 'Tailgrab' : h.side < 0 ? 'Melon' : 'Indy';
        this.grab = { name, t: 0, along: clamp(along, -0.36, 0.36), side: h.side }; this.emit('grab', { hand: h });
      } else if (this.grab && !on.length) this.grab = null;
      if (this.grab) { this.grab.t += dt; if (this.grab.t > 0.12 && !this.grab.paid) { this.grab.paid = true; this.trick(this.grab.name, 130); this.airTricks = 1; } if (this.grab.paid) this.combo.pts += 160 * dt; }
    } else this.grab = null;
    for (const h of this.hands) h.holding = this.grab && near(h) ? 'board' : null;
    for (const h of this.hands) if (h.touch && !this.supported && h.plant > 0.22 && !h.planted && sdf(this.pos.x, this.pos.y, this.pos.z) > 0.3) {
      h.planted = true; this.trick('Handplant', 300); this.airTricks = 1; this.emit('plant', { hand: h });
    } else if (h.planted && h.touch && !this.supported && h.plant < 2) this.combo.pts += 150 * dt;
    if (this.manual > 0.35 && !this.inManual) { this.inManual = true; this.trick('Manual', 80); } if (this.manual) { this.combo.pts += 60 * dt; if (this.inManual) this.combo.live = 0.8; } else this.inManual = false;
    this.bail = Math.max(0, this.bail - dt);
  }
  trick(name, pts) {
    const c = this.combo; c.names.push(name); c.pts += pts; c.open = true; c.live = 1.25;
    this.emit('trick', { name, pts });
  }
  scoring(dt) {
    const c = this.combo; if (!c.open) return;
    if (this.supported && !this.grind) c.live -= dt;
    if (c.live <= 0) {
      const mult = Math.min(c.names.length, 10), total = Math.round(c.pts / 10) * 10 * mult; this.score += total; this.best = Math.max(this.best, total);
      this.emit('bank', { total, mult, names: c.names }); this.combo = { names: [], pts: 0, live: 0, open: false };
    }
  }

  blockHead() {
    const d = sdf(this.headW.x, this.headW.y, this.headW.z) - 0.17; if (d >= 0) return;
    normal(sdf, this.headW, N); N.y = Math.min(N.y, 0); if (N.lengthSq() < 0.04) return; N.normalize();
    this.pos.addScaledVector(N, -d); const vn = this.vel.dot(N); if (vn < 0) this.vel.addScaledVector(N, -vn * 1.2);
    this.headW.addScaledVector(N, -d); this.placeRig();
  }
  duckHits(dt) {
    for (const k of this.ducks) {
      if (k.hit) {
        k.hit += dt; k.vel.y -= 7 * dt; k.pos.addScaledVector(k.vel, dt);
        const d = sdf(k.pos.x, k.pos.y, k.pos.z) - 0.16; if (d < 0) { normal(sdf, k.pos, N); k.pos.addScaledVector(N, -d); const vn = k.vel.dot(N); if (vn < 0) { k.vel.addScaledVector(N, -1.7 * vn); k.vel.multiplyScalar(0.8); if (vn < -1) this.emit('squeak', { power: 0.3 }); } }
        continue;
      }
      for (const h of this.hands) if (h.pos.distanceTo(k.pos) < 0.34 || this.headW.distanceTo(k.pos) < 0.3) {
        k.hit = dt; this.toWorldDir(h.vel, W); k.vel.copy(this.vel).multiplyScalar(0.8).addScaledVector(W, 0.6); k.vel.y = Math.max(k.vel.y, 2.6) + 1; this.duckCount++;
        this.emit('duck', { hand: h, left: this.ducks.length - this.duckCount }); this.trick('Duck slap', 250); break;
      }
    }
  }
}
const A = new Vector3(), B = new Vector3(), C = new Vector3(), D = new Vector3(), D2 = new Vector3(), E1 = new Vector3(), F1 = new Vector3(), N = new Vector3(), P = new Vector3(), S = new Vector3(), T = new Vector3(), W = new Vector3(), X = new Vector3(), Y = new Quaternion();

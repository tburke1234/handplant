// Off the board: you move on your hands, Gorilla Tag style. Whatever a hand touches
// it sticks to, and your body goes the other way. Let go while moving and you fly.
// The same body also walks, jumps and climbs from plain key or thumb wishes.
import { Vector3, Quaternion } from '../vendor/three.module.min.js';
import { sdf, handSdf, normal } from './park.js?v=27'; import { at, level, stream, froth, FLOOR, SEA, bedAt } from './wave.js?v=27';
const UP = new Vector3(0, 1, 0), { sin, cos, abs, min, max, sign, PI, exp, hypot, atan2 } = Math, clamp = (v, a, b) => max(a, min(b, v)), smooth = t => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };
export const WALK = { gravity: 8.8, hand: 0.07, reach: 1.1, boost: 1.25, top: 7.8, eye: 0.8, run: 5.6, jump: 4.9, climb: 3.1 };
const BODY = [[0, 0.16], [-0.3, 0.17]];      // head, and the belly under it: [height from the eyes, radius]

export class Foot {
  constructor(s) { this.s = s; this.v = new Vector3(); this.head = new Vector3(); this.past = Array.from({ length: 7 }, () => new Vector3()); this.pi = 0; this.gait = 0; this.lift = 0; this.plant = [0, 1].map(() => ({ p: new Vector3(), from: new Vector3(), n: new Vector3(0, 1, 0), t: 1 })); this.wall = new Vector3(); this.f = new Vector3(); this.r = new Vector3(); }
  start(head, v) { this.down = 0; this.deep = 0; this.rolled = 1.6; this.kick = 0; this.head.copy(head); this.v.copy(v); if (this.v.length() > 11) this.v.setLength(11); this.t = 0; this.grounded = false; this.climbing = 0; this.bob = 0; this.airT = 0; this.jumpT = 1; for (const p of this.past) p.set(0, 0, 0); for (const h of this.s.hands) { h.lock = null; h.touch = false; } this.plant.forEach((k, i) => { k.p.copy(this.s.hands[i].show); k.from.copy(k.p); k.t = 1; k.down = false; }); }
  // move the body, sliding along anything solid. Returns how hard it hit
  slide(move) {
    let hit = 0; const n = max(1, Math.ceil(move.length() / 0.05)), H = this.head;
    for (let i = 0; i < n; i++) { H.addScaledVector(move, 1 / n); for (const [y, r] of BODY) { P.copy(H); P.y += y - (this.tall || 0); const d = sdf(P.x, P.y, P.z) - r; if (d >= 0) continue; normal(sdf, P, N); H.addScaledVector(N, -d); const vn = this.v.dot(N); if (vn < 0) { hit = max(hit, -vn); this.v.addScaledVector(N, -vn); if (N.y > 0.5) this.belly = 0.1; } } }
    return hit;
  }
  // slide a palm from a to b and stop at the first thing it meets
  reach(a, b, out) {
    D.subVectors(b, a); const L = D.length(), n = max(1, Math.ceil(L / 0.035)); out.copy(a); for (let i = 1; i <= n; i++) { out.lerpVectors(a, b, i / n); const d = handSdf(out.x, out.y, out.z) - WALK.hand; if (d < 0) { normal(handSdf, out, N); out.addScaledVector(N, -d); return true; } } return false;
  }

  // ------------------------------------------------------------ real hands
  hands(dt, input) {
    const s = this.s, v = this.v, H = this.head; this.t += dt; this.free = max(0, (this.free || 0) - dt); this.belly = max(0, (this.belly || 0) - dt); this.walk = max(0, (this.walk || 0) - dt); { const up = SEA.beach ? max(this.walk > 0 ? 0.2 : 0, clamp((this.wade || 0) - 0.32, 0, 0.32)) : 0; this.tall = (this.tall || 0) + (up - (this.tall || 0)) * (1 - exp(-dt * 6)); } let was = s.hands.some(h => h.touch);
    if (!was) { v.y = max(v.y - WALK.gravity * dt, -16); if (this.belly > 0 && !(this.walk > 0)) v.multiplyScalar(exp(-dt * 5)); }
    // fall, and follow your real head as you move it
    s.toWorld(input.head.p, W); M.copy(W).addScaledVector(v, was ? 0 : dt).sub(H); if (M.length() > 1.2) M.setLength(1.2); const hit = this.slide(M); s.rig.add(M.copy(H).sub(W)); if (hit > 2.2) s.emit('thud', { power: clamp(hit / 9, 0.1, 1) });
    // each hand: did it meet something? then your body moves instead of the hand
    let n = 0; M.set(0, 0, 0);
    s.hands.forEach((h, i) => {
      const cur = C[i]; h.off = false; if (!h.valid || h.carry) { h.touch = false; h.lock = null; return; } if (this.walk > 0 && !h.grip) { h.touch = false; h.lock = null; s.toWorld(h.local, h.pos); return; } s.toWorld(h.local, cur); D2.subVectors(cur, H); if (D2.length() > WALK.reach) cur.copy(H).addScaledVector(D2, WALK.reach / D2.length()); if (h.pos.distanceTo(cur) > 1.3) h.pos.copy(cur);
      // a fresh squeeze sticks the hand; keeping the button held afterwards never glues you down again
      const fresh = h.grip && !h.held; h.held = h.grip; if (!h.grip) h.lock = null; else if (!h.lock && fresh) h.want = 0.35; h.want = h.grip ? (h.want || 0) - dt : 0;
      if (h.lock && h.n.y > 0.7 && D.subVectors(cur, h.lock).dot(h.n) > 0.13) { h.lock = null; h.touch = false; }      // lift it off the floor and it comes free
      if (h.grip && !h.lock && h.want > 0) { const d = handSdf(cur.x, cur.y, cur.z) - WALK.hand; if (d < 0.13) { normal(handSdf, cur, N); h.lock = cur.clone().addScaledVector(N, -d); h.n.copy(N); if (!h.touch) s.emit('slap', { hand: h, power: 0.7 }); h.pos.copy(h.lock); h.touch = true; } }
      if (h.lock) { M.add(D.subVectors(h.lock, cur)); n++; h.off = true; return; }
      const met = this.reach(h.pos, cur, P), near = h.touch && handSdf(cur.x, cur.y, cur.z) - WALK.hand < 0.014 && s.toWorldDir(h.vel, W).dot(h.n) < 0.25;
      if ((met || near) && !(this.free > 0)) { if (!h.touch) { h.n.copy(N); s.toWorldDir(h.vel, W).add(v); s.emit('slap', { hand: h, power: clamp(-W.dot(N) / 4, 0.06, 1) }); h.pos.copy(P); } M.add(D.subVectors(h.touch ? h.pos : P, cur)); n++; h.off = true; h.touch = true; } else h.touch = false;
    });
    if (n) {
      if (n > 1) M.multiplyScalar(0.5); if (M.length() > 0.6) M.setLength(0.6); W.copy(H); v.set(0, 0, 0); this.slide(M); D.subVectors(H, W); s.rig.add(D); const now = D.length() / dt; this.past[this.pi++ % 7].copy(D).divideScalar(dt); this.grounded = true; this.airT = 0;
      // a hard shove that runs out of arm: you leave the ground, you do not stop dead
      D.set(0, 0, 0); for (const p of this.past) D.addScaledVector(p, 1 / 7); const L = D.length(); if (L > 1.5 && now < L * 0.55 && !s.hands.some(h => h.lock) && s.hands.every(h => !h.touch || D.dot(h.n) > L * 0.25)) { v.copy(D).multiplyScalar(min(WALK.boost, WALK.top / L)); for (const h of s.hands) h.touch = false; for (const p of this.past) p.set(0, 0, 0); this.free = 0.12; this.grounded = false; if (L > 2.2) s.emit('leap', { power: clamp(L / 7, 0, 1) }); }
    } else {
      this.airT += dt; if (was) { D.set(0, 0, 0); for (const p of this.past) D.addScaledVector(p, 1 / 7); const L = D.length(); if (L > 0.35) { v.copy(D).multiplyScalar(min(WALK.boost, WALK.top / L)); if (L > 2.2) s.emit('leap', { power: clamp(L / 7, 0, 1) }); } } for (const p of this.past) p.set(0, 0, 0); this.grounded = this.belly > 0;
    }
    // where each palm ends up
    s.hands.forEach((h, i) => {
      if (!h.valid || h.carry) { s.toWorld(h.local, h.pos); return; } s.toWorld(h.local, P); D2.subVectors(P, H); if (D2.length() > WALK.reach) P.copy(H).addScaledVector(D2, WALK.reach / D2.length()); if (h.lock) { h.pos.copy(h.lock); if (h.pos.distanceTo(P) > 0.55) h.lock = null; return; }
      if (this.reach(h.pos, P, W)) { h.n.lerp(N, 0.5).normalize(); if (!h.touch) h.pos.copy(W); else h.pos.lerp(W, 0.04); if (h.pos.distanceTo(P) > 0.5) h.pos.copy(W); } else h.pos.copy(P);
    });
  }

  // ------------------------------------------------------------ in the sea
  // you float with your head out. A hand pulled through the water pushes you the other way, as it does
  // when you swim, so pull back to go on, push down to come up, pull up to dive
  swim(dt, input) {
    const s = this.s, v = this.v, H = this.head, w = s.wish, keys = s.autoTurn, out = s.tumble > 0; this.t += dt; this.jumpT += dt; this.grounded = false; this.belly = 0; this.climbing = 0; for (const h of s.hands) { h.lock = null; h.held = h.grip; }
    if (!keys) { s.toWorld(input.head.p, W); M.copy(W).sub(H); if (M.length() > 1) M.setLength(1); H.add(M); s.rig.add(M.copy(H).sub(W)); } F2.set(0, 0, -1).applyQuaternion(s.headQ);
    const n = max(1, Math.ceil(dt * 90)), h_ = dt / n; let paddle = 0;
    for (let i = 0; i < n; i++) {
      const top = level(H.x, H.z, N2), wet = clamp((top - (H.y - 0.62)) / 0.78, 0, 1), deep = this.deep = max(0, top - H.y); stream(H.x, H.y - 0.3 - top, H.z, T); this.wet = wet;
      // you weigh a little less than water: a push up that is strongest at the top and gentle further down
      v.y -= WALK.gravity * h_; v.y += WALK.gravity * h_ * (out && s.tumble > 0.45 ? wet * (deep > 0.9 ? 1.02 : 0.45) : wet < 0.52 ? wet / 0.52 : 1 + min(0.42, (wet - 0.52) * 1.4) * (this.down > 0 ? 0.1 : 1));
      D.subVectors(T, v); const r = D.length(); v.addScaledVector(D, min(0.9, wet * (0.75 + 0.42 * r) * h_)); if (wet < 0.2) v.y = max(v.y, -14);
      // strokes
      if (!out && !keys) for (const h of s.hands) {
        if (!h.valid || h.carry) continue; s.toWorldDir(h.vel, D2); s.toWorld(h.local, P); const under = clamp((level(P.x, P.z) - P.y + 0.06) / 0.12, 0, 1); D2.multiplyScalar(1.8).add(v).sub(T).negate(); D2.y *= D2.y < 0 ? 0.1 : 0.45; const q = D2.length(); if (q < 0.25 || !under) continue; if (q > 6) D2.multiplyScalar(6 / q); const way = D2.dot(F2) / q, good = 0.16 + 0.84 * smooth(way * 0.75 + 0.55); v.addScaledVector(D2, min(2.7 * q * good * under, 26) * clamp((4.6 - r) / 1.6, 0, 1) * h_); paddle = max(paddle, q * good * under);
      }
      else if (!out) { // keys: swim where you look. The mouse pulls you along like an arm
        const [mx, my] = w.move || [0, 0], c = cos(s.yaw), q = sin(s.yaw), dip = F2.y < -0.45 || deep > 0.35 ? 1 : 0; W.set(-q * my + c * mx, 0, -c * my - q * mx); if (dip && my > 0) W.set(F2.x * my + c * mx, F2.y * my, F2.z * my - q * mx); let l = W.length(); if (l > 1) W.divideScalar(l); let pull = 0; if (w.swing) for (const m of w.swing) if (m.on && !m.up) pull = max(pull, m.v); if (pull > 0.4) { D2.copy(F2); if (!dip) D2.setY(0).normalize(); W.addScaledVector(D2, min(1.6, pull * 0.42)); if (W.length() > 1.25) W.setLength(1.25); }
        l = W.length(); if (l > 0.05 && wet > 0.25) { v.addScaledVector(W, (!w.swing ? 4.4 : pull > 0.4 ? 9 : 3.2) * h_); paddle = max(paddle, l * 2); }
      }
      if (this.down > 0) { this.down -= h_; v.y -= 11 * h_; v.addScaledVector(D2.copy(F2).setY(0).normalize(), 3 * h_); }
      H.addScaledVector(v, h_); const sand = (SEA.beach ? bedAt(H.x, H.z) : FLOOR) + 0.35; if (H.y < sand) { H.y = sand; if (v.y < 0) v.y = 0; } if (!isFinite(H.y)) { H.set(H.x || 0, 1, H.z || 0); v.set(0, 0, 0); }
    }
    if (!keys) s.rig.add(M.copy(H).sub(W.copy(s.toWorld(input.head.p, W))));
    if (keys && w.jump && !out && this.wet > 0.3 && !(this.down > 0)) { this.down = 0.42; s.emit('dive', { power: 0.6 }); }
    // caught in the white water: over and over
    const f = froth(H.x, H.z); if (f > 0.35 && this.deep < 0.55 && !(this.rolled > 0) && !out) { const big = at(H.z)?.big || 1; s.tumble = s.tumbleFor = clamp(0.4 + 0.5 * big, 0.6, 2.3); this.rolled = 1.6 + 0.8 * big; v.y -= 0.5 + 1.2 * big; s.emit('churn', { power: f, big }); } this.rolled = max(0, (this.rolled || 0) - dt); if (out && s.tumble > 0.45 && this.deep < 0.8) v.y -= 9 * dt;
    // hands
    this.kick = (this.kick || 0) + (paddle - (this.kick || 0)) * (1 - exp(-dt * 6)); this.gait += dt * (0.35 + min(1.4, this.kick * 0.55));
    s.hands.forEach((h, i) => {
      h.touch = false; h.off = false; h.n.lerp(UP, 0.2).normalize(); const e = i ? 1 : -1; if (keys && h.carry) { this.hold(h, e, this.f.set(-sin(s.yaw), 0, -cos(s.yaw)), this.r.set(cos(s.yaw), 0, -sin(s.yaw))); return; } if (!keys) { s.toWorld(h.local, h.pos); return; } const c = cos(s.yaw), q = sin(s.yaw), F = this.f.set(-q, 0, -c), R = this.r.set(c, 0, -q), m = w.swing?.[i], a = (this.gait + i * 0.5) * 2 * PI, go = clamp(this.kick, 0, 1);
      T.copy(H).addScaledVector(R, e * (0.3 + 0.1 * (1 - go))); if (m?.on) { T.addScaledVector(F, m.f * 0.9 + 0.3); T.y -= m.up ? 0.02 : 0.32; } else { T.addScaledVector(F, 0.38 + 0.42 * go * cos(a)); T.y += -0.24 + go * (0.24 * sin(a) + 0.02) + (1 - go) * 0.05 * sin(this.t * 2 + i * 3); } if (out) { T.copy(H).addScaledVector(R, e * 0.45).addScaledVector(F, 0.35 + 0.25 * sin(this.t * 9 + i * 2)); T.y += 0.25 * cos(this.t * 8 + i); }
      h.pos.addScaledVector(v, dt); h.pos.lerp(T, 1 - exp(-dt * (m?.on ? 40 : 14))); if (h.pos.distanceTo(H) > 1.25) h.pos.copy(T); Q.setFromAxisAngle(UP, s.yaw + e * 0.12); h.quat.copy(Q).multiply(Q2.setFromAxisAngle(X.set(0, 0, 1), e * PI / 2)); s.toRoomDir(v, h.vel);
    });
  }

  // the hand that has the board under its arm
  hold(h, e, F, R) { h.touch = false; T.copy(this.head).addScaledVector(R, e * 0.31).addScaledVector(F, 0.2); T.y -= 0.56 - 0.02 * sin(this.gait * PI * 2); h.pos.copy(T); h.n.lerp(UP, 0.2).normalize(); Q.setFromAxisAngle(UP, this.s.yaw + e * 0.1); h.quat.copy(Q).multiply(Q2.setFromAxisAngle(X.set(0, 0, 1), e * PI / 2)); this.s.toRoomDir(this.v, h.vel); }

  // ------------------------------------------------------------ keys and thumbs
  keys(dt, w) {
    const s = this.s, v = this.v, H = this.head, [mx, my] = w.move || [0, 0], c = cos(s.yaw), q = sin(s.yaw), F = this.f.set(-q, 0, -c), R = this.r.set(c, 0, -q); this.t += dt; this.jumpT += dt; const out = s.tumble > 0;
    W.set(0, 0, 0); if (!out) W.addScaledVector(F, my).addScaledVector(R, mx); let l = W.length(); if (l > 1) W.divideScalar(l); const sw = !out && w.swing?.some(m => m.on) ? w.swing : null; let pull = 0; if (sw) for (const m of sw) if (m.on && !m.up) pull = max(pull, m.v);
    // ---- the ground under you
    let gap = 9; P.copy(H); for (let i = 0; i < 24; i++) { const d = sdf(P.x, P.y, P.z); if (d < 0.02) { gap = H.y - P.y; break; } P.y -= max(d, 0.02); if (H.y - P.y > 1.7) break; } const floorN = gap < 2 ? normal(sdf, P.setY(H.y - gap + 0.03), N2) : N2.copy(UP), stand = WALK.eye - (out ? 0.32 : 0);
    const was = this.grounded; this.grounded = gap < stand + (was ? 0.12 : 0.02) && v.y < 1.2 && this.jumpT > 0.12 && floorN.y > 0.45;
    // ---- a wall in front: climb it
    let climb = 0; if (!out && (l > 0.2 || sw)) { if (sw) D.copy(F); else D.copy(W).normalize(); for (const y of [-0.55, -0.25, 0.02]) { P.copy(H).addScaledVector(D, 0.42); P.y += y; const d = handSdf(P.x, P.y, P.z); if (d < 0.16 && normal(handSdf, P, N).y < 0.5 && N.dot(D) < -0.35) { climb = y < 0 ? 1 : 2; this.wall.copy(N).setY(0).normalize(); if (climb === 2) break; } } }
    if (climb) { if (!this.climbing) s.emit('slap', { hand: s.hands[0], power: 0.5 }); this.climbing = 0.12; this.grounded = false; } else if (this.climbing > 0) { this.climbing -= dt; if (this.climbing <= 0) { v.y = max(v.y, 2.7); v.addScaledVector(W, 1.6); } } // over the top
    if (sw && climb) { // a hand on the wall: hang there, and drag the mouse down to haul yourself up
      this.under = max(0, (this.under || 0) - dt); T.set(0, min(pull * 1.15, 6.5), 0).addScaledVector(this.wall, this.under > 0 ? 1.5 : pull > 0.4 ? -0.4 : -0.15); v.lerp(T, 1 - exp(-dt * 24)); this.airT = 0;
      if (w.jump) { v.copy(this.wall).multiplyScalar(3.4); v.y = 4.4; this.climbing = 0; this.jumpT = 0; s.emit('leap', { power: 0.7 }); }
    } else if (sw && this.climbing > 0) { v.y = max(v.y, 2.4); v.addScaledVector(F, 0.5);
    } else if (w.swing && this.grounded) { // sweep it back along the ground: your body goes the other way
      const along = v.dot(F), goal = pull > 0.4 ? min(WALK.top, pull * 1.75 + along * 0.35) : 0; if (goal > along) { T.copy(F).multiplyScalar(goal); v.x += (T.x - v.x) * (1 - exp(-dt * 16)); v.z += (T.z - v.z) * (1 - exp(-dt * 16)); } else { const k = exp(-dt * (sw && pull < 0.4 && !sw.some(m => m.on && m.up) ? 6 : SEA.beach ? 0.8 - 0.45 * (s.sprint || 0) : 1.5)); v.x *= k; v.z *= k; }
      if (!was && v.y < -2.2) s.emit('thud', { power: clamp(-v.y / 9, 0.1, 1) }); v.y = clamp((stand - gap) * 14, -3, 5); this.airT = 0; const go = SEA.beach ? null : sw?.find(m => m.on && !m.up && !m.leapt && m.v > 3 && m.f < -0.05);      // on the sand a hard swing is a faster run, not a hop
      if (w.jump || go) { v.y = go ? min(5, 2 + go.v * 0.45) : WALK.jump; if (go) go.leapt = true; this.grounded = false; this.jumpT = 0; s.emit('leap', { power: 0.6 }); }
    } else if (this.climbing > 0) {
      const up = (climb ? 1 : 0.9) * WALK.climb; T.copy(W).addScaledVector(this.wall, -W.dot(this.wall)).multiplyScalar(2.4); T.y = up; this.under = max(0, (this.under || 0) - dt); T.addScaledVector(this.wall, this.under > 0 ? 1.5 : -0.7); v.lerp(T, 1 - exp(-dt * 14));
      if (w.jump) { v.copy(this.wall).multiplyScalar(3.4).addScaledVector(W, 0.5); v.y = 4.4; this.climbing = 0; this.jumpT = 0; s.emit('leap', { power: 0.7 }); }
    } else if (this.grounded) {
      const want = (WALK.run + 2.2 * (s.sprint || 0)) * (w.slow ? 0.45 : 1) * (1 - 0.45 * clamp((this.wade || 0) / 0.6, 0, 1)); T.copy(W).multiplyScalar(want); T.addScaledVector(floorN, -T.dot(floorN)); const k = 1 - exp(-dt * (l > 0.1 ? 9 : 11)); v.x += (T.x - v.x) * k; v.z += (T.z - v.z) * k; if (!was && v.y < -2.2) { s.emit('thud', { power: clamp(-v.y / 9, 0.1, 1) }); this.bobV = v.y * 0.05; }
      const bounce = abs(sin(this.gait * PI)) * 0.075 * min(1, hypot(v.x, v.z) / 3); v.y = clamp((stand + bounce - gap) * 14, -3, 5); this.airT = 0;
      if (w.jump && !out) { v.y = WALK.jump; v.x *= 1.12; v.z *= 1.12; this.grounded = false; this.jumpT = 0; s.emit('leap', { power: 0.6 }); }
    } else { this.airT += dt; v.y -= WALK.gravity * dt; const k = 1 - exp(-dt * 1.6); if (l > 0.1) { const go = WALK.run + 2.2 * (s.sprint || 0); v.x += (W.x * go - v.x) * k; v.z += (W.z * go - v.z) * k; } }
    const hit = this.slide(M.copy(v).multiplyScalar(dt)); if (this.climbing > 0 && v.y < 0.6 && (l > 0.2 || pull > 0.6)) { this.under = 0.3; this.climbing = max(this.climbing, 0.3); } if (hit > 4 && !this.grounded) s.emit('thud', { power: clamp(hit / 9, 0.1, 1) });
    // ---- hands: one after the other, planted in the world while the body goes past
    const go = this.climbing > 0 ? abs(v.y) : hypot(v.x, v.z), stride = this.climbing > 0 ? 0.62 : 1.05 + go * 0.07; if (go > 0.35 && (this.grounded || this.climbing > 0)) this.gait += go * dt / stride; const side = Math.floor(this.gait) % 2;
    this.plant.forEach((k, i) => {
      const h = s.hands[i], e = i ? 1 : -1, held = this.grounded || this.climbing > 0; if (h.carry) { this.hold(h, e, F, R); k.down = false; return; } k.t = min(1, k.t + dt * (held ? 5.4 + go * 0.9 : 7)); const mine = Math.floor(this.gait) !== k.step && side === i;
      if (held && (mine || !k.down || k.p.distanceTo(H) > 1.42 || (go < 0.3 && k.t >= 1 && !k.idle))) {      // reach for the next hold
        k.step = Math.floor(this.gait); k.idle = go < 0.3; k.from.copy(h.pos); k.t = 0; k.down = true; T.copy(v).setY(0); if (T.length() > 0.1) T.normalize();
        if (this.climbing > 0) { k.p.copy(H).addScaledVector(this.wall, -0.2).addScaledVector(R, e * 0.24); k.p.y += 0.3; D.copy(this.wall).multiplyScalar(-1); } else { k.p.copy(H).addScaledVector(T, k.idle ? 0 : min(0.5, stride * 0.4)).addScaledVector(R, e * 0.23).addScaledVector(F, k.idle ? 0.5 : 0.2); k.p.y -= 0.3; D.set(0, -1, 0); }
        for (let j = 0; j < 14; j++) { const d = handSdf(k.p.x, k.p.y, k.p.z) - 0.03; if (d < 0.005) break; k.p.addScaledVector(D, min(d, 0.3)); if (k.p.distanceTo(H) > 1.15) { k.down = false; break; } } normal(handSdf, k.p, k.n); k.p.addScaledVector(k.n, 0.035); k.said = false;
      }
      if (!held) { k.down = false; const a = this.airT * 7 + i * 2; T.copy(H).addScaledVector(R, e * (out ? 0.5 : 0.36)).addScaledVector(F, 0.42 + (out ? sin(a) * 0.2 : 0)); T.y += -0.3 + (out ? cos(a) * 0.3 : clamp(v.y * 0.05, -0.12, 0.2)); h.pos.addScaledVector(v, dt); h.pos.lerp(T, 1 - exp(-dt * 11)); h.touch = false; h.n.lerp(UP, 0.2).normalize(); }
      else { const u = smooth(k.t); h.pos.lerpVectors(k.from, k.p, u); h.pos.addScaledVector(this.climbing > 0 ? this.wall : UP, sin(u * PI) * 0.17); h.touch = k.t > 0.85; h.n.lerp(k.n, 0.35).normalize(); if (h.touch && !k.said) { k.said = true; if (go > 0.5) s.emit('slap', { hand: h, power: 0.16 + go * 0.03 }); } }
      const m = sw?.[i]; if (m?.on) { // this one is on your mouse
        T.copy(H).addScaledVector(R, e * 0.25); if (climb) { T.addScaledVector(this.wall, -0.1); T.y += m.f * 0.95; D.copy(this.wall).multiplyScalar(-1); } else { T.addScaledVector(F, m.f * 0.9 + 0.36); T.y -= 0.25; D.set(0, -1, 0); }
        let on = false; for (let j = 0; j < 16; j++) { const d = handSdf(T.x, T.y, T.z) - 0.035; if (d < 0.006) { on = true; break; } T.addScaledVector(D, min(d, 0.3)); if (T.distanceTo(H) > 1.15) break; } if (on) normal(handSdf, T, N); else N.copy(UP); if (m.up) T.addScaledVector(N, 0.16); h.pos.addScaledVector(v, dt); h.pos.lerp(T, 1 - exp(-dt * 45)); h.n.lerp(N, 0.4).normalize(); const t = on && !m.up; if (t && !h.touch) s.emit('slap', { hand: h, power: 0.35 }); h.touch = t; k.p.copy(h.pos); k.from.copy(h.pos); k.t = 1; k.down = false; }
      if (h.pos.distanceTo(H) > 1.25) h.pos.lerp(H, 0.2);
      Q.setFromAxisAngle(UP, s.yaw + (this.climbing > 0 ? 0 : e * 0.12)); if (this.climbing > 0) Q.multiply(Q2.setFromAxisAngle(X.set(1, 0, 0), 1.2)); h.quat.copy(Q).multiply(Q2.setFromAxisAngle(X.set(0, 0, 1), e * PI / 2)); s.toRoomDir(v, h.vel);
    });
  }
}
const [D, D2, F2, M, N, N2, P, T, W, X] = Array.from({ length: 10 }, () => new Vector3()), C = [new Vector3(), new Vector3()], Q = new Quaternion(), Q2 = new Quaternion();

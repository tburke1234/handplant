// The rules of a surf session. You float outside the break with sets of waves coming in. Catch one and
// ride it until it shuts down, falls on you or you leave it over the back. Then you swim or paddle out
// to the next one: first a wall of white water to get under, and behind it a fresh wave.
import { Vector3 } from '../vendor/three.module.min.js';
import { TUNE } from './skater.js?v=25';
import { WAVES, SEA, START_X, FLOW, GAP, FLOOR, reframe, GIANT, quick, throws, long, girth, swell, wave, at, far, slice, fly, tubed, across, level, seaD, froth, lipY } from './wave.js?v=25';
const { min, max, abs, hypot, sqrt, sign, random, sin, cos, exp, PI, round } = Math, clamp = (v, a, b) => max(a, min(b, v)), soft = t => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); }, mix = (a, b, t) => a + (b - a) * t, V = () => new Vector3(), D = V(), P = V(), K = {}, LEAD = 13, HOLD = 0.36;
// how long the water holds you under: a small wave rolls you once, a big one keeps you
const held = big => clamp(0.45 + 0.55 * big, 0.65, 2.4), inTube = s => tubed(s.headW);
const time = t => { t = max(0, Math.floor(t)); return `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`; }, num = n => round(n).toLocaleString('en');

// how big waves come. Every five of them hold a small one, two middling ones, a big one and a huge one, in any order
const SIZES = [[0.48, 0.62], [0.82, 0.95], [1, 1.12], [1.38, 1.55], [1.85, 2.1]], sort = big => big > 3 ? 'Giant' : big < 0.7 ? 'Small' : big > 1.7 ? 'Huge' : big > 1.25 ? 'Big' : '', worth = big => big > 3 ? 5 : big > 1.7 ? 2 : big > 1.25 ? 1.5 : 1;
export const surfing = {
  size() { if (!this.bag?.length) { this.bag = SIZES.map((_, i) => i).sort(() => random() - 0.5); if (this.bag[0] === this.lastSize) this.bag.push(this.bag.shift()); } const i = this.lastSize = this.bag.shift(), [a, b] = SIZES[i]; return a + random() * (b - a); },
  // out on the water, facing the beach, with the first good wave on its way in behind you
  setOut() {
    WAVES.length = 0; SEA.dive = SEA.low = SEA.pull = SEA.lowZ = 0; SEA.rocks.length = 0; SEA.shore = 250; this.tsu = null; this.due = this.seen ? 4 : 2; this.calmT = 0; for (const [z, o] of [[100, { kind: 'foam', c: -40, b: 1, g: 1, spent: 0.75 }], [52, { kind: 'foam', c: -40, b: 1, g: 1, spent: 0.35, big: 0.9 }], [-46, { big: this.waves ? this.size() : 1 }]]) WAVES.push(wave(z, o)); if (!this.waves) this.bag = [0, 3, 1, 4, 2];
    Object.assign(this, { plan: ['good'], riding: null, rideT: 0, tube: 0, tubeOut: 0, sectionT: 9, barrelT: 0, pace: 6.5, snapT: 0, topT: 9, section: 'open', side: this.side || 1, fell: false, shout: 0, missed: 0, wait: 0, ducked: 0 }); for (let i = 0; i < 4; i++) this.sets(0);
    this.place({ x: START_X, y: level(START_X, 0), z: 0, yaw: PI - 0.5 * this.side, speed: 0 }); const s = this.you.s; s.score = 0; s.combo.names.length = 0; s.combo.pts = 0; s.combo.open = false; this.floats.length = 0; this.say(this.waves ? 'Back out' : 'Paddle', 'Push the water with your hands. A wave is coming', null, !!this.waves);
  },
  // what you would like to know just now
  lesson() { const s = this.you.s; if (SEA.beach) return this.tips(); if (this.riding) return this.waves < 3 && this.rideT > 1.6 && this.rideT < 8 ? s.inward > 0.5 ? 'straight' : 'ride' : ''; if (s.off) return s.tumble > 0 ? '' : 'swim'; return /Duck/.test(this.goal) ? 'foam' : this.wait > 1.6 || this.waves ? 'paddle' : ''; },
  // ---- the sea: new waves out there, each one standing up as it comes in, and breaking the way it was going to
  sets(dt) {
    const s = this.you.s, p = s.off ? s.headW : s.pos, me = p.z, W = WAVES; SEA.t += dt; SEA.run += (SEA.flow + SEA.pull) * dt; this.flow = SEA.t; this.tide(dt, me, p);
    // the beach. Riding brings you in, the current along the rocks takes you back out
    SEA.shore += (-FLOW + (this.riding ? 0 : SEA.shore - me < 270 ? 4 : 0)) * dt; if (SEA.shore - me < 70) SEA.shore = me + 70; if (SEA.shore - me > 330) SEA.shore = me + 330;
    while (W.at(-1).z > me - 225) W.push(wave(W.at(-1).z - W.at(-1).back - 20, { big: this.tsu && !this.tsu.w ? 0.001 : this.size() })); while (W[0].z - me > 125) W.shift();
    for (const w of W) {
      const to = me - w.z, L = long(w.big), giant = w.big > 3, sx = w.m * (p.x - w.x) / L; w.g = max(w.g, soft(giant ? (168 - to) / 120 : (125 - to) / 96)); if (w.calm) continue;
      if (!w.kind && to < 46 && !this.riding) { w.kind = this.plan.shift() || 'good'; if (w.kind === 'foam') w.c = 14; else { w.good = true; w.pick = true; if (w.big > 1.7 && !giant && !s.off) { this.say('Huge one coming', 'Points \u00d72', '#f5b02e', true); this.noise('gate', 0.5); } } }
      if (w.kind === 'foam') { w.big += (min(w.big, 1.25) - w.big) * (1 - exp(-dt)); w.b = min(1, w.b + dt * 0.75); w.rate = w.c > -30 ? 7 : 0; }
      else if (w.good && w !== this.riding) {
        if (w.pick) { // which way it runs: the way you face along the beach
          const way = s.off ? -sin(s.yaw) : s.dir.x; if (w.b < 0.02 && abs(way) > 0.25) this.side = way > 0 ? 1 : -1; if (w.b < 0.02) w.m = this.side; w.x = p.x - w.m * LEAD * L; w.free = !s.off && !giant && s.dir.z > 0.6 && w.b < 0.4; w.b = max(w.b, min(w.free ? HOLD : 1, soft(giant ? (46 - to) / 62 : (24 - to) / 38))); if (to < 2.5) { w.b = min(w.free ? max(HOLD, w.b) : 1, w.b + dt * 0.5); if (to < -1.5 || s.caught > 0.3 && s.wave === w) w.pick = false; }
        } else { w.b = min(1, w.b + dt * 0.6); w.x += w.m * 6.5 * L * dt; }
      }
      // once it is past you it shuts down, runs out of power and dies on the beach
      if (w !== this.riding && to < (giant ? -16 : -9) && w.kind !== 'foam') { if (w.c > 60) w.c = max(sx, 0) + 24; w.b = min(1, w.b + dt); w.rate = w.c > -30 ? 8 : 0; } w.c -= (w.rate || 0) * dt; if (to < -7 && w.b >= 1 && min(sx, w.c) < -12) w.spent = min(1, w.spent + dt / 13); if (w.z > SEA.shore - 25) w.spent = min(1, w.spent + dt / 2);
      // the crash, when the lip comes down
      if (w.b > 0.7) { const q = min(sx, w.c); if (w.was > -1 && q <= -1) { const near = clamp(1.2 - abs(to) / (40 + 25 * w.big), 0.12, 1); this.out.push({ type: 'noise', name: 'crash', power: near, big: w.big, x: p.x - w.m * 6 * L, z: w.z }, { type: 'burst', w, near }); } w.was = q; }
    }
  },
  // ---- now and then the sea goes flat, runs out past you and comes back all at once
  tsunami() {
    if (this.tsu || this.riding) return false; const s = this.you.s, p = s.off ? s.headW : s.pos; this.tsu = { t: 0, w: null, said: 0 }; this.due = 4 + Math.floor(random() * 3); this.calmT = 0; this.seen = true; SEA.lowZ = -1e5; this.say('The sea is pulling back', 'Look at the bottom. Something is coming', '#f0553a'); this.noise('suck');
    const side = this.side || 1; SEA.rocks.length = 0; SEA.rocks.push({ wreck: true, x: p.x + side * 21, z: p.z - 46, y: FLOOR, r: 4.5, turn: 0.5 + random() * 0.6 }); for (let i = 0; i < 34; i++) { const e = i % 2 ? 1 : -1, r = 1.1 + random() * 2.4; SEA.rocks.push({ x: p.x + e * (5.5 + r + random() ** 1.6 * 44), z: p.z + 14 - i * 3.6 - random() * 5, y: FLOOR - 0.3, r, h: min(3.6, 2.3 + random() * 1.7), turn: random() * 6 }); } for (let i = 0; i < 12; i++) { const e = i % 2 ? 1 : -1, r = 6 + random() * 7; SEA.rocks.push({ bank: true, x: p.x + e * (r + 4 + random() ** 1.5 * 34), z: p.z + 8 - i * 10 - random() * 6, y: FLOOR - 0.4, r, h: 2.6 + random() * 0.55, turn: random() * 0.8 - 0.4 }); } return true;
  },
  tide(dt, me, p) {
    const T = this.tsu, s = this.you.s; for (const q of SEA.rocks) { q.z -= FLOW * dt; const dx = p.x - q.x, dz = p.z - q.z, d = hypot(dx, dz), up = min(1, (-SEA.low - q.y) / (q.h || 3.2)), r = (q.wreck ? q.r : q.r * sqrt(1 - up * up) * (q.bank ? 0.95 : 1)) + 0.5; if (d < r && d > 0.01 && SEA.low > 0.9) { const v = s.off ? s.foot.v : s.vel, k = (r - d) * 14 * dt / d; v.x += dx * k; v.z += dz * k; } }
    if (!T) { SEA.pull = max(0, SEA.pull - 4 * dt); SEA.low = max(0, SEA.low - dt * 0.7); if (!SEA.low) SEA.rocks.length = 0; this.calmT += dt; if (!this.riding && this.wait > 2.5 && !(s.tumble > 0) && (this.due <= 0 || this.calmT > (this.seen ? 170 : 100))) this.tsunami(); return; }
    T.t += dt; SEA.low += (2.7 - SEA.low) * (1 - exp(-dt * 0.3));
    if (!T.w) { // every wave on its way in sinks back into the sea
      for (const w of WAVES) if (w.z < me + 3 || w.b < 0.5) { w.calm = true; w.good = w.pick = false; w.big = max(0.001, w.big - (w.big + 0.12) * 1.5 * dt); w.b *= exp(-dt * 2); } if (T.t < 3.2) return;
      const z = me - 176; for (let i = WAVES.length - 1; i >= 0; i--) if (WAVES[i].z < z + 80) WAVES.pop(); T.w = wave(z, { big: GIANT, front: 50, back: 62, kind: 'good', good: true, pick: true, giant: true }); WAVES.push(T.w); SEA.lowZ = z;
    }
    const to = me - T.w.z; SEA.pull += ((to > 42 && T.t > 1 ? 6 : 0) - SEA.pull) * (1 - exp(-dt * (to > 42 ? 0.6 : 1.6))); T.to = to;
    if (!T.said && to < 118) { T.said = 1; this.say('TSUNAMI', s.off ? 'Get on your board, or dive deep' : 'Paddle! Points \u00d75', '#f0553a'); this.noise('horn'); } if (this.riding !== T.w && to < -22) { this.tsu = null; this.wait = 0; }
  },
  // ---- rubber ducks, bobbing about. They are in the water, so they go where it goes
  float(d) {
    const s = this.you.s, p = s.off ? s.headW : s.pos, w = this.riding; if (w) { d.p.x = w.x + w.m * (max(0, w.m * (p.x - w.x)) + 16 + random() * 42); d.p.z = w.z + 8 + random() * 24; } else { const a = random() * 6.283, r = 7 + random() * 18; d.p.x = p.x + cos(a) * r; d.p.z = p.z + sin(a) * r; } if (SEA.beach) d.p.z = min(d.p.z, SEA.shore - 9 - random() * 16); d.hit = 0; d.turn = random() * 6; d.vel.set(0, 0, 0); return d;
  },
  drift(dt) {
    const s = this.you.s, me = s.off ? s.headW : s.pos; while (this.floats.length < 6) this.floats.push(this.float({ p: V(), vel: V(), up: V() }));
    for (const d of this.floats) {
      if (d.hit) { d.hit += dt; d.vel.y -= 9 * dt; d.p.addScaledVector(d.vel, dt); d.turn += dt * 9; if (d.hit > 1.6) this.float(d); continue; }
      const y = level(d.p.x, d.p.z, d.up); d.p.y = y + 0.05; d.p.z -= (SEA.flow + SEA.pull) * dt * max(0.25, d.up.y); const w = this.riding, gone = w ? far(w, d.p.x, d.p.z) > 0.5 || w.m * (d.p.x - me.x) < -9 : hypot(d.p.x - me.x, d.p.z - me.z) > (SEA.beach ? 60 : 34) || SEA.beach && d.p.z > SEA.shore - 5; if (gone) { this.float(d); continue; } const f = froth(d.p.x, d.p.z); if (f > 0.4) { d.hit = 0.01; d.vel.set(random() * 2 - 1, 3 + random() * 2, 1 + random()); continue; }
      let by = d.p.distanceTo(s.pos) < 0.62 && !s.off; for (const h of s.hands) if (!by && h.valid !== false && h.show && d.p.distanceTo(h.show) < 0.34) by = true; if (by) { d.hit = 0.01; d.vel.copy(s.vel).add(s.tide).multiplyScalar(1.1); d.vel.y = 3 + random() * 2; d.vel.z += 1.5 + random() * 2; this.picked++; s.trick('Duck', 90); this.noise('duck'); }
    }
  },
  // ---- one ride, from the drop to the end of it
  catchWave(w) {
    const s = this.you.s; this.riding = w; w.pick = false; w.good = true; this.white = 0; if (w.kind === 'foam' || w.b > 0.9 && slice(w, s.pos.x).broke > 0.2) { w.free = false; this.white = 0.01; } this.waves++; this.missed = 0; Object.assign(this, { rideT: 0, long: w.giant ? 30 : (34 + random() * 12) * clamp(0.4 + 0.6 * w.big, 0.7, 1.1), busyT: 0, idleT: 0, lostT: 0, tube: 0, tubeOut: 0, section: 'open', sectionT: 7 + random() * 5, barrelT: 0, pace: 6.5, snapT: 0.8, topT: 9, wait: 0 }); s.score = 0; s.combo.names.length = 0; s.combo.pts = 0; s.combo.open = false; s.combo.live = 0; const big = sort(w.big), x = worth(w.big); this.say(w.giant ? 'You\u2019re on the tsunami' : big ? big + ' one' : 'You\u2019re on it', this.waves < 2 ? w.free ? 'Look left or right to turn along it' : this.white ? 'Hold on, straight in' : 'Ride the wall. Stay ahead of the foam' : x > 1 ? `Points \u00d7${x}` : '', x > 1 ? '#f5b02e' : null); this.noise('go', 0.5);
  },
  endWave(big, small, clean) {
    if (this.riding && (this.you.s.caught || 0) > 0.1) this.riding.done = true;      // the ride is over: the wave lets go of you and rolls on
    const w = this.riding; if (!w) return; this.riding = null; this.due--; w.good = false; w.shut = false; const s = this.you.s, c = s.combo; this.wait = 0; this.plan = clean ? ['good'] : ['foam', 'good'];
    if (this.tube > 0.8 && !s.off) { this.tubeBest = max(this.tubeBest, this.tube); s.trick('Barrel', round(this.tube * 220), `Barrel, ${this.tube.toFixed(1)} seconds`); } this.tube = 0; if (clean) s.trick('Clean exit', 150);
    if (c.open && !s.off) { s.score += round(c.pts / 10) * 10 * min(c.names.length, 12); c.open = false; c.names.length = 0; c.pts = 0; } if (this.rideT > 3) s.score += round(this.rideT) * 10; const n = s.score = round(s.score * worth(w.big) / 10) * 10, old = this.records[this.game] || 0, best = n > old; if (best) { this.records[this.game] = n; this.out.push({ type: 'record' }); } this.last = n; this.say(big, best && n ? `${num(n)} points. Best wave yet` : `${num(n)} points${small ? '. ' + small : ''}`, best && n ? '#f5b02e' : null); this.noise(best && n ? 'win' : 'gate');
  },
  surf(dt) {
    const s = this.you.s; this.sets(dt); this.drift(dt); if (!s.supported && !s.off && !s.plant) { s.sure = true; fly(s, dt); } const p = s.off ? s.headW : s.pos, w = at(p.z), k = w && slice(w, p.x, K), a = w ? far(w, p.x, p.z) : 0; this.point = null; this.across = w ? across(w, p.x, p.z, p.y) : 0; this.crest = w;
    const c = s.off ? 0 : s.caught || 0; const fast = w ? quick(w.big) : 1; const home = soft((s.dir.z - 0.3) / 0.5), near = WAVES.reduce((m, q) => q.z < p.z && q.b < 0.9 ? min(m, p.z - q.z) : m, 60), slow = mix(1.7, 3.3, soft((22 - near) / 14)); TUNE.maxRoll = mix(mix(5.4, slow, home), 11 * fast, c); TUNE.cruise = mix(mix(3.2, min(slow, 2.6), home), 6.8 * fast, c); if (s.off) this.swimming(dt); else this.under(dt, w, k, a);      // you cannot outrun a wave, so wait for it
    // a hand trailed in the wall of water throws spray, and slows you down so the lip can catch up
    this.dripT = (this.dripT || 0) - dt; if (!s.off) for (const h of s.hands) if (c > 0.6 && h.valid !== false && h.show && !h.on && h.show.y > 0.3 && seaD(h.show.x, h.show.y, h.show.z) < 0.1) { s.slow(1.8 * dt); if (this.dripT < 0) { this.dripT = 0.05; this.out.push({ type: 'splash', p: h.show.clone(), v: s.vel, k: 0.25 + min(0.5, s.speed * 0.05) }); } }
    this.strokeAge = s.hands.some(h => h.pushing > 0.1) ? 0 : (this.strokeAge ?? 9) + dt; s.eager = s.autoTurn || s.off || this.strokeAge < 4;
    if (!this.riding) {
      this.wait += dt; this.clock = ''; if (c > 0.55 && s.wave === w && w && (w.good || s.inward > 0.5)) return this.catchWave(w); const next = WAVES.filter(q => p.z - q.z > -1).reduce((m, q) => !m || q.z > m.z ? q : m, null), to = next ? p.z - next.z : 99;
      if (next && to < 0.5 && next.good && !next.seen && !s.off && c < 0.05 && a > 1.4 && s.wave !== next) { next.seen = true; this.missed++; if (this.missed < 4) this.say('It went under you', s.autoTurn ? 'Point along the beach as it lifts you' : 'Paddle hard just before it lifts you', null, true); }
      if (!s.eager && next?.good && to < 15 && !next.told && c < 0.05) { next.told = true; this.say('Paddle!', 'Push the water back with your hands', '#f5b02e'); this.noise('gate', 0.5); }
      this.goal = s.off ? s.tumble > 0 ? 'Hold on' : this.tsu && !(this.tsu.to < 0) ? this.tsu.to < 45 ? 'Dive deep' : 'Get on your board' : next?.kind === 'foam' && to < 30 ? 'Dive under the foam' : 'Swim out to the next wave' : next?.kind === 'foam' && to < 34 ? 'Duck under the foam' : this.tsu && !(this.tsu.to < 0) ? this.tsu.said ? 'Paddle! Here it comes' : 'The sea is pulling back' : !s.eager && next?.good && to < 20 ? 'Paddle now' : next?.good && to < 26 ? sort(next.big) ? sort(next.big) + ' one coming' : 'Here it comes' : 'Paddle out'; return;
    }
    // ---- riding
    const R = this.riding, t = this.rideT += dt; this.clock = time(t); if (s.off || s.tumble) return this.endWave('Wipeout'); if (w !== R) return this.endWave(a > 0 || p.z < R.z ? 'Over the back' : 'You lost the wave', '', p.z < R.z); const L = long(R.big), s1 = R.m * (p.x - R.x) / L, shut = R.shut, calm = max(1, R.front / 20);
    // straight in: the wave holds up behind you until you turn along it, and then it breaks behind you. Wait too long and it all goes white, and the foam takes you in
    if (R.free) { R.freeT = (R.freeT || 0) + dt; R.x = p.x - R.m * LEAD * L; R.b += (HOLD - R.b) * (1 - exp(-dt * 2)); const way = s.dir.x / (hypot(s.dir.x, s.dir.z) || 1); if (s.supported && abs(way) > 0.62 && s.inward < 0.7) { R.free = false; R.m = this.side = sign(way); R.x = p.x - R.m * LEAD * L; this.pace = 6.5; s.trick('Bottom turn', 120); } else if (R.freeT > 6.5) { R.free = false; R.soft = 1; R.c = 9; R.rate = 9; this.white = 0.01; this.say('White water', 'Hold on, it takes you to the beach'); this.noise('gate', 0.4); } this.goal = R.freeT < 1 ? 'You\u2019re on it' : 'Turn left or right, or go straight in'; if (c < 0.15 && (this.lostT += dt) > 1.2) return this.endWave('You lost the wave'); if (c > 0.15) this.lostT = 0; if (R.free) return; }
    if (this.white || s.inward > 0.6 && k.broke > 0.3) { if (!(this.white > 0)) { this.white = 0.01; this.say('White water', 'Hold on, it takes you to the beach'); } this.white += dt; R.c -= (R.soft ? R.rate : 0) * dt; if (R.soft) { R.b = min(1, R.b + dt * 0.55); R.c = max(R.c, -60); } else if (s1 > -14) R.x += R.m * 6 * dt; if (this.white > 6) R.spent = min(1, R.spent + dt / 14); this.goal = 'Straight in'; const clean = R.spent > 0.72 || this.white > 16; if (clean || c < 0.1 && (this.lostT += dt) > 0.7) { if (this.white > 3) s.trick('White water', round(this.white * 40), `White water, ${this.white.toFixed(0)} seconds`); return this.endWave(clean ? 'Rode it all the way in' : 'The foam let you go', '', clean); } if (c >= 0.1) this.lostT = 0; return; }
    // it keeps you company: mostly open wall ahead of the foam, now and then it throws over you, and in the end it all comes down
    this.sectionT -= dt; if (!shut && t > this.long && this.section === 'open') { R.shut = true; R.c = s1 + 40; R.rate = 11; this.say('It\u2019s closing out', 'Get off over the top', '#f0553a'); this.noise('hurt', 0.4); }
    if (!shut && this.section === 'open' && this.sectionT < 0 && t < this.long - 9 && throws(R.big) > 0.9) { this.section = 'barrel'; this.barrelT = 5 + random() * 2; this.say('Barrel coming', 'Hold your line, low and tight', '#f5b02e'); this.noise('gate', 0.5); } else if (this.section === 'barrel' && (this.barrelT -= s1 < 1.5 ? dt : dt * 0.3) < 0) { this.section = 'open'; this.sectionT = 9 + random() * 6; }
    // in the headset the wave does not wait for a rider who only stands there: turn up and down it, or crouch, and you stay ahead
    const low = s.lastHead ? s.eyeY - s.lastHead.y : 0; if (!s.autoTurn) { const g = s.gaze || 0; this.lookAt = (this.lookAt ?? g) + (g - (this.lookAt ?? g)) * (1 - exp(-dt * 0.8)); if (abs(g - this.lookAt) > 0.14 || low > 0.14 || abs(s.turnV || 0) > 1 || !s.supported) this.idleT = max(0, this.idleT - dt * 5); else this.idleT += this.section === 'barrel' ? dt * 0.35 : dt; }
    const lazy = clamp((this.idleT - 4) * 1.4, 0, 24), want = this.section === 'barrel' && lazy < 9 ? -4.2 : 11 - min(4, t * 0.08) - lazy, run = R.m * (s.vel.x + s.tide.x), aim = clamp(run + (s1 - want) * L * (this.section === 'barrel' ? 0.75 : s1 < 5 ? 0.9 : 0.5), 2.2, 11.5 * quick(R.big) + (lazy > 6 ? 2 : 0)); this.pace += (aim - this.pace) * (1 - exp(-dt * 2.2)); R.x += R.m * this.pace * dt; R.b = min(1, R.b + dt * 0.7);
    const inside = inTube(s); if (inside) { this.tube += dt; this.tubeOut = 0; if (this.tube > 0.5 && this.tube - dt <= 0.5) { this.say('Barrel', 'You\u2019re inside', '#4fb8b8'); this.noise('tube'); } } else if (this.tube > 0 && (this.tubeOut += dt) > 0.45) { const n = this.tube; this.tube = 0; if (n > 0.8) { this.tubeBest = max(this.tubeBest, n); s.trick('Barrel', round(n * 220), `Barrel, ${n.toFixed(1)} seconds`); this.noise('win', 0.6); this.noise('spit', clamp(0.35 + n * 0.1, 0, 1)); this.out.push({ type: 'spit', w, k: clamp(0.4 + n * 0.12, 0, 1.2) }); } }
    // turns off the top
    const up = p.y - level(p.x, R.z + 14); this.snapT -= dt; if (!s.supported && s.airT > 0.3) this.topT = 9; if (s.grounded) { if (up > k.H * 0.6 && s.vel.y > 0.4) this.topT = 0; else this.topT += dt; if (this.topT < 1.8 && s.vel.y < -0.8 && this.snapT <= 0) { this.snapT = 1.2; this.topT = 9; s.trick('Off the lip', 130); this.out.push({ type: 'splash', p: p.clone(), k: 1 }); } }
    this.goal = shut ? 'Get off over the top' : inside ? `In the barrel, ${this.tube.toFixed(1)}` : this.section === 'barrel' && s1 < 8 ? 'Hold your line' : lazy > 3 ? 'Turn, or it catches you' : s1 < 5 ? 'Foam right behind you' : 'Ride the wall'; if (lazy > 3 && !this.nudged) { this.nudged = true; this.say('The foam is catching you', 'Look up and down the wave to go faster', '#f0553a'); } if (!lazy) this.nudged = false;
    if (k.s < (shut ? -4.5 : -9.5) && a > k.a0 - 3 && !(shut && a > 1)) { s.crash('shot', 4 + 2.5 * min(R.big, 2.4), D.set(R.m, 0, 0).clone()); s.tumble = s.tumbleFor = held(R.big); return this.endWave(shut ? 'Closed out' : 'Caught by the foam'); } if (a > 2.6 * calm && s.supported || a > 9 * calm) return this.endWave(t > 8 ? 'Out the back' : 'Over the back', '', true); if (shut && k.s < -9) return this.endWave('Rode it out'); this.lostT = c < 0.15 ? this.lostT + dt : 0; if (this.lostT > 1.2 || a < k.a0 - 16 || s1 > 120) return this.endWave(s.outT > 0.6 ? 'You let it go' : 'You lost the wave', '', s.outT > 0.6);
  },
  // ---- on the board with white water coming: crouch and the board goes under it
  under(dt, w, k, a) {
    const s = this.you.s, low = s.lastHead ? s.eyeY - s.lastHead.y : 0, foam = w && (k.broke > 0.3 && w.spent < 0.8 || k.lip > 0.3) && a > k.a0 - 9 && a < 2.6 && s.caught < 0.4, go = foam && low > 0.12 && (s.supported || SEA.dive > 0) || SEA.dive > 0.5 && foam; if (go && SEA.dive < 0.1) { this.noise('dive'); this.out.push({ type: 'splash', p: s.pos.clone(), k: 0.8 }); }
    SEA.dive = clamp(SEA.dive + (go ? 3.6 : -2.6) * dt, 0, 1); if (go && a > -0.5) this.ducked = 1; if (!foam && this.ducked && SEA.dive < 0.3) { this.ducked = 0; s.trick('Duck dive', 60); this.out.push({ type: 'splash', p: s.pos.clone(), k: 0.9 }); }
  },
  swimming(dt) { SEA.dive = max(0, SEA.dive - 3 * dt); const s = this.you.s, H = s.headW, y = level(H.x, H.z); this.strokeT = (this.strokeT || 0) - dt; if (this.strokeT < 0) for (const h of s.hands) { const u = h.show.y - y, fast = s.autoTurn ? s.foot.kick * 1.4 : h.vel.length(); if (h.wasUp && u < 0.02 && fast > 0.9 && s.foot.deep < 0.3) { this.strokeT = 0.12; this.noise('paddle', clamp(fast / 4, 0.15, 0.8)); this.out.push({ type: 'splash', p: P.set(h.show.x, y + 0.02, h.show.z).clone(), k: 0.18 + min(0.35, fast * 0.08), v: s.vel }); } h.wasUp = u > 0.04; } },
};

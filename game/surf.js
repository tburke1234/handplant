// The rules of a surf session. You float outside the break with sets of waves coming in. Catch one and
// ride it until it shuts down, falls on you or you leave it over the back. Then you swim or paddle out
// to the next one: first a wall of white water to get under, and behind it a fresh wave.
import { Vector3 } from '../vendor/three.module.min.js';
import { TUNE } from './skater.js?v=19';
import { WAVES, SEA, START_X, FLOW, GAP, quick, throws, wave, at, far, slice, fly, tubed, across, level, seaD, froth, lipY } from './wave.js?v=19';
const { min, max, abs, hypot, random, sin, cos, exp, PI, round } = Math, clamp = (v, a, b) => max(a, min(b, v)), soft = t => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); }, mix = (a, b, t) => a + (b - a) * t, V = () => new Vector3(), D = V(), P = V(), K = {}, LEAD = 13;
const time = t => { t = max(0, Math.floor(t)); return `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`; }, num = n => round(n).toLocaleString('en');

// how big waves come. Every five of them hold a small one, two middling ones, a big one and a huge one, in any order
const SIZES = [[0.48, 0.62], [0.82, 0.95], [1, 1.12], [1.38, 1.55], [1.85, 2.1]], sort = big => big < 0.7 ? 'Small' : big > 1.7 ? 'Huge' : big > 1.25 ? 'Big' : '', worth = big => big > 1.7 ? 2 : big > 1.25 ? 1.5 : 1;
export const surfing = {
  size() { if (!this.bag?.length) { this.bag = SIZES.map((_, i) => i).sort(() => random() - 0.5); if (this.bag[0] === this.lastSize) this.bag.push(this.bag.shift()); } const i = this.lastSize = this.bag.shift(), [a, b] = SIZES[i]; return a + random() * (b - a); },
  // out on the water, facing along the beach, with the first good wave on its way in from the left
  setOut() {
    WAVES.length = 0; SEA.dive = 0; SEA.shore = 250; for (const [z, o] of [[100, { kind: 'foam', c: -40, b: 1, g: 1, spent: 0.75 }], [52, { kind: 'foam', c: -40, b: 1, g: 1, spent: 0.35, big: 0.9 }], [-50, { big: this.waves ? this.size() : 1 }]]) WAVES.push(wave(z, o)); if (!this.waves) this.bag = [0, 3, 1, 4, 2];
    Object.assign(this, { plan: ['good'], riding: null, rideT: 0, tube: 0, tubeOut: 0, sectionT: 9, barrelT: 0, pace: 6.5, snapT: 0, topT: 9, section: 'open', side: this.side || 1, fell: false, shout: 0, missed: 0, wait: 0, ducked: 0 }); for (let i = 0; i < 4; i++) this.sets(0);
    this.place({ x: START_X, y: level(START_X, 0), z: 0, yaw: -PI / 2 - 0.35 * 1, speed: 0 }); const s = this.you.s; s.score = 0; s.combo.names.length = 0; s.combo.pts = 0; s.combo.open = false; this.floats.length = 0; this.say(this.waves ? 'Back out' : 'Paddle', 'Push the water with your hands. A wave is coming', null, !!this.waves);
  },
  // what you would like to know just now
  lesson() { const s = this.you.s; if (this.riding) return this.waves < 3 && this.rideT > 1.6 && this.rideT < 8 ? 'ride' : ''; if (s.off) return s.tumble > 0 ? '' : 'swim'; return /Duck/.test(this.goal) ? 'foam' : this.wait > 1.6 || this.waves ? 'paddle' : ''; },
  // ---- the sea: new waves out there, each one standing up as it comes in, and breaking the way it was going to
  sets(dt) {
    const s = this.you.s, p = s.off ? s.headW : s.pos, me = p.z, W = WAVES; SEA.t += dt; this.flow = SEA.t;
    // the beach. Riding brings you in, the current along the rocks takes you back out
    SEA.shore += (-FLOW + (this.riding ? 0 : SEA.shore - me < 270 ? 4 : 0)) * dt; if (SEA.shore - me < 70) SEA.shore = me + 70; if (SEA.shore - me > 330) SEA.shore = me + 330;
    while (W.at(-1).z > me - 225) W.push(wave(W.at(-1).z - GAP, { big: this.size() })); while (W[0].z - me > 125) W.shift();
    for (const w of W) {
      const to = me - w.z, sx = w.m * (p.x - w.x); w.g = max(w.g, soft((125 - to) / 96));
      if (!w.kind && to < 46 && !this.riding) { w.kind = this.plan.shift() || 'good'; if (w.kind === 'foam') w.c = 14; else { w.good = true; w.pick = true; if (w.big > 1.7 && !s.off) { this.say('Huge one coming', 'Points \u00d72', '#f5b02e', true); this.noise('gate', 0.5); } } }
      if (w.kind === 'foam') { w.big += (min(w.big, 1.25) - w.big) * (1 - exp(-dt)); w.b = min(1, w.b + dt * 0.75); w.rate = w.c > -30 ? 7 : 0; }
      else if (w.good && w !== this.riding) {
        if (w.pick) { // which way it runs: the way you face along the beach
          const way = s.off ? -sin(s.yaw) : s.dir.x; if (w.b < 0.02 && abs(way) > 0.25) this.side = way > 0 ? 1 : -1; if (w.b < 0.02) w.m = this.side; w.x = p.x - w.m * LEAD; w.b = max(w.b, soft((24 - to) / 38)); if (to < 2.5) { w.b = min(1, w.b + dt * 0.5); if (to < -1.5 || s.caught > 0.3 && s.wave === w) w.pick = false; }
        } else { w.b = min(1, w.b + dt * 0.6); w.x += w.m * 6.5 * dt; }
      }
      // once it is past you it shuts down, runs out of power and dies on the beach
      if (w !== this.riding && to < -9 && w.kind !== 'foam') { if (w.c > 60) w.c = max(sx, 0) + 24; w.b = min(1, w.b + dt); w.rate = w.c > -30 ? 8 : 0; } w.c -= (w.rate || 0) * dt; if (to < -7 && w.b >= 1 && min(sx, w.c) < -12) w.spent = min(1, w.spent + dt / 13); if (w.z > SEA.shore - 25) w.spent = min(1, w.spent + dt / 2);
      // the crash, when the lip comes down
      if (w.b > 0.7) { const q = min(sx, w.c); if (w.was > -1 && q <= -1) { const near = clamp(1.2 - abs(to) / 60, 0.15, 1); this.noise('crash', near * clamp(0.45 + 0.5 * w.big, 0.6, 1.4)); if (w.big > 0.7) this.out.push({ type: 'burst', w, near }); } w.was = q; }
    }
  },
  // ---- rubber ducks, bobbing about. They are in the water, so they go where it goes
  float(d) {
    const s = this.you.s, p = s.off ? s.headW : s.pos, w = this.riding; if (w) { d.p.x = w.x + w.m * (max(0, w.m * (p.x - w.x)) + 16 + random() * 42); d.p.z = w.z + 8 + random() * 24; } else { const a = random() * 6.283, r = 7 + random() * 18; d.p.x = p.x + cos(a) * r; d.p.z = p.z + sin(a) * r; } d.hit = 0; d.turn = random() * 6; d.vel.set(0, 0, 0); return d;
  },
  drift(dt) {
    const s = this.you.s, me = s.off ? s.headW : s.pos; while (this.floats.length < 6) this.floats.push(this.float({ p: V(), vel: V(), up: V() }));
    for (const d of this.floats) {
      if (d.hit) { d.hit += dt; d.vel.y -= 9 * dt; d.p.addScaledVector(d.vel, dt); d.turn += dt * 9; if (d.hit > 1.6) this.float(d); continue; }
      const y = level(d.p.x, d.p.z, d.up); d.p.y = y + 0.05; d.p.z -= FLOW * dt * max(0.25, d.up.y); const w = this.riding, gone = w ? far(w, d.p.x, d.p.z) > 0.5 || w.m * (d.p.x - me.x) < -9 : d.p.distanceTo(me) > 34; if (gone) { this.float(d); continue; } const f = froth(d.p.x, d.p.z); if (f > 0.4) { d.hit = 0.01; d.vel.set(random() * 2 - 1, 3 + random() * 2, 1 + random()); continue; }
      let by = d.p.distanceTo(s.pos) < 0.62 && !s.off; for (const h of s.hands) if (!by && h.valid !== false && h.show && d.p.distanceTo(h.show) < 0.34) by = true; if (by) { d.hit = 0.01; d.vel.copy(s.vel).add(s.tide).multiplyScalar(1.1); d.vel.y = 3 + random() * 2; d.vel.z += 1.5 + random() * 2; this.picked++; s.trick('Duck', 90); this.noise('duck'); }
    }
  },
  // ---- one ride, from the drop to the end of it
  catchWave(w) {
    const s = this.you.s; this.riding = w; w.pick = false; this.waves++; this.missed = 0; Object.assign(this, { rideT: 0, long: (34 + random() * 12) * clamp(0.4 + 0.6 * w.big, 0.7, 1.1), lostT: 0, tube: 0, tubeOut: 0, section: 'open', sectionT: 7 + random() * 5, barrelT: 0, pace: 6.5, snapT: 0.8, topT: 9, wait: 0 }); s.score = 0; s.combo.names.length = 0; s.combo.pts = 0; s.combo.open = false; s.combo.live = 0; const big = sort(w.big), x = worth(w.big); this.say(big ? big + ' one' : 'You\u2019re on it', this.waves < 2 ? 'Ride the wall. Stay ahead of the foam' : x > 1 ? `Points \u00d7${x}` : '', x > 1 ? '#f5b02e' : null); this.noise('go', 0.5);
  },
  endWave(big, small, clean) {
    const w = this.riding; if (!w) return; this.riding = null; w.good = false; w.shut = false; const s = this.you.s, c = s.combo; this.wait = 0; this.plan = clean ? ['good'] : ['foam', 'good'];
    if (this.tube > 0.8 && !s.off) { this.tubeBest = max(this.tubeBest, this.tube); s.trick('Barrel', round(this.tube * 220), `Barrel, ${this.tube.toFixed(1)} seconds`); } this.tube = 0; if (clean) s.trick('Clean exit', 150);
    if (c.open && !s.off) { s.score += round(c.pts / 10) * 10 * min(c.names.length, 12); c.open = false; c.names.length = 0; c.pts = 0; } if (this.rideT > 3) s.score += round(this.rideT) * 10; const n = s.score = round(s.score * worth(w.big) / 10) * 10, old = this.records.surf || 0, best = n > old; if (best) { this.records.surf = n; this.out.push({ type: 'record' }); } this.last = n; this.say(big, best && n ? `${num(n)} points. Best wave yet` : `${num(n)} points${small ? '. ' + small : ''}`, best && n ? '#f5b02e' : null); this.noise(best && n ? 'win' : 'gate');
  },
  surf(dt) {
    const s = this.you.s; this.sets(dt); this.drift(dt); if (!s.supported && !s.off && !s.plant) { s.sure = true; fly(s, dt); } const p = s.off ? s.headW : s.pos, w = at(p.z), k = w && slice(w, p.x, K), a = w ? far(w, p.x, p.z) : 0; this.point = null; this.across = w ? across(w, p.x, p.z, p.y) : 0; this.crest = w;
    const c = s.off ? 0 : s.caught || 0; const fast = w ? quick(w.big) : 1; TUNE.maxRoll = mix(5.4, 11 * fast, c); TUNE.cruise = mix(3.2, 6.8 * fast, c); if (s.off) this.swimming(dt); else this.under(dt, w, k, a);
    // a hand trailed in the wall of water throws spray, and slows you down so the lip can catch up
    this.dripT = (this.dripT || 0) - dt; if (!s.off) for (const h of s.hands) if (c > 0.6 && h.valid !== false && h.show && !h.on && h.show.y > 0.3 && seaD(h.show.x, h.show.y, h.show.z) < 0.1) { s.slow(1.8 * dt); if (this.dripT < 0) { this.dripT = 0.05; this.out.push({ type: 'splash', p: h.show.clone(), v: s.vel, k: 0.25 + min(0.5, s.speed * 0.05) }); } }
    if (!this.riding) {
      this.wait += dt; this.clock = ''; if (c > 0.55 && s.wave?.good && s.wave === w) return this.catchWave(w); const next = WAVES.filter(q => p.z - q.z > -1).reduce((m, q) => !m || q.z > m.z ? q : m, null), to = next ? p.z - next.z : 99;
      if (next && to < 0.5 && next.good && !next.seen && !s.off && c < 0.05 && a > 1.4 && s.wave !== next) { next.seen = true; this.missed++; if (this.missed < 4) this.say('It went under you', 'Point along the beach as it lifts you', null, true); }
      this.goal = s.off ? s.tumble > 0 ? 'Hold on' : next?.kind === 'foam' && to < 30 ? 'Dive under the foam' : 'Swim out to the next wave' : next?.kind === 'foam' && to < 34 ? 'Duck under the foam' : next?.good && to < 26 ? sort(next.big) ? sort(next.big) + ' one coming' : 'Here it comes' : 'Paddle out'; return;
    }
    // ---- riding
    const R = this.riding, t = this.rideT += dt; this.clock = time(t); if (s.off || s.tumble) return this.endWave('Wipeout'); if (w !== R) return this.endWave(a > 0 || p.z < R.z ? 'Over the back' : 'You lost the wave', '', p.z < R.z); const s1 = R.m * (p.x - R.x), shut = R.shut;
    // it keeps you company: mostly open wall ahead of the foam, now and then it throws over you, and in the end it all comes down
    this.sectionT -= dt; if (!shut && t > this.long && this.section === 'open') { R.shut = true; R.c = s1 + 40; R.rate = 11; this.say('It\u2019s closing out', 'Get off over the top', '#f0553a'); this.noise('hurt', 0.4); }
    if (!shut && this.section === 'open' && this.sectionT < 0 && t < this.long - 9 && throws(R.big) > 0.9) { this.section = 'barrel'; this.barrelT = 5 + random() * 2; this.say('Barrel coming', 'Hold your line, low and tight', '#f5b02e'); this.noise('gate', 0.5); } else if (this.section === 'barrel' && (this.barrelT -= s1 < 1.5 ? dt : dt * 0.3) < 0) { this.section = 'open'; this.sectionT = 9 + random() * 6; }
    const want = this.section === 'barrel' ? -4.2 : 11 - min(4, t * 0.08), run = R.m * (s.vel.x + s.tide.x), aim = clamp(run + (s1 - want) * (this.section === 'barrel' ? 0.75 : s1 < 5 ? 0.9 : 0.5), 2.2, 11.5 * quick(R.big)); this.pace += (aim - this.pace) * (1 - exp(-dt * 2.2)); R.x += R.m * this.pace * dt; R.b = min(1, R.b + dt * 0.7);
    const inside = tubed(s.headW); if (inside) { this.tube += dt; this.tubeOut = 0; if (this.tube > 0.5 && this.tube - dt <= 0.5) { this.say('Barrel', 'You\u2019re inside', '#4fb8b8'); this.noise('tube'); } } else if (this.tube > 0 && (this.tubeOut += dt) > 0.45) { const n = this.tube; this.tube = 0; if (n > 0.8) { this.tubeBest = max(this.tubeBest, n); s.trick('Barrel', round(n * 220), `Barrel, ${n.toFixed(1)} seconds`); this.noise('win', 0.6); } }
    // turns off the top
    const up = p.y - level(p.x, R.z + 14); this.snapT -= dt; if (!s.supported && s.airT > 0.3) this.topT = 9; if (s.grounded) { if (up > k.H * 0.6 && s.vel.y > 0.4) this.topT = 0; else this.topT += dt; if (this.topT < 1.8 && s.vel.y < -0.8 && this.snapT <= 0) { this.snapT = 1.2; this.topT = 9; s.trick('Off the lip', 130); this.out.push({ type: 'splash', p: p.clone(), k: 1 }); } }
    this.goal = shut ? 'Get off over the top' : inside ? `In the barrel, ${this.tube.toFixed(1)}` : this.section === 'barrel' && s1 < 8 ? 'Hold your line' : s1 < 5 ? 'Foam right behind you' : 'Ride the wall';
    if (k.s < (shut ? -4.5 : -9.5) && a > k.a0 - 3 && !(shut && a > 1)) { s.crash('shot', 4 + 2.5 * R.big, D.set(R.m, 0, 0).clone()); return this.endWave(shut ? 'Closed out' : 'Caught by the foam'); } if (a > 2.6 && s.supported || a > 9) return this.endWave(t > 8 ? 'Out the back' : 'Over the back', '', true); if (shut && k.s < -9) return this.endWave('Rode it out'); this.lostT = c < 0.15 ? this.lostT + dt : 0; if (this.lostT > 1.2 || a < k.a0 - 16 || s1 > 120) return this.endWave(s.outT > 0.6 ? 'You let it go' : 'You lost the wave', '', s.outT > 0.6);
  },
  // ---- on the board with white water coming: crouch and the board goes under it
  under(dt, w, k, a) {
    const s = this.you.s, low = s.lastHead ? s.eyeY - s.lastHead.y : 0, foam = w && (k.broke > 0.3 && w.spent < 0.8 || k.lip > 0.3) && a > k.a0 - 9 && a < 2.6 && s.caught < 0.4, go = foam && low > 0.12 && (s.supported || SEA.dive > 0) || SEA.dive > 0.5 && foam; if (go && SEA.dive < 0.1) { this.noise('dive'); this.out.push({ type: 'splash', p: s.pos.clone(), k: 0.8 }); }
    SEA.dive = clamp(SEA.dive + (go ? 3.6 : -2.6) * dt, 0, 1); if (go && a > -0.5) this.ducked = 1; if (!foam && this.ducked && SEA.dive < 0.3) { this.ducked = 0; s.trick('Duck dive', 60); this.out.push({ type: 'splash', p: s.pos.clone(), k: 0.9 }); }
  },
  swimming(dt) { SEA.dive = max(0, SEA.dive - 3 * dt); const s = this.you.s, H = s.headW, y = level(H.x, H.z); this.strokeT = (this.strokeT || 0) - dt; if (this.strokeT < 0) for (const h of s.hands) { const u = h.show.y - y, fast = s.autoTurn ? s.foot.kick * 1.4 : h.vel.length(); if (h.wasUp && u < 0.02 && fast > 0.9 && s.foot.deep < 0.3) { this.strokeT = 0.12; this.noise('paddle', clamp(fast / 4, 0.15, 0.8)); this.out.push({ type: 'splash', p: P.set(h.show.x, y + 0.02, h.show.z).clone(), k: 0.18 + min(0.35, fast * 0.08), v: s.vel }); } h.wasUp = u > 0.04; } },
};

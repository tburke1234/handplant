// Boogie board. You start on the sand with the board under your arm. Run at the wet sand as fast as you can, throw the board
// down, jump on it and skim, standing up. Or wade out, turn round, lie on it and let the white water carry you back up the beach.
// The waves here are not the surfing ones: they are little, close together, and they come down close to the sand.
import { Vector3 } from '../vendor/three.module.min.js';
import { TUNE } from './skater.js?v=27';
import { WAVES, SEA, PROPS, START_X, FLOW, SHALLOW, reframe, quick, wave, at, far, slice, level, bedAt } from './wave.js?v=27';
const { min, max, abs, hypot, sign, random, sin, cos, exp, round, floor } = Math, clamp = (v, a, b) => max(a, min(b, v)), soft = t => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); }, mix = (a, b, t) => a + (b - a) * t, V = () => new Vector3(), P = V(), D = V(), K = {};
const S0 = () => SEA.soak - 0.03;      // up to where the sand is wet
const num = n => round(n).toLocaleString('en');
// sizes: mostly friendly, now and then one to wait for
// 0.4 is a wave about a metre tall. brk: how far out this one comes down. The bigger it is, the deeper the water it needs
const SIZES = [0.38, 0.46, 0.41, 0.52, 0.36, 0.48, 0.4, 0.58], BIG = 0.53, breakAt = size => 26 + 42 * (size - 0.36);
// how the last wave runs up the sand: quickly up, then slowly all the way back, and a little lower than it was
const RUN = 7.6, run = u => u < 0.3 ? 1 - (1 - u / 0.3) ** 2 : u < 1 ? 1.14 * (0.5 + 0.5 * cos((u - 0.3) / 0.7 * Math.PI)) - 0.14 : -0.14 * (1 - soft((u - 1) / 0.5));
export const boogie = {
  onSand() {
    WAVES.length = 0; Object.assign(SEA, { dive: 0, low: 0, pull: 0, lowZ: 0, shore: 0, flow: 0, wash: 0, washV: 0, soak: 0.16, fizz: 0 }); SEA.rocks.length = 0; this.tsu = null; this.runs = []; this.bagN = floor(random() * SIZES.length); this.crest = undefined; this.across = 0;
    let z = -26; for (let i = 0; i < 6; i++) { const w = this.little(z, { x: START_X + (random() - 0.5) * 50, m: i % 2 ? 1 : -1 }); WAVES.push(w); z -= w.back + 20; } for (let i = 0; i < 40; i++) this.rollIn(0.05);
    Object.assign(this, { riding: null, rideT: 0, tube: 0, tubeOut: 0, white: 0, skimD: 0, skimT: 0, skims: this.skims || 0, calmT: 0, stillT: 0, wait: 0, told: '', side: this.side || 1, fell: false, wetT: 0 }); this.floats.length = 0;
    const s = this.you.s, x = START_X, zz = SEA.shore + 8; this.place({ x, y: bedAt(x, zz), z: zz, yaw: 0, speed: 0 }); s.lastHead ||= V().set(0, s.eyeY, 0); s.standUp(); s.foot.v.set(0, 0, 0); s.score = 0; s.combo.names.length = 0; s.combo.pts = 0; s.combo.open = false; this.say(this.waves ? 'Back on the sand' : 'Boogie board', this.waves ? '' : 'Run fast and jump on, or walk into the sea', null, !!this.waves);
  },
  little(z, o) { const big = this.nextSize(); return wave(z, { mini: 1, big, size: big, brk: breakAt(big), back: 15 + random() * 13, ...o }); },
  nextSize() { return SIZES[this.bagN++ % SIZES.length] * (0.93 + random() * 0.14); },
  // ---- what you would like to know just now
  tips() {
    const s = this.you.s; if (s.tumble > 0 || s.recall) return ''; if (this.riding) return this.waves < 3 && this.rideT > 0.6 && this.rideT < 5 ? 'along' : ''; if (!s.off) return s.film < SHALLOW ? this.skims < 2 ? 'skim' : '' : this.waves < 3 ? 'out' : ''; const wade = s.foot.wade || 0; if (s.swam) return this.waves < 3 ? 'deep' : ''; if (wade > 0.18) return this.waves < 3 ? -cos(s.yaw + s.gaze) > 0.55 ? 'stay' : 'wade' : ''; return !s.carry && !s.recall && this.wait > 1 ? 'fetch' : this.nowT > 0 && this.skims < 3 ? 'leap' : this.skims < 2 && !this.waves ? 'carry' : '';
  },
  // ---- the waves come in, stand up, break and run up the sand
  rollIn(dt) {
    const s = this.you.s, p = s.off ? s.headW : s.pos, W = WAVES, S = SEA, out = S.shore - p.z; S.t += dt; S.run += S.flow * dt; S.shore -= S.flow * dt; this.flow = S.t; for (const w of W) w.z += (FLOW - S.flow) * dt;
    while (W.at(-1).z > S.shore - 330) W.push(this.little(W.at(-1).z - W.at(-1).back - 20)); while (W[0].z > S.shore + 34) W.shift();
    for (const w of W) {
      const d = S.shore - w.z, to = p.z - w.z; w.g = max(w.g, soft((195 - d) / 110)); w.good = true;
      // it breaks from one place, and near you if you are out there
      if (!w.pick && d < w.brk + 34) { w.pick = true; const way = s.off ? 0 : s.dir.x; w.m = abs(way) > 0.3 ? sign(way) : random() < 0.5 ? 1 : -1; w.x = p.x - w.m * (out > 16 ? 10 + random() * 8 : random() * 36 - 14); w.c = 34; w.was = 9; }
      if (w.pick) { w.b = max(w.b, soft((w.brk + 26 - d) / 18)); if (d < w.brk + 13) { w.x += w.m * 5.5 * dt; if (w === this.riding && !(this.white > 0)) { if (d < w.brk - 4) { w.soft = min(1, (w.soft || 0) + dt); w.c = min(w.c, w.m * (p.x - w.x) + 12) - 14 * dt; } } else w.c -= 13 * dt; w.rate = 7; } if (d < 14) w.spent = min(0.55, w.spent + dt / 6); w.big = max(0.001, w.size * (0.1 * soft((d + 4) / 8) + 0.9 * soft((d - 1.5) / 9))); if (d < -3) w.big = 0.001; }
      const sx = w.m * (p.x - w.x); if (w.b > 0.7 && w.big > 0.15) { const q = min(sx, w.c); if (w.was > -1 && q <= -1) { const near = clamp(1.2 - abs(to) / 42, 0.1, 1); this.out.push({ type: 'noise', name: 'crash', power: near * 0.8, big: 2 * w.big, x: p.x - w.m * 6, z: w.z }, { type: 'burst', w, near }); } w.was = q; }
      if (!w.landed && d < 3) { w.landed = true; this.runs.push({ t: 0, a: 0.12 + 0.45 * w.size }); const near = clamp(1.1 - hypot(max(0, abs(p.z - S.shore) - 6)) / 26, 0, 1); if (near > 0.05 && dt < 0.04) this.noise('swash', near * (0.5 + w.size)); }
    }
    // water on the sand
    let h = 0; for (const r of this.runs) { r.t += dt; h = max(h, r.a * run(r.t / RUN)) + min(0, r.a * run(r.t / RUN)); } this.runs = this.runs.filter(r => r.t < RUN * 1.5); const was = S.wash; S.wash += (h - S.wash) * (1 - exp(-dt * 6)); S.washV = dt ? (S.wash - was) / dt : 0; S.soak = max(S.wash, S.soak - dt * 0.012, 0.06); S.fizz += ((S.washV > 0.02 ? 1 : 0.12) - S.fizz) * (1 - exp(-dt * (S.washV > 0.02 ? 5 : 0.42)));
  },
  // ---- one ride in
  hopOn(w) {
    const s = this.you.s; this.riding = w; this.waves++; const foam = w.b > 0.8 && slice(w, s.pos.x, K).broke > 0.2; Object.assign(this, { rideT: 0, white: foam ? 0.01 : 0, busyT: 0, lostT: 0, topT: 9, snapT: 0, from: SEA.shore - s.pos.z, spunAt: s.combo.pts }); s.score = s.score || 0; this.say(foam ? 'You\u2019re on it' : 'Green wave', this.waves < 3 ? foam ? 'Hold on, straight in' : 'Look along it to turn' : '', foam ? null : '#4fb8b8'); this.noise('go', 0.4);
  },
  hopOff(big, small, clean) {
    const w = this.riding; if (!w) return; this.riding = null; this.skimD = 0; const s = this.you.s, m = max(0, round(this.from - (SEA.shore - (s.off ? s.headW : s.pos).z))), n = round((this.rideT * 22 + m * 4 + (clean ? 120 : 0) + (this.white > 0 ? 0 : this.rideT * 20)) * (w.size > BIG ? 1.5 : 1) / 10) * 10, old = this.records.boogie || 0, best = n > old && this.rideT > 1.5; if (this.rideT < 1.2 && !clean) return; s.score += n; if (best) { this.records.boogie = n; this.out.push({ type: 'record' }); } this.last = n; this.say(big, `${num(n)} points${best ? '. Best ride yet' : small ? '. ' + small : m > 5 ? `, ${m} metres` : ''}`, best ? '#f5b02e' : null); this.noise(best ? 'win' : 'gate');
  },
  boogie(dt) {
    const s = this.you.s, F = s.foot; this.rollIn(dt); reframe(!s.off && s.caught > 0.05 ? FLOW : 0, s); this.drift(dt); this.point = null; s.eager = true; const p = s.off ? s.headW : s.pos, w = at(p.z), k = w && slice(w, p.x, K), a = w ? far(w, p.x, p.z) : 0, c = s.off ? 0 : s.caught || 0, d = p.z - SEA.shore; this.crest = w; this.across = 0; this.wait += dt;
    // umbrellas and the like stand where they stand. The dunes and the deep water are as far as it goes
    for (const [, x, z, r] of PROPS) { if (!r) continue; const dx = p.x - START_X - x, dz = d - z, l = hypot(dx, dz), R = r + 0.35; if (l < R && l > 0.01) { const v = s.off ? F.v : s.vel, q = (R - l) * 60 * dt / l; v.x += dx * q; v.z += dz * q; } } { const v = s.off ? F.v : s.vel; if (d > 33) v.z = min(v.z, (37 - d) * 1.5); if (d < -150) v.z += (-150 - d) * 0.2 * dt; }
    if (s.off) return this.onFeet(dt, w, k, a, d); if (s.leapt) { const r = s.leapt, f = level(p.x, p.z) - bedAt(p.x, p.z); s.leapt = 0; this.nowT = 0; this.ran = r; this.noise('swash', 0.35 + 0.06 * r); if (f > 0.004) for (const e of [-1, 1]) this.out.push({ type: 'splash', p: P.copy(s.pos).add(D.set(-s.dir.z * 0.3 * e, f - 0.08, s.dir.x * 0.3 * e)).clone(), k: 0.25 + 0.07 * r, v: s.vel }); if (r > 7) this.say('Flying start', '', null, true); } if (c < 0.3 && s.vel.y > 2.3) s.vel.y = 2.3;
    this.wetT = 0; const skim = s.film < SHALLOW, home = soft((s.dir.z - 0.3) / 0.5); TUNE.maxRoll = skim ? s.film > 0.004 ? 6.5 : 1.4 : mix(mix(5, 3.6, home), 11 * (w ? quick(w.big) : 1), c); TUNE.cruise = skim ? 4.5 : mix(mix(3.2, 2.6, home), 6.8, c); this.under(dt, w, k, a);
    // skimming: count the metres
    if (skim && s.speed > 1) { const q = s.speed * dt; this.skimD += q; this.skimT = 0; if (this.skimD > 1 && this.skimD - q <= 1 && !this.riding) this.noise('swash', 0.35); } else if (this.skimD && (this.skimT += dt) > (skim ? 0.15 : 0.7)) this.skimmed();
    // out of speed on the sand: up you get, with the board under your arm
    { const idle = !s.hands.some(h => h.pushing > 0.1) && s.supported, shoal = !skim && !this.riding && s.film < 0.34 && s.speed < 1; this.stillT = skim && s.speed < 0.35 && s.grounded ? this.stillT + dt : idle && (shoal || skim && !this.riding && s.speed < 0.8) ? this.stillT + dt * 0.4 : max(0, this.stillT - dt * 3); } if (this.stillT > 0.9) { if (this.riding) this.hopOff('Rode it to the beach', '', true); this.skimmed(); this.stillT = 0; s.standUp(); return; }
    if (this.riding) {
      const R = this.riding; this.rideT += dt; if (skim) { this.goal = 'Up the beach'; if (s.speed < 1.2) this.hopOff('Rode it to the beach', '', true); return; }
      if (k && k.broke > 0.3 && !(this.white > 0)) this.white = 0.01; if (this.white) this.white += dt; const s1 = R.m * (p.x - R.x); if (!this.white && s.supported) { const run = R.m * (s.vel.x + s.tide.x), aim = clamp(run + (s1 - 7) * 0.6, 1.5, 9); R.x += R.m * (aim - 5.5) * dt; } // the break keeps you company while you run along it
      // up and down it, and off the top
      const up = p.y - level(p.x, R.z + 14); this.snapT -= dt; if (s.grounded && k) { if (up > k.H * 0.6 && s.vel.y > 0.4) this.topT = 0; else this.topT += dt; if (this.topT < 1.8 && s.vel.y < -0.8 && this.snapT <= 0) { this.snapT = 1.2; this.topT = 9; s.trick('Off the lip', 130); this.out.push({ type: 'splash', p: p.clone(), k: 0.8 }); } }
      this.lostT = c < 0.12 ? this.lostT + dt : 0; if (this.lostT > 0.8) { if (-d < 14) this.lostT = 0.5; else return this.hopOff(p.z < R.z ? 'Over the back' : 'It let you go', '', false); } this.goal = this.white ? 'Straight in' : s.inward > 0.5 ? 'Turn along it, or go straight in' : 'Ride the wall'; return;
    }
    if (c > 0.5 && w) return this.hopOn(w);
    const near = WAVES.reduce((m, q) => p.z - q.z > -1 && p.z - q.z < m && q.big > 0.12 ? p.z - q.z : m, 99); this.goal = this.skimD > 1 ? `Skimming, ${round(this.skimD)} m` : skim ? 'Push off with your hands' : s.dir.z < 0.3 && near < 16 ? 'Turn to the beach' : near < 16 ? 'Here it comes' : 'Paddle out';
  },
  skimmed() { const s = this.you.s, n = this.skimD; this.skimD = 0; this.skimT = 0; if (n < 4 || this.riding) return; this.skims++; const m = round(n), old = this.records.skim || 0; s.trick('Skim', m * 12, `Skimmed ${m} metres`); if (m > old) { this.records.skim = m; this.out.push({ type: 'record' }); if (old) this.say('Longest skim yet', `${m} metres`, '#f5b02e'); } },
  // ---- on foot: the sand, the shallows and the deep
  onFeet(dt, w, k, a, d) {
    const s = this.you.s, F = s.foot, wade = F.wade || 0; if (this.riding) { if (s.tumble > 0) this.hopOff('Wipeout'); else this.riding = null; } this.skimD = 0; TUNE.maxRoll = 6.5; TUNE.cruise = 3; SEA.dive = max(0, SEA.dive - 3 * dt); if (s.swam) this.swimming(dt);
    // lost the board? It washes about in the shallows. With empty hands next to it you pick it up again
    const L = s.loose; if (!s.carry && !s.recall && !(s.tumble > 0)) { if (abs(L.p.z - F.head.z) > 40 || abs(L.p.x - F.head.x) > 60) L.p.set(F.head.x + 1.5, F.head.y, F.head.z); if (s.autoTurn && s.offAge > 0.8 && hypot(L.p.x - F.head.x, L.p.z - F.head.z) < 1.1 && !s.swam) { s.tuckIn(); this.noise('grab', 0.5); } }
    // running, and there is water or wet sand where you would come down: now is the time to jump on
    const r = hypot(F.v.x, F.v.z), x1 = F.head.x + F.v.x * 0.65, z1 = F.head.z + F.v.z * 0.65, film = level(x1, z1) - bedAt(x1, z1); this.nowT = s.carry && !s.recall && !s.swam && wade < SHALLOW && r > 4 && film < 0.3 && (film > 0.004 || S0() > bedAt(x1, z1)) ? 0.35 : max(0, (this.nowT || 0) - dt);
    { const h = s.hands[1]; if (!s.autoTurn && s.carry?.tucked && h.vel.y < -2.4 && r > 3 && this.nowT > 0) s.leapOn(); } // in the headset: throw it down with your arm
    if (s.recall?.down && !s.recall.wet) { const q = s.recall; q.wet = true; P.copy(s.loose.p); const f = level(P.x, P.z) - bedAt(P.x, P.z); this.noise('swash', 0.45); this.out.push({ type: 'splash', p: P.setY(level(P.x, P.z) + 0.02).clone(), k: f > 0.004 ? 0.5 : 0.12, v: F.v }); }
    // feet in the water throw it about
    this.stepT = (this.stepT || 0) - dt; if (wade > 0.03 && !s.swam && this.stepT < 0) for (const h of s.hands) { if (h.carry) continue; const y = level(h.show.x, h.show.z), u = h.show.y - y, v = hypot(F.v.x, F.v.z) + (s.autoTurn ? 0 : h.vel.length() * 0.6); if (h.wasUp && u < 0.01 && v > 0.7) { this.stepT = 0.14; this.noise('paddle', clamp(v / 6, 0.12, 0.6)); this.out.push({ type: 'splash', p: P.set(h.show.x, y + 0.02, h.show.z).clone(), k: 0.14 + min(0.4, v * 0.07), v: F.v }); } h.wasUp = u > 0.03; }
    // waist deep, facing the beach, and here comes the white water: you go with it
    const beach = -cos(s.yaw + s.gaze) > 0.55, on = w && w.big > 0.13 && w.b > 0.5 && a > k.a0 - 2.3 && a < 0.4; if (s.carry && !s.recall && wade > 0.26 && beach && on && s.offAge > 0.6) { s.callBoard(); F.v.z = max(F.v.z, 2); s.recall && (s.recall.v.z = max(2, s.recall.v.z)); this.say('Go', '', null, true); }
    const near = WAVES.reduce((m, q) => { const l = F.head.z - q.z; return l > -1 && l < m && q.big > 0.12 ? l : m; }, 99); this.goal = s.tumble > 0 ? 'Hold on' : s.recall ? 'Go' : this.nowT > 0 ? 'Jump on!' : s.swam ? s.carry ? 'Swim out, then lie on the board' : 'Get your board' : wade > 0.26 ? near < 26 ? beach ? 'Get ready, it takes you in' : 'Turn to the beach' : 'Wait for the white water' : !s.carry ? 'Get your board' : s.sprint > 0.25 && d > 3 ? 'Faster!' : d < 3 ? 'Wade out, or run and skim' : 'Run at the wet sand';
  },
};

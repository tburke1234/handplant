// The games: tag, blasters and the points race. Only the rules live here; stage.js draws them.
import { Vector3 } from '../vendor/three.module.min.js';
import { sdf } from './park.js?v=13';
import { Bot } from './bot.js?v=13';
import { POINTS, FINISH, hitBy } from './course.js?v=13';
import { snowY, midX, downAt, wide, BOOSTS, FINISH2 } from './hill.js?v=13';
import { TUNE } from './skater.js?v=13';
import { Builder, MOST } from './build.js?v=13';
import { grid, random as openCell, nearest, cx, cz } from './nav.js?v=13';
const { min, max, abs, hypot, random, atan2, ceil, floor, PI } = Math, clamp = (v, a, b) => max(a, min(b, v)), V = () => new Vector3(), UP = new Vector3(0, 1, 0), bell = () => (random() + random() + random() - 1.5) / 1.5;
export const GAMES = {
  free: { name: 'Free skate', what: 'The whole park to yourself. Find every trick.', brief: 'The whole park to yourself' },
  obby: { name: 'Obby', what: 'Nine obstacles high over the beach. Fall and you go back to the last checkpoint.', brief: 'Nine obstacles, beat your best time' },
  tag: { name: 'Tag', what: 'One rider is it. Get close to pass it on. Least time as it wins.', brief: 'Least time as it wins' },
  blast: { name: 'Blasters', what: 'Knock the others off their boards. First to 7 wins.', brief: 'First to 7 knock-offs wins' },
  snow: { name: 'Snowboard', what: 'Race down the mountain. Speed gates give you a boost, first to the bottom wins.', brief: 'First to the bottom wins' },
  sandbox: { name: 'Snow sandbox', what: 'The whole mountain to yourself. Build your own kickers and rails, then ride them.', brief: 'Build jumps and rails, ride them' },
  race: { name: 'Points race', what: 'Three laps through the gates. Gates and tricks both score, highest points wins.', brief: 'Gates and tricks, highest points wins' },
};
const WHEELS = { drag: TUNE.drag, wind: TUNE.wind, top: TUNE.top }, SNOW = { drag: 0.02, wind: 0.0078, top: 18.5 };      // how the board rolls, and how it slides
const CAMP = -14;      // where the sandbox starts: just below the brow, so you see what you build
export const NAMES = ['Biscuit', 'Pepper', 'Moss'];
export const GATES = [[22, 13], [6, 12.5], [-14, 14], [-15, 22], [4, 21.5], [17, 22], [36, 25], [39, 42], [54, 43.5], [57, 24], [54, 13], [38, 13]].map(([x, z], i, a) => { const [px, pz] = a[(i + a.length - 1) % a.length], [nx, nz] = a[(i + 1) % a.length], l = hypot(nx - px, nz - pz); return { x, z, fx: (nx - px) / l, fz: (nz - pz) / l }; });
const START = { tag: [[34, 14, 1.2], [48, 16, 1.4], [14, 12, -1.4], [40, 42, 0.2]], blast: [[34, 14, 1.2], [54, 40, 0.6], [4, 13, -1.5], [40, 42, 0.2]], race: [[29.2, 12.2, PI / 2], [29.2, 14, PI / 2], [30.8, 13.1, PI / 2], [30.8, 15, PI / 2]] };
export const LAPS = 3, HITS = 3, FIRST_TO = 7, TAG_TIME = 120;
const mid = (r, out) => out.copy(r.s.pos).lerp(r.s.headW, 0.62);
const time = t => { t = max(0, ceil(t - 1e-6)); return `${floor(t / 60)}:${String(t % 60).padStart(2, '0')}`; }, stamp = (t, n = 1) => `${floor(t / 60)}:${(n ? (floor(t * 10) / 10 % 60).toFixed(1) : String(floor(t % 60))).padStart(n ? 4 : 2, '0')}`, C = V(), D = V(), E = V(), P = V();

export class Modes {
  constructor(skater, { bots = 3, place } = {}) { this.you = { you: true, name: 'You', s: skater }; this.count = bots; this.place = place || (at => skater.reset(at)); this.game = 'free'; this.phase = 'off'; this.riders = [this.you]; this.shots = []; this.out = []; this.point = null; this.goal = ''; this.clock = ''; this.t = 0; this.records = {}; this.moving = 0; this.builder = new Builder(); }
  get on() { return this.game !== 'free'; }
  get snowy() { return this.game === 'snow' || this.game === 'sandbox'; }
  say(big, small, tone, quiet) { this.out.push({ type: 'say', big, small, tone, quiet }); }
  noise(name, power = 0.7) { this.out.push({ type: 'noise', name, power }); }
  start(game) {
    this.game = GAMES[game] ? game : 'free'; this.shots.length = 0; this.point = null; this.goal = this.clock = ''; this.builder.show(this.game === 'sandbox'); if (!this.on) { this.phase = 'off'; this.riders = [this.you]; Object.assign(TUNE, WHEELS); return; } const snow = this.snowy, alone = game === 'obby' || game === 'sandbox'; Object.assign(TUNE, snow ? SNOW : WHEELS); if (!alone && !snow) grid(); Object.assign(this, { cp: 0, falls: 0, hurtT: 0 });
    if (!alone) this.bots ||= NAMES.map(n => { const b = new Bot(n); return { name: n, bot: b, s: b.s }; }); this.riders = alone ? [this.you] : [this.you, ...this.bots.slice(0, this.count)];
    this.riders.forEach((r, i) => { const [x, z, yaw, y = 0] = game === 'obby' ? [POINTS[0].x, POINTS[0].z, POINTS[0].yaw, POINTS[0].y] : game === 'sandbox' ? [midX(CAMP), CAMP, downAt(CAMP), snowY(midX(CAMP), CAMP)] : snow ? (u => [midX(4) + u, 4, 0, snowY(midX(4) + u, 4)])([-0.7, 0.7, -2.1, 2.1][i]) : START[game][i]; Object.assign(r, { i, time: 0, ko: 0, far: 0, boost: 0, hits: HITS, shield: 0, cool: 0, gate: 0, lap: 0, pts: 0, done: 0, off: 0, thinkT: 0, aimT: 0, aimAt: null, down: false, immune: 0 }); if (r.bot) { r.bot.lane = snow ? [0, 1.6, -1.8, 0.2][i] : null; r.bot.place(x, z, yaw, 0, y); r.bot.show = 0.6; r.bot.waiting = true; r.bot.point = null; } else this.place({ x, y, z, yaw }); });
    this.phase = 'count'; this.fell = false; this.since = 0; this.t = 0; this.beat = 4; this.end = null; this.it = null; this.finished = 0; if (game === 'tag') this.it = this.riders[1 + floor(random() * (this.riders.length - 1))];
    if (game === 'sandbox') { this.phase = 'go'; this.you.s.score = 0; this.goal = GAMES.sandbox.name; this.say('Snow sandbox', 'Build it, then ride it'); }      // nothing to win, so nothing to wait for
  }
  stop() { this.start('free'); }
  // put someone who fell or pressed restart back on open ground nearby
  respawn(r = this.you) { if (this.snowy) { this.fell = false; if (r.bot) return r.bot.back(); const z = this.game === 'sandbox' ? min(CAMP, (r.s.off ? r.s.headW : r.s.pos).z + 45) : min(4, r.s.pos.z), x = midX(z); this.place({ x, y: snowY(x, z) + 0.03, z, yaw: downAt(z), speed: this.phase === 'go' ? 3 : 0 }); return; } if (this.game === 'obby') { const c = POINTS[this.cp]; this.fell = false; this.hurtT = 0; this.place({ x: c.x, y: c.y, z: c.z, yaw: c.yaw }); return; } const p = r.s.pos, i = nearest(p.x, p.z), x = cx(i), z = cz(i); let yaw = r.s.yaw + (r.s.roomYaw || 0); if (this.game === 'race') { const g = GATES[r.gate]; yaw = atan2(-(g.x - x), -(g.z - z)); } r.bot ? r.bot.place(x, z, yaw) : this.place({ x, z, yaw }); }
  rows() { if (this.game === 'sandbox') return [{ name: 'Score', val: this.you.s.score.toLocaleString('en'), you: true }, { name: 'Best', val: this.you.s.best.toLocaleString('en') }, { name: 'Built', val: `${this.builder.list.length} of ${MOST}` }]; if (this.game === 'snow') return [...this.riders].sort((a, b) => (a.done || 9) - (b.done || 9) || b.far - a.far).map((r, i) => ({ name: r.name, you: !!r.you, val: r.done ? stamp(r.time) : `${max(0, Math.round(FINISH2.s - r.far))} m` })); if (this.game === 'obby') return [{ name: 'Checkpoint', val: `${this.cp} of ${POINTS.length - 1}`, you: true }, { name: 'Falls', val: String(this.falls) }, { name: 'Best', val: this.records.obby ? stamp(this.records.obby) : 'None yet' }]; const list = [...this.riders]; if (this.game === 'tag') list.sort((a, b) => a.time - b.time); else if (this.game === 'blast') list.sort((a, b) => b.ko - a.ko || b.hits - a.hits); else list.sort((a, b) => this.points(b) - this.points(a)); return list.map(r => ({ name: r.name, you: !!r.you, hot: r === this.it, val: this.game === 'tag' ? `${r.time.toFixed(0)} s` : this.game === 'blast' ? `${r.ko}` : this.points(r).toLocaleString('en') })); }
  points(r) { return Math.round(r.pts + r.s.score); }

  update(dt) {
    if (!this.on) return; const { riders } = this; this.dt = dt; this.moving += dt; this.t += dt; const hold = this.phase === 'count';
    for (const r of riders) if (r.bot) { if (hold) { r.s.vel.x = r.s.vel.z = 0; r.bot.d.drive = false; r.s.update(dt, r.bot.d.update(dt)); r.s.events.length = 0; } else for (const e of r.bot.update(dt)) this.hear(e, r); } else if (hold) { r.s.vel.x = r.s.vel.z = 0; }
    if (hold) { const n = ceil(3 - this.t); if (n < this.beat) { this.beat = n; if (n > 0) { this.say(String(n), GAMES[this.game].name); this.noise('count'); } } if (this.t >= 3) { this.phase = 'go'; this.t = 0; for (const r of riders) { if (r.bot) r.bot.waiting = false; r.s.score = 0; } this.noise('go'); this.say('Go', this.game === 'tag' ? `${this.it.name} is it` : this.game === 'race' ? `${LAPS} laps, highest points wins` : this.game === 'obby' ? POINTS[0].tip : this.game === 'snow' ? 'First to the bottom wins' : `First to ${FIRST_TO}`, null); } this.goal = GAMES[this.game].name; this.clock = ''; return; }
    if (this.phase === 'over') { this.clock = ''; this.goal = `Next round in ${ceil(max(0, 10 - this.t))}`; if (this.game === 'snow') for (const r of riders) if (!r.s.off) r.s.slow(3 * dt); for (const r of riders) if (r.bot && this.game !== 'snow') { r.bot.pace = 3; if (hypot(r.s.pos.x - r.bot.goal.x, r.s.pos.z - r.bot.goal.z) < 2) this.wander(r); } this.fly(dt); if (this.t > 10) this.start(this.game); return; }
    // knocked off? your board comes back to you by itself
    const s = this.you.s; for (const e of s.events) if (e.type === 'bail') this.fell = true; else if (e.type === 'on') this.fell = false; if (this.fell && s.off && !s.tumble && !s.recall && s.offAge > 1.7) s.callBoard();
    this.bump(); this[this.game](dt); if (this.phase === 'go') this.fly(dt);
  }
  // riders are solid: two that meet bounce apart
  bump() {
    const R = this.riders; for (let i = 0; i < R.length; i++) for (let j = i + 1; j < R.length; j++) { const a = R[i].s, b = R[j].s, dx = b.pos.x - a.pos.x, dz = b.pos.z - a.pos.z, d = hypot(dx, dz); if (d > 0.62 || d < 1e-4 || abs(a.pos.y - b.pos.y) > 0.9 || a.off || b.off || a.grind || b.grind) continue; const nx = dx / d, nz = dz / d, push = (0.62 - d) / 2, rel = (b.vel.x - a.vel.x) * nx + (b.vel.z - a.vel.z) * nz; a.pos.x -= nx * push; a.pos.z -= nz * push; b.pos.x += nx * push; b.pos.z += nz * push; if (rel < 0) { const k = rel * (this.game === 'snow' ? 0.4 : 0.75); a.vel.x += nx * k; a.vel.z += nz * k; b.vel.x -= nx * k; b.vel.z -= nz * k; if (rel < -1.2 && (R[i].you || R[j].you)) this.noise('bump', clamp(-rel / 5, 0.2, 1)); } }
  }
  hear(e, r) { const d = r.s.pos.distanceTo(this.you.s.pos); if (d < 12 && /^(pop|land|bail|grind|slap|clack)$/.test(e.type)) this.out.push({ type: 'far', e: { ...e, power: (e.power ?? 0.6) * 0.5 * (1 - d / 12) } }); this.out.push({ type: 'fx', e, r }); }
  wander(r) { const i = openCell(); r.bot.goal = { x: cx(i), z: cz(i) }; }
  finish(best, small, title) { this.phase = 'over'; this.t = 0; this.point = null; for (const r of this.riders) if (r.bot) { r.bot.point = null; this.wander(r); } const won = best.you; this.say(title || (won ? 'You win' : `${best.name} wins`), small, won ? '#f5b02e' : null); this.noise(won ? 'win' : 'lose'); this.end = best; }

  // ------------------------------------------------------------ snowboarding
  // speed gates: go between the poles
  boosts(r) { const s = r.s, p = s.pos; r.boost -= this.dt; if (s.off || r.boost > 0) return; for (const g of BOOSTS) if (abs(p.z - g.z) < 0.9 && abs(p.x - g.x) < g.w + 0.2 && p.y < g.y + 3.4) { r.boost = 1; s.vel.setLength(min(TUNE.top, s.speed + 3)); if (r.you) { this.noise('gate'); this.out.push({ type: 'boost', g }); } } }
  astray(r) { const p = r.s.off ? r.s.headW : r.s.pos; if (abs(p.x - midX(p.z)) < wide(p.z) + 15 && p.y > snowY(p.x, p.z) - 3) return false; this.respawn(r); if (r.you) this.say('Off the run', 'Back to the middle', '#f0553a'); return true; }
  // the sandbox: no clock and nobody else. At the bottom you are taken back up
  sandbox(dt) {
    const r = this.you, s = r.s, z = (s.off ? s.headW : s.pos).z; this.clock = ''; this.goal = GAMES.sandbox.name; if (z < -(FINISH2.s + 26)) { this.fell = false; this.place({ x: midX(CAMP), y: snowY(midX(CAMP), CAMP), z: CAMP, yaw: downAt(CAMP) }); this.say('Back to the top', ''); this.noise('gate'); return; } this.boosts(r); this.astray(r);
  }
  snow(dt) {
    const { riders, you } = this; this.clock = stamp(you.done ? you.time : this.t, 0); const lead = max(...riders.map(r => r.far));
    for (const r of riders) {
      const s = r.s, p = s.off ? s.headW : s.pos; r.far = max(r.far, -p.z); if (r.done) { if (!s.off) s.slow(3 * dt); continue; }
      this.boosts(r);
      // off the run, or fallen out of the world: back to the middle
      if (this.astray(r)) continue;
      // the others keep it close: they ease off in front of you and dig in behind
      if (r.bot && !s.off) { const gap = r.far - you.far, want = clamp(12.4 - gap * 0.07 + r.i * 0.2, 8.5, 16.5); if (s.speed > want) s.vel.multiplyScalar(1 - min(0.9, dt * 0.9)); else if (s.supported && s.speed > 4) s.vel.addScaledVector(D.copy(s.vel).normalize(), dt * 1.4); }
      if (r.far >= FINISH2.s) { r.time = this.t; r.done = ++this.finished; if (r.you) { const n = r.done, old = this.records.snow; if (!old || r.time < old) { this.records.snow = r.time; this.out.push({ type: 'record' }); } this.out.push({ type: 'finish2' }); this.end = r; this.say(['You win', 'Second', 'Third', 'Fourth'][n - 1], `${stamp(r.time)}${!old || r.time < old ? '. New best' : `. Best ${stamp(old)}`}`, n === 1 ? '#f5b02e' : null); this.noise(n === 1 ? 'win' : 'gate'); this.over = 0; } }
    }
    const n = 1 + riders.filter(r => r !== you && (r.done && !you.done || !you.done && r.far > you.far || r.done && you.done && r.done < you.done)).length; this.goal = you.done ? `Finished ${['1st', '2nd', '3rd', '4th'][you.done - 1]}` : `${['1st', '2nd', '3rd', '4th'][n - 1]} of ${riders.length}`; this.point = null;
    if (you.done && (this.over += dt) > 5) { this.phase = 'over'; this.t = 0; }
    if (this.t > 240 && !you.done) { this.end = riders.find(r => r.done) || you; this.phase = 'over'; this.t = 0; this.say('Time is up', ''); }
  }

  // ------------------------------------------------------------ obby
  obby(dt) {
    const s = this.you.s, at = s.off ? s.headW : s.pos, feet = s.off ? at.y - 0.82 : at.y - 0.12, now = POINTS[this.cp]; this.clock = stamp(this.t, 0); this.goal = now.tip; this.hurtT -= dt;
    // checkpoints: the next one, or one further on if you found a way to it
    for (let i = POINTS.length - 1; i > this.cp; i--) { const c = POINTS[i]; if (abs(at.x - c.x) < c.r[0] && abs(at.z - c.z) < c.r[1] && feet > c.y - 0.3 && feet < c.y + 1.6) { this.cp = i; this.noise('gate'); this.out.push({ type: 'point', i }); this.say(`Checkpoint ${i}`, c.tip, '#f5b02e'); if (s.off && !s.tumble) s.callBoard(); break; } }
    if (this.cp === POINTS.length - 1 && abs(at.x - FINISH.x) < 4 && at.z > FINISH.z - 5 && feet > FINISH.y - 0.4) { const t = this.t, old = this.records.obby, best = !old || t < old; if (best) { this.records.obby = t; this.out.push({ type: 'record' }); } this.out.push({ type: 'finish' }); return this.finish(this.you, `${stamp(t)}, ${this.falls} ${this.falls === 1 ? 'fall' : 'falls'}${best ? '. New best' : `. Best ${stamp(old)}`}`, 'Finished'); }
    if (feet < POINTS[this.cp].low) { this.falls++; this.noise('hurt', 0.5); this.respawn(); this.say('You fell', this.cp ? `Back to checkpoint ${this.cp}` : 'Back to the start', '#f0553a'); return; }
    if (this.hurtT <= 0 && !s.tumble && hitBy(mid(this.you, C), feet, this.moving, D)) { this.hurtT = 0.9; s.knock(D); this.noise('bump', 0.9); }
    const g = POINTS[this.cp + 1] || FINISH, w = POINTS[this.cp].via; w && hypot(at.x - w[0], at.z - w[2]) > 2.4 && at.x < w[0] ? this.point = P.set(w[0], w[1] + 1, w[2]) : this.point = P.set(g.x, g.y + 1, g.z);
  }

  // ------------------------------------------------------------ tag
  tag(dt) {
    const { riders, it } = this, you = this.you; it.time += dt; for (const r of riders) r.immune = max(0, r.immune - dt); this.clock = time(TAG_TIME - this.t);
    this.goal = it.you ? 'You\u2019re it. Get close to someone' : `${it.name} is it. Stay away`;
    for (const r of riders) { if (!r.bot) continue; const b = r.bot, p = r.s.pos; b.waiting = false; r.thinkT -= dt;
      if (r === it) { b.show = 0; if (it.wait > 0) { b.pace = 1.5; } else { b.pace = 5.9 + min(1.8, (this.t - this.since || 0) * 0.09); if (r.thinkT <= 0 || !r.prey) { r.thinkT = 2.5; let far = 1e9; for (const q of riders) if (q !== r && !q.immune) { const d = q.s.pos.distanceTo(p) * (0.8 + random() * 0.5) + (q.s.pos.y > 1.6 ? 15 : 0); if (d < far) { far = d; r.prey = q; } } } if (r.prey) { const s = r.prey.s, d = s.pos.distanceTo(p), lead = min(d / 9, 0.8); b.goal = { x: s.pos.x + s.vel.x * lead, z: s.pos.z + s.vel.z * lead }; } } }
      else { const q = it.s.pos, d = q.distanceTo(p); b.show = d > 14 ? 1 : 0; b.pace = (d < 9 ? 6.1 : 4.6) - min(2.6, max(0, this.t - (this.since || 0) - 8) * 0.13); if (r.thinkT <= 0 || hypot(b.goal.x - p.x, b.goal.z - p.z) < 2) { r.thinkT = d < 10 ? 0.7 : 2; let best = -1e9; for (let k = 0; k < 10; k++) { const i = openCell(), x = cx(i), z = cz(i), far = hypot(x - q.x, z - q.z), me = hypot(x - p.x, z - p.z); if (me < 4) continue; const away = ((x - p.x) * (p.x - q.x) + (z - p.z) * (p.z - q.z)) / me / max(d, 0.1), v = min(far, 26) - me * 0.45 + away * (d < 12 ? 14 : 3); if (v > best) { best = v; b.goal = { x, z }; } } } } }
    it.wait = max(0, (it.wait || 0) - dt);
    if (!it.you) { you.off = you.s.off ? you.off + dt : max(0, you.off - dt * 2); if (you.off > 5 && you.off - dt <= 5) this.say('Back on your board', 'Or you\u2019re it', '#f0553a'); if (you.off > 10) { you.off = 0; return this.pass(you, 'Too long off your board'); } }
    this.point = null; let near = 1e9; if (it.you) { for (const r of riders) if (r !== it && !r.immune) { const d = r.s.pos.distanceTo(it.s.pos); if (d < near) { near = d; this.point = r.s.headW; } } } else this.point = it.s.headW;
    if (!it.wait) for (const r of riders) if (r !== it && !r.immune) { mid(r, C); mid(it, D); const flat = hypot(C.x - D.x, C.z - D.z), hand = it.s.hands.some(h => h.show.distanceTo(C) < 0.5); if (flat < (it.you ? 1.5 : 1.1) && abs(C.y - D.y) < 1.1 || hand) { this.pass(r); break; } }
    if (this.t >= TAG_TIME) { const best = riders.reduce((a, b) => b.time < a.time ? b : a); this.finish(best, best.you ? `Only ${you.time.toFixed(0)} seconds as it` : `You were it for ${you.time.toFixed(0)} seconds`); }
  }
  pass(r, why) { const was = this.it; was.immune = 2.5; this.it = r; r.wait = 1.4; r.prey = null; r.thinkT = 0; this.since = this.t; this.noise('tag'); this.out.push({ type: 'tag', r }); if (r.you) this.say('You\u2019re it', why || `${was.name} got you`, '#f0553a'); else if (was.you) this.say('Got it', `${r.name} is it now. Go`, '#f5b02e'); else this.say(`${r.name} is it`, '', null, true); }

  // ------------------------------------------------------------ blasters
  blast(dt) {
    const { riders, you } = this; this.clock = time(180 - this.t); this.goal = you.down ? 'Knocked off' : you.shield > 0 ? 'Shield up' : `${you.hits} ${you.hits === 1 ? 'hit' : 'hits'} left`;
    for (const r of riders) {
      r.cool -= dt; r.shield = max(0, r.shield - dt); if (r.down) { r.down += dt; if (!r.s.off || r.down > 7) { r.down = false; r.hits = HITS; r.shield = 2.5; } }
      if (r.hits < HITS && !r.down) { r.heal = (r.heal || 0) + dt; if (r.heal > 7) { r.heal = 0; r.hits++; } }
      if (!r.bot) continue; const b = r.bot, p = r.s.pos; r.thinkT -= dt; r.aimT -= dt;
      if (r.thinkT <= 0 || !r.foe || r.foe.down) { r.thinkT = 2.5 + random() * 2; let far = 1e9; for (const q of riders) if (q !== r && !q.down) { const d = q.s.pos.distanceTo(p) * (0.7 + random() * 0.7); if (d < far) { far = d; r.foe = q; } } const f = r.foe?.s.pos || p, a = random() * 6.28, R = 6 + random() * 5; b.goal = { x: f.x + Math.cos(a) * R, z: f.z + Math.sin(a) * R }; }
      b.pace = 5.2; b.show = 0.5; const f = r.foe; b.point = null; if (!f || r.s.off || f.down) continue; mid(f, C); this.muzzle(r, P); const d = C.distanceTo(P); if (d > 24 || !this.sees(P, C)) { r.aimT = max(r.aimT, 0.35); continue; }
      C.addScaledVector(f.s.vel, d / SHOT * 0.85); D.subVectors(C, P).normalize(); (r.aimAt ||= V()).copy(D); b.point = r.aimAt; if (r.aimT <= 0) { r.aimT = 1.1 + random() * 1.3; const e = (f.you ? 0.075 : 0.055) + d * 0.0015; D.x += bell() * e; D.y += bell() * e * 0.7; D.z += bell() * e; this.fire(r, P, D.normalize()); }
    }
    this.point = null; if (this.t >= 180 || riders.some(r => r.ko >= FIRST_TO)) { const best = riders.reduce((a, b) => b.ko > a.ko ? b : a); this.finish(best, best.you ? `${best.ko} knock-offs` : `You got ${you.ko}`); }
  }
  muzzle(r, out) { const h = r.s.hands[1]; return out.copy(r.s.headW).addScaledVector(UP, -0.2).lerp(h.show, h.on ? 0.15 : 0.7); }
  sees(a, b) { E.subVectors(b, a); const L = E.length(); E.divideScalar(L); let t = 0.3; for (let i = 0; i < 40 && t < L - 0.4; i++) { const d = sdf(a.x + E.x * t, a.y + E.y * t, a.z + E.z * t); if (d < 0.04) return false; t += max(d, 0.12); } return true; }
  fire(r, from, dir) {
    if (this.game !== 'blast' || this.phase !== 'go' || r.cool > 0 || r.down) return false; r.cool = 0.3; r.shield = 0; const v = dir.clone().multiplyScalar(SHOT); v.addScaledVector(r.s.vel, 0.35); this.shots.push({ p: from.clone(), v, r, t: 0 }); if (this.shots.length > 40) this.shots.shift();
    r.s.vel.addScaledVector(dir, r.s.supported ? -0.35 : -0.8); const near = 1 - from.distanceTo(this.you.s.pos) / 26; if (near > 0) this.noise('shoot', r.you ? 0.8 : near * 0.5); this.out.push({ type: 'flash', p: from.clone(), r }); return true;
  }
  fly(dt) {
    for (const k of this.shots) { k.t += dt; const L = k.v.length() * dt, n = ceil(L / 0.22); for (let i = 0; i < n && !k.dead; i++) { k.p.addScaledVector(k.v, dt / n); if (sdf(k.p.x, k.p.y, k.p.z) < 0.06) { this.boom(k, null); break; } for (const r of this.riders) if (r !== k.r && mid(r, C).distanceTo(k.p) < 0.46) { this.boom(k, r); break; } } if (k.t > 1.6) k.dead = true; }
    this.shots = this.shots.filter(k => !k.dead);
  }
  boom(k, hit) {
    k.dead = true; const near = 1 - k.p.distanceTo(this.you.s.pos) / 24; if (near > 0) this.noise('boom', near * 0.8); this.out.push({ type: 'boom', p: k.p.clone(), r: k.r }); if (this.phase !== 'go') return;
    for (const r of this.riders) { mid(r, C); const d = C.distanceTo(k.p); if (r !== hit && d > 1.6) continue; const own = r === k.r; D.subVectors(C, k.p); if (r === hit) D.copy(k.v); D.normalize(); const w = r === hit ? 4.6 : (1 - d / 1.6) * (own ? 5.2 : 3.4); D.multiplyScalar(w); D.y = max(D.y, 0) + w * (own ? 0.35 : 0.4); r.s.knock(D); if (r !== hit || r.shield > 0 || r.down) continue;
      r.hits--; r.heal = 0; this.out.push({ type: 'hit', r, by: k.r }); if (r.you) this.noise('hurt'); else if (k.r.you) this.noise('hit');
      if (r.hits <= 0) { r.down = 0.01; k.r.ko++; D.copy(k.v).setY(0).normalize(); r.s.crash('shot', 6, D.clone()); if (k.r.you) this.say('Knocked off', `${r.name}. That\u2019s ${k.r.ko}`, '#f5b02e'); else if (r.you) this.say('Knocked off', `${k.r.name} got you`, '#f0553a'); } }
  }

  // ------------------------------------------------------------ the race
  race(dt) {
    const { riders, you } = this, n = GATES.length, far = r => (r.lap * n + r.gate) + (r.done ? 99 : 0);
    for (const r of riders) { if (r.done) { if (r.bot) { r.bot.pace = 4; if (hypot(r.s.pos.x - r.bot.goal.x, r.s.pos.z - r.bot.goal.z) < 2) this.wander(r); } continue; } const g = GATES[r.gate], p = r.s.pos;
      if (r.bot) { r.bot.goal = { x: g.x - g.fz * (r.i - 2) * 0.8 + g.fx * 0.6, z: g.z + g.fx * (r.i - 2) * 0.8 + g.fz * 0.6 }; r.bot.pace = 6.1 + r.i * 0.25 + clamp((far(you) - far(r)) * 0.35, -1.6, 1.6); }
      if (hypot(p.x - g.x, p.z - g.z) < 2.9 && p.y < 5) { r.gate++; r.pts += 200; if (r.you) { this.noise('gate'); this.out.push({ type: 'gate', i: r.gate - 1 }); } if (r.gate === n) { r.gate = 0; r.lap++; if (r.lap === LAPS) { r.done = ++this.finished; const bonus = [3000, 2000, 1000, 0][r.done - 1] || 0; r.pts += bonus; if (r.bot) this.wander(r); if (r.done === 1) this.last = this.t; this.say(r.you ? ['First', 'Second', 'Third', 'Fourth'][r.done - 1] : `${r.name} finished`, r.you ? `+${bonus}` : `You have ${20} seconds`, r.you ? '#f5b02e' : null, !r.you && r.done > 1); this.noise('go'); } else if (r.you) this.say(r.lap === LAPS - 1 ? 'Last lap' : `Lap ${r.lap + 1}`, `${this.points(r).toLocaleString('en')} points`); } } }
    const left = this.finished ? 20 - (this.t - this.last) : 240 - this.t; this.clock = this.finished ? time(left) : time(this.t); this.goal = you.done ? 'Finished. Keep doing tricks' : `Lap ${you.lap + 1} of ${LAPS}, gate ${you.gate + 1} of ${n}`; this.point = you.done ? null : C2.set(GATES[you.gate].x, 1.4, GATES[you.gate].z);
    if (left <= 0 || riders.every(r => r.done)) { const best = riders.reduce((a, b) => this.points(b) > this.points(a) ? b : a); this.finish(best, `You scored ${this.points(you).toLocaleString('en')}`); }
  }
}
export const SHOT = 24; const C2 = V();

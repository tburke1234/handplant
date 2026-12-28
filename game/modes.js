// The games: tag, battles and the points race. Only the rules live here; stage.js draws them.
import { Vector3 } from '../vendor/three.module.min.js';
import { sdf } from './park.js?v=16';
import { Bot } from './bot.js?v=16';
import { POINTS, FINISH, hitBy } from './course.js?v=16';
import { snowY, midX, downAt, wide, BOOSTS, FINISH2 } from './hill.js?v=16';
import { TUNE } from './skater.js?v=16';
import { ARMS, KINDS, paceOf } from './arms.js?v=16';
import { Builder, PIECES, MOST } from './build.js?v=16';
import { Balls } from './balls.js?v=16';
import { WAVE, START_X, FLOW, slice, ride, fly, tubed, surface, across, seaD } from './wave.js?v=16';
import { WALK } from './foot.js?v=16';
import { grid, random as openCell, nearest, cx, cz } from './nav.js?v=16';
const { min, max, abs, hypot, random, atan2, ceil, floor, PI } = Math, clamp = (v, a, b) => max(a, min(b, v)), V = () => new Vector3(), UP = new Vector3(0, 1, 0), bell = () => (random() + random() + random() - 1.5) / 1.5;
export const GAMES = {
  free: { name: 'Free skate', what: 'The whole park to yourself. Find every trick.', brief: 'The whole park to yourself' },
  obby: { name: 'Obby', what: 'Nine obstacles high over the beach. Fall and you go back to the last checkpoint.', brief: 'Nine obstacles, beat your best time' },
  tag: { name: 'Tag', what: 'One rider is it. Get close to pass it on. Least time as it wins.', brief: 'Least time as it wins' },
  blast: { name: 'Battle', what: 'Pistols, bows and swords. Knock the others off their boards, first to 7 wins.', brief: 'Pistols, bows and swords, first to 7' },
  snow: { name: 'Snowboard', what: 'Race down the mountain. Speed gates give you a boost, first to the bottom wins.', brief: 'First to the bottom wins' },
  surf: { name: 'Surf', what: 'Ride one long wave. Tricks, ducks and barrels score, and the foam is right behind you.', brief: 'Barrels, airs and one long wave' },
  sandbox: { name: 'Sandbox', what: 'Do anything. Build jumps, add riders, grab weapons, throw balls, turn gravity down.', brief: 'Build, riders, weapons, moon gravity' },
  race: { name: 'Points race', what: 'Three laps through the gates. Gates and tricks both score, highest points wins.', brief: 'Gates and tricks, highest points wins' },
};
const BASE = { gravity: TUNE.gravity, pushGain: TUNE.pushGain, maxRoll: TUNE.maxRoll, cruise: TUNE.cruise, kick: TUNE.kick }, WHEELS = { ...BASE, drag: TUNE.drag, wind: TUNE.wind, top: TUNE.top }, SNOW = { ...BASE, drag: 0.02, wind: 0.0078, top: 18.5 }, FAST = { pushGain: 2.7, maxRoll: 18, cruise: 13, kick: 5.5, top: 23 }, MOON = 3, FEET = WALK.gravity, WATER = { ...BASE, drag: 0.03, wind: 0.0035, top: 13 }, RIDE = 75;      // how the board rolls, and how it slides
const CAMP = -14;      // where the sandbox starts: just below the brow, so you see what you build
export const NAMES = ['Biscuit', 'Pepper', 'Moss'];
export const GATES = [[22, 13], [6, 12.5], [-14, 14], [-15, 22], [4, 21.5], [17, 22], [36, 25], [39, 42], [54, 43.5], [57, 24], [54, 13], [38, 13]].map(([x, z], i, a) => { const [px, pz] = a[(i + a.length - 1) % a.length], [nx, nz] = a[(i + 1) % a.length], l = hypot(nx - px, nz - pz); return { x, z, fx: (nx - px) / l, fz: (nz - pz) / l }; });
const START = { tag: [[34, 14, 1.2], [48, 16, 1.4], [14, 12, -1.4], [40, 42, 0.2]], blast: [[34, 14, 1.2], [54, 40, 0.6], [4, 13, -1.5], [40, 42, 0.2]], race: [[29.2, 12.2, PI / 2], [29.2, 14, PI / 2], [30.8, 13.1, PI / 2], [30.8, 15, PI / 2]] };
export const LAPS = 3, HITS = 3, FIRST_TO = 7, TAG_TIME = 120;
const mid = (r, out) => out.copy(r.s.pos).lerp(r.s.headW, 0.62);
const time = t => { t = max(0, ceil(t - 1e-6)); return `${floor(t / 60)}:${String(t % 60).padStart(2, '0')}`; }, stamp = (t, n = 1) => `${floor(t / 60)}:${(n ? (floor(t * 10) / 10 % 60).toFixed(1) : String(floor(t % 60))).padStart(n ? 4 : 2, '0')}`, C = V(), D = V(), E = V(), P = V();

export class Modes {
  constructor(skater, { bots = 3, place } = {}) { this.you = { you: true, name: 'You', s: skater }; this.count = bots; this.place = place || (at => skater.reset(at)); this.game = 'free'; this.phase = 'off'; this.riders = [this.you]; this.shots = []; this.out = []; this.point = null; this.goal = ''; this.clock = ''; this.t = 0; this.records = {}; this.moving = 0; this.builders = { hill: new Builder('hill'), park: new Builder('park') }; this.where = 'hill'; this.moon = this.fast = false; this.balls = new Balls(); }
  get builder() { return this.builders[this.where]; }
  get where() { return this.at; } set where(w) { if (this.at) this.builder.show(false); this.at = w; }
  get on() { return this.game !== 'free'; }
  get snowy() { return this.game === 'snow' || this.game === 'sandbox' && this.where === 'hill'; }
  // how heavy and how quick everything is right now
  feel() { this.you.s.sea = this.game === 'surf' ? ride : null; Object.assign(TUNE, this.game === 'surf' ? WATER : this.snowy ? SNOW : WHEELS); WALK.gravity = FEET; if (this.game !== 'sandbox') return; if (this.fast) Object.assign(TUNE, FAST, { drag: TUNE.drag * 0.6, wind: TUNE.wind * 0.5 }); if (this.moon) { TUNE.gravity = MOON; WALK.gravity = MOON * 1.1; } }
  say(big, small, tone, quiet) { this.out.push({ type: 'say', big, small, tone, quiet }); }
  noise(name, power = 0.7) { this.out.push({ type: 'noise', name, power }); }
  start(game) {
    this.game = GAMES[game] ? game : 'free'; this.shots.length = 0; this.point = null; this.goal = this.clock = ''; this.builder.show(false); this.balls.clear(); this.lock = null; if (this.game !== 'blast') { this.you.weapon = null; this.you.draw = 0; } if (!this.on) { this.phase = 'off'; this.riders = [this.you]; this.feel(); return; } const snow = this.snowy, alone = game === 'obby' || game === 'sandbox' || game === 'surf'; if (game === 'surf') WAVE.x = START_X; this.feel(); if ((!alone || game === 'sandbox') && !snow) grid(); this.waves = 0; this.tubeBest = 0; this.flow = 0; this.across = 0; this.floats = []; this.picked = 0; if (game === 'sandbox') this.builder.show(true); Object.assign(this, { cp: 0, falls: 0, hurtT: 0 });
    if (!alone) this.bots ||= NAMES.map(n => { const b = new Bot(n); return { name: n, bot: b, s: b.s }; }); this.riders = alone ? [this.you] : [this.you, ...this.bots.slice(0, this.count)];
    this.riders.forEach((r, i) => { const [x, z, yaw, y = 0] = game === 'surf' ? (k => [START_X + 14, -(k.a0 + 0.55 * k.R), -PI / 2, k.R - Math.sqrt(1 - 0.55 ** 2) * k.R])(slice(14)) : game === 'obby' ? [POINTS[0].x, POINTS[0].z, POINTS[0].yaw, POINTS[0].y] : game === 'sandbox' && !snow ? START.tag[0] : game === 'sandbox' ? [midX(CAMP), CAMP, downAt(CAMP), snowY(midX(CAMP), CAMP)] : snow ? (u => [midX(4) + u, 4, 0, snowY(midX(4) + u, 4)])([-0.7, 0.7, -2.1, 2.1][i]) : START[game][i]; Object.assign(r, { i, time: 0, ko: 0, far: 0, boost: 0, hits: HITS, shield: 0, cool: 0, gate: 0, lap: 0, pts: 0, done: 0, off: 0, thinkT: 0, aimT: 0, aimAt: null, down: false, immune: 0, weapon: game === 'blast' ? r.bot ? KINDS[(i + 2) % 3] : KINDS.includes(r.weapon) ? r.weapon : 'gun' : null, draw: 0, swing: null, guard: 0, leapT: 0, foe: null }); if (r.bot) { r.bot.lane = snow ? [0, 1.6, -1.8, 0.2][i] : null; r.bot.place(x, z, yaw, 0, y); r.bot.show = 0.6; r.bot.waiting = true; r.bot.point = null; } else this.place({ x, y, z, yaw }); });
    this.phase = 'count'; this.fell = false; this.since = 0; this.t = 0; this.beat = 4; this.end = null; this.it = null; this.finished = 0; if (game === 'tag') this.it = this.riders[1 + floor(random() * (this.riders.length - 1))];
    if (game === 'surf') { this.phase = 'go'; this.newWave(); }
    if (game === 'sandbox') { this.phase = 'go'; this.you.s.score = 0; this.goal = GAMES.sandbox.name; this.say('Sandbox', snow ? 'The mountain. Do anything' : 'The park. Do anything'); }      // nothing to win, so nothing to wait for
  }
  stop() { this.start('free'); }
  // put someone who fell or pressed restart back on open ground nearby
  respawn(r = this.you) { if (this.game === 'surf') return this.newWave(); if (this.snowy) { this.fell = false; if (r.bot) return r.bot.back(); const z = this.game === 'sandbox' ? min(CAMP, (r.s.off ? r.s.headW : r.s.pos).z + 45) : min(4, r.s.pos.z), x = midX(z); this.place({ x, y: snowY(x, z) + 0.03, z, yaw: downAt(z), speed: this.phase === 'go' ? 3 : 0 }); return; } if (this.game === 'obby') { const c = POINTS[this.cp]; this.fell = false; this.hurtT = 0; this.place({ x: c.x, y: c.y, z: c.z, yaw: c.yaw }); return; } const p = r.s.pos, i = nearest(p.x, p.z), x = cx(i), z = cz(i); let yaw = r.s.yaw + (r.s.roomYaw || 0); if (this.game === 'race') { const g = GATES[r.gate]; yaw = atan2(-(g.x - x), -(g.z - z)); } r.bot ? r.bot.place(x, z, yaw) : this.place({ x, z, yaw }); }
  rows() { if (this.game === 'surf') return [{ name: 'This wave', val: Math.round(this.you.s.score + (this.you.s.combo?.pts || 0) * min(12, this.you.s.combo?.names.length || 0)).toLocaleString('en'), you: true }, { name: 'Best wave', val: this.records.surf ? this.records.surf.toLocaleString('en') : 'None yet' }, { name: 'Longest barrel', val: this.tubeBest ? `${this.tubeBest.toFixed(1)} s` : 'None yet' }]; if (this.game === 'sandbox') return [{ name: 'Score', val: this.you.s.score.toLocaleString('en'), you: true }, { name: 'Best', val: this.you.s.best.toLocaleString('en') }, { name: 'Built', val: `${this.builder.list.length} of ${MOST}` }, ...(this.riders.some(r => r.ko) ? this.riders.map(r => ({ name: r.you ? 'Your knock-offs' : r.name, val: String(r.ko) })) : [])]; if (this.game === 'snow') return [...this.riders].sort((a, b) => (a.done || 9) - (b.done || 9) || b.far - a.far).map((r, i) => ({ name: r.name, you: !!r.you, val: r.done ? stamp(r.time) : `${max(0, Math.round(FINISH2.s - r.far))} m` })); if (this.game === 'obby') return [{ name: 'Checkpoint', val: `${this.cp} of ${POINTS.length - 1}`, you: true }, { name: 'Falls', val: String(this.falls) }, { name: 'Best', val: this.records.obby ? stamp(this.records.obby) : 'None yet' }]; const list = [...this.riders]; if (this.game === 'tag') list.sort((a, b) => a.time - b.time); else if (this.game === 'blast') list.sort((a, b) => b.ko - a.ko || b.hits - a.hits); else list.sort((a, b) => this.points(b) - this.points(a)); return list.map(r => ({ name: r.name, you: !!r.you, hot: r === this.it, val: this.game === 'tag' ? `${r.time.toFixed(0)} s` : this.game === 'blast' ? `${r.ko}` : this.points(r).toLocaleString('en') })); }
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
  // ------------------------------------------------------------ surfing
  // a fresh wave: you are already up and dropping in
  newWave() { const k = slice(14), u = 0.62; WAVE.x = START_X; this.waves++; Object.assign(this, { t: 0, fell: false, lost: 0, tube: 0, tubeOut: 0, sectionT: 9 + random() * 5, barrelT: 0, pace: 6.5, snapT: 0, topT: 9, wave: 'open' }); this.place({ x: START_X + 14, y: k.R - Math.sqrt(1 - u * u) * k.R + 0.1, z: -(k.a0 + u * k.R), yaw: -PI / 2 + 0.12, speed: 7 }); const s = this.you.s; s.score = 0; s.combo.names.length = 0; s.combo.pts = 0; s.combo.open = false; this.say(this.waves > 1 ? `Wave ${this.waves}` : 'Drop in', this.waves > 1 ? '' : 'Ride the wall. Stay ahead of the foam'); }
  // rubber ducks come in on the sea and climb the wave past you. Grab one, slap one or run it over
  float(d, first) { const x = this.you.s.pos.x; d.x = max(x, WAVE.x) + (first ? 14 + random() * 50 : 26 + random() * 40); d.l = -9 - random() * 26; d.hit = 0; d.turn = random() * 6; d.vel.set(0, 0, 0); return d; }
  drift(dt) {
    const s = this.you.s; this.across = across(s.pos.x - WAVE.x, s.pos.z, s.pos.y); while (this.floats.length < 6) this.floats.push(this.float({ p: new Vector3(), vel: new Vector3(), up: new Vector3() }, true));
    for (const d of this.floats) { const at = d.x - WAVE.x, k = slice(at); if (d.hit) { d.hit += dt; d.vel.y -= 9 * dt; d.p.addScaledVector(d.vel, dt); d.turn += dt * 9; if (d.hit > 1.6) this.float(d); continue; }
      d.l += FLOW * 0.8 * dt; if (d.l > k.R * k.th || at < -7) { this.float(d); continue; } surface(at, d.l, d.p, d.up); d.p.x = d.x; d.p.addScaledVector(d.up, 0.06); if (this.lost) continue;
      let by = d.p.distanceTo(s.pos) < 0.62 && !s.off ? s.vel : null; for (const h of s.hands) if (!by && h.valid !== false && h.show && d.p.distanceTo(h.show) < 0.34) by = s.vel; if (by) { d.hit = 0.01; d.vel.copy(by).multiplyScalar(1.15); d.vel.y = 3 + random() * 2; d.vel.z += 1.5 + random() * 2; this.picked++; s.trick('Duck', 90); this.noise('duck'); } }
  }
  endWave(big, small) { if (this.lost) return; this.lost = 0.01; const s = this.you.s, c = s.combo; if (this.tube > 0.8 && !s.off && big === 'What a wave') { this.tubeBest = max(this.tubeBest, this.tube); s.trick('Barrel', Math.round(this.tube * 220), `Barrel, ${this.tube.toFixed(1)} seconds`); } if (c.open && !s.off) { s.score += Math.round(c.pts / 10) * 10 * min(c.names.length, 12); c.open = false; c.names.length = 0; c.pts = 0; } const n = Math.round(s.score), old = this.records.surf || 0, best = n > old; if (best) { this.records.surf = n; this.out.push({ type: 'record' }); } this.say(big, best && n ? `${n.toLocaleString('en')} points. Best wave yet` : `${n.toLocaleString('en')} points${small ? '. ' + small : ''}`, best && n ? '#f5b02e' : null); this.noise(best && n ? 'win' : 'gate'); }
  surf(dt) {
    const s = this.you.s; this.flow += dt; this.drift(dt); if (!s.supported && !s.off && !s.plant) { s.sure = true; fly(s, dt); } const p = s.off ? s.headW : s.pos, at = p.x - WAVE.x, k = slice(at), a = -p.z; this.clock = time(RIDE - this.t); this.point = null; if (this.lost) { this.lost += dt; WAVE.x += this.pace * dt; this.goal = 'Next wave coming'; if (this.lost > 2.6) this.newWave(); return; }
    // the wave keeps you company: mostly open wall ahead of the foam, and now and then it throws over you
    this.sectionT -= dt; if (this.wave === 'open' && this.sectionT < 0 && this.t < RIDE - 12) { this.wave = 'barrel'; this.barrelT = 5 + random() * 2; this.say('Barrel coming', 'Hold your line, low and tight', '#f5b02e'); this.noise('gate', 0.5); } else if (this.wave === 'barrel' && (this.barrelT -= at < 1.5 ? dt : dt * 0.3) < 0) { this.wave = 'open'; this.sectionT = 10 + random() * 7; }
    const want = this.wave === 'barrel' ? -4.2 : 11 - min(4, this.t * 0.05), run = s.off ? 6 : s.vel.x, aim = clamp(run + (at - want) * (this.wave === 'barrel' ? 0.75 : at < 5 ? 0.9 : 0.5), 2.2, 11.5); this.pace += (aim - this.pace) * (1 - Math.exp(-dt * 2.2)); WAVE.x += this.pace * dt;
    // inside it
    const inside = !s.off && tubed(s.headW); if (inside) { this.tube += dt; this.tubeOut = 0; if (this.tube > 0.5 && this.tube - dt <= 0.5) { this.say('Barrel', 'You\u2019re inside', '#4fb8b8'); this.noise('tube'); } } else if (this.tube > 0 && (this.tubeOut += dt) > 0.45) { const n = this.tube; this.tube = 0; if (n > 0.8 && !s.off) { this.tubeBest = max(this.tubeBest, n); s.trick('Barrel', Math.round(n * 220), `Barrel, ${n.toFixed(1)} seconds`); this.noise('win', 0.6); } }
    // a hand trailed in the wall of water throws spray
    this.dripT = (this.dripT || 0) - dt; if (!s.off && this.dripT < 0) for (const h of s.hands) if (h.valid !== false && h.show && !h.on && seaD(h.show.x, h.show.y, h.show.z) < 0.1) { this.dripT = 0.05; this.out.push({ type: 'splash', p: h.show.clone(), v: s.vel, k: 0.25 + min(0.5, s.speed * 0.05) }); }
    // turns off the top
    this.snapT -= dt; if (!s.supported && s.airT > 0.3) this.topT = 9; if (!s.off && s.grounded) { if (p.y > k.H * 0.6 && s.vel.y > 0.4) this.topT = 0; else this.topT += dt; if (this.topT < 1.8 && s.vel.y < -0.8 && this.snapT <= 0) { this.snapT = 1.2; this.topT = 9; s.trick('Off the lip', 130); this.out.push({ type: 'splash', p: p.clone(), k: 1 }); } }
    this.goal = inside ? `In the barrel, ${this.tube.toFixed(1)}` : this.wave === 'barrel' && at < 8 ? 'Hold your line' : at < 5 ? 'Foam right behind you' : 'Ride the wall';
    if (s.off || s.tumble) return this.endWave('Wipeout'); if (at < -9.5) { s.crash('shot', 5, D.set(1, 0, 0).clone()); return this.endWave('Caught by the foam'); } if (a > 2.6 && s.supported || a > 9) return this.endWave('Over the back', 'Stay on the face'); if (a < k.a0 - 26 || at > 120) return this.endWave('You lost the wave'); if (this.t > RIDE) this.endWave('What a wave');
  }
  // ------------------------------------------------------------ the sandbox: anything goes
  // one more rider to play with. They come in the order the pictures of them are kept
  join() {
    this.bots ||= NAMES.map(n => { const b = new Bot(n); return { name: n, bot: b, s: b.s }; }); const i = this.riders.length, r = this.bots[i - 1]; if (!r || i > this.count) return null; const s = this.you.s, p = s.off ? s.headW : s.pos, snow = this.snowy;
    Object.assign(r, { i, time: 0, ko: 0, far: 0, boost: 0, hits: HITS, shield: 2, cool: 0, down: false, thinkT: 0, aimT: 1, aimAt: null, weapon: null, draw: 0, swing: null, guard: 0, leapT: 0, foe: null, padT: 0, done: 0 }); const b = r.bot; b.waiting = false; b.point = null; b.show = 1; b.pace = 5; b.lane = snow ? [0, 1.8, -2, 0.4][i] : null; b.d.blade = null;
    if (snow) { const z = min(-4, p.z - 5 - i * 1.5), x = midX(z) + b.lane; b.place(x, z, downAt(z), min(6, s.speed), snowY(x, z) + 0.03); } else { const a = s.yaw + (s.roomYaw || 0) + (i - 2) * 0.5, k = nearest(p.x - Math.sin(a) * 6, p.z - Math.cos(a) * 6); b.place(cx(k), cz(k), a + PI); b.goal = { x: p.x, z: p.z }; }
    this.riders.push(r); this.out.push({ type: 'fx', e: { type: 'blink' }, r }); return r;
  }
  leave() { const n = this.riders.length - 1; this.riders = [this.you]; return n; }
  // what the others do when nothing is going on: stay near you and show off
  hang(r, dt) {
    const you = this.you.s, p = you.off ? you.headW : you.pos, b = r.bot, s = r.s; if (r.weapon) { if (b.lane == null) return; } else { b.show = 1; b.point = null; }
    if (b.lane != null) { const gap = p.z - s.pos.z; if (abs(gap) > 70 && !s.off) { const z = max(-(FINISH2.s + 20), min(CAMP, p.z + (gap > 0 ? 9 : -13) + r.i)), x = midX(z) + b.lane; b.place(x, z, downAt(z), you.speed, snowY(x, z) + 0.03); this.out.push({ type: 'fx', e: { type: 'blink' }, r }); return; } if (s.off) return; const want = max(0, you.speed + clamp(6 - gap * 0.5, -9, 6)); b.waiting = want < 0.5; if (s.speed > want) { s.vel.multiplyScalar(1 - min(0.9, dt * 1.6)); if (b.waiting && s.grounded && s.speed < 1.5) s.vel.multiplyScalar(0); } else if (s.supported && s.speed > 3) s.vel.addScaledVector(D.copy(s.vel).normalize(), dt * 2); return; }
    r.thinkT -= dt; b.pace = 4.6 + min(2, s.pos.distanceTo(p) * 0.1); if (r.thinkT <= 0 || hypot(s.pos.x - b.goal.x, s.pos.z - b.goal.z) < 1.5) { r.thinkT = 4 + random() * 3; const a = random() * 6.28, d = 4 + random() * 7, k = nearest(p.x + Math.cos(a) * d, p.z + Math.sin(a) * d); b.goal = k < 0 ? { x: 30, z: 18 } : { x: cx(k), z: cz(k) }; }
  }
  // speed pads and trampolines
  pads(r) {
    const s = r.s; r.padT = (r.padT || 0) - this.dt; if (r.padT > 0 || s.tumble) return; const p = s.off ? s.headW : s.pos, low = p.y - (s.off ? 0.82 : 0.12); for (const k of this.builder.list) { if (!PIECES[k.kind].pad) continue; const dx = p.x - k.x, dz = p.z - k.z, f = -dx * Math.sin(k.yaw) - dz * Math.cos(k.yaw), u = dx * Math.cos(k.yaw) - dz * Math.sin(k.yaw), up = low - this.builder.site.Y(p.x, p.z); if (up > 0.28 || up < -0.5) continue;
      if (k.kind === 'tramp') { if (hypot(f - k.len / 2, u) > 1.3) continue; const v = s.off ? s.foot.v : s.vel, go = this.moon ? 6 : 8.6; r.padT = 0.35; if (s.off) { v.y = go; s.foot.grounded = false; } else { D.set(0, go - v.y, 0); s.knock(D); s.sure = true; } if (r.you) { this.noise('bounce', 1); this.out.push({ type: 'spring', p: k }); } }
      else if (!s.off && f > -0.1 && f < k.len + 0.1 && abs(u) < k.w / 2) { r.padT = 0.8; D.copy(s.speed > 0.4 ? s.vel : s.dir).normalize(); s.vel.addScaledVector(D, min(6, max(0, TUNE.top + 3 - s.speed))); if (r.you) { this.noise('gate'); this.out.push({ type: 'zoom', p: k }); } } }
  }
  // no clock and nothing to win. At the bottom of the mountain you are taken back up
  sandbox(dt) {
    const r = this.you, s = r.s, z = (s.off ? s.headW : s.pos).z, snow = this.snowy; this.clock = ''; this.goal = this.moon ? 'Moon gravity' : this.fast ? 'Super speed' : GAMES.sandbox.name; if (r.weapon) this.goal = r.down ? 'Knocked off' : `${r.hits} ${r.hits === 1 ? 'hit' : 'hits'} left`; this.fight(dt); for (const q of this.riders) { this.pads(q); if (q.bot) this.hang(q, dt); }
    this.balls.step(dt, this.riders, off, (what, b, power, q) => { const near = 1 - b.p.distanceTo(s.pos) / 22; if (what === 'knock') this.strike(q, b.by, b.r > 0.5 ? 2 : 1, C.copy(b.v).normalize(), 2.6 + b.r * 2, b.p); else if (near > 0) this.noise('bounce', power * near); }); if (!snow) return; if (z < -(FINISH2.s + 26)) { this.fell = false; this.place({ x: midX(CAMP), y: snowY(midX(CAMP), CAMP), z: CAMP, yaw: downAt(CAMP) }); this.say('Back to the top', ''); this.noise('gate'); return; } for (const q of this.riders) { this.boosts(q); this.astray(q); }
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

  // ------------------------------------------------------------ the battle: pistols, bows and swords
  get armed() { return (this.game === 'blast' || this.game === 'sandbox') && this.phase === 'go'; }
  gear(r, kind) { if (kind && !ARMS[kind]) return; if (!kind) { r.weapon = null; r.draw = 0; r.swing = null; return; } r.weapon = kind; r.draw = 0; r.swing = null; r.cool = max(r.cool || 0, 0.15); }
  blast(dt) {
    const { riders, you } = this; this.clock = time(180 - this.t); this.goal = you.down ? 'Knocked off' : you.shield > 0 ? 'Shield up' : `${you.hits} ${you.hits === 1 ? 'hit' : 'hits'} left`; this.fight(dt);
    this.point = null; if (this.t >= 180 || riders.some(r => r.ko >= FIRST_TO)) { const best = riders.reduce((a, b) => b.ko > a.ko ? b : a); this.finish(best, best.you ? `${best.ko} knock-offs` : `You got ${you.ko}`); }
  }
  // everything armed riders do, wherever they are
  fight(dt) {
    for (const r of this.riders) {
      r.cool -= dt; r.leapT = max(0, (r.leapT || 0) - dt); r.guard = max(0, (r.guard || 0) - dt); r.shield = max(0, r.shield - dt); if (r.down) { r.down += dt; if (!r.s.off || r.down > 7) { r.down = false; r.hits = HITS; r.shield = 2.5; if (r.bot && r.weapon) this.gear(r, KINDS[(KINDS.indexOf(r.weapon) + 1) % 3]); } }
      if (r.hits < HITS && !r.down) { r.heal = (r.heal || 0) + dt; if (r.heal > 7) { r.heal = 0; r.hits++; } }
      if (r.swing != null) { r.swing += dt; if (r.swing > 0.09 && r.swing < 0.24) this.cut(r); if (r.swing > 0.36) r.swing = null; }
      if (r.bot && r.weapon) this.duel(r, dt);
    }
  }
  // one of the others, picking somebody and going for them
  duel(r, dt) {
    const b = r.bot, p = r.s.pos, kind = r.weapon; r.thinkT -= dt; r.aimT -= dt;
    if (r.thinkT <= 0 || !r.foe || r.foe.down) { r.thinkT = 2.5 + random() * 2; let far = 1e9; r.foe = null; for (const q of this.riders) if (q !== r && !q.down && q.weapon) { const d = q.s.pos.distanceTo(p) * (0.7 + random() * 0.7); if (d < far) { far = d; r.foe = q; } } const f = r.foe?.s.pos || p, a = random() * 6.28, R = kind === 'bow' ? 8 + random() * 5 : 5 + random() * 5; if (b.lane == null) b.goal = { x: f.x + Math.cos(a) * R, z: f.z + Math.sin(a) * R }; }
    b.pace = 4.8; b.show = 0.5; const f = r.foe; b.point = null; if (!f || r.s.off || f.down) { r.draw = 0; return; } mid(f, C); this.muzzle(r, P); const d = C.distanceTo(P); (r.aimAt ||= V()).subVectors(C, P).normalize(); b.point = r.aimAt; b.d.blade = kind === 'sword' ? r : null; b.d.fist = true;
    if (kind === 'sword') { if (b.lane == null) { b.goal = { x: f.s.pos.x + f.s.vel.x * 0.3, z: f.s.pos.z + f.s.vel.z * 0.3 }; b.pace = 6.4; } if (d < 2 && r.aimT <= 0 && this.swing(r, r.aimAt)) r.aimT = 1.2 + random(); return; }
    if (d > 26 || !this.sees(P, C)) { r.aimT = max(r.aimT, 0.35); r.draw = max(0, r.draw - dt * 2); return; }
    if (kind === 'bow') { r.draw = min(1, r.draw + dt / 0.95); if (r.draw < 1) return; } if (r.aimT > 0) return;
    r.aimT = 1.2 + random() * 1.4; const e = (f.you ? 0.07 : 0.05) + d * 0.0014, pw = r.draw || 1; this.lead(r, f, P, D, pw); D.x += bell() * e; D.y += bell() * e * 0.6; D.z += bell() * e; this.fire(r, P, D.normalize(), pw);
  }
  muzzle(r, out) { const h = r.s.hands[1]; return out.copy(r.s.headW).addScaledVector(UP, -0.2).lerp(h.show, h.on ? 0.15 : 0.8); }
  sees(a, b) { E.subVectors(b, a); const L = E.length(); E.divideScalar(L); let t = 0.3; for (let i = 0; i < 40 && t < L - 0.4; i++) { const d = sdf(a.x + E.x * t, a.y + E.y * t, a.z + E.z * t); if (d < 0.04) return false; t += max(d, 0.12); } return true; }
  // help with aiming: whoever is nearest to where you point, if that is near enough
  pick(r, from, dir, cone) {
    let best = null, least = cone; for (const q of this.riders) if (q !== r && !q.down) { mid(q, T1); T2.subVectors(T1, from); const d = T2.length(); if (d < 0.4 || d > 48) continue; const a = Math.acos(clamp(T2.dot(dir) / d, -1, 1)) - Math.atan(0.42 / d); if (a < least && this.sees(from, T1)) { least = a; best = q; } } return best;
  }
  // which way to shoot so that it gets there: ahead of a moving rider, and high enough for an arrow
  lead(r, q, from, out, draw = 1) { const v = paceOf(r.weapon, draw); mid(q, T1); let t = T1.distanceTo(from) / v; for (let i = 0; i < 2; i++) { T2.copy(T1).addScaledVector(q.s.vel, t); t = T2.distanceTo(from) / v; } T2.y += 0.5 * ARMS[r.weapon].fall * t * t; return out.subVectors(T2, from).normalize(); }
  loft(r, from, to, out, draw = 1) { const t = from.distanceTo(to) / paceOf(r.weapon, draw); return out.subVectors(to, from).setY(to.y - from.y + 0.5 * ARMS[r.weapon].fall * t * t).normalize(); }
  fire(r, from, dir, draw = 1) {
    const kind = r.weapon; if (!this.armed || !ARMS[kind]?.speed || r.cool > 0 || r.down) return false; r.cool = ARMS[kind].cool; r.shield = 0; r.draw = 0; this.shots.push({ p: from.clone(), v: dir.clone().multiplyScalar(paceOf(kind, draw)), r, t: 0, kind, hurt: kind === 'bow' && draw > 0.75 ? 2 : 1 }); if (this.shots.length > 40) this.shots.shift();
    const near = 1 - from.distanceTo(this.you.s.pos) / 26; if (near > 0) this.noise(kind, r.you ? 0.8 : near * 0.45); if (kind === 'gun') this.out.push({ type: 'flash', p: from.clone(), d: dir.clone(), r }); return true;
  }
  fly(dt) {
    for (const k of this.shots) { k.t += dt; const a = ARMS[k.kind]; k.v.y -= a.fall * dt; const L = k.v.length() * dt, n = ceil(L / 0.2);
      for (let i = 0; i < n && !k.dead; i++) { k.p.addScaledVector(k.v, dt / n); if (this.balls.list.length && this.balls.hit(k.p, k.v, k.kind === 'bow' ? 0.3 : 0.2, k.r)) { k.dead = true; this.noise('bounce', 0.8); break; } if (sdf(k.p.x, k.p.y, k.p.z) < 0.04) { k.dead = true; const near = 1 - k.p.distanceTo(this.you.s.pos) / 20; if (near > 0) this.noise('thud', near * 0.5); this.out.push({ type: 'stuck', p: k.p.clone(), v: k.v.clone(), kind: k.kind, r: k.r }); break; }
        for (const r of this.riders) { if (r === k.r) continue; const d = off(r, k.p); if (r.guard > 0 && d < 0.95) { k.r = r; k.t = 0; const back = this.pick(r, k.p, D.copy(k.v).negate().normalize(), 0.9); if (back) D.subVectors(mid(back, C), k.p).normalize(); k.v.copy(D).multiplyScalar(a.speed); this.noise('clang'); this.out.push({ type: 'clang', p: k.p.clone() }); break; }      // a swung sword knocks shots back
          if (d < 0.4) { k.dead = true; this.strike(r, k.r, k.hurt, C.copy(k.v).normalize(), a.push * (0.7 + 0.3 * k.hurt), k.p); break; } } } if (k.t > a.life || k.p.y < -40) k.dead = true; }
    this.shots = this.shots.filter(k => !k.dead);
  }
  // ---- swords
  swing(r, dir) { if (!this.armed || r.weapon !== 'sword' || r.cool > 0 || r.down) return false; r.cool = ARMS.sword.cool; r.shield = 0; r.swing = 0; r.guard = 0.26; r.way = -(r.way || -1); r.cutHit = []; (r.cutAt ||= V()).copy(dir); const near = 1 - r.s.pos.distanceTo(this.you.s.pos) / 16; if (near > 0) this.noise('swing', r.you ? 0.7 : near * 0.4); return true; }
  cut(r) { const a = ARMS.sword; T3.copy(r.s.headW).addScaledVector(UP, -0.25); for (const b of this.balls.list) { C.subVectors(b.p, T3); const d = C.length(); if (d < a.reach + b.r && C.dot(r.cutAt) > d * 0.3 && !(b.by === r && b.age < 0.3)) { b.v.copy(r.cutAt).multiplyScalar(11 * min(1, 0.5 / b.r)).setY(3); b.by = r; b.age = 0; this.noise('bounce', 1); } } for (const q of this.riders) { if (q === r || q.down || r.cutHit.includes(q)) continue; mid(q, C).sub(T3); const d = C.length(); if (d > a.reach || (d > 0.7 && C.dot(r.cutAt) / d < 0.45)) continue; r.cutHit.push(q); this.strike(q, r, a.hurt, C.setY(0).normalize(), a.push); } }
  // jump at somebody: how a sword catches a rider who is rolling away
  leap(r, dir) { if (!this.armed || r.leapT > 0 || r.down || r.s.off || !r.s.supported) return false; const q = this.pick(r, r.s.headW, dir, ARMS.sword.cone); r.leapT = 1.1; if (q) { mid(q, C).sub(r.s.pos).setY(0); C.addScaledVector(q.s.vel, 0.3); } else C.copy(dir).setY(0).normalize().multiplyScalar(3); const d = C.length(); if (d < 0.1) return false; C.multiplyScalar(clamp(d * 2.2, 3, 7.5) / d); D.copy(r.s.vel).setY(0); C.sub(D.multiplyScalar(0.8)); if (C.length() > 9) C.setLength(9); C.y = 2.1; r.s.knock(C); r.s.sure = true; if (r.you) this.noise('swing', 0.9); return true; }
  // a real blade in a real hand: did it pass through anybody?
  slice(r, a, b, dir) { for (const o of this.balls.list) for (let i = 0; i <= 5; i++) if (o.held == null && !(o.by === r && o.age < 0.25) && T4.lerpVectors(a, b, i / 5).distanceTo(o.p) < o.r + 0.08) { o.v.addScaledVector(dir, 12 * min(1, 0.45 / o.r)).y += 2.5; o.by = r; o.age = 0; this.noise('bounce', 1); return o; } for (const q of this.riders) { if (q === r || q.down || (q.sliced || 0) > this.moving) continue; for (let i = 0; i <= 6; i++) { T4.lerpVectors(a, b, i / 6); if (off(q, T4) < 0.46) { q.sliced = this.moving + 0.45; this.strike(q, r, ARMS.sword.hurt, dir, ARMS.sword.push, T4); return q; } } } return null; }
  // somebody is hit, whatever by
  strike(q, r, hurt, dir, push, at) {
    if (q.down) return; if (this.game === 'sandbox' && r.you && r.weapon && q.bot && !q.weapon) { this.gear(q, KINDS[floor(random() * 3)]); this.say(`${q.name} fights back`, '', null, true); }      // leave them alone and they leave you alone
    D.copy(dir).multiplyScalar(push); D.y = max(D.y, 0) + push * 0.32; const N = dir.clone().setY(0); if (N.lengthSq() < 1e-4) N.copy(UP); else N.normalize(); q.s.knock(D); if (q.shield > 0) { this.noise('clang', 0.5); return; }
    q.hits -= hurt; q.heal = 0; this.out.push({ type: 'hit', r: q, by: r, p: (at || mid(q, C)).clone() }); if (q.you) this.noise('hurt'); else if (r.you) this.noise('hit');
    if (q.hits <= 0) { q.down = 0.01; r.ko++; q.s.crash('shot', 6, N); if (r.you) this.say('Knocked off', `${q.name}. That\u2019s ${r.ko}`, '#f5b02e'); else if (q.you) this.say('Knocked off', `${r.name} got you`, '#f0553a'); }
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
const C2 = V(), T1 = V(), T2 = V(), T3 = V(), T4 = V();
// how far a point is from a rider, taken as an upright shape from board to head
const off = (r, p) => { const a = r.s.off ? T1.copy(r.s.headW).addScaledVector(UP, -0.7) : T1.copy(r.s.pos), b = r.s.headW; T2.subVectors(b, a); const t = clamp(T3.subVectors(p, a).dot(T2) / max(T2.lengthSq(), 1e-6), 0, 1); return T3.copy(a).addScaledVector(T2, t).distanceTo(p); };

// Rides the whole obstacle course with the real rules and the real rider, stage by stage and in one go.
import { Skater } from '../game/skater.js'; import { Driver } from '../game/driver.js'; import { Modes } from '../game/modes.js'; import { POINTS, FINISH, courseD, BLOCKS, DISCS, BAR, BALLS, ballAt, barAt } from '../game/course.js'; import { sdf } from '../game/park.js'; import { Vector3 } from '../vendor/three.module.min.js';
let bad = 0; const ok = (n, c, i = '') => { if (!c) bad++; console.log(`${c ? 'pass' : 'FAIL'}  ${n}  ${i}`); }, { atan2, sin, cos, hypot, abs, max, min, PI } = Math, wrap = a => atan2(sin(a), cos(a)), clamp = (v, a, b) => max(a, min(b, v)), HZ = 60, TRACE = process.env.TRACE;
// where a sensible person steers: [x, z, what]. jump: hop when you get there. wait: hold until the way is clear
const WAY = [[20, -57], [20, -66], [20, -74], [20, -77.2, 'jump'], [20, -84, 'jump'], [20, -91.2, 'jump'], [20, -97.4, 'slow'], [23.6, -98.1, 'slow'], [29.6, -101, 'slow'], [36.8, -95.8, 'slow'], [43.6, -98.8, 'slow'], [48.6, -99, 'bar'], [56, -99.4, 'slow'], [56, -104.4], [56, -108.8, 'climb'],
  [54, -116, 'slow'], [50.6, -116, 'ball0'], [45.4, -116, 'ball1'], [40.2, -116, 'ball2'], [34, -116], [28, -116, 'slow'], [22, -116, 'slow'], [16.4, -116, 'slow'], [13.7, -115.2, 'slow'], [13.7, -111.1, 'slow'], [14.2, -108, 'slow'], [13.5, -104.9, 'slow'], [14.1, -101.8, 'slow'], [13.65, -98.7, 'slow'], [13.7, -94], [13.7, -84, 'fast'], [13.7, -73, 'fast'], [13.7, -62, 'fast']];
function ride(from = 0, secs = 90, keys = true) {
  const s = new Skater(); s.autoTurn = keys; const d = new Driver(s), log = [], B = new Vector3(); const m = new Modes(s, { place: at => { s.reset(at); d.clear(); k = first(m.cp); hopped = -1; } }); let k = 0, turnV = 0, hopped = -1, out = [], top = 0, inside = 0;
  const first = cp => [0, 3, 7, 11, 14, 16, 20, 24, 30][cp]; m.start('obby'); if (from) { m.cp = from; m.respawn(); } let t = 0;
  for (; t < secs; t += 1 / HZ) {
    if (m.phase === 'go') {
      const [x, z, what] = WAY[k], p = s.off ? s.headW : s.pos, far = hypot(x - p.x, z - p.z), [px, pz] = k ? WAY[k - 1] : [20, -50], L = hypot(x - px, z - pz), ahead = min(L + 1.5, max(0, ((p.x - px) * (x - px) + (p.z - pz) * (z - pz)) / L) + 2.2), dx = px + (x - px) * ahead / L - p.x, dz = pz + (z - pz) * ahead / L - p.z;      // look a little way ahead along the line, not at your own wheels
      d.move = [0, 0]; d.drive = d.brake = false; d.steer = 0;
      if (s.off) { if (m.cp === 4 && !s.tumble) { s.yaw = 0; d.move = [0, 1]; if (k < 15) k = 15; } } else {
        const v = s.speed, back = v > 0.5 && s.vel.dot(s.dir) < 0, now = v > 0.6 ? atan2(-s.vel.x, -s.vel.z) : s.yaw, turn = wrap(atan2(-dx, -dz) - now), want = what === 'slow' ? 2.6 : what === 'fast' ? 8 : what === 'climb' ? 2.2 : 4.4;
        if (keys) d.steer = s.supported ? clamp(-turn * 2.4, -1, 1) : 0; else d.lookTo = [-0.3, wrap(atan2(-dx, -dz) - s.yaw)];      // in the headset you go where you look
        let hold = false;
        if (/ball/.test(what || '') && far < 1.6) { const b = BALLS[+what[4]]; hold = false; for (let q = 0.1; q < 1.1; q += 0.1) { ballAt(b, m.moving + q, B); if (abs(B.z + 116) < 1.35 && q > 0.25) hold = true; } } if (what === 'bar' && far < 1.2) hold = false;
        d.brake = hold || v > want + 1 || back || abs(turn) > 0.8 && v > 1.6; d.drive = !hold && !back && v < want && abs(turn) < 0.7;
        if (what === 'jump' && far < 0.75 && hopped !== k && s.grounded) { s.pop(4.1); hopped = k; }
        if (Math.hypot(s.pos.x - BAR.x, s.pos.z - BAR.z) < 6 && s.grounded) { const r = hypot(s.pos.x - BAR.x, s.pos.z - BAR.z), a = atan2(s.pos.z - BAR.z, s.pos.x - BAR.x); let off = a - barAt(m.moving); off = atan2(sin(2 * off), cos(2 * off)) / 2; if (off > 0 && off * r < 0.75 + r * BAR.w * 0.12 && r > 0.6) s.pop(4.1); }
        if (what === 'climb' && far < 1.4 && s.speed < 2.6) { d.one.board = true; }
        if (what !== 'jump' && what !== 'climb' && far < (what === 'slow' ? 0.8 : 1) || what === 'jump' && hopped === k && s.airT > 0.05) { if (k < WAY.length - 1 && !(hold)) k++; }
      }
    }
    s.update(1 / HZ, d.update(1 / HZ)); m.update(1 / HZ); s.events.length = 0; top = max(top, s.headW.y); if (!s.off && s.supported && !s.grind && courseD(s.pos.x, s.pos.y, s.pos.z) < -0.06) inside++;
    if (TRACE && Math.round(t * HZ) % 20 === 0) console.log(t.toFixed(1), m.phase, 'cp', m.cp, 'k', k, WAY[k].join(), '|', s.pos.toArray().map(q => q.toFixed(1)).join(), 'v', s.speed.toFixed(1), s.off ? `off head ${s.headW.toArray().map(q => q.toFixed(1))}` : s.grounded ? 'ground' : 'air');
    for (const o of m.out.splice(0)) if (o.type === 'say') { out.push(`${m.t.toFixed(0)}:${o.big}`); if (TRACE) console.log('   ---', o.big, '/', o.small); } if (m.phase === 'over') break;
  }
  return { m, s, out, t, top, inside };
}
ok('every checkpoint stands on solid ground with room above', POINTS.every(p => abs(sdf(p.x, p.y, p.z)) < 0.03 && sdf(p.x, p.y + 1, p.z) > 0.6), POINTS.map((p, i) => abs(sdf(p.x, p.y, p.z)) < 0.03 ? '' : i).join(''));
ok('the shapes do not fold into each other at the joins', BLOCKS.every(b => b.L > 0.1), `${BLOCKS.length} slabs, ${DISCS.length} discs`);
{ let r = ride(+(process.env.FROM || 0), process.env.FROM ? 25 : 150); ok('the whole course can be finished', r.m.phase === 'over', `in ${(r.t - 3).toFixed(0)} s with ${r.m.falls} falls, reached checkpoint ${r.m.cp}: ${r.out.join(' ')}`); ok('   the wheels never sink into it', r.inside < 5, `${r.inside} frames`); }
if (!process.env.FROM) for (let i = 0; i < POINTS.length; i++) { const r = ride(i, 40); let n = 0; ok(`from checkpoint ${i}: ${POINTS[i].tip}`, r.m.cp > i || r.m.phase === 'over', `${r.m.falls} falls, got to ${r.m.phase === 'over' ? 'the finish' : r.m.cp} in ${r.t.toFixed(0)} s`); }
{ const s = new Skater(); s.autoTurn = true; const d = new Driver(s), m = new Modes(s, { place: at => s.reset(at) }); m.start('obby'); for (let i = 0; i < 3.2 * HZ; i++) { s.update(1 / HZ, d.update(1 / HZ)); m.update(1 / HZ); } s.pos.x += 5; for (let i = 0; i < 3 * HZ; i++) { s.update(1 / HZ, d.update(1 / HZ)); m.update(1 / HZ); } ok('fall off and you are back at the checkpoint', m.falls === 1 && abs(s.pos.x - 20) < 1 && s.pos.y > 8.9, `falls ${m.falls}, at ${s.pos.toArray().map(v => v.toFixed(1))}`); }
{ const { Quaternion } = await import('../vendor/three.module.min.js'), s = new Skater(), inp = { head: { p: new Vector3(0, 1.6, 0), q: new Quaternion() }, hands: [-0.2, 0.2].map(x => ({ p: new Vector3(x, 1, -0.3), q: new Quaternion(), valid: true })), wish: { aim: [0, 0] } }; s.calibrate(inp.head.p); const m = new Modes(s, { place: at => s.reset(at) }); m.start('obby'); m.cp = 4; m.respawn(); let t = 0; for (; t < 9 && !(s.off && !s.tumble); t += 1 / HZ) { if (m.phase === 'go') s.cruise(0.7, 1 / HZ); s.update(1 / HZ, inp); m.update(1 / HZ); } for (let i = 0; i < 90; i++) { s.update(1 / HZ, inp); m.update(1 / HZ); } ok('headset: ride into the climbing wall and you are off, ready to climb', s.off && !m.falls && s.headW.y > 7.6 && s.headW.y < 9 && s.headW.z < -108.5 && /climb/i.test(m.goal), `${s.headW.toArray().map(v => v.toFixed(1))} ${m.goal}`); }
console.log(bad ? `${bad} FAILED` : 'all passed'); process.exit(bad ? 1 : 0);

// Whole matches, played by the real rules at many times real speed: you are one more bot, or you just stand there.
import { Skater } from '../game/skater.js'; import { Bot } from '../game/bot.js'; import { Modes, GATES, FIRST_TO, LAPS } from '../game/modes.js'; import { isFree, clear } from '../game/nav.js'; import { sdf } from '../game/park.js';
let bad = 0; const ok = (n, c, i = '') => { if (!c) bad++; console.log(`${c ? 'pass' : 'FAIL'}  ${n}  ${i}`); }, HZ = 60;
function play(game, secs, me = 'bot', weapon) {
  const b = new Bot('me'), m = new Modes(b.s, { place: at => b.place(at.x, at.z, at.yaw) }), said = [], out = {}; let ms = 0, slow = 0, inside = 0, nan = 0; m.start(game);
  for (let i = 0; i < secs * HZ; i++) {
    if (me === 'bot') { const you = m.you; if (m.phase === 'go') { if (game === 'race') { const g = GATES[you.gate]; b.goal = { x: g.x, z: g.z }; b.pace = 7; b.show = 1; } else { const away = game === 'tag' && !m.it.you; let q = m.riders[1 + Math.floor(m.t / 7) % (m.riders.length - 1)].s.pos; if (game === 'tag' && !away) { const far = r => r.s.pos.distanceTo(b.s.pos) + (r.immune ? 30 : 0) - (r === m.after ? 5 : 0); m.after = m.riders.slice(1).reduce((x, y) => far(y) < far(x) ? y : x); q = m.after.s.pos; } if (away) { if (i % 60 === 0) m.wander(you.bot = null, 0); } else b.goal = { x: q.x, z: q.z }; b.pace = 7; } } b.think(1 / HZ); }
    b.s.update(1 / HZ, b.d.update(1 / HZ)); const ev = b.s.events.splice(0); const t0 = performance.now(); m.update(1 / HZ); const d = performance.now() - t0; ms += d; slow = Math.max(slow, d);
    if (me === 'bot' && game === 'blast' && m.phase === 'go' && i % 25 === 0) { const q = m.riders[1 + Math.floor(m.t / 5) % 3]; const A = b.s.headW.clone(), B = q.s.pos.clone().lerp(q.s.headW, 0.6); if (m.sees(A, B)) { const w = weapon || 'gun'; if (m.you.weapon !== w) m.gear(m.you, w); if (w === 'sword') { m.you.s.pos.distanceTo(q.s.pos) > 2 ? m.leap(m.you, B.sub(A).normalize()) : m.swing(m.you, B.sub(A).normalize()); } else m.fire(m.you, A, m.lead(m.you, q, A, B), 1); } }
    for (const o of m.out.splice(0)) { out[o.type] = (out[o.type] || 0) + 1; if (o.type === 'say') said.push(`${m.t.toFixed(0)}:${o.big}`); }
    for (const r of m.riders) { if (!isFinite(r.s.pos.x + r.s.headW.y)) nan++; if (sdf(r.s.pos.x, r.s.pos.y, r.s.pos.z) < -0.08) inside++; } if (m.phase === 'over' && m.t > 1) break;
  }
  return { m, said, out, ms: ms / secs / HZ, slow, inside, nan };
}
Modes.prototype.wander = (w => function (r) { if (r) w.call(this, r); })(Modes.prototype.wander);
ok('every gate stands on open ground', GATES.every(g => isFree(g.x, g.z)), GATES.filter(g => !isFree(g.x, g.z)).map(g => `${g.x},${g.z}`).join(' '));
let r = play('tag', 130); const T = r.m.riders.map(q => q.time); ok('tag: a full game, passed round, someone wins', r.m.end && r.out.tag > 4 && Math.abs(T.reduce((a, b) => a + b, 0) - 120) < 1, `${r.out.tag} tags, as it ${T.map(t => t.toFixed(0))}, ${r.m.end?.name} wins`); ok('   nobody inside a wall', !r.inside && !r.nan, `${r.inside} ${r.nan}`);
r = play('tag', 130, 'stand'); ok('tag: stand still and you get caught', r.said.some(s => /You.re it/.test(s)) && r.m.you.time > 40, `it for ${r.m.you.time.toFixed(0)} s`);
for (const w of ['gun', 'bow', 'sword']) { r = play('blast', 190, 'bot', w); const K = r.m.riders.map(q => q.ko); ok(`battle with a ${w}: riders get hit and knocked off, someone wins`, r.m.end && Math.max(...K) >= 3 && r.out.hit > 12 && K[0] > 0, `${r.out.hit} hits, ${r.out.stuck || 0} misses, ${r.out.clang || 0} knocked back, knock-offs ${K}, ${r.m.t.toFixed(0)} s`); } ok('   nobody inside a wall', !r.inside && !r.nan, `${r.inside} ${r.nan}`);
r = play('race', 260); const P = r.m.riders.map(q => r.m.points(q)); ok('race: everyone gets round, points count', r.m.end && r.m.riders.filter(q => q.done).length >= 3 && P.every(p => p > 900), `points ${P}, places ${r.m.riders.map(q => q.done)}, won by ${r.m.end?.name}`); ok('   nobody inside a wall', !r.inside && !r.nan, `${r.inside} ${r.nan}`);
r = play('race', 200, 'stand'); ok('race: stand still and it still ends', !!r.m.end, `at ${r.said.at(-1)}`); ok('cheap enough for a headset', r.ms < 0.5, `${r.ms.toFixed(3)} ms a frame for three riders, worst ${r.slow.toFixed(1)}`);
console.log(bad ? `${bad} FAILED` : 'all passed'); process.exit(bad ? 1 : 0);

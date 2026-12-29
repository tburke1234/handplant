// The sea. Waves roll in from deep water, stand up, throw their lip and crash into foam.
// Every wave travels at the same speed, so all sums are done as if you were flying along with them:
// the waves stand still and the sea streams through underneath, out from the beach (towards -z).
// Everything here is solid, and sea.js draws the very same shape.
import { Vector3 } from '../vendor/three.module.min.js';
const { sin, cos, max, min, abs, hypot, atan2, exp, sqrt, PI } = Math, clamp = (v, a, b) => max(a, min(b, v)), soft = t => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); }, mix = (a, b, t) => a + (b - a) * t, V = () => new Vector3(), D = V(), F = V(), S = V(), T = V();
export const WEST = -200, START_X = -3000;      // the sea is far from everything else
export const FLOW = 5, GAP = 48, FRONT = 20;     // how fast waves come in (m/s), how far apart, and how much of the gap in front belongs to a wave
export const TUBE = 1.45, FLOOR = -4.6;          // how wide the lip throws on a middling wave, and how deep the sand is
// a small wave has a little lip that only tips over, a big one throws a wide one. And the bigger the wave, the faster it carries you
export const girth = big => clamp(0.3 + 0.7 * big, 0.6, 1.9), quick = big => clamp(0.55 + 0.45 * big, 0.8, 1.4), throws = big => 0.45 + 0.55 * soft((big - 0.66) / 0.14);
export const SEA = { on: false, t: 0, dive: 0, shore: 260 };      // dive: how far under you have pushed the board
// z: where the crest is. x, m: where it is breaking and which way that runs. c: the same for a wave that shuts down all at once.
// g: how far it has stood up. b: how far it has begun to break. big: its size. spent: how much of the foam has gone
export const WAVES = [];
let ids = 0; export const wave = (z, o = {}) => ({ id: ++ids, z, x: START_X - 900, m: 1, c: 99, g: 0, b: 0, big: 1, spent: 0, pace: 7, rate: 0, seed: (ids * 2.399) % 6.283, good: false, ...o });
export const at = z => { for (const w of WAVES) { const a = w.z - z; if (a > -FRONT && a <= GAP - FRONT) return w; } return null; };
const edge = a => 1 - soft((abs(a) - 12) / 7);
export const bend = (w, x) => 1.2 * sin(x * 0.045 + w.seed) + 0.4 * sin(x * 0.13 + w.seed * 2.1);
const sect = (w, x) => 3 * sin(x * 0.11 + w.seed * 1.7) + 1.6 * sin(x * 0.27 + w.seed);
// small bumps running over everything
export const swell = (x, z) => { const q = z + FLOW * SEA.t, t = SEA.t; return 0.075 * sin(x * 0.21 + q * 0.29 + t * 1.1) + 0.045 * sin(x * -0.52 + q * 0.61 + t * 1.6) + 0.028 * sin(x * 1.05 + q * 0.83 - t * 2.1); };
// how high the back is, from the top (0) to where it ends (1), and how fast it drops
const fall = u => (1 - u) ** 2 * (1 + 0.6 * u), drop = u => (1 - u) * (1.4 + 1.8 * u);
const K = {};
// the shape of one slice. solid: what a board or a body meets, which is softer than what you see where it is all foam
export function slice(w, x, o = K, solid = false) {
  const s = o.s = min(w.m * (x - w.x), w.c + sect(w, x)), far = soft((s - 4) / 62), br = o.broke = soft((-9 - s) / 8) * w.b, b = w.b, g = w.g;
  o.H = mix(mix(0.3, 1.5, g), mix(mix(2.3, 1.5, far), 0.85, br), b) * w.big * (1 + 0.05 * sin(x * 0.09 + w.seed) + 0.03 * sin(x * 0.23 + w.seed * 3)) * (1 - 0.6 * w.spent) * (solid ? 1 - 0.9 * SEA.dive : 1);
  o.th = mix(mix(0.1, 0.55, g), mix(mix(1.43, 0.55, far), solid ? 0.55 : 0.95, br), b); o.R = o.H / (1 - cos(o.th)); o.a0 = -o.R * sin(o.th); const wide = girth(w.big); o.tube = mix(TUBE, 0.42, br) * wide;
  o.lip = 3.3 * throws(w.big) * soft((5 - s) / 7.5) * soft(b * 1.6 - 0.6) * (solid ? 1 - soft(br * 2) : 1); o.fall = soft((1.5 - s) / 4.5) * (o.lip > 3 ? 1 : 0) * soft((o.lip - 3) / 0.25); const et = o.et = min(o.lip, PI - o.th);
  o.thick = 0.38 * wide * soft(o.lip / 1.6) * (1 - 0.6 * br); o.ta = o.tube * (sin(o.th + et) - sin(o.th)); o.ty = o.H + o.tube * (cos(o.th) - cos(o.th + et)) + o.thick; o.bw = min(o.ty / mix(mix(0.05, 0.13, g), 0.2, b), GAP - FRONT - 1); o.rk = 0.6 * o.H * (1 - soft((o.th - 0.8) / 0.4)); return o;
}
// a point on the lip, e radians round from the top of the face
export const lipA = (k, e) => k.tube * (sin(k.th + e) - sin(k.th)), lipY = (k, e) => k.H + k.tube * (cos(k.th) - cos(k.th + e));
export const far = (w, x, z) => { const a = w.z - z; return a + bend(w, x) * edge(a); };      // metres behind the crest (in front of it is less than 0)
const top = (k, a) => { const u = clamp((a - k.ta) / (k.bw - k.ta), 0, 1), back = k.ty * fall(u), da = min(a - k.a0, k.R * 0.999); if (a >= k.bw) return 0; const arc = k.R - sqrt(k.R * k.R - da * da), h = max(k.rk - abs(arc - back), 0) / (k.rk + 1e-6); return min(arc, back) - h * h * k.rk / 4; };
// how far from the water
export function seaD(x, y, z) {
  y += 1.2 * SEA.dive - swell(x, z); const w = at(z); if (!w) return min(y, 1.7); const k = slice(w, x, K, true), a = far(w, x, z), da = a - k.a0; let d = y;
  let back = 9, lean = 1; if (a < k.bw) { const u = clamp((a - k.ta) / (k.bw - k.ta), 0, 1), sl = k.ty * drop(u) / (k.bw - k.ta); lean = sqrt(1 + sl * sl); back = (y - k.ty * fall(u)) / lean; } else back = max(y, 0);
  const crest = hypot(a, y - k.H); if (da > 0 && a < k.bw) { const arc = k.R - hypot(da, y - k.R), high = soft((atan2(da, k.R - y) - 1.8) / 1.2), h = max(k.rk - abs(arc - back), 0) / (k.rk + 1e-6); d = min(y, max(arc + max(0, crest / lean - arc) * (a < 0 ? high : 0), back) + h * h * k.rk / 4); } else if (da <= 0) d = min(y, crest);
  if (k.lip > 0.02 && a < 3 && a > -9) { // the lip, thrown out over you
    const va = a + k.tube * sin(k.th), vy = y - k.H - k.tube * cos(k.th), r = hypot(va, vy); let e = atan2(va, -vy) - k.th; if (e < -0.7) e += 2 * PI;
    if (e > 0 && e < k.et) d = min(d, max(k.tube - r, back)); else if (e > 0 && e < k.lip) { const q = k.thick * (1 - (e - k.et) / (k.lip - k.et + 1e-6)) + 0.1; d = min(d, abs(r - k.tube - q / 2) - q / 2); } else { const u = r * cos(e - k.lip), t = k.thick * (1 - soft((k.lip - k.et) / 0.5)); d = min(d, hypot(r * sin(e - k.lip), u - clamp(u, k.tube, k.tube + t)) - 0.05 * min(1, k.lip)); }
    if (k.fall > 0) { const pa = lipA(k, k.lip), py = lipY(k, k.lip), ua = -0.5 * k.fall, uy = -py * k.fall, t = clamp(((a - pa) * ua + (y - py) * uy) / max(1e-6, ua * ua + uy * uy), 0, 1); d = min(d, hypot(a - pa - ua * t, y - py - uy * t) - 0.05); }
  }
  return min(d, 1.7);
}
// the top of the water at a place, and which way it faces
const lift = (x, z) => { const w = at(z); if (!w) return swell(x, z); const k = slice(w, x, K, true), a = far(w, x, z); return (a > k.a0 ? top(k, a) : 0) + swell(x, z); };
export function level(x, z, n) { const y = lift(x, z); if (n) n.set(y - lift(x + 0.15, z), 0.15, y - lift(x, z + 0.15)).normalize(); return y; }
// a place on the wave by metres of water, counted from the foot of the face: less than 0 is out in front, past the face it goes over the back
export function surface(w, x, l, p, n) {
  const k = slice(w, x), big = k.R * k.th; let a, y, c = 1, q = 0; if (l <= 0) { a = k.a0 + l; y = 0; } else if (l < big) { const e = l / k.R; a = k.R * sin(e) + k.a0; y = k.rk > 0.01 ? top(k, a) : k.R * (1 - cos(e)); c = cos(e); q = sin(e); } else { a = l - big; y = top(k, a); c = 0.97; q = -0.24; }
  let z = w.z - a; z = w.z - (a - bend(w, x) * edge(a)); p.set(x, y + swell(x, z), z); n.set(0, c, q); return p;
}
export const across = (w, x, z, y) => { const k = slice(w, x), a = far(w, x, z), da = a - k.a0; return da <= 0 ? da : a < 0 ? k.R * min(k.th, atan2(da, k.R - (y - swell(x, z)))) : k.R * k.th + a; };
// how the water itself is moving at a place, seen from the waves
export function stream(x, y, z, out) {
  out.set(0, 0, -FLOW); const w = at(z); if (!w) return out; const k = slice(w, x, K, true), a = far(w, x, z), H = min(k.H, 3), c = (a - k.a0 * 0.4) / (3.4 * max(1, girth(w.big))), near = exp(-c * c) * min(1, H / 1.6), deep = exp(min(0, y) * 0.7);
  out.z += FLOW * near * deep * (0.1 + 0.45 * clamp(y / max(H, 0.4), 0, 1)); out.y += -c * near * deep * H * 1.5;
  const foam = k.broke * (1 - 0.8 * w.spent) * soft((y + 1.05) / 0.5) * soft((a - k.a0 + 1.6) / 1.2) * (1 - soft((a - 0.8) / 4)); if (foam > 0) { out.z += (0.2 - out.z) * foam * 0.95; out.y += foam * (a < 0 ? -1.6 : 0.8); } return out;
}
// white water at this spot? 0 to 1
export function froth(x, z) { const w = at(z); if (!w || w.b < 0.4) return 0; const k = slice(w, x, K, true), a = far(w, x, z); return a > k.a0 - 0.9 && a < 2.4 ? k.broke * (1 - w.spent) : 0; }

const flip = s => { s.vel.x *= -1; s.dir.x *= -1; s.ground.x *= -1; };
// what the sea does to a board. s.caught: 0 you float, and the water carries you. 1 the wave has you, and you ride it
export function ride(s, dt) {
  const v = s.vel, n = s.ground, t = s.tide, w = at(s.pos.z); v.add(t); t.set(0, 0, 0); if (n.y < -0.1) return; const turned = w && w.m < 0; if (turned) flip(s);
  F.set(0, 0, -1).addScaledVector(n, n.z); if (F.lengthSq() < 1e-4) F.copy(n).negate(); F.normalize(); D.copy(s.dir).addScaledVector(n, -s.dir.dot(n)).normalize(); let c = s.caught || 0;
  s.outT = w && toSea(s) ? (s.outT || 0) + dt : 0;
  if (w) {
    const k = slice(w, s.pos.x, K, true), a = far(w, s.pos.x, s.pos.z), y = s.pos.y - swell(s.pos.x, s.pos.z), up = clamp(y / k.H, 0, 1.2), on = a > k.a0 - 0.2 && a < 0.4, keen = w.good && w.b > 0.25 && k.s > -6, out = s.dir.z < -0.55 && !(c > 0.6);
    const free = w.shut && a > 0.3; if (on && keen && !out && !free && !SEA.dive && (c > 0 || up * k.H > min(0.42 * k.H, 1.25))) { // the wave picks you up and shoves you along, the way you point
      if (c < 1) { const want = 6, go = v.dot(D); S.copy(D).multiplyScalar(want).sub(v); v.addScaledVector(S, 1 - exp(-dt * (2.2 + 3.5 * up))); c = min(clamp(go / 3, 0, 1), c + dt * 2.6); s.wave = w; }
    } else if (c > 0 && (a < k.a0 - 13 || a > 1.8 || free || SEA.dive || !keen && !on || s.outT > 0.6 && a < k.a0 + 0.5)) c = max(0, c - dt * 2.2);
    if (c > 0.02) hold(s, w, k, a, up, c, dt);
    // you point out to sea: the wave lifts you up, over and down the other side
    if (c < 0.5 && on && out && k.broke < 0.3) { const f = v.dot(F); if (f < 4.6) v.addScaledVector(F, (4.6 - f) * (1 - exp(-dt * 7))); }
    // foam: it drags you in with it for a moment, unless you have pushed under it
    const foam = k.broke * (1 - 0.7 * w.spent) * (a > k.a0 - 0.7 && a < 1.6 ? 1 : 0) * (1 - SEA.dive); s.foamT = foam > 0.2 ? (s.foamT || 0) + dt : max(0, (s.foamT || 0) - dt * 0.7); if (foam > 0.2) { const hold = foam * (1 - soft((s.foamT - 0.7) / 0.8)); v.z += (0.6 - v.z) * (1 - exp(-dt * 7 * hold)); s.wobble = max(s.wobble || 0, 0.25 * hold); } if (k.broke > 0.3 && c < 0.3 && s.foamT > 0.8 && a > k.a0 - 1.5 && a < 2 && v.z > -4) v.z += (-4 - v.z) * (1 - exp(-dt * 5 * soft((s.foamT - 0.8) / 0.6)));
  } else c = max(0, c - dt * 2.2);
  // floating: the water carries you, and drags on you when you go through it
  if (c < 1) { S.copy(F).multiplyScalar(FLOW).sub(v); const r = S.length(); v.addScaledVector(S, min(1, (0.2 + 0.13 * r) * (1 - c) * dt)); }
  s.caught = c; t.copy(F).multiplyScalar(FLOW * (1 - c)); v.sub(t); if (turned) { flip(s); t.x *= -1; }
}
ride.flow = -FLOW; ride.level = level;
// up on the wave. x here always runs the way the wave peels
function hold(s, w, k, a, up, c, dt) {
  const n = s.ground, v = s.vel, H = k.H, dt1 = dt; dt *= c; F.set(0, 0, -1).addScaledVector(n, n.z); if (F.lengthSq() < 1e-4) return; F.normalize(); T.copy(F).multiplyScalar(FLOW * (1 - 0.3 * up)); const on = a < 0.4; if (!on) T.multiplyScalar(0.6); const face = v.dot(D) < 0 ? -1 : 1; D.multiplyScalar(face); S.crossVectors(n, D);
  // the edge of the board holds on to the water and goes where the water goes; along its length it slips
  const side = (T.x - v.x) * S.x + (T.y - v.y) * S.y + (T.z - v.z) * S.z; v.addScaledVector(S, clamp(side * 1.25, -6.5, 6.5) * dt); const along = (T.x - v.x) * D.x + (T.y - v.y) * D.y + (T.z - v.z) * D.z; v.addScaledVector(D, clamp(along * 0.05, -1, 1) * dt);
  // out on the flat there is nothing to push you: you slow down, and the wave comes after you
  const lag = clamp((k.a0 - 1 - a) / 5, 0, 1); if (lag > 0 && v.z > -3.4) v.z += (-3.4 - v.z) * (1 - exp(-dt * 1.7 * lag));
  // not steering, out on the flat in front? The board eases round, back to the wave, and in under the lip when it throws over you
  const roof = w.shut ? 0 : soft(k.lip / 2), home = mix(k.a0, max(k.a0, 0.68 * lipA(k, k.lip)), roof); s.steerT = abs(s.turnV || 0) > 0.2 ? 0 : (s.steerT || 0) + dt1; if (s.steerT > 0.3 && up * H < 0.3 + 0.5 * roof && a < home + 0.6) { const out = clamp((home - 0.5 - a) / 3, 0, 1), want = -0.12 - 0.75 * out, d = want - atan2(v.z, v.x), r = clamp(atan2(sin(d), cos(d)) * 3, -1.5, 1.5) * clamp((s.steerT - 0.3) * 3, 0, 1) * dt; v.applyAxisAngle(n, -r); s.dir.applyAxisAngle(n, -r); }
  // up at the top without the speed to fly, the lip turns you back down the face
  const crest = a > -0.15 && a < 3; if (s.outT > 0.6) { if (v.z > -3.4 && up > 0.3) v.z -= 9 * dt; } else if (crest ? v.z < 1.6 && !w.shut : on && up > 0.74 && v.y > -0.6 && v.y < 2.6 && v.x > 0.5 && !(w.shut && s.dir.z < -0.3)) { const r = -(crest ? 3.4 : clamp((up - 0.74) * 9, 0, 1) * 2.1) * dt; v.applyAxisAngle(n, r); s.dir.applyAxisAngle(n, r); }
  // a steep face throws you along it
  const slope = clamp((1 - n.y) * 3, 0, 1), speed = v.length(), want = 9.6 * quick(w.big); if (on && speed < want) v.addScaledVector(D, (0.7 + 4.2 * slope) * max(0, D.x) * (1 - speed / want) * (slope > 0.02 ? 1 : 0.3) * dt); D.multiplyScalar(face);
}
// off the top and in the air: the wave stays under you, so you come down on the face and not behind it
const toSea = s => s.dir.z < -0.86 * hypot(s.dir.x, s.dir.z);      // the nose points straight out to sea: you want to leave
export function fly(s, dt) {
  const w = at(s.pos.z); if (!w || (s.caught || 0) < 0.5 || w.shut) return; s.outT = toSea(s) ? (s.outT || 0) + dt : 0; if (s.outT > 0.2) { if (s.vel.z > -4.5) s.vel.z -= 22 * dt; return; } const m = w.m, v = s.vel, a = far(w, s.pos.x, s.pos.z), k = slice(w, s.pos.x, K, true); if (s.pos.y < k.H * 0.55 || a < -3.5 * max(1, girth(w.big))) return; const va = -v.z, pull = clamp((-0.75 - a) * 7 - va * 3.6, -13, 9); v.z -= pull * dt; if (v.x * m < 3.5) v.x += 3 * dt * m;
  // and the nose comes round to where you are going
  if (s.airT > 0.15 && !s.flip && !s.body) { const want = atan2(clamp(v.z, 0.4, 2), 4), now = atan2(s.dir.z, s.dir.x * m), d = atan2(sin(want - now), cos(want - now)); if (abs(d) < 1.9) { const r = clamp(d * 5, -2.6, 2.6) * dt, c = cos(r), q = sin(r), x = s.dir.x * m; s.dir.x = (x * c - s.dir.z * q) * m; s.dir.z = x * q + s.dir.z * c; } }
}
// is this head inside the barrel?
export function tubed(p) { const w = at(p.z); if (!w) return false; const k = slice(w, p.x, K, true), a = far(w, p.x, p.z); return k.lip > 1.7 && k.broke < 0.3 && a < 0 && a > lipA(k, k.lip) - 0.35 && p.y < k.H + k.tube; }

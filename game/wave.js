// The sea. Waves roll in from deep water, stand up, throw their lip and crash into foam.
// Every wave travels at the same speed, so the sums are done as if you were flying along with them:
// the waves stand still and the sea streams through underneath, out from the beach (towards -z).
// On the beach it is the other way round: the sand and the sea stand still and the waves come in. SEA.flow says
// which: how fast the sea streams past just now. Nothing you see changes when it does.
// Everything here is solid, and sea.js draws the very same shape.
import { Vector3 } from '../vendor/three.module.min.js';
const { sin, cos, max, min, abs, hypot, atan2, exp, sqrt, PI } = Math, clamp = (v, a, b) => max(a, min(b, v)), soft = t => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); }, mix = (a, b, t) => a + (b - a) * t, V = () => new Vector3(), D = V(), F = V(), S = V(), T = V();
export const WEST = -200, START_X = -3000;      // the sea is far from everything else
export const FLOW = 5, GAP = 48, FRONT = 20;     // how fast waves come in (m/s), how far apart, and how much of the gap in front belongs to a wave
export const TUBE = 1.25, FLOOR = -4.6;          // how wide the lip throws on a middling wave, and how deep the sand is
// a small wave has a little lip that only tips over, a big one throws a wide one. The bigger the wave, the faster it carries you and the taller its foam
export const girth = big => clamp(0.3 + 0.7 * big, 0.6, 2.5), quick = big => clamp(0.55 + 0.45 * big, 0.8, 1.4) + 0.3 * soft((big - 2.5) / 1.5), throws = big => 0.45 + 0.55 * soft((big - 0.66) / 0.14), heap = big => 0.52 + 0.62 * soft((big - 0.4) / 1.6);
// a shore break (mini: 1) is another kind of wave: knee to chest high, but its thin little lip throws right over and slaps down, and the white water is tall for its size.
// broad: how wide the lip of this very wave is
export const broad = w => mix(girth(w.big), max(0.16, 0.8 * w.big), w.mini);
// a tsunami is drawn out along the beach as well as up
export const GIANT = 4.4, long = big => 1 + 0.8 * soft((big - 2.2) / 2);
// dive: how far under you have pushed the board. run: how far the water has streamed. low, lowZ: the sea pulled back in front of a giant wave. pull: how fast it is being sucked out
export const SEA = { on: false, flow: FLOW, beach: false, me: null, wash: 0, washV: 0, soak: 0, fizz: 0, t: 0, run: 0, pull: 0, low: 0, lowZ: 0, dive: 0, shore: 260, rocks: [] };
// z: where the crest is. x, m: where it is breaking and which way that runs. c: the same for a wave that shuts down all at once.
// mini: 1 for the little waves at the boogie beach. g: how far it has stood up. b: how far it has begun to break. big: its size. spent: how much of the foam has gone. front, back: how much of the sea is its own
export const WAVES = [];
let ids = 0; export const wave = (z, o = {}) => ({ id: ++ids, z, x: START_X - 900, m: 1, c: 99, g: 0, b: 0, big: 1, spent: 0, pace: 7, rate: 0, seed: (ids * 2.399) % 6.283, good: false, mini: 0, front: FRONT, back: GAP - FRONT, ...o });
export const at = z => { for (const w of WAVES) { const a = w.z - z; if (a > -w.front && a <= w.back) return w.big < 0.02 ? null : w; } return null; };
const edge = (w, a) => 1 - soft((abs(a) * FRONT / w.front - 12) / 7);
export const bend = (w, x) => (1.2 * sin(x * 0.045 + w.seed) + 0.4 * sin(x * 0.13 + w.seed * 2.1)) * (2 * long(w.big) - 1);
const sect = (w, x) => 3 * sin(x * 0.11 + w.seed * 1.7) + 1.6 * sin(x * 0.27 + w.seed);
// small bumps running over everything, and how far the sea has been sucked down
export const drained = z => SEA.low * (1 - soft((SEA.lowZ - z + 30) / 50));
export const swell = (x, z) => { const q = z + SEA.run, t = SEA.t, v = 0.075 * sin(x * 0.21 + q * 0.29 + t * 1.1) + 0.045 * sin(x * -0.52 + q * 0.61 + t * 1.6) + 0.028 * sin(x * 1.05 + q * 0.83 - t * 2.1); if (!SEA.beach) return v - (SEA.low ? drained(z) : 0); const d = z - SEA.shore - cusp(x); return v * soft((-3 - d) / 34) + (d < 0 ? thin(SEA.wash) * soft((d + 34) / 30) : rise(d) + thin(SEA.wash - rise(d))); };
// the beach you can walk on: a long shallow shelf, then sand that climbs to the dunes. d: metres up the beach from the edge of the sea.
// SEA.wash: how high the last wave has run up it. soak: how high it is still wet. Water that runs up the sand is a thin sheet, it lies along the slope
export const thin = h => h < 0 ? h : 0.16 * (1 - exp(-h / 0.16));
// things that stand on the beach: what, how far along, how far up from the sea, how wide, which way it faces
export const PROPS = [['shade', -7, 12.5, 0.12, 0], ['towel', -8.6, 13.2, 0, 0.3], ['shade', 11, 15, 0.12, 2], ['towel', 9.4, 14.6, 0, -0.2], ['towel', 12.7, 14.2, 0, 0.15], ['tower', 24, 21, 1.5, 0.15], ['rack', -17, 16, 0.5, 0.2], ['shade', -31, 13, 0.12, 1], ['towel', -29.4, 13.6, 0, 0.5], ['castle', 4.2, 8.2, 0.5, 0], ['shade', 43, 14, 0.12, 0], ['towel', 41.2, 14, 0, -0.4], ['shade', 62, 17, 0.12, 1], ['shade', -52, 16, 0.12, 2], ['towel', -50.3, 15.4, 0, 0.1], ['castle', -39, 9, 0.5, 1]];
export const cusp = x => 1.6 * sin(x * 0.041 + 1) + 0.7 * sin(x * 0.13), rise = d => d < 0 ? max(FLOOR, 0.03 * d - 0.0002 * d * d) : d < 46 ? 0.05 * d + 0.0016 * d * d : 5.686 + 0.1972 * (d - 46), bedAt = (x, z) => rise(z - SEA.shore - cusp(x));
export const shoreD = (x, y, z) => { const b = y - bedAt(x, z); return SEA.me?.off ? b : min(b, seaD(x, y, z)); };
// how high the back is, from the top (0) to where it ends (1), and how fast it drops
const fall = u => (1 - u) ** 2 * (1 + 2 * u), drop = u => 6 * u * (1 - u);
const K = {};
// the shape of one slice, all of it arcs that run into each other, so there is no edge anywhere: hollow up the face (R, th), on
// round under the lip (tube, lip), round its nose or over the crest (r, w), and down the back. solid: what a board or a body
// meets, which is softer than what you see where it is all foam
export function slice(w, x, o = K, solid = false) {
  const s = o.s = min(w.m * (x - w.x) / long(w.big), w.c + sect(w, x)), far = soft((s - 4) / 62), br = o.broke = soft((-9 - s) / 8) * w.b, b = w.b, g = w.g, wide = broad(w);
  const lip = o.lip = 3.3 * mix(throws(w.big), 1, w.mini) * soft((5 - s) / 7.5) * soft(b * 1.6 - 0.6) * (1 - (solid ? soft(br * 2) : soft((-15 - s) / 9) * b)) * (1 - (w.soft || 0)), open = soft((4.5 - s) / 7.5); // the crest drops a little where it throws
  const H = o.H = mix(mix(0.3, 1.5, g), mix(mix(2.3, 1.5, far), mix(heap(w.big), 1.15, w.mini), br), b) * (1 + b * (0.14 * soft((27 - s) / 23) * soft((s + 4) / 9) - 0.3 * open)) * w.big * (1 + long(w.big) * (0.075 * sin(x * 0.043 + w.seed * 1.3) + 0.05 * sin(x * 0.11 + w.seed) + 0.025 * sin(x * 0.27 + w.seed * 3))) * (1 - 0.6 * w.spent) * (solid ? 1 - 0.9 * SEA.dive : 1);
  const th = mix(mix(0.1, 0.55, g), mix(mix(1.43, 0.55, far), solid ? 0.55 : 0.95, br), b), R = o.R = H / (1 - cos(th)); o.a0 = -R * sin(th); o.tube = mix(TUBE * mix(0.55, 1, open), 0.3, br) * wide;
  o.fall = soft((2.2 - s) / 6.5) * soft((lip - 2.9) / 0.4);
  const r = o.r = mix(mix(0.35 * R, 0.19 * wide, soft((th - 0.5) / 0.7)), 0.45 * H, br); o.th = mix(th, Math.acos(max(-1, 1 - H / (R + r))), 1 - soft(lip * 2.5));
  const pa = o.pa = o.a0 + R * sin(o.th), py = R * (1 - cos(o.th)); o.ca = pa - o.tube * sin(o.th); o.cy = py + o.tube * cos(o.th); const et = o.et = min(lip, PI - o.th), q = o.w = o.th + et;
  o.rt = mix(r, 0.09 * wide, soft((lip - et) / 0.6)); o.ta = o.ca + (o.tube + r) * sin(q); o.ty = o.cy - (o.tube + r) * cos(q) + r; o.bw = min(o.ta + o.ty / mix(mix(0.05, 0.13, g), 0.2, b), w.back - 1); return o;
}
// a point on the lip, e radians round from the top of the face
export const lipA = (k, e) => k.ca + k.tube * sin(k.th + e), lipY = (k, e) => k.cy - k.tube * cos(k.th + e);
export const far = (w, x, z) => { const a = w.z - z; return a + bend(w, x) * edge(w, a); };      // metres behind the crest (in front of it is less than 0)
export const spot = (w, x, a) => w.z - a + bend(w, x) * edge(w, a);     // and back again: where that is
const top = (k, a) => { if (a >= k.bw) return 0; const bk = k.ty * fall(clamp((a - k.ta) / (k.bw - k.ta), 0, 1)); if (k.lip < 0.02 && a > k.pa) return a < k.ta ? k.ty - k.r + sqrt(max(0, k.r * k.r - (a - k.ta) ** 2)) : bk; const da = min(a - k.a0, k.R * 0.999); return min(k.R - sqrt(k.R * k.R - da * da), bk); };
// how far from the water
export function seaD(x, y, z) {
  y += 1.2 * SEA.dive - swell(x, z); const w = at(z); if (!w) return min(y, 1.7); const k = slice(w, x, K, true), a = far(w, x, z), da = a - k.a0;
  let back = y - k.ty; if (a >= k.bw) back = y; else if (a > k.ta) { const u = (a - k.ta) / (k.bw - k.ta), sl = k.ty * drop(u) / (k.bw - k.ta); back = (y - k.ty * fall(u)) / sqrt(1 + sl * sl); }
  const va = a - k.ta, vy = y - k.ty + k.r, nose = atan2(-va, vy), round = nose >= 0 && nose <= k.w, tip = hypot(va, vy) - k.r, cap = round || tip < 0 ? tip : 9; let d = min(y, cap);
  const over = k.lip > 0.02 && (y > k.ty && nose <= k.w || y > k.cy && hypot(a - k.ca, y - k.cy) > k.tube + 0.01); if (da > 0 && a < k.bw && (!round || k.lip > 0.02) && !over) d = min(d, max(k.R - hypot(da, y - k.R), back));
  if (over && a > k.ta && a < k.bw) d = min(d, back);       // over the top, behind the lip: only the back is under you
  const reach = max(1, k.tube / TUBE); if (k.lip > 0.02 && a < 3 * reach && a > -6.5 * reach) { // the lip, thrown out over you
    const ha = a - k.ca, hy = y - k.cy, r = hypot(ha, hy); let e = atan2(ha, -hy) - k.th; if (e < -0.7) e += 2 * PI;
    if (e > 0 && e < k.et) { if (!over) d = min(d, max(k.tube - r, back)); } else if (e > 0 && e < k.lip) { const q = mix(k.r, k.rt, (e - k.et) / (k.lip - k.et + 1e-6)); d = min(d, abs(r - k.tube - q) - q); }
    if (k.lip > k.et) { const q = k.th + k.lip, R = k.tube + k.rt; d = min(d, hypot(ha - R * sin(q), hy + R * cos(q)) - k.rt); }
    if (k.fall > 0) { const pa = lipA(k, k.lip), py = lipY(k, k.lip), ua = -0.5 * k.fall, uy = -py * k.fall, t = clamp(((a - pa) * ua + (y - py) * uy) / max(1e-6, ua * ua + uy * uy), 0, 1); d = min(d, hypot(a - pa - ua * t, y - py - uy * t) - 0.06); }
  }
  return min(d, 1.7);
}
// the top of the water at a place, and which way it faces
const lift = (x, z) => { const w = at(z); if (!w) return swell(x, z); const k = slice(w, x, K, true), a = far(w, x, z); return (a > k.a0 ? top(k, a) : 0) + swell(x, z); };
export function level(x, z, n) { const y = lift(x, z); if (n) n.set(y - lift(x + 0.15, z), 0.15, y - lift(x, z + 0.15)).normalize(); return y; }
// a place on the wave by metres of water, counted from the foot of the face: less than 0 is out in front, past the face it goes over the back
export function surface(w, x, l, p, n) {
  const k = slice(w, x), big = k.R * k.th, over = big + k.r * k.th; let a, y, c = 1, q = 0; if (l <= 0) { a = k.a0 + l; y = 0; } else if (l < big) { const e = l / k.R; a = k.R * sin(e) + k.a0; y = k.R * (1 - cos(e)); c = cos(e); q = sin(e); } else if (l < over) { const e = k.th - (l - big) / k.r; a = k.ta - k.r * sin(e); y = k.ty - k.r + k.r * cos(e); c = cos(e); q = sin(e); } else { a = k.ta + l - over; y = top(k, a); const sl = k.ty * drop(clamp((a - k.ta) / (k.bw - k.ta), 0, 1)) / (k.bw - k.ta), m = sqrt(1 + sl * sl); c = 1 / m; q = -sl / m; }
  const z = w.z - (a - bend(w, x) * edge(w, a)); p.set(x, y + swell(x, z), z); n.set(0, c, q); return p;
}
export const across = (w, x, z, y) => { const k = slice(w, x), a = far(w, x, z), da = a - k.a0; if (da <= 0) return da; if (a < k.pa) return k.R * min(k.th, atan2(da, k.R - (y - swell(x, z)))); return k.R * k.th + (a < k.ta ? k.r * (k.th - Math.asin(clamp((k.ta - a) / k.r, 0, 1))) : k.r * k.th + a - k.ta); };
// how the water itself is moving at a place, seen from the waves
export function stream(x, y, z, out) {
  out.set(0, 0, -SEA.flow - SEA.pull); const w = at(z); if (!w) return out; const k = slice(w, x, K, true), a = far(w, x, z), H = min(k.H, 3), c = (a - k.a0 * 0.4) / (3.4 * max(1, girth(w.big))), near = exp(-c * c) * min(1, H / 1.6), deep = exp(min(0, y) * 0.7);
  out.z += FLOW * near * deep * (0.1 + 0.45 * clamp(y / max(H, 0.4), 0, 1)); out.y += -c * near * deep * H * 1.5;
  const foam = k.broke * (1 - 0.8 * w.spent) * soft((y + 1.05) / 0.5) * soft((a - k.a0 + 1.6) / 1.2) * (1 - soft((a - 0.8) / 4)); if (foam > 0) { out.z += (0.2 + FLOW - SEA.flow - out.z) * foam * 0.95; out.y += foam * (a < 0 ? -1.6 : 0.8); } return out;
}
// white water at this spot? 0 to 1
export function froth(x, z) { const w = at(z); if (!w || w.b < 0.4) return 0; const k = slice(w, x, K, true), a = far(w, x, z); return a > k.a0 - 0.9 && a < 2.4 ? k.broke * (1 - w.spent) : 0; }

const flip = s => { s.vel.x *= -1; s.dir.x *= -1; s.ground.x *= -1; };
// go from one way of doing the sums to the other (see the top): every speed changes by the same amount
export function reframe(f, s) { const d = f - SEA.flow; if (!d) return; SEA.flow = f; if (s.off) { s.foot.v.z -= d; s.loose.v.z -= d; } else s.tide.z -= d; }
// what the sea does to a board. s.caught: 0 you float, and the water carries you. 1 the wave has you, and you ride it
// s.inward: 1 you point at the beach and go straight in with the wave, 0 you ride along it. Your speed is then told as the water sees it
// thin water over sand, or none: the board skims on it. A film of water hardly holds it back, dry sand does
function skim(s, film, dt) {
  const v = s.vel; v.z += SEA.flow; s.caught = max(0, (s.caught || 0) - dt * 3); s.inward = max(0, (s.inward || 0) - dt * 2); s.wave = null; SEA.dive = 0; const sp = v.length(), wet = film > 0.006, damp = SEA.soak > bedAt(s.pos.x, s.pos.z) - 0.02;
  s.slow((wet ? 0.3 + 0.011 * sp * sp + 0.7 * max(0, 1 - sp / 2.8) + 4 * max(0, film - 0.1) : damp ? 1 : 5) * dt); if (wet) v.z += clamp(SEA.washV * 6, -1.1, 1.1) * dt; s.tide.set(0, 0, -SEA.flow);
}
export const SHALLOW = 0.17;
export function ride(s, dt) {
  const v = s.vel, n = s.ground, t = s.tide, w = at(s.pos.z); v.add(t); t.set(0, 0, 0); if (n.y < -0.1) return; if (SEA.beach) { s.film = level(s.pos.x, s.pos.z) - bedAt(s.pos.x, s.pos.z); if (s.film < SHALLOW) return skim(s, s.film, dt); } else s.film = 9; const turned = w && w.m < 0; if (turned) flip(s);
  F.set(0, 0, -1).addScaledVector(n, n.z); if (F.lengthSq() < 1e-4) F.copy(n).negate(); F.normalize(); D.copy(s.dir).addScaledVector(n, -s.dir.dot(n)).normalize(); let c = s.caught || 0;
  s.outT = w && toSea(s) ? (s.outT || 0) + dt : 0; const G = FLOW - SEA.flow, toLand = s.dir.z / (hypot(s.dir.x, s.dir.z) || 1), aim = toLand > 0.76 ? 1 : toLand < 0.6 ? 0 : (s.inward || 0) > 0.5 ? 1 : 0, inn = s.inward = clamp((s.inward || 0) + clamp(aim - (s.inward || 0), -dt * 2.6, dt * 2.6), 0, 1);
  if (w) {
    const k = slice(w, s.pos.x, K, true), a = far(w, s.pos.x, s.pos.z), y = s.pos.y - swell(s.pos.x, s.pos.z), up = clamp(y / k.H, 0, 1.2), swept = SEA.beach && inn > 0.5 && k.broke > 0.5, on = a > k.a0 - (swept ? 1.4 : 0.2) && a < 0.4, keen = !w.done && (w.good && w.b > 0.25 && k.s > -6 || inn > 0.5 && w.big > (w.mini ? 0.1 : 0.25) && w.spent < 0.8 && w.g > 0.7), out = s.dir.z < -0.55 && !(c > 0.6);
    const free = w.shut && a > 0.3; if (on && keen && !out && !free && !SEA.dive && (c > 0 || swept || s.eager !== false && up * k.H > min(0.42 * k.H, 1.25))) { // the wave picks you up and shoves you along, the way you point
      if (c < 1) { const want = 6, go = v.dot(D) + SEA.flow * inn; S.copy(D).multiplyScalar(want).sub(v); S.z -= SEA.flow * inn; v.addScaledVector(S, 1 - exp(-dt * (2.2 + 3.5 * up))); c = min(clamp(go / 3, 0, 1), c + dt * 2.6); s.wave = w; }
    } else if (c > 0 && (w.done || a < k.a0 - 13 || a > 1.8 || free || SEA.dive || !keen && !on || s.outT > 0.6 && a < k.a0 + 0.5)) c = max(0, c - dt * 2.2);
    if (c > 0.02) hold(s, w, k, a, up, c, dt);
    // you point out to sea: the wave lifts you up, over and down the other side
    if (c < 0.5 && on && (out || s.eager === false && c < 0.05 && up * k.H > 0.35 && !SEA.dive) && k.broke < 0.3) { const f = v.dot(F); if (f < 4.6 - G) v.addScaledVector(F, (4.6 - G - f) * (1 - exp(-dt * 7))); }
    // foam: it drags you in with it for a moment, unless you have pushed under it
    const foam = k.broke * (1 - 0.7 * w.spent) * (a > k.a0 - 0.7 && a < 1.6 ? 1 : 0) * (1 - SEA.dive); s.foamT = foam > 0.2 ? (s.foamT || 0) + dt : max(0, (s.foamT || 0) - dt * 0.7); if (foam > 0.2 && inn > 0.4 && c > 0.05) s.wobble = max(s.wobble || 0, 0.07 * foam); else if (foam > 0.2) { const hold = foam * (1 - soft((s.foamT - 0.7) / 0.8)); v.z += (0.6 + G - v.z) * (1 - exp(-dt * 7 * hold)); s.wobble = max(s.wobble || 0, 0.25 * hold); } if (k.broke > 0.3 && c < 0.3 && s.foamT > 0.8 && a > k.a0 - 1.5 && a < 2 && v.z > G - 4) v.z += (G - 4 - v.z) * (1 - exp(-dt * 5 * soft((s.foamT - 0.8) / 0.6)));
  } else c = max(0, c - dt * 2.2);
  // floating: the water carries you, and drags on you when you go through it
  if (c < 1) { S.copy(F).multiplyScalar(SEA.flow + SEA.pull).sub(v); const r = S.length(); v.addScaledVector(S, min(1, (0.2 + 0.13 * r) * (1 - c) * dt)); }
  s.caught = c; t.copy(F).multiplyScalar((SEA.flow + SEA.pull) * (1 - c * (1 - inn))); v.sub(t); if (turned) { flip(s); t.x *= -1; }
}
Object.defineProperty(ride, 'flow', { get: () => -SEA.flow }); ride.level = level;
// fast up the face: the crest is round, but you do not hug it, you fly
ride.lift = s => { if (s.vel.y < 1.9 || !(s.caught > 0.4)) return false; const w = at(s.pos.z); if (!w) return false; const k = slice(w, s.pos.x, K, true); return k.lip < 1.2 && far(w, s.pos.x, s.pos.z) > k.pa - 0.12 && s.pos.y - swell(s.pos.x, s.pos.z) > k.H * 0.8; };
// up on the wave. x here always runs the way the wave peels
function hold(s, w, k, a, up, c, dt) {
  const n = s.ground, v = s.vel, H = k.H, dt1 = dt, inn = s.inward || 0; dt *= c; F.set(0, 0, -1).addScaledVector(n, n.z); if (F.lengthSq() < 1e-4) return; F.normalize(); T.copy(F).multiplyScalar(FLOW * (1 - 0.3 * up)); const on = a < 0.4; if (!on) T.multiplyScalar(0.6); const face = v.dot(D) < 0 ? -1 : 1; D.multiplyScalar(face); S.crossVectors(n, D);
  // the edge of the board holds on to the water and goes where the water goes; along its length it slips
  const side = (T.x - v.x) * S.x + (T.y - v.y) * S.y + (T.z - v.z) * S.z; v.addScaledVector(S, clamp(side * 1.25, -6.5, 6.5) * dt); const along = (T.x - v.x) * D.x + (T.y - v.y) * D.y + (T.z - v.z) * D.z; v.addScaledVector(D, clamp(along * 0.05, -1, 1) * dt);
  // straight in: the wave is behind you and shoves you along. Run out ahead of it and it catches up, hang back and you slide down it
  if (inn > 0) { const at_ = mix(k.a0 * (0.24 + 0.16 * sin(SEA.t * 1.1)), k.a0 - 0.35, k.broke); v.z += inn * clamp((a - at_) * 2.4 - v.z * 1.9, -8, 6) * dt; if (inn > 0.5) { D.multiplyScalar(face); return; } }
  // out on the flat there is nothing to push you: you slow down, and the wave comes after you
  const lag = clamp((k.a0 - 1 - a) / 5, 0, 1); if (lag > 0 && v.z > -3.4) v.z += (-3.4 - v.z) * (1 - exp(-dt * 1.7 * lag));
  // not steering, out on the flat in front? The board eases round, back to the wave, and in under the lip when it throws over you
  const roof = w.shut ? 0 : soft(k.lip / 2), home = mix(k.a0 * (1 - 0.42 * soft((w.big - 2.2) / 1.6)), max(k.a0, 0.68 * lipA(k, k.lip)), roof); s.steerT = abs(s.turnV || 0) > 0.2 ? 0 : (s.steerT || 0) + dt1; if (s.steerT > 0.3 && up * H < 0.3 + 0.5 * roof + 1.6 * soft((w.big - 2.2) / 1.6) && a < home + 0.6) { const out = clamp((home - 0.5 - a) / 3, 0, 1), want = -0.12 - 0.75 * out, d = want - atan2(v.z, v.x), r = clamp(atan2(sin(d), cos(d)) * 3, -1.5, 1.5) * clamp((s.steerT - 0.3) * 3, 0, 1) * dt; v.applyAxisAngle(n, -r); s.dir.applyAxisAngle(n, -r); }
  // up at the top without the speed to fly, the lip turns you back down the face
  const crest = a > -0.15 && a < 3; if (s.outT > 0.6) { if (v.z > -3.4 && up > 0.3) v.z -= 9 * dt; } else if (crest ? v.z < 1.6 && !w.shut : on && up > 0.74 && v.y > -0.6 && v.y < 2.6 && v.x > 0.5 && !(w.shut && s.dir.z < -0.3)) { const r = -(crest ? 3.4 : clamp((up - 0.74) * 9, 0, 1) * 2.1) * dt; v.applyAxisAngle(n, r); s.dir.applyAxisAngle(n, r); }
  // a steep face throws you along it
  const slope = clamp((1 - n.y) * 3, 0, 1), speed = v.length(), want = 9.6 * quick(w.big); if (on && speed < want) v.addScaledVector(D, (0.7 + 4.2 * slope) * max(0, D.x) * (1 - speed / want) * (slope > 0.02 ? 1 : 0.3) * dt); D.multiplyScalar(face);
}
// off the top and in the air: the wave stays under you, so you come down on the face and not behind it
const toSea = s => s.dir.z < -0.86 * hypot(s.dir.x, s.dir.z);      // the nose points straight out to sea: you want to leave
export function fly(s, dt) {
  const w = at(s.pos.z); if (!w || (s.caught || 0) < 0.5 || w.shut || (s.inward || 0) > 0.4) return; s.outT = toSea(s) ? (s.outT || 0) + dt : 0; if (s.outT > 0.2) { if (s.vel.z > -4.5) s.vel.z -= 22 * dt; return; } const m = w.m, v = s.vel, a = far(w, s.pos.x, s.pos.z), k = slice(w, s.pos.x, K, true); if (s.pos.y < k.H * 0.55 || a < -3.5 * max(1, girth(w.big))) return; const va = -v.z, pull = clamp((-0.75 - a) * 7 - va * 3.6, -13, 9); v.z -= pull * dt; if (v.x * m < 3.5) v.x += 3 * dt * m;
  // and the nose comes round to where you are going
  if (s.airT > 0.15 && !s.flip && !s.body) { const want = atan2(clamp(v.z, 0.4, 2), 4), now = atan2(s.dir.z, s.dir.x * m), d = atan2(sin(want - now), cos(want - now)); if (abs(d) < 1.9) { const r = clamp(d * 5, -2.6, 2.6) * dt, c = cos(r), q = sin(r), x = s.dir.x * m; s.dir.x = (x * c - s.dir.z * q) * m; s.dir.z = x * q + s.dir.z * c; } }
}
// is this head inside the barrel?
export function tubed(p) { const w = at(p.z); if (!w) return false; const k = slice(w, p.x, K, true), a = far(w, p.x, p.z); return k.lip > 1.7 && k.broke < 0.3 && a < 0 && a > lipA(k, k.lip) - 0.35 && p.y < k.H + k.tube; }

// One long wave. Everything is told from the wave's own point of view: the wave stands still, the
// sea streams in and climbs its face, and the place where it breaks chases you along it. So the
// face is just another thing to ride, and the moving water carries you up it, the way it does at sea.
import { Vector3 } from '../vendor/three.module.min.js';
const { sin, cos, max, min, abs, hypot, atan2, exp, sqrt, PI } = Math, clamp = (v, a, b) => max(a, min(b, v)), soft = t => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); }, mix = (a, b, t) => a + (b - a) * t, V = () => new Vector3(), D = V(), F = V(), S = V();
export const WEST = -200, START_X = -3000;      // beyond this x is the sea, and that is where every wave begins
export const TUBE = 1.45, SKIN = 0.07, BACK = 0.25, FLOW = 5;      // the lip's radius, half its thickness, how the back slopes, how fast the sea streams in (m/s)
export const WAVE = { x: START_X };      // where it is breaking right now. You ride towards +x
// the shape of one slice, by how far ahead of the breaking point it is: height, steepness, radius of
// the face, where the face begins, how far round the lip has thrown (radians), how far it has fallen
const K = { H: 0, th: 0, R: 0, a0: 0, lip: 0, fall: 0, broke: 0 };
export function slice(s, o = K) {
  const far = soft((s - 4) / 62), broke = o.broke = soft((-9 - s) / 8); o.H = mix(mix(2.3, 1.5, far), 1.3, broke); o.th = mix(mix(1.43, 0.55, far), 0.95, broke); o.R = o.H / (1 - cos(o.th)); o.a0 = -o.R * sin(o.th); o.lip = 3.3 * soft((5 - s) / 7.5); o.fall = soft((1.5 - s) / 4.5); return o;
}
// a point on the lip, e radians round from the top of the face
export const lipA = (k, e) => TUBE * (-sin(k.th) + sin(k.th) * cos(e) + cos(k.th) * sin(e)), lipY = (k, e) => k.H + TUBE * (cos(k.th) - cos(k.th) * cos(e) + sin(k.th) * sin(e));
// how far from the water. a runs from the shore side to the back of the wave, y up
export function seaD(x, y, z) {
  const a = -z, k = slice(x - WAVE.x), da = a - k.a0; let d = y;
  if (da > 0) d = min(y, max(k.R - hypot(da, y - k.R), (y - k.H + BACK * a) / 1.0308));
  if (k.lip > 0.02 && a < 1.8 && a > -6) { // the lip, thrown out over you
    const st = sin(k.th), ct = cos(k.th), va = a + TUBE * st, vy = y - k.H - TUBE * ct; let e = atan2(va * ct + vy * st, va * st - vy * ct); if (e < -0.7) e += 2 * PI;
    if (e > 0 && e < k.lip) d = min(d, abs(hypot(va, vy) - TUBE) - SKIN); else if (e >= k.lip) d = min(d, hypot(a - lipA(k, k.lip), y - lipY(k, k.lip)) - SKIN);
    if (k.fall > 0) { const pa = lipA(k, k.lip), py = lipY(k, k.lip), qa = pa - 0.5 * k.fall, qy = py * (1 - k.fall), ua = qa - pa, uy = qy - py, t = clamp(((a - pa) * ua + (y - py) * uy) / max(1e-6, ua * ua + uy * uy), 0, 1); d = min(d, hypot(a - pa - ua * t, y - py - uy * t) - SKIN); }
  }
  return min(d, 1.7);
}
// the surface, l metres across it from where the face begins (less than 0 is out in front)
export function surface(s, l, p, n) { const k = slice(s); if (l <= 0) { p.set(0, 0, -(k.a0 + l)); n.set(0, 1, 0); return p; } const e = min(l / k.R, k.th); p.set(0, k.R * (1 - cos(e)), -(k.a0 + k.R * sin(e))); n.set(0, cos(e), sin(e)); return p; }
export const across = (s, z, y) => { const k = slice(s), da = -z - k.a0; return da <= 0 ? da : k.R * atan2(da, k.R - y); };
// what the sea does to a board on it
export function ride(s, dt) {
  const n = s.ground, v = s.vel; if (n.y < -0.1) return; const k = slice(s.pos.x - WAVE.x), top = clamp(s.pos.y / k.H, 0, 1.2);
  F.set(0, 0, -1); F.addScaledVector(n, -F.dot(n)); if (F.lengthSq() < 1e-4) return; F.normalize().multiplyScalar(FLOW * (1 - 0.3 * top)); const on = -s.pos.z < 0.4; if (!on) F.multiplyScalar(0.6);
  D.copy(s.dir).addScaledVector(n, -s.dir.dot(n)).normalize(); if (v.dot(D) < 0) D.negate(); S.crossVectors(n, D);
  // the edge of the board holds on to the water and goes where the water goes; along its length it slips
  const side = (F.x - v.x) * S.x + (F.y - v.y) * S.y + (F.z - v.z) * S.z; v.addScaledVector(S, clamp(side * 1.25, -6.5, 6.5) * dt); const along = (F.x - v.x) * D.x + (F.y - v.y) * D.y + (F.z - v.z) * D.z; v.addScaledVector(D, clamp(along * 0.05, -1, 1) * dt);
  // not steering, out on the flat in front? The board eases round, back to the wave
  s.steerT = abs(s.turnV || 0) > 0.2 ? 0 : (s.steerT || 0) + dt; if (s.steerT > 0.3 && s.pos.y < 0.3 && -s.pos.z < k.a0 + 0.6) { const out = clamp((k.a0 - 0.5 + s.pos.z) / 3, 0, 1), want = -0.12 - 0.75 * out, d = want - atan2(v.z, v.x), t = clamp(atan2(sin(d), cos(d)) * 3, -1.5, 1.5) * clamp((s.steerT - 0.3) * 3, 0, 1) * dt; v.applyAxisAngle(n, -t); s.dir.applyAxisAngle(n, -t); }
  // up at the top without the speed to fly, the lip turns you back down the face
  const a = -s.pos.z, crest = a > -0.15 && a < 3; if (crest ? v.z < 1.6 : on && top > 0.74 && v.y > -0.6 && v.y < 2.6 && v.x > 0.5) { const turn = -(crest ? 3.4 : clamp((top - 0.74) * 9, 0, 1) * 2.1) * dt; v.applyAxisAngle(n, turn); s.dir.applyAxisAngle(n, turn); }
  // a steep face throws you along it
  const slope = clamp((1 - n.y) * 3, 0, 1), speed = v.length(), want = 9.6; if (on && speed < want) v.addScaledVector(D, (0.7 + 4.2 * slope) * max(0, D.x) * (1 - speed / want) * (slope > 0.02 ? 1 : 0.3) * dt);
}
// off the top and in the air: the wave stays under you, so you come down on the face and not behind it
export function fly(s, dt) {
  const v = s.vel, a = -s.pos.z, y = s.pos.y, k = slice(s.pos.x - WAVE.x); if (y < k.H * 0.55 || a < -3.5) return; const va = -v.z, pull = clamp((-0.75 - a) * 7 - va * 3.6, -13, 9); v.z -= pull * dt; if (v.x < 3.5) v.x += 3 * dt;
  // and the nose comes round to where you are going
  if (s.airT > 0.15 && !s.flip && !s.body) { const want = atan2(clamp(v.z, 0.4, 2), 4), now = atan2(s.dir.z, s.dir.x), d = atan2(sin(want - now), cos(want - now)); if (abs(d) < 1.9) { const t = clamp(d * 5, -2.6, 2.6) * dt, c = cos(t), q = sin(t), x = s.dir.x; s.dir.x = x * c - s.dir.z * q; s.dir.z = x * q + s.dir.z * c; } }
}
// is this head inside the barrel?
export function tubed(p) { const s = p.x - WAVE.x, k = slice(s), a = -p.z; return k.lip > 1.7 && s > -9 && a < 0 && a > lipA(k, k.lip) - 0.35 && p.y < k.H + TUBE; }

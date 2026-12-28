// node tools/art/bake-snow.mjs <out dir> : where sun and sky reach the snow run. pack-snow.py turns it into assets/snow.jpg
import fs from 'fs'; import { snowY, midX, sunlit, PINES, KICKS, STRIP } from '../../game/hill.js'; import { SUN_DIR } from '../../game/world.js';
const out = process.argv[2]; fs.mkdirSync(out, { recursive: true }); const { u0, u1, s0, s1 } = STRIP, W = 512, H = 3376, { hypot, abs, min, max, floor, cos, sin, PI, atan2 } = Math, clamp = (v, a, b) => max(a, min(b, v)), soft = t => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };
const sun = { x: SUN_DIR[0], y: SUN_DIR[1], z: SUN_DIR[2] }, hz = hypot(sun.x, sun.z), dx = sun.x / hz, dz = sun.z / hz, rise = sun.y / hz, at = (i, j, w = W, h = H) => { const s = s0 + (j + 0.5) / h * (s1 - s0), z = -s; return [midX(z) + u0 + (i + 0.5) / w * (u1 - u0), z]; };
// big shapes at a quarter of the detail: hills in front of the sun, and how much sky the banks leave
const w = W / 4, h = H / 4, big = new Float32Array(w * h), sky = new Float32Array(w * h);
for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const [x, z] = at(i, j, w, h), y = snowY(x, z) + 0.1; big[j * w + i] = sunlit(x, y, z, sun); let open = 0; for (let k = 0; k < 10; k++) { const c = cos(k / 10 * 2 * PI), q = sin(k / 10 * 2 * PI); let t = 0; for (const d of [1.5, 4, 9, 18, 36]) t = max(t, (snowY(x + c * d, z + q * d) - y) / d); open += 1 / (1 + t * t); } sky[j * w + i] = open / 10; }
const read = (a, i, j) => { const x = clamp((i + 0.5) / 4 - 0.5, 0, w - 1.001), y = clamp((j + 0.5) / 4 - 0.5, 0, h - 1.001), i0 = floor(x), j0 = floor(y), fx = x - i0, fy = y - j0, k = j0 * w + i0; return (a[k] * (1 - fx) + a[k + 1] * fx) * (1 - fy) + (a[k + w] * (1 - fx) + a[k + w + 1] * fx) * fy; };
const row = new Map(); for (const p of PINES) for (let s = floor((-p.z - 6) / 4); s <= floor((-p.z + 30) / 4); s++) row.has(s) ? row.get(s).push(p) : row.set(s, [p]);      // a tree throws its shadow up the hill
const img = new Uint8Array(W * H * 2);
for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
  const [x, z] = at(i, j), g = snowY(x, z), near = KICKS.filter(k => abs(k.at[2] - z) < 12); let y = g + 0.03, S = 1, A = read(sky, i, j);
  for (const k of near) { const q = k.over(x, z); if (q != null) y = max(y, q + 0.04); } if (y < g + 0.05) for (const k of near) for (let t = 0.1; t < 9; t += 0.14) { const q = k.over(x + dx * t, z + dz * t); if (q != null && q > y + rise * t) { S *= 0.05; break; } }
  for (let s = floor(-z / 4), e = s; s <= e; s++) for (const p of row.get(s) || []) { const rx = p.x - x, rz = p.z - z, d = hypot(rx, rz); if (d < p.h * 0.45) A *= 1 - 0.42 * soft(1 - d / (p.h * 0.42)); const a = rx * dx + rz * dz, b = abs(rx * dz - rz * dx); if (a < -0.3 || b > p.h * 0.26) continue; const Y = (y + rise * a - p.y) / p.h; if (Y > 1 || Y < -0.1) continue; const tier = (Y * 5) % 1, R = Y > 0.1 ? 0.235 * p.h * (1.06 - Y) * (0.8 + 0.3 * (1 - tier)) : 0.03 * p.h; S *= 1 - 0.95 * soft((R - b) / (0.12 + a * 0.03) + 0.5); }
  const k = (j * W + i) * 2; img[k] = 255 * min(S, 1) * read(big, i, j) + 0.5; img[k + 1] = 255 * clamp(A, 0, 1) + 0.5;
}
fs.writeFileSync(out + '/snow.rg', img); fs.writeFileSync(out + '/snow.txt', `${W} ${H}`); console.log('baked', W, H);

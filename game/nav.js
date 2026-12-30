// Where can a board roll? A one metre map of the park, and the quickest way across it.
// The other riders use it, so they never get stuck behind a wall.
import { sdf, poolD, AREA } from './park.js?v=25';
const W = AREA.x1 - AREA.x0, H = AREA.z1 - AREA.z0, N = W * H, { floor, max, min, hypot } = Math;
let free = null;
const at = (x, z) => { const i = floor(x - AREA.x0), j = floor(z - AREA.z0); return i < 0 || j < 0 || i >= W || j >= H ? -1 : j * W + i; };
export const cx = i => i % W + 0.5 + AREA.x0, cz = i => floor(i / W) + 0.5 + AREA.z0;
const flood = (start, ok, dist, queue) => { dist.fill(-1); dist[start] = 0; queue[0] = start; let a = 0, b = 1; while (a < b) { const i = queue[a++], x = i % W, d = dist[i] + 1; for (const j of [x ? i - 1 : -1, x < W - 1 ? i + 1 : -1, i - W, i + W]) if (j >= 0 && j < N && ok[j] && dist[j] < 0) { dist[j] = d; queue[b++] = j; } } return b; };
export function grid() {
  if (free) return free; const ok = new Uint8Array(N);
  for (let i = 0; i < N; i++) { const x = cx(i), z = cz(i), g = sdf(x, 0.12, z); ok[i] = g > 0.08 && g < 0.14 && sdf(x, 0.5, z) > 0.42 && sdf(x, 0.95, z) > 0.5 && poolD(x, 0, z) > 0.9 ? 1 : 0; }
  // keep only the one big piece you can really get about in
  const dist = new Int16Array(N), q = new Int32Array(N), seen = new Uint8Array(N); let best = null, most = 0;
  for (let i = 0; i < N; i++) if (ok[i] && !seen[i]) { const n = flood(i, ok, dist, q); for (let k = 0; k < n; k++) seen[q[k]] = 1; if (n > most) { most = n; best = q.slice(0, n); } }
  free = new Uint8Array(N); for (const i of best) free[i] = 1; return free;
}
export const isFree = (x, z) => { const i = at(x, z); return i >= 0 && grid()[i] === 1; };
export function nearest(x, z) { // the closest open spot
  grid(); let best = -1, d = 1e9; for (let r = 0; r < 14 && best < 0; r++) for (let dz = -r; dz <= r; dz++) for (let dx = -r; dx <= r; dx++) { if (max(Math.abs(dx), Math.abs(dz)) !== r) continue; const i = at(x + dx, z + dz); if (i < 0 || !free[i]) continue; const q = hypot(cx(i) - x, cz(i) - z); if (q < d) { d = q; best = i; } } return best;
}
export const clear = (x0, z0, x1, z1) => { const n = Math.ceil(hypot(x1 - x0, z1 - z0) / 0.5); for (let k = 1; k <= n; k++) if (!isFree(x0 + (x1 - x0) * k / n, z0 + (z1 - z0) * k / n)) return false; return true; };
export function random(rnd = Math.random) { grid(); for (let k = 0; k < 400; k++) { const i = floor(rnd() * N); if (free[i]) return i; } return nearest(30, 18); }

export class Path { // a way to one goal, worked out again only when the goal moves
  constructor() { this.dist = new Int16Array(N); this.q = new Int32Array(N); this.goal = -1; }
  // the furthest point along the way that you could roll straight to
  aim(x, z, gx, gz, out) {
    grid(); let g = at(gx, gz); if (g < 0 || !free[g]) g = nearest(gx, gz); if (g !== this.goal) { this.goal = g; flood(g, free, this.dist, this.q); }
    let i = at(x, z); if (i < 0 || !free[i]) { i = nearest(x, z); out.x = cx(i); out.z = cz(i); return out; }
    if (clear(x, z, gx, gz)) { out.x = gx; out.z = gz; return out; }
    let k = i; out.x = cx(i); out.z = cz(i);
    for (let s = 0; s < 16 && this.dist[k] > 0; s++) { let b = k, v = this.dist[k]; const X = k % W; for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) { const j = k + dz * W + dx; if (j < 0 || j >= N || X + dx < 0 || X + dx >= W || !free[j] || this.dist[j] < 0) continue; if (dx && dz && !(free[k + dx] && free[k + dz * W])) continue; if (this.dist[j] < v) { v = this.dist[j]; b = j; } } if (b === k) break; k = b; if (s && !clear(x, z, cx(k), cz(k))) break; out.x = cx(k); out.z = cz(k); }
    return out;
  }
  far(x, z) { const i = at(x, z), j = i >= 0 && free[i] ? i : nearest(x, z); return this.dist[j]; }
}

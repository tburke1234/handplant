// Small geometry helpers shared by the scene, the rider and the board.
import * as THREE from '../vendor/three.module.min.js';
export const INK = { cream: '#fff1dc', coral: '#f0553a', mustard: '#f5b02e', teal: '#123a4a', night: '#1b2036', aqua: '#4fb8b8', white: '#fffaf2' };
const V = THREE.Vector3;
export function merge(list) {
  const out = new THREE.BufferGeometry(), names = ['position', 'normal', 'uv', 'color'].filter(k => list.every(g => g.attributes[k])); list = list.map(g => g.index ? g.toNonIndexed() : g);
  for (const k of names) { const size = list[0].attributes[k].itemSize, arr = new Float32Array(list.reduce((n, g) => n + g.attributes[k].array.length, 0)); let o = 0; for (const g of list) { arr.set(g.attributes[k].array, o); o += g.attributes[k].array.length; } out.setAttribute(k, new THREE.BufferAttribute(arr, size)); }
  return out;
}
export function tint(geo, color) { geo = geo.index ? geo.toNonIndexed() : geo; const c = new THREE.Color(color), n = geo.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) c.toArray(a, i * 3); geo.setAttribute('color', new THREE.BufferAttribute(a, 3)); return geo; }
export const box = (w, h, d, x = 0, y = 0, z = 0, color) => { const g = new THREE.BoxGeometry(w, h, d).translate(x, y, z); return color ? tint(g, color) : g; };
export const rod = (a, b, r, color, seg = 12, r2 = r) => { const d = new V().subVectors(b, a), g = new THREE.CylinderGeometry(r2, r, d.length(), seg); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new V(0, 1, 0), d.normalize())); g.translate((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2); return color ? tint(g, color) : g; };
export const ball = (r, c, x = 0, y = 0, z = 0, sx = 1, sy = 1, sz = 1, seg = 16) => tint(new THREE.SphereGeometry(r, seg, Math.ceil(seg * 0.7)).scale(sx, sy, sz).translate(x, y, z), c);
export const words = (w, h, draw) => { const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'), t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; const paint = () => { g.clearRect(0, 0, w, h); draw(g, w, h); t.needsUpdate = true; }; paint(); return { t, paint }; };

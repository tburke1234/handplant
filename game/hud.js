// Words inside the world: the pool scoreboard on the wall, and the line of text
// that floats ahead of you in the headset.
import * as THREE from '../vendor/three.module.min.js';
import { INK } from './geo.js?v=14';
const DISPLAY = '"Shrikhand", "Cooper Black", serif', BODY = '"Outfit", "Avenir Next", sans-serif';
const tex = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return { c, g: c.getContext('2d'), t }; };

export class Hud {
  constructor(scene, at) {
    const s = this.sb = tex(1200, 400), m = new THREE.Mesh(new THREE.PlaneGeometry(at.w, at.h), new THREE.MeshBasicMaterial({ map: s.t, fog: false })); m.material.color.setScalar(1.7); const G = new THREE.Group(); G.position.set(at.x, at.y, at.z); G.rotation.y = at.turn || 0; G.add(m); scene.add(G); this.root = G;
    const f = new THREE.Mesh(new THREE.BoxGeometry(at.w + 0.24, at.h + 0.24, 0.12), new THREE.MeshStandardMaterial({ color: INK.white, roughness: 0.5 })); f.position.z = -0.07; G.add(f); for (const x of [-at.w * 0.36, at.w * 0.36]) { const p = new THREE.Mesh(new THREE.BoxGeometry(0.12, 1.6, 0.1), f.material); p.position.set(x, -at.h / 2 - 0.8, -0.07); G.add(p); }
    const p = this.pop = tex(1024, 800); p.t.generateMipmaps = false; p.t.minFilter = THREE.LinearFilter; this.float = new THREE.Mesh(new THREE.PlaneGeometry(1.9, 1.484), new THREE.MeshBasicMaterial({ map: p.t, transparent: true, depthTest: false, depthWrite: false, fog: false })); this.float.renderOrder = 20; this.float.visible = false;
    this.last = ''; this.fade = 0; this.tip = '';
  }
  board(s, best, found = 0, dt = 0.016) {
    this.wait = (this.wait || 0) - dt; if (this.wait > 0) return;      // painting this every frame would make a headset stutter
    const key = [s.score, best, found, s.combo.names.length, Math.round(s.combo.pts / 10)].join(); if (key === this.last) return; this.last = key; this.wait = 0.35;
    const { c, g, t } = this.sb; g.fillStyle = INK.night; g.fillRect(0, 0, c.width, c.height);
    g.fillStyle = INK.cream; g.font = `62px ${DISPLAY}`; g.textAlign = 'left'; g.fillText('Handplant', 40, 82);
    g.textAlign = 'right'; g.fillStyle = INK.mustard; g.font = `600 40px ${BODY}`; g.fillText(`${found} of 80 tricks`, 1160, 76);
    const row = (y, name, val, col) => { g.fillStyle = 'rgba(0,0,0,.28)'; g.fillRect(40, y, 1120, 82); g.textAlign = 'left'; g.fillStyle = INK.cream; g.font = `600 44px ${BODY}`; g.fillText(name, 64, y + 57); g.textAlign = 'right'; g.fillStyle = col; g.font = `700 64px ${BODY}`; g.fillText(val, 1138, y + 64); };
    const live = s.combo.open; row(112, 'Score', s.score.toLocaleString('en'), INK.white); row(204, live ? `Combo ×${Math.min(12, s.combo.names.length)}` : 'Combo', live ? (Math.round(s.combo.pts / 10) * 10).toLocaleString('en') : '–', INK.mustard); row(296, 'Best combo', best.toLocaleString('en'), INK.cream); t.needsUpdate = true;
  }
  say(big, small = '', tone = INK.white) { this.big = big; this.small = small; this.tone = tone; this.fade = 1.6; this.paint(); }
  setTip(t) { if (t !== this.tip) { this.tip = t; this.paint(); } }
  paint() {
    const { c, g, t } = this.pop; g.clearRect(0, 0, c.width, c.height); g.textAlign = 'center'; g.lineJoin = 'round';
    const line = (txt, y, font, col, w) => { g.font = font; g.lineWidth = w; g.strokeStyle = 'rgba(27,32,54,.92)'; g.strokeText(txt, 512, y, 980); g.fillStyle = col; g.fillText(txt, 512, y, 980); };
    if (this.fade > 0 && this.big) { line(this.big, 118, `104px ${DISPLAY}`, this.tone, 18); if (this.small) line(this.small, 190, `700 52px ${BODY}`, INK.mustard, 12); }
    if (this.tip) this.tip.split('\n').forEach((l, i) => line(l, 660 + i * 74, `600 62px ${BODY}`, INK.white, 15)); t.needsUpdate = true;
  }
  tick(dt) { if (this.fade > 0) { this.fade -= dt; if (this.fade <= 0) this.paint(); } }
}

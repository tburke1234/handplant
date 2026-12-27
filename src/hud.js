// Words inside the world: the pool scoreboard on the wall, and the line of text
// that floats ahead of you in the headset.
import * as THREE from '../vendor/three.module.min.js';
import { INK } from './scene.js';
const DISPLAY = '"Shrikhand", "Cooper Black", serif', BODY = '"Outfit", "Avenir Next", sans-serif';
const tex = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return { c, g: c.getContext('2d'), t }; };

export class Hud {
  constructor(scene, at) {
    const s = this.sb = tex(1200, 400), m = new THREE.Mesh(new THREE.PlaneGeometry(at.w, at.h), new THREE.MeshBasicMaterial({ map: s.t, fog: false })); m.position.set(at.x, at.y, at.z); scene.add(m);
    const f = new THREE.Mesh(new THREE.BoxGeometry(at.w + 0.24, at.h + 0.24, 0.12), new THREE.MeshLambertMaterial({ color: INK.white })); f.position.set(at.x, at.y, at.z - 0.07); scene.add(f);
    const p = this.pop = tex(1024, 512); this.float = new THREE.Mesh(new THREE.PlaneGeometry(1.9, 0.95), new THREE.MeshBasicMaterial({ map: p.t, transparent: true, depthTest: false, depthWrite: false, fog: false })); this.float.renderOrder = 20; this.float.visible = false;
    this.last = ''; this.fade = 0; this.tip = '';
  }
  board(s, best) {
    const key = [s.score, best, s.duckCount, s.combo.names.length, Math.round(s.combo.pts / 10)].join(); if (key === this.last) return; this.last = key;
    const { c, g, t } = this.sb; g.fillStyle = INK.teal; g.fillRect(0, 0, c.width, c.height);
    g.fillStyle = INK.cream; g.font = `62px ${DISPLAY}`; g.textAlign = 'left'; g.fillText('Handplant', 40, 82);
    g.textAlign = 'right'; for (let i = 0; i < 12; i++) { g.fillStyle = i < s.duckCount ? INK.mustard : 'rgba(243,230,208,.18)'; g.beginPath(); g.arc(1150 - i * 46, 62, 15, 0, 7); g.fill(); }
    const row = (y, name, val, col) => { g.fillStyle = 'rgba(0,0,0,.28)'; g.fillRect(40, y, 1120, 82); g.textAlign = 'left'; g.fillStyle = INK.cream; g.font = `600 44px ${BODY}`; g.fillText(name, 64, y + 57); g.textAlign = 'right'; g.fillStyle = col; g.font = `700 64px ${BODY}`; g.fillText(val, 1138, y + 64); };
    const live = s.combo.open; row(112, 'Score', s.score.toLocaleString('en'), INK.white); row(204, live ? `Combo ×${Math.min(10, s.combo.names.length)}` : 'Combo', live ? (Math.round(s.combo.pts / 10) * 10).toLocaleString('en') : '–', INK.mustard); row(296, 'Best combo', best.toLocaleString('en'), INK.cream); t.needsUpdate = true;
  }
  say(big, small = '', tone = INK.white) { this.big = big; this.small = small; this.tone = tone; this.fade = 1.6; this.paint(); }
  setTip(t) { if (t !== this.tip) { this.tip = t; this.paint(); } }
  paint() {
    const { c, g, t } = this.pop; g.clearRect(0, 0, c.width, c.height); g.textAlign = 'center'; g.lineJoin = 'round';
    const line = (txt, y, font, col, w) => { g.font = font; g.lineWidth = w; g.strokeStyle = 'rgba(15,60,68,.92)'; g.strokeText(txt, 512, y, 980); g.fillStyle = col; g.fillText(txt, 512, y, 980); };
    if (this.fade > 0 && this.big) { line(this.big, 118, `104px ${DISPLAY}`, this.tone, 18); if (this.small) line(this.small, 190, `700 52px ${BODY}`, INK.mustard, 12); }
    if (this.tip) this.tip.split('\n').forEach((l, i) => line(l, 400 + i * 74, `600 62px ${BODY}`, INK.white, 15)); t.needsUpdate = true;
  }
  tick(dt) { if (this.fade > 0) { this.fade -= dt; if (this.fade <= 0) this.paint(); } }
}

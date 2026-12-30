// Every sound is synthesised, so there is nothing to download.
import { Music } from './music.js?v=21';
export class Sound {
  constructor(ctx, dest = ctx.destination) {
    this.c = ctx; this.out = ctx.createGain(); this.out.gain.value = 0.9; const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -14; this.sea = ctx.createBiquadFilter(); this.sea.type = 'lowpass'; this.sea.frequency.value = 20000; this.out.connect(this.sea).connect(comp).connect(dest);
    const n = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate), d = n.getChannelData(0); let s = 1; for (let i = 0; i < d.length; i++) { s = (s * 16807) % 2147483647; d[i] = s / 1073741823 - 1; } this.noise = n;
    const loop = (type, f, q) => { const b = ctx.createBufferSource(), fl = ctx.createBiquadFilter(), g = ctx.createGain(); b.buffer = n; b.loop = true; fl.type = type; fl.frequency.value = f; fl.Q.value = q; g.gain.value = 0; b.connect(fl).connect(g).connect(this.out); b.start(); return { fl, g, b }; };
    this.rollA = loop('lowpass', 300, 0.8); this.rollB = loop('bandpass', 900, 0.7); this.wind = loop('bandpass', 500, 0.5); this.grindA = loop('bandpass', 2300, 5); this.grindB = loop('bandpass', 3900, 9); this.scrape = loop('bandpass', 1500, 1.4);
    // the sea has a voice of its own: a deep part, a hissing part, the side it comes from, and an echo for inside the barrel
    this.side = ctx.createStereoPanner ? ctx.createStereoPanner() : ctx.createGain(); this.side.connect(this.out); this.deep = loop('lowpass', 200, 0.7); this.fizz = loop('bandpass', 900, 0.5); for (const l of [this.deep, this.fizz]) { l.g.disconnect(); l.g.connect(this.side); }
    this.hall = ctx.createGain(); this.hall.gain.value = 0; const wait = ctx.createDelay(0.5), back = ctx.createGain(), dull = ctx.createBiquadFilter(); wait.delayTime.value = 0.083; back.gain.value = 0.52; dull.type = 'lowpass'; dull.frequency.value = 1300; this.out.connect(this.hall).connect(wait).connect(dull).connect(this.sea); dull.connect(back).connect(wait);
    this.music = ctx.createGain(); this.music.gain.value = 0.3; this.music.connect(this.out); this.note = 0; this.tune = new Music(this);
  }
  env(g, t, a, peak, d) { g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(peak, t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + a + d); }
  hiss(t, type, f, q, vol, d, to, a = 0.002) { const b = this.c.createBufferSource(), fl = this.c.createBiquadFilter(), g = this.c.createGain(); b.buffer = this.noise; b.loop = true; fl.type = type; fl.frequency.setValueAtTime(f, t); if (to) fl.frequency.exponentialRampToValueAtTime(to, t + d); fl.Q.value = q; this.env(g, t, a, vol, d); b.connect(fl).connect(g).connect(this.out); b.start(t, (t * 0.37) % 1.5); b.stop(t + a + d + 0.05); }
  tone(t, type, f, to, vol, d, a = 0.003, out = this.out) { const o = this.c.createOscillator(), g = this.c.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); if (to !== f) o.frequency.exponentialRampToValueAtTime(to, t + d); this.env(g, t, a, vol, d); o.connect(g).connect(out); o.start(t); o.stop(t + d + a + 0.05); }
  // a duck. A low buzzing throat behind a mouth that opens wide and snaps shut: "kw", "aaa", "k"
  quack(t, v = 1, f = 1) {
    const c = this.c, D = 0.21, o = c.createOscillator(), o2 = c.createOscillator(), mix = c.createGain(), out = c.createGain(), end = t + D + 0.05; o.type = o2.type = 'sawtooth'; mix.gain.value = 0.5;
    for (const [k, d] of [[o, 1], [o2, 1.018]]) { const F = k.frequency; F.setValueAtTime(168 * f * d, t); F.linearRampToValueAtTime(186 * f * d, t + 0.04); for (let i = 1; i <= 8; i++) F.linearRampToValueAtTime((186 - 6.5 * i + (i % 2 ? 5 : -5)) * f * d, t + 0.04 + i * 0.021); k.connect(mix); k.start(t); k.stop(end); }      // the wobble in the pitch is what makes it hoarse
    for (const [closed, open, shut, q, a] of [[330, 740, 560, 3.5, 1.5], [720, 1480, 1250, 5, 1.25], [1900, 2350, 2100, 6, 0.7], [3000, 3300, 3200, 6, 0.22]]) { const b = c.createBiquadFilter(), g = c.createGain(); b.type = 'bandpass'; b.Q.value = q; const F = b.frequency; F.setValueAtTime(closed, t); F.exponentialRampToValueAtTime(open, t + 0.05); F.setValueAtTime(open, t + D * 0.7); F.exponentialRampToValueAtTime(shut, t + D); g.gain.value = a; mix.connect(b).connect(g).connect(out); }
    const e = out.gain; e.setValueAtTime(0.0001, t); e.linearRampToValueAtTime(0.7 * v, t + 0.018); e.linearRampToValueAtTime(1.35 * v, t + 0.055); e.linearRampToValueAtTime(1.2 * v, t + D * 0.72); e.linearRampToValueAtTime(0.0001, t + D); out.connect(this.out); this.hiss(t + D - 0.012, 'bandpass', 1500, 1.5, 0.05 * v, 0.03);
  }
  // the crash of a wave, from a knee-high one (a short soft fizz) to a tsunami (it cracks, booms, and rumbles on and on)
  crash(t, p, big, pan) {
    const keep = this.out, k = Math.max(0, Math.min(1, (big - 0.4) / 3.6)), r = Math.sqrt(k), L = 0.7 + 1.25 * big ** 0.85, v = p * (0.3 + 0.7 * r); if (this.c.createStereoPanner) { const s = this.c.createStereoPanner(); s.pan.value = Math.max(-0.85, Math.min(0.85, pan || 0)); s.connect(keep); this.out = s; }
    this.hiss(t, 'bandpass', 2300 - 1500 * r, 0.55, 0.62 * v, 0.55 * L, 900 - 640 * r, 0.02 + 0.05 * r); this.hiss(t + 0.08 + 0.25 * r, 'highpass', 3200 - 900 * r, 0.5, p * (0.12 + 0.1 * r), L, 0, 0.06 + 0.2 * r);
    if (big > 0.75) { this.hiss(t, 'lowpass', 1100 - 500 * r, 0.6, 1.0 * v, 0.8 * L, 170 - 90 * r, 0.03); this.tone(t, 'sine', 96 - 40 * r, 40 - 14 * r, 0.85 * v, 0.35 + 0.5 * L * r, 0.01); }
    if (big > 1.6) { for (let i = 1; i < 2 + big; i++) { const w = t + i * (0.16 + 0.11 * big) + (i * 0.37 % 0.13), f = v * 0.8 / (0.6 + i * 0.55); this.tone(w, 'sine', 62 - 18 * k, 27, f, 0.9 + 0.5 * k, 0.05); this.hiss(w, 'lowpass', 420, 0.7, f, 1.2 + k, 70, 0.06); } }
    if (big > 3) { this.hiss(t + 0.5, 'lowpass', 190, 0.9, 0.9 * p, 5.5, 55, 0.8); this.tone(t, 'triangle', 44, 24, 0.8 * p, 2.6, 0.04); } this.out = keep;
  }
  event(e, t = this.c.currentTime) {
    const p = e.power ?? 0.6;
    switch (e.type) {
      case 'slap': this.hiss(t, 'lowpass', 1400, 0.7, 0.25 + p * 0.5, 0.07); this.hiss(t, 'highpass', 2600, 0.6, 0.12 * p + 0.03, 0.03); this.tone(t, 'sine', 170, 80, 0.3 * p + 0.06, 0.09); break;
      case 'tap': this.hiss(t, 'lowpass', 900, 0.7, 0.10 + p * 0.3, 0.05); this.tone(t, 'sine', 210, 120, 0.05 + p * 0.12, 0.05); break;
      case 'pop': this.tone(t, 'triangle', 330, 120, 0.75, 0.1); this.hiss(t, 'bandpass', 1700, 1.2, 0.8, 0.06); this.hiss(t + 0.01, 'highpass', 3500, 0.7, 0.25, 0.04); break;
      case 'land': for (const k of [0, 0.022]) { this.hiss(t + k, 'bandpass', 1150 - k * 9000, 1.1, 0.35 + p * 0.55, 0.075); this.tone(t + k, 'triangle', 210, 75, 0.35 + p * 0.4, 0.11); } break;
      case 'bump': this.tone(t, 'triangle', 150, 70, 0.25 * p + 0.06, 0.09); this.hiss(t, 'bandpass', 900, 1, 0.3 * p, 0.05); break;
      case 'flip': this.hiss(t, 'bandpass', 700, 1.6, 0.26, 0.3, 2400); break;
      case 'catch': this.hiss(t, 'bandpass', 1500, 2, 0.4, 0.045); this.tone(t, 'triangle', 260, 170, 0.22, 0.05); break;
      case 'grab': this.hiss(t, 'lowpass', 900, 0.8, 0.35, 0.05); break;
      case 'plant': this.tone(t, 'sine', 392, 392, 0.16, 0.5); this.tone(t + 0.07, 'sine', 587, 587, 0.14, 0.6); break;
      case 'grind': this.tone(t, 'square', 1240, 1180, 0.09, 0.2); this.hiss(t, 'bandpass', 2600, 3, 0.8, 0.12); break;
      case 'grindEnd': this.hiss(t, 'bandpass', 2000, 4, 0.35, 0.08); break;
      case 'bail': for (let i = 0; i < 6; i++) { const k = i * 0.085 + (i % 2) * 0.03; this.hiss(t + k, 'bandpass', 900 + i * 170, 1.2, 0.7 - i * 0.1, 0.07); this.tone(t + k, 'triangle', 240 - i * 18, 100, 0.4 - i * 0.06, 0.07); } break;
      case 'thud': this.tone(t, 'sine', 120, 48, 0.3 + p * 0.5, 0.16); this.hiss(t, 'lowpass', 600, 0.7, 0.3 * p + 0.1, 0.1); break;
      case 'clack': this.hiss(t, 'bandpass', 1300, 1.3, Math.min(0.7, 0.2 + p), 0.05); this.tone(t, 'triangle', 230, 110, Math.min(0.5, 0.1 + p * 0.6), 0.07); break;
      case 'leap': this.hiss(t, 'bandpass', 500, 1.2, 0.12 + p * 0.2, 0.18, 1500); break;
      case 'throw': case 'call': this.hiss(t, 'bandpass', 600, 1.4, 0.35, 0.3, 2200); break;
      case 'on': this.hiss(t, 'bandpass', 1200, 1.2, 0.5, 0.06); this.tone(t, 'triangle', 200, 90, 0.4, 0.1); break;
      case 'count': this.tone(t, 'triangle', 523, 523, 0.3, 0.16); break;
      case 'go': for (const f of [784, 1047]) this.tone(t, 'triangle', f, f, 0.26, 0.4); break;
      case 'crash': this.crash(t, p, e.big ?? 1, e.pan); break;
      case 'suck': this.hiss(t, 'bandpass', 1500, 0.8, 0.55, 5, 160, 1.4); this.hiss(t, 'lowpass', 260, 0.9, 0.7, 5.5, 60, 1.8); this.tone(t, 'sine', 58, 31, 0.4, 5, 1.2); for (let i = 0; i < 34; i++) this.hiss(t + 0.9 + i * 0.12 + (i * 0.61 % 0.09), 'bandpass', 1500 + (i * 631) % 2300, 6, 0.10 + (i * 0.37 % 0.09), 0.03); break;      // the sea drags the stones out with it
      case 'horn': for (const k of [0, 1.5]) for (const [f, v] of [[110, 0.2], [165, 0.13], [220, 0.09]]) { this.tone(t + k, 'sawtooth', f * 0.97, f, v * (0.5 + p * 0.6), 1.3, 0.12); this.tone(t + k, 'triangle', f, f, v, 1.4, 0.12); } this.hiss(t, 'lowpass', 150, 0.9, 0.7, 4, 70, 1); break;
      case 'spit': this.hiss(t, 'highpass', 1700, 0.6, 0.5 * p, 0.8, 0, 0.04); this.hiss(t, 'bandpass', 520, 0.9, 0.7 * p, 0.6, 1900, 0.05); break;
      case 'churn': { const b = e.big ?? 1, m = Math.min(1, 0.25 + b * 0.3); this.hiss(t, 'lowpass', 820 - 90 * b, 0.8, 1.0 * m, 0.6 + 0.9 * b, 170, 0.02); this.tone(t, 'sine', 90 - 10 * b, 34, 0.6 * m, 0.4 + 0.3 * b); if (b > 1.6) for (let i = 1; i < b * 2; i++) this.hiss(t + i * 0.3, 'lowpass', 380, 0.8, 0.7 * m, 0.5, 90, 0.08); for (let i = 0; i < 4 + b * 5; i++) this.tone(t + 0.25 + i * 0.13, 'sine', 180 + (i * 97) % 160, 420 + (i * 61) % 240, 0.09, 0.07); break; }
      case 'dive': this.hiss(t, 'lowpass', 1100, 0.7, 0.55, 0.5, 260); for (let i = 0; i < 5; i++) this.tone(t + 0.2 + i * 0.1, 'sine', 220 + (i * 83) % 150, 480, 0.07, 0.06); break;
      case 'paddle': this.hiss(t, 'bandpass', 760, 0.9, 0.3 * p + 0.08, 0.2, 420); this.hiss(t + 0.05, 'highpass', 2400, 0.5, 0.1 * p, 0.14); break;
      case 'gate': this.tone(t, 'triangle', 880, 880, 0.2, 0.12); this.tone(t + 0.07, 'triangle', 1319, 1319, 0.2, 0.22); break;
      case 'tag': this.tone(t, 'square', 220, 440, 0.16, 0.12); this.tone(t + 0.1, 'triangle', 660, 330, 0.3, 0.25); this.hiss(t, 'lowpass', 1400, 0.7, 0.4, 0.08); break;
      case 'shoot': this.tone(t, 'sawtooth', 900, 160, 0.26 * p, 0.14); this.hiss(t, 'bandpass', 1500, 1, 0.55 * p, 0.09, 500); this.tone(t, 'sine', 180, 60, 0.6 * p, 0.12); break;
      case 'boom': this.tone(t, 'sine', 150, 42, 0.75 * p, 0.26); this.hiss(t, 'lowpass', 1800, 0.7, 0.8 * p, 0.24, 200); break;
      case 'bounce': this.tone(t, 'sine', 330 - 90 * p, 150, 0.5 * p + 0.06, 0.13); this.hiss(t, 'lowpass', 1100, 0.7, 0.3 * p, 0.06); break;
      case 'gun': this.tone(t, 'square', 620, 110, 0.2 * p, 0.09); this.hiss(t, 'bandpass', 2400, 0.8, 0.8 * p, 0.07, 600); this.tone(t, 'sine', 190, 55, 0.7 * p, 0.13); break;
      case 'bow': this.tone(t, 'triangle', 330, 118, 0.5 * p, 0.2); this.tone(t, 'sine', 660, 230, 0.2 * p, 0.12); this.hiss(t, 'bandpass', 2600, 1.4, 0.4 * p, 0.26, 900); break;
      case 'swing': this.hiss(t, 'bandpass', 700, 1.6, 0.8 * p, 0.2, 2600); break;
      case 'clang': this.tone(t, 'triangle', 2093, 2060, 0.26 * p, 0.35); this.tone(t, 'triangle', 3136, 3090, 0.16 * p, 0.28); this.hiss(t, 'highpass', 4200, 0.7, 0.35 * p, 0.05); break;
      case 'thud': this.tone(t, 'sine', 210, 90, 0.5 * p, 0.09); this.hiss(t, 'lowpass', 1500, 0.8, 0.4 * p, 0.06); break;
      case 'hit': this.tone(t, 'triangle', 1175, 1175, 0.24, 0.08); this.tone(t + 0.05, 'triangle', 1568, 1568, 0.2, 0.12); break;
      case 'hurt': this.tone(t, 'sawtooth', 300, 90, 0.26, 0.25); this.hiss(t, 'lowpass', 900, 0.8, 0.5, 0.14); break;
      case 'win': [0, 4, 7, 12, 16].forEach((s, i) => { const f = 523 * 2 ** (s / 12); this.tone(t + i * 0.09, 'triangle', f, f, 0.24, 0.45); }); break;
      case 'lose': [7, 3, 0].forEach((s, i) => { const f = 330 * 2 ** (s / 12); this.tone(t + i * 0.14, 'triangle', f, f, 0.22, 0.35); }); break;
      case 'quack': break;      // waiting for a recording of a real one
      case 'logo': this.tune.logo(e.n, t); break;
      case 'duck': this.squeak(t, 1); this.squeak(t + 0.14, 1.25); break;
      case 'squeak': this.squeak(t, 1.1, 0.12); break;
      case 'trick': { const s = [0, 3, 5, 7, 10, 12, 15, 17, 19, 22]; const f = 392 * 2 ** (s[Math.min(this.note++, 9)] / 12); this.tone(t, 'triangle', f, f, 0.17, 0.22); this.tone(t, 'sine', f * 2, f * 2, 0.07, 0.3); break; }
      case 'bank': this.note = 0; [0, 4, 7, 12].forEach((s, i) => { const f = 523 * 2 ** (s / 12); this.tone(t + i * 0.055, 'triangle', f, f, 0.15, 0.25); }); break;
    }
  }
  squeak(t, k = 1, v = 0.3) { const o = this.c.createOscillator(), o2 = this.c.createOscillator(), fl = this.c.createBiquadFilter(), g = this.c.createGain(); o.type = 'sawtooth'; o2.type = 'square'; for (const x of [o, o2]) { x.frequency.setValueAtTime(420 * k, t); x.frequency.exponentialRampToValueAtTime(980 * k, t + 0.045); x.frequency.exponentialRampToValueAtTime(560 * k, t + 0.13); x.connect(fl); x.start(t); x.stop(t + 0.18); } fl.type = 'bandpass'; fl.frequency.value = 1500 * k; fl.Q.value = 2.2; this.env(g, t, 0.01, v, 0.13); fl.connect(g).connect(this.out); }
  ride(s, snow = false, sea = null, under = 0, t = this.c.currentTime) {
    this.sea.frequency.setTargetAtTime(under > 0 ? 340 : 20000, t, under > 0 ? 0.03 : 0.08);      // under water everything goes dull
    const set = (p, v) => p.setTargetAtTime(v, t, 0.03), v = s.speed, r = s.grounded ? Math.min(v / 7, 1) : 0, g = s.grind && !s.grind.stall ? 1 : 0;
    if (snow) { const e = Math.min(1, v / 14), c = Math.min(1, Math.abs(s.turnV || 0) * 0.5) * r; set(this.rollA.g.gain, r * 0.12); set(this.rollA.fl.frequency, 240 + v * 30); set(this.rollB.g.gain, r * (0.1 + 0.16 * e + 0.3 * c)); set(this.rollB.fl.frequency, 1700 + v * 90 - c * 500); }      // a soft hiss, louder when you carve
    else { set(this.rollA.g.gain, r * 0.55); set(this.rollA.fl.frequency, 160 + v * 70); set(this.rollB.g.gain, r * r * 0.24); set(this.rollB.fl.frequency, 600 + v * 130); }
    // breaking water: the bigger the wave, the deeper and louder, and further off you hear it. Air rushes past your ears, and the barrel rings
    const R = sea ? sea.r : 0, k = sea ? Math.min(1, Math.max(0, (sea.big - 0.4) / 3.6)) : 0; set(this.deep.g.gain, R * (0.22 + 1.1 * Math.sqrt(k)) + (sea ? 0.05 + sea.far * 0.7 : 0)); set(this.deep.fl.frequency, 380 - 230 * Math.sqrt(k) + R * 160); set(this.fizz.g.gain, R * (0.34 + 0.2 * k)); set(this.fizz.fl.frequency, 1900 - 1000 * k + R * 300); if (this.side.pan) set(this.side.pan, sea ? sea.pan : 0); set(this.hall.gain, sea ? sea.tube * 0.55 : 0);
    set(this.wind.fl.frequency, 380 + v * 42); set(this.wind.g.gain, Math.min(v / 10, 1.3) ** 2 * (snow || sea ? 0.2 : 0.12)); set(this.grindA.g.gain, g * 0.5); set(this.grindB.g.gain, g * 0.22); set(this.grindA.fl.frequency, 1700 + v * 180);
    const sc = s.slide ? 1.6 * Math.min(v / 5, 1) : s.hands.some(h => h.touch && !h.push) && v > 0.8 && !s.grind ? Math.min(v / 5, 1) : 0; set(this.scrape.g.gain, sc * 0.2);
  }
  // the tune that runs through everything, written a little ahead
  groove(until) { this.tune.play(until); }
}

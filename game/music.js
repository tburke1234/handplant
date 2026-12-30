// The tune: low, low, higher. Soft and slow: warm keys, a round bass, a little brush of drums. The logo plays the three notes, and the game carries on with them.
export const BEAT = 0.75, STEP = BEAT / 4, BAR = 16;      // 80 beats a minute, four steps to a beat
const hz = m => 440 * 2 ** ((m - 69) / 12), floor = Math.floor;
const LOW = [[41, 41, 48], [40, 40, 47], [38, 38, 45], [36, 36, 43], [41, 41, 48], [43, 43, 50], [45, 45, 52], [43, 43, 47]];      // the bass of each bar: twice the low note, then up
const KEYS = [[57, 60, 64, 67], [55, 59, 62, 67], [53, 57, 60, 64], [52, 55, 59, 62], [57, 60, 64, 67], [55, 59, 62, 64], [55, 60, 64, 67], [55, 59, 62, 65]];
// the same three notes far above, answering
const TUNE = [[0, 72, 3, 72, 6, 76], [2, 71, 5, 71, 8, 74], [0, 69, 3, 69, 6, 72], [4, 71, 8, 67], [0, 72, 3, 72, 6, 79], [2, 74, 5, 74, 8, 76], [0, 76, 3, 76, 6, 79, 12, 76], [4, 74, 8, 71]];
export class Music {
  constructor(sound) {
    const c = sound.c; this.s = sound; this.i = 0; this.next = null; this.out = c.createGain(); this.out.connect(sound.music); this.soft = c.createBiquadFilter(); this.soft.type = 'lowpass'; this.soft.frequency.value = 1500; this.soft.Q.value = 0.3; this.soft.connect(this.out);
    // a warm room round the notes, and a faint echo
    const n = Math.floor(c.sampleRate * 1.7), b = c.createBuffer(2, n, c.sampleRate); for (let k = 0; k < 2; k++) { const d = b.getChannelData(k), src = sound.noise.getChannelData(0); let l = 0; for (let i = 0; i < n; i++) { l += (src[(i + k * 7919) % src.length] - l) * (0.42 - 0.3 * i / n); d[i] = l * Math.exp(-i / n * 5.5) * Math.min(1, i / 500); } }
    this.room = c.createConvolver(); this.room.buffer = b; const w = c.createGain(); w.gain.value = 0.5; this.soft.connect(this.room).connect(w).connect(this.out); const wait = c.createDelay(1), back = c.createGain(), wet = c.createGain(); wait.delayTime.value = STEP * 3; back.gain.value = 0.3; wet.gain.value = 0.18; this.soft.connect(wait); wait.connect(back).connect(wait); wait.connect(wet).connect(this.out);
  }
  // one note that swells in and fades slowly, with no click at either end
  note(t, type, f, v, a, d, out = this.soft) { const c = this.s.c, o = c.createOscillator(), g = c.createGain(); o.type = type; o.frequency.value = f; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + a); g.gain.setTargetAtTime(0, t + a, d / 3.2); o.connect(g).connect(out); o.start(t); o.stop(t + a + d * 1.6); }
  keys(t, m, v = 1, d = 1.5) { const f = hz(m); this.note(t, 'sine', f, 0.26 * v, 0.014, d); this.note(t, 'sine', f * 1.003, 0.13 * v, 0.02, d * 1.1); this.note(t, 'sine', f * 2, 0.055 * v, 0.008, d * 0.5); this.note(t, 'sine', f * 5, 0.012 * v, 0.004, 0.16); }
  bass(t, m, v = 1, d = 0.8) { const f = hz(m); this.note(t, 'sine', f, 0.62 * v, 0.022, d, this.out); this.note(t, 'sine', f * 2, 0.17 * v, 0.022, d * 0.8, this.out); this.note(t, 'triangle', f * 2, 0.05 * v, 0.02, d * 0.5); }
  bell(t, m, v = 1, d = 1.4) { const f = hz(m); this.note(t, 'sine', f, 0.2 * v, 0.012, d); this.note(t, 'sine', f * 4, 0.022 * v, 0.004, d * 0.22); }
  pad(t, notes, v, d) { for (const m of notes) { this.note(t, 'triangle', hz(m) * 0.998, 0.045 * v, d * 0.35, d * 0.8); this.note(t, 'sine', hz(m) * 1.002, 0.05 * v, d * 0.35, d * 0.8); } }
  brush(t, f, q, v, a, d) { const c = this.s.c, b = c.createBufferSource(), l = c.createBiquadFilter(), g = c.createGain(); b.buffer = this.s.noise; b.loop = true; l.type = 'bandpass'; l.frequency.value = f; l.Q.value = q; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + a); g.gain.setTargetAtTime(0, t + a, d / 3); b.connect(l).connect(g).connect(this.out); b.start(t, (t * 0.71) % 1.4); b.stop(t + a + d * 1.7); }
  kick(t, v = 1) { this.s.tone(t, 'sine', 92, 46, 0.42 * v, 0.2, 0.006, this.out); }
  // the logo: low as the board starts to turn, low half way round, higher as the duck lands. n: which of the three
  logo(n, t = this.s.c.currentTime) {
    const L = this.loud ||= (() => { const g = this.s.c.createGain(); g.gain.value = 0.17; this.out.connect(g).connect(this.s.out); return g; })(), g = L.gain; g.cancelScheduledValues(t); g.setValueAtTime(0.17, t); if (n > 1) { g.setValueAtTime(0.17, t + 2.6); g.linearRampToValueAtTime(0, t + 3.4); }
    if (n < 2) { this.bass(t, 36, 1, 0.55); this.keys(t, 55, 1.1, 0.7); this.keys(t, 60, 1, 0.7); if (!n) this.brush(t, 1500, 0.6, 0.12, 0.85, 0.3); }
    else { this.bass(t, 43, 0.9, 2.2); for (const [i, m] of [60, 64, 67, 71, 74].entries()) this.keys(t + i * 0.028, m, 1, 2.8); this.bell(t + 0.12, 79, 1, 2.2); this.bell(t + 0.2, 83, 0.6, 2.2); }
  }
  // the game's own music, written a little ahead of time
  play(until) {
    if (this.next == null || this.next < this.s.c.currentTime - 0.3) this.next = this.s.c.currentTime + 0.03;
    while (this.next < until) {
      const n = this.i++, k = n % BAR, bar = floor(n / BAR), b = bar % 8, part = floor(bar / 8) % 4, t = this.next + (k % 2 ? STEP * 0.18 : 0), L = LOW[b], C = KEYS[b]; this.next += STEP;
      if (k === 0) this.bass(t, L[0], 1, 0.6); if (k === 3) this.bass(t, L[1], 0.85, 0.6); if (k === 6) this.bass(t, L[2], 0.95, 1.5);
      if (k === 0) { this.pad(t, C, 1, BEAT * 4); C.forEach((m, i) => this.keys(t + i * 0.018, m, 0.62, 1.9)); } if (k === 10 && part) C.slice(1).forEach((m, i) => this.keys(t + i * 0.014, m, 0.36, 1.1));
      if (part !== 0 || b > 3) { if (k === 0 || k === 10) this.kick(t, k ? 0.6 : 1); if (k === 4 || k === 12) this.brush(t, 1900, 0.7, 0.10, 0.006, 0.16); if (k % 2 === 0) this.brush(t, 6500, 0.8, k % 4 ? 0.035 : 0.02, 0.012, 0.05); }
      if (part === 1 || part === 3) { const T = TUNE[b]; for (let i = 0; i < T.length; i += 2) if (T[i] === k) this.bell(t, T[i + 1], part === 3 ? 0.8 : 1, 1.5); }
    }
  }
}

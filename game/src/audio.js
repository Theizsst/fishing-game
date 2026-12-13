// audio.js — every sound is synthesized with WebAudio. No audio files.

export class Sfx {
  constructor() {
    this.ctx = null;
    this.muted = false;
  }

  wake() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
      this.master = this.ctx.createGain();
      this.master.gain.value = 0.5;
      this.master.connect(this.ctx.destination);
      this.startWind();
    }
    if (this.ctx.state === 'suspended') this.ctx.resume();
  }

  startWind() {
    const ctx = this.ctx;
    const len = ctx.sampleRate * 2;
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    let last = 0;
    for (let i = 0; i < len; i++) {
      const white = Math.random() * 2 - 1;
      last = (last + 0.02 * white) / 1.02;
      data[i] = last * 3.2;
    }
    const src = ctx.createBufferSource();
    src.buffer = buf;
    src.loop = true;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 420;
    const gain = ctx.createGain();
    gain.gain.value = 0.05;
    const lfo = ctx.createOscillator();
    lfo.frequency.value = 0.07;
    const lfoGain = ctx.createGain();
    lfoGain.gain.value = 0.025;
    lfo.connect(lfoGain);
    lfoGain.connect(gain.gain);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.master);
    src.start();
    lfo.start();
  }

  tone(freq, dur, type = 'sine', vol = 0.2, slideTo = null, delay = 0) {
    if (!this.ctx || this.muted) return;
    const ctx = this.ctx;
    const t0 = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
    gain.gain.setValueAtTime(vol, t0);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(gain);
    gain.connect(this.master);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  }

  noise(dur, vol = 0.15, freq = 1200, delay = 0) {
    if (!this.ctx || this.muted) return;
    const ctx = this.ctx;
    const t0 = ctx.currentTime + delay;
    const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = freq;
    const gain = ctx.createGain();
    gain.gain.value = vol;
    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.master);
    src.start(t0);
  }

  cast() { this.noise(0.18, 0.1, 2400); this.tone(520, 0.16, 'sine', 0.08, 190, 0.1); }
  plip() { this.tone(740, 0.12, 'sine', 0.14, 240); this.noise(0.08, 0.05, 1800); }
  nibble() { this.tone(980, 0.07, 'triangle', 0.07, 700); }
  bite() {
    this.tone(1320, 0.14, 'triangle', 0.2, 880);
    this.noise(0.22, 0.16, 900);
  }
  hook() { this.tone(300, 0.18, 'square', 0.1, 620); this.noise(0.25, 0.18, 700); }
  reelClick() { this.noise(0.03, 0.05, 3200); }
  surge() { this.tone(140, 0.3, 'sawtooth', 0.08, 90); }
  snap() { this.noise(0.12, 0.25, 2600); this.tone(900, 0.3, 'sine', 0.12, 120, 0.03); }
  splash(big = false) {
    this.noise(big ? 0.55 : 0.3, big ? 0.3 : 0.16, 800);
    this.tone(big ? 220 : 330, 0.3, 'sine', 0.12, 90);
  }
  catchFanfare(rare = false) {
    const notes = rare ? [523, 659, 784, 1047, 1319] : [523, 659, 784, 1047];
    notes.forEach((n, i) => this.tone(n, 0.34, 'triangle', 0.16, null, i * 0.09));
    this.noise(0.4, 0.1, 5200, 0.05);
  }
  coin() { this.tone(1568, 0.1, 'square', 0.06); this.tone(2093, 0.18, 'square', 0.06, null, 0.07); }
  buy() { this.coin(); this.tone(784, 0.2, 'triangle', 0.12, null, 0.12); }
  denied() { this.tone(196, 0.22, 'square', 0.08, 147); }
  dawn() { [392, 523, 659, 784].forEach((n, i) => this.tone(n, 0.7, 'sine', 0.12, null, i * 0.22)); }
}

// Procedural audio: every sound is synthesized with the Web Audio API,
// so the game needs no external audio files (works offline / on GitHub Pages).

export class AudioManager {
  constructor(settings) {
    this.settings = settings;
    this.ctx = null;
    this.ambientNodes = [];
    this.chaseOn = false;
    this.chaseTimer = null;
    this.step = 0;
    this.mood = 'menu';
    this.breathGain = null;
    this.heartTimer = 0;
  }

  // Must be called from a user gesture.
  unlock() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
      const c = this.ctx;
      this.limiter = c.createDynamicsCompressor();
      this.limiter.threshold.value = -12; this.limiter.ratio.value = 8;
      this.master = c.createGain();
      this.music = c.createGain();
      this.sfx = c.createGain();
      this.music.connect(this.master); this.sfx.connect(this.master);
      this.master.connect(this.limiter); this.limiter.connect(c.destination);
      this.noiseBuf = this._makeNoise(2);
      this.applyVolumes();
      this._startBreath();
    }
    if (this.ctx.state === 'suspended') this.ctx.resume();
  }

  applyVolumes() {
    if (!this.ctx) return;
    const s = this.settings;
    const t = this.ctx.currentTime;
    this.master.gain.setTargetAtTime(s.mute ? 0 : s.master * 0.8, t, 0.05);
    this.music.gain.setTargetAtTime(s.music * 0.6, t, 0.05);
    this.sfx.gain.setTargetAtTime(s.sfx, t, 0.05);
  }

  _makeNoise(sec) {
    const c = this.ctx, len = c.sampleRate * sec;
    const buf = c.createBuffer(1, len, c.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    return buf;
  }

  _env(g, t, a, peak, dcy) {
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(Math.max(peak, 0.0002), t + a);
    g.gain.exponentialRampToValueAtTime(0.0001, t + a + dcy);
  }

  tone(freq, dur = 0.2, type = 'sine', vol = 0.2, when = 0, dest = null, slideTo = null) {
    if (!this.ctx) return;
    const c = this.ctx, t = c.currentTime + when;
    const o = c.createOscillator(), g = c.createGain();
    o.type = type; o.frequency.setValueAtTime(freq, t);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
    this._env(g, t, 0.01, vol, dur);
    o.connect(g); g.connect(dest || this.sfx);
    o.start(t); o.stop(t + dur + 0.05);
  }

  noise(dur = 0.1, vol = 0.2, freq = 1000, q = 1, type = 'bandpass', when = 0, dest = null, freqTo = null) {
    if (!this.ctx) return;
    const c = this.ctx, t = c.currentTime + when;
    const src = c.createBufferSource(); src.buffer = this.noiseBuf;
    src.playbackRate.value = 0.8 + Math.random() * 0.4;
    const f = c.createBiquadFilter(); f.type = type; f.frequency.setValueAtTime(freq, t); f.Q.value = q;
    if (freqTo) f.frequency.exponentialRampToValueAtTime(freqTo, t + dur);
    const g = c.createGain(); this._env(g, t, 0.005, vol, dur);
    src.connect(f); f.connect(g); g.connect(dest || this.sfx);
    src.start(t, Math.random()); src.stop(t + dur + 0.1);
  }

  // ---------- Ambience ----------
  setMood(mood) {
    if (!this.ctx) { this.mood = mood; return; }
    if (this.mood === mood && this.ambientNodes.length) return;
    this.mood = mood;
    this._stopAmbient();
    const c = this.ctx, t = c.currentTime;
    const base = { menu: 55, playground: 49, forest: 43.6, factory: 41.2, arena: 46.2, victory: 65.4 }[mood] || 49;
    const g = c.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.35, t + 2);
    const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 500;
    f.connect(g); g.connect(this.music);
    const nodes = [g, f];
    [1, 1.5, 2.003, 3.01].forEach((m, i) => {
      const o = c.createOscillator(); o.type = i === 0 ? 'sawtooth' : 'triangle';
      o.frequency.value = base * m; o.detune.value = (i - 1.5) * 7;
      const og = c.createGain(); og.gain.value = [0.18, 0.1, 0.07, 0.04][i];
      const lfo = c.createOscillator(); lfo.frequency.value = 0.07 + i * 0.05;
      const lg = c.createGain(); lg.gain.value = og.gain.value * 0.6;
      lfo.connect(lg); lg.connect(og.gain);
      o.connect(og); og.connect(f); o.start(); lfo.start();
      nodes.push(o, og, lfo, lg);
    });
    // wind
    const w = c.createBufferSource(); w.buffer = this.noiseBuf; w.loop = true;
    const wf = c.createBiquadFilter(); wf.type = 'bandpass'; wf.frequency.value = mood === 'factory' ? 180 : 420; wf.Q.value = 0.7;
    const wg = c.createGain(); wg.gain.value = mood === 'menu' ? 0.05 : 0.08;
    const wl = c.createOscillator(); wl.frequency.value = 0.11; const wlg = c.createGain(); wlg.gain.value = 0.05;
    wl.connect(wlg); wlg.connect(wg.gain);
    w.connect(wf); wf.connect(wg); wg.connect(this.music); w.start(); wl.start();
    nodes.push(w, wf, wg, wl, wlg);
    this.ambientNodes = nodes;
    clearInterval(this.eventTimer);
    this.eventTimer = setInterval(() => this._ambientEvent(), 3500);
  }

  _stopAmbient() {
    const t = this.ctx ? this.ctx.currentTime : 0;
    this.ambientNodes.forEach(n => { try { if (n.gain) n.gain.setTargetAtTime(0, t, 0.4); if (n.stop) n.stop(t + 1.5); } catch (e) {} });
    this.ambientNodes = [];
  }

  _ambientEvent() {
    if (!this.ctx || Math.random() < 0.45) return;
    const m = this.mood;
    if (m === 'forest') { // owl
      this.tone(420, 0.35, 'sine', 0.05, 0, this.music, 360); this.tone(400, 0.5, 'sine', 0.05, 0.45, this.music, 340);
    } else if (m === 'factory') { // distant clank + hiss
      this.noise(0.15, 0.12, 2500, 6, 'bandpass', 0, this.music); this.tone(110, 0.3, 'square', 0.03, 0.02, this.music, 80);
      if (Math.random() < 0.5) this.noise(0.8, 0.05, 4000, 0.5, 'highpass', 0.3, this.music);
    } else if (m === 'playground' || m === 'menu') { // creaky swing
      this.tone(700 + Math.random() * 200, 0.4, 'sawtooth', 0.015, 0, this.music, 500);
    } else if (m === 'arena') {
      this.tone(98, 0.8, 'triangle', 0.05, 0, this.music, 92); this.tone(147, 0.8, 'triangle', 0.03, 0.2, this.music, 139);
    }
  }

  // ---------- Chase music ----------
  setChase(on) {
    if (!this.ctx || on === this.chaseOn) return;
    this.chaseOn = on;
    clearInterval(this.chaseTimer);
    if (on) {
      this.step = 0;
      const bpm = 150, stepDur = 60 / bpm / 4;
      const bass = [55, 0, 55, 55, 65.4, 0, 55, 0, 58.3, 0, 58.3, 58.3, 49, 0, 51.9, 0];
      const lead = [440, 0, 0, 466, 0, 0, 523, 0, 440, 0, 0, 415, 0, 0, 392, 0];
      this.chaseTimer = setInterval(() => {
        const i = this.step++ % 16;
        if (bass[i]) this.tone(bass[i], stepDur * 1.6, 'sawtooth', 0.13, 0, this.music);
        if (i % 4 === 0) this.noise(0.08, 0.18, 90, 1, 'lowpass', 0, this.music);
        if (i % 4 === 2) this.noise(0.05, 0.06, 6000, 1, 'highpass', 0, this.music);
        if (lead[i] && Math.floor(this.step / 16) % 2 === 1) this.tone(lead[i], stepDur * 2, 'square', 0.035, 0, this.music);
      }, stepDur * 1000);
    }
  }

  // ---------- Breathing (monster nearby) ----------
  _startBreath() {
    const c = this.ctx;
    const src = c.createBufferSource(); src.buffer = this.noiseBuf; src.loop = true;
    const f = c.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 600; f.Q.value = 1.5;
    const g = c.createGain(); g.gain.value = 0;
    const lfo = c.createOscillator(); lfo.frequency.value = 0.6; const lg = c.createGain(); lg.gain.value = 0;
    lfo.connect(lg); lg.connect(g.gain);
    src.connect(f); f.connect(g); g.connect(this.sfx); src.start(); lfo.start();
    this.breathGain = g; this.breathLfo = lg;
  }

  setMonsterProximity(p, chasing) { // p 0..1
    if (!this.ctx || !this.breathGain) return;
    const v = this.settings.scarySounds ? Math.max(0, p) * (chasing ? 0.12 : 0.07) : 0;
    const t = this.ctx.currentTime;
    this.breathGain.gain.setTargetAtTime(v * 0.5, t, 0.3);
    this.breathLfo.gain.setTargetAtTime(v * 0.5, t, 0.3);
  }

  heartbeat(intensity) {
    this.tone(55, 0.12, 'sine', 0.25 * intensity); this.tone(50, 0.14, 'sine', 0.2 * intensity, 0.18);
  }

  // ---------- SFX ----------
  footstep(surface, running) {
    const v = running ? 0.16 : 0.09;
    const map = { grass: [900, 1.2], mud: [350, 2], sand: [1800, 0.8], ice: [3000, 4], wood: [500, 3], stone: [1500, 2], metal: [2200, 8], rubber: [400, 1] };
    const [f, q] = map[surface] || [800, 1];
    this.noise(0.07, v, f, q);
    if (surface === 'metal' || surface === 'wood') this.tone(f / 6, 0.06, 'triangle', v * 0.4);
    if (surface === 'mud') this.noise(0.12, v * 0.6, 200, 4, 'bandpass', 0.03);
  }
  jump() { this.tone(300, 0.15, 'sine', 0.08, 0, null, 520); }
  land() { this.noise(0.1, 0.15, 300, 1, 'lowpass'); }
  click() { this.tone(900, 0.05, 'square', 0.04); }
  hover() { this.tone(1300, 0.03, 'sine', 0.02); }
  token() { [880, 1175, 1568].forEach((f, i) => this.tone(f, 0.18, 'triangle', 0.1, i * 0.07)); }
  success() { [523, 659, 784, 1047].forEach((f, i) => this.tone(f, 0.25, 'triangle', 0.12, i * 0.1)); }
  fail() { this.tone(220, 0.25, 'square', 0.06, 0, null, 160); }
  door() { this.noise(1.2, 0.15, 200, 2, 'bandpass', 0, null, 600); this.tone(70, 1.2, 'sawtooth', 0.05, 0, null, 90); }
  lever() { this.tone(180, 0.08, 'square', 0.08); this.noise(0.2, 0.15, 800, 3, 'bandpass', 0.08); this.tone(90, 0.2, 'triangle', 0.12, 0.12); }
  scrape(v = 1) { this.noise(0.16, 0.05 * v, 260, 1.5, 'bandpass'); this.tone(55, 0.12, 'triangle', 0.02 * v); }
  push() { this.noise(0.25, 0.08, 250, 1, 'lowpass'); }
  whoosh() { this.noise(0.35, 0.12, 400, 2, 'bandpass', 0, null, 2500); }
  thud(v = 0.2) { this.tone(80, 0.25, 'sine', v, 0, null, 40); this.noise(0.1, v * 0.5, 200, 1, 'lowpass'); }
  boing() { this.tone(200, 0.4, 'sine', 0.15, 0, null, 600); }
  squish() { this.noise(0.25, 0.15, 500, 4, 'bandpass', 0, null, 150); }
  hide() { this.noise(0.3, 0.12, 1200, 1, 'bandpass'); this.tone(160, 0.1, 'triangle', 0.05, 0.1); }
  achievement() { [784, 988, 1175, 1568].forEach((f, i) => this.tone(f, 0.3, 'sine', 0.09, i * 0.08)); }
  alert() {
    this.tone(660, 0.12, 'square', 0.1); this.tone(880, 0.25, 'square', 0.1, 0.12);
    if (this.settings.scarySounds) this.tone(70, 0.6, 'sawtooth', 0.12, 0.05, null, 50);
  }
  suspicious() { this.tone(500, 0.12, 'triangle', 0.08); this.tone(600, 0.2, 'triangle', 0.08, 0.14); }
  monsterStep(dist, heavy) {
    if (dist > 28) return;
    const v = Math.max(0, 1 - dist / 28) * (heavy ? 0.35 : 0.18);
    this.tone(heavy ? 45 : 70, 0.18, 'sine', v, 0, null, heavy ? 30 : 50);
  }
  growl() {
    if (!this.settings.scarySounds) { this.boing(); return; }
    this.tone(90, 0.9, 'sawtooth', 0.1, 0, null, 60); this.noise(0.9, 0.1, 300, 2, 'bandpass');
  }
  jumpscare(level) {
    if (level === 'off') { this.boing(); return; }
    if (level === 'gentle' || !this.settings.scarySounds) {
      this.tone(330, 0.15, 'square', 0.1); this.tone(247, 0.4, 'square', 0.1, 0.15, null, 180); this.boing();
      return;
    }
    this.noise(0.6, 0.35, 1200, 0.6, 'bandpass', 0, null, 300);
    this.tone(120, 0.8, 'sawtooth', 0.25, 0, null, 50);
    this.tone(600, 0.3, 'square', 0.1, 0.02, null, 200);
    this.tone(200, 0.5, 'sine', 0.15, 0.5, null, 700);
  }
  victory() {
    const n = [523, 659, 784, 1047, 784, 1047, 1319];
    n.forEach((f, i) => { this.tone(f, 0.35, 'triangle', 0.12, i * 0.15); this.tone(f / 2, 0.35, 'sine', 0.08, i * 0.15); });
    this.tone(1568, 1.2, 'triangle', 0.1, n.length * 0.15);
  }
}

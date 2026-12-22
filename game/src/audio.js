// Synthesized sound: engine hum that follows speed, item chimes, drift
// squeal, countdown beeps and a little pentatonic harbour melody. No files.
export class SoundBank {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.noteTimer = 0;
    this.noteIndex = 0;
  }

  unlock() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    this.master = this.ctx.createGain();
    this.master.gain.value = 0.5;
    this.master.connect(this.ctx.destination);
    // two-oscillator engine, pitch and growl follow the player's speed
    this.engineOsc = this.ctx.createOscillator();
    this.engineOsc.type = 'sawtooth';
    this.engineSub = this.ctx.createOscillator();
    this.engineSub.type = 'square';
    this.engineFilter = this.ctx.createBiquadFilter();
    this.engineFilter.type = 'lowpass';
    this.engineFilter.frequency.value = 700;
    this.engineGain = this.ctx.createGain();
    this.engineGain.gain.value = 0;
    this.engineOsc.connect(this.engineFilter);
    this.engineSub.connect(this.engineFilter);
    this.engineFilter.connect(this.engineGain).connect(this.master);
    this.engineOsc.start();
    this.engineSub.start();
  }

  setMuted(m) {
    this.muted = m;
    if (this.master) this.master.gain.value = m ? 0 : 0.5;
  }

  engine(speedRatio, boosting) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const base = 62 + speedRatio * 175 + (boosting ? 38 : 0);
    this.engineOsc.frequency.setTargetAtTime(base, t, 0.06);
    this.engineSub.frequency.setTargetAtTime(base / 2, t, 0.06);
    this.engineFilter.frequency.setTargetAtTime(500 + speedRatio * 1500, t, 0.1);
    this.engineGain.gain.setTargetAtTime(0.028 + speedRatio * 0.05, t, 0.1);
  }

  tone(freq, dur = 0.16, type = 'sine', gain = 0.16, slide = 0) {
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    if (slide) osc.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), t + dur);
    g.gain.setValueAtTime(gain, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    osc.connect(g).connect(this.master);
    osc.start(t); osc.stop(t + dur + 0.02);
  }

  pickup() { this.tone(880, 0.12, 'triangle', 0.18); setTimeout(() => this.tone(1318, 0.18, 'triangle', 0.18), 70); }
  itemReady() { this.tone(1568, 0.22, 'triangle', 0.2); }
  boost() { this.tone(320, 0.5, 'sawtooth', 0.12, 720); }
  shieldUp() { this.tone(520, 0.3, 'sine', 0.16, 380); }
  spinOut() { this.tone(900, 0.55, 'square', 0.1, -760); }
  bump() { this.tone(120, 0.14, 'square', 0.14, -50); }
  countBeep(final) { this.tone(final ? 1046 : 523, final ? 0.55 : 0.22, 'square', 0.16); }
  lap() { [784, 988, 1175].forEach((f, i) => setTimeout(() => this.tone(f, 0.2, 'triangle', 0.18), i * 95)); }
  fanfare() { [523, 659, 784, 1046, 784, 1046].forEach((f, i) => setTimeout(() => this.tone(f, 0.34, 'triangle', 0.2), i * 150)); }

  // gentle harbour melody while racing, one plucked note at a time
  music(dt, racing) {
    if (!this.ctx || this.muted || !racing) return;
    this.noteTimer -= dt;
    if (this.noteTimer > 0) return;
    const scale = [523, 587, 659, 784, 880, 784, 659, 587, 440, 523, 587, 659];
    this.tone(scale[this.noteIndex % scale.length], 0.42, 'triangle', 0.045);
    this.noteIndex++;
    this.noteTimer = 0.34;
  }
}

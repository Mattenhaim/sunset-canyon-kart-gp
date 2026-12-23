// Sunset Canyon GP — tiny WebAudio synth: engine hum, pickups, fanfare.
// No audio assets; every sound is an oscillator started on first input.

export class Sfx {
  constructor() {
    this.ctx = null;
    this.engineOsc = null;
    this.engineGain = null;
  }

  ensure() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume();
      return;
    }
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
      this.engineOsc = this.ctx.createOscillator();
      this.engineOsc.type = 'sawtooth';
      this.engineGain = this.ctx.createGain();
      this.engineGain.gain.value = 0;
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 900;
      this.engineOsc.connect(filter).connect(this.engineGain).connect(this.ctx.destination);
      this.engineOsc.start();
    } catch {
      this.ctx = null;
    }
  }

  engine(speedPercent, boosting, racing) {
    if (!this.ctx || !this.engineOsc) return;
    const t = this.ctx.currentTime;
    const freq = 55 + speedPercent * 165 + (boosting ? 45 : 0);
    this.engineOsc.frequency.setTargetAtTime(freq, t, 0.06);
    this.engineGain.gain.setTargetAtTime(racing ? 0.028 + speedPercent * 0.03 : 0, t, 0.1);
  }

  tone(freq, dur, type = 'square', gain = 0.08, slideTo = null, delay = 0) {
    if (!this.ctx) return;
    const t0 = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
    g.gain.setValueAtTime(gain, t0);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(g).connect(this.ctx.destination);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  }

  play(event) {
    if (!this.ctx) return;
    switch (event) {
      case 'count': this.tone(440, 0.16, 'square', 0.09); break;
      case 'go': this.tone(880, 0.45, 'square', 0.11); break;
      case 'coin': this.tone(1320, 0.09, 'sine', 0.07); this.tone(1760, 0.14, 'sine', 0.06, null, 0.05); break;
      case 'pickup': this.tone(660, 0.1, 'triangle', 0.09, 990); break;
      case 'item': this.tone(880, 0.12, 'triangle', 0.09); this.tone(1174, 0.18, 'triangle', 0.09, null, 0.09); break;
      case 'boost': this.tone(220, 0.5, 'sawtooth', 0.07, 880); break;
      case 'shield': this.tone(520, 0.3, 'sine', 0.09, 1040); break;
      case 'comet': this.tone(1400, 0.35, 'sine', 0.07, 500); break;
      case 'hit': this.tone(160, 0.3, 'square', 0.1, 70); break;
      case 'spin': this.tone(700, 0.4, 'square', 0.07, 180); break;
      case 'lap': this.tone(784, 0.14, 'triangle', 0.09); this.tone(1046, 0.22, 'triangle', 0.09, null, 0.12); break;
      case 'finish':
        [523, 659, 784, 1046, 784, 1046].forEach((f, i) => this.tone(f, 0.34, 'triangle', 0.1, null, i * 0.17));
        break;
      default: break;
    }
  }
}

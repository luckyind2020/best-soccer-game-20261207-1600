// Stadium Strikers — all sound is synthesized with WebAudio, no audio files.
// Whistle, kick thump, crowd cheer and goal horn, each built from oscillators/noise.

export class SoundBank {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.cheerGain = null;
  }

  /** Lazily create the AudioContext on the first user gesture (autoplay policy). */
  ensure() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      this.ctx = new AC();
    }
    if (this.ctx.state === 'suspended') void this.ctx.resume();
    return true;
  }

  setMuted(muted) {
    this.muted = muted;
    if (this.ctx) void this.ctx.resume();
  }

  tone({ freq = 440, freqEnd = null, dur = 0.15, type = 'sine', gain = 0.2, delay = 0 }) {
    if (this.muted || !this.ensure()) return;
    const t0 = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (freqEnd) osc.frequency.exponentialRampToValueAtTime(Math.max(30, freqEnd), t0 + dur);
    g.gain.setValueAtTime(0, t0);
    g.gain.linearRampToValueAtTime(gain, t0 + 0.012);
    g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    osc.connect(g).connect(this.ctx.destination);
    osc.start(t0);
    osc.stop(t0 + dur + 0.05);
  }

  noise({ dur = 0.4, gain = 0.25, freq = 1200, delay = 0 }) {
    if (this.muted || !this.ensure()) return;
    const t0 = this.ctx.currentTime + delay;
    const len = Math.max(1, Math.floor(this.ctx.sampleRate * dur));
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = freq;
    filter.Q.value = 0.6;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(gain, t0);
    g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    src.connect(filter).connect(g).connect(this.ctx.destination);
    src.start(t0);
  }

  kick(power = 1) {
    // A low thump: sine dropping 160 -> 55 Hz, louder for harder kicks.
    this.tone({ freq: 165, freqEnd: 52, dur: 0.12, type: 'sine', gain: 0.28 * power + 0.08 });
    this.noise({ dur: 0.05, gain: 0.08 * power, freq: 900 });
  }

  whistle(kind = 'short') {
    // Pea-whistle: two detuned square-ish tones around 2.2 kHz with vibrato feel.
    const blasts = kind === 'fulltime' ? [[0, 0.22], [0.28, 0.22], [0.56, 0.5]] : [[0, 0.16]];
    for (const [delay, dur] of blasts) {
      this.tone({ freq: 2150, dur, type: 'triangle', gain: 0.12, delay });
      this.tone({ freq: 2280, dur, type: 'triangle', gain: 0.07, delay });
    }
  }

  cheer(big = false) {
    // Crowd roar: band-passed noise swell, longer and louder for a goal.
    this.noise({ dur: big ? 2.4 : 0.9, gain: big ? 0.34 : 0.16, freq: 950 });
    this.noise({ dur: big ? 1.8 : 0.6, gain: big ? 0.2 : 0.08, freq: 1700, delay: 0.08 });
  }

  goalHorn() {
    // Stadium air horn: stacked sawtooths a fifth apart.
    this.tone({ freq: 220, dur: 0.9, type: 'sawtooth', gain: 0.10 });
    this.tone({ freq: 330, dur: 0.9, type: 'sawtooth', gain: 0.08 });
    this.tone({ freq: 440, dur: 0.7, type: 'sawtooth', gain: 0.05, delay: 0.05 });
  }

  click() {
    this.tone({ freq: 740, dur: 0.05, type: 'square', gain: 0.05 });
  }

  /** Woodwork! A bright metallic ping when the ball strikes a post. */
  post() {
    this.tone({ freq: 1560, freqEnd: 1490, dur: 0.35, type: 'triangle', gain: 0.16 });
    this.tone({ freq: 2340, dur: 0.22, type: 'sine', gain: 0.07 });
    this.cheer(false);
  }

  /** Slide-tackle thud: low noise burst plus a body-check thump. */
  tackle() {
    this.noise({ dur: 0.18, gain: 0.22, freq: 420 });
    this.tone({ freq: 110, freqEnd: 48, dur: 0.16, type: 'sine', gain: 0.22 });
  }

  /** A rising terrace chant when momentum swings to Ember City. */
  chant() {
    for (let i = 0; i < 4; i++) {
      this.tone({ freq: 392 + (i % 2) * 98, dur: 0.22, type: 'triangle', gain: 0.05, delay: i * 0.24 });
    }
    this.noise({ dur: 1.1, gain: 0.07, freq: 800 });
  }
}

// Tiny sound effects for Emberhollow, all generated with WebAudio — no audio
// files, no network. The context is created lazily on the first user gesture,
// so the game never plays sound before the player has interacted.
export class SoundFX {
  constructor() {
    this.context = null;
    this.muted = false;
  }

  // Create (or resume) the audio context. Safe to call on every gesture.
  unlock() {
    if (this.muted) return;
    if (!this.context) {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      if (!AudioContext) return;
      this.context = new AudioContext();
    }
    if (this.context.state === 'suspended') void this.context.resume();
  }

  toggleMute() {
    this.muted = !this.muted;
    if (this.muted && this.context) void this.context.suspend();
    if (!this.muted && this.context) void this.context.resume();
    return this.muted;
  }

  // One short oscillator blip: frequency slides from `from` to `to` over
  // `duration` seconds, with a quick fade so clicks never pop.
  blip(from, to, duration, type, volume) {
    if (this.muted || !this.context || this.context.state !== 'running') return;
    const now = this.context.currentTime;
    const osc = this.context.createOscillator();
    const gain = this.context.createGain();
    osc.type = type || 'sine';
    osc.frequency.setValueAtTime(from, now);
    osc.frequency.exponentialRampToValueAtTime(Math.max(1, to), now + duration);
    gain.gain.setValueAtTime(volume || 0.12, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
    osc.connect(gain);
    gain.connect(this.context.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  chop() {
    this.blip(180, 90, 0.09, 'triangle', 0.16);
  }

  mine() {
    this.blip(320, 140, 0.08, 'square', 0.08);
  }

  pickup() {
    this.blip(520, 780, 0.12, 'sine', 0.12);
  }

  eat() {
    this.blip(300, 520, 0.14, 'sine', 0.12);
  }

  craft() {
    this.blip(440, 660, 0.1, 'triangle', 0.12);
    setTimeout(() => this.blip(660, 880, 0.12, 'triangle', 0.1), 90);
  }

  build() {
    this.blip(140, 70, 0.16, 'triangle', 0.16);
    setTimeout(() => this.blip(200, 90, 0.14, 'triangle', 0.12), 110);
  }

  hurt() {
    this.blip(220, 60, 0.22, 'sawtooth', 0.14);
  }

  wispDie() {
    this.blip(900, 180, 0.25, 'sine', 0.1);
  }

  dawn() {
    this.blip(392, 392, 0.18, 'sine', 0.1);
    setTimeout(() => this.blip(523, 523, 0.22, 'sine', 0.1), 160);
  }

  win() {
    [523, 659, 784, 1047].forEach((freq, i) => {
      setTimeout(() => this.blip(freq, freq, 0.25, 'triangle', 0.12), i * 150);
    });
  }

  lose() {
    [392, 330, 262, 196].forEach((freq, i) => {
      setTimeout(() => this.blip(freq, freq * 0.9, 0.3, 'triangle', 0.1), i * 180);
    });
  }
}

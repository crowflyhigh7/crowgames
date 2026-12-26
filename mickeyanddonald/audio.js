class SoundEngine {
  constructor() {
    this.ctx = null;
    this.muted = false;
  }

  unlock() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }
    if (this.ctx && this.ctx.state === "suspended") {
      this.ctx.resume().catch(() => {});
    }
  }

  toggleMute() {
    this.muted = !this.muted;
    return this.muted;
  }

  tone(freq, duration = 0.05, type = "square", volume = 0.06, delay = 0) {
    if (this.muted) return;
    this.unlock();
    if (!this.ctx) return;

    const now = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(volume, now + 0.005);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(gain);
    gain.connect(this.ctx.destination);

    osc.start(now);
    osc.stop(now + duration + 0.01);
  }

  tick() {
    this.tone(740, 0.018, "square", 0.02);
  }

  move() {
    this.tone(980, 0.028, "square", 0.045);
  }

  extinguish() {
    this.tone(1320, 0.045, "square", 0.065);
    this.tone(1760, 0.05, "square", 0.055, 0.035);
  }

  leakWarning() {
    this.tone(880, 0.045, "square", 0.045);
    this.tone(660, 0.045, "square", 0.045, 0.055);
  }

  leakBurst() {
    this.tone(520, 0.06, "square", 0.06);
    this.tone(390, 0.09, "square", 0.06, 0.07);
  }

  patchFix() {
    this.tone(1046, 0.04, "square", 0.06);
    this.tone(1568, 0.06, "square", 0.06, 0.045);
  }

  stageClear() {
    const notes = [1046, 1318, 1568, 2093];
    notes.forEach((f, i) => this.tone(f, 0.09, "square", 0.07, i * 0.085));
  }

  miss() {
    this.tone(440, 0.14, "sawtooth", 0.07, 0);
    this.tone(349, 0.16, "sawtooth", 0.07, 0.15);
    this.tone(262, 0.28, "sawtooth", 0.075, 0.32);
  }

  bonus300() {
    const notes = [1174, 1480, 1760, 2349, 1760, 2349];
    notes.forEach((f, i) => this.tone(f, 0.075, "square", 0.07, i * 0.075));
  }

  gameOver() {
    const notes = [523, 493, 440, 392, 330, 261];
    notes.forEach((f, i) => this.tone(f, 0.14, "square", 0.07, i * 0.14));
  }
}

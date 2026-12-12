// A little brushed-bass riff, door chime and soup bubbles, synthesized locally.
// No sound until the player explicitly turns it on.
export class Sound {
  constructor() {
    this.ctx = null;
    this.enabled = false;
    this.notes = new Set();
    this.lastBeat = -1;
    this.hiss = -Infinity;
  }
  async set(on) {
    this.enabled = on;
    if (!on) {
      this.hush();
      return false;
    }
    try {
      this.ctx ??= new (window.AudioContext || window.webkitAudioContext)();
      await this.ctx.resume();
      if (!this.enabled) return false;
      this.note(523, 0.12, 0.06, 659);
      this.note(784, 0.16, 0.045, 784, 0.085);
      return true;
    } catch {
      this.enabled = false;
      return false;
    }
  }
  note(freq, length = 0.13, volume = 0.05, end = freq, delay = 0, type = 'sine') {
    if (!this.enabled || !this.ctx || this.ctx.state !== 'running') return;
    const c = this.ctx,
      o = c.createOscillator(),
      v = c.createGain(),
      now = c.currentTime + delay;
    o.type = type;
    o.frequency.value = freq;
    o.frequency.exponentialRampToValueAtTime(end, now + length);
    v.gain.setValueAtTime(0.0001, now);
    v.gain.linearRampToValueAtTime(volume, now + 0.009);
    v.gain.exponentialRampToValueAtTime(0.0001, now + length);
    o.connect(v);
    v.connect(c.destination);
    this.notes.add(o);
    o.onended = () => {
      o.disconnect();
      v.disconnect();
      this.notes.delete(o);
    };
    o.start(now);
    o.stop(now + length + 0.01);
  }
  hush() {
    for (const n of this.notes) {
      try {
        n.stop();
      } catch {}
    }
    this.notes.clear();
    this.lastBeat = -1;
    this.hiss = -Infinity;
  }
  close() {
    this.note(740, 0.1, 0.055, 410);
  }
  step(t, spilt) {
    if (!this.enabled) return;
    const beat = Math.floor(t * 3.2);
    if (beat !== this.lastBeat && t < 10) {
      this.lastBeat = beat;
      const seq = [
        130.81, 196, 220, 196, 146.83, 196, 174.61, 164.81, 110, 164.81, 196, 174.61, 98, 146.83, 196,
        123.47,
      ];
      const tone = seq[beat % seq.length];
      this.note(tone, 0.24, 0.065, tone, 0, 'triangle');
      if (beat % 4 === 2) {
        this.note(tone * 2, 0.085, 0.027);
        this.note(tone * 3, 0.11, 0.018, tone * 3, 0.04);
      }
    }
    if (spilt && t - this.hiss > 0.1) {
      this.note(360, 0.115, 0.046, 135);
      this.hiss = t;
    }
  }
  cue() {
    this.note(840, 0.13, 0.063, 950);
  }
  end(ok) {
    this.hush();
    const notes = ok ? [523.25, 659, 784, 1046.5] : [392, 330, 294];
    notes.forEach((n, i) => this.note(n, 0.29, 0.058, n, i * 0.098));
  }
}

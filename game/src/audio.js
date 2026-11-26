// Aurora Pass — sound from oscillators alone, no audio files: a two-voice
// engine whose pitch and growl follow the throttle, wind that rises with
// airspeed, and small synthesized cues for rings, crashes and the win. The
// context is created lazily on the first pilot gesture (browsers insist),
// and every call is guarded so a silent machine never breaks the game.

export class AudioEngine {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.engineOsc = null;
    this.engineSub = null;
    this.engineFilter = null;
    this.engineGain = null;
    this.windGain = null;
  }

  ensure() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
      return;
    }
    try {
      const Ctor = window.AudioContext || window.webkitAudioContext;
      if (!Ctor) return;
      const ctx = new Ctor();
      this.ctx = ctx;
      this.master = ctx.createGain();
      this.master.gain.value = this.muted ? 0 : 0.9;
      this.master.connect(ctx.destination);

      // Engine: a sawtooth through a low-pass, plus a sine an octave down.
      this.engineOsc = ctx.createOscillator();
      this.engineOsc.type = 'sawtooth';
      this.engineSub = ctx.createOscillator();
      this.engineSub.type = 'sine';
      this.engineFilter = ctx.createBiquadFilter();
      this.engineFilter.type = 'lowpass';
      this.engineFilter.frequency.value = 420;
      this.engineGain = ctx.createGain();
      this.engineGain.gain.value = 0;
      this.engineOsc.connect(this.engineFilter);
      this.engineSub.connect(this.engineFilter);
      this.engineFilter.connect(this.engineGain);
      this.engineGain.connect(this.master);
      this.engineOsc.start();
      this.engineSub.start();

      // Wind: looped noise through a band-pass.
      const length = ctx.sampleRate * 1.5;
      const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < length; i++) data[i] = Math.random() * 2 - 1;
      const noise = ctx.createBufferSource();
      noise.buffer = buffer;
      noise.loop = true;
      const band = ctx.createBiquadFilter();
      band.type = 'bandpass';
      band.frequency.value = 640;
      band.Q.value = 0.6;
      this.windGain = ctx.createGain();
      this.windGain.gain.value = 0;
      noise.connect(band);
      band.connect(this.windGain);
      this.windGain.connect(this.master);
      noise.start();
    } catch {
      this.ctx = null;
    }
  }

  // Called every frame while flying; cheap parameter glides only.
  setEngine(throttle, speedRatio, running) {
    if (!this.ctx || !this.engineGain) return;
    const t = this.ctx.currentTime;
    const freq = 52 + throttle * 82;
    this.engineOsc.frequency.setTargetAtTime(freq, t, 0.08);
    this.engineSub.frequency.setTargetAtTime(freq / 2, t, 0.08);
    this.engineFilter.frequency.setTargetAtTime(360 + throttle * 950, t, 0.1);
    this.engineGain.gain.setTargetAtTime(running ? 0.028 + throttle * 0.05 : 0, t, 0.12);
    this.windGain.gain.setTargetAtTime(running ? speedRatio * speedRatio * 0.11 : 0, t, 0.15);
  }

  blip(freq, delay, duration, type = 'sine', gain = 0.12) {
    if (!this.ctx) return;
    try {
      const ctx = this.ctx;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = type;
      osc.frequency.value = freq;
      const start = ctx.currentTime + delay;
      g.gain.setValueAtTime(0, start);
      g.gain.linearRampToValueAtTime(gain, start + 0.015);
      g.gain.exponentialRampToValueAtTime(0.0001, start + duration);
      osc.connect(g);
      g.connect(this.master);
      osc.start(start);
      osc.stop(start + duration + 0.05);
    } catch { /* a failed cue is silence, not an error */ }
  }

  ringChime(centred) {
    this.blip(880, 0, 0.22);
    this.blip(centred ? 1568 : 1174, 0.07, 0.3);
  }

  thud() {
    this.blip(64, 0, 0.5, 'sine', 0.3);
    this.blip(41, 0.03, 0.7, 'triangle', 0.25);
  }

  fanfare() {
    const notes = [523, 659, 784, 1046];
    notes.forEach((freq, i) => this.blip(freq, i * 0.13, 0.34, 'triangle', 0.11));
  }

  toggleMute() {
    this.muted = !this.muted;
    if (this.ctx && this.master) {
      this.master.gain.setTargetAtTime(this.muted ? 0 : 0.9, this.ctx.currentTime, 0.03);
    }
    return this.muted;
  }
}

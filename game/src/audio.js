// Synthesized sound for Striker Sunset. Every effect is built with
// WebAudio oscillators and filtered noise — no audio files, no network.

function makeNoiseBuffer(ctx, seconds = 1) {
  const len = Math.max(1, Math.floor(ctx.sampleRate * seconds));
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
  return buf;
}

export const sound = {
  muted: false,
  _ctx: null,
  _master: null,
  _crowdGain: null,
  _crowdSrc: null,
  _unlocked: false,

  setMuted(m) {
    this.muted = !!m;
    if (this._master) this._master.gain.value = this.muted ? 0 : 0.9;
    // Silence the looping crowd bed at once too, so a mute during a swell
    // does not leave crowd noise audible through the master gain ramp.
    if (this._crowdGain) this._crowdGain.gain.value = this.muted ? 0 : 0.045;
    return this.muted;
  },
  get isMuted() { return this.muted; },

  unlock() {
    if (this._unlocked) { if (this._ctx && this._ctx.state === "suspended") this._ctx.resume(); return; }
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      this._ctx = new AC();
      this._master = this._ctx.createGain();
      this._master.gain.value = this.muted ? 0 : 0.9;
      this._master.connect(this._ctx.destination);
      this._unlocked = true;
      if (this._ctx.state === "suspended") this._ctx.resume();
    } catch (e) { /* audio unavailable; game stays silent */ }
  },

  _tone(freq, dur, type = "sine", vol = 0.2, slideTo = null, delay = 0) {
    if (!this._ctx || this.muted) return;
    try {
      const t0 = this._ctx.currentTime + delay;
      const osc = this._ctx.createOscillator();
      const g = this._ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, t0);
      if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t0 + dur);
      g.gain.setValueAtTime(0, t0);
      g.gain.linearRampToValueAtTime(vol, t0 + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      osc.connect(g); g.connect(this._master);
      osc.start(t0); osc.stop(t0 + dur + 0.05);
    } catch (e) {}
  },

  _noise(dur, vol = 0.2, filterFreq = 1200, type = "bandpass", delay = 0) {
    if (!this._ctx || this.muted) return;
    try {
      const t0 = this._ctx.currentTime + delay;
      const src = this._ctx.createBufferSource();
      src.buffer = makeNoiseBuffer(this._ctx, dur + 0.1);
      src.loop = true;
      const f = this._ctx.createBiquadFilter();
      f.type = type; f.frequency.value = filterFreq; f.Q.value = 0.8;
      const g = this._ctx.createGain();
      g.gain.setValueAtTime(0, t0);
      g.gain.linearRampToValueAtTime(vol, t0 + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      src.connect(f); f.connect(g); g.connect(this._master);
      src.start(t0); src.stop(t0 + dur + 0.05);
    } catch (e) {}
  },

  startCrowd() {
    this.unlock();
    if (!this._ctx || this._crowdSrc) return;
    try {
      const src = this._ctx.createBufferSource();
      src.buffer = makeNoiseBuffer(this._ctx, 2);
      src.loop = true;
      const f = this._ctx.createBiquadFilter();
      f.type = "bandpass"; f.frequency.value = 500; f.Q.value = 0.4;
      const g = this._ctx.createGain();
      g.gain.value = this.muted ? 0 : 0.045;
      src.connect(f); f.connect(g); g.connect(this._master);
      src.start();
      this._crowdSrc = src; this._crowdGain = g;
    } catch (e) {}
  },

  crowdSwell(strength = 1) {
    if (!this._ctx || !this._crowdGain) { this.startCrowd(); return; }
    try {
      const t = this._ctx.currentTime;
      const target = this.muted ? 0 : Math.min(0.35, 0.05 + 0.22 * strength);
      this._crowdGain.gain.cancelScheduledValues(t);
      this._crowdGain.gain.setValueAtTime(this._crowdGain.gain.value, t);
      this._crowdGain.gain.linearRampToValueAtTime(target, t + 0.25);
      this._crowdGain.gain.linearRampToValueAtTime(this.muted ? 0 : 0.045, t + 1.6);
    } catch (e) {}
  },

  kick(power = 0.5) { this._noise(0.09, 0.15 + 0.25 * power, 900); this._tone(160, 0.08, "sine", 0.18, 70); },
  pass() { this._tone(420, 0.07, "triangle", 0.14, 300); this._noise(0.05, 0.08, 1400); },
  whistle(times = 1) {
    for (let i = 0; i < times; i++) {
      this._tone(2350, 0.28, "square", 0.07, 2250, i * 0.38);
      this._tone(2470, 0.28, "square", 0.05, 2380, i * 0.38);
    }
  },
  goalCheer() {
    this.crowdSwell(1);
    this._noise(1.4, 0.3, 900);
    this._tone(523, 0.5, "triangle", 0.12, 784, 0.05);
    this._tone(659, 0.5, "triangle", 0.12, 988, 0.1);
    this.whistle(1);
  },
  save() { this._noise(0.5, 0.2, 700); this._tone(300, 0.25, "sine", 0.16, 120); this.crowdSwell(0.6); },
  post() { this._tone(1180, 0.22, "square", 0.1, 900); this._tone(880, 0.3, "triangle", 0.12, 620, 0.02); },
  click() { this._tone(880, 0.05, "square", 0.08, 660); },
  coin() { this._tone(988, 0.12, "sine", 0.14); this._tone(1319, 0.25, "sine", 0.14, null, 0.1); },
  denied() { this._tone(220, 0.16, "sawtooth", 0.1, 160); this._tone(180, 0.2, "sawtooth", 0.1, 140, 0.14); },
  motif() {
    const notes = [392, 494, 587, 784];
    notes.forEach((n, i) => this._tone(n, 0.22, "triangle", 0.13, null, i * 0.16));
  },
  halftimeJingle() {
    const notes = [523, 659, 784, 659, 523];
    notes.forEach((n, i) => this._tone(n, 0.28, "triangle", 0.12, null, i * 0.2));
  },
  anthem() {
    const notes = [262, 330, 392, 523, 392, 330];
    notes.forEach((n, i) => this._tone(n, 0.4, "triangle", 0.11, null, i * 0.32));
    this.crowdSwell(0.7);
  },
  thud() { this._tone(110, 0.14, "sine", 0.22, 55); this._noise(0.08, 0.12, 500); },
  blast() { this._noise(0.6, 0.28, 600); this._tone(90, 0.5, "sine", 0.2, 45); },
  fanfare() {
    const notes = [523, 659, 784, 1047, 784, 1047];
    notes.forEach((n, i) => this._tone(n, 0.3, "triangle", 0.13, null, i * 0.18));
    this.crowdSwell(1);
  },
  tick() { this._tone(1200, 0.04, "square", 0.06); },
  ooh() {
    this._tone(500, 0.5, "sine", 0.12, 700);
    this._tone(630, 0.5, "sine", 0.08, 840, 0.05);
    this.crowdSwell(0.5);
  },
};

export default sound;

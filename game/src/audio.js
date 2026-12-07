// audio.js — one job: every sound in the game, synthesized with WebAudio.
// No audio files, no network. The crowd is looped filtered noise, whistles
// and kicks are oscillators, and the title motif is a short plucked melody.

export function createAudio() {
  let actx = null;
  let masterBus = null;
  let crowdBus = null;
  let crowdLoop = null;
  let isMuted = false;
  let booted = false;

  // Lazily create the context; browsers only allow audio after a gesture,
  // so this is called from unlock() rather than at load time.
  function ensureContext() {
    if (actx) return true;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      actx = new AC();
      masterBus = actx.createGain();
      masterBus.gain.value = 0.55;
      masterBus.connect(actx.destination);
      return true;
    } catch (e) {
      return false;
    }
  }

  function now() {
    return actx ? actx.currentTime : 0;
  }

  // One oscillator note with a quick decay; slideTo bends the pitch down.
  function blip(freq, dur, wave, vol, slideTo) {
    if (!actx || isMuted) return;
    const t = now();
    const osc = actx.createOscillator();
    const gain = actx.createGain();
    osc.type = wave || 'sine';
    osc.frequency.setValueAtTime(freq, t);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t + dur);
    gain.gain.setValueAtTime(vol || 0.2, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
    osc.connect(gain);
    gain.connect(masterBus);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  }

  // A burst of shaped noise (thump, cheer, whistle air) through a filter.
  function burst(dur, vol, cutoff, kind) {
    if (!actx || isMuted) return;
    const t = now();
    const len = Math.max(1, Math.floor(actx.sampleRate * dur));
    const buf = actx.createBuffer(1, len, actx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = actx.createBufferSource();
    src.buffer = buf;
    const filter = actx.createBiquadFilter();
    filter.type = kind || 'bandpass';
    filter.frequency.value = cutoff || 900;
    filter.Q.value = 0.8;
    const gain = actx.createGain();
    gain.gain.setValueAtTime(vol || 0.3, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(masterBus);
    src.start(t);
  }

  // Play a list of notes in sequence, each delayed by its offset in seconds.
  function playSequence(notes, wave, vol, noteDur) {
    if (!actx || isMuted) return;
    for (const [freq, offset] of notes) {
      setTimeout(() => blip(freq, noteDur, wave, vol), offset * 1000);
    }
  }

  const api = {
    get muted() {
      return isMuted;
    },

    // Call from the first user gesture; browsers block audio before that.
    unlock() {
      if (!ensureContext()) return;
      if (actx.state === 'suspended') actx.resume();
      if (!booted) {
        booted = true;
        api.startCrowd();
        api.motif();
      }
    },

    setMuted(m) {
      isMuted = !!m;
      if (masterBus) masterBus.gain.value = isMuted ? 0 : 0.55;
      if (crowdBus) crowdBus.gain.value = isMuted ? 0 : 0.05;
    },

    // The ambient crowd: two seconds of white noise, looped through a
    // lowpass so it reads as a distant murmur rather than static.
    startCrowd() {
      if (!actx || crowdLoop) return;
      const len = actx.sampleRate * 2;
      const buf = actx.createBuffer(1, len, actx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
      crowdLoop = actx.createBufferSource();
      crowdLoop.buffer = buf;
      crowdLoop.loop = true;
      const filter = actx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 420;
      crowdBus = actx.createGain();
      crowdBus.gain.value = isMuted ? 0 : 0.05;
      crowdLoop.connect(filter);
      filter.connect(crowdBus);
      crowdBus.connect(masterBus);
      crowdLoop.start();
    },

    // Lift the crowd murmur for a moment, then let it settle back.
    crowdSwell(strength) {
      if (!actx || !crowdBus || isMuted) return;
      const t = now();
      crowdBus.gain.cancelScheduledValues(t);
      crowdBus.gain.setValueAtTime(crowdBus.gain.value, t);
      crowdBus.gain.linearRampToValueAtTime(0.05 + 0.22 * strength, t + 0.15);
      crowdBus.gain.linearRampToValueAtTime(0.05, t + 2.2);
    },

    kick(power) {
      burst(0.09, 0.25 + 0.35 * power, 300, 'lowpass');
      blip(140, 0.1, 'sine', 0.3, 60);
    },

    pass() {
      blip(520, 0.07, 'triangle', 0.12, 700);
    },

    whistle(long) {
      if (!actx || isMuted) return;
      const blows = long ? [0, 0.45, 0.9] : [0];
      for (const off of blows) {
        setTimeout(() => {
          blip(2350, 0.28, 'square', 0.07);
          blip(2480, 0.28, 'square', 0.05);
        }, off * 1000);
      }
    },

    goalCheer() {
      api.crowdSwell(1);
      burst(1.4, 0.5, 1200, 'bandpass');
      blip(523, 0.5, 'triangle', 0.12);
      blip(659, 0.5, 'triangle', 0.12);
      blip(784, 0.7, 'triangle', 0.14);
    },

    save() {
      api.crowdSwell(0.45);
      blip(300, 0.18, 'sine', 0.2, 140);
    },

    post() {
      blip(1180, 0.25, 'square', 0.1, 900);
      burst(0.12, 0.3, 2400, 'highpass');
    },

    click() {
      blip(880, 0.05, 'triangle', 0.1);
    },

    coin() {
      blip(988, 0.09, 'sine', 0.14);
      setTimeout(() => blip(1319, 0.16, 'sine', 0.14), 80);
    },

    denied() {
      blip(220, 0.16, 'sawtooth', 0.08, 160);
    },

    // Short plucked title motif: C – E – G – A, gentle and original.
    motif() {
      if (!actx || isMuted) return;
      const notes = [523.25, 659.25, 783.99, 880.0, 783.99, 659.25];
      notes.forEach((f, i) => {
        setTimeout(() => blip(f, 0.35, 'triangle', 0.1), i * 170);
      });
    },

    halftimeJingle() {
      if (!actx || isMuted) return;
      [392, 523, 659].forEach((f, i) => {
        setTimeout(() => blip(f, 0.3, 'triangle', 0.1), i * 160);
      });
    },

    // The Harbor Lights anthem: a short, original brass-like fanfare that
    // plays when a cup is lifted or a tournament is won.
    anthem() {
      if (!actx || isMuted) return;
      const seq = [
        [523.25, 0], [659.25, 0.22], [783.99, 0.44], [1046.5, 0.66],
        [783.99, 0.9], [659.25, 1.12], [523.25, 1.34], [587.33, 1.56],
        [659.25, 1.78], [783.99, 2.0],
      ];
      for (const [f, off] of seq) {
        setTimeout(() => {
          blip(f, 0.4, 'triangle', 0.12);
          blip(f / 2, 0.4, 'sine', 0.08);
        }, off * 1000);
      }
      api.crowdSwell(1);
    },

    // A heavy thud for a long shot or a post hit.
    thud() {
      burst(0.14, 0.4, 180, 'lowpass');
      blip(90, 0.16, 'sine', 0.35, 45);
    },

    // A single sharp blast for a foul or a stoppage.
    blast() {
      blip(2350, 0.22, 'square', 0.07);
      blip(2480, 0.22, 'square', 0.05);
    },

    // Rising arpeggio for levelling up, buying an upgrade or a gold drill.
    fanfare() {
      playSequence([[523, 0], [659, 0.11], [784, 0.22], [1047, 0.33]], 'triangle', 0.12, 0.25);
    },

    // Soft tick for moving a menu cursor.
    tick() {
      blip(1200, 0.03, 'triangle', 0.06);
    },

    // Low crowd murmur swell for a near miss.
    ooh() {
      api.crowdSwell(0.5);
      blip(220, 0.4, 'sine', 0.06, 180);
    },
  };

  return api;
}

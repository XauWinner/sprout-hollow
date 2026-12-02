// Synthesised sound only: every effect and the little garden melody are built with
// WebAudio oscillators and filtered noise, so the game ships no audio files at all.
// The context is created lazily on the first player gesture (browsers demand one),
// and everything here is silent until then.

export function createAudio() {
  let context = null;
  let master = null;
  let musicGain = null;
  let muted = false;
  let musicTimer = null;
  let melodyStep = 0;

  /** C major pentatonic, drifting up and down like a bee over the beds. */
  const MELODY = [523.25, 587.33, 659.25, 783.99, 880.0, 783.99, 659.25, 587.33, 523.25, 659.25, 783.99, 1046.5, 880.0, 783.99, 659.25, 587.33];
  const BASS = [130.81, 130.81, 174.61, 196.0];

  function ensure() {
    if (context !== null) return true;
    try {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      if (!AudioContext) return false;
      context = new AudioContext();
      master = context.createGain();
      master.gain.value = muted ? 0 : 0.5;
      master.connect(context.destination);
      musicGain = context.createGain();
      musicGain.gain.value = 0.16;
      musicGain.connect(master);
      startMusic();
      return true;
    } catch {
      return false;
    }
  }

  function tone(freq, when, duration, type, volume, slideTo) {
    if (context === null) return;
    const osc = context.createOscillator();
    const gain = context.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, when);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, when + duration);
    gain.gain.setValueAtTime(0, when);
    gain.gain.linearRampToValueAtTime(volume, when + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, when + duration);
    osc.connect(gain);
    gain.connect(master);
    osc.start(when);
    osc.stop(when + duration + 0.05);
  }

  function noise(when, duration, volume, filterFreq) {
    if (context === null) return;
    const length = Math.max(1, Math.floor(context.sampleRate * duration));
    const buffer = context.createBuffer(1, length, context.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / length);
    const source = context.createBufferSource();
    source.buffer = buffer;
    const filter = context.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = filterFreq;
    const gain = context.createGain();
    gain.gain.value = volume;
    source.connect(filter);
    filter.connect(gain);
    gain.connect(master);
    source.start(when);
  }

  function startMusic() {
    if (musicTimer !== null) return;
    musicTimer = window.setInterval(() => {
      if (context === null || context.state !== 'running' || muted) return;
      const now = context.currentTime + 0.05;
      const note = MELODY[melodyStep % MELODY.length];
      const bass = BASS[Math.floor(melodyStep / 4) % BASS.length];
      const osc = context.createOscillator();
      const gain = context.createGain();
      osc.type = 'sine';
      osc.frequency.value = note;
      gain.gain.setValueAtTime(0, now);
      gain.gain.linearRampToValueAtTime(0.5, now + 0.05);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.9);
      osc.connect(gain);
      gain.connect(musicGain);
      osc.start(now);
      osc.stop(now + 1);
      const bosc = context.createOscillator();
      const bgain = context.createGain();
      bosc.type = 'triangle';
      bosc.frequency.value = bass;
      bgain.gain.setValueAtTime(0, now);
      bgain.gain.linearRampToValueAtTime(0.35, now + 0.1);
      bgain.gain.exponentialRampToValueAtTime(0.001, now + 1.7);
      bosc.connect(bgain);
      bgain.connect(musicGain);
      bosc.start(now);
      bosc.stop(now + 1.8);
      melodyStep += 1;
    }, 460);
  }

  function play(fn) {
    if (!ensure()) return;
    if (context.state === 'suspended') context.resume().catch(() => {});
    fn(context.currentTime);
  }

  return {
    /** Call from any gesture so the browser lets sound start. */
    unlock() { ensure(); },
    get muted() { return muted; },
    toggleMute() {
      muted = !muted;
      if (master !== null) master.gain.value = muted ? 0 : 0.5;
      return muted;
    },
    plant() {
      play((t) => { tone(392, t, 0.16, 'triangle', 0.5); tone(523.25, t + 0.07, 0.2, 'triangle', 0.4); });
    },
    water() {
      play((t) => { noise(t, 0.45, 0.5, 1400); tone(660, t, 0.12, 'sine', 0.12, 520); });
    },
    refill() {
      play((t) => { tone(330, t, 0.12, 'sine', 0.35, 660); tone(660, t + 0.1, 0.18, 'sine', 0.3, 880); });
    },
    harvest() {
      play((t) => { tone(523.25, t, 0.12, 'triangle', 0.5); tone(659.25, t + 0.06, 0.12, 'triangle', 0.5); tone(783.99, t + 0.12, 0.22, 'triangle', 0.5); });
    },
    coin() {
      play((t) => { tone(987.77, t, 0.1, 'square', 0.16); tone(1318.5, t + 0.07, 0.18, 'square', 0.14); });
    },
    weed() {
      play((t) => { noise(t, 0.18, 0.35, 900); tone(220, t, 0.14, 'sawtooth', 0.12, 140); });
    },
    error() {
      play((t) => { tone(196, t, 0.16, 'square', 0.16, 147); });
    },
    dayEnd() {
      play((t) => { [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => tone(f, t + i * 0.11, 0.3, 'sine', 0.32)); });
    },
    season() {
      play((t) => { [392, 523.25, 659.25, 783.99, 1046.5].forEach((f, i) => tone(f, t + i * 0.09, 0.28, 'triangle', 0.35)); });
    },
  };
}

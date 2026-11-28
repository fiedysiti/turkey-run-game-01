// Gobble Dash — every sound is synthesized with WebAudio, so the game needs
// no audio files: gobbles, jumps, corn dings, hits, the farmer's stomp and a
// little banjo-plucked autumn tune that loops while the turkey runs.

export function createAudio() {
  let context = null;
  let master = null;
  let musicTimer = null;
  let muted = false;
  let melodyStep = 0;

  /** A plucky autumn walk: C major pentatonic over a slow root bounce. */
  const MELODY = [523, 587, 659, 784, 659, 587, 523, 440, 523, 659, 784, 880, 784, 659, 587, 523];
  const BASS = [131, 131, 175, 196, 131, 131, 175, 196, 131, 131, 175, 196, 175, 131, 98, 131];

  function ensure() {
    if (context !== null) return true;
    try {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      if (!AudioContext) return false;
      context = new AudioContext();
      master = context.createGain();
      master.gain.value = muted ? 0 : 0.5;
      master.connect(context.destination);
    } catch {
      return false;
    }
    return true;
  }

  function tone(freq, when, duration, type, volume, slideTo) {
    if (context === null || master === null) return;
    const osc = context.createOscillator();
    const gain = context.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, when);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, when + duration);
    gain.gain.setValueAtTime(0, when);
    gain.gain.linearRampToValueAtTime(volume, when + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.001, when + duration);
    osc.connect(gain);
    gain.connect(master);
    osc.start(when);
    osc.stop(when + duration + 0.05);
  }

  function noise(when, duration, volume, lowpass) {
    if (context === null || master === null) return;
    const length = Math.floor(context.sampleRate * duration);
    const buffer = context.createBuffer(1, length, context.sampleRate);
    const data = buffer.getChannelData(0);
    for (let index = 0; index < length; index += 1) data[index] = Math.random() * 2 - 1;
    const source = context.createBufferSource();
    source.buffer = buffer;
    const filter = context.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = lowpass;
    const gain = context.createGain();
    gain.gain.setValueAtTime(volume, when);
    gain.gain.exponentialRampToValueAtTime(0.001, when + duration);
    source.connect(filter);
    filter.connect(gain);
    gain.connect(master);
    source.start(when);
  }

  function playMelodyStep() {
    if (context === null || muted) return;
    const now = context.currentTime;
    const note = MELODY[melodyStep % MELODY.length];
    const bass = BASS[melodyStep % BASS.length];
    tone(note, now, 0.22, 'triangle', 0.10);
    tone(bass, now, 0.3, 'sine', 0.12);
    melodyStep += 1;
  }

  return {
    /** Call from the first user gesture: browsers block audio before one. */
    unlock() {
      if (!ensure()) return;
      if (context.state === 'suspended') context.resume().catch(() => {});
      if (musicTimer === null) {
        musicTimer = window.setInterval(playMelodyStep, 240);
      }
    },
    get muted() {
      return muted;
    },
    setMuted(value) {
      muted = value;
      if (master !== null) master.gain.value = muted ? 0 : 0.5;
    },
    /** The turkey's own voice: two quick low blips. */
    gobble() {
      if (!ensure() || muted) return;
      const now = context.currentTime;
      tone(220, now, 0.09, 'square', 0.12, 180);
      tone(180, now + 0.11, 0.12, 'square', 0.12, 140);
    },
    jump() {
      if (!ensure() || muted) return;
      noise(context.currentTime, 0.18, 0.10, 2400);
      tone(300, context.currentTime, 0.16, 'sine', 0.08, 620);
    },
    slide() {
      if (!ensure() || muted) return;
      noise(context.currentTime, 0.14, 0.07, 1200);
    },
    pickup() {
      if (!ensure() || muted) return;
      const now = context.currentTime;
      tone(880, now, 0.08, 'sine', 0.12);
      tone(1318, now + 0.07, 0.12, 'sine', 0.10);
    },
    feather() {
      if (!ensure() || muted) return;
      const now = context.currentTime;
      [523, 659, 784, 1046].forEach((freq, index) => tone(freq, now + index * 0.06, 0.14, 'triangle', 0.10));
    },
    hit() {
      if (!ensure() || muted) return;
      const now = context.currentTime;
      noise(now, 0.22, 0.22, 900);
      tone(140, now, 0.25, 'sawtooth', 0.16, 70);
    },
    spotted() {
      if (!ensure() || muted) return;
      const now = context.currentTime;
      tone(196, now, 0.16, 'square', 0.14, 185);
      tone(185, now + 0.18, 0.2, 'square', 0.14, 165);
    },
    caught() {
      if (!ensure() || muted) return;
      const now = context.currentTime;
      [392, 370, 349, 311].forEach((freq, index) => tone(freq, now + index * 0.22, 0.26, 'triangle', 0.14));
      noise(now + 0.9, 0.4, 0.12, 700);
    },
    escaped() {
      if (!ensure() || muted) return;
      const now = context.currentTime;
      [523, 659, 784, 1046, 1318].forEach((freq, index) => tone(freq, now + index * 0.09, 0.24, 'triangle', 0.12));
      tone(262, now, 0.6, 'sine', 0.10);
    },
  };
}

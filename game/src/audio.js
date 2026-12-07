// All sound is synthesised with WebAudio at run time: no audio files, no network. The
// context is created on the first user gesture (browsers block audio before one) and every
// call is a no-op until then, so headless screenshot runs stay silent and error-free.

export function createAudio() {
  let context = null;
  let crowdGain = null;
  let crowdNodes = null;

  function ensure() {
    if (context) return true;
    try {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      if (!AudioContext) return false;
      context = new AudioContext();
      crowdGain = context.createGain();
      crowdGain.gain.value = 0;
      crowdGain.connect(context.destination);
    } catch {
      return false;
    }
    return true;
  }

  function tone(frequency, duration, type, volume, slideTo) {
    if (!ensure()) return;
    try {
      if (context.state === 'suspended') void context.resume();
      const oscillator = context.createOscillator();
      const gain = context.createGain();
      oscillator.type = type;
      oscillator.frequency.setValueAtTime(frequency, context.currentTime);
      if (slideTo) oscillator.frequency.exponentialRampToValueAtTime(slideTo, context.currentTime + duration);
      gain.gain.setValueAtTime(volume, context.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.0001, context.currentTime + duration);
      oscillator.connect(gain);
      gain.connect(context.destination);
      oscillator.start();
      oscillator.stop(context.currentTime + duration + 0.02);
    } catch {
      // Sound is garnish: never let it break the game.
    }
  }

  function noiseBurst(duration, volume, lowpass) {
    if (!ensure()) return;
    try {
      if (context.state === 'suspended') void context.resume();
      const length = Math.max(1, Math.floor(context.sampleRate * duration));
      const buffer = context.createBuffer(1, length, context.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < length; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / length);
      const source = context.createBufferSource();
      source.buffer = buffer;
      const filter = context.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = lowpass;
      const gain = context.createGain();
      gain.gain.value = volume;
      source.connect(filter);
      filter.connect(gain);
      gain.connect(context.destination);
      source.start();
    } catch {
      // Sound is garnish: never let it break the game.
    }
  }

  return {
    /** Call from any user gesture so later sounds are allowed to play. */
    unlock() {
      ensure();
    },
    /** A soft thump when a foot meets the ball. */
    kick(power) {
      tone(150 + power * 60, 0.09, 'sine', 0.25, 60);
      noiseBurst(0.05, 0.12, 900);
    },
    /** The referee's whistle: one short blast to start, three long ones at full time. */
    whistle(blasts) {
      for (let i = 0; i < blasts; i += 1) {
        window.setTimeout(() => tone(2350, 0.28, 'square', 0.06), i * 360);
      }
    },
    /** The crowd erupts: a swell of noise that fades over a few seconds. */
    cheer() {
      if (!ensure()) return;
      try {
        if (context.state === 'suspended') void context.resume();
        if (crowdNodes) {
          try { crowdNodes.source.stop(); } catch { /* already stopped */ }
        }
        const length = context.sampleRate * 3;
        const buffer = context.createBuffer(1, length, context.sampleRate);
        const data = buffer.getChannelData(0);
        for (let i = 0; i < length; i += 1) {
          const envelope = Math.min(1, i / (context.sampleRate * 0.15)) * (1 - i / length);
          data[i] = (Math.random() * 2 - 1) * envelope * 0.5;
        }
        const source = context.createBufferSource();
        source.buffer = buffer;
        const filter = context.createBiquadFilter();
        filter.type = 'bandpass';
        filter.frequency.value = 900;
        filter.Q.value = 0.6;
        source.connect(filter);
        filter.connect(crowdGain);
        crowdGain.gain.setValueAtTime(0.5, context.currentTime);
        crowdGain.gain.exponentialRampToValueAtTime(0.001, context.currentTime + 3);
        source.start();
        crowdNodes = { source };
      } catch {
        // Sound is garnish: never let it break the game.
      }
    },
    /** A quiet click for menu moves. */
    click() {
      tone(660, 0.05, 'triangle', 0.08);
    },
  };
}

// Emberfall Vale — tiny sounds, made on the spot. A few oscillator blips through
// WebAudio, no sound files, no network. M toggles mute.
export function createAudio() {
  let context = null;
  let muted = false;

  function ensure() {
    if (context) return context;
    try {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      context = new AudioContext();
    } catch {
      context = null;
    }
    return context;
  }

  function blip(frequency, duration, type, volume) {
    if (muted) return;
    const ac = ensure();
    if (!ac) return;
    try {
      const osc = ac.createOscillator();
      const gain = ac.createGain();
      osc.type = type;
      osc.frequency.value = frequency;
      gain.gain.setValueAtTime(volume, ac.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ac.currentTime + duration);
      osc.connect(gain);
      gain.connect(ac.destination);
      osc.start();
      osc.stop(ac.currentTime + duration);
    } catch {
      // Sound is garnish: a failed blip never stops the game.
    }
  }

  return {
    chop() { blip(190, 0.08, 'square', 0.10); },
    pickup() { blip(660, 0.09, 'sine', 0.12); blip(880, 0.12, 'sine', 0.08); },
    build() { blip(240, 0.12, 'triangle', 0.14); blip(320, 0.14, 'triangle', 0.12); },
    eat() { blip(420, 0.1, 'sine', 0.12); },
    hurt() { blip(110, 0.25, 'sawtooth', 0.16); },
    wolfDown() { blip(520, 0.16, 'triangle', 0.14); blip(780, 0.2, 'triangle', 0.1); },
    howl() { blip(320, 0.7, 'sawtooth', 0.05); },
    win() { blip(523, 0.18, 'sine', 0.12); blip(659, 0.18, 'sine', 0.12); blip(784, 0.3, 'sine', 0.12); },
    toggleMute() {
      muted = !muted;
      return muted;
    },
  };
}

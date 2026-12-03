// Bramblewick Colony — sound: tiny synthesised effects, no audio files.
// One clear job: bleeps. Everything is WebAudio oscillators, so the game ships no assets.
export function createAudio() {
  let ctx = null;
  let muted = false;
  function ensure() {
    if (!ctx) {
      try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch { ctx = null; }
    }
    if (ctx && ctx.state === 'suspended') ctx.resume();
    return ctx;
  }
  function tone(freq, dur, type = 'sine', vol = 0.08, slideTo = null) {
    if (muted) return;
    const ac = ensure();
    if (!ac) return;
    const osc = ac.createOscillator();
    const gain = ac.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, ac.currentTime);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, ac.currentTime + dur);
    gain.gain.setValueAtTime(vol, ac.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ac.currentTime + dur);
    osc.connect(gain).connect(ac.destination);
    osc.start();
    osc.stop(ac.currentTime + dur);
  }
  return {
    get muted() { return muted; },
    toggleMute() { muted = !muted; return muted; },
    click() { tone(660, 0.06, 'triangle', 0.05); },
    place() { tone(220, 0.12, 'square', 0.06, 330); },
    build() { tone(523, 0.12, 'triangle', 0.07); tone(784, 0.18, 'triangle', 0.07); },
    deposit() { tone(880, 0.08, 'sine', 0.05); tone(1174, 0.1, 'sine', 0.04); },
    event() { tone(392, 0.15, 'sine', 0.06); tone(523, 0.2, 'sine', 0.06); tone(659, 0.25, 'sine', 0.05); },
    newcomer() { tone(587, 0.12, 'triangle', 0.06); tone(880, 0.2, 'triangle', 0.05); },
    error() { tone(160, 0.15, 'sawtooth', 0.05, 110); },
    win() { [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => tone(f, 0.25, 'triangle', 0.07), i * 120)); },
  };
}

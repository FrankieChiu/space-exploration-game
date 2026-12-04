// Sound, WebAudio only, no files: short oscillator blips for scan, hit, dock
// and win. The context is created on the first user gesture, so screenshot
// staging (which never gestures) stays silent and deterministic.
//
// Rework (2026-12-04, post-opening session): the salvage, the anomaly decode
// and the fuel scoop each answer with their own sound, so every discovery
// lands differently.
export function createAudio() {
  let ctx = null; let muted = false;

  function ensure() {
    if (ctx) return ctx;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
    } catch { return null; }
    return ctx;
  }

  function blip(freq, dur, type = 'sine', gain = 0.06, when = 0) {
    if (muted) return;
    const c = ensure();
    if (!c || c.state === 'suspended') return;
    try {
      const t = c.currentTime + when;
      const osc = c.createOscillator();
      const g = c.createGain();
      osc.type = type; osc.frequency.setValueAtTime(freq, t);
      g.gain.setValueAtTime(gain, t);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      osc.connect(g); g.connect(c.destination);
      osc.start(t); osc.stop(t + dur + 0.02);
    } catch { /* sound is decoration; never break the game */ }
  }

  return {
    unlock() { ensure(); },
    toggleMute() { muted = !muted; return muted; },
    isMuted() { return muted; },
    scanDone() { blip(660, 0.12); blip(990, 0.18, 'sine', 0.06, 0.1); },
    hit() { blip(120, 0.25, 'square', 0.08); },
    dock() { blip(520, 0.1); blip(780, 0.16, 'sine', 0.06, 0.09); },
    win() { [523, 659, 784, 1047].forEach((f, i) => blip(f, 0.22, 'sine', 0.06, i * 0.13)); },
    flare() { blip(220, 0.3, 'sawtooth', 0.04); },
    // Salvage: a low clunk, then a bright chime as the relic tech comes aboard.
    salvage() { blip(180, 0.12, 'square', 0.05); blip(523, 0.14, 'sine', 0.06, 0.1); blip(784, 0.2, 'sine', 0.06, 0.2); },
    // Anomaly: three rising notes, quick and curious.
    anomaly() { [880, 1108, 1318].forEach((f, i) => blip(f, 0.1, 'triangle', 0.05, i * 0.07)); },
    // Scoop: one soft low swell as hydrogen starts flowing.
    scoop() { blip(180, 0.5, 'sine', 0.04); },
    // Authored 2026-12-05: a short two-note chime when the waypoint jumps to
    // a new site, so the T key answers audibly as well as on screen.
    target() { blip(740, 0.09, 'triangle', 0.05); blip(988, 0.12, 'triangle', 0.05, 0.08); },
    // A quiet tick for the discovery log, used when a new log line arrives.
    tick() { blip(1200, 0.05, 'sine', 0.03); },
  };
}

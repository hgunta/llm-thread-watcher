// Synthesized toaster sounds (no audio files): a lever "clunk" when a chat starts
// a spring "pop" plus bell "ding" when it finishes, and a "chomp" when you read it.
const Toaster = (() => {
  let ctx;
  const ac = () => (ctx ??= new AudioContext());

  function noise(c, seconds) {
    const buf = c.createBuffer(1, Math.ceil(c.sampleRate * seconds), c.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    const src = c.createBufferSource();
    src.buffer = buf;
    return src;
  }

  function click(c, t, { freq = 2500, q = 3, gain = 0.6, len = 0.035 } = {}) {
    const src = noise(c, len);
    const bp = c.createBiquadFilter();
    bp.type = "bandpass";
    bp.frequency.value = freq;
    bp.Q.value = q;
    const g = c.createGain();
    g.gain.setValueAtTime(gain, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + len);
    src.connect(bp).connect(g).connect(c.destination);
    src.start(t);
  }

  function tone(c, t, { type = "sine", from, to = from, gain, attack = 0.002, decay }) {
    const o = c.createOscillator();
    o.type = type;
    o.frequency.setValueAtTime(from, t);
    if (to !== from) o.frequency.exponentialRampToValueAtTime(to, t + decay);
    const g = c.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(gain, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + decay);
    o.connect(g).connect(c.destination);
    o.start(t);
    o.stop(t + decay + 0.05);
  }

  function pop(c = ac(), t0 = 0) {
    const t = c.currentTime + 0.02 + t0;
    // Latch release + springs throwing the toast up.
    click(c, t, { freq: 3200, gain: 0.9, len: 0.03 });
    click(c, t + 0.012, { freq: 1400, q: 2, gain: 0.5, len: 0.05 });
    tone(c, t, { type: "triangle", from: 420, to: 140, gain: 0.18, decay: 0.22 });
    tone(c, t + 0.01, { type: "square", from: 95, to: 70, gain: 0.05, decay: 0.12 });
    // Little bell ding (slightly inharmonic partials like a real bell).
    const d = t + 0.16;
    tone(c, d, { from: 1975, gain: 0.22, decay: 1.4 });
    tone(c, d, { from: 3950 * 1.01, gain: 0.07, decay: 0.8 });
    tone(c, d, { from: 5260, gain: 0.04, decay: 0.5 });
  }

  function clunk(c = ac(), t0 = 0) {
    const t = c.currentTime + 0.02 + t0;
    click(c, t, { freq: 900, q: 1.5, gain: 0.5, len: 0.06 });
    tone(c, t, { type: "sine", from: 160, to: 80, gain: 0.25, decay: 0.12 });
    click(c, t + 0.07, { freq: 2600, q: 4, gain: 0.25, len: 0.025 });
  }

  // Bite: a dull jaw thump followed by a short burst of dry crunches.
  function chomp(c = ac(), t0 = 0) {
    const t = c.currentTime + 0.02 + t0;
    tone(c, t, { type: "sine", from: 140, to: 60, gain: 0.3, decay: 0.09 });
    const crunches = [0, 0.018, 0.04, 0.055, 0.08, 0.11, 0.135];
    crunches.forEach((dt, i) => {
      click(c, t + 0.01 + dt, {
        freq: 1800 + Math.random() * 2600,
        q: 1.2,
        gain: 0.55 * (1 - i / crunches.length) + 0.1,
        len: 0.02 + Math.random() * 0.02
      });
    });
  }

  return { pop, clunk, chomp };
})();

// Procedural WebAudio for LOCKSTEP GP: an engine hum that tracks speed, countdown
// beeps, a drift hiss, a boost whoosh and a short finish jingle. No audio files —
// every sound is synthesized, and nothing starts until the player interacts.
export function createAudio() {
  let ctx = null;
  let engineOsc = null;
  let engineGain = null;
  let noiseGain = null;
  let muted = false;

  function ensure() {
    if (ctx) {
      if (ctx.state === 'suspended') ctx.resume();
      return true;
    }
    try {
      ctx = new (window.AudioContext || window.webkitAudioContext)();
    } catch {
      return false;
    }
    engineOsc = ctx.createOscillator();
    engineOsc.type = 'sawtooth';
    engineGain = ctx.createGain();
    engineGain.gain.value = 0;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 620;
    engineOsc.connect(filter);
    filter.connect(engineGain);
    engineGain.connect(ctx.destination);
    engineOsc.start();
    const noise = ctx.createBufferSource();
    const buffer = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    noise.buffer = buffer;
    noise.loop = true;
    const band = ctx.createBiquadFilter();
    band.type = 'bandpass';
    band.frequency.value = 2400;
    noiseGain = ctx.createGain();
    noiseGain.gain.value = 0;
    noise.connect(band);
    band.connect(noiseGain);
    noiseGain.connect(ctx.destination);
    noise.start();
    return true;
  }

  function beep(freq, dur, gainValue = 0.12, type = 'square') {
    if (!ctx || muted) return;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type;
    osc.frequency.value = freq;
    g.gain.setValueAtTime(gainValue, ctx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + dur);
    osc.connect(g);
    g.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + dur + 0.02);
  }

  return {
    unlock() { ensure(); },
    toggleMute() {
      muted = !muted;
      if (engineGain) engineGain.gain.value = 0;
      if (noiseGain) noiseGain.gain.value = 0;
      return muted;
    },
    get muted() { return muted; },
    update(car, racing) {
      if (!ctx || muted) return;
      const t = ctx.currentTime;
      if (racing && car) {
        const rev = Math.abs(car.forwardSpeed) / 380;
        engineOsc.frequency.setTargetAtTime(58 + rev * 210 + (car.boosting ? 36 : 0), t, 0.06);
        engineGain.gain.setTargetAtTime(0.035 + rev * 0.05, t, 0.08);
        noiseGain.gain.setTargetAtTime(car.drifting ? 0.06 : car.surface === 'wet' && car.speed > 120 ? 0.02 : 0, t, 0.09);
      } else {
        engineGain.gain.setTargetAtTime(0, t, 0.1);
        noiseGain.gain.setTargetAtTime(0, t, 0.1);
      }
    },
    countdown(stage) {
      if (stage > 0) beep(440, 0.14);
      else if (stage === 0) beep(660, 0.16);
      else beep(880, 0.34, 0.16);
    },
    surge() { beep(990, 0.1, 0.09, 'triangle'); setTimeout(() => beep(1320, 0.12, 0.09, 'triangle'), 60); },
    gate() { beep(330, 0.12, 0.07, 'triangle'); },
    lap() { beep(740, 0.1, 0.08, 'triangle'); setTimeout(() => beep(988, 0.12, 0.08, 'triangle'), 70); },
    scrape() { beep(180, 0.06, 0.05, 'sawtooth'); },
    finish() {
      [523, 659, 784, 1047].forEach((f, i) => setTimeout(() => beep(f, 0.22, 0.1, 'triangle'), i * 110));
    },
  };
}

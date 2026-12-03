// Synthesised sound, no files: engine voice pitched by rpm, tyre squeal, impact thumps and start beeps.

let audio = null;
let muted = false;

export function initAudio() {
  if (audio || typeof AudioContext === 'undefined') return;
  const ac = new AudioContext();
  const master = ac.createGain();
  master.gain.value = 0.35;
  master.connect(ac.destination);
  const engineGain = ac.createGain();
  engineGain.gain.value = 0;
  const filter = ac.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = 900;
  const oscA = ac.createOscillator(), oscB = ac.createOscillator();
  oscA.type = 'sawtooth'; oscB.type = 'square';
  oscA.connect(filter); oscB.connect(filter);
  filter.connect(engineGain); engineGain.connect(master);
  oscA.start(); oscB.start();
  const noise = ac.createBuffer(1, ac.sampleRate, ac.sampleRate);
  const data = noise.getChannelData(0);
  for (let i = 0; i < data.length; i += 1) data[i] = Math.random() * 2 - 1;
  const squeal = ac.createBufferSource();
  squeal.buffer = noise; squeal.loop = true;
  const band = ac.createBiquadFilter();
  band.type = 'bandpass'; band.frequency.value = 1400; band.Q.value = 6;
  const squealGain = ac.createGain();
  squealGain.gain.value = 0;
  squeal.connect(band); band.connect(squealGain); squealGain.connect(master);
  squeal.start();
  audio = { ac, master, engineGain, filter, oscA, oscB, squealGain, band, noise };
}

export function toggleMute() {
  muted = !muted;
  if (audio) audio.master.gain.value = muted ? 0 : 0.35;
  return muted;
}

export function updateAudio(car) {
  if (!audio) return;
  const t = audio.ac.currentTime;
  if (!car) {
    audio.engineGain.gain.setTargetAtTime(0, t, 0.1);
    audio.squealGain.gain.setTargetAtTime(0, t, 0.1);
    return;
  }
  const cylinders = car.spec.body === 'muscle' ? 4 : car.spec.body === 'kei' ? 1.5 : 3;
  const f = (car.rpm / 60) * cylinders * 0.5;
  audio.oscA.frequency.setTargetAtTime(f, t, 0.03);
  audio.oscB.frequency.setTargetAtTime(f * 0.501, t, 0.03);
  audio.filter.frequency.setTargetAtTime(400 + car.throttle * 2200, t, 0.05);
  audio.engineGain.gain.setTargetAtTime(0.12 + car.throttle * 0.18, t, 0.05);
  const slip = car.drifting || car.wheelspin > 0.3 || (car.brake > 0.9 && car.speed > 15) ? Math.min(1, Math.abs(car.driftAngle) * 2 + car.wheelspin) : 0;
  audio.squealGain.gain.setTargetAtTime(car.surface === 'asphalt' || car.surface === 'kerb' ? slip * 0.25 : 0, t, 0.05);
}

export function beep(freq = 660, length = 0.15, volume = 0.3) {
  if (!audio) return;
  const o = audio.ac.createOscillator(), g = audio.ac.createGain();
  o.frequency.value = freq;
  o.type = 'square';
  g.gain.value = volume;
  g.gain.setTargetAtTime(0, audio.ac.currentTime + length * 0.6, 0.03);
  o.connect(g); g.connect(audio.master);
  o.start(); o.stop(audio.ac.currentTime + length);
}

export function thump(power) {
  if (!audio || power < 2) return;
  const src = audio.ac.createBufferSource();
  src.buffer = audio.noise;
  const g = audio.ac.createGain();
  g.gain.value = Math.min(0.6, power / 20);
  g.gain.setTargetAtTime(0, audio.ac.currentTime + 0.05, 0.04);
  const lp = audio.ac.createBiquadFilter();
  lp.type = 'lowpass'; lp.frequency.value = 300;
  src.connect(lp); lp.connect(g); g.connect(audio.master);
  src.start(); src.stop(audio.ac.currentTime + 0.3);
}

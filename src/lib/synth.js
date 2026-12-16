// Bloom's pencil sounds, made from scratch (no audio files).
// Pure functions that return raw samples, so they run the same in the app and
// in a plain Node script (to render a .wav for previewing).

/** Small deterministic random generator (xorshift), so each variant always sounds the same. */
function rng(seed) {
  let s = seed >>> 0 || 1;
  return () => {
    s ^= s << 13;
    s >>>= 0;
    s ^= s >> 17;
    s ^= s << 5;
    s >>>= 0;
    return s / 4294967296;
  };
}

/** A biquad filter (RBJ cookbook). `setFreq` lets a band-pass sweep during a stroke. */
function biquad(type, freq, q, sr) {
  let b0, b1, b2, a1, a2;
  let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
  const setFreq = (f) => {
    const w = (2 * Math.PI * Math.min(f, sr * 0.45)) / sr;
    const cos = Math.cos(w);
    const alpha = Math.sin(w) / (2 * q);
    const a0 = 1 + alpha;
    if (type === "lowpass") {
      b0 = (1 - cos) / 2;
      b1 = 1 - cos;
      b2 = b0;
    } else if (type === "highpass") {
      b0 = (1 + cos) / 2;
      b1 = -(1 + cos);
      b2 = b0;
    } else {
      b0 = alpha;
      b1 = 0;
      b2 = -alpha;
    }
    b0 /= a0;
    b1 /= a0;
    b2 /= a0;
    a1 = (-2 * cos) / a0;
    a2 = (1 - alpha) / a0;
  };
  setFreq(freq);
  const run = (x) => {
    const y = b0 * x + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2;
    x2 = x1;
    x1 = x;
    y2 = y1;
    y1 = y;
    return y;
  };
  run.setFreq = setFreq;
  return run;
}

function normalise(out, peak) {
  let max = 0;
  for (let i = 0; i < out.length; i++) max = Math.max(max, Math.abs(out[i]));
  if (max > 0) for (let i = 0; i < out.length; i++) out[i] *= peak / max;
  return out;
}

/**
 * One pencil stroke across paper: graphite hiss (band-passed noise that brightens
 * as pressure lifts), a rougher low "drag", paper-grain flutter and the odd fibre tick.
 */
export function pencilStroke({ sr = 48000, duration = 0.38, seed = 7, peak = 0.3, from = 3400, to = 5200 } = {}) {
  const n = Math.floor(sr * duration);
  const out = new Float32Array(n);
  const rand = rng(seed);
  const noise = () => rand() * 2 - 1;

  // Paper grain: slow-ish random flutter (~40–150 Hz) in the stroke's loudness.
  const grainLP = biquad("lowpass", 140, 0.7, sr);
  const grain = new Float32Array(n);
  let gmax = 0;
  for (let i = 0; i < n; i++) {
    grain[i] = Math.abs(grainLP(noise()));
    gmax = Math.max(gmax, grain[i]);
  }

  const hp = biquad("highpass", 1300, 0.7, sr);
  const hiss = biquad("bandpass", from, 0.9, sr);
  const drag = biquad("bandpass", 1700, 1.3, sr);
  const tickLP = biquad("lowpass", 2600, 0.7, sr);
  let tick = 0;

  for (let i = 0; i < n; i++) {
    const p = i / n;
    const t = i / sr;
    if (i % 64 === 0) hiss.setFreq(from + (to - from) * p);

    // Touch down fast, press a little in the middle, lift off gently.
    const attack = Math.min(1, t / 0.01);
    const lift = p > 0.62 ? Math.pow(1 - (p - 0.62) / 0.38, 2.2) : 1;
    const press = 0.85 + 0.15 * Math.sin(Math.PI * p);
    const env = attack * lift * press;

    const g = 0.45 + 0.95 * (grain[i] / gmax);
    if (rand() < 0.0012) tick = 0.9 + rand() * 0.6; // a paper fibre catching
    tick *= 0.93;

    const x = noise();
    const y = hiss(hp(x)) + drag(x) * 0.32 + tickLP(tick * noise()) * 0.5;
    out[i] = y * env * g;
  }
  return normalise(out, peak);
}

/** Two quick dots of the pencil: a soft "jot" for adding something. */
export function pencilJot({ sr = 48000, seed = 3, peak = 0.16 } = {}) {
  const a = pencilStroke({ sr, duration: 0.045, seed, peak: 1, from: 3000, to: 3600 });
  const b = pencilStroke({ sr, duration: 0.06, seed: seed + 11, peak: 0.8, from: 3400, to: 4200 });
  const gap = Math.floor(sr * 0.085);
  const out = new Float32Array(gap + b.length);
  out.set(a, 0);
  for (let i = 0; i < b.length; i++) out[gap + i] += b[i];
  return normalise(out, peak);
}

/**
 * The hover sound: a faint brush of a fingertip over paper. Just low, soft air,
 * rounded at both ends and very quiet, so it sits at the edge of hearing.
 */
export function softTap({ sr = 48000, seed = 5, peak = 0.012, tone = 700 } = {}) {
  const duration = 0.05;
  const n = Math.floor(sr * duration);
  const out = new Float32Array(n);
  const rand = rng(seed);
  const lp1 = biquad("lowpass", tone, 0.5, sr);
  const lp2 = biquad("lowpass", tone * 1.4, 0.5, sr);
  const hp = biquad("highpass", 180, 0.5, sr);
  for (let i = 0; i < n; i++) {
    const p = i / n;
    const env = Math.sin(Math.PI * p) ** 2; // fades in and out, no edges at all
    out[i] = lp2(lp1(hp(rand() * 2 - 1))) * env;
  }
  return normalise(out, peak);
}

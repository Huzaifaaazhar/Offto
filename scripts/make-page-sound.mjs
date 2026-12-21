// Synthesises the page-turn sound: filtered noise, no samples from anywhere, so there is nothing to license.
// A turn has three parts: the paper lifting (a quiet rustle that opens up), the sweep across (a band of noise whose
// centre rises), and the page landing (a short soft tap). A little fibre crackle runs through the first two.
// Run: node scripts/make-page-sound.mjs  ->  assets/sounds/page-turn.wav (mono, 22.05 kHz, 16-bit, about 0.4 s)
import { writeFileSync } from 'node:fs';

const SR = 22050;
const DUR = 0.42;
const N = Math.floor(SR * DUR);
let seed = 20240611;
const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
const noise = () => rnd() * 2 - 1;

const smooth = (t, a, b) => { const x = Math.min(1, Math.max(0, (t - a) / (b - a))); return x * x * (3 - 2 * x); };

// State-variable band-pass whose centre frequency can move sample by sample.
let low = 0, band = 0;
function bandpass(x, fc, q) {
  const f = 2 * Math.sin(Math.PI * Math.min(fc, SR * 0.45) / SR);
  low += f * band;
  const high = x - low - band / q;
  band += f * high;
  return band;
}
let lp1 = 0;
const lowpass = (x, a) => (lp1 += a * (x - lp1));
// A click is dulled by a soft one-pole so it sounds like a fibre, not a glitch.
let lp2 = 0;
const lowpass2 = (x) => (lp2 += 0.35 * (x - lp2));

const out = new Float32Array(N);
for (let i = 0; i < N; i++) {
  const t = i / SR;
  // 1. Lift and rustle: 0 to 0.16 s, soft, mid-high.
  const lift = smooth(t, 0, 0.07) * (1 - smooth(t, 0.1, 0.2));
  // 2. Sweep: 0.06 to 0.38 s, the centre rises from 1.4 kHz to 4.2 kHz, loudest in the middle.
  const sweepEnv = smooth(t, 0.05, 0.14) * (1 - smooth(t, 0.2, 0.34));
  const fc = 900 + 2100 * smooth(t, 0.05, 0.32);
  const n = noise();
  let s = bandpass(n, fc, 1.4) * (0.7 * sweepEnv) + bandpass(noise(), 1900, 0.9) * (0.32 * lift);
  // Fibre crackle: sparse clicks, denser while the paper moves.
  if (rnd() < 0.006 * (lift + sweepEnv)) s += lowpass2(rnd() < 0.5 ? -1 : 1) * (0.5 + rnd() * 0.5);
  // 3. Landing: a soft low tap near 0.36 s.
  const landT = t - 0.31;
  if (landT > 0 && landT < 0.09) {
    const e = Math.exp(-landT * 70) * smooth(landT, 0, 0.004);
    s += lowpass(noise(), 0.1) * 2.6 * e + Math.sin(2 * Math.PI * 140 * landT) * 0.34 * e;
  }
  out[i] = s;
}
// Fade the tail, then normalise to a gentle -8 dB so it never startles.
let peak = 0;
for (let i = 0; i < N; i++) { out[i] *= 1 - smooth(i / SR, DUR - 0.05, DUR); peak = Math.max(peak, Math.abs(out[i])); }
const gain = 0.4 / peak;

const pcm = Buffer.alloc(44 + N * 2);
pcm.write('RIFF', 0); pcm.writeUInt32LE(36 + N * 2, 4); pcm.write('WAVE', 8); pcm.write('fmt ', 12);
pcm.writeUInt32LE(16, 16); pcm.writeUInt16LE(1, 20); pcm.writeUInt16LE(1, 22); pcm.writeUInt32LE(SR, 24);
pcm.writeUInt32LE(SR * 2, 28); pcm.writeUInt16LE(2, 32); pcm.writeUInt16LE(16, 34); pcm.write('data', 36); pcm.writeUInt32LE(N * 2, 40);
for (let i = 0; i < N; i++) pcm.writeInt16LE(Math.max(-32768, Math.min(32767, Math.round(out[i] * gain * 32767))), 44 + i * 2);
writeFileSync(new URL('../assets/sounds/page-turn.wav', import.meta.url), pcm);
console.log('page-turn.wav', pcm.length, 'bytes', DUR, 's');

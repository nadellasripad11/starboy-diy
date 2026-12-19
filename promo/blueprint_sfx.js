// Synthesises the soundtrack for promo/blueprint.html: a soft music-box loop
// plus a sound for each reaction. Everything is made from sine waves and noise,
// so there's nothing copyrighted in it. Timings match BEATS in blueprint.js.
//   node promo/blueprint_sfx.js <out.wav>
const fs = require('fs');

const SR = 44100, DURATION = 18.0;
const N = Math.round(SR * DURATION);
const out = new Float32Array(N);
let seed = 7;
const rand = () => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x7fffffff * 2 - 1; };
const env = (t, a, d) => (t < 0 ? 0 : t < a ? t / a : Math.exp(-(t - a) / d));
function add(start, len, fn) {
  const s0 = Math.round(start * SR), n = Math.round(len * SR);
  for (let i = 0; i < n && s0 + i < N; i++) if (s0 + i >= 0) out[s0 + i] += fn(i / SR);
}
const tone = (f, t) => Math.sin(2 * Math.PI * f * t);

// ─── music box: a gentle 4-chord loop, 1.5 s per chord, that fits the 18 s loop exactly ───
const CHORDS = [[523.25, 659.25, 783.99], [440.0, 523.25, 659.25], [349.23, 440.0, 523.25], [392.0, 493.88, 587.33]];
for (let bar = 0; bar < 12; bar++) {
  const ch = CHORDS[bar % 4], t0 = bar * 1.5;
  ch.forEach((f, k) => {
    add(t0 + k * 0.25, 1.4, (t) => 0.05 * env(t, 0.005, 0.5) * (tone(f, t) + 0.3 * tone(f * 2, t)));
  });
  add(t0, 1.5, (t) => 0.035 * env(t, 0.02, 0.9) * tone(ch[0] / 2, t));   // soft bass note
}

// ─── reactions ───
// beat starts: a little paper "pop" as each caption lands
for (const t of [0.05, 2.65, 5.85, 9.05, 12.05, 15.45]) {
  add(t, 0.12, (x) => 0.22 * env(x, 0.002, 0.025) * tone(900 - 4000 * x, x));
}
// shake: rattling clicks for 2 s
for (let i = 0; i < 46; i++) {
  const t = 2.65 + i * 0.043 + rand() * 0.008;
  add(t, 0.04, (x) => 0.2 * (1 - (t - 2.65) / 2.2) * env(x, 0.001, 0.008) * rand());
}
// then a grumpy low "hmph"
add(4.75, 0.35, (x) => 0.2 * env(x, 0.02, 0.12) * tone(140 - 60 * x, x) * (1 + 0.4 * tone(30, x)));
// cold: wind, then teeth-chattering tremolo
add(5.85, 3.1, (x) => 0.07 * Math.min(1, x * 2) * Math.min(1, (3.1 - x) * 2) * rand() * (0.6 + 0.4 * tone(0.7, x)));
add(6.6, 2.2, (x) => 0.09 * Math.min(1, (2.2 - x) * 3) * (tone(1900, x) + tone(2400, x)) * (tone(13, x) > 0 ? 1 : 0) * 0.5);
// loud: a thump and a springy boing
add(9.05, 0.25, (x) => 0.45 * env(x, 0.001, 0.06) * tone(90 - 120 * x, x));
add(9.1, 0.6, (x) => 0.16 * env(x, 0.005, 0.18) * tone(420 + 160 * tone(9, x) * Math.exp(-x * 4), x));
// darting eyes: quick tiny blips
for (let i = 0; i < 7; i++) add(9.8 + i * 0.3, 0.06, (x) => 0.08 * env(x, 0.002, 0.02) * tone(1300 + i * 90, x));
// alone: two slow descending notes, then soft snores
add(12.1, 0.9, (x) => 0.12 * env(x, 0.01, 0.35) * tone(659.25, x));
add(12.6, 1.2, (x) => 0.12 * env(x, 0.01, 0.5) * tone(493.88, x));
for (const t of [13.4, 14.4]) add(t, 0.8, (x) => 0.05 * Math.sin(Math.PI * x / 0.8) * rand() * (0.5 + 0.5 * tone(4, x)));
// outro: a bright sparkle as "build your own" lands
[1046.5, 1318.5, 1568.0, 2093.0].forEach((f, k) => add(15.5 + k * 0.07, 0.9, (x) => 0.07 * env(x, 0.003, 0.3) * tone(f, x)));

// fade the very ends so the loop has no click, normalise, write 16-bit wav
const fade = Math.round(0.02 * SR);
for (let i = 0; i < fade; i++) { out[i] *= i / fade; out[N - 1 - i] *= i / fade; }
let peak = 0;
for (const v of out) peak = Math.max(peak, Math.abs(v));
const gain = peak > 0 ? 0.89 / peak : 1;
const buf = Buffer.alloc(44 + N * 2);
buf.write('RIFF', 0); buf.writeUInt32LE(36 + N * 2, 4); buf.write('WAVE', 8);
buf.write('fmt ', 12); buf.writeUInt32LE(16, 16); buf.writeUInt16LE(1, 20); buf.writeUInt16LE(1, 22);
buf.writeUInt32LE(SR, 24); buf.writeUInt32LE(SR * 2, 28); buf.writeUInt16LE(2, 32); buf.writeUInt16LE(16, 34);
buf.write('data', 36); buf.writeUInt32LE(N * 2, 40);
for (let i = 0; i < N; i++) buf.writeInt16LE(Math.round(Math.max(-1, Math.min(1, out[i] * gain)) * 32767), 44 + i * 2);
fs.writeFileSync(process.argv[2] || 'blueprint.wav', buf);
console.log('wrote', process.argv[2] || 'blueprint.wav');

// Makes the app's 8-bit sound effects from plain square and triangle waves and noise: node assets/sfx/make.mjs
import { writeFileSync } from 'node:fs';

const RATE = 22050;
// Noise is a new value every cycle, from a fixed list, so the files come out the same every time.
const hiss = n => (((Math.sin(n * 127.1) * 43758.5453) % 1) + 1) % 1;
const wave = { square: (p, duty) => (p % 1 < duty ? 1 : -1), triangle: p => 1 - 4 * Math.abs((p % 1) - 0.5), noise: p => 2 * hiss(Math.floor(p)) - 1 };

// Each note: a frequency (or [from, to] to slide), a length in ms, a wave, a volume; it fades out by its end.
function render(notes) {
  const out = [];
  for (const { f, ms, type = 'square', duty = 0.5, vol = 0.25 } of notes) {
    const n = Math.round((RATE * ms) / 1000);
    let phase = 0;
    for (let i = 0; i < n; i++) {
      const t = i / n;
      phase += (Array.isArray(f) ? f[0] + (f[1] - f[0]) * t : f) / RATE;
      const env = Math.min(1, i / (RATE * 0.003)) * (1 - t) ** 1.5; // 3 ms fade-in, so no clicks
      out.push(wave[type](phase, duty) * env * vol);
    }
  }
  return out;
}

// 16-bit mono PCM in a WAV file.
function wav(samples) {
  const data = Buffer.alloc(samples.length * 2);
  samples.forEach((v, i) => data.writeInt16LE(Math.round(Math.max(-1, Math.min(1, v)) * 32767), i * 2));
  const head = Buffer.alloc(44);
  head.write('RIFF', 0);
  head.writeUInt32LE(36 + data.length, 4);
  head.write('WAVEfmt ', 8);
  head.writeUInt32LE(16, 16);
  head.writeUInt16LE(1, 20); // PCM
  head.writeUInt16LE(1, 22); // mono
  head.writeUInt32LE(RATE, 24);
  head.writeUInt32LE(RATE * 2, 28);
  head.writeUInt16LE(2, 32);
  head.writeUInt16LE(16, 34);
  head.write('data', 36);
  head.writeUInt32LE(data.length, 40);
  return Buffer.concat([head, data]);
}

const thin = f => ({ f, ms: 70, duty: 0.25 });
const SOUNDS = {
  // Six ticks up a pentatonic scale: every habit of the day sounds a step higher.
  ...Object.fromEntries([784, 880, 1047, 1175, 1319, 1568].map((f, i) => [`tick${i + 1}`, [{ f, ms: 30, duty: 0.25 }, { f: f * 1.5, ms: 55, duty: 0.25 }]])),
  hit: [{ f: [9000, 1500], ms: 40, type: 'noise', vol: 0.3 }, { f: [180, 60], ms: 90, type: 'triangle', vol: 0.6 }],
  crit: [{ f: [12000, 900], ms: 90, type: 'noise', vol: 0.36 }, { f: [240, 45], ms: 220, type: 'triangle', vol: 0.7 }],
  clear: [...[523, 659, 784].map(thin), { f: 1047, ms: 240, duty: 0.25 }],
  fanfare: [...[392, 523, 659, 784].map(f => ({ f, ms: 90 })), { f: 1047, ms: 460 }],
  coin: [...[1047, 1319, 1568].map(f => ({ f, ms: 40, type: 'triangle', vol: 0.45 })), { f: 2093, ms: 220, type: 'triangle', vol: 0.4 }],
  hurt: [{ f: [330, 110], ms: 280, vol: 0.22 }],
  bell: [{ f: 1047, ms: 1800, type: 'triangle', vol: 0.6 }], // a timer starts and ends with it
  ko: [...[523, 392, 330].map(f => ({ f, ms: 130 })), { f: [262, 131], ms: 480 }],
};
for (const [name, notes] of Object.entries(SOUNDS)) writeFileSync(new URL(`${name}.wav`, import.meta.url), wav(render(notes)));

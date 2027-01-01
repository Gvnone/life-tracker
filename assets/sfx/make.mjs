// Makes the app's sounds from noise and plain waves: node assets/sfx/make.mjs
import { writeFileSync } from 'node:fs';

const RATE = 22050;
// Noise comes from a fixed list, so the files come out the same every time.
const hiss = n => 2 * ((((Math.sin(n * 127.1) * 43758.5453) % 1) + 1) % 1) - 1;
const wave = { sine: p => Math.sin(2 * Math.PI * p), triangle: p => 1 - 4 * Math.abs((p % 1) - 0.5), saw: p => 2 * (p % 1) - 1 };

// Layers on top of each other, each starting `at` some ms and fading out by its end. A wave has a frequency, or [from, to] to slide.
// Noise has a filter that slides: `low` lets through what is under it (a punch), `high` what is above it (a blade).
function render(layers) {
  const out = new Float64Array(Math.round((RATE * Math.max(...layers.map(l => (l.at ?? 0) + l.ms))) / 1000));
  for (const { at = 0, ms, f, low, high, type = 'sine', vol = 0.5 } of layers) {
    const from = Math.round((RATE * at) / 1000), n = Math.round((RATE * ms) / 1000), [a, b] = [f ?? low ?? high].flat(), end = b ?? a;
    let phase = 0, kept = 0;
    for (let i = 0; i < n && from + i < out.length; i++) {
      const t = i / n, hz = a * (end / a) ** t, env = Math.min(1, i / (RATE * 0.003)) * (1 - t) ** 1.8; // 3 ms fade-in, so no clicks
      phase += hz / RATE;
      const raw = f ? wave[type](phase) : hiss(i + ms);
      kept += (raw - kept) * (f ? 1 : 1 - Math.exp((-2 * Math.PI * hz) / RATE));
      out[from + i] += (high ? raw - kept : kept) * env * vol;
    }
  }
  const peak = out.reduce((m, v) => Math.max(m, Math.abs(v)), 0);
  return peak > 0.95 ? out.map(v => (v * 0.95) / peak) : out;
}

// 16-bit mono PCM in a WAV file.
function wav(samples) {
  const data = Buffer.alloc(samples.length * 2);
  samples.forEach((v, i) => data.writeInt16LE(Math.round(v * 32767), i * 2));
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

// A chord like a distorted guitar's: a root, its fifth and its octave.
const power = (root, at, ms, vol = 0.16) => [1, 1.5, 2].map(k => ({ f: root * k, at, ms, type: 'saw', vol }));
const SOUNDS = {
  // Six times a blade is drawn: every habit of the day sounds a step higher.
  ...Object.fromEntries([784, 880, 1047, 1175, 1319, 1568].map((f, i) => [`tick${i + 1}`, [{ high: [900 * 1.1 ** i, 7000], at: 40, ms: 220, vol: 0.5 }, { f: f * 2, at: 60, ms: 260, type: 'triangle', vol: 0.1 }]])),
  hit: [{ low: [2600, 200], ms: 160, vol: 0.9 }, { f: [150, 36], ms: 420, vol: 0.8 }],
  crit: [{ low: [4200, 160], ms: 240, vol: 1.2 }, { f: [190, 30], ms: 620, vol: 0.9 }, { f: [95, 40], ms: 260, type: 'saw', vol: 0.2 }],
  clear: [{ f: [80, 26], ms: 900, vol: 0.8 }, { high: [600, 9000], ms: 300, vol: 0.3 }, ...power(147, 0, 130), ...power(147, 140, 130), ...power(196, 280, 760)],
  fanfare: [{ f: [90, 28], ms: 1000, vol: 0.8 }, ...power(147, 0, 150), ...power(175, 160, 150), ...power(196, 320, 150), ...power(220, 480, 950)],
  coin: [{ f: 1047, ms: 60, type: 'triangle', vol: 0.4 }, { f: 1568, at: 50, ms: 60, type: 'triangle', vol: 0.4 }, { f: 2093, at: 100, ms: 260, type: 'triangle', vol: 0.4 }],
  hurt: [{ low: [1800, 120], ms: 260, vol: 1 }, { f: [110, 34], ms: 460, vol: 0.8 }, { f: [220, 70], ms: 300, type: 'saw', vol: 0.14 }],
  bell: [{ f: 1047, ms: 1800, type: 'triangle', vol: 0.6 }], // a timer starts and ends with it
  ko: [{ f: [90, 24], ms: 1200, vol: 0.9 }, { low: [2400, 90], ms: 500, vol: 0.9 }, ...power(147, 0, 220), ...power(131, 230, 220), ...power(98, 460, 900)],
};
for (const [name, layers] of Object.entries(SOUNDS)) writeFileSync(new URL(`${name}.wav`, import.meta.url), wav(render(layers)));

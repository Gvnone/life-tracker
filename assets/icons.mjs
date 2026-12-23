// Makes the app icon in every size, a check mark that is also a sword, in LEDs: node assets/icons.mjs
import { writeFileSync } from 'node:fs';
import { crc32, deflateSync } from 'node:zlib';

const INK = { W: [255, 255, 255], I: [191, 230, 255], S: [95, 147, 189], A: [255, 180, 60], D: [200, 122, 32], B: [160, 102, 54] };
const OFF = [30, 28, 24];
const ART = `
..............
...........WW.
..........WWI.
.........WWIS.
........WWIS..
.......WWIS...
.AA...WWIS....
.AAA.WWIS.....
..AAAWIS......
...AAAS.......
..BDAAA.......
.BB.DAA.......
.AB...........
..............`.trim().split('\n');

// `cells` LEDs across, with the picture in the middle. `lit` draws it, `unlit` draws the ones that are off; no `unlit` means see-through.
function image(file, size, { cells = ART.length, lit = true, unlit = true, white = false, radius = 0.42 } = {}) {
  const pitch = size / cells, from = (cells - ART.length) / 2, depth = unlit ? 3 : 4, row = size * depth + 1, data = Buffer.alloc(row * size);
  const led = (i, j) => (lit ? INK[ART[j - from]?.[i - from]] : undefined);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const u = (x + 0.5) / pitch, v = (y + 0.5) / pitch, i = Math.floor(u), j = Math.floor(v), sum = [0, 0, 0];
    let light = 0;
    for (let b = j - 1; b <= j + 1; b++) for (let a = i - 1; a <= i + 1; a++) {
      const on = led(a, b);
      if (!on && !(unlit && a === i && b === j)) continue;
      const d = Math.hypot(u - a - 0.5, v - b - 0.5), dot = Math.max(0, Math.min(1, ((on ? radius : 0.34) - d) * pitch + 0.5));
      const k = dot + (on && !white ? 0.2 * Math.max(0, 1 - d / 1.4) ** 2 : 0); // the dot itself, and a halo around the lit ones
      light += k;
      (white ? [255, 255, 255] : on ?? OFF).forEach((c, n) => (sum[n] += c * k));
    }
    const at = y * row + 1 + x * depth;
    for (let n = 0; n < 3; n++) data[at + n] = light && (sum[n] / light) * (unlit ? Math.min(1, light) : 1);
    if (!unlit) data[at + 3] = Math.min(255, light * 255);
  }
  // A PNG by hand; each row is stored as its difference from the one above, which packs better.
  for (let y = size - 1; y >= 0; y--) {
    data[y * row] = 2;
    if (y) for (let n = 1; n < row; n++) data[y * row + n] -= data[(y - 1) * row + n];
  }
  const chunk = (type, body) => {
    const out = Buffer.alloc(12 + body.length);
    out.writeUInt32BE(body.length);
    out.write(type, 4);
    body.copy(out, 8);
    out.writeUInt32BE(crc32(out.subarray(4, 8 + body.length)), 8 + body.length);
    return out;
  };
  const head = Buffer.alloc(13);
  head.writeUInt32BE(size, 0);
  head.writeUInt32BE(size, 4);
  head[8] = 8;
  head[9] = unlit ? 2 : 6;
  const png = [Buffer.from('\x89PNG\r\n\x1a\n', 'latin1'), chunk('IHDR', head), chunk('IDAT', deflateSync(data, { level: 9 })), chunk('IEND', Buffer.alloc(0))];
  writeFileSync(new URL(file, import.meta.url), Buffer.concat(png));
}

image('icon.png', 1024, { cells: 16 });
image('favicon.png', 48, { radius: 0.5 });
// Android cuts its icon into any shape, so the picture keeps to the middle.
image('android-icon-background.png', 512, { cells: 28, lit: false });
image('android-icon-foreground.png', 512, { cells: 28, unlit: false });
image('android-icon-monochrome.png', 512, { cells: 28, unlit: false, white: true, radius: 0.46 });
// The web version on a Home Screen.
image('../public/apple-touch-icon.png', 180, { cells: 16 });
image('../public/icon-192.png', 192, { cells: 16 });
image('../public/icon-512.png', 512, { cells: 16 });
image('../public/icon-maskable.png', 512, { cells: 20 });

// Makes the app icon in every size, a check mark that is also a sword, and the picture for shared links, in LEDs: node assets/icons.mjs
import { writeFileSync } from 'node:fs';
import { crc32, deflateSync } from 'node:zlib';
import { battle, H, mix, panel, put, textWidth, W, write } from '../scene.ts';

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

// `cells` LEDs across, with the picture in the middle, or `shown` for the colour at any LED. `lit` draws it, `unlit` draws the ones that are off;
// no `unlit` means see-through.
function image(file, size, { high = size, cells = ART.length, lit = true, unlit = true, white = false, radius = 0.42, shown } = {}) {
  const pitch = size / cells, from = (cells - ART.length) / 2, depth = unlit ? 3 : 4, row = size * depth + 1, data = Buffer.alloc(row * high);
  const led = shown ?? ((i, j) => (lit ? INK[ART[j - from]?.[i - from]] : undefined));
  for (let y = 0; y < high; y++) for (let x = 0; x < size; x++) {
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
  for (let y = high - 1; y >= 0; y--) {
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
  head.writeUInt32BE(high, 4);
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

// What a chat shows when someone shares the link: the name above a fight, which fades out at the sides.
const card = panel(80, 42), led = ['#ffb547', '#a86c1c', '#1d1404'], side = (card.w - W) / 2;
const hero = { look: 'Warrior', led, cape: '#46d483', hp: 80, max: 100, xp: 0, pet: 'slime' }, boss = { name: 'Ash Drake', hp: 180, max: 250, won: false };
battle({ hero, boss, hour: 0, fx: [] }, 0).px.forEach((c, i) => {
  if (c) put(card, side + (i % W), card.h - H + Math.floor(i / W), mix(c, Math.min(1, (Math.min(i % W, W - 1 - (i % W)) + 1) / 5)));
});
write(card, 'LIFE TRACKER', Math.floor((card.w - textWidth('LIFE TRACKER', { big: true })) / 2), 3, led[0], { big: true, edge: true });
const rgb = c => (c ? [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16)) : undefined);
image('../public/preview.png', 1200, { high: 630, cells: card.w, shown: (i, j) => (i < 0 || i >= card.w ? undefined : rgb(card.px[j * card.w + i])) });

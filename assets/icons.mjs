// Makes the app icon in every size (you under the evening sky) and the picture for shared links (the steppe at dusk, with you, a boss and flowers)
// from the app's own figures: node assets/icons.mjs. Needs a Mac with Google Chrome, which does the drawing.
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { foe, hero, ramp, shape, YOU } from '../figures.ts';
import { camp, flower, ground, meadow, sky, SKY } from '../land.ts';

const CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', LED = '#ffb547', here = f => new URL(f, import.meta.url).pathname, dir = mkdtempSync(join(tmpdir(), 'icons-'));
const draw = marks => marks.map(({ d, fill, stroke, width }) => `<path d="${d}" fill="${fill ?? 'none'}"${stroke ? ` stroke="${stroke}" stroke-width="${width}" stroke-linecap="round"` : ''}/>`).join('');
const put = (marks, { x, y }) => `<g transform="translate(${x} ${y})">${draw(marks)}</g>`;
function shoot(name, svg, width, height, box) {
  const page = join(dir, `${name}.html`), out = join(dir, `${name}.png`), font = readFileSync(here('../node_modules/@expo-google-fonts/rubik/900Black_Italic/Rubik_900Black_Italic.ttf')).toString('base64');
  writeFileSync(page, `<style>@font-face{font-family:R;src:url(data:font/ttf;base64,${font})}body{margin:0}svg{display:block}text{font-family:R}</style><svg width="${width}" height="${height}" viewBox="${box}">${svg}</svg>`);
  execFileSync(CHROME, ['--headless=new', '--hide-scrollbars', '--force-device-scale-factor=1', '--default-background-color=00000000', '--virtual-time-budget=3000', `--window-size=${width},${height}`, `--screenshot=${out}`, `file://${page}`], { stdio: 'ignore' });
  return out;
}
const save = (from, size, to) => execFileSync('sips', ['-Z', String(size), from, '--out', here(to)], { stdio: 'ignore' });

// Your head, close up, in front of the evening sky. Android cuts its icon into any shape, so there the picture keeps to the middle.
const evening = Array.from({ length: 60 }, (_, i) => `<path d="M-60 ${-40 + i * 3.6}h260v4h-260z" fill="${ramp(SKY.dusk.sky, (i - 8) / 42, 60)}"/>`).join('');
const head = draw(hero('Novice', 100, LED)), back = `${evening}<circle cx="54" cy="66" r="52" fill="rgba(255,226,160,.16)"/><circle cx="54" cy="66" r="43" fill="#ffd27a"/>`;
const near = '5 26 93 93', far = '-4 18 112 112';
const icon = shoot('icon', back + head, 1024, 1024, near);
save(icon, 1024, 'icon.png');
save(icon, 48, 'favicon.png');
save(icon, 180, '../public/apple-touch-icon.png');
for (const size of [192, 512]) save(icon, size, `../public/icon-${size}.png`);
save(shoot('mask', back + head, 1024, 1024, '4 26 96 96'), 512, '../public/icon-maskable.png');
save(shoot('behind', back, 1024, 1024, far), 512, 'android-icon-background.png');
save(shoot('front', head, 1024, 1024, far), 512, 'android-icon-foreground.png');
const flat = f => shape(f.at.map(([x, y]) => [x, y])), hood = YOU.Novice.filter(f => f.part !== 'eye').map(flat).join(''), eyes = YOU.Novice.filter(f => f.part === 'eye').map(flat).join('');
save(shoot('one', `<mask id="m"><path d="${hood}" fill="#fff"/><path d="${eyes}" fill="#000"/></mask><path d="${hood}" fill="#fff" stroke="#fff" mask="url(#m)"/>`, 1024, 1024, far), 512, 'android-icon-monochrome.png');

// What a chat shows when someone shares the link.
const w = 667, h = 350, x0 = (390 - w) / 2, area = [x0 - 8, x0 + w + 8, h + 8], colors = ['#ff8c70', '#5ee0a0', '#62bcff', '#b09cff', '#ff94d2', '#ffb547'];
const word = (text, x, y, size, color) => `<text x="${x}" y="${y}" font-size="${size}" fill="${color}" stroke="#15123a" stroke-width="18" stroke-linejoin="round" paint-order="stroke">${text}</text>`;
const beds = Array.from({ length: 13 }, (_, i) => { const x = 150 + i * 26; return draw(flower(x, ground(x, h) + 3, 32 + ((i * 17) % 24), 14, colors[(i * 5) % 6], 1)); }).join('');
save(shoot('preview', `${draw(sky('dusk', 18, ...area))}${put(foe('Night Wolf', 250), { x: 262, y: 20 })}${draw(camp('dusk', ...area))}${put(hero('Warrior', 156, LED), { x: -66, y: 132 })}${draw(meadow('dusk', ...area))}${beds}
  ${word('Life', x0 + 22, 82, 78, '#fff')}${word('tracker', x0 + 22, 154, 78, LED)}`, 1200, 630, `${x0} 0 ${w} ${h}`), 1200, '../public/preview.png');
rmSync(dir, { recursive: true });

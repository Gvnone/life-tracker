// Makes the app icon in every size (you, in ink on your colour) and the picture for shared links (ink on one side of a blow, colour inside it)
// from the app's own figures: node assets/icons.mjs. Needs a Mac with Google Chrome, which does the drawing.
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { AIM, claw, cut, dark, FOE, foe, ME, NOISE, pal, paper, PINK, sample, shape, star, YOU } from '../ink.ts';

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

// Your head, close up. Android cuts its icon into any shape, so there the picture keeps to the middle.
const head = draw(pal(YOU.Novice, 100, 1.46, { cols: 52 })), back = draw(paper({ x: -60, y: -60, w: 260, h: 260 }, 1, LED));
const near = '14 38 80 80', far = '4 30 100 100';
const icon = shoot('icon', back + head, 1024, 1024, near);
save(icon, 1024, 'icon.png');
save(icon, 48, 'favicon.png');
save(icon, 180, '../public/apple-touch-icon.png');
for (const size of [192, 512]) save(icon, size, `../public/icon-${size}.png`);
save(shoot('mask', back + head, 1024, 1024, '9 33 90 90'), 512, '../public/icon-maskable.png');
save(shoot('behind', back, 1024, 1024, far), 512, 'android-icon-background.png');
save(shoot('front', head, 1024, 1024, far), 512, 'android-icon-foreground.png');
const cells = sample(YOU.Novice, 52, 1.46).filter(c => c.part !== 'eye'), q = 100 / 52;
save(shoot('one', `<path d="${cells.map(c => `M${c.x * q} ${c.y * q}h${q + 0.1}v${q + 0.1}h${-q - 0.1}z`).join('')}" fill="#fff"/>`, 1024, 1024, far), 512, 'android-icon-monochrome.png');

// What a chat shows when someone shares the link.
const w = 667, h = 350, x0 = (390 - w) / 2, area = { x: x0 - 20, y: -20, w: w + 40, h: h + 40 }, mine = shape([[area.x, -20], [cut(-20), -20], [cut(h + 20), h + 20], [area.x, h + 20]]);
const side = led => `${draw(dark(area, 1, 'Night Wolf', !!led))}${put(foe('Night Wolf', FOE.w, { hot: !!led, open: 1 }), FOE)}
  <g clip-path="url(#mine)">${draw(paper(area, 1, led))}${put(pal(YOU.Warrior, ME.w, 1.46, led ? { led } : {}), ME)}</g>
  <path d="M${cut(-20)} -20L${cut(h + 20)} ${h + 20}" stroke="${led ? '#fff' : '#000'}" stroke-width="${led ? 8 : 17}"/><path d="M${cut(-20)} -20L${cut(h + 20)} ${h + 20}" stroke="#fff" stroke-width="8"/>`;
const word = (text, x, y, size, color, edge, turn) => `<text transform="translate(${x} ${y}) rotate(${turn})" font-size="${size}" fill="${color}" stroke="#000" stroke-width="${edge}" stroke-linejoin="round" paint-order="stroke">${text}</text>`;
const don = [[34, '#000'], [17, '#fff']].flatMap(([width, color]) => NOISE.don.map((d, i) => `<path d="${d}" transform="translate(-50 ${i * 104})" fill="none" stroke="${color}" stroke-width="${width}"/>`)).join('');
const claws = [0, 1, 2].map(i => claw(372 - i * 44, 62 + i * 6, 250 - i * 42, 232 + i * 4, 6.4, i * 5)).join('');
save(shoot('preview', `<clipPath id="mine"><path d="${mine}"/></clipPath><clipPath id="burst"><path d="${star(AIM.x, AIM.y - 20, 235, 5)}"/></clipPath>
  ${side('')}<g clip-path="url(#burst)">${side(LED)}<path d="${claws}" fill="${PINK}"/></g>
  <g transform="translate(452 62) rotate(8) scale(.72)">${don}</g>${word('Life', x0 + 24, 226, 92, '#fff', 24, -7)}${word('tracker', x0 + 30, 308, 92, LED, 24, -7)}`, 1200, 630, `${x0} 0 ${w} ${h}`), 1200, '../public/preview.png');
rmSync(dir, { recursive: true });

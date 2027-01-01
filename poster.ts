// A week as a picture to share: the fight, a bar for every day that fills up with what got done, and the XP it all brought.
// shortcut: only on the web, where the app lives; a real phone build has no canvas and needs another way.
import { addDays, type Tally } from './habits';
import { RED, shape } from './ink';
import { dateText, dayName, tr } from './lang';
import { draw, type Scene, write } from './stage';
import { C } from './theme';

export type Poster = { scene: Scene; days: Tally[]; xp: number; perfect: boolean };
export function poster({ scene, days, xp, perfect }: Poster): Promise<Blob> {
  const canvas = Object.assign(document.createElement('canvas'), { width: 1080, height: 1440 }), c = canvas.getContext('2d')!, monday = days[0].day;
  c.fillStyle = '#000000';
  c.fillRect(0, 0, 1080, 1440);
  c.save();
  c.scale(2, 2);
  draw(c, scene, 540, 400, -1);
  c.restore();
  // The lower half slides over the fight, like the app's own pages do.
  c.fillStyle = '#000000';
  const edge = [[-20, 800], [1100, 738], [1100, 1460], [-20, 1460]];
  c.fill(new Path2D(shape(edge)));
  [c.strokeStyle, c.lineWidth] = ['#ffffff', 10];
  c.stroke(new Path2D(`M-20 800L1100 738`));
  write(c, { text: perfect ? tr('Perfect week') : tr('My week'), x: 56, y: 890, size: 118, wide: 960, color: '#ffffff', edge: 34, turn: -3.2 });
  const date = (day: string) => dateText(day, { day: 'numeric', month: 'short' });
  write(c, { text: `${date(monday)} – ${date(addDays(monday, 6))}`, x: 60, y: 956, size: 38, color: '#bdbdc6', plain: true, turn: -3.2 });

  for (let i = 0; i < 7; i++) {
    const x = 74 + i * 136, y = 1180 - i * 7.6, d = days[i], k = d?.due ? d.done / d.due : 0, bar = (from: number, to: number) => shape([[x + from * 0.21, y - from], [x + 104 + from * 0.21, y - from], [x + 104 + to * 0.21, y - to], [x + to * 0.21, y - to]]);
    c.fillStyle = k >= 1 ? C.led : k ? '#ffffff' : RED;
    if (d?.due) c.fill(new Path2D(bar(0, Math.max(12, 170 * k))));
    [c.strokeStyle, c.lineWidth] = [d?.due ? '#ffffff' : '#5a5a63', 6]; // dim: nothing due, or still to come
    c.stroke(new Path2D(bar(0, 170)));
    write(c, { text: dayName(i, 3), x: x + 48, y: y + 44, size: 30, align: 'center', color: '#bdbdc6', plain: true });
  }
  write(c, { text: `${xp < 0 ? '−' : '+'}${Math.abs(xp).toLocaleString('en-GB')} XP`, x: 56, y: 1372, size: 112, wide: 620, color: C.led });
  write(c, { text: 'life.duulga.dev', x: 1024, y: 1372, size: 36, align: 'right', color: '#ffffff', plain: true });
  return new Promise((done, fail) => canvas.toBlob(b => (b ? done(b) : fail(new Error('no picture'))), 'image/png'));
}

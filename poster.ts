// A week as a picture to share: the fight, a flower for every day that opens with what got done, and the XP it all brought.
// shortcut: only on the web, where the app lives; a real phone build has no canvas and needs another way.
import { addDays, type Tally } from './habits';
import { flower } from './land';
import { dateText, dayName, tr } from './lang';
import { draw, put, type Scene, write } from './stage';
import { C } from './theme';

export type Poster = { scene: Scene; days: Tally[]; xp: number; perfect: boolean };
export function poster({ scene, days, xp, perfect }: Poster): Promise<Blob> {
  const canvas = Object.assign(document.createElement('canvas'), { width: 1080, height: 1440 }), c = canvas.getContext('2d')!, monday = days[0].day;
  c.save();
  c.scale(2, 2);
  draw(c, scene, 540, 400, Date.now());
  c.restore();
  c.fillStyle = C.bg; // also over what stands behind the last hill
  c.fillRect(0, 800, 1080, 640);
  write(c, { text: perfect ? tr('Perfect week') : tr('My week'), x: 56, y: 872, size: 112, wide: 960, color: '#ffffff' });
  const date = (day: string) => dateText(day, { day: 'numeric', month: 'short' });
  write(c, { text: `${date(monday)} – ${date(addDays(monday, 6))}`, x: 60, y: 932, size: 38, color: C.ink2, plain: true });

  for (let i = 0; i < 7; i++) {
    const x = 120 + i * 140, y = 1190, d = days[i], k = d?.due ? d.done / d.due : 0;
    put(c, flower(x, y, 150, 50, k ? C.led : d?.due ? C.red : C.line2, k >= 1 ? 1 : k && 0.35 + 0.4 * k)); // a bud: nothing due, nothing done, or still to come
    write(c, { text: dayName(i, 3), x, y: y + 48, size: 30, align: 'center', color: C.ink2, plain: true });
  }
  write(c, { text: `${xp < 0 ? '−' : '+'}${Math.abs(xp).toLocaleString('en-GB')} XP`, x: 56, y: 1374, size: 108, wide: 620, color: C.led });
  write(c, { text: 'life.duulga.dev', x: 1024, y: 1374, size: 36, align: 'right', color: '#ffffff', plain: true });
  return new Promise((done, fail) => canvas.toBlob(b => (b ? done(b) : fail(new Error('no picture'))), 'image/png'));
}

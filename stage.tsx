import { useEffect, useReducer, useRef } from 'react';
import { View } from 'react-native';
import Svg, { ClipPath, Defs, G, Path, Rect, Text as SvgText } from 'react-native-svg';
import { AIM, claw, cut, dark, FOE, foe, FRIENDS, ME, type Mark, mix, NOISE, pal, paper, PET, PINK, RED, rnd, sample, shadow, shape, star, YOU } from './ink';
import { C, F, motion, NATIVE } from './theme';

// The page at the top of every tab: you on white paper, the boss on black, a slanted line between you. It rests in ink; a blow bursts
// it into colour for a second, and a cleared day keeps the colour. Everything is measured on a page 390 wide, and wider on wide screens.
export type Word = { text: string; x: number; y: number; size: number; color: string; wide?: number; align?: 'left' | 'center' | 'right'; edge?: number; rim?: string; turn?: number; plain?: boolean };
export type Blow = { at: number; kind: 'hit' | 'gain' | 'touch' | 'hurt'; n: number; crit?: boolean; clear?: string; fall?: boolean };
export type Side = { name: string; hp: number; max: number; note: string };
export type Scene = {
  id: string; // another one turns the page
  tall: number; // how much of the page has to fit
  you?: { look: string; cape: string; pet: string };
  foe?: { name: string; hurt: number; won: boolean }; // `hurt` is the share of its life that is gone
  hot?: boolean; torn?: boolean; blow?: Blow; lift?: number;
  bars?: { you: Side; foe?: Side; xp: number; clock: () => string; combo: number; word: string };
  words?: (h: number) => Word[];
};

export const WIND_UP = 280; // from the tick to the blow landing, while the eyes flash by
export const FIGHT_MS = 1300, LAST_MS = 2200; // how long a blow is on the page, and the one that ends a day or a boss
export const TURN_MS = 260; // a page turning
const STOP = 90; // the picture freezes when a blow lands
const waitOf = (b: Blow) => (b.kind === 'touch' ? 90 : WIND_UP);
const clamp = (v: number) => Math.max(0, Math.min(1, v));

type Ctx = CanvasRenderingContext2D;
function ink(c: Ctx, marks: Mark[]) {
  c.lineCap = 'round';
  for (const { d, fill, stroke, width } of marks) {
    const p = new Path2D(d);
    if (fill) {
      c.fillStyle = fill;
      c.fill(p);
    }
    if (stroke) {
      [c.strokeStyle, c.lineWidth] = [stroke, width!];
      c.stroke(p);
    }
  }
}
// Every figure is drawn once and then only moved around.
type Box = { x: number; y: number; w: number; h: number };
const kept = new Map<string, HTMLCanvasElement>();
function lay(c: Ctx, key: string, box: Box, make: () => Mark[], dx = 0, dy = 0, page = false) {
  let l = kept.get(key);
  if (!l) {
    if (kept.size > 48) kept.clear(); // shortcut: throws everything away now and then; keep the last used ones if that ever stutters
    l = Object.assign(document.createElement('canvas'), { width: box.w * 2, height: box.h * 2 });
    const k = l.getContext('2d')!;
    k.scale(2, 2);
    if (page) k.translate(-box.x, -box.y); // drawn where it stands on the page, not from its own corner
    ink(k, make());
    kept.set(key, l);
  }
  c.drawImage(l, box.x + dx, box.y + dy, box.w, box.h);
}

export function write(c: Ctx, { text, x, y, size, color, wide = 0, align = 'left', edge = 0, rim = '#000000', turn = 0, plain }: Word, zoom = 1) {
  c.save();
  c.translate(x, y);
  c.rotate((turn * Math.PI) / 180);
  c.scale(zoom, zoom);
  c.textAlign = align;
  c.font = `${size}px ${plain ? F.semi : F.big}`;
  const w = c.measureText(text).width, k = wide && w > wide ? wide / w : 1;
  c.scale(k, k);
  if (edge) {
    [c.lineJoin, c.lineWidth, c.strokeStyle] = ['round', edge, rim];
    c.strokeText(text, 0, 0);
  }
  c.fillStyle = color;
  c.fillText(text, 0, 0);
  c.restore();
  return w * k;
}

type Now = { a: number; live: boolean; hard: number; beat: number; open: number; wild: number; lunge: number; back: number; shift: number; fall: number; flash: boolean };
// The fight itself, in one of its two skins.
function side(c: Ctx, s: Scene, area: Box, m: Now, hot: boolean) {
  const led = C.led, red = hot ? PINK : RED, wide = Math.round(area.w), name = s.foe?.name ?? '', edge = (y: number) => cut(y, m.shift), last = area.y + area.h;
  lay(c, `dark${hot}${m.wild}${name}${wide}`, area, () => dark(area, 1 + m.wild, name, hot), 0, 0, true);
  if (s.foe) {
    const { hurt, won } = s.foe;
    const body = () => {
      if (m.flash) lay(c, `flash${name}`, FOE, () => shadow(name, FOE.w, '#ffffff'), m.back, -(s.lift ?? 0));
      else lay(c, `foe${name}${hot}${m.open}`, FOE, () => foe(name, FOE.w, { hot, open: m.open }), m.back, m.beat * 2 - (s.lift ?? 0));
      c.fillStyle = red;
      // Marks that stay: the less life it has left, the more there are.
      for (let i = 0; i < Math.round(hurt * 6); i++) {
        const f = i % 2 ? 1 : -1, x = AIM.x + f * (74 + rnd(i + 3) * 22) - (i % 3) * 22 * f, y = 86 + rnd(i + 40) * 74;
        c.fill(new Path2D(claw(x + m.back, y, x + m.back - f * (104 + rnd(i + 8) * 40), y + 140 + rnd(i + 17) * 40, 3.6 + rnd(i) * 2, i * 9)));
      }
      const b = s.blow;
      if (b?.kind === 'hit' && m.live && m.a > 0) {
        c.globalAlpha = 1 - clamp((m.a - 900) / 400);
        for (let i = 0; i < 3; i++) {
          const f = b.at % 2 ? 1 : -1, x = AIM.x + f * (104 + rnd(b.at % 97) * 18) - i * 44 * f, y = 84 + i * 6, to = clamp((m.a - i * 45) / 90);
          if (to) c.fill(new Path2D(claw(x + m.back, y, x + m.back - f * (120 + rnd(i) * 30), y + 165 + rnd(i + 7) * 30, 6.4, i * 5, to)));
        }
        c.globalAlpha = 1;
      }
    };
    if (!won || !m.fall) body();
    else for (const h of [-1, 1]) { // cut in two
      c.save();
      c.translate(h * 16 * m.fall, h * 44 * m.fall);
      c.rotate(h * 0.05 * m.fall);
      c.clip(new Path2D(shape(h < 0 ? [[40, -90], [900, -90], [900, 120], [460, 120], [60, 300]] : [[60, 300], [460, 120], [900, 120], [900, 700], [60, 700]])));
      body();
      c.restore();
    }
  }
  c.save();
  c.clip(new Path2D(shape([[area.x - 40, area.y - 20], [edge(area.y - 20), area.y - 20], [edge(last + 20), last + 20], [area.x - 40, last + 20]])));
  lay(c, `paper${hot ? led : ''}${hot ? 0 : m.wild}${wide}`, area, () => paper(area, 1 + m.wild, hot ? led : ''), 0, 0, true);
  if (s.you) {
    const { look, cape, pet } = s.you, up = m.beat * 2 - (s.lift ?? 0);
    lay(c, `me${look}${hot ? led + cape : ''}`, ME, () => pal(YOU[look] ?? YOU.Novice, ME.w, 1.46, hot ? { led, cape } : {}), m.lunge, up);
    if (pet) lay(c, `pet${pet}${hot ? led : ''}`, PET, () => pal(FRIENDS[pet], PET.w, 1, { led: hot ? led : undefined, cols: 38 }), m.lunge * 0.5, -(s.lift ?? 0) - m.beat * 3);
    if (s.torn || (s.blow?.kind === 'hurt' && m.live && m.a > 0)) {
      c.fillStyle = red;
      c.globalAlpha = s.torn ? 1 : 1 - clamp((m.a - 900) / 400);
      for (let i = 0; i < 3; i++) c.fill(new Path2D(claw(190 - i * 42, 96 + i * 6 - (s.lift ?? 0), 74 - i * 40, 280 + i * 4 - (s.lift ?? 0), 8, i * 7, s.torn ? 1 : clamp((m.a - i * 45) / 90))));
      c.globalAlpha = 1;
    }
  }
  c.restore();
  for (const [w, color] of hot ? [[8, '#ffffff']] as const : [[17, '#000000'], [8, '#ffffff']] as const) {
    [c.strokeStyle, c.lineWidth] = [color, w];
    c.stroke(new Path2D(`M${edge(area.y - 20)} ${area.y - 20}L${edge(last + 20)} ${last + 20}`));
  }
  if (m.live && m.a > 0 && m.a < 240) {
    const q = 1 - m.a / 240, x = s.blow!.kind === 'hurt' ? 110 : AIM.x, y = s.blow!.kind === 'hurt' ? 190 : AIM.y;
    c.fillStyle = hot ? PINK : '#ffffff';
    c.fill(new Path2D(star(x, y, (90 + 60 * m.hard) * (0.7 + 0.3 * q), s.blow!.at % 97)));
    c.fillStyle = hot ? '#ffffff' : RED;
    c.fill(new Path2D(star(x, y, (66 + 46 * m.hard) * q, s.blow!.at % 97)));
  }
}

// A bar in a fighting game: it empties towards the middle, and the piece just lost stays white for a moment.
function bar(c: Ctx, x: number, share: number, lag: number, hot: boolean, yours: boolean) {
  const w = 142, h = 15, part = (k: number, color: string) => {
    c.fillStyle = color;
    c.fillRect(yours ? 0 : w * (1 - k), 0, w * k, h);
  };
  c.save();
  c.translate(x, 14);
  c.transform(1, 0, -0.45, 1, 0, 0);
  part(1, yours ? '#ffffff' : hot ? mix(PINK, 0.24) : '#000000');
  part(clamp(lag), yours ? RED : '#ffffff');
  part(clamp(share), yours ? '#000000' : hot ? PINK : RED);
  [c.strokeStyle, c.lineWidth] = [yours ? '#000000' : '#ffffff', 2.5];
  c.strokeRect(0, 0, w, h);
  c.restore();
}

// The strip before a blow: only your eyes, white in the dark.
const EYES = { x: -20, y: 122, w: 430, h: 130 };
const eyes = (): Mark[] => {
  const q = 430 / 130;
  const cells = sample(YOU.Novice, 266, 1.46).map(c => ({ ...c, x: c.x - 77, y: c.y - 156 })).filter(c => c.x >= 0 && c.x < 130 && c.y >= 0 && c.y < 40);
  return [{ d: 'M0 0H430V130H0Z', fill: '#000000' }, { d: cells.filter(c => c.part === 'eye').map(c => `M${c.x * q} ${c.y * q}h${q + 0.3}v${q + 0.3}h-${q + 0.3}z`).join(''), fill: '#ffffff' }];
};

// Draws the whole page at the moment `t`. The page is `w` by `h`, with its middle at 195.
export function draw(c: Ctx, s: Scene, w: number, h: number, t: number) {
  const b = s.blow, wait = b ? waitOf(b) : 0, d = b ? t - b.at : 1e9, a = d - wait, live = !motion.calm && !!b && a < (b.fall || b.clear ? LAST_MS : FIGHT_MS) && d >= 0, hit = b?.kind === 'hit' || b?.kind === 'gain';
  const hard = !b ? 0 : b.clear || b.fall ? 1.5 : b.kind === 'touch' ? 0.5 : b.crit ? 1.2 : 0.9, spare = (w - 390) / 2, area = { x: -spare - 20, y: -20, w: w + 40, h: h + 40 };
  const m: Now = { a, live, hard, beat: !motion.calm && !s.foe?.won && t % 1100 < 550 ? 1 : 0, open: 0, wild: 0, lunge: 0, back: 0, shift: 0, fall: s.foe?.won ? 1 : 0, flash: false };
  m.open = m.beat || (live && a > 0 && a < 600) ? 1 : 0;
  let sx = 0, sy = 0;
  if (live) {
    const f = a > 0 ? hard * Math.max(0, 1 - Math.max(0, a - STOP) / 420) : 0, way = b!.kind === 'hurt' ? -1 : 1;
    m.lunge = way * (a < 0 ? (d / wait) ** 3 * 46 : 46 * Math.max(0, 1 - Math.max(0, a - STOP) / 260)) * (b!.kind === 'touch' ? 0.4 : 1);
    m.back = way > 0 ? 30 * f : 0;
    m.shift = way * 34 * f;
    m.flash = way > 0 && a > 0 && a < STOP;
    if (a > STOP) [sx, sy] = [Math.sin(d * 0.09) * 9 * f, Math.cos(d * 0.11) * 6 * f];
    if (a > 0 && a < 700) m.wild = 1 + (Math.floor(a / 60) % 2);
    if (b!.fall) m.fall = 1 - (1 - clamp((a - 260) / 420)) ** 3;
  }
  c.save();
  c.translate(spare + sx, sy);
  // How far the colour has spread: out from the blow, and back when the ink returns. A cleared day keeps it.
  const stays = s.hot && !(live && b!.clear), r = stays ? 1 : live && hit && a > 0 ? clamp(a / 200) * (s.hot ? 1 : 1 - clamp((a - 850) / 350)) : 0;
  if (r < 1) side(c, s, area, m, false);
  if (r > 0) {
    c.save();
    if (r < 1) c.clip(new Path2D(star(AIM.x, AIM.y, 20 + r * (w + 860), 5)));
    side(c, s, area, m, true);
    c.restore();
  }
  c.restore();
  c.save();
  c.translate(spare, 0);
  if (live && (b!.kind === 'hit' || b!.kind === 'gain') && d < wait + 60) {
    const g = d < 90 ? 1 - (d / 90) ** 2 : 0, o = clamp((d - wait) / 60), strip = new Path2D(shape([[-900, 190], [-30, 146], [430, 110], [900, 73], [900, 189], [430, 226], [-30, 256], [-900, 300]]));
    c.save();
    c.translate(-g * w + o * 60, 0);
    c.globalAlpha = 1 - o;
    c.fillStyle = '#000000';
    c.fill(strip);
    c.save();
    c.clip(strip);
    lay(c, 'eyes', EYES, eyes, d * 0.05);
    c.restore();
    for (const [width, color] of [[11, '#000000'], [5, '#ffffff']] as const) {
      [c.lineWidth, c.strokeStyle] = [width, color];
      c.stroke(strip);
    }
    c.restore();
  }
  if (s.bars) {
    const { you, foe: him, xp, clock, combo, word } = s.bars, back = live && a < 0 ? b!.n : 0, lag = (n: number) => (live && a > 0 ? n * (1 - clamp((a - 450) / 500)) : 0);
    const out = Math.min(spare, 80); // a wide page has its bars further apart
    const hurt = b?.kind === 'hurt', mine = you.hp + (hurt ? back : 0), rim = r > 0 ? C.led : '#ffffff';
    c.save();
    c.translate(-out, 0);
    bar(c, 20, mine / you.max, (mine + (hurt && live ? lag(b.n) : 0)) / you.max, r > 0, true);
    write(c, { text: you.name, x: 13, y: 48, size: 17, wide: 150, color: '#000000', edge: 5, rim });
    write(c, { text: you.note.replace('#', String(mine)), x: 11, y: 65, size: 13, wide: 150, color: '#000000', plain: true, edge: 4, rim });
    c.fillStyle = '#000000'; // the way to the next level
    c.fillRect(11, 71, 96, 5);
    c.fillStyle = r > 0 ? '#ffffff' : RED;
    c.fillRect(12, 72, 94 * clamp(xp), 3);
    c.restore();
    if (him) {
      c.save();
      c.translate(out, 0);
      const left = him.hp + (b?.kind === 'hit' ? back : 0);
      bar(c, 234, left / him.max, (left + (b?.kind === 'hit' && live ? lag(b.n) : 0)) / him.max, r > 0, false);
      write(c, { text: him.name, x: 376, y: 48, size: 17, wide: 150, align: 'right', color: '#ffffff', edge: 5 });
      write(c, { text: him.note.replace('#', String(left)), x: 374, y: 65, size: 13, wide: 160, align: 'right', color: '#ffffff', plain: true, edge: 4 });
      c.restore();
    }
    if (s.foe?.won && !live) write(c, { text: 'K.O.', x: 300, y: Math.min(h - 90, 226), size: 78, align: 'center', color: '#ffffff', edge: 13, turn: -8 });
    const time = clock();
    if (time) {
      c.fillStyle = '#000000';
      c.strokeStyle = '#ffffff';
      c.lineWidth = 2.5;
      const box = new Path2D(shape([[179, 8], [225, 8], [213, 35], [167, 35]]));
      c.fill(box);
      c.stroke(box);
      write(c, { text: time, x: 196, y: 28, size: 17, wide: 38, align: 'center', color: '#ffffff' });
    }
    if (combo > 0) {
      const now = combo - (b?.clear && live && a < 0 ? 1 : 0), punch = b?.clear && live && a > 0 ? 1 + 0.45 * (1 - clamp(a / 300)) : 1, [first, second = ''] = word.split(' ');
      c.save();
      c.translate(14 - out, h - 40);
      c.rotate(-0.12);
      const over = write(c, { text: String(now), x: 0, y: 0, size: 98, wide: 190, color: '#ffffff', edge: 13 }, punch) * punch + 8;
      write(c, { text: first, x: over, y: -36, size: 29, color: '#ffffff', edge: 9 });
      write(c, { text: second, x: over - 4, y: -7, size: 29, color: '#ffffff', edge: 9 });
      c.restore();
    }
  }
  for (const line of s.words?.(h) ?? []) write(c, line);
  if (live && a > 0 && b!.kind !== 'touch') {
    const k = clamp(a / 950), zoom = k < 0.14 ? 1.7 - 5 * k : 1, up = clamp((k - 0.75) * 4), his = b!.kind === 'hurt';
    c.globalAlpha = 1 - up;
    write(c, { text: his ? `−${b!.n}` : b!.kind === 'gain' ? `+${b!.n} XP` : String(b!.n), x: his ? 130 : 196, y: 214 - 18 * up, size: b!.kind === 'gain' ? 60 : 84, align: 'center', edge: 14, turn: -8, color: his ? RED : '#fff27a' }, zoom);
    if (b!.kind === 'hit' && (b!.crit || b!.fall || b!.clear)) {
      c.translate(338, 74);
      c.rotate(0.15);
      c.scale(0.62 * zoom, 0.62 * zoom);
      [c.lineCap, c.lineJoin] = ['butt', 'miter'];
      for (const [width, color] of [[34, '#000000'], [17, '#ffffff']] as const) NOISE[b!.crit || b!.fall ? 'don' : 'zan'].forEach((sign, i) => {
        c.save();
        c.translate(-50, i * 104);
        [c.lineWidth, c.strokeStyle] = [width, color];
        c.stroke(new Path2D(sign));
        c.restore();
      });
    }
  }
  c.restore();
  const big = b?.fall ? 'K.O.' : b?.clear, on = a - 480;
  if (live && big && on > 0) {
    c.save();
    c.globalAlpha = clamp(on / 120) * (1 - clamp((on - 1450) / 200));
    write(c, { text: big, x: w / 2, y: Math.min(h - 100, 240), size: 140, wide: 350, align: 'center', edge: 20, turn: -8, color: '#ffffff' }, 1 + 2 * (1 - clamp(on / 200)) ** 2);
    c.restore();
  }
}

type Props = { scene: Scene; width: number; height: number; label: string };
// The page has to show `tall` of its height, and never less than its width.
const zoomOf = (s: Scene, width: number, height: number) => Math.min(width / 390, height / s.tall);

function Canvas({ scene, width, height }: Props) {
  const el = useRef<HTMLCanvasElement>(null), now = useRef(scene), old = useRef<{ page: HTMLCanvasElement; at: number } | null>(null), shown = useRef(scene.id);
  now.current = scene;
  useEffect(() => {
    const canvas = el.current!, c = canvas.getContext('2d')!, dots = Math.min(3, devicePixelRatio || 1);
    let frame = 0, timer: ReturnType<typeof setTimeout>;
    const loop = () => {
      const s = now.current, t = Date.now(), W = Math.round(width * dots), H = Math.round(height * dots), k = zoomOf(s, width, height) * dots;
      if (shown.current !== s.id) { // turn the page: the old one goes behind a slanted edge
        if (!motion.calm && canvas.width === W && canvas.height === H) {
          const page = Object.assign(document.createElement('canvas'), { width: W, height: H });
          page.getContext('2d')!.drawImage(canvas, 0, 0);
          old.current = { page, at: t };
        }
        shown.current = s.id;
      }
      if (canvas.width !== W || canvas.height !== H) Object.assign(canvas, { width: W, height: H });
      c.setTransform(k, 0, 0, k, 0, 0);
      c.clearRect(0, 0, W, H);
      draw(c, s, W / k, H / k, t);
      const turn = old.current && (t - old.current.at) / TURN_MS;
      if (turn !== null && turn < 1) {
        const x = (W + H * 0.42) * (1 - (1 - turn) ** 2);
        c.setTransform(1, 0, 0, 1, 0, 0);
        c.save();
        c.clip(new Path2D(`M${x} 0H${W}V${H}H${x - H * 0.42}Z`));
        c.drawImage(old.current!.page, 0, 0);
        c.restore();
        [c.lineWidth, c.strokeStyle] = [8 * k, '#ffffff'];
        c.stroke(new Path2D(`M${x} 0L${x - H * 0.42} ${H}`));
      } else old.current = null;
      // Every frame while something happens; otherwise only the two breaths a second, which is easy on the battery.
      if (old.current || (s.blow && t < s.blow.at + WIND_UP + LAST_MS && !motion.calm)) frame = requestAnimationFrame(loop);
      else timer = setTimeout(loop, motion.calm ? 10_000 : 550 - (t % 550));
    };
    loop();
    return () => {
      cancelAnimationFrame(frame);
      clearTimeout(timer);
    };
  }, [scene, width, height]);
  // The same page in colour, drawn ahead where nobody sees it, so the first blow finds its figures ready.
  useEffect(() => {
    const t = setTimeout(() => {
      const s = now.current, k = zoomOf(s, width, height);
      draw(document.createElement('canvas').getContext('2d')!, { ...s, hot: true, blow: undefined }, width / k, height / k, 0);
    }, 700);
    return () => clearTimeout(t);
  }, [scene.foe?.name, scene.you?.look, C.led, width, height]);
  return <canvas ref={el} style={{ width, height, display: 'block' }} />;
}

// A phone build has no canvas. shortcut: there the page stands still and only changes between ink and colour; draw it with expo-gl or skia for a real release.
function Print({ scene: s, width, height }: Props) {
  const k = zoomOf(s, width, height), w = width / k, h = height / k, spare = (w - 390) / 2, b = s.blow, area = { x: -spare - 20, y: -20, w: w + 40, h: h + 40 };
  const [, again] = useReducer((n: number) => n + 1, 0), fresh = !!b && Date.now() < b.at + WIND_UP + 900, hot = !!s.hot || (fresh && b.kind === 'hit'), led = hot ? C.led : undefined;
  useEffect(() => {
    if (!b) return;
    const t = setTimeout(again, Math.max(0, b.at + WIND_UP + 950 - Date.now()));
    return () => clearTimeout(t);
  }, [b]);
  const marks = (list: Mark[], x = 0, y = 0) => <G x={x} y={y - (x || y ? (s.lift ?? 0) : 0)}>{list.map((m, i) => <Path key={i} d={m.d} fill={m.fill ?? 'none'} stroke={m.stroke} strokeWidth={m.width} strokeLinecap="round" />)}</G>;
  // A rim is the same text once more behind it, because react-native-svg can't draw the line first.
  const word = (l: Word, i: number | string) => [l.edge ?? 0, 0].slice(l.edge ? 0 : 1).map(line => (
    <SvgText key={`${i} ${line}`} x={l.x} y={l.y} fontFamily={l.plain ? F.semi : F.big} fontSize={l.wide ? Math.min(l.size, (1.7 * l.wide) / l.text.length) : l.size} fill={line ? l.rim ?? '#000000' : l.color} stroke={line ? l.rim ?? '#000000' : 'none'} strokeWidth={line} strokeLinejoin="round" textAnchor={l.align === 'right' ? 'end' : l.align === 'center' ? 'middle' : 'start'}>{l.text}</SvgText>
  ));
  const bar = (x: number, share: number, color: string, right?: boolean) => <><Rect x={x} y={14} width={142} height={15} fill={right ? '#000000' : '#ffffff'} stroke={right ? '#ffffff' : '#000000'} strokeWidth={2.5} /><Rect x={right ? x + 142 * (1 - share) : x} y={14} width={142 * share} height={15} fill={color} /></>;
  const page = [[area.x, -20], [cut(-20), -20], [cut(h + 20), h + 20], [area.x, h + 20]], { you, foe: him, combo = 0, word: unit = '' } = s.bars ?? {};
  return (
    <Svg width={width} height={height} viewBox={`${-spare} 0 ${w} ${h}`}>
      {marks(dark(area, 1, s.foe?.name, hot))}
      {s.foe && marks(foe(s.foe.name, FOE.w, { hot }), FOE.x, FOE.y)}
      <Defs><ClipPath id="page"><Path d={shape(page)} /></ClipPath></Defs>
      <G clipPath="url(#page)">
        {marks(paper(area, 1, led))}
        {s.you && marks(pal(YOU[s.you.look] ?? YOU.Novice, ME.w, 1.46, { led, cape: s.you.cape }), ME.x, ME.y)}
        {s.you?.pet ? marks(pal(FRIENDS[s.you.pet], PET.w, 1, { led, cols: 38 }), PET.x, PET.y) : null}
      </G>
      <Path d={`M${cut(-20)} -20L${cut(h + 20)} ${h + 20}`} stroke="#ffffff" strokeWidth={8} />
      {you && <>{bar(16, clamp(you.hp / you.max), '#000000')}{word({ text: you.name, x: 13, y: 48, size: 17, wide: 150, edge: 6, rim: led ?? '#ffffff', color: '#000000' }, 'a')}{word({ text: you.note.replace('#', String(you.hp)), x: 11, y: 65, size: 13, wide: 150, edge: 5, rim: led ?? '#ffffff', color: '#000000', plain: true }, 'b')}</>}
      {him && <>{bar(234, clamp(him.hp / him.max), hot ? PINK : RED, true)}{word({ text: him.name, x: 376, y: 48, size: 17, wide: 150, align: 'right', color: '#ffffff' }, 'c')}{word({ text: him.note.replace('#', String(him.hp)), x: 374, y: 65, size: 13, wide: 160, align: 'right', color: '#ffffff', plain: true }, 'd')}</>}
      {s.foe?.won && word({ text: 'K.O.', x: 376, y: h - 110, size: 64, align: 'right', edge: 14, color: '#ffffff' }, 'f')}
      {fresh && b.kind === 'hit' && <><Path d={star(AIM.x, AIM.y, 92, 7)} fill={PINK} />{word({ text: String(b.n), x: AIM.x - 20, y: AIM.y + 24, size: 84, align: 'center', edge: 18, color: '#fff27a' }, 'g')}</>}
      {combo > 0 && word({ text: `${combo} ${unit}`, x: 14, y: h - 46, size: 36, edge: 12, color: '#ffffff' }, 'e')}
      {(s.words?.(h) ?? []).map(word)}
    </Svg>
  );
}

export const Stage = (props: Props) => (
  <View style={{ width: props.width, height: props.height, overflow: 'hidden', backgroundColor: C.bg }} accessible accessibilityRole="image" accessibilityLabel={props.label}>
    {NATIVE ? <Print {...props} /> : <Canvas {...props} />}
  </View>
);

import { useEffect, useMemo, useReducer, useRef } from 'react';
import { View } from 'react-native';
import Svg, { G, Path, Rect, Text as SvgText } from 'react-native-svg';
import { claw, foe, friend, hero, type Mark, rnd, shadow, star } from './figures';
import { camp, flower, ground, meadow, petals, phaseAt, sky, tree } from './land';
import { C, F, motion, NATIVE } from './theme';

// The picture at the top of every tab: the steppe under the sky of this hour, you on the left, and the boss behind the hills on the right.
// Every habit of today is a flower that opens when you tick it. Everything is measured on a page 390 wide, and wider on wide screens.
export type Word = { text: string; x: number; y: number; size: number; color: string; wide?: number; align?: 'left' | 'center' | 'right'; edge?: number; plain?: boolean };
export type Blow = { at: number; kind: 'hit' | 'gain' | 'touch' | 'hurt'; n: number; crit?: boolean; clear?: string; fall?: boolean };
export type Side = { name: string; hp: number; max: number; note: string };
export type Scene = {
  id: string; // another one lets its figures walk in
  tall: number; // how much of the page has to fit
  you?: { look: string; cape: string; pet: string };
  foe?: { name: string; hurt: number; won: boolean }; // `hurt` is the share of its life that is gone
  blooms?: { color: string; open: number }[]; // a flower each, from a bud (0) to open (1)
  tree?: number; // your level
  torn?: boolean; blow?: Blow;
  bars?: { you: Side; foe?: Side; xp: number; clock: () => string; combo: number; word: string };
  words?: (h: number) => Word[];
};

export const WIND_UP = 90; // from the tick to the blow landing
const FIGHT_MS = 850, LAST_MS = 1700; // how long a blow is on the page, and the one that ends a day or a boss
export const COME_MS = 260; // figures walking in
const AIR_MS = 8000; // how long the wind blows before the picture stands still
const DARK = '#15123a', BLOW = '#fff3a3';
const clamp = (v: number) => Math.max(0, Math.min(1, v)), ease = (k: number) => 1 - (1 - clamp(k)) ** 3;
const spring = (k: number) => 1 + 2.7 * (clamp(k) - 1) ** 3 + 1.7 * (clamp(k) - 1) ** 2; // a little too far, and back

// Where everyone stands on a page `h` high. Blows land in the middle of a figure.
type Box = { x: number; y: number; w: number; h: number };
const places = (h: number): { foe: Box; me: Box; pet: Box } => {
  const w = Math.min(236, (h - 122) / 1.02);
  return { foe: { x: 393 - w, y: h - 68 - w * 1.04, w, h: w * 1.18 }, me: { x: -30, y: h - 246, w: 168, h: 246 }, pet: { x: 110, y: h - 98, w: 56, h: 56 } };
};
// The flowers stand on the last hill, closer and smaller the more there are.
const beds = (n: number, x0: number, h: number) => {
  const step = Math.min(38, (374 - x0) / Math.max(1, n - 1)), first = 374 - step * (n - 1) - (n < 4 ? 50 : 0);
  return Array.from({ length: n }, (_, i) => ({ x: first + i * step, y: ground(first + i * step, h) + 3, tall: 30 + rnd(i + 2) * 24, r: Math.max(7, Math.min(15, step * 0.5)) }));
};

type Ctx = CanvasRenderingContext2D;
export function put(c: Ctx, marks: Mark[]) {
  c.lineCap = c.lineJoin = 'round';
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
// What keeps its shape is drawn once and then only moved around. `land` is drawn where it stands on the page, a figure from its own corner.
const kept = new Map<string, HTMLCanvasElement>();
function lay(c: Ctx, name: string, { x, y, w, h }: Box, make: () => Mark[], dx = 0, dy = 0, land = false) {
  const sharp = Math.ceil(c.getTransform().a * 2) / 2, key = `${name} ${w} ${h} ${sharp}`, rim = 8;
  let l = kept.get(key);
  if (!l) {
    if (kept.size > 40) kept.clear(); // shortcut: throws everything away now and then; keep the last used ones if that ever stutters
    l = Object.assign(document.createElement('canvas'), { width: Math.ceil((w + 2 * rim) * sharp), height: Math.ceil((h + 2 * rim) * sharp) });
    const k = l.getContext('2d')!;
    k.scale(sharp, sharp);
    k.translate(rim - (land ? x : 0), rim - (land ? y : 0));
    put(k, make());
    kept.set(key, l);
  }
  c.drawImage(l, x + dx - rim, y + dy - rim, l.width / sharp, l.height / sharp);
}

export function write(c: Ctx, { text, x, y, size, color, wide = 0, align = 'left', edge = 0, plain }: Word, zoom = 1) {
  c.save();
  c.translate(x, y);
  c.scale(zoom, zoom);
  c.textAlign = align;
  c.font = `${size}px ${plain ? F.semi : F.big}`;
  const w = c.measureText(text).width, k = wide && w > wide ? wide / w : 1;
  c.scale(k, k);
  if (edge) {
    [c.lineJoin, c.lineWidth, c.strokeStyle] = ['round', edge, DARK];
    c.strokeText(text, 0, 0);
  }
  c.fillStyle = color;
  c.fillText(text, 0, 0);
  c.restore();
  return w * k;
}
function pill(c: Ctx, x: number, y: number, w: number, h: number, color: string) {
  c.fillStyle = color;
  c.beginPath();
  c.roundRect(x, y, w, h, h / 2);
  c.fill();
}

// A bar in a fighting game: it empties towards the middle, and the piece just lost stays white for a moment.
function bar(c: Ctx, x: number, share: number, lag: number, color: string, yours: boolean) {
  const w = 142, h = 12;
  c.save();
  c.transform(1, 0, -0.35, 1, x, 14);
  c.beginPath();
  c.roundRect(0, 0, w, h, 4);
  [c.strokeStyle, c.lineWidth] = [DARK, 4];
  c.stroke();
  c.clip();
  for (const [k, fill] of [[1, DARK], [clamp(lag), '#ffffff'], [clamp(share), color]] as const) {
    c.fillStyle = fill;
    c.fillRect(yours ? 0 : w * (1 - k), 0, w * k, h);
  }
  c.restore();
}

// How far every flower was open before, so that it opens from there.
const grown = new Map<string, { from: number; to: number; at: number }>();
// Draws the whole page at the moment `t`. The page is `w` by `h`, with its middle at 195. `came` is when its figures walked in, `air` how much wind there is.
export function draw(c: Ctx, s: Scene, w: number, h: number, t: number, came = 0, air = 0) {
  const b = s.blow, d = b ? t - b.at : 1e9, a = d - WIND_UP, big = b?.fall ? 'K.O.' : b?.clear, live = !motion.calm && !!b && d >= 0 && a < (big ? LAST_MS : FIGHT_MS), lands = live && a > 0, yours = b?.kind !== 'hurt';
  const hour = new Date().getHours(), phase = phaseAt(hour), spare = (w - 390) / 2, x0 = -spare - 20, x1 = 410 + spare, all = { x: x0, y: -16, w: x1 - x0, h: h + 32 }, at = places(h);
  const force = !b ? 0 : big ? 1.5 : b.kind === 'touch' ? 0.3 : b.crit ? 1.2 : 0.8, f = lands ? force * (1 - clamp(a / 380)) : 0, away = motion.calm ? 0 : 1 - ease((t - came) / COME_MS), breath = air * Math.sin(t / 620) * 2;
  const land = (name: string, make: (x0: number, x1: number, h: number) => Mark[]) => lay(c, name, all, () => make(x0, x1, h), 0, 0, true);
  c.save();
  c.translate(spare + Math.sin(d * 0.09) * 7 * f, Math.cos(d * 0.11) * 5 * f);
  land(`sky${hour}`, (...to) => sky(phase, hour, ...to));
  if (s.foe) {
    const { name, hurt, won } = s.foe, mid = { x: at.foe.x + at.foe.w / 2, y: at.foe.y + at.foe.h * 0.48 }, roars = lands && a < 450 ? 1 : 0;
    const x = (yours ? 26 * f : live ? -44 * Math.sin(Math.PI * clamp(d / 420)) : 0) + away * 90, y = (b?.fall && live ? ease((a - 260) / 700) : won ? 1 : 0) * at.foe.h * 0.7 - breath; // a beaten one sinks behind the hills
    if (b?.kind === 'hit' && lands && a < 70) lay(c, `flash ${name}`, at.foe, () => shadow(name, at.foe.w, '#ffffff'), x, y);
    else lay(c, `foe ${name} ${roars}`, at.foe, () => foe(name, at.foe.w, roars), x, y);
    // Marks that stay: the less life it has left, the more there are.
    c.fillStyle = 'rgba(255,255,255,0.85)';
    for (let i = 0; i < Math.round((won ? 0 : hurt) * 5); i++) {
      const g = i % 2 ? 1 : -1, px = mid.x + g * (34 + rnd(i + 3) * 34) + x, py = mid.y - 66 + rnd(i + 40) * 88 + y;
      c.fill(new Path2D(claw(px, py, px - g * (26 + rnd(i + 8) * 16), py + 36 + rnd(i + 17) * 20, 2.3, i * 9)));
    }
  }
  land(`camp ${phase}`, (...to) => camp(phase, ...to));
  if (s.tree !== undefined) {
    const y = ground(286, h) + 4;
    c.save();
    c.transform(1, 0, breath * 0.006, 1, -breath * 0.006 * y, 0); // the wind bends it from the ground up
    lay(c, `tree ${s.tree} ${C.led}`, { x: 166, y: y - 220, w: 240, h: 224 }, () => tree(120, 220, s.tree!, C.led));
    c.restore();
  }
  if (s.you) {
    const { look, cape, pet } = s.you, jump = live && yours ? (a < 0 ? d / WIND_UP : 1 - ease(a / 300)) * (b!.kind === 'touch' ? 14 : 40) : 0, color = cape || C.led;
    lay(c, `me ${look} ${color}`, at.me, () => hero(look, at.me.w, color), jump - (yours ? 0 : 20 * f) - away * 70, breath * 0.7 - jump * 0.15);
    if (s.torn || (!yours && lands)) {
      c.fillStyle = C.red;
      c.globalAlpha = s.torn ? 1 : 1 - clamp((a - 500) / 300);
      for (let i = 0; i < 3; i++) c.fill(new Path2D(claw(132 - i * 34, at.me.y + 40 + i * 4, 58 - i * 30, at.me.y + 176, 5, i * 7, s.torn ? 1 : clamp((a - i * 40) / 90))));
      c.globalAlpha = 1;
    }
    land(`meadow ${phase}`, (...to) => meadow(phase, ...to));
    if (pet) lay(c, `pet ${pet}`, at.pet, () => friend(pet, at.pet.w), jump * 0.5 - away * 50, -Math.abs(breath) * 1.5 - jump * 0.2);
  } else land(`meadow ${phase}`, (...to) => meadow(phase, ...to));

  const blooms = s.blooms ?? [];
  beds(blooms.length, s.you?.pet ? 186 : 166, h).forEach((p, i) => {
    const { color, open } = blooms[i], key = `${s.id} ${i}`;
    if (grown.get(key)?.to !== open) grown.set(key, { from: grown.get(key)?.to ?? open, to: open, at: t });
    const g = grown.get(key)!, now = motion.calm ? open : g.from + (open - g.from) * spring((t - g.at) / 450);
    put(c, flower(p.x, p.y, p.tall, p.r, color, now, air * Math.sin(t / 700 + p.x / 40) * 3 + 9 * f));
  });

  if (lands && b!.kind !== 'touch') {
    const x = yours ? at.foe.x + at.foe.w / 2 : 62, y = yours ? at.foe.y + at.foe.h * 0.48 : at.me.y + 110, q = 1 - a / 200;
    if (b!.kind === 'hit') {
      c.fillStyle = '#ffffff';
      c.globalAlpha = 1 - clamp((a - 260) / 260);
      for (let i = 0; i < 3; i++) {
        const g = b!.at % 2 ? 1 : -1, px = x + g * (74 - i * 34), to = clamp((a - i * 25) / 90);
        if (to) c.fill(new Path2D(claw(px, y - 84 + i * 6, px - g * (84 + rnd(i) * 20), y + 70 + rnd(i + 7) * 20, 6, i * 5, to)));
      }
      c.globalAlpha = 1;
    }
    if (q > 0) for (const [color, r] of [[yours ? C.led : C.red, (62 + 40 * force) * (0.7 + 0.3 * q)], ['#ffffff', (44 + 30 * force) * q]] as const) {
      c.fillStyle = color;
      c.fill(new Path2D(star(x, y, r, b!.at % 97)));
    }
    if (b!.clear) {
      c.globalAlpha = 1 - clamp((a - 1200) / 500);
      put(c, petals(blooms.length ? blooms.map(l => l.color) : [C.led], h, ease(a / LAST_MS)));
      c.globalAlpha = 1;
    }
  }
  c.restore();

  c.save();
  c.translate(spare, 0);
  if (s.bars) {
    const { you, foe: him, xp, clock, combo, word } = s.bars, back = live && a < 0 ? b!.n : 0, lag = lands ? b!.n * (1 - clamp((a - 300) / 350)) : 0, apart = Math.min(spare, 80), mine = you.hp + (yours ? 0 : back);
    c.save();
    c.translate(-apart, 0);
    bar(c, 18, mine / you.max, (mine + (yours ? 0 : lag)) / you.max, '#54dd9a', true);
    write(c, { text: you.name, x: 13, y: 46, size: 16, wide: 150, color: C.ink, edge: 4 });
    write(c, { text: you.note.replace('#', String(mine)), x: 13, y: 63, size: 12.5, wide: 150, color: C.ink, plain: true, edge: 4 });
    pill(c, 13, 70, 104, 7, DARK); // the way to the next level
    pill(c, 14.5, 71.5, Math.max(4, 101 * clamp(xp)), 4, C.led);
    if (combo > 0) {
      const punch = b?.clear && lands ? 1 + 0.5 * (1 - clamp(a / 300)) : 1, wide = write(c, { text: String(combo - (b?.clear && live && a < 0 ? 1 : 0)), x: 12, y: 111, size: 34, color: C.led, edge: 6 }, punch) * punch;
      write(c, { text: word, x: 18 + wide, y: 110, size: 14, wide: 150 - wide, color: C.ink, edge: 4 });
    }
    c.restore();
    if (him) {
      const mark = b?.kind === 'hit', left = him.hp + (mark ? back : 0);
      c.save();
      c.translate(apart, 0);
      bar(c, 236, left / him.max, (left + (mark ? lag : 0)) / him.max, C.red, false);
      write(c, { text: him.name, x: 377, y: 46, size: 16, wide: 150, align: 'right', color: C.ink, edge: 4 });
      write(c, { text: him.note.replace('#', String(left)), x: 377, y: 63, size: 12.5, wide: 168, align: 'right', color: C.ink, plain: true, edge: 4 });
      c.restore();
    }
    const time = clock();
    if (time) {
      pill(c, 174, 9, 42, 22, DARK);
      write(c, { text: time, x: 195, y: 25, size: 14, wide: 34, align: 'center', color: C.ink });
    }
  }
  for (const line of s.words?.(h) ?? []) write(c, line);
  if (lands && b!.kind !== 'touch') {
    const k = a / FIGHT_MS, up = clamp((k - 0.7) * 3.4);
    c.globalAlpha = 1 - up;
    write(c, { text: yours ? (b!.kind === 'gain' ? `+${b!.n} XP` : String(b!.n)) : `−${b!.n}`, x: yours ? 190 : 104, y: h * 0.52 - 20 * up, size: b!.kind === 'gain' ? 50 : b!.crit ? 82 : 66, align: 'center', edge: 11, color: yours ? BLOW : C.red }, 1 + 0.6 * (1 - clamp(k / 0.16)));
    c.globalAlpha = 1;
  }
  const on = a - 420;
  if (live && big && on > 0) {
    c.globalAlpha = clamp(on / 100) * (1 - clamp((on - 1050) / 200));
    write(c, { text: big, x: 195, y: h * 0.58, size: 104, wide: 330, align: 'center', edge: 15, color: '#ffffff' }, 1 + 0.9 * (1 - clamp(on / 160)) ** 2);
  }
  c.restore();
}

type Props = { scene: Scene; width: number; height: number; label: string };
// The page has to show `tall` of its height, and never less than its width.
const zoomOf = (s: Scene, width: number, height: number) => Math.min(width / 390, height / s.tall);

function Canvas({ scene, width, height }: Props) {
  const el = useRef<HTMLCanvasElement>(null), shown = useRef({ id: '', at: 0 });
  useEffect(() => {
    const canvas = el.current!, c = canvas.getContext('2d')!, dots = Math.min(3, devicePixelRatio || 1), W = Math.round(width * dots), H = Math.round(height * dots), k = zoomOf(scene, width, height) * dots, start = Date.now(), b = scene.blow;
    if (shown.current.id !== scene.id) shown.current = { id: scene.id, at: start };
    if (canvas.width !== W || canvas.height !== H) Object.assign(canvas, { width: W, height: H });
    let frame = 0, odd = false, timer: ReturnType<typeof setTimeout>;
    const loop = () => {
      const t = Date.now(), air = motion.calm ? 0 : clamp((start + AIR_MS - t) / 2000), busy = t < start + 600 || (!!b && t < b.at + WIND_UP + LAST_MS);
      // Every frame in a fight and every second one for the wind. Then it stands still, which is easy on the battery.
      if (busy || (odd = !odd) || !air) {
        c.setTransform(k, 0, 0, k, 0, 0);
        draw(c, scene, W / k, H / k, t, shown.current.at, air);
      }
      if (air) frame = requestAnimationFrame(loop);
      else timer = setTimeout(loop, 10_000); // the clock and the sky go on
    };
    loop();
    return () => {
      cancelAnimationFrame(frame);
      clearTimeout(timer);
    };
  }, [scene, width, height]);
  return <canvas ref={el} style={{ width, height, display: 'block' }} />;
}

// A phone build has no canvas. shortcut: there the picture stands still, and a blow only shows its burst and number; draw it with expo-gl or skia for a real release.
const Marks = ({ list, x = 0, y = 0 }: { list: Mark[]; x?: number; y?: number }) => (
  <G x={x} y={y}>{list.map((m, i) => <Path key={i} d={m.d} fill={m.fill ?? 'none'} stroke={m.stroke} strokeWidth={m.width} strokeLinecap="round" strokeLinejoin="round" />)}</G>
);
function Print({ scene: s, width, height }: Props) {
  const k = zoomOf(s, width, height), w = width / k, h = height / k, spare = (w - 390) / 2, b = s.blow, at = places(h), hour = new Date().getHours(), phase = phaseAt(hour), to = [-spare - 8, 398 + spare, h + 8] as const;
  const [, again] = useReducer((n: number) => n + 1, 0), fresh = !!b && b.kind === 'hit' && Date.now() < b.at + FIGHT_MS, mid = at.foe.x + at.foe.w / 2;
  useEffect(() => {
    if (!b) return;
    const t = setTimeout(again, Math.max(0, b.at + FIGHT_MS + 50 - Date.now()));
    return () => clearTimeout(t);
  }, [b]);
  const back = useMemo(() => <Marks list={sky(phase, hour, ...to)} />, [hour, w, h]), middle = useMemo(() => <Marks list={camp(phase, ...to)} />, [phase, w, h]), front = useMemo(() => <Marks list={meadow(phase, ...to)} />, [phase, w, h]);
  // A rim is the same text once more behind it, because react-native-svg can't draw the line first.
  const word = (l: Word, i: number | string) => [l.edge ?? 0, 0].slice(l.edge ? 0 : 1).map(line => (
    <SvgText key={`${i} ${line}`} x={l.x} y={l.y} fontFamily={l.plain ? F.semi : F.big} fontSize={l.wide ? Math.min(l.size, (1.7 * l.wide) / l.text.length) : l.size} fill={line ? DARK : l.color} stroke={line ? DARK : 'none'} strokeWidth={line} strokeLinejoin="round" textAnchor={l.align === 'right' ? 'end' : l.align === 'center' ? 'middle' : 'start'}>{l.text}</SvgText>
  ));
  const line = (x: number, y: number, wide: number, high: number, share: number, color: string, right?: boolean) => (
    <><Rect x={x - 2} y={y - 2} width={wide + 4} height={high + 4} rx={high / 2} fill={DARK} /><Rect x={right ? x + wide * (1 - clamp(share)) : x} y={y} width={wide * clamp(share)} height={high} rx={high / 2} fill={color} /></>
  );
  const { you, foe: him, xp = 0, combo = 0, word: unit = '' } = s.bars ?? {};
  return (
    <Svg width={width} height={height} viewBox={`${-spare} 0 ${w} ${h}`}>
      {back}
      {s.foe && <Marks list={foe(s.foe.name, at.foe.w)} x={at.foe.x} y={at.foe.y + (s.foe.won ? at.foe.h * 0.7 : 0)} />}
      {middle}
      {s.tree !== undefined && <Marks list={tree(286, ground(286, h) + 4, s.tree, C.led)} />}
      {s.you && <Marks list={hero(s.you.look, at.me.w, s.you.cape || C.led)} x={at.me.x} y={at.me.y} />}
      {front}
      {s.you?.pet ? <Marks list={friend(s.you.pet, at.pet.w)} x={at.pet.x} y={at.pet.y} /> : null}
      {beds(s.blooms?.length ?? 0, s.you?.pet ? 186 : 166, h).map((p, i) => <Marks key={i} list={flower(p.x, p.y, p.tall, p.r, s.blooms![i].color, s.blooms![i].open)} />)}
      {you && <>{line(14, 14, 142, 12, you.hp / you.max, '#54dd9a')}{word({ text: you.name, x: 13, y: 46, size: 16, wide: 150, edge: 4, color: C.ink }, 'a')}{word({ text: you.note.replace('#', String(you.hp)), x: 13, y: 63, size: 12.5, wide: 150, edge: 4, color: C.ink, plain: true }, 'b')}{line(15, 72, 100, 4, xp, C.led)}</>}
      {him && <>{line(234, 14, 142, 12, him.hp / him.max, C.red, true)}{word({ text: him.name, x: 377, y: 46, size: 16, wide: 150, align: 'right', edge: 4, color: C.ink }, 'c')}{word({ text: him.note.replace('#', String(him.hp)), x: 377, y: 63, size: 12.5, wide: 168, align: 'right', edge: 4, color: C.ink, plain: true }, 'd')}</>}
      {combo > 0 && word({ text: `${combo} ${unit}`, x: 12, y: 104, size: 22, wide: 160, edge: 6, color: C.led }, 'e')}
      {fresh && <><Path d={star(mid, h * 0.5, 92, 7)} fill={C.led} />{word({ text: String(b.n), x: 190, y: h * 0.52, size: 66, align: 'center', edge: 12, color: BLOW }, 'g')}</>}
      {(s.words?.(h) ?? []).map(word)}
    </Svg>
  );
}

export const Stage = (props: Props) => (
  <View style={{ width: props.width, height: props.height, overflow: 'hidden', backgroundColor: C.bg }} accessible accessibilityRole="image" accessibilityLabel={props.label}>
    {NATIVE ? <Print {...props} /> : <Canvas {...props} />}
  </View>
);

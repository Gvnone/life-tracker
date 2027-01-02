// The land behind everything: a steppe under high mountains, whose sky follows your clock from sunrise to night, a flower for every habit of
// the day, and a tree that grows with your level. Flat shapes, in plain functions like the figures.
import { type Mark, mix, ramp, rnd, round, shape } from './figures.ts';

export const PHASES = ['night', 'dawn', 'day', 'dusk'] as const;
export type Phase = (typeof PHASES)[number];
// shortcut: the same hours all year round; the real sunrise needs to know where you are.
export const phaseAt = (hour: number): Phase => (hour < 5 ? 'night' : hour < 9 ? 'dawn' : hour < 17 ? 'day' : hour < 21 ? 'dusk' : 'night');
// From the top of the sky down, then everything that stands under it. The last hill has the colour of the page (see `paint` in theme.ts).
export const SKY: Record<Phase, { sky: string[]; far: string; snow: string; mid: string; near: string; raised: string; line: string }> = {
  night: { sky: ['#12143f', '#23286f', '#3f45a0', '#6a6cc8'], far: '#4048a0', snow: '#b9c0ff', mid: '#272e74', near: '#15173f', raised: '#23265c', line: '#383c80' },
  dawn: { sky: ['#4a3f8f', '#9a5aa5', '#ee8a9a', '#ffc79a'], far: '#8a6cb8', snow: '#ffe3dc', mid: '#5a4590', near: '#221c48', raised: '#352c66', line: '#4f4488' },
  day: { sky: ['#2a6fc4', '#4f9ae0', '#8fcbf2', '#d6f0f6'], far: '#6f95d6', snow: '#ffffff', mid: '#2f8f8c', near: '#10313f', raised: '#183f4e', line: '#306172' },
  dusk: { sky: ['#33256b', '#7a3f8e', '#d65a86', '#ffa066'], far: '#7a4f9c', snow: '#ffc9b8', mid: '#4a2f78', near: '#1f1840', raised: '#33295f', line: '#4d4080' },
};

// How high the last hill stands at `x`, on a page of which the hill covers the last part.
export const ground = (x: number, h: number) => h - 44 - 9 * Math.sin((x - 30) / 62) - 5 * Math.sin(x / 27 + 1);
const between = (x0: number, x1: number, step: number) => Array.from({ length: Math.ceil((x1 - x0) / step) + 1 }, (_, i) => x0 + i * step);
const hill = (x0: number, x1: number, h: number, top: (x: number) => number, fill: string): Mark => ({ fill, d: shape([...between(x0, x1, 8).map(x => [x, top(x)]), [x1 + 8, h], [x0, h]]) });

// The sky with its light and the mountains. `hour` moves the sun or the moon along.
export function sky(phase: Phase, hour: number, x0: number, x1: number, h: number): Mark[] {
  const p = SKY[phase], out: Mark[] = [], bands = 56, low = h * 0.78, wide = x1 - x0, dark = phase === 'night' || phase === 'dusk';
  for (let i = 0; i < bands; i++) out.push({ d: `M${x0} ${(i * low) / bands}h${wide}V${h}H${x0}z`, fill: ramp(p.sky, i / (bands - 1), 60) });
  if (dark) for (const [r, a] of [[0.7, 0.55], [1.1, 0.9]]) {
    out.push({ d: between(x0, x1, 17).map(x => (rnd(x + r) > 0.35 ? round(x + rnd(x) * 17, rnd(x * 3 + r) * h * (phase === 'night' ? 0.5 : 0.3), r) : '')).join(''), fill: `rgba(255,255,255,${a})` });
  }
  const way = phase === 'day' ? (hour - 9) / 8 : phase === 'dawn' ? (hour - 5) / 4 : phase === 'dusk' ? (hour - 17) / 4 : ((hour + 3) % 24) / 8, r = phase === 'day' ? 17 : 21;
  const sun = [130 + 50 * way, h * (phase === 'dawn' ? 0.5 - 0.14 * way : phase === 'dusk' ? 0.36 + 0.14 * way : 0.34 - 0.06 * Math.sin(way * Math.PI))];
  const light = phase === 'night' ? '255,246,214' : phase === 'day' ? '255,250,214' : '255,226,160';
  for (const [k, a] of [[3.4, 0.09], [2.3, 0.13], [1.55, 0.2], [1, 1]]) out.push({ d: round(sun[0], sun[1], r * k), fill: `rgba(${light},${a})` });
  if (phase === 'night') out.push({ d: round(sun[0] - 7, sun[1] - 4, 4) + round(sun[0] + 6, sun[1] + 7, 3) + round(sun[0] + 5, sun[1] - 9, 2), fill: 'rgba(196,186,170,0.5)' });
  // Clouds are flat below and round above.
  const cloud = (x: number, y: number, k: number) => `M${x} ${y}h${70 * k}a${9 * k} ${9 * k} 0 0 0 ${-9 * k} ${-13 * k}a${15 * k} ${15 * k} 0 0 0 ${-28 * k} ${-6 * k}a${11 * k} ${11 * k} 0 0 0 ${-20 * k} ${8 * k}a${8 * k} ${8 * k} 0 0 0 ${-13 * k} ${11 * k}z`;
  out.push({ d: between(x0 + 20, x1, 190).map((x, i) => cloud(x + rnd(i) * 60, h * (0.3 + rnd(i + 4) * 0.16), 0.8 + rnd(i + 9) * 0.5)).join(''), fill: phase === 'night' ? 'rgba(150,156,235,0.22)' : 'rgba(255,255,255,0.35)' });
  // Peaks with a light and a dark side, and snow on the top.
  const peak = (x: number, top: number, half: number, c: string, snow: string) => {
    const foot = h * 0.86, k = (v: number) => (foot - top) * v;
    out.push({ d: shape([[x, top], [x + half, foot], [x - half, foot]]), fill: c }, { d: shape([[x, top], [x + half, foot], [x + half * 0.1, foot], [x - half * 0.08, top + k(0.45)], [x + half * 0.06, top + k(0.24)]]), fill: mix(c, 0.82, p.near) });
    if (snow) out.push({ d: shape([[x, top], [x + half * 0.3, top + k(0.3)], [x + half * 0.17, top + k(0.25)], [x + half * 0.07, top + k(0.35)], [x - half * 0.06, top + k(0.25)], [x - half * 0.19, top + k(0.36)], [x - half * 0.3, top + k(0.3)]]), fill: snow });
  };
  const haze = mix(p.far, 0.55, p.sky[2]);
  between(x0 - 40, x1 + 80, 118).forEach((x, i) => peak(x + rnd(i + 2) * 40, h * (0.5 + rnd(i + 5) * 0.1), 92 + rnd(i) * 30, haze, ''));
  between(x0 - 75, x1 + 120, 176).forEach((x, i) => peak(x + rnd(i + 11) * 26, h * (0.4 + rnd(i + 7) * 0.1), 118 + rnd(i + 3) * 26, p.far, p.snow));
  return out;
}

// The hill behind you, with a ger whose door is lit at night.
export function camp(phase: Phase, x0: number, x1: number, h: number): Mark[] {
  const p = SKY[phase], top = (x: number) => h - 92 - 13 * Math.sin(x / 88 + 0.6) - 5 * Math.sin(x / 31), x = 172, y = top(x) + 7, lit = phase === 'day' ? '#b5622f' : '#ffd27a', felt = mix('#ffffff', phase === 'day' ? 0.94 : 0.72, p.mid);
  return [
    hill(x0, x1, h, top, p.mid), hill(x0, x1, h, v => top(v) + 20 + 8 * Math.sin(v / 46), mix(p.mid, 0.72, p.near)),
    ...(phase === 'day' ? [] : [{ d: round(x + 1, y - 2, 30), fill: 'rgba(255,205,120,0.16)' }]),
    { d: shape([[x - 24, y], [x - 24, y - 15], [x - 6, y - 26], [x + 6, y - 26], [x + 24, y - 15], [x + 24, y]]), fill: felt },
    { d: shape([[x + 6, y - 26], [x + 24, y - 15], [x + 24, y], [x + 11, y], [x + 11, y - 17]]), fill: mix(felt, 0.84, p.near) },
    { d: `M${x - 24} ${y - 15}h48M${x - 24} ${y - 5}h48`, stroke: '#d8684a', width: 1.6 }, { d: `M${x - 6} ${y}v-13h11v13z`, fill: lit }, { d: `M${x - 4} ${y - 26}h8v-4h-8z`, fill: mix(felt, 0.7, p.near) },
  ];
}
export const meadow = (phase: Phase, x0: number, x1: number, h: number): Mark[] => [
  hill(x0, x1, h, x => ground(x, h), SKY[phase].near),
  { d: between(x0, x1, 7).map(x => { const at = x + rnd(x) * 7, y = ground(at, h); return `M${Math.round(at)} ${Math.round(y + 2)}l${Math.round(rnd(x + 1) * 5 - 2)} ${-4 - Math.round(rnd(x + 2) * 6)}`; }).join(''), stroke: SKY[phase].near, width: 1.6 },
];

// A pasque flower, the first one on the steppe in spring: a hairy bud that hangs its head, and six petals around a yellow heart once it is `open`
// (0 to 1, and a little over while it springs). `lean` is the wind.
export function flower(x: number, y: number, tall: number, r: number, color: string, open: number, lean = 0): Mark[] {
  const tip = [x + lean, y - tall], stem = '#5fb08a', bow = x + lean * 0.3 - 3;
  const out: Mark[] = [{ d: `M${x} ${y}Q${bow} ${y - tall * 0.55} ${tip[0]} ${tip[1]}M${x} ${y - tall * 0.2}q${-r * 0.8} ${-r * 0.2} ${-r} ${-r * 0.9}M${x} ${y - tall * 0.12}q${r * 0.7} ${-r * 0.1} ${r * 0.9} ${-r * 0.7}`, stroke: stem, width: Math.max(1.8, r * 0.17) }];
  const petal = (a: number, len: number, wide: number) => {
    const c = Math.cos(a), s = Math.sin(a), p = (u: number, v: number) => `${(tip[0] + c * u - s * v).toFixed(1)} ${(tip[1] + s * u + c * v).toFixed(1)}`;
    return `M${p(0, 0)}C${p(len * 0.35, -wide)} ${p(len * 0.85, -wide)} ${p(len, 0)}C${p(len * 0.85, wide)} ${p(len * 0.35, wide)} ${p(0, 0)}Z`;
  };
  if (open <= 0.02) return [...out, { d: petal(1.2, r * 1.05, r * 0.42), fill: mix(color, 0.78, '#3c5a66') }, { d: petal(1.2, r * 0.55, r * 0.34), fill: stem }];
  const ring = (turn: number, len: number) => [0, 1, 2].map(i => petal(turn + (i * 2 * Math.PI) / 3, len * open, r * 0.42 * open)).join('');
  return [...out, { d: ring(-Math.PI / 6, r * 1.12), fill: mix(color, 0.78, '#3a2a78') }, { d: ring(Math.PI / 6, r * 1.06), fill: color }, { d: round(tip[0], tip[1], r * 0.3 * Math.min(1, open)), fill: '#ffd94f' }];
}
// A flower from above, as large as a day on the year.
export const bloom = (x: number, y: number, r: number) => [0, 1, 2, 3, 4, 5].map(i => round(x + Math.cos((i * Math.PI) / 3) * r * 0.6, y + Math.sin((i * Math.PI) / 3) * r * 0.6, r * 0.4)).join('') + round(x, y, r * 0.5);
// The petals that fly up when a day is cleared: where one is after `k` (0 to 1) of its way.
export const petals = (colors: string[], h: number, k: number): Mark[] =>
  Array.from({ length: 30 }, (_, i) => {
    const x = 20 + rnd(i) * 360 + Math.sin(k * 5 + i) * 16, y = h - 60 - k * (120 + rnd(i + 30) * (h - 120)), r = 3 + rnd(i + 60) * 3.4, a = i + k * 7;
    return { d: shape([[x + Math.cos(a) * r, y + Math.sin(a) * r], [x - Math.sin(a) * r * 0.5, y + Math.cos(a) * r * 0.5], [x - Math.cos(a) * r, y - Math.sin(a) * r], [x + Math.sin(a) * r * 0.5, y - Math.cos(a) * r * 0.5]]), fill: colors[i % colors.length] };
  });

// A tree that grows with your level, and blossoms in your colour: a sapling at first, full grown at level 50.
export function tree(x: number, y: number, level: number, color: string, lean = 0): Mark[] {
  const size = 0.4 + 0.6 * Math.sqrt(Math.min(1, level / 50)), wood: Mark[] = [], tips: number[][] = [], deep = level < 8 ? 3 : 4;
  const grow = (x0: number, y0: number, a: number, len: number, n: number, seed: number) => {
    const x1 = x0 + Math.cos(a) * len + lean * (deep - n) * 0.3, y1 = y0 + Math.sin(a) * len;
    wood.push({ d: `M${x0.toFixed(1)} ${y0.toFixed(1)}L${x1.toFixed(1)} ${y1.toFixed(1)}`, stroke: '#4a2f4f', width: Math.max(1.6, n * 3 * size) });
    if (n < 3) tips.push([x1, y1, seed]);
    if (n > 1) for (const f of [-1, 0, 1]) grow(x1, y1, a + f * (0.5 + rnd(seed + f) * 0.14) + (rnd(seed) - 0.5) * 0.2, len * (f ? 0.7 : 0.62), n - 1, seed * 3 + f + 2);
  };
  grow(x, y, -Math.PI / 2, 58 * size, deep, 3);
  const puff = (k: number, dx: number, dy: number, some = 0) => tips.map(([px, py, n]) => (rnd(n + 3) < some ? '' : round(px + dx, py + dy, (9 + rnd(n + 8) * 6) * size * k))).join('');
  return [...wood, { d: puff(1.2, 2, 5), fill: mix(color, 0.6, '#4a2a78') }, { d: puff(1, 0, 0), fill: mix(color, 0.86, '#4a2a78') }, { d: puff(0.72, -3, -4, 0.3), fill: color }, { d: puff(0.34, -5, -7, 0.55), fill: mix(color, 0.45, '#ffffff') }];
}

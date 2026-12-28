// What the LED panel shows, frame by frame: plain functions from a moment to a grid of colours, with no React in them.
import { type Art, at, BIG, BOSS_ART, HERO_ART, PET_ART, TINY, widthOf } from './art.ts';
import { addDays, type Stat, type Tally } from './habits.ts';
import { DAY_NAMES, lang, tr } from './lang.ts';

export type Panel = { w: number; h: number; px: string[] }; // '' is an LED that is off
export const panel = (w: number, h: number): Panel => ({ w, h, px: Array<string>(w * h).fill('') });
export const W = 64, H = 32; // the size of the hobby panels this one is modelled on

const mixed = new Map<string, string>();
// `a` faded towards `b` (black unless given): k = 1 keeps it.
export const mix = (a: string, k: number, b = '#000000') => {
  const q = Math.round(Math.max(0, Math.min(1, k)) * 20) / 20, key = a + q + b; // a few steps only, so a frame has few colours
  let c = mixed.get(key);
  if (!c) {
    const at = (s: string, i: number) => parseInt(s.slice(i, i + 2), 16);
    c = `#${[1, 3, 5].map(i => Math.round(at(a, i) * q + at(b, i) * (1 - q)).toString(16).padStart(2, '0')).join('')}`;
    mixed.set(key, c);
  }
  return c;
};

export const put = (p: Panel, x: number, y: number, c: string) => {
  const cx = Math.round(x), cy = Math.round(y);
  if (cx >= 0 && cx < p.w && cy >= 0 && cy < p.h) p.px[cy * p.w + cx] = c;
};
const box = (p: Panel, x: number, y: number, w: number, h: number, c: string) => {
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) put(p, x + i, y + j, c);
};

type Look = { ink?: Record<string, string>; tint?: (c: string, x: number, y: number) => string; breathe?: boolean; scale?: number };
// Draws a picture with its top left at x, y. `breathe` drops everything above the knees by one LED.
export function draw(p: Panel, a: Art, x: number, y: number, { ink, tint, breathe, scale = 1 }: Look = {}) {
  const art = ink ? { ...a, ink: { ...a.ink, ...ink } } : a, w = widthOf(a), h = a.rows.length, knees = Math.round(h * 0.7);
  for (let j = 0; j < h; j++) {
    if (breathe && j === knees) continue;
    for (let i = 0; i < w; i++) {
      const c = at(art, i, j);
      if (c) box(p, x + i * scale, y + (j + (breathe && j < knees ? 1 : 0)) * scale, scale, scale, tint ? tint(c, i, j) : c);
    }
  }
}

const glyphs = (text: string, big: boolean) => [...text.toUpperCase()].map(ch => {
  const font = big ? BIG : TINY, rows = font[ch] ?? font[' '];
  return { rows, w: rows.length > 5 ? 5 : 3 };
});
// LED text in the 3 by 5 font, or the 5 by 7 one with `big`. An unlit edge around it keeps it readable on a picture.
export function write(p: Panel, text: string, x: number, y: number, c: string, { big = false, scale = 1, edge = false } = {}) {
  const h = big ? 7 : 5, lit: [number, number][] = [];
  let left = 0;
  for (const { rows, w } of glyphs(text, big)) {
    const digits = w > 3 ? 2 : 1;
    for (let j = 0; j < h; j++) {
      const bits = parseInt(rows.slice(j * digits, (j + 1) * digits), 8);
      for (let i = 0; i < w; i++) if (bits & (1 << (w - 1 - i))) lit.push([x + (left + i) * scale, y + j * scale]);
    }
    left += w + 1;
  }
  if (edge) for (const [i, j] of lit) box(p, i - 1, j - 1, scale + 2, scale + 2, '');
  for (const [i, j] of lit) box(p, i, j, scale, scale, c);
}
export const textWidth = (text: string, { big = false, scale = 1 } = {}) => (glyphs(text, big).reduce((n, g) => n + g.w + 1, 0) - 1) * scale;

// Every lit LED as SVG path data, one path a colour: a dot is a line with no length and round ends.
export function strokes(p: Panel) {
  const out = new Map<string, string>();
  p.px.forEach((c, i) => c && out.set(c, `${out.get(c) ?? ''}M${(i % p.w) + 0.5} ${Math.floor(i / p.w) + 0.5}h.01`));
  return [...out];
}

// The same "random" number for the same seed, so the picture is a plain function of time.
const rnd = (n: number) => {
  const v = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return v - Math.floor(v);
};
const clamp = (v: number) => Math.max(0, Math.min(1, v));

// Where each boss lives: the colour of the land and how high it stands at x.
const saw = (x: number, len: number) => Math.abs((((x % len) + len) % len) - len / 2) / (len / 2); // 1 at the ends, 0 half way
const LAND: Record<string, [ink: string, height: (x: number) => number]> = {
  'Stone Golem': ['#3b352a', x => 4 + 9 * saw(x + 4, 26) + 3 * saw(x, 9)],
  'Swamp Hydra': ['#123a22', x => 3 + 2 * saw(x, 31) + (x % 7 === 2 ? 5 : x % 7 === 5 ? 3 : 0)],
  'Night Wolf': ['#17264a', x => 3 + 11 * Math.max(0, saw(x + 3, 11) - 0.25)],
  'Rust Knight': ['#45210f', x => (x % 32 < 9 ? 13 : 7) + (x % 4 < 2 ? 2 : 0)],
  'Ash Drake': ['#4a1712', x => 3 + 13 * Math.max(0, 1 - Math.abs(x - 31) / 17)],
  'Dune Serpent': ['#4d380f', x => 6 + 3 * Math.sin(x / 7) + 2 * Math.sin(x / 3.1 + 2)],
  'Storm Harpy': ['#2a2160', x => 3 + 7 * saw(x + 9, 40)],
  'Bog Troll': ['#2c3a10', x => 5 + 2 * Math.sin(x / 5) + (x % 17 === 4 ? 7 : x % 17 === 5 || x % 17 === 3 ? 3 : 0)],
  'Gloom Eye': ['#3d1434', x => 2 + 10 * saw(x, 13) * saw(x + 5, 29)],
  'Chest Mimic': ['#38200e', x => (x % 16 < 3 ? 17 : 5)],
};
const GROUND = 27; // everyone stands on this row

function land(p: Panel, name: string, t: number, hour: number, moon = true) {
  // The sun is out from 6 to 18; the moon is highest at midnight, when the day's quest ends.
  const day = hour >= 6 && hour < 18, way = ((hour + (day ? 18 : 6)) % 24) / 12;
  if (!day) for (let i = 0; i < 26; i++) put(p, rnd(i) * W, 5 + rnd(i + 50) * 13, mix('#cfe0ff', rnd(Math.floor(t / 900) + i * 7) > 0.85 ? 0.8 : 0.25));
  const sx = 4 + 55 * way, sy = 16 - 13 * Math.sin(Math.PI * way);
  if (moon) for (let j = -3; j <= 3; j++) for (let i = -3; i <= 3; i++) {
    const r = Math.hypot(i, j);
    if (r > 3.2 || (!day && Math.hypot(i - 1.7, j + 0.8) < 2.7)) continue;
    put(p, sx + i, sy + j, day ? mix('#ffb03a', r < 2.3 ? 0.75 : 0.3) : mix('#dfe8ff', 0.75));
  }
  const [ink, height] = LAND[name] ?? LAND['Stone Golem'];
  for (let x = 0; x < W; x++) {
    const top = Math.round(GROUND - height(x));
    for (let y = top; y < GROUND; y++) put(p, x, y, mix(ink, y === top ? 1 : 0.55));
    put(p, x, GROUND, mix(ink, 1, '#6b6250'));
    for (let y = GROUND + 1; y < 30; y++) if (rnd(x * 3 + y * 71) > 0.2 + (y - GROUND) * 0.2) put(p, x, y, mix(ink, 1 - (y - GROUND) * 0.28));
  }
  // One thing that moves in each place.
  if (name === 'Ash Drake') for (let i = 0; i < 9; i++) {
    const f = (t / 2600 + rnd(i)) % 1;
    put(p, 31 + (rnd(i + 9) - 0.5) * 22 * f, 11 - 11 * f + 9 * f * f, mix('#ff6a2a', 1 - f));
  }
  if (name === 'Storm Harpy') {
    for (let i = 0; i < 16; i++) put(p, (rnd(i) * W + t / 90) % W, (rnd(i + 30) * 27 + t / 28) % 27, '#2c3f7a');
    if (rnd(Math.floor(t / 160)) > 0.985) for (let y = 0, x = 31; y < 14; y++) put(p, (x += y % 3 ? 0 : rnd(y) > 0.5 ? 2 : -2), y, '#e9f2ff');
  }
  if (name === 'Chest Mimic' || name === 'Rust Knight') for (const x of [17, 33]) {
    box(p, x, 14, 1, 4, '#6b4424');
    for (let i = 0; i < 4; i++) put(p, x + (rnd(Math.floor(t / 130) + i) > 0.7 ? 1 : 0), 13 - i, ['#ffe08a', '#ffb03a', '#ff7a2a', '#8f2f12'][i]);
  }
  if (name === 'Swamp Hydra' || name === 'Bog Troll') for (let i = 0; i < 5; i++) {
    const f = (t / 3200 + rnd(i + 3)) % 1;
    put(p, 5 + rnd(i) * 54, 27 - f * 10, mix('#9be86a', f < 0.8 ? 0.55 : 0.2)); // bubbles and fireflies
  }
}

export type Fighter = {
  look: string; led: readonly string[]; cape: string; hp: number; max: number; pet?: string;
  xp: number; was?: { xp: number; at: number }; // the way to the next level, 0 to 1; it fills up from what it was
};
export type Fx = { kind: 'hit' | 'hurt' | 'cheer' | 'fall' | 'gain'; at: number; by?: Stat | 'bomb'; n?: number; weak?: boolean };
export type View = { hero: Fighter; boss: { name: string; hp: number; max: number; won: boolean }; hour: number; fx: Fx[] };
export const HIT_MS = 340; // from the tick to the blow landing
export const FX_MS = 2600; // and until the last spark is gone
const SHOT: Record<Stat | 'bomb', string> = { STR: '#ff8a3d', AGI: '#46d483', VIT: '#2dd4bf', INT: '#4aa8ff', WIS: '#c9a6ff', bomb: '#ff9d2e' };
const RED = '#ff4d6d', GOLD = '#ffd24a', INK = '#f4efe6';
const beat = (t: number, ms: number) => Math.floor(t / ms) % 2 === 1;
const hop = (t: number, ms: number, high: number) => high * Math.abs(Math.sin(t / ms));

const heroInk = (h: Fighter) => ({ t: h.led[0], T: h.led[1], c: h.cape, C: h.cape && mix(h.cape, 0.6) });
// You, with your cape, your class's gear and your companion a step behind.
function stand(p: Panel, h: Fighter, x: number, t: number, o: { jump?: number; lunge?: number; hurt?: boolean } = {}) {
  const art = HERO_ART[h.look] ?? HERO_ART.Novice, pet = h.pet && PET_ART[h.pet];
  if (pet) draw(p, pet, x - 10, GROUND - pet.rows.length - (o.jump ? hop(t, 150, 2) : 0), { breathe: beat(t, 480) });
  draw(p, art, x + (o.lunge ?? 0), GROUND - art.rows.length - (o.jump ?? 0), {
    ink: heroInk(h), breathe: !o.lunge && !o.jump && beat(t, 700), tint: o.hurt ? () => RED : undefined,
  });
}
// Your XP is the bottom row of the board: when all 64 LEDs are lit, you level up.
const xpRow = (p: Panel, h: Fighter, t: number) => {
  const k = h.was ? 1 - (1 - clamp((t - h.was.at) / 700)) ** 2 : 1, xp = h.was && h.was.xp < h.xp ? h.was.xp + (h.xp - h.was.xp) * k : h.xp;
  box(p, 0, H - 1, Math.round(W * xp), 1, h.led[0]);
};

function bar(p: Panel, x: number, w: number, value: number, max: number, c: string, right = false) {
  const lit = value > 0 ? Math.max(1, Math.round((w * value) / max)) : 0;
  for (let i = 0; i < w; i++) box(p, x + i, 1, 1, 2, (right ? i >= w - lit : i < lit) ? c : mix(c, 0.2));
}
function sparks(p: Panel, x: number, y: number, c: string, f: number, count: number, reach: number, seed: number) {
  for (let i = 0; i < count; i++) {
    const a = (i / count) * 2 * Math.PI + rnd(seed + i), r = reach * (0.5 + rnd(seed + i * 3) / 2) * (1 - (1 - f) ** 2);
    put(p, x + Math.cos(a) * r, y + Math.sin(a) * r + 5 * f * f, mix(c, 1 - f));
  }
}
function fireworks(p: Panel, ms: number, colors: string[]) {
  for (let i = 0; i < 5; i++) {
    const f = (ms - i * 330) / 900;
    if (f > 0 && f < 1) sparks(p, 7 + i * 12, 9 + (i % 2) * 4, colors[i % colors.length], f, 14, 9, i);
  }
}
function campfire(p: Panel, x: number, t: number) {
  box(p, x, GROUND - 1, 9, 1, '#7a4a26');
  for (let i = 0; i < 7; i++) {
    const tall = 3 + 5 * (1 - Math.abs(i - 3) / 4) + 2 * rnd(Math.floor(t / 140) * 7 + i);
    for (let j = 0; j < tall; j++) put(p, x + 1 + i, GROUND - 2 - j, j < tall * 0.35 ? '#fff0a0' : j < tall * 0.7 ? '#ffb03a' : '#e2552a');
  }
  for (let i = 0; i < 5; i++) {
    const f = (t / 1900 + rnd(i)) % 1;
    put(p, x + 4 + (rnd(i + 4) - 0.5) * 8 + 2 * Math.sin(f * 6 + i), GROUND - 9 - f * 12, mix('#ff9d3a', 1 - f));
  }
}

// Each stat strikes in its own way: a slash, arrows, a shockwave, an orb, a beam from above. A bomb is thrown.
function strike(p: Panel, f: Fx, ms: number) {
  const by = f.by ?? 'STR', c = SHOT[by], k = clamp((ms - 130) / (HIT_MS - 130)), x = 27 + 19 * k;
  if (ms > 130 && ms < HIT_MS) {
    if (by === 'AGI') for (let i = 0; i < 3; i++) box(p, x - i * 5, 14 + i * 3, 4, 1, i % 2 ? mix(c, 0.6) : c);
    if (by === 'VIT') for (let i = 0; i < 7; i++) box(p, x - i, GROUND - 7 + i, 1, 7 - i, mix(c, 1 - i * 0.12));
    if (by === 'INT') {
      for (let i = 1; i < 9; i++) put(p, x - i, 16 + Math.round(Math.sin((ms + i * 30) / 40)), mix(c, 0.8 - i * 0.08));
      for (let j = -2; j <= 2; j++) for (let i = -2; i <= 2; i++) if (Math.abs(i) + Math.abs(j) < 4) put(p, x + i, 16 + j, Math.abs(i) + Math.abs(j) < 2 ? '#ffffff' : c);
    }
    if (by === 'WIS') for (let i = -4; i <= 4; i++) if (Math.abs(i) <= 4 * k) box(p, 50 + i, 4, 1, 22 * k, i ? mix(c, 1 - Math.abs(i) * 0.2) : '#ffffff');
    if (by === 'bomb') {
      const y = 15 - 30 * k * (1 - k);
      for (let j = -2; j <= 2; j++) for (let i = -2; i <= 2; i++) if (Math.abs(i) + Math.abs(j) < 4) put(p, x + i, y + j, i + j < -1 ? '#a9b4c6' : '#56607a');
      put(p, x + 2, y - 3, beat(ms, 40) ? '#fff0a0' : '#ff6a2a');
    }
  }
  if (by === 'STR' && ms > 200 && ms < HIT_MS + 160) {
    const sweep = clamp((ms - 200) / 200), fade = 1 - clamp((ms - HIT_MS) / 160);
    for (let i = 0; i < 30 * sweep; i++) for (let r = 10; r < 13; r++) {
      put(p, 39 + Math.cos(i * 0.1 - 1.9) * r, 17 + Math.sin(i * 0.1 - 1.9) * r, mix(r === 11 ? '#ffffff' : c, fade));
    }
  }
  const age = (ms - HIT_MS) / 760;
  if (age < 0 || age >= 1) return;
  const hard = f.weak || by === 'bomb';
  sparks(p, 49, 16, c, age, hard ? 26 : 12, hard ? 18 : 12, f.at);
  if (f.n) {
    const text = `${f.n}${hard ? '!' : ''}`;
    write(p, text, 50 - textWidth(text, { big: true }) / 2, 9 - 5 * (1 - (1 - age) ** 3), hard ? '#ffe08a' : '#ffffff', { big: true, edge: true });
  }
}

// Today: you on the left, the week's boss on the right, both HP bars on top. A beaten boss leaves a campfire.
export function battle(v: View, t: number): Panel {
  const p = panel(W, H), { hero, boss } = v, since = (f: Fx) => t - f.at;
  // A blow still on its way counts too: until it lands, the boss stands there with the HP it had.
  const live = v.fx.filter(f => since(f) < FX_MS && (since(f) >= 0 || f.kind === 'hit' || f.kind === 'fall')), find = (kind: Fx['kind'], ms = FX_MS) => live.find(f => f.kind === kind && since(f) < ms);
  const fall = find('fall', 2000), hurt = find('hurt', 900), cheer = find('cheer'), gain = find('gain', 1100), hits = live.filter(f => f.kind === 'hit' && since(f) < 1100);
  land(p, boss.name, t, v.hour);

  // The boss, unless it is beaten; its fall is every LED dropping off on its own.
  const hit = Math.min(999, ...hits.map(f => since(f) - HIT_MS).filter(ms => ms >= 0));
  const art = BOSS_ART[boss.name] ?? BOSS_ART['Stone Golem'], by = GROUND - art.rows.length, gone = boss.won || !boss.max;
  const bx = 40 + (hit < 260 ? 3 * (1 - hit / 260) : 0) - (hurt ? 7 * Math.sin(Math.PI * clamp(since(hurt) / 420)) : 0);
  if (!gone || (fall && since(fall) < HIT_MS)) draw(p, art, bx, by, { breathe: beat(t, 620), tint: hit < 90 ? () => '#ffffff' : undefined });
  else if (fall) {
    const s = (since(fall) - HIT_MS) / 1000;
    for (let j = 0; j < art.rows.length; j++) for (let i = 0; i < widthOf(art); i++) {
      const c = at(art, i, j), k = Math.max(0, s - rnd(i * 31 + j * 17) * 0.55);
      if (c) put(p, 40 + i + (rnd(i + j * 40) - 0.5) * 34 * k, Math.min(29, by + j - 9 * k + 48 * k * k), s < 0.09 ? '#ffffff' : mix(c, 1 - k * 0.8));
    }
  } else campfire(p, 44, t);

  const swing = hits.map(since).filter(ms => ms >= 0 && ms < 260), glad = (cheer && since(cheer) < 1500) || (gain && since(gain) < 500);
  stand(p, hero, 11, t, {
    jump: glad ? hop(since((cheer ?? gain)!), 190, 4) : 0, hurt: !!hurt && since(hurt) > 210 && !beat(since(hurt), 90),
    lunge: swing.length ? 4 * Math.sin((Math.PI * Math.max(...swing)) / 260) : hurt && since(hurt) > 210 ? -2 : 0,
  });
  for (const f of hits) strike(p, f, since(f));

  // A hard blow shakes the whole picture for a moment.
  const shake = hits.some(f => (f.weak || f.by === 'bomb') && since(f) > HIT_MS && since(f) < HIT_MS + 240) || (hurt && since(hurt) > 210 && since(hurt) < 420);
  if (shake) {
    const px = p.px, by = beat(t, 45) ? 1 : -1;
    p.px = px.map((_, i) => ((i % W) + by >= 0 && (i % W) + by < W ? px[i + by] : ''));
  }
  if (hurt?.n && since(hurt) > 210) write(p, `-${hurt.n}`, 27, 7 - 3 * clamp((since(hurt) - 210) / 600), RED, { big: true, edge: true });
  if (gain?.n) write(p, `+${gain.n}`, 28, 11 - 5 * clamp(since(gain) / 700), hero.led[0], { big: true, edge: true });
  if (cheer) fireworks(p, since(cheer), [hero.led[0], RED, '#4aa8ff', '#46d483']);

  // A blow only shows on the bar once it lands.
  const coming = hits.filter(f => since(f) < HIT_MS).reduce((n, f) => n + (f.n ?? 0), 0);
  bar(p, 1, 27, hero.hp, hero.max, RED);
  if (!gone || fall) bar(p, 36, 27, Math.min(boss.max, boss.hp + coming), boss.max, '#ff9d2e', true);
  xpRow(p, hero, t);
  return p;
}

// Hero: you up close, your level and your rank.
export function portrait(h: Fighter, level: number, rank: string, tone: string, t: number): Panel {
  const p = panel(W, H), art = HERO_ART[h.look] ?? HERO_ART.Novice;
  for (let i = 0; i < 16; i++) {
    const f = (t / 5200 + rnd(i)) % 1;
    put(p, rnd(i + 20) * 34, 29 - f * 28, mix(tone, 0.5 * (1 - f)));
  }
  draw(p, { ...art, rows: art.rows.slice(0, 14) }, 0, beat(t, 900) ? 2 : 1, { ink: heroInk(h), scale: 2 });
  box(p, 0, 29, W, 2, '');
  const digits = String(level), scale = digits.length < 3 ? 2 : 1;
  const ranked = `${tr('RANK')} ${rank}`, x = Math.min(38, W - 1 - Math.max(textWidth(tr('LEVEL')), textWidth(ranked)));
  write(p, tr('LEVEL'), x, 1, '#a8a196');
  write(p, digits, x, 8, h.led[0], { big: true, scale });
  write(p, ranked, x, 24, tone);
  xpRow(p, h, t);
  return p;
}

// Shop: the owl minds the stall; the counter shows your gold.
export function stall(h: Fighter, gold: number, t: number): Panel {
  const p = panel(W, H);
  stand(p, h, 11, t);
  box(p, 0, GROUND, W, 1, '#6b4424');
  draw(p, PET_ART.owl, 38, beat(t, 1100) ? 5 : 4, { scale: 2 });
  if (t % 4300 < 140) for (const x of [42, 50]) box(p, x, 8, 4, 4, PET_ART.owl.ink['#']); // it blinks
  box(p, 30, 18, 34, 1, '#c98a4a');
  box(p, 31, 19, 32, 9, '#4a2f1a');
  for (let x = 28; x < W; x++) for (let y = 0; y < (x % 8 < 4 ? 4 : 3) + ((x % 4) % 3 ? 1 : 0); y++) put(p, x, y, x % 8 < 4 ? h.led[0] : INK);
  box(p, 29, 5, 1, 23, '#8a5a30');
  const text = gold > 9999 ? `${Math.floor(gold / 1000)}K` : String(gold);
  write(p, text, 47 - textWidth(text, { big: true }) / 2, 20, GOLD, { big: true });
  bar(p, 1, 24, h.hp, h.max, RED);
  return p;
}

// Habits: all your days, a column a week and Monday on top, brighter the more of a day was done. The first weeks are
// drawn large; the more there are the smaller they get, down to a year. `probe` is the day under your finger.
export const MAX_WEEKS = 53;
const YEAR_Y = 9;
const grid = (count: number) => {
  const weeks = Math.max(8, Math.ceil(count / 7)), pitch = Math.min(7, Math.floor(57 / weeks));
  return { weeks, pitch, wide: Math.max(1, pitch - 1), x: Math.floor((W - weeks * pitch + (pitch > 1 ? 1 : 0)) / 2) };
};
export function dayAt(count: number, x: number, y: number) {
  const g = grid(count), week = Math.floor((x - g.x) / g.pitch), day = Math.floor((y - YEAR_Y) / 3), i = 7 * week + day;
  return week >= 0 && day >= 0 && day < 7 && i < count ? i : -1;
}
const MONTHS = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];
export function year(days: Tally[], led: readonly string[], t: number, probe = -1): Panel {
  const p = panel(W, H), g = grid(days.length);
  for (let i = 0; i < 7 * g.weeks && days.length; i++) {
    const x = g.x + g.pitch * Math.floor(i / 7), y = YEAR_Y + 3 * (i % 7), d = days[i];
    if (i % 7 === 0) {
      const [, m, date] = addDays(days[0].day, i).split('-').map(Number); // the name stands over a month's first full week
      // Mongolian months are numbers; on the narrowest board there is only room for every third one.
      const month = lang === 'mn' ? (g.pitch > 1 || m % 3 === 1 ? String(m) : '') : g.pitch > 3 ? MONTHS[m - 1] : MONTHS[m - 1][0];
      if (date <= 7) write(p, month, x, 2, d ? '#a8a196' : '#4a443b');
    }
    const share = !d ? -2 : d.due ? d.done / d.due : -1, now = i === days.length - 1;
    const c = share === -2 ? (g.pitch > 1 ? '#1f1b16' : '') : share < 0 ? '#2b2620' : share === 0 ? '#463c30' : share === 1 ? led[0] : mix(led[0], 0.25 + 0.45 * share);
    if (c) box(p, x, y, g.wide, 2, i === probe || (now && beat(t, 600)) ? '#ffffff' : c);
  }
  return p;
}

// A week as a picture to share: the fight, a block for every day that fills up with what got done, and the XP it all brought.
export type Week = { view: View; days: Tally[]; xp: number; perfect: boolean };
export function poster({ view, days, xp, perfect }: Week): Panel {
  const p = panel(72, 96), led = view.hero.led[0], side = (p.w - W) / 2, monday = days[0].day;
  const middle = (text: string, y: number, c: string, big = false) => write(p, text, Math.round((p.w - textWidth(text, { big })) / 2), y, c, { big });
  const date = (day: string) => {
    const [, m, d] = day.split('-').map(Number);
    return lang === 'mn' ? `${m}/${d}` : `${d} ${MONTHS[m - 1]}`;
  };
  const [whose, week] = [perfect ? tr('PERFECT') : tr('MY'), tr('WEEK')].map(text => ({ text, w: textWidth(text, { big: true }) })), x = Math.round((p.w - whose.w - 3 - week.w) / 2);
  write(p, whose.text, x, 5, perfect ? GOLD : INK, { big: true });
  write(p, week.text, x + whose.w + 3, 5, perfect ? GOLD : INK, { big: true });
  middle(`${date(monday)} - ${date(addDays(monday, 6))}`, 15, '#a8a196');

  const fight = battle(view, 0);
  if (view.boss.won) write(fight, tr('VICTORY'), W - 2 - textWidth(tr('VICTORY'), { big: true }), 5, led, { big: true, edge: true });
  fight.px.forEach((c, i) => c && put(p, side + (i % W), 23 + Math.floor(i / W), c));

  for (let i = 0; i < 7; i++) {
    const at = side + 1 + 9 * i, d = days[i], lit = d?.due ? Math.round((8 * d.done) / d.due) : 0;
    box(p, at, 60, 7, 8, d?.due ? '#463c30' : '#1f1b16'); // nothing due, or still to come
    box(p, at, 68 - lit, 7, lit, led);
    const name = tr(DAY_NAMES[i])[0];
    write(p, name, at + Math.floor((7 - textWidth(name)) / 2), 70, '#a8a196');
  }
  middle(`${xp < 0 ? '' : '+'}${xp} XP`, 78, led, true);
  middle('LIFE.DUULGA.DEV', 88, '#a8a196');
  return p;
}

// The first screen before you have any habits.
export function title(led: readonly string[], t: number): Panel {
  const p = panel(W, H), me = { look: 'Novice', led, cape: '', hp: 1, max: 1, xp: 0 };
  land(p, 'Dune Serpent', t, 0, false);
  stand(p, me, 3, t);
  write(p, 'LIFE', 21, 1, INK, { big: true, edge: true });
  write(p, 'TRACKER', 21, 10, led[0], { big: true, edge: true });
  const f = (t / 5200) % 1, x = 24 + 30 * Math.abs(1 - 2 * f);
  draw(p, PET_ART.slime, x, GROUND - PET_ART.slime.rows.length - hop(t, 260, 2));
  return p;
}

export type Moment = { kind: 'level' | 'rank' | 'won' | 'ko' | 'perfect'; at: number; hero: Fighter; text?: string; tone: string };
export const MOMENT_MS = 3400;
const turned = (a: Art): Art => ({ ink: a.ink, rows: Array.from({ length: a.rows[0].length }, (_, x) => a.rows.map(r => r[x]).reverse().join('')) });
// The big moments take over the board: a new level or rank, a beaten boss, a perfect week, a knockout.
export function moment({ kind, at: from, hero, text = '', tone }: Moment, t: number): Panel {
  const p = panel(W, H), ms = t - from;
  if (kind === 'ko') {
    for (let x = 0; x < W; x++) put(p, x, GROUND, '#4a1420');
    const flat = turned(HERO_ART[hero.look] ?? HERO_ART.Novice);
    draw(p, flat, 3, GROUND - flat.rows.length, { ink: heroInk(hero), tint: c => mix(c, 0.55) });
    if (ms > 250) write(p, 'KO!', 28, 6 + 3 * Math.max(0, 1 - (ms - 250) / 120), RED, { big: true, scale: 2, edge: true });
    return p;
  }
  // Light turning behind you.
  for (let y = 0; y < GROUND; y++) for (let x = 0; x < W; x++) {
    const a = Math.atan2(y - 18, x - 12) + t / 2600;
    if ((((a / (Math.PI / 7)) % 2) + 2) % 2 < 1) put(p, x, y, mix(tone, 0.13));
  }
  for (let x = 0; x < W; x++) put(p, x, GROUND, mix(tone, 0.4));
  stand(p, hero, 11, t, { jump: hop(ms, 200, 4) });
  fireworks(p, ms - 200, [tone, INK, tone]);
  if (kind === 'won' || kind === 'perfect') for (let i = 0; i < 14; i++) {
    box(p, 26 + rnd(i + 9) * 36, ((ms / 1500 + rnd(i)) % 1) * 30 - 3, 1, 2, i % 3 ? GOLD : '#fff0a0');
  }
  // The words come last, so nothing covers them.
  const line = (s: string, y: number, c: string, scale = 1) => {
    const w = textWidth(s, { big: true, scale });
    write(p, s, Math.min(44 - Math.floor(w / 2), W - 1 - w), y, c, { big: true, scale, edge: true });
  };
  const pop = ms < 160 ? 2 : 0;
  if (kind === 'level' || kind === 'rank') {
    line(kind === 'level' ? tr('LEVEL') : tr('RANK'), 2, INK);
    line(text, 11 + pop, tone, text.length < 3 ? 2 : 1);
  } else if (kind === 'won') line(tr('VICTORY'), 4 + pop, tone);
  else {
    line(tr('PERFECT'), 1 + pop, tone);
    line(tr('WEEK'), 10, INK);
    for (let i = 0; i < 7; i++) box(p, 28 + i * 5, 20, 3, 3, ms > 300 + i * 130 ? tone : mix(tone, 0.2));
  }
  return p;
}

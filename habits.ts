import { tr } from './lang.ts';

// Days are "YYYY-MM-DD" keys in the phone's own date; day maths runs in UTC so summer time can't skip or repeat a day.
export const STATS = { STR: 'Strength', AGI: 'Agility', VIT: 'Vitality', INT: 'Intelligence', WIS: 'Wisdom' } as const;
export type Stat = keyof typeof STATS;
export const STAT_KEYS = Object.keys(STATS) as Stat[];
type Plan = { days?: number[]; times?: number };
// One set of an exercise; 0 kg is your own weight.
export type Lift = { kg: number; reps: number };
export type Exercise = { name: string; sets: Lift[] };
export type Habit = {
  id: string;
  name: string;
  stat: Stat;
  icon?: string;
  created: string;
  done: string[];
  // The weekdays it is due, Monday = 0; without them it is due every day. `was` keeps the lists from before a change,
  // each until (not on) its `to`, so changing the days never re-scores the past.
  days?: number[];
  // Or a number of times a week, 1 to 6, on whichever days suit you.
  times?: number;
  was?: ({ to: string } & Plan)[];
  // Breaks: not due from `from` until (not on) `to`, or until you resume it. `all` marks a break you took from every habit at once.
  paused?: { from: string; to?: string; all?: boolean }[];
  // You are done with it: a break without an end, so it keeps all it earned.
  finished?: boolean;
  // A habit to stop ("No smoking") counts by itself: from this day on, every day without a slip is done once it is over.
  stop?: string;
  slips?: string[];
  // A counted habit ("8 glasses") is done on the days its count reached the goal.
  goal?: number;
  unit?: string;
  counts?: Record<string, number>;
  // A timed habit is done when its timer has run this long.
  minutes?: number;
  // A workout keeps what you lifted, by day. Turning it into a plain habit leaves the log alone.
  workout?: boolean;
  log?: Record<string, Exercise[]>;
};

const DAY = 86_400_000;
const toKey = (ms: number) => new Date(ms).toISOString().slice(0, 10);

export const todayKey = (now = new Date()) => toKey(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()));
export const addDays = (day: string, n: number) => toKey(Date.parse(day) + n * DAY);
export const daysBetween = (from: string, to: string) => (Date.parse(to) - Date.parse(from)) / DAY;
export const weekday = (day: string) => (new Date(Date.parse(day)).getUTCDay() + 6) % 7; // Monday = 0
export const mondayOf = (day: string) => addDays(day, -weekday(day));
export const span = (from: string, count: number) => Array.from({ length: count }, (_, i) => addDays(from, i));
export const earliest = (days: string[]) => days.reduce((a, b) => (b < a ? b : a));
export const isDay = (v: unknown): v is string =>
  typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v) && !isNaN(Date.parse(v)) && toKey(Date.parse(v)) === v;

const planOn = (h: Habit, day: string): Plan => h.was?.find(w => day < w.to) ?? h;
export const timesOn = (h: Habit, day: string) => planOn(h, day).times;
export const ticksInWeek = (h: Habit, day: string) => {
  const from = mondayOf(day), to = addDays(from, 7);
  return h.done.filter(d => from <= d && d < to).length;
};
const fits = (days: number[] | undefined, day: string) => !days || days.includes(weekday(day));
export const isPaused = (h: Habit, day: string) => !!h.paused?.some(b => b.from <= day && (!b.to || day < b.to));
// Whether this is a day on which a habit to stop counts by itself.
export const stops = (h: Habit, day: string) => !!h.stop && h.stop <= day;
export const slipped = (h: Habit, day: string) => !!h.slips?.includes(day);
export function isDue(h: Habit, day: string, done: ReadonlySet<string> = new Set(h.done)) {
  const { days, times } = planOn(h, day);
  // A slip breaks the streak but asks for nothing: if it cost HP, keeping quiet about it would pay off.
  if (isPaused(h, day) || slipped(h, day)) return false;
  if (stops(h, day)) return done.has(day);
  if (!times) return fits(days, day);
  // A few times a week: a tick counts until the week has enough of them. A day without one only counts once every day
  // left is needed. It only looks back, so what you do later never re-scores a day that is over.
  const before = span(mondayOf(day), weekday(day)), ticks = before.filter(d => done.has(d)).length, left = 7 - weekday(day);
  if (done.has(day)) return ticks < times;
  return weekly(times, before.filter(d => h.created <= d && !isPaused(h, d)).length + left) - ticks >= left;
}
const weekly = (times: number, days: number) => Math.floor((times * days) / 7); // a week you joined late, or paused in, asks for less
// Whether a day counts for the quest: from the day the habit was added, and before that only if it was ticked anyway.
const counts = (h: Habit, done: Set<string>, day: string) => isDue(h, day, done) && (h.created <= day || done.has(day));

// How much of a day's goal is done; a plain habit is a goal of 1.
export const countOn = (h: Habit, day: string) => h.counts?.[day] ?? (h.done.includes(day) ? (h.goal ?? 1) : 0);
export function setCount(h: Habit, day: string, n: number): Habit {
  const goal = h.goal ?? 1, done = h.done.filter(d => d !== day), { [day]: _, ...rest } = h.counts ?? {};
  return {
    ...h,
    done: n >= goal ? [...done, day].sort() : done,
    ...((h.counts || goal > 1) && { counts: n > 0 && goal > 1 ? { ...rest, [day]: n } : rest }),
    ...(n >= goal && slipped(h, day) && { slips: h.slips!.filter(d => d !== day) }),
  };
}
export const toggle = (h: Habit, day: string) => setCount(h, day, h.done.includes(day) ? 0 : (h.goal ?? 1));
// What one tap adds to a counted habit: 1 up to a dozen, then about a fifth of the goal as a round number.
export function stepOf(goal: number) {
  if (goal <= 12) return 1;
  const fifth = goal / 5, unit = 10 ** Math.floor(Math.log10(fifth));
  return unit * [1, 2, 5, 10].find(n => n * unit >= fifth)!;
}

// Ticks the days of a habit to stop that are over by `today`. Every screen gets its habits through this.
export function settle(h: Habit, today: string): Habit {
  if (!h.stop) return h;
  const over = span(h.stop, Math.max(0, daysBetween(h.stop, today))).filter(d => !isPaused(h, d));
  return { ...h, done: [...h.done.filter(d => !stops(h, d) || d >= today), ...over].filter(d => !slipped(h, d)).sort() };
}
// Notes a slip, or takes it back.
export const slip = (h: Habit, day: string): Habit => ({ ...h, slips: slipped(h, day) ? h.slips!.filter(d => d !== day) : [...(h.slips ?? []), day].sort() });

// The timer of a timed habit, for the day it was started. It has `left` milliseconds to go, counted from `since`; without `since` it is paused.
// Only the clock on the wall counts, so it goes on while the phone is locked or the app is closed.
export type Timer = { id: string; day: string; left: number; since?: number };
export const timeLeft = (t: Timer, now: number) => (t.since === undefined ? t.left : Math.max(0, t.left - Math.max(0, now - t.since)));
export const timeUp = (h: Habit, t: Timer) => (h.id === t.id && h.minutes && !h.done.includes(t.day) ? setCount(h, t.day, 1) : h);
export const isMinutes = (n: unknown) => Number.isInteger(n) && (n as number) >= 1 && (n as number) <= 600;

// Workouts. The sets are saved as you go, and count (as a best, or as last time's numbers) once the day is ticked.
const sameName = (a: string, b: string) => a.toLowerCase() === b.toLowerCase();
export function setLifts(h: Habit, day: string, name: string, sets: Lift[]): Habit {
  const { [day]: old = [], ...rest } = h.log ?? {}, known = old.some(e => sameName(e.name, name));
  const now = (known ? old.map(e => (sameName(e.name, name) ? { ...e, sets } : e)) : [...old, { name, sets }]).filter(e => e.sets.length);
  return { ...h, log: now.length ? { ...rest, [day]: now } : rest };
}
// The better of two sets has more weight, or more reps at the same weight.
export const beats = (a: Lift, b: Lift) => a.kg > b.kg || (a.kg === b.kg && a.reps > b.reps);
export const topSet = (sets: Lift[]) => sets.reduce((a, b) => (beats(b, a) ? b : a));
export type Progress = { name: string; best: Lift; days: { day: string; sets: Lift[]; top: Lift; record: boolean }[] };
// Every exercise of the ticked workouts before `until`, oldest day first. A record beats an earlier day, so a first time is none.
export function exercises(h: Habit, until = '9999'): Progress[] {
  const all = new Map<string, Progress>();
  for (const day of h.done) {
    if (day >= until) break;
    for (const { name, sets } of h.log?.[day] ?? []) {
      const top = topSet(sets), e = all.get(name.toLowerCase()), record = !!e && beats(top, e.best);
      all.set(name.toLowerCase(), { name, best: !e || record ? top : e.best, days: [...(e?.days ?? []), { day, sets, top, record }] });
    }
  }
  return [...all.values()];
}
// Sets in words: "40 kg × 8, 8, 6" or "12, 10 reps".
export const liftText = (sets: Lift[]) =>
  sets.map((s, i) => (i && sets[i - 1].kg === s.kg ? `, ${s.reps}` : `${i ? ', ' : ''}${s.kg ? tr`${s.kg} kg × ${s.reps}` : s.reps}`)).join('') + (sets.some(s => s.kg) ? '' : ` ${tr('reps')}`);

export const EVERY_DAY = [0, 1, 2, 3, 4, 5, 6];
// New weekdays, or times a week, count from today on; the past keeps the plan it had.
export function setDays(h: Habit, days: number[], today: string, times?: number): Habit {
  if ((h.days ?? EVERY_DAY).join() === days.join() && h.times === times) return h;
  const { times: had, was = [], ...rest } = h, before = { to: today, ...(h.days && { days: h.days }), ...(had && { times: had }) };
  return { ...rest, days, ...(times && { times }), was: was.some(w => w.to === today) ? was : [...was, before] };
}
// With `times`, `days` is every day.
export type Draft = Pick<Habit, 'name' | 'stat' | 'icon' | 'goal' | 'unit' | 'times' | 'minutes' | 'workout'> & { days: number[]; stop?: boolean };
export const create = ({ days, stop, ...d }: Draft, id: string, today: string): Habit =>
  ({ id, ...d, created: today, done: [], ...(days.length < 7 && { days }), ...(stop && { stop: today }) });
// Changes a habit. A day that is done stays done; a new goal only asks more, or less, of a today that isn't.
export function edit(old: Habit, { days, times, stop, ...d }: Draft, today: string): Habit {
  const h = settle(old, today), next = setDays({ ...h, goal: undefined, unit: undefined, minutes: undefined, workout: undefined, ...d, stop: stop ? (h.stop ?? today) : undefined }, days, today, times);
  return stop ? next : setCount(next, today, h.done.includes(today) ? (next.goal ?? 1) : next.goal ? countOn(h, today) : 0);
}
// A paused habit keeps its history, XP and streak, and asks for nothing until you resume it.
export const pause = (h: Habit, today: string): Habit => ({ ...h, paused: [...(h.paused ?? []), { from: today }] });
export const resume = ({ finished: _, ...h }: Habit, today: string): Habit =>
  ({ ...h, paused: h.paused?.map(b => (b.to ? b : { ...b, to: today })).filter(b => !b.to || b.from < b.to) });
export const finish = (h: Habit, today: string): Habit => ({ ...(isPaused(h, today) ? h : pause(h, today)), finished: true });

// A break from every habit at once, when you are ill or on holiday. Habits to stop go on: they can't cost anything, and their clean days are yours.
export const canBreak = (h: Habit) => !h.stop && !h.finished && !h.paused?.some(b => !b.to);
export const takeBreak = (habits: Habit[], from: string, to?: string) =>
  habits.map(h => (canBreak(h) ? { ...h, paused: [...(h.paused ?? []), { from, ...(to && { to }), all: true }] } : h));
const onBreak = (h: Habit) => (h.finished ? undefined : h.paused?.find(b => b.all && !b.to));
export const breakFrom = (habits: Habit[]) => habits.map(onBreak).find(b => b)?.from;
export const endBreak = (habits: Habit[], today: string) => habits.map(h => (onBreak(h) ? resume(h, today) : h));
// The days a break can start on: `day`, and up to six before it if you noticed late. Never one whose quest you cleared, or
// the Monday of a boss you beat (`won`), because a break would take that back. If `day` itself is one, it starts on the next.
export function breakDays(habits: Habit[], day: string, won = false) {
  const out: string[] = [], mine = habits.filter(h => !h.stop && !h.finished);
  for (let d = day; out.length < 7; d = addDays(d, -1)) {
    const open = mine.filter(h => h.created <= d && !isPaused(h, d)), due = open.filter(h => isDue(h, d));
    if (!open.length || (won && weekday(d) === 0) || (due.length && due.every(h => h.done.includes(d)))) break;
    out.push(d);
  }
  return out.length ? out : [addDays(day, 1)];
}

// The game. Everything is worked out from the ticked days, oldest first, so unticking a day takes back what it gave.
export const QUEST_XP = 25;
export const PERFECT = { xp: 50, gold: 20, days: 3 }; // a week with every quest cleared, if at least 3 days had one
// HP: when a day ends, every habit left undone costs 10 HP; clearing the daily quest heals 20 right away.
// At 0 HP you are knocked out: you lose 100 XP and your HP fills up again.
export const BASE_HP = 100;
export const MISS_HP = 10;
export const HEAL_HP = 20;
export const KO_XP = 100;
export const RANKS = ['E', 'D', 'C', 'B', 'A', 'S'] as const;
export const rankOf = (level: number) => RANKS[Math.min(Math.floor(level / 10), RANKS.length - 1)]; // a new rank every 10 levels
export const xpForNext = (level: number) => 40 + 20 * level;
export function levelOf(xp: number) {
  let level = 1, into = xp;
  while (into >= xpForNext(level)) into -= xpForNext(level++);
  return { level, into, next: xpForNext(level) };
}

// Each habit trains a stat. A stat's level needs 5 ticks more every time (5, 15, 30, 50...), and every level is a bonus.
export const statLevel = (ticks: number) => Math.floor((Math.sqrt(1 + (8 * ticks) / 5) - 1) / 2);
export const ticksFor = (level: number) => (5 * level * (level + 1)) / 2;
export const BONUS: Record<Stat, { per: number; says: (n: number) => string }> = {
  STR: { per: 5, says: n => tr`${n}% more damage to bosses` },
  AGI: { per: 2, says: n => tr`Dodges the first ${n} HP of damage each week` },
  VIT: { per: 5, says: n => tr`${n} more max HP` },
  INT: { per: 2, says: n => tr`${n}% more XP from every habit` },
  WIS: { per: 5, says: n => tr`${n}% more gold` },
};
// From level 5 your most trained stat gives you a class, and that stat's bonus counts double.
export const CLASS_LEVEL = 5;
export const CLASSES: Record<Stat, string> = { STR: 'Warrior', AGI: 'Ranger', VIT: 'Guardian', INT: 'Mage', WIS: 'Sage' };
const topOf = (stats: Record<Stat, number>) => STAT_KEYS.reduce((a, b) => (stats[b] > stats[a] ? b : a)); // a tie goes to the first listed
export function bonuses(stats: Record<Stat, number>, level: number) {
  const top = topOf(stats), of = (s: Stat) => statLevel(stats[s]) * BONUS[s].per * (s === top && level >= CLASS_LEVEL ? 2 : 1);
  return { STR: of('STR'), AGI: of('AGI'), VIT: of('VIT'), INT: of('INT'), WIS: of('WIS') } satisfies Record<Stat, number>;
}
const plus = (n: number, percent: number) => Math.round(n * (1 + percent / 100));

// The weekly boss, a new one every Monday. Habits that train the stat it is weak to hit it twice as hard.
export const BOSSES: { name: string; weak: Stat }[] = [
  { name: 'Stone Golem', weak: 'STR' }, { name: 'Swamp Hydra', weak: 'AGI' }, { name: 'Night Wolf', weak: 'WIS' },
  { name: 'Rust Knight', weak: 'INT' }, { name: 'Ash Drake', weak: 'VIT' }, { name: 'Dune Serpent', weak: 'AGI' },
  { name: 'Storm Harpy', weak: 'WIS' }, { name: 'Bog Troll', weak: 'INT' }, { name: 'Gloom Eye', weak: 'VIT' }, { name: 'Chest Mimic', weak: 'STR' },
];
export const HIT = 10; // what a tick takes off the boss, before bonuses
export const RECORD = 2; // a workout with a personal best hits this many times as hard
// It has 50 HP for every habit due all week, less for one with days off or in your first week. The habits and days it
// met on arrival set its HP, so adding, pausing or changing a habit mid-week never makes it stronger or weaker.
function arrive(habits: Habit[], from: string) {
  const mon = mondayOf(from), week = span(from, 7 - weekday(from));
  const party = habits.filter(h => h.created <= from && !isPaused(h, from));
  const asks = ({ days, times }: Plan) => (times ? weekly(times, week.length) : week.filter(d => fits(days, d)).length);
  const max = party.reduce((n, h) => n + HIT * Math.ceil((asks(planOn(h, from)) * 5) / 7), 0);
  // + 2: the two bosses added later must not change who you were already fighting.
  return { ...BOSSES[(Math.floor(Date.parse(mon) / (7 * DAY)) + 2) % BOSSES.length], max, hp: max, won: false, xp: max, gold: max / 5 };
}

// The shop. Gold comes from daily quests, bosses and perfect weeks. Every purchase is kept with its day, so the game is
// still worked out from the ticks (and the purchases). A rest token waits for a day that ends with habits undone.
export const QUEST_GOLD = 10;
export const POTION_HP = 50;
export const BOMB_HIT = 50;
export const MAX_TOKENS = 2; // the most rest tokens you can hold
export const LEDS = ['amber', 'green', 'ice', 'rose', 'violet'] as const; // colours for what is done; amber is free
export const PETS = ['slime', 'cat', 'owl', 'dragon'] as const;
export const PRICES = {
  potion: 30, token: 60, scroll: 40, bomb: 40, green: 150, ice: 150, rose: 150, violet: 150, slime: 200, cat: 250, owl: 300, dragon: 500,
};
export type Item = keyof typeof PRICES;
export type Buy = { item: Item; day: string };

type Score = {
  ticks: number; best: number; quests: number; perfect: number; bosses: number; kinds: number; level: number; trained: number; spent: number; safe: number;
};
// Badges, easiest first; the last one earned is your title.
export const BADGES: { name: string; how: string; goal: number; now: (p: Score) => number }[] = [
  { name: 'First Step', how: 'Finish a habit once', goal: 1, now: p => p.ticks },
  { name: 'Week Warrior', how: 'Reach a 7-day streak', goal: 7, now: p => p.best },
  { name: 'Quest Clearer', how: 'Clear 7 daily quests', goal: 7, now: p => p.quests },
  { name: 'Perfect Week', how: 'Clear every quest from Monday to Sunday', goal: 1, now: p => p.perfect },
  { name: 'All-Rounder', how: 'Get all 5 stats to level 1', goal: 5, now: p => p.trained },
  { name: 'Boss Hunter', how: 'Beat 4 weekly bosses', goal: 4, now: p => p.bosses },
  { name: 'Iron Will', how: 'Reach a 30-day streak', goal: 30, now: p => p.best },
  { name: 'Untouchable', how: 'Go 30 days without losing HP', goal: 30, now: p => p.safe },
  { name: 'Centurion', how: 'Finish habits 100 times', goal: 100, now: p => p.ticks },
  { name: 'Big Spender', how: 'Spend 1,000 gold', goal: 1000, now: p => p.spent },
  { name: 'Flawless Month', how: 'Have 4 perfect weeks', goal: 4, now: p => p.perfect },
  { name: 'Unbroken', how: 'Reach a 100-day streak', goal: 100, now: p => p.best },
  { name: 'Monster Scholar', how: 'Beat all 10 bosses', goal: 10, now: p => p.kinds },
  { name: 'Thousandfold', how: 'Finish habits 1,000 times', goal: 1000, now: p => p.ticks },
  { name: 'Legend', how: 'Reach rank S at level 50', goal: 50, now: p => p.level },
];

const recordDays = (h: Habit) => new Set(h.log && exercises(h).flatMap(e => e.days.filter(d => d.record).map(d => d.day)));

export function play(habits: Habit[], today: string, bought: Buy[] = []) {
  const first = earliest([today, ...habits.flatMap(h => [h.created, h.done[0] ?? today]), ...bought.map(b => b.day)]);
  const start = earliest([today, ...habits.map(h => h.created)]); // the day of your first habit, when the first boss arrives
  const lines = habits.map(h => ({ h, done: new Set(h.done), records: recordDays(h), run: 0, best: 0, worth: 0, blow: 0 }));
  const stats = { STR: 0, AGI: 0, VIT: 0, INT: 0, WIS: 0 } satisfies Record<Stat, number>;
  const beaten: Record<string, number> = {}, rested = new Set<string>();
  let xp = 0, earned = 0, hp = BASE_HP, max = BASE_HP, quests = 0, perfect = 0, bosses = 0, knockouts = 0, fined = 0, damage = 0, danger = 0;
  let tokens = 0, used = 0, scroll = false, dodged = 0, questDays = 0, clean = false, calm = 0, safe = 0, combo = 0;
  let boss = arrive(habits, start), bonus = bonuses(stats, 1);
  let yesterday: { missed: number; hurt: number; ko: boolean; rested: boolean } | null = null;

  for (let day = first; day <= today; day = addDays(day, 1)) {
    // Bonuses are the ones you woke up with, so the order of a day's ticks never matters.
    const monday = weekday(day) === 0;
    bonus = bonuses(stats, levelOf(xp).level);
    max = BASE_HP + bonus.VIT;
    hp = Math.min(max, hp);
    if (monday || day === first) {
      dodged = questDays = 0;
      clean = monday && day >= start;
    }
    // After a break over a Monday the boss comes on your first day back, with less HP for the days that are gone.
    if ((monday && day > start) || (!boss.max && habits.some(h => h.paused?.some(b => b.all && b.to === day)))) boss = arrive(habits, day);
    const strike = (hit: number) => {
      if (!boss.max || boss.won || day < mondayOf(start)) return;
      boss.hp = Math.max(0, boss.hp - hit);
      if (boss.hp) return;
      boss.won = true;
      bosses++;
      beaten[boss.name] = (beaten[boss.name] ?? 0) + 1;
      xp += boss.xp;
      earned += boss.gold = plus(boss.gold, bonus.WIS);
    };

    const items = bought.filter(b => b.day === day).map(b => b.item);
    hp = Math.min(max, hp + POTION_HP * items.filter(i => i === 'potion').length);
    tokens += items.filter(i => i === 'token').length;
    scroll = items.includes('scroll');
    for (const i of items) if (i === 'bomb') strike(BOMB_HIT);

    for (const l of lines) {
      l.worth = plus(10 + Math.min(l.run, 10), bonus.INT) * (scroll ? 2 : 1); // +1 for every day the streak has run, up to +10
      l.blow = plus(HIT, bonus.STR) * (l.h.stat === boss.weak ? 2 : 1);
      if (!l.done.has(day)) continue;
      l.best = Math.max(l.best, ++l.run);
      stats[l.h.stat]++;
      xp += l.worth;
      strike(l.blow * (l.records.has(day) ? RECORD : 1));
    }

    const due = lines.filter(l => counts(l.h, l.done, day)), missed = due.filter(l => !l.done.has(day)).length;
    if (due.length) questDays++;
    if (due.length && !missed) {
      quests++;
      combo++;
      xp += QUEST_XP;
      earned += plus(QUEST_GOLD, bonus.WIS);
      hp = Math.min(max, hp + HEAL_HP);
    }
    if (missed) clean = clean && day === today;
    if (weekday(day) === 6 && clean && !missed && questDays >= PERFECT.days) {
      perfect++;
      xp += PERFECT.xp;
      earned += plus(PERFECT.gold, bonus.WIS);
    }

    // Midnight. A token covers the day; else you dodge what you can and take the rest. Today only shows what is at stake.
    const pain = Math.max(0, missed * MISS_HP - Math.max(0, bonus.AGI - dodged));
    if (day === today) {
      danger = tokens ? 0 : pain;
      break;
    }
    let ko = false, hurt = 0;
    if (missed && tokens) {
      tokens--;
      used++;
      rested.add(day);
    } else if (missed) {
      combo = 0;
      dodged += missed * MISS_HP - pain;
      damage += hurt = pain;
      if ((hp -= pain) <= 0) {
        const fine = Math.min(xp, KO_XP); // it can't take more than you have
        knockouts++;
        xp -= fine;
        fined += fine;
        hp = max;
        ko = true;
      }
    }
    if (due.length) safe = Math.max(safe, (calm = hurt ? 0 : calm + 1));
    // A streak only breaks on a slip or a due day left undone: days off, breaks and days a rest token covered don't count.
    for (const l of lines) if (!l.done.has(day) && (slipped(l.h, day) || (isDue(l.h, day, l.done) && !rested.has(day)))) l.run = 0;
    if (day === addDays(today, -1) && due.length) yesterday = { missed, hurt, ko, rested: rested.has(day) };
  }

  const { level, into, next } = levelOf(xp), top = topOf(stats), dueToday = habits.filter(h => isDue(h, today));
  const spent = bought.reduce((n, b) => n + PRICES[b.item], 0), best = lines.reduce((n, l) => Math.max(n, l.best), 0);
  const ticks = STAT_KEYS.reduce((n, s) => n + stats[s], 0), trained = STAT_KEYS.filter(s => statLevel(stats[s]) > 0).length;
  const progress: Score = { ticks, best, quests, perfect, bosses, kinds: Object.keys(beaten).length, level, trained, spent, safe };
  return {
    xp, level, into, next, rank: rankOf(level), stats, bonus, tomorrow: bonuses(stats, level), top, class: level >= CLASS_LEVEL ? CLASSES[top] : null,
    quests, combo, perfect, ticks, bosses, beaten, reward: { xp: QUEST_XP, gold: plus(QUEST_GOLD, bonus.WIS), hp: HEAL_HP, week: plus(PERFECT.gold, bonus.WIS) }, badges: BADGES.map(b => Math.min(b.goal, b.now(progress))),
    titles: BADGES.filter(b => b.now(progress) >= b.goal).map(b => b.name),
    left: dueToday.filter(h => !h.done.includes(today)).length, questToday: dueToday.length > 0 && dueToday.every(h => h.done.includes(today)),
    restToday: habits.length > 0 && !dueToday.length,
    boss: { ...boss, left: 7 - weekday(today) }, // max 0: nobody to fight this week
    hp, max, knockouts, fined, danger, damage, yesterday, scroll, tokens, used, rested,
    // shortcut: gold goes below 0 if you untick days whose gold was already spent; refuse such an untick if it ever matters.
    gold: earned - spent, earned, spent,
    of: Object.fromEntries(lines.map(l => [l.h.id, { streak: stops(l.h, today) && slipped(l.h, today) ? 0 : l.run, best: l.best, worth: l.worth, blow: l.blow }])),
  };
}
export type Game = ReturnType<typeof play>;

// Each day's due habits and how many were done, for the week meter, the year and the weekdays. A slip is one that wasn't.
export function history(habits: Habit[], from: string, count: number) {
  const lines = habits.map(h => ({ h, done: new Set(h.done) }));
  return span(from, count).map(day => {
    const due = lines.filter(l => counts(l.h, l.done, day) || slipped(l.h, day));
    return { day, due: due.length, done: due.filter(l => l.done.has(day)).length };
  });
}
export type Tally = ReturnType<typeof history>[number];
// The share of due habits that were done, in percent; null when nothing was due.
export function rate(days: { due: number; done: number }[]) {
  const due = days.reduce((n, d) => n + d.due, 0);
  return due ? Math.round((100 * days.reduce((n, d) => n + d.done, 0)) / due) : null;
}

// The game as it stood when `day` began: ticks and purchases from `end` on don't count yet.
const playedAt = (habits: Habit[], bought: Buy[], day: string, end = day) =>
  play(habits.map(h => ({ ...h, done: h.done.filter(d => d < end) })), day, bought.filter(b => b.day < end));

// A report on days that ended while the app was closed: on the first visit of a new week, the week before; after two
// days or more away, everything since the last visit (`last`). Null when there is nothing to report.
export function recap(habits: Habit[], bought: Buy[], last: string, today: string) {
  const away = daysBetween(last, today) >= 2;
  if (!habits.length || (!away && mondayOf(today) <= mondayOf(last))) return null;
  const from = away ? last : addDays(mondayOf(today), -7), to = away ? today : mondayOf(today), at = (day: string, end?: string) => playedAt(habits, bought, day, end);
  const a = at(from), b = at(to), days = history(habits, from, daysBetween(from, to)).filter(d => d.due);
  return {
    away, from, days: daysBetween(from, to), due: days.length, quests: b.quests - a.quests, perfect: b.perfect > a.perfect,
    xp: b.xp - a.xp, gold: b.earned - a.earned, damage: b.damage - a.damage, knockouts: b.knockouts - a.knockouts, fined: b.fined - a.fined, tokens: b.used - a.used,
    boss: away ? null : at(addDays(to, -1), to).boss,
  };
}
export type Recap = NonNullable<ReturnType<typeof recap>>;

// The week from `monday` for the picture you share: its days so far, the game on its last evening (or now), and the XP it brought, as in the report.
export function weekOf(habits: Habit[], bought: Buy[], monday: string, today: string) {
  const next = addDays(monday, 7), over = next <= today, last = over ? addDays(next, -1) : today;
  const was = playedAt(habits, bought, monday), game = playedAt(habits, bought, last, addDays(last, 1));
  return { days: history(habits, monday, daysBetween(monday, last) + 1), game, perfect: game.perfect > was.perfect, xp: (over ? playedAt(habits, bought, next) : game).xp - was.xp };
}

// The evening reminders to plan: one at `hour` on each of the next `count` days with habits due, naming what is left.
// Today's is skipped once its quest is cleared or the hour has passed; the app plans them again after every change.
export function reminders(habits: Habit[], now: Date, hour: number, count = 14) {
  const today = todayKey(now), out: { at: Date; title: string; body: string }[] = [];
  for (let i = 0; i < count; i++) {
    const day = addDays(today, i), [y, m, d] = day.split('-').map(Number), at = new Date(y, m - 1, d, hour);
    const left = habits.filter(h => isDue(h, day) && !h.done.includes(day));
    if (left.length && at > now) {
      out.push({ at, title: tr`${left.length} to go before midnight`, body: tr`${left.map(h => h.name).join(', ')}. Each one left undone costs ${MISS_HP} HP.` });
    }
  }
  return out;
}

// Time for a new backup: two weeks after the last one, or after your first habit.
export const BACKUP_DAYS = 14;
export const needsBackup = (habits: Habit[], last: string, today: string) => {
  const first = earliest([today, ...habits.map(h => h.created)]);
  return daysBetween(last > first ? last : first, today) >= BACKUP_DAYS;
};

const parse = (text: string): unknown => {
  try {
    return JSON.parse(text);
  } catch {
    return undefined;
  }
};
const isWeek = (v: unknown): v is number[] => Array.isArray(v) && v.length > 0 && v.every(d => Number.isInteger(d) && d >= 0 && d <= 6);
const isObject = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v);
const isTimes = (v: unknown): v is number => Number.isInteger(v) && (v as number) >= 1 && (v as number) <= 6;
export const isKg = (n: unknown): n is number => typeof n === 'number' && n >= 0 && n < 10_000;
export const isReps = (n: unknown): n is number => Number.isInteger(n) && (n as number) > 0 && (n as number) < 10_000;
const isExercise = (v: unknown): v is Exercise =>
  isObject(v) && typeof v.name === 'string' && !!v.name.trim() && Array.isArray(v.sets) && v.sets.length > 0 && v.sets.every(s => isObject(s) && isKg(s.kg) && isReps(s.reps));
const tidy = (days: number[]) => [...new Set(days)].sort((a, b) => a - b);

// Reads the timer that was on when the app closed.
export function parseTimer(text: string): Timer | null {
  const t = parse(text);
  if (!isObject(t) || typeof t.id !== 'string' || !isDay(t.day) || !Number.isFinite(t.left) || !(t.since === undefined || Number.isFinite(t.since))) return null;
  return t as Timer;
}

// Reads saved habits, from the phone's storage or a pasted save file, and fills in what older versions didn't save.
// Anything else is refused (null), so a bad paste can't replace good data.
export function parseSave(text: string, today: string): Habit[] | null {
  const data = parse(text), list = Array.isArray(data) ? data : isObject(data) ? data.habits : null;
  if (!Array.isArray(list)) return null;
  const habits: Habit[] = [];
  for (const item of list) {
    if (!isObject(item)) return null;
    const { id, name, stat, icon, created, done, days, times, was, paused, goal, unit, counts, minutes, workout, log, finished, stop, slips } = item;
    if (typeof id !== 'string' || !id || typeof name !== 'string' || !name.trim() || !Array.isArray(done) || !done.every(isDay)) return null;
    const isPlan = (p: Record<string, unknown>) => (p.days === undefined || isWeek(p.days)) && (p.times === undefined || isTimes(p.times));
    if (!isPlan(item)) return null;
    if (was !== undefined && !(Array.isArray(was) && was.every(w => isObject(w) && isDay(w.to) && isPlan(w)))) return null;
    if (paused !== undefined && !(Array.isArray(paused) && paused.every(b => isObject(b) && isDay(b.from) && (b.to === undefined || isDay(b.to)) && (b.all === undefined || typeof b.all === 'boolean')))) return null;
    if (goal !== undefined && !(Number.isInteger(goal) && (goal as number) > 1)) return null;
    if (counts !== undefined && !(isObject(counts) && Object.entries(counts).every(([d, n]) => isDay(d) && Number.isFinite(n) && (n as number) >= 0))) return null;
    if (minutes !== undefined && !isMinutes(minutes)) return null;
    if ([workout, finished].some(v => v !== undefined && typeof v !== 'boolean')) return null;
    if (stop !== undefined && !isDay(stop)) return null;
    if (slips !== undefined && !(Array.isArray(slips) && slips.every(isDay))) return null;
    if (log !== undefined && !(isObject(log) && Object.entries(log).every(([d, l]) => isDay(d) && Array.isArray(l) && l.length > 0 && l.every(isExercise)))) return null;
    const ticks: string[] = [...new Set(done)].sort();
    habits.push({
      id,
      name: name.trim().slice(0, 40),
      stat: STAT_KEYS.find(s => s === stat) ?? 'STR',
      created: isDay(created) ? created : (ticks[0] ?? today),
      done: ticks,
      ...(typeof icon === 'string' && { icon }),
      ...(days !== undefined && { days: tidy(days as number[]) }),
      ...(times !== undefined && { times: times as number }),
      ...(was !== undefined && {
        was: (was as NonNullable<Habit['was']>).map(w => ({ to: w.to, ...(w.days && { days: tidy(w.days) }), ...(w.times && { times: w.times }) })).sort((a, b) => (a.to < b.to ? -1 : 1)),
      }),
      ...(paused !== undefined && { paused: (paused as NonNullable<Habit['paused']>).map(b => ({ from: b.from, ...(b.to && { to: b.to }), ...(b.all && { all: true }) })) }),
      ...(goal !== undefined && { goal: goal as number }),
      ...(typeof unit === 'string' && unit.trim() && { unit: unit.trim().slice(0, 12) }),
      ...(counts !== undefined && { counts: counts as Record<string, number> }),
      ...(minutes !== undefined && { minutes: minutes as number }),
      ...(workout !== undefined && { workout: workout as boolean }),
      ...(log !== undefined && { log: log as Record<string, Exercise[]> }),
      ...(finished !== undefined && { finished: finished as boolean }),
      ...(stop !== undefined && { stop }),
      ...(slips !== undefined && { slips: [...new Set(slips as string[])].sort() }),
    });
  }
  return new Set(habits.map(h => h.id)).size === habits.length ? habits : null;
}

// Reads the purchases from the same text (stored as `{ bought }`); save files from before the shop have none.
export function parseBought(text: string): Buy[] | null {
  const data = parse(text);
  if (Array.isArray(data)) return [];
  const list = isObject(data) ? (data.bought ?? []) : null;
  if (!Array.isArray(list)) return null;
  const out: Buy[] = [];
  for (const b of list) {
    const { item, day } = isObject(b) ? b : {};
    if (typeof item !== 'string' || !Object.keys(PRICES).includes(item) || !isDay(day)) return null;
    out.push({ item: item as Item, day });
  }
  return out.sort((x, y) => (x.day < y.day ? -1 : x.day > y.day ? 1 : 0));
}

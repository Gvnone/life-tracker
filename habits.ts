// Days are "YYYY-MM-DD" keys in the phone's own date; day maths runs in UTC so summer time can't skip or repeat a day.
export const STATS = { STR: 'Strength', AGI: 'Agility', VIT: 'Vitality', INT: 'Intelligence', WIS: 'Wisdom' } as const;
export type Stat = keyof typeof STATS;
// `days`: the weekdays a habit is due, Monday = 0; a habit without it is due every day.
export type Habit = { id: string; name: string; stat: Stat; created: string; done: string[]; days?: number[] };

const DAY = 86_400_000;
const toKey = (ms: number) => new Date(ms).toISOString().slice(0, 10);

export const todayKey = (now = new Date()) => toKey(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()));
export const addDays = (day: string, n: number) => toKey(Date.parse(day) + n * DAY);
const daysBetween = (from: string, to: string) => (Date.parse(to) - Date.parse(from)) / DAY;
const weekday = (day: string) => (new Date(Date.parse(day)).getUTCDay() + 6) % 7; // Monday = 0
const mondayOf = (day: string) => addDays(day, -weekday(day));
// shortcut: changing a habit's days re-scores past weeks too; keep dated day lists if that ever feels unfair.
export const isDue = (h: Pick<Habit, 'days'>, day: string) => !h.days || h.days.includes(weekday(day));
export const isDay = (v: unknown): v is string =>
  typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v) && !isNaN(Date.parse(v)) && toKey(Date.parse(v)) === v;

export const toggle = (h: Habit, day: string): Habit => ({
  ...h,
  done: h.done.includes(day) ? h.done.filter(d => d !== day) : [...h.done, day].sort(),
});

// A streak only breaks on a due day left undone: days off in between don't count either way, and neither do the
// `rest` days a rest token covered (`Game.rested`).
const missed = (from: string, to: string, days?: number[], rest?: Set<string>) => {
  for (let day = addDays(from, 1); day < to; day = addDays(day, 1)) if (isDue({ days }, day) && !rest?.has(day)) return true;
  return false;
};
// The streak each tick was part of, oldest tick first.
const runs = (done: string[], days?: number[], rest?: Set<string>) => {
  let run = 0, prev = '';
  return [...new Set(done)].sort().map(day => {
    run = prev && !missed(prev, day, days, rest) ? run + 1 : 1;
    prev = day;
    return run;
  });
};

export function currentStreak(done: string[], today: string, days?: number[], rest?: Set<string>) {
  const ticks = [...new Set(done)].sort(), last = ticks[ticks.length - 1];
  // not ticked yet today doesn't break the streak
  return last && (last === today || !missed(last, today, days, rest)) ? runs(ticks, days, rest)[ticks.length - 1] : 0;
}

export const bestStreak = (done: string[], days?: number[], rest?: Set<string>) =>
  runs(done, days, rest).reduce((a, b) => Math.max(a, b), 0);

// `count` columns of Monday-to-Sunday days, oldest first, the last one being this week.
export function weeks(today: string, count: number) {
  const monday = addDays(mondayOf(today), -7 * (count - 1));
  return Array.from({ length: count }, (_, w) => Array.from({ length: 7 }, (_, d) => addDays(monday, w * 7 + d)));
}

// The game. Everything is worked out from the ticked days, so unticking a day takes its XP back.
export const QUEST_XP = 25;
const BOSS_XP = 10; // per HP, when the boss falls
export const BOSSES = ['Stone Golem', 'Swamp Hydra', 'Night Wolf', 'Rust Knight', 'Ash Drake', 'Dune Serpent', 'Storm Harpy', 'Bog Troll'];
export const CLASS_LEVEL = 5;
// HP: when a day ends, every habit left undone that day costs 10 HP; clearing the daily quest heals 20 right away.
// At 0 HP you are knocked out: you lose 100 XP and your HP fills up again.
export const MAX_HP = 100;
export const MISS_HP = 10;
export const HEAL_HP = 20;
export const KO_XP = 100;
const CLASSES: Record<Stat, string> = { STR: 'Warrior', AGI: 'Ranger', VIT: 'Guardian', INT: 'Mage', WIS: 'Sage' };
export const RANKS = ['E', 'D', 'C', 'B', 'A', 'S'] as const;
const tickXp = (run: number) => 10 + Math.min(run - 1, 10); // +1 for every day the streak has run, up to +10
export const xpForNext = (level: number) => 40 + 20 * level;
export const rankOf = (level: number) => RANKS[Math.min(Math.floor(level / 10), RANKS.length - 1)]; // a new rank every 10 levels

// The shop. Gold comes from daily quests and bosses; every purchase is kept with the day it was made, so the game is
// still worked out from the ticks (and the purchases). A potion heals the day it is bought. A rest token waits until
// a day ends with habits undone, then turns that day into a rest day: no damage, and the streaks go on.
export const QUEST_GOLD = 10;
export const BOSS_GOLD = 2; // per boss HP
export const POTION_HP = 50;
export const MAX_TOKENS = 2; // the most rest tokens you can hold
export const LEDS = ['amber', 'green', 'ice', 'rose', 'violet'] as const; // LED colours for the screen; amber is free
export const PRICES = { potion: 30, token: 60, green: 150, ice: 150, rose: 150, violet: 150 };
export type Item = keyof typeof PRICES;
export type Buy = { item: Item; day: string };

// What ticking today is worth (or was worth, once ticked).
export const xpToday = (h: Habit, today: string, rest?: Set<string>) => {
  const streak = currentStreak(h.done, today, h.days, rest);
  return tickXp(h.done.includes(today) ? streak : streak + 1);
};

type Progress = { ticks: number; best: number; quests: number; bosses: number; level: number };
export const TITLES: { name: string; how: string; got: (p: Progress) => boolean }[] = [
  { name: 'First Step', how: 'Finish a habit once', got: p => p.ticks >= 1 },
  { name: 'Week Warrior', how: 'Reach a 7-day streak', got: p => p.best >= 7 },
  { name: 'Quest Clearer', how: 'Clear 7 daily quests', got: p => p.quests >= 7 },
  { name: 'Boss Hunter', how: 'Defeat 4 weekly bosses', got: p => p.bosses >= 4 },
  { name: 'Iron Will', how: 'Reach a 30-day streak', got: p => p.best >= 30 },
  { name: 'Centurion', how: 'Finish habits 100 times', got: p => p.ticks >= 100 },
  { name: 'Legend', how: 'Reach rank S (level 50)', got: p => p.level >= 50 },
];

export function play(habits: Habit[], today: string, bought: Buy[] = []) {
  // A day's quest is cleared when every habit due that day (and added by then) was done. Clearing it heals you;
  // the habits left undone hurt once the day is over, so today only shows what is at stake (`danger`).
  // A day with nothing due is a rest day: no quest and no damage. So is a missed day a rest token covers.
  const lines = habits.map(h => ({ from: h.done[0] && h.done[0] < h.created ? h.done[0] : h.created, done: new Set(h.done), days: h.days }));
  const tokens = bought.filter(b => b.item === 'token').map(b => b.day), rested = new Set<string>();
  let quests = 0, hp = MAX_HP, knockouts = 0, danger = 0, damage = 0, used = 0;
  let yesterday: { missed: number; ko: boolean; rested: boolean } | null = null;
  const first = [...lines.map(l => l.from), ...bought.map(b => b.day)].reduce((min, d) => (d < min ? d : min), today);
  for (let day = first; day <= today; day = addDays(day, 1)) {
    hp = Math.min(MAX_HP, hp + POTION_HP * bought.filter(b => b.item === 'potion' && b.day === day).length);
    const active = lines.filter(l => l.from <= day && isDue(l, day));
    if (!active.length) continue;
    const missed = active.filter(l => !l.done.has(day)).length;
    let ko = false;
    if (!missed) {
      quests++;
      hp = Math.min(MAX_HP, hp + HEAL_HP);
    } else if (day === today) danger = missed * MISS_HP;
    else if (tokens.filter(d => d <= day).length > used) {
      used++;
      rested.add(day);
    } else {
      damage += missed * MISS_HP;
      if ((hp -= missed * MISS_HP) <= 0) {
        knockouts++;
        hp = MAX_HP;
        ko = true;
      }
    }
    if (day === addDays(today, -1)) yesterday = { missed, ko, rested: rested.has(day) };
  }

  let xp = quests * QUEST_XP, earned = quests * QUEST_GOLD, ticks = 0, best = 0;
  const stats = { STR: 0, AGI: 0, VIT: 0, INT: 0, WIS: 0 } satisfies Record<Stat, number>;
  for (const h of habits) {
    for (const run of runs(h.done, h.days, rested)) {
      xp += tickXp(run);
      best = Math.max(best, run);
    }
    ticks += h.done.length;
    stats[h.stat] += h.done.length;
  }

  // Each week's boss has 5 HP for every 7 days a habit is due that week, rounded up per habit (5 for an every-day habit;
  // in your first week only the days left count), and every tick that week hits it once, days off included.
  // Habits added later join next week's fight, so adding one never revives a boss.
  const firstDay = habits.reduce((min, h) => (h.created < min ? h.created : min), today);
  let bosses = 0, boss = { name: '', hp: 0, hits: 0, reward: 0, gold: 0, won: false, left: 0 };
  for (let mon = mondayOf(firstDay); mon <= today; mon = addDays(mon, 7)) {
    const start = mon < firstDay ? firstDay : mon, sun = addDays(mon, 6);
    const left = Array.from({ length: daysBetween(start, sun) + 1 }, (_, i) => addDays(start, i));
    const hp = habits.filter(h => h.created <= start).reduce((n, h) => n + Math.ceil((left.filter(d => isDue(h, d)).length * 5) / 7), 0);
    const hits = habits.reduce((n, h) => n + h.done.filter(d => d >= mon && d <= sun).length, 0);
    const won = hp > 0 && hits >= hp;
    boss = {
      name: BOSSES[Math.floor(Date.parse(mon) / (7 * DAY)) % BOSSES.length], hp, hits: Math.min(hits, hp), reward: hp * BOSS_XP, gold: hp * BOSS_GOLD,
      won, left: daysBetween(today, sun) + 1,
    };
    if (won) {
      bosses++;
      xp += boss.reward;
      earned += boss.gold;
    }
  }

  xp = Math.max(0, xp - knockouts * KO_XP);
  // shortcut: gold goes below 0 if you untick days whose gold was already spent; refuse such an untick if it ever matters.
  const gold = earned - bought.reduce((n, b) => n + PRICES[b.item], 0);
  let level = 1, into = xp;
  while (into >= xpForNext(level)) {
    into -= xpForNext(level);
    level++;
  }
  // From level 5 your most trained stat gives you a class (a tie goes to the stat listed first).
  const top = (Object.keys(stats) as Stat[]).reduce((a, b) => (stats[b] > stats[a] ? b : a));
  const titles = TITLES.filter(t => t.got({ ticks, best, quests, bosses, level })).map(t => t.name);
  const due = habits.filter(h => isDue(h, today));
  const questToday = due.length > 0 && due.every(h => h.done.includes(today));
  return {
    xp, level, into, next: xpForNext(level), rank: rankOf(level), stats, top, class: level >= CLASS_LEVEL ? CLASSES[top] : null,
    quests, questToday, restToday: habits.length > 0 && !due.length, boss, bosses, titles, hp, knockouts, danger, damage, yesterday,
    gold, earned, tokens: tokens.length - used, used, rested,
  };
}
export type Game = ReturnType<typeof play>;

// A report on days that ended while the app was closed: on the first visit of a new week, the week before; after two
// days or more away, everything since the last visit (`last`). Null when there is nothing to report.
export function recap(habits: Habit[], bought: Buy[], last: string, today: string) {
  const away = daysBetween(last, today) >= 2;
  if (!habits.length || (!away && mondayOf(today) <= mondayOf(last))) return null;
  const from = away ? last : addDays(mondayOf(today), -7), to = away ? today : mondayOf(today);
  // The game as it stood when `day` began: ticks and purchases from `end` on don't count yet.
  const at = (day: string, end = day) =>
    play(habits.map(h => ({ ...h, done: h.done.filter(d => d < end) })), day, bought.filter(b => b.day < end));
  const a = at(from), b = at(to);
  const days = Array.from({ length: daysBetween(from, to) }, (_, i) => addDays(from, i));
  return {
    away, from, days: days.length, due: days.filter(d => habits.some(h => h.created <= d && isDue(h, d))).length,
    quests: b.quests - a.quests, xp: b.xp - a.xp, gold: b.earned - a.earned, damage: b.damage - a.damage,
    knockouts: b.knockouts - a.knockouts, tokens: b.used - a.used, boss: away ? null : at(addDays(to, -1), to).boss,
  };
}
export type Recap = NonNullable<ReturnType<typeof recap>>;

// The evening reminders to plan: one at `hour` on each of the next `count` days with habits due, naming what is left.
// Today's is skipped once its quest is cleared or the hour has passed; the app plans them again after every change.
export function reminders(habits: Habit[], now: Date, hour: number, count = 14) {
  const today = todayKey(now), out: { at: Date; title: string; body: string }[] = [];
  for (let i = 0; i < count; i++) {
    const day = addDays(today, i), [y, m, d] = day.split('-').map(Number), at = new Date(y, m - 1, d, hour);
    const left = habits.filter(h => isDue(h, day) && !h.done.includes(day));
    if (left.length && at > now) {
      out.push({ at, title: `DAILY QUEST · ${left.length} LEFT`, body: `${left.map(h => h.name).join(', ')}. Clear it before midnight or lose ${left.length * MISS_HP} HP.` });
    }
  }
  return out;
}

// Reads saved habits, from the phone's storage or a pasted save file, and fills in what older versions didn't save.
// Anything else is refused (null), so a bad paste can't replace good data.
export function parseSave(text: string, today: string): Habit[] | null {
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    return null;
  }
  const list = Array.isArray(data) ? data : (data as { habits?: unknown } | null)?.habits;
  if (!Array.isArray(list)) return null;
  const habits: Habit[] = [];
  for (const item of list) {
    if (!item || typeof item !== 'object') return null;
    const { id, name, stat, created, done, days } = item as Record<string, unknown>;
    if (typeof id !== 'string' || !id || typeof name !== 'string' || !name.trim() || !Array.isArray(done) || !done.every(isDay)) return null;
    const okDays = Array.isArray(days) && days.length > 0 && days.every(d => Number.isInteger(d) && d >= 0 && d <= 6);
    if (days !== undefined && !okDays) return null;
    const ticks: string[] = [...new Set(done)].sort();
    habits.push({
      id,
      name: name.trim().slice(0, 40),
      stat: typeof stat === 'string' && Object.keys(STATS).includes(stat) ? (stat as Stat) : 'STR',
      created: isDay(created) ? created : ticks[0] ?? today,
      done: ticks,
      ...(okDays ? { days: [...new Set(days as number[])].sort((a, b) => a - b) } : {}),
    });
  }
  return new Set(habits.map(h => h.id)).size === habits.length ? habits : null;
}

// Reads the purchases from the same text (stored as `{ bought }`); save files from before the shop have none.
export function parseBought(text: string): Buy[] | null {
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    return null;
  }
  if (Array.isArray(data)) return [];
  const list = (data as { bought?: unknown } | null)?.bought ?? [];
  if (!Array.isArray(list)) return null;
  const out: Buy[] = [];
  for (const b of list) {
    const { item, day } = (b ?? {}) as Record<string, unknown>;
    if (typeof item !== 'string' || !Object.keys(PRICES).includes(item) || !isDay(day)) return null;
    out.push({ item: item as Item, day });
  }
  return out.sort((x, y) => (x.day < y.day ? -1 : x.day > y.day ? 1 : 0));
}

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
const isDay = (v: unknown): v is string =>
  typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v) && !isNaN(Date.parse(v)) && toKey(Date.parse(v)) === v;

export const toggle = (h: Habit, day: string): Habit => ({
  ...h,
  done: h.done.includes(day) ? h.done.filter(d => d !== day) : [...h.done, day].sort(),
});

// A streak only breaks on a due day left undone: days off in between don't count either way.
const missed = (from: string, to: string, days?: number[]) => {
  for (let day = addDays(from, 1); day < to; day = addDays(day, 1)) if (isDue({ days }, day)) return true;
  return false;
};
// The streak each tick was part of, oldest tick first.
const runs = (done: string[], days?: number[]) => {
  let run = 0, prev = '';
  return [...new Set(done)].sort().map(day => {
    run = prev && !missed(prev, day, days) ? run + 1 : 1;
    prev = day;
    return run;
  });
};

export function currentStreak(done: string[], today: string, days?: number[]) {
  const ticks = [...new Set(done)].sort(), last = ticks[ticks.length - 1];
  // not ticked yet today doesn't break the streak
  return last && (last === today || !missed(last, today, days)) ? runs(ticks, days)[ticks.length - 1] : 0;
}

export const bestStreak = (done: string[], days?: number[]) => runs(done, days).reduce((a, b) => Math.max(a, b), 0);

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

// What ticking today is worth (or was worth, once ticked).
export const xpToday = (h: Habit, today: string) => {
  const streak = currentStreak(h.done, today, h.days);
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

export function play(habits: Habit[], today: string) {
  let xp = 0, ticks = 0, best = 0;
  const stats = { STR: 0, AGI: 0, VIT: 0, INT: 0, WIS: 0 } satisfies Record<Stat, number>;
  for (const h of habits) {
    for (const run of runs(h.done, h.days)) {
      xp += tickXp(run);
      best = Math.max(best, run);
    }
    ticks += h.done.length;
    stats[h.stat] += h.done.length;
  }

  // A day's quest is cleared when every habit due that day (and added by then) was done. Clearing it heals you;
  // the habits left undone hurt once the day is over, so today only shows what is at stake (`danger`).
  // A day with nothing due is a rest day: no quest and no damage.
  const lines = habits.map(h => ({ from: h.done[0] && h.done[0] < h.created ? h.done[0] : h.created, done: new Set(h.done), days: h.days }));
  let quests = 0, hp = MAX_HP, knockouts = 0, danger = 0;
  let yesterday: { missed: number; ko: boolean } | null = null;
  const first = lines.reduce((min, l) => (l.from < min ? l.from : min), today);
  for (let day = first; day <= today; day = addDays(day, 1)) {
    const active = lines.filter(l => l.from <= day && isDue(l, day));
    if (!active.length) continue;
    const missed = active.filter(l => !l.done.has(day)).length;
    let ko = false;
    if (!missed) {
      quests++;
      hp = Math.min(MAX_HP, hp + HEAL_HP);
    } else if (day === today) danger = missed * MISS_HP;
    else if ((hp -= missed * MISS_HP) <= 0) {
      knockouts++;
      hp = MAX_HP;
      ko = true;
    }
    if (day === addDays(today, -1)) yesterday = { missed, ko };
  }
  xp += quests * QUEST_XP;

  // Each week's boss has 5 HP for every 7 days a habit is due that week, rounded up per habit (5 for an every-day habit;
  // in your first week only the days left count), and every tick that week hits it once, days off included.
  // Habits added later join next week's fight, so adding one never revives a boss.
  const firstDay = habits.reduce((min, h) => (h.created < min ? h.created : min), today);
  let bosses = 0, boss = { name: '', hp: 0, hits: 0, reward: 0, won: false, left: 0 };
  for (let mon = mondayOf(firstDay); mon <= today; mon = addDays(mon, 7)) {
    const start = mon < firstDay ? firstDay : mon, sun = addDays(mon, 6);
    const left = Array.from({ length: daysBetween(start, sun) + 1 }, (_, i) => addDays(start, i));
    const hp = habits.filter(h => h.created <= start).reduce((n, h) => n + Math.ceil((left.filter(d => isDue(h, d)).length * 5) / 7), 0);
    const hits = habits.reduce((n, h) => n + h.done.filter(d => d >= mon && d <= sun).length, 0);
    const won = hp > 0 && hits >= hp;
    boss = { name: BOSSES[Math.floor(Date.parse(mon) / (7 * DAY)) % BOSSES.length], hp, hits: Math.min(hits, hp), reward: hp * BOSS_XP, won, left: daysBetween(today, sun) + 1 };
    if (won) {
      bosses++;
      xp += boss.reward;
    }
  }

  xp = Math.max(0, xp - knockouts * KO_XP);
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
    quests, questToday, restToday: habits.length > 0 && !due.length, boss, bosses, titles, hp, knockouts, danger, yesterday,
  };
}
export type Game = ReturnType<typeof play>;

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

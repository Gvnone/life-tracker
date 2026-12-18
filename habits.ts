// Days are "YYYY-MM-DD" keys in the phone's own date; day maths runs in UTC so summer time can't skip or repeat a day.
export const STATS = { STR: 'Strength', AGI: 'Agility', VIT: 'Vitality', INT: 'Intelligence', WIS: 'Wisdom' } as const;
export type Stat = keyof typeof STATS;
export type Habit = { id: string; name: string; stat: Stat; created: string; done: string[] };

const DAY = 86_400_000;
const toKey = (ms: number) => new Date(ms).toISOString().slice(0, 10);

export const todayKey = (now = new Date()) => toKey(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()));
export const addDays = (day: string, n: number) => toKey(Date.parse(day) + n * DAY);

export const toggle = (h: Habit, day: string): Habit => ({
  ...h,
  done: h.done.includes(day) ? h.done.filter(d => d !== day) : [...h.done, day].sort(),
});

export function currentStreak(done: string[], today: string) {
  const set = new Set(done);
  let day = set.has(today) ? today : addDays(today, -1); // not ticked yet today doesn't break the streak
  let n = 0;
  while (set.has(day)) {
    n++;
    day = addDays(day, -1);
  }
  return n;
}

export function bestStreak(done: string[]) {
  let best = 0, run = 0, prev = '';
  for (const day of [...new Set(done)].sort()) {
    run = prev && addDays(prev, 1) === day ? run + 1 : 1;
    best = Math.max(best, run);
    prev = day;
  }
  return best;
}

// `count` columns of Monday-to-Sunday days, oldest first, the last one being this week.
export function weeks(today: string, count: number) {
  const weekday = (new Date(Date.parse(today)).getUTCDay() + 6) % 7; // Monday = 0
  const monday = addDays(today, -weekday - 7 * (count - 1));
  return Array.from({ length: count }, (_, w) => Array.from({ length: 7 }, (_, d) => addDays(monday, w * 7 + d)));
}

// The game. Everything is worked out from the ticked days, so unticking a day takes its XP back.
export const QUEST_XP = 25;
export const RANKS = ['E', 'D', 'C', 'B', 'A', 'S'] as const;
const tickXp = (run: number) => 10 + Math.min(run - 1, 10); // +1 for every day the streak has run, up to +10
export const xpForNext = (level: number) => 40 + 20 * level;
export const rankOf = (level: number) => RANKS[Math.min(Math.floor(level / 10), RANKS.length - 1)]; // a new rank every 10 levels

// What ticking today is worth (or was worth, once ticked).
export const xpToday = (h: Habit, today: string) => {
  const streak = currentStreak(h.done, today);
  return tickXp(h.done.includes(today) ? streak : streak + 1);
};

type Progress = { ticks: number; best: number; quests: number; level: number };
export const TITLES: { name: string; how: string; got: (p: Progress) => boolean }[] = [
  { name: 'First Step', how: 'Finish a habit once', got: p => p.ticks >= 1 },
  { name: 'Week Warrior', how: 'Reach a 7-day streak', got: p => p.best >= 7 },
  { name: 'Quest Clearer', how: 'Clear 7 daily quests', got: p => p.quests >= 7 },
  { name: 'Iron Will', how: 'Reach a 30-day streak', got: p => p.best >= 30 },
  { name: 'Centurion', how: 'Finish habits 100 times', got: p => p.ticks >= 100 },
  { name: 'Legend', how: 'Reach rank S (level 50)', got: p => p.level >= 50 },
];

export function play(habits: Habit[], today: string) {
  let xp = 0, ticks = 0, best = 0;
  const stats = { STR: 0, AGI: 0, VIT: 0, INT: 0, WIS: 0 } satisfies Record<Stat, number>;
  for (const h of habits) {
    let run = 0, prev = '';
    for (const day of h.done) {
      run = prev && addDays(prev, 1) === day ? run + 1 : 1;
      xp += tickXp(run);
      best = Math.max(best, run);
      prev = day;
    }
    ticks += h.done.length;
    stats[h.stat] += h.done.length;
  }

  // A day's quest is cleared when every habit that existed that day was done.
  const lines = habits.map(h => ({ from: h.done[0] && h.done[0] < h.created ? h.done[0] : h.created, done: new Set(h.done) }));
  let quests = 0;
  const first = lines.reduce((min, l) => (l.from < min ? l.from : min), today);
  for (let day = first; day <= today; day = addDays(day, 1)) {
    const active = lines.filter(l => l.from <= day);
    if (active.length && active.every(l => l.done.has(day))) quests++;
  }
  xp += quests * QUEST_XP;

  let level = 1, into = xp;
  while (into >= xpForNext(level)) {
    into -= xpForNext(level);
    level++;
  }
  const titles = TITLES.filter(t => t.got({ ticks, best, quests, level })).map(t => t.name);
  const questToday = habits.length > 0 && habits.every(h => h.done.includes(today));
  return { xp, level, into, next: xpForNext(level), rank: rankOf(level), stats, quests, questToday, titles };
}
export type Game = ReturnType<typeof play>;

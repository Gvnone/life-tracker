// Days are "YYYY-MM-DD" keys in the phone's own date; day maths runs in UTC so summer time can't skip or repeat a day.
export type Habit = { id: string; name: string; done: string[] };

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

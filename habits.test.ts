// Run with `npm test` (Node runs TypeScript directly).
import { addDays, bestStreak, currentStreak, play, rankOf, todayKey, toggle, weeks, xpToday, type Habit } from './habits.ts';

const eq = (got: unknown, want: unknown) => {
  if (JSON.stringify(got) !== JSON.stringify(want)) throw new Error(`got ${JSON.stringify(got)}, want ${JSON.stringify(want)}`);
};
const habit = (done: string[], created = done[0] ?? '2026-12-18', stat: Habit['stat'] = 'STR'): Habit => ({ id: created, name: 'x', stat, created, done });
const run = (from: string, days: number) => Array.from({ length: days }, (_, i) => addDays(from, i));

eq(addDays('2026-03-28', 2), '2026-03-30'); // across the switch to summer time
eq(addDays('2026-12-31', 1), '2027-01-01');
eq(todayKey(new Date(2026, 11, 18, 23, 59)), '2026-12-18');

const done = ['2026-12-15', '2026-12-16', '2026-12-17'];
eq(currentStreak(done, '2026-12-18'), 3); // today not ticked yet
eq(currentStreak([...done, '2026-12-18'], '2026-12-18'), 4);
eq(currentStreak(done, '2026-12-19'), 0); // missed a whole day
eq(bestStreak(['2026-12-01', ...done, '2026-12-02']), 3);
eq(bestStreak([]), 0);

const h = toggle(toggle(habit([]), '2026-12-18'), '2026-12-17');
eq(h.done, ['2026-12-17', '2026-12-18']);
eq(toggle(h, '2026-12-18').done, ['2026-12-17']);

const w = weeks('2026-12-18', 12); // a Friday
eq(w.length, 12);
eq([w[11][0], w[11][6], w[0][0]], ['2026-12-14', '2026-12-20', '2026-09-28']);

// The game
eq(play([], '2026-12-18'), { xp: 0, level: 1, into: 0, next: 60, rank: 'E', stats: { STR: 0, AGI: 0, VIT: 0, INT: 0, WIS: 0 }, quests: 0, questToday: false, titles: [] });
const three = play([habit(done)], '2026-12-17'); // ticks 10 + 11 + 12, three quests 3 x 25
eq([three.xp, three.level, three.into, three.next, three.quests, three.questToday], [108, 2, 48, 80, 3, true]);
eq(three.titles, ['First Step']);
eq(xpToday(habit(done), '2026-12-18'), 13); // day 4 of the streak, before ticking
eq(xpToday(habit([...done, '2026-12-18']), '2026-12-18'), 13); // and after
eq(play([habit(run('2026-11-01', 30))], '2026-11-30').titles, ['First Step', 'Week Warrior', 'Quest Clearer', 'Iron Will']);

// A habit only counts for the quest from the day it was added, so adding one never takes past XP away.
const a = habit(['2026-12-15', '2026-12-16'], '2026-12-15');
const b = habit(['2026-12-16'], '2026-12-16', 'INT');
eq(play([a, b], '2026-12-17').quests, 2);
eq(play([a, habit([], '2026-12-17')], '2026-12-17').xp, play([a], '2026-12-17').xp);
eq(play([a, b], '2026-12-17').stats, { STR: 2, AGI: 0, VIT: 0, INT: 1, WIS: 0 });

eq([rankOf(1), rankOf(9), rankOf(10), rankOf(49), rankOf(50), rankOf(80)], ['E', 'E', 'D', 'A', 'S', 'S']);
// 29 straight days: 10 XP short of level 10; ticking day 30 makes rank D.
eq([play([habit(run('2026-11-19', 29))], '2026-12-18')].map(g => [g.xp, g.level, g.rank]), [[1250, 9, 'E']]);
eq([play([habit(run('2026-11-19', 30))], '2026-12-18')].map(g => [g.xp, g.level, g.rank]), [[1295, 10, 'D']]);

console.log('habits: all checks pass');

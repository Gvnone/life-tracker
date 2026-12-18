// Run with `npm test` (Node runs TypeScript directly).
import { addDays, bestStreak, currentStreak, todayKey, toggle, weeks } from './habits.ts';

const eq = (got: unknown, want: unknown) => {
  if (JSON.stringify(got) !== JSON.stringify(want)) throw new Error(`got ${JSON.stringify(got)}, want ${JSON.stringify(want)}`);
};

eq(addDays('2026-03-28', 2), '2026-03-30'); // across the switch to summer time
eq(addDays('2026-12-31', 1), '2027-01-01');
eq(todayKey(new Date(2026, 11, 18, 23, 59)), '2026-12-18');

const done = ['2026-12-15', '2026-12-16', '2026-12-17'];
eq(currentStreak(done, '2026-12-18'), 3); // today not ticked yet
eq(currentStreak([...done, '2026-12-18'], '2026-12-18'), 4);
eq(currentStreak(done, '2026-12-19'), 0); // missed a whole day
eq(bestStreak(['2026-12-01', ...done, '2026-12-02']), 3);
eq(bestStreak([]), 0);

const h = toggle(toggle({ id: 'a', name: 'Gym', done: [] }, '2026-12-18'), '2026-12-17');
eq(h.done, ['2026-12-17', '2026-12-18']);
eq(toggle(h, '2026-12-18').done, ['2026-12-17']);

const w = weeks('2026-12-18', 12); // a Friday
eq(w.length, 12);
eq([w[11][0], w[11][6], w[0][0]], ['2026-12-14', '2026-12-20', '2026-09-28']);

console.log('habits: all checks pass');

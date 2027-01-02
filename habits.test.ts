// Run with `npm test` (Node runs TypeScript directly).
import { FOES, foe, friend, FRIENDS, hero, YOU } from './figures.ts';
import {
  addDays, BADGES, BOSSES, breakDays, breakFrom, canBreak, CLASSES, countOn, create, edit, endBreak, EVERY_DAY, history, isDue, isPaused, mondayOf, needsBackup, parseBought, parseSave, parseTimer, pause, PETS, play, rankOf, rate, recap, reminders,
  exercises, finish, liftText, resume, setCount, setDays, setLifts, settle, slip, span, statLevel, STAT_KEYS, stepOf, takeBreak, ticksFor, ticksInWeek, timeLeft, timeUp, todayKey, toggle, weekOf, type Buy, type Habit,
} from './habits.ts';
import { camp, flower, ground, meadow, phaseAt, PHASES, sky, tree } from './land.ts';
import { guess, ICONS, minutesIn, PRESETS } from './presets.ts';

const eq = (got: unknown, want: unknown) => {
  if (JSON.stringify(got) !== JSON.stringify(want)) throw new Error(`got ${JSON.stringify(got)}, want ${JSON.stringify(want)}`);
};
let made = 0;
const habit = (done: string[], created = done[0] ?? '2026-12-18', stat: Habit['stat'] = 'STR', days?: number[]): Habit =>
  ({ id: `h${made++}`, name: 'x', stat, created, done, ...(days && { days }) });
const one = (h: Habit, today: string, bought?: Buy[]) => play([h], today, bought).of[h.id];

eq(addDays('2026-03-28', 2), '2026-03-30'); // across the switch to summer time
eq(addDays('2026-12-31', 1), '2027-01-01');
eq(todayKey(new Date(2026, 11, 18, 23, 59)), '2026-12-18');
eq([mondayOf('2026-12-20'), mondayOf('2026-12-21')], ['2026-12-14', '2026-12-21']);

// Streaks
const done = ['2026-12-15', '2026-12-16', '2026-12-17'];
eq(one(habit(done), '2026-12-18'), { streak: 3, best: 3, worth: 13, blow: 10 }); // not ticked yet today: day 4 is worth 10 + 3
eq(one(habit([...done, '2026-12-18']), '2026-12-18'), { streak: 4, best: 4, worth: 13, blow: 10 }); // and once ticked
eq(one(habit(done), '2026-12-19').streak, 0); // missed a whole day
eq(one(habit(['2026-12-01', '2026-12-02', ...done]), '2026-12-18').best, 3);

const h = toggle(toggle(habit([]), '2026-12-18'), '2026-12-17');
eq([h.done, toggle(h, '2026-12-18').done], [['2026-12-17', '2026-12-18'], ['2026-12-17']]);

// Counted habits: done once the count reaches the goal; the count stays when it isn't.
const water: Habit = { ...habit([], '2026-12-18', 'VIT'), goal: 8, unit: 'glasses' };
const half = setCount(water, '2026-12-18', 3), full = setCount(half, '2026-12-18', 8);
eq([half.done, countOn(half, '2026-12-18'), full.done, countOn(full, '2026-12-18')], [[], 3, ['2026-12-18'], 8]);
eq([setCount(full, '2026-12-18', 7).done, toggle(half, '2026-12-18').counts, toggle(full, '2026-12-18').counts], [[], { '2026-12-18': 8 }, {}]);
eq([countOn(h, '2026-12-18'), countOn(h, '2026-12-01')], [1, 0]);
eq([8, 12, 15, 20, 30, 50, 2000, 10000].map(stepOf), [1, 1, 5, 5, 10, 10, 500, 2000]);

// The game
const none = play([], '2026-12-18');
eq([none.xp, none.level, none.into, none.next, none.rank, none.class, none.quests, none.questToday, none.boss.max, none.bosses, none.titles], [0, 1, 0, 60, 'E', null, 0, false, 0, 0, []]);
const three = play([habit(done)], '2026-12-17'); // ticks 10 + 11 + 12, three quests 3 x 25
eq([three.xp, three.level, three.into, three.next, three.quests, three.questToday, three.titles], [108, 2, 48, 80, 3, true, ['First Step']]);
eq([rankOf(1), rankOf(9), rankOf(10), rankOf(49), rankOf(50), rankOf(80)], ['E', 'E', 'D', 'A', 'S', 'S']);

// A habit only counts for the quest from the day it was added, so adding one never takes past XP away.
const a = habit(['2026-12-15', '2026-12-16'], '2026-12-15'), b = habit(['2026-12-16'], '2026-12-16', 'INT');
eq(play([a, b], '2026-12-17').quests, 2);
eq(play([a, habit([], '2026-12-17')], '2026-12-17').xp, play([a], '2026-12-17').xp);
eq(play([a, b], '2026-12-17').stats, { STR: 2, AGI: 0, VIT: 0, INT: 1, WIS: 0 });
// Filling in days from before it was added earns their XP, and the gaps between them cost nothing.
eq([play([habit(['2026-12-10', '2026-12-14'], '2026-12-18')], '2026-12-18')].map(g => [g.hp, g.damage, g.quests]), [[100, 0, 2]]);

// Stats: level 1 takes 5 ticks, level 2 another 10, level 3 another 15; every level is a bonus from the next day on.
eq([0, 4, 5, 14, 15, 29, 30].map(statLevel), [0, 0, 1, 1, 2, 2, 3]);
eq([1, 2, 3].map(ticksFor), [5, 15, 30]);
const mon = '2026-12-14';
const train = (stat: Habit['stat'], days: number, today: string) => play([habit(span(addDays(today, 1 - days), days), undefined, stat)], today);
eq([train('INT', 5, '2026-12-18')].map(g => [g.bonus.INT, g.tomorrow.INT]), [[0, 2]]); // the 5th tick is today
eq(one(habit(span('2026-12-10', 14), undefined, 'INT'), '2026-12-23').worth, Math.round(20 * 1.04)); // 13 ticks: INT level 1, doubled for a Mage
eq(train('VIT', 5, '2026-12-18').max, 100); // the 5th tick today: more HP from tomorrow
eq(play([habit(span(mon, 5), mon, 'VIT')], '2026-12-19').max, 105);
const dodger = habit(span('2026-12-14', 5), mon, 'AGI'); // AGI level 1: the week's first 2 HP of damage are dodged
eq([play([dodger], '2026-12-20'), play([dodger], '2026-12-21')].map(g => [g.hp, g.damage]), [[92, 8], [82, 18]]);
eq([play([habit(span(mon, 5), mon, 'WIS')], '2026-12-19')].map(g => [g.bonus.WIS, g.reward]), [[5, { xp: 25, gold: 11, hp: 20, week: 21 }]]);

// From level 5 the top stat gives a class, and its bonus counts double.
eq(three.class, null);
const mage = play([habit(span('2026-12-07', 10), '2026-12-07', 'INT')], '2026-12-16');
eq([mage.xp, mage.level, mage.top, mage.class, mage.bonus.INT], [145 + 3 + 10 * 25 + 2 * 50 + 50, 6, 'INT', 'Mage', 4]); // a Mage from day 8 (+1 XP a tick), two bosses, a perfect week

// The weekly boss: 50 HP for a habit due all week, 10 a hit, twice that on its weak spot. This week's hates INT.
const four = play([habit(span(mon, 4), mon)], '2026-12-17');
eq([four.boss.name, four.boss.weak, four.boss.max, four.boss.hp, four.boss.won, four.boss.left, four.xp], ['Rust Knight', 'INT', 50, 10, false, 4, 46 + 100]);
const beaten = [habit(span(mon, 5), mon)], five = play(beaten, '2026-12-18');
eq([five.boss.won, five.bosses, five.beaten, five.xp], [true, 1, { 'Rust Knight': 1 }, 60 + 5 * 25 + 50]);
eq([play([habit(span(mon, 3), mon, 'INT')], '2026-12-16')].map(g => [g.boss.hp, g.boss.won]), [[0, true]]); // 3 x 20
// The habits it met on Monday set its HP: one added mid-week can't revive it, but its ticks still hit.
eq(play([...beaten, habit([], '2026-12-18')], '2026-12-18').boss, five.boss);
eq(play([habit(span(mon, 3), mon), habit(['2026-12-17', '2026-12-18'], '2026-12-17')], '2026-12-18').boss.won, true);
eq(play([habit([], '2026-12-18')], '2026-12-18').boss.max, 30); // the first week only counts the days left
eq(play([habit([], mon, 'STR', [0, 1, 2, 3, 4])], mon).boss.max, 40); // weekdays only: 5 due days
eq(play([habit([], '2026-12-18', 'STR', [0, 1, 2, 3, 4])], '2026-12-18').boss.max, 10); // from a Friday: 1 due day left
eq(new Set(BOSSES.map((_, i) => play([], addDays(mon, 7 * i)).boss.name)).size, BOSSES.length); // a new one every week
eq(STAT_KEYS.map(s => BOSSES.filter(x => x.weak === s).length), [2, 2, 2, 2, 2]);

// A perfect week: every quest from Monday to Sunday, +50 XP and +20 gold when Sunday's is cleared.
const sunday = [play([habit(span(mon, 6), mon)], '2026-12-20'), play([habit(span(mon, 7), mon)], '2026-12-20')];
eq(sunday.map(g => g.perfect), [0, 1]);
eq([sunday[1].xp - sunday[0].xp, sunday[1].earned - sunday[0].earned], [16 + 25 + 50, 10 + 20]);
eq(play([habit(span('2026-12-15', 6), '2026-12-15')], '2026-12-20').perfect, 0); // started on a Tuesday
eq(play([habit([mon, '2026-12-15'], mon, 'STR', [0, 1])], '2026-12-20').perfect, 0); // only two days had a quest
eq(play([habit([mon, '2026-12-16', '2026-12-18'], mon, 'STR', [0, 2, 4])], '2026-12-20').perfect, 1);

// HP: an undone habit costs 10 HP when its day ends, a cleared daily quest heals 20.
eq([none.hp, none.max, none.knockouts, none.danger, none.yesterday], [100, 100, 0, 0, null]);
eq([three.hp, three.danger, three.yesterday], [100, 0, { missed: 0, hurt: 0, ko: false, rested: false }]);
eq(play([habit([], '2026-12-18')], '2026-12-18').danger, 10); // today only shows what is at stake
const hurt = play([habit(['2026-12-14', '2026-12-15'], mon)], '2026-12-18'); // missed the 16th and 17th
eq([hurt.hp, hurt.danger, hurt.yesterday], [80, 10, { missed: 1, hurt: 10, ko: false, rested: false }]);
const pair = [habit(['2026-12-16'], mon), habit(['2026-12-16'], mon)];
eq(play(pair, '2026-12-17').hp, 100 - 20 - 20 + 20); // two bad days, then a cleared one
// At 0 HP you are knocked out: -100 XP and full HP again. Ten days done, then ten missed:
const ten = [habit(span('2026-11-01', 10), '2026-11-01')];
const low = play(ten, '2026-11-20'), out = play(ten, '2026-11-21');
eq([low.hp, low.knockouts, out.hp, out.knockouts, out.yesterday], [10, 0, 100, 1, { missed: 1, hurt: 10, ko: true, rested: false }]);
eq([low.xp - out.xp, out.fined], [100, 100]);
eq([play([habit(['2026-11-01'], '2026-11-01')], '2026-11-12')].map(g => [g.knockouts, g.fined, g.xp]), [[1, 45, 0]]); // never more than you have (10 + 25, and 10 for a Sunday's one-day boss)

// Days off: a habit due on Monday, Wednesday and Friday, ticked on all three.
const MWF = [0, 2, 4], mwf = habit(['2026-12-14', '2026-12-16', '2026-12-18'], mon, 'STR', MWF);
eq([isDue(mwf, '2026-12-14'), isDue(mwf, '2026-12-15'), isDue(habit([]), '2026-12-15')], [true, false, true]);
eq(['2026-12-19', '2026-12-21', '2026-12-22'].map(d => one(mwf, d).streak), [3, 3, 0]); // it only breaks after Monday was missed
// On the Sunday: ticks 10 + 11 + 12, three quests, the boss (30 HP: 5 for every 7 due days, rounded up), a perfect week.
const off = play([mwf], '2026-12-20');
eq([off.xp, off.quests, off.hp, off.danger, off.boss.max, off.boss.won, off.restToday, off.questToday, off.yesterday], [33 + 75 + 30 + 50, 3, 100, 0, 30, true, true, false, null]);
eq(play([toggle(mwf, '2026-12-19')], '2026-12-20').xp - off.xp, 13); // a tick on a day off still earns XP and extends the streak

// Changing the days only counts from today on: last week keeps its quests, damage and streak.
const every = habit(span(mon, 6), mon), fewer = setDays(every, MWF, '2026-12-22');
eq([play([every], '2026-12-22').xp, play([every], '2026-12-22').hp], [play([fewer], '2026-12-22').xp, play([fewer], '2026-12-22').hp]);
eq([isDue(fewer, '2026-12-15'), isDue(fewer, '2026-12-22'), isDue(fewer, '2026-12-23')], [true, false, true]);
eq([fewer.was, setDays(fewer, [0], '2026-12-22').was?.length, setDays(every, [0, 1, 2, 3, 4, 5, 6], '2026-12-22') === every], [[{ to: '2026-12-22' }], 1, true]);

// Three times a week, on any days: it is only due once every day left is needed, and a tick counts until there are three.
const any = (done: string[], created = mon, times = 3): Habit => ({ ...habit(done, created), times });
const dueIn = (h: Habit) => span(mon, 7).filter(d => isDue(h, d)).map(d => Number(d.slice(8)));
eq([dueIn(any([])), dueIn(any([mon])), dueIn(any(span(mon, 2))), dueIn(any(span(mon, 5))), dueIn(any(['2026-12-19']))], [[18, 19, 20], [14, 19, 20], [14, 15, 20], [14, 15, 16], [18, 19, 20]]);
for (let times = 1; times <= 6; times++) for (let bits = 0; bits < 128; bits++) { // however you spread them, a week asks for exactly that many
  eq(dueIn(any(span(mon, 7).filter((_, i) => bits & (1 << i)), mon, times)).length, times);
}
const trio = play([any(['2026-12-15', '2026-12-16', '2026-12-19'])], '2026-12-20'); // like the same three days on a fixed plan
eq([trio.hp, trio.quests, trio.perfect, trio.boss.max, trio.boss.won, trio.restToday, trio.of[Object.keys(trio.of)[0]].streak], [100, 3, 1, 30, true, true, 3]);
eq([play([any([])], '2026-12-17'), play([any([])], '2026-12-18'), play([any([])], '2026-12-21')].map(g => [g.hp, g.danger, g.left]), [[100, 0, 0], [100, 10, 1], [70, 0, 0]]);
eq(play([any([])], '2026-12-20', [{ item: 'token', day: mon }]).damage, 10); // a rest token covers Friday
// A week you join late, or pause in, asks for less, and what you do later never changes a day that is over.
eq([dueIn(any([], '2026-12-18')), dueIn(any([], '2026-12-20')), play([any([], '2026-12-18')], '2026-12-18').boss.max], [[20], [], 10]);
eq([dueIn(pause(any([mon]), '2026-12-16')), dueIn(resume(pause(any([mon]), '2026-12-15'), '2026-12-19'))], [[14], [14]]);
// From every day to three times a week on Wednesday: Monday and Tuesday keep counting, one more to go.
const eased = setDays(habit(span(mon, 2), mon), [0, 1, 2, 3, 4, 5, 6], '2026-12-16', 3);
eq([eased.was, eased.times, dueIn(eased), setDays(eased, [0], '2026-12-16').times], [[{ to: '2026-12-16' }], 3, [14, 15, 20], undefined]);

// Workouts: a best is more weight than on any day before, or more reps at that weight, and it doubles that day's blow.
const kg = (n: number, ...reps: number[]) => reps.map(r => ({ kg: n, reps: r }));
let lifter: Habit = { ...habit(['2026-12-14', '2026-12-16', '2026-12-18'], mon), workout: true };
lifter = setLifts(setLifts(lifter, mon, 'Squat', kg(40, 8, 8)), mon, 'Pull-up', kg(0, 6)); // a first time is no best
lifter = setLifts(lifter, '2026-12-16', 'squat', [...kg(40, 8), ...kg(35, 12)]); // as good as before: no best
lifter = setLifts(setLifts(lifter, '2026-12-18', 'Squat', [...kg(40, 9), ...kg(42.5, 3)]), '2026-12-18', 'Pull-up', kg(0, 7)); // two bests, one double blow
lifter = setLifts(lifter, '2026-12-19', 'Squat', kg(100, 1)); // not ticked, so it doesn't count yet
eq(exercises(lifter).map(e => [e.name, e.best, e.days.map(d => d.record)]), [['Squat', { kg: 42.5, reps: 3 }, [false, false, true]], ['Pull-up', { kg: 0, reps: 7 }, [false, true]]]);
eq(exercises(lifter, '2026-12-18').map(e => liftText(e.days[e.days.length - 1].sets)), ['40 kg × 8, 35 kg × 12', '6 reps']);
eq([liftText(kg(40, 8, 8, 6)), liftText(kg(0, 12, 10)), liftText([...kg(0, 10), ...kg(5, 8, 8)])], ['40 kg × 8, 8, 6', '12, 10 reps', '10, 5 kg × 8, 8']);
const plainLifter = { ...lifter, log: undefined };
eq([lifter, plainLifter, toggle(lifter, '2026-12-19')].map(x => play([x], '2026-12-19').boss.hp), [10, 20, 0]); // 50 HP: three blows and a double one
eq([play([lifter], '2026-12-19').xp, one(lifter, '2026-12-19').blow], [play([plainLifter], '2026-12-19').xp, 10]); // a best brings no XP of its own
eq([setLifts(lifter, '2026-12-19', 'SQUAT', []).log?.['2026-12-19'], Object.keys(lifter.log!).length], [undefined, 4]);

// A paused habit asks for nothing and costs nothing; its streak goes on when you resume it.
const streak = habit(span(mon, 4), mon), resting = pause(streak, '2026-12-18');
eq([play([resting], '2026-12-30')].map(g => [g.hp, g.restToday, g.left, g.of[streak.id].streak]), [[100, true, 0, 4]]);
eq(play([resting], '2026-12-30').xp, play([streak], '2026-12-17').xp + 50); // all four quests that week had were cleared: perfect
const again = resume(resting, '2026-12-30');
eq([isDue(again, '2026-12-29'), isDue(again, '2026-12-30'), one(toggle(again, '2026-12-30'), '2026-12-30').streak], [false, true, 5]);
eq(resume(pause(streak, '2026-12-18'), '2026-12-18').paused, []); // paused and resumed the same day

// A finished one does the same, but for good: it keeps all it earned, and you can start it again.
const over = finish(streak, '2026-12-18');
eq([over.finished, over.paused, finish(resting, '2026-12-20').paused], [true, resting.paused, resting.paused]);
eq(play([over], '2026-12-30'), play([resting], '2026-12-30'));
eq(resume(over, '2026-12-30'), again);

// A break from everything: ill from Friday, and noticed only on the next Wednesday. Nothing is lost, as if those days weren't there.
const [ill, wed23] = ['2026-12-18', '2026-12-23'], team = [habit(span(mon, 4), mon), habit(span(mon, 4), mon, 'INT')];
const well = play(team, '2026-12-17'), sick = play(team, wed23), since18 = takeBreak(team, breakDays(team, '2026-12-17')[0], wed23), cured = play(since18, wed23);
eq([sick.damage, sick.knockouts, sick.of[team[0].id].streak], [100, 1, 0]);
eq([cured.damage, cured.xp, cured.of[team[0].id].streak, cured.left, breakFrom(since18)], [0, well.xp + 50, 4, 2, undefined]); // + 50: a perfect week, as with a pause
eq([cured.boss.max, play(takeBreak(team, ill, '2026-12-21'), wed23).boss.max, play(team.map(x => resume(pause(x, ill), wed23)), wed23).boss.max], [80, 100, 0]); // the boss waits for you
// It starts on a day that isn't cleared yet, at most six days back; earlier breaks and the time before your first habit are no choice.
eq([breakDays(team, '2026-12-17'), breakDays(team, '2026-12-19'), breakDays(team, '2026-12-28').length, breakDays(team, wed23, true)], [[ill], ['2026-12-19', ill], 7, [wed23, '2026-12-22']]);
eq([breakDays(since18, wed23), breakDays([habit([], '2026-12-22')], wed23), breakDays([habit([mon], mon), habit([], mon)], mon)], [[wed23], [wed23, '2026-12-22'], [mon]]);
// While it lasts nothing is due and nobody rings. Habits to stop go on, one paused by hand stays paused afterwards, a new or finished one is left alone.
const away = takeBreak([...team, pause({ ...streak, id: 'p' }, '2026-12-17'), { ...over, id: 'o' }, { ...habit([], mon), id: 'q', stop: mon }], ill);
eq([breakFrom(away), away.map(x => isPaused(x, wed23)), away.map(canBreak)], [ill, [true, true, true, true, false], Array(5).fill(false)]);
eq([play(away, wed23).restToday, play(away, wed23).damage, reminders(away, new Date(2026, 11, 23, 10), 20)], [true, 0, []]);
const home = endBreak([...away, { ...habit([], wed23), id: 'n' }], wed23);
eq([breakFrom(home), home.map(x => isPaused(x, wed23))], [undefined, [false, false, true, true, false, false]]);
eq([endBreak(takeBreak(team, ill), ill), endBreak(takeBreak(team, ill), '2026-12-17')].map(t => t.map(x => x.paused)), [[[], []], [[], []]]); // called off
eq(breakFrom([finish(away[0], wed23)]), undefined);

// A habit to stop: every day without a slip counts once it is over, so it never asks for anything today or later.
const quit = create({ name: 'No sugar', stat: 'VIT', days: EVERY_DAY, stop: true }, 'q', mon), at17 = settle(quit, '2026-12-17');
eq([quit.stop, settle(quit, mon).done, at17.done, settle(h, '2026-12-30') === h], [mon, [], span(mon, 3), true]);
eq([play([settle(quit, mon)], mon), play([at17], '2026-12-17')].map(g => [g.restToday, g.left, g.danger, g.quests, g.of.q.streak, g.boss.max, g.boss.hp]), [[true, 0, 0, 0, 0, 50, 50], [true, 0, 0, 3, 3, 50, 20]]);
eq([reminders([at17], new Date(2026, 11, 17, 10), 20), reminders([at17, habit([], mon)], new Date(2026, 11, 17, 10), 20, 1).map(r => r.body)], [[], ['x. Each one left undone costs 10 HP.']]);
// Its XP is that of a habit ticked on the same days, whether the app was open every night or not.
eq(play([at17], '2026-12-17').xp, play([{ ...habit(span(mon, 3), mon, 'VIT') }], '2026-12-17').xp);
eq(settle(span(mon, 9).reduce(settle, quit), '2026-12-23'), settle(quit, '2026-12-23'));
// A slip starts the count again and takes that day's tick, but costs no HP, no rest token and not the quest of the others.
const fell = (today: string, ...days: string[]) => settle(days.reduce(slip, quit), today), wed16 = '2026-12-16';
eq([fell('2026-12-19', wed16).done, one(fell(wed16, wed16), wed16).streak, one(fell('2026-12-19', wed16), '2026-12-19')], [[mon, '2026-12-15', '2026-12-17', '2026-12-18'], 0, { streak: 2, best: 2, worth: 12, blow: 10 }]);
eq(fell('2026-12-19', wed16, wed16), { ...settle(quit, '2026-12-19'), slips: [] }); // taken back
const both = play([fell('2026-12-18', wed16), habit(span(mon, 4), mon)], '2026-12-18', [{ item: 'token', day: mon }]);
eq([both.hp, both.damage, both.tokens, both.quests, both.of.q.streak], [100, 0, 1, 4, 1]);
eq([history([fell('2026-12-18', wed16)], mon, 5), rate(history([fell('2026-12-18', wed16)], mon, 4))], [[1, 1, 0, 1, 0].map((done, i) => ({ day: addDays(mon, i), due: i < 4 ? 1 : 0, done })), 75]);
// Days in a break don't count, and the streak goes on after it.
const back = settle(resume(pause(quit, wed16), '2026-12-19'), '2026-12-21');
eq([back.done, one(back, '2026-12-21').streak], [[mon, '2026-12-15', '2026-12-19', '2026-12-20'], 4]);
// Turning a plain habit into one to stop, and back, changes nothing about the days that are over.
const plain = habit([mon, '2026-12-16'], mon), draftOf = (stop?: boolean) => ({ name: 'x', stat: 'STR' as const, days: EVERY_DAY, stop });
const turned = edit(plain, draftOf(true), wed16), undone = edit(slip(turned, '2026-12-18'), draftOf(), '2026-12-20');
eq([turned.stop, settle(turned, wed16).done, settle(turned, '2026-12-18').done], [wed16, plain.done, [...plain.done, '2026-12-17']]); // today's tick stays
eq(play([settle(turned, wed16)], wed16).xp, play([plain], wed16).xp);
eq([undone.stop, undone.done, isDue(undone, '2026-12-20'), play([undone], '2026-12-20').damage], [undefined, [mon, '2026-12-16', '2026-12-17', '2026-12-19'], true, 10]); // only the 15th was missed
eq([toggle(undone, '2026-12-18').slips, settle(edit(toggle(undone, '2026-12-18'), draftOf(true), '2026-12-20'), '2026-12-20').done], [[], [mon, ...span('2026-12-16', 4)]]);

// Gold: 10 a cleared daily quest and a fifth of the boss's HP when it falls, minus what you bought.
eq([none.gold, three.gold, five.gold], [0, 30, 50 + 10]);
eq(play(beaten, '2026-12-18', [{ item: 'potion', day: '2026-12-18' }]).gold, 60 - 30);
// A potion heals 50 the day it is bought. Ten days done, nine missed (10 HP left), then a potion:
eq([play(ten, '2026-11-20', [{ item: 'potion', day: '2026-11-20' }])].map(g => [g.hp, g.knockouts]), [[60, 0]]);
const healed = play(ten, '2026-11-21', [{ item: 'potion', day: '2026-11-20' }]);
eq([healed.hp, healed.knockouts, healed.xp - out.xp], [50, 0, 100]); // the tenth miss no longer knocks you out
// A scroll doubles the XP of that day's ticks; a bomb takes 50 HP off this week's boss.
const scroll = play([habit(done)], '2026-12-17', [{ item: 'scroll', day: '2026-12-17' }]);
eq([scroll.xp - three.xp, scroll.scroll, three.scroll], [12, true, false]);
eq([play([habit([], mon), habit([], mon)], mon, [{ item: 'bomb', day: mon }])].map(g => [g.boss.max, g.boss.hp]), [[100, 50]]);

// A rest token waits for a day that ends with habits undone and covers it: no damage, the streak goes on.
const gap = habit(['2026-12-14', '2026-12-15'], mon), early: Buy[] = [{ item: 'token', day: '2026-12-15' }];
const hit = play([gap], '2026-12-17'), rest = play([gap], '2026-12-17', early); // the 16th was missed
eq([hit.hp, hit.damage, hit.used, hit.tokens, hit.yesterday], [90, 10, 0, 0, { missed: 1, hurt: 10, ko: false, rested: false }]);
eq([rest.hp, rest.damage, rest.used, rest.tokens, [...rest.rested], rest.yesterday], [100, 0, 1, 0, ['2026-12-16'], { missed: 1, hurt: 0, ko: false, rested: true }]);
// The combo counts cleared days in a row: a missed day ends it, a rest token saves it, and today only adds to it once it is cleared.
eq([hit.combo, rest.combo, play([toggle(gap, '2026-12-17')], '2026-12-17', early).combo, play([gap], '2026-12-16').combo, off.combo, play([], mon).combo], [0, 2, 3, 2, 3, 0]);
eq([one(gap, '2026-12-17').streak, one(gap, '2026-12-17', early).streak, one(gap, '2026-12-17', early).worth], [0, 2, 12]);
const late = play([gap], '2026-12-17', [{ item: 'token', day: '2026-12-17' }]); // bought after the miss: kept for tonight
eq([late.hp, late.used, late.tokens, late.danger, late.left], [90, 0, 1, 0, 1]);

// Badges: progress towards each, and the names of the ones you have.
const month = play([habit(span('2026-11-23', 30))], '2026-12-22');
eq(month.titles, ['First Step', 'Week Warrior', 'Quest Clearer', 'Perfect Week', 'Boss Hunter', 'Iron Will', 'Flawless Month']);
eq([month.perfect, month.badges[BADGES.findIndex(x => x.name === 'Untouchable')], month.badges[BADGES.findIndex(x => x.name === 'Centurion')]], [4, 29, 30]);

// What happened each day, and the share that was done.
eq(history([mwf, habit(['2026-12-15'], '2026-12-15')], mon, 3), [{ day: mon, due: 1, done: 1 }, { day: '2026-12-15', due: 1, done: 1 }, { day: '2026-12-16', due: 2, done: 1 }]);
eq([rate([{ due: 1, done: 1 }, { due: 2, done: 1 }]), rate([{ due: 0, done: 0 }])], [67, null]);

// Reminders: one each evening that has habits due, naming what is left.
const gym = { ...habit([], mon), name: 'Gym' }, read = { ...habit([], mon, 'INT', [0]), name: 'Read' };
const friday = new Date(2026, 11, 18, 10); // 10:00
const evenings = reminders([gym, read], friday, 20, 4); // Friday to Monday; Read is only due on Mondays
eq(evenings.map(r => [r.at.getDate(), r.at.getHours(), r.title]), [18, 19, 20, 21].map(d => [d, 20, `${d === 21 ? 2 : 1} to go before midnight`]));
eq(evenings[3].body, 'Gym, Read. Each one left undone costs 10 HP.');
eq(reminders([toggle(gym, '2026-12-18'), read], friday, 20, 4).length, 3); // today's quest is cleared
eq(reminders([gym], new Date(2026, 11, 18, 21), 20, 2).map(r => r.at.getDate()), [19]); // today's hour has passed
eq([reminders([], friday, 20), reminders([pause(gym, '2026-12-18')], friday, 20)], [[], []]);

// Reports. Sunday to Monday: the week before. Five days done, the weekend missed, the boss beaten.
const week = recap(beaten, [], '2026-12-20', '2026-12-21');
eq(week, { away: false, from: mon, days: 7, due: 7, quests: 5, perfect: false, xp: 235, gold: 60, damage: 20, knockouts: 0, fined: 0, tokens: 0, boss: play(beaten, '2026-12-20').boss });
// The picture of a week tells the same as its report, whatever came after it; of a running week it shows the days so far.
const later = beaten.map(x => ({ ...x, done: [...x.done, '2026-12-21', '2026-12-22'] }));
eq([weekOf(later, [], mon, '2026-12-23')].map(w => [w.days.length, w.xp, w.perfect, w.game.boss]), [[7, 235, false, play(beaten, '2026-12-20').boss]]);
eq([weekOf([habit(span(mon, 7), mon)], [], mon, '2026-12-22'), weekOf([habit(span(mon, 3), mon)], [], mon, '2026-12-17')].map(w => [w.days.map(d => d.done), w.perfect]), [[[1, 1, 1, 1, 1, 1, 1], true], [[1, 1, 1, 0], false]]);
// Wednesday to Saturday: since the last visit (Wednesday's quest was cleared, Thursday and Friday missed).
const trip = [habit(['2026-12-14', '2026-12-15', '2026-12-16'], mon)];
eq(recap(trip, [], '2026-12-16', '2026-12-19'), { away: true, from: '2026-12-16', days: 3, due: 3, quests: 1, perfect: false, xp: 12 + 25, gold: 10, damage: 20, knockouts: 0, fined: 0, tokens: 0, boss: null });
eq([recap(trip, early, '2026-12-16', '2026-12-19')].map(r => [r?.damage, r?.tokens]), [[10, 1]]);
eq([recap(trip, [], '2026-12-16', '2026-12-17'), recap(trip, [], '2026-12-17', '2026-12-17'), recap(trip, [], '2026-12-21', '2026-12-17'), recap([], [], '2026-12-01', '2026-12-17')], [null, null, null, null]);

// Save files: a round trip keeps everything, older saves get the missing fields, anything else is refused.
const saved = [mwf, fewer, any([mon]), setDays(eased, MWF, '2026-12-18'), lifter, again, { ...full, icon: 'drop' }, { ...half, id: 'half' }, { ...over, id: 'over' }, away[0], fell('2026-12-19', wed16)];
eq(parseSave(JSON.stringify({ app: 'life-tracker', habits: saved }), '2026-12-20')?.map(x => Object.entries(x).sort()), saved.map(x => Object.entries(x).sort()));
eq(parseSave('[{"id":"k1","name":" Gym ","done":["2026-12-17","2026-12-16","2026-12-17"]}]', '2026-12-20'), [
  { id: 'k1', name: 'Gym', stat: 'STR', created: '2026-12-16', done: ['2026-12-16', '2026-12-17'] },
]);
eq(parseSave('[{"id":"k2","name":"Read","done":[],"stat":"toString"}]', '2026-12-20'), [{ id: 'k2', name: 'Read', stat: 'STR', created: '2026-12-20', done: [] }]);
const junk = [
  '', 'hello', '{}', 'null', '[1]', '[null]', '[{"id":"a","name":"x","done":[]},{"id":"a","name":"y","done":[]}]',
  ...['"done":["2026-13-01"]', '"name":" "', '"days":[7]', '"days":[]', '"times":0', '"times":7', '"was":[{"to":"2026-12-01","times":"3"}]', '"workout":1', '"log":[]', '"log":{"2026-12-01":[]}',
    '"log":{"2026-12-01":[{"name":"x","sets":[]}]}', '"log":{"2026-12-01":[{"name":"x","sets":[{"kg":-1,"reps":5}]}]}', '"log":{"2026-12-01":[{"name":"x","sets":[{"kg":1,"reps":0}]}]}', '"goal":1', '"goal":"8"', '"finished":1', '"stop":true', '"slips":["x"]', '"slips":{}', '"counts":{"x":1}', '"counts":{"2026-12-01":-1}', '"was":[{}]', '"paused":[{"from":"now"}]', '"paused":[{"from":"2026-12-01","all":1}]']
    .map(bad => `[{"id":"a","name":"x","done":[],${bad}}]`),
];
eq(junk.map(t => parseSave(t, '2026-12-20')), junk.map(() => null));

// Purchases travel in the save file; older save files have none, anything broken is refused.
const buys: Buy[] = [{ item: 'token', day: '2026-12-15' }, { item: 'green', day: '2026-12-16' }];
eq(parseBought(JSON.stringify({ app: 'life-tracker', habits: saved, bought: [buys[1], buys[0]] })), buys);
eq([parseBought('[]'), parseBought('{"habits":[]}')], [[], []]);
const badBuys = ['x', '{"bought":{}}', '{"bought":[null]}', '{"bought":[{"item":"toString","day":"2026-12-15"}]}', '{"bought":[{"item":"potion","day":"15 Dec"}]}'];
eq(badBuys.map(parseBought), badBuys.map(() => null));

// A backup is asked for two weeks after the last one or the first habit; one from before a reset doesn't count for later habits.
const since = (created: string) => [{ ...trip[0], created }];
eq([needsBackup(since('2026-12-01'), '', '2026-12-14'), needsBackup(since('2026-12-01'), '', '2026-12-15')], [false, true]);
eq([needsBackup(since('2026-01-01'), '2026-12-02', '2026-12-15'), needsBackup(since('2026-01-01'), '2026-12-01', '2026-12-15')], [false, true]);
eq([needsBackup(since('2026-12-10'), '2026-11-01', '2026-12-15'), needsBackup([], '2026-11-01', '2026-12-15')], [false, false]);

// A week runs from Monday to Sunday, also over a new year.
eq(['2026-12-27', '2026-12-28', '2027-01-03', '2027-01-04'].map(d => ticksInWeek({ ...trip[0], done: ['2026-12-27', '2026-12-28', '2027-01-03'] }, d)), [1, 2, 2, 0]);

// A timer: only the clock on the wall counts, a pause keeps what is left, and it ticks the day it was started, once.
const sit = { ...create({ name: 'Sit', stat: 'WIS', days: EVERY_DAY, minutes: 10 }, 's', '2026-12-15') }, clock = { id: 's', day: '2026-12-15', left: 600_000, since: 1000 };
eq([1000, 61_000, 601_000, 9e12, 0].map(t => timeLeft(clock, t)), [600_000, 540_000, 0, 0, 600_000]); // the last one: a phone clock set back
eq(timeLeft({ ...clock, left: 5000, since: undefined }, 9e12), 5000);
eq([timeUp(sit, clock).done, timeUp(timeUp(sit, clock), clock).done, timeUp({ ...sit, id: 'x' }, clock).done, timeUp({ ...sit, minutes: undefined }, clock).done], [['2026-12-15'], ['2026-12-15'], [], []]);
eq([JSON.stringify(clock), JSON.stringify({ ...clock, since: undefined })].map(parseTimer), [clock, { id: 's', day: '2026-12-15', left: 600_000 }]);
eq(['', '{', '[]', '{"id":"s"}', '{"id":"s","day":"x","left":1}', '{"id":"s","day":"2026-12-15","left":"1"}', '{"id":"s","day":"2026-12-15","left":1,"since":"now"}'].map(parseTimer), Array(7).fill(null));
eq([parseSave(JSON.stringify([sit]), '2026-12-16')?.[0].minutes, ...[0, 601, 1.5, '10'].map(minutes => parseSave(JSON.stringify([{ ...sit, minutes }]), '2026-12-16'))], [10, null, null, null, null]);
eq(edit(sit, { name: 'Sit', stat: 'WIS', days: EVERY_DAY }, '2026-12-16').minutes, undefined);
eq(['Meditate 10 minutes', 'Study for an hour', 'Half an hour of piano', 'Run 30min', '1.5 hours of code', 'Read 10 pages', 'A mindful walk', 'Walk 5 miles', 'Sleep 20 hours'].map(minutesIn), [10, 60, 30, 30, 90, undefined, undefined, undefined, undefined]);
eq(PRESETS.filter(p => p.minutes !== minutesIn(p.name)), []);

// Everything has a picture with eyes in it, and no shape has a hole in its numbers.
const figures = { ...FOES, ...YOU, ...FRIENDS }, sound = (marks: { d: string }[]) => marks.length > 2 && marks.every(m => !/NaN|undefined|Infinity/.test(m.d));
eq([...BOSSES.map(x => x.name), 'owl', 'Novice', ...Object.values(CLASSES), ...PETS].filter(x => !Object.hasOwn(figures, x)), []);
eq(Object.entries(figures).filter(([, f]) => f.some(part => part.at.length < 3) || !f.some(part => part.part === 'eye')).map(([n]) => n), []);
eq([...Object.keys(FOES).map(n => foe(n, 236, 1)), ...Object.keys(YOU).map(n => hero(n, 168, '#ffb547')), ...Object.keys(FRIENDS).map(n => friend(n, 56))].map(sound).includes(false), false);
eq(PRESETS.filter(p => !Object.hasOwn(ICONS, guess(p.name).icon)), []);
// The land at every hour, on a narrow and on a wide page. The last hill covers the lower edge everywhere, because the page goes on below it.
eq(Array.from({ length: 24 }, (_, h) => h).filter(h => !PHASES.includes(phaseAt(h)) || ![[-20, 410], [-500, 900]].every(([a, b]) => sound([...sky(phaseAt(h), h, a, b, 380), ...camp(phaseAt(h), a, b, 380), ...meadow(phaseAt(h), a, b, 380)]))), []);
eq([0, 5, 9, 17, 21].map(phaseAt), ['night', 'dawn', 'day', 'dusk', 'night']);
eq(Array.from({ length: 300 }, (_, i) => ground(i * 5 - 500, 380)).filter(y => y < 310 || y > 354), []);
eq([...[0, 0.4, 1].map(open => flower(200, 300, 40, 12, '#ffb547', open)), ...[1, 7, 8, 50, 400].map(l => tree(286, 300, l, '#ffb547'))].map(sound).includes(false), false);

// Making and changing a habit: a done day stays done, a new goal only moves today, and the past keeps its days off.
const wed = '2026-12-16', draft = { name: 'Water', stat: 'VIT' as const, icon: 'drop', days: [0, 1, 2, 3, 4, 5, 6] };
eq(create(draft, 'w', wed), { id: 'w', name: 'Water', stat: 'VIT', icon: 'drop', created: wed, done: [] });
eq(create({ ...draft, days: [0, 2] }, 'w', wed).days, [0, 2]);
eq([create({ ...draft, times: 3 }, 'w', wed)].map(x => [x.days, x.times, edit(x, draft, wed).times, edit(x, { ...draft, times: 3 }, wed).was]), [[undefined, 3, undefined, undefined]]);
const some = setCount(create({ ...draft, goal: 8 }, 'w', wed), wed, 5);
eq([some.done, edit(some, { ...draft, goal: 5 }, wed).done, edit(some, { ...draft, goal: 10 }, wed).counts], [[], [wed], { [wed]: 5 }]);
eq([edit(some, draft, wed).done, countOn(edit(some, draft, wed), wed)], [[], 0]); // counting off: 5 of 8 is not a tick
const ticked = toggle(create(draft, 'w', wed), wed), more = edit(ticked, { ...draft, goal: 8 }, wed);
eq([more.done, countOn(more, wed), countOn(setCount(more, wed, 7), wed)], [[wed], 8, 7]);
eq([isDue(edit(ticked, { ...draft, days: [0] }, wed), wed), isDue(edit(ticked, { ...draft, days: [0] }, wed), '2026-12-15')], [false, true]);

// Switching a workout to a plain habit and back keeps its log.
const swapped = edit(edit(lifter, draft, '2026-12-19'), { ...draft, workout: true }, '2026-12-19');
eq([edit(lifter, draft, '2026-12-19').workout, swapped.workout, swapped.log], [undefined, true, lifter.log]);

console.log('habits: all checks pass');

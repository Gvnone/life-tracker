// Run with `npm test` (Node runs TypeScript directly).
import {
  addDays, bestStreak, BOSSES, currentStreak, isDue, parseBought, parseSave, play, rankOf, recap, reminders, todayKey, toggle, weeks, xpToday, type Buy,
  type Habit,
} from './habits.ts';
import { SPRITES } from './sprites.ts';

const eq = (got: unknown, want: unknown) => {
  if (JSON.stringify(got) !== JSON.stringify(want)) throw new Error(`got ${JSON.stringify(got)}, want ${JSON.stringify(want)}`);
};
const habit = (done: string[], created = done[0] ?? '2026-12-18', stat: Habit['stat'] = 'STR', days?: number[]): Habit =>
  ({ id: created, name: 'x', stat, created, done, ...(days && { days }) });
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
const none = play([], '2026-12-18');
eq([none.xp, none.level, none.into, none.next, none.rank, none.class, none.quests, none.questToday, none.boss.hp, none.bosses, none.titles], [0, 1, 0, 60, 'E', null, 0, false, 0, 0, []]);
const three = play([habit(done)], '2026-12-17'); // ticks 10 + 11 + 12, three quests 3 x 25
eq([three.xp, three.level, three.into, three.next, three.quests, three.questToday], [108, 2, 48, 80, 3, true]);
eq(three.titles, ['First Step']);
eq(xpToday(habit(done), '2026-12-18'), 13); // day 4 of the streak, before ticking
eq(xpToday(habit([...done, '2026-12-18']), '2026-12-18'), 13); // and after
eq(play([habit(run('2026-11-01', 30))], '2026-11-30').titles, ['First Step', 'Week Warrior', 'Quest Clearer', 'Boss Hunter', 'Iron Will']);

// A habit only counts for the quest from the day it was added, so adding one never takes past XP away.
const a = habit(['2026-12-15', '2026-12-16'], '2026-12-15');
const b = habit(['2026-12-16'], '2026-12-16', 'INT');
eq(play([a, b], '2026-12-17').quests, 2);
eq(play([a, habit([], '2026-12-17')], '2026-12-17').xp, play([a], '2026-12-17').xp);
eq(play([a, b], '2026-12-17').stats, { STR: 2, AGI: 0, VIT: 0, INT: 1, WIS: 0 });

eq([rankOf(1), rankOf(9), rankOf(10), rankOf(49), rankOf(50), rankOf(80)], ['E', 'E', 'D', 'A', 'S', 'S']);
// 29 straight days from a Thursday: 525 tick XP + 29 quests + bosses (30 for the 4-day first week, then 3 x 50).
eq([play([habit(run('2026-11-19', 29))], '2026-12-18')].map(g => [g.xp, g.level, g.rank, g.bosses]), [[1430, 10, 'D', 4]]);
// Day 30 adds 20 + a quest + the 5th hit on this week's boss.
eq([play([habit(run('2026-11-19', 30))], '2026-12-18')].map(g => [g.xp, g.level, g.rank, g.bosses]), [[1525, 11, 'D', 5]]);

// Weekly boss: 5 HP a habit, every tick that week hits it once, 10 XP an HP when it falls.
const mon = '2026-12-14';
const four = play([habit(run(mon, 4), mon)], '2026-12-18');
eq([four.boss.hp, four.boss.hits, four.boss.won, four.boss.reward, four.boss.left, four.xp], [5, 4, false, 50, 3, 146]);
const beaten = [habit(run(mon, 5), mon)];
const five = play(beaten, '2026-12-18');
eq([five.boss.won, five.bosses, five.xp], [true, 1, 60 + 5 * 25 + 50]);
// A habit added mid-week joins next week's fight, so it can't revive a beaten boss; its ticks still hit.
eq(play([...beaten, habit([], '2026-12-18')], '2026-12-18').boss, five.boss);
eq(play([habit(run(mon, 3), mon), habit(['2026-12-17', '2026-12-18'], '2026-12-17')], '2026-12-18').boss.won, true);
eq(play([habit([], '2026-12-18')], '2026-12-18').boss.hp, 3); // the first week only counts the days left
eq(play([], '2026-12-21').boss.name === none.boss.name, false); // a new boss every week
eq(BOSSES.filter(b => SPRITES[b]?.rows.length !== 12), []); // every boss has its 12x12 picture

// From level 5 the top stat gives a class.
eq(three.class, null);
const mage = play([habit(run('2026-12-07', 10), '2026-12-07', 'INT')], '2026-12-16');
eq([mage.level, mage.top, mage.class], [5, 'INT', 'Mage']);

// HP: an undone habit costs 10 HP when its day ends, a cleared daily quest heals 20 (up to 100).
eq([none.hp, none.knockouts, none.danger, none.yesterday], [100, 0, 0, null]);
eq([three.hp, three.danger, three.yesterday], [100, 0, { missed: 0, ko: false, rested: false }]);
eq(play([habit([], '2026-12-18')], '2026-12-18').danger, 10); // today only shows what is at stake
const hurt = play([habit(['2026-12-14', '2026-12-15'], '2026-12-14')], '2026-12-18'); // missed the 16th and 17th
eq([hurt.hp, hurt.danger, hurt.yesterday], [80, 10, { missed: 1, ko: false, rested: false }]);
const pair = [habit(['2026-12-16'], '2026-12-14'), habit(['2026-12-16'], '2026-12-14')];
eq(play(pair, '2026-12-17').hp, 100 - 20 - 20 + 20); // two bad days, then a cleared one
// At 0 HP you are knocked out: -100 XP and full HP again. Ten days done, then ten missed:
const ten = [habit(run('2026-11-01', 10), '2026-11-01')];
const low = play(ten, '2026-11-20'), out = play(ten, '2026-11-21');
eq([low.hp, low.knockouts, out.hp, out.knockouts, out.yesterday], [10, 0, 100, 1, { missed: 1, ko: true, rested: false }]);
eq(low.xp - out.xp, 100);

// Days off: a habit due on Monday, Wednesday and Friday (Monday = 0), ticked on all three.
const MWF = [0, 2, 4], mwfDone = ['2026-12-14', '2026-12-16', '2026-12-18'];
eq([isDue({ days: MWF }, '2026-12-14'), isDue({ days: MWF }, '2026-12-15'), isDue({}, '2026-12-15')], [true, false, true]);
eq(currentStreak(mwfDone, '2026-12-19', MWF), 3); // the days off in between don't break it
eq(currentStreak(mwfDone, '2026-12-21', MWF), 3); // nor the weekend, and Monday isn't over yet
eq(currentStreak(mwfDone, '2026-12-22', MWF), 0); // Monday was missed
eq([currentStreak(mwfDone, '2026-12-19'), bestStreak(mwfDone), bestStreak(mwfDone, MWF)], [1, 1, 3]); // as an every-day habit: no streak
eq(xpToday(habit(mwfDone, mon, 'STR', MWF), '2026-12-19'), 13); // a tick on a day off still extends the streak
// On the Sunday (a day off): ticks 10 + 11 + 12, three quests (days off have none), and the boss has 3 HP
// (5 for every 7 due days, rounded up), so it falls: 33 + 75 + 30.
const mwf = play([habit(mwfDone, mon, 'STR', MWF)], '2026-12-20');
eq([mwf.xp, mwf.quests, mwf.hp, mwf.danger, mwf.boss.hp, mwf.boss.won, mwf.restToday, mwf.questToday, mwf.yesterday], [138, 3, 100, 0, 3, true, true, false, null]);
eq(play([habit(mwfDone, mon)], '2026-12-20').hp, 90); // the same ticks on an every-day habit cost HP
eq(play([habit([...mwfDone, '2026-12-19'], mon, 'STR', MWF)], '2026-12-20').xp - mwf.xp, 13); // a tick on a day off earns XP
const skip = play([habit(['2026-12-14'], mon, 'STR', MWF)], '2026-12-17'); // missed Wednesday; Thursday is off
eq([skip.hp, skip.danger, skip.restToday, skip.yesterday], [90, 0, true, { missed: 1, ko: false, rested: false }]);
eq(play([habit([], mon, 'STR', [0, 1, 2, 3, 4])], mon).boss.hp, 4); // weekdays only: 5 due days
eq(play([habit([], '2026-12-18', 'STR', [0, 1, 2, 3, 4])], '2026-12-18').boss.hp, 1); // from a Friday: 1 due day left

// Reminders: one each evening that has habits due, naming what is left.
const gym = { ...habit([], mon), id: 'g', name: 'Gym' }, read = { ...habit([], mon, 'INT', [0]), id: 'r', name: 'Read' };
const friday = new Date(2026, 11, 18, 10); // 10:00
const evenings = reminders([gym, read], friday, 20, 4); // Friday to Monday; Read is only due on Mondays
eq(evenings.map(r => [r.at.getDate(), r.at.getHours(), r.title]), [
  [18, 20, 'DAILY QUEST · 1 LEFT'], [19, 20, 'DAILY QUEST · 1 LEFT'], [20, 20, 'DAILY QUEST · 1 LEFT'], [21, 20, 'DAILY QUEST · 2 LEFT'],
]);
eq(evenings[3].body, 'Gym, Read. Clear it before midnight or lose 20 HP.');
eq(reminders([toggle(gym, '2026-12-18'), read], friday, 20, 4).length, 3); // today's quest is cleared
eq(reminders([gym], new Date(2026, 11, 18, 21), 20, 2).map(r => r.at.getDate()), [19]); // today's hour has passed
eq(reminders([], friday, 20), []);

// Save files: a round trip keeps everything, the first version's saves get the missing fields, anything else is refused.
const saved = [habit(mwfDone, mon, 'INT', MWF), habit(['2026-12-15'], '2026-12-15')];
eq(parseSave(JSON.stringify({ app: 'life-tracker', habits: saved }), '2026-12-20'), saved);
eq(parseSave('[{"id":"k1","name":" Gym ","done":["2026-12-17","2026-12-16","2026-12-17"]}]', '2026-12-20'), [
  { id: 'k1', name: 'Gym', stat: 'STR', created: '2026-12-16', done: ['2026-12-16', '2026-12-17'] },
]);
eq(parseSave('[{"id":"k2","name":"Read","done":[]}]', '2026-12-20')?.[0].created, '2026-12-20');
const junk = [
  '', 'hello', '{}', 'null', '[1]', '[null]', '[{"id":"a","name":"x","done":["2026-13-01"]}]', '[{"id":"a","name":" ","done":[]}]',
  '[{"id":"a","name":"x","done":[],"days":[7]}]', '[{"id":"a","name":"x","done":[],"days":[]}]', '[{"id":"a","name":"x","done":[],"stat":"toString"}]',
  '[{"id":"a","name":"x","done":[]},{"id":"a","name":"y","done":[]}]',
];
eq(junk.map(t => parseSave(t, '2026-12-20')), [...junk.slice(0, 10).map(() => null), [{ id: 'a', name: 'x', stat: 'STR', created: '2026-12-20', done: [] }], null]);

// Gold: 10 a cleared daily quest and 2 a boss HP when it falls, minus what you bought.
eq([none.gold, three.gold, five.gold], [0, 3 * 10, 5 * 10 + 5 * 2]);
eq(play(beaten, '2026-12-18', [{ item: 'potion', day: '2026-12-18' }]).gold, 60 - 30);
// A potion heals 50 (up to 100) the day it is bought. Ten days done, nine missed (10 HP left), then a potion:
eq([play(ten, '2026-11-20', [{ item: 'potion', day: '2026-11-20' }])].map(g => [g.hp, g.knockouts]), [[60, 0]]);
const healed = play(ten, '2026-11-21', [{ item: 'potion', day: '2026-11-20' }]);
eq([healed.hp, healed.knockouts, healed.xp - out.xp], [50, 0, 100]); // the tenth miss no longer knocks you out

// A rest token waits for a day that ends with habits undone and makes it a rest day: no damage, the streak goes on.
const gap = habit(['2026-12-14', '2026-12-15'], mon), early: Buy[] = [{ item: 'token', day: '2026-12-15' }];
const hit = play([gap], '2026-12-17'), rest = play([gap], '2026-12-17', early); // the 16th was missed
eq([hit.hp, hit.damage, hit.used, hit.tokens, hit.yesterday], [90, 10, 0, 0, { missed: 1, ko: false, rested: false }]);
eq([rest.hp, rest.damage, rest.used, rest.tokens, [...rest.rested], rest.yesterday], [100, 0, 1, 0, ['2026-12-16'], { missed: 1, ko: false, rested: true }]);
eq([currentStreak(gap.done, '2026-12-17'), currentStreak(gap.done, '2026-12-17', undefined, rest.rested), xpToday(gap, '2026-12-17', rest.rested)], [0, 2, 12]);
eq(play([toggle(gap, '2026-12-17')], '2026-12-17', early).xp - play([toggle(gap, '2026-12-17')], '2026-12-17').xp, 2); // day 3 of the streak, not day 1
const late = play([gap], '2026-12-17', [{ item: 'token', day: '2026-12-17' }]); // bought after the miss: kept for later
eq([late.hp, late.used, late.tokens, late.danger], [90, 0, 1, 10]);

// Reports. Sunday to Monday: the week before. Five days done, the weekend missed, the boss beaten.
const week = recap(beaten, [], '2026-12-20', '2026-12-21');
eq(week, { away: false, from: mon, days: 7, due: 7, quests: 5, xp: 235, gold: 60, damage: 20, knockouts: 0, tokens: 0, boss: play(beaten, '2026-12-20').boss });
eq(week?.boss?.won, true);
// Wednesday to Saturday: since the last visit (Wednesday's quest was cleared, Thursday and Friday missed).
const trip = [habit(['2026-12-14', '2026-12-15', '2026-12-16'], mon)];
eq(recap(trip, [], '2026-12-16', '2026-12-19'), { away: true, from: '2026-12-16', days: 3, due: 3, quests: 1, xp: 12 + 25, gold: 10, damage: 20, knockouts: 0, tokens: 0, boss: null });
eq([recap(trip, early, '2026-12-16', '2026-12-19')].map(r => [r?.damage, r?.tokens]), [[10, 1]]);
eq([recap(trip, [], '2026-12-16', '2026-12-17'), recap(trip, [], '2026-12-17', '2026-12-17'), recap(trip, [], '2026-12-21', '2026-12-17'), recap([], [], '2026-12-01', '2026-12-17')], [null, null, null, null]);

// Purchases travel in the save file; older save files have none, anything broken is refused.
const buys: Buy[] = [{ item: 'token', day: '2026-12-15' }, { item: 'green', day: '2026-12-16' }];
eq(parseBought(JSON.stringify({ app: 'life-tracker', habits: saved, bought: [buys[1], buys[0]] })), buys);
eq([parseBought('[]'), parseBought('{"habits":[]}')], [[], []]);
const badBuys = ['x', '{"bought":{}}', '{"bought":[null]}', '{"bought":[{"item":"toString","day":"2026-12-15"}]}', '{"bought":[{"item":"potion","day":"15 Dec"}]}'];
eq(badBuys.map(parseBought), badBuys.map(() => null));

console.log('habits: all checks pass');

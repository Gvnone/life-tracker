import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { LedIcon } from '../board';
import { addDays, breakDays, breakFrom, canBreak, type Game, type Habit, history, isPaused, rate, type Tally, weekday } from '../habits';
import { dateText, DAY_NAMES, dayName, tr } from '../lang';
import { guess } from '../presets';
import { C, F, onPaint, STAT_INK } from '../theme';
import { Button, Chip, Field, Head, plural, Row, Screen, spot, spots, Stack, ts } from '../ui';

export const schedule = (h: Pick<Habit, 'days' | 'times'> & { stop?: unknown }) =>
  h.stop ? tr('Counts by itself')
  : h.times ? (h.times === 1 ? tr('Once a week') : h.times === 2 ? tr('Twice a week') : tr`${h.times} times a week`)
  : !h.days || h.days.length === 7 ? tr('Every day')
  : h.days.join() === '0,1,2,3,4' ? tr('Weekdays')
  : h.days.join() === '5,6' ? tr('Weekends')
  : h.days.map(d => dayName(d, 3)).join(' ');

// How long it has been going well.
export const running = (h: Habit, days: number) => (h.stop ? tr`${plural(days, 'day')} clean` : tr`${days}-day streak`);

type Props = { game: Game; habits: Habit[]; today: string; probe: Tally | null; onOpen: (id: string) => void; onAdd: () => void; onShare?: () => void; onBreak: (from: string) => void; onEndBreak: () => void };

// How it is going: your days on the board, the last month, the days of the week, and every habit.
export function Habits({ game, habits, today, probe, onOpen, onAdd, onShare, onBreak, onEndBreak }: Props) {
  const [asking, setAsking] = useState(false), free = breakDays(habits, today, game.boss.won);
  const ended = history(habits, addDays(today, -84), 84), month = rate(ended.slice(-30)), before = rate(ended.slice(-60, -30));
  // Habits for any day of the week stay out of this: their misses always fall at the end of a week.
  const fixed = history(habits.filter(h => !h.times), addDays(today, -84), 84);
  const week = DAY_NAMES.map((_, i) => ({ name: dayName(i), short: dayName(i, 3), share: rate(fixed.filter(d => weekday(d.day) === i)) }));
  const known = week.filter((d): d is { name: string; short: string; share: number } => d.share !== null).sort((a, b) => b.share - a.share);
  const best = known[0], worst = known[known.length - 1];
  const list = (some: Habit[], first = false) =>
    some.map((h, i) => <View key={h.id} ref={i || !first ? undefined : spot('line')}><Line habit={h} game={game} today={today} onOpen={() => onOpen(h.id)} /></View>);
  const finished = habits.filter(h => h.finished), paused = habits.filter(h => !h.finished && isPaused(h, today));
  return (
    <Screen>
      <Text style={[ts.body, s.center]}>
        {probe ? `${dateText(probe.day)}: ${probe.due ? tr`${probe.done} of ${probe.due} done` : tr('nothing due')}` : tr('A light for every day. Touch one to look back.')}
      </Text>

      {month !== null && (
        <View style={s.month}>
          <Text style={s.big}>{month}%</Text>
          <Text style={[ts.body, s.grow]}>
            {tr('of what was due in the last 30 days got done.')}
            {before !== null && before !== month && ` ${month > before ? tr`That’s up from ${before}% in the 30 days before.` : tr`That’s down from ${before}% in the 30 days before.`}`}
          </Text>
        </View>
      )}

      {onShare && (
        <View ref={spot('share')} style={s.add}>
          <Button kind="ghost" icon="share-outline" label={tr('Share your week')} onPress={onShare} />
        </View>
      )}

      {known.length > 3 && (
        <>
          <Head title={tr('Your week')} />
          <View style={s.week}>
            {week.map(d => (
              <View key={d.name} style={s.weekday} accessible accessibilityLabel={`${d.name}: ${d.share === null ? tr('nothing due') : `${d.share}%`}`}>
                <Stack due={d.share === null ? 0 : 10} done={Math.round((d.share ?? 0) / 10)} height={100} />
                <Text style={ts.small}>{d.short}</Text>
              </View>
            ))}
          </View>
          <Text style={ts.body}>
            {best.share === worst.share ? tr`Every day of the week is at ${best.share}%.` : tr`${best.name}s go best (${best.share}%), ${worst.name}s are the hardest (${worst.share}%).`}
          </Text>
        </>
      )}

      <Head title={tr('Habits')} />
      {list(habits.filter(h => !isPaused(h, today)), true)}
      <Button kind="ghost" icon="add" label={tr('New habit')} onPress={onAdd} style={s.add} />
      {breakFrom(habits) ? <Button kind="ghost" icon="play" label={tr('End the break')} onPress={onEndBreak} style={s.rest} />
        : habits.some(canBreak) && <Button kind="ghost" icon="pause" label={tr('Take a break')} onPress={() => (free.length > 1 ? setAsking(!asking) : onBreak(free[0]))} style={s.rest} />}
      {asking && (
        <View style={s.add} onLayout={e => spots.scroll?.scrollTo({ y: e.nativeEvent.layout.y - 90 })}>
          <Field label={tr('Since when?')} hint={tr('For days when you are ill or on holiday. Nothing costs HP, and your streaks wait until you end it.')}>
            <View style={s.chips}>
              {free.map(d => (
                <Chip
                  key={d}
                  role="button"
                  on={false}
                  label={d === today ? tr('Today') : d === addDays(today, -1) ? tr('Yesterday') : dayName(weekday(d))}
                  onPress={() => {
                    setAsking(false);
                    onBreak(d);
                  }}
                />
              ))}
            </View>
          </Field>
        </View>
      )}
      {paused.length > 0 && (
        <>
          <Head title={tr('Paused')} />
          {list(paused)}
        </>
      )}
      {finished.length > 0 && (
        <>
          <Head title={tr('Finished')} />
          {list(finished)}
        </>
      )}
    </Screen>
  );
}

// A habit with how often it got done in the last 30 days.
function Line({ habit: h, game, today, onOpen }: { habit: Habit; game: Game; today: string; onOpen: () => void }) {
  const month = h.finished ? null : rate(history([h], addDays(today, -30), 30)), { streak } = game.of[h.id], days = h.done.length;
  const text = h.finished ? (h.stop ? running(h, days) : tr`Done ${plural(days, 'time')}`) : `${schedule(h)}${streak > 1 ? `, ${running(h, streak)}` : ''}`;
  return (
    <Row
      art={<LedIcon name={h.icon ?? guess(h.name).icon} color={STAT_INK[h.stat]} size={38} dim={isPaused(h, today) ? 0.35 : 1} unlit={false} />}
      title={h.name}
      text={text}
      right={<Text style={ts.number}>{month === null ? '' : `${month}%`}</Text>}
      onPress={onOpen}
      label={`${h.name}. ${text}. ${month === null ? '' : `${tr`${month}% in the last 30 days.`} `}${tr('Open')}`}
    />
  );
}

const makeStyles = () => StyleSheet.create({
  grow: { flex: 1 },
  center: { textAlign: 'center' },
  month: { flexDirection: 'row', alignItems: 'center', gap: 18, marginTop: 22 },
  big: { fontFamily: F.dot, fontSize: 60, lineHeight: 64, letterSpacing: -2, color: C.led },
  week: { flexDirection: 'row', marginBottom: 14 },
  weekday: { flex: 1, alignItems: 'center', gap: 8 },
  add: { marginTop: 18 },
  rest: { marginTop: 10 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
});
let s = makeStyles();
onPaint(() => (s = makeStyles()));

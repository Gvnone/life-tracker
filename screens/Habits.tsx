import { StyleSheet, Text, View } from 'react-native';
import { LedIcon } from '../board';
import { addDays, type Game, type Habit, history, isPaused, rate, type Tally, weekday } from '../habits';
import { guess } from '../presets';
import { C, F, onPaint, STAT_INK } from '../theme';
import { Button, dateText, DAY_NAMES, Head, Row, Screen, spot, Stack, ts } from '../ui';

export const schedule = (h: Pick<Habit, 'days' | 'times'>) =>
  h.times ? `${['Once', 'Twice'][h.times - 1] ?? `${h.times} times`} a week`
  : !h.days || h.days.length === 7 ? 'Every day'
  : h.days.join() === '0,1,2,3,4' ? 'Weekdays'
  : h.days.join() === '5,6' ? 'Weekends'
  : h.days.map(d => DAY_NAMES[d].slice(0, 3)).join(' ');

type Props = { game: Game; habits: Habit[]; today: string; probe: Tally | null; onOpen: (id: string) => void; onAdd: () => void };

// How it is going: your days on the board, the last month, the days of the week, and every habit.
export function Habits({ game, habits, today, probe, onOpen, onAdd }: Props) {
  const ended = history(habits, addDays(today, -84), 84), month = rate(ended.slice(-30)), before = rate(ended.slice(-60, -30));
  // Habits for any day of the week stay out of this: their misses always fall at the end of a week.
  const fixed = history(habits.filter(h => !h.times), addDays(today, -84), 84);
  const week = DAY_NAMES.map((name, i) => ({ name, share: rate(fixed.filter(d => weekday(d.day) === i)) }));
  const known = week.filter((d): d is { name: string; share: number } => d.share !== null).sort((a, b) => b.share - a.share);
  const best = known[0], worst = known[known.length - 1];
  const list = (paused: boolean) => habits.filter(h => isPaused(h, today) === paused)
    .map((h, i) => <View key={h.id} ref={i || paused ? undefined : spot('line')}><Line habit={h} game={game} today={today} onOpen={() => onOpen(h.id)} /></View>);
  const running = list(false), paused = list(true);
  return (
    <Screen>
      <Text style={[ts.body, s.center]}>
        {probe ? `${dateText(probe.day)}: ${probe.due ? `${probe.done} of ${probe.due} done` : 'nothing due'}` : 'A light for every day. Touch one to look back.'}
      </Text>

      {month !== null && (
        <View style={s.month}>
          <Text style={s.big}>{month}%</Text>
          <Text style={[ts.body, s.grow]}>
            of what was due in the last 30 days got done.
            {before !== null && before !== month && ` That’s ${month > before ? 'up' : 'down'} from ${before}% in the 30 days before.`}
          </Text>
        </View>
      )}

      {known.length > 3 && (
        <>
          <Head title="Your week" />
          <View style={s.week}>
            {week.map(d => (
              <View key={d.name} style={s.weekday} accessible accessibilityLabel={`${d.name}: ${d.share === null ? 'nothing due' : `${d.share}%`}`}>
                <Stack due={d.share === null ? 0 : 10} done={Math.round((d.share ?? 0) / 10)} height={100} />
                <Text style={ts.small}>{d.name.slice(0, 3)}</Text>
              </View>
            ))}
          </View>
          <Text style={ts.body}>
            {best.share === worst.share ? `Every day of the week is at ${best.share}%.` : `${best.name}s go best (${best.share}%), ${worst.name}s are the hardest (${worst.share}%).`}
          </Text>
        </>
      )}

      <Head title="Habits" />
      {running}
      <Button kind="ghost" icon="add" label="New habit" onPress={onAdd} style={s.add} />
      {paused.length > 0 && (
        <>
          <Head title="Paused" />
          {paused}
        </>
      )}
    </Screen>
  );
}

// A habit with how often it got done in the last 30 days.
function Line({ habit: h, game, today, onOpen }: { habit: Habit; game: Game; today: string; onOpen: () => void }) {
  const month = rate(history([h], addDays(today, -30), 30)), { streak } = game.of[h.id];
  return (
    <Row
      art={<LedIcon name={h.icon ?? guess(h.name).icon} color={STAT_INK[h.stat]} size={38} dim={isPaused(h, today) ? 0.35 : 1} unlit={false} />}
      title={h.name}
      text={`${schedule(h)}${streak > 1 ? `, ${streak}-day streak` : ''}`}
      right={<Text style={ts.number}>{month === null ? '' : `${month}%`}</Text>}
      onPress={onOpen}
      label={`${h.name}. ${schedule(h)}. ${streak}-day streak. ${month === null ? '' : `${month}% in the last 30 days. `}Open`}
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
});
let s = makeStyles();
onPaint(() => (s = makeStyles()));

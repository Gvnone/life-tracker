import { useState } from 'react';
import { type GestureResponderEvent, StyleSheet, Text, View } from 'react-native';
import Svg, { Path, Text as SvgText } from 'react-native-svg';
import { addDays, breakDays, breakFrom, canBreak, type Game, type Habit, history, isPaused, rate, type Tally, weekday } from '../habits';
import { dateText, DAY_NAMES, dayName, lang, tr } from '../lang';
import { bloom } from '../land';
import { guess } from '../presets';
import { C, F, HUE, onPaint } from '../theme';
import { Button, Chip, EDGE, Field, Head, Meter, plural, Screen, Slab, spot, spots, ts } from '../ui';

export const schedule = (h: Pick<Habit, 'days' | 'times'> & { stop?: unknown }) =>
  h.stop ? tr('Counts by itself')
  : h.times ? (h.times === 1 ? tr('Once a week') : h.times === 2 ? tr('Twice a week') : tr`${h.times} times a week`)
  : !h.days || h.days.length === 7 ? tr('Every day')
  : h.days.join() === '0,1,2,3,4' ? tr('Weekdays')
  : h.days.join() === '5,6' ? tr('Weekends')
  : h.days.map(d => dayName(d, 3)).join(' ');

// How long it has been going well.
export const running = (h: Habit, days: number) => (h.stop ? tr`${plural(days, 'day')} clean` : tr`${days}-day streak`);

// All your days as a meadow, a column a week and Monday on top: a flower for a day with everything done, a bud for a part of it, the more the
// larger, and a red seed for nothing. The first weeks are drawn large; the more there are the smaller they get, down to a year.
export const MAX_WEEKS = 53;
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
export function Year({ days, width, height, probe, onProbe }: { days: Tally[]; width: number; height: number; probe: number; onProbe: (i: number) => void }) {
  const room = Math.min(width - 28, 760), weeks = Math.max(8, Math.ceil(days.length / 7)), across = Math.min(40, room / weeks), down = (height - 40 - EDGE) / 7, x0 = (width - across * weeks) / 2, y0 = 34, most = Math.min(across, down) * 0.94;
  const at = (i: number) => ({ x: x0 + across * (Math.floor(i / 7) + 0.5), y: y0 + down * ((i % 7) + 0.5) }), sizes = new Map<string, string>();
  const add = (key: string, i: number) => sizes.set(key, `${sizes.get(key) ?? ''}M${at(i).x} ${at(i).y}h.01`), full = (d: Tally) => d.due > 0 && d.done >= d.due;
  days.forEach((d, i) => full(d) || add(!d.due ? `${C.line2} 0.16` : d.done ? `${C.leaf} ${Math.round(8 * Math.sqrt(d.done / d.due)) / 10}` : i === days.length - 1 ? `${C.line2} 0.42` : `${C.red} 0.36`, i)); // today isn't lost yet
  const open = days.map((d, i) => (full(d) ? bloom(at(i).x, at(i).y, most * 0.52) : '')).join(''), hearts = most > 9 ? days.map((d, i) => (full(d) ? `M${at(i).x} ${at(i).y}h.01` : '')).join('') : '';
  const ring = (i: number, color: string) => <Path d={`M${at(i).x} ${at(i).y}m${-most * 0.62} 0a${most * 0.62} ${most * 0.62} 0 1 0 ${most * 1.24} 0a${most * 0.62} ${most * 0.62} 0 1 0 ${-most * 1.24} 0`} fill="none" stroke={color} strokeWidth={2.5} />;
  const names = Array.from({ length: weeks }, (_, w) => {
    const [, m, date] = days.length ? addDays(days[0].day, 7 * w).split('-').map(Number) : [0, 0, 9]; // the name stands over a month's first full week
    return date <= 7 && { w, text: lang === 'mn' ? String(m) : across > 11 ? MONTHS[m - 1] : MONTHS[m - 1][0] };
  }).filter(n => !!n);
  const touch = (e: GestureResponderEvent) => {
    const i = 7 * Math.floor((e.nativeEvent.locationX - x0) / across) + Math.floor((e.nativeEvent.locationY - y0) / down), row = Math.floor((e.nativeEvent.locationY - y0) / down);
    onProbe(i >= 0 && i < days.length && row >= 0 && row < 7 ? i : -1);
  };
  return (
    <View
      style={{ width, height, backgroundColor: C.raised }}
      accessible
      accessibilityRole="image"
      accessibilityLabel={tr`Your last ${plural(Math.ceil(days.length / 7), 'week')}, a flower for every full day`}
      onStartShouldSetResponder={() => true}
      onMoveShouldSetResponder={() => true}
      onResponderTerminationRequest={() => false}
      onResponderGrant={touch}
      onResponderMove={touch}
    >
      {/* Touches pass through the drawing, so their position is always measured from the page itself. */}
      <View pointerEvents="none">
        <Svg width={width} height={height}>
          {names.map(({ w, text }) => <SvgText key={w} x={x0 + across * w} y={24} fontFamily={F.big} fontSize={13} fill={C.ink2}>{text}</SvgText>)}
          {[...sizes].map(([key, d]) => <Path key={key} d={d} stroke={key.split(' ')[0]} strokeWidth={most * Number(key.split(' ')[1])} strokeLinecap="round" />)}
          <Path d={open} fill={C.led} />
          <Path d={hearts} stroke={C.ledInk} strokeWidth={most * 0.24} strokeLinecap="round" />
          {days.length > 0 && ring(days.length - 1, C.ink2)}
          {probe >= 0 && probe < days.length && ring(probe, C.ink)}
        </Svg>
      </View>
    </View>
  );
}

type Props = { game: Game; habits: Habit[]; today: string; probe: Tally | null; onOpen: (id: string) => void; onAdd: () => void; onShare?: () => void; onBreak: (from: string) => void; onEndBreak: () => void };

// How it is going: the last month, the days of the week, and every habit.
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
        {probe ? `${dateText(probe.day)}: ${probe.due ? tr`${probe.done} of ${probe.due} done` : tr('nothing due')}` : tr('A flower for every day you finished. Touch one to look back.')}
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
                <Meter due={d.share === null ? 0 : 100} done={d.share ?? 0} width={34} height={100} />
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
    <Slab
      title={h.name}
      text={text}
      color={HUE[h.stat]}
      icon={h.icon ?? guess(h.name).icon}
      k={(month ?? 0) / 100}
      quiet={isPaused(h, today)}
      right={month === null ? '' : `${month}%`}
      onPress={onOpen}
      label={`${h.name}. ${text}. ${month === null ? '' : `${tr`${month}% in the last 30 days.`} `}${tr('Open')}`}
    />
  );
}

const makeStyles = () => StyleSheet.create({
  grow: { flex: 1 },
  center: { textAlign: 'center' },
  month: { flexDirection: 'row', alignItems: 'center', gap: 18, marginTop: 22 },
  big: { fontFamily: F.big, fontSize: 54, lineHeight: 62, letterSpacing: -1.5, color: C.led },
  week: { flexDirection: 'row', marginBottom: 14 },
  weekday: { flex: 1, alignItems: 'center', gap: 8 },
  add: { marginTop: 18 },
  rest: { marginTop: 10 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
});
let s = makeStyles();
onPaint(() => (s = makeStyles()));

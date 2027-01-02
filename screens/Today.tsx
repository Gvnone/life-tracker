import { useEffect, useRef, useState } from 'react';
import { Pressable, ScrollView, type ScrollViewInstance, StyleSheet, Text, View } from 'react-native';
import {
  addDays, breakFrom, countOn, daysBetween, earliest, type Game, type Habit, history, isDue, isPaused, slipped, stepOf, stops, type Tally, ticksInWeek, timeLeft, type Timer, timesOn,
} from '../habits';
import { dateText, tr } from '../lang';
import { type IconName } from '../pics';
import { guess } from '../presets';
import { C, F, HUE, onPaint } from '../theme';
import { Button, Chip, Meter, plural, RoundButton, Screen, Slab, spot, spots, ts, useNow } from '../ui';
import { running } from './Habits';

type Props = {
  game: Game; habits: Habit[]; today: string; day: string; timer: Timer | null; onDay: (day: string) => void; onCount: (h: Habit, day: string, n: number) => void; onSlip: (h: Habit, day: string) => void;
  onLog: (id: string, day: string) => void; onTimer: (id: string) => void; onOpen: (id: string) => void; onAdd: () => void; onEndBreak: () => void;
};

// What to do today, or on the past day picked in the strip.
export function Today({ game, habits, today, day, timer, onDay, onCount, onSlip, onLog, onTimer, onOpen, onAdd, onEndBreak }: Props) {
  const active = habits.filter(h => h.done.includes(day) || (h.created <= day && !isPaused(h, day))), due = active.filter(h => isDue(h, day)), here = day === today, resting = breakFrom(habits);
  // At the end: days off, and habits to stop. A habit for any day stays put when a tick makes it count.
  const off = active.filter(h => stops(h, day) || (!isDue(h, day) && !timesOn(h, day)));
  const row = (h: Habit) => stops(h, day) ? <Quit habit={h} day={day} today={today} game={game} onSlip={() => onSlip(h, day)} onOpen={() => onOpen(h.id)} /> : (
    <Line
      habit={h}
      day={day}
      today={today}
      game={game}
      timer={timer?.id === h.id ? timer : null}
      onCount={n => onCount(h, day, n)}
      onLog={() => onLog(h.id, day)}
      onTimer={() => onTimer(h.id)}
      onOpen={() => onOpen(h.id)}
    />
  );
  return (
    <Screen>
      {!here && (
        <View style={s.past}>
          <Text style={ts.title} accessibilityRole="header">{day === addDays(today, -1) ? tr('Yesterday') : dateText(day, { weekday: 'long', day: 'numeric', month: 'short' })}</Text>
          <Text style={ts.body}>{tr('Tick what you did but forgot to mark. It counts as if you had done it that day.')}</Text>
          <Button kind="ghost" label={tr('Back to today')} onPress={() => onDay(today)} style={s.gap} />
        </View>
      )}
      {here && resting && <Break since={resting} all={game.restToday} today={today} onEnd={onEndBreak} />}
      {[...active.filter(h => !off.includes(h)), ...off].map((h, i) => <View key={h.id + day} ref={i ? undefined : spot('habit')}>{row(h)}</View>)}
      {here && <Quest game={game} due={due} quits={active.some(h => stops(h, day))} resting={!!resting} />}
      <View ref={spot('add')} style={s.gap}>
        <Button kind="ghost" icon="add" label={tr('New habit')} onPress={onAdd} />
      </View>
      <Strip habits={habits} today={today} day={day} onDay={onDay} />
    </Screen>
  );
}

// The last weeks, a bar a day. Pick one to fill in what you forgot.
function Strip({ habits, today, day, onDay }: { habits: Habit[]; today: string; day: string; onDay: (day: string) => void }) {
  const [width, setWidth] = useState(0), scroll = useRef<ScrollViewInstance>(null);
  const old = daysBetween(earliest([today, ...habits.flatMap(h => [h.created, h.done[0] ?? today])]), today) + 1;
  const days = history(habits, addDays(today, 1 - Math.min(28, Math.max(7, old))), Math.min(28, Math.max(7, old)));
  const label = (d: Tally) => `${d.day === today ? tr('Today') : dateText(d.day)}, ${d.due ? tr`${d.done} of ${d.due} done` : tr('nothing due')}`;
  return (
    <View ref={spot('strip')} onLayout={e => setWidth(e.nativeEvent.layout.width)} style={s.strip}>
      <Text style={[ts.label, s.stripHead]}>{tr('Forgot one?')}</Text>
      {width > 0 && (
        <ScrollView
          ref={scroll}
          horizontal
          showsHorizontalScrollIndicator={false}
          contentOffset={{ x: (width / 7) * (days.length - 7), y: 0 }} // starts at today; the web needs the scroll below
          onContentSizeChange={() => scroll.current?.scrollToEnd({ animated: false })}
        >
          {days.map(d => {
            const on = d.day === day;
            return (
              <Pressable
                key={d.day}
                onPress={() => {
                  onDay(d.day);
                  spots.scroll?.scrollTo({ y: 0 }); // the habits of that day are at the top
                }}
                style={[s.day, { width: width / 7 }]}
                accessibilityRole="button"
                aria-selected={on}
                accessibilityLabel={label(d)}
              >
                <Meter due={d.due} done={d.done} open={d.day === today} width={32} height={44} />
                <Text style={[s.dayText, on && s.dayOn]}>{d.day === today ? tr('Today|day') : dateText(d.day, { weekday: 'short' })}</Text>
              </Pressable>
            );
          })}
        </ScrollView>
      )}
    </View>
  );
}

function Break({ since, all, today, onEnd }: { since: string; all: boolean; today: string; onEnd: () => void }) {
  const from = since < today ? dateText(since) : tr('today|since');
  return (
    <View style={s.past}>
      {all && <Text style={ts.title} accessibilityRole="header">{tr('On a break')}</Text>}
      <Text style={ts.body}>
        {since > today ? tr('Your break starts tomorrow. From then on nothing costs HP, and your streaks wait.')
          : all ? tr`Since ${from}. Nothing costs HP, and your streaks wait until you end it.` : tr`Your other habits have been on a break since ${from}.`}
      </Text>
      <Button kind="ghost" icon="play" label={tr('End the break')} onPress={onEnd} style={s.gap} />
    </View>
  );
}

function Quest({ game, due, quits, resting }: { game: Game; due: Habit[]; quits: boolean; resting: boolean }) {
  const evening = useNow().getHours() >= 18, { xp, gold, hp } = game.reward, prize = tr`${xp} XP, ${gold} gold and ${hp} HP`;
  if (game.restToday && resting) return <View ref={spot('quest')} />;
  return (
    <View ref={spot('quest')} style={s.quest}>
      <Text style={ts.title} accessibilityRole="header">{game.restToday ? (quits ? tr('Nothing to tick') : tr('Rest day')) : game.left ? tr`${game.left} to go` : tr('Quest cleared')}</Text>
      {game.restToday ? <Text style={ts.body}>{quits ? tr('A day without a slip counts by itself at midnight.') : tr('Nothing is due. Anything you tick anyway still earns XP.')}</Text>
        : !game.left ? <Text style={ts.body}>{tr`You won ${prize}. The next round starts at midnight.`}</Text>
        : evening && game.danger ? <Text style={[ts.body, s.risk]}>{tr`The round ends at midnight. Whatever is left costs you ${game.danger} HP.`}</Text>
        : evening && game.tokens ? <Text style={ts.body}>{tr('Your rest token covers what you leave undone tonight.')}</Text>
        : <Text style={ts.body}>{due.length === 1 ? tr`The round ends at midnight. Win it for ${prize}.` : tr`The round ends at midnight. Finish them all for ${prize}.`}</Text>}
    </View>
  );
}

// A habit to stop isn't ticked with a tap on its bar: that would look like a good thing.
function Quit({ habit: h, day, today, game, onSlip, onOpen }: { habit: Habit; day: string; today: string; game: Game; onSlip: () => void; onOpen: () => void }) {
  const slip = slipped(h, day), { streak } = game.of[h.id];
  const text = slip ? tr('Slipped') : day !== today ? tr('Clean') : streak ? running(h, streak) : tr('Counts at midnight');
  return (
    <Slab title={h.name} text={text} color={HUE[h.stat]} icon={h.icon ?? guess(h.name).icon} k={0} quiet={slip} onPress={onOpen} label={`${h.name}. ${text}. ${tr('Open')}`}>
      <Chip label={tr('I slipped')} on={slip} role="checkbox" tone={C.red} a11y={`${h.name}: ${tr('I slipped')}`} onPress={onSlip} style={[s.slip, !slip && s.slipOff]} />
    </Slab>
  );
}

type LineProps = {
  habit: Habit; day: string; today: string; game: Game; timer: Timer | null; onCount: (n: number) => void; onLog: () => void; onTimer: () => void; onOpen: () => void;
};
function Line({ habit: h, day, today, game, timer, onCount, onLog, onTimer, onOpen }: LineProps) {
  const goal = h.goal ?? 1, value = countOn(h, day), on = h.done.includes(day), { streak, worth } = game.of[h.id], here = day === today;
  const due = isDue(h, day), times = timesOn(h, day), ticks = ticksInWeek(h, day), open = due || (!!times && ticks < times), won = useRef(0), was = useRef(on);
  useEffect(() => {
    if (on && !was.current) won.current = Date.now();
    was.current = on;
  }, [on]);
  const sets = h.workout ? (h.log?.[day] ?? []).reduce((n, e) => n + e.sets.length, 0) : 0;
  // A timer is for today; on a past day a tap just ticks.
  const now = useNow(), timed = here && !on && !!h.minutes, left = timed && timer ? timeLeft(timer, now.getTime()) : 0, week = tr`${ticks} of ${times ?? 0} this week`;
  const facts = [
    left > 0 && timer?.since === undefined && tr('Paused'),
    sets > 0 && (on ? plural(sets, 'set') : tr`${plural(sets, 'set')}, not finished`),
    goal > 1 && !on && `${tr`${value.toLocaleString('en-GB')} of ${goal.toLocaleString('en-GB')}`}${h.unit ? ` ${h.unit}` : ''}`,
    times ? (due && here && !on ? tr`${week}, due today` : week) : !due && tr('Day off'),
    here && (streak > 1 ? tr`${streak}-day streak` : goal > 1 || times || !due ? '' : streak ? tr('Streak started') : tr('Starts a streak')),
    here && on && `+${worth} XP`,
  ].filter(Boolean).join(', ');
  const boost = here && open && !on && h.stat === game.boss.weak && game.boss.max > 0 && !game.boss.won, minus = goal > 1 && value > 0 && !on;
  const mark: IconName | 'empty' = timed ? (left && timer?.since !== undefined ? 'timer-outline' : 'play') : h.workout ? 'pencil' : goal > 1 ? 'add' : 'empty';
  const press = () => {
    if (timed) return onTimer();
    if (h.workout && !on) return onLog();
    if (on && Date.now() - won.current < 800) return; // one tap too many while counting up shouldn't take it all back
    onCount(on ? 0 : goal > 1 ? Math.min(goal, value + stepOf(goal)) : 1);
  };
  return (
    <Slab
      title={h.name}
      text={facts}
      color={HUE[h.stat]}
      icon={h.icon ?? guess(h.name).icon}
      note={boost ? tr('double damage').replace(/ /g, '\u00a0') : undefined}
      k={left ? Math.max(0, 1 - left / (h.minutes! * 60_000)) : value / goal}
      on={on}
      wave={goal > 1}
      right={left ? tr`${Math.ceil(left / 60_000)} min` : undefined}
      mark={mark}
      quiet={!open}
      onPress={press}
      onLongPress={onOpen}
      role={timed || (h.workout && !on) ? 'button' : 'checkbox'}
      mixed={value > 0}
      label={`${timed ? tr`Open the timer of ${h.name}` : h.workout && !on ? tr`Log ${h.name}` : goal > 1 ? tr`${h.name}, ${value} of ${goal}. ${on ? tr('Clear') : tr`Add ${stepOf(goal)}`}` : h.name}. ${facts}${boost ? `, ${tr('double damage')}` : ''}`}
    >
      {minus && <View style={s.minus}><RoundButton icon="remove" label={tr`Take ${stepOf(goal)} off ${h.name}`} onPress={() => onCount(Math.max(0, value - stepOf(goal)))} /></View>}
    </Slab>
  );
}

const makeStyles = () => StyleSheet.create({
  past: { marginTop: 14, marginBottom: 26, gap: 4 },
  gap: { marginTop: 14 },
  quest: { marginTop: 20, gap: 3 },
  risk: { color: C.red, fontFamily: F.semi },

  strip: { marginTop: 34, marginHorizontal: -6 },
  stripHead: { marginLeft: 6, marginBottom: 4 },
  day: { alignItems: 'center', paddingVertical: 8, gap: 8 },
  dayText: { fontFamily: F.semi, fontSize: 13, lineHeight: 20, paddingHorizontal: 6, color: C.ink3 },
  dayOn: { borderRadius: 10, backgroundColor: C.led, color: C.ledInk },
  slip: { alignSelf: 'center', marginRight: 12 },
  slipOff: { backgroundColor: C.line },
  minus: { alignSelf: 'center', marginRight: 10 },
});
let s = makeStyles();
onPaint(() => (s = makeStyles()));

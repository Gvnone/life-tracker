import { useEffect, useRef, useState } from 'react';
import { Pressable, ScrollView, type ScrollViewInstance, StyleSheet, Text, View } from 'react-native';
import { LedIcon } from '../board';
import {
  addDays, breakFrom, countOn, daysBetween, earliest, type Game, type Habit, history, isDue, isPaused, slipped, STATS, stepOf, stops, type Tally, ticksInWeek, timeLeft, type Timer, timesOn,
} from '../habits';
import { dateText, tr } from '../lang';
import { guess } from '../presets';
import { C, F, onPaint, STAT_INK } from '../theme';
import { Button, Chip, Float, Icon, Lamp, plural, Press, RoundButton, Row, Screen, spot, Stack, ts, useNow } from '../ui';
import { running } from './Habits';

type Props = {
  game: Game; habits: Habit[]; today: string; day: string; timer: Timer | null; onDay: (day: string) => void; onCount: (h: Habit, day: string, n: number) => void; onSlip: (h: Habit, day: string) => void;
  onLog: (id: string, day: string) => void; onTimer: (id: string) => void; onOpen: (id: string) => void; onAdd: () => void; onEndBreak: () => void;
};

// What to do today, or on the past day picked in the strip.
export function Today({ game, habits, today, day, timer, onDay, onCount, onSlip, onLog, onTimer, onOpen, onAdd, onEndBreak }: Props) {
  const active = habits.filter(h => h.done.includes(day) || (h.created <= day && !isPaused(h, day))), due = active.filter(h => isDue(h, day));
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
      <Plates game={game} />
      <Strip habits={habits} today={today} day={day} onDay={onDay} />
      <Quest game={game} due={due} quits={active.some(h => stops(h, day))} resting={breakFrom(habits)} today={today} day={day} onDay={onDay} onEndBreak={onEndBreak} />
      {[...active.filter(h => !off.includes(h)), ...off].map((h, i) => <View key={h.id + day} ref={i ? undefined : spot('habit')}>{row(h)}</View>)}
      <View ref={spot('add')}>
        <Press onPress={onAdd} style={s.add} scale={0.98} accessibilityRole="button" accessibilityLabel={tr('New habit')}>
          <Icon name="add" size={22} color={C.led} />
          <Text style={s.addText}>{tr('New habit')}</Text>
        </Press>
      </View>
    </Screen>
  );
}

// The two of you on the board, in words.
function Plates({ game }: { game: Game }) {
  const { boss } = game;
  return (
    <View style={s.plates}>
      <View style={s.grow}>
        <Text style={ts.label}>{game.class ? tr`Level ${game.level} ${tr(game.class)}` : tr`Level ${game.level}`}</Text>
        <Text style={ts.small}>{tr`${game.hp} of ${game.max} HP`}</Text>
        <Text style={ts.small}>{tr`${game.next - game.into} XP to go`}</Text>
      </View>
      <View style={[s.grow, s.right]}>
        <Text style={ts.label}>{boss.max ? tr(boss.name) : tr('No boss yet')}</Text>
        {boss.max > 0 && !boss.won ? (
          <>
            <Text style={ts.small}>{tr`${boss.hp} of ${boss.max} HP`}</Text>
            <Text style={ts.small}>{tr('Weak to')} <Text style={{ color: STAT_INK[boss.weak], fontFamily: F.semi }}>{tr(STATS[boss.weak]).toLowerCase()}</Text></Text>
          </>
        ) : (
          <>
            {boss.won && <Text style={ts.small}>{tr('Beaten')}</Text>}
            <Text style={ts.small}>{tr('Next one on Monday')}</Text>
          </>
        )}
      </View>
    </View>
  );
}

// The last weeks, a column of LEDs a day. Pick one to fill in what you forgot.
function Strip({ habits, today, day, onDay }: { habits: Habit[]; today: string; day: string; onDay: (day: string) => void }) {
  const [width, setWidth] = useState(0), scroll = useRef<ScrollViewInstance>(null);
  const old = daysBetween(earliest([today, ...habits.flatMap(h => [h.created, h.done[0] ?? today])]), today) + 1;
  const days = history(habits, addDays(today, 1 - Math.min(28, Math.max(7, old))), Math.min(28, Math.max(7, old)));
  const tall = Math.min(46, 10 * Math.max(2, ...days.map(d => d.due)));
  const label = (d: Tally) => `${d.day === today ? tr('Today') : dateText(d.day)}, ${d.due ? tr`${d.done} of ${d.due} done` : tr('nothing due')}`;
  return (
    <View ref={spot('strip')} onLayout={e => setWidth(e.nativeEvent.layout.width)} style={s.strip}>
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
                onPress={() => onDay(d.day)}
                style={[s.day, { width: width / 7 }, on && s.dayOn]}
                accessibilityRole="button"
                aria-selected={on}
                accessibilityLabel={label(d)}
              >
                <Stack due={d.due} done={d.done} height={tall} />
                <Text style={[s.dayText, on && { color: C.ink }]}>{d.day === today ? tr('Today|day') : dateText(d.day, { weekday: 'short' })}</Text>
              </Pressable>
            );
          })}
        </ScrollView>
      )}
    </View>
  );
}

type QuestProps = { game: Game; due: Habit[]; quits: boolean; resting?: string; today: string; day: string; onDay: (day: string) => void; onEndBreak: () => void };
function Quest({ game, due, quits, resting, today, day, onDay, onEndBreak }: QuestProps) {
  const now = useNow();
  if (day !== today) {
    return (
      <View style={s.quest}>
        <View style={s.questTop}>
          <Text style={[ts.title, s.grow]} accessibilityRole="header">{day === addDays(today, -1) ? tr('Yesterday') : dateText(day, { weekday: 'long', day: 'numeric', month: 'short' })}</Text>
          <Press onPress={() => onDay(today)} style={s.back} accessibilityRole="button" accessibilityLabel={tr('Back to today')}>
            <Text style={s.backText}>{tr('Back to today')}</Text>
          </Press>
        </View>
        <Text style={ts.body}>{tr('Tick what you did but forgot to mark. It counts as if you had done it that day.')}</Text>
      </View>
    );
  }
  const [y, m, d] = today.split('-').map(Number), minutes = Math.max(0, Math.ceil((new Date(y, m - 1, d + 1).getTime() - now.getTime()) / 60_000));
  const time = minutes >= 60 ? tr`${Math.floor(minutes / 60)} h ${minutes % 60} min` : tr`${minutes} min`;
  const evening = now.getHours() >= 18, { xp, gold, hp } = game.reward, prize = tr`${xp} XP, ${gold} gold and ${hp} HP`;
  const since = resting && resting < today ? dateText(resting) : tr('today|since');
  return (
    <View ref={spot('quest')} style={s.quest}>
      <View style={s.questTop}>
        <Text style={[ts.title, s.grow]} accessibilityRole="header">{game.restToday ? (resting ? tr('On a break') : quits ? tr('Nothing to tick') : tr('Rest day')) : game.left ? tr`${game.left} to go` : tr('Quest cleared')}</Text>
        {game.left > 0 && <Text style={ts.small}>{tr`${time} left`}</Text>}
      </View>
      {game.restToday ? !resting && <Text style={ts.body}>{quits ? tr('A day without a slip counts by itself at midnight.') : tr('Nothing is due. Anything you tick anyway still earns XP.')}</Text>
        : !game.left ? <Text style={ts.body}>{tr`Worth ${prize}. The next one starts in ${time}.`}</Text>
        : evening && game.danger ? <Text style={[ts.body, { color: C.hp }]}>{tr`What you leave undone costs ${game.danger} HP at midnight.`}</Text>
        : evening && game.tokens ? <Text style={ts.body}>{tr('Your rest token covers what you leave undone tonight.')}</Text>
        : <Text style={ts.body}>{due.length === 1 ? tr`Do it for ${prize}.` : tr`Finish them all for ${prize}.`}</Text>}
      {resting && (
        <>
          <Text style={ts.body}>
            {resting > today ? tr('Your break starts tomorrow. From then on nothing costs HP, and your streaks wait.')
              : game.restToday ? tr`Since ${since}. Nothing costs HP, and your streaks wait until you end it.`
              : tr`Your other habits have been on a break since ${since}.`}
          </Text>
          <Button kind="ghost" icon="play" label={tr('End the break')} onPress={onEndBreak} style={s.end} />
        </>
      )}
    </View>
  );
}

// A habit to stop has no lamp: a tap there would look like a good thing.
function Quit({ habit: h, day, today, game, onSlip, onOpen }: { habit: Habit; day: string; today: string; game: Game; onSlip: () => void; onOpen: () => void }) {
  const slip = slipped(h, day), { streak } = game.of[h.id];
  const text = slip ? tr('Slipped') : day !== today ? tr('Clean') : streak ? running(h, streak) : tr('Counts at midnight');
  return (
    <Row
      art={<LedIcon name={h.icon ?? guess(h.name).icon} color={STAT_INK[h.stat]} size={38} dim={slip ? 0.35 : 1} unlit={false} />}
      title={h.name}
      text={text}
      onPress={onOpen}
      label={`${h.name}. ${text}. ${tr('Open')}`}
      right={<Chip label={tr('I slipped')} on={slip} role="checkbox" tone={C.hp} a11y={`${h.name}: ${tr('I slipped')}`} onPress={onSlip} />}
    />
  );
}

type LineProps = {
  habit: Habit; day: string; today: string; game: Game; timer: Timer | null; onCount: (n: number) => void; onLog: () => void; onTimer: () => void; onOpen: () => void;
};
function Line({ habit: h, day, today, game, timer, onCount, onLog, onTimer, onOpen }: LineProps) {
  const goal = h.goal ?? 1, value = countOn(h, day), on = h.done.includes(day), { streak, worth } = game.of[h.id], here = day === today;
  const [xp, setXp] = useState(0), was = useRef(on), due = isDue(h, day), times = timesOn(h, day), ticks = ticksInWeek(h, day), open = due || (!!times && ticks < times);
  useEffect(() => {
    if (on && !was.current && here) setXp(n => n + 1);
    was.current = on;
  }, [on, here]);
  const sets = h.workout ? (h.log?.[day] ?? []).reduce((n, e) => n + e.sets.length, 0) : 0;
  // A timer is for today; on a past day the lamp just ticks.
  const now = useNow(), timed = here && !on && !!h.minutes, left = timed && timer ? timeLeft(timer, now.getTime()) : 0;
  const week = tr`${ticks} of ${times ?? 0} this week`;
  const facts = [
    left > 0 && (timer?.since === undefined ? tr`Paused, ${Math.ceil(left / 60_000)} min left` : tr`${Math.ceil(left / 60_000)} min left`),
    sets > 0 && (on ? plural(sets, 'set') : tr`${plural(sets, 'set')}, not finished`),
    goal > 1 && `${tr`${value.toLocaleString('en-GB')} of ${goal.toLocaleString('en-GB')}`}${h.unit ? ` ${h.unit}` : ''}`,
    times ? (due && here && !on ? tr`${week}, due today` : week) : !due && tr('Day off'),
    here && (streak > 1 ? tr`${streak}-day streak` : goal > 1 || times || !due ? '' : streak ? tr('Streak started') : tr('Starts a streak')),
  ].filter(Boolean).join(', ');
  const boost = here && open && !on && h.stat === game.boss.weak && game.boss.max > 0 && !game.boss.won;
  return (
    <Row
      art={<LedIcon name={h.icon ?? guess(h.name).icon} color={STAT_INK[h.stat]} size={38} dim={on ? 1 : 0.5} unlit={false} />}
      title={h.name}
      text={boost ? <>{facts}{facts && ', '}<Text style={{ color: STAT_INK[h.stat] }}>{tr('double damage').replace(/ /g, '\u00a0')}</Text></> : facts}
      quiet={!open && !on}
      onPress={onOpen}
      label={`${h.name}. ${facts}${boost ? `, ${tr('double damage')}` : ''}. ${tr('Open')}`}
      right={
        <>
          {goal > 1 && value > 0 && <RoundButton icon="remove" label={tr`Take ${stepOf(goal)} off ${h.name}`} onPress={() => onCount(Math.max(0, value - stepOf(goal)))} />}
          <View>
            <Lamp
              on={on}
              value={left ? 16 * Math.max(0, 1 - left / (h.minutes! * 60_000)) : value}
              goal={left ? 16 : goal}
              icon={timed ? (left && timer?.since !== undefined ? 'timer-outline' : 'play') : undefined}
              label={timed ? tr`Open the timer of ${h.name}` : h.workout && !on ? tr`Log ${h.name}` : goal > 1 ? tr`${h.name}, ${value} of ${goal}. ${on ? tr('Clear') : tr`Add ${stepOf(goal)}`}` : h.name}
              onPress={() => (timed ? onTimer() : h.workout && !on ? onLog() : onCount(on ? 0 : goal > 1 ? Math.min(goal, value + stepOf(goal)) : 1))}
            />
            {xp > 0 && <Float key={xp} text={`+${worth} XP`} style={s.xp} />}
          </View>
        </>
      }
    />
  );
}

const makeStyles = () => StyleSheet.create({
  grow: { flex: 1 },
  right: { alignItems: 'flex-end' },
  plates: { flexDirection: 'row', gap: 16 },

  strip: { marginTop: 18, marginHorizontal: -6 },
  day: { alignItems: 'center', paddingTop: 10, paddingBottom: 8, gap: 8, borderRadius: 16 },
  dayOn: { backgroundColor: C.raised },
  dayText: { fontFamily: F.medium, fontSize: 13, lineHeight: 17, color: C.ink3 },

  quest: { marginTop: 20, marginBottom: 8, gap: 4 },
  questTop: { flexDirection: 'row', alignItems: 'baseline', gap: 12 },
  end: { marginTop: 12 },
  back: { height: 44, justifyContent: 'center', paddingLeft: 12 },
  backText: { fontFamily: F.bold, fontSize: 15, color: C.led },

  xp: { right: 64, top: 18, width: 90, alignItems: 'flex-end' },
  add: { flexDirection: 'row', alignItems: 'center', gap: 25, height: 66, paddingLeft: 11 },
  addText: { fontFamily: F.semi, fontSize: 16.5, color: C.led },
});
let s = makeStyles();
onPaint(() => (s = makeStyles()));

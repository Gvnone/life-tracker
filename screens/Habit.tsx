import { useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, type TextInputInstance, View } from 'react-native';
import { LedIcon } from '../board';
import {
  addDays, countOn, type Draft, EVERY_DAY, exercises, type Game, type Habit, history, isDue, isMinutes, isPaused, liftText, rate, slipped, span, STAT_KEYS, STATS, type Stat, stops, weekday,
} from '../habits';
import { dateText, DAY_NAMES, dayName, tr } from '../lang';
import { guess, minutesIn, PICKS, type Preset } from '../presets';
import { C, F, glow, onPaint, STAT_INK, statHint } from '../theme';
import { Button, Chip, Days, Field, plural, RoundButton, Sheet, Trend, ts } from '../ui';
import { schedule } from './Habits';

type Props = {
  habit: Habit; game: Game; today: string; onDay: (day: string) => void; onLog?: () => void; onTimer?: () => void; onEdit: () => void; onPause: () => void; onFinish: () => void; onClose: () => void;
};

// One habit: its month, its numbers and what you can do with it.
export function HabitSheet({ habit: h, game, today, onDay, onLog, onTimer, onEdit, onPause, onFinish, onClose }: Props) {
  const [month, setMonth] = useState(today.slice(0, 7)), { streak, best } = game.of[h.id], paused = isPaused(h, today);
  const share = rate(history([h], addDays(today, -30), 30)), first = `${month}-01`;
  const turn = (by: number) => setMonth(addDays(first, by > 0 ? 31 : -1).slice(0, 7));
  const days = span(first, 31).filter(d => d.startsWith(month));
  const [shown, setShown] = useState(''), lifts = h.workout ? exercises(h).sort((a, b) => b.days.length - a.days.length) : [];
  const slips = h.slips?.length ?? 0;
  const facts: [value: string, label: string][] = [
    [String(streak), h.stop ? (streak === 1 ? tr('day clean') : tr('days clean')) : tr('day streak')], [String(best), tr('best streak')], [share === null ? '–' : `${share}%`, tr('last 30 days')],
    h.stop ? [String(slips), slips === 1 ? tr('slip') : tr('slips')] : [String(h.done.length), h.done.length === 1 ? tr('time done') : tr('times done')],
  ];
  return (
    <Sheet
      title={h.name}
      onClose={onClose}
      left={<LedIcon name={h.icon ?? guess(h.name).icon} color={STAT_INK[h.stat]} size={40} unlit={false} />}
      right={<RoundButton icon="pencil" label={tr`Edit ${h.name}`} onPress={onEdit} />}
    >
      {close => (
        <>
          <Text style={ts.body}>
            {h.finished ? tr('Finished. It keeps its XP and its streak.') : paused ? tr('Paused. Your streak waits until you resume it.') : tr`${schedule(h)}. Trains ${tr(STATS[h.stat]).toLowerCase()}.`}
            {(h.goal ?? 1) > 1 && ` ${tr`The goal is ${`${h.goal!.toLocaleString('en-GB')}${h.unit ? ` ${h.unit}` : ''}`} a day.`}`}
            {!!h.minutes && ` ${tr`The timer runs for ${plural(h.minutes, 'minute')}.`}`}
          </Text>
          <View style={s.facts}>
            {facts.map(([value, label]) => (
              <View key={label} style={s.fact} accessible accessibilityLabel={`${value} ${label}`}>
                <Text style={ts.number}>{value}</Text>
                <Text style={[ts.small, s.center]}>{label}</Text>
              </View>
            ))}
          </View>

          {onLog && <Button label={h.done.includes(today) ? tr('Today’s workout') : tr('Log today’s workout')} onPress={onLog} style={s.log} />}
          {onTimer && <Button label={tr('Open the timer')} icon="timer-outline" onPress={onTimer} style={s.log} />}
          {lifts.map(({ name, best, days }) => {
            const open = shown === name, trend = days.slice(-10).map(d => (best.kg ? d.top.kg : d.top.reps));
            return (
              <View key={name} style={s.lift}>
                <Pressable onPress={() => setShown(open ? '' : name)} style={s.liftTop} accessibilityRole="button" aria-expanded={open} accessibilityLabel={tr`${name}. Best ${liftText([best])}. ${plural(days.length, 'workout')}`}>
                  <View style={s.grow}>
                    <Text style={ts.name}>{name}</Text>
                    <Text style={ts.small}>{tr`Best ${liftText([best])}`}</Text>
                  </View>
                  {trend.length > 1 && <Trend values={trend} color={STAT_INK[h.stat]} />}
                </Pressable>
                {open && days.slice(-8).reverse().map(d => (
                  <View key={d.day} style={s.past}>
                    <Text style={[ts.small, s.when]}>{dateText(d.day, { day: 'numeric', month: 'short' })}</Text>
                    <Text style={[ts.small, s.grow, { color: C.ink }]}>{liftText(d.sets)}</Text>
                    {d.record && <Text style={[ts.small, { color: C.led }]}>{tr('New best')}</Text>}
                  </View>
                ))}
              </View>
            );
          })}

          <View style={[s.monthHead, lifts.length > 0 && s.below]}>
            <RoundButton icon="chevron-back" label={tr('Month before')} onPress={() => turn(-1)} />
            <Text style={ts.name}>{dateText(first, { month: 'long', year: 'numeric' })}</Text>
            <RoundButton icon="chevron-forward" label={tr('Month after')} onPress={() => turn(1)} disabled={month >= today.slice(0, 7)} />
          </View>
          <View style={s.grid}>
            {DAY_NAMES.map((n, i) => <Text key={n} style={[ts.small, s.cell, s.center]} aria-hidden>{dayName(i, 1)}</Text>)}
            {Array.from({ length: weekday(first) }, (_, i) => <View key={i} style={s.cell} />)}
            {days.map(d => {
              const on = h.done.includes(d), some = !on && countOn(h, d) > 0, later = d > today, auto = stops(h, d), slip = auto && slipped(h, d), rest = isPaused(h, d), due = (auto ? !rest : isDue(h, d)) && d >= h.created;
              return (
                <Pressable
                  key={d}
                  onPress={() => onDay(d)}
                  disabled={later || (auto && rest)}
                  style={s.cell}
                  accessibilityRole="checkbox"
                  aria-checked={on ? true : some ? 'mixed' : false}
                  accessibilityLabel={slip ? `${dateText(d)}, ${tr('Slipped')}` : dateText(d)}
                >
                  <View style={[s.lamp, due && !later && s.lampDue, some && s.lampSome, on && s.lampOn, d === today && !on && s.lampToday, slip && s.lampSlip]}>
                    <Text style={[s.date, (later || !due) && { color: C.ink3 }, later && s.faint, on && { color: C.ledInk }]}>{Number(d.slice(8))}</Text>
                  </View>
                </Pressable>
              );
            })}
          </View>
          <Text style={[ts.small, s.center]}>{h.stop ? tr('Tap a day you slipped.') : h.workout ? tr('Tap a day for its workout.') : tr('Tap a day to fix it.')}</Text>
          <View style={s.breaks}>
            <Button kind="ghost" icon={paused ? 'play' : 'pause'} label={h.finished ? tr('Start again') : paused ? tr('Resume') : tr('Pause for a while')} onPress={onPause} />
            {!h.finished && (
              <Button
                kind="ghost"
                icon="flag-outline"
                label={tr('Finish this habit')}
                onPress={() => {
                  onFinish();
                  close();
                }}
              />
            )}
          </View>
        </>
      )}
    </Sheet>
  );
}

type EditorProps = {
  habit?: Habit; ideas: Preset[]; first: boolean; last: boolean; onSave: (draft: Draft) => void; onMove: (by: number) => void; onRemove: () => void; onClose: () => void;
};
// Makes a habit or changes one. The icon and the stat follow the name until you pick them yourself.
export function Editor({ habit, ideas, first, last, onSave, onMove, onRemove, onClose }: EditorProps) {
  const [name, setName] = useState(habit?.name ?? ''), field = useRef<TextInputInstance>(null), hint = guess(name);
  const [icon, setIcon] = useState(habit && (habit.icon ?? guess(habit.name).icon)), [stat, setStat] = useState<Stat | undefined>(habit?.stat);
  const [days, setDays] = useState(habit?.days ?? EVERY_DAY), [goal, setGoal] = useState(habit?.goal ? String(habit.goal) : ''), [unit, setUnit] = useState(habit?.unit ?? '');
  const [loose, setLoose] = useState(!!habit?.times), [times, setTimes] = useState(habit?.times ?? 3);
  const [kind, setKind] = useState(habit?.stop ? 'stop' : habit?.workout ? 'workout' : habit?.minutes ? 'timer' : habit?.goal ? 'count' : 'once'), counted = kind === 'count', number = Math.floor(Number(goal.replace(/\D/g, '')));
  const [mins, setMins] = useState(String(habit?.minutes ?? '')), timed = kind === 'timer', quits = kind === 'stop', minutes = Number(mins.replace(/\D/g, ''));
  const mine = icon ?? hint.icon, trains = stat ?? hint.stat, ready = !!name.trim() && (!counted || (number > 1 && number <= 1_000_000)) && (!timed || isMinutes(minutes));
  const pick = (p: Preset) => {
    setName(p.name);
    setDays(p.days ?? EVERY_DAY);
    setLoose(!!p.times);
    setTimes(p.times ?? 3);
    setKind(p.stop ? 'stop' : p.workout ? 'workout' : p.minutes ? 'timer' : p.goal ? 'count' : 'once');
    setMins(String(p.minutes ?? ''));
    setGoal(p.goal ? String(p.goal) : '');
    setUnit(p.unit ?? '');
  };
  const save = (close: () => void) => {
    if (!ready) return;
    onSave({ name: name.trim(), stat: trains, icon: mine, days: loose || quits ? EVERY_DAY : days, times: loose && !quits ? times : undefined, goal: counted ? number : undefined, unit: (counted && unit.trim()) || undefined, minutes: timed ? minutes : undefined, workout: kind === 'workout' || undefined, stop: quits || undefined });
    close();
  };
  return (
    <Sheet title={habit ? tr('Edit habit') : tr('New habit')} onClose={onClose} onOpen={() => !habit && field.current?.focus()} left={<LedIcon name={mine} color={STAT_INK[trains]} size={40} />}>
      {close => (
        <View style={s.form}>
          <TextInput
            ref={field}
            style={ts.input}
            value={name}
            onChangeText={setName}
            onSubmitEditing={() => save(close)}
            placeholder={tr('What do you want to keep doing?')}
            placeholderTextColor={C.ink3}
            maxLength={40}
            returnKeyType="done"
            accessibilityLabel={tr('Name')}
          />
          {!name && ideas.length > 0 && (
            <Field label={tr('Or pick one')} hint={tr('You can still change it before you add it.')}>
              <View style={s.chips}>
                {ideas.map(p => <Chip key={p.name} label={p.name} on={false} role="button" onPress={() => pick(p)} />)}
              </View>
            </Field>
          )}

          <Field label={tr('How is it done?')} hint={kind === 'workout' ? tr('You log sets, reps and weight. Finishing ticks it, and a new best hits the boss twice as hard.') : timed ? tr('You start a timer. When the time is up, the habit ticks itself.') : quits ? tr('For something you want to stop. Every day without it counts by itself at midnight, and you only tap when you slipped.') : undefined}>
            <View style={s.chips} accessibilityRole="radiogroup">
              <Chip label={tr('Once')} on={kind === 'once'} onPress={() => setKind('once')} style={s.wide} />
              <Chip label={tr('Counting up')} on={counted} onPress={() => setKind('count')} style={s.wide} />
              <Chip
                label={tr('Timer')}
                on={timed}
                onPress={() => {
                  setKind('timer');
                  if (!mins) setMins(String(minutesIn(name) ?? 10));
                }}
                style={s.wide}
              />
              <Chip label={tr('Workout')} on={kind === 'workout'} onPress={() => setKind('workout')} style={s.wide} />
              <Chip label={tr('Not doing it')} on={quits} onPress={() => setKind('stop')} style={s.wide} />
            </View>
            {timed && (
              <View style={[s.pair, s.middle]}>
                <TextInput style={[ts.input, s.goal]} value={mins} onChangeText={setMins} placeholder="10" placeholderTextColor={C.ink3} keyboardType="number-pad" maxLength={3} accessibilityLabel={tr('Minutes')} />
                <Text style={ts.body}>{minutes === 1 ? tr('minute') : tr('minutes')}{mins && !isMinutes(minutes) ? tr(', from 1 to 600') : ''}</Text>
              </View>
            )}
            {counted && (
              <View style={s.pair}>
                <TextInput style={[ts.input, s.goal]} value={goal} onChangeText={setGoal} placeholder="8" placeholderTextColor={C.ink3} keyboardType="number-pad" maxLength={7} accessibilityLabel={tr('Goal a day')} />
                <TextInput style={[ts.input, s.unit]} value={unit} onChangeText={setUnit} placeholder={tr('glasses, pages, minutes')} placeholderTextColor={C.ink3} maxLength={12} autoCapitalize="none" accessibilityLabel={tr('Of what')} />
              </View>
            )}
          </Field>

          {!quits && (
            <Field label={tr('Which days?')} hint={loose ? tr('Any days you like. It only costs HP once too few days are left.') : undefined}>
              <View style={s.chips} accessibilityRole="radiogroup">
                <Chip label={tr('These days')} on={!loose} onPress={() => setLoose(false)} style={s.grow} />
                <Chip label={tr('Times a week')} on={loose} onPress={() => setLoose(true)} style={s.grow} />
              </View>
              {loose ? (
                <View style={s.times} accessibilityRole="radiogroup">
                  {[1, 2, 3, 4, 5, 6].map(n => <Chip key={n} label={String(n)} on={times === n} a11y={schedule({ times: n })} onPress={() => setTimes(n)} style={s.time} />)}
                </View>
              ) : <Days days={days} onChange={setDays} />}
            </Field>
          )}

          <Field label={tr('What does it train?')} hint={tr`${tr(STATS[trains])} suits ${statHint(trains)}.`}>
            <View style={s.chips} accessibilityRole="radiogroup">
              {STAT_KEYS.map(k => <Chip key={k} label={tr(STATS[k])} on={trains === k} tone={STAT_INK[k]} onPress={() => setStat(k)} />)}
            </View>
          </Field>

          <Field label={tr('Icon')}>
            <View style={s.icons} accessibilityRole="radiogroup">
              {PICKS.map(k => (
                <Pressable key={k} onPress={() => setIcon(k)} style={[s.icon, k === mine && s.iconOn]} accessibilityRole="radio" aria-checked={k === mine} accessibilityLabel={tr(k)}>
                  <LedIcon name={k} color={STAT_INK[trains]} size={30} dim={k === mine ? 1 : 0.5} unlit={false} />
                </Pressable>
              ))}
            </View>
          </Field>

          <Button label={habit ? tr('Save') : tr('Add habit')} disabled={!ready} onPress={() => save(close)} />
          {habit && (
            <View style={s.chips}>
              {!habit.finished && <RoundButton icon="arrow-up" label={tr('Move up')} disabled={first} onPress={() => onMove(-1)} />}
              {!habit.finished && <RoundButton icon="arrow-down" label={tr('Move down')} disabled={last} onPress={() => onMove(1)} />}
              <Button
                kind="danger"
                label={tr('Delete')}
                a11y={tr`Delete ${habit.name} and its ${plural(habit.done.length, 'tick')}`}
                onPress={() => {
                  onRemove();
                  close();
                }}
                style={s.delete}
              />
              {habit.done.length > 0 && !habit.finished && <Text style={ts.small}>{tr('Deleting takes its XP too. To keep that, tap the habit and finish it instead.')}</Text>}
            </View>
          )}
        </View>
      )}
    </Sheet>
  );
}

const makeStyles = () => StyleSheet.create({
  grow: { flex: 1 },
  wide: { flexGrow: 1 },
  center: { textAlign: 'center' },
  faint: { opacity: 0.45 },
  facts: { flexDirection: 'row', marginTop: 20, marginBottom: 18 },
  fact: { flex: 1, alignItems: 'center', gap: 2 },
  log: { marginBottom: 14 },
  lift: { borderBottomWidth: 1, borderColor: C.line },
  liftTop: { flexDirection: 'row', alignItems: 'center', gap: 14, minHeight: 62, paddingVertical: 8 },
  past: { flexDirection: 'row', gap: 12, paddingBottom: 10 },
  when: { width: 52 },
  below: { marginTop: 16 },
  monthHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', marginBottom: 6 },
  cell: { width: `${100 / 7}%`, alignItems: 'center', justifyContent: 'center', paddingVertical: 2 },
  lamp: { width: 42, height: 42, borderRadius: 21, alignItems: 'center', justifyContent: 'center' },
  lampDue: { backgroundColor: C.raised },
  lampSome: { borderWidth: 2, borderColor: C.ledDeep },
  lampOn: { backgroundColor: C.led, boxShadow: `0 0 12px ${glow(0.35)}` },
  lampToday: { borderWidth: 2, borderColor: C.led },
  lampSlip: { borderWidth: 2, borderColor: C.hp },
  date: { fontFamily: F.semi, fontSize: 15, color: C.ink },
  breaks: { marginTop: 16, gap: 10 },

  form: { gap: 24 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  pair: { flexDirection: 'row', gap: 8 },
  middle: { alignItems: 'center' },
  times: { flexDirection: 'row', gap: 5 },
  time: { flex: 1, minWidth: 0, paddingHorizontal: 0 },
  goal: { width: 104 },
  unit: { flex: 1, minWidth: 0 },
  icons: { flexDirection: 'row', flexWrap: 'wrap' },
  icon: { width: `${100 / 6}%`, height: 54, alignItems: 'center', justifyContent: 'center', borderRadius: 16 },
  iconOn: { backgroundColor: C.raised },
  delete: { flex: 1, height: 44 },
});
let s = makeStyles();
onPaint(() => (s = makeStyles()));

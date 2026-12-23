import { useState } from 'react';
import { StyleSheet, Text, TextInput, View } from 'react-native';
import { LedIcon } from '../board';
import { beats, exercises, type Habit, isKg, isReps, type Lift, liftText, topSet } from '../habits';
import { guess, LIFTS } from '../presets';
import { C, F, onPaint, STAT_INK } from '../theme';
import { Button, Chip, dateText, Field, plural, RoundButton, Sheet, ts } from '../ui';

const same = (a: string) => (b: string) => a.toLowerCase() === b.toLowerCase();
type Props = { habit: Habit; day: string; today: string; onSets: (name: string, sets: Lift[]) => void; onDone: (done: boolean) => void; onClose: () => void };

// One day's workout. It starts with the exercises of last time; every set is saved the moment you add or change it.
export function Workout({ habit: h, day, today, onSets, onDone, onClose }: Props) {
  const log = h.log?.[day] ?? [], past = exercises(h, day), before = past.flatMap(e => e.days.map(d => d.day)).sort().pop();
  // Kept as it opened, so nothing moves under your finger while you add sets.
  const [names, setNames] = useState(() => {
    const now = log.map(e => e.name), last = past.filter(e => e.days.some(d => d.day === before)).map(e => e.name);
    return [...now, ...last.filter(n => !now.some(same(n)))];
  });
  const [own, setOwn] = useState(''), done = h.done.includes(day), sets = log.reduce((n, e) => n + e.sets.length, 0);
  const more = [...exercises(h).map(e => e.name), ...LIFTS].filter((n, i, all) => all.findIndex(same(n)) === i && !names.some(same(n))).slice(0, 8);
  const add = (name: string) => {
    if (name.trim() && !names.some(same(name.trim()))) setNames([...names, name.trim()]);
    setOwn('');
  };
  return (
    <Sheet title={h.name} onClose={onClose} left={<LedIcon name={h.icon ?? guess(h.name).icon} color={STAT_INK[h.stat]} size={40} unlit={false} />}>
      {close => (
        <View style={s.form}>
          <Text style={ts.body}>{day === today ? 'Add each set when you have done it. It is saved right away.' : `What you did on ${dateText(day)}.`}</Text>
          {names.map(name => {
            const mine = log.find(e => same(name)(e.name))?.sets ?? [], old = past.find(e => same(name)(e.name)), last = old?.days[old.days.length - 1].sets;
            const put = (next: Lift[]) => onSets(name, next), record = !!old && mine.length > 0 && beats(topSet(mine), old.best);
            return (
              <View key={name}>
                <View style={s.top}>
                  <Text style={[ts.name, s.grow]} accessibilityRole="header">{name}</Text>
                  {record && <Text style={s.record}>New best</Text>}
                </View>
                <Text style={ts.small}>{last ? `Last time ${liftText(last)}. Best ${liftText([old!.best])}.` : 'Your first time. Leave the weight at 0 for your own body.'}</Text>
                {mine.map((set, i) => (
                  // The count is in the key, so the fields start over when a set above them goes.
                  <View key={`${mine.length}.${i}`} style={s.set}>
                    <Text style={s.no}>{i + 1}</Text>
                    <Amount value={set.kg} ok={isKg} label={`${name}, set ${i + 1}, weight in kilos`} onValue={kg => put(mine.map((x, j) => (j === i ? { ...x, kg } : x)))} />
                    <Text style={[ts.small, s.unit]}>kg ×</Text>
                    <Amount value={set.reps} ok={isReps} label={`${name}, set ${i + 1}, reps`} onValue={reps => put(mine.map((x, j) => (j === i ? { ...x, reps } : x)))} />
                    <Text style={[ts.small, s.unit]}>reps</Text>
                    <View style={s.grow} />
                    <RoundButton icon="close" label={`Remove set ${i + 1} of ${name}`} onPress={() => put(mine.filter((_, j) => j !== i))} />
                  </View>
                ))}
                <Button
                  kind="ghost"
                  icon="add"
                  label="Add set"
                  a11y={`Add a set of ${name}`}
                  onPress={() => put([...mine, last?.[mine.length] ?? mine[mine.length - 1] ?? { kg: 0, reps: 10 }])}
                  style={s.add}
                />
              </View>
            );
          })}

          <Field label={names.length ? 'Another exercise' : 'What did you do first?'}>
            <View style={s.chips}>
              {more.map(n => <Chip key={n} label={n} on={false} role="button" onPress={() => add(n)} />)}
            </View>
            <View style={s.own}>
              <TextInput
                style={[ts.input, s.grow]}
                value={own}
                onChangeText={setOwn}
                onSubmitEditing={() => add(own)}
                placeholder="Something else"
                placeholderTextColor={C.ink3}
                maxLength={40}
                returnKeyType="done"
                accessibilityLabel="Another exercise"
              />
              <RoundButton icon="add" label="Add this exercise" disabled={!own.trim()} onPress={() => add(own)} />
            </View>
          </Field>

          <Button
            label={done ? 'Close' : sets ? `Finish with ${plural(sets, 'set')}` : 'Tick it without sets'}
            onPress={() => {
              if (!done) onDone(true);
              close();
            }}
          />
          {done && <Button kind="ghost" label="Take the tick back" onPress={() => onDone(false)} />}
        </View>
      )}
    </Sheet>
  );
}

// A number you can type over. What isn't one is left out, and gone once you leave the field.
function Amount({ value, ok, label, onValue }: { value: number; ok: (n: number) => boolean; label: string; onValue: (n: number) => void }) {
  const [text, setText] = useState(String(value));
  return (
    <TextInput
      style={[ts.input, s.amount]}
      value={text}
      onChangeText={t => {
        const n = Number(t.replace(',', '.')); // a Belgian keyboard has no point
        setText(t);
        if (t.trim() && ok(n)) onValue(n);
      }}
      onBlur={() => setText(String(value))}
      selectTextOnFocus
      keyboardType={ok(0.5) ? 'decimal-pad' : 'number-pad'}
      maxLength={6}
      accessibilityLabel={label}
    />
  );
}

const makeStyles = () => StyleSheet.create({
  grow: { flex: 1, minWidth: 0 },
  form: { gap: 26 },
  top: { flexDirection: 'row', alignItems: 'baseline', gap: 10 },
  record: { fontFamily: F.bold, fontSize: 14, color: C.led },
  set: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 10 },
  no: { width: 16, fontFamily: F.dot, fontSize: 19, color: C.ink3 },
  amount: { width: 68, minWidth: 0, flexShrink: 1, height: 48, paddingHorizontal: 4, textAlign: 'center' },
  unit: { flexShrink: 0 },
  add: { height: 46, marginTop: 12 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  own: { flexDirection: 'row', alignItems: 'center', gap: 10 },
});
let s = makeStyles();
onPaint(() => (s = makeStyles()));

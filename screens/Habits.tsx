import { useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, type TextInputInstance, View } from 'react-native';
import { bestStreak, currentStreak, type Habit, isDue, type Stat, STATS, weeks } from '../habits';
import { C, F, onPaint, STAT_HINT, STAT_INK } from '../theme';
import { Button, Card, Chip, Days, Icon, Press, Screen, Sheet, Tag, Title, ts } from '../ui';

const WEEKS = 12;
const EVERY_DAY = [0, 1, 2, 3, 4, 5, 6];
const STAT_KEYS = Object.keys(STATS) as Stat[];
// One tap fills in the name and the stat it trains.
const IDEAS: [string, Stat][] = [
  ['Workout', 'STR'], ['Walk 8,000 steps', 'AGI'], ['Sleep by 23:00', 'VIT'], ['Read 10 pages', 'INT'], ['Dutch practice', 'INT'], ['Meditate 5 min', 'WIS'],
];

type Props = {
  habits: Habit[]; today: string; rest: Set<string>; onTick: (id: string, day: string) => void; onAdd: () => void; onEdit: (id: string) => void;
};

// Every habit's last 12 weeks as a grid of dots; tap one to fix that day.
export function Habits({ habits, today, rest, onTick, onAdd, onEdit }: Props) {
  return (
    <Screen>
      <Title kicker={`Last ${WEEKS} weeks`} title="Habits" />
      {habits.length === 0 && (
        <Card>
          <Text style={ts.body}>No habits yet. Add one and its last {WEEKS} weeks show up here as a grid of dots.</Text>
        </Card>
      )}
      {habits.map(h => (
        <Record key={h.id} habit={h} today={today} rest={rest} onTick={day => onTick(h.id, day)} onEdit={() => onEdit(h.id)} />
      ))}
      <Button kind="ghost" icon="add" label="New habit" onPress={onAdd} />
      {habits.length > 0 && (
        <Text style={ts.hint}>Tap a dot to fix a past day. The pencil renames a habit, changes its stat or days, moves or deletes it.</Text>
      )}
    </Screen>
  );
}

type RecordProps = { habit: Habit; today: string; rest: Set<string>; onTick: (day: string) => void; onEdit: () => void };
function Record({ habit, today, rest, onTick, onEdit }: RecordProps) {
  const done = new Set(habit.done);
  const streak = currentStreak(habit.done, today, habit.days, rest);
  return (
    <Card>
      <View style={s.top}>
        <View style={s.grow}>
          <Text style={[ts.name, s.name]} numberOfLines={1}>{habit.name}</Text>
          <View style={s.meta}>
            <Tag stat={habit.stat} />
            <Text style={s.metaText}>
              {streak ? `${streak}-day streak` : 'No streak'} · best {bestStreak(habit.done, habit.days, rest)}
            </Text>
          </View>
        </View>
        <Press onPress={onEdit} style={s.edit} scale={0.9} accessibilityRole="button" accessibilityLabel={`Edit ${habit.name}`}>
          <Icon name="create-outline" size={19} color={C.ink2} />
        </Press>
      </View>
      <View style={s.grid}>
        {weeks(today, WEEKS).map(week => (
          <View key={week[0]} style={s.col}>
            {week.map(day => {
              if (day > today) return <View key={day} style={s.dot} />;
              const off = !isDue(habit, day), token = rest.has(day), on = done.has(day);
              return (
                <Pressable
                  key={day}
                  onPress={() => onTick(day)}
                  style={[s.dot, s.dotOff, on ? s.dotOn : (off || token) && s.dotRest, day === today && s.today]}
                  accessibilityRole="checkbox"
                  aria-checked={on}
                  accessibilityLabel={`${habit.name}, ${day}${off ? ', day off' : token ? ', rest token' : ''}`}
                />
              );
            })}
          </View>
        ))}
      </View>
      <View style={s.legend}>
        <Text style={s.legendText}>{WEEKS} weeks ago</Text>
        <Text style={s.legendText}>This week</Text>
      </View>
    </Card>
  );
}

type SheetProps = {
  habit?: Habit; first?: boolean; last?: boolean; onSave: (name: string, stat: Stat, days: number[]) => void; onMove?: (by: number) => void;
  onRemove?: (then: () => void) => void; onClose: () => void;
};
// Adds a habit, or edits one: its name, the stat it trains, its days, its place in the list. Nothing changes until Save.
export function HabitSheet({ habit, first, last, onSave, onMove, onRemove, onClose }: SheetProps) {
  const [editing] = useState(!!habit); // stays the same while a deleted habit's sheet slides away
  const [name, setName] = useState(habit?.name ?? '');
  const [stat, setStat] = useState<Stat>(habit?.stat ?? 'STR');
  const [days, setDays] = useState(habit?.days ?? EVERY_DAY);
  const input = useRef<TextInputInstance>(null);
  const empty = !name.trim();
  return (
    <Sheet title={editing ? 'Edit habit' : 'New habit'} onClose={onClose} onOpen={editing ? undefined : () => input.current?.focus()}>
      {close => {
        const save = () => {
          if (empty && !editing) return;
          onSave(name.trim() || habit?.name || '', stat, days); // an emptied name keeps the old one
          close();
        };
        return (
          <>
            <TextInput
              ref={input}
              style={ts.input}
              value={name}
              onChangeText={setName}
              onSubmitEditing={save}
              placeholder="e.g. Dutch practice"
              placeholderTextColor={C.ink3}
              maxLength={40}
              returnKeyType="done"
              accessibilityLabel="Habit name"
            />
            {!editing && (
              <View style={s.ideas}>
                {IDEAS.map(([idea, st]) => (
                  <Chip
                    key={idea}
                    label={idea}
                    on={false}
                    role="button"
                    onPress={() => {
                      setName(idea);
                      setStat(st);
                    }}
                    style={s.idea}
                  />
                ))}
              </View>
            )}
            <Text style={ts.label}>Trains</Text>
            <View style={s.stats} accessibilityRole="radiogroup">
              {STAT_KEYS.map(k => (
                <Chip key={k} label={k} on={k === stat} tone={STAT_INK[k]} a11y={STATS[k]} onPress={() => setStat(k)} style={s.stat} />
              ))}
            </View>
            <Text style={ts.small}>{STATS[stat]}: {STAT_HINT[stat]}.</Text>
            <Text style={ts.label}>Due on</Text>
            <Days days={days} onChange={setDays} />
            <Text style={ts.small}>
              {editing
                ? 'On a day off there is no quest and no damage, and the streak waits. Past weeks count with the new days too.'
                : "It's due on the lit days. Tap a day to make it a day off."}
            </Text>
            {editing && (
              <View style={s.moves}>
                <Button kind="ghost" icon="arrow-up" label="Move up" disabled={first} onPress={() => onMove?.(-1)} style={s.grow} />
                <Button kind="ghost" icon="arrow-down" label="Move down" disabled={last} onPress={() => onMove?.(1)} style={s.grow} />
              </View>
            )}
            <Button label={editing ? 'Save' : 'Add habit'} icon={editing ? 'checkmark' : 'add'} disabled={empty && !editing} onPress={save} />
            {editing && <Button kind="danger" icon="trash-outline" label="Delete habit" onPress={() => onRemove?.(close)} />}
          </>
        );
      }}
    </Sheet>
  );
}

const makeStyles = () => StyleSheet.create({
  grow: { flex: 1 },
  top: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  name: { fontSize: 17 },
  meta: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 5 },
  metaText: { fontFamily: F.medium, fontSize: 13, color: C.ink3 },
  edit: { width: 40, height: 40, borderRadius: 20, backgroundColor: C.raised, borderWidth: 1, borderColor: C.line, alignItems: 'center', justifyContent: 'center' },
  grid: { flexDirection: 'row', gap: 4 },
  col: { flex: 1, gap: 4 },
  dot: { aspectRatio: 1, borderRadius: 99 },
  dotOff: { backgroundColor: C.off },
  dotOn: { backgroundColor: C.led },
  dotRest: { backgroundColor: 'transparent', borderWidth: 1, borderColor: C.line2 },
  today: { borderWidth: 2, borderColor: C.led },
  legend: { flexDirection: 'row', justifyContent: 'space-between', marginTop: -4 },
  legendText: { fontFamily: F.medium, fontSize: 11, color: C.ink3 },

  ideas: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  idea: { height: 34, paddingHorizontal: 12 },
  stats: { flexDirection: 'row', gap: 6 },
  stat: { flex: 1, minWidth: 0, paddingHorizontal: 0 },
  moves: { flexDirection: 'row', gap: 10 },
});
let s = makeStyles();
onPaint(() => (s = makeStyles()));

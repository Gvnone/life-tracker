import { StyleSheet, Text, View } from 'react-native';
import { addDays, type Game, type Habit, history, type Recap, STATS } from '../habits';
import { C } from '../theme';
import { Button, dateText, Field, plural, Sheet, Stack, ts } from '../ui';

// What happened while the app was closed: last week, or everything since your last visit.
export function Report({ r, game, habits, onBackup, onClose }: { r: Recap; game: Game; habits: Habit[]; onBackup?: () => void; onClose: () => void }) {
  const shown = Math.min(r.days, 7), days = history(habits, addDays(r.from, r.days - shown), shown), { boss } = game;
  const tall = Math.min(70, 10 * Math.max(2, ...days.map(d => d.due)));
  const cost = r.knockouts ? `You were knocked out ${r.knockouts === 1 ? 'once' : plural(r.knockouts, 'time')}${r.fined ? `, which cost ${r.fined} XP` : ''}.` : r.damage ? `You lost ${r.damage} HP to what was left undone.` : '';
  const lines = [
    r.due ? `You cleared ${r.quests} of ${plural(r.due, 'quest')}${r.xp > 0 ? ` and earned ${r.xp.toLocaleString('en-GB')} XP${r.gold ? ` and ${r.gold} gold` : ''}` : ''}.` : 'Nothing was due.',
    r.perfect && 'That was a perfect week.',
    r.boss?.max && (r.boss.won ? `You beat the ${r.boss.name}.` : `The ${r.boss.name} got away with ${r.boss.hp} HP left.`),
    cost,
    r.tokens && `${plural(r.tokens, 'rest token')} covered ${r.tokens === 1 ? 'a day' : 'days'} for you.`,
  ].filter((l): l is string => !!l);
  return (
    <Sheet title={r.away ? 'While you were away' : 'Last week'} onClose={onClose}>
      {close => (
        <>
          <View style={s.days}>
            {days.map(d => (
              <View key={d.day} style={s.day} accessible accessibilityLabel={`${dateText(d.day)}: ${d.due ? `${d.done} of ${d.due} done` : 'nothing due'}`}>
                <Stack due={d.due} done={d.done} height={tall} />
                <Text style={ts.small}>{dateText(d.day, { weekday: 'short' })}</Text>
              </View>
            ))}
          </View>
          <View style={s.lines}>
            {lines.map(l => <Text key={l} style={[ts.body, { color: l === cost ? C.hp : C.ink }]}>{l}</Text>)}
            {boss.max > 0 && !boss.won && <Text style={ts.body}>This week you face the {boss.name}, weak to {STATS[boss.weak].toLowerCase()}.</Text>}
          </View>
          {onBackup && (
            <View style={s.backup}>
              <Field label="Time for a backup" hint="Your habits live on this phone only. Without one, a lost phone takes them along.">
                <Button kind="ghost" label="Save a backup" onPress={onBackup} />
              </Field>
            </View>
          )}
          <Button label="Go to today" onPress={close} />
        </>
      )}
    </Sheet>
  );
}

const s = StyleSheet.create({
  days: { flexDirection: 'row', marginTop: 8, marginBottom: 20 },
  day: { flex: 1, alignItems: 'center', gap: 8 },
  lines: { gap: 8, marginBottom: 24 },
  backup: { marginBottom: 24 },
});

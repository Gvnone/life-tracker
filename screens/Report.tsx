import { StyleSheet, Text, View } from 'react-native';
import { addDays, type Game, type Habit, history, type Recap, STATS } from '../habits';
import { dateText, tr } from '../lang';
import { C } from '../theme';
import { Button, Field, list, plural, Sheet, Stack, ts } from '../ui';

// What happened while the app was closed: last week, or everything since your last visit.
type Props = { r: Recap; game: Game; habits: Habit[]; onBreak?: () => void; onBackup?: () => void; onShare?: () => void; onClose: () => void };
export function Report({ r, game, habits, onBreak, onBackup, onShare, onClose }: Props) {
  const shown = Math.min(r.days, 7), days = history(habits, addDays(r.from, r.days - shown), shown), { boss } = game;
  const tall = Math.min(70, 10 * Math.max(2, ...days.map(d => d.due)));
  const times = r.knockouts === 1 ? tr('once') : plural(r.knockouts, 'time'), quests = plural(r.due, 'quest'), xp = `${r.xp.toLocaleString('en-GB')} XP`;
  const cost = r.knockouts ? (r.fined ? tr`You were knocked out ${times}, which cost ${r.fined} XP.` : tr`You were knocked out ${times}.`) : r.damage ? tr`You lost ${r.damage} HP to what was left undone.` : '';
  const lines = [
    !r.due ? tr('Nothing was due.') : r.xp > 0 ? tr`You cleared ${r.quests} of ${quests} and earned ${list([xp, r.gold && tr`${r.gold} gold`])}.` : tr`You cleared ${r.quests} of ${quests}.`,
    r.perfect && tr('That was a perfect week.'),
    r.boss?.max && (r.boss.won ? tr`You beat the ${tr(r.boss.name)}.` : tr`The ${tr(r.boss.name)} got away with ${r.boss.hp} HP left.`),
    cost,
    r.tokens > 0 && (r.tokens === 1 ? tr`${plural(1, 'rest token')} covered a day for you.` : tr`${plural(r.tokens, 'rest token')} covered days for you.`),
  ].filter((l): l is string => !!l);
  return (
    <Sheet title={r.away ? tr('While you were away') : tr('Last week')} onClose={onClose}>
      {close => (
        <>
          <View style={s.days}>
            {days.map(d => (
              <View key={d.day} style={s.day} accessible accessibilityLabel={`${dateText(d.day)}: ${d.due ? tr`${d.done} of ${d.due} done` : tr('nothing due')}`}>
                <Stack due={d.due} done={d.done} height={tall} />
                <Text style={ts.small}>{dateText(d.day, { weekday: 'short' })}</Text>
              </View>
            ))}
          </View>
          <View style={s.lines}>
            {lines.map(l => <Text key={l} style={[ts.body, { color: l === cost ? C.hp : C.ink }]}>{l}</Text>)}
            {boss.max > 0 && !boss.won && <Text style={ts.body}>{tr`This week you face the ${tr(boss.name)}, weak to ${tr(STATS[boss.weak]).toLowerCase()}.`}</Text>}
          </View>
          {onBreak && (
            <View style={s.ask}>
              <Field label={tr('Ill, or on holiday?')} hint={tr('Make it a break and those days cost nothing: your HP and XP come back, and your streaks go on.')}>
                <Button
                  kind="ghost"
                  icon="pause"
                  label={tr('It was a break')}
                  onPress={() => {
                    onBreak();
                    close();
                  }}
                />
              </Field>
            </View>
          )}
          {onBackup && (
            <View style={s.ask}>
              <Field label={tr('Time for a backup')} hint={tr('Your habits live on this phone only. Without one, a lost phone takes them along.')}>
                <Button kind="ghost" label={tr('Save a backup')} onPress={onBackup} />
              </Field>
            </View>
          )}
          <View style={s.foot}>
            {onShare && r.due > 0 && <Button kind="ghost" icon="share-outline" label={tr('Share your week')} onPress={onShare} />}
            <Button label={tr('Go to today')} onPress={close} />
          </View>
        </>
      )}
    </Sheet>
  );
}

const s = StyleSheet.create({
  days: { flexDirection: 'row', marginTop: 8, marginBottom: 20 },
  day: { flex: 1, alignItems: 'center', gap: 8 },
  lines: { gap: 8, marginBottom: 24 },
  ask: { marginBottom: 24 },
  foot: { gap: 10 },
});

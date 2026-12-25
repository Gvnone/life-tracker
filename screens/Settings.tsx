import { useState } from 'react';
import { StyleSheet, Text, TextInput, View } from 'react-native';
import { HEAL_HP, KO_XP, MISS_HP, PERFECT, QUEST_GOLD, QUEST_XP } from '../habits';
import { HOURS } from '../phone';
import { C, NATIVE } from '../theme';
import { Button, Chip, dateText, Field, Sheet, ts } from '../ui';

export const Reminder = ({ hour, onHour }: { hour: number | null; onHour: (h: number | null) => void }) => (
  <View style={s.chips} accessibilityRole="radiogroup">
    <Chip label="Off" on={hour === null} onPress={() => onHour(null)} a11y="No reminder" style={s.hour} />
    {HOURS.map(h => <Chip key={h} label={`${h}:00`} on={hour === h} onPress={() => onHour(h)} style={s.hour} />)}
  </View>
);

const RULES = [
  'Tick a habit to earn XP and hit the boss. A longer streak earns more XP.',
  `Finish everything that is due to clear the day’s quest: ${QUEST_XP} XP, ${QUEST_GOLD} gold and ${HEAL_HP} HP.`,
  `At midnight each habit left undone costs ${MISS_HP} HP. At 0 HP you are knocked out: you lose ${KO_XP} XP and your HP fills up again.`,
  'Every Monday brings a new boss. Habits that train the stat it is weak to hit twice as hard.',
  'Every habit trains a stat, and each stat level is a bonus from the next day on.',
  `Clear every quest from Monday to Sunday for ${PERFECT.xp} XP and ${PERFECT.gold} gold more.`,
];

type Props = {
  importing: boolean; hour: number | null; soundOn: boolean; backup: string; onHour: (h: number | null) => void; onSound: (on: boolean) => void; onExport: () => void;
  onImport: (text: string) => boolean; onFile: () => Promise<boolean>; onFeedback: () => void; onReset: () => void; onTour?: () => void; onClose: () => void;
};
export function Settings({ importing, hour, soundOn, backup, onHour, onSound, onExport, onImport, onFile, onFeedback, onReset, onTour, onClose }: Props) {
  const [paste, setPaste] = useState<string | null>(importing ? '' : null), [sure, setSure] = useState(false);
  return (
    <Sheet title="Settings" onClose={onClose}>
      {close => (
        <View style={s.form}>
          <Field label="Evening reminder" hint={NATIVE ? 'Only when something is still open.' : 'The web version can’t send reminders. Set a daily alarm in your phone’s clock instead.'}>
            {NATIVE && <Reminder hour={hour} onHour={onHour} />}
          </Field>

          <Field label="Sound">
            <View style={s.chips} accessibilityRole="radiogroup">
              <Chip label="On" on={soundOn} onPress={() => onSound(true)} a11y="Sound on" />
              <Chip label="Off" on={!soundOn} onPress={() => onSound(false)} a11y="Sound off" />
            </View>
          </Field>

          <Field label="Backup" hint={`Everything lives on this phone only. Save a backup now and then, or to move to another phone. ${backup ? `The last one is from ${dateText(backup, { day: 'numeric', month: 'long', year: 'numeric' })}.` : 'You have none yet.'}`}>
            <View style={s.chips}>
              <Button kind="ghost" label="Save" a11y="Save a backup" onPress={onExport} style={s.half} />
              <Button kind="ghost" label="Load" a11y="Load a backup" onPress={() => setPaste(paste === null ? '' : null)} style={s.half} />
            </View>
            {paste !== null && (
              <>
                {!NATIVE && <Button label="Choose the file" onPress={async () => (await onFile()) && close()} />}
                <TextInput
                  style={[ts.input, s.paste]}
                  value={paste}
                  onChangeText={setPaste}
                  placeholder={NATIVE ? 'Paste your backup here' : 'Or paste its text here'}
                  placeholderTextColor={C.ink3}
                  multiline
                  autoCapitalize="none"
                  autoCorrect={false}
                  accessibilityLabel="Text of the backup"
                />
                <Button kind={NATIVE ? 'primary' : 'ghost'} label="Load this text" disabled={!paste.trim()} onPress={() => onImport(paste) && close()} />
              </>
            )}
          </Field>

          <Field label="Feedback" hint="Something missing, or not working? This opens an email to contact@duulga.dev.">
            <Button kind="ghost" label="Send feedback" onPress={onFeedback} />
          </Field>

          <Field label="Reset" hint="Deletes every habit with its history, your level, your gold and all you bought. Save a backup first if you may want it back.">
            <Button kind="ghost" label="Reset everything" onPress={() => setSure(!sure)} />
            {sure && (
              <Button
                kind="danger"
                label="Yes, delete it all"
                onPress={() => {
                  onReset();
                  close();
                }}
              />
            )}
          </Field>

          <Field label="How it works">
            {onTour && (
              <Button
                kind="ghost"
                label="Take the tour"
                onPress={() => {
                  onTour();
                  close();
                }}
              />
            )}
            {RULES.map(r => <Text key={r} style={ts.body}>{r}</Text>)}
          </Field>
        </View>
      )}
    </Sheet>
  );
}

const s = StyleSheet.create({
  form: { gap: 28 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  half: { flex: 1 },
  hour: { flexGrow: 1, paddingHorizontal: 8 }, // all five in one row
  paste: { height: 130, paddingTop: 14, textAlignVertical: 'top', fontSize: 16 }, // under 16, an iPhone's browser zooms in on it
});

import { useState } from 'react';
import { StyleSheet, Text, TextInput, View } from 'react-native';
import { HEAL_HP, KO_XP, MISS_HP, PERFECT, QUEST_GOLD, QUEST_XP } from '../habits';
import { dateText, type Lang, lang, LANGS, tr } from '../lang';
import { canRemind, HOURS } from '../phone';
import { C, NATIVE } from '../theme';
import { Button, Chip, Field, Sheet, ts } from '../ui';

// In their own words, so you find yours in any of them.
export const Languages = ({ onLang }: { onLang: (l: Lang) => void }) => (
  <View style={s.chips} accessibilityRole="radiogroup" accessibilityLabel={tr('Language')}>
    {(Object.keys(LANGS) as Lang[]).map(l => <Chip key={l} label={LANGS[l]} on={l === lang} onPress={() => onLang(l)} />)}
  </View>
);

export const Reminder = ({ hour, onHour }: { hour: number | null; onHour: (h: number | null) => void }) => (
  <Field
    label={tr('Evening reminder')}
    hint={NATIVE ? tr('Only when something is still open.') : canRemind ? tr('Only when something is still open, up to 15 minutes after the hour. Our server knows when to send it, but never sees your habits.')
      : tr('This browser can’t show reminders. On an iPhone they work once the app is on your Home Screen and you open it there.')}
  >
    {canRemind && (
      <View style={s.chips} accessibilityRole="radiogroup" accessibilityLabel={tr('Evening reminder')}>
        <Chip label={tr('Off')} on={hour === null} onPress={() => onHour(null)} a11y={tr('No reminder')} style={s.hour} />
        {HOURS.map(h => <Chip key={h} label={`${h}:00`} on={hour === h} onPress={() => onHour(h)} style={s.hour} />)}
      </View>
    )}
  </Field>
);

const rules = () => [
  tr('Tick a habit to earn XP and hit the boss. A longer streak earns more XP.'),
  tr`Finish everything that is due to clear the day’s quest: ${QUEST_XP} XP, ${QUEST_GOLD} gold and ${HEAL_HP} HP.`,
  tr`At midnight each habit left undone costs ${MISS_HP} HP. At 0 HP you are knocked out: you lose ${KO_XP} XP and your HP fills up again.`,
  tr('A habit to stop counts by itself at midnight. A slip costs no HP, but its count starts again.'),
  tr('Ill, or on holiday? Take a break on the Habits tab: nothing costs HP, and your streaks wait.'),
  tr('Every Monday brings a new boss. Habits that train the stat it is weak to hit twice as hard.'),
  tr('Every habit trains a stat, and each stat level is a bonus from the next day on.'),
  tr`Clear every quest from Monday to Sunday for ${PERFECT.xp} XP and ${PERFECT.gold} gold more.`,
];

type Props = {
  onLang: (l: Lang) => void; importing: boolean; hour: number | null; soundOn: boolean; backup: string; onHour: (h: number | null) => void; onSound: (on: boolean) => void; onExport: () => void;
  onImport: (text: string) => boolean; onFile: () => Promise<boolean>; onFeedback: () => void; onReset: () => void; onTour?: () => void; onClose: () => void;
};
export function Settings({ onLang, importing, hour, soundOn, backup, onHour, onSound, onExport, onImport, onFile, onFeedback, onReset, onTour, onClose }: Props) {
  const [paste, setPaste] = useState<string | null>(importing ? '' : null), [sure, setSure] = useState(false);
  return (
    <Sheet title={tr('Settings')} onClose={onClose}>
      {close => (
        <View style={s.form}>
          <Field label={tr('Language')}>
            <Languages onLang={onLang} />
          </Field>

          <Reminder hour={hour} onHour={onHour} />

          <Field label={tr('Sound')}>
            <View style={s.chips} accessibilityRole="radiogroup">
              <Chip label={tr('On|sound')} on={soundOn} onPress={() => onSound(true)} a11y={tr('Sound on')} />
              <Chip label={tr('Off|sound')} on={!soundOn} onPress={() => onSound(false)} a11y={tr('Sound off')} />
            </View>
          </Field>

          <Field label={tr('Backup')} hint={`${tr('Everything lives on this phone only. Save a backup now and then, or to move to another phone.')} ${backup ? tr`The last one is from ${dateText(backup, { day: 'numeric', month: 'long', year: 'numeric' })}.` : tr('You have none yet.')}`}>
            <View style={s.chips}>
              <Button kind="ghost" label={tr('Save')} a11y={tr('Save a backup')} onPress={onExport} style={s.half} />
              <Button kind="ghost" label={tr('Load')} a11y={tr('Load a backup')} onPress={() => setPaste(paste === null ? '' : null)} style={s.half} />
            </View>
            {paste !== null && (
              <>
                {!NATIVE && <Button label={tr('Choose the file')} onPress={async () => (await onFile()) && close()} />}
                <TextInput
                  style={[ts.input, s.paste]}
                  value={paste}
                  onChangeText={setPaste}
                  placeholder={NATIVE ? tr('Paste your backup here') : tr('Or paste its text here')}
                  placeholderTextColor={C.ink3}
                  multiline
                  autoCapitalize="none"
                  autoCorrect={false}
                  accessibilityLabel={tr('Text of the backup')}
                />
                <Button kind={NATIVE ? 'primary' : 'ghost'} label={tr('Load this text')} disabled={!paste.trim()} onPress={() => onImport(paste) && close()} />
              </>
            )}
          </Field>

          <Field label={tr('Feedback')} hint={tr('Something missing, or not working? This opens an email to contact@duulga.dev.')}>
            <Button kind="ghost" label={tr('Send feedback')} onPress={onFeedback} />
          </Field>

          <Field label={tr('Reset')} hint={tr('Deletes every habit with its history, your level, your gold and all you bought. Save a backup first if you may want it back.')}>
            <Button kind="ghost" label={tr('Reset everything')} onPress={() => setSure(!sure)} />
            {sure && (
              <Button
                kind="danger"
                label={tr('Yes, delete it all')}
                onPress={() => {
                  onReset();
                  close();
                }}
              />
            )}
          </Field>

          <Field label={tr('How it works')}>
            {onTour && (
              <Button
                kind="ghost"
                label={tr('Take the tour')}
                onPress={() => {
                  onTour();
                  close();
                }}
              />
            )}
            {rules().map(r => <Text key={r} style={ts.body}>{r}</Text>)}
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

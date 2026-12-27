import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { LedIcon } from '../board';
import { type Lang, tr } from '../lang';
import { inTab } from '../phone';
import { guess, local, type Preset, PRESETS } from '../presets';
import { C, NATIVE, STAT_INK } from '../theme';
import { Button, Field, Lamp, plural, Row, Screen, ts, WIDE } from '../ui';
import { schedule } from './Habits';
import { Languages, Reminder } from './Settings';

type Props = { onLang: (l: Lang) => void; hour: number | null; onHour: (h: number | null) => void; onStart: (picked: Preset[]) => void; onOwn: () => void; onLoad: () => void };
// No habits yet: pick a few, or write your own.
export function Start({ onLang, hour, onHour, onStart, onOwn, onLoad }: Props) {
  const insets = useSafeAreaInsets(), [picked, setPicked] = useState<string[]>([]);
  return (
    <>
      <Screen>
        <View style={s.lang}><Languages onLang={onLang} /></View>
        {inTab && (
          <View style={[s.home, { borderColor: C.led }]}>
            <Field label={tr('Put this on your Home Screen first')} hint={tr('Tap Share (on Android, the browser’s menu), then Add to Home Screen, and start there. On an iPhone, what you tick on this page doesn’t move along.')}>{null}</Field>
          </View>
        )}
        <Text style={ts.title} accessibilityRole="header">{tr('Pick your first habits')}</Text>
        <Text style={ts.body}>{tr('Every one you tick earns XP and hits the boss of the week. Two or three is a good start.')}</Text>
        <View style={s.list}>
          {PRESETS.map(p => {
            const { icon, stat } = guess(p.name), on = picked.includes(p.name), { name, unit } = local(p);
            const flip = () => setPicked(on ? picked.filter(n => n !== p.name) : [...picked, p.name]);
            return (
              <Row
                key={p.name}
                art={<LedIcon name={icon} color={STAT_INK[stat]} size={38} dim={on ? 1 : 0.5} unlit={false} />}
                title={name}
                text={`${p.goal ? `${p.goal} ${unit}, ` : ''}${p.goal ? schedule(p).toLowerCase() : schedule(p)}`}
                onPress={flip}
                label={on ? tr`Drop ${name}` : tr`Pick ${name}`}
                right={<Lamp on={on} label={name} onPress={flip} />}
              />
            );
          })}
        </View>
        <View style={s.more}>
          {NATIVE && (
            <Field label={tr('Evening reminder')} hint={tr('Only when something is still open.')}>
              <Reminder hour={hour} onHour={onHour} />
            </Field>
          )}
          <Button kind="ghost" label={tr('Load a backup')} onPress={onLoad} />
        </View>
      </Screen>
      <View style={[s.foot, { paddingBottom: insets.bottom + 12 }]}>
        {picked.length ? <Button label={tr`Start with ${plural(picked.length, 'habit')}`} onPress={() => onStart(PRESETS.filter(p => picked.includes(p.name)))} />
          : <Button label={tr('Write my own habit')} onPress={onOwn} />}
      </View>
    </>
  );
}

const s = StyleSheet.create({
  lang: { marginBottom: 24 },
  home: { marginBottom: 28, paddingLeft: 14, borderLeftWidth: 2 },
  list: { marginTop: 12 },
  more: { marginTop: 28, gap: 28 },
  foot: { width: '100%', maxWidth: WIDE, alignSelf: 'center', paddingHorizontal: 20, paddingTop: 12, backgroundColor: C.bg, borderTopWidth: 1, borderColor: C.line },
});

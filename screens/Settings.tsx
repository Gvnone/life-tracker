import { useState } from 'react';
import { StyleSheet, Switch, Text, TextInput, View } from 'react-native';
import { C, F, glow, NATIVE, onPaint } from '../theme';
import { Button, Card, Chip, Head, Icon, type IconName, Press, Screen, Title, ts } from '../ui';

export const HOURS = [19, 20, 21, 22]; // the evening reminder's choices

type Props = {
  hour: number | null; soundOn: boolean; onHour: (h: number | null) => void; onSound: (on: boolean) => void; onExport: () => void;
  onImport: (text: string, then: () => void) => void;
};

export function Settings({ hour, soundOn, onHour, onSound, onExport, onImport }: Props) {
  const [importing, setImporting] = useState(false);
  return (
    <Screen>
      <Title kicker="This phone" title="Settings" />
      <Card>
        <Head title="Evening reminder" />
        <View style={s.hours} accessibilityRole="radiogroup">
          {[null, ...HOURS].map(h => (
            <Chip
              key={String(h)}
              label={h === null ? 'Off' : `${h}:00`}
              on={hour === h}
              a11y={h === null ? 'No reminder' : `Remind me at ${h}:00`}
              onPress={() => onHour(h)}
              style={s.hour}
            />
          ))}
        </View>
        <Text style={ts.small}>
          {hour === null
            ? "Pick a time and your phone reminds you on days the daily quest isn't cleared by then."
            : `At ${hour}:00 your phone reminds you if the daily quest isn't cleared yet.`}
          {NATIVE ? '' : ' Reminders only come in the phone app.'}
        </Text>
      </Card>

      <Card>
        <View style={s.line}>
          <View style={s.lineIcon}>
            <Icon name="volume-high-outline" size={19} color={C.led} />
          </View>
          <View style={s.grow}>
            <Text style={ts.name}>Sound effects</Text>
            <Text style={ts.small}>They follow the silent switch and mix with your music.</Text>
          </View>
          <Switch
            value={soundOn}
            onValueChange={onSound}
            trackColor={{ false: C.off, true: C.led }}
            thumbColor="#ffffff"
            ios_backgroundColor={C.off}
            accessibilityLabel="Sound effects"
          />
        </View>
      </Card>

      <Card>
        <Head title="Save file" />
        <Line icon="share-outline" label="Export" sub={NATIVE ? 'Send it to Notes or Mail' : 'Copy it as text'} onPress={onExport} />
        <Line
          icon="download-outline"
          label={importing ? 'Cancel import' : 'Import'}
          sub="Paste a save file"
          onPress={() => setImporting(i => !i)}
          open={importing}
        />
        {importing && <Paste onLoad={text => onImport(text, () => setImporting(false))} />}
        <Text style={ts.small}>Your progress lives only on this phone. Export it now and then, and import it on a new phone.</Text>
      </Card>
    </Screen>
  );
}

type LineProps = { icon: IconName; label: string; sub: string; onPress: () => void; open?: boolean };
const Line = ({ icon, label, sub, onPress, open }: LineProps) => (
  <Press onPress={onPress} style={s.line} scale={0.98} accessibilityRole="button" accessibilityLabel={label} aria-expanded={open}>
    <View style={s.lineIcon}>
      <Icon name={icon} size={19} color={C.led} />
    </View>
    <View style={s.grow}>
      <Text style={ts.name}>{label}</Text>
      <Text style={ts.small}>{sub}</Text>
    </View>
    <Icon name={open ? 'chevron-up' : 'chevron-forward'} size={18} color={C.ink3} />
  </Press>
);

function Paste({ onLoad }: { onLoad: (text: string) => void }) {
  const [text, setText] = useState('');
  return (
    <View style={s.paste}>
      <TextInput
        style={[ts.input, s.box]}
        value={text}
        onChangeText={setText}
        placeholder="Paste the text from Export here"
        placeholderTextColor={C.ink3}
        multiline
        autoCorrect={false}
        autoCapitalize="none"
        accessibilityLabel="Save file text"
      />
      <Button label="Load save file" icon="download-outline" disabled={!text.trim()} onPress={() => onLoad(text)} />
    </View>
  );
}

const makeStyles = () => StyleSheet.create({
  grow: { flex: 1 },
  hours: { flexDirection: 'row', gap: 6 },
  hour: { flex: 1, minWidth: 0, paddingHorizontal: 0 },
  line: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 48 },
  lineIcon: { width: 36, height: 36, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: glow(0.1), borderWidth: 1, borderColor: glow(0.2) },
  paste: { gap: 10 },
  box: { height: 110, paddingTop: 12, fontSize: 13, fontFamily: F.body, textAlignVertical: 'top' },
});
let s = makeStyles();
onPaint(() => (s = makeStyles()));

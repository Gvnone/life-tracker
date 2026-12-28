import { useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { png, Still } from '../board';
import { touch } from '../phone';
import { tr } from '../lang';
import type { Panel } from '../scene';
import { Button, Chip, Sheet } from '../ui';

type Props = { last: boolean; onLast?: (last: boolean) => void; picture: Panel; onShare: (picture: Promise<Blob>) => void; onClose: () => void };

// Your week as a picture, to send to a friend or keep. It shows no habit names. `onLast` is only there if last week had something due.
export function Week({ last, onLast, picture, onShare, onClose }: Props) {
  const [width, setWidth] = useState(0);
  const made = useMemo(() => png(picture), [picture]); // made ahead: a phone only opens its share menu right after a tap
  return (
    <Sheet title={tr('Share your week')} onClose={onClose}>
      {() => (
        <View style={s.all}>
          {onLast && (
            <View style={s.chips} accessibilityRole="radiogroup">
              <Chip label={tr('This week|picture')} on={!last} onPress={() => onLast(false)} style={s.chip} />
              <Chip label={tr('Last week|picture')} on={last} onPress={() => onLast(true)} style={s.chip} />
            </View>
          )}
          <View style={s.picture} onLayout={e => setWidth(e.nativeEvent.layout.width)} accessible accessibilityRole="image" accessibilityLabel={tr('A picture with your hero, the boss, a block for every day and the XP you earned. It doesn’t name your habits.')}>
            {width > 0 && <Still p={picture} width={width} />}
          </View>
          <Button icon={touch ? 'share-outline' : 'download-outline'} label={touch ? tr('Share') : tr('Save the picture')} onPress={() => onShare(made)} />
        </View>
      )}
    </Sheet>
  );
}

const s = StyleSheet.create({
  all: { gap: 16 },
  chips: { flexDirection: 'row', gap: 8 },
  chip: { flex: 1 },
  picture: { width: '100%', maxWidth: 330, aspectRatio: 3 / 4, alignSelf: 'center', borderRadius: 14, overflow: 'hidden', backgroundColor: '#000000' },
});

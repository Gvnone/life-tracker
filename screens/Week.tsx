import { useEffect, useState } from 'react';
import { Image, StyleSheet, View } from 'react-native';
import { touch } from '../phone';
import { tr } from '../lang';
import { type Poster, poster } from '../poster';
import { Button, Chip, Sheet } from '../ui';

type Props = { last: boolean; onLast?: (last: boolean) => void; week: Poster; onShare: (picture: Promise<Blob>) => void; onClose: () => void };

// Your week as a picture, to send to a friend or keep. It shows no habit names. `onLast` is only there if last week had something due.
export function Week({ last, onLast, week, onShare, onClose }: Props) {
  const [made, setMade] = useState<{ file: Promise<Blob>; url: string }>();
  useEffect(() => { // made ahead: a phone only opens its share menu right after a tap
    const file = poster(week);
    let url = '';
    file.then(f => setMade({ file, url: (url = URL.createObjectURL(f)) }), () => setMade({ file, url }));
    return () => URL.revokeObjectURL(url);
  }, [week]);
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
          <View style={s.picture}>
            {!!made?.url && <Image source={{ uri: made.url }} style={s.fill} accessibilityLabel={tr('A picture with your hero, the boss, a block for every day and the XP you earned. It doesn’t name your habits.')} />}
          </View>
          <Button icon={touch ? 'share-outline' : 'download-outline'} label={touch ? tr('Share') : tr('Save the picture')} disabled={!made} onPress={() => made && onShare(made.file)} />
        </View>
      )}
    </Sheet>
  );
}

const s = StyleSheet.create({
  all: { gap: 16 },
  chips: { flexDirection: 'row', gap: 8 },
  chip: { flex: 1 },
  picture: { width: '100%', maxWidth: 330, aspectRatio: 3 / 4, alignSelf: 'center', borderWidth: 2, borderColor: '#5a5a63', backgroundColor: '#000000' },
  fill: { width: '100%', height: '100%' },
});

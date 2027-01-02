import { useEffect, useState } from 'react';
import { BackHandler, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { BADGES, BOSSES, CLASS_LEVEL, HEAL_HP, MISS_HP, PERFECT, QUEST_GOLD, QUEST_XP } from '../habits';
import { tr } from '../lang';
import { C, F, NATIVE, onPaint } from '../theme';
import { Button, plural, type Spot, spots, ts, Way, WIDE } from '../ui';

export type Tab = 'today' | 'habits' | 'hero' | 'shop';
// Every part of the app in the order of the tabs, and where to look.
const steps = (): { tab: Tab; at: Spot; title: string; text: string }[] => [
  { tab: 'today', at: 'board', title: tr('You against the boss'), text: tr('Every habit you do is a blow. A new boss comes every Monday; beat it before the next one for XP and gold. Habits that train the stat it is weak to hit twice as hard. Each flower is a habit of today and opens when you do it, and the sky follows your clock.') },
  { tab: 'today', at: 'habit', title: tr('Land a blow'), text: tr('Tap a habit once you did it; a longer streak earns more XP. A plus counts a glass or a page with every tap, a triangle opens a timer, and a pencil asks for the sets, reps and weight of a workout. Hold any of them to open it.') },
  { tab: 'today', at: 'quest', title: tr('Clear the day'), text: tr`Finish everything that is due for ${QUEST_XP} XP, ${QUEST_GOLD} gold and ${HEAL_HP} HP. At midnight each habit left undone costs ${MISS_HP} HP, and at 0 HP you are knocked out.` },
  { tab: 'today', at: 'strip', title: tr('Forgot one?'), text: tr('Tap the day here and fill it in. It counts as if you had done it that day.') },
  { tab: 'today', at: 'add', title: tr('Add more habits'), text: tr('Pick a prepared one or write your own: on fixed days or a few times a week, done once, counting up, with a timer, or as a workout. One you want to stop counts by itself: you only tap when you slipped.') },
  { tab: 'habits', at: 'board', title: tr('Your year in bloom'), text: tr('A flower for every day you finished, a bud for a part of it, and a red seed for nothing. Touch one to look back. Below it you see how your last 30 days went and which weekday is the hardest.') },
  ...(NATIVE ? [] : [{ tab: 'habits', at: 'share', title: tr('Show your week'), text: tr('Makes a picture of this week or the last one, for a friend or a story. It doesn’t name your habits.') }] as const),
  { tab: 'habits', at: 'line', title: tr('Open a habit'), text: tr('Tap one for its streak and its calendar, where you can fix any day. There you also pause or finish it, or change, move or delete it with the pencil. Ill or on holiday? “Take a break” under the list pauses them all.') },
  { tab: 'hero', at: 'stats', title: tr('Grow your hero'), text: tr`The tree grows with your level. Every habit trains a stat, and each stat level is a bonus from the next day on. At level ${CLASS_LEVEL} your best stat gives you a class. Every 10 levels bring a new rank.` },
  { tab: 'hero', at: 'bosses', title: tr('Bosses and badges'), text: tr`There are ${BOSSES.length} bosses to meet and ${BADGES.length} badges to earn. Your last badge is your title.` },
  { tab: 'hero', at: 'gear', title: tr('Settings'), text: tr('Behind the gear: the language, sound, an evening reminder, backups to keep or move your habits, feedback, a reset, and this tour.') },
  { tab: 'shop', at: 'items', title: tr('Spend your gold'), text: tr`Help for a bad day, or for a good one. Quests and bosses bring gold, and a week with every quest cleared ${PERFECT.gold} more. You can undo a purchase right after it.` },
  { tab: 'shop', at: 'friends', title: tr('Make it yours'), text: tr('Buy a companion that stands by you, or another colour for everything you finish. That was everything. Now hit something!') },
];

type Box = { x: number; y: number; w: number; h: number };
const find = (name: keyof typeof spots) => new Promise<Box | null>(done => (spots[name] ? spots[name].measureInWindow((x, y, w, h) => done({ x, y, w, h })) : done(null)));

// Shows a new user around on the real screens: one step at a time in a panel above the tabs, with a ring around what it is about.
export function Tour({ onTab, onClose }: { onTab: (tab: Tab) => void; onClose: () => void }) {
  const { width, height } = useWindowDimensions(), [at, setAt] = useState(0), [box, setBox] = useState<Box | null>(null), all = steps(), step = all[at], last = at === all.length - 1, small = width < 360;
  useEffect(() => {
    let live = true, top: number | undefined;
    onTab(step.tab);
    setBox(null);
    // Again and again, because things still move: a tab that just opened, a phone that turns, this panel growing with its text.
    const look = async () => {
      const [el, root, page, view] = await Promise.all([find(step.at), find('root'), find('page'), find('scroll')]);
      if (!live || !el || !root || !page || !view) return;
      const down = Math.round(el.y - page.y);
      if (step.at !== 'board' && down !== top) {
        top = down;
        const room = Math.max(10, Math.min(48, view.h - el.h - 18)); // shows its heading too, if there is space for both
        spots.scroll?.scrollTo({ y: Math.max(0, down - room), animated: false });
        return;
      }
      const y = el.y - root.y, next = { x: el.x - root.x, y, w: el.w, h: Math.min(el.h, view.y + view.h - root.y - y - 10) };
      setBox(b => (b && b.x === next.x && b.y === next.y && b.w === next.w && b.h === next.h ? b : next));
    };
    const timer = setInterval(look, 80);
    return () => {
      live = false;
      clearInterval(timer);
    };
  }, [at]);
  useEffect(() => {
    const back = BackHandler.addEventListener('hardwareBackPress', () => {
      onClose();
      return true;
    });
    return () => back.remove();
  }, [onClose]);

  let hole = '';
  if (box && box.h > 20) { // a phone on its side has no room to show it
    const gap = step.at === 'board' ? 0 : 8, x = Math.max(2, box.x - gap), w = Math.min(width - 4, box.w + 2 * gap), h = box.h + 2 * gap, r = Math.min(20, h / 2);
    hole = `M${x + r} ${box.y - gap}h${w - 2 * r}q${r} 0 ${r} ${r}v${h - 2 * r}q0 ${r} ${-r} ${r}h${2 * r - w}q${-r} 0 ${-r} ${-r}v${2 * r - h}q0 ${-r} ${r} ${-r}z`;
  }
  return (
    <>
      <View style={s.shade} onStartShouldSetResponder={() => true} aria-hidden>
        <Svg width={width} height={height}>
          <Path d={`M0 0h${width}v${height}h${-width}z${hole}`} fill="rgba(8,8,28,0.7)" fillRule="evenodd" />
          {!!hole && <Path d={hole} fill="none" stroke={C.led} strokeWidth={4} strokeLinejoin="round" />}
        </Svg>
      </View>
      <View style={s.panel} role="dialog" aria-modal aria-label={tr('Tour')} accessibilityViewIsModal>
        <View aria-live="polite" style={s.words}>
          <Text style={s.title} accessibilityRole="header">{step.title}</Text>
          <Text style={ts.body}>{step.text}</Text>
        </View>
        <View style={s.foot}>
          <View accessible accessibilityLabel={tr`${at + 1} of ${plural(all.length, 'step')}`}>
            <Way value={at + 1} max={all.length} style={{ width: small ? 44 : 110 }} />
          </View>
          <View style={s.grow} />
          {!last && <Button kind="ghost" label={tr('Skip')} a11y={tr('Skip the tour')} onPress={onClose} style={[s.button, small && s.small]} />}
          <Button label={last ? tr('Start|tour') : tr('Next')} onPress={last ? onClose : () => setAt(at + 1)} style={[s.button, small && s.small]} />
        </View>
      </View>
    </>
  );
}

const makeStyles = () => StyleSheet.create({
  grow: { flex: 1 },
  shade: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, zIndex: 1 },
  panel: { zIndex: 2, width: '100%', maxWidth: WIDE, alignSelf: 'center', padding: 20, paddingBottom: 16, gap: 16, borderTopLeftRadius: 28, borderTopRightRadius: 28, backgroundColor: C.bg },
  words: { gap: 6 },
  title: { fontFamily: F.big, fontSize: 22, lineHeight: 26, color: C.ink },
  foot: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  button: { height: 46 },
  small: { paddingHorizontal: 14 },
});
let s = makeStyles();
onPaint(() => (s = makeStyles()));

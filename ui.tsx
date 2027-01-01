import Ionicons from '@expo/vector-icons/Ionicons';
import { type ComponentProps, createContext, type ReactNode, useContext, useEffect, useReducer, useRef, useState } from 'react';
import {
  AccessibilityInfo, Animated, BackHandler, Easing, KeyboardAvoidingView, PanResponder, Pressable, type PressableProps, ScrollView,
  type ScrollViewInstance, type StyleProp, StyleSheet, Text, useWindowDimensions, View, type ViewInstance, type ViewStyle,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Path } from 'react-native-svg';
import { Pic } from './dots';
import { claw } from './ink';
import { DAY_NAMES, dayName, lang, tr } from './lang';
import { WIND_UP } from './stage';
import { C, F, motion, NATIVE, onPaint } from './theme';

export const Icon = Ionicons;
export type IconName = ComponentProps<typeof Ionicons>['name'];
// "1 habit", "5 habits"; Mongolian words stay the same after a number.
export const plural = (n: number, word: string) => `${n.toLocaleString('en-GB')} ${lang === 'mn' ? tr(word) : `${word}${n === 1 ? '' : 's'}`}`;
export const cap = (w: string) => w[0].toUpperCase() + w.slice(1);
export const low = (w: string) => w[0].toLowerCase() + w.slice(1);
export const list = (words: (string | false | 0 | null | undefined)[]) => {
  const all = words.filter((w): w is string => !!w);
  return all.length > 1 ? tr`${all.slice(0, -1).join(', ')} and ${all[all.length - 1]}` : (all[0] ?? '');
};

// What the tour points at: these parts of the page put themselves in here, with `ref={spot('quest')}`.
export type Spot = 'root' | 'board' | 'page' | 'habit' | 'quest' | 'strip' | 'add' | 'line' | 'share' | 'stats' | 'bosses' | 'gear' | 'items' | 'friends';
export const spots: { [name in Spot]?: ViewInstance | null } & { scroll?: ScrollViewInstance | null } = {};
export const spot = (name: Spot) => (view: ViewInstance | null) => void (spots[name] = view);

// Everything leans the same way: edges climb a little to the right, and sides stand like italic letters.
const CLIMB = '-3.2deg', LEAN = '-12deg', BACK = '12deg';
export const WIDE = 560; // the widest the app gets on a tablet or a desktop
export const climb = (width: number) => Math.ceil(width * 0.028); // how far such an edge rises from the middle to the side
// How much of the stage the page starts below. The page slides up over it when you scroll.
export const Cover = createContext(0);

export function Screen({ children }: { children: ReactNode }) {
  const { width } = useWindowDimensions(), room = Math.min(width, WIDE), over = width + 80;
  return (
    <ScrollView ref={v => void (spots.scroll = v)} contentContainerStyle={{ paddingTop: useContext(Cover) }} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled" automaticallyAdjustKeyboardInsets>
      <View style={s.page}>
        <View style={s.floor} />
        <View style={[s.edge, { width: over, left: (room - over) / 2 }]} />
        <View ref={spot('page')} style={s.screen}>{children}</View>
      </View>
    </ScrollView>
  );
}
export const Head = ({ title, right }: { title: string; right?: ReactNode }) => (
  <View style={s.head}>
    <Text style={s.headText} accessibilityRole="header">{title}</Text>
    {typeof right === 'string' ? <Text style={ts.small}>{right}</Text> : right}
  </View>
);

// A line in a list: a picture, a name with something about it, and what you can do on the right.
type RowProps = { art: ReactNode; title: string; text: ReactNode; quiet?: boolean; right?: ReactNode };
export const Row = ({ art, title, text, quiet, right }: RowProps) => (
  <View style={s.row}>
    <View style={s.rowArt}>{art}</View>
    <View style={s.rowMain}>
      <Text style={[ts.name, quiet && { color: C.ink3 }]} numberOfLines={2}>{title}</Text>
      {text ? <Text style={ts.small}>{text}</Text> : null}
    </View>
    {right}
  </View>
);

const Springy = Animated.createAnimatedComponent(Pressable);
type PressProps = Omit<PressableProps, 'style'> & { style?: StyleProp<ViewStyle>; scale?: number };
// Anything tappable: it gives a little under the finger.
export function Press({ style, scale = 0.97, onPressIn, onPressOut, ...rest }: PressProps) {
  const a = useRef(new Animated.Value(1)).current;
  const to = (v: number) => Animated.spring(a, { toValue: v, speed: 40, bounciness: 7, useNativeDriver: NATIVE }).start();
  return (
    <Springy
      {...rest}
      onPressIn={e => {
        if (!motion.calm) to(scale);
        onPressIn?.(e);
      }}
      onPressOut={e => {
        to(1);
        onPressOut?.(e);
      }}
      style={[style, { transform: [{ scale: a }] }]}
    />
  );
}

type ButtonProps = {
  label: string; onPress: () => void; icon?: IconName; kind?: 'primary' | 'ghost' | 'danger'; disabled?: boolean; a11y?: string; style?: StyleProp<ViewStyle>;
};
export function Button({ label, onPress, icon, kind = 'primary', disabled, a11y, style }: ButtonProps) {
  const ink = kind === 'primary' ? C.bg : C.ink, small = useWindowDimensions().width < 350;
  return (
    <Press onPress={onPress} disabled={disabled} style={[s.button, disabled && s.dim, style]} accessibilityRole="button" accessibilityLabel={a11y ?? label} aria-disabled={disabled}>
      <View style={[s.lean, kind === 'primary' ? s.solid : kind === 'danger' ? s.danger : s.hollow]} />
      {icon && <Icon name={icon} size={19} color={ink} />}
      <Text style={[s.buttonText, { color: ink }, small && { fontSize: 15 }]} numberOfLines={2}>{label}</Text>
    </Press>
  );
}
export const RoundButton = ({ icon, label, onPress, disabled }: { icon: IconName; label: string; onPress: () => void; disabled?: boolean }) => (
  <Press onPress={onPress} disabled={disabled} style={[s.round, disabled && s.dim]} scale={0.88} accessibilityRole="button" accessibilityLabel={label} aria-disabled={disabled}>
    <View style={[s.lean, s.hollow]} />
    <Icon name={icon} size={20} color={C.ink} />
  </Press>
);

// What something costs. Tapping it buys it.
export const Price = ({ price, label, disabled, onPress }: { price: number; label: string; disabled: boolean; onPress: () => void }) => (
  <Press onPress={onPress} disabled={disabled} style={[s.price, disabled && s.dim]} scale={0.92} accessibilityRole="button" accessibilityLabel={label} aria-disabled={disabled}>
    <View style={[s.lean, disabled ? s.hollow : s.solid]} />
    <Pic name="coin" color={disabled ? C.ink : C.bg} size={20} />
    <Text style={[s.priceText, { color: disabled ? C.ink : C.bg }]}>{price}</Text>
  </Press>
);

type ChipProps = {
  label: string; on: boolean; onPress: () => void; tone?: string; disabled?: boolean; role?: 'radio' | 'checkbox' | 'button'; a11y?: string; style?: StyleProp<ViewStyle>;
};
export function Chip({ label, on, onPress, tone = C.ink, disabled, role = 'radio', a11y, style }: ChipProps) {
  return (
    <Press
      onPress={onPress}
      disabled={disabled}
      scale={0.93}
      style={[s.chip, style]}
      accessibilityRole={role}
      aria-checked={role === 'button' ? undefined : on}
      accessibilityLabel={a11y ?? label}
    >
      <View style={[s.lean, s.hollow, !on && { borderColor: C.line2 }, on && { backgroundColor: tone, borderColor: tone }]} />
      <Text style={[s.chipText, on && { color: C.bg }]} numberOfLines={1}>{label}</Text>
    </Press>
  );
}

// A question in a form with its answer.
export const Field = ({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) => (
  <View style={s.field}>
    <Text style={ts.label}>{label}</Text>
    {hint && <Text style={[ts.small, s.fieldHint]}>{hint}</Text>}
    {children}
  </View>
);

// Seven chips, Monday first; white means due. The last one can't be turned off.
export const Days = ({ days, onChange }: { days: number[]; onChange: (days: number[]) => void }) => (
  <View style={s.days}>
    {DAY_NAMES.map((name, i) => {
      const on = days.includes(i);
      return (
        <Chip
          key={name}
          label={dayName(i, 1)}
          on={on}
          role="checkbox"
          a11y={tr`Due on ${dayName(i)}`}
          disabled={on && days.length === 1}
          onPress={() => onChange(on ? days.filter(d => d !== i) : [...days, i].sort((a, b) => a - b))}
          style={s.day}
        />
      );
    })}
  </View>
);

// How far something is, from the left.
export const Way = ({ value, max, style }: { value: number; max: number; style?: StyleProp<ViewStyle> }) => (
  <View style={[s.way, style]}><View style={[s.wayIn, { width: `${max > 0 ? Math.min(100, (100 * value) / max) : 0}%` }]} /></View>
);
// How much of a day (or of all Mondays) got done, from the bottom: your colour for all of it, a red foot for nothing once the day is over.
export const Meter = ({ due, done, open, width = 24, height }: { due: number; done: number; open?: boolean; width?: number; height: number }) => (
  <View style={[s.meter, { width, height }, !due && { borderColor: C.line }]}>
    {due > 0 && !(open && !done) && <View style={{ height: done ? `${(100 * done) / due}%` : 5, backgroundColor: done >= due ? C.led : done ? C.ink : C.red }} />}
  </View>
);

// A number over time: a dot for each value, at its height between the lowest and the highest.
export function Trend({ values, rows = 5, pitch = 7 }: { values: number[]; rows?: number; pitch?: number }) {
  const min = Math.min(...values), max = Math.max(...values), row = (v: number) => rows - 1 - (max > min ? Math.round(((v - min) / (max - min)) * (rows - 1)) : 0);
  const at = (x: number, y: number) => `M${x + 0.5} ${y + 0.5}h.01`;
  return (
    <Svg width={values.length * pitch} height={rows * pitch} viewBox={`0 0 ${values.length} ${rows}`}>
      <Path d={values.flatMap((_, x) => Array.from({ length: rows }, (_, y) => at(x, y))).join('')} stroke={C.line2} strokeWidth={0.4} strokeLinecap="round" />
      <Path d={values.map((v, x) => at(x, row(v))).join('')} stroke={C.ink} strokeWidth={0.95} strokeLinecap="round" />
    </Svg>
  );
}

const MARKS = [0, 1, 2].map(i => claw(92 + i * 34, 4 + i * 2, 24 + i * 36, 92 - i * 4, [6, 8, 5][i], i * 5)).join('');
// `k` is how full it is (0 to 1), `on` means done: it takes your colour and three claw marks once the blow has landed.
type SlabProps = {
  title: string; text?: string; k: number; on?: boolean; right?: string; note?: string; onPress?: () => void; onLongPress?: () => void; label: string; role?: 'checkbox' | 'button'; mixed?: boolean;
  quiet?: boolean; low?: boolean; late?: boolean; side?: number; children?: ReactNode;
};
// A slanted bar across the whole page: a habit, or anything else that fills up. The words turn black where the white has come.
export function Slab({ title, text, k, on = false, right, note, onPress, onLongPress, label, role = 'button', mixed, quiet, low: flat, late = true, side = 0, children }: SlabProps) {
  const width = Math.min(useWindowDimensions().width, WIDE) + 28, fill = useRef(new Animated.Value(on ? 1 : k)).current, tear = useRef(new Animated.Value(on ? 1 : 0)).current, [lit, setLit] = useState(on);
  useEffect(() => {
    const go = (v: Animated.Value, toValue: number, duration: number) => Animated.timing(v, { toValue, duration: motion.calm ? 0 : duration, easing: Easing.out(Easing.cubic), useNativeDriver: false }).start();
    go(fill, on ? 1 : k, 180);
    const wait = on && late && !motion.calm ? WIND_UP : 0, t = setTimeout(() => {
      setLit(on);
      go(tear, on ? 1 : 0, 160);
    }, wait);
    return () => clearTimeout(t);
  }, [on, k, late, fill, tear]);
  // As large as fits on one line next to what stands on the right, and else two small lines.
  const claws = Math.min(190, width * (width < 350 ? 0.36 : 0.42)), room = width - 74 - Math.max(side, 90), size = Math.max(17, Math.min(24, room / (0.62 * title.length)));
  const face = (ink: string, dim: string) => (
    <View style={[s.slabIn, { width, paddingRight: lit ? 26 + claws * 0.6 : 38 + side }]}>
      <View style={s.grow}>
        <Text style={[s.slabTitle, { color: quiet && ink === C.ink ? C.ink2 : ink, fontSize: size, lineHeight: size + 3 }]} numberOfLines={2}>{title}</Text>
        {!!text && <Text style={[s.slabText, { color: dim }]} numberOfLines={2}>{text}{!!note && <Text style={s.slabNote}>{text ? ', ' : ''}{note}</Text>}</Text>}
      </View>
      {!!right && !lit && <Text style={[s.slabRight, { color: ink }]}>{right}</Text>}
    </View>
  );
  return (
    <View style={[s.slab, flat && s.slabLow, { width }]}>
      <Pressable
        onPress={onPress}
        onLongPress={onLongPress}
        disabled={!onPress}
        style={({ pressed }) => [StyleSheet.absoluteFill, pressed && { opacity: 0.8 }]}
        accessibilityRole={onPress ? role : 'text'}
        aria-checked={role === 'checkbox' ? (on ? true : mixed ? 'mixed' : false) : undefined}
        accessibilityLabel={label}
      >
        {face(C.ink, C.ink2)}
        <Animated.View style={[s.slabFill, { backgroundColor: lit ? C.led : C.ink, width: fill.interpolate({ inputRange: [0, 1], outputRange: ['0%', '100%'] }) }]} aria-hidden importantForAccessibility="no-hide-descendants">
          {face(lit ? C.ledInk : C.bg, lit ? C.ledInk : '#3c3c44')}
        </Animated.View>
        <Animated.View style={[s.tear, { width: tear.interpolate({ inputRange: [0, 1], outputRange: [0, claws] }) }]} pointerEvents="none">
          <Svg width={claws} height={96} viewBox="0 0 190 96" preserveAspectRatio="none" style={s.marks}><Path d={MARKS} fill={C.ledInk} /></Svg>
        </Animated.View>
      </Pressable>
      <View style={[s.rim, lit && { borderColor: C.led }]} pointerEvents="none" />
      {!!children && <View style={s.slabSide} pointerEvents="box-none">{children}</View>}
    </View>
  );
}

// The time, now and at least every 10 seconds.
export function useNow() {
  const [, tick] = useReducer((n: number) => n + 1, 0);
  useEffect(() => {
    const t = setInterval(tick, 10_000);
    return () => clearInterval(t);
  }, []);
  return new Date(); // read at every render: a stored time would be hours old when you come back to the app
}

// A panel that slides up from the bottom. Drag its handle down, tap outside or press back to close it.
// `children` gets `close`, which slides the panel away before `onClose` removes it.
type SheetProps = { title: string; onClose: () => void; onOpen?: () => void; left?: ReactNode; right?: ReactNode; children: (close: () => void) => ReactNode };
// onOpen runs once the sheet has slid in: focusing a field while it is still off screen makes the web scroll it out of place.
export function Sheet({ title, onClose, onOpen, left, right, children }: SheetProps) {
  const insets = useSafeAreaInsets();
  const a = useRef(new Animated.Value(motion.calm ? 1 : 0)).current, drag = useRef(new Animated.Value(0)).current;
  const done = useRef(onClose), opened = useRef(onOpen);
  done.current = onClose;
  opened.current = onOpen;
  const closing = useRef(false);
  const close = useRef(() => {
    if (closing.current) return;
    closing.current = true;
    Animated.timing(a, { toValue: 0, duration: motion.calm ? 0 : 200, easing: Easing.in(Easing.cubic), useNativeDriver: NATIVE }).start(() => done.current());
  }).current;
  useEffect(() => {
    // It has arrived once it is a pixel away; the last thousandth would keep the keyboard waiting.
    Animated.spring(a, { toValue: 1, damping: 34, stiffness: 280, restDisplacementThreshold: 0.002, restSpeedThreshold: 0.05, useNativeDriver: NATIVE })
      .start(({ finished }) => finished && opened.current?.());
    const back = BackHandler.addEventListener('hardwareBackPress', () => {
      close();
      return true;
    });
    return () => back.remove();
  }, [a, close]);
  // Both springs stop dead: a bounce would lift the sheet off the bottom of the screen.
  const settle = () => Animated.spring(drag, { toValue: 0, damping: 35, stiffness: 300, useNativeDriver: NATIVE }).start();
  const pan = useRef(
    PanResponder.create({
      onMoveShouldSetPanResponder: (_, g) => g.dy > 4 && Math.abs(g.dy) > Math.abs(g.dx),
      onPanResponderMove: (_, g) => drag.setValue(Math.max(0, g.dy)),
      onPanResponderRelease: (_, g) => (g.dy > 90 || g.vy > 0.9 ? close() : settle()),
      onPanResponderTerminate: settle,
    }),
  ).current;
  const slide = Animated.add(a.interpolate({ inputRange: [0, 1], outputRange: [720, 0] }), drag);
  return (
    <View style={s.overlay}>
      <Animated.View style={[s.backdrop, { opacity: a }]}>
        <Pressable style={StyleSheet.absoluteFill} onPress={close} accessibilityRole="button" accessibilityLabel={tr('Close')} />
      </Animated.View>
      <KeyboardAvoidingView behavior="padding" style={s.sheetWrap} pointerEvents="box-none">
        <Animated.View
          style={[s.sheet, { paddingBottom: insets.bottom + 16, transform: [{ translateY: slide }] }]}
          accessibilityViewIsModal
          role="dialog"
          aria-modal
          aria-label={title}
        >
          <View {...pan.panHandlers} style={s.grab}>
            <View style={s.handle} />
            <View style={s.sheetHead}>
              {left}
              <Text style={s.sheetTitle} accessibilityRole="header" numberOfLines={2}>{title}</Text>
              {right}
              <RoundButton icon="close" label={tr('Close')} onPress={close} />
            </View>
          </View>
          <ScrollView style={s.sheetScroll} contentContainerStyle={s.sheetBody} keyboardShouldPersistTaps="handled" bounces={false}>
            {children(close)}
          </ScrollView>
        </Animated.View>
      </KeyboardAvoidingView>
    </View>
  );
}

export type Note = { id: number; title: string; text?: string; bad?: boolean; undo?: () => void };
export function Toast({ note, at, onClose }: { note: Note; at: ViewStyle; onClose: () => void }) {
  const a = useRef(new Animated.Value(motion.calm ? 1 : 0)).current;
  useEffect(() => {
    Animated.spring(a, { toValue: 1, friction: 8, tension: 110, useNativeDriver: NATIVE }).start();
    AccessibilityInfo.announceForAccessibility?.([note.title, note.text].filter(Boolean).join('. '));
    const t = setTimeout(onClose, note.undo ? 6000 : 2800);
    return () => clearTimeout(t);
  }, [a, note, onClose]);
  return (
    <View style={[s.toastWrap, at]} pointerEvents="box-none">
      <Animated.View style={[s.toast, { transform: [{ translateX: a.interpolate({ inputRange: [0, 1], outputRange: [-420, 0] }) }] }]} aria-live="polite">
        <View style={[s.lean, s.solid, note.bad && s.danger]} />
        {/* It can lie over a button of a sheet, so a tap puts it away. */}
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} accessible={false} tabIndex={-1} />
        <View style={s.grow} pointerEvents="none">
          <Text style={[s.toastTitle, note.bad && { color: C.ink }]}>{note.title}</Text>
          {!!note.text && <Text style={[s.toastText, note.bad && { color: C.ink }]}>{note.text}</Text>}
        </View>
        {note.undo && (
          <Press
            onPress={() => {
              note.undo!();
              onClose();
            }}
            style={s.undo}
            accessibilityRole="button"
            accessibilityLabel={tr`Undo: ${note.title}`}
          >
            <View style={[s.lean, s.undoBack]} />
            <Text style={s.undoText}>{tr('Undo')}</Text>
          </Press>
        )}
      </Animated.View>
    </View>
  );
}

// The words under a big moment: what happened, what it brings in big numbers, and the rest. Tap to go on.
export type Gain = { n: number; of: string; tone: string };
type CardProps = { title: string; lines: string[]; gains?: Gain[]; tone: string; top: number; onClose: () => void };
export function Card({ title, lines, gains = [], tone, top, onClose }: CardProps) {
  const insets = useSafeAreaInsets(), signed = (n: number) => `${n < 0 ? '−' : '+'}${Math.abs(n).toLocaleString('en-GB')}`;
  const said = [`${title}.`, ...gains.map(g => `${signed(g.n)} ${g.of}.`), ...lines].join(' ');
  useEffect(() => {
    AccessibilityInfo.announceForAccessibility?.(said);
  }, [said]);
  return (
    <Pressable
      style={[s.card, { top, paddingBottom: insets.bottom + 28 }]}
      onPress={onClose}
      accessibilityViewIsModal
      accessibilityRole="button"
      accessibilityLabel={`${said} ${tr('Continue')}`}
    >
      <View style={[s.edge, s.cardEdge]} />
      <View style={s.cardBody}>
        <Text style={[s.cardTitle, { color: tone }]}>{title}</Text>
        {gains.length > 0 && (
          <View style={s.gains}>
            {gains.map(g => (
              <View key={g.of} style={s.gain}>
                <Text style={[s.gainNumber, { color: g.tone }]}>{signed(g.n)}</Text>
                <Text style={s.cardLine}>{g.of}</Text>
              </View>
            ))}
          </View>
        )}
        {lines.map(l => <Text key={l} style={s.cardLine}>{l}</Text>)}
      </View>
      <Text style={s.cardGo}>{tr('Tap to continue')}</Text>
    </Pressable>
  );
}

const fill = { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0 } as const;
// Text styles the screens share.
const makeTexts = () => StyleSheet.create({
  title: { fontFamily: F.big, fontSize: 30, lineHeight: 35, letterSpacing: -0.6, color: C.ink },
  body: { fontFamily: F.body, fontSize: 15.5, lineHeight: 22, color: C.ink2 },
  small: { fontFamily: F.body, fontSize: 13.5, lineHeight: 18, color: C.ink2 },
  label: { fontFamily: F.big, fontSize: 17, lineHeight: 22, color: C.ink },
  name: { fontFamily: F.big, fontSize: 17, lineHeight: 21, color: C.ink },
  number: { fontFamily: F.big, fontSize: 24, lineHeight: 29, letterSpacing: -0.5, color: C.ink },
  input: { height: 54, borderWidth: 2, borderColor: C.line2, backgroundColor: C.bg, color: C.ink, paddingHorizontal: 16, fontSize: 17, fontFamily: F.medium },
});
export let ts = makeTexts();
onPaint(() => (ts = makeTexts()));

const makeStyles = () => StyleSheet.create({
  grow: { flex: 1, minWidth: 0 },
  dim: { opacity: 0.4 },
  page: { width: '100%', maxWidth: WIDE, alignSelf: 'center' },
  floor: { ...fill, top: 36, backgroundColor: C.bg }, // the slanted edge covers what is above it
  edge: { position: 'absolute', top: 0, height: 130, backgroundColor: C.bg, borderTopWidth: 4, borderColor: C.ink, transform: [{ rotate: CLIMB }] },
  screen: { paddingHorizontal: 20, paddingTop: 30, paddingBottom: 40 },
  head: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', gap: 12, marginTop: 36, marginBottom: 10 },
  headText: { fontFamily: F.big, fontSize: 24, lineHeight: 30, letterSpacing: -0.4, color: C.ink },

  row: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 76, borderBottomWidth: 2, borderColor: C.line, paddingVertical: 10 },
  rowMain: { flex: 1, minWidth: 0 },
  rowArt: { width: 46, alignItems: 'center' },

  lean: { ...fill, transform: [{ skewX: LEAN }] },
  solid: { backgroundColor: C.ink },
  hollow: { borderWidth: 2, borderColor: C.ink, backgroundColor: C.bg },
  danger: { backgroundColor: '#d4101f' },
  price: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 7, height: 46, minWidth: 88, paddingHorizontal: 16 },
  priceText: { fontFamily: F.big, fontSize: 18, lineHeight: 23 },
  button: { height: 54, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, paddingHorizontal: 16, marginHorizontal: 5 },
  buttonText: { fontFamily: F.big, fontSize: 17, lineHeight: 20, flexShrink: 1, textAlign: 'center' },
  round: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  chip: { height: 44, minWidth: 44, paddingHorizontal: 16, flexDirection: 'row', alignItems: 'center', justifyContent: 'center' },
  chipText: { fontFamily: F.bold, fontSize: 14.5, color: C.ink },
  field: { gap: 10 },
  fieldHint: { marginTop: -6 },
  days: { flexDirection: 'row', gap: 5, marginHorizontal: 5 },
  day: { flex: 1, minWidth: 0, paddingHorizontal: 0 },

  way: { height: 12, borderWidth: 2, borderColor: C.ink, transform: [{ skewX: LEAN }], overflow: 'hidden' },
  wayIn: { height: '100%', backgroundColor: C.ink },
  meter: { borderWidth: 2, borderColor: C.ink3, transform: [{ skewX: LEAN }], justifyContent: 'flex-end', overflow: 'hidden' },

  slab: { height: 74, marginBottom: 9, alignSelf: 'center', backgroundColor: C.bg, overflow: 'hidden', userSelect: 'none', transform: [{ rotate: CLIMB }, { skewX: LEAN }] },
  slabLow: { height: 62 },
  rim: { ...fill, borderWidth: 3, borderColor: C.ink },
  slabIn: { position: 'absolute', top: 0, bottom: 0, left: 0, flexDirection: 'row', alignItems: 'center', gap: 10, paddingLeft: 36, paddingRight: 38 },
  slabFill: { position: 'absolute', top: 0, bottom: 0, left: 0, overflow: 'hidden' },
  slabTitle: { fontFamily: F.big, letterSpacing: -0.4, alignSelf: 'flex-start', transform: [{ skewX: '8deg' }] },
  slabText: { fontFamily: F.semi, fontSize: 13.5, lineHeight: 17, marginTop: 1 },
  slabNote: { fontFamily: F.bold, color: C.red },
  slabRight: { fontFamily: F.big, fontSize: 22, lineHeight: 28, transform: [{ skewX: '8deg' }] },
  slabSide: { position: 'absolute', right: 34, top: 0, bottom: 0, justifyContent: 'center', transform: [{ skewX: BACK }] },
  tear: { position: 'absolute', right: 26, top: 0, bottom: 0, overflow: 'hidden' },
  marks: { position: 'absolute', right: 0, top: -14 },

  overlay: { ...fill, zIndex: 20 },
  backdrop: { ...fill, backgroundColor: 'rgba(0,0,0,0.72)' },
  sheetWrap: { flex: 1, justifyContent: 'flex-end' },
  sheet: { width: '100%', maxWidth: WIDE, maxHeight: '92%', alignSelf: 'center', backgroundColor: C.bg, borderTopWidth: 5, borderColor: C.ink },
  grab: { paddingTop: 10, paddingHorizontal: 20 },
  handle: { alignSelf: 'center', width: 44, height: 5, backgroundColor: C.line2, marginBottom: 12, transform: [{ skewX: '-30deg' }] },
  sheetHead: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingBottom: 12 },
  sheetTitle: { flex: 1, fontFamily: F.big, fontSize: 25, lineHeight: 30, letterSpacing: -0.4, color: C.ink },
  sheetScroll: { flexGrow: 0, flexShrink: 1 },
  sheetBody: { paddingHorizontal: 20, paddingTop: 4, paddingBottom: 8 },

  toastWrap: { position: 'absolute', left: 18, right: 18, alignItems: 'center', zIndex: 25 },
  toast: { width: '100%', maxWidth: WIDE - 36, flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 58, paddingLeft: 20, paddingRight: 12, paddingVertical: 10, boxShadow: '0 0 0 4px #000000' },
  toastTitle: { fontFamily: F.big, fontSize: 16, lineHeight: 20, color: C.bg },
  toastText: { fontFamily: F.medium, fontSize: 13.5, lineHeight: 18, color: '#3c3c44' },
  undo: { height: 44, paddingHorizontal: 16, alignItems: 'center', justifyContent: 'center' },
  undoBack: { backgroundColor: C.bg },
  undoText: { fontFamily: F.big, fontSize: 15, color: C.ink },

  card: { position: 'absolute', left: 0, right: 0, bottom: 0, zIndex: 30, backgroundColor: C.bg, alignItems: 'center', paddingHorizontal: 28 },
  cardEdge: { left: -60, right: -60, top: -4 },
  cardBody: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 8 },
  gains: { flexDirection: 'row', gap: 36, marginBottom: 14 },
  gain: { alignItems: 'center' },
  gainNumber: { fontFamily: F.big, fontSize: 48, lineHeight: 56, letterSpacing: -1.5 },
  cardTitle: { fontFamily: F.big, fontSize: 40, lineHeight: 46, letterSpacing: -1, textAlign: 'center', marginBottom: 8, transform: [{ rotate: CLIMB }] },
  cardLine: { fontFamily: F.medium, fontSize: 17, lineHeight: 25, color: C.ink, textAlign: 'center', maxWidth: 420 },
  cardGo: { fontFamily: F.semi, fontSize: 14, color: C.ink3 },
});
let s = makeStyles();
onPaint(() => (s = makeStyles()));

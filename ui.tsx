import { createContext, type ReactNode, useContext, useEffect, useReducer, useRef, useState } from 'react';
import {
  AccessibilityInfo, Animated, BackHandler, Easing, KeyboardAvoidingView, PanResponder, Pressable, type PressableProps, ScrollView,
  type ScrollViewInstance, type StyleProp, StyleSheet, Text, useWindowDimensions, View, type ViewInstance, type ViewStyle,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Path } from 'react-native-svg';
import { mix } from './figures';
import { DAY_NAMES, dayName, lang, tr } from './lang';
import { Badge, Icon, type IconName } from './pics';
import { C, F, motion, NATIVE, onPaint } from './theme';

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

export const WIDE = 560; // the widest the app gets on a tablet or a desktop
// How much of the stage the page starts below. The page slides up over it when you scroll, with a hill for an edge.
export const Cover = createContext(0);
export const EDGE = 26;

export function Screen({ children }: { children: ReactNode }) {
  const { width } = useWindowDimensions();
  return (
    <ScrollView ref={v => void (spots.scroll = v)} contentContainerStyle={{ paddingTop: useContext(Cover) }} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled" automaticallyAdjustKeyboardInsets>
      <View style={s.page}>
        <View style={[s.hill, { width, left: (Math.min(width, WIDE) - width) / 2 }]} pointerEvents="none">
          <Svg width={width} height={EDGE}><Path d={`M0 ${EDGE}V16Q${width * 0.22} -8 ${width * 0.5} 9T${width} 12V${EDGE}z`} fill={C.bg} /></Svg>
          <View style={s.soil} />
        </View>
        <View style={s.floor} />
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
  const ink = kind === 'primary' ? C.ledInk : C.ink, small = useWindowDimensions().width < 350;
  return (
    <Press onPress={onPress} disabled={disabled} style={[s.button, kind === 'primary' ? s.solid : kind === 'danger' && s.danger, disabled && s.dim, style]} accessibilityRole="button" accessibilityLabel={a11y ?? label} aria-disabled={disabled}>
      {icon && <Icon name={icon} size={19} color={ink} />}
      <Text style={[s.buttonText, { color: ink }, small && { fontSize: 15 }]} numberOfLines={2}>{label}</Text>
    </Press>
  );
}
export const RoundButton = ({ icon, label, onPress, disabled }: { icon: IconName; label: string; onPress: () => void; disabled?: boolean }) => (
  <Press onPress={onPress} disabled={disabled} style={[s.round, disabled && s.dim]} scale={0.88} accessibilityRole="button" accessibilityLabel={label} aria-disabled={disabled}>
    <Icon name={icon} size={20} color={C.ink} />
  </Press>
);

// What something costs. Tapping it buys it.
export const Price = ({ price, label, disabled, onPress }: { price: number; label: string; disabled: boolean; onPress: () => void }) => (
  <Press onPress={onPress} disabled={disabled} style={[s.price, disabled ? s.dim : s.solid]} scale={0.92} accessibilityRole="button" accessibilityLabel={label} aria-disabled={disabled}>
    <View style={s.coin} />
    <Text style={[s.priceText, { color: disabled ? C.ink : C.ledInk }]}>{price}</Text>
  </Press>
);

type ChipProps = {
  label: string; on: boolean; onPress: () => void; tone?: string; disabled?: boolean; role?: 'radio' | 'checkbox' | 'button'; a11y?: string; style?: StyleProp<ViewStyle>;
};
export function Chip({ label, on, onPress, tone = C.led, disabled, role = 'radio', a11y, style }: ChipProps) {
  return (
    <Press
      onPress={onPress}
      disabled={disabled}
      scale={0.93}
      style={[s.chip, on && { backgroundColor: tone }, style]}
      accessibilityRole={role}
      aria-checked={role === 'button' ? undefined : on}
      accessibilityLabel={a11y ?? label}
    >
      <Text style={[s.chipText, on && { color: C.ledInk }]} numberOfLines={1}>{label}</Text>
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

// Seven chips, Monday first; lit means due. The last one can't be turned off.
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
// How much of a day (or of all Mondays) got done, from the bottom: your colour for all of it, green for a part, a red foot for nothing once the day is over.
export const Meter = ({ due, done, open, width = 24, height }: { due: number; done: number; open?: boolean; width?: number; height: number }) => (
  <View style={[s.meter, { width, height }, !due && { opacity: 0.4 }]}>
    {due > 0 && !(open && !done) && <View style={{ height: done ? `${(100 * done) / due}%` : 6, backgroundColor: done >= due ? C.led : done ? C.leaf : C.red }} />}
  </View>
);

// A number over time: a dot for each value, at its height between the lowest and the highest.
export function Trend({ values, rows = 5, pitch = 7 }: { values: number[]; rows?: number; pitch?: number }) {
  const min = Math.min(...values), max = Math.max(...values), row = (v: number) => rows - 1 - (max > min ? Math.round(((v - min) / (max - min)) * (rows - 1)) : 0);
  const at = (x: number, y: number) => `M${x + 0.5} ${y + 0.5}h.01`;
  return (
    <Svg width={values.length * pitch} height={rows * pitch} viewBox={`0 0 ${values.length} ${rows}`}>
      <Path d={values.flatMap((_, x) => Array.from({ length: rows }, (_, y) => at(x, y))).join('')} stroke={C.line2} strokeWidth={0.4} strokeLinecap="round" />
      <Path d={values.map((v, x) => at(x, row(v))).join('')} stroke={C.led} strokeWidth={0.95} strokeLinecap="round" />
    </Svg>
  );
}

type SlabProps = {
  title: string; text?: string; color: string; k: number; on?: boolean; icon?: string; right?: string; note?: string; mark?: IconName | 'empty'; onPress?: () => void; onLongPress?: () => void; label: string;
  role?: 'checkbox' | 'button'; mixed?: boolean; quiet?: boolean; wave?: boolean; children?: ReactNode;
};
// A card that fills up with its colour: a habit, or anything else with a goal. `k` is how full it is (0 to 1) and `on` means done. What
// counts up fills like a glass, with a `wave`. `mark` is what its round button shows until it is done.
export function Slab({ title, text, color, k, on = false, icon, right, note, mark, onPress, onLongPress, label, role = 'button', mixed, quiet, wave, children }: SlabProps) {
  const fill = useRef(new Animated.Value(on ? 1 : k)).current, pop = useRef(new Animated.Value(1)).current, was = useRef(on), tint = mix(color, on ? 0.34 : 0.26, C.raised), lit = on || k > 0; // on a colour small text needs the lightest ink
  useEffect(() => {
    Animated.timing(fill, { toValue: on ? 1 : k, duration: motion.calm ? 0 : 220, easing: Easing.out(Easing.cubic), useNativeDriver: false }).start();
    if (on && !was.current && !motion.calm) {
      pop.setValue(0.5);
      Animated.spring(pop, { toValue: 1, friction: 4, tension: 180, useNativeDriver: NATIVE }).start();
    }
    was.current = on;
  }, [on, k, fill, pop]);
  return (
    <View style={s.slab}>
      <Animated.View style={[s.slabFill, { backgroundColor: tint, width: fill.interpolate({ inputRange: [0, 1], outputRange: ['0%', '100%'] }) }]} pointerEvents="none">
        {wave && !on && k > 0 && <Svg width={12} height={120} style={s.wave}><Path d={`M0 0h4${'q7 10 0 20q-7 10 0 20'.repeat(3)}h-4z`} fill={tint} /></Svg>}
      </Animated.View>
      <Pressable
        onPress={onPress}
        onLongPress={onLongPress}
        disabled={!onPress}
        style={({ pressed }) => [s.slabIn, pressed && { opacity: 0.7 }]}
        accessibilityRole={onPress ? role : 'text'}
        aria-checked={role === 'checkbox' ? (on ? true : mixed ? 'mixed' : false) : undefined}
        accessibilityLabel={label}
      >
        {!!icon && <Badge name={icon} color={color} />}
        <View style={s.grow}>
          <Text style={[ts.name, quiet && { color: C.ink2 }]} numberOfLines={2}>{title}</Text>
          {!!text && <Text style={[ts.small, lit && { color: C.ink }]} numberOfLines={3}>{text}{!!note && <Text style={[s.slabNote, lit && { color: C.ink }]}>{text ? ', ' : ''}{note}</Text>}</Text>}
        </View>
        {!!right && !on && <Text style={[s.slabRight, { color }]}>{right}</Text>}
        {!!mark && (
          <Animated.View style={[s.mark, { borderColor: color, transform: [{ scale: pop }] }, on && { backgroundColor: color }]}>
            {(on || mark !== 'empty') && <Icon name={on ? 'checkmark' : (mark as IconName)} size={on ? 24 : 19} color={on ? C.bg : color} />}
          </Animated.View>
        )}
      </Pressable>
      {children}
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
      <Animated.View style={[s.toast, note.bad && s.danger, { transform: [{ translateX: a.interpolate({ inputRange: [0, 1], outputRange: [-420, 0] }) }] }]} aria-live="polite">
        {/* It can lie over a button of a sheet, so a tap puts it away. */}
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} accessible={false} tabIndex={-1} />
        <View style={s.grow} pointerEvents="none">
          <Text style={s.toastTitle}>{note.title}</Text>
          {!!note.text && <Text style={s.toastText}>{note.text}</Text>}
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
  const since = useRef(Date.now()), insets = useSafeAreaInsets(), signed = (n: number) => `${n < 0 ? '−' : '+'}${Math.abs(n).toLocaleString('en-GB')}`;
  const said = [`${title}.`, ...gains.map(g => `${signed(g.n)} ${g.of}.`), ...lines].join(' ');
  useEffect(() => {
    AccessibilityInfo.announceForAccessibility?.(said);
  }, [said]);
  return (
    <Pressable
      style={[s.card, { top, paddingBottom: insets.bottom + 28 }]}
      onPress={() => Date.now() - since.current > 400 && onClose()} // not with the tap that was meant for the next habit
      accessibilityViewIsModal
      accessibilityRole="button"
      accessibilityLabel={`${said} ${tr('Continue')}`}
    >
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
  title: { fontFamily: F.big, fontSize: 27, lineHeight: 32, letterSpacing: -0.5, color: C.ink },
  body: { fontFamily: F.body, fontSize: 15.5, lineHeight: 22, color: C.ink2 },
  small: { fontFamily: F.body, fontSize: 13.5, lineHeight: 18, color: C.ink2 },
  label: { fontFamily: F.big, fontSize: 17, lineHeight: 22, color: C.ink },
  name: { fontFamily: F.big, fontSize: 17, lineHeight: 21, color: C.ink },
  number: { fontFamily: F.big, fontSize: 24, lineHeight: 29, letterSpacing: -0.5, color: C.ink },
  input: { height: 54, borderRadius: 16, borderWidth: 2, borderColor: C.line, backgroundColor: C.raised, color: C.ink, paddingHorizontal: 16, fontSize: 17, fontFamily: F.medium },
});
export let ts = makeTexts();
onPaint(() => (ts = makeTexts()));

const makeStyles = () => StyleSheet.create({
  grow: { flex: 1, minWidth: 0 },
  dim: { opacity: 0.45 },
  page: { width: '100%', maxWidth: WIDE, alignSelf: 'center' },
  floor: { ...fill, top: EDGE, backgroundColor: C.bg },
  hill: { position: 'absolute', top: 0 },
  soil: { height: 200, marginTop: -1, backgroundColor: C.bg },
  screen: { paddingHorizontal: 16, paddingTop: 20, paddingBottom: 40 },
  head: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', gap: 12, marginTop: 34, marginBottom: 10 },
  headText: { fontFamily: F.big, fontSize: 22, lineHeight: 28, letterSpacing: -0.3, color: C.ink },

  row: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 70, marginBottom: 8, paddingHorizontal: 12, paddingVertical: 10, borderRadius: 20, backgroundColor: C.raised },
  rowMain: { flex: 1, minWidth: 0 },
  rowArt: { width: 48, alignItems: 'center' },

  solid: { backgroundColor: C.led },
  danger: { backgroundColor: '#b02f52' },
  price: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 7, height: 44, minWidth: 80, paddingHorizontal: 14, borderRadius: 22, backgroundColor: C.line },
  priceText: { fontFamily: F.big, fontSize: 17, lineHeight: 22 },
  coin: { width: 15, height: 15, borderRadius: 8, borderWidth: 3, borderColor: '#b9820f', backgroundColor: C.gold },
  button: { height: 52, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, paddingHorizontal: 18, borderRadius: 18, backgroundColor: C.raised },
  buttonText: { fontFamily: F.big, fontSize: 16, lineHeight: 19, flexShrink: 1, textAlign: 'center' },
  round: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', backgroundColor: C.raised },
  chip: { height: 44, minWidth: 44, paddingHorizontal: 16, borderRadius: 22, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', backgroundColor: C.raised },
  chipText: { fontFamily: F.bold, fontSize: 14.5, color: C.ink },
  field: { gap: 10 },
  fieldHint: { marginTop: -6 },
  days: { flexDirection: 'row', gap: 5 },
  day: { flex: 1, minWidth: 0, paddingHorizontal: 0 },

  way: { height: 10, borderRadius: 6, backgroundColor: C.raised, overflow: 'hidden' },
  wayIn: { height: '100%', borderRadius: 6, backgroundColor: C.led },
  meter: { borderRadius: 9, backgroundColor: C.raised, justifyContent: 'flex-end', overflow: 'hidden' },

  slab: { flexDirection: 'row', alignItems: 'stretch', minHeight: 70, marginBottom: 8, borderRadius: 20, backgroundColor: C.raised, overflow: 'hidden', userSelect: 'none' },
  slabFill: { position: 'absolute', top: 0, bottom: 0, left: 0 },
  wave: { position: 'absolute', right: -11, top: 0 },
  slabIn: { flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 12, paddingVertical: 10 },
  slabNote: { fontFamily: F.bold, color: C.red },
  slabRight: { fontFamily: F.big, fontSize: 18, lineHeight: 24 },
  mark: { width: 40, height: 40, borderRadius: 20, borderWidth: 3, alignItems: 'center', justifyContent: 'center' },

  overlay: { ...fill, zIndex: 20 },
  backdrop: { ...fill, backgroundColor: 'rgba(8,8,28,0.66)' },
  sheetWrap: { flex: 1, justifyContent: 'flex-end' },
  sheet: { width: '100%', maxWidth: WIDE, maxHeight: '92%', alignSelf: 'center', backgroundColor: C.bg, borderTopLeftRadius: 28, borderTopRightRadius: 28 },
  grab: { paddingTop: 10, paddingHorizontal: 20 },
  handle: { alignSelf: 'center', width: 44, height: 5, borderRadius: 3, backgroundColor: C.line2, marginBottom: 12 },
  sheetHead: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingBottom: 12 },
  sheetTitle: { flex: 1, fontFamily: F.big, fontSize: 23, lineHeight: 28, letterSpacing: -0.3, color: C.ink },
  sheetScroll: { flexGrow: 0, flexShrink: 1 },
  sheetBody: { paddingHorizontal: 20, paddingTop: 4, paddingBottom: 8 },

  toastWrap: { position: 'absolute', left: 14, right: 14, alignItems: 'center', zIndex: 25 },
  toast: { width: '100%', maxWidth: WIDE - 28, flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 58, paddingLeft: 18, paddingRight: 8, paddingVertical: 8, borderRadius: 20, overflow: 'hidden', backgroundColor: C.line, boxShadow: '0 6px 24px rgba(6,6,24,0.5)' },
  toastTitle: { fontFamily: F.big, fontSize: 16, lineHeight: 20, color: C.ink },
  toastText: { fontFamily: F.medium, fontSize: 13.5, lineHeight: 18, color: C.ink },
  undo: { height: 42, paddingHorizontal: 16, borderRadius: 21, alignItems: 'center', justifyContent: 'center', backgroundColor: C.bg },
  undoText: { fontFamily: F.big, fontSize: 15, color: C.led },

  card: { position: 'absolute', left: 0, right: 0, bottom: 0, zIndex: 30, backgroundColor: C.bg, alignItems: 'center', paddingHorizontal: 28 },
  cardBody: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 8 },
  gains: { flexDirection: 'row', gap: 36, marginBottom: 14 },
  gain: { alignItems: 'center' },
  gainNumber: { fontFamily: F.big, fontSize: 46, lineHeight: 54, letterSpacing: -1.2 },
  cardTitle: { fontFamily: F.big, fontSize: 38, lineHeight: 44, letterSpacing: -0.8, textAlign: 'center', marginBottom: 8 },
  cardLine: { fontFamily: F.medium, fontSize: 17, lineHeight: 25, color: C.ink, textAlign: 'center', maxWidth: 420 },
  cardGo: { fontFamily: F.semi, fontSize: 14, color: C.ink3 },
});
let s = makeStyles();
onPaint(() => (s = makeStyles()));

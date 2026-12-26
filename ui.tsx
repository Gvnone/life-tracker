import Ionicons from '@expo/vector-icons/Ionicons';
import { type ComponentProps, type ReactNode, useEffect, useReducer, useRef } from 'react';
import {
  AccessibilityInfo, Animated, BackHandler, Easing, KeyboardAvoidingView, PanResponder, Pressable, type PressableProps, ScrollView,
  type ScrollViewInstance, type StyleProp, StyleSheet, Text, View, type ViewInstance, type ViewStyle,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Path } from 'react-native-svg';
import { LedIcon } from './board';
import { alpha, C, F, glow, motion, NATIVE, onPaint } from './theme';

export const Icon = Ionicons;
export type IconName = ComponentProps<typeof Ionicons>['name'];
export const DAY_NAMES = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
export const plural = (n: number, word: string) => `${n.toLocaleString('en-GB')} ${word}${n === 1 ? '' : 's'}`;
export const cap = (w: string) => w[0].toUpperCase() + w.slice(1);
export const low = (w: string) => w[0].toLowerCase() + w.slice(1);
export const list = (words: (string | false | 0 | null | undefined)[]) => {
  const all = words.filter(Boolean);
  return all.length > 1 ? `${all.slice(0, -1).join(', ')} and ${all[all.length - 1]}` : String(all[0] ?? '');
};
// A day key as people say it: "Tuesday 22 December".
export const dateText = (day: string, o: Intl.DateTimeFormatOptions = { weekday: 'long', day: 'numeric', month: 'long' }) => {
  const [y, m, d] = day.split('-').map(Number);
  return new Date(y, m - 1, d).toLocaleDateString('en-GB', o);
};

// What the tour points at: these parts of the page put themselves in here, with `ref={spot('quest')}`.
export type Spot = 'root' | 'board' | 'page' | 'habit' | 'quest' | 'strip' | 'add' | 'line' | 'stats' | 'bosses' | 'gear' | 'items' | 'friends';
export const spots: { [name in Spot]?: ViewInstance | null } & { scroll?: ScrollViewInstance | null } = {};
export const spot = (name: Spot) => (view: ViewInstance | null) => void (spots[name] = view);

export const Screen = ({ children }: { children: ReactNode }) => (
  <ScrollView ref={v => void (spots.scroll = v)} contentContainerStyle={s.screen} keyboardShouldPersistTaps="handled" automaticallyAdjustKeyboardInsets>
    <View ref={spot('page')}>{children}</View>
  </ScrollView>
);
export const Head = ({ title, right }: { title: string; right?: ReactNode }) => (
  <View style={s.head}>
    <Text style={s.headText} accessibilityRole="header">{title}</Text>
    {typeof right === 'string' ? <Text style={ts.small}>{right}</Text> : right}
  </View>
);

// A line in a list: a picture, a name with something about it, and what you can do on the right.
type RowProps = { art: ReactNode; title: string; text: ReactNode; quiet?: boolean; right?: ReactNode; onPress?: () => void; label?: string; children?: ReactNode };
export function Row({ art, title, text, quiet, right, onPress, label, children }: RowProps) {
  const main = (
    <>
      <View style={s.rowArt}>{art}</View>
      <View style={s.grow}>
        <Text style={[ts.name, quiet && { color: C.ink2 }]} numberOfLines={2}>{title}</Text>
        {text ? <Text style={ts.small}>{text}</Text> : null}
        {children}
      </View>
    </>
  );
  return (
    <View style={s.row}>
      {onPress ? <Pressable onPress={onPress} style={s.rowMain} accessibilityRole="button" accessibilityLabel={label}>{main}</Pressable> : <View style={s.rowMain}>{main}</View>}
      {right}
    </View>
  );
}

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
  const ink = kind === 'primary' ? C.ledInk : kind === 'danger' ? C.hp : C.ink;
  return (
    <Press
      onPress={onPress}
      disabled={disabled}
      style={[s.button, kind === 'primary' ? s.buttonPrimary : s.buttonGhost, disabled && s.dim, style]}
      accessibilityRole="button"
      accessibilityLabel={a11y ?? label}
      aria-disabled={disabled}
    >
      {icon && <Icon name={icon} size={19} color={ink} />}
      <Text style={[s.buttonText, { color: ink }]}>{label}</Text>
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
  <Press onPress={onPress} disabled={disabled} style={[s.price, disabled && s.dim]} scale={0.92} accessibilityRole="button" accessibilityLabel={label} aria-disabled={disabled}>
    <LedIcon name="coin" color={C.gold} size={20} unlit={false} />
    <Text style={s.priceText}>{price}</Text>
  </Press>
);

type ChipProps = {
  label: string; on: boolean; onPress: () => void; tone?: string; disabled?: boolean; role?: 'radio' | 'checkbox' | 'button'; a11y?: string;
  style?: StyleProp<ViewStyle>; children?: ReactNode;
};
export function Chip({ label, on, onPress, tone = C.led, disabled, role = 'radio', a11y, style, children }: ChipProps) {
  return (
    <Press
      onPress={onPress}
      disabled={disabled}
      scale={0.93}
      style={[s.chip, on && { backgroundColor: tone, borderColor: tone }, style]}
      accessibilityRole={role}
      aria-checked={role === 'button' ? undefined : on}
      accessibilityLabel={a11y ?? label}
    >
      {children}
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

// Seven chips, Monday first; lit means due. The last lit day can't be turned off.
export const Days = ({ days, onChange }: { days: number[]; onChange: (days: number[]) => void }) => (
  <View style={s.days}>
    {DAY_NAMES.map((name, i) => {
      const on = days.includes(i);
      return (
        <Chip
          key={name}
          label={name[0]}
          on={on}
          role="checkbox"
          a11y={`Due on ${name}`}
          disabled={on && days.length === 1}
          onPress={() => onChange(on ? days.filter(d => d !== i) : [...days, i].sort((a, b) => a - b))}
          style={s.day}
        />
      );
    })}
  </View>
);

const dot = (x: number, y: number) => `M${x} ${y}h.01`;
// Small LEDs in a row that light up with progress.
export function Leds({ value, max, count = 10, color = C.led, pitch = 9 }: { value: number; max: number; count?: number; color?: string; pitch?: number }) {
  const lit = max > 0 ? Math.min(count, Math.floor((value / max) * count + 1e-9) || (value > 0 ? 1 : 0)) : 0;
  const path = (from: number, to: number) => Array.from({ length: to - from }, (_, i) => dot(from + i + 0.5, 0.5)).join('');
  return (
    <Svg width={count * pitch} height={pitch} viewBox={`0 0 ${count} 1`}>
      {lit < count && <Path d={path(lit, count)} stroke={C.line} strokeWidth={0.66} strokeLinecap="round" />}
      {lit > 0 && <Path d={path(0, lit)} stroke={color} strokeWidth={0.66} strokeLinecap="round" />}
    </Svg>
  );
}

// A day as a column of LEDs, one for every habit due, lit from the bottom for the ones done.
export function Stack({ due, done, color = C.led, height }: { due: number; done: number; color?: string; height: number }) {
  const pitch = Math.min(10, height / Math.max(1, due)), path = (from: number, to: number) =>
    Array.from({ length: to - from }, (_, i) => dot(5, height - pitch * (from + i + 0.5))).join('');
  return (
    <Svg width={10} height={height}>
      {due > done && <Path d={path(done, due)} stroke={C.line2} strokeWidth={pitch * 0.72} strokeLinecap="round" />}
      {done > 0 && <Path d={path(0, done)} stroke={color} strokeWidth={pitch * 0.72} strokeLinecap="round" />}
      {!due && <Path d={`M2.5 ${height - 4}h5`} stroke={C.line2} strokeWidth={2} strokeLinecap="round" />}
    </Svg>
  );
}

// A number over time: a column of LEDs for each value, lit at its height between the lowest and the highest.
export function Trend({ values, color, rows = 5, pitch = 7 }: { values: number[]; color: string; rows?: number; pitch?: number }) {
  const min = Math.min(...values), max = Math.max(...values), row = (v: number) => rows - 1 - (max > min ? Math.round(((v - min) / (max - min)) * (rows - 1)) : 0);
  const at = (x: number, y: number) => dot(x + 0.5, y + 0.5);
  return (
    <Svg width={values.length * pitch} height={rows * pitch} viewBox={`0 0 ${values.length} ${rows}`}>
      <Path d={values.flatMap((_, x) => Array.from({ length: rows }, (_, y) => at(x, y))).join('')} stroke={C.line} strokeWidth={0.66} strokeLinecap="round" />
      <Path d={values.map((v, x) => at(x, row(v))).join('')} stroke={color} strokeWidth={0.8} strokeLinecap="round" />
    </Svg>
  );
}

const ring = (r: number, from: number, to: number, count: number) =>
  Array.from({ length: to - from }, (_, i) => {
    const a = ((from + i) / count) * 2 * Math.PI - Math.PI / 2;
    return dot(28 + r * Math.cos(a), 28 + r * Math.sin(a));
  }).join('');
type LampProps = { on: boolean; value?: number; goal?: number; icon?: IconName; onPress: () => void; label: string };
// The big arcade button that ticks a habit. Its ring of LEDs shows how far a counted habit or a timer is; done, the whole lamp lights up.
export function Lamp({ on, value = 0, goal = 1, icon, onPress, label }: LampProps) {
  const pop = useRef(new Animated.Value(1)).current, was = useRef(on);
  useEffect(() => {
    if (on && !was.current && !motion.calm) {
      pop.setValue(0.7);
      Animated.spring(pop, { toValue: 1, friction: 4, tension: 160, useNativeDriver: NATIVE }).start();
    }
    was.current = on;
  }, [on, pop]);
  const count = goal > 1 && goal <= 16 ? goal : 16, lit = on ? count : Math.min(count - 1, Math.floor((value / goal) * count));
  return (
    <Press
      onPress={onPress}
      style={s.lamp}
      scale={0.9}
      accessibilityRole="checkbox"
      aria-checked={on ? true : value > 0 ? 'mixed' : false}
      accessibilityLabel={label}
    >
      <Svg width={56} height={56} style={StyleSheet.absoluteFill}>
        {lit < count && <Path d={ring(25, lit, count, count)} stroke={C.line2} strokeWidth={3.4} strokeLinecap="round" />}
        {lit > 0 && <Path d={ring(25, 0, lit, count)} stroke={C.led} strokeWidth={3.4} strokeLinecap="round" />}
      </Svg>
      <Animated.View style={[s.lampFace, on && s.lampOn, { transform: [{ scale: pop }] }]}>
        {on ? <Icon name="checkmark-sharp" size={24} color={C.ledInk} /> : icon ? <Icon name={icon} size={20} color={C.led} /> : value > 0 ? <Text style={s.lampText}>{value > 999 ? `${Math.round(value / 100) / 10}K` : value}</Text> : null}
      </Animated.View>
    </Press>
  );
}

// A number that floats up and fades, like "+14 XP" from a tick.
export function Float({ text, style }: { text: string; style: ViewStyle }) {
  const a = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.timing(a, { toValue: 1, duration: 1000, easing: Easing.out(Easing.quad), useNativeDriver: NATIVE }).start();
  }, [a]);
  if (motion.calm) return null;
  const move = {
    opacity: a.interpolate({ inputRange: [0, 0.6, 1], outputRange: [1, 1, 0] }),
    transform: [{ translateY: a.interpolate({ inputRange: [0, 1], outputRange: [0, -22] }) }],
  };
  return (
    <Animated.View style={[s.float, style, move]} pointerEvents="none">
      <Text style={s.floatText} numberOfLines={1}>{text}</Text>
    </Animated.View>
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
        <Pressable style={StyleSheet.absoluteFill} onPress={close} accessibilityRole="button" accessibilityLabel="Close" />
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
              <RoundButton icon="close" label="Close" onPress={close} />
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

export type Note = { id: number; title: string; text?: string; tone?: string; undo?: () => void };
export function Toast({ note, top, onClose }: { note: Note; top: number; onClose: () => void }) {
  const a = useRef(new Animated.Value(motion.calm ? 1 : 0)).current;
  useEffect(() => {
    Animated.spring(a, { toValue: 1, friction: 8, tension: 110, useNativeDriver: NATIVE }).start();
    AccessibilityInfo.announceForAccessibility?.([note.title, note.text].filter(Boolean).join('. '));
    const t = setTimeout(onClose, note.undo ? 6000 : 2800);
    return () => clearTimeout(t);
  }, [a, note, onClose]);
  return (
    <View style={[s.toastWrap, { top }]} pointerEvents="box-none">
      <Animated.View style={[s.toast, { transform: [{ translateY: a.interpolate({ inputRange: [0, 1], outputRange: [-14, 0] }) }] }]} aria-live="polite">
        <View style={[s.toastLed, { backgroundColor: note.tone ?? C.led, boxShadow: `0 0 10px ${note.tone ?? C.led}` }]} />
        <View style={s.grow}>
          <Text style={s.toastTitle}>{note.title}</Text>
          {!!note.text && <Text style={ts.small}>{note.text}</Text>}
        </View>
        {note.undo && (
          <Press
            onPress={() => {
              note.undo!();
              onClose();
            }}
            style={s.undo}
            accessibilityRole="button"
            accessibilityLabel={`Undo: ${note.title}`}
          >
            <Text style={s.undoText}>Undo</Text>
          </Press>
        )}
      </Animated.View>
    </View>
  );
}

// The words under a big moment on the board: what happened, what it brings in big LED numbers, and the rest. Tap to go on.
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
      accessibilityLabel={`${said} Continue`}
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
      <Text style={s.cardGo}>Tap to continue</Text>
    </Pressable>
  );
}

const fill = { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0 } as const;
export const WIDE = 560; // the widest the app gets on a tablet or a desktop
// Text styles the screens share. They never use the LED colour, so they don't change with it.
export const ts = StyleSheet.create({
  title: { fontFamily: F.title, fontSize: 32, lineHeight: 37, letterSpacing: -0.6, color: C.ink },
  body: { fontFamily: F.body, fontSize: 15.5, lineHeight: 22, color: C.ink2 },
  small: { fontFamily: F.body, fontSize: 13.5, lineHeight: 18, color: C.ink2 },
  label: { fontFamily: F.semi, fontSize: 15, color: C.ink },
  name: { fontFamily: F.semi, fontSize: 16.5, lineHeight: 21, color: C.ink },
  number: { fontFamily: F.dot, fontSize: 26, lineHeight: 30, color: C.ink },
  input: {
    height: 54, borderRadius: 16, borderWidth: 1, borderColor: C.line2, backgroundColor: C.bg, color: C.ink, paddingHorizontal: 16, fontSize: 17, fontFamily: F.medium,
  },
});

const makeStyles = () => StyleSheet.create({
  grow: { flex: 1 },
  dim: { opacity: 0.4 },
  screen: { paddingHorizontal: 20, paddingTop: 18, paddingBottom: 36, width: '100%', maxWidth: WIDE, alignSelf: 'center' },
  head: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', gap: 12, marginTop: 34, marginBottom: 10 },
  headText: { fontFamily: F.bold, fontSize: 20, lineHeight: 26, color: C.ink },

  row: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 76, borderBottomWidth: 1, borderColor: C.line },
  rowMain: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 14, minHeight: 75, paddingVertical: 10 },
  rowArt: { width: 44, alignItems: 'center' },
  price: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, height: 46, minWidth: 92, paddingHorizontal: 14, borderRadius: 23, backgroundColor: C.raised },
  priceText: { fontFamily: F.dot, fontSize: 21, lineHeight: 25, color: C.gold },

  button: { height: 54, borderRadius: 27, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, paddingHorizontal: 22 },
  buttonPrimary: { backgroundColor: C.led },
  buttonGhost: { borderWidth: 1, borderColor: C.line2 },
  buttonText: { fontFamily: F.bold, fontSize: 16 },
  round: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', backgroundColor: C.raised },
  chip: {
    height: 44, minWidth: 44, paddingHorizontal: 15, borderRadius: 22, borderWidth: 1, borderColor: C.line2, flexDirection: 'row', alignItems: 'center',
    justifyContent: 'center', gap: 7,
  },
  chipText: { fontFamily: F.semi, fontSize: 14.5, color: C.ink },
  field: { gap: 10 },
  fieldHint: { marginTop: -6 },
  days: { flexDirection: 'row', gap: 5 },
  day: { flex: 1, minWidth: 0, paddingHorizontal: 0 },

  lamp: { width: 56, height: 56, alignItems: 'center', justifyContent: 'center' },
  lampFace: {
    width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center', backgroundColor: C.raised,
    boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.14), inset 0 -3px 5px rgba(0,0,0,0.5)',
  },
  lampOn: { backgroundColor: C.led, boxShadow: `inset 0 2px 3px rgba(255,255,255,0.55), inset 0 -4px 6px ${alpha(C.ledDeep, 0.9)}, 0 0 20px ${glow(0.55)}` },
  lampText: { fontFamily: F.dot, fontSize: 17, lineHeight: 21, color: C.led },
  float: { position: 'absolute' },
  floatText: { fontFamily: F.dot, fontSize: 19, color: C.led },

  overlay: { ...fill, zIndex: 20 },
  backdrop: { ...fill, backgroundColor: 'rgba(0,0,0,0.66)' },
  sheetWrap: { flex: 1, justifyContent: 'flex-end' },
  sheet: { width: '100%', maxWidth: WIDE, maxHeight: '92%', alignSelf: 'center', backgroundColor: C.sheet, borderTopLeftRadius: 28, borderTopRightRadius: 28 },
  grab: { paddingTop: 10, paddingHorizontal: 20 },
  handle: { alignSelf: 'center', width: 40, height: 5, borderRadius: 3, backgroundColor: C.line2, marginBottom: 12 },
  sheetHead: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingBottom: 12 },
  sheetTitle: { flex: 1, fontFamily: F.title, fontSize: 24, lineHeight: 28, letterSpacing: -0.3, color: C.ink },
  sheetScroll: { flexGrow: 0, flexShrink: 1 },
  sheetBody: { paddingHorizontal: 20, paddingTop: 4, paddingBottom: 8 },

  toastWrap: { position: 'absolute', left: 12, right: 12, alignItems: 'center', zIndex: 25 },
  toast: {
    width: '100%', maxWidth: WIDE - 24, flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 56, borderRadius: 18, paddingLeft: 18, paddingRight: 8,
    paddingVertical: 10, backgroundColor: '#24211d', boxShadow: '0 14px 34px rgba(0,0,0,0.7)',
  },
  toastLed: { width: 9, height: 9, borderRadius: 5 },
  toastTitle: { fontFamily: F.semi, fontSize: 15.5, lineHeight: 20, color: C.ink },
  undo: { height: 44, paddingHorizontal: 16, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  undoText: { fontFamily: F.bold, fontSize: 15, color: C.led },

  card: { position: 'absolute', left: 0, right: 0, bottom: 0, zIndex: 30, backgroundColor: C.bg, alignItems: 'center', paddingHorizontal: 28 },
  cardBody: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 8 },
  gains: { flexDirection: 'row', gap: 36, marginBottom: 14 },
  gain: { alignItems: 'center' },
  gainNumber: { fontFamily: F.dot, fontSize: 54, lineHeight: 60, letterSpacing: -2 },
  cardTitle: { fontFamily: F.title, fontSize: 40, lineHeight: 46, letterSpacing: -0.8, textAlign: 'center', marginBottom: 8 },
  cardLine: { fontFamily: F.medium, fontSize: 17, lineHeight: 25, color: C.ink, textAlign: 'center', maxWidth: 420 },
  cardGo: { fontFamily: F.medium, fontSize: 14, color: C.ink3 },
});
let s = makeStyles();
onPaint(() => (s = makeStyles()));

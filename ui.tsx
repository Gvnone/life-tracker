import Ionicons from '@expo/vector-icons/Ionicons';
import { BlurView } from 'expo-blur';
import { type ComponentProps, createContext, type ReactNode, useContext, useEffect, useMemo, useRef, useState } from 'react';
import {
  AccessibilityInfo, Animated, BackHandler, Easing, KeyboardAvoidingView, PanResponder, Platform, Pressable, type PressableProps, ScrollView,
  type StyleProp, StyleSheet, Text, View, type ViewStyle,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { KO_XP, MAX_HP, type Recap, type Stat } from './habits';
import { SPRITES } from './sprites';
import { alpha, C, F, glow, motion, NATIVE, onPaint, STAT_INK } from './theme';

export const Icon = Ionicons;
export type IconName = ComponentProps<typeof Ionicons>['name'];
export type Note = { id: number; kicker?: string; big: string; small?: string; tone?: string };
const DAY_NAMES = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

// The room the floating top bar and tab bar take, so a screen can scroll under them.
export const Room = createContext({ top: 0, bottom: 0 });

export function Screen({ children }: { children: ReactNode }) {
  const { top, bottom } = useContext(Room);
  return (
    <ScrollView
      contentContainerStyle={[s.screen, { paddingTop: top + 14, paddingBottom: bottom + 28 }]}
      scrollIndicatorInsets={{ top, bottom }}
      keyboardShouldPersistTaps="handled"
      automaticallyAdjustKeyboardInsets
    >
      {children}
    </ScrollView>
  );
}

export const Title = ({ kicker, title, right }: { kicker?: string; title: string; right?: ReactNode }) => (
  <View style={s.titleRow}>
    <View style={s.grow}>
      {kicker && <Text style={ts.kicker}>{kicker}</Text>}
      <Text style={s.title} accessibilityRole="header">{title}</Text>
    </View>
    {right}
  </View>
);

export const Card = ({ lit, style, children }: { lit?: boolean; style?: StyleProp<ViewStyle>; children: ReactNode }) => (
  <View style={[s.card, lit && s.cardLit, style]}>{children}</View>
);

// A card's heading: a lit LED pip and a small caps title, with something on the right.
export const Head = ({ title, right }: { title: string; right?: ReactNode }) => (
  <View style={s.head}>
    <View style={s.pip} />
    <Text style={s.eyebrow} accessibilityRole="header">{title}</Text>
    {typeof right === 'string' ? <Text style={s.headRight}>{right}</Text> : right}
  </View>
);

export const Term = ({ label, value, tone = C.ink2 }: { label: string; value: string; tone?: string }) => (
  <View style={s.term}>
    <Text style={s.termLabel}>{label}</Text>
    <Text style={[s.termValue, { color: tone }]}>{value}</Text>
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
  label: string; onPress: () => void; icon?: IconName; kind?: 'primary' | 'ghost' | 'danger'; disabled?: boolean; a11y?: string;
  style?: StyleProp<ViewStyle>;
};
export function Button({ label, onPress, icon, kind = 'primary', disabled, a11y, style }: ButtonProps) {
  const ink = kind === 'primary' ? C.ledInk : kind === 'danger' ? C.hp : C.ink;
  return (
    <Press
      onPress={onPress}
      disabled={disabled}
      style={[s.button, kind === 'primary' ? s.buttonPrimary : s.buttonGhost, kind === 'danger' && s.buttonDanger, disabled && s.dim, style]}
      accessibilityRole="button"
      accessibilityLabel={a11y ?? label}
      aria-disabled={disabled}
    >
      {icon && <Icon name={icon} size={19} color={ink} />}
      <Text style={[s.buttonText, { color: ink }]}>{label}</Text>
    </Press>
  );
}

type ChipProps = {
  label: string; on: boolean; onPress: () => void; tone?: string; disabled?: boolean; role?: 'radio' | 'checkbox' | 'button'; a11y?: string;
  style?: StyleProp<ViewStyle>; children?: ReactNode;
};
export function Chip({ label, on, onPress, tone, disabled, role = 'radio', a11y, style, children }: ChipProps) {
  const lit = tone ?? C.led;
  return (
    <Press
      onPress={onPress}
      disabled={disabled}
      scale={0.93}
      style={[s.chip, on && { backgroundColor: lit, borderColor: lit, boxShadow: `0 0 16px ${alpha(lit, 0.35)}` }, disabled && s.dim, style]}
      accessibilityRole={role}
      aria-checked={role === 'button' ? undefined : on}
      accessibilityLabel={a11y ?? label}
    >
      {children}
      <Text style={[s.chipText, on && { color: C.ledInk }]} numberOfLines={1}>{label}</Text>
    </Press>
  );
}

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

export const Tag = ({ stat }: { stat: Stat }) => (
  <View style={[s.tag, { backgroundColor: alpha(STAT_INK[stat], 0.15) }]}>
    <Text style={[s.tagText, { color: STAT_INK[stat] }]}>{stat}</Text>
  </View>
);

export const Coin = ({ size = 14 }: { size?: number }) => (
  <View style={[s.coin, { width: size, height: size, borderRadius: size, borderWidth: Math.max(2, Math.round(size / 6)) }]} />
);

type RingProps = { size: number; value: number; max: number; dots?: number; color?: string; lap?: number; label?: string; children?: ReactNode };
// A circle of LED dots that light up with progress. When `lap` (the level) goes up it fills all the way first.
export function Ring({ size, value, max, dots = 24, color, lap = 0, label, children }: RingProps) {
  const ratio = max > 0 ? Math.min(1, Math.max(0, value / max)) : 0;
  const p = useRef(new Animated.Value(ratio)).current;
  const laps = useRef(lap);
  useEffect(() => {
    const to = (v: number, duration = motion.calm ? 0 : 700) =>
      Animated.timing(p, { toValue: v, duration, easing: Easing.out(Easing.cubic), useNativeDriver: NATIVE });
    (lap > laps.current ? Animated.sequence([to(1), to(0, 0), to(ratio)]) : to(ratio)).start();
    laps.current = lap;
  }, [ratio, lap, p]);
  const lights = useMemo(
    () => Array.from({ length: dots }, (_, i) => p.interpolate({ inputRange: [i / dots, (i + 1) / dots], outputRange: [0.14, 1], extrapolate: 'clamp' })),
    [dots, p],
  );
  const ink = color ?? C.led, d = Math.max(3, Math.round(size / 14)), r = size / 2 - d;
  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }} accessible={!!label} accessibilityLabel={label}>
      {lights.map((opacity, i) => {
        const t = (i / dots) * 2 * Math.PI - Math.PI / 2;
        const at = { left: size / 2 + r * Math.cos(t) - d / 2, top: size / 2 + r * Math.sin(t) - d / 2 };
        return <Animated.View key={i} style={[s.light, at, { width: d, height: d, backgroundColor: ink, boxShadow: `0 0 ${d + 3}px ${alpha(ink, 0.8)}`, opacity }]} />;
      })}
      {children}
    </View>
  );
}

type BarProps = { value: number; max: number; color: string; height?: number; lap?: number; cells?: number };
// A bar that slides to its value; `cells` cuts it into segments (one HP cell is one missed habit).
export function Bar({ value, max, color, height = 8, lap = 0, cells = 0 }: BarProps) {
  const ratio = max > 0 ? Math.min(1, Math.max(0, value / max)) : 0;
  const w = useRef(new Animated.Value(ratio)).current;
  const laps = useRef(lap);
  useEffect(() => {
    const to = (v: number, duration = motion.calm ? 0 : 600) =>
      Animated.timing(w, { toValue: v, duration, easing: Easing.out(Easing.cubic), useNativeDriver: false });
    (lap > laps.current ? Animated.sequence([to(1), to(0, 0), to(ratio)]) : to(ratio)).start();
    laps.current = lap;
  }, [ratio, lap, w]);
  const width = w.interpolate({ inputRange: [0, 1], outputRange: ['0%', '100%'] });
  return (
    <View style={[s.track, { height }]}>
      <Animated.View style={[s.fill, { width, backgroundColor: color, boxShadow: `0 0 12px ${alpha(color, 0.5)}` }]} />
      {cells > 1 && (
        <View style={s.cells}>
          {Array.from({ length: cells }, (_, i) => <View key={i} style={[s.cell, i === cells - 1 && s.cellLast]} />)}
        </View>
      )}
    </View>
  );
}

const EYE = '#ffe9a8', BONE = '#efe9d8';
// Pixel art drawn as LED dots, unlit ones faintly visible like on a real dot-matrix panel.
export function Sprite({ name, size, dead = false }: { name: string; size: number; dead?: boolean }) {
  const art = SPRITES[name] ?? SPRITES['Stone Golem'];
  const px = size / art.rows.length, d = px * 0.84;
  const ink: Record<string, string> = dead
    ? { '#': '#2f353e', '+': '#232830', o: '#181c21', '*': '#2f353e' }
    : { '#': art.body, '+': art.shade, o: EYE, '*': BONE };
  return (
    <View style={{ width: size, height: size }} accessible accessibilityRole="image" accessibilityLabel={name}>
      {art.rows.map((row, y) => (
        <View key={y} style={s.pxRow}>
          {[...row].map((ch, x) => (
            <View key={x} style={{ width: d, height: d, margin: (px - d) / 2, borderRadius: d, backgroundColor: ink[ch] ?? 'rgba(255,255,255,0.04)' }} />
          ))}
        </View>
      ))}
    </View>
  );
}

// A number that floats up and fades, like "+14 XP" from a tick.
export function Float({ text, color, style }: { text: string; color: string; style: ViewStyle }) {
  const a = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.timing(a, { toValue: 1, duration: motion.calm ? 0 : 900, easing: Easing.out(Easing.quad), useNativeDriver: NATIVE }).start();
  }, [a]);
  const move = {
    opacity: a.interpolate({ inputRange: [0, 0.6, 1], outputRange: [1, 1, 0] }),
    transform: [{ translateY: a.interpolate({ inputRange: [0, 1], outputRange: [0, -34] }) }, { scale: a.interpolate({ inputRange: [0, 0.2, 1], outputRange: [0.7, 1.1, 1] }) }],
  };
  return (
    <Animated.View style={[s.float, style, move]} pointerEvents="none">
      <Text style={[s.floatText, { color, textShadowColor: alpha(color, 0.7) }]} numberOfLines={1}>{text}</Text>
    </Animated.View>
  );
}

// Time left before the daily quest resets.
export function Countdown({ today }: { today: string }) {
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);
  const [y, m, d] = today.split('-').map(Number);
  const left = Math.max(0, new Date(y, m - 1, d + 1).getTime() - now);
  const two = (n: number) => String(n).padStart(2, '0');
  const h = Math.floor(left / 3_600_000), min = Math.floor(left / 60_000) % 60, sec = Math.floor(left / 1000) % 60;
  return (
    <View style={s.timer} accessible accessibilityLabel={`Resets in ${h} hours ${min} minutes`}>
      <Icon name="time-outline" size={14} color={C.ink2} />
      <Text style={s.timerText}>{two(h)}:{two(min)}:{two(sec)}</Text>
    </View>
  );
}

// A panel that slides up from the bottom. Drag its handle down, tap outside or press back to close it.
// `children` gets `close`, which slides the panel away before `onClose` removes it.
type SheetProps = { title: string; onClose: () => void; onOpen?: () => void; children: (close: () => void) => ReactNode };
// onOpen runs once the sheet has slid in: focusing a field while it is still off screen makes the web scroll it out of place.
export function Sheet({ title, onClose, onOpen, children }: SheetProps) {
  const insets = useSafeAreaInsets();
  const a = useRef(new Animated.Value(0)).current, drag = useRef(new Animated.Value(0)).current;
  const done = useRef(onClose), opened = useRef(onOpen);
  done.current = onClose;
  opened.current = onOpen;
  const closing = useRef(false);
  const close = useRef(() => {
    if (closing.current) return;
    closing.current = true;
    Animated.timing(a, { toValue: 0, duration: motion.calm ? 0 : 220, easing: Easing.in(Easing.cubic), useNativeDriver: NATIVE }).start(() => done.current());
  }).current;
  useEffect(() => {
    Animated.spring(a, { toValue: 1, damping: 24, stiffness: 260, useNativeDriver: NATIVE }).start(({ finished }) => finished && opened.current?.());
    const back = BackHandler.addEventListener('hardwareBackPress', () => {
      close();
      return true;
    });
    return () => back.remove();
  }, [a, close]);
  const settle = () => Animated.spring(drag, { toValue: 0, damping: 20, stiffness: 300, useNativeDriver: NATIVE }).start();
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
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={s.sheetWrap} pointerEvents="box-none">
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
              <Text style={s.sheetTitle} accessibilityRole="header">{title}</Text>
              <Press onPress={close} style={s.iconButton} scale={0.9} accessibilityRole="button" accessibilityLabel="Close">
                <Icon name="close" size={20} color={C.ink2} />
              </Press>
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

export function Toast({ note, top }: { note: Note; top: number }) {
  const a = useRef(new Animated.Value(motion.calm ? 1 : 0)).current;
  useEffect(() => {
    Animated.spring(a, { toValue: 1, friction: 7, tension: 90, useNativeDriver: NATIVE }).start();
    AccessibilityInfo.announceForAccessibility?.([note.kicker, note.big, note.small].filter(Boolean).join(', '));
  }, [a, note]);
  const tone = note.tone ?? C.led;
  const pop = {
    opacity: a,
    transform: [{ translateY: a.interpolate({ inputRange: [0, 1], outputRange: [-18, 0] }) }, { scale: a.interpolate({ inputRange: [0, 1], outputRange: [0.94, 1] }) }],
  };
  return (
    <View style={[s.toastWrap, { top }]} pointerEvents="none">
      <Animated.View style={[s.toast, { borderColor: alpha(tone, 0.45), boxShadow: `0 12px 32px rgba(0,0,0,0.5), 0 0 24px ${alpha(tone, 0.18)}` }, pop]}>
        <BlurView intensity={40} tint="dark" style={StyleSheet.absoluteFill} />
        {note.kicker && <Text style={[s.toastKicker, { color: tone }]}>{note.kicker}</Text>}
        <Text style={s.toastBig}>{note.big}</Text>
        {note.small && <Text style={s.toastSmall}>{note.small}</Text>}
      </Animated.View>
    </View>
  );
}

const SPARKS = Array.from({ length: 18 }, (_, i) => (i / 18) * 2 * Math.PI);
// The big moments (level up, rank up, a boss defeated, a knockout) take the whole screen for a moment.
export function Splash({ note, onClose }: { note: Note; onClose: () => void }) {
  const a = useRef(new Animated.Value(motion.calm ? 1 : 0)).current;
  const burst = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.spring(a, { toValue: 1, friction: 6, tension: 60, useNativeDriver: NATIVE }).start();
    if (!motion.calm) Animated.timing(burst, { toValue: 1, duration: 1100, easing: Easing.out(Easing.quad), useNativeDriver: NATIVE }).start();
    AccessibilityInfo.announceForAccessibility?.([note.kicker, note.big, note.small].filter(Boolean).join(', '));
    const t = setTimeout(onClose, 3000);
    return () => clearTimeout(t);
  }, [a, burst, note, onClose]);
  const tone = note.tone ?? C.led;
  const pop = { opacity: a, transform: [{ scale: a.interpolate({ inputRange: [0, 1], outputRange: [0.8, 1] }) }] };
  return (
    <Pressable style={s.center} onPress={onClose} accessibilityRole="button" accessibilityLabel={`${note.kicker}, ${note.big}. Close`}>
      <BlurView intensity={24} tint="dark" style={StyleSheet.absoluteFill} />
      <View style={s.dimmer} />
      <Animated.View style={[s.popup, { borderColor: alpha(tone, 0.5), boxShadow: `0 0 70px ${alpha(tone, 0.25)}` }, pop]}>
        <View style={s.burst} pointerEvents="none">
          {SPARKS.map((t, i) => (
            <Animated.View
              key={i}
              style={[
                s.spark,
                {
                  backgroundColor: tone,
                  boxShadow: `0 0 8px ${tone}`,
                  opacity: burst.interpolate({ inputRange: [0, 0.1, 1], outputRange: [0, 1, 0] }),
                  transform: [
                    { translateX: burst.interpolate({ inputRange: [0, 1], outputRange: [0, Math.cos(t) * (130 + (i % 3) * 25)] }) },
                    { translateY: burst.interpolate({ inputRange: [0, 1], outputRange: [0, Math.sin(t) * (100 + (i % 2) * 30)] }) },
                  ],
                },
              ]}
            />
          ))}
        </View>
        <Text style={[s.popupKicker, { color: tone }]}>{note.kicker}</Text>
        <Text style={[s.splashBig, { color: tone, textShadowColor: alpha(tone, 0.8) }]}>{note.big}</Text>
        {note.small && <Text style={s.splashSmall}>{note.small}</Text>}
        <Text style={s.hint}>Tap to continue</Text>
      </Animated.View>
    </Pressable>
  );
}

// What happened over last week, or while the app was closed for two days or more. It stays until tapped.
export function Report({ r, hp, onClose }: { r: Recap; hp: number; onClose: () => void }) {
  const a = useRef(new Animated.Value(motion.calm ? 1 : 0)).current;
  const [y, m, d] = r.from.split('-').map(Number);
  const day = (n: number, o: Intl.DateTimeFormatOptions) => new Date(y, m - 1, d + n).toLocaleDateString('en-GB', o);
  const kicker = r.away ? 'While you were away' : 'Week report';
  const title = r.away ? `Since ${day(0, { weekday: 'short', day: 'numeric', month: 'short' })}` : `${day(0, { day: 'numeric', month: 'short' })} – ${day(6, { day: 'numeric', month: 'short' })}`;
  const sign = (n: number) => (n < 0 ? `${n}` : `+${n}`);
  type Row = [label: string, value: string, tone: string];
  const rows = ([
    ['Quests cleared', `${r.quests} of ${r.due}`, r.quests ? C.led : C.ink2],
    r.xp !== 0 && ['XP', sign(r.xp), r.xp > 0 ? C.led : C.hp],
    r.gold > 0 && ['Gold', `+${r.gold} G`, C.gold],
    r.damage > 0 && ['Damage', `-${r.damage} HP`, C.hp],
    r.knockouts > 0 && ['Knockouts', `${r.knockouts} · -${r.knockouts * KO_XP} XP`, C.hp],
    r.tokens > 0 && ['Rest tokens used', `${r.tokens}`, C.ink2],
    r.boss && ['Boss', `${r.boss.name} ${r.boss.won ? 'defeated' : 'escaped'}`, r.boss.won ? C.led : C.hp],
    ['HP now', `${hp} / ${MAX_HP}`, C.hp],
  ] as (Row | false | null)[]).filter((row): row is Row => !!row);
  useEffect(() => {
    Animated.spring(a, { toValue: 1, friction: 7, tension: 70, useNativeDriver: NATIVE }).start();
    AccessibilityInfo.announceForAccessibility?.(`${kicker}, ${title}`);
  }, [a, kicker, title]);
  const pop = { opacity: a, transform: [{ translateY: a.interpolate({ inputRange: [0, 1], outputRange: [40, 0] }) }] };
  return (
    <Pressable style={s.center} onPress={onClose} accessibilityRole="button" accessibilityLabel={`${kicker}. Close`}>
      <BlurView intensity={24} tint="dark" style={StyleSheet.absoluteFill} />
      <View style={s.dimmer} />
      <Animated.View style={[s.popup, s.report, pop]}>
        <Text style={[s.popupKicker, { color: C.led, textAlign: 'center' }]}>{kicker}</Text>
        <Text style={s.reportTitle}>{title}</Text>
        <View style={s.reportRows}>
          {rows.map(([label, value, tone]) => <Term key={label} label={label} value={value} tone={tone} />)}
        </View>
        <Text style={[s.hint, { textAlign: 'center' }]}>Tap to continue</Text>
      </Animated.View>
    </Pressable>
  );
}

const fill = { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0 } as const;
// Text styles the screens share. They never use the LED colour, so they don't change with it.
export const ts = StyleSheet.create({
  kicker: { fontFamily: F.semi, fontSize: 12, letterSpacing: 1.4, textTransform: 'uppercase', color: C.ink3, marginBottom: 2 },
  body: { fontFamily: F.body, fontSize: 15, lineHeight: 21, color: C.ink2 },
  small: { fontFamily: F.body, fontSize: 13, lineHeight: 18, color: C.ink3 },
  label: { fontFamily: F.semi, fontSize: 13, letterSpacing: 0.3, color: C.ink2, marginBottom: -4 },
  name: { fontFamily: F.semi, fontSize: 16, color: C.ink },
  input: { height: 52, borderRadius: 14, borderWidth: 1, borderColor: C.line2, backgroundColor: C.bg, color: C.ink, paddingHorizontal: 14, fontSize: 17, fontFamily: F.medium },
  hint: { fontFamily: F.body, fontSize: 13, lineHeight: 18, color: C.ink3, textAlign: 'center', paddingHorizontal: 12 },
});

const makeStyles = () => StyleSheet.create({
  grow: { flex: 1 },
  dim: { opacity: 0.4 },
  screen: { paddingHorizontal: 16, gap: 14, width: '100%', maxWidth: 560, alignSelf: 'center' },
  titleRow: { flexDirection: 'row', alignItems: 'flex-end', gap: 12, marginBottom: 2 },
  title: { fontFamily: F.title, fontSize: 34, lineHeight: 40, letterSpacing: -0.6, color: C.ink },

  card: {
    backgroundColor: C.card, borderRadius: 24, borderWidth: 1, borderColor: C.line, padding: 16, gap: 14,
    backgroundImage: 'linear-gradient(180deg, rgba(255,255,255,0.035) 0%, rgba(255,255,255,0) 60%)',
  },
  cardLit: { borderColor: glow(0.5), boxShadow: `0 0 0 1px ${glow(0.12)}, 0 10px 36px ${glow(0.14)}` },
  head: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 22 },
  pip: { width: 6, height: 6, borderRadius: 3, backgroundColor: C.led, boxShadow: `0 0 8px ${glow(0.9)}` },
  eyebrow: { flex: 1, fontFamily: F.bold, fontSize: 12, letterSpacing: 1.4, textTransform: 'uppercase', color: C.ink2 },
  headRight: { fontFamily: F.medium, fontSize: 13, color: C.ink2 },
  term: { flexDirection: 'row', justifyContent: 'space-between', gap: 12 },
  termLabel: { fontFamily: F.medium, fontSize: 14, color: C.ink3 },
  termValue: { fontFamily: F.semi, fontSize: 14, flexShrink: 1, textAlign: 'right' },

  button: { height: 52, borderRadius: 16, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, paddingHorizontal: 20 },
  buttonPrimary: { backgroundColor: C.led, boxShadow: `0 8px 24px ${glow(0.28)}` },
  buttonGhost: { backgroundColor: C.raised, borderWidth: 1, borderColor: C.line2 },
  buttonDanger: { borderColor: alpha(C.hp, 0.35), backgroundColor: alpha(C.hp, 0.08) },
  buttonText: { fontFamily: F.bold, fontSize: 16 },
  iconButton: { width: 40, height: 40, borderRadius: 20, backgroundColor: C.raised, borderWidth: 1, borderColor: C.line, alignItems: 'center', justifyContent: 'center' },
  chip: {
    height: 40, minWidth: 40, paddingHorizontal: 14, borderRadius: 999, borderWidth: 1, borderColor: C.line2, backgroundColor: C.raised,
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6,
  },
  chipText: { fontFamily: F.semi, fontSize: 14, color: C.ink2 },
  days: { flexDirection: 'row', gap: 6 },
  day: { flex: 1, minWidth: 0, paddingHorizontal: 0 },
  tag: { borderRadius: 6, paddingHorizontal: 6, paddingVertical: 2 },
  tagText: { fontFamily: F.bold, fontSize: 11, letterSpacing: 0.6 },
  coin: { backgroundColor: C.gold, borderColor: '#b8901f', boxShadow: `0 0 8px ${alpha(C.gold, 0.5)}` },

  light: { position: 'absolute', borderRadius: 99 },
  track: { borderRadius: 99, backgroundColor: C.off, overflow: 'hidden' },
  fill: { height: '100%', borderRadius: 99 },
  cells: { ...fill, flexDirection: 'row' },
  cell: { flex: 1, borderRightWidth: 3, borderColor: C.card },
  cellLast: { borderRightWidth: 0 },
  pxRow: { flexDirection: 'row' },
  float: { position: 'absolute' },
  floatText: { fontFamily: F.dot, fontSize: 20, textShadowRadius: 8, textShadowOffset: { width: 0, height: 0 } },
  timer: { flexDirection: 'row', alignItems: 'center', gap: 5, height: 30, paddingHorizontal: 10, borderRadius: 99, backgroundColor: C.raised, borderWidth: 1, borderColor: C.line },
  timerText: { fontFamily: F.semi, fontSize: 13, color: C.ink2, fontVariant: ['tabular-nums'] },

  overlay: { ...fill, zIndex: 20 },
  backdrop: { ...fill, backgroundColor: 'rgba(0,0,0,0.62)' },
  sheetWrap: { flex: 1, justifyContent: 'flex-end' },
  sheet: {
    width: '100%', maxWidth: 560, maxHeight: '92%', alignSelf: 'center', backgroundColor: C.card, borderTopLeftRadius: 30, borderTopRightRadius: 30,
    borderWidth: 1, borderBottomWidth: 0, borderColor: C.line2, boxShadow: '0 -16px 48px rgba(0,0,0,0.55)',
  },
  grab: { paddingTop: 10, paddingHorizontal: 20 },
  handle: { alignSelf: 'center', width: 40, height: 5, borderRadius: 3, backgroundColor: C.line2, marginBottom: 10 },
  sheetHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingBottom: 10 },
  sheetTitle: { fontFamily: F.title, fontSize: 24, color: C.ink },
  sheetScroll: { flexGrow: 0, flexShrink: 1 },
  sheetBody: { paddingHorizontal: 20, paddingTop: 4, paddingBottom: 6, gap: 14 },

  toastWrap: { position: 'absolute', left: 16, right: 16, alignItems: 'center', zIndex: 15 },
  toast: {
    minWidth: 210, maxWidth: 420, borderRadius: 22, borderWidth: 1, paddingHorizontal: 22, paddingVertical: 12, alignItems: 'center', gap: 2,
    overflow: 'hidden', backgroundColor: 'rgba(14,17,21,0.78)',
  },
  toastKicker: { fontFamily: F.bold, fontSize: 11, letterSpacing: 1.6, textTransform: 'uppercase' },
  toastBig: { fontFamily: F.head, fontSize: 19, color: C.ink, textAlign: 'center' },
  toastSmall: { fontFamily: F.body, fontSize: 13, lineHeight: 18, color: C.ink2, textAlign: 'center' },

  center: { ...fill, alignItems: 'center', justifyContent: 'center', padding: 24, zIndex: 30 },
  dimmer: { ...fill, backgroundColor: 'rgba(3,4,6,0.6)' },
  popup: {
    width: '100%', maxWidth: 380, borderRadius: 30, borderWidth: 1, backgroundColor: C.card, paddingVertical: 30, paddingHorizontal: 24,
    alignItems: 'center', gap: 10,
  },
  popupKicker: { fontFamily: F.bold, fontSize: 13, letterSpacing: 2.6, textTransform: 'uppercase' },
  splashBig: { fontFamily: F.dot, fontSize: 50, lineHeight: 58, textAlign: 'center', textShadowRadius: 20, textShadowOffset: { width: 0, height: 0 } },
  splashSmall: { fontFamily: F.body, fontSize: 15, lineHeight: 21, color: C.ink2, textAlign: 'center' },
  hint: { fontFamily: F.medium, fontSize: 12, color: C.ink3, marginTop: 6 },
  burst: { position: 'absolute', top: '50%', left: '50%', width: 0, height: 0 },
  spark: { position: 'absolute', width: 6, height: 6, borderRadius: 3, left: -3, top: -3 },
  report: { alignItems: 'stretch', borderColor: glow(0.4), gap: 12 },
  reportTitle: { fontFamily: F.title, fontSize: 24, color: C.ink, textAlign: 'center' },
  reportRows: { gap: 10, paddingVertical: 14, borderTopWidth: 1, borderBottomWidth: 1, borderColor: C.line },
});
let s = makeStyles();
onPaint(() => (s = makeStyles()));

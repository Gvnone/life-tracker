import { AccessibilityInfo, Platform } from 'react-native';
import { LEDS, type Stat } from './habits';

export const NATIVE = Platform.OS !== 'web'; // the web has no native animation driver
if (!NATIVE) document.documentElement.style.colorScheme = 'dark'; // or the browser puts white scrollbars next to all this black
export type Led = (typeof LEDS)[number];

// The LED board makes the light, so everything around it is plain: black like the panel's own frame, and warm greys.
// `led`, `ledDeep` and `ledInk` change with the LED colour bought in the shop (see `paint`).
export const C = {
  bg: '#000000', sheet: '#100f0d', raised: '#1c1a17', line: '#25221e', line2: '#3b3731',
  ink: '#f4efe6', ink2: '#a8a196', ink3: '#857e73', off: '#1a1815',
  led: '#ffb547', ledDeep: '#a86c1c', ledInk: '#1d1404', hp: '#ff4d6d', gold: '#ffd24a',
};
// Mona Sans (GitHub's, as on duulga.dev) for words; Doto's dot-matrix digits for the numbers that count.
export const F = {
  body: 'MonaSans_400Regular', medium: 'MonaSans_500Medium', semi: 'MonaSans_600SemiBold', bold: 'MonaSans_700Bold', title: 'MonaSans_800ExtraBold', dot: 'Doto_900Black',
};
export const STAT_INK: Record<Stat, string> = { STR: '#ff8a3d', AGI: '#46d483', VIT: '#2dd4bf', INT: '#4aa8ff', WIS: '#b48cff' };
export const STAT_HINT: Record<Stat, string> = {
  STR: 'gym and lifting', AGI: 'sport and running', VIT: 'sleep, food and water', INT: 'study and reading', WIS: 'calm and reflection',
};
export const RANK_INK: Record<string, string> = { E: '#9aa3ad', D: '#46d483', C: '#4aa8ff', B: '#b48cff', A: '#ff8a3d', S: '#ffd24a' };
// The LED colours from the shop: the light, its darker edge and the ink on it. Amber is the duulga.dev one.
export const LED_INK: Record<Led, [string, string, string]> = {
  amber: ['#ffb547', '#a86c1c', '#1d1404'],
  green: ['#3dff8e', '#1d9a52', '#03170b'],
  ice: ['#5cd6ff', '#26809f', '#031419'],
  rose: ['#ff6fa5', '#a33a62', '#1d0611'],
  violet: ['#b98cff', '#6c48a6', '#100720'],
};

// A colour from this file, see-through: alpha('#ffb547', 0.2).
export const alpha = (hex: string, a: number) => `rgba(${[1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16)).join(',')},${a})`;
export const glow = (a: number) => alpha(C.led, a);

// Reduced motion: the board shows still pictures, and nothing shakes, floats or slides.
export const motion = { calm: false };
AccessibilityInfo.isReduceMotionEnabled?.().then(on => (motion.calm = on)).catch(() => {});
AccessibilityInfo.addEventListener?.('reduceMotionChanged', on => (motion.calm = on));

// A new LED colour repaints the app: the colours change, then every file makes its styles again for the next render.
const restylers: (() => void)[] = [];
export const onPaint = (restyle: () => void) => restylers.push(restyle);
export function paint(led: Led) {
  [C.led, C.ledDeep, C.ledInk] = LED_INK[led];
  restylers.forEach(r => r());
}

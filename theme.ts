import { AccessibilityInfo, Platform } from 'react-native';
import { LEDS, type Stat } from './habits';
import { type Lang, tr } from './lang';

export const NATIVE = Platform.OS !== 'web'; // the web has no native animation driver
if (!NATIVE) document.documentElement.style.colorScheme = 'dark'; // or the browser puts white scrollbars next to all this black
export type Led = (typeof LEDS)[number];

// Manga ink: black, white and one red. The only other colour is yours, `led`, for what is done; `led` and `ledInk`, the ink on it, change
// with the colour bought in the shop (see `paint`).
export const C = {
  bg: '#000000', raised: '#1d1d21', line: '#34343a', line2: '#5a5a63', ink: '#ffffff', ink2: '#bdbdc6', ink3: '#91919c', red: '#ff3b47', led: '#ffb547', ledInk: '#1d1404',
};
// Rubik's heaviest italic shouts: titles, numbers and buttons, in both languages. Mona Sans (GitHub's, as on duulga.dev) says the rest, or Onest in Mongolian: Mona Sans has no Cyrillic.
const family = (name: string) => {
  const face = (style: string) => `${name}_${style}${NATIVE ? '' : ', system-ui, sans-serif'}`; // for a name with letters the font doesn't have
  return { body: face('400Regular'), medium: face('500Medium'), semi: face('600SemiBold'), bold: face('700Bold') };
};
export const F = { ...family('MonaSans'), big: `Rubik_900Black_Italic${NATIVE ? '' : ', system-ui, sans-serif'}` };
export const statHint = (s: Stat) => ({
  STR: tr('gym and lifting'), AGI: tr('sport and running'), VIT: tr('sleep, food and water'), INT: tr('study and reading'), WIS: tr('calm and reflection'),
})[s];
export const RANK_INK: Record<string, string> = { E: '#9aa3ad', D: '#46d483', C: '#4aa8ff', B: '#b48cff', A: '#ff8a3d', S: '#ffd24a' };
// The colours from the shop, and the ink on them. Amber is the duulga.dev one.
export const LED_INK: Record<Led, [string, string]> = {
  amber: ['#ffb547', '#1d1404'], green: ['#3dff8e', '#03170b'], ice: ['#5cd6ff', '#031419'], rose: ['#ff6fa5', '#1d0611'], violet: ['#b98cff', '#100720'],
};

// Reduced motion: every page stands still, and nothing shakes or slides.
export const motion = { calm: false };
AccessibilityInfo.isReduceMotionEnabled?.().then(on => (motion.calm = on)).catch(() => {});
AccessibilityInfo.addEventListener?.('reduceMotionChanged', on => (motion.calm = on));

// A new colour or language repaints the app: the colours or fonts change, then every file makes its styles again for the next render.
const restylers: (() => void)[] = [];
export const onPaint = (restyle: () => void) => restylers.push(restyle);
export function paint(led: Led) {
  [C.led, C.ledInk] = LED_INK[led];
  restylers.forEach(r => r());
}
export function dress(l: Lang) {
  Object.assign(F, family(l === 'mn' ? 'Onest' : 'MonaSans'));
  restylers.forEach(r => r());
}

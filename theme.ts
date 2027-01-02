import { AccessibilityInfo, Platform } from 'react-native';
import { mix } from './figures';
import { LEDS, type Stat } from './habits';
import { phaseAt, SKY } from './land';
import { type Lang, tr } from './lang';

export const NATIVE = Platform.OS !== 'web'; // the web has no native animation driver
if (!NATIVE) document.documentElement.style.colorScheme = 'dark'; // or the browser puts white scrollbars next to the dark pages
export type Led = (typeof LEDS)[number];

// Soft colours on a dark page, never black on white: `bg`, `raised`, `line` and `line2` are tinted by the time of day, `led` is the colour
// you chose in the shop (for what is done), `leaf` stands for a part of it, and every stat has a colour of its own. `paint` changes them.
export const C = {
  bg: '#15173f', raised: '#23265c', line: '#383c80', line2: '#6a6fb4', ink: '#f4f2ff', ink2: '#c6c8e8', ink3: '#a3a6d2', red: '#ff7f95', gold: '#ffd24a', leaf: '#4fb58a', led: '#ffb547', ledInk: '#2a1a02',
};
export const HUE: Record<Stat, string> = { STR: '#ff8c70', AGI: '#5ee0a0', VIT: '#62bcff', INT: '#b09cff', WIS: '#ff94d2' };
export const STAT_ICON: Record<Stat, string> = { STR: 'barbell', AGI: 'walk', VIT: 'heart', INT: 'bulb', WIS: 'leaf' };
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

// A new colour, language or time of day repaints the app: the colours or fonts change, then every file makes its styles again for the next render.
const restylers: (() => void)[] = [];
export const onPaint = (restyle: () => void) => restylers.push(restyle);
export function paint(led: Led) {
  const { near, raised, line, sky } = SKY[phaseAt(new Date().getHours())];
  Object.assign(C, { bg: near, raised, line, line2: mix(line, 0.55, C.ink2), led: LED_INK[led][0], ledInk: LED_INK[led][1] });
  if (!NATIVE) {
    document.querySelector('meta[name=theme-color]')?.setAttribute('content', sky[0]); // the bar above the page on a phone
    document.documentElement.style.background = near; // what shows when you pull the page too far
  }
  restylers.forEach(r => r());
}
export function dress(l: Lang) {
  Object.assign(F, family(l === 'mn' ? 'Onest' : 'MonaSans'));
  restylers.forEach(r => r());
}
paint('amber'); // the colours of this hour, before any file makes its first styles

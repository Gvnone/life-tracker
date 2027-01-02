// The app's words. English stands in the code itself, as tr('Save') or tr`${n} XP to go`; Mongolian is looked up in mn.ts.
// A text that needs its own translation in one place says where after a bar: tr('On|sound').
import { MN } from './mn.ts';

export const LANGS = { en: 'English', mn: 'Монгол' } as const;
export type Lang = keyof typeof LANGS;
export let lang: Lang = 'en';
export function setLang(l: Lang) {
  lang = l;
  if (typeof document !== 'undefined') document.documentElement.lang = l; // screen readers pick their voice by it
}

export function tr(text: string | TemplateStringsArray, ...values: (string | number)[]) {
  const key = typeof text === 'string' ? text : text.reduce((all, part, i) => `${all}{${i - 1}}${part}`);
  return ((lang === 'mn' && MN[key]) || key.split('|')[0]).replace(/\{(\d)\}/g, (_, i) => String(values[i]));
}

export const DAY_NAMES = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
// A weekday, Monday = 0, or only its first letters: Mongolian needs two, because Friday and Saturday both start with Б.
export const dayName = (i: number, letters = 99) => tr(DAY_NAMES[i]).slice(0, lang === 'mn' && letters < 99 ? 2 : letters);
const formats = new Map<string, Intl.DateTimeFormat>();
// A day key as people say it: "Tuesday 22 December". Mongolian is put together here, because many phones don't know its dates.
export function dateText(day: string, o: Intl.DateTimeFormatOptions = { weekday: 'long', day: 'numeric', month: 'long' }) {
  const [y, m, d] = day.split('-').map(Number), date = new Date(y, m - 1, d), name = (date.getDay() + 6) % 7;
  if (lang === 'en') {
    const key = JSON.stringify(o); // making a format costs far more than using it, and a page has dozens of dates
    formats.set(key, formats.get(key) ?? new Intl.DateTimeFormat('en-GB', o));
    return formats.get(key)!.format(date);
  }
  if (!o.month) return dayName(name, 3);
  if (!o.day) return `${y} оны ${m}-р сар`;
  if (!o.weekday && !o.year) return `${m}/${d}`;
  return `${o.year ? `${y} оны ` : ''}${m}-р сарын ${d}${o.weekday ? `, ${dayName(name)}` : ''}`;
}

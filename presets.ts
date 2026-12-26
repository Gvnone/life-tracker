// What a habit is about, guessed from its name, and some habits to start with.
import type { IconArt } from './art';
import { isMinutes, type Stat } from './habits.ts';

// The first match wins, so the more telling words come first.
const GUESSES: [words: RegExp, icon: IconArt, stat: Stat][] = [
  [/\b(read|books?\b|pages?\b|novel)/i, 'book', 'INT'],
  [/\b(language|duolingo|japanese|dutch|english|french|spanish|german|kanji|vocab)/i, 'chat', 'INT'],
  [/\b(code|coding|programming|java|python|react|leetcode|project)/i, 'code', 'INT'],
  [/\b(guitar|piano|music|sing\b|violin|drums?)/i, 'music', 'INT'],
  [/\b(draw|paint|sketch|design)/i, 'brush', 'INT'],
  [/\b(football|soccer|basket|tennis|volley|sport|swim|danc)/i, 'ball', 'AGI'],
  [/\b(bike|cycl|spinning)/i, 'bike', 'AGI'],
  [/\b(meditat|breath|yoga|pray|mindful|calm)/i, 'calm', 'WIS'],
  [/\b(stud(y|ies)|learn|homework|exams?\b|class|course|lecture|school)/i, 'bulb', 'INT'],
  [/\b(phone|screen|scroll|social|instagram|tiktok)/i, 'phone', 'WIS'],
  [/\b(journal|diary|writ|gratitude|reflect)/i, 'pen', 'WIS'],
  [/\b(call|friends?|mom|mum|dad|famil|talk)/i, 'chat', 'WIS'],
  [/\b(sav(e|ing)|budget|money|spend|invest)/i, 'coin', 'WIS'],
  [/\b(clean|tidy|dishes|laundry|room|home\b|plants?)/i, 'home', 'WIS'],
  [/\b(gym|lift|weights?|push.?ups?|pull.?ups?|squats?|work ?outs?|training|strength|planks?|muscle)/i, 'dumbbell', 'STR'],
  [/\b(runs?\b|running|walk|steps?\b|jog|hik|stairs)/i, 'shoe', 'AGI'],
  [/\b(water|drink|hydrat|glass)/i, 'drop', 'VIT'],
  [/\b(sleep|bed|nap\b|night)/i, 'moon', 'VIT'],
  [/\b(wake|morning|early|sun\b|sunlight)/i, 'sun', 'VIT'],
  [/\b(teeth|tooth|floss|brush)/i, 'tooth', 'VIT'],
  [/\b(vitamin|pills?\b|medic|supplement|creatine)/i, 'pill', 'VIT'],
  [/\b(eat|fruit|veg|cook|breakfast|lunch|dinner|sugar|protein|meal|food)/i, 'apple', 'VIT'],
  [/\b(stretch|health|heart|skin)/i, 'heart', 'VIT'],
];
export const guess = (name: string): { icon: IconArt; stat: Stat } => {
  const hit = GUESSES.find(([words]) => words.test(name));
  return hit ? { icon: hit[1], stat: hit[2] } : { icon: 'star', stat: 'STR' };
};

// The time in a name, in minutes: "Meditate 10 minutes", "Study for an hour".
export function minutesIn(name: string) {
  const [, half, n, unit] = /(half )?(\d+(?:[.,]\d+)?|\ban?|\bone)[ -]?(min(?:ute)?s?|h(?:ou)?rs?|h)\b/i.exec(name) ?? [];
  if (!n) return undefined;
  const all = Math.round((parseFloat(n.replace(',', '.')) || 1) * (/^h/i.test(unit) ? 60 : 1) * (half ? 0.5 : 1));
  return isMinutes(all) ? all : undefined;
}

// The icons to choose from for a habit; the rest of the set belongs to the app itself.
export const PICKS: IconArt[] = [
  'star', 'dumbbell', 'shoe', 'ball', 'bike', 'heart', 'drop', 'apple', 'moon', 'sun', 'tooth', 'pill', 'book', 'bulb', 'code', 'chat', 'pen', 'music',
  'brush', 'calm', 'phone', 'home', 'coin', 'flame',
];

// Exercises to pick from until you have your own.
export const LIFTS = ['Squat', 'Bench press', 'Deadlift', 'Overhead press', 'Barbell row', 'Pull-up', 'Push-up', 'Leg press'];

export type Preset = { name: string; days?: number[]; times?: number; goal?: number; unit?: string; minutes?: number; workout?: boolean };
export const PRESETS: Preset[] = [
  { name: 'Drink water', goal: 8, unit: 'glasses' },
  { name: 'Work out', times: 3, workout: true },
  { name: 'Read 10 pages' },
  { name: 'Go for a walk' },
  { name: 'Sleep before midnight' },
  { name: 'Meditate 10 minutes', minutes: 10 },
  { name: 'Study for an hour', days: [0, 1, 2, 3, 4], minutes: 60 },
  { name: 'Learn a language' },
  { name: 'No phone in bed' },
  { name: 'Tidy up' },
];

// What a habit is about, guessed from its name, and some habits to start with.
import { isMinutes, type Stat } from './habits.ts';
import { tr } from './lang.ts';

// The icons a habit can have, by the names in the save, and their glyphs in Ionicons.
export const ICONS = {
  star: 'star', dumbbell: 'barbell', shoe: 'walk', ball: 'football', bike: 'bicycle', heart: 'heart', drop: 'water', apple: 'nutrition', moon: 'moon', sun: 'sunny', tooth: 'happy', pill: 'medkit',
  book: 'book', bulb: 'bulb', code: 'code-slash', chat: 'chatbubbles', pen: 'pencil', music: 'musical-notes', brush: 'color-palette', calm: 'leaf', phone: 'phone-portrait', home: 'home', coin: 'wallet', flame: 'flame',
} as const;
export type IconArt = keyof typeof ICONS;

// The first match wins, so the more telling words come first. The Mongolian ones are how a word starts, because \b only knows Latin letters.
const GUESSES: [words: RegExp, mongolian: string, icon: IconArt, stat: Stat][] = [
  [/\b(read|books?\b|pages?\b|novel)/i, 'ном|унш|хуудас', 'book', 'INT'],
  [/\b(language|duolingo|japanese|dutch|english|french|spanish|german|kanji|vocab)/i, 'хэл( |$)|англи|япон|голланд|нидерланд|франц|герман|солонго|хятад|орос', 'chat', 'INT'],
  [/\b(code|coding|programming|java|python|react|leetcode|project)/i, 'код|програм', 'code', 'INT'],
  [/\b(guitar|piano|music|sing\b|violin|drums?)/i, 'гитар|төгөлдөр|хөгжим|морин хуур|дуул', 'music', 'INT'],
  [/\b(draw|paint|sketch|design)/i, 'зур|дизайн', 'brush', 'INT'],
  [/\b(football|soccer|basket|tennis|volley|sport|swim|danc)/i, 'хөлбөмбөг|сагс|теннис|волейбол|спорт|сэл|бүжиг|бөх', 'ball', 'AGI'],
  [/\b(bike|cycl|spinning)/i, 'дугуй', 'bike', 'AGI'],
  [/\b(meditat|breath|yoga|pray|mindful|calm)/i, 'бясалг|амьсгал|иог|йог|залбир|тайван', 'calm', 'WIS'],
  [/\b(stud(y|ies)|learn|homework|exams?\b|class|course|lecture|school)/i, 'хичээл|сур|давт|шалгалт|лекц|даалгавар', 'bulb', 'INT'],
  [/\b(phone|screen|scroll|social|instagram|tiktok)/i, 'утас|дэлгэц|сошиал|инстаграм|тикток', 'phone', 'WIS'],
  [/\b(journal|diary|writ|gratitude|reflect)/i, 'тэмдэглэл|бич|талархал', 'pen', 'WIS'],
  [/\b(call|friends?|mom|mum|dad|famil|talk)/i, 'залга|найз|ээж|аав|гэр бүл|ярь', 'chat', 'WIS'],
  [/\b(sav(e|ing)|budget|money|spend|invest)/i, 'мөнгө|хадгал|төсөв|хэмнэ', 'coin', 'WIS'],
  [/\b(clean|tidy|dishes|laundry|room|home\b|plants?)/i, 'цэвэрл|цэгцл|угаа|өрөө|гэр|ургамал|цэцэг', 'home', 'WIS'],
  [/\b(gym|lift|weights?|push.?ups?|pull.?ups?|squats?|work ?outs?|training|strength|planks?|muscle)/i, 'дасгал|фитнес|жин|суниа|суулт|турник|булчин', 'dumbbell', 'STR'],
  [/\b(runs?\b|running|walk|steps?\b|jog|hik|stairs)/i, 'гүй|алх|явган|шатаар', 'shoe', 'AGI'],
  [/\b(smok|cigar|vap(e|ing)|nicotine|alcohol|beer\b|wine\b)/i, 'тамхи|архи|пиво|дарс', 'heart', 'VIT'],
  [/\b(water|drink|hydrat|glass)/i, 'ус( |$)|шингэн', 'drop', 'VIT'],
  [/\b(sleep|bed|nap\b|night)/i, 'унт|нойр|шөнө', 'moon', 'VIT'],
  [/\b(wake|morning|early|sun\b|sunlight)/i, 'бос|эрт|өглөө|нар', 'sun', 'VIT'],
  [/\b(teeth|tooth|floss|brush)/i, 'шүд', 'tooth', 'VIT'],
  [/\b(vitamin|pills?\b|medic|supplement|creatine)/i, 'витамин|эм( |$)', 'pill', 'VIT'],
  [/\b(eat|fruit|veg|cook|breakfast|lunch|dinner|sugar|protein|meal|food)/i, 'хоол|жимс|ногоо|идэ|чихэр|уураг', 'apple', 'VIT'],
  [/\b(stretch|health|heart|skin)/i, 'сунга|эрүүл|зүрх|арьс', 'heart', 'VIT'],
];
export const guess = (name: string): { icon: IconArt; stat: Stat } => {
  const hit = GUESSES.find(([words, mongolian]) => words.test(name) || new RegExp(`(^|\\s)(${mongolian})`, 'i').test(name));
  return hit ? { icon: hit[2], stat: hit[3] } : { icon: 'star', stat: 'STR' };
};

// The time in a name, in minutes: "Meditate 10 minutes", "Study for an hour", "1 цаг хичээл хийх" (but not "7 цагт", which is at 7 o'clock).
export function minutesIn(name: string) {
  const [, count, hour] = /(\d+|нэг|хагас) ?(?:(цаг)(?:ийн)?|мин(?:ут(?:ын)?)?)(?![а-яёөү])/i.exec(name) ?? [];
  if (count) {
    const time = (/^\d/.test(count) ? Number(count) : /^х/i.test(count) ? 0.5 : 1) * (hour ? 60 : 1);
    return isMinutes(time) ? time : undefined;
  }
  const [, half, n, unit] = /(half )?(\d+(?:[.,]\d+)?|\ban?|\bone)[ -]?(min(?:ute)?s?|h(?:ou)?rs?|h)\b/i.exec(name) ?? [];
  if (!n) return undefined;
  const all = Math.round((parseFloat(n.replace(',', '.')) || 1) * (/^h/i.test(unit) ? 60 : 1) * (half ? 0.5 : 1));
  return isMinutes(all) ? all : undefined;
}

export const PICKS = Object.keys(ICONS) as IconArt[];

// Exercises to pick from until you have your own.
export const LIFTS = ['Squat', 'Bench press', 'Deadlift', 'Overhead press', 'Barbell row', 'Pull-up', 'Push-up', 'Leg press'];

export type Preset = { name: string; days?: number[]; times?: number; goal?: number; unit?: string; minutes?: number; workout?: boolean; stop?: boolean };
export const PRESETS: Preset[] = [
  { name: 'Drink water', goal: 8, unit: 'glasses' },
  { name: 'Work out', times: 3, workout: true },
  { name: 'Read 10 pages' },
  { name: 'Go for a walk' },
  { name: 'Sleep before midnight' },
  { name: 'Meditate 10 minutes', minutes: 10 },
  { name: 'Study for an hour', days: [0, 1, 2, 3, 4], minutes: 60 },
  { name: 'Learn a language' },
  { name: 'No phone in bed', stop: true },
  { name: 'No sugar', stop: true },
  { name: 'No smoking', stop: true },
  { name: 'Tidy up' },
];
// A prepared habit in the language of the app.
export const local = (p: Preset): Preset => ({ ...p, name: tr(p.name), unit: p.unit && tr(p.unit) });

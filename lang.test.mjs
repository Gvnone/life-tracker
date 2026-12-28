// Every text on the screen has its Mongolian, and nothing in mn.ts is left over. The texts are read from the code itself.
import { readdirSync, readFileSync } from 'node:fs';
import ts from 'typescript';
import { BIG, TINY } from './art.ts';
import { BADGES, BOSSES, CLASSES, LEDS, PETS, STATS } from './habits.ts';
import { DAY_NAMES, dateText, dayName, setLang, tr } from './lang.ts';
import { MN } from './mn.ts';
import { textWidth } from './scene.ts';
import { guess, LIFTS, local, minutesIn, PICKS, PRESETS } from './presets.ts';

const wrong = [], check = (ok, what) => ok || wrong.push(what), same = (got, want) => check(got === want, `got "${got}", want "${want}"`);

// Texts that sit in lists of names: the code translates them when it shows them.
const used = new Set([
  ...DAY_NAMES, ...LEDS, ...PETS, ...PICKS, ...LIFTS, ...Object.values(STATS), ...Object.values(CLASSES), 'Novice',
  ...BOSSES.map(b => b.name), ...BADGES.flatMap(b => [b.name, b.how]), ...PRESETS.flatMap(p => (p.unit ? [p.name, p.unit] : [p.name])),
]);
const keyOf = t => (ts.isTemplateExpression(t) ? t.head.text + t.templateSpans.map((s, i) => `{${i}}${s.literal.text}`).join('') : t.text);
const files = ['.', 'screens'].flatMap(d => readdirSync(d).filter(f => /\.tsx?$/.test(f) && !/test|^mn\.ts$/.test(f)).map(f => `${d}/${f}`));
for (const file of files) {
  const source = ts.createSourceFile(file, readFileSync(file, 'utf8'), ts.ScriptTarget.Latest, true, file.endsWith('x') ? ts.ScriptKind.TSX : ts.ScriptKind.TS);
  const at = n => `${file}:${source.getLineAndCharacterOfPosition(n.getStart()).line + 1}`;
  const visit = n => {
    if (ts.isTaggedTemplateExpression(n) && n.tag.getText() === 'tr') used.add(keyOf(n.template));
    if (ts.isCallExpression(n) && n.expression.getText() === 'tr' && ts.isStringLiteralLike(n.arguments[0])) used.add(n.arguments[0].text);
    if (ts.isCallExpression(n) && n.expression.getText() === 'plural') used.add(n.arguments[1].text);
    // Words that go to the screen without passing the translator.
    if (ts.isJsxText(n)) check(!/\p{L}/u.test(n.text), `${at(n)} shows "${n.text.trim()}" in English only`);
    if (ts.isJsxAttribute(n) && /^(label|hint|title|text|placeholder|a11y|aria-label|accessibilityLabel)$/.test(n.name.getText()) && n.initializer) {
      const plain = ts.isStringLiteral(n.initializer) ? n.initializer : n.initializer.expression;
      check(!(plain && ts.isStringLiteralLike(plain) && /\p{L}/u.test(plain.text)), `${at(n)} has "${plain?.text}" in English only`);
    }
    ts.forEachChild(n, visit);
  };
  visit(source);
}
for (const key of used) check(MN[key], `no Mongolian for "${key}"`);
const holes = s => [...new Set(s.match(/\{\d\}/g))].sort().join();
for (const [key, text] of Object.entries(MN)) {
  check(used.has(key), `mn.ts has "${key}", which no code uses`);
  check(holes(key) === holes(text), `"${text}" has other {numbers} than "${key}"`);
  check(!/[a-z][а-яёөү]|[а-яёөү][a-z]/i.test(text), `"${text}" mixes Latin and Mongolian letters in one word`);
}
for (const word of ['LEVEL', 'RANK', 'VICTORY', 'PERFECT', 'WEEK', 'MY']) for (const c of MN[word]) check(BIG[c], `the board can't draw ${c} large`);
for (const c of MN.LEVEL + MN.RANK + DAY_NAMES.map(d => MN[d][0]).join('')) check(TINY[c], `the board can't draw ${c} small`);

same(tr('On|sound'), 'On');
same(tr`${3} times a week`, '3 times a week');
same(dateText('2026-12-26'), 'Saturday 26 December');
setLang('mn');
same(tr`Take ${2} off ${'{0}'}`, '{0}: 2 хасах');
same(tr('A name of your own'), 'A name of your own');
same(dateText('2026-12-26'), '12-р сарын 26, Бямба');
same(dateText('2026-12-26', { weekday: 'short' }), 'Бя');
same(dateText('2026-12-26', { day: 'numeric', month: 'short' }), '12/26');
same(dateText('2026-12-26', { month: 'long', year: 'numeric' }), '2026 оны 12-р сар');
same(dateText('2026-12-26', { day: 'numeric', month: 'long', year: 'numeric' }), '2026 оны 12-р сарын 26');
same(new Set(DAY_NAMES.map((_, i) => dayName(i, 1))).size, 7); // Баасан and Бямба stay apart
for (const p of PRESETS) {
  const { name, unit = '' } = local(p);
  same(`${name} ${Object.values(guess(name))}`, `${name} ${Object.values(guess(p.name))}`); // the same icon and stat
  same(`${name} ${minutesIn(name)}`, `${name} ${minutesIn(p.name)}`);
  check(name.length <= 40 && unit.length <= 12, `${name} is too long`);
}
for (const [name, icon] of [['Өглөө гүйх', 'shoe'], ['Ном унших', 'book'], ['Усанд сэлэх', 'ball'], ['Ус', 'drop'], ['Эмээ рүүгээ залгах', 'chat']]) same(`${name} ${guess(name).icon}`, `${name} ${icon}`);
same([minutesIn('Хагас цаг ном унших'), minutesIn('7 цагт босох'), minutesIn('20 мин алхах'), minutesIn('30 минутын дасгал')].join(), '30,,20,30');

// The shared picture has room for its title in both languages.
for (const l of ['en', 'mn']) {
  setLang(l);
  for (const word of [tr('MY'), tr('PERFECT')]) check(textWidth(word, { big: true }) + 3 + textWidth(tr('WEEK'), { big: true }) <= 70, `"${word}" is too wide for the picture (${l})`);
}

if (wrong.length) throw new Error(`\n${wrong.join('\n')}`);
console.log(`lang: all checks pass (${used.size} texts)`);

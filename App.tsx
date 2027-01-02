// Each style from its own file: the packages' main file would put all their styles in the app, 2 MB more.
import { MonaSans_400Regular } from '@expo-google-fonts/mona-sans/400Regular';
import { MonaSans_500Medium } from '@expo-google-fonts/mona-sans/500Medium';
import { MonaSans_600SemiBold } from '@expo-google-fonts/mona-sans/600SemiBold';
import { MonaSans_700Bold } from '@expo-google-fonts/mona-sans/700Bold';
import { Onest_400Regular } from '@expo-google-fonts/onest/400Regular';
import { Onest_500Medium } from '@expo-google-fonts/onest/500Medium';
import { Onest_600SemiBold } from '@expo-google-fonts/onest/600SemiBold';
import { Onest_700Bold } from '@expo-google-fonts/onest/700Bold';
import { Rubik_900Black_Italic } from '@expo-google-fonts/rubik/900Black_Italic';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { loadAsync } from 'expo-font';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { AccessibilityInfo, Animated, AppState, Easing, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  addDays, BONUS, breakDays, type Buy, canBreak, countOn, create, daysBetween, type Draft, earliest, edit, endBreak, EVERY_DAY, exercises, finish, type Game, type Habit, history, isDay, isPaused, type Item,
  isDue, LEDS, mondayOf, needsBackup, parseBought, parseSave, parseTimer, pause, PERFECT, PETS, play, POTION_HP, PRICES, recap, type Recap, resume, setCount, setLifts, settle, slip, slipped, STAT_KEYS, STATS, statLevel, stepOf,
  stops, takeBreak, timeLeft, type Timer, timeUp, todayKey, weekday, weekOf,
} from './habits';
import { buzz, HOURS, mayNotify, mute, openFile, planReminders, ringsAt, saveFile, sound, tickSound, writeUs } from './phone';
import { dateText, type Lang, lang, LANGS, setLang, tr } from './lang';
import { phaseAt } from './land';
import { MN } from './mn';
import { Icon, type IconName } from './pics';
import { guess, local, type Preset, PRESETS } from './presets';
import { type Blow, COME_MS, type Scene, Stage, WIND_UP, type Word } from './stage';
import { Editor, HabitSheet } from './screens/Habit';
import { Habits, MAX_WEEKS, Year } from './screens/Habits';
import { Hero } from './screens/Hero';
import { Report } from './screens/Report';
import { Settings } from './screens/Settings';
import { type Pet, Shop } from './screens/Shop';
import { Start } from './screens/Start';
import { Countdown } from './screens/Countdown';
import { Today } from './screens/Today';
import { type Tab, Tour } from './screens/Tour';
import { Week } from './screens/Week';
import { Workout } from './screens/Workout';
import { C, dress, F, HUE, type Led, motion, NATIVE, onPaint, paint, RANK_INK } from './theme';
import { cap, Card, Cover, EDGE, type Gain, list, low, type Note, plural, Press, spot, Toast, WIDE } from './ui';

const KEY = 'habits.v1';
const SHOP = 'shop.v1'; // what was bought, as { bought }
const LED = 'led.v1'; // the light colour in use
const PET = 'pet.v1'; // the companion walking with you, '' for none
const SEEN = 'seen.v1'; // the last day the app was open, for the reports
const SOUND = 'sound.v1'; // 'off' when muted
const REMIND = 'reminder.v1'; // the reminder hour, '' when off
const BACKUP = 'backup.v1'; // the day of the last backup
const TIMER = 'timer.v1'; // the timer that is on, '' for none
const TOUR = 'tour.v1'; // 'seen' once the tour was taken or skipped
const LANG = 'lang.v1'; // 'en' or 'mn', once you picked one
const TABS: { key: Tab; icon: IconName; label: () => string }[] = [
  { key: 'today', icon: 'flower', label: () => tr('Today') }, { key: 'habits', icon: 'calendar', label: () => tr('Habits') }, { key: 'hero', icon: 'person', label: () => tr('Hero') }, { key: 'shop', icon: 'storefront', label: () => tr('Shop') },
];
const FONTS = {
  en: { MonaSans_400Regular, MonaSans_500Medium, MonaSans_600SemiBold, MonaSans_700Bold },
  mn: { Onest_400Regular, Onest_500Medium, Onest_600SemiBold, Onest_700Bold },
};
// Puts the app in a language: its letters first, then its words. Without the fonts the phone's own letters do.
async function speak(l: Lang) {
  await loadAsync({ ...FONTS[l], Rubik_900Black_Italic, ...Icon.font }).catch(() => {});
  setLang(l);
  dress(l);
}
const phaseNow = () => phaseAt(new Date().getHours());
const phoneLang = () => ((NATIVE ? Intl.DateTimeFormat().resolvedOptions().locale : navigator.language).startsWith('mn') ? 'mn' : 'en');
type Big = { kind: 'level' | 'rank' | 'won' | 'ko' | 'perfect'; word: string; title: string; tone: string; gains?: Gain[]; lines: string[] };
type Open = { sheet: 'habit' | 'edit' | 'timer'; id: string } | { sheet: 'new' } | { sheet: 'workout'; id: string; day: string } | { sheet: 'settings'; importing?: boolean } | { sheet: 'week'; monday: string };
const owns = (bought: Buy[], item: string) => item === 'amber' || bought.some(b => b.item === item);
const words = (lines: (string | false | 0 | null | undefined)[]) => lines.filter((l): l is string => !!l);

export default function App() {
  const [ready, setReady] = useState(false);
  useEffect(() => {
    AsyncStorage.getItem(LANG).catch(() => null).then(l => speak(l && l in LANGS ? (l as Lang) : phoneLang())).then(() => setReady(true));
  }, []);
  return (
    <SafeAreaProvider>
      <StatusBar style="light" />
      {ready ? <Tracker /> : <View style={s.screen} />}
    </SafeAreaProvider>
  );
}

function Tracker() {
  const insets = useSafeAreaInsets(), { width, height } = useWindowDimensions();
  const [loaded, setLoaded] = useState(false);
  const [tongue, setTongue] = useState(lang); // the language, so that a new one draws everything again
  const [today, setToday] = useState(todayKey);
  const [saved, setHabits] = useState<Habit[]>([]), habits = useMemo(() => saved.map(h => settle(h, today)), [saved, today]);
  const [bought, setBought] = useState<Buy[]>([]);
  const [hour, setHour] = useState<number | null>(null);
  const [led, setLed] = useState<Led>('amber');
  const [phase, setPhase] = useState(phaseNow);
  useMemo(() => paint(led), [led, phase]); // another colour or time of day, before anything below draws with it
  const [pet, setPet] = useState<Pet | ''>('');
  const [soundOn, setSoundOn] = useState(true);
  const [backup, setBackup] = useState('');
  const [timer, setTimer] = useState<Timer | null>(null);
  const [tab, setTab] = useState<Tab>('today');
  const [tour, setTour] = useState(false); // wanted: it waits for a first habit and for anything else that is open
  const [day, setDay] = useState(''); // a past day picked on Today, '' for today itself
  const [probe, setProbe] = useState(-1); // the day under your finger on the year board
  const [open, setOpen] = useState<Open | null>(null);
  const [report, setReport] = useState<Recap | null>(null);
  const [notes, setNotes] = useState<Note[]>([]);
  const [cards, setCards] = useState<{ queue: Big[]; at: number }>({ queue: [], at: 0 }); // big moments, shown one by one
  const [blow, setBlow] = useState<Blow>(); // the last one struck, by you or by the boss
  const game = useMemo(() => play(habits, today, bought), [habits, today, bought]);
  const seen = useRef<{ game: Game; today: string } | null>(null);
  const act = useRef<{ habit?: Habit; day: string } | null>(null); // what you just did; undoing something never sets it
  const soon = useRef<ReturnType<typeof setTimeout>>(undefined); // big moments waiting for the fight to end
  const card = open || report ? undefined : cards.queue[0]; // they wait until you close what you opened

  // A note you can still undo stays until it is done; the next one waits its turn.
  const say = (n: Omit<Note, 'id'>) => setNotes(q => (q[0]?.undo && !n.undo ? [q[0], { ...n, id: q[0].id + 1 }] : [{ ...n, id: Date.now() }]));
  const hush = useCallback(() => setNotes(q => q.slice(1)), []);

  useEffect(() => {
    AsyncStorage.multiGet([KEY, SHOP, REMIND, LED, SOUND, SEEN, PET, TOUR, BACKUP, TIMER]).then(([[, raw], [, shop], [, remind], [, color], [, sfx], [, last], [, friend], [, toured], [, kept], [, clock]]) => {
      const now = todayKey();
      const had = raw ? parseSave(raw, now) : [], ran = clock ? parseTimer(clock) : null; // fills in what older versions didn't save
      // A timer that ended on an earlier day, while the app was closed, counts before that day is judged.
      const late = !!ran && ran.day < now && !timeLeft(ran, Date.now()), saved = late && had ? had.map(h => timeUp(h, ran)) : had;
      if (!late) setTimer(ran);
      const buys = shop ? parseBought(shop) : [];
      // Unreadable data is kept aside instead of being overwritten.
      if (saved) setHabits(saved);
      else AsyncStorage.setItem(`${KEY}.unreadable`, raw!);
      if (buys) setBought(buys);
      else AsyncStorage.setItem(`${SHOP}.unreadable`, shop!);
      setHour(HOURS.includes(Number(remind)) ? Number(remind) : null);
      setLed(LEDS.find(l => l === color && owns(buys ?? [], l)) ?? 'amber');
      setPet(PETS.find(p => p === friend && owns(buys ?? [], p)) ?? '');
      setSoundOn(sfx !== 'off');
      mute(sfx === 'off');
      setTour(toured !== 'seen');
      if (isDay(kept)) setBackup(kept);
      // The first screen is compared with the last visit, to tell what happened while the app was closed.
      if (saved && buys && isDay(last) && last < now) seen.current = { game: play(saved.map(h => settle(h, last)), last, buys), today: last };
      setLoaded(true);
    });
    // The app usually comes back from the background on a new day; while it is open, midnight moves it on.
    const sub = AppState.addEventListener('change', state => state === 'active' && setToday(todayKey()));
    const clock = setInterval(() => {
      setToday(todayKey());
      setPhase(phaseNow());
    }, 1000);
    return () => {
      sub.remove();
      clearInterval(clock);
    };
  }, []);

  useEffect(() => {
    if (loaded) AsyncStorage.setItem(KEY, JSON.stringify(habits));
  }, [habits, loaded]);
  useEffect(() => {
    if (loaded) AsyncStorage.setItem(SHOP, JSON.stringify({ bought }));
  }, [bought, loaded]);
  useEffect(() => {
    if (loaded) AsyncStorage.multiSet([[LED, led], [PET, pet], [SEEN, today]]);
  }, [led, pet, today, loaded]);
  useEffect(() => {
    if (loaded) AsyncStorage.setItem(TIMER, timer ? JSON.stringify(timer) : '');
  }, [timer, loaded]);
  // The time is up: the habit ticks itself, also when that happened while the app was closed.
  useEffect(() => {
    if (!loaded || timer?.since === undefined) return;
    const t = setInterval(() => {
      if (timeLeft(timer, Date.now())) return;
      setTimer(null);
      const h = habits.find(x => x.id === timer.id);
      if (!h || timeUp(h, timer) === h) return; // deleted, or ticked by hand
      count(h, timer.day, 1);
      say({ title: tr('Time is up'), text: tr`${h.name} is ticked.` });
      [0, 1500, 3000].forEach(ms => setTimeout(() => sound('bell'), ms));
    }, 250);
    return () => clearInterval(t);
  }, [timer, habits, loaded]);
  // A tick can clear today's quest, so the reminders are planned again after every change (and on a new day).
  useEffect(() => {
    if (!loaded) return;
    const t = setTimeout(() => planReminders(habits, hour), 500);
    return () => clearTimeout(t);
  }, [habits, hour, today, tongue, loaded]);

  // Whatever changed shows on the board first, and then in words. Before the paint, so no bar jumps ahead of its blow.
  useLayoutEffect(() => {
    if (!loaded) return;
    const before = seen.current, did = act.current;
    seen.current = { game, today };
    act.current = null;
    if (!before) return;
    if (game.xp < before.game.xp) { // taken back before it was celebrated
      clearTimeout(soon.current);
      setBlow(undefined);
    }
    if (before.today < today) morning(before.game, before.today);
    else if (before.today === today && did) react(before.game, did);
  }, [game, loaded, today]);
  useEffect(() => {
    if (!card) return;
    sound(card.kind === 'ko' ? 'ko' : 'fanfare');
    buzz(card.kind === 'ko' ? 'bad' : 'good');
  }, [card]);

  const celebrate = (big: Big[]) => setCards(c => ({ queue: [...c.queue, ...big], at: c.queue.length ? c.at : Date.now() }));

  // A new day: a report after a week or a longer break, otherwise only what last night did.
  function morning(was: Game, last: string) {
    setDay('');
    const r = recap(habits, bought, last, today), hurt = game.damage - was.damage;
    if (r) {
      setReport(r);
      sound(r.damage ? 'hurt' : 'clear');
    } else if (game.knockouts > was.knockouts) {
      const fine = game.fined - was.fined;
      celebrate([{ kind: 'ko', word: 'K.O.', tone: C.red, title: tr('Knocked out'), gains: fine ? [{ n: -fine, of: 'XP', tone: C.red }] : [], lines: [tr('Your HP ran out last night.'), tr('It is full again.')] }]);
    } else if (hurt > 0) {
      say({ title: tr`You lost ${hurt} HP last night`, text: tr('For what was left undone.'), bad: true });
      setBlow({ kind: 'hurt', at: Date.now(), n: hurt });
      sound('hurt');
      buzz('hurt');
    } else if (game.used > was.used) {
      say({ title: tr('Your rest token covered last night'), text: tr('No damage, and your streaks go on.') });
      sound('clear');
    } else {
      // A clean day of a habit to stop hits the boss at midnight.
      const held = habits.find(h => stops(h, last) && h.done.includes(last));
      if (held) react(was, { habit: held, day: last });
    }
  }

  // Something you just did: the blow lands, the boss falls, you level up.
  function react(was: Game, { habit, day: on }: { habit?: Habit; day: string }) {
    const wait = habit ? 0 : COME_MS, now = Date.now() + wait; // a bomb flies once the fight is on the page
    const { boss } = game, gained = game.xp - was.xp, blow = was.boss.hp - boss.hp, won = boss.won && !was.boss.won;
    if (gained <= 0 && blow <= 0) return;
    const cleared = game.questToday && !was.questToday, records = habits.filter(h => h.id === habit?.id).flatMap(h => exercises(h)).filter(e => e.days.some(d => d.day === on && d.record)).map(e => e.name);
    const hard = !habit || habit.stat === boss.weak || records.length > 0;
    const lands = blow > 0 ? blow : gained;
    setBlow({ kind: blow > 0 ? 'hit' : 'gain', at: now, n: lands, crit: blow > 0 && hard, clear: cleared ? tr('Clear!') : undefined, fall: won });
    if (habit) sound(tickSound(habits.filter(h => h.done.includes(today)).length));
    setTimeout(() => {
      sound(blow > 0 && hard ? 'crit' : 'hit');
      buzz(hard ? 'heavy' : 'blow');
    }, wait + WIND_UP);

    const k = habit?.stat, badges = game.titles.filter(t => !was.titles.includes(t)), up = game.rank !== was.rank;
    const prize = list([`${game.reward.xp} XP`, tr`${game.reward.gold} gold`, game.hp > was.hp && `${game.hp - was.hp} HP`]);
    const more: { title: string; text?: string }[] = [];
    if (records.length) more.push({ title: tr`New best: ${list(records)}`, text: blow > 0 ? tr('That hit twice as hard.') : undefined });
    const names = list(badges.map(b => tr(b)));
    if (badges.length) more.push({ title: badges.length > 1 ? tr`New badges: ${names}` : tr`New badge: ${names}` });
    if (k && statLevel(game.stats[k]) > statLevel(was.stats[k])) {
      more.push({ title: tr`${tr(STATS[k])} is level ${statLevel(game.stats[k])}`, text: on === today ? tr`From tomorrow: ${low(BONUS[k].says(game.tomorrow[k]))}.` : `${BONUS[k].says(game.bonus[k])}.` });
    }
    const told = more.map(m => words([`${m.title}.`, m.text]).join(' '));
    const big: Big[] = [];
    const brings = (xp: number, gold: number): Gain[] => [{ n: xp, of: 'XP', tone: C.led }, { n: gold, of: tr('gold'), tone: C.gold }];
    if (won) big.push({ kind: 'won', word: 'K.O.', tone: C.led, title: tr`${tr(boss.name)} beaten`, gains: brings(boss.xp, boss.gold), lines: [tr('A new boss comes on Monday.')] });
    if (game.perfect > was.perfect) {
      big.push({ kind: 'perfect', word: '7/7', tone: C.led, title: tr('Perfect week'), gains: brings(PERFECT.xp, game.reward.week), lines: [tr('Every quest cleared, Monday to Sunday.')] });
    }
    if (game.level > was.level) {
      big.push({
        kind: up ? 'rank' : 'level', word: up ? game.rank : String(game.level), tone: up ? RANK_INK[game.rank] : C.led, title: up ? tr`Rank ${game.rank}` : tr`Level ${game.level}`,
        lines: words([
          up && tr`You reached level ${game.level}, and your cape has a new colour.`,
          game.class && !was.class && tr`You are a ${tr(game.class)} now, so your ${tr(STATS[game.top]).toLowerCase()} bonus counts double.`,
          tr`${game.next - game.into} XP to level ${game.level + 1}.`,
        ]),
      });
    }
    if (big.length) {
      big[big.length - 1].lines.push(...words([cleared && tr`Quest cleared: ${prize}.`, ...told]));
      soon.current = setTimeout(() => celebrate(big), tab !== 'today' ? 0 : wait + WIND_UP + (won || cleared ? 1500 : 600)); // the fight goes first
      return;
    }
    if (cleared) {
      setTimeout(() => sound('clear'), WIND_UP + 420);
      AccessibilityInfo.announceForAccessibility?.(tr`Quest cleared: ${prize}.`); // to see it, look at the stage and the heading
    }
    if (more.length) say({ title: more[0].title, text: words([more[0].text, ...told.slice(1)]).join(' ') });
    else if (habit && on !== today) say({ title: `+${gained} XP`, text: tr`For ${dateText(on)}.` });
  }

  const openTab = (next: Tab) => {
    if (next !== tab) buzz('tap');
    setTab(next);
    setDay('');
    setProbe(-1);
  };
  const endTour = () => {
    setTour(false);
    AsyncStorage.setItem(TOUR, 'seen');
    openTab('today');
  };
  const change = (id: string, how: (h: Habit) => Habit) => setHabits(hs => hs.map(h => (h.id === id ? how(h) : h)));
  const count = (habit: Habit, on: string, n: number) => {
    const had = countOn(habit, on);
    act.current = { habit, day: on };
    buzz('light');
    if (on === today && n > had && n < (habit.goal ?? 1)) setBlow({ kind: 'touch', at: Date.now(), n: 0 });
    if (timer?.id === habit.id && timer.day === on) setTimer(null);
    change(habit.id, h => setCount(h, on, n));
    if (!n && had > stepOf(habit.goal ?? 1)) say({ title: tr`${habit.name} is back at 0`, undo: () => change(habit.id, h => setCount(h, on, had)) });
  };
  const slipOn = (h: Habit, on: string) => {
    const flip = () => change(h.id, x => slip(x, on));
    buzz('light');
    flip();
    if (!slipped(h, on)) say({ title: tr`${h.name}: slip noted`, text: tr('It costs no HP. The days without one count from there again.'), undo: flip });
  };
  const log = (id: string, on: string) => setOpen({ sheet: 'workout', id, day: on });
  const add = (drafts: Draft[]) => {
    const id = Date.now().toString(36);
    setHabits(hs => [...hs, ...drafts.map((d, i) => create(d, `${id}${i}`, today))]);
  };
  const start = (picked: Preset[]) => add(picked.map(local).map(p => ({ name: p.name, ...guess(p.name), days: p.days ?? EVERY_DAY, times: p.times, goal: p.goal, unit: p.unit, minutes: p.minutes, workout: p.workout, stop: p.stop })));
  const move = (id: string, by: number) =>
    setHabits(hs => {
      const i = hs.findIndex(h => h.id === id);
      let j = i + by;
      while (hs[j]?.finished) j += by; // those stand in a list of their own
      if (i < 0 || j < 0 || j >= hs.length) return hs;
      const next = [...hs];
      [next[i], next[j]] = [next[j], next[i]];
      return next;
    });
  const remove = (h: Habit) => {
    const i = habits.indexOf(h);
    setHabits(hs => hs.filter(x => x.id !== h.id));
    say({ title: tr`Deleted ${h.name}`, text: tr('Its history and XP went too.'), undo: () => setHabits(hs => [...hs.slice(0, i), h, ...hs.slice(i)]) });
  };

  const end = (h: Habit) => {
    change(h.id, x => finish(x, today));
    sound('clear');
    say({ title: tr`${h.name} is finished`, text: tr('It keeps its XP. You find it at the bottom of Habits.'), undo: () => change(h.id, () => h) });
  };

  // Starts or ends a break from every habit at once. Undoing it leaves what you ticked meanwhile.
  const rest = (next: Habit[], title: string, text: string) => {
    const put = (to: Habit[]) => setHabits(hs => hs.map(h => ({ ...h, paused: to.find(x => x.id === h.id)?.paused })));
    buzz('light');
    put(next);
    say({ title, text, undo: () => put(habits) });
  };
  const startBreak = (from: string) =>
    rest(takeBreak(habits, from), from > today ? tr('Your break starts tomorrow') : tr('You’re on a break'), tr('Nothing costs HP, and your streaks wait until you end it.'));
  const stopBreak = () => rest(endBreak(habits, today), tr('Your break is over'), tr('Your habits count again from today.'));

  const buy = (item: Item) => {
    if (game.gold < PRICES[item]) return;
    const b: Buy = { item, day: today }, light = LEDS.find(l => l === item), friend = PETS.find(p => p === item);
    act.current = { day: today };
    setBought(bs => [...bs, b]);
    if (light) setLed(light);
    if (friend) setPet(friend);
    if (item === 'bomb') openTab('today'); // you want to see that
    sound('coin');
    buzz('blow');
    const [head, text] = light ? [tr`${cap(tr(light))} is on`] : friend ? [tr`The ${tr(friend)} walks with you now`]
      : item === 'potion' ? [tr('You drank a potion'), tr`${Math.min(game.max, game.hp + POTION_HP) - game.hp} HP back.`]
      : item === 'token' ? [tr('Rest token packed'), tr('It covers the next day you leave something undone.')]
      : item === 'scroll' ? [tr('Double XP today'), tr('For every habit, also the ones you already ticked.')] : [tr('Bomb thrown')];
    say({
      title: head, text, undo: () => {
        setBought(bs => bs.filter(x => x !== b));
        if (light) setLed(led);
        if (friend) setPet(pet);
      },
    });
  };

  const chooseHour = async (h: number | null) => {
    if (h !== null && !(await mayNotify())) return say({ title: tr('Notifications are off'), text: tr('Allow them for this app in the phone’s settings.'), bad: true });
    const keep = (to: number | null) => {
      setHour(to);
      AsyncStorage.setItem(REMIND, to === null ? '' : String(to));
    };
    keep(h);
    if (NATIVE || h === null || (await planReminders(habits, h))) return;
    keep(ringsAt());
    say({ title: tr('Could not set the reminder'), text: tr('Check your internet and try again.'), bad: true });
  };
  const chooseLang = async (l: Lang) => {
    await speak(l);
    setTongue(l);
    AsyncStorage.setItem(LANG, l);
  };
  const chooseSound = (on: boolean) => {
    mute(!on);
    setSoundOn(on);
    AsyncStorage.setItem(SOUND, on ? '' : 'off');
    sound('coin');
  };
  const exportSave = async () => {
    const name = `life-tracker-${today}.txt`;
    try {
      if (!(await saveFile(name, JSON.stringify({ app: 'life-tracker', saved: today, habits, bought })))) return;
      setBackup(today);
      AsyncStorage.setItem(BACKUP, today);
      say({ title: tr('Backup saved'), text: NATIVE ? undefined : tr`The file is called ${name}.` });
    } catch {
      say({ title: tr('Could not save the backup'), text: tr('Nothing was lost. Try again.'), bad: true });
    }
  };
  // Puts other habits and purchases in the place of these: a backup, or none at all.
  const replace = (next: Habit[], buys: Buy[], head: string, text: string) => {
    setHabits(next);
    setBought(buys);
    if (!owns(buys, led)) setLed('amber');
    if (!pet || !owns(buys, pet)) setPet([...buys].reverse().map(b => PETS.find(p => p === b.item)).find(Boolean) ?? '');
    setTab('today');
    say({
      title: head, text, undo: () => {
        setHabits(habits);
        setBought(bought);
        setLed(led);
        setPet(pet);
      },
    });
  };
  const importSave = (text: string) => {
    const next = parseSave(text, today), buys = parseBought(text);
    if (!next || !buys) {
      say({ title: tr('That is not a backup'), text: tr('Use the file you saved here, or all of its text.'), bad: true });
      return false;
    }
    replace(next, buys, tr`Loaded ${plural(next.length, 'habit')}`, tr('The backup replaced what was here.'));
    return true;
  };
  const importFile = async () => {
    const text = await openFile();
    return text !== null && importSave(text);
  };
  const sharePicture = async (monday: string, picture: Promise<Blob>) => {
    try {
      await saveFile(`my-week-${monday}.png`, await picture);
    } catch {
      say({ title: tr('Could not make the picture'), text: tr('Nothing was lost. Try again.'), bad: true });
    }
  };
  const feedback = () => writeUs().catch(() => say({ title: tr('No mail app found'), text: tr('Write to contact@duulga.dev.'), bad: true }));

  // A year of days for the page of Habits, from your first Monday while it still fits.
  const days = useMemo(() => {
    const first = mondayOf(earliest([today, ...habits.flatMap(h => [h.created, h.done[0] ?? today])])), oldest = addDays(mondayOf(today), -7 * (MAX_WEEKS - 1));
    const from = first > oldest ? first : oldest;
    return history(habits, from, daysBetween(from, today) + 1);
  }, [habits, today]);

  const you = (g: Game) => ({ look: g.class ?? 'Novice', cape: g.rank === 'E' ? '' : RANK_INK[g.rank], pet });
  // You against the boss, as the game stands.
  const fight = (g: Game): Scene => {
    const { boss } = g, weak = `${tr('Weak to')} ${tr(STATS[boss.weak]).toLowerCase()}`;
    return {
      id: 'today', tall: 350, you: you(g), foe: boss.max ? { name: boss.name, hurt: 1 - boss.hp / boss.max, won: boss.won } : undefined,
      bars: {
        you: { name: g.class ? tr`Level ${g.level} ${tr(g.class)}` : tr`Level ${g.level}`, hp: g.hp, max: g.max, note: tr`${'#'} of ${g.max} HP` }, xp: g.into / g.next, combo: 0, word: tr('day combo'), clock: () => '',
        foe: boss.max ? { name: tr(boss.name), hp: boss.hp, max: boss.max, note: boss.won ? tr('Next one on Monday') : `# HP. ${weak}` } : undefined,
      },
      words: () => (boss.max ? [] : [{ text: tr('No boss yet'), x: 376, y: 48, size: 17, wide: 150, align: 'right', color: C.ink, edge: 4 }, { text: tr('Next one on Monday'), x: 376, y: 65, size: 13, wide: 160, align: 'right', color: C.ink, plain: true, edge: 4 }]),
    };
  };
  const shared = open?.sheet === 'week' ? open.monday : '', lastMonday = addDays(mondayOf(today), -7), hadLast = history(habits, lastMonday, 7).some(d => d.due);
  // This week, or last week's as long as this one has nothing to show.
  const shareWeek = () => setOpen({ sheet: 'week', monday: hadLast && !days.slice(-1 - weekday(today)).some(d => d.done) ? lastMonday : mondayOf(today) });
  const picture = useMemo(() => {
    if (!shared) return null;
    const week = weekOf(habits, bought, shared, today);
    return { ...week, scene: fight(week.game) };
  }, [shared, habits, bought, today, led, phase, pet, tongue]);

  if (!loaded) return <View style={s.screen} />;
  const fresh = !habits.length, { boss } = game;
  // Hours to midnight, like the clock of a round: gone once the day is won, or when nothing is due.
  const clock = () => {
    const now = new Date(), left = Math.ceil((new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1).getTime() - now.getTime()) / 60_000);
    return game.left ? (left < 60 ? tr`${left} min` : tr`${Math.floor(left / 60)} h`) : '';
  };
  // A flower for everything that is due today, and for what you did besides.
  const blooms = habits.filter(h => h.done.includes(today) || (!h.stop && !isPaused(h, today) && h.created <= today && isDue(h, today))).map(h => ({ color: HUE[h.stat], open: Math.min(1, countOn(h, today) / (h.goal ?? 1)) }));
  const plain = fight(game), ring: Scene = { ...plain, blow, blooms, bars: { ...plain.bars!, clock, combo: game.combo } };
  // A small word over a big one, in the sky on the right.
  const beside = (top: string, text: string, color: string): Word[] => [
    { text: top, x: 284, y: 36, size: 24, wide: 190, align: 'center', color: C.ink, edge: 7 }, { text, x: 284, y: 112, size: 88, wide: 190, align: 'center', color, edge: 14 },
  ];
  const [scene, label]: [Scene, string] =
    card?.kind === 'won' || card?.kind === 'ko' ? [{
      id: `card${cards.at}`, tall: 330, you: you(game), foe: ring.foe, torn: card.kind === 'ko', words: h => [{ text: card.word, x: 195, y: h - 70, size: 124, wide: 330, align: 'center', color: card.kind === 'ko' ? C.red : '#ffffff', edge: 18 }],
    }, card.title]
    : card ? [{
      id: `card${cards.at}`, tall: 330, you: you(game), ...(card.kind === 'perfect' ? { blooms: STAT_KEYS.concat('VIT', 'STR').map(k => ({ color: HUE[k], open: 1 })) } : { tree: game.level }),
      words: () => beside(card.kind === 'level' ? tr('Level') : card.kind === 'rank' ? tr('Rank') : tr('Perfect'), card.word, card.kind === 'rank' ? card.tone : '#ffffff'),
    }, card.title]
    : fresh ? [{
      id: 'title', tall: 350, you: { look: 'Warrior', cape: '', pet: '' }, foe: { name: 'Night Wolf', hurt: 0, won: false }, blooms: STAT_KEYS.map(k => ({ color: HUE[k], open: 1 })),
      words: () => [{ text: 'Life', x: 16, y: 54, size: 52, color: '#ffffff', edge: 12 }, { text: 'tracker', x: 16, y: 100, size: 52, color: C.led, edge: 12 }],
    }, 'Life tracker']
    : tab === 'hero' ? [{
      id: 'hero', tall: 262, you: you(game), tree: game.level,
      words: () => [{ text: tr`Level ${game.level}`, x: 376, y: 34, size: 27, wide: 220, align: 'right', color: '#ffffff', edge: 8 }, { text: `${tr('Rank')} ${game.rank}`, x: 376, y: 57, size: 17, wide: 200, align: 'right', color: RANK_INK[game.rank], edge: 6 }],
    }, tr`${tr(game.class ?? 'Novice')}, level ${game.level}, rank ${game.rank}`]
    : tab === 'shop' ? [{
      id: 'shop', tall: 262, foe: { name: 'owl', hurt: 0, won: false },
      words: h => [{ text: String(game.gold), x: 16, y: h * 0.4, size: 64, wide: 170, color: C.gold, edge: 12 }, { text: tr('gold'), x: 18, y: h * 0.4 + 28, size: 24, wide: 140, color: '#ffffff', edge: 7 }],
    }, tr`The shop. You have ${game.gold} gold`]
    : [ring, tr`You have ${game.hp} of ${game.max} HP. ${!boss.max ? tr('No boss this week') : boss.won ? tr`The ${tr(boss.name)} is beaten` : tr`The ${tr(boss.name)} has ${boss.hp} of ${boss.max} HP`}`];
  // How high the stage stands, and how much of it stays in sight when the page slides up over it.
  const year = tab === 'habits' && !fresh && !card, large = card || fresh || tab === 'today';
  const stage = Math.round(year ? Math.min(230, height * 0.3) : large ? Math.min(width, height * 0.45) : Math.min(width * 0.74, height * 0.34)), peek = year ? stage - EDGE : Math.round(stage * 0.42);
  const at = open && 'id' in open ? habits.findIndex(h => h.id === open.id) : -1, habit = habits[at];
  const close = () => setOpen(null), touring = tour && !fresh && !open && !report && !card;

  return (
    <View style={s.screen}>
      {/* While something covers the page, Android's screen reader has to stay out of it (iOS and the web know from the panel itself). */}
      <View ref={spot('root')} style={s.grow} importantForAccessibility={open || report || card ? 'no-hide-descendants' : 'auto'}>
        <View ref={spot('board')} style={[s.board, { paddingTop: insets.top }]} importantForAccessibility={touring ? 'no-hide-descendants' : 'auto'}>
          {year ? <Year days={days} width={width} height={stage} probe={probe} onProbe={setProbe} /> : <Stage scene={scene} width={width} height={stage} label={label} />}
        </View>
        <View style={[s.grow, { marginTop: peek - stage }, card && s.away]} key={fresh ? 'start' : tab} importantForAccessibility={touring ? 'no-hide-descendants' : 'auto'}>
          <Cover.Provider value={stage - peek - EDGE}>
          {fresh ? <Start onLang={chooseLang} hour={hour} onHour={chooseHour} onStart={start} onOwn={() => setOpen({ sheet: 'new' })} onLoad={() => setOpen({ sheet: 'settings', importing: true })} />
            : tab === 'today' ? <Today game={game} habits={habits} today={today} day={day || today} timer={timer} onDay={setDay} onCount={count} onSlip={slipOn} onLog={log} onTimer={id => setOpen({ sheet: 'timer', id })} onOpen={id => setOpen({ sheet: 'habit', id })} onAdd={() => setOpen({ sheet: 'new' })} onEndBreak={stopBreak} />
            : tab === 'habits' ? <Habits game={game} habits={habits} today={today} probe={days[probe] ?? null} onOpen={id => setOpen({ sheet: 'habit', id })} onAdd={() => setOpen({ sheet: 'new' })} onShare={NATIVE ? undefined : shareWeek} onBreak={startBreak} onEndBreak={stopBreak} />
            : tab === 'hero' ? <Hero game={game} onSettings={() => setOpen({ sheet: 'settings' })} />
            : <Shop game={game} bought={bought} led={led} pet={pet} onBuy={buy} onLed={setLed} onPet={setPet} />}
          </Cover.Provider>
        </View>
        {touring && <Tour onTab={openTab} onClose={endTour} />}
        {!fresh && <TabBar tab={tab} onTab={openTab} width={Math.min(width, WIDE)} bottom={insets.bottom} />}
      </View>

      {open?.sheet === 'habit' && habit && (
        <HabitSheet
          habit={habit}
          game={game}
          today={today}
          onDay={d => (stops(habit, d) ? slipOn(habit, d) : habit.workout ? log(habit.id, d) : count(habit, d, habit.done.includes(d) ? 0 : (habit.goal ?? 1)))}
          onLog={habit.workout && !isPaused(habit, today) ? () => log(habit.id, today) : undefined}
          onTimer={habit.minutes && !isPaused(habit, today) && !habit.done.includes(today) ? () => setOpen({ sheet: 'timer', id: habit.id }) : undefined}
          onEdit={() => setOpen({ sheet: 'edit', id: habit.id })}
          onPause={() => change(habit.id, h => (isPaused(h, today) ? resume : pause)(h, today))}
          onFinish={() => end(habit)}
          onClose={close}
        />
      )}
      {open?.sheet === 'timer' && habit?.minutes && (
        <Countdown
          habit={habit}
          timer={timer?.id === habit.id ? timer : null}
          other={habits.find(h => h.id === timer?.id && h !== habit)?.name}
          today={today}
          onTimer={setTimer}
          onDone={() => count(habit, today, 1)}
          onClose={close}
        />
      )}
      {open?.sheet === 'workout' && habit && (
        <Workout
          key={open.day}
          habit={habit}
          day={open.day}
          today={today}
          onSets={(name, sets) => change(habit.id, h => setLifts(h, open.day, name, sets))}
          onDone={done => count(habit, open.day, done ? 1 : 0)}
          onClose={close}
        />
      )}
      {(open?.sheet === 'new' || (open?.sheet === 'edit' && habit)) && (
        <Editor
          habit={habit}
          ideas={habit || fresh ? [] : PRESETS.filter(p => !habits.some(h => [p.name, MN[p.name]].some(n => n.toLowerCase() === h.name.toLowerCase()))).map(local)} // the start screen has them too
          first={habits.slice(0, at).every(h => h.finished)}
          last={habits.slice(at + 1).every(h => h.finished)}
          onSave={d => (habit ? change(habit.id, h => edit(h, d, today)) : add([d]))}
          onMove={by => habit && move(habit.id, by)}
          onRemove={() => habit && remove(habit)}
          onClose={close}
        />
      )}
      {open?.sheet === 'settings' && (
        <Settings
          onLang={chooseLang}
          importing={!!open.importing}
          hour={hour}
          soundOn={soundOn}
          onHour={chooseHour}
          onSound={chooseSound}
          backup={backup}
          onExport={exportSave}
          onImport={importSave}
          onFile={importFile}
          onFeedback={feedback}
          onTour={fresh ? undefined : () => setTour(true)}
          onReset={() => replace([], [], tr('Everything is reset'), tr('Pick your first habits again.'))}
          onClose={close}
        />
      )}
      {report && (
        <Report
          r={report}
          game={game}
          habits={habits}
          onBreak={report.away && report.quests < report.due && habits.some(canBreak)
            ? () => rest(takeBreak(habits, breakDays(habits, report.from)[0], today), tr('It was a break'), tr('Nothing was lost, and your streaks go on.')) : undefined}
          onBackup={needsBackup(habits, backup, today) ? exportSave : undefined}
          onShare={NATIVE || report.away ? undefined : () => setOpen({ sheet: 'week', monday: report.from })}
          onClose={() => {
            setReport(null);
            openTab('today');
          }}
        />
      )}
      {picture && (
        <Week
          last={shared === lastMonday}
          onLast={hadLast ? last => setOpen({ sheet: 'week', monday: last ? lastMonday : mondayOf(today) }) : undefined}
          week={picture}
          onShare={made => sharePicture(shared, made)}
          onClose={close}
        />
      )}
      {notes[0] && <Toast key={notes[0].id} note={notes[0]} at={open || report ? { top: insets.top + 10 } : { bottom: insets.bottom + 74 }} onClose={hush} />}
      {card && <Card key={cards.at} title={card.title} gains={card.gains} lines={card.lines} tone={card.tone} top={insets.top + stage - 26} onClose={() => setCards(c => ({ queue: c.queue.slice(1), at: Date.now() }))} />}
    </View>
  );
}

// The tabs; a soft patch slides to the one you are on.
function TabBar({ tab, onTab, width, bottom }: { tab: Tab; onTab: (t: Tab) => void; width: number; bottom: number }) {
  const i = TABS.findIndex(t => t.key === tab), x = useRef(new Animated.Value(i)).current, cell = width / TABS.length;
  const size = Math.min(13, (cell - 12) / (0.66 * Math.max(...TABS.map(t => t.label().length))));
  useEffect(() => {
    Animated.timing(x, { toValue: i, duration: motion.calm ? 0 : 160, easing: Easing.out(Easing.cubic), useNativeDriver: NATIVE }).start();
  }, [i, x]);
  return (
    <View style={[s.tabs, { paddingBottom: bottom }]} accessibilityRole="tablist">
      <View style={[s.tabRow, { width }]}>
        <Animated.View style={[s.tabOn, { width: cell - 12, transform: [{ translateX: x.interpolate({ inputRange: [0, 1], outputRange: [6, cell + 6] }) }] }]} />
        {TABS.map(t => {
          const color = t.key === tab ? C.led : C.ink2;
          return (
            <Press key={t.key} onPress={() => onTab(t.key)} style={s.tab} scale={0.92} accessibilityRole="tab" aria-selected={t.key === tab} accessibilityLabel={t.label()}>
              <Icon name={t.icon} size={22} color={color} />
              <Text style={[s.tabText, { fontSize: size, color }]} numberOfLines={1}>{t.label()}</Text>
            </Press>
          );
        })}
      </View>
    </View>
  );
}

const makeStyles = () => StyleSheet.create({
  screen: { flex: 1, backgroundColor: C.bg },
  grow: { flex: 1 },
  away: { opacity: 0 },
  board: { alignItems: 'center', flexShrink: 1, overflow: 'hidden' }, // gives way to the tour in a low window
  tabs: { alignItems: 'center', backgroundColor: C.bg, borderTopWidth: 1, borderColor: C.line },
  tabRow: { flexDirection: 'row' },
  tabOn: { position: 'absolute', top: 5, bottom: 5, left: 0, borderRadius: 18, backgroundColor: C.raised },
  tab: { flex: 1, height: 62, alignItems: 'center', justifyContent: 'center', gap: 2 },
  tabText: { fontFamily: F.bold, lineHeight: 17 },
});
let s = makeStyles();
onPaint(() => (s = makeStyles()));

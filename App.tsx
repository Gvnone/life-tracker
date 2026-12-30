// Each style from its own file: the packages' main file would put all their styles in the app, 2 MB more.
import { Doto_900Black } from '@expo-google-fonts/doto/900Black';
import { MonaSans_400Regular } from '@expo-google-fonts/mona-sans/400Regular';
import { MonaSans_500Medium } from '@expo-google-fonts/mona-sans/500Medium';
import { MonaSans_600SemiBold } from '@expo-google-fonts/mona-sans/600SemiBold';
import { MonaSans_700Bold } from '@expo-google-fonts/mona-sans/700Bold';
import { MonaSans_800ExtraBold } from '@expo-google-fonts/mona-sans/800ExtraBold';
import { Onest_400Regular } from '@expo-google-fonts/onest/400Regular';
import { Onest_500Medium } from '@expo-google-fonts/onest/500Medium';
import { Onest_600SemiBold } from '@expo-google-fonts/onest/600SemiBold';
import { Onest_700Bold } from '@expo-google-fonts/onest/700Bold';
import { Onest_800ExtraBold } from '@expo-google-fonts/onest/800ExtraBold';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { loadAsync } from 'expo-font';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { AccessibilityInfo, Animated, AppState, Easing, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Path } from 'react-native-svg';
import type { IconArt } from './art';
import { Board, LedIcon, type Show, WIPE_MS } from './board';
import {
  addDays, BONUS, breakDays, type Buy, canBreak, countOn, create, daysBetween, type Draft, earliest, edit, endBreak, EVERY_DAY, exercises, finish, type Game, type Habit, history, isDay, isPaused, type Item,
  LEDS, mondayOf, needsBackup, parseBought, parseSave, parseTimer, pause, PERFECT, PETS, play, POTION_HP, PRICES, recap, type Recap, resume, setCount, setLifts, settle, slip, slipped, STATS, statLevel, stepOf,
  stops, takeBreak, timeLeft, type Timer, timeUp, todayKey, weekday, weekOf,
} from './habits';
import { buzz, HOURS, mayNotify, mute, openFile, planReminders, ringsAt, saveFile, sound, tickSound, writeUs } from './phone';
import { dateText, type Lang, lang, LANGS, setLang, tr } from './lang';
import { MN } from './mn';
import { guess, local, type Preset, PRESETS } from './presets';
import { battle, dayAt, type Fighter, type Fx, FX_MS, HIT_MS, MAX_WEEKS, type Moment, moment, MOMENT_MS, portrait, poster, stall, title, year } from './scene';
import { Editor, HabitSheet } from './screens/Habit';
import { Habits } from './screens/Habits';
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
import { C, dress, F, type Led, LED_INK, motion, NATIVE, onPaint, paint, RANK_INK } from './theme';
import { cap, Card, type Gain, Icon, list, low, type Note, plural, Press, spot, Toast, WIDE } from './ui';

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
const TABS: { key: Tab; label: () => string; icon: IconArt }[] = [
  { key: 'today', label: () => tr('Today'), icon: 'sword' }, { key: 'habits', label: () => tr('Habits'), icon: 'week' },
  { key: 'hero', label: () => tr('Hero'), icon: 'helm' }, { key: 'shop', label: () => tr('Shop'), icon: 'coin' },
];
const FONTS = {
  en: { MonaSans_400Regular, MonaSans_500Medium, MonaSans_600SemiBold, MonaSans_700Bold, MonaSans_800ExtraBold },
  mn: { Onest_400Regular, Onest_500Medium, Onest_600SemiBold, Onest_700Bold, Onest_800ExtraBold },
};
// Puts the app in a language: its letters first, then its words. Without the fonts the phone's own letters do.
async function speak(l: Lang) {
  await loadAsync({ ...FONTS[l], Doto_900Black, ...Icon.font }).catch(() => {});
  setLang(l);
  dress(l);
}
const phoneLang = () => ((NATIVE ? Intl.DateTimeFormat().resolvedOptions().locale : navigator.language).startsWith('mn') ? 'mn' : 'en');
type Big = Omit<Moment, 'at' | 'hero'> & { title: string; gains?: Gain[]; lines: string[] };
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
  const insets = useSafeAreaInsets(), width = Math.min(useWindowDimensions().width, WIDE), under = insets.top + width / 2;
  const [loaded, setLoaded] = useState(false);
  const [tongue, setTongue] = useState(lang); // the language, so that a new one draws everything again
  const [today, setToday] = useState(todayKey);
  const [saved, setHabits] = useState<Habit[]>([]), habits = useMemo(() => saved.map(h => settle(h, today)), [saved, today]);
  const [bought, setBought] = useState<Buy[]>([]);
  const [hour, setHour] = useState<number | null>(null);
  const [led, setLed] = useState<Led>('amber');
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
  const [fx, setFx] = useState<Fx[]>([]);
  const [xpWas, setXpWas] = useState<Fighter['was']>();
  const game = useMemo(() => play(habits, today, bought), [habits, today, bought]);
  const seen = useRef<{ game: Game; today: string } | null>(null);
  const act = useRef<{ habit?: Habit; day: string } | null>(null); // what you just did; undoing something never sets it
  const soon = useRef<ReturnType<typeof setTimeout>>(undefined); // big moments waiting for the fight to end
  const card = cards.queue[0];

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
      const mine = LEDS.find(l => l === color && owns(buys ?? [], l)) ?? 'amber';
      paint(mine);
      setLed(mine);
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
    const clock = setInterval(() => setToday(todayKey()), 1000);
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
    if (game.xp < before.game.xp) clearTimeout(soon.current); // taken back before it was celebrated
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
      celebrate([{ kind: 'ko', tone: C.hp, title: tr('Knocked out'), gains: fine ? [{ n: -fine, of: 'XP', tone: C.hp }] : [], lines: [tr('Your HP ran out last night.'), tr('It is full again.')] }]);
    } else if (hurt > 0) {
      say({ title: tr`You lost ${hurt} HP last night`, text: tr('For what was left undone.'), tone: C.hp });
      setFx([{ kind: 'hurt', at: Date.now(), n: hurt }]);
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
    const wait = habit ? 0 : WIPE_MS, now = Date.now() + wait; // a bomb flies once the board has turned to the fight
    const { boss } = game, gained = game.xp - was.xp, blow = was.boss.hp - boss.hp, won = boss.won && !was.boss.won;
    if (gained <= 0 && blow <= 0) return;
    const cleared = game.questToday && !was.questToday, records = habits.filter(h => h.id === habit?.id).flatMap(h => exercises(h)).filter(e => e.days.some(d => d.day === on && d.record)).map(e => e.name);
    const hard = !habit || habit.stat === boss.weak || records.length > 0;
    const next: Fx[] = blow > 0 ? [{ kind: 'hit', at: now, by: habit?.stat ?? 'bomb', n: blow, weak: hard }] : [{ kind: 'gain', at: now, n: gained }];
    if (won) next.push({ kind: 'fall', at: now });
    if (cleared) next.push({ kind: 'cheer', at: now + HIT_MS });
    setFx(old => [...old.filter(f => now - f.at < FX_MS), ...next]);
    if (game.level === was.level) setXpWas({ xp: was.into / was.next, at: now });
    if (habit) sound(tickSound(habits.filter(h => h.done.includes(today)).length));
    if (blow > 0) {
      setTimeout(() => {
        sound(hard ? 'crit' : 'hit');
        buzz(hard ? 'heavy' : 'blow');
      }, wait + HIT_MS);
    }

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
    if (won) big.push({ kind: 'won', tone: C.led, title: tr`${tr(boss.name)} beaten`, gains: brings(boss.xp, boss.gold), lines: [tr('A new boss comes on Monday.')] });
    if (game.perfect > was.perfect) {
      big.push({ kind: 'perfect', tone: C.led, title: tr('Perfect week'), gains: brings(PERFECT.xp, game.reward.week), lines: [tr('Every quest cleared, Monday to Sunday.')] });
    }
    if (game.level > was.level) {
      big.push({
        kind: up ? 'rank' : 'level', text: up ? game.rank : String(game.level), tone: up ? RANK_INK[game.rank] : C.led, title: up ? tr`Rank ${game.rank}` : tr`Level ${game.level}`,
        lines: words([
          up && tr`You reached level ${game.level}, and your cape has a new colour.`,
          game.class && !was.class && tr`You are a ${tr(game.class)} now, so your ${tr(STATS[game.top]).toLowerCase()} bonus counts double.`,
          tr`${game.next - game.into} XP to level ${game.level + 1}.`,
        ]),
      });
    }
    if (big.length) {
      big[big.length - 1].lines.push(...words([cleared && tr`Quest cleared: ${prize}.`, ...told]));
      soon.current = setTimeout(() => celebrate(big), tab !== 'today' ? 0 : wait + (won ? 2000 : 1000)); // the fight goes first
      return;
    }
    if (cleared) {
      setTimeout(() => sound('clear'), HIT_MS + 200);
      AccessibilityInfo.announceForAccessibility?.(tr`Quest cleared: ${prize}.`); // to see it, look at the board and the heading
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

  // A new light colour repaints the whole app (see `paint`).
  const pickLed = (l: Led) => {
    paint(l);
    setLed(l);
  };
  const buy = (item: Item) => {
    if (game.gold < PRICES[item]) return;
    const b: Buy = { item, day: today }, light = LEDS.find(l => l === item), friend = PETS.find(p => p === item);
    act.current = { day: today };
    setBought(bs => [...bs, b]);
    if (light) pickLed(light);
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
        if (light) pickLed(led);
        if (friend) setPet(pet);
      },
    });
  };

  const chooseHour = async (h: number | null) => {
    if (h !== null && !(await mayNotify())) return say({ title: tr('Notifications are off'), text: tr('Allow them for this app in the phone’s settings.'), tone: C.hp });
    const keep = (to: number | null) => {
      setHour(to);
      AsyncStorage.setItem(REMIND, to === null ? '' : String(to));
    };
    keep(h);
    if (NATIVE || h === null || (await planReminders(habits, h))) return;
    keep(ringsAt());
    say({ title: tr('Could not set the reminder'), text: tr('Check your internet and try again.'), tone: C.hp });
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
      say({ title: tr('Could not save the backup'), text: tr('Nothing was lost. Try again.'), tone: C.hp });
    }
  };
  // Puts other habits and purchases in the place of these: a backup, or none at all.
  const replace = (next: Habit[], buys: Buy[], head: string, text: string) => {
    setHabits(next);
    setBought(buys);
    if (!owns(buys, led)) pickLed('amber');
    if (!pet || !owns(buys, pet)) setPet([...buys].reverse().map(b => PETS.find(p => p === b.item)).find(Boolean) ?? '');
    setTab('today');
    say({
      title: head, text, undo: () => {
        setHabits(habits);
        setBought(bought);
        pickLed(led);
        setPet(pet);
      },
    });
  };
  const importSave = (text: string) => {
    const next = parseSave(text, today), buys = parseBought(text);
    if (!next || !buys) {
      say({ title: tr('That is not a backup'), text: tr('Use the file you saved here, or all of its text.'), tone: C.hp });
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
      say({ title: tr('Could not make the picture'), text: tr('Nothing was lost. Try again.'), tone: C.hp });
    }
  };
  const feedback = () => writeUs().catch(() => say({ title: tr('No mail app found'), text: tr('Write to contact@duulga.dev.'), tone: C.hp }));

  // A year of days for the board, from your first Monday while it still fits.
  const days = useMemo(() => {
    const first = mondayOf(earliest([today, ...habits.flatMap(h => [h.created, h.done[0] ?? today])])), oldest = addDays(mondayOf(today), -7 * (MAX_WEEKS - 1));
    const from = first > oldest ? first : oldest;
    return history(habits, from, daysBetween(from, today) + 1);
  }, [habits, today]);

  const fighter = (g: Game): Fighter => ({
    look: g.class ?? 'Novice', led: LED_INK[led], cape: g.rank === 'E' ? '' : RANK_INK[g.rank], hp: g.hp, max: g.max, xp: g.into / g.next, pet,
  });
  const shared = open?.sheet === 'week' ? open.monday : '', lastMonday = addDays(mondayOf(today), -7), hadLast = history(habits, lastMonday, 7).some(d => d.due);
  // This week, or last week's as long as this one has nothing to show.
  const shareWeek = () => setOpen({ sheet: 'week', monday: hadLast && !days.slice(-1 - weekday(today)).some(d => d.done) ? lastMonday : mondayOf(today) });
  const picture = useMemo(() => {
    if (!shared) return null;
    const week = weekOf(habits, bought, shared, today);
    return poster({ ...week, view: { hero: fighter(week.game), boss: week.game.boss, hour: 19.5, fx: [] } });
  }, [shared, habits, bought, today, led, pet, tongue]);

  if (!loaded) return <View style={s.screen} />;
  const fresh = !habits.length, lit = LED_INK[led], tone = RANK_INK[game.rank], { boss } = game;
  const hero: Fighter = { ...fighter(game), was: xpWas };
  const [show, label]: [Show, string] =
    card ? [{ id: `card${cards.at}`, draw: t => moment({ ...card, hero, at: cards.at }, t), until: cards.at + MOMENT_MS }, card.title]
    : fresh ? [{ id: 'title', draw: t => title(lit, t), until: 0 }, 'Life tracker']
    : tab === 'habits' ? [{ id: 'year', draw: t => year(days, lit, t, probe), until: 0 }, tr`Your last ${plural(Math.ceil(days.length / 7), 'week')}, a light for every day`]
    : tab === 'hero' ? [{ id: 'hero', draw: t => portrait(hero, game.level, game.rank, tone, t), until: 0 }, tr`${tr(hero.look)}, level ${game.level}, rank ${game.rank}`]
    : tab === 'shop' ? [{ id: 'shop', draw: t => stall(hero, game.gold, t), until: 0 }, tr`The shop. You have ${game.gold} gold`]
    : [
      { id: 'today', draw: t => battle({ hero, boss, hour: new Date(t).getHours() + new Date(t).getMinutes() / 60, fx }, t), until: Math.max(0, ...fx.map(f => f.at)) + FX_MS },
      tr`You have ${game.hp} of ${game.max} HP. ${!boss.max ? tr('No boss this week') : boss.won ? tr`The ${tr(boss.name)} is beaten` : tr`The ${tr(boss.name)} has ${boss.hp} of ${boss.max} HP`}`,
    ];
  const at = open && 'id' in open ? habits.findIndex(h => h.id === open.id) : -1, habit = habits[at];
  const close = () => setOpen(null), touring = tour && !fresh && !open && !report && !card;

  return (
    <View style={s.screen}>
      {/* While something covers the page, Android's screen reader has to stay out of it (iOS and the web know from the panel itself). */}
      <View ref={spot('root')} style={s.grow} importantForAccessibility={open || report || card ? 'no-hide-descendants' : 'auto'}>
        <View ref={spot('board')} style={[s.board, { paddingTop: insets.top }]} importantForAccessibility={touring ? 'no-hide-descendants' : 'auto'}>
          <Board show={show} width={width} label={label} onTouch={tab === 'habits' && !fresh && !card ? (x, y) => setProbe(dayAt(days.length, x, y)) : undefined} />
        </View>
        <View style={s.grow} key={fresh ? 'start' : tab} importantForAccessibility={touring ? 'no-hide-descendants' : 'auto'}>
          {fresh ? <Start onLang={chooseLang} hour={hour} onHour={chooseHour} onStart={start} onOwn={() => setOpen({ sheet: 'new' })} onLoad={() => setOpen({ sheet: 'settings', importing: true })} />
            : tab === 'today' ? <Today game={game} habits={habits} today={today} day={day || today} timer={timer} onDay={setDay} onCount={count} onSlip={slipOn} onLog={log} onTimer={id => setOpen({ sheet: 'timer', id })} onOpen={id => setOpen({ sheet: 'habit', id })} onAdd={() => setOpen({ sheet: 'new' })} onEndBreak={stopBreak} />
            : tab === 'habits' ? <Habits game={game} habits={habits} today={today} probe={days[probe] ?? null} onOpen={id => setOpen({ sheet: 'habit', id })} onAdd={() => setOpen({ sheet: 'new' })} onShare={NATIVE ? undefined : shareWeek} onBreak={startBreak} onEndBreak={stopBreak} />
            : tab === 'hero' ? <Hero game={game} onSettings={() => setOpen({ sheet: 'settings' })} />
            : <Shop game={game} bought={bought} led={led} pet={pet} onBuy={buy} onLed={pickLed} onPet={setPet} />}
        </View>
        {touring && <Tour onTab={openTab} onClose={endTour} />}
        {!fresh && <TabBar tab={tab} onTab={openTab} width={width} bottom={insets.bottom} />}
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
          picture={picture}
          onShare={made => sharePicture(shared, made)}
          onClose={close}
        />
      )}
      {notes[0] && <Toast key={notes[0].id} note={notes[0]} top={(open || report ? insets.top : under) + 8} onClose={hush} />}
      {card && <Card key={cards.at} title={card.title} gains={card.gains} lines={card.lines} tone={card.tone} top={under} onClose={() => setCards(c => ({ queue: c.queue.slice(1), at: Date.now() }))} />}
    </View>
  );
}

// The tabs, under a row of LEDs whose lit part slides to the one you are on.
function TabBar({ tab, onTab, width, bottom }: { tab: Tab; onTab: (t: Tab) => void; width: number; bottom: number }) {
  const i = TABS.findIndex(t => t.key === tab), x = useRef(new Animated.Value(i)).current, cell = width / TABS.length;
  useEffect(() => {
    Animated.timing(x, { toValue: i, duration: motion.calm ? 0 : 260, easing: Easing.out(Easing.cubic), useNativeDriver: NATIVE }).start();
  }, [i, x]);
  const leds = (count: number, color: string) => (
    <Svg width={(width * count) / 64} height={width / 64} viewBox={`0 0 ${count} 1`}>
      <Path d={Array.from({ length: count }, (_, n) => `M${n + 0.5} .5h.01`).join('')} stroke={color} strokeWidth={0.7} strokeLinecap="round" />
    </Svg>
  );
  return (
    <View style={[s.tabs, { paddingBottom: bottom }]} accessibilityRole="tablist">
      <View style={{ width }}>
        {leds(64, C.line)}
        <Animated.View style={[s.tabLight, { transform: [{ translateX: x.interpolate({ inputRange: [0, 1], outputRange: [0, cell] }) }] }]}>{leds(16, C.led)}</Animated.View>
        <View style={s.tabRow}>
          {TABS.map(t => {
            const on = t.key === tab;
            return (
              <Press key={t.key} onPress={() => onTab(t.key)} style={s.tab} scale={0.92} accessibilityRole="tab" aria-selected={on} accessibilityLabel={t.label()}>
                <LedIcon name={t.icon} color={on ? C.led : C.ink3} size={24} unlit={false} />
                <Text style={[s.tabText, on && { color: C.ink }]}>{t.label()}</Text>
              </Press>
            );
          })}
        </View>
      </View>
    </View>
  );
}

const makeStyles = () => StyleSheet.create({
  screen: { flex: 1, backgroundColor: C.bg },
  grow: { flex: 1 },
  board: { alignItems: 'center', flexShrink: 1, overflow: 'hidden' }, // gives way to the tour in a low window
  tabs: { alignItems: 'center', backgroundColor: C.bg },
  tabLight: { position: 'absolute', top: 0, left: 0 },
  tabRow: { flexDirection: 'row' },
  tab: { flex: 1, height: 60, alignItems: 'center', justifyContent: 'center', gap: 5 },
  tabText: { fontFamily: F.semi, fontSize: 12.5, lineHeight: 15, color: C.ink3 },
});
let s = makeStyles();
onPaint(() => (s = makeStyles()));

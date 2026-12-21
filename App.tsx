import { Doto_900Black } from '@expo-google-fonts/doto';
import { Silkscreen_400Regular, Silkscreen_700Bold } from '@expo-google-fonts/silkscreen';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { type AudioPlayer, createAudioPlayer, setAudioModeAsync } from 'expo-audio';
import { useFonts } from 'expo-font';
import * as Haptics from 'expo-haptics';
import { StatusBar } from 'expo-status-bar';
import { type ReactNode, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AccessibilityInfo, Alert, Animated, AppState, Easing, LogBox, Platform, Pressable, ScrollView, Share, StyleSheet, Text, TextInput, View,
  type ViewStyle,
} from 'react-native';
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  bestStreak, BOSS_GOLD, type Buy, CLASS_LEVEL, currentStreak, Game, HEAL_HP, Habit, isDay, isDue, type Item, KO_XP, LEDS, MAX_HP, MAX_TOKENS, MISS_HP,
  parseBought, parseSave, play, POTION_HP, PRICES, QUEST_GOLD, QUEST_XP, recap, type Recap, reminders, Stat, STATS, TITLES, todayKey, toggle, weeks,
  xpToday,
} from './habits';
import { SPRITES } from './sprites';

const KEY = 'habits.v1';
const SHOP = 'shop.v1'; // what was bought, as { bought }
const LED = 'led.v1'; // the LED colour in use
const SEEN = 'seen.v1'; // the last day the app was open, for the reports
const SOUND = 'sound.v1'; // 'off' when muted
const REMIND = 'reminder.v1'; // the reminder hour, '' when off
const HOURS = [19, 20, 21, 22];
const CHANNEL = 'reminders'; // Android files notifications under a channel
const DAY_NAMES = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
const EVERY_DAY = [0, 1, 2, 3, 4, 5, 6];
const WEEKS = 12;
const STAT_KEYS = Object.keys(STATS) as Stat[];
const NATIVE = Platform.OS !== 'web'; // the web has no native animation driver
const PX = 'Silkscreen_400Regular', PXB = 'Silkscreen_700Bold', DOT = 'Doto_900Black';
// The duulga.dev colours (dark panel, amber LED), plus game colours for HP, the stats and the ranks.
const C = {
  bg: '#07080a', hud: '#0c0e11', panel: '#0f1115', line: '#22262c', line2: '#30353d', edge: 'rgba(255,181,71,0.24)',
  ink: '#eceef1', ink2: '#a3a9b2', ink3: '#868d97', led: '#ffb547', ledDeep: '#a86c1c', ledInk: '#1d1404', off: '#1a1e24', hp: '#ff4d6d',
};
const STAT_INK: Record<Stat, string> = { STR: '#ff8a3d', AGI: '#46d483', VIT: '#2dd4bf', INT: '#4aa8ff', WIS: '#b48cff' };
const RANK_INK: Record<string, string> = { E: '#9aa3ad', D: '#46d483', C: '#4aa8ff', B: '#b48cff', A: '#ff8a3d', S: '#ffd24a' };
const EYE = '#ffe9a8', BONE = '#efe9d8', GOLD = '#ffd24a';
type Led = (typeof LEDS)[number];
// The LED colours from the shop: the light, its darker pressed-down edge and the ink on it. Amber is the duulga.dev one.
const LED_INK: Record<Led, [string, string, string]> = {
  amber: ['#ffb547', '#a86c1c', '#1d1404'],
  green: ['#3dff8e', '#1d9a52', '#03170b'],
  ice: ['#5cd6ff', '#26809f', '#031419'],
  rose: ['#ff6fa5', '#a33a62', '#1d0611'],
  violet: ['#b98cff', '#6c48a6', '#100720'],
};
const glow = (a: number) => `rgba(${[1, 3, 5].map(i => parseInt(C.led.slice(i, i + 2), 16)).join(',')},${a})`; // the LED, see-through
let calm = false; // reduced motion: no shakes, floating numbers or pop-ins
AccessibilityInfo.isReduceMotionEnabled?.().then(on => (calm = on)).catch(() => {});

type Note = { id: number; kicker?: string; big: string; small?: string; tone?: string };

// Loaded only once a reminder needs it: importing it warns in Expo Go even though local reminders work there
// (only server push doesn't), and the web has no local notifications at all.
const notifications = () => import('expo-notifications');
LogBox.ignoreLogs(['not fully supported in Expo Go', 'unavailable in Expo Go']);

// The phone's reminders are planned again from scratch after every change, one update at a time so two quick ticks
// can't leave doubles behind. Phone only.
let planning = Promise.resolve(), planned = false;
const plan = (habits: Habit[], hour: number | null) => {
  if (hour === null && !planned) return; // nothing to cancel yet
  planned = true;
  planning = planning
    .then(async () => {
      const N = await notifications();
      await N.cancelAllScheduledNotificationsAsync();
      if (hour === null) return;
      for (const r of reminders(habits, new Date(), hour)) {
        await N.scheduleNotificationAsync({
          content: { title: r.title, body: r.body },
          trigger: { type: N.SchedulableTriggerInputTypes.DATE, date: r.at, channelId: CHANNEL },
        });
      }
    })
    .catch(() => {});
};
async function mayNotify() {
  try {
    const N = await notifications();
    // Android 13 and up only asks once a channel exists.
    if (Platform.OS === 'android') {
      await N.setNotificationChannelAsync(CHANNEL, { name: 'Daily quest reminder', importance: N.AndroidImportance.DEFAULT });
    }
    return (await N.requestPermissionsAsync()).granted;
  } catch {
    return false;
  }
}

// Short 8-bit sounds, made by assets/sfx/make.mjs. They mix with music, and stay quiet when the phone is on silent.
const SFX = {
  tick: require('./assets/sfx/tick.wav'), clear: require('./assets/sfx/clear.wav'), fanfare: require('./assets/sfx/fanfare.wav'),
  coin: require('./assets/sfx/coin.wav'), hurt: require('./assets/sfx/hurt.wav'), ko: require('./assets/sfx/ko.wav'),
};
type Sfx = keyof typeof SFX;
let players: Partial<Record<Sfx, AudioPlayer>> | null = null, muted = false;
function preload() {
  if (players) return;
  players = {};
  try {
    setAudioModeAsync({ playsInSilentMode: false, interruptionMode: 'mixWithOthers' }).catch(() => {});
    for (const k of Object.keys(SFX) as Sfx[]) players[k] = createAudioPlayer(SFX[k]);
  } catch {
    // no sound on this device: the app works the same without it
  }
}
function sound(name: Sfx) {
  if (muted) return;
  try {
    preload();
    const p = players?.[name];
    p?.seekTo(0).catch(() => {});
    p?.play();
  } catch {
    // a sound that can't play is never worth an error
  }
}

export default function App() {
  const [fonts, fontError] = useFonts({ [PX]: Silkscreen_400Regular, [PXB]: Silkscreen_700Bold, [DOT]: Doto_900Black });
  return (
    <SafeAreaProvider>
      <StatusBar style="light" />
      {fonts || fontError ? <Tracker /> : <View style={s.screen} />}
    </SafeAreaProvider>
  );
}

function Tracker() {
  const insets = useSafeAreaInsets();
  const [habits, setHabits] = useState<Habit[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [today, setToday] = useState(todayKey);
  const [adding, setAdding] = useState(false);
  const [editing, setEditing] = useState<string | null>(null);
  const [toast, setToast] = useState<Note | null>(null);
  const [splash, setSplash] = useState<Note | null>(null);
  const [hudHeight, setHudHeight] = useState(0);
  const [hour, setHour] = useState<number | null>(null);
  const [importing, setImporting] = useState(false);
  const [bought, setBought] = useState<Buy[]>([]);
  const [led, setLed] = useState<Led>('amber');
  const [soundOn, setSoundOn] = useState(true);
  const [report, setReport] = useState<Recap | null>(null);
  const game = useMemo(() => play(habits, today, bought), [habits, today, bought]);
  const seen = useRef<{ game: Game; today: string } | null>(null);
  const ticked = useRef<'' | 'quest' | 'grid'>('');
  const closeSplash = useCallback(() => setSplash(null), []);

  useEffect(() => {
    AsyncStorage.multiGet([KEY, SHOP, REMIND, LED, SOUND, SEEN]).then(([[, raw], [, shop], [, remind], [, color], [, sfx], [, last]]) => {
      const day = todayKey();
      const saved = raw ? parseSave(raw, day) : []; // fills in what older versions didn't save
      const buys = shop ? parseBought(shop) : [];
      // Unreadable data is kept aside instead of being overwritten.
      if (saved) setHabits(saved);
      else AsyncStorage.setItem(`${KEY}.unreadable`, raw!);
      if (buys) setBought(buys);
      else AsyncStorage.setItem(`${SHOP}.unreadable`, shop!);
      setHour(HOURS.includes(Number(remind)) ? Number(remind) : null);
      const mine = LEDS.find(l => l === color && buys?.some(b => b.item === l));
      if (mine) paint(mine);
      setLed(mine ?? 'amber');
      muted = sfx === 'off';
      setSoundOn(!muted);
      if (!muted) preload();
      // The first screen is compared with the last visit, to tell what happened while the app was closed.
      if (saved && buys && isDay(last) && last < day) seen.current = { game: play(saved, last, buys), today: last };
      setLoaded(true);
    });
    // The app usually comes back from the background on a new day.
    const sub = AppState.addEventListener('change', state => state === 'active' && setToday(todayKey()));
    return () => sub.remove();
  }, []);

  useEffect(() => {
    if (loaded) AsyncStorage.setItem(KEY, JSON.stringify(habits));
  }, [habits, loaded]);
  useEffect(() => {
    if (loaded) AsyncStorage.setItem(SHOP, JSON.stringify({ bought }));
  }, [bought, loaded]);
  useEffect(() => {
    if (loaded) AsyncStorage.setItem(SEEN, today);
  }, [today, loaded]);

  // A tick can clear today's quest, so the reminders are planned again after every change (and on a new day).
  useEffect(() => {
    if (!loaded || !NATIVE) return;
    const t = setTimeout(() => plan(habits, hour), 500);
    return () => clearTimeout(t);
  }, [habits, hour, today, loaded]);

  // After a tick or a night, announce the biggest thing that changed. The big moments take the whole screen.
  useEffect(() => {
    if (!loaded) return;
    const before = seen.current, how = ticked.current;
    seen.current = { game, today };
    ticked.current = '';
    if (!before) return;
    const was = before.game, id = Date.now();
    if (before.today !== today) {
      // A new week, or two days or more away: a report. Otherwise only what last night did.
      const r = before.today < today ? recap(habits, bought, before.today, today) : null;
      if (r) {
        setReport(r);
        sound(r.damage ? 'hurt' : 'clear');
      } else if (game.knockouts > was.knockouts) {
        setSplash({ id, kicker: 'KNOCKED OUT', big: `-${KO_XP} XP`, small: 'Your HP ran out. It is full again.', tone: C.hp });
        sound('ko');
        if (NATIVE) Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      } else if (game.hp < was.hp) {
        setToast({ id, kicker: 'DAMAGE TAKEN', big: `-${was.hp - game.hp} HP`, small: 'for the habits left undone', tone: C.hp });
        sound('hurt');
        if (NATIVE) Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
      } else if (game.used > was.used) {
        setToast({ id, kicker: 'REST TOKEN USED', big: 'No damage', small: 'Your streaks go on.', tone: C.ink2 });
        sound('clear');
      }
      return;
    }
    if (!how || game.xp <= was.xp) return;
    const gained = `+${game.xp - was.xp} XP`;
    const coins = game.earned > was.earned ? `+${game.earned - was.earned} G` : '';
    const healed = game.hp > was.hp ? `+${game.hp - was.hp} HP` : '';
    const title = game.titles.find(t => !was.titles.includes(t));
    const beat = game.boss.won && !was.boss.won ? `${game.boss.name} defeated` : '';
    const unlocked = game.class && !was.class ? `Class ${game.class}` : '';
    const also = (...bits: string[]) => [...bits, gained, coins].filter(Boolean).join(' · ');
    const big: Note | null =
      game.rank !== was.rank ? { id, kicker: 'RANK UP', big: `Rank ${game.rank}`, small: also(`Level ${game.level}`, unlocked, beat), tone: RANK_INK[game.rank] }
      : game.level > was.level ? { id, kicker: 'LEVEL UP', big: `Level ${game.level}`, small: also(unlocked, beat) }
      : beat ? { id, kicker: 'BOSS DEFEATED', big: game.boss.name, small: also() }
      : null;
    const small: Note | null = big ? null
      : title ? { id, kicker: 'NEW TITLE', big: title, small: also() }
      : game.questToday && !was.questToday ? { id, kicker: 'DAILY QUEST CLEARED', big: [gained, coins, healed].filter(Boolean).join('  ') }
      : how === 'grid' ? { id, big: [gained, coins].filter(Boolean).join('  ') }
      : null; // a tick in the quest list shows its XP floating up from the button instead
    if (big) setSplash(big);
    if (small) setToast(small);
    sound(big ? 'fanfare' : small?.kicker ? 'clear' : 'tick');
    // On a phone a tick also buzzes, harder for the big moments.
    if (NATIVE && big) Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    else if (NATIVE) Haptics.impactAsync(small ? Haptics.ImpactFeedbackStyle.Medium : Haptics.ImpactFeedbackStyle.Light);
  }, [game, loaded, today]);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), toast.kicker ? 2400 : 1300);
    return () => clearTimeout(t);
  }, [toast]);

  const tick = (id: string, day: string, how: 'quest' | 'grid') => {
    ticked.current = how;
    setHabits(hs => hs.map(h => (h.id === id ? toggle(h, day) : h)));
  };
  const cycle = (id: string) =>
    setHabits(hs => hs.map(h => (h.id === id ? { ...h, stat: STAT_KEYS[(STAT_KEYS.indexOf(h.stat) + 1) % STAT_KEYS.length] } : h)));
  const add = (name: string, stat: Stat, days: number[]) =>
    setHabits(hs => [...hs, { id: Date.now().toString(36), name, stat, created: today, done: [], days }]);
  const setDays = (id: string, days: number[]) => setHabits(hs => hs.map(h => (h.id === id ? { ...h, days } : h)));
  const rename = (id: string, to: string) => {
    const n = to.trim();
    if (n) setHabits(hs => hs.map(h => (h.id === id ? { ...h, name: n } : h)));
    setEditing(null);
  };
  const move = (id: string, by: number) =>
    setHabits(hs => {
      const i = hs.findIndex(h => h.id === id), j = i + by;
      if (i < 0 || j < 0 || j >= hs.length) return hs;
      const next = [...hs];
      [next[i], next[j]] = [next[j], next[i]];
      return next;
    });
  const chooseReminder = async (h: number | null) => {
    if (h !== null && NATIVE && !(await mayNotify())) {
      return setToast({ id: Date.now(), kicker: 'NOTIFICATIONS ARE OFF', big: 'No reminder', small: 'Allow notifications for this app in Settings.', tone: C.hp });
    }
    setHour(h);
    AsyncStorage.setItem(REMIND, h === null ? '' : String(h));
  };
  const buy = (item: Item) => {
    if (game.gold < PRICES[item]) return;
    setBought(bs => [...bs, { item, day: today }]);
    sound('coin');
    if (NATIVE) Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    const id = Date.now();
    if (item === 'potion') setToast({ id, kicker: 'POTION', big: `+${Math.min(MAX_HP, game.hp + POTION_HP) - game.hp} HP`, tone: C.hp });
    if (item === 'token') setToast({ id, kicker: 'REST TOKEN', big: `${game.tokens + 1}/${MAX_TOKENS} HELD` });
  };
  // A new LED colour repaints the whole screen (see `paint`).
  const pickLed = (l: Led) => {
    paint(l);
    setLed(l);
    AsyncStorage.setItem(LED, l);
  };
  const buyLed = (l: Exclude<Led, 'amber'>) => {
    const go = () => {
      buy(l);
      pickLed(l);
      setToast({ id: Date.now(), kicker: 'NEW LED COLOUR', big: l.toUpperCase() });
    };
    const ask = `Buy the ${l} LED colour for ${PRICES[l]} gold?`;
    if (Platform.OS === 'web') return window.confirm(ask) && go();
    Alert.alert('Buy this colour?', ask, [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Buy', onPress: go },
    ]);
  };
  const chooseSound = (on: boolean) => {
    muted = !on;
    setSoundOn(on);
    AsyncStorage.setItem(SOUND, on ? '' : 'off');
    sound('tick');
  };
  // The save file is plain text: the phone's share menu sends it to Notes or Mail (the web preview copies it instead).
  const exportSave = () => {
    const text = JSON.stringify({ app: 'life-tracker', saved: today, habits, bought });
    if (NATIVE) return Share.share({ message: text }).catch(() => {});
    (navigator.clipboard?.writeText(text) ?? Promise.reject()).then(
      () => setToast({ id: Date.now(), kicker: 'SAVE FILE COPIED', big: `${habits.length} HABITS` }),
      () => setToast({ id: Date.now(), kicker: 'COPY FAILED', big: 'Try again', tone: C.hp }),
    );
  };
  const importSave = (text: string) => {
    const next = parseSave(text, today), buys = parseBought(text);
    if (!next || !buys) {
      return setToast({ id: Date.now(), kicker: 'NOT A SAVE FILE', big: 'Nothing changed', small: 'Paste the whole text from Export.', tone: C.hp });
    }
    const go = () => {
      setHabits(next);
      setBought(buys);
      if (led !== 'amber' && !buys.some(b => b.item === led)) pickLed('amber');
      setImporting(false);
      setToast({ id: Date.now(), kicker: 'SAVE FILE LOADED', big: `${next.length} HABITS` });
    };
    const ask = `Replace your ${habits.length} habits with the ${next.length} in this save file? What you bought is replaced too.`;
    if (Platform.OS === 'web') return window.confirm(ask) && go();
    Alert.alert('Load this save file?', ask, [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Replace', style: 'destructive', onPress: go },
    ]);
  };
  const remove = (h: Habit) => {
    const go = () => setHabits(hs => hs.filter(x => x.id !== h.id));
    if (Platform.OS === 'web') return window.confirm(`Delete "${h.name}" with its history and XP?`) && go(); // Alert does nothing on web
    Alert.alert(`Delete "${h.name}"?`, 'Its history and XP go too.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Delete', style: 'destructive', onPress: go },
    ]);
  };

  if (!loaded) return <View style={s.screen} />;
  const [y, m, d] = today.split('-').map(Number);
  const date = new Date(y, m - 1, d).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' }).toUpperCase();
  const top = Math.max(...Object.values(game.stats), 10);
  const last = game.yesterday;

  return (
    <View style={s.screen}>
      <Hud game={game} date={date} top={insets.top} onHeight={setHudHeight} />
      <ScrollView
        contentContainerStyle={[s.content, { paddingBottom: insets.bottom + 32 }]}
        keyboardShouldPersistTaps="handled"
        automaticallyAdjustKeyboardInsets
      >
        <Win title="DAILY QUEST" right={<Countdown today={today} onNewDay={setToday} />} lit={game.questToday}>
          {habits.length === 0 && (
            <Text style={s.meta}>Add something you want to do. Each habit is part of your daily quest on the days it's due: finish them all to clear it.</Text>
          )}
          {habits.map(h => <Quest key={h.id} habit={h} today={today} rest={game.rested} onTick={() => tick(h.id, today, 'quest')} />)}
          {(adding || habits.length === 0) && <AddForm onAdd={add} />}
          {habits.length > 0 && (
            <Pressable onPress={() => setAdding(a => !a)} style={({ pressed }) => [s.addToggle, pressed && s.dim]} accessibilityRole="button" aria-expanded={adding}>
              <Text style={s.addToggleText}>{adding ? 'CLOSE' : '+ ADD HABIT'}</Text>
            </Pressable>
          )}
          {habits.length > 0 && (
            <View style={s.terms}>
              {game.restToday ? (
                <Term label="STATUS" value="REST DAY  NO PENALTY" tone={C.ink2} />
              ) : (
                <>
                  <Term label="REWARD" value={`+${QUEST_XP} XP  +${QUEST_GOLD} G  +${HEAL_HP} HP`} tone={C.led} />
                  {game.questToday ? (
                    <Term label="STATUS" value="CLEARED" tone={C.led} />
                  ) : game.tokens ? (
                    <Term label="PENALTY" value="-1 REST TOKEN AT MIDNIGHT" tone={C.ink2} />
                  ) : (
                    <Term label="PENALTY" value={`-${game.danger} HP AT MIDNIGHT${game.danger >= game.hp ? '  KNOCKOUT' : ''}`} tone={C.hp} />
                  )}
                </>
              )}
              {last && (
                <Term
                  label="YESTERDAY"
                  value={
                    last.rested ? 'REST TOKEN USED'
                    : last.missed ? `${last.missed} MISSED  -${last.missed * MISS_HP} HP${last.ko ? `  KO -${KO_XP} XP` : ''}`
                    : 'CLEARED'
                  }
                  tone={last.missed && !last.rested ? C.hp : C.ink2}
                />
              )}
            </View>
          )}
        </Win>

        {game.boss.hp > 0 && <Boss boss={game.boss} bosses={game.bosses} />}

        <Win title="SHOP" right={<Text style={s.goldRight}>{game.gold} G</Text>}>
          <Ware
            art="Potion"
            name="POTION"
            note={`+${POTION_HP} HP right away. You have ${game.hp}/${MAX_HP}.`}
            price={PRICES.potion}
            gold={game.gold}
            full={game.hp >= MAX_HP}
            onBuy={() => buy('potion')}
          />
          <Ware
            art="Rest token"
            name="REST TOKEN"
            note={`Used by itself when a day ends with habits undone: no damage, and your streaks go on. You hold ${game.tokens}/${MAX_TOKENS}.`}
            price={PRICES.token}
            gold={game.gold}
            full={game.tokens >= MAX_TOKENS}
            onBuy={() => buy('token')}
          />
          <Text style={s.label}>LED COLOUR</Text>
          <View style={s.chips}>
            {LEDS.map(l => {
              const owned = l === 'amber' || bought.some(b => b.item === l), price = l === 'amber' ? 0 : PRICES[l], [light] = LED_INK[l];
              const short = !owned && game.gold < price;
              return (
                <Pressable
                  key={l}
                  onPress={() => (l === 'amber' || owned ? pickLed(l) : buyLed(l))}
                  disabled={short}
                  style={[s.chip, s.ledChip, { borderColor: led === l ? light : C.line2 }, short && s.dim]}
                  accessibilityRole={owned ? 'radio' : 'button'}
                  aria-checked={owned ? led === l : undefined}
                  accessibilityLabel={owned ? `${l} LED` : `Buy the ${l} LED for ${price} gold`}
                >
                  <View style={[s.swatch, { backgroundColor: light }, led === l && { boxShadow: `0 0 8px ${light}` }]} />
                  <Text style={[s.chipText, { fontSize: 10 }, led === l && { color: light }]}>{owned ? l.toUpperCase() : `${price} G`}</Text>
                </Pressable>
              );
            })}
          </View>
          <Text style={s.small}>
            Gold comes from daily quests (+{QUEST_GOLD} G) and weekly bosses (+{BOSS_GOLD} G for each HP). A colour you bought stays yours.
          </Text>
        </Win>

        <Win title="STATUS" right={game.class ? `CLASS ${game.class.toUpperCase()}` : `CLASS AT LV ${CLASS_LEVEL}`}>
          {STAT_KEYS.map(k => (
            <View key={k} style={s.row} accessible accessibilityLabel={`${STATS[k]} ${game.stats[k]}`}>
              <Text style={[s.statKey, { color: STAT_INK[k] }]}>{k}</Text>
              <View style={s.statTrack}>
                <View style={[s.fill, { width: `${(game.stats[k] / top) * 100}%`, backgroundColor: STAT_INK[k] }]} />
                <Cells n={20} />
              </View>
              <Text style={s.statNum}>{game.stats[k]}</Text>
            </View>
          ))}
          <Text style={s.small}>
            {game.class ? `Your top stat, ${STATS[game.top]}, makes you a ${game.class}.` : `At level ${CLASS_LEVEL} your top stat gives you a class.`}
          </Text>
          <View style={s.totals}>
            <Total label="QUESTS" value={game.quests} />
            <Total label="BOSSES" value={game.bosses} />
            <Total label="KNOCKOUTS" value={game.knockouts} />
          </View>
        </Win>

        {habits.length > 0 && (
          <Win title="RECORDS" right={`LAST ${WEEKS} WEEKS`}>
            {habits.map((h, i) => (
              <Record
                key={h.id}
                habit={h}
                today={today}
                rest={game.rested}
                first={i === 0}
                onTick={day => tick(h.id, day, 'grid')}
                onStat={() => cycle(h.id)}
                onEdit={() => setEditing(h.id)}
              >
                {editing === h.id && (
                  <Edit
                    habit={h}
                    first={i === 0}
                    last={i === habits.length - 1}
                    onDone={to => rename(h.id, to)}
                    onDays={days => setDays(h.id, days)}
                    onMove={by => move(h.id, by)}
                    onRemove={() => remove(h)}
                  />
                )}
              </Record>
            ))}
          </Win>
        )}

        <Win title="TITLES" right={`${game.titles.length}/${TITLES.length}`}>
          {TITLES.map(t => {
            const got = game.titles.includes(t.name);
            return (
              <View key={t.name} style={[s.row, !got && s.locked]} accessible accessibilityLabel={`${t.name}: ${got ? 'earned' : t.how}`}>
                <View style={[s.medal, got && s.medalOn]} />
                <View style={s.grow}>
                  <Text style={s.titleName}>{t.name}</Text>
                  <Text style={s.small}>{t.how}</Text>
                </View>
                {!got && <Text style={s.lockTag}>LOCKED</Text>}
              </View>
            );
          })}
        </Win>

        <Win title="SETTINGS" right="THIS PHONE">
          <Text style={s.label}>REMINDER</Text>
          <View style={s.chips} accessibilityRole="radiogroup">
            {[null, ...HOURS].map(h => (
              <Pressable
                key={String(h)}
                onPress={() => chooseReminder(h)}
                style={[s.chip, hour === h && s.chipOn]}
                accessibilityRole="radio"
                aria-checked={hour === h}
                accessibilityLabel={h === null ? 'No reminder' : `Remind me at ${h}:00`}
              >
                <Text style={[s.chipText, hour === h && s.chipTextOn]}>{h === null ? 'OFF' : `${h}:00`}</Text>
              </Pressable>
            ))}
          </View>
          <Text style={s.small}>
            {hour === null
              ? 'Pick a time and your phone reminds you on days the daily quest isn\'t cleared by then.'
              : `At ${hour}:00 your phone reminds you if the daily quest isn't cleared yet.`}
            {NATIVE ? '' : ' Reminders only come in the phone app.'}
          </Text>
          <Text style={s.label}>SOUND</Text>
          <View style={s.chips} accessibilityRole="radiogroup">
            {[true, false].map(on => (
              <Pressable
                key={String(on)}
                onPress={() => chooseSound(on)}
                style={[s.chip, soundOn === on && s.chipOn]}
                accessibilityRole="radio"
                aria-checked={soundOn === on}
                accessibilityLabel={on ? 'Sound on' : 'Sound off'}
              >
                <Text style={[s.chipText, soundOn === on && s.chipTextOn]}>{on ? 'ON' : 'OFF'}</Text>
              </Pressable>
            ))}
          </View>
          <Text style={s.label}>SAVE FILE</Text>
          <View style={s.chips}>
            <Pressable onPress={exportSave} style={({ pressed }) => [s.chip, pressed && s.dim]} accessibilityRole="button" accessibilityLabel="Export save file">
              <Text style={s.chipText}>EXPORT</Text>
            </Pressable>
            <Pressable
              onPress={() => setImporting(i => !i)}
              style={({ pressed }) => [s.chip, pressed && s.dim]}
              accessibilityRole="button"
              accessibilityLabel={importing ? 'Cancel import' : 'Import save file'}
              aria-expanded={importing}
            >
              <Text style={s.chipText}>{importing ? 'CANCEL' : 'IMPORT'}</Text>
            </Pressable>
          </View>
          {importing && <ImportForm onLoad={importSave} />}
          <Text style={s.small}>Your progress lives only on this phone. Export it now and then (to Notes or Mail) and import it on a new phone.</Text>
        </Win>
        {habits.length > 0 && (
          <Text style={s.hint}>In Records, tap a dot to fix a past day, a stat tag to change it, or a name to rename the habit, give it days off, move or delete it.</Text>
        )}
      </ScrollView>
      {toast && <Toast key={toast.id} note={toast} top={hudHeight + 10} />}
      {splash && <Splash key={splash.id} note={splash} onClose={closeSplash} />}
      {report && <Report r={report} hp={game.hp} onClose={() => setReport(null)} />}
    </View>
  );
}

function Hud({ game, date, top, onHeight }: { game: Game; date: string; top: number; onHeight: (h: number) => void }) {
  const tone = RANK_INK[game.rank];
  const title = [game.class, game.titles[game.titles.length - 1]].filter(Boolean).join(' · ') || 'No title yet';
  return (
    <View style={[s.hud, { paddingTop: top + 10 }]} onLayout={e => onHeight(e.nativeEvent.layout.height)}>
      <View style={s.hudIn}>
        <View style={s.row}>
          <View style={s.emblem} accessible accessibilityLabel={`Rank ${game.rank}`}>
            <View style={[s.diamond, { borderColor: tone, backgroundColor: `${tone}22` }, game.rank === 'S' && { boxShadow: `0 0 16px ${tone}` }]} />
            <Text style={[s.emblemLetter, { color: tone }]}>{game.rank}</Text>
          </View>
          <View style={s.grow}>
            <View style={s.lvRow} accessible accessibilityRole="header" accessibilityLabel={`Level ${game.level}`}>
              <Text style={s.lv}>LV</Text>
              <Text style={s.lvNum}>{game.level}</Text>
            </View>
            <Text style={s.hudTitle} numberOfLines={1}>{title}</Text>
          </View>
          <View style={s.hudSide}>
            <Text style={s.date}>{date}</Text>
            <Text style={s.gold} accessibilityLabel={`${game.gold} gold`}>{game.gold} G</Text>
          </View>
        </View>
        <Meter label="HP" value={game.hp} max={MAX_HP} color={C.hp} cells={MAX_HP / MISS_HP} />
        <Meter label="XP" value={game.into} max={game.next} color={C.led} lap={game.level} />
      </View>
    </View>
  );
}

// A segmented bar that slides to its new value; when `lap` (the level) goes up it fills up first and starts again.
function Meter({ label, value, max, color, lap = 0, cells = 20 }: { label: string; value: number; max: number; color: string; lap?: number; cells?: number }) {
  const ratio = max > 0 ? Math.min(1, Math.max(0, value / max)) : 0;
  const w = useRef(new Animated.Value(ratio)).current;
  const laps = useRef(lap);
  useEffect(() => {
    const to = (v: number, duration = calm ? 0 : 500) =>
      Animated.timing(w, { toValue: v, duration, easing: Easing.out(Easing.cubic), useNativeDriver: false });
    (lap > laps.current ? Animated.sequence([to(1), to(0, 0), to(ratio)]) : to(ratio)).start();
    laps.current = lap;
  }, [ratio, lap, w]);
  return (
    <View style={s.meter} accessible accessibilityLabel={`${label} ${value} of ${max}`}>
      <Text style={[s.meterLabel, { color }]}>{label}</Text>
      <View style={s.track}>
        <Animated.View style={[s.fill, { backgroundColor: color, width: w.interpolate({ inputRange: [0, 1], outputRange: ['0%', '100%'] }) }]} />
        <Cells n={cells} />
      </View>
      <Text style={s.meterNum}>{value}/{max}</Text>
    </View>
  );
}

const Cells = ({ n }: { n: number }) => (
  <View style={s.cells}>{Array.from({ length: n }, (_, i) => <View key={i} style={[s.cell, i === n - 1 && s.cellLast]} />)}</View>
);

function Win({ title, right, lit, children }: { title: string; right?: ReactNode; lit?: boolean; children: ReactNode }) {
  return (
    <View style={[s.win, lit && s.winLit]}>
      <Corners color={C.led} />
      <View style={s.winHead}>
        <View style={s.winPip} />
        <Text style={s.winTitle} accessibilityRole="header">{title}</Text>
        {typeof right === 'string' ? <Text style={s.winRight}>{right}</Text> : right}
      </View>
      {children}
    </View>
  );
}

function Corners({ color }: { color: string }) {
  const c = { borderColor: color };
  return (
    <>
      <View style={[s.corner, c, { top: -1, left: -1, borderTopWidth: 2, borderLeftWidth: 2 }]} />
      <View style={[s.corner, c, { top: -1, right: -1, borderTopWidth: 2, borderRightWidth: 2 }]} />
      <View style={[s.corner, c, { bottom: -1, left: -1, borderBottomWidth: 2, borderLeftWidth: 2 }]} />
      <View style={[s.corner, c, { bottom: -1, right: -1, borderBottomWidth: 2, borderRightWidth: 2 }]} />
    </>
  );
}

const Term = ({ label, value, tone }: { label: string; value: string; tone: string }) => (
  <View style={s.term}>
    <Text style={s.termLabel}>{label}</Text>
    <Text style={[s.termValue, { color: tone }]}>{value}</Text>
  </View>
);

const Total = ({ label, value }: { label: string; value: number }) => (
  <View style={s.total} accessible accessibilityLabel={`${label} ${value}`}>
    <Text style={s.totalNum}>{value}</Text>
    <Text style={s.totalLabel}>{label}</Text>
  </View>
);

const Tag = ({ stat }: { stat: Stat }) => (
  <View style={[s.tag, { borderColor: STAT_INK[stat] }]}>
    <Text style={[s.tagText, { color: STAT_INK[stat] }]}>{stat}</Text>
  </View>
);

// Time left before the daily quest resets; it also moves the app on to the new day at midnight.
function Countdown({ today, onNewDay }: { today: string; onNewDay: (day: string) => void }) {
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    const t = setInterval(() => {
      setNow(Date.now());
      if (todayKey() !== today) onNewDay(todayKey());
    }, 1000);
    return () => clearInterval(t);
  }, [today, onNewDay]);
  const [y, m, d] = today.split('-').map(Number);
  const left = Math.max(0, new Date(y, m - 1, d + 1).getTime() - now);
  const two = (n: number) => String(n).padStart(2, '0');
  const h = Math.floor(left / 3_600_000), min = Math.floor(left / 60_000) % 60, sec = Math.floor(left / 1000) % 60;
  return (
    <Text style={s.winRight} accessibilityLabel={`Resets in ${h} hours ${min} minutes`}>
      RESET {two(h)}:{two(min)}:{two(sec)}
    </Text>
  );
}

function Quest({ habit, today, rest, onTick }: { habit: Habit; today: string; rest: Set<string>; onTick: () => void }) {
  const isDone = habit.done.includes(today);
  const off = !isDue(habit, today);
  const worth = xpToday(habit, today, rest);
  const [pops, setPops] = useState(0);
  return (
    <View style={s.quest}>
      <Tag stat={habit.stat} />
      <View style={s.grow}>
        <Text style={[s.questName, off && s.questOff, isDone && s.questDone]} numberOfLines={1}>{habit.name}</Text>
        {off && <Text style={s.offTag}>DAY OFF</Text>}
      </View>
      <Text style={[s.worth, isDone && s.worthDone]}>+{worth} XP</Text>
      <View>
        <Pressable
          onPress={() => {
            if (!isDone) setPops(n => n + 1);
            onTick();
          }}
          style={({ pressed }) => [s.tick, isDone && s.tickOn, pressed && s.tickDown]}
          accessibilityRole="checkbox"
          aria-checked={isDone}
          accessibilityLabel={`${habit.name}${off ? ', day off' : ''}, done today`}
          hitSlop={6}
        >
          <Text style={[s.tickMark, isDone && s.tickMarkOn]}>✓</Text>
        </Pressable>
        {pops > 0 && <Float key={pops} text={`+${worth} XP`} color={C.led} style={s.floatTick} />}
      </View>
    </View>
  );
}

function AddForm({ onAdd }: { onAdd: (name: string, stat: Stat, days: number[]) => void }) {
  const [name, setName] = useState('');
  const [stat, setStat] = useState<Stat>('STR');
  const [days, setDays] = useState(EVERY_DAY);
  const add = () => {
    const n = name.trim();
    if (!n) return;
    onAdd(n, stat, days);
    setName('');
  };
  return (
    <View style={s.form}>
      <View style={s.row}>
        <TextInput
          style={s.input}
          value={name}
          onChangeText={setName}
          onSubmitEditing={add}
          placeholder="New habit, e.g. Dutch practice"
          placeholderTextColor={C.ink3}
          maxLength={40}
          returnKeyType="done"
          accessibilityLabel="New habit"
        />
        <Pressable style={({ pressed }) => [s.btn, pressed && s.btnDown, !name.trim() && s.dim]} onPress={add} accessibilityRole="button" accessibilityLabel="Add">
          <Text style={s.btnText}>ADD</Text>
        </Pressable>
      </View>
      <View style={s.chips} accessibilityRole="radiogroup">
        {STAT_KEYS.map(k => (
          <Pressable
            key={k}
            onPress={() => setStat(k)}
            style={[s.chip, { borderColor: k === stat ? STAT_INK[k] : C.line2 }, k === stat && { backgroundColor: STAT_INK[k] }]}
            accessibilityRole="radio"
            aria-checked={k === stat}
            accessibilityLabel={STATS[k]}
          >
            <Text style={[s.chipText, { color: k === stat ? C.ledInk : STAT_INK[k] }]}>{k}</Text>
          </Pressable>
        ))}
      </View>
      <Text style={s.small}>The stat it trains: STR gym, AGI sport, VIT sleep and food, INT study, WIS calm.</Text>
      <Days days={days} onChange={setDays} />
      <Text style={s.small}>It's due on the lit days. Tap a day to make it a day off.</Text>
    </View>
  );
}

// Seven chips, Monday first; lit means due. The last lit day can't be turned off.
function Days({ days, onChange }: { days: number[]; onChange: (days: number[]) => void }) {
  return (
    <View style={s.chips}>
      {DAY_NAMES.map((name, i) => {
        const on = days.includes(i);
        return (
          <Pressable
            key={name}
            onPress={() => onChange(on ? days.filter(d => d !== i) : [...days, i].sort((a, b) => a - b))}
            disabled={on && days.length === 1}
            style={[s.chip, on && s.chipOn]}
            accessibilityRole="checkbox"
            aria-checked={on}
            accessibilityLabel={`Due on ${name}`}
          >
            <Text style={[s.chipText, on && s.chipTextOn]}>{name[0]}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

function ImportForm({ onLoad }: { onLoad: (text: string) => void }) {
  const [text, setText] = useState('');
  const empty = !text.trim();
  return (
    <View style={s.form}>
      <TextInput
        style={s.paste}
        value={text}
        onChangeText={setText}
        placeholder="Paste the text from Export here"
        placeholderTextColor={C.ink3}
        multiline
        autoCorrect={false}
        autoCapitalize="none"
        accessibilityLabel="Save file text"
      />
      <Pressable
        style={({ pressed }) => [s.btn, s.btnWide, pressed && s.btnDown, empty && s.dim]}
        disabled={empty}
        onPress={() => onLoad(text)}
        accessibilityRole="button"
        accessibilityLabel="Load save file"
      >
        <Text style={s.btnText}>LOAD</Text>
      </Pressable>
    </View>
  );
}

function Boss({ boss, bosses }: { boss: Game['boss']; bosses: number }) {
  const shake = useRef(new Animated.Value(0)).current;
  const hits = useRef(boss.hits);
  const [pops, setPops] = useState(0);
  useEffect(() => {
    if (boss.hits > hits.current && !calm) {
      setPops(n => n + 1);
      shake.setValue(0);
      Animated.timing(shake, { toValue: 1, duration: 400, easing: Easing.linear, useNativeDriver: NATIVE }).start();
    }
    hits.current = boss.hits;
  }, [boss.hits, shake]);
  const x = shake.interpolate({ inputRange: [0, 0.2, 0.4, 0.6, 0.8, 1], outputRange: [0, -6, 6, -4, 3, 0] });
  return (
    <Win title="WEEKLY BOSS" right={boss.won ? 'DEFEATED' : boss.left === 1 ? 'LAST DAY' : `${boss.left} DAYS LEFT`} lit={boss.won}>
      <View style={s.row}>
        <View>
          <Animated.View style={{ transform: [{ translateX: x }] }}>
            <Sprite name={boss.name} size={72} dead={boss.won} />
          </Animated.View>
          {boss.won && <Text style={s.stamp}>DEFEATED</Text>}
          {pops > 0 && <Float key={pops} text="-1 HP" color={C.hp} style={s.floatBoss} />}
        </View>
        <View style={[s.grow, s.stack]}>
          <Text style={s.bossName}>{boss.name.toUpperCase()}</Text>
          <Meter label="HP" value={boss.hp - boss.hits} max={boss.hp} color={C.hp} cells={Math.min(boss.hp, 30)} />
          <Text style={[s.termValue, { color: C.led, textAlign: 'left' }]}>{boss.won ? 'WON' : 'REWARD'} +{boss.reward} XP  +{boss.gold} G</Text>
        </View>
      </View>
      <Text style={s.small}>
        {boss.won ? 'A new boss comes on Monday.' : 'Every tick this week hits it once.'} {bosses} defeated so far.
      </Text>
    </Win>
  );
}

function Sprite({ name, size, dead }: { name: string; size: number; dead: boolean }) {
  const art = SPRITES[name] ?? SPRITES['Stone Golem'];
  const px = size / art.rows.length;
  const ink: Record<string, string> = dead
    ? { '#': '#2c3139', '+': '#20242a', o: '#14171b', '*': '#2c3139' }
    : { '#': art.body, '+': art.shade, o: EYE, '*': BONE };
  return (
    <View style={{ width: size, height: size }} accessible accessibilityRole="image" accessibilityLabel={name}>
      {art.rows.map((row, y) => (
        <View key={y} style={s.pxRow}>
          {[...row].map((ch, x) => <View key={x} style={{ width: px, height: px, backgroundColor: ink[ch] ?? 'transparent' }} />)}
        </View>
      ))}
    </View>
  );
}

type WareProps = { art: string; name: string; note: string; price: number; gold: number; full: boolean; onBuy: () => void };
function Ware({ art, name, note, price, gold, full, onBuy }: WareProps) {
  const off = full || gold < price;
  return (
    <View style={s.ware}>
      <Sprite name={art} size={40} dead={false} />
      <View style={s.grow}>
        <Text style={s.wareName}>{name}</Text>
        <Text style={s.small}>{note}</Text>
      </View>
      <Pressable
        onPress={onBuy}
        disabled={off}
        style={({ pressed }) => [s.price, pressed && s.btnDown, off && s.dim]}
        accessibilityRole="button"
        accessibilityLabel={full ? `${name}, full` : `Buy ${name.toLowerCase()} for ${price} gold`}
      >
        <Text style={s.priceText}>{full ? 'FULL' : `${price} G`}</Text>
      </Pressable>
    </View>
  );
}

type RecordProps = {
  habit: Habit; today: string; rest: Set<string>; first: boolean; onTick: (day: string) => void; onStat: () => void; onEdit: () => void; children: ReactNode;
};
function Record({ habit, today, rest, first, onTick, onStat, onEdit, children }: RecordProps) {
  const done = new Set(habit.done);
  const streak = currentStreak(habit.done, today, habit.days, rest);
  return (
    <View style={[s.record, !first && s.recordSep]}>
      {children || (
        <View style={s.row}>
          <Pressable onPress={onStat} hitSlop={8} accessibilityRole="button" accessibilityLabel={`Trains ${STATS[habit.stat]}. Change`}>
            <Tag stat={habit.stat} />
          </Pressable>
          <Pressable onPress={onEdit} style={s.grow} accessibilityRole="button" accessibilityHint="Rename, move or delete">
            <Text style={s.name} numberOfLines={1}>{habit.name}</Text>
            <Text style={s.streak}>{streak ? `STREAK ${streak}` : 'NO STREAK'}  BEST {bestStreak(habit.done, habit.days, rest)}</Text>
          </Pressable>
        </View>
      )}
      <View style={s.grid}>
        {weeks(today, WEEKS).map(week => (
          <View key={week[0]} style={s.col}>
            {week.map(day => {
              if (day > today) return <View key={day} style={s.dot} />;
              const off = !isDue(habit, day), token = rest.has(day);
              return (
                <Pressable
                  key={day}
                  onPress={() => onTick(day)}
                  style={[s.dot, s.dotOff, done.has(day) ? s.dotOn : (off || token) && s.dotRest, day === today && s.ring]}
                  accessibilityRole="checkbox"
                  aria-checked={done.has(day)}
                  accessibilityLabel={`${habit.name}, ${day}${off ? ', day off' : token ? ', rest token' : ''}`}
                />
              );
            })}
          </View>
        ))}
      </View>
    </View>
  );
}

type EditProps = {
  habit: Habit; first: boolean; last: boolean; onDone: (name: string) => void; onDays: (days: number[]) => void; onMove: (by: number) => void; onRemove: () => void;
};
function Edit({ habit, first, last, onDone, onDays, onMove, onRemove }: EditProps) {
  const [draft, setDraft] = useState(habit.name);
  return (
    <View style={s.form}>
      <View style={s.row}>
        <TextInput
          style={s.input}
          value={draft}
          onChangeText={setDraft}
          onSubmitEditing={() => onDone(draft)}
          maxLength={40}
          returnKeyType="done"
          accessibilityLabel="Habit name"
        />
        <Pressable style={({ pressed }) => [s.btn, pressed && s.btnDown]} onPress={() => onDone(draft)} accessibilityRole="button" accessibilityLabel="Done">
          <Text style={s.btnText}>DONE</Text>
        </Pressable>
      </View>
      <Days days={habit.days ?? EVERY_DAY} onChange={onDays} />
      <Text style={s.small}>Lit days are due. On a day off there's no quest and no damage, and the streak waits. Past weeks count with the new days too.</Text>
      <View style={s.chips}>
        <Pressable style={[s.chip, first && s.dim]} disabled={first} onPress={() => onMove(-1)} accessibilityRole="button" accessibilityLabel="Move up">
          <Text style={s.chipText}>MOVE UP</Text>
        </Pressable>
        <Pressable style={[s.chip, last && s.dim]} disabled={last} onPress={() => onMove(1)} accessibilityRole="button" accessibilityLabel="Move down">
          <Text style={s.chipText}>MOVE DOWN</Text>
        </Pressable>
        <Pressable style={[s.chip, { borderColor: C.hp }]} onPress={onRemove} accessibilityRole="button" accessibilityLabel="Delete">
          <Text style={[s.chipText, { color: C.hp }]}>DELETE</Text>
        </Pressable>
      </View>
    </View>
  );
}

function Float({ text, color, style }: { text: string; color: string; style: ViewStyle }) {
  const a = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.timing(a, { toValue: 1, duration: calm ? 0 : 900, easing: Easing.out(Easing.quad), useNativeDriver: NATIVE }).start();
  }, [a]);
  const motion = {
    opacity: a.interpolate({ inputRange: [0, 0.6, 1], outputRange: [1, 1, 0] }),
    transform: [{ translateY: a.interpolate({ inputRange: [0, 1], outputRange: [0, -30] }) }],
  };
  return (
    <Animated.View style={[s.float, style, motion]}>
      <Text style={[s.floatText, { color }]} numberOfLines={1}>{text}</Text>
    </Animated.View>
  );
}

function Toast({ note, top }: { note: Note; top: number }) {
  const a = useRef(new Animated.Value(calm ? 1 : 0)).current;
  useEffect(() => {
    Animated.spring(a, { toValue: 1, friction: 7, tension: 90, useNativeDriver: NATIVE }).start();
    AccessibilityInfo.announceForAccessibility?.([note.kicker, note.big, note.small].filter(Boolean).join(', '));
  }, [a, note]);
  const tone = note.tone ?? C.led;
  const pop = { opacity: a, transform: [{ translateY: a.interpolate({ inputRange: [0, 1], outputRange: [-12, 0] }) }] };
  return (
    <View style={[s.toastWrap, { top }]}>
      <Animated.View style={[s.toast, { borderColor: tone }, pop]}>
        {note.kicker && <Text style={[s.toastKicker, { color: tone }]}>{note.kicker}</Text>}
        <Text style={s.toastBig}>{note.big}</Text>
        {note.small && <Text style={s.small}>{note.small}</Text>}
      </Animated.View>
    </View>
  );
}

function Splash({ note, onClose }: { note: Note; onClose: () => void }) {
  const a = useRef(new Animated.Value(calm ? 1 : 0)).current;
  useEffect(() => {
    Animated.spring(a, { toValue: 1, friction: 6, tension: 60, useNativeDriver: NATIVE }).start();
    AccessibilityInfo.announceForAccessibility?.([note.kicker, note.big, note.small].filter(Boolean).join(', '));
    const t = setTimeout(onClose, 3000);
    return () => clearTimeout(t);
  }, [a, note, onClose]);
  const tone = note.tone ?? C.led;
  const pop = { opacity: a, transform: [{ scale: a.interpolate({ inputRange: [0, 1], outputRange: [0.7, 1] }) }] };
  const line = [s.splashLine, { backgroundColor: tone, transform: [{ scaleX: a }] }];
  return (
    <Pressable style={s.splash} onPress={onClose} accessibilityRole="button" accessibilityLabel={`${note.kicker}, ${note.big}. Close`}>
      <Animated.View style={[s.splashBox, { borderColor: tone }, pop]}>
        <Corners color={tone} />
        <Text style={[s.splashKicker, { color: tone }]}>{note.kicker}</Text>
        <Animated.View style={line} />
        <Text style={[s.splashBig, { color: tone, textShadowColor: tone }]}>{note.big}</Text>
        <Animated.View style={line} />
        {note.small && <Text style={s.splashSmall}>{note.small}</Text>}
        <Text style={s.splashHint}>TAP TO CONTINUE</Text>
      </Animated.View>
    </Pressable>
  );
}

// What happened over a week, or while the app was closed for two days or more. It stays until tapped.
function Report({ r, hp, onClose }: { r: Recap; hp: number; onClose: () => void }) {
  const a = useRef(new Animated.Value(calm ? 1 : 0)).current;
  const [y, m, d] = r.from.split('-').map(Number);
  const day = (n: number, o: Intl.DateTimeFormatOptions) => new Date(y, m - 1, d + n).toLocaleDateString('en-GB', o).toUpperCase();
  const kicker = r.away ? 'WHILE YOU WERE AWAY' : 'WEEK REPORT';
  const title = r.away ? `SINCE ${day(0, { weekday: 'short', day: 'numeric', month: 'short' })}` : `${day(0, { day: 'numeric', month: 'short' })} - ${day(6, { day: 'numeric', month: 'short' })}`;
  const sign = (n: number) => (n < 0 ? `${n}` : `+${n}`);
  type Row = [label: string, value: string, tone: string];
  const rows = ([
    ['QUESTS CLEARED', `${r.quests}/${r.due}`, r.quests ? C.led : C.ink2],
    r.xp !== 0 && ['XP', sign(r.xp), r.xp > 0 ? C.led : C.hp],
    r.gold > 0 && ['GOLD', `+${r.gold} G`, GOLD],
    r.damage > 0 && ['DAMAGE', `-${r.damage} HP`, C.hp],
    r.knockouts > 0 && ['KNOCKOUTS', `${r.knockouts}  -${r.knockouts * KO_XP} XP`, C.hp],
    r.tokens > 0 && ['REST TOKENS USED', `${r.tokens}`, C.ink2],
    r.boss && ['BOSS', `${r.boss.name.toUpperCase()} ${r.boss.won ? 'DEFEATED' : 'ESCAPED'}`, r.boss.won ? C.led : C.hp],
    ['HP NOW', `${hp}/${MAX_HP}`, C.hp],
  ] as (Row | false | null)[]).filter((row): row is Row => !!row);
  useEffect(() => {
    Animated.spring(a, { toValue: 1, friction: 7, tension: 70, useNativeDriver: NATIVE }).start();
    AccessibilityInfo.announceForAccessibility?.(`${kicker}, ${title}`);
  }, [a, kicker, title]);
  const pop = { opacity: a, transform: [{ scale: a.interpolate({ inputRange: [0, 1], outputRange: [0.85, 1] }) }] };
  return (
    <Pressable style={s.splash} onPress={onClose} accessibilityRole="button" accessibilityLabel={`${kicker}. Close`}>
      <Animated.View style={[s.splashBox, s.reportBox, { borderColor: C.led }, pop]}>
        <Corners color={C.led} />
        <Text style={[s.splashKicker, { color: C.led, textAlign: 'center' }]}>{kicker}</Text>
        <Text style={s.reportTitle}>{title}</Text>
        <View style={[s.terms, s.reportTerms]}>
          {rows.map(([label, value, tone]) => <Term key={label} label={label} value={value} tone={tone} />)}
        </View>
        <Text style={[s.splashHint, { textAlign: 'center' }]}>TAP TO CONTINUE</Text>
      </Animated.View>
    </Pressable>
  );
}

// The LED colour from the shop: the colours change and the styles are made again, so the next render uses them.
function paint(led: Led) {
  [C.led, C.ledDeep, C.ledInk] = LED_INK[led];
  C.edge = glow(0.24);
  s = makeStyles();
}

const fillAll = { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0 } as const;
const makeStyles = () => StyleSheet.create({
  screen: { flex: 1, backgroundColor: C.bg },
  content: { paddingHorizontal: 14, paddingTop: 16, gap: 16, width: '100%', maxWidth: 520, alignSelf: 'center' },
  grow: { flex: 1 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  stack: { gap: 8 },
  dim: { opacity: 0.45 },
  locked: { opacity: 0.5 },
  meta: { color: C.ink2, fontSize: 14, lineHeight: 20 },
  small: { color: C.ink3, fontSize: 12, lineHeight: 17 },
  hint: { color: C.ink3, fontSize: 13, lineHeight: 18, textAlign: 'center' },

  hud: { backgroundColor: C.hud, borderBottomWidth: 1, borderColor: C.edge, paddingHorizontal: 14, paddingBottom: 12, boxShadow: '0 6px 20px rgba(0,0,0,0.55)', zIndex: 2 },
  hudIn: { width: '100%', maxWidth: 520, alignSelf: 'center', gap: 8 },
  emblem: { width: 50, height: 50, alignItems: 'center', justifyContent: 'center' },
  diamond: { position: 'absolute', width: 34, height: 34, borderWidth: 2, transform: [{ rotate: '45deg' }] },
  emblemLetter: { fontFamily: PXB, fontSize: 18 },
  lvRow: { flexDirection: 'row', alignItems: 'flex-end', gap: 6 },
  lv: { fontFamily: PXB, color: C.ink3, fontSize: 12, marginBottom: 7 },
  lvNum: { fontFamily: DOT, color: C.led, fontSize: 46, lineHeight: 48, textShadowColor: glow(0.55), textShadowRadius: 10, textShadowOffset: { width: 0, height: 0 } },
  hudTitle: { color: C.ink2, fontSize: 13 },
  hudSide: { alignSelf: 'flex-start', alignItems: 'flex-end', gap: 8, marginTop: 4 },
  date: { fontFamily: PX, color: C.ink3, fontSize: 11 },
  gold: { fontFamily: PXB, color: GOLD, fontSize: 13 },

  meter: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  meterLabel: { fontFamily: PXB, fontSize: 11, width: 26 },
  track: { flex: 1, height: 10, backgroundColor: C.off, overflow: 'hidden' },
  fill: { height: '100%' },
  cells: { ...fillAll, flexDirection: 'row', pointerEvents: 'none' },
  cell: { flex: 1, borderRightWidth: 2, borderColor: C.bg },
  cellLast: { borderRightWidth: 0 },
  meterNum: { fontFamily: PX, color: C.ink2, fontSize: 11, minWidth: 64, textAlign: 'right' },

  win: { backgroundColor: C.panel, borderWidth: 1, borderColor: C.edge, padding: 14, gap: 12 },
  winLit: { borderColor: C.led, boxShadow: `0 0 22px ${glow(0.25)}` },
  winHead: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingBottom: 10, borderBottomWidth: 1, borderColor: C.line },
  winPip: { width: 6, height: 6, backgroundColor: C.led },
  winTitle: { flex: 1, fontFamily: PXB, color: C.led, fontSize: 13, letterSpacing: 1 },
  winRight: { fontFamily: PX, color: C.ink2, fontSize: 11 },
  goldRight: { fontFamily: PXB, color: GOLD, fontSize: 12 },
  corner: { position: 'absolute', width: 12, height: 12, pointerEvents: 'none' },

  quest: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 48 },
  questName: { color: C.ink, fontSize: 16, fontWeight: '600' },
  questOff: { color: C.ink2 },
  questDone: { color: C.ink3, textDecorationLine: 'line-through' },
  offTag: { fontFamily: PX, color: C.ink3, fontSize: 9, marginTop: 3 },
  worth: { fontFamily: PX, color: C.led, fontSize: 11 },
  worthDone: { color: C.ink3 },
  tick: { width: 44, height: 44, borderWidth: 2, borderBottomWidth: 5, borderColor: C.line2, backgroundColor: C.bg, alignItems: 'center', justifyContent: 'center' },
  tickOn: { backgroundColor: C.led, borderColor: C.ledDeep },
  tickDown: { borderBottomWidth: 2, transform: [{ translateY: 3 }] },
  tickMark: { color: C.line2, fontSize: 20, fontWeight: '900' },
  tickMarkOn: { color: C.ledInk },
  tag: { borderWidth: 1, paddingHorizontal: 5, paddingVertical: 3 },
  tagText: { fontFamily: PX, fontSize: 10 },
  terms: { gap: 6, paddingTop: 10, borderTopWidth: 1, borderColor: C.line },
  term: { flexDirection: 'row', justifyContent: 'space-between', gap: 12 },
  termLabel: { fontFamily: PX, color: C.ink3, fontSize: 11 },
  termValue: { fontFamily: PX, fontSize: 11, flexShrink: 1, textAlign: 'right' },
  addToggle: { height: 44, borderWidth: 1, borderStyle: 'dashed', borderColor: C.line2, alignItems: 'center', justifyContent: 'center' },
  addToggleText: { fontFamily: PXB, color: C.ink2, fontSize: 12 },

  form: { gap: 10 },
  input: { flex: 1, height: 48, borderWidth: 1, borderColor: C.line2, backgroundColor: C.bg, color: C.ink, paddingHorizontal: 12, fontSize: 16 },
  btn: { height: 48, paddingHorizontal: 16, backgroundColor: C.led, borderBottomWidth: 4, borderColor: C.ledDeep, justifyContent: 'center' },
  btnDown: { borderBottomWidth: 1, transform: [{ translateY: 3 }] },
  btnText: { fontFamily: PXB, color: C.ledInk, fontSize: 13 },
  chips: { flexDirection: 'row', gap: 6 },
  chip: { flex: 1, height: 40, borderWidth: 1, borderColor: C.line2, alignItems: 'center', justifyContent: 'center' },
  chipText: { fontFamily: PX, color: C.ink2, fontSize: 11 },
  chipOn: { backgroundColor: C.led, borderColor: C.led },
  chipTextOn: { color: C.ledInk },
  label: { fontFamily: PXB, color: C.ink2, fontSize: 11 },
  paste: {
    height: 96, borderWidth: 1, borderColor: C.line2, backgroundColor: C.bg, color: C.ink, paddingHorizontal: 12, paddingTop: 10, fontSize: 13,
    textAlignVertical: 'top',
  },
  btnWide: { alignItems: 'center' },

  bossName: { fontFamily: PXB, color: C.ink, fontSize: 15 },
  ware: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  wareName: { fontFamily: PXB, color: C.ink, fontSize: 13, marginBottom: 3 },
  price: { minWidth: 64, height: 40, paddingHorizontal: 10, backgroundColor: C.led, borderBottomWidth: 4, borderColor: C.ledDeep, alignItems: 'center', justifyContent: 'center' },
  priceText: { fontFamily: PXB, color: C.ledInk, fontSize: 12 },
  ledChip: { height: 52, gap: 6 },
  swatch: { width: 12, height: 12 },
  pxRow: { flexDirection: 'row' },
  stamp: {
    position: 'absolute', top: 27, left: -2, right: -2, paddingVertical: 2, textAlign: 'center', fontFamily: PXB, fontSize: 10, color: C.hp,
    borderWidth: 2, borderColor: C.hp, backgroundColor: 'rgba(7,8,10,0.85)', transform: [{ rotate: '-12deg' }],
  },

  statKey: { fontFamily: PXB, fontSize: 11, width: 30 },
  statTrack: { flex: 1, height: 8, backgroundColor: C.off, overflow: 'hidden' },
  statNum: { fontFamily: PX, color: C.ink, fontSize: 11, width: 36, textAlign: 'right' },
  totals: { flexDirection: 'row', gap: 8 },
  total: { flex: 1, borderWidth: 1, borderColor: C.line, paddingVertical: 8, alignItems: 'center', gap: 2 },
  totalNum: { fontFamily: DOT, color: C.ink, fontSize: 26, lineHeight: 30 },
  totalLabel: { fontFamily: PX, color: C.ink3, fontSize: 9 },

  record: { gap: 12 },
  recordSep: { borderTopWidth: 1, borderColor: C.line, paddingTop: 14 },
  name: { color: C.ink, fontSize: 17, fontWeight: '600' },
  streak: { fontFamily: PX, color: C.ink3, fontSize: 10, marginTop: 3 },
  grid: { flexDirection: 'row', gap: 4 },
  col: { flex: 1, gap: 4 },
  dot: { aspectRatio: 1, borderRadius: 999 },
  dotOff: { backgroundColor: C.off },
  dotOn: { backgroundColor: C.led },
  dotRest: { backgroundColor: 'transparent', borderWidth: 1, borderColor: C.line2 },
  ring: { borderWidth: 1.5, borderColor: C.led },

  medal: { width: 10, height: 10, marginHorizontal: 3, borderWidth: 1, borderColor: C.line2, transform: [{ rotate: '45deg' }] },
  medalOn: { backgroundColor: C.led, borderColor: C.led, boxShadow: `0 0 8px ${glow(0.8)}` },
  titleName: { color: C.ink, fontSize: 15, fontWeight: '600' },
  lockTag: { fontFamily: PX, color: C.ink3, fontSize: 10 },

  float: { position: 'absolute', pointerEvents: 'none' },
  floatTick: { top: -22, right: 0, width: 96, alignItems: 'flex-end' },
  floatBoss: { top: -14, left: -12, right: -12, alignItems: 'center' },
  floatText: { fontFamily: PXB, fontSize: 13, textShadowColor: '#000', textShadowRadius: 4, textShadowOffset: { width: 0, height: 1 } },

  toastWrap: { position: 'absolute', left: 0, right: 0, alignItems: 'center', pointerEvents: 'none', zIndex: 5 },
  toast: { backgroundColor: C.hud, borderWidth: 1, paddingHorizontal: 18, paddingVertical: 10, alignItems: 'center', gap: 3, boxShadow: '0 8px 24px rgba(0,0,0,0.6)' },
  toastKicker: { fontFamily: PXB, fontSize: 11, letterSpacing: 1 },
  toastBig: { fontFamily: PXB, color: C.ink, fontSize: 16 },

  splash: { ...fillAll, backgroundColor: 'rgba(3,4,6,0.8)', alignItems: 'center', justifyContent: 'center', padding: 24, zIndex: 10 },
  splashBox: { width: '100%', maxWidth: 380, backgroundColor: C.panel, borderWidth: 1, paddingVertical: 28, paddingHorizontal: 20, alignItems: 'center', gap: 14 },
  splashKicker: { fontFamily: PXB, fontSize: 16, letterSpacing: 3 },
  splashLine: { height: 2, width: '70%' },
  splashBig: { fontFamily: DOT, fontSize: 42, lineHeight: 48, textAlign: 'center', textShadowRadius: 14, textShadowOffset: { width: 0, height: 0 } },
  splashSmall: { color: C.ink2, fontSize: 14, lineHeight: 20, textAlign: 'center' },
  splashHint: { fontFamily: PX, color: C.ink3, fontSize: 10, marginTop: 4 },
  reportBox: { gap: 12, alignItems: 'stretch' },
  reportTitle: { fontFamily: PXB, color: C.ink, fontSize: 16, textAlign: 'center' },
  reportTerms: { gap: 9, paddingVertical: 12, borderBottomWidth: 1 },
});
let s = makeStyles();

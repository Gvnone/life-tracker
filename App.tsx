import { Doto_900Black } from '@expo-google-fonts/doto';
import { HubotSans_700Bold, HubotSans_800ExtraBold } from '@expo-google-fonts/hubot-sans';
import { MonaSans_400Regular, MonaSans_500Medium, MonaSans_600SemiBold, MonaSans_700Bold } from '@expo-google-fonts/mona-sans';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { type AudioPlayer, createAudioPlayer, setAudioModeAsync } from 'expo-audio';
import { BlurView } from 'expo-blur';
import { useFonts } from 'expo-font';
import * as Haptics from 'expo-haptics';
import { StatusBar } from 'expo-status-bar';
import { type ReactNode, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Alert, Animated, AppState, Easing, LogBox, Platform, Share, StyleSheet, Text, View } from 'react-native';
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  type Buy, Game, Habit, isDay, type Item, KO_XP, LEDS, MAX_HP, MAX_TOKENS, parseBought, parseSave, play, POTION_HP, PRICES, recap, type Recap, reminders,
  type Stat, todayKey, toggle,
} from './habits';
import { Habits, HabitSheet } from './screens/Habits';
import { Hero } from './screens/Hero';
import { HOURS, Settings } from './screens/Settings';
import { Shop } from './screens/Shop';
import { Today } from './screens/Today';
import { alpha, C, F, glow, type Led, motion, NATIVE, onPaint, paint, RANK_INK } from './theme';
import { Coin, Icon, type IconName, type Note, Press, Report, Ring, Room, Splash, Toast } from './ui';

const KEY = 'habits.v1';
const SHOP = 'shop.v1'; // what was bought, as { bought }
const LED = 'led.v1'; // the LED colour in use
const SEEN = 'seen.v1'; // the last day the app was open, for the reports
const SOUND = 'sound.v1'; // 'off' when muted
const REMIND = 'reminder.v1'; // the reminder hour, '' when off
const CHANNEL = 'reminders'; // Android files notifications under a channel
const TAB_H = 64;
type Tab = 'today' | 'habits' | 'hero' | 'shop' | 'settings';
const TABS: { key: Tab; label: string; icon: IconName }[] = [
  { key: 'today', label: 'Today', icon: 'today' },
  { key: 'habits', label: 'Habits', icon: 'grid' },
  { key: 'hero', label: 'Hero', icon: 'person' },
  { key: 'shop', label: 'Shop', icon: 'storefront' },
  { key: 'settings', label: 'Settings', icon: 'settings' },
];
const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`;
const cap = (w: string) => w[0].toUpperCase() + w.slice(1);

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
  const [fonts, fontError] = useFonts({
    [F.title]: HubotSans_800ExtraBold, [F.head]: HubotSans_700Bold, [F.body]: MonaSans_400Regular, [F.medium]: MonaSans_500Medium,
    [F.semi]: MonaSans_600SemiBold, [F.bold]: MonaSans_700Bold, [F.dot]: Doto_900Black, ...Icon.font,
  });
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
  const [tab, setTab] = useState<Tab>('today');
  const [sheet, setSheet] = useState<{ id?: string } | null>(null); // {} adds a habit, { id } edits one
  const [toast, setToast] = useState<Note | null>(null);
  const [splash, setSplash] = useState<Note | null>(null);
  const [headerHeight, setHeaderHeight] = useState(0);
  const [hour, setHour] = useState<number | null>(null);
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

  // While the app is open, midnight moves it on to the new day.
  useEffect(() => {
    const t = setInterval(() => {
      const day = todayKey();
      if (day !== today) setToday(day);
    }, 1000);
    return () => clearInterval(t);
  }, [today]);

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
        setSplash({ id, kicker: 'Knocked out', big: `-${KO_XP} XP`, small: 'Your HP ran out. It is full again.', tone: C.hp });
        sound('ko');
        if (NATIVE) Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      } else if (game.hp < was.hp) {
        setToast({ id, kicker: 'Damage taken', big: `-${was.hp - game.hp} HP`, small: 'for the habits left undone', tone: C.hp });
        sound('hurt');
        if (NATIVE) Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
      } else if (game.used > was.used) {
        setToast({ id, kicker: 'Rest token used', big: 'No damage', small: 'Your streaks go on.', tone: C.ink2 });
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
      game.rank !== was.rank ? { id, kicker: 'Rank up', big: `Rank ${game.rank}`, small: also(`Level ${game.level}`, unlocked, beat), tone: RANK_INK[game.rank] }
      : game.level > was.level ? { id, kicker: 'Level up', big: `Level ${game.level}`, small: also(unlocked, beat) }
      : beat ? { id, kicker: 'Boss defeated', big: game.boss.name, small: also() }
      : null;
    const small: Note | null = big ? null
      : title ? { id, kicker: 'New title', big: title, small: also() }
      : game.questToday && !was.questToday ? { id, kicker: 'Daily quest cleared', big: [gained, coins, healed].filter(Boolean).join('  ') }
      : how === 'grid' ? { id, big: [gained, coins].filter(Boolean).join('  ') }
      : null; // a tick on Today shows its XP floating up from the row instead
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

  const openTab = (next: Tab) => {
    if (next !== tab && NATIVE) Haptics.selectionAsync();
    setTab(next);
  };
  const tick = (id: string, day: string, how: 'quest' | 'grid') => {
    ticked.current = how;
    setHabits(hs => hs.map(h => (h.id === id ? toggle(h, day) : h)));
  };
  const add = (name: string, stat: Stat, days: number[]) =>
    setHabits(hs => [...hs, { id: Date.now().toString(36), name, stat, created: today, done: [], days }]);
  const edit = (id: string, name: string, stat: Stat, days: number[]) =>
    setHabits(hs => hs.map(h => (h.id === id ? { ...h, name, stat, days } : h)));
  const move = (id: string, by: number) =>
    setHabits(hs => {
      const i = hs.findIndex(h => h.id === id), j = i + by;
      if (i < 0 || j < 0 || j >= hs.length) return hs;
      const next = [...hs];
      [next[i], next[j]] = [next[j], next[i]];
      return next;
    });
  const remove = (h: Habit, then: () => void) => {
    const go = () => {
      then();
      setHabits(hs => hs.filter(x => x.id !== h.id));
    };
    if (Platform.OS === 'web') return window.confirm(`Delete "${h.name}" with its history and XP?`) && go(); // Alert does nothing on web
    Alert.alert(`Delete "${h.name}"?`, 'Its history and XP go too.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Delete', style: 'destructive', onPress: go },
    ]);
  };
  const chooseReminder = async (h: number | null) => {
    if (h !== null && NATIVE && !(await mayNotify())) {
      return setToast({ id: Date.now(), kicker: 'Notifications are off', big: 'No reminder', small: 'Allow notifications for this app in Settings.', tone: C.hp });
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
    if (item === 'potion') setToast({ id, kicker: 'Potion', big: `+${Math.min(MAX_HP, game.hp + POTION_HP) - game.hp} HP`, tone: C.hp });
    if (item === 'token') setToast({ id, kicker: 'Rest token', big: `${game.tokens + 1} of ${MAX_TOKENS} held` });
  };
  // A new LED colour repaints the whole app (see `paint`).
  const pickLed = (l: Led) => {
    paint(l);
    setLed(l);
    AsyncStorage.setItem(LED, l);
  };
  const chooseLed = (l: Led) => {
    if (l === 'amber' || bought.some(b => b.item === l)) return pickLed(l);
    const go = () => {
      buy(l);
      pickLed(l);
      setToast({ id: Date.now(), kicker: 'New LED colour', big: cap(l) });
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
      () => setToast({ id: Date.now(), kicker: 'Save file copied', big: plural(habits.length, 'habit') }),
      () => setToast({ id: Date.now(), kicker: 'Copy failed', big: 'Try again', tone: C.hp }),
    );
  };
  const importSave = (text: string, then: () => void) => {
    const next = parseSave(text, today), buys = parseBought(text);
    if (!next || !buys) {
      return setToast({ id: Date.now(), kicker: 'Not a save file', big: 'Nothing changed', small: 'Paste the whole text from Export.', tone: C.hp });
    }
    const go = () => {
      setHabits(next);
      setBought(buys);
      if (led !== 'amber' && !buys.some(b => b.item === led)) pickLed('amber');
      then();
      setToast({ id: Date.now(), kicker: 'Save file loaded', big: plural(next.length, 'habit') });
    };
    const ask = `Replace your ${plural(habits.length, 'habit')} with the ${next.length} in this save file? What you bought is replaced too.`;
    if (Platform.OS === 'web') return window.confirm(ask) && go();
    Alert.alert('Load this save file?', ask, [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Replace', style: 'destructive', onPress: go },
    ]);
  };

  if (!loaded) return <View style={s.screen} />;
  const top = headerHeight || insets.top + 72; // until the header has measured itself
  const tabBottom = Math.max(12, insets.bottom - 8);
  const at = sheet?.id ? habits.findIndex(h => h.id === sheet.id) : -1;
  const openNew = () => setSheet({});
  const openEdit = (id: string) => setSheet({ id });

  return (
    <View style={s.screen}>
      <Room.Provider value={{ top, bottom: tabBottom + TAB_H }}>
        <FadeIn key={tab}>
          {tab === 'today' && (
            <Today game={game} habits={habits} today={today} onTick={id => tick(id, today, 'quest')} onAdd={openNew} onEdit={openEdit} />
          )}
          {tab === 'habits' && (
            <Habits habits={habits} today={today} rest={game.rested} onTick={(id, day) => tick(id, day, 'grid')} onAdd={openNew} onEdit={openEdit} />
          )}
          {tab === 'hero' && <Hero game={game} />}
          {tab === 'shop' && <Shop game={game} bought={bought} led={led} onBuy={buy} onLed={chooseLed} />}
          {tab === 'settings' && (
            <Settings hour={hour} soundOn={soundOn} onHour={chooseReminder} onSound={chooseSound} onExport={exportSave} onImport={importSave} />
          )}
        </FadeIn>
      </Room.Provider>
      <Header game={game} top={insets.top} onHeight={setHeaderHeight} onHero={() => openTab('hero')} />
      <TabBar tab={tab} onTab={openTab} bottom={tabBottom} left={habits.length > 0 && !game.questToday && !game.restToday} />
      {sheet && (
        <HabitSheet
          key={sheet.id ?? 'new'}
          habit={habits[at]}
          first={at === 0}
          last={at === habits.length - 1}
          onSave={(name, stat, days) => (sheet.id ? edit(sheet.id, name, stat, days) : add(name, stat, days))}
          onMove={by => sheet.id && move(sheet.id, by)}
          onRemove={then => at >= 0 && remove(habits[at], then)}
          onClose={() => setSheet(null)}
        />
      )}
      {toast && <Toast key={toast.id} note={toast} top={top + 8} />}
      {splash && <Splash key={splash.id} note={splash} onClose={closeSplash} />}
      {report && <Report r={report} hp={game.hp} onClose={() => setReport(null)} />}
    </View>
  );
}

// A new tab slides in softly.
function FadeIn({ children }: { children: ReactNode }) {
  const a = useRef(new Animated.Value(motion.calm ? 1 : 0)).current;
  useEffect(() => {
    Animated.timing(a, { toValue: 1, duration: 240, easing: Easing.out(Easing.cubic), useNativeDriver: NATIVE }).start();
  }, [a]);
  return (
    <Animated.View style={[s.grow, { opacity: a, transform: [{ translateY: a.interpolate({ inputRange: [0, 1], outputRange: [10, 0] }) }] }]}>
      {children}
    </Animated.View>
  );
}

// Always on top: your level (its ring fills with XP), rank, class and title, HP and gold.
function Header({ game, top, onHeight, onHero }: { game: Game; top: number; onHeight: (h: number) => void; onHero: () => void }) {
  const tone = RANK_INK[game.rank];
  const sub = [game.class, game.titles[game.titles.length - 1]].filter(Boolean).join(' · ') || 'No title yet';
  return (
    <View style={[s.header, { paddingTop: top + 8 }]} onLayout={e => onHeight(e.nativeEvent.layout.height)}>
      <BlurView intensity={50} tint="dark" style={StyleSheet.absoluteFill} />
      <View style={s.headerIn}>
        <Press
          onPress={onHero}
          style={s.who}
          scale={0.98}
          accessibilityRole="button"
          accessibilityLabel={`Level ${game.level}, rank ${game.rank}, ${game.into} of ${game.next} XP. Open Hero`}
        >
          <View>
            <Ring size={48} value={game.into} max={game.next} lap={game.level} dots={20}>
              <Text style={s.ringLevel}>{game.level}</Text>
            </Ring>
            <View style={[s.rankBadge, { borderColor: tone }]}>
              <Text style={[s.rankLetter, { color: tone }]}>{game.rank}</Text>
            </View>
          </View>
          <View style={s.grow}>
            <Text style={s.level}>Level {game.level}</Text>
            <Text style={s.sub} numberOfLines={1}>{sub}</Text>
          </View>
        </Press>
        <View style={[s.pill, game.hp <= 30 && s.pillLow]} accessible accessibilityLabel={`${game.hp} of ${MAX_HP} HP`}>
          <Icon name="heart" size={14} color={C.hp} />
          <Text style={s.pillText}>{game.hp}</Text>
        </View>
        <View style={s.pill} accessible accessibilityLabel={`${game.gold} gold`}>
          <Coin size={13} />
          <Text style={s.pillText}>{game.gold}</Text>
        </View>
      </View>
    </View>
  );
}

// The floating tab bar; a lit dot on Today while habits are left.
function TabBar({ tab, onTab, bottom, left }: { tab: Tab; onTab: (t: Tab) => void; bottom: number; left: boolean }) {
  const [width, setWidth] = useState(0);
  const i = TABS.findIndex(t => t.key === tab);
  const x = useRef(new Animated.Value(i)).current;
  useEffect(() => {
    Animated.spring(x, { toValue: i, damping: 18, stiffness: 220, useNativeDriver: NATIVE }).start();
  }, [i, x]);
  const cell = (width - 12) / TABS.length;
  return (
    <View style={[s.tabWrap, { bottom }]} pointerEvents="box-none">
      <View style={s.tabs} onLayout={e => setWidth(e.nativeEvent.layout.width)} accessibilityRole="tablist">
        <BlurView intensity={60} tint="dark" style={[StyleSheet.absoluteFill, s.tabGlass]} />
        {width > 0 && <Animated.View style={[s.tabLight, { width: cell, transform: [{ translateX: Animated.multiply(x, cell) }] }]} />}
        {TABS.map(t => {
          const on = t.key === tab;
          return (
            <Press key={t.key} onPress={() => onTab(t.key)} style={s.tab} scale={0.9} accessibilityRole="tab" aria-selected={on} accessibilityLabel={t.label}>
              <View>
                <Icon name={(on ? t.icon : `${t.icon}-outline`) as IconName} size={22} color={on ? C.led : C.ink3} />
                {t.key === 'today' && left && <View style={s.badge} />}
              </View>
              <Text style={[s.tabText, on && { color: C.led }]}>{t.label}</Text>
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

  header: { position: 'absolute', top: 0, left: 0, right: 0, paddingHorizontal: 16, paddingBottom: 10, borderBottomWidth: 1, borderColor: C.line, backgroundColor: 'rgba(7,8,10,0.7)', zIndex: 5 },
  headerIn: { flexDirection: 'row', alignItems: 'center', gap: 8, width: '100%', maxWidth: 560, alignSelf: 'center' },
  who: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 12 },
  ringLevel: { fontFamily: F.dot, fontSize: 19, lineHeight: 23, color: C.led, textShadowColor: glow(0.6), textShadowRadius: 8, textShadowOffset: { width: 0, height: 0 } },
  rankBadge: { position: 'absolute', right: -4, bottom: -4, width: 20, height: 20, borderRadius: 10, borderWidth: 1.5, backgroundColor: C.bg, alignItems: 'center', justifyContent: 'center' },
  rankLetter: { fontFamily: F.bold, fontSize: 10, lineHeight: 13 },
  level: { fontFamily: F.head, fontSize: 17, color: C.ink },
  sub: { fontFamily: F.body, fontSize: 13, color: C.ink2, marginTop: 1 },
  pill: { flexDirection: 'row', alignItems: 'center', gap: 6, height: 34, paddingHorizontal: 11, borderRadius: 99, backgroundColor: C.raised, borderWidth: 1, borderColor: C.line },
  pillLow: { borderColor: alpha(C.hp, 0.6), backgroundColor: alpha(C.hp, 0.1) },
  pillText: { fontFamily: F.bold, fontSize: 15, color: C.ink, fontVariant: ['tabular-nums'] },

  tabWrap: { position: 'absolute', left: 0, right: 0, paddingHorizontal: 16, alignItems: 'center', zIndex: 6 },
  tabs: {
    width: '100%', maxWidth: 480, height: TAB_H, flexDirection: 'row', padding: 6, borderRadius: 26, borderWidth: 1, borderColor: C.line2,
    backgroundColor: 'rgba(14,17,21,0.72)', boxShadow: '0 14px 40px rgba(0,0,0,0.6)',
  },
  tabGlass: { borderRadius: 26, overflow: 'hidden' },
  tabLight: { position: 'absolute', top: 6, bottom: 6, left: 6, borderRadius: 20, backgroundColor: glow(0.12), borderWidth: 1, borderColor: glow(0.22) },
  tab: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 3 },
  tabText: { fontFamily: F.semi, fontSize: 11, color: C.ink3 },
  badge: { position: 'absolute', top: -2, right: -5, width: 9, height: 9, borderRadius: 5, backgroundColor: C.led, borderWidth: 1.5, borderColor: '#0e1115', boxShadow: `0 0 6px ${glow(1)}` },
});
let s = makeStyles();
onPaint(() => (s = makeStyles()));

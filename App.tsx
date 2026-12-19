import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Haptics from 'expo-haptics';
import { StatusBar } from 'expo-status-bar';
import { type ReactNode, useEffect, useMemo, useRef, useState } from 'react';
import { AccessibilityInfo, Alert, Animated, AppState, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  bestStreak, CLASS_LEVEL, currentStreak, Game, Habit, play, QUEST_XP, Stat, STATS, TITLES, todayKey, toggle, weeks, xpToday,
} from './habits';

const KEY = 'habits.v1';
const WEEKS = 12;
const STAT_KEYS = Object.keys(STATS) as Stat[];
const NATIVE = Platform.OS !== 'web'; // the web has no native animation driver
// The duulga.dev colours: dark panel, amber LED.
const C = { bg: '#0b0c0e', panel: '#0f1114', line: '#22262c', line2: '#30353d', ink: '#eceef1', ink2: '#a3a9b2', ink3: '#868d97', led: '#ffb547', ledInk: '#1d1404', off: '#1c2026' };

type Note = { id: number; kicker?: string; big: string; small?: string };

export default function App() {
  return (
    <SafeAreaProvider>
      <StatusBar style="light" />
      <Tracker />
    </SafeAreaProvider>
  );
}

function Tracker() {
  const insets = useSafeAreaInsets();
  const [habits, setHabits] = useState<Habit[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [today, setToday] = useState(todayKey);
  const [name, setName] = useState('');
  const [stat, setStat] = useState<Stat>('STR');
  const [note, setNote] = useState<Note | null>(null);
  const [editing, setEditing] = useState<string | null>(null);
  const game = useMemo(() => play(habits, today), [habits, today]);
  const seen = useRef<Game | null>(null);
  const ticked = useRef(false);

  useEffect(() => {
    AsyncStorage.getItem(KEY).then(raw => {
      try {
        const saved: Partial<Habit>[] = raw ? JSON.parse(raw) : [];
        // Habits saved before the game existed have no stat or start day yet.
        setHabits(saved.map(h => ({ stat: 'STR', created: h.done?.[0] ?? todayKey(), ...h }) as Habit));
      } catch {
        AsyncStorage.setItem(`${KEY}.unreadable`, raw!); // keep it instead of overwriting it
      }
      setLoaded(true);
    });
    // The app usually comes back from the background on a new day.
    const sub = AppState.addEventListener('change', state => state === 'active' && setToday(todayKey()));
    return () => sub.remove();
  }, []);

  useEffect(() => {
    if (loaded) AsyncStorage.setItem(KEY, JSON.stringify(habits));
  }, [habits, loaded]);

  // After a tick, announce the biggest thing it changed.
  useEffect(() => {
    if (!loaded) return;
    const before = seen.current, announce = ticked.current;
    seen.current = game;
    ticked.current = false;
    if (!before || !announce || game.xp <= before.xp) return;
    const gained = `+${game.xp - before.xp} XP`;
    const title = game.titles.find(t => !before.titles.includes(t));
    const beat = game.boss.won && !before.boss.won ? `${game.boss.name} defeated` : '';
    const unlocked = game.class && !before.class ? `Class ${game.class}` : '';
    const also = (...bits: string[]) => [...bits, gained].filter(Boolean).join(' · ');
    const id = Date.now();
    const next: Note =
      game.rank !== before.rank ? { id, kicker: 'RANK UP', big: `Rank ${game.rank}`, small: also(`Level ${game.level}`, unlocked, beat) }
      : game.level > before.level ? { id, kicker: 'LEVEL UP', big: `Level ${game.level}`, small: also(unlocked, beat) }
      : beat ? { id, kicker: 'BOSS DEFEATED', big: game.boss.name, small: gained }
      : title ? { id, kicker: 'NEW TITLE', big: title, small: gained }
      : game.questToday && !before.questToday ? { id, kicker: 'DAILY QUEST CLEARED', big: gained }
      : { id, big: gained };
    setNote(next);
    // On a phone a tick also buzzes, harder for the big moments.
    if (NATIVE && next.kicker) Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    else if (NATIVE) Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
  }, [game, loaded]);

  useEffect(() => {
    if (!note) return;
    const t = setTimeout(() => setNote(null), note.kicker ? 2600 : 1200);
    return () => clearTimeout(t);
  }, [note]);

  const tick = (id: string, day: string) => {
    ticked.current = true;
    setHabits(hs => hs.map(h => (h.id === id ? toggle(h, day) : h)));
  };
  const cycle = (id: string) =>
    setHabits(hs => hs.map(h => (h.id === id ? { ...h, stat: STAT_KEYS[(STAT_KEYS.indexOf(h.stat) + 1) % STAT_KEYS.length] } : h)));
  const add = () => {
    const n = name.trim();
    if (!n) return;
    setHabits(hs => [...hs, { id: Date.now().toString(36), name: n, stat, created: today, done: [] }]);
    setName('');
  };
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
  const date = new Date(y, m - 1, d).toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' });
  const doneToday = habits.filter(h => h.done.includes(today)).length;
  const top = Math.max(...Object.values(game.stats), 10);
  const hpLeft = game.boss.hp - game.boss.hits;

  return (
    <View style={s.screen}>
      <ScrollView
        contentContainerStyle={[s.content, { paddingTop: insets.top + 20, paddingBottom: insets.bottom + 32 }]}
        keyboardShouldPersistTaps="handled"
        automaticallyAdjustKeyboardInsets
      >
        <Text style={s.kicker}>{date.toUpperCase()}</Text>

        <View style={s.panel}>
          <View style={s.row}>
            <View style={s.grow}>
              <Text style={s.level} accessibilityRole="header">Level {game.level}</Text>
              <Text style={s.meta}>{[game.class, game.titles[game.titles.length - 1]].filter(Boolean).join(' · ') || 'No title yet'}</Text>
            </View>
            <View style={[s.rank, game.rank === 'S' && s.glow]} accessibilityLabel={`Rank ${game.rank}`}>
              <Text style={s.rankLetter}>{game.rank}</Text>
              <Text style={s.rankLabel}>RANK</Text>
            </View>
          </View>
          <View style={s.bar}>
            <View style={[s.fill, { width: `${(game.into / game.next) * 100}%` }]} />
          </View>
          <Text style={s.small}>{game.into} / {game.next} XP to level {game.level + 1}</Text>
          <View style={s.stats}>
            {STAT_KEYS.map(k => (
              <View key={k} style={s.row} accessibilityLabel={`${STATS[k]} ${game.stats[k]}`}>
                <Text style={s.statKey}>{k}</Text>
                <View style={s.statTrack}>
                  <View style={[s.fill, { width: `${(game.stats[k] / top) * 100}%` }]} />
                </View>
                <Text style={s.statNum}>{game.stats[k]}</Text>
              </View>
            ))}
          </View>
          <Text style={s.small}>
            {game.class ? `Class ${game.class}, from your top stat ${game.top}.` : `At level ${CLASS_LEVEL} your top stat gives you a class.`}
          </Text>
        </View>

        {habits.length > 0 && (
          <View style={[s.panel, game.questToday && s.cleared]}>
            <View style={s.row}>
              <Text style={[s.kicker, s.grow]}>DAILY QUEST</Text>
              <Text style={s.reward}>{game.questToday ? 'CLEARED' : `+${QUEST_XP} XP`}</Text>
            </View>
            <Text style={s.questText}>Finish every habit today</Text>
            <View style={s.row}>
              <View style={s.leds}>
                {habits.map(h => <View key={h.id} style={[s.led, h.done.includes(today) && s.glow]} />)}
              </View>
              <Text style={s.meta}>{doneToday} of {habits.length} · {game.quests} cleared so far</Text>
            </View>
          </View>
        )}

        {game.boss.hp > 0 && (
          <View style={[s.panel, game.boss.won && s.cleared]}>
            <View style={s.row}>
              <Text style={[s.kicker, s.grow]}>WEEKLY BOSS</Text>
              <Text style={s.reward}>{game.boss.won ? 'DEFEATED' : `+${game.boss.reward} XP`}</Text>
            </View>
            <Text style={s.questText}>{game.boss.name}</Text>
            <View style={s.bar}>
              <View style={[s.fill, { width: `${(hpLeft / game.boss.hp) * 100}%` }]} />
            </View>
            <Text style={s.meta}>
              {game.boss.won
                ? `A new boss comes on Monday · ${game.bosses} defeated`
                : `${hpLeft} of ${game.boss.hp} HP left · ${game.boss.left === 1 ? 'last day' : `${game.boss.left} days left`} · ${game.bosses} defeated`}
            </Text>
            <Text style={s.small}>Every tick this week hits it once.</Text>
          </View>
        )}

        {habits.map((h, i) => (
          <Card key={h.id} habit={h} today={today} onTick={day => tick(h.id, day)} onStat={() => cycle(h.id)} onEdit={() => setEditing(h.id)}>
            {editing === h.id && (
              <Edit
                habit={h}
                first={i === 0}
                last={i === habits.length - 1}
                onDone={to => rename(h.id, to)}
                onMove={by => move(h.id, by)}
                onRemove={() => remove(h)}
              />
            )}
          </Card>
        ))}

        <View style={s.addRow}>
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
          <Pressable style={({ pressed }) => [s.addBtn, (!name.trim() || pressed) && s.dim]} onPress={add} accessibilityRole="button">
            <Text style={s.addText}>Add</Text>
          </Pressable>
        </View>
        <View style={s.chips} accessibilityRole="radiogroup">
          {STAT_KEYS.map(k => (
            <Pressable
              key={k}
              onPress={() => setStat(k)}
              style={[s.chip, k === stat && s.chipOn]}
              accessibilityRole="radio"
              aria-checked={k === stat}
              accessibilityLabel={STATS[k]}
            >
              <Text style={[s.chipText, k === stat && s.chipTextOn]}>{k}</Text>
            </Pressable>
          ))}
        </View>
        <Text style={s.small}>The stat it trains: STR gym, AGI sport, VIT sleep and food, INT study, WIS calm.</Text>
        {habits.length === 0 && (
          <Text style={s.meta}>Add something you want to do every day. Every tick earns XP, and finishing them all clears the daily quest.</Text>
        )}

        <Text style={[s.kicker, s.section]}>TITLES</Text>
        <View style={s.panel}>
          {TITLES.map(t => {
            const got = game.titles.includes(t.name);
            return (
              <View key={t.name} style={[s.row, !got && s.locked]} accessibilityLabel={`${t.name}: ${got ? 'earned' : t.how}`}>
                <View style={[s.led, got && s.glow]} />
                <View style={s.grow}>
                  <Text style={s.titleName}>{t.name}</Text>
                  <Text style={s.small}>{t.how}</Text>
                </View>
              </View>
            );
          })}
        </View>
        {habits.length > 0 && <Text style={s.hint}>Tap a dot to fix a past day, a stat to change it, a name to rename, move or delete the habit.</Text>}
      </ScrollView>
      {note && <Banner key={note.id} note={note} top={insets.top + 8} />}
    </View>
  );
}

type CardProps = { habit: Habit; today: string; onTick: (day: string) => void; onStat: () => void; onEdit: () => void; children: ReactNode };
function Card({ habit, today, onTick, onStat, onEdit, children }: CardProps) {
  const done = new Set(habit.done);
  const isDone = done.has(today);
  const streak = currentStreak(habit.done, today);
  return (
    <View style={s.card}>
      {children || (
        <View style={s.row}>
          <View style={s.grow}>
            <View style={s.row}>
              <Pressable onPress={onStat} style={s.badge} accessibilityRole="button" accessibilityLabel={`Trains ${STATS[habit.stat]}. Change`} hitSlop={8}>
                <Text style={s.badgeText}>{habit.stat}</Text>
              </Pressable>
              <Pressable onPress={onEdit} style={s.grow} accessibilityRole="button" accessibilityHint="Rename, move or delete">
                <Text style={s.name} numberOfLines={1}>{habit.name}</Text>
              </Pressable>
            </View>
            <Text style={s.meta}>
              {streak ? `${streak}-day streak` : 'No streak yet'} · best {bestStreak(habit.done)} · <Text style={s.xp}>+{xpToday(habit, today)} XP</Text>
            </Text>
          </View>
          <Pressable
            onPress={() => onTick(today)}
            style={({ pressed }) => [s.check, isDone && s.checkOn, pressed && s.dim]}
            accessibilityRole="checkbox"
            aria-checked={isDone}
            accessibilityLabel={`${habit.name}, done today`}
            hitSlop={8}
          >
            <Text style={[s.checkMark, isDone && s.checkMarkOn]}>✓</Text>
          </Pressable>
        </View>
      )}

      <View style={s.grid}>
        {weeks(today, WEEKS).map(week => (
          <View key={week[0]} style={s.col}>
            {week.map(day =>
              day > today ? (
                <View key={day} style={s.dot} />
              ) : (
                <Pressable
                  key={day}
                  onPress={() => onTick(day)}
                  style={[s.dot, s.dotOff, done.has(day) && s.dotOn, day === today && s.ring]}
                  accessibilityRole="checkbox"
                  aria-checked={done.has(day)}
                  accessibilityLabel={`${habit.name}, ${day}`}
                />
              ),
            )}
          </View>
        ))}
      </View>
    </View>
  );
}

type EditProps = { habit: Habit; first: boolean; last: boolean; onDone: (name: string) => void; onMove: (by: number) => void; onRemove: () => void };
function Edit({ habit, first, last, onDone, onMove, onRemove }: EditProps) {
  const [draft, setDraft] = useState(habit.name);
  return (
    <View style={s.edit}>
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
        <Pressable style={({ pressed }) => [s.addBtn, pressed && s.dim]} onPress={() => onDone(draft)} accessibilityRole="button">
          <Text style={s.addText}>Done</Text>
        </Pressable>
      </View>
      <View style={s.chips}>
        <Pressable style={[s.chip, first && s.dim]} disabled={first} onPress={() => onMove(-1)} accessibilityRole="button">
          <Text style={s.chipText}>Move up</Text>
        </Pressable>
        <Pressable style={[s.chip, last && s.dim]} disabled={last} onPress={() => onMove(1)} accessibilityRole="button">
          <Text style={s.chipText}>Move down</Text>
        </Pressable>
        <Pressable style={s.chip} onPress={onRemove} accessibilityRole="button">
          <Text style={s.chipText}>Delete</Text>
        </Pressable>
      </View>
    </View>
  );
}

function Banner({ note, top }: { note: Note; top: number }) {
  const a = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.spring(a, { toValue: 1, friction: 6, tension: 90, useNativeDriver: NATIVE }).start();
    AccessibilityInfo.announceForAccessibility?.([note.kicker, note.big, note.small].filter(Boolean).join(', '));
  }, [a, note]);
  const pop = {
    opacity: a,
    transform: [
      { translateY: a.interpolate({ inputRange: [0, 1], outputRange: [-16, 0] }) },
      { scale: a.interpolate({ inputRange: [0, 1], outputRange: [0.85, 1] }) },
    ],
  };
  return (
    <View style={[s.bannerWrap, { top }]}>
      <Animated.View style={[s.banner, pop]}>
        {note.kicker && <Text style={s.bannerKicker}>{note.kicker}</Text>}
        <Text style={note.kicker ? s.bannerBig : s.bannerSmall}>{note.big}</Text>
        {note.small && <Text style={s.bannerKicker}>{note.small}</Text>}
      </Animated.View>
    </View>
  );
}

const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: C.bg },
  content: { paddingHorizontal: 16, gap: 12, width: '100%', maxWidth: 520, alignSelf: 'center' },
  grow: { flex: 1 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  kicker: { color: C.led, fontSize: 12, fontWeight: '700', letterSpacing: 1.5 },
  section: { marginTop: 12 },
  meta: { color: C.ink2, fontSize: 14, lineHeight: 20 },
  small: { color: C.ink3, fontSize: 12, lineHeight: 17 },
  hint: { color: C.ink3, fontSize: 13, textAlign: 'center', marginTop: 8 },
  dim: { opacity: 0.5 },
  locked: { opacity: 0.45 },

  panel: { backgroundColor: C.panel, borderRadius: 16, borderWidth: 1, borderColor: C.line, padding: 16, gap: 10 },
  cleared: { borderColor: C.led },
  level: { color: C.ink, fontSize: 32, fontWeight: '800', letterSpacing: -0.5 },
  rank: { width: 64, height: 64, borderRadius: 12, borderWidth: 2, borderColor: C.led, backgroundColor: C.bg, alignItems: 'center', justifyContent: 'center' },
  rankLetter: { color: C.led, fontSize: 30, fontWeight: '900', lineHeight: 34 },
  rankLabel: { color: C.ink3, fontSize: 9, fontWeight: '700', letterSpacing: 1.5 },
  bar: { height: 10, borderRadius: 5, backgroundColor: C.off, overflow: 'hidden' },
  fill: { height: '100%', borderRadius: 5, backgroundColor: C.led },
  stats: { gap: 6, marginTop: 4 },
  statKey: { color: C.ink2, fontSize: 12, fontWeight: '700', letterSpacing: 0.5, width: 30 },
  statTrack: { flex: 1, height: 6, borderRadius: 3, backgroundColor: C.off, overflow: 'hidden' },
  statNum: { color: C.ink, fontSize: 13, fontWeight: '600', width: 34, textAlign: 'right', fontVariant: ['tabular-nums'] },

  reward: { color: C.led, fontSize: 13, fontWeight: '800', letterSpacing: 0.5 },
  questText: { color: C.ink, fontSize: 17, fontWeight: '600' },
  leds: { flexDirection: 'row', flexWrap: 'wrap', flexShrink: 1, gap: 5 },
  led: { width: 10, height: 10, borderRadius: 5, backgroundColor: C.off },
  glow: { backgroundColor: C.led, shadowColor: C.led, shadowOpacity: 0.8, shadowRadius: 4, shadowOffset: { width: 0, height: 0 } },

  addRow: { flexDirection: 'row', gap: 8, marginTop: 4 },
  input: { flex: 1, height: 48, borderRadius: 10, borderWidth: 1, borderColor: C.line2, backgroundColor: C.panel, color: C.ink, paddingHorizontal: 14, fontSize: 16 },
  addBtn: { height: 48, paddingHorizontal: 20, borderRadius: 10, backgroundColor: C.led, justifyContent: 'center' },
  addText: { color: C.ledInk, fontSize: 16, fontWeight: '700' },
  chips: { flexDirection: 'row', gap: 6 },
  chip: { flex: 1, height: 40, borderRadius: 8, borderWidth: 1, borderColor: C.line2, alignItems: 'center', justifyContent: 'center' },
  chipOn: { backgroundColor: C.led, borderColor: C.led },
  chipText: { color: C.ink2, fontSize: 13, fontWeight: '700' },
  chipTextOn: { color: C.ledInk },
  titleName: { color: C.ink, fontSize: 15, fontWeight: '600' },

  card: { backgroundColor: C.panel, borderRadius: 16, borderWidth: 1, borderColor: C.line, padding: 16, gap: 14 },
  edit: { gap: 10 },
  badge: { paddingHorizontal: 6, paddingVertical: 2, borderRadius: 5, borderWidth: 1, borderColor: C.led },
  badgeText: { color: C.led, fontSize: 11, fontWeight: '800', letterSpacing: 0.5 },
  name: { color: C.ink, fontSize: 18, fontWeight: '600' },
  xp: { color: C.led, fontWeight: '700' },
  check: { width: 48, height: 48, borderRadius: 24, borderWidth: 2, borderColor: C.line2, alignItems: 'center', justifyContent: 'center' },
  checkOn: { backgroundColor: C.led, borderColor: C.led },
  checkMark: { color: C.line2, fontSize: 22, fontWeight: '800' },
  checkMarkOn: { color: C.ledInk },
  grid: { flexDirection: 'row', gap: 4 },
  col: { flex: 1, gap: 4 },
  dot: { aspectRatio: 1, borderRadius: 999 },
  dotOff: { backgroundColor: C.off },
  dotOn: { backgroundColor: C.led },
  ring: { borderWidth: 1.5, borderColor: C.led },

  bannerWrap: { position: 'absolute', left: 0, right: 0, alignItems: 'center', pointerEvents: 'none' },
  banner: { backgroundColor: C.led, borderRadius: 14, paddingHorizontal: 22, paddingVertical: 10, alignItems: 'center', shadowColor: C.led, shadowOpacity: 0.6, shadowRadius: 18, shadowOffset: { width: 0, height: 0 }, elevation: 8 },
  bannerKicker: { color: C.ledInk, fontSize: 11, fontWeight: '800', letterSpacing: 1.5 },
  bannerBig: { color: C.ledInk, fontSize: 28, fontWeight: '900' },
  bannerSmall: { color: C.ledInk, fontSize: 16, fontWeight: '800' },
});

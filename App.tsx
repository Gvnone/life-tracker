import AsyncStorage from '@react-native-async-storage/async-storage';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';
import { Alert, AppState, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context';
import { bestStreak, currentStreak, Habit, todayKey, toggle, weeks } from './habits';

const KEY = 'habits.v1';
const WEEKS = 12;
// The duulga.dev colours: dark panel, amber LED.
const C = { bg: '#0b0c0e', panel: '#0f1114', line: '#22262c', line2: '#30353d', ink: '#eceef1', ink2: '#a3a9b2', ink3: '#868d97', led: '#ffb547', ledInk: '#1d1404', off: '#1c2026' };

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

  useEffect(() => {
    AsyncStorage.getItem(KEY).then(raw => {
      try {
        setHabits(raw ? JSON.parse(raw) : []);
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

  const tick = (id: string, day: string) => setHabits(hs => hs.map(h => (h.id === id ? toggle(h, day) : h)));
  const add = () => {
    const n = name.trim();
    if (!n) return;
    setHabits(hs => [...hs, { id: Date.now().toString(36), name: n, done: [] }]);
    setName('');
  };
  const remove = (h: Habit) => {
    const go = () => setHabits(hs => hs.filter(x => x.id !== h.id));
    if (Platform.OS === 'web') return window.confirm(`Delete "${h.name}" and its history?`) && go(); // Alert does nothing on web
    Alert.alert(`Delete "${h.name}"?`, 'Its history goes too.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Delete', style: 'destructive', onPress: go },
    ]);
  };

  if (!loaded) return <View style={s.screen} />;
  const [y, m, d] = today.split('-').map(Number);
  const date = new Date(y, m - 1, d).toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' });
  const doneToday = habits.filter(h => h.done.includes(today)).length;

  return (
    <ScrollView
      style={s.screen}
      contentContainerStyle={[s.content, { paddingTop: insets.top + 20, paddingBottom: insets.bottom + 32 }]}
      keyboardShouldPersistTaps="handled"
    >
      <Text style={s.kicker}>TODAY</Text>
      <Text style={s.title} accessibilityRole="header">{date}</Text>
      {habits.length > 0 && (
        <View style={s.progress}>
          <View style={s.leds}>
            {habits.map(h => <View key={h.id} style={[s.led, h.done.includes(today) && s.glow]} />)}
          </View>
          <Text style={s.meta}>{doneToday} of {habits.length} done</Text>
        </View>
      )}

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

      {habits.length === 0 && <Text style={s.meta}>Add something you want to do every day. Tick it off here and watch the dots fill up.</Text>}
      {habits.map(h => <Card key={h.id} habit={h} today={today} onTick={day => tick(h.id, day)} onRemove={() => remove(h)} />)}
      {habits.length > 0 && <Text style={s.hint}>Tap a dot to fix a past day. Hold a habit to delete it.</Text>}
    </ScrollView>
  );
}

function Card({ habit, today, onTick, onRemove }: { habit: Habit; today: string; onTick: (day: string) => void; onRemove: () => void }) {
  const done = new Set(habit.done);
  const isDone = done.has(today);
  const streak = currentStreak(habit.done, today);
  return (
    <Pressable style={s.card} onLongPress={onRemove} delayLongPress={500}>
      <View style={s.cardTop}>
        <View style={s.grow}>
          <Text style={s.name}>{habit.name}</Text>
          <Text style={s.meta}>
            {streak ? `${streak}-day streak` : 'No streak yet'} · best {bestStreak(habit.done)}
          </Text>
        </View>
        <Pressable
          onPress={() => onTick(today)}
          style={({ pressed }) => [s.check, isDone && s.checkOn, pressed && s.dim]}
          accessibilityRole="checkbox"
          accessibilityState={{ checked: isDone }}
          accessibilityLabel={`${habit.name}, done today`}
          hitSlop={8}
        >
          <Text style={[s.checkMark, isDone && s.checkMarkOn]}>✓</Text>
        </Pressable>
      </View>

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
                  accessibilityState={{ checked: done.has(day) }}
                  accessibilityLabel={`${habit.name}, ${day}`}
                />
              ),
            )}
          </View>
        ))}
      </View>
    </Pressable>
  );
}

const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: C.bg },
  content: { paddingHorizontal: 16, gap: 12, width: '100%', maxWidth: 520, alignSelf: 'center' },
  grow: { flex: 1 },
  kicker: { color: C.led, fontSize: 12, fontWeight: '700', letterSpacing: 1.5 },
  title: { color: C.ink, fontSize: 30, fontWeight: '700', letterSpacing: -0.5, marginTop: -6 },
  progress: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 8 },
  leds: { flexDirection: 'row', flexWrap: 'wrap', flexShrink: 1, gap: 5 },
  led: { width: 10, height: 10, borderRadius: 5, backgroundColor: C.off },
  glow: { backgroundColor: C.led, shadowColor: C.led, shadowOpacity: 0.8, shadowRadius: 4, shadowOffset: { width: 0, height: 0 } },
  meta: { color: C.ink2, fontSize: 14, lineHeight: 20 },
  hint: { color: C.ink3, fontSize: 13, textAlign: 'center', marginTop: 8 },
  addRow: { flexDirection: 'row', gap: 8 },
  input: { flex: 1, height: 48, borderRadius: 10, borderWidth: 1, borderColor: C.line2, backgroundColor: C.panel, color: C.ink, paddingHorizontal: 14, fontSize: 16 },
  addBtn: { height: 48, paddingHorizontal: 20, borderRadius: 10, backgroundColor: C.led, justifyContent: 'center' },
  addText: { color: C.ledInk, fontSize: 16, fontWeight: '700' },
  dim: { opacity: 0.5 },
  card: { backgroundColor: C.panel, borderRadius: 16, borderWidth: 1, borderColor: C.line, padding: 16, gap: 14 },
  cardTop: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  name: { color: C.ink, fontSize: 18, fontWeight: '600', marginBottom: 2 },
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
});

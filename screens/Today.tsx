import { useEffect, useRef, useState } from 'react';
import { Animated, Easing, StyleSheet, Text, View } from 'react-native';
import { currentStreak, type Game, type Habit, HEAL_HP, isDue, KO_XP, MISS_HP, QUEST_GOLD, QUEST_XP, xpToday } from '../habits';
import { C, F, glow, motion, NATIVE, onPaint } from '../theme';
import { Bar, Button, Card, Countdown, Float, Head, Icon, Press, Ring, Screen, Sprite, Tag, Term, Title, ts } from '../ui';

type Props = { game: Game; habits: Habit[]; today: string; onTick: (id: string) => void; onAdd: () => void; onEdit: (id: string) => void };

// What to do today: the daily quest, its habits and this week's boss.
export function Today({ game, habits, today, onTick, onAdd, onEdit }: Props) {
  const [y, m, d] = today.split('-').map(Number);
  const date = new Date(y, m - 1, d).toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' });
  return (
    <Screen>
      <Title kicker={date} title="Today" right={habits.length > 0 && <Countdown today={today} />} />
      {habits.length === 0 ? <Welcome onAdd={onAdd} /> : <Quest game={game} habits={habits} today={today} />}
      {habits.map(h => (
        <Row key={h.id} habit={h} today={today} rest={game.rested} onTick={() => onTick(h.id)} onEdit={() => onEdit(h.id)} />
      ))}
      {habits.length > 0 && <Button kind="ghost" icon="add" label="New habit" onPress={onAdd} />}
      {game.boss.hp > 0 && <Boss boss={game.boss} bosses={game.bosses} />}
    </Screen>
  );
}

function Welcome({ onAdd }: { onAdd: () => void }) {
  return (
    <Card style={s.welcome}>
      <Ring size={104} value={0} max={1} dots={28}>
        <Text style={s.welcomeLv}>LV 1</Text>
      </Ring>
      <Text style={s.welcomeTitle}>Start your first quest</Text>
      <Text style={[ts.body, s.center]}>
        Add a habit you want to keep. On the days it's due it joins your daily quest: finish them all to clear it, earn XP and gold, and level up.
      </Text>
      <Button icon="add" label="New habit" onPress={onAdd} style={s.wide} />
    </Card>
  );
}

function Quest({ game, habits, today }: { game: Game; habits: Habit[]; today: string }) {
  const due = habits.filter(h => isDue(h, today));
  const done = due.filter(h => h.done.includes(today)).length;
  const last = game.yesterday;
  const reward = `+${QUEST_XP} XP · +${QUEST_GOLD} G · +${HEAL_HP} HP`;
  return (
    <Card lit={game.questToday}>
      <Head title="Daily quest" right={game.questToday ? 'Cleared' : game.restToday ? 'Rest day' : `${done} of ${due.length} done`} />
      <View style={s.questRow}>
        <Ring size={88} value={done} max={due.length} label={game.restToday ? 'Rest day' : `${done} of ${due.length} done`}>
          <Text style={[s.ringNum, { color: game.questToday ? C.led : C.ink }]}>{game.restToday ? '-' : `${done}/${due.length}`}</Text>
        </Ring>
        <View style={[s.grow, s.questText]}>
          {game.questToday ? (
            <>
              <Text style={s.questBig}>Quest cleared</Text>
              <Text style={[s.questLine, { color: C.led }]}>{reward}</Text>
            </>
          ) : game.restToday ? (
            <>
              <Text style={s.questBig}>Rest day</Text>
              <Text style={s.questLine}>Nothing is due today: no quest and no penalty.</Text>
            </>
          ) : (
            <>
              <Text style={s.questBig}>{due.length - done} to go</Text>
              <Text style={[s.questLine, { color: C.led }]}>Clear it: {reward}</Text>
              <Text style={[s.questLine, { color: game.tokens ? C.ink2 : C.hp }]}>
                {game.tokens
                  ? 'At midnight: a rest token, no damage'
                  : `At midnight: -${game.danger} HP${game.danger >= game.hp ? ', knockout' : ''}`}
              </Text>
            </>
          )}
        </View>
      </View>
      {last && (
        <View style={s.yesterday}>
          <Term
            label="Yesterday"
            value={
              last.rested ? 'Rest token used'
              : last.missed ? `${last.missed} missed · -${last.missed * MISS_HP} HP${last.ko ? ` · KO -${KO_XP} XP` : ''}`
              : 'Cleared'
            }
            tone={last.missed && !last.rested ? C.hp : C.ink2}
          />
        </View>
      )}
    </Card>
  );
}

type RowProps = { habit: Habit; today: string; rest: Set<string>; onTick: () => void; onEdit: () => void };
// One habit of the daily quest. The whole row is the checkbox; holding it opens the editor.
function Row({ habit, today, rest, onTick, onEdit }: RowProps) {
  const done = habit.done.includes(today), off = !isDue(habit, today);
  const worth = xpToday(habit, today, rest), streak = currentStreak(habit.done, today, habit.days, rest);
  const [pops, setPops] = useState(0);
  const fill = useRef(new Animated.Value(done ? 1 : 0)).current;
  useEffect(() => {
    if (motion.calm) fill.setValue(done ? 1 : 0);
    else Animated.spring(fill, { toValue: done ? 1 : 0, speed: 18, bounciness: 12, useNativeDriver: NATIVE }).start();
  }, [done, fill]);
  return (
    <Press
      onPress={() => {
        if (!done) setPops(n => n + 1);
        onTick();
      }}
      onLongPress={onEdit}
      delayLongPress={450}
      style={[s.row, done && s.rowDone]}
      accessibilityRole="checkbox"
      aria-checked={done}
      accessibilityLabel={`${habit.name}${off ? ', day off' : ''}, ${worth} XP`}
      accessibilityHint="Hold to edit"
    >
      <View style={[s.check, done && s.checkOn]}>
        <Animated.View style={[s.checkFill, { opacity: fill, transform: [{ scale: fill }] }]}>
          <Icon name="checkmark-sharp" size={24} color={C.ledInk} />
        </Animated.View>
      </View>
      <View style={s.grow}>
        <Text style={[ts.name, off && !done && s.nameOff, done && s.nameDone]} numberOfLines={1}>{habit.name}</Text>
        <View style={s.meta}>
          <Tag stat={habit.stat} />
          {off ? (
            <Text style={s.metaText}>Day off</Text>
          ) : streak > 0 ? (
            <>
              <Icon name="flame" size={13} color="#ff8a3d" />
              <Text style={s.metaText}>{streak}-day streak</Text>
            </>
          ) : (
            <Text style={s.metaText}>No streak yet</Text>
          )}
        </View>
      </View>
      <Text style={[s.worth, done && s.worthDone]}>+{worth} XP</Text>
      {pops > 0 && <Float key={pops} text={`+${worth} XP`} color={C.led} style={s.floatTick} />}
    </Press>
  );
}

function Boss({ boss, bosses }: { boss: Game['boss']; bosses: number }) {
  const shake = useRef(new Animated.Value(0)).current;
  const hits = useRef(boss.hits);
  const [pops, setPops] = useState(0);
  useEffect(() => {
    if (boss.hits > hits.current && !motion.calm) {
      setPops(n => n + 1);
      shake.setValue(0);
      Animated.timing(shake, { toValue: 1, duration: 420, easing: Easing.linear, useNativeDriver: NATIVE }).start();
    }
    hits.current = boss.hits;
  }, [boss.hits, shake]);
  const x = shake.interpolate({ inputRange: [0, 0.2, 0.4, 0.6, 0.8, 1], outputRange: [0, -7, 7, -4, 3, 0] });
  const left = boss.hp - boss.hits;
  return (
    <Card lit={boss.won}>
      <Head title="Weekly boss" right={boss.won ? 'Defeated' : boss.left === 1 ? 'Last day' : `${boss.left} days left`} />
      <View style={s.bossRow}>
        <View style={s.arena}>
          <Animated.View style={{ transform: [{ translateX: x }] }}>
            <Sprite name={boss.name} size={76} dead={boss.won} />
          </Animated.View>
          {boss.won && <Text style={s.stamp}>DEFEATED</Text>}
          {pops > 0 && <Float key={pops} text="-1 HP" color={C.hp} style={s.floatBoss} />}
        </View>
        <View style={[s.grow, s.bossInfo]}>
          <Text style={s.bossName}>{boss.name}</Text>
          <Bar value={left} max={boss.hp} color={C.hp} height={10} />
          <Text style={s.bossHp}>{left} / {boss.hp} HP</Text>
          <Text style={[s.bossReward, { color: C.led }]}>{boss.won ? 'Won' : 'Reward'} +{boss.reward} XP · +{boss.gold} G</Text>
        </View>
      </View>
      <Text style={ts.small}>{boss.won ? 'A new boss comes on Monday.' : 'Every tick this week hits it once.'} {bosses} defeated so far.</Text>
    </Card>
  );
}

const makeStyles = () => StyleSheet.create({
  grow: { flex: 1 },
  center: { textAlign: 'center' },
  wide: { alignSelf: 'stretch' },
  welcome: { alignItems: 'center', paddingVertical: 26, gap: 12 },
  welcomeLv: { fontFamily: F.dot, fontSize: 22, color: C.ink2 },
  welcomeTitle: { fontFamily: F.title, fontSize: 22, color: C.ink, textAlign: 'center' },

  questRow: { flexDirection: 'row', alignItems: 'center', gap: 16 },
  ringNum: { fontFamily: F.dot, fontSize: 24, lineHeight: 28 },
  questText: { gap: 4 },
  questBig: { fontFamily: F.head, fontSize: 22, color: C.ink },
  questLine: { fontFamily: F.medium, fontSize: 13, lineHeight: 18, color: C.ink2 },
  yesterday: { borderTopWidth: 1, borderColor: C.line, paddingTop: 12 },

  row: {
    flexDirection: 'row', alignItems: 'center', gap: 14, minHeight: 72, paddingVertical: 12, paddingHorizontal: 14, borderRadius: 20,
    backgroundColor: C.card, borderWidth: 1, borderColor: C.line,
  },
  rowDone: { borderColor: glow(0.3), backgroundImage: `linear-gradient(90deg, ${glow(0.1)} 0%, ${glow(0)} 70%)` },
  check: { width: 44, height: 44, borderRadius: 22, borderWidth: 2, borderColor: C.line2, alignItems: 'center', justifyContent: 'center' },
  checkOn: { borderColor: C.led, boxShadow: `0 0 16px ${glow(0.45)}` },
  checkFill: { ...StyleSheet.absoluteFill, margin: -2, borderRadius: 22, backgroundColor: C.led, alignItems: 'center', justifyContent: 'center' },
  nameOff: { color: C.ink2 },
  nameDone: { color: C.ink2 },
  meta: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 5 },
  metaText: { fontFamily: F.medium, fontSize: 13, color: C.ink3 },
  worth: { fontFamily: F.bold, fontSize: 14, color: C.led },
  worthDone: { color: C.ink3 },
  floatTick: { top: -14, right: 12, width: 110, alignItems: 'flex-end' },

  bossRow: { flexDirection: 'row', alignItems: 'center', gap: 16 },
  arena: { padding: 10, borderRadius: 18, backgroundColor: C.bg, borderWidth: 1, borderColor: C.line },
  bossInfo: { gap: 7 },
  bossName: { fontFamily: F.head, fontSize: 19, color: C.ink },
  bossHp: { fontFamily: F.semi, fontSize: 13, color: C.ink2 },
  bossReward: { fontFamily: F.semi, fontSize: 13 },
  stamp: {
    position: 'absolute', top: 38, left: -4, right: -4, paddingVertical: 3, textAlign: 'center', fontFamily: F.bold, fontSize: 11, letterSpacing: 1.5,
    color: C.hp, borderWidth: 1.5, borderColor: C.hp, borderRadius: 8, backgroundColor: 'rgba(7,8,10,0.88)', transform: [{ rotate: '-10deg' }],
  },
  floatBoss: { top: -8, left: -12, right: -12, alignItems: 'center' },
});
let s = makeStyles();
onPaint(() => (s = makeStyles()));

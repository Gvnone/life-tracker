import { StyleSheet, Text, View } from 'react-native';
import { CLASS_LEVEL, type Game, MAX_HP, MISS_HP, type Stat, STATS, TITLES } from '../habits';
import { alpha, C, F, glow, onPaint, RANK_INK, STAT_INK } from '../theme';
import { Bar, Card, Head, Icon, type IconName, Ring, Screen, Title, ts } from '../ui';

const STAT_KEYS = Object.keys(STATS) as Stat[];

// Who you are in the game: level, rank, class, title, stats and the titles still to earn.
export function Hero({ game }: { game: Game }) {
  const tone = RANK_INK[game.rank];
  const top = Math.max(...Object.values(game.stats), 10);
  return (
    <Screen>
      <Title kicker="Your character" title="Hero" />
      <Card style={s.profile}>
        <Ring size={156} value={game.into} max={game.next} lap={game.level} dots={40} label={`Level ${game.level}, ${game.into} of ${game.next} XP`}>
          <Text style={s.lvLabel}>LEVEL</Text>
          <Text style={s.lv}>{game.level}</Text>
        </Ring>
        <View style={[s.rank, { borderColor: alpha(tone, 0.6), backgroundColor: alpha(tone, 0.12) }]}>
          <Icon name="diamond" size={12} color={tone} />
          <Text style={[s.rankText, { color: tone }]}>Rank {game.rank}</Text>
        </View>
        <View style={s.who}>
          <Text style={s.className}>{game.class ?? 'No class yet'}</Text>
          <Text style={ts.body}>{game.titles[game.titles.length - 1] ?? 'No title yet'}</Text>
        </View>
        <View style={s.meters}>
          <Meter label="XP" right={`${game.into} / ${game.next} to level ${game.level + 1}`} tone={C.led} />
          <Bar value={game.into} max={game.next} color={C.led} lap={game.level} />
          <Meter label="HP" right={`${game.hp} / ${MAX_HP}`} tone={C.hp} />
          <Bar value={game.hp} max={MAX_HP} color={C.hp} cells={MAX_HP / MISS_HP} height={10} />
        </View>
      </Card>

      <Card>
        <Head title="Stats" right={game.class ? `Class ${game.class}` : `Class at level ${CLASS_LEVEL}`} />
        {STAT_KEYS.map(k => (
          <View key={k} style={s.stat} accessible accessibilityLabel={`${STATS[k]} ${game.stats[k]}`}>
            <View style={s.statHead}>
              <Text style={[s.statKey, { color: STAT_INK[k] }]}>{k}</Text>
              <Text style={s.statName}>{STATS[k]}</Text>
              <Text style={s.statNum}>{game.stats[k]}</Text>
            </View>
            <Bar value={game.stats[k]} max={top} color={STAT_INK[k]} height={6} />
          </View>
        ))}
        <Text style={ts.small}>
          {game.class ? `Your top stat, ${STATS[game.top]}, makes you a ${game.class}.` : `At level ${CLASS_LEVEL} your top stat gives you a class.`}
        </Text>
      </Card>

      <View style={s.tiles}>
        <Tile label="Quests" value={game.quests} icon="checkmark-done" />
        <Tile label="Bosses" value={game.bosses} icon="skull-outline" />
        <Tile label="Knockouts" value={game.knockouts} icon="heart-dislike-outline" />
      </View>

      <Card>
        <Head title="Titles" right={`${game.titles.length} of ${TITLES.length}`} />
        {TITLES.map(t => {
          const got = game.titles.includes(t.name);
          return (
            <View key={t.name} style={[s.titleRow, !got && s.locked]} accessible accessibilityLabel={`${t.name}: ${got ? 'earned' : t.how}`}>
              <View style={[s.medal, got && s.medalOn]}>
                <Icon name={got ? 'trophy' : 'lock-closed'} size={15} color={got ? C.ledInk : C.ink3} />
              </View>
              <View style={s.grow}>
                <Text style={ts.name}>{t.name}</Text>
                <Text style={ts.small}>{t.how}</Text>
              </View>
            </View>
          );
        })}
      </Card>
    </Screen>
  );
}

const Meter = ({ label, right, tone }: { label: string; right: string; tone: string }) => (
  <View style={s.meterHead}>
    <Text style={[s.meterLabel, { color: tone }]}>{label}</Text>
    <Text style={s.meterNum}>{right}</Text>
  </View>
);

const Tile = ({ label, value, icon }: { label: string; value: number; icon: IconName }) => (
  <View style={s.tile} accessible accessibilityLabel={`${label} ${value}`}>
    <Icon name={icon} size={16} color={C.ink3} />
    <Text style={s.tileNum}>{value}</Text>
    <Text style={s.tileLabel}>{label}</Text>
  </View>
);

const makeStyles = () => StyleSheet.create({
  grow: { flex: 1 },
  profile: { alignItems: 'center', paddingTop: 24, gap: 12 },
  lvLabel: { fontFamily: F.bold, fontSize: 11, letterSpacing: 2, color: C.ink3 },
  lv: { fontFamily: F.dot, fontSize: 52, lineHeight: 58, color: C.led, textShadowColor: glow(0.6), textShadowRadius: 14, textShadowOffset: { width: 0, height: 0 } },
  rank: { flexDirection: 'row', alignItems: 'center', gap: 6, height: 28, paddingHorizontal: 12, borderRadius: 99, borderWidth: 1 },
  rankText: { fontFamily: F.bold, fontSize: 13 },
  who: { alignItems: 'center', gap: 2 },
  className: { fontFamily: F.title, fontSize: 26, color: C.ink },
  meters: { alignSelf: 'stretch', gap: 8, marginTop: 6 },
  meterHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', marginTop: 4 },
  meterLabel: { fontFamily: F.bold, fontSize: 13, letterSpacing: 1 },
  meterNum: { fontFamily: F.medium, fontSize: 13, color: C.ink2, fontVariant: ['tabular-nums'] },

  stat: { gap: 6 },
  statHead: { flexDirection: 'row', alignItems: 'baseline', gap: 8 },
  statKey: { fontFamily: F.bold, fontSize: 13, width: 34 },
  statName: { flex: 1, fontFamily: F.medium, fontSize: 14, color: C.ink2 },
  statNum: { fontFamily: F.bold, fontSize: 14, color: C.ink, fontVariant: ['tabular-nums'] },

  tiles: { flexDirection: 'row', gap: 10 },
  tile: { flex: 1, alignItems: 'center', gap: 2, paddingVertical: 14, borderRadius: 20, backgroundColor: C.card, borderWidth: 1, borderColor: C.line },
  tileNum: { fontFamily: F.dot, fontSize: 30, lineHeight: 36, color: C.ink },
  tileLabel: { fontFamily: F.semi, fontSize: 12, color: C.ink3 },

  titleRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  locked: { opacity: 0.55 },
  medal: { width: 34, height: 34, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: C.raised, borderWidth: 1, borderColor: C.line },
  medalOn: { backgroundColor: C.led, borderColor: C.led, boxShadow: `0 0 14px ${glow(0.45)}` },
});
let s = makeStyles();
onPaint(() => (s = makeStyles()));

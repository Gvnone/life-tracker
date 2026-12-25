import { StyleSheet, Text, View } from 'react-native';
import { BOSS_ART, type IconArt } from '../art';
import { Dots, LedIcon } from '../board';
import { BADGES, BONUS, BOSSES, CLASS_LEVEL, type Game, STAT_KEYS, STATS, statLevel, ticksFor } from '../habits';
import { C, F, STAT_INK } from '../theme';
import { cap, Head, Leds, low, plural, RoundButton, Row, Screen, spot, ts } from '../ui';

const STAT_ICON: Record<keyof typeof STATS, IconArt> = { STR: 'sword', AGI: 'wing', VIT: 'shield', INT: 'bulb', WIS: 'eye' };

// You: your class and stats, the badges you earned, and every boss you met.
export function Hero({ game, onSettings }: { game: Game; onSettings: () => void }) {
  const title = game.titles[game.titles.length - 1];
  const record = [
    `${plural(game.quests, 'quest')} cleared`, game.perfect && plural(game.perfect, 'perfect week'), game.knockouts && plural(game.knockouts, 'knockout'),
  ].filter(Boolean).join(', ');
  return (
    <Screen>
      <View style={s.top}>
        <View style={s.grow}>
          <Text style={ts.title} accessibilityRole="header">{game.class ?? 'Novice'}</Text>
          <Text style={ts.body}>{title ? `Known as ${title}. ` : ''}{(game.next - game.into).toLocaleString('en-GB')} XP to level {game.level + 1}.</Text>
          <Text style={ts.body}>{cap(record)}.</Text>
        </View>
        <View ref={spot('gear')}>
          <RoundButton icon="settings-sharp" label="Settings" onPress={onSettings} />
        </View>
      </View>

      <Head title="Stats" />
      <Text style={ts.body}>
        {game.class ? `Your class doubles the ${STATS[game.top].toLowerCase()} bonus.` : `At level ${CLASS_LEVEL} your best stat gives you a class.`}
      </Text>
      <View ref={spot('stats')} style={s.stats}>
        {STAT_KEYS.map(k => {
          const level = statLevel(game.stats[k]), from = ticksFor(level), to = ticksFor(level + 1), left = to - game.stats[k], now = game.bonus[k], then = game.tomorrow[k];
          return (
            <Row
              key={k}
              art={<LedIcon name={STAT_ICON[k]} color={STAT_INK[k]} size={36} dim={level ? 1 : 0.45} unlit={false} />}
              title={STATS[k]}
              text={then > now ? `${BONUS[k].says(then)}, from tomorrow` : now ? BONUS[k].says(now) : `At level 1: ${low(BONUS[k].says(BONUS[k].per))}`}
              right={<Text style={ts.number} accessibilityLabel={`Level ${level}`}>{level}</Text>}
            >
              <View style={s.way}>
                <Leds value={game.stats[k] - from} max={to - from} color={STAT_INK[k]} count={12} />
                <Text style={ts.small}>{plural(left, 'tick')} to level {level + 1}</Text>
              </View>
            </Row>
          );
        })}
      </View>

      <Head title="Bosses" right={`${Object.keys(game.beaten).length} of ${BOSSES.length} beaten`} />
      <View ref={spot('bosses')} style={s.bosses}>
        {BOSSES.map(b => {
          const times = game.beaten[b.name] ?? 0, here = b.name === game.boss.name && game.boss.max > 0, known = times > 0 || here;
          return (
            <View key={b.name} style={s.boss} accessible accessibilityLabel={known ? `${b.name}, weak to ${STATS[b.weak].toLowerCase()}. ${times ? `Beaten ${plural(times, 'time')}` : 'This week'}` : 'A boss you have not met yet'}>
              <Dots art={BOSS_ART[b.name]} height={56} shadow={known ? undefined : C.line} unlit={false} />
              <Text style={[ts.small, s.center, known && { color: C.ink }]} numberOfLines={1}>{known ? b.name.split(' ')[1] : 'Not met yet'}</Text>
              <Text style={[ts.small, s.center]} numberOfLines={1}>{times ? `Beaten ${times === 1 ? 'once' : times === 2 ? 'twice' : `${times} times`}` : here ? 'This week' : ' '}</Text>
            </View>
          );
        })}
      </View>

      <Head title="Badges" right={`${game.titles.length} of ${BADGES.length}`} />
      {BADGES.map((b, i) => {
        const got = game.badges[i] >= b.goal;
        return (
          <Row
            key={b.name}
            art={<LedIcon name="trophy" color={got ? C.gold : C.line2} size={30} unlit={false} />}
            title={b.name}
            text={b.how}
            quiet={!got}
            right={got ? undefined : <Text style={s.count}>{game.badges[i].toLocaleString('en-GB')} of {b.goal.toLocaleString('en-GB')}</Text>}
          />
        );
      })}
    </Screen>
  );
}

const s = StyleSheet.create({
  grow: { flex: 1 },
  center: { textAlign: 'center' },
  top: { flexDirection: 'row', alignItems: 'flex-start', gap: 12 },
  stats: { marginTop: 10 },
  way: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 6 },
  bosses: { flexDirection: 'row', flexWrap: 'wrap', rowGap: 18, paddingTop: 6 },
  boss: { width: '33.33%', alignItems: 'center', gap: 2 },
  count: { fontFamily: F.semi, fontSize: 14, color: C.ink2 },
});

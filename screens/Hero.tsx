import { StyleSheet, Text, View } from 'react-native';
import { BOSS_ART, type IconArt } from '../art';
import { Dots, LedIcon } from '../board';
import { BADGES, BONUS, BOSSES, CLASS_LEVEL, type Game, STAT_KEYS, STATS, statLevel, ticksFor } from '../habits';
import { tr } from '../lang';
import { C, F, onPaint, STAT_INK } from '../theme';
import { cap, Head, Leds, low, plural, RoundButton, Row, Screen, spot, ts } from '../ui';

const STAT_ICON: Record<keyof typeof STATS, IconArt> = { STR: 'sword', AGI: 'wing', VIT: 'shield', INT: 'bulb', WIS: 'eye' };

// You: your class and stats, the badges you earned, and every boss you met.
export function Hero({ game, onSettings }: { game: Game; onSettings: () => void }) {
  const title = game.titles[game.titles.length - 1];
  const record = [
    tr`${plural(game.quests, 'quest')} cleared`, game.perfect && plural(game.perfect, 'perfect week'), game.knockouts && plural(game.knockouts, 'knockout'),
  ].filter(Boolean).join(', ');
  return (
    <Screen>
      <View style={s.top}>
        <View style={s.grow}>
          <Text style={ts.title} accessibilityRole="header">{tr(game.class ?? 'Novice')}</Text>
          <Text style={ts.body}>{title ? `${tr`Known as ${tr(title)}.`} ` : ''}{tr`${(game.next - game.into).toLocaleString('en-GB')} XP to level ${game.level + 1}.`}</Text>
          <Text style={ts.body}>{cap(record)}.</Text>
        </View>
        <View ref={spot('gear')}>
          <RoundButton icon="settings-sharp" label={tr('Settings')} onPress={onSettings} />
        </View>
      </View>

      <Head title={tr('Stats')} />
      <Text style={ts.body}>
        {game.class ? tr`Your class doubles the ${tr(STATS[game.top]).toLowerCase()} bonus.` : tr`At level ${CLASS_LEVEL} your best stat gives you a class.`}
      </Text>
      <View ref={spot('stats')} style={s.stats}>
        {STAT_KEYS.map(k => {
          const level = statLevel(game.stats[k]), from = ticksFor(level), to = ticksFor(level + 1), left = to - game.stats[k], now = game.bonus[k], then = game.tomorrow[k];
          return (
            <Row
              key={k}
              art={<LedIcon name={STAT_ICON[k]} color={STAT_INK[k]} size={36} dim={level ? 1 : 0.45} unlit={false} />}
              title={tr(STATS[k])}
              text={then > now ? tr`${BONUS[k].says(then)}, from tomorrow` : now ? BONUS[k].says(now) : tr`At level 1: ${low(BONUS[k].says(BONUS[k].per))}`}
              right={<Text style={ts.number} accessibilityLabel={tr`Level ${level}`}>{level}</Text>}
            >
              <View style={s.way}>
                <Leds value={game.stats[k] - from} max={to - from} color={STAT_INK[k]} count={12} />
                <Text style={ts.small}>{tr`${plural(left, 'tick')} to level ${level + 1}`}</Text>
              </View>
            </Row>
          );
        })}
      </View>

      <Head title={tr('Bosses')} right={tr`${Object.keys(game.beaten).length} of ${BOSSES.length} beaten`} />
      <View ref={spot('bosses')} style={s.bosses}>
        {BOSSES.map(b => {
          const times = game.beaten[b.name] ?? 0, here = b.name === game.boss.name && game.boss.max > 0, known = times > 0 || here, name = tr(b.name);
          const met = times === 1 ? tr('Beaten once') : times === 2 ? tr('Beaten twice') : times ? tr`Beaten ${times} times` : here ? tr('This week') : ' ';
          return (
            <View key={b.name} style={s.boss} accessible accessibilityLabel={known ? tr`${name}, weak to ${tr(STATS[b.weak]).toLowerCase()}. ${met}` : tr('A boss you have not met yet')}>
              <Dots art={BOSS_ART[b.name]} height={56} shadow={known ? undefined : C.line} unlit={false} />
              <Text style={[ts.small, s.center, known && { color: C.ink }]} numberOfLines={1}>{known ? name.split(' ')[1] : tr('Not met yet')}</Text>
              <Text style={[ts.small, s.center]} numberOfLines={1}>{met}</Text>
            </View>
          );
        })}
      </View>

      <Head title={tr('Badges')} right={tr`${game.titles.length} of ${BADGES.length}`} />
      {BADGES.map((b, i) => {
        const got = game.badges[i] >= b.goal;
        return (
          <Row
            key={b.name}
            art={<LedIcon name="trophy" color={got ? C.gold : C.line2} size={30} unlit={false} />}
            title={tr(b.name)}
            text={tr(b.how)}
            quiet={!got}
            right={got ? undefined : <Text style={s.count}>{tr`${game.badges[i].toLocaleString('en-GB')} of ${b.goal.toLocaleString('en-GB')}`}</Text>}
          />
        );
      })}
    </Screen>
  );
}

const makeStyles = () => StyleSheet.create({
  grow: { flex: 1 },
  center: { textAlign: 'center' },
  top: { flexDirection: 'row', alignItems: 'flex-start', gap: 12 },
  stats: { marginTop: 10 },
  way: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 6 },
  bosses: { flexDirection: 'row', flexWrap: 'wrap', rowGap: 18, paddingTop: 6 },
  boss: { width: '33.33%', alignItems: 'center', gap: 2 },
  count: { fontFamily: F.semi, fontSize: 14, color: C.ink2 },
});
let s = makeStyles();
onPaint(() => (s = makeStyles()));

import { StyleSheet, Text, View } from 'react-native';
import { Badge, Foe } from '../pics';
import { BADGES, BONUS, BOSSES, CLASS_LEVEL, type Game, STAT_KEYS, STATS, statLevel, ticksFor } from '../habits';
import { tr } from '../lang';
import { C, F, HUE, onPaint, STAT_ICON } from '../theme';
import { cap, Head, low, plural, RoundButton, Row, Screen, Slab, spot, ts } from '../ui';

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
          const text = then > now ? tr`${BONUS[k].says(then)}, from tomorrow` : now ? BONUS[k].says(now) : tr`At level 1: ${low(BONUS[k].says(BONUS[k].per))}`, way = tr`${plural(left, 'tick')} to level ${level + 1}`;
          return <Slab key={k} title={tr(STATS[k])} text={text} color={HUE[k]} icon={STAT_ICON[k]} k={(game.stats[k] - from) / (to - from)} right={String(level)} label={`${tr(STATS[k])}. ${tr`Level ${level}`}. ${text}. ${way}`} />;
        })}
      </View>

      <Head title={tr('Bosses')} right={tr`${Object.keys(game.beaten).length} of ${BOSSES.length} beaten`} />
      <View ref={spot('bosses')} style={s.bosses}>
        {BOSSES.map(b => {
          const times = game.beaten[b.name] ?? 0, here = b.name === game.boss.name && game.boss.max > 0, known = times > 0 || here, name = tr(b.name);
          const met = times === 1 ? tr('Beaten once') : times === 2 ? tr('Beaten twice') : times ? tr`Beaten ${times} times` : here ? tr('This week') : ' ';
          return (
            <View key={b.name} style={s.boss} accessible accessibilityLabel={known ? tr`${name}, weak to ${tr(STATS[b.weak]).toLowerCase()}. ${met}` : tr('A boss you have not met yet')}>
              <Foe name={b.name} width={76} met={known} />
              <Text style={[s.foe, s.center, !known && { color: C.ink3 }]} numberOfLines={1}>{known ? name.split(' ')[1] : tr('Not met yet')}</Text>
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
            art={<Badge name="trophy" color={got ? C.led : C.line2} />}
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
  stats: { marginTop: 18 },
  foe: { fontFamily: F.big, fontSize: 14, lineHeight: 19, color: C.ink },
  bosses: { flexDirection: 'row', flexWrap: 'wrap', rowGap: 20, paddingVertical: 18, borderRadius: 20, backgroundColor: C.raised },
  boss: { width: '33.33%', alignItems: 'center', gap: 2 },
  count: { fontFamily: F.semi, fontSize: 14, color: C.ink2 },
});
let s = makeStyles();
onPaint(() => (s = makeStyles()));

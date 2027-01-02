import { StyleSheet, Text, View } from 'react-native';
import { Badge, Friend } from '../pics';
import { BOMB_HIT, type Buy, type Game, type Item, LEDS, MAX_TOKENS, PETS, POTION_HP, PRICES } from '../habits';
import { tr } from '../lang';
import { C, F, type Led, LED_INK, onPaint } from '../theme';
import { cap, Chip, Head, Press, Price, Row, Screen, spot, ts } from '../ui';

export type Pet = (typeof PETS)[number];
// What each thing does, and why you can't use it right now if that is so.
const ITEMS: { item: Item; icon: string; color: string; name: () => string; says: (g: Game) => string; stop: (g: Game) => string | false }[] = [
  { item: 'potion', icon: 'flask', color: '#ff7f95', name: () => tr('Potion'), says: () => tr`Heals ${POTION_HP} HP right away`, stop: g => g.hp >= g.max && tr('Your HP is full') },
  { item: 'token', icon: 'shield-checkmark', color: '#5ee0a0', name: () => tr('Rest token'), says: g => `${tr('Covers one missed day')}${g.tokens ? `\n${tr`You hold ${g.tokens}`}` : ''}`, stop: g => g.tokens >= MAX_TOKENS && tr`You hold ${MAX_TOKENS}, the most you can carry` },
  { item: 'scroll', icon: 'flash', color: '#ffd24a', name: () => tr('XP scroll'), says: () => tr('Double XP for today'), stop: g => g.scroll && tr('Today’s habits give double XP') },
  { item: 'bomb', icon: 'flame', color: '#ff8c5a', name: () => tr('Bomb'), says: () => tr`Takes ${BOMB_HIT} HP off the boss`, stop: g => (!g.boss.max ? tr('There is no boss this week') : g.boss.won && tr('The boss is already beaten')) },
];
const petSays = (p: Pet) => ({ slime: tr('Bounces along'), cat: tr('Goes where it likes'), owl: tr('Stays up with you'), dragon: tr('Still small') })[p];

type Props = { game: Game; bought: Buy[]; led: Led; pet: Pet | ''; onBuy: (item: Item) => void; onLed: (led: Led) => void; onPet: (pet: Pet | '') => void };
// What gold buys: help for a bad day, a companion, and other colours for what is done.
export function Shop({ game, bought, led, pet, onBuy, onLed, onPet }: Props) {
  const mine = (item: string) => item === 'amber' || bought.some(b => b.item === item);
  const price = (item: Item, name: string, stop?: string | false) => (
    <Price
      price={PRICES[item]}
      disabled={!!stop || game.gold < PRICES[item]}
      label={`${tr`Buy ${name} for ${PRICES[item]} gold`}${stop ? `. ${stop}` : game.gold < PRICES[item] ? `. ${tr`You need ${PRICES[item] - game.gold} more`}` : ''}`}
      onPress={() => onBuy(item)}
    />
  );
  return (
    <Screen>
      <Text style={ts.title} accessibilityRole="header">{tr('Spend your gold')}</Text>
      <Text style={ts.body}>{tr('Earned with quests, bosses and perfect weeks.')}</Text>

      <View ref={spot('items')} style={s.list}>
        {ITEMS.map(i => (
          <Row key={i.item} art={<Badge name={i.icon} color={i.color} />} title={i.name()} text={i.stop(game) || i.says(game)} right={price(i.item, i.name(), i.stop(game))} />
        ))}
      </View>

      <Head title={tr('Companions')} />
      <Text style={ts.body}>{tr('One of them can stand by you in the fight.')}</Text>
      <View ref={spot('friends')} style={s.list}>
        {PETS.map(p => (
          <Row
            key={p}
            art={<Friend name={p} width={50} />}
            title={cap(tr(p))}
            text={petSays(p)}
            right={mine(p) ? <Chip label={pet === p ? tr('With you') : tr('Call')} role="checkbox" a11y={tr`${cap(tr(p))} walks with you`} on={pet === p} onPress={() => onPet(pet === p ? '' : p)} /> : price(p, cap(tr(p)))}
          />
        ))}
      </View>

      <Head title={tr('Your colour')} />
      <View style={s.leds} accessibilityRole="radiogroup">
        {LEDS.map(l => {
          const own = mine(l), on = l === led, cost = l === 'amber' ? 0 : PRICES[l], [ink] = LED_INK[l];
          return (
            <Press
              key={l}
              onPress={() => (own ? onLed(l) : onBuy(l as Item))}
              disabled={!own && game.gold < cost}
              style={[s.led, !own && game.gold < cost && s.dim]}
              scale={0.9}
              accessibilityRole="radio"
              aria-checked={on}
              accessibilityLabel={own ? cap(tr(l)) : tr`${cap(tr(l))}, buy for ${cost} gold`}
            >
              <View style={[s.bulb, { backgroundColor: ink }, on && s.bulbOn]} />
              <Text style={s.name} numberOfLines={1}>{cap(tr(l))}</Text>
              <Text style={[ts.small, !own && s.gold]}>{on ? tr('On') : own ? tr('Yours') : cost}</Text>
            </Press>
          );
        })}
      </View>
    </Screen>
  );
}

const makeStyles = () => StyleSheet.create({
  dim: { opacity: 0.45 },
  list: { marginTop: 10 },
  leds: { flexDirection: 'row', marginTop: 8 },
  led: { flex: 1, alignItems: 'center', gap: 3, paddingVertical: 6 },
  bulb: { width: 46, height: 46, borderRadius: 23, marginBottom: 6, borderWidth: 4, borderColor: C.bg },
  bulbOn: { borderColor: C.ink },
  name: { fontFamily: F.big, fontSize: 13, lineHeight: 18, color: C.ink },
  gold: { fontFamily: F.bold, color: C.ink },
});
let s = makeStyles();
onPaint(() => (s = makeStyles()));

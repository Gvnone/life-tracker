import { StyleSheet, Text, View } from 'react-native';
import { ITEM_ART, PET_ART } from '../art';
import { Dots } from '../board';
import { BOMB_HIT, type Buy, type Game, type Item, LEDS, MAX_TOKENS, PETS, POTION_HP, PRICES } from '../habits';
import { alpha, C, F, type Led, LED_INK, onPaint } from '../theme';
import { cap, Chip, Head, Press, Price, Row, Screen, spot, ts } from '../ui';

export type Pet = (typeof PETS)[number];
// What each thing does, and why you can't use it right now if that is so.
const ITEMS: { item: Item; name: string; says: (g: Game) => string; stop: (g: Game) => string | false }[] = [
  { item: 'potion', name: 'Potion', says: () => `Heals ${POTION_HP} HP right away`, stop: g => g.hp >= g.max && 'Your HP is full' },
  { item: 'token', name: 'Rest token', says: g => `Covers one missed day${g.tokens ? `\nYou hold ${g.tokens}` : ''}`, stop: g => g.tokens >= MAX_TOKENS && `You hold ${MAX_TOKENS}, the most you can carry` },
  { item: 'scroll', name: 'XP scroll', says: () => 'Double XP for today', stop: g => g.scroll && 'Today’s habits give double XP' },
  { item: 'bomb', name: 'Bomb', says: () => `Takes ${BOMB_HIT} HP off the boss`, stop: g => (!g.boss.max ? 'There is no boss this week' : g.boss.won && 'The boss is already beaten') },
];
const PET_SAYS: Record<Pet, string> = { slime: 'Bounces along', cat: 'Goes where it likes', owl: 'Stays up with you', dragon: 'Still small' };

type Props = { game: Game; bought: Buy[]; led: Led; pet: Pet | ''; onBuy: (item: Item) => void; onLed: (led: Led) => void; onPet: (pet: Pet | '') => void };
// What gold buys: help for a bad day, a companion, and other colours for your lights.
export function Shop({ game, bought, led, pet, onBuy, onLed, onPet }: Props) {
  const mine = (item: string) => item === 'amber' || bought.some(b => b.item === item);
  const price = (item: Item, name: string, stop?: string | false) => (
    <Price
      price={PRICES[item]}
      disabled={!!stop || game.gold < PRICES[item]}
      label={`Buy ${name} for ${PRICES[item]} gold${stop ? `. ${stop}` : game.gold < PRICES[item] ? `. You need ${PRICES[item] - game.gold} more` : ''}`}
      onPress={() => onBuy(item)}
    />
  );
  return (
    <Screen>
      <Text style={ts.title} accessibilityRole="header">Spend your gold</Text>
      <Text style={ts.body}>Earned with quests, bosses and perfect weeks.</Text>

      <View ref={spot('items')} style={s.list}>
        {ITEMS.map(i => (
          <Row key={i.item} art={<Dots art={ITEM_ART[i.item]} height={40} unlit={false} />} title={i.name} text={i.stop(game) || i.says(game)} right={price(i.item, i.name, i.stop(game))} />
        ))}
      </View>

      <Head title="Companions" />
      <Text style={ts.body}>One of them can walk with you on the board.</Text>
      <View ref={spot('friends')} style={s.list}>
        {PETS.map(p => (
          <Row
            key={p}
            art={<Dots art={PET_ART[p]} height={34} unlit={false} />}
            title={cap(p)}
            text={PET_SAYS[p]}
            right={mine(p) ? <Chip label={pet === p ? 'With you' : 'Call'} role="checkbox" a11y={`${cap(p)} walks with you`} on={pet === p} onPress={() => onPet(pet === p ? '' : p)} /> : price(p, `the ${p}`)}
          />
        ))}
      </View>

      <Head title="Light colour" />
      <View style={s.leds} accessibilityRole="radiogroup">
        {LEDS.map(l => {
          const own = mine(l), on = l === led, cost = l === 'amber' ? 0 : PRICES[l], [ink, deep] = LED_INK[l];
          return (
            <Press
              key={l}
              onPress={() => (own ? onLed(l) : onBuy(l as Item))}
              disabled={!own && game.gold < cost}
              style={[s.led, !own && game.gold < cost && s.dim]}
              scale={0.9}
              accessibilityRole="radio"
              aria-checked={on}
              accessibilityLabel={`${cap(l)}${own ? '' : `, buy for ${cost} gold`}`}
            >
              <View style={[s.bulb, { backgroundColor: own ? ink : deep, boxShadow: on ? `0 0 24px ${alpha(ink, 0.75)}` : 'none' }, on && s.bulbOn]} />
              <Text style={ts.label}>{cap(l)}</Text>
              <Text style={[ts.small, !own && s.gold]}>{on ? 'On' : own ? 'Yours' : cost}</Text>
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
  bulb: { width: 46, height: 46, borderRadius: 23, marginBottom: 8, borderWidth: 3, borderColor: 'transparent' },
  bulbOn: { borderColor: C.ink },
  gold: { fontFamily: F.semi, color: C.gold },
});
let s = makeStyles();
onPaint(() => (s = makeStyles()));

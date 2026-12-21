import { StyleSheet, Text, View } from 'react-native';
import { BOSS_GOLD, type Buy, type Game, LEDS, MAX_HP, MAX_TOKENS, POTION_HP, PRICES, QUEST_GOLD } from '../habits';
import { alpha, C, F, type Led, LED_INK, onPaint } from '../theme';
import { Card, Coin, Head, Press, Screen, Sprite, Title, ts } from '../ui';

type Props = { game: Game; bought: Buy[]; led: Led; onBuy: (item: 'potion' | 'token') => void; onLed: (led: Led) => void };
const cap = (w: string) => w[0].toUpperCase() + w.slice(1);

// Gold buys potions, rest tokens and LED colours for the whole app.
export function Shop({ game, bought, led, onBuy, onLed }: Props) {
  return (
    <Screen>
      <Title kicker="Spend your gold" title="Shop" />
      <Card style={s.purse}>
        <Coin size={34} />
        <View style={s.grow} accessible accessibilityLabel={`${game.gold} gold`}>
          <Text style={s.gold}>{game.gold}</Text>
          <Text style={ts.small}>gold</Text>
        </View>
        <Text style={[ts.small, s.earn]}>+{QUEST_GOLD} G a daily quest{'\n'}+{BOSS_GOLD} G a boss HP</Text>
      </Card>
      <Ware
        art="Potion"
        name="Potion"
        note={`+${POTION_HP} HP right away. You have ${game.hp} / ${MAX_HP}.`}
        price={PRICES.potion}
        gold={game.gold}
        full={game.hp >= MAX_HP}
        onBuy={() => onBuy('potion')}
      />
      <Ware
        art="Rest token"
        name="Rest token"
        note={`Used by itself when a day ends with habits undone: no damage, and your streaks go on. You hold ${game.tokens} / ${MAX_TOKENS}.`}
        price={PRICES.token}
        gold={game.gold}
        full={game.tokens >= MAX_TOKENS}
        onBuy={() => onBuy('token')}
      />
      <Card>
        <Head title="LED colour" right="Repaints the app" />
        <View style={s.leds}>
          {LEDS.map(l => {
            const owned = l === 'amber' || bought.some(b => b.item === l), price = l === 'amber' ? 0 : PRICES[l], [light] = LED_INK[l];
            const short = !owned && game.gold < price, on = led === l;
            return (
              <Press
                key={l}
                onPress={() => onLed(l)}
                disabled={short}
                scale={0.94}
                style={[s.led, on && { borderColor: light, backgroundColor: alpha(light, 0.08) }, short && s.dim]}
                accessibilityRole={owned ? 'radio' : 'button'}
                aria-checked={owned ? on : undefined}
                accessibilityLabel={owned ? `${l} LED` : `Buy the ${l} LED for ${price} gold`}
              >
                <View style={[s.swatch, { backgroundColor: light, boxShadow: `0 0 ${on ? 16 : 6}px ${alpha(light, on ? 0.9 : 0.35)}` }]} />
                <Text style={[s.ledName, on && { color: light }]}>{cap(l)}</Text>
                <Text style={s.ledState}>{on ? 'In use' : owned ? 'Owned' : `${price} G`}</Text>
              </Press>
            );
          })}
        </View>
        <Text style={ts.small}>A colour you bought stays yours.</Text>
      </Card>
    </Screen>
  );
}

type WareProps = { art: string; name: string; note: string; price: number; gold: number; full: boolean; onBuy: () => void };
function Ware({ art, name, note, price, gold, full, onBuy }: WareProps) {
  const off = full || gold < price;
  return (
    <Card style={s.ware}>
      <View style={s.art}>
        <Sprite name={art} size={44} />
      </View>
      <View style={[s.grow, s.wareText]}>
        <Text style={ts.name}>{name}</Text>
        <Text style={ts.small}>{note}</Text>
      </View>
      <Press
        onPress={onBuy}
        disabled={off}
        scale={0.92}
        style={[s.price, off && s.dim]}
        accessibilityRole="button"
        accessibilityLabel={full ? `${name}, full` : `Buy ${name.toLowerCase()} for ${price} gold`}
      >
        {!full && <Coin size={12} />}
        <Text style={s.priceText}>{full ? 'Full' : price}</Text>
      </Press>
    </Card>
  );
}

const makeStyles = () => StyleSheet.create({
  grow: { flex: 1 },
  dim: { opacity: 0.4 },
  purse: { flexDirection: 'row', alignItems: 'center', gap: 14, borderColor: alpha(C.gold, 0.25), boxShadow: `0 10px 36px ${alpha(C.gold, 0.08)}` },
  gold: { fontFamily: F.dot, fontSize: 38, lineHeight: 42, color: C.gold, textShadowColor: alpha(C.gold, 0.5), textShadowRadius: 12, textShadowOffset: { width: 0, height: 0 } },
  earn: { textAlign: 'right' },
  ware: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  art: { padding: 8, borderRadius: 16, backgroundColor: C.bg, borderWidth: 1, borderColor: C.line },
  wareText: { gap: 3 },
  price: {
    minWidth: 70, height: 42, paddingHorizontal: 12, borderRadius: 14, flexDirection: 'row', gap: 6, alignItems: 'center', justifyContent: 'center',
    backgroundColor: C.led, boxShadow: `0 6px 18px ${alpha(C.led, 0.25)}`,
  },
  priceText: { fontFamily: F.bold, fontSize: 15, color: C.ledInk },
  leds: { flexDirection: 'row', gap: 6 },
  led: { flex: 1, minWidth: 0, alignItems: 'center', gap: 6, paddingVertical: 12, borderRadius: 16, borderWidth: 1, borderColor: C.line, backgroundColor: C.raised },
  swatch: { width: 18, height: 18, borderRadius: 9 },
  ledName: { fontFamily: F.semi, fontSize: 12, color: C.ink },
  ledState: { fontFamily: F.medium, fontSize: 11, color: C.ink3 },
});
let s = makeStyles();
onPaint(() => (s = makeStyles()));

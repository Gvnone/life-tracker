import { memo } from 'react';
import { View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { type Art, icon, type IconArt } from './art';
import { foe, FOES, FRIENDS, type Mark, pal, shadow } from './ink';
import { C } from './theme';

const Marks = ({ marks, width, high, wide = 100 }: { marks: Mark[]; width: number; high: number; wide?: number }) => (
  <View pointerEvents="none">
    <Svg width={width} height={(width * high) / wide} viewBox={`0 0 ${wide} ${high}`}>
      {marks.map((m, i) => <Path key={i} d={m.d} fill={m.fill ?? 'none'} stroke={m.stroke} strokeWidth={m.width} strokeLinecap="round" />)}
    </Svg>
  </View>
);
// A boss, small. One you haven't met only shows its eyes.
export const Foe = memo(function Foe({ name, width, met }: { name: string; width: number; met: boolean }) {
  return <Marks marks={met ? foe(name, 100, { cols: 42 }) : shadow(name, 100, C.raised, C.red, 42)} width={width} high={118} />;
});
export const Friend = memo(function Friend({ name, width }: { name: string; width: number }) {
  return <Marks marks={pal(FRIENDS[name], 100, 1, { cols: 34 })} width={width} high={100} />;
});

// Pixel art in one colour: the lighter a spot, the larger its dot.
export const Dots = memo(function Dots({ art, height, color = C.ink }: { art: Art; height: number; color?: string }) {
  const w = art.rows[0].length, h = art.rows.length, size = new Map<number, string>();
  art.rows.forEach((row, y) => [...row].forEach((ch, x) => {
    const c = art.ink[ch];
    if (!c) return;
    const light = (0.3 * parseInt(c.slice(1, 3), 16) + 0.59 * parseInt(c.slice(3, 5), 16) + 0.11 * parseInt(c.slice(5, 7), 16)) / 255, r = Math.round((0.4 + 0.65 * light) * 10) / 10;
    size.set(r, `${size.get(r) ?? ''}M${x + 0.5} ${y + 0.5}h.01`);
  }));
  return <Marks marks={[...size].map(([width, d]) => ({ d, stroke: color, width }))} width={(height * w) / h} high={h} wide={w} />;
});
export const Pic = memo(function Pic({ name, size, color }: { name: string; size: number; color?: string }) {
  return <Dots art={icon(name as IconArt)} height={size} color={color} />;
});

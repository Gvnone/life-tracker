import Ionicons from '@expo/vector-icons/Ionicons';
import { type ComponentProps, memo, useEffect, useRef } from 'react';
import { View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { foe, friend, type Mark, mix, shadow } from './figures';
import { type IconArt, ICONS } from './presets';
import { put } from './stage';
import { C, NATIVE } from './theme';

export const Icon = Ionicons;
export type IconName = ComponentProps<typeof Ionicons>['name'];

// A figure drawn 100 wide, small. On the web it is painted at once: a page of bosses would be a thousand elements.
function Small({ make, width, high }: { make: () => Mark[]; width: number; high: number }) {
  const el = useRef<HTMLCanvasElement>(null), height = (width * high) / 100, k = width / 108; // 4 around it for the rim
  useEffect(() => {
    if (NATIVE) return;
    const canvas = el.current!, c = canvas.getContext('2d')!, dots = Math.min(3, devicePixelRatio || 1);
    Object.assign(canvas, { width: width * dots, height: height * dots });
    c.setTransform(k * dots, 0, 0, k * dots, 4 * k * dots, 4 * k * dots);
    put(c, make());
  }, [make, width, height, k]);
  if (!NATIVE) return <canvas ref={el} style={{ width, height, display: 'block', pointerEvents: 'none' }} />;
  return (
    <Svg width={width} height={height} viewBox={`-4 -4 108 ${(108 * high) / 100}`} pointerEvents="none">
      {make().map((m, i) => <Path key={i} d={m.d} fill={m.fill ?? 'none'} stroke={m.stroke} strokeWidth={m.width} strokeLinejoin="round" />)}
    </Svg>
  );
}
// A boss. One you haven't met only shows its eyes.
export const Foe = memo(function Foe({ name, width, met }: { name: string; width: number; met: boolean }) {
  return <Small make={() => (met ? foe(name, 100) : shadow(name, 100, C.line, C.ink3))} width={width} high={118} />;
});
export const Friend = memo(function Friend({ name, width }: { name: string; width: number }) {
  return <Small make={() => friend(name, 100)} width={width} high={100} />;
});

// An icon on a round patch of its own colour. A save file can hold any name, so an unknown one is a star.
export const Badge = ({ name, color, size = 44 }: { name: string; color: string; size?: number }) => (
  <View style={{ width: size, height: size, borderRadius: size / 2, alignItems: 'center', justifyContent: 'center', backgroundColor: mix(color, 0.24, C.bg) }}>
    <Icon name={ICONS[name as IconArt] ?? (name in Icon.glyphMap ? (name as IconName) : 'star')} size={Math.round(size * 0.52)} color={color} />
  </View>
);

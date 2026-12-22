import { memo, useEffect, useReducer, useRef } from 'react';
import { type GestureResponderEvent, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { type Art, icon, type IconArt, widthOf } from './art';
import { draw, H, mix, type Panel, panel, strokes, W } from './scene';
import { C, motion } from './theme';

// A colour bright enough to light up its surroundings.
const shines = (c: string) => 0.3 * parseInt(c.slice(1, 3), 16) + 0.59 * parseInt(c.slice(3, 5), 16) + 0.11 * parseInt(c.slice(5, 7), 16) > 84;

// The LEDs that are off: they never change, so they are drawn once.
const Unlit = memo(function Unlit({ w, h, width }: { w: number; h: number; width: number }) {
  const d = Array.from({ length: w * h }, (_, i) => `M${(i % w) + 0.5} ${Math.floor(i / w) + 0.5}h.01`).join('');
  return (
    <Svg width={width} height={(width * h) / w} viewBox={`0 0 ${w} ${h}`}>
      <Path d={d} stroke={C.off} strokeWidth={0.7} strokeLinecap="round" />
    </Svg>
  );
});

// The ones that are on: a dot each, and a soft halo around the bright ones.
function Lit({ p, width }: { p: Panel; width: number }) {
  const lit = strokes(p);
  return (
    <Svg width={width} height={(width * p.h) / p.w} viewBox={`0 0 ${p.w} ${p.h}`} style={{ position: 'absolute', top: 0, left: 0 }}>
      {lit.filter(([c]) => shines(c)).map(([c, d]) => <Path key={`${c}+`} d={d} stroke={c} strokeOpacity={0.18} strokeWidth={1.9} strokeLinecap="round" />)}
      {lit.map(([c, d]) => <Path key={c} d={d} stroke={c} strokeWidth={0.8} strokeLinecap="round" />)}
    </Svg>
  );
}

// What the board shows: a picture for any moment, and until when something is happening that needs every frame.
export type Show = { id: string; draw: (t: number) => Panel; until: number };
export const WIPE_MS = 280;

type Props = { show: Show; width: number; label: string; onTouch?: (x: number, y: number) => void };
export function Board({ show, width, label, onTouch }: Props) {
  const [, tick] = useReducer((n: number) => n + 1, 0);
  const now = useRef(show), last = useRef<{ id: string; p: Panel } | null>(null), wipe = useRef<{ from: Panel; at: number } | null>(null);
  now.current = show;

  // A new picture sweeps in from the left behind a bright column, like a real board loading its next page.
  const t = motion.calm ? Math.max(Date.now(), show.until) : Date.now(); // with reduced motion you only see how it ends
  let p = show.draw(t);
  if (last.current && last.current.id !== show.id && !motion.calm) wipe.current = { from: last.current.p, at: t };
  if (wipe.current) {
    const { from, at } = wipe.current, edge = Math.round(((t - at) / WIPE_MS) * (W + 2)), next = p;
    if (edge > W) wipe.current = null;
    else p = { ...next, px: next.px.map((c, i) => (i % W < edge ? c : i % W === edge ? mix(C.led, 0.8) : from.px[i])) };
  }
  last.current = { id: show.id, p };

  useEffect(() => {
    let frame = 0, then = 0;
    const loop = (at: number) => {
      frame = requestAnimationFrame(loop);
      // 25 pictures a second while something happens, 8 while everyone just breathes: easy on the battery.
      if (motion.calm || at - then < (wipe.current || Date.now() < now.current.until ? 40 : 125)) return;
      then = at;
      tick();
    };
    frame = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(frame);
  }, []);

  const touch = (e: GestureResponderEvent) => onTouch?.(Math.floor((e.nativeEvent.locationX / width) * W), Math.floor((e.nativeEvent.locationY / width) * W));
  return (
    <View
      style={{ width, height: (width * H) / W }}
      accessible
      accessibilityRole="image"
      accessibilityLabel={label}
      onStartShouldSetResponder={() => !!onTouch}
      onMoveShouldSetResponder={() => !!onTouch}
      onResponderTerminationRequest={() => false}
      onResponderGrant={touch}
      onResponderMove={touch}
    >
      {/* Touches pass through the drawing, so their position is always measured from the board itself. */}
      <View pointerEvents="none">
        <Unlit w={W} h={H} width={width} />
        <Lit p={p} width={width} />
      </View>
    </View>
  );
}

type DotsProps = { art: Art; height: number; dim?: number; shadow?: string; unlit?: boolean };
// A still LED picture. `dim` turns its light down (0 to 1), `shadow` shows only its shape in one colour.
export const Dots = memo(function Dots({ art, height, dim = 1, shadow, unlit = true }: DotsProps) {
  const w = widthOf(art), h = art.rows.length, p = panel(w, h), width = (height * w) / h;
  draw(p, art, 0, 0, { tint: shadow ? () => shadow : dim < 1 ? c => mix(c, dim) : undefined });
  return (
    <View style={{ width, height }} pointerEvents="none">
      {unlit && <Unlit w={w} h={h} width={width} />}
      <Lit p={p} width={width} />
    </View>
  );
});

// One of the 11 by 11 icons in a colour.
export const LedIcon = memo(function LedIcon({ name, color, size, dim, unlit }: { name: string; color: string; size: number; dim?: number; unlit?: boolean }) {
  return <Dots art={icon(name as IconArt, color)} height={size} dim={dim} unlit={unlit} />;
});

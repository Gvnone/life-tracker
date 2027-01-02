import { useEffect, useReducer } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Badge } from '../pics';
import { type Habit, timeLeft, type Timer } from '../habits';
import { tr } from '../lang';
import { sound, stayAwake } from '../phone';
import { guess } from '../presets';
import { C, F, HUE } from '../theme';
import { Button, plural, Sheet, ts, Way } from '../ui';

type Props = { habit: Habit; timer: Timer | null; other?: string; today: string; onTimer: (t: Timer | null) => void; onDone: () => void; onClose: () => void };

// The timer of a habit. App keeps the time, so it goes on when you close this, and ticks the habit at the end.
export function Countdown({ habit: h, ...rest }: Props) {
  return (
    <Sheet title={h.name} onClose={rest.onClose} left={<Badge name={h.icon ?? guess(h.name).icon} color={HUE[h.stat]} />}>
      {close => <Clock habit={h} {...rest} close={close} />}
    </Sheet>
  );
}

function Clock({ habit: h, timer, other, today, onTimer, onDone, close }: Props & { close: () => void }) {
  const [, tick] = useReducer((n: number) => n + 1, 0), running = timer?.since !== undefined, done = h.done.includes(today);
  useEffect(() => {
    if (!running) return;
    const t = setInterval(tick, 250), rest = stayAwake();
    return () => {
      clearInterval(t);
      rest();
    };
  }, [running]);
  useEffect(() => {
    if (done) close(); // the blow lands on the page behind this
  }, [done, close]);

  const all = h.minutes! * 60_000, now = Date.now(), left = timer ? timeLeft(timer, now) : all, seconds = Math.ceil(left / 1000);
  const go = () => {
    sound('bell'); // an iPhone only plays a sound later on if you started it with a tap once
    onTimer({ id: h.id, day: today, left, since: Date.now() });
  };
  return (
    <View style={s.all}>
      <Text style={s.time} accessibilityRole="timer" accessibilityLabel={tr`${plural(Math.ceil(left / 60_000), 'minute')} left`}>
        {Math.floor(seconds / 60)}:{String(seconds % 60).padStart(2, '0')}
      </Text>
      <Way value={all - left} max={all} style={s.way} />
      <Text style={[ts.small, s.hint]}>
        {running ? tr('Leave this open and the screen stays on, so you hear the bell. The time also goes on when you lock your phone or close the app.')
          : other ? tr`This stops the timer of ${other}.` : tr('When the time is up, the habit ticks itself.')}
      </Text>
      <View style={s.pair}>
        {running ? <Button label={tr('Pause')} icon="pause" onPress={() => onTimer({ ...timer!, left, since: undefined })} style={s.half} />
          : <Button label={timer ? tr('Go on') : tr('Start')} icon="play" onPress={go} style={s.half} />}
        {timer ? <Button kind="ghost" label={tr('Stop')} a11y={tr('Stop the timer')} onPress={() => onTimer(null)} style={s.half} />
          : <Button kind="ghost" label={tr('Just tick it')} onPress={onDone} style={s.half} />}
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  all: { alignItems: 'center', gap: 16 },
  time: { fontFamily: F.big, fontSize: 92, lineHeight: 104, letterSpacing: -3, color: C.ink },
  way: { alignSelf: 'stretch', height: 16, borderRadius: 8 },
  hint: { textAlign: 'center' },
  pair: { flexDirection: 'row', gap: 8, marginTop: 8, alignSelf: 'stretch' },
  half: { flex: 1 },
});

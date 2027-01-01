// What the phone itself does: buzzing, sounds and evening reminders. Nothing here may ever break the app.
import { type AudioPlayer, createAudioPlayer, setAudioModeAsync } from 'expo-audio';
import * as Haptics from 'expo-haptics';
import { Linking, LogBox, Platform, Share } from 'react-native';
import { type Habit, reminders, todayKey } from './habits';
import { tr } from './lang';
import { NATIVE } from './theme';

// The web version, opened from the phone's Home Screen or in a browser tab on a phone.
const installed = !NATIVE && matchMedia('(display-mode: standalone)').matches;
export const touch = !NATIVE && matchMedia('(pointer: coarse)').matches;
export const inTab = touch && !installed;
if (!NATIVE) {
  if (!__DEV__) navigator.serviceWorker?.register('/sw.js').catch(() => {}); // public/sw.js keeps the app for offline use
  if (installed) navigator.storage?.persist?.().catch(() => {}); // a full phone shouldn't clear your habits
  // On an iPhone: mix with your music, and stay quiet when the phone is on silent.
  const { audioSession } = navigator as { audioSession?: { type: string } };
  if (audioSession) audioSession.type = 'ambient';
}

// Saves a backup's text or a picture as a file, or hands it to the phone's share menu. False when you closed that menu.
export async function saveFile(name: string, data: string | Blob) {
  if (NATIVE) return (await Share.share({ message: data as string })).action !== Share.dismissedAction; // pictures are for the web only
  const file = new File([data], name, { type: typeof data === 'string' ? 'text/plain' : data.type }), link = document.createElement('a');
  // Only iPhones have `standalone`: an app on the Home Screen can't download there, but its share menu has "Save to Files".
  // A picture goes to that menu on every phone, because it is for a chat or a story.
  if (('standalone' in navigator || (touch && typeof data !== 'string')) && navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file] });
      return true;
    } catch (e) {
      if ((e as Error).name === 'AbortError') return false;
      throw e;
    }
  }
  link.href = URL.createObjectURL(file);
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 60_000);
  return true;
}
// The text of a file you choose, '' if it can't be a backup, or null if you choose none. Only on the web.
export const openFile = () =>
  new Promise<string | null>(done => {
    const input = document.createElement('input'), end = (text: string | null) => {
      input.remove();
      done(text);
    };
    input.type = 'file';
    input.accept = '.txt,text/plain';
    input.hidden = true;
    input.oncancel = () => end(null);
    input.onchange = () => {
      const file = input.files?.[0];
      if (!file) end(null);
      else if (file.size > 20_000_000) end('');
      else file.text().then(end, () => end(''));
    };
    document.body.append(input); // Safari may forget one that isn't on the page
    input.click();
  });

const MAIL = 'mailto:contact@duulga.dev?subject=Life%20tracker';
export const writeUs = async () => void (NATIVE ? await Linking.openURL(MAIL) : location.assign(MAIL));

const { ImpactFeedbackStyle: Hit, NotificationFeedbackType: Note } = Haptics;
const BUZZ = {
  tap: () => Haptics.selectionAsync(),
  light: () => Haptics.impactAsync(Hit.Light),
  blow: () => Haptics.impactAsync(Hit.Medium),
  heavy: () => Haptics.impactAsync(Hit.Heavy),
  good: () => Haptics.notificationAsync(Note.Success),
  hurt: () => Haptics.notificationAsync(Note.Warning),
  bad: () => Haptics.notificationAsync(Note.Error),
};
export const buzz = (how: keyof typeof BUZZ) => void (NATIVE && BUZZ[how]().catch(() => {}));

// Short, hard sounds, made by assets/sfx/make.mjs. They mix with music, and stay quiet when the phone is on silent.
const SFX = {
  tick1: require('./assets/sfx/tick1.wav'), tick2: require('./assets/sfx/tick2.wav'), tick3: require('./assets/sfx/tick3.wav'),
  tick4: require('./assets/sfx/tick4.wav'), tick5: require('./assets/sfx/tick5.wav'), tick6: require('./assets/sfx/tick6.wav'),
  hit: require('./assets/sfx/hit.wav'), crit: require('./assets/sfx/crit.wav'), clear: require('./assets/sfx/clear.wav'),
  fanfare: require('./assets/sfx/fanfare.wav'), coin: require('./assets/sfx/coin.wav'), hurt: require('./assets/sfx/hurt.wav'), ko: require('./assets/sfx/ko.wav'),
  bell: require('./assets/sfx/bell.wav'),
};
export type Sfx = keyof typeof SFX;
// Every tick of the day sounds a step higher than the one before.
export const tickSound = (nth: number) => `tick${Math.max(1, Math.min(6, nth))}` as Sfx;
let players: Partial<Record<Sfx, AudioPlayer>> | null = null, muted = false;
export function mute(off: boolean) {
  muted = off;
  if (off || players) return;
  players = {};
  try {
    setAudioModeAsync({ playsInSilentMode: false, interruptionMode: 'mixWithOthers' }).catch(() => {});
    for (const k of Object.keys(SFX) as Sfx[]) players[k] = createAudioPlayer(SFX[k]);
  } catch {
    // no sound on this device: the app works the same without it
  }
}
export function sound(name: Sfx) {
  if (muted) return;
  try {
    const p = players?.[name];
    p?.seekTo(0).catch(() => {});
    p?.play();
  } catch {
    // a sound that can't play is never worth an error
  }
}

// Keeps the screen on, so you can hear the end of a timer, until you call what it returns.
// shortcut: only on the web, and `expo start` does it on a phone; a real phone build needs expo-keep-awake.
export function stayAwake() {
  if (NATIVE || !navigator.wakeLock) return () => {};
  let on = true, lock: WakeLockSentinel | undefined;
  const ask = async () => { // the browser takes it back whenever the page is out of sight
    if (document.hidden) return;
    try {
      const got = await navigator.wakeLock.request('screen');
      if (on) lock = got;
      else await got.release();
    } catch {
      // a low battery may refuse it: the timer goes on without
    }
  };
  ask();
  document.addEventListener('visibilitychange', ask);
  return () => {
    on = false;
    document.removeEventListener('visibilitychange', ask);
    lock?.release().catch(() => {});
  };
}

export const HOURS = [19, 20, 21, 22]; // the evening reminder's choices
const CHANNEL = 'reminders'; // Android files notifications under a channel
// Loaded only once a reminder needs it: importing it warns in Expo Go even though local reminders work there
// (only server push doesn't), and the web has no local notifications at all.
const notifications = () => import('expo-notifications');
LogBox.ignoreLogs(['not fully supported in Expo Go', 'unavailable in Expo Go']);

// A web page can't set an alarm, so a small server (api/) rings at the hour. It only learns which days still have something open:
// the words wait on this phone, where public/sw.js shows them. On an iPhone this exists only on the Home Screen.
export const canRemind = NATIVE || (!__DEV__ && 'PushManager' in window && 'serviceWorker' in navigator);
const PUSH = 'push.v1'; // the key this phone signs its reminders with, and what the server was last told
// The hour the server last agreed to: a change that fails leaves the reminder there.
export const ringsAt = (): number | null => JSON.parse(JSON.parse(localStorage.getItem(PUSH) ?? '{}').told ?? '{}').hour ?? null;
async function ring(habits: Habit[], hour: number | null) {
  await navigator.serviceWorker.register('/sw.js'); // fails here instead of waiting below for one that never comes
  const { pushManager } = await navigator.serviceWorker.ready;
  let { key, told } = JSON.parse(localStorage.getItem(PUSH) ?? '{}') as { key?: JsonWebKey; told?: string }, sub = await pushManager.getSubscription();
  const tell = async (news: object) => {
    const body = JSON.stringify({ endpoint: sub?.endpoint, ...news });
    if (body === told) return;
    const { ok, status } = await fetch('/api/remind', { method: 'POST', body });
    if (!ok) throw new Error(`reminder ${status}`);
    localStorage.setItem(PUSH, JSON.stringify({ key, told: body }));
  };
  if (hour === null) {
    if (sub) await tell({ days: [] }).catch(() => {}); // offline: the server finds out when it next rings
    await sub?.unsubscribe();
    localStorage.removeItem(PUSH);
    await caches.delete('reminders');
    return;
  }
  if (!sub || !key) {
    await sub?.unsubscribe();
    const pair = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify']);
    const { x, y, d } = await crypto.subtle.exportKey('jwk', pair.privateKey);
    sub = await pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: await crypto.subtle.exportKey('raw', pair.publicKey) });
    key = { x, y, d };
    localStorage.setItem(PUSH, JSON.stringify({ key }));
  }
  // From midnight on, so that today's words are still there when it rings a little late.
  const evenings = reminders(habits, new Date(`${todayKey()}T00:00`), hour).map(({ at, ...words }) => [todayKey(at), words] as const);
  const done = { title: tr('Nothing left for today'), body: tr('Everything that was due is done.') };
  await (await caches.open('reminders')).put('/reminders', new Response(JSON.stringify({ days: Object.fromEntries(evenings), done })));
  await tell({ key, hour, zone: Intl.DateTimeFormat().resolvedOptions().timeZone, days: evenings.map(([day]) => day) });
}

async function plan(habits: Habit[], hour: number | null) {
  const N = await notifications();
  await N.cancelAllScheduledNotificationsAsync();
  if (hour === null) return;
  for (const r of reminders(habits, new Date(), hour)) {
    await N.scheduleNotificationAsync({
      content: { title: r.title, body: r.body },
      trigger: { type: N.SchedulableTriggerInputTypes.DATE, date: r.at, channelId: CHANNEL },
    });
  }
}
// The reminders are planned again from scratch after every change, one update at a time so two quick ticks
// can't leave doubles behind. False when it didn't work; the next change or start tries again.
let planning = Promise.resolve(true), planned = !NATIVE && !!localStorage.getItem(PUSH);
export const planReminders = (habits: Habit[], hour: number | null) => {
  if (!canRemind || (hour === null && !planned)) return planning; // nothing to cancel yet
  planned = true;
  return (planning = planning.then(() => (NATIVE ? plan : ring)(habits, hour)).then(() => true, () => false));
};
export async function mayNotify() {
  try {
    if (!NATIVE) return (await Notification.requestPermission()) === 'granted';
    const N = await notifications();
    // Android 13 and up only asks once a channel exists.
    if (Platform.OS === 'android') {
      await N.setNotificationChannelAsync(CHANNEL, { name: tr('Daily quest reminder'), importance: N.AndroidImportance.DEFAULT });
    }
    return (await N.requestPermissionsAsync()).granted;
  } catch {
    return false;
  }
}

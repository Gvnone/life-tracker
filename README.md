# Life tracker

[![test](https://github.com/Gvnone/life-tracker/actions/workflows/test.yml/badge.svg)](https://github.com/Gvnone/life-tracker/actions/workflows/test.yml)

A habit tracker for your phone that plays like a role-playing game. You are the hooded fighter on the left: every habit you tick is a blow against the boss of the week, and every one you skip costs you HP at midnight. It all happens on a steppe under a sky that follows your clock, from sunrise to night, where every habit of the day is a flower that opens when you do it. Built with Expo and React Native in TypeScript, with no account and no server.

![The fight at dusk, a cleared day in the morning, how your habits are going, your hero with the tree that grows with the level, and the shop](docs/screens.png)

## How it plays

- **Daily quest:** finish everything that is due today for 25 XP, 10 gold and 20 HP. The days you do so in a row are your combo.
- **XP and levels:** a tick earns 10 XP, plus 1 for every day its streak has run (up to 10 more). Each level asks for a bit more than the last, and every 10 levels you rank up, from E through D, C, B and A to S at level 50.
- **The boss of the week:** every Monday brings one of ten, with 50 HP for each habit you do daily. A tick takes 10 HP off, or double if the habit trains the stat it is weak to. Beat it by Sunday for XP and gold.
- **HP:** you have 100. When a day ends, every habit left undone costs 10. At 0 you are knocked out: you lose 100 XP and start again with full HP.
- **Stats:** every habit trains one, and every stat level is a bonus: strength hits harder, agility dodges damage, vitality gives more HP, intelligence more XP and wisdom more gold. From level 5 your best stat makes you a Warrior, Ranger, Guardian, Mage or Sage, and doubles its bonus.
- **Perfect weeks and badges:** clear every quest from Monday to Sunday for 50 XP and 20 gold more. There are 15 badges, from First Step to Legend.
- **Shop:** potions, rest tokens that cover a missed day, double-XP scrolls, bombs, four companions that walk with you, and other colours for what you finish.

## What it tracks

- **Any rhythm:** every day, only on some weekdays, a few times a week on whichever days suit you, or counting up to a goal (8 glasses, 10,000 steps). A "3 times a week" habit costs nothing until every day left is needed. Changing the days never re-scores the past.
- **Habits to stop:** "No smoking" counts the days by itself, and you only tap when you slipped. A slip starts the count again but costs no HP, so being honest never hurts.
- **Workouts:** log sets, reps and weight as you go, with last time's numbers filled in. Finishing ticks the habit, a personal best hits the boss twice as hard, and every exercise shows its best and how it went over time.
- **A timer:** "Meditate 10 minutes" counts down in big numbers, rings a bell and ticks itself. The time goes on while the phone is locked or the app is closed.
- **Life happens:** ill or on holiday? Take a break from everything, also afterwards, and no streak is lost. Or pause one habit for a while. Finish one you are done with and it leaves your list but keeps its XP. Forgot to tick something? Pick the day and fill it in.
- **How it is going:** a flower for every day of the last year on which you finished everything, your last 30 days against the 30 before, your best and hardest weekday, and a calendar for every habit.
- **Reports:** last week on your first visit of a new one, or what happened while you were away.
- **A picture to share:** your week with your hero, the boss, a flower for every day and the XP it brought. It never names your habits (web version only).
- **Evening reminder:** a notification at the hour you pick, only on evenings when something is still open. In the web version a small server sends it; it never sees your habits.
- **A tour:** after your first habit, a short walk through every tab points out what everything does. Settings shows it again.
- **Backups:** everything lives on the phone only. Settings saves it as a text file and loads it again, also on another phone (in Expo Go: as text through the share menu). The weekly report asks for a new one when the last is two weeks old.
- **Reset:** Settings can also delete everything, to start over.
- **English and Mongolian:** it starts in Mongolian on a phone that is set to it, and you can switch on the first screen and in Settings.

## Run it

```bash
npm install
npx expo start
```

Scan the QR code with the Expo Go app (on iPhone, with the camera). Press `w` to open it in a browser instead.

### On the Home Screen, without an app store

```bash
npm run build
npx expo serve
```

`npm run build` puts the web version in `dist/`, ready for any static host with https. Open it on a phone, add it to the Home Screen, and it starts like an app and works without internet. It can't buzz; the rest is the same. The evening reminder also needs the two functions in [api](api), which run on Vercel without a database or any keys to set up.

## How it is built

- **The whole game is worked out from the ticked days and the purchases**, oldest first, every time something changes ([habits.ts](habits.ts)). Apart from your settings nothing else is saved, so unticking a day takes back exactly what it gave.
- **The fight has no image files.** The hero, the ten bosses and the companions are flat shapes in code ([figures.ts](figures.ts)), and so are the sky, the mountains, the flowers and the tree ([land.ts](land.ts)). One function of time draws the whole scene on a canvas ([stage.tsx](stage.tsx)), and the picture of your week uses the same one ([poster.ts](poster.ts)).
- **Fast, and then still:** everything that keeps its shape is drawn once and then only moved. A few seconds after the last tap the wind drops and nothing is drawn any more, which is easy on the battery.
- **The sounds, the app icon and the picture for shared links come from small scripts** without extra packages: `node assets/sfx/make.mjs` and `node assets/icons.mjs` make them again (the second one draws with Google Chrome on a Mac).
- **English is the key:** the texts stand in the code as `` tr`…` `` and [mn.ts](mn.ts) holds the Mongolian for each. A test reads the code and fails when a text has no translation, or a translation no text ([lang.test.mjs](lang.test.mjs)).
- **The web version works offline** through a small service worker ([public/sw.js](public/sw.js)); after each build, [offline.mjs](offline.mjs) tells it which files to keep.
- **The web version's evening reminder keeps the habits on the phone:** a daily timer at Vercel ([api/remind.mjs](api/remind.mjs)) only holds the phone's push address and the days with something open. When it goes off, [api/ring.mjs](api/ring.mjs) sends a push without any words, signed with a key the phone made for itself, and the service worker fills in the words the app left there.
- Everything has a label for screen readers, and with reduced motion on, the fight only shows how things end.

## Test

```bash
npm test
```

The same checks, a type check and a build of the web version run on GitHub on every push.

Fonts: [Rubik](https://fonts.google.com/specimen/Rubik) Black Italic for everything loud, [Mona Sans](https://fonts.google.com/specimen/Mona+Sans) by GitHub and [Onest](https://fonts.google.com/specimen/Onest) for Mongolian, all under the SIL Open Font License. Interface icons: Ionicons (MIT), through `@expo/vector-icons`.

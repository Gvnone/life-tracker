# Life tracker

[![test](https://github.com/Gvnone/life-tracker/actions/workflows/test.yml/badge.svg)](https://github.com/Gvnone/life-tracker/actions/workflows/test.yml)

A habit tracker for your phone that turns your days into a leveling game. Five tabs: Today (the daily quest with a countdown to midnight, and the week's boss), Habits (a 12-week dot grid per habit), Hero (level, rank, stats and titles), Shop and Settings, with your level, HP and gold always on top. It has the dark, amber-LED look of [duulga.dev](https://duulga.dev). Built with Expo and React Native in TypeScript.

## How it plays

- **XP:** every habit you tick earns 10 XP, plus 1 for every day its streak has run (up to +10).
- **Daily quest:** finish every habit due that day for a 25 XP bonus.
- **Days off:** give a habit days off (say, the gym only on Monday, Wednesday and Friday). On those days it isn't part of the quest, costs no HP and its streak waits; ticking it anyway still earns XP and hits the boss.
- **HP:** you have 100 HP. When a day ends, every due habit you left undone costs 10 HP; clearing the daily quest heals 20 right away. At 0 HP you are knocked out: you lose 100 XP and your HP fills up again.
- **Weekly boss:** every Monday a new boss appears with 5 HP for each habit (fewer for a habit with days off, and in your first week). Every tick that week hits it once; beat it by Sunday for 10 XP per HP. A habit added mid-week joins next week's fight.
- **Levels and ranks:** each level needs a bit more XP than the last; every 10 levels you rank up, from E through D, C, B and A to S at level 50.
- **Stats and class:** each habit trains one stat (STR, AGI, VIT, INT or WIS), which grows with every tick. From level 5 your top stat gives you a class: Warrior, Ranger, Guardian, Mage or Sage.
- **Titles:** First Step, Week Warrior, Quest Clearer, Boss Hunter, Iron Will, Centurion and Legend unlock as you go.
- **Gold and the shop:** a cleared daily quest earns 10 gold and a beaten boss 2 gold per HP. Spend it on a potion (+50 HP right away), a rest token (you can hold 2; when a day ends with habits undone it is used by itself: no damage, and your streaks go on) or a new LED colour for the screen (green, ice, rose or violet; amber is free).
- **Reports:** on the first visit of a new week you get last week's report (quests cleared, XP, gold, damage, the boss); after two days or more away, a report on what happened since your last visit.
- Level ups, rank ups, beaten bosses and knockouts take the whole screen; a cleared quest, a new title or damage taken pops up smaller; each tick's XP floats up from its button. Short 8-bit sounds go with them (off in Settings, and quiet when the phone is on silent), and on a phone it buzzes too.

It is still a habit tracker underneath: a dot grid of the last 12 weeks per habit (tap a past dot to fix a missed day), current and best streaks, habits you rename, give days off, move or delete with the pencil in Habits (or by holding a habit on Today), and everything saved on the phone (no account, no server). XP is worked out from the ticked days, so unticking a day takes its XP back.

**Reminder and save file:** pick a time in Settings and your phone reminds you that evening if the daily quest isn't cleared yet (a local notification from the phone itself, so it works in Expo Go). Export a save file through the share menu to keep your progress safe, and paste it back with Import on a new phone.

## Run it

```bash
npm install
npx expo start
```

Scan the QR code with the Expo Go app (on iPhone, with the camera). Press `w` to open it in a browser instead.

Fonts: [Hubot Sans](https://fonts.google.com/specimen/Hubot+Sans) and [Mona Sans](https://fonts.google.com/specimen/Mona+Sans) by GitHub, and [Doto](https://fonts.google.com/specimen/Doto), all under the SIL Open Font License, loaded with `@expo-google-fonts`. Icons: Ionicons (MIT), through `@expo/vector-icons`. The sounds are made from plain square and triangle waves by `assets/sfx/make.mjs` (`node assets/sfx/make.mjs` makes them again).

## Test

```bash
npm test
```

The same checks and a type check run on GitHub on every push.

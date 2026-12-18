# Life tracker

A habit tracker for your phone that turns your days into a leveling game. Built with Expo and React Native in TypeScript.

## How it plays

- **XP:** every habit you tick earns 10 XP, plus 1 for every day its streak has run (up to +10).
- **Daily quest:** finish every habit in a day for a 25 XP bonus.
- **Levels and ranks:** each level needs a bit more XP than the last; every 10 levels you rank up, from E through D, C, B and A to S at level 50.
- **Stats:** each habit trains one stat (STR, AGI, VIT, INT or WIS), which grows with every tick.
- **Titles:** First Step, Week Warrior, Quest Clearer, Iron Will, Centurion and Legend unlock as you go.
- A banner pops up for each tick, cleared quest, new title, level up and rank up.

It is still a habit tracker underneath: a dot grid of the last 12 weeks per habit (tap a past dot to fix a missed day), current and best streaks, and everything saved on the phone (no account, no server). XP is worked out from the ticked days, so unticking a day takes its XP back.

## Run it

```bash
npm install
npx expo start
```

Scan the QR code with the Expo Go app (on iPhone, with the camera). Press `w` to open it in a browser instead.

## Test

```bash
npm test
```

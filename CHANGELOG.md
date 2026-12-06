# Changelog

## 0.1.1

- Checks on EduGame Kit 0.4.0: they run once per pull request (not twice), a newer push stops the older run, a pull
  request that changes only documents skips the slow checks, and the game is also played on the Kolibri Games
  games page. The browser test uses the kit's `edugame.testing`.
- The README starts with links to play the game and to download it.
- Words players see: the writing style is noted at the top of `lang/en.json`.

## 0.1.0

- The first two levels: o'clock, and half past (with o'clock times mixed in). Each round is 10 questions that
  take turns to read the clock (choose from four answers) and set it (drag the hands, or use the keys).
- Clock help (coloured hands, minutes round the edge, the part of the hour gone by, and a few words after a
  wrong answer) until the learner knows the level, or as chosen in Options.
- A scoreboard per level and a total, in English and French.

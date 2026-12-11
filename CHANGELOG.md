# Changelog

## 0.1.1

- Checks on Edugame Kit 0.4.0: they run once per pull request (not twice), a newer push stops the older run, a pull
  request that changes only documents skips the slow checks, and the game is also played on the Edugame Hub
  games page. The browser test uses the kit's `edugame.testing`.
- The README starts with links to play the game and to download it.
- Words players see: the writing style is noted at the top of `lang/en.json`.
- Edugame Kit 0.5.1: the header's symbol buttons, the About panel (with new `about` words in English and French)
  and the text size choice in Options. The text grows with it (sizes in `rem`).
- Colours that are easier to see: the level and answer buttons have darker edges, the "Passed" badge and the green
  "right" text use darker green in the light theme, and badges in the dark theme have dark text.
- The README links to "Download WICK", and the zip has the LICENSE file.
- Edugame Kit 0.6.1 (was 0.5.1): the list of keys and About leave the page when they close. Kolibri Games is now
  Edugame Hub: the links and names say so.

## 0.1.0

- The first two levels: o'clock, and half past (with o'clock times mixed in). Each round is 10 questions that
  take turns to read the clock (choose from four answers) and set it (drag the hands, or use the keys).
- Clock help (coloured hands, minutes round the edge, the part of the hour gone by, and a few words after a
  wrong answer) until the learner knows the level, or as chosen in Options.
- A scoreboard per level and a total, in English and French.

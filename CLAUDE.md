# Notes for working on this repository

- WICK is a **Scored Game** made with EduGame Kit (github.com/togetherings/edugame-kit). Read the kit's
  docs/MAKING_GAMES.md, docs/SCORING.md and docs/HELPER.md before changing scoring or saving.
- The game folder is the repository's top folder; `exclude` in `edugame.json` keeps docs and tests out of the zip.
- Plain JavaScript (ES5 style, no libraries, no build step). `times.js` has no drawing and runs in Node for tests.
- **Level ids are scoreboards** (`hours`, `half-hours`): never change one once learners have played. A new level
  goes in `LEVELS` in `times.js`, in `scoring.boards.names` in `edugame.json`, and gets `level.*` words.
- A time is minutes after 12:00 (0 to 719), and **12 o'clock is 0**: never test a time for truth (`if (time)`).
- Every time a level asks about needs `time.<minute>` in every language: `tests/times_test.js` checks.
- Games run in sandboxed frames: no forms, `alert()` or pop-ups. Results are saved by `EduGame.finish()`.
- Every word players see is in `lang/*.json` (English and French). Sentence case, plain words, active voice, and
  the Oxford comma in English lists.
- Every update: bump `version` in `edugame.json`, add a CHANGELOG entry, run `node tests/times_test.js`,
  `edugame check .` and `python -m tests.e2e_browser` (it uses the kit's `edugame.testing`). GitHub also plays
  `tests/kolibri_play.py` in a real Kolibri and on the Kolibri Games games page (`game.where` says which).
- Changes reach `main` through pull requests only; the owner merges and publishes releases (tag `vX.Y.Z`).

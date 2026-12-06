# WICK: Workshops in Clock Knowledge

**[Play it](https://togetherings.github.io/wick/)** · [Download it for your school](https://github.com/togetherings/wick/releases/latest)

A game to teach how to read an analogue clock, made with
[EduGame Kit](https://github.com/togetherings/edugame-kit). It's a Scored Game: one zip works in Kolibri (with
Kolibri Games scoreboards), in Moodle and other SCORM 1.2 learning systems, and unzipped on RACHEL.

## How it plays

Each level is a round of 10 questions that take turns:

- **Read the clock:** choose the time the clock shows, from four answers. The wrong answers are the mix-ups
  learners really make, such as reading the long hand as the hour, or the next hour for half past.
- **Set the clock:** move the hands to a time. Drag either hand, or tap the face (near the edge for the long hand,
  near the middle for the short one). With a keyboard, press M or H to take a hand and turn it with the arrow
  keys, then press Enter. The hands move together, as on a real clock: turning the long hand past 12 moves the
  short hand on.

Get 8 of 10 right to pass a level. Each level has its own scoreboard, kept by most right answers, then the fastest
time, and a total scoreboard counts the levels passed.

| Level | Board | Times |
|---|---|---|
| 1. O'clock | `hours` | 1 o'clock to 12 o'clock |
| 2. Half past | `half-hours` | half past, with some o'clock times mixed in |

Planned next: quarter past and quarter to, five-minute steps, any minute, and how much time has gone by.

### Clock help

While a level is new, the clock helps: the short hand is blue and the long hand orange, the minutes (00, 05, 10
...) are round the edge, the part of the hour that has gone by is shaded, and a wrong answer gets a few words on
how to read it. The help switches off by itself once the learner's best round on that level has 9 or more right.
In **Options**, *Clock help* can be set to *Always* or *Never* instead.

## Languages

English and French. Each language says times its own way, through words in `lang/<code>.json`: `time.0` for
o'clock and `time.30` for half past, with `{h}` for the hour and `{next}` for the next hour (for languages
that count half hours towards the next hour). See the notes in `lang/en.json`.

## Working on it

```bash
pip install git+https://github.com/togetherings/edugame-kit
edugame preview .                     # play it on the kit's test page
node tests/times_test.js              # times, rounds, hands, and the words for every time
python -m tests.e2e_browser           # plays both levels in Chromium, in each language (needs Playwright)
edugame build . -o dist               # the zip
edugame kolibri-test .                # plays it in a real Kolibri (needs pip install kolibri playwright)
```

| File | What it is |
|---|---|
| `times.js` | the levels, questions, answers to choose from, and where the hands point (no drawing) |
| `clock.js` | the clock face: an SVG drawing, dragging, and the arrow keys |
| `game.js` | the levels screen, a round, and the results |
| `lang/` | every word the game shows |

On GitHub, the **Build** workflow checks, builds and plays the game (in a real Kolibri and on the Kolibri Games
games page) on every pull request and every change to `main`, and attaches the zip to each release. A pull request
that changes only documents skips the slow checks. The **GitHub Pages** workflow publishes the web page from `main`.

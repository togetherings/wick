/* Times, levels and questions: no drawing here, so tests can run it in Node.

   A time is a number of minutes after 12:00 on a 12-hour clock face, 0 to 719.
   12:00 is 0, 4:30 is 270. The hour shown is 1 to 12. */
(function (root) {
  "use strict";

  var DAY = 720;

  // Each level's id is also its scoreboard (board) and must never change once learners have played.
  // "minutes" lists the minute positions the level asks about; "weights" how often each comes up.
  var LEVELS = [
    { id: "hours", name: "level.hours", about: "level.hours_about", minutes: [0], weights: [1] },
    { id: "half-hours", name: "level.half_hours", about: "level.half_hours_about", minutes: [0, 30], weights: [2, 3] }
  ];

  var QUESTIONS = 10;      // questions in a round
  var PASS = 8;            // right answers to pass a level
  var KNOWN = 9;           // right answers in the kept result before "automatic" clock help switches off
  var SNAP = 5;            // the hands move in steps of five minutes

  function level(id) {
    for (var i = 0; i < LEVELS.length; i++) if (LEVELS[i].id === id) return LEVELS[i];
    return null;
  }

  function wrap(t) { return ((t % DAY) + DAY) % DAY; }
  function hourOf(t) { return Math.floor(wrap(t) / 60) || 12; }
  function minuteOf(t) { return wrap(t) % 60; }
  function nextHour(h) { return h % 12 + 1; }
  function at(h, m) { return wrap((h % 12) * 60 + m); }

  /** Where each hand points, in degrees clockwise from 12. The hour hand moves on as the minutes go by. */
  function angles(t) {
    t = wrap(t);
    return { hour: t / 2, minute: minuteOf(t) * 6 };
  }

  /** The words for a time, in the language of `tr` (EduGame.t). Each language says how in its own
      words: "time.0" is used for o'clock, "time.30" for half past, and so on. {h} is the hour and
      {next} the next one (for languages that count half hours towards the next hour); plural
      sets choose by the hour ({n}). */
  function phrase(t, tr) {
    var h = hourOf(t), m = minuteOf(t);
    return tr("time." + m, { n: h, h: h, next: nextHour(h), m: m });
  }

  /** The time as a digital clock shows it: "4:30" in English. */
  function digital(t, tr) {
    var m = minuteOf(t);
    return tr("digital", { h: hourOf(t), mm: (m < 10 ? "0" : "") + m });
  }

  // A small random number maker that can be seeded, so tests get the same questions every time.
  function random(seed) {
    if (seed === undefined) return Math.random;
    var s = seed >>> 0 || 1;
    return function () {
      s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0;
      return s / 4294967296;
    };
  }

  function shuffle(list, rnd) {
    for (var i = list.length - 1; i > 0; i--) {
      var j = Math.floor(rnd() * (i + 1)), x = list[i];
      list[i] = list[j]; list[j] = x;
    }
    return list;
  }

  /** Every time a level asks about. */
  function timesOf(lv) {
    var out = [];
    lv.minutes.forEach(function (m) { for (var h = 1; h <= 12; h++) out.push(at(h, m)); });
    return out;
  }

  /** A round: QUESTIONS questions, taking turns to read the clock and to set it, never the
      same time twice. Each minute position comes up in proportion to its weight. */
  function round(levelId, seed) {
    var lv = level(levelId), rnd = random(seed);
    var total = lv.weights.reduce(function (a, b) { return a + b; }, 0);
    var counts = lv.weights.map(function (w) { return Math.floor(QUESTIONS * w / total); });
    var given = counts.reduce(function (a, b) { return a + b; }, 0);
    for (var k = counts.length - 1; given < QUESTIONS; k--, given++) counts[k] += 1;
    var picked = [];
    lv.minutes.forEach(function (m, i) {
      var hours = shuffle([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12], rnd).slice(0, counts[i]);
      hours.forEach(function (h) { picked.push(at(h, m)); });
    });
    shuffle(picked, rnd);
    return picked.map(function (t, i) {
      var q = { kind: i % 2 === 0 ? "read" : "set", time: t };
      if (q.kind === "read") q.choices = choices(t, lv, rnd);
      else q.from = start(t, rnd);
      return q;
    });
  }

  /** Where the hands start on a "set the clock" question: some hours away from the answer, with the
      long hand away from both 12 and 6, so both hands need moving and neither hides the other. */
  function start(t, rnd) {
    var minute = [10, 20, 40, 50][Math.floor(rnd() * 4)];
    return at(hourOf(t) + 3 + Math.floor(rnd() * 7), minute);
  }

  /** Four answers to choose from: the right one and three a learner might mix it up with. */
  function choices(t, lv, rnd) {
    var h = hourOf(t), m = minuteOf(t), likely = [];
    var minuteAsHour = m === 0 ? 12 : m / 5;          // reading the long hand as the hour
    if (m === 0) {
      likely.push(at(minuteAsHour, 0));                // 4 o'clock read as 12 o'clock
      if (lv.minutes.indexOf(30) >= 0) likely.push(at(h, 30), at(h - 1, 30));
      likely.push(at(h + 1, 0), at(h - 1, 0));
    } else {
      likely.push(at(h + 1, m));                       // half past 4 read as half past 5: the hour hand is nearly at 5
      likely.push(at(minuteAsHour, 0));                // half past 4 read as 6 o'clock
      likely.push(at(h, 0), at(h + 1, 0));
    }
    // The likeliest mix-up always, then one other likely one, then any time from the level, so the
    // right answer isn't always the one in the middle of its neighbours.
    var out = [t];
    var first = likely.shift();
    if (first !== t) out.push(first);
    shuffle(likely, rnd).forEach(function (x) { if (out.length < 3 && out.indexOf(x) < 0) out.push(x); });
    var rest = shuffle(timesOf(lv), rnd);
    for (var i = 0; out.length < 4 && i < rest.length; i++) if (out.indexOf(rest[i]) < 0) out.push(rest[i]);
    return shuffle(out, rnd);
  }

  /** Where to put a hand dragged to `degrees` (clockwise from 12), starting from time t. The
      minute hand carries the hour on when it passes 12, as on a real clock. */
  function dragTo(t, hand, degrees) {
    var a = ((degrees % 360) + 360) % 360;
    if (hand === "hour") return wrap(Math.round(a * 2 / SNAP) * SNAP);
    var m = Math.round(a / 6 / SNAP) * SNAP % 60, diff = m - minuteOf(t);
    if (diff > 30) diff -= 60;
    if (diff < -30) diff += 60;
    return wrap(t + diff);
  }

  /** Arrow keys on a hand: the minute hand moves five minutes, the hour hand an hour. */
  function step(t, hand, by) {
    return wrap(t + by * (hand === "hour" ? 60 : SNAP));
  }

  var api = {
    LEVELS: LEVELS, QUESTIONS: QUESTIONS, PASS: PASS, KNOWN: KNOWN, SNAP: SNAP,
    level: level, wrap: wrap, hourOf: hourOf, minuteOf: minuteOf, nextHour: nextHour, at: at,
    angles: angles, phrase: phrase, digital: digital, round: round, choices: choices,
    timesOf: timesOf, start: start, dragTo: dragTo, step: step
  };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.WickTimes = api;
})(this);

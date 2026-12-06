// Checks times.js: the levels' questions, the answers to choose from, the hands, and the words for every
// time in every language. Run: node tests/times_test.js
"use strict";
var fs = require("fs");
var path = require("path");
var assert = require("assert");
var T = require("../times.js");

var root = path.join(__dirname, "..");
var game = JSON.parse(fs.readFileSync(path.join(root, "edugame.json"), "utf8"));

// A small EduGame.t for one language: plural sets choose by {n} with the language's own rules.
function words(code) {
  var base = JSON.parse(fs.readFileSync(path.join(root, "lang", game.languages[0] + ".json"), "utf8"));
  var own = JSON.parse(fs.readFileSync(path.join(root, "lang", code + ".json"), "utf8"));
  var all = Object.assign({}, base, own), rules = new Intl.PluralRules(code);
  return function (key, vars) {
    var v = all[key];
    assert.ok(v !== undefined, code + " has no word " + key);
    if (typeof v === "object") v = v[rules.select(vars.n)] || v.other;
    return String(v).replace(/\{(\w+)\}/g, function (a, n) { return vars[n] !== undefined ? vars[n] : a; });
  };
}

// Level ids are scoreboards: they must match edugame.json and never change.
assert.deepStrictEqual(T.LEVELS.map(function (l) { return l.id; }), Object.keys(game.scoring.boards.names));
assert.deepStrictEqual(T.LEVELS.map(function (l) { return l.id; }), ["hours", "half-hours"]);
assert.strictEqual(game.scoring.fields[0].max, T.QUESTIONS);

// Times and hands
assert.strictEqual(T.at(12, 0), 0);
assert.strictEqual(T.at(4, 30), 270);
assert.strictEqual(T.hourOf(0), 12);
assert.strictEqual(T.hourOf(270), 4);
assert.deepStrictEqual(T.angles(270), { hour: 135, minute: 180 });     // half past 4: the hour hand halfway to 5
assert.deepStrictEqual(T.angles(0), { hour: 0, minute: 0 });

// Dragging the minute hand past 12 carries the hour on, and back
assert.strictEqual(T.dragTo(T.at(3, 55), "minute", 2), T.at(4, 0));
assert.strictEqual(T.dragTo(T.at(4, 0), "minute", 355), T.at(4, 0));
assert.strictEqual(T.dragTo(T.at(4, 5), "minute", 330), T.at(3, 55));
assert.strictEqual(T.dragTo(T.at(4, 0), "minute", 180), T.at(4, 30));
assert.strictEqual(T.dragTo(T.at(12, 20), "minute", 330), T.at(11, 55));
// The hour hand: the minutes follow where it points
assert.strictEqual(T.dragTo(0, "hour", 135), T.at(4, 30));
assert.strictEqual(T.dragTo(0, "hour", 90), T.at(3, 0));
// Arrow keys
assert.strictEqual(T.step(T.at(12, 55), "minute", 1), T.at(1, 0));
assert.strictEqual(T.step(T.at(12, 0), "minute", -1), T.at(11, 55));
assert.strictEqual(T.step(T.at(12, 30), "hour", -1), T.at(11, 30));

// Rounds: ten questions, taking turns, no time twice, only the level's times, with fair answers to choose from
T.LEVELS.forEach(function (lv) {
  var allowed = T.timesOf(lv);
  var seenRightAt = [0, 0, 0, 0];
  for (var seed = 1; seed <= 300; seed++) {
    var r = T.round(lv.id, seed);
    assert.strictEqual(r.length, T.QUESTIONS);
    var times = r.map(function (q) { return q.time; });
    assert.strictEqual(new Set(times).size, times.length, lv.id + ": a time twice");
    r.forEach(function (q, i) {
      assert.strictEqual(q.kind, i % 2 ? "set" : "read");
      assert.ok(allowed.indexOf(q.time) >= 0, lv.id + ": " + q.time);
      if (q.kind === "read") {
        assert.strictEqual(q.choices.length, 4);
        assert.strictEqual(new Set(q.choices).size, 4);
        assert.ok(q.choices.indexOf(q.time) >= 0);
        q.choices.forEach(function (c) { assert.ok(allowed.indexOf(c) >= 0, lv.id + ": choice " + c); });
        seenRightAt[q.choices.indexOf(q.time)] += 1;
      } else {
        assert.notStrictEqual(T.hourOf(q.from), T.hourOf(q.time));
        assert.ok([0, 30].indexOf(T.minuteOf(q.from)) < 0, "the long hand starts away from 12 and 6");
      }
    });
    if (lv.id === "half-hours") {
      var halves = times.filter(function (x) { return T.minuteOf(x) === 30; }).length;
      assert.strictEqual(halves, 6, "half past comes up more often than o'clock");
    }
  }
  // the right answer is in every place, not always the same one
  seenRightAt.forEach(function (n) { assert.ok(n > 100, lv.id + ": right answer places " + seenRightAt); });
});

// Every time of every level has words in every language, and no two times share them
game.languages.forEach(function (code) {
  var tr = words(code);
  T.LEVELS.forEach(function (lv) {
    var said = T.timesOf(lv).map(function (x) { return T.phrase(x, tr); });
    said.forEach(function (s) { assert.ok(!/[{}]/.test(s), code + ": " + s); });
    assert.strictEqual(new Set(said).size, said.length, code + ": two times read the same");
  });
});
var en = words("en"), fr = words("fr");
assert.strictEqual(T.phrase(T.at(4, 0), en), "4 o'clock");
assert.strictEqual(T.phrase(T.at(4, 30), en), "half past 4");
assert.strictEqual(T.digital(T.at(4, 30), en), "4:30");
assert.strictEqual(T.digital(T.at(12, 0), en), "12:00");
assert.strictEqual(T.phrase(T.at(1, 0), fr), "1 heure");
assert.strictEqual(T.phrase(T.at(4, 30), fr), "4 heures et demie");
assert.strictEqual(T.digital(T.at(4, 30), fr), "4 h 30");

console.log("times_test.js: all passed");

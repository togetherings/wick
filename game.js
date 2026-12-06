/* WICK: the levels, a round of questions, and the results.

   Each level is a scoreboard of its own (its id is the board). A round is ten questions, taking
   turns to read the clock (choose the time it shows) and to set it (move the hands to a time).
   The kept result on each level is the best round: most right answers, then the fastest.
   Clock help (coloured hands, minute numbers, the part of the hour gone by, and a few words on
   wrong answers) is on until the learner knows the level, unless they choose otherwise in Options. */
(function () {
  "use strict";
  var T = window.WickTimes;
  var t = EduGame.t;
  var $ = function (id) { return document.getElementById(id); };

  var results = {};          // board -> kept result {right, time, plays}
  var current = null;        // the level being played
  var questions = [], index = 0, right = 0, answered = false, playing = false;
  var redoFeedback = null;   // makes the feedback again when the language changes
  var lastResult = null;

  var clock = WickClock.make($("clock"), { words: t, onenter: function () { check(); } });

  EduGame.addOption({
    key: "help", label: "option.help", "default": "auto", keep: "learner",
    choices: [
      { value: "auto", label: "option.help_auto" },
      { value: "on", label: "option.help_on" },
      { value: "off", label: "option.help_off" }
    ]
  });

  function screen(name) {
    ["levels", "play", "done"].forEach(function (id) { $(id).hidden = id !== name; });
    playing = name === "play";
  }

  function known(id) { return !!(results[id] && results[id].right >= T.KNOWN); }
  function passed(id) { return !!(results[id] && results[id].right >= T.PASS); }

  function helpOn(id) {
    var choice = EduGame.option("help");
    if (choice === "on") return true;
    if (choice === "off") return false;
    return !known(id);
  }

  function clockTime(seconds) {
    var s = Math.round(seconds || 0);
    return Math.floor(s / 60) + ":" + (s % 60 < 10 ? "0" : "") + (s % 60);
  }

  function phrase(time) { return T.phrase(time, t); }

  // ---- Levels -------------------------------------------------------------------------------

  function recommended() {
    for (var i = 0; i < T.LEVELS.length; i++) if (!passed(T.LEVELS[i].id)) return T.LEVELS[i].id;
    return null;
  }

  function showLevels(focusId) {
    var list = $("levelList"), next = recommended();
    list.textContent = "";
    T.LEVELS.forEach(function (lv, i) {
      var li = document.createElement("li");
      var b = document.createElement("button");
      b.type = "button";
      b.className = "level" + (passed(lv.id) ? " passed" : "") + (lv.id === next ? " next" : "");
      b.setAttribute("data-number", String(i + 1));
      b.setAttribute("data-level", lv.id);
      var r = results[lv.id];
      var parts = [
        ["num", String(i + 1)],
        ["name", t(lv.name)],
        ["about", t(lv.about)],
        ["status", r ? t("best", { right: r.right, total: T.QUESTIONS, time: clockTime(r.time) }) : t("not_played")]
      ];
      if (passed(lv.id)) parts.push(["badge done-badge", t("passed_badge")]);
      else if (lv.id === next) parts.push(["badge next-badge", t("next_badge")]);
      if (EduGame.option("help") === "auto" && known(lv.id)) parts.push(["help-note", t("help_off_known")]);
      parts.forEach(function (p) {
        var s = document.createElement("span");
        s.className = p[0];
        s.textContent = p[1];
        b.appendChild(s);
      });
      b.addEventListener("click", function () { startLevel(lv.id); });
      li.appendChild(b);
      list.appendChild(li);
    });
    screen("levels");
    if (focusId) {
      var f = list.querySelector('[data-level="' + focusId + '"]');
      if (f) f.focus();
    }
  }

  EduGame.arrowNav($("levelList"), "button.level", { numbers: true });

  // ---- A round ------------------------------------------------------------------------------

  function startLevel(id) {
    current = T.level(id);
    EduGame.start({ board: id }).then(function () {
      questions = T.round(id);
      index = 0;
      right = 0;
      screen("play");
      ask();
    });
  }

  function question() { return questions[index]; }

  function showQuestion() {
    var q = question(), help = helpOn(current.id);
    $("progress").textContent = t("progress", { n: index + 1, total: T.QUESTIONS, right: right });
    $("kind").textContent = t(q.kind === "read" ? "kind.read" : "kind.set");
    $("prompt").textContent = q.kind === "read" ? t("read.prompt") : t("set.prompt", { time: phrase(q.time) });
    $("legend").hidden = !help;
    clock.help(help);
    var box = $("choices");
    box.hidden = q.kind !== "read";
    box.textContent = "";
    if (q.kind === "read") {
      q.choices.forEach(function (time, k) {
        var b = document.createElement("button");
        b.type = "button";
        b.className = "choice";
        b.setAttribute("data-number", String(k + 1));
        b.setAttribute("data-time", String(time));
        var words = document.createElement("span");
        words.className = "words";
        words.textContent = phrase(time);
        var digits = document.createElement("span");
        digits.className = "digits";
        digits.textContent = T.digital(time, t);
        b.appendChild(words);
        b.appendChild(digits);
        if (answered) {
          b.disabled = true;
          if (time === q.time) b.className += " right";
          else if (time === q.chosen) b.className += " wrong";
        } else {
          b.addEventListener("click", function () { choose(k); });
        }
        box.appendChild(b);
      });
    }
    $("setting").hidden = q.kind !== "set" || answered;
    clock.redraw();
  }

  function ask() {
    var q = question();
    answered = false;
    redoFeedback = null;
    $("feedback").textContent = "";
    $("feedback").className = "feedback";
    $("explain").textContent = "";
    $("next").hidden = true;
    clock.ghost(null);
    clock.set(q.kind === "read" ? q.time : q.from);
    clock.interactive(q.kind === "set");
    showQuestion();
    $("prompt").focus();
    EduGame.say($("kind").textContent + " " + $("prompt").textContent + " " + clock.svg.getAttribute("aria-label"));
  }

  function choose(k) {
    var q = question();
    if (answered || q.kind !== "read" || q.choices[k] === undefined) return;   // 12 o'clock is time 0
    q.chosen = q.choices[k];
    answer(q.chosen === q.time);
  }

  function check() {
    var q = question();
    if (!playing || answered || q.kind !== "set") return;
    q.chosen = clock.get();
    answer(q.chosen === q.time);
  }

  function answer(ok) {
    var q = question();
    answered = true;
    if (ok) right += 1;
    EduGame.move("answer", { kind: q.kind, time: q.time, chosen: q.chosen, right: ok });
    if (q.kind === "set") {
      clock.interactive(false);
      if (!ok) clock.ghost(q.time);
    }
    redoFeedback = function () {
      var fb = $("feedback");
      fb.className = "feedback " + (ok ? "good" : "bad");
      if (ok) fb.textContent = t("right");
      else fb.textContent = t(q.kind === "read" ? "wrong.read" : "wrong.set", { time: phrase(q.time) });
      var m = T.minuteOf(q.time), h = T.hourOf(q.time);
      $("explain").textContent = !ok && helpOn(current.id)
        ? t("explain." + m, { n: h, h: h, next: T.nextHour(h), time: phrase(q.time) }) : "";
    };
    redoFeedback();
    showQuestion();
    $("next").hidden = false;
    $("next").focus();
    EduGame.say($("feedback").textContent + " " + $("explain").textContent);
  }

  function next() {
    if (!answered) return;
    index += 1;
    if (index < questions.length) ask();
    else finishRound();
  }

  function finishRound() {
    var id = current.id, ok = right >= T.PASS, hadOne = !!results[id];
    EduGame.finish({ right: right }, { passed: ok }).then(function (r) {
      if (r && r.kept) results[id] = r.kept;
      lastResult = { right: right, seconds: r ? r.seconds : 0, passed: ok, newBest: hadOne && !!(r && r.newBest) };
      showDone();
      screen("done");
      var following = T.LEVELS[T.LEVELS.indexOf(current) + 1];
      $((ok && following) ? "nextLevel" : "again").focus();
      EduGame.say($("result").textContent + " " + $("passText").textContent);
    });
  }

  function showDone() {
    if (!lastResult) return;
    var following = T.LEVELS[T.LEVELS.indexOf(current) + 1];
    $("result").textContent = t("result", { right: lastResult.right, total: T.QUESTIONS, time: clockTime(lastResult.seconds) });
    $("passText").textContent = lastResult.passed ? t("passed") : t("not_passed", { pass: T.PASS });
    $("newBest").hidden = !lastResult.newBest || !lastResult.passed;
    $("nextLevel").hidden = !(lastResult.passed && following);
  }

  // ---- Buttons and keys ---------------------------------------------------------------------

  $("check").addEventListener("click", check);
  $("next").addEventListener("click", next);
  $("quit").addEventListener("click", function () {
    EduGame.abandon();
    showLevels(current && current.id);
  });
  $("again").addEventListener("click", function () { startLevel(current.id); });
  $("toLevels").addEventListener("click", function () { showLevels(current && current.id); });
  $("nextLevel").addEventListener("click", function () {
    var following = T.LEVELS[T.LEVELS.indexOf(current) + 1];
    if (following) startLevel(following.id);
  });

  function digit(e) {
    var m = /(\d)$/.exec(e.code || "") || /^(\d)$/.exec(e.key || "");
    return m ? Number(m[1]) : 0;
  }

  EduGame.addKeys({
    id: "read", title: "keys.read", hint: "keys.hint_read",
    when: function () { return playing && question().kind === "read"; },
    keys: [
      { keys: ["1", "2", "3", "4"], label: "keys.k_choose", does: "keys.t_choose",
        when: function () { return !answered; }, run: function (e) { choose(digit(e) - 1); } },
      { keys: ["Enter"], label: "keys.k_next", does: "keys.t_next", when: function () { return answered; } },
      { help: true }
    ]
  });
  EduGame.addKeys({
    id: "set", title: "keys.set", hint: "keys.hint_set",
    when: function () { return playing && question().kind === "set"; },
    keys: [
      { keys: ["h"], label: "keys.k_hour", does: "keys.t_hour", when: function () { return !answered; },
        run: function () { clock.focusHand("hour"); } },
      { keys: ["m"], label: "keys.k_minute", does: "keys.t_minute", when: function () { return !answered; },
        run: function () { clock.focusHand("minute"); } },
      { keys: ["ArrowLeft", "ArrowRight"], label: "keys.k_arrows", does: "keys.t_arrows", hint: false,
        when: function () { return !answered; } },
      { keys: ["Enter"], label: "keys.k_check", does: "keys.t_check", hint: false },
      { help: true }
    ]
  });

  // ---- Start, and changes from Options --------------------------------------------------------

  EduGame.ready().then(function (info) {
    results = info.results || {};
    showLevels();
  });

  function redraw() {
    if (playing) {
      showQuestion();
      if (redoFeedback) redoFeedback();
    } else if (!$("done").hidden) {
      showDone();
    } else {
      showLevels();
    }
  }
  EduGame.on("languagechange", redraw);
  EduGame.on("optionchange", function (e) {
    if (e.key !== "help") return;
    if (playing) { showQuestion(); if (answered && redoFeedback) redoFeedback(); }
    else if ($("done").hidden) showLevels();
  });
})();

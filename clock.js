/* The clock face: an SVG drawing with an hour hand and a minute hand that move together.

   var clock = WickClock.make(document.getElementById("clock"), {words: EduGame.t, onchange: fn});
   clock.set(270);            // half past four
   clock.interactive(true);   // the learner can drag the hands, or use the arrow keys on them
   clock.help(true);          // coloured hands, minute numbers, and the part of the hour gone by
   clock.ghost(270);          // the right answer drawn over the learner's, in dashes (null hides it) */
(function () {
  "use strict";
  var NS = "http://www.w3.org/2000/svg";
  var T = window.WickTimes;

  function el(name, attrs, parent) {
    var e = document.createElementNS(NS, name);
    for (var k in attrs) if (Object.prototype.hasOwnProperty.call(attrs, k)) e.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(e);
    return e;
  }

  function point(deg, r) {
    var a = deg * Math.PI / 180;
    return { x: +(Math.sin(a) * r).toFixed(2), y: +(-Math.cos(a) * r).toFixed(2) };
  }

  // The part of the hour gone by: a slice from 12 round to the minute hand.
  function slice(deg) {
    if (deg <= 0) return "";
    if (deg >= 360) deg = 359.99;
    var p = point(deg, 100);
    return "M0 0 L0 -100 A100 100 0 " + (deg > 180 ? 1 : 0) + " 1 " + p.x + " " + p.y + " Z";
  }

  function hand(svg, kind, length, width) {
    var g = el("g", { "class": "hand " + kind, "data-hand": kind }, svg);
    el("line", { "class": "hand-hit", x1: 0, y1: 0, x2: 0, y2: -length - 8 }, g);
    el("line", { "class": "hand-line", x1: 0, y1: 7, x2: 0, y2: -length, "stroke-width": width }, g);
    el("circle", { "class": "hand-knob", cx: 0, cy: -length, r: kind === "hour" ? 9 : 8 }, g);
    return g;
  }

  function make(holder, opts) {
    var words = opts.words, onchange = opts.onchange || function () {};
    var time = 0, canMove = false, helping = false, ghostTime = null, dragging = null;

    var svg = el("svg", { viewBox: "-125 -125 250 250", "class": "clock", role: "group" });
    el("circle", { "class": "face", r: 100 }, svg);
    var gone = el("path", { "class": "gone", d: "" }, svg);
    for (var i = 0; i < 60; i++) {
      var a = point(i * 6, 100), b = point(i * 6, i % 5 ? 94 : 88);
      el("line", { "class": i % 5 ? "tick" : "tick big", x1: a.x, y1: a.y, x2: b.x, y2: b.y }, svg);
    }
    for (var h = 1; h <= 12; h++) {
      var p = point(h * 30, 74);
      el("text", { "class": "numeral", x: p.x, y: p.y }, svg).textContent = h;
    }
    var ring = el("g", { "class": "minute-ring", "aria-hidden": "true" }, svg);
    for (var m = 0; m < 60; m += 5) {
      var q = point(m * 6, 113);
      el("text", { x: q.x, y: q.y }, ring).textContent = (m < 10 ? "0" : "") + m;
    }
    var ghostG = el("g", { "class": "ghost", "aria-hidden": "true" }, svg);
    var ghostHour = el("line", { x1: 0, y1: 0, x2: 0, y2: -52 }, ghostG);
    var ghostMinute = el("line", { x1: 0, y1: 0, x2: 0, y2: -84 }, ghostG);
    var hourHand = hand(svg, "hour", 52, 9);
    var minuteHand = hand(svg, "minute", 84, 5);
    el("circle", { "class": "cap", r: 6 }, svg);
    holder.appendChild(svg);

    function describe(t) {
      var h = T.hourOf(t), m = T.minuteOf(t);
      var hour = m === 0 ? words("desc.hour_at", { n: h }) : words("desc.hour_between", { a: h, b: T.nextHour(h) });
      var minute = words("desc.minute_at", { n: m === 0 ? 12 : m / 5 });
      return { hour: hour, minute: minute };
    }

    function draw() {
      var ang = T.angles(time);
      hourHand.setAttribute("transform", "rotate(" + ang.hour + ")");
      minuteHand.setAttribute("transform", "rotate(" + ang.minute + ")");
      gone.setAttribute("d", helping ? slice(ang.minute) : "");
      svg.setAttribute("class", "clock" + (helping ? " helping" : "") + (canMove ? " moving" : ""));
      ghostG.style.display = ghostTime === null ? "none" : "";
      if (ghostTime !== null) {
        var g = T.angles(ghostTime);
        ghostHour.setAttribute("transform", "rotate(" + g.hour + ")");
        ghostMinute.setAttribute("transform", "rotate(" + g.minute + ")");
      }
      label();
    }

    // What the clock shows, in words a screen reader reads out: where the hands point, never the time
    // itself (reading it is the learner's job).
    function label() {
      var d = describe(time);
      svg.setAttribute("aria-label", words("clock_label") + " " + d.hour + " " + d.minute);
      [[hourHand, "hour", d.hour], [minuteHand, "minute", d.minute]].forEach(function (x) {
        var g = x[0];
        if (canMove) {
          g.setAttribute("tabindex", "0");
          g.setAttribute("role", "slider");
          g.setAttribute("aria-label", words("hand." + x[1]));
          g.setAttribute("aria-valuemin", "0");
          g.setAttribute("aria-valuemax", String(T.wrap(-T.SNAP)));
          g.setAttribute("aria-valuenow", String(time));
          g.setAttribute("aria-valuetext", x[2]);
        } else {
          ["tabindex", "role", "aria-label", "aria-valuemin", "aria-valuemax", "aria-valuenow", "aria-valuetext"]
            .forEach(function (n) { g.removeAttribute(n); });
        }
      });
    }

    function move(t) {
      t = T.wrap(t);
      if (t === time) return;
      time = t;
      draw();
      onchange(time);
    }

    function angleAt(e) {
      var pt = svg.createSVGPoint();
      pt.x = e.clientX; pt.y = e.clientY;
      var local = pt.matrixTransform(svg.getScreenCTM().inverse());
      return { deg: Math.atan2(local.x, -local.y) * 180 / Math.PI, r: Math.sqrt(local.x * local.x + local.y * local.y) };
    }

    svg.addEventListener("pointerdown", function (e) {
      if (!canMove) return;
      var a = angleAt(e);
      if (a.r > 125) return;
      var on = e.target.closest ? e.target.closest("[data-hand]") : null;
      // Pressing a hand takes that hand; pressing elsewhere on the face takes the minute hand near the
      // edge and the hour hand nearer the middle, so small screens don't need an exact touch.
      dragging = on ? on.getAttribute("data-hand") : (a.r < 60 ? "hour" : "minute");
      svg.setPointerCapture(e.pointerId);
      move(T.dragTo(time, dragging, a.deg));
      e.preventDefault();
    });
    svg.addEventListener("pointermove", function (e) {
      if (dragging) move(T.dragTo(time, dragging, angleAt(e).deg));
    });
    function stop() { dragging = null; }
    svg.addEventListener("pointerup", stop);
    svg.addEventListener("pointercancel", stop);

    [[hourHand, "hour"], [minuteHand, "minute"]].forEach(function (x) {
      x[0].addEventListener("keydown", function (e) {
        if (!canMove) return;
        if (e.key === "Enter" && opts.onenter) { e.preventDefault(); opts.onenter(); return; }
        var by = { ArrowUp: 1, ArrowRight: 1, ArrowDown: -1, ArrowLeft: -1 }[e.key];
        if (!by) return;
        e.preventDefault();
        move(T.step(time, x[1], by));
      });
    });

    draw();
    return {
      svg: svg,
      set: function (t) { time = T.wrap(t); draw(); },
      get: function () { return time; },
      interactive: function (on) { canMove = !!on; dragging = null; draw(); },
      help: function (on) { helping = !!on; draw(); },
      ghost: function (t) { ghostTime = t === null || t === undefined ? null : T.wrap(t); draw(); },
      focusHand: function (which) { (which === "hour" ? hourHand : minuteHand).focus(); },
      redraw: draw,
      describe: describe
    };
  }

  window.WickClock = { make: make };
})();

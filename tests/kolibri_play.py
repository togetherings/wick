"""
Play steps for `edugame kolibri-test`: how a learner plays WICK, so the test can check that Kolibri keeps
their result on each level. (This file is never put in the game's zip.)

`game` can: click(selector), fill(selector, text), text(selector), press(*keys),
hold(key, ms), js(expression), wait_for(expression), check(condition, what), shot(name).
game.data is kept from the first visit to the second. Set game.expect_complete = True when
the first visit should finish the game, to check Kolibri counts it as done.
"""

# The time on the clock, read from where the hour hand points (as a learner reads the hands).
SHOWN = ("Math.round(parseFloat(document.querySelector('.clock .hand.hour')"
         ".getAttribute('transform').split('(')[1]) * 2) % 720")
# The time a "set the clock" question asks for: the level's time whose words make the prompt.
ASKED = ("WickTimes.timesOf(WickTimes.level('hours')).filter(function (x) {"
         " return EduGame.t('set.prompt', {time: WickTimes.phrase(x, EduGame.t)})"
         " === document.getElementById('prompt').textContent; })[0]")


def first_visit(game):
    # Level 1 (o'clock), every answer right: read the clock by choosing, set it with the keys.
    game.click("button.level[data-level=hours]")
    game.check(game.wait_for("!document.getElementById('play').hidden"), "the round started")
    for n in range(10):
        if n % 2 == 0:
            game.click("button.choice[data-time='%d']" % game.js(SHOWN))
        else:
            target = game.js(ASKED)
            game.check(target is not None, "found the time asked for: %s" % game.text("#prompt"))
            game.press("m")
            for _ in range(12):
                if game.js(SHOWN) % 60 == target % 60:
                    break
                game.press("ArrowRight")
            game.press("h")
            for _ in range(12):
                if game.js(SHOWN) == target:
                    break
                game.press("ArrowRight")
            game.press("Enter")
        game.wait_for("!document.getElementById('next').hidden")
        game.click("#next")
    game.check(game.wait_for("!document.getElementById('done').hidden"), "the round finished")
    game.data["result"] = game.text("#result")
    game.check(game.data["result"].startswith("You got 10 of 10"), "all right: %s" % game.data["result"])
    game.expect_complete = True       # a passed round sets the status "passed" (Kolibri then shows its own
                                      # "Resource completed" window over the game, so nothing more is clicked)


def came_back(game):
    # The learner's result on level 1 was kept: the levels show it, and level 2 is next.
    game.wait_for("document.querySelector('button.level[data-level=hours] .status') !== null")
    status = game.text("button.level[data-level=hours] .status")
    game.check(status.startswith("Best: 10 of 10"), "came back with: %s" % status)
    game.check(game.js("document.querySelector('button.level.next').getAttribute('data-level')") == "half-hours",
               "level 2 is next")

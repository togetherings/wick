"""
Plays WICK in Chromium on EduGame Kit's test page (as a learning system, like Kolibri) and checks that

  * both levels play through: reading the clock (choosing an answer) and setting it (with the arrow keys,
    and by dragging a hand), with the right answer shown after a wrong one
  * the result is kept on each level's own board, the learning system gets "passed" and no score, and a round
    below the pass mark isn't kept as a pass
  * clock help switches off once a level is known, and Options can turn it back on
  * the game plays in French, the list of keys opens and holds the keyboard, nothing is wider than a phone
    (390 px), and the browser shows no errors or warnings

    python -m tests.e2e_browser [--screenshots DIR]

Needs EduGame Kit (pip install git+https://github.com/togetherings/edugame-kit) and Playwright.
"""
import argparse
import json
import os
import re
import sys
import threading

from playwright.sync_api import sync_playwright

from edugame import cli, testing, project as projects

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
GAME = projects.load(ROOT)
PLURAL_ONE = {"en": {1}, "fr": {0, 1}}

# The kit's test page sandboxes the game's frame as Kolibri does ("allow-scripts allow-same-origin"), and
# Chromium warns about that pairing on every page. It's the page, not the game: every other warning still fails.
SANDBOX_WARNING = "can escape its sandboxing"


def problem(message):
    return message.type == "error" or (message.type == "warning" and SANDBOX_WARNING not in message.text)


def words(code):
    with open(os.path.join(ROOT, "lang", "en.json"), encoding="utf-8") as f:
        out = json.load(f)
    with open(os.path.join(ROOT, "lang", code + ".json"), encoding="utf-8") as f:
        out.update(json.load(f))
    return out


def phrase(time, code):
    """A time in words, as times.js says it (to find the time a "set the clock" question asks for)."""
    w = words(code)
    h, m = (time // 60) or 12, time % 60
    v = w["time.%d" % m]
    if isinstance(v, dict):
        v = v["one"] if h in PLURAL_ONE[code] else v["other"]
    return v.replace("{n}", str(h)).replace("{h}", str(h)).replace("{next}", str(h % 12 + 1))


def asked_time(prompt, code):
    """The time a "set the clock" prompt asks for."""
    found = [t for t in range(0, 720, 30)
             if re.search(r"(?<!\d)" + re.escape(phrase(t, code)) + r"(?!\d)", prompt)]
    assert found, prompt
    return max(found, key=lambda t: len(phrase(t, code)))   # "4 heures et demie", not "4 heures"


def shown_time(game):
    """The time on the clock, read from where the hour hand points."""
    turn = game.locator(".clock .hand.hour").get_attribute("transform")
    return round(float(turn.split("(")[1].rstrip(")")) * 2) % 720


def saved(page):
    store = page.evaluate("() => JSON.parse(localStorage.getItem('edugame-test-scorm:%s') || '{}')" % GAME.id)
    return store, json.loads(store.get("cmi.suspend_data") or "{}")


def open_game(page, base, code):
    """The game, fresh, as a learning system that is Kolibri (no score sent), in language `code`."""
    page.goto(base)
    page.locator("#game").wait_for()
    page.select_option("#mode", "scorm")
    page.locator("#as-kolibri").check()                 # Kolibri gets no score, only the status
    page.select_option("#lang", code)
    page.locator("#reset").click()
    # Each change above reloads the game, some only once the last one has closed: wait for the game to settle,
    # or clicks may land in a page on its way out.
    src = None
    while src != page.locator("#game").get_attribute("src"):
        src = page.locator("#game").get_attribute("src")
        page.wait_for_function("""src => { var f = document.getElementById("game");
          return f.getAttribute("src") !== src || (f.contentWindow.location.href.indexOf(src.split("t=")[1]) > 0
            && f.contentDocument.querySelector("button.level")); }""", arg=src)
        page.wait_for_timeout(700)
    game = page.frame_locator("#game")
    assert game.locator("html").get_attribute("lang") == code
    return game


def set_with_keys(page, game, target):
    """Takes each hand with its key (M, then H) and turns it with the arrow keys."""
    page.keyboard.press("m")
    for _ in range(12):
        if shown_time(game) % 60 == target % 60:
            break
        page.keyboard.press("ArrowRight")
    page.keyboard.press("h")
    for _ in range(12):
        if shown_time(game) == target:
            break
        page.keyboard.press("ArrowRight")
    assert shown_time(game) == target, (shown_time(game), target)


def drag_hand(page, game, hand, degrees):
    """Drags a hand round to `degrees` (clockwise from 12) with the mouse."""
    import math
    box = game.locator(".clock").bounding_box()
    cx, cy, r = box["x"] + box["width"] / 2, box["y"] + box["height"] / 2, box["width"] / 2
    # where the hand's knob is now, then where it should go
    length = 84 / 125 * r if hand == "minute" else 52 / 125 * r
    knob = game.locator(".clock .hand.%s .hand-knob" % hand).bounding_box()
    page.mouse.move(knob["x"] + knob["width"] / 2, knob["y"] + knob["height"] / 2)
    page.mouse.down()
    for step in range(1, 9):
        a = math.radians(degrees) * step / 8 + 0.0
        page.mouse.move(cx + math.sin(a) * length, cy - math.cos(a) * length)
    page.mouse.up()


def play_round(page, game, code, wrong=(), drag=False, shots=None, name=""):
    """Plays one round. `wrong` lists the questions (0-9) to answer wrongly."""
    for n in range(10):
        game.locator("#play:not([hidden])").wait_for()
        assert game.locator("#progress").inner_text().startswith(words(code)["progress"].split("{")[0])
        kind = "read" if game.locator("#choices").is_visible() else "set"
        assert kind == ("read" if n % 2 == 0 else "set"), n
        if kind == "read":
            time = shown_time(game)
            if n in wrong:
                pick = game.locator("button.choice:not([data-time='%d'])" % time).first
            else:
                pick = game.locator("button.choice[data-time='%d']" % time)
            if n == 2 and n not in wrong:
                number = pick.get_attribute("data-number")
                page.keyboard.press(number)                 # 1 to 4 choose too
            else:
                pick.click()
            game.locator("button.choice.right[data-time='%d']" % time).wait_for()
            if n in wrong:
                assert game.locator("button.choice.wrong").count() == 1
        else:
            target = asked_time(game.locator("#prompt").inner_text(), code)
            if n in wrong:
                target = (target + 60) % 720
            if drag and n == 1:
                # the long hand to 6 or 12 with the mouse, then the rest with keys
                drag_hand(page, game, "minute", 180 if target % 60 == 30 else 0)
                assert shown_time(game) % 60 == target % 60, (shown_time(game), target)
            set_with_keys(page, game, target)
            if shots and n == 1:
                page.screenshot(path=os.path.join(shots, "%s-set.png" % name))
            page.keyboard.press("Enter")                    # Enter on a hand checks
            if n in wrong:
                assert game.locator(".clock .ghost").is_visible()
        fb = game.locator("#feedback").inner_text()
        assert (fb == words(code)["right"]) == (n not in wrong), (n, fb)
        if shots and n in wrong:
            page.screenshot(path=os.path.join(shots, "%s-wrong-%s.png" % (name, kind)))
        game.locator("#next").click()
    game.locator("#done:not([hidden])").wait_for()


def check_language(browser, base, code, shots):
    page = browser.new_page()
    game = open_game(page, base, code)
    w = words(code)
    if shots:
        page.screenshot(path=os.path.join(shots, "%s-levels.png" % code))
    assert game.locator("button.level.next[data-level=hours]").count() == 1

    # Level 1, one wrong: passed with 9, which means the level is known and clock help goes off.
    game.locator("button.level[data-level=hours]").click()
    assert game.locator("#legend").is_visible() and game.locator(".clock.helping").count() == 1
    play_round(page, game, code, wrong={0}, drag=True, shots=shots, name=code + "-hours")
    store, record = saved(page)
    assert store["cmi.core.lesson_status"] == "passed" and "cmi.core.score.raw" not in store, store
    assert record["hours"][0] == 9 and record["hours"][2] == 1, record          # [right, time, plays]
    assert game.locator("#nextLevel").is_visible()
    if shots:
        page.screenshot(path=os.path.join(shots, "%s-done.png" % code))

    # Level 2: four wrong is below the pass mark, so it's played but not kept as a result.
    game.locator("#nextLevel").click()
    assert game.locator(".clock.helping").count() == 1                           # a new level: help is on
    play_round(page, game, code, wrong={0, 1, 2, 3}, shots=shots, name=code + "-half")
    assert game.locator("#passText").inner_text() == w["not_passed"].replace("{pass}", "8")
    assert game.locator("#nextLevel").is_hidden()
    store, record = saved(page)
    assert "half-hours" not in record, record

    # ... then all right
    game.locator("#again").click()
    play_round(page, game, code)
    store, record = saved(page)
    assert record["half-hours"][0] == 10, record

    # The levels: both passed, and level 1 says its help is off
    game.locator("#toLevels").click()
    assert game.locator("button.level.passed").count() == 2
    assert game.locator("button.level[data-level=hours] .help-note").count() == 1
    assert game.locator("button.level[data-level=half-hours] .help-note").count() == 1
    game.locator("button.level[data-level=hours]").click()
    assert game.locator(".clock.helping").count() == 0 and game.locator("#legend").is_hidden()

    # Options: clock help "Always" brings it back at once
    game.locator(".eg-options-button").click()
    game.locator(".eg-card input[name=eg-opt-help][value=on]").check()
    game.locator(".eg-card .eg-primary").click()
    assert game.locator(".clock.helping").count() == 1 and game.locator("#legend").is_visible()

    # The list of keys holds the keyboard while it's open
    frame = page.locator("#game").element_handle().content_frame()
    rows = testing.check_keys_list(page, where=frame)
    assert any(r[1] == words(code)["keys.t_choose"] for r in rows), rows    # a "read the clock" question

    # A phone
    page.set_viewport_size({"width": 390, "height": 800})
    if shots:
        page.screenshot(path=os.path.join(shots, "%s-phone.png" % code))
    assert game.locator("body").evaluate("b => b.scrollWidth <= b.clientWidth + 1"), code
    game.locator("#quit").click()
    assert game.locator("body").evaluate("b => b.scrollWidth <= b.clientWidth + 1"), code
    page.close()


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--screenshots")
    args = parser.parse_args()
    if args.screenshots:
        os.makedirs(args.screenshots, exist_ok=True)
    errors = []
    server = cli.make_preview_server(ROOT, 0)
    threading.Thread(target=server.serve_forever, daemon=True).start()
    base = "http://127.0.0.1:%d/" % server.server_address[1]
    try:
        with sync_playwright() as p:
            browser = p.chromium.launch()
            context = browser.new_context(viewport={"width": 1000, "height": 1100})
            context.on("page", lambda pg: (pg.on("pageerror", lambda e: errors.append(str(e))),
                                           pg.on("console", lambda m: problem(m) and errors.append(m.text))))
            for code in GAME.languages:
                check_language(context, base, code, args.screenshots)
                print("%s: OK" % code)
            browser.close()
    finally:
        server.shutdown()
    if errors:
        print("\n".join(errors))
        sys.exit("Browser errors (see above).")
    print("WICK browser test passed.")


if __name__ == "__main__":
    main()

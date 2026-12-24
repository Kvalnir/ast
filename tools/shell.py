# The frame every generated page stands in: the head, the site bar, the rail of
# contents, the row at the foot of a lesson, and the patterns by their signs. Six pages
# used to carry a copy each of the first two.
#
# The page itself is a list of views, one on screen at a time. A view is a
# <section class="view" id="..." data-title="...">, the address says which one
# (master.html#kite), and assets/js/views.js does the showing. With no script
# the views are simply one after another, which is the page as it used to be.
#
# trainer.html and check.html are written by hand and carry their own head and
# bar. Change the bar here and it has to change there.

import html
import json
import re
import signs

TIERS = {
    "advanced": dict(patterns="index.html", cheatsheet="cheatsheet.html", gallery="gallery.html"),
    "master": dict(patterns="master.html", cheatsheet="master-cheatsheet.html", gallery="master-gallery.html"),
}
# In the order you would use them: read about a pattern, learn to spot it, play
# it on a live board, check one from a puzzle of your own.
BAR = [("patterns", "Learn", "learn"), ("gallery", "Practise", "practise"), ("trainer", "Play", "board"), ("check", "Check", "check")]


def plain(s):
    """Text for an attribute or a title: tags out, entities read."""
    return html.escape(html.unescape(re.sub(r"<[^>]*>", "", s)), quote=True)


def type(s):
    """Words typed plainly, set properly: curly quotes and nothing else."""
    return s.replace("'", "&rsquo;")


def card(title, desc):
    """What a link to the page shows in a message. The picture is tools/card.js's. Its address has to be the whole
       one, and the two pages written by hand say the same."""
    return f'''<meta property="og:type" content="website">
<meta property="og:site_name" content="Advanced Sudoku Techniques">
<meta property="og:title" content="{re.sub(" (&mdash;|—) Advanced Sudoku Techniques$", "", title)}">
<meta property="og:description" content="{desc}">
<meta property="og:image" content="https://kvalnir.github.io/ast/assets/icons/card.png">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:image:alt" content="A finished sudoku as a picture: nine rows of nine coloured shapes, one colour to each digit">
<meta name="twitter:card" content="summary_large_image">'''


def head(title, desc, extra=""):
    return f'''<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<!-- This site's own files and nothing else: see the README, "What a page may load". -->
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; font-src 'self'; img-src 'self' data:; connect-src 'self'; worker-src 'self'; manifest-src 'self'; base-uri 'none'; form-action 'none'">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>{title}</title>
<meta name="description" content="{desc}">
{card(title, desc)}
<link rel="manifest" href="manifest.webmanifest">
<meta name="theme-color" content="#F7F5F0">
<link rel="icon" href="assets/icons/icon.svg" type="image/svg+xml">
<link rel="icon" href="assets/icons/favicon-32.png" sizes="32x32" type="image/png">
<link rel="apple-touch-icon" href="assets/icons/apple-touch-icon.png">
<meta name="mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-status-bar-style" content="default">
<meta name="apple-mobile-web-app-title" content="AST">
<script src="assets/js/theme.js"></script>
<script src="assets/js/motion.js" data-wait="page-ready"></script>
<script src="assets/js/views.js"></script>
<link rel="stylesheet" href="assets/css/fonts.css">
<link rel="stylesheet" href="assets/css/marks.css">
<link rel="stylesheet" href="assets/css/site.css">
<link rel="expect" href="#bar-ready" blocking="render">{extra}
</head>'''


def bar(page, tier):
    """The site bar. `page` is the link that is lit, which on a cheat sheet is
       the lesson's: tier.js groups the two the same way."""
    files = dict(TIERS[tier], trainer="trainer.html", check="check.html")
    links = "\n".join('      <a data-page="%s"%s href="%s">%s%s</a>'
                      % (p, ' aria-current="page"' if p == page else "", files[p], signs.icon(ic), name) for p, name, ic in BAR)
    return f'''<header class="sitebar">
    <span class="mark"><img src="assets/icons/icon.svg" width="32" height="32" alt=""><span class="mark-long">Advanced Sudoku Techniques</span></span>
    <nav aria-label="Site">
{links}
    </nav>
  </header>'''


def switch(page, tier):
    """Lesson | Cheat sheet, the two halves of Learn."""
    f = TIERS[tier]
    on = lambda p: ' aria-current="page"' if p == page else ""
    return f'''<div class="viewswitch" role="group" aria-label="Learn: the lesson or the cheat sheet">
        <a data-page="patterns" href="{f['patterns']}"{on('patterns')}>Lesson</a>
        <a data-page="cheatsheet" href="{f['cheatsheet']}"{on('cheatsheet')}>Cheat sheet</a>
      </div>'''


def sign(vid, cls=""):
    """The sign of the pattern a view is about, or nothing for a view that isn't
       about one."""
    return signs.sign(vid, cls) if signs.key(vid) in signs.SIGNS else ""


def rail(label, groups, top="", foot=""):
    """The contents: beside the page on a wide screen, and on a narrow one a
       strip under the site bar with a button that opens them. `groups` is
       [(heading or None, [(view id, name), ...]), ...]."""
    out = []
    for name, items in groups:
        links = "".join('<li><a href="#%s">%s%s</a></li>' % (vid, sign(vid), what) for vid, what in items)
        out.append((('<p class="tocgroup">%s</p>' % name) if name else "") + "<ul>%s</ul>" % links)
    return f'''<aside class="rail" id="rail">
    <div class="railbar">
      <button class="railbtn" type="button" aria-expanded="false" aria-controls="railpanel"><span class="burger" aria-hidden="true"></span><span class="railat">Contents</span></button>
      <a class="railstep" data-step="prev" hidden><span class="sr-only">Previous</span></a>
      <a class="railstep" data-step="next" hidden><span class="sr-only">Next</span></a>
    </div>
    <div class="railpanel" id="railpanel">
      {top}
      <nav class="toc" aria-label="{label}" data-views>{"".join(out)}</nav>{foot}
    </div>
  </aside>'''


def tabs(label, items):
    """The same thing along the top, for a page of four or five views."""
    return '<nav class="tabs" aria-label="%s" data-views>%s</nav>' % (
        label, "".join('<a href="#%s">%s</a>' % it for it in items))


def jump(techs):
    """The names over the cards. On a wide screen the nine are nearly all in
       sight and it isn't shown; on a phone it saves the scroll to the last."""
    return '<nav class="jump" aria-label="Patterns">%s</nav>' % "".join(
        '<a href="#%s">%s</a>' % (t["id"], t["title"]) for t in techs)


def order(groups):
    """The views in reading order, for the steps at the foot of each."""
    return [it for _, items in groups for it in items]


def steps(seq, vid):
    """The one before and the one after, as links."""
    ids = [v for v, _ in seq]
    k = ids.index(vid)
    link = lambda way, word, it: ('<a class="step %s" href="#%s"><span>%s</span> %s</a>' % (way, it[0], word, it[1]))
    prev = link("prev", "Previous", seq[k - 1]) if k else ""
    nxt = link("next", "Next", seq[k + 1]) if k + 1 < len(seq) else ""
    return '<nav class="steps2" aria-label="Previous and next">%s%s</nav>' % (prev, nxt)


def onward(links):
    """What to do with what you have just read: [(href, name, what it is), ...]."""
    if not links: return ""
    return '<ul class="onward">%s</ul>' % "".join(
        '<li><a href="%s"><b>%s</b> <span>%s</span></a></li>' % l for l in links)


def foot(seq, vid, links=()):
    return '<footer class="viewfoot">%s%s</footer>' % (onward(links), steps(seq, vid))


def triggers(rows):
    """What you see, and what to try: [(sight, card, "Name &mdash; move"), ...].
       The name is the link and the move is the sentence after it."""
    out = []
    for see, aid, then in rows:
        name, move = then.split(" &mdash; ", 1)
        out.append('<li><span class="see">%s</span><span class="try">%s<span><a href="%s">%s</a>. %s.</span></span></li>'
                   % (see, sign(aid.split("#")[-1]), aid if "#" in aid else "#" + aid, name, move[0].upper() + move[1:]))
    return "".join(out)


def long(html):
    """The class for an aside with enough in it to be worth two columns."""
    return " long" if len(plain(html)) > 330 else ""


def cards(items, tier, title, note, small=False):
    """The patterns by their signs, on their tier's colour:
       [(href, pattern, name, line under it), ...]."""
    return """<section class="signs mat%s" data-mat="%s">
    <div class="signshead"><h3>%s</h3><p>%s</p></div>
    <ul class="pcards">%s</ul>
  </section>""" % (" small" if small else "", tier, title, note, "".join(
        '<li><a class="pcard" href="%s">%s<b>%s</b>%s</a></li>'
        % (href, sign(vid), name, " <span>%s</span>" % line if line else "") for href, vid, name, line in items))


def hero(level):
    """A finished puzzle, drawn by tools/hero.js."""
    return '<figure class="heroprint">%s</figure>' % json.load(open("./heroes.json"))[level]


def paper():
    """The way to the printed sheet: site.css says how one page of it is laid out, and
       reveal.js puts the button there, as it does nothing without scripts."""
    return '<button class="tbtn toprint" type="button" data-paper hidden>Print it</button>'


def legend(rows):
    """What the colours mean: [(swatch class, words), ...]. The swatches are in
       site.css, each the thing itself at the size of a square."""
    return '<div class="legend">%s</div>' % "".join(
        '<p><span class="swatch %s"></span> %s</p>' % r for r in rows)


def quiz(key, ask, tier):
    """A fresh figure to say yes or no to, ten to a round. Everything in it is
       put there by assets/js/drill.js, so without scripts it stays hidden and the
       nine on the page are the exercise. `key` is a pattern, or * for any."""
    return """<div class="quiz mat" data-mat="%s" data-drill="%s" hidden>
      <div class="qhead"><h3 class="qask">%s</h3><p class="qrun"></p></div>
      <figure class="spot" data-state="hidden"></figure>
      <div class="qgo"><button class="reveal" type="button" data-say="yes">Yes</button><button class="reveal" type="button" data-say="no">No</button><button class="reveal qnext" type="button" hidden>Next</button></div>
      <div class="qsaid" aria-live="polite"></div>
    </div>""" % (tier, key, ask)


def nine(spots):
    """The nine figures that are the same every time, to compare with each other."""
    return """<div class="nine">
      <h3 class="sub">Nine to compare</h3>
      <p class="task">Six of these nine are real. Look at each one, decide, then tap it.</p>
      <button class="reveal galall" type="button">Show all nine</button>
      <div class="spots">%s</div>
    </div>""" % spots


def mixed(title, many, seq, tier):
    """The view that asks about all of them, in no order."""
    return """
  <section class="view galsec" id="mixed" data-title="All %s, mixed">
    <div class="galintro">
      <h2>%s</h2>
      <p class="what">The question changes with every figure, as it does at the puzzle, where nobody tells you what to look for. The patterns you miss come up more often.</p>
      <noscript><p class="what">This part needs JavaScript. The %s patterns each have nine figures of their own, which don&rsquo;t.</p></noscript>
    </div>
    %s
    %s
  </section>""" % (many, title, many, quiz("*", "", tier), foot(seq, "mixed"))


def close(figures=""):
    """The scripts at the foot, and the marker motion.js can hold the first
       paint for (see `expect` there): by then the right view is up. `figures` is
       the stock a Practise page deals from."""
    drill = "".join('<script src="assets/js/%s"></script>\n' % f for f in ("core.js", "game.js", figures, "fresh.js", "drill.js")) if figures else ""
    return drill + '''<script src="assets/js/reveal.js"></script>
<i id="page-ready" hidden></i>
<script src="assets/js/pwa.js" defer></script>
</body>
</html>
'''

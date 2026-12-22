# The frame every generated page stands in: the head, the site bar, the rail of
# contents, the row at the foot of a lesson, and the pattern cards. Six pages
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
import re

TIERS = {
    "advanced": dict(patterns="index.html", cheatsheet="cheatsheet.html", gallery="gallery.html"),
    "master": dict(patterns="master.html", cheatsheet="master-cheatsheet.html", gallery="master-gallery.html"),
}
# In the order you would use them: read about a pattern, learn to spot it, play
# it on a live board, check one from a puzzle of your own.
BAR = [("patterns", "Learn"), ("gallery", "Practise"), ("trainer", "Play"), ("check", "Check")]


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
<meta property="og:image:alt" content="A sudoku board with an X-Wing marked on it">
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
<meta name="theme-color" content="#FFFFFF">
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
<link rel="stylesheet" href="assets/css/site.css">
<link rel="expect" href="#bar-ready" blocking="render">{extra}
</head>'''


def bar(page, tier):
    """The site bar. `page` is the link that is lit, which on a cheat sheet is
       the lesson's: tier.js groups the two the same way."""
    files = dict(TIERS[tier], trainer="trainer.html", check="check.html")
    links = "\n".join('      <a data-page="%s"%s href="%s">%s</a>'
                      % (p, ' aria-current="page"' if p == page else "", files[p], name) for p, name in BAR)
    return f'''<header class="sitebar">
    <span class="mark"><span class="mark-long">Advanced Sudoku <em>Techniques</em></span><span class="mark-short">AST</span></span>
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


def rail(label, groups, top="", foot=""):
    """The contents: beside the page on a wide screen, and on a narrow one a
       strip under the site bar with a button that opens them. `groups` is
       [(heading or None, [(view id, name), ...]), ...]."""
    out = []
    for name, items in groups:
        links = "".join('<li><a href="#%s">%s</a></li>' % it for it in items)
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
        out.append('<li><span class="see">%s</span><span class="try">&rarr; <a href="%s">%s</a>. %s.</span></li>'
                   % (see, aid if "#" in aid else "#" + aid, name, move[0].upper() + move[1:]))
    return "".join(out)


def long(html):
    """The class for an aside with enough in it to be worth two columns."""
    return " long" if len(plain(html)) > 330 else ""


def cards(items):
    """The patterns as pictures: [(href, figure, name, line under it), ...].
       The figure is there to be recognised, and the name says what it is, so
       the picture's own description is kept out of the link."""
    return '<ul class="pcards">%s</ul>' % "".join(
        '<li><a class="pcard" href="%s"><span class="pfig" aria-hidden="true">%s</span>'
        '<span class="ptext"><b>%s</b>%s</span></a></li>'
        % (href, fig, name, ' <span>%s</span>' % line if line else "") for href, fig, name, line in items)


def legend(rows):
    """What the colours mean: [(swatch class, words), ...]."""
    return '<div class="legend">%s</div>' % "".join(
        '<p><span class="swatch %s"></span> %s</p>' % r for r in rows)


def close():
    """The scripts at the foot, and the marker motion.js can hold the first
       paint for (see `expect` there): by then the right view is up."""
    return '''<script src="assets/js/reveal.js"></script>
<i id="page-ready" hidden></i>
<script src="assets/js/pwa.js" defer></script>
</body>
</html>
'''

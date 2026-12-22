# Generates ../master-cheatsheet.html — the crib for the tier above the nine.
#
# Same page as cheatsheet.py, one tier up, with one deliberate difference: its
# figures are not hand-drawn. The Advanced crib carries nine schematics
# transcribed by hand from examples.json, which is affordable for nine shapes
# that fit in a glance and dishonest for nine chains — a hand-drawn chain is a
# chain nobody checked. So these come out of master-examples.json like the
# lesson page's, verified against their puzzles' own solutions before they were
# written down.
#
# The other difference is the WHY column. On the Advanced crib a card is a
# trigger and a deletion, because you already believe the technique. Up here
# the argument is the thing you forget mid-puzzle, so every card carries the
# one sentence that reconstructs it.
#
# Run:  python3 master_cheatsheet.py

import json
from master_data import TECH, ORDER
from masterfig import figure, killed
from mini import mini

EX = json.load(open("./master-examples.json"))


def example(key):
    got = EX["yes"].get(key) or []
    return got[0] if got else None


def card(t):
    inst = example(t["key"])
    fig = ""
    if inst:
        kills = killed(inst)
        region = inst["region"]
        if region and kills.startswith(region + " "):
            region = None   # BUG+1: the region is the one square the caption already names
        fig = '%s\n      <p class="figcap">%s</p>' % (
            mini(figure(inst, True)),
            ("<b>%s.</b> %s" % (region, kills)) if region else kills)
    return '''
  <article class="card mcard" id="%(id)s">
    <div class="cardhead">
      <span class="eyebrow"><i>%(n)s</i> %(family)s</span>
      <h2><a href="master.html#%(id)s">%(title)s</a></h2>
    </div>
    <div class="cardfig">%(fig)s
    </div>
    <div class="cardbody">
      <p class="what">%(what)s</p>
      <dl class="kv">
        <dt>Look for</dt><dd>%(find)s</dd>
        <dt>Then delete</dt><dd>%(kill)s</dd>
        <dt>Because</dt><dd>%(why)s</dd>
      </dl>
      <p class="guard"><span>Where it goes wrong</span>%(guard)s</p>
    </div>
  </article>''' % dict(t, fig=fig)


CARDS = "".join(card(TECH[k]) for k in ORDER)

# The trigger table, read feature-first the way the Advanced crib's is: what you
# are looking at, and which of the nine it means.
TRIGGERS = [
    ("Two cells on one line with the same two marks", "unique-rectangle",
     "Unique rectangle &mdash; count the boxes before you trust it"),
    ("Every square down to two marks except one", "bug",
     "BUG+1 &mdash; the odd square out takes the digit that appears three times"),
    ("A line with three spots where you wanted two", "finned-fish",
     "Finned X-Wing &mdash; if the extra spot is in a corner&rsquo;s box, you still have a move"),
    ("A row and a column with two spots each, one of each in the same box", "kite",
     "2-string kite &mdash; clear the digit from cells that see both far ends"),
    ("A box whose spots all lie on one row and one column", "empty-rectangle",
     "Empty rectangle &mdash; combine it with a two-spot line"),
    ("One digit with two-spot units all over the grid", "colouring",
     "Simple colouring &mdash; if one colour appears twice in a unit, that whole colour goes"),
    ("The same pair of marks in two cells that don&rsquo;t see each other", "w-wing",
     "W-Wing &mdash; look for a two-spot unit on one of the digits that connects them"),
    ("A line of two-mark cells, each sharing a digit with the next", "xy-chain",
     "XY-chain &mdash; it works if it ends on the digit it started with"),
    ("Nothing above works and the position is tight", "aic",
     "Build an AIC by hand &mdash; strong, weak, strong &mdash; and see what the two ends allow"),
]

LOOP = [
    "Work through the <a href=\"cheatsheet.html\">Advanced routine</a> first. Every time.",
    "Circle the bi-value cells, then look for the same pair twice on a line: unique rectangle.",
    "Go back to the lines with three spots for a digit: finned X-Wing.",
    "From your list of two-spot lines: a row and a column with ends in the same box make a kite; a box whose spots lie on one row and one column makes an empty rectangle.",
    "Colour all of one digit&rsquo;s strong links. Then do the same for the digit with the next most two-spot units.",
    "Matching pairs that don&rsquo;t see each other: W-Wing. Then chain the bi-value cells together: XY-chain.",
    "Only then build a chain by hand, and keep it to three links if you want to be able to check it.",
]

GLOSSARY = [
    ("Strong link", "A unit with exactly two places for a digit, or a cell with exactly two candidates: <b>at least one is true</b>."),
    ("Weak link", "Two candidates that can&rsquo;t both be true: the same digit twice in one unit, or two digits in one cell."),
    ("Alternating chain", "Strong, weak, strong &hellip; starting and ending strong. It proves at least one end is true."),
    ("Crossing lines", "In an X-Wing, the two lines its spots line up in: the columns, if you counted spots in rows. The digit comes out of the rest of them."),
    ("Fin", "An extra spot in one of an X-Wing&rsquo;s lines, off its crossing lines. You can still use the X-Wing if all the fins are in one box."),
    ("Near end / far end", "In a kite, the two ends that share a box, and the two that don&rsquo;t. The far ends do the work."),
    ("Colour", "One side of a coloured chain. All true or all false, and you don&rsquo;t know which."),
    ("Deadly pattern", "Four cells on a rectangle in two boxes holding the same two candidates. A puzzle with one solution can&rsquo;t contain one."),
    ("Grave (BUG)", "A position where every unsolved cell holds two candidates and every digit has two places in each unit. Its solutions come in pairs."),
    ("Fails safely", "What a technique does on a grid with a mistake in it: finds nothing, rather than finding something wrong. Every technique here does, except the two that rely on the puzzle having one solution."),
]

TRIG = "".join(
    '<li><span class="see">%s</span><span class="try">&rarr; <a href="#%s">%s</a></span></li>' % (see, aid, then)
    for see, aid, then in TRIGGERS)
LOOPLIS = "".join("<li>%s</li>" % s for s in LOOP)
GLOSS = "".join("<div><dt>%s</dt><dd>%s</dd></div>" % (t, d) for t, d in GLOSSARY)

HTML = f'''<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<!-- This site's own files and nothing else: see the README, "What a page may load". -->
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; font-src 'self'; img-src 'self' data:; connect-src 'self'; worker-src 'self'; manifest-src 'self'; base-uri 'none'; form-action 'none'">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Master cheat sheet — Advanced Sudoku Techniques</title>
<meta name="description" content="The master tier on one page: what to look for, what each technique lets you delete, why it works, and where it goes wrong.">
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
<script src="assets/js/motion.js"></script>
<link rel="stylesheet" href="assets/css/fonts.css">
<link rel="stylesheet" href="assets/css/site.css">
<link rel="expect" href="#bar-ready" blocking="render">
</head>
<body data-page="cheatsheet" data-tier="master">
<div class="crib">

  <header class="sitebar">
    <span class="mark"><span class="mark-long">Advanced Sudoku <em>Techniques</em></span><span class="mark-short">AST</span></span>
    <nav aria-label="Site">
      <a data-page="trainer" href="trainer.html">Train</a>
      <a data-page="patterns" aria-current="page" href="master.html">Learn</a>
      <a data-page="gallery" href="master-gallery.html">Practise</a>
      <a data-page="check" href="check.html">Check</a>
    </nav>
  </header>
<main>

  <header class="cribhead">
  <div class="viewswitch" role="group" aria-label="Learn: the lesson or the cheat sheet">
    <a data-page="patterns" href="master.html">Lesson</a>
    <a data-page="cheatsheet" href="master-cheatsheet.html" aria-current="page">Cheat sheet</a>
  </div>
  <script src="assets/js/tier.js"></script>
    <p class="kicker" id="bar-ready">Master tier · crib notes</p>
    <h1>Nine more, <em>one page</em>.</h1>
    <p class="lede">The tier above the nine, boiled down to what to look for, what each one lets you delete and, new on this page, <b>why it works</b>. If you can&rsquo;t rebuild the reasoning, you won&rsquo;t trust a chain enough to act on it. <a href="master.html">The lesson</a> is the long version; the <a href="cheatsheet.html">Advanced cheat sheet</a> still comes first, because everything on it still comes first.</p>
    <div class="legend cribleg">
      <p><span class="swatch b"></span> Amber cells are the pattern doing the work</p>
      <p><span class="swatch l"></span> Lines connect the pattern: one colour per pair, and a dashed line takes the colours of both pairs it joins</p>
      <p><span class="swatch p"></span> Ringed cells are ends, fins and wings</p>
      <p><span class="swatch k"></span> Struck red digits are the candidates it removes</p>
      <p><span class="swatch n"></span> Grey is the rest of the position; a dot is a cell with more marks than fit</p>
    </div>
    <p class="galnote">Squares are named like <code>r5c3</code>, for row 5, column 3, and boxes are numbered 1 to 9, left to right and top to bottom. Strong links, fins and the other words are explained in the <a href="#glossary">glossary</a> at the bottom.</p>
  </header>

  <div class="cards">{CARDS}
  </div>

  <section class="block cribblock" id="loop">
    <span class="eyebrow"><i>A</i> Routine</span>
    <h2>Where these go in the order</h2>
    <p>Nothing here is worth a minute while there&rsquo;s a pointing pair you haven&rsquo;t played. Go back to the top whenever you make progress: at this level, one deletion often opens up the quick techniques again.</p>
    <ol class="order">{LOOPLIS}</ol>
  </section>

  <section class="block cribblock" id="triggers">
    <span class="eyebrow"><i>B</i> Diagnosis</span>
    <h2>What you see, what to try</h2>
    <p>What you&rsquo;re looking at, and which of the nine it points to. Roughly from the quickest to find to the slowest.</p>
    <ol class="triage">{TRIG}</ol>
    <p class="hint">If nothing works, the likeliest explanations are still the simple ones:<br>a missed pointing pair, a wrong digit, or an elimination you made by hand that wasn&rsquo;t sound.<br>Check those three before you go looking for a longer chain.</p>
  </section>

  <section class="block cribblock" id="glossary">
    <span class="eyebrow"><i>C</i> Vocabulary</span>
    <h2>Glossary</h2>
    <dl class="gloss">{GLOSS}</dl>
  </section>

  <section class="block cribblock" id="warning">
    <span class="eyebrow"><i>D</i> Caution</span>
    <h2>Two of these trust the puzzle, not your grid</h2>
    <p>The unique rectangle and BUG+1 rely on the puzzle having exactly one solution. Every other technique on both tiers works only from what&rsquo;s in front of it, and finds nothing on a grid with a mistake in it; these two keep working and confidently give you a wrong elimination instead. The trainer won&rsquo;t offer either unless the digits on your board still lead to a single solution. <a href="master.html#uniqueness">The lesson explains more</a>.</p>
  </section>

</main>
  <footer>
    <p>Every figure is a real position from a real puzzle, and every elimination shown was checked against that puzzle&rsquo;s solution before the figure was drawn, using the same code the <a href="trainer.html">trainer</a> runs.</p>
  </footer>

</div>
<script src="assets/js/pwa.js" defer></script>
</body>
</html>
'''

open("../master-cheatsheet.html", "w").write(HTML)
print("master-cheatsheet.html", len(HTML))
